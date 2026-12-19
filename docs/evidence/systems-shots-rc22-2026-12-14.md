# Systems gallery retake and preflight at rc22 (2026-12-14)

Branch `a working branch`, from `main` = `[revision omitted]` (rc22). Live site https://34-9-229-137.sslip.io (keyless).

## Screenshots
`cd frontend && node shots/systems-live.mjs 01 … 11` against the live site (236 s). Script changes: 07 now scrolls the
Checks panel to the Retention card (`sys-check-retention`, shown as "Held along the axis"); 10 opens the strength card's
"Details" (collapsed by default now). Compared with the committed pictures (pixels differing by more than 24/255):

| Shot | Result |
|---|---|
| 01, 02, 03, 08, 11 | 0.00 % differ: not stale |
| 04 | stale in the panel: both motor screws now go M3×12 → M3×16, wheel 62.9 g. Retaken |
| 05 | stale in wording: the refusal text names parts in words. Numbers unchanged (22 pairs, 58,523 mm³, 18 parts). Retaken |
| 06 | punctuation only; numbers identical. Retaken |
| 07 | stale (24 parts, steel shaft). Retaken: 25 parts, Retention warning, Shaft stress SF 4.63, Bearing load SF 8.17. Old kept as `_[revision omitted]` |
| 09 | view angle differs, numbers identical (8.75 / 75.74 mm). Retaken |
| 10 | live mesh: SF 13.6 (was 13.5), highest point 9.98 MPa / SF 5.0 (was 9.82 / 5.1). Retaken with Details open |
| 12, 13 | PDF pages, not covered by the shots script; not retaken (package built 2026-12-11; a new package was not downloaded) |

`docs/screenshots/systems/README.md` captions 04, 05, 07, 10 and the provenance paragraph were updated.

## Checks
- `python3 scripts/preflight_video.py` (live): **GO. Every number the script says matches the site.** Timings: robot base 8.6 s,
  wheel 90→100 8.4 s, deck 40 refused 7.7 s, build package 34.8 s, strength coarse 21.7 s.
- The repo has no separate gallery-check script: the gallery check is the script's own pixel-spread check of each 3D view
  (all 11 saved, canvas stdev 35–89) plus the comparison above.
