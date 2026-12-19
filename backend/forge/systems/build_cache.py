"""The finished answers for the examples the Systems page opens, kept in the API process's memory.

Opening an example builds a system everybody opens: 7 to 20 s on the 2-vCPU server. A build is a pure
function of the request and the code, and one API process serves the site, so each answer is kept as
the exact bytes a fresh build would send. Nothing is written to disk: a deploy or a restart starts
empty, so no answer can outlive the code that made it. Only the requests in `requests()` are ever
kept (about 5 MB in all); an edited, saved or shared system is built each time."""
from __future__ import annotations

import asyncio
import json
import logging
import time
from collections import OrderedDict
from functools import lru_cache
from typing import Any

from fastapi import Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..worker import FEA_TIMEOUT_S, POOL, CadBusy, CadPool

log = logging.getLogger("forge.api")
_bodies: dict[str, bytes] = {}   # by request, as `_key` writes it
KEEP_STORED = 6   # builds of saved systems kept besides the examples: about 1.7 MB each
_stored: "OrderedDict[str, bytes]" = OrderedDict()   # the most recently used; by the stored spec's exact text


def _key(spec: Any) -> str:
    """The request as text. Not compared as Python values: there True == 1 and 1 == 1.0."""
    return json.dumps(spec)


def _number(text: str) -> int | float:
    x = float(text)
    return int(x) if x.is_integer() else x


@lru_cache(maxsize=1)
def requests() -> dict[str, dict]:
    """What the page sends for each example. It reads the spec from /api/systems/examples and posts it
    back, and JavaScript writes 40.0 as 40."""
    from . import examples

    specs = [json.loads(json.dumps(make()), parse_float=_number)
             for make in (examples.robot_chassis, examples.gear_reduction, examples.gripper)]
    return {_key(s): s for s in specs}


# One build of a spec at a time: whoever asks for a spec that is being built waits for that build instead
# of starting another. By the cache key. `best_effort`: a head start that gives up if the pool has no room;
# anyone waiting for it, when it fails, makes one attempt of their own (shared, under the pool's normal rules).
class _Flight:
    __slots__ = ("task", "best_effort", "waiters")

    def __init__(self, task: asyncio.Task, best_effort: bool) -> None:
        self.task, self.best_effort, self.waiters = task, best_effort, 0


_flights: "dict[str, _Flight]" = {}
# Keys whose head start failed with someone waiting: until a foreground build of the key has finished, no new
# head start is made for it, so the waiters make that one attempt and not a series of speculative ones.
_handed_off: "set[str]" = set()


def _finished(key: str, flight: _Flight):
    def done(task: asyncio.Task) -> None:
        if _flights.get(key) is flight:   # only its own entry: a foreground build may have taken its place already
            del _flights[key]
        failed = not task.cancelled() and task.exception() is not None   # (reads it: never "not retrieved")
        if flight.best_effort and (failed or task.cancelled()) and flight.waiters:
            _handed_off.add(key)
        elif not flight.best_effort:
            _handed_off.discard(key)
    return done


async def _once(key: str, build, *, best_effort: bool = False):
    """The result of `build()` (a coroutine function) for `key`, built once however many ask at the same time.
    A failure goes to everyone waiting for that build, except that of a best-effort one: those waiting for it
    then make one attempt of their own, shared like any other build."""
    while True:
        flight = _flights.get(key)
        if flight is None:
            flight = _Flight(asyncio.ensure_future(build()), best_effort)
            _flights[key] = flight
            flight.task.add_done_callback(_finished(key, flight))
        if not best_effort:
            flight.waiters += 1
        try:
            return await asyncio.shield(flight.task)
        except Exception:
            if flight.best_effort and not best_effort:
                if _flights.get(key) is flight:   # its own cleanup may not have run yet (it is queued): no waiting on it here
                    del _flights[key]
                continue   # the head start failed: this goes on to the foreground attempt, or joins the one already made
            raise
        except asyncio.CancelledError:
            # the last one waiting for a failed head start went away: nobody is left to make the foreground
            # attempt, so the key is open to a head start again (a later read would have cleared it, but a share is not a read)
            if not best_effort and flight.waiters == 1 and key not in _flights:
                _handed_off.discard(key)
            raise
        finally:
            if not best_effort:
                flight.waiters -= 1


def _keep(key: str, view: dict) -> bytes:
    body = _bodies[key] = JSONResponse(jsonable_encoder(view)).body   # what FastAPI does with a returned dict
    return body


async def build(spec: dict) -> Any:
    """The answer of POST /api/systems/build."""
    key = _key(spec)
    if key not in requests():
        return await POOL.run("system_build", spec)
    body = _bodies.get(key)
    if body is None:
        body = await _once(key, lambda: _fill(key, spec))
    return Response(body, media_type="application/json")


async def _fill(key: str, spec: dict, wait: float | None = None) -> bytes:
    return _keep(key, await POOL.run("system_build", spec, wait=wait))


async def built_stored(spec: dict) -> dict:
    """The build of a saved system's stored spec, the same answer as `POOL.run("system_build", spec)`.
    Kept by the spec's exact text and nothing else, so what it holds is a function of that text and the
    code: the same bytes for whoever asks, never anything about who saved it. The last `KEEP_STORED` are
    kept, in memory only; a restart starts empty. A failed build is not kept."""
    key = _key(spec)
    if key in requests():
        return await built(spec)
    body = _stored.get(key)
    if body is None:
        body = await _once(key, lambda: _fill_stored(key, spec))
    else:
        _stored.move_to_end(key)
    return json.loads(body)


async def _fill_stored(key: str, spec: dict, wait: float | None = None) -> bytes:
    body = JSONResponse(jsonable_encoder(await POOL.run("system_build", spec, wait=wait))).body
    _stored[key] = body
    while len(_stored) > KEEP_STORED:
        _stored.popitem(last=False)
    return body


async def warm_stored(spec: dict) -> None:
    """A head start for a build someone is about to ask for. Only when it costs nobody anything: not if the
    answer is kept or being built already, and not if every worker is taken or anyone is waiting for one
    (the pool says no at once), so a visitor's own request always has the pool's room."""
    key = _key(spec)
    if key in requests() or key in _stored or key in _flights or key in _handed_off:
        return
    try:
        await _once(key, lambda: _fill_stored(key, spec, wait=0), best_effort=True)
    except CadBusy:
        pass


async def built(spec: dict) -> dict:
    """The same answer as `POOL.run("system_build", spec)`, as a dict: for an example's request, read back
    from the kept bytes (so saving or reopening an unedited example does not build it again); for any
    other spec, built. What the route returns from it is encoded to the same bytes either way."""
    key = _key(spec)
    if key not in requests():
        return await POOL.run("system_build", spec)
    body = _bodies.get(key)
    if body is None:
        body = await _once(key, lambda: _fill(key, spec))
    return json.loads(body)


async def warm() -> None:
    """Build the examples nobody has opened yet, one at a time, in a worker process of their own at the
    lowest priority: no visitor's job waits for it. The process ends afterwards. If this fails, the
    first visitor's build fills the gap."""
    pool = CadPool(1, queued=False)

    def quietly(spec: dict) -> dict:
        pool.run_sync("low_priority")   # each time: a worker that was replaced starts at normal priority
        return pool.run_sync("system_build", spec, timeout=FEA_TIMEOUT_S)

    try:
        for key, spec in requests().items():
            if key in _bodies:
                continue
            t0 = time.monotonic()
            try:
                _keep(key, await asyncio.to_thread(quietly, spec))
                log.info("Example ready: %s (%.1f s)", spec["name"], time.monotonic() - t0)
            except Exception as e:  # noqa: BLE001 — a head start, never a reason to disturb the server
                log.warning("Example not built ahead: %s (%s)", spec["name"], e)
    finally:
        await asyncio.to_thread(pool.shutdown)   # it waits for the process to end
