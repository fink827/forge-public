# Release rc22: test runs, deploy and live checks (2026-12-14)

`rc22` is the version of `main` committed on 2026-12-14 at 03:04:45 -0500. Summarised on 2026-12-14 from the raw logs on the
development Mac (not checked in: they hold local paths and server output). Only the summary lines are copied here, word
for word. The logs do not print a commit, so the build each run used is known from the checkout it ran in: that checkout
was set to the rc22 build at 03:04:45 -0500 (its only change that day after the previous commit) and nothing was added
later, so every run below that started after 03:04:45 used the rc22 build.

## Backend tests (rc22 build, started 03:04:50)

Whole `tests` folder, one process. Last lines:

- `FAILED tests/test_speed_1211.py::test_strength_numbers_are_those_before_the_speed_ups[key1]`
- `1 failed, 2690 passed, 5 skipped, 6 warnings in 8306.72s (2:18:26)`

So 2,696 tests, and `pytest --collect-only -q` on the rc22 build on 2026-12-14 says `2696 tests collected`.

The one failure is a bit-for-bit comparison: the test asks for the same bracket peak stress to the last digit
(`rel=0`), and the run got 9.465201668402216 where the recorded value is 9.465201668405532 (a difference of 3.3e-12, about 4 parts in 10^13; the 12th decimal place)
 in the full run, whose start load average was 2.1 to 5 (from the run's log). Run alone on 2026-12-14 (`pytest tests/test_speed_1211.py::test_strength_numbers_are_those_before_the_speed_ups`,
the same checkout, the Mac's own Python): `3 passed in 68.73s`. It is a failure in the full run and a pass alone; it was not
loosened.

## Browser tests (rc22 build, started 03:04:50)

Against a local production build (backend 127.0.0.1:8081, frontend 127.0.0.1:3081) and a local database, never the live
site. All 19 spec files in `frontend/e2e/`. The run's log: `Running 152 tests using 1 worker`; last lines:

- `1 failed` (`e2e/generative.spec.ts:108:5 › generative design: mirror symmetry and a second load case; an asymmetric request is refused`)
- `3 skipped` (the three that need a stand-in model server, `e2e/stub-*.mjs`, which that run did not start)
- `148 passed (1.2h)`

Rerun of the generative file alone (started 05:35:39, same checkout, same ports): `3 passed (6.8m)`, including `generative.spec.ts:108:5`.

## Deploy and live check

The deploy log (the server's own log lines are stamped 2026-12-14 10:54 to 10:55 UTC, about 5:55 AM ET): backend,
frontend and Caddy containers up, the backend "(healthy)", and
`DEPLOYED_COMMIT` read back as the rc22 build. Examples built at start-up: "Two-wheel robot base (12.2 s)", "Single-stage gear
reduction (13.0 s)", "Two-finger gripper (20.6 s)". The live check printed: `robot_chassis 200 8.13 s {'pass': 8}`,
`gear_reduction 200 13.15 s {'warn': 1, 'pass': 9}`, `gripper 200 28.14 s {'pass': 12}`.

Checked again by the session that wrote this file on 2026-12-14: `ssh` to the VM read `DEPLOYED_COMMIT` = the rc22 build;
`GET /api/health` returned `"status":"ok","cad":"ok","db":"ok"`; the three examples were built through
`POST /api/systems/build` (that check's numbers are not reproduced here).

## Not covered

- GitHub Actions results are not part of this record.
- The run that failed in the backend suite is not counted as a pass.
