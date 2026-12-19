# Release rc26: test runs (2026-12-17)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for most of the time, so the run times say little.

## Backend: the whole `tests` folder at `[revision omitted]`

10,082 tests: **10,077 passed, 5 skipped**. One of the 10,077 failed in the full run and passed when it was run again (below).
A list of every test the folder holds at that commit was compared with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 12:10 to 14:04 | `5805 passed, 1 warning in 6842.88s` |
| Half B: all other files up to `test_systems_printing.py` | 12:42 to 15:11 | `3661 passed, 5 skipped, 3 warnings in 8953.69s` |
| The files after it, in a second process to save time | 14:05 to 15:14 | `1 failed, 610 passed, 4 warnings in 4168.39s` |
| The one failure, alone on a quiet machine | 15:14 to 15:15 | `1 passed, 1 warning in 43.94s` |

Half B was stopped by hand when it reached the files the second process ran.

**The failure.** `test_route_puts_strength_into_the_package_only_when_asked` got a 504 reply: building the robot chassis package hit
the server's own time limit. The load on the machine was far above its number of cores at that time. The same test passed twice
afterwards. On an overloaded server a visitor would get the same reply, which asks them to try again.

The five skipped tests also skipped in rc25's run.

## Browser: all 31 spec files at `[revision omitted]`

254 passed, 3 skipped (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none failed, of 257.
A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as `docker-compose.prod.yml` sets on
the live server.

`[revision omitted]` is one commit before `[revision omitted]`. Between them only one product file changed: `backend/forge/everyday_figures.py`, where a
branded toy name no longer builds a ball.

The release commit itself adds only documents to `[revision omitted]`.
