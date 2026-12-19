# Test counts at rc23 (2026-12-14)

Release rc23, final commit of 2026-12-14 (19:17 -0500).

- **Backend, collected:** `cd backend && pytest --collect-only -q` on the rc23 final commit: `2700 tests collected`.
- **Backend, full run:** the last lines of the run's log (not committed; it holds local
  paths): `2695 passed, 5 skipped, 6 warnings in 10300.12s (2:51:40)`. The run started at 16:24 ET on 2026-12-14
  in the rc23 checkout; the log does not print a commit, and the rc23 branch received one more commit
  afterwards (the final commit, a rename of evidence files).
- **Browser, listed:** `npx playwright test --list` on the rc23 final commit: `Total: 182 tests in 21 files`.
- **Browser, run:** no complete rc23 browser run is recorded here (the full-run log is partial). The last
  complete browser run is rc22: 148 passed, 3 skipped, 1 failed
  (`docs/evidence/release-rc22-runs-2026-12-14.md`).
