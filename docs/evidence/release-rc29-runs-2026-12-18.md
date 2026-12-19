# Release rc29: test runs (2026-12-18)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for part of the time, so the run times say little.

What changed since rc28: a figurine, figure, statue or statuette of an everyday object is read as that object; plain wordings
of a fidget spinner, fidget toy or yo-yo build it, while one asked for with a motor, battery, lights or remote control is still
refused; and the strength verdict's words no longer say "with margin" while the hot spot away from the supports and sharp
corners has a safety factor under 1.2 (no number changes).

## Backend: the whole `tests` folder at `[revision omitted]`

13,911 tests: **13,906 passed, 5 skipped, none failed**. A list of every test the folder holds at that commit was compared
with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 16:23 to 20:24 | `9166 passed, 1 warning in 14449.09s` |
| Half B: all other files | 16:23 to 19:09 | `4740 passed, 5 skipped, 6 warnings in 9967.40s` |

The five skipped tests also skipped in rc28's run.

A run of rc28's backend tests on Linux (a second machine, WSL Ubuntu) at `[revision omitted]` also passed every test, once the "._"
resource-fork files that copying from macOS had added were removed (they are not UTF-8 and stopped five source-scanning
tests; they are not part of the repository).

## Browser: all 31 spec files at `[revision omitted]`

254 passed, 3 skipped (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none failed, of 257.
A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as `docker-compose.prod.yml` sets on
the live server. Run 19:09 to 20:12 ET, `254 passed (1.0h)`.

The release commit adds only documents to `[revision omitted]`.
