# Release rc27: test runs (2026-12-17)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for most of the time, so the run times say little.

## Backend: the whole `tests` folder at `[revision omitted]`

13,128 tests: **13,123 passed, 5 skipped, none failed**. A list of every test the folder holds at that commit was compared
with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 19:08 to 22:34 | `8671 passed, 1 warning in 12355.18s` |
| Half B: all other files, up to `test_refusal_help.py` | 19:29 to 20:03 | 2,283 passed, none failed, then stopped by hand |
| Half B from `test_refusal_help.py` to the end | 20:06 to 22:15 | `2186 passed, 5 skipped, 4 warnings in 7780.32s` |

Half B was stopped by hand when it reached the files a second machine was to run; that machine went off the network, so the
Mac ran those files itself. 17 tests at that join ran in both parts and passed in both.

The five skipped tests also skipped in rc26's run.

An earlier full run of this release, at `[revision omitted]`, found seven failures in the backend and three in the browser; all were fixed
before `[revision omitted]` (a hinge's "leaves" read as a new leaf, the dragon used its whole feature budget so a hole could not be added,
two modules failed when loaded first, "a desk organizer" no longer built the storage bin, and four tests whose expectation the
release changed on purpose).

## Browser: all 31 spec files at `[revision omitted]`

254 passed, 3 skipped (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none failed, of 257.
A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as `docker-compose.prod.yml` sets on
the live server. Run 22:35 to 23:41 ET, `254 passed (1.1h)`.

`[revision omitted]` differs from `[revision omitted]` only in three browser test files: the thing FORGE cannot make in them is now "a model zeppelin",
because "a model dragon" builds a dragon in this release.

## After both runs: one reading rule

A code review of `[revision omitted]` found that "make the leaves" and "the leaves", with nothing open, no longer made a leaf (the rule that
sends "make the leaves 10% thicker" to an open hinge was too broad). The release narrows that rule to a size change after
"leaves", and lets "autumn leaves" make a leaf as "autumn leaf" did. One line of `backend/forge/everyday_toys3.py` changed. The
test files that read these words were run again on the change: `tests/test_everyday_toys3.py`, `test_judge_pass.py`,
`test_phrasing.py` and `test_r7_fixes.py` gave `567 passed`, and `tests/test_everyday.py -k "leaf or corpus or hinge"` gave
`352 passed`. The review then gave GO.

Apart from that line, the release commit adds only documents to `[revision omitted]`.
