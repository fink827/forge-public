# Release rc24: test runs (2026-12-15)

Copied from the raw logs on the development Mac (not checked in: they hold local paths). The Mac was also running another
project's jobs for part of the time, so the run times say little.

## Full runs, on the build before the test edits (`[revision omitted]`, committed 2026-12-15 at 15:34 ET)

- **Backend** (whole `tests` folder, one process, 15:45 to 18:22 ET): `3303 passed, 5 skipped, 6 warnings in 9419.56s (2:36:59)`.
- **Browser** (all 24 spec files, a local production build and a local database, never the live site, `FORGE_CAD_TIMEOUT=90`
  as `docker-compose.prod.yml` sets on the live server, 18:28 to 19:44 ET): `Running 192 tests using 1 worker`;
  `2 failed`, `3 skipped` (they need a stand-in model server, `e2e/stub-*.mjs`, which the run did not start), `187 passed (1.2h)`.

## The two failures

| Test | What it read |
|---|---|
| `parts-faults-a11y.spec.ts:168`, share popover | The "Link copied" message is emptied and written again 120 ms later, so that a screen reader says every copy. The test read the list of changes once, before the second one |
| `systems.spec.ts:353`, "Show where" | After the highlight is switched off, the test read the 3D scene at once, before it was redrawn |

They are not random: run alone on the build before the edits (`[revision omitted]`), three times each on a quieter Mac, the first failed 2 of 3 and the second 3 of 3.
Both tests now wait (up to Playwright's 5 s) for the same end state they asked for before: the message emptied **and**
written again; no part highlighted **and** none dimmed. No code of the app changed for this.

With the corrected tests, on the build after the edits (`[revision omitted]`, 19:49 ET the same day: only documents and these two test files differ), both whole files:
`21 passed (13.2m)`.
