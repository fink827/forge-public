# Release rc30: test runs (2026-12-19)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for part of the time, so the run times say little.

What changed since rc29: a request written as "a stand for my controller", "a clip for my cables" or "a toy for my cat" is
read as the everyday object turned round ("a controller stand"), only when the request as written names no object FORGE
makes; any size given is kept. "A tag for my keys" is now read as a key tag (it was read as "a keys tag").

## Backend: the whole `tests` folder at `[revision omitted]`

13,934 tests: **13,929 passed, 5 skipped, none failed**. A list of every test the folder holds at that commit was compared
with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 00:38 to 04:56 | `9166 passed, 1 warning in 15448.31s` |
| Half B: all other files | 00:38 to 03:34 | `4763 passed, 5 skipped, 6 warnings in 10532.69s` |

The five skipped tests also skipped in rc29's run.

## Browser: all 31 spec files at `[revision omitted]`

254 passed, 3 skipped (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none failed, of 257.
A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as `docker-compose.prod.yml` sets on
the live server. Run 03:34 to 04:41 ET, `253 passed (1.1h)`, with one failure: in `e2e/demo-1216.spec.ts`, "when the fine mesh
does not finish, the caption says which mesh answered" timed out waiting for the tour to leave the robot base page (a step
rc30 does not change), while half A of the backend tests was still running. Its spec file was run again at 04:42 with the
machine quieter (load 6.2): `10 passed (4.6m)`, that test included. It is counted as passed after a rerun.

The release commit adds only documents to `[revision omitted]`.
