# FORGE Systems: gallery screenshots

Captured 2026-12-08 and retaken on 2026-12-09 at `[revision omitted]` from the live site, https://34-9-229-137.sslip.io/systems, with no key and no model
(every number below is from FORGE's own code). Page shots are 1440 × 900 at device scale factor 2
(2880 × 1800 PNG), the phone shot 390 × 844 at 2×. Unedited; the two PDF pages are rendered from the
build package the site downloaded, at 200 dpi. 01 and 02 were retaken once more on 2026-12-09 from a local
production build of `[revision omitted]`, where the base has 17 rules between parts instead of 16. On 2026-12-11, 03 to 12 were
retaken from a local production build of `[revision omitted]` (`FORGE_SITE=http://127.0.0.1:3120`). 13 was rendered the same night from
a second package: the first, built on an overloaded Mac, had left the assembly view out of its drawing ("takes longer
than the 15 s allowed"). On 2026-12-13, 07 and 08 were retaken from a local production build of `[revision omitted]`
(`FORGE_SITE=http://127.0.0.1:3120`, backend on port 8120) so that they show the shaft and bearing checks.
On 2026-12-14, 01 to 11 were retaken from the live site at rc22 (`[revision omitted]`, `node shots/systems-live.mjs 01 … 11`, no key). 01, 02, 03, 08 and 11 differed from the committed files by 0.00 % of pixels at the 24/255 comparison threshold (not byte-identical); 04, 05, 06, 09 and 10 changed only in wording or small numbers (below); 07 shows the current 25-part gearbox with its Retention warning, and 10 now opens "Details" (the card is collapsed by default since the earlier capture). The [revision omitted] picture of 07 is kept as `07-gear-reduction-checks_[revision omitted].png`.

**Not retaken after the engineering fixes of 2026-12-14** (branch `a working branch`; see
`docs/evidence/eng-fix-2026-12-14.md`). The pictures below are still the rc22 captures. Once that branch is in a
release, these show something the site no longer shows, and need retaking before they are used:

- `01-robot-base.png`, `02-robot-base-exploded.png`, `04-wheel-diameter-change.png`, `11-phone-390.png`: the pill reads
  "8 of 9 checks pass, 1 warning" instead of "All 8 checks pass" (the ninth check, Torque through the flats, warns:
  122 MPa at the edge of each wheel's flat at twice the holding torque against 50 MPa for PETG, safety factor 0.41).
- `06-checks-formula-assumptions.png`: the two cards shown are unchanged; the list has one more card.
- `07-gear-reduction-checks.png`: "9 of 12 checks pass, 2 warnings, 1 without a result" instead of "9 of 10 checks pass,
  1 warning"; Shaft stress safety factor 2.31 instead of 4.63 (a factor of 2 is now assumed at the flat); Tooth strength
  2.1 instead of 4.2 (now at twice the holding torque); two new cards: Torque through the flats (warning, 0.29) and
  Motor shaft load (not checked: no sourced radial rating).
- `08-gripper-closed.png`, `09-gripper-open-full-travel.png`: "12 of 13 checks pass, 1 warning" instead of "All 12 checks
  pass"; Tooth strength 5.3 instead of 10.7; the new card Torque through the flats warns (0.48).
- `12-report-pdf-validation-page.png`: the validation report has one more check for the base (it comes after the six
  shown, so this page's rows are unchanged); the report is one page longer for each example (6, 7 and 7 pages).
- `03`, `05`, `10`, `13`: unchanged by these fixes (10's strength card gains one assumption line, the source of the
  50 MPa, under Details).

Retake: `cd frontend && node shots/systems-live.mjs` (or only some: `node shots/systems-live.mjs 05 10`).
The script takes pictures 01 to 11. The two PDF pages: shot 12 only saves the package under `.package/` (not committed); unzip it, then
`swift shots/render-pdf-page.swift REPORT.pdf 3 ../docs/screenshots/systems/12-report-pdf-validation-page.png 200` and
`swift shots/render-pdf-page.swift drawing.pdf 2 ../docs/screenshots/systems/13-drawing-pdf-exploded-parts-list.png 200`
(paths relative to `frontend/`; give the unzipped files' paths). Before using page 2, look at it: when projecting the
assembly's views runs past its 15 s allowance, as on an overloaded machine, the package's drawing has a page saying
so instead of the exploded view. `swift shots/render-pdf-page.swift <pdf>` alone lists the pages.

1. `01-robot-base.png`: the two-wheel robot base as it opens: 25 parts, 170 × 160 × 90 mm, "All 8 checks pass"; 7 made parts, 2 purchased motors, 16 screws chosen by FORGE and 17 rules between parts.
2. `02-robot-base-exploded.png`: the same base with the Exploded view slider at full: deck, brackets, motors, wheels, skids and screws moved apart.
3. `03-motor-fixed-by-source.png`: the left motor selected: "Purchased · 390 g (datasheet)", dimensions from "StepperOnline 17HS19-2004S1 drawing DWG A0842 rev 0" (FORGE's source label; the drawing number was not found on the drawing that was read), and the values "Fixed by its source" (flange 42.3, bolt square 31, shaft 5, holding torque 59 N·cm).
4. `04-wheel-diameter-change.png`: the left wheel's diameter set from 90 to 100: "Change applied; no check fails"; what else changed: both skid heights 8.35 → 13.35 and the right wheel 90 → 100, each with its rule, and (new since 2026-12-11) both motor screws, screw_1 and screw_2, ISO 4762 M3×12 → M3×16 (FORGE re-picks purchased parts from the new dimensions); the wheel reads 62.9 g; now 170 × 160 × 100 mm.
5. `05-refused-change-show-where.png`: the deck's width set from 120 to 40: "Change refused; nothing was changed", because 22 pairs of solids would overlap (the two motors by 58,523 mm³; the message now names parts "Left motor", "Right wheel" in words instead of ids), and "Show where" lighting the 18 parts involved on the unchanged model; the width still reads 120.
6. `06-checks-formula-assumptions.png`: the Checks tab, both calculated, with formula and assumptions: Tipping (tips beyond 47.3°, the duty asks for 5°) and Drive torque (7.8 N·cm needed per wheel; 41.2 N·cm by the motor maker's typical 24 V curve, 5.3 times; 59.0 N·cm holding torque at standstill, 7.6 times).
7. `07-gear-reduction-checks.png`: the single-stage gear reduction at rc22 (`[revision omitted]`, 2026-12-14): 25 parts (a printed spacer sleeve added), 120 × 84 × 93 mm, 581 g without the two bearings, "9 of 10 checks pass, 1 warning"; the Checks panel starts at the one warning, Held along the axis (Retention): the shaft is free toward bearing_back (−z) and only friction in the fit holds it, with the travel of each part along the axis; below it Shaft stress passes (calculated, safety factor 4.63, worst at 15.0 mm along the shaft; the output shaft is a bought hardened D-shaft) and Bearing load passes (safety factor 8.17). The earlier capture of `[revision omitted]` (24 parts, 582 g, steel shaft with a Shaft stress warning, gear mesh 47.250 mm apart, contact ratio 1.63, ratio 2.5 : 1, no overlap in 292 pairs) is `07-gear-reduction-checks_[revision omitted].png`; the Interference card now reads 317 pairs.
8. `08-gripper-closed.png`: the two-finger gripper, view turned to show the fingers, Open at 0°: 30 parts, 126 × 117 × 85 mm, "All 12 checks pass"; Jaw opening measured 10 mm back from the tips, 8.75 mm closed and 75.74 mm at 30°; Grip force calculated at the 40 mm object, at standstill with an assumed friction of 0.3: 3.68 N per finger, 2.25 times what 100 g needs.

9. `09-gripper-open-full-travel.png`: the same gripper with the Open slider at 30°, the fingers swung apart; the Jaw opening check beside it reads 8.75 mm closed and 75.74 mm with gear_a turned 30°, and says the fingers swing, so their faces tilt as they open.
10. `10-bracket-strength.png`: the left motor bracket's strength: Pass, calculated by finite elements at twice the static loads: 3.69 MPa (99th percentile von Mises; 9.98 MPa at the highest point, from the live server's mesh) against 50 MPa for PETG, safety factor 13.6 (5.0 at the highest point; 9.98 MPa there) where 2 is asked, with the card's Details opened; calculated movement 1.217 mm at most; formula and assumptions below.
11. `11-phone-390.png`: the robot base at phone width (390 × 844): the view, 170 × 160 × 90 mm, 25 parts, and the Parts, System, Checks and Parts list tabs.
12. `12-report-pdf-validation-page.png`: the first page of checks in the build package's `REPORT.pdf` (page 3 in the 2026-12-11 package): the validation report's first six checks (Mates to Tipping), each PASS with its basis (measured or calculated) and formula, and Wheels on their shafts and Tipping with their assumptions; the other checks are on the next page.
13. `13-drawing-pdf-exploded-parts-list.png`: page 2 of the build package's `drawing.pdf`: an exploded isometric with 10 numbered items and the parts list with the source of each part's dimensions; 25 parts: 7 made, 18 purchased; 170.0 × 160.0 × 90.0 mm.
