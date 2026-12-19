# Release rc28: test runs (2026-12-18)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). Other jobs ran beside the suites
for part of the time, so the run times say little.

## Backend: the whole `tests` folder at `[revision omitted]`

13,881 tests: **13,876 passed, 5 skipped, none failed**. A list of every test the folder holds at that commit was compared
with the logs: each one ran to its end.

| Run | Time (ET) | Result |
|---|---|---|
| Half A: test files starting with a to e | 09:33 to 12:42 | `9166 passed, 1 warning in 11311.44s` |
| Half B: all other files | 09:33 to 11:54 | `4710 passed, 5 skipped, 6 warnings in 8475.54s` |

The five skipped tests also skipped in rc27's run.

An earlier full run of this release, at `[revision omitted]`, found one failure, in both the Mac run and a Linux run on a second machine:
the tea-light shade's STL export was refused at a diameter of 109.619 mm (the mesh was not watertight). The shade's foot ring,
added after its edges were rounded, shared the body's inside cone, and at some sizes that seam broke the STL mesh: 14 of 121
diameters from 60 to 120 mm in steps of 0.5 mm failed. `[revision omitted]` makes the ring's inside straight up, so it shares no face with
the body; all 121 diameters then exported, and the wall check passed at the default, smallest and largest sizes with five
different samplings, on macOS and on Linux. That run was stopped once the cause was found and both halves were run again at
`[revision omitted]`.

Before release, every everyday object (358) was also exported as STL and 3MF at three seeded random sets of sizes, and the
objects new in this release at twelve: none failed. Three of the random size sets did not build; each is refused first by that
object's own size limits, with the reason, so no request can reach them.

## Browser: all 31 spec files at `[revision omitted]`

254 passed, 3 skipped (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), none failed, of 257.
A local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90` as `docker-compose.prod.yml` sets on
the live server. Run 12:44 to 13:31 ET, `254 passed (46.7m)`.

The release commit adds only documents to `[revision omitted]`.
