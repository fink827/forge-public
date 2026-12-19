# Release rc21: test runs and deploy (2026-12-12, deployed 2026-12-13 UTC)

Summarised on 2026-12-13 from the raw logs on the development Mac (not checked in: they hold local paths and
server output). Only the summary lines and timings are copied here, word for word. The logs do not print a
commit, so the build each run used is known from the checkout it ran in, as noted.

## Backend tests (rc20 build, run on 2026-12-12)

Run in a checkout that was set to the rc20 build on 2026-12-12 at 20:31:30 -0500 and had no other change
(one entry in its history). The run started at 20:31 (its log: "got slot 1 at 20:31"). The suite is split in two
and run side by side.

- every `tests/test_*.py` except the systems files, last line:
  `1880 passed, 2 skipped, 6 warnings in 3678.20s (1:01:18)`
- `tests/test_systems_*.py`, `tests/test_mcp_systems.py` and `tests/test_security_review_2.py`,
  last line: `710 passed, 3 skipped, 1 warning in 4019.51s (1:06:59)`

Together: 2,590 passed and 5 skipped, 2,595 in all, none failed. The rc21 release build comes after the rc20
build and changes only four files, docs and browser tests, so the backend code tested is the backend code
released. The same run's browser part ("3 failed", "125 passed (56.1m)") was on the rc20 build and is
superseded by rc21 below.

## Browser tests (rc21 build, run on 2026-12-12)

Run in a checkout that was set to the rc21 release build on 2026-12-12 at 22:42:16 -0500 and had no other change
(one entry in its history). Started at 22:42 (its log: "got slot 1 at 22:42"), against a local
production build (backend 127.0.0.1:8081, frontend 127.0.0.1:3081) and a local database, never the live site.
The set run is `e2e/systems e2e/parts-faults e2e/review e2e/fea e2e/core e2e/parts.spec e2e/judge
e2e/requirements`.

- first line: `Running 128 tests using 1 worker`
- last lines:
  `1 failed`
  `[chromium] › e2e/fea.spec.ts:202:5 › FEA: a face can be put on a sliding support, and a face has one role at a time`
  `127 passed (56.2m)`

Rerun of the one that failed (same checkout and ports, `--repeat-each 3 --retries 0`), started at 23:39:

- `Running 3 tests using 1 worker`, three lines `✓ … fea.spec.ts:202:5 …` (7.2s, 6.2s,
  6.0s), last line `3 passed (20.7s)`

## Deploy

The deploy log (2026-12-12 23:51 -0500): the backend, frontend and Caddy containers up, the backend
"(healthy)", and `DEPLOYED_COMMIT` read back as the rc21 release build (the deploy script writes it from the
short commit id of `main` when it copies the code). The three examples were built at start-up
("Example ready: Two-wheel robot base (12.1 s)", "Single-stage gear reduction (14.0 s)", "Two-finger
gripper (26.6 s)").

## Not covered

- The 11 browser tests outside the release set (139 in all) were not run in rc21.
- GitHub Actions results are not part of this record.
