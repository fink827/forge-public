"""Runs CAD jobs in separate processes with a hard timeout so a pathological geometry request
can never hang or crash the API process."""
from __future__ import annotations

import asyncio
import multiprocessing as mp
import os
import queue as _queue
import shutil
import tempfile
import threading
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutTimeout
from typing import Any, AsyncIterator

from . import engine

TIMEOUT_S = float(os.environ.get("FORGE_CAD_TIMEOUT", "45"))
WORKERS = int(os.environ.get("FORGE_CAD_WORKERS", "2"))
# Generative runs take minutes and get their own pool, so they don't keep builds waiting. A time-out
# kills one worker only, the one whose job overran (tests/test_worker_isolation.py).
# One finite-element run. It was max(TIMEOUT_S, 90): on the 2-vCPU server (TIMEOUT_S = 90) the app's
# fine-mesh strength check of the template bracket finished at 87 s on 2026-12-05, 3 s inside it.
FEA_TIMEOUT_S = max(2 * TIMEOUT_S, 180.0)
LONG_WORKERS = max(1, int(os.environ.get("FORGE_LONG_WORKERS", "1")))


class CadTimeout(Exception):
    pass


def _job(kind: str, args: tuple, progress: Any = None, cancel: Any = None) -> tuple[str, Any]:
    try:
        if kind == "generative":
            from .topopt import pipeline
            from .topopt.solver import Cancelled
            try:
                return "ok", pipeline.run(*args, on_event=progress.put if progress is not None else None,
                                          cancel=cancel.is_set if cancel is not None else None)
            except Cancelled:
                return "design_error", (["cancelled"], "The generative run was cancelled.")
        if kind == "generative_step":
            from .topopt import to_step
            return "ok", to_step.mesh_to_step(*args)
        if kind == "build":
            return "ok", engine.build_design(*args)
        if kind == "volumes":
            return "ok", [engine.volume(engine.build_components(s)[1][0].shape) for s in args]
        if kind == "picture":  # decoding an uploaded picture: here, not in the API process
            from . import picture
            return "ok", picture.clean(*args)
        if kind == "review_fix":
            from . import review
            return "ok", review.run(*args)
        if kind == "export":
            return "ok", engine.export_bytes(*args)
        if kind == "drawing":
            return "ok", engine.drawing_views(*args)
        if kind == "thumbnail":
            return "ok", engine.thumbnail_svg(*args)
        if kind == "fea":
            from . import fea
            return "ok", fea.run_fea(*args)
        if kind == "fea_modal":
            from . import fea
            return "ok", fea.modal(*args)
        if kind == "import_step":
            from . import importer
            return "ok", importer.import_step(*args)
        if kind == "fea_suggest":
            from . import fea
            return "ok", fea.suggest(*args)
        if kind == "optimize":
            from . import fea
            return "ok", fea.optimize(*args, on_event=progress.put if progress is not None else None)
        if kind == "requirements":
            from . import requirements
            return "ok", requirements.evaluate(*args)
        if kind == "requirement_load":
            from . import requirements
            return "ok", requirements.load_rows(*args)
        if kind == "solve":
            from . import solve
            try:
                return "ok", solve.solve(*args, on_event=progress.put if progress is not None else None,
                                         cancel=cancel.is_set if cancel is not None else None)
            except solve.Cancelled:
                return "design_error", (["cancelled"], "Stopped.")
        if kind == "fea_convergence":
            from . import fea
            return "ok", fea.convergence(*args, on_event=progress.put if progress is not None else None)
        if kind == "fea_estimate":  # the coarse mesh's figures and verdict, and nothing else
            from . import fea
            return "ok", fea.estimate(*args)
        if kind in ("system_build", "system_change", "system_export"):
            from .systems import view
            return "ok", {"system_build": view.build_view, "system_change": view.change_view,
                          "system_export": view.export_file}[kind](*args)
        if kind == "system_package":  # the build package with strength checks in it: several FEA runs, on request only
            from .systems import package
            return "ok", package.package_file(*args)
        if kind == "system_strength_plan":  # which made parts a strength run would analyse, and why not the others: no solve
            from .systems import strength
            return "ok", strength.strength_plan(*args)
        if kind == "system_strength":  # one part of a system under the system's loads: an FEA run, on request only
            from .systems import strength
            return "ok", strength.strength_view(*args)
        if kind == "low_priority":  # this worker gives way to every other process from now on
            if hasattr(os, "nice"):  # not on Windows
                os.nice(19)
            return "ok", True
        if kind == "warm":
            import importlib

            importlib.import_module("cadquery")  # load the kernel once, so the first real job is fast
            return "ok", True
        return "error", ([f"unknown job {kind}"], "")
    except engine.DesignError as e:
        return "design_error", (e.errors, str(e))
    except Exception as e:  # never let a worker die silently
        return "error", ([f"{type(e).__name__}: {e}"], str(e))


class CadBusy(engine.DesignError):
    """Every worker is busy and this job could not get a turn in time (or too many are waiting)."""


# Jobs wait for a free worker here, in the event loop, not inside the process pool. A job queued
# in the pool has its time limit running while it waits; when it runs out the whole pool is
# killed, with other people's running jobs in it; and each waiting call holds a thread. So a job
# is only handed to the pool when a worker is free, and its time limit starts then.
#   - An ordinary job (a build, an export) waits up to WAIT_S, and goes before any waiting long job.
#   - A "long" job is one given more time than an ordinary build (FEA, sizing for a load, a
#     requirements check, a design-review fix). At most LONG_QUEUE of them wait, up to LONG_WAIT_S.
#   - A job that gets no turn is refused with CadBusy (HTTP 503): nothing was started.
# As many jobs run at once as there are workers, as before. Found on 2026-12-05 by review (a
# handful of slow calls from one visitor could stall every request on the public site) and on the
# 2-vCPU server (a strength check keeps both workers busy for over a minute).
QUEUE = int(os.environ.get("FORGE_QUEUE", "64"))                # most jobs waiting at once
WAIT_S = float(os.environ.get("FORGE_QUEUE_WAIT", "60"))        # longest an ordinary job waits
LONG_QUEUE = int(os.environ.get("FORGE_LONG_QUEUE", "8"))       # most long jobs waiting at once
LONG_WAIT_S = float(os.environ.get("FORGE_LONG_WAIT", "180"))   # longest a long job waits
BUSY_MSG = ("The server is busy with other people's parts and analyses, so this was not started. "
            "Nothing is wrong with the request: try it again in a minute.")


def _use_scratch(path: str) -> None:
    tempfile.tempdir = path


class _Slot(ProcessPoolExecutor):
    """One worker process. The standard pool can't stop one task, only kill all its processes, so
    each worker is a pool of its own: a job that overruns takes nobody else's down with it. Its
    temporary files go in one folder, removed when the worker is killed."""

    def __init__(self) -> None:
        self.scratch = tempfile.mkdtemp(prefix="forge-worker-")
        self.reserved = 0  # picked by `_get`, not submitted yet
        self._futures: list[Any] = []
        self._count = threading.Lock()
        super().__init__(max_workers=1, mp_context=mp.get_context("spawn"), initializer=_use_scratch, initargs=(self.scratch,))

    def load(self) -> int:
        with self._count:
            self._futures = [f for f in self._futures if not f.done()]
            return self.reserved + len(self._futures)

    def submit(self, *a: Any, **k: Any) -> Any:
        fut = None
        try:
            fut = super().submit(*a, **k)
            return fut
        finally:
            with self._count:
                self.reserved = max(0, self.reserved - 1)
                if fut is not None:
                    self._futures.append(fut)


class CadPool:
    def __init__(self, workers: int = WORKERS, queued: bool = True) -> None:
        self.workers = workers
        self.queued = queued  # False for the generative pool: its routes keep their own count of runs
        self._running = 0       # jobs handed to the pool through run() / stream()
        self._q: list[object] = []       # ordinary jobs waiting for a turn, in arrival order
        self._q_long: list[object] = []  # long jobs waiting, in arrival order
        self._threads: ThreadPoolExecutor | None = None  # one thread per running job waits on the pool
        self._lock = threading.Lock()
        self._slots: list[_Slot | None] = [None] * workers  # started on first use
        self._cleaning: list[threading.Thread] = []  # removing killed workers' files
        self._moved = time.monotonic()  # when a job last got or gave back a worker
        self._longest = TIMEOUT_S       # the longest time limit any job was given
        self._manager: Any = None  # multiprocessing Manager for progress queues (lazy)

    @property
    def _pool(self) -> _Slot | None:
        """The first worker that is up (of a pool of one: the worker)."""
        return next((s for s in self._slots if s is not None), None)

    def _get(self, *, idle_only: bool = False) -> ProcessPoolExecutor:
        """The least loaded worker, an idle one whenever there is one; the caller submits one job to it."""
        with self._lock:
            i = min(range(self.workers), key=lambda k: s.load() if (s := self._slots[k]) else 0)
            slot = self._slots[i]
            if idle_only and slot is not None and slot.load():
                # A direct submission (e.g. an export) may occupy a slot outside the queue.
                raise CadBusy(BUSY_MSG)
            if slot is None:
                slot = self._slots[i] = _Slot()
            with slot._count:
                slot.reserved += 1
            return slot

    def _reset(self, pool: ProcessPoolExecutor | None = None, timed_out: bool = False, pending: Any = None) -> None:
        """Kill the worker `pool` (default: every worker) with its job; the next job starts a new
        one. Only the worker a job really ran in is replaced. `timed_out` marks it as killed for a
        job that overran, so a job that was queued behind that one knows it did nothing wrong (see
        `run_sync`)."""
        with self._lock:
            # A timed-out future can finish and its slot be reused before we acquire the lock.
            if pending is not None and pending.done():
                return
            gone = [s for s in ([pool] if pool is not None else self._slots) if s is not None]
            for s in gone:
                if timed_out:
                    s._forge_timed_out = True  # type: ignore[attr-defined]
                if s in self._slots:
                    self._slots[self._slots.index(s)] = None
        for s in gone:
            procs = list((getattr(s, "_processes", None) or {}).values())  # None once it is shut down
            for p in procs:
                try:
                    p.kill()
                except Exception:
                    pass
            s.shutdown(wait=False, cancel_futures=True)
            if getattr(s, "scratch", None):
                def clean(procs=procs, path=s.scratch) -> None:  # not here: this may be the event loop
                    for p in procs:
                        try:
                            p.join(5)
                        except Exception:  # the executor's own thread may have collected it already
                            pass
                    shutil.rmtree(path, ignore_errors=True)
                t = threading.Thread(target=clean, name="forge-scratch")
                t.start()
                self._cleaning = [x for x in self._cleaning if x.is_alive()] + [t]

    def run_sync(self, kind: str, *args: Any, timeout: float = TIMEOUT_S) -> Any:
        # Through `run` every job has a worker to itself. A direct caller can come in when all are
        # taken and is queued behind a running job; if that one overruns, the worker is killed with
        # both, and the bystander is run once more. Every job kind here is a pure function of its
        # arguments, so running it again is safe.
        for attempt in (1, 2):
            pool = self._get(idle_only=kind == "volumes")
            fut = None
            try:
                fut = pool.submit(_job, kind, args)
                status, payload = fut.result(timeout=timeout)
            except FutTimeout:
                self._reset(pool, timed_out=True, pending=fut)
                raise CadTimeout(f"CAD operation exceeded {timeout:.0f} s and was terminated.")
            except Exception as e:  # BrokenProcessPool, a cancelled or refused future
                bystander = bool(getattr(pool, "_forge_timed_out", False))
                self._reset(pool)
                if bystander and attempt == 1:
                    continue
                if bystander:
                    raise engine.DesignError("The CAD workers were restarted twice because other requests ran over their "
                                             "time limit, and this one was stopped with them. Please try again.") from e
                raise engine.DesignError(f"CAD worker crashed: {e}") from e
            break
        if status == "ok":
            return payload
        errors, msg = payload
        raise engine.DesignError(msg or errors[0], errors)

    def _queue(self) -> Any:
        with self._lock:
            if self._manager is None:
                self._manager = mp.get_context("spawn").Manager()
            return self._manager.Queue()

    async def stream(self, kind: str, *args: Any, timeout: float = TIMEOUT_S,
                     cancellable: bool = False) -> AsyncIterator[dict]:
        """Like `run`, but yields the job's progress events (dicts) while it runs, then
        `{"type": "result", "data": ...}` or `{"type": "error", "message", "errors"}`.

        With `cancellable`, the job gets a flag that is set when the consumer stops listening
        (the client disconnected or pressed Cancel), so a long run doesn't keep a worker busy."""
        queued = self.queued
        if queued:  # a streamed job waits for a free worker like `run`'s jobs
            try:
                await self._turn(timeout > TIMEOUT_S)
            except CadBusy as e:
                yield {"type": "error", "message": str(e), "errors": [str(e)]}
                return
        fut = cancel = None
        try:
            q = self._queue()
            cancel = self._manager.Event() if cancellable else None
            pool = self._get()
            fut = pool.submit(_job, kind, args, q, cancel)
            self._longest = max(self._longest, timeout)
            deadline = time.monotonic() + timeout
            # The relay below only looks at the limit while somebody reads the stream. A listener that
            # stays connected and stops reading must not let a job run on.
            late = threading.Timer(timeout + 5, lambda: fut.done() or self._reset(pool, timed_out=True))
            late.daemon = True
            late.start()
            fut.add_done_callback(lambda _f: late.cancel())
            async for ev in self._relay(fut, q, timeout, pool):
                yield ev
        finally:
            if fut is not None and not fut.done():
                # Nobody is listening any more (the tab was closed), so nobody is watching the
                # job's time limit either. Keep the limit: a job that hangs must not hold a
                # worker, and its turn, for ever.
                def overdue(fut=fut, pool=pool) -> None:
                    if not fut.done():
                        self._reset(pool, timed_out=True)
                t = threading.Timer(max(0.0, deadline - time.monotonic()), overdue)
                t.daemon = True
                t.start()
                fut.add_done_callback(lambda _f, t=t: t.cancel())
            if queued:
                # The turn goes back when the worker is really free. A job whose listener left
                # (the browser tab was closed) may still be running if it can't be cancelled.
                if fut is not None and not fut.done():
                    fut.add_done_callback(lambda _f: self._give_back())
                else:
                    self._give_back()
            if fut is not None and cancel is not None and not fut.done():
                try:
                    cancel.set()
                except Exception:  # noqa: BLE001 — the manager may already be shutting down
                    pass

    async def _relay(self, fut: Any, q: Any, timeout: float, pool: ProcessPoolExecutor | None = None) -> AsyncIterator[dict]:
        deadline = time.monotonic() + timeout

        def drain(block: bool) -> list:
            out = []
            try:
                out.append(q.get(timeout=0.25) if block else q.get_nowait())
                while True:
                    out.append(q.get_nowait())
            except (_queue.Empty, EOFError, OSError):
                pass
            return out

        while not fut.done():
            if time.monotonic() > deadline:
                self._reset(pool, timed_out=True)
                yield {"type": "error", "message": f"CAD operation exceeded {timeout:.0f} s and was terminated.",
                       "errors": []}
                return
            for ev in await asyncio.to_thread(drain, True):
                yield ev
        for ev in await asyncio.to_thread(drain, False):
            yield ev
        try:
            status, payload = fut.result()
        except Exception as e:  # BrokenProcessPool etc.
            self._reset(pool)
            yield {"type": "error", "message": f"CAD worker crashed: {e}", "errors": []}
            return
        if status == "ok":
            yield {"type": "result", "data": payload}
        else:
            errors, msg = payload
            yield {"type": "error", "message": msg or errors[0], "errors": errors}

    async def run(self, kind: str, *args: Any, timeout: float = TIMEOUT_S, wait: float | None = None) -> Any:
        """Run one job and return its result. `wait`: the longest to wait for a free worker
        (default WAIT_S, or LONG_WAIT_S for a long job); 0 means "only if one is free now"."""
        if not self.queued:
            return await asyncio.to_thread(self.run_sync, kind, *args, timeout=timeout)
        await self._turn(timeout > TIMEOUT_S, wait)
        self._longest = max(self._longest, timeout)
        # The turn goes back when the thread that waits on the worker ends, not when this
        # coroutine does: if the request is cancelled (the client went away), the job is still
        # running in its worker. A job cancelled before its thread started gives it back too.
        with self._lock:
            if self._threads is None:
                self._threads = ThreadPoolExecutor(max_workers=self.workers, thread_name_prefix="forge-cad")
            threads = self._threads
        try:
            cf = threads.submit(self.run_sync, kind, *args, timeout=timeout)
        except BaseException:
            self._give_back()
            raise
        cf.add_done_callback(lambda _f: self._give_back())
        return await asyncio.wrap_future(cf)

    def busy(self) -> bool:
        """Every worker has a job (so a new one would wait)."""
        with self._lock:
            return self._running >= self.workers

    def stuck(self) -> bool:
        """Every worker is taken and nothing has moved for longer than any job may run."""
        return self.busy() and time.monotonic() - self._moved > self._longest + 120

    def _give_back(self) -> None:
        with self._lock:
            self._running -= 1
            self._moved = time.monotonic()

    @property
    def _waiting(self) -> int:
        return len(self._q) + len(self._q_long)

    @property
    def _long_waiting(self) -> int:
        return len(self._q_long)

    def run_blocking(self, kind: str, *args: Any, timeout: float = TIMEOUT_S) -> Any:
        """Synchronous interpreter calls can wait in a thread, but never wait for
        admission on the event loop that may itself need to release a turn."""
        try:
            asyncio.get_running_loop()
        except RuntimeError:
            return asyncio.run(self.run(kind, *args, timeout=timeout))
        with self._lock:
            if not self._take_now(timeout > TIMEOUT_S, 0):
                raise CadBusy(BUSY_MSG)
        try:
            return self.run_sync(kind, *args, timeout=timeout)
        finally:
            self._give_back()

    def _take_now(self, long: bool, wait: float | None) -> bool:
        # Under the lock. A nonwaiting request never jumps either queue.
        if self._running >= self.workers or self._q or (self._q_long and (long or wait == 0)):
            return False
        self._running += 1
        self._moved = time.monotonic()
        return True

    async def _turn(self, long: bool, wait: float | None = None) -> None:
        """Wait until a worker is free and take it; CadBusy if too many are waiting or the wait is
        too long. The caller must give the turn back (`_give_back`). Jobs of a kind are served in
        arrival order, and a long job lets every waiting ordinary job go first."""
        me = object()
        mine = self._q_long if long else self._q

        def take() -> bool:  # under the lock
            first = not self._q and mine[0] is me if long else mine[0] is me
            if self._running < self.workers and first:
                self._running += 1
                self._moved = time.monotonic()
                return True
            return False

        with self._lock:
            if self._take_now(long, wait):
                return
            if wait == 0 or self._waiting >= QUEUE or (long and len(self._q_long) >= LONG_QUEUE):
                raise CadBusy(BUSY_MSG)
            mine.append(me)
        try:
            deadline = time.monotonic() + (wait if wait is not None else LONG_WAIT_S if long else WAIT_S)
            while True:
                with self._lock:
                    if take():
                        return
                if time.monotonic() > deadline:
                    raise CadBusy(BUSY_MSG)
                await asyncio.sleep(0.05)
        finally:
            with self._lock:
                mine.remove(me)

    def warm(self) -> None:
        futs = [self._get().submit(_job, "warm", ()) for _ in range(self.workers)]
        for f in futs:
            f.result(timeout=120)
        self._moved = time.monotonic()

    def shutdown(self) -> None:
        self._reset()
        for t in self._cleaning:
            t.join(6)
        with self._lock:
            threads, self._threads = self._threads, None
        if threads is not None:
            threads.shutdown(wait=False, cancel_futures=True)
        with self._lock:
            mgr, self._manager = self._manager, None
        if mgr is not None:
            try:
                mgr.shutdown()
            except Exception:
                pass


POOL = CadPool()
POOL_LONG = CadPool(LONG_WORKERS, queued=False)  # generative design only; started on first use
