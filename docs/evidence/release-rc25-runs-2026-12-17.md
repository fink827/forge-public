# Release rc25: test runs (2026-12-17)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for part of the time, so the run times say little.

## Backend: the whole `tests` folder at `[revision omitted]`, in two halves

6,023 tests: **6,018 passed, 5 skipped, none failed**. A list of every test the folder holds at that commit was compared
with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 05:47 to 06:09 | `2355 passed, 1 warning in 1325.77s` |
| Half B: all other files, first part | 05:06 to 07:19 | 3,320 passed, 5 skipped, then **the process crashed** (below) |
| Half B: the file it crashed in and every file after it, in a new process | 07:21 to 07:43 | `343 passed, 4 warnings in 1286.46s` |

**The crash.** At 07:19 the test process ended with a segmentation fault in the CAD kernel's hidden-line drawing code
(`libTKHLR`, OpenCascade 7.9.3), during `test_the_package_with_strength_checks_the_gripper_inside_its_time_limit`. Thirteen tests
of that file had passed; they are counted only in the second run. The same test passed in the new process. A crash at the same
place was seen once before, on 2026-12-11. It has not been explained or fixed. On the server, drawings are made in a separate
worker process: such a crash ends that one request with an error, and a new worker takes the next.

The five skipped tests also skipped in rc24's run.

## Browser: all 30 spec files at `[revision omitted]`

`251 passed (1.1h)`, `3 skipped` (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none
failed, of 254. A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as
`docker-compose.prod.yml` sets on the live server.

`[revision omitted]` is one commit before `[revision omitted]`. Between them only three sentences changed in the product: the printing notes of
three everyday objects in `backend/forge/everyday_fun.py`.

The release commit itself adds only documents to `[revision omitted]`.
