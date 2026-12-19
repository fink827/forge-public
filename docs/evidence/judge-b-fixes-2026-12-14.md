# Judge's pass of 2026-12-14, group B fixes

Branch `a working branch` from `main` = `[revision omitted]` (rc22).
No deploy was made: the VM keeps the old defaults until `docker-compose.prod.yml` is deployed.

| Finding | Change |
|---|---|
| M1 | The website's times come from `FORGE_GENERATIVE_TIMES` (`docker-compose.prod.yml` default → `/api/health` `host.generative_times` → the Resolution buttons in `Generative.tsx`; the MCP tool's `typical_times`). Draft is now "≈ 4 min" (was "≈ 2½ min"); Fast stays "≈ 7 min"; `FORGE_DEMO_MINUTES` 5 → 6. Basis: the judge's live Draft run on 2026-12-14, 164 s optimising + 5 s meshing + 61 s verifying = 230 s (the demo took about 6 min); 154 s on 2026-12-02 (`host-timing.md`) was before the sizing and checks added since. Fast was 428 s on 2026-12-02 and was not re-timed. The server must be redeployed for the site to show it. |
| M2 | `topopt/problem.py: coarse_walls_note` words the coarse-voxel note by what the server offers: on the website Draft says "only a coarse look … Fast resolves them better. The desktop app also offers High."; never "meaningful". |
| L1 | `ApiKeySettings` (Assistant panel, sketch card, Settings) defaults to Google Gemini when the server has no model of its own and the visitor has not chosen a provider before; every provider stays listed. |
| L3 | One name, "Held along the axis": the example description, the package's "not covered" line, ARBITER and SYSTEMS_SHOTS docs, DEVPOST. |
| L4 | Systems: the header title is the page's `<h1>`; an open design in Parts has a screen-reader `<h1>`; the Systems panel tabs are a `tablist` with `role="tab"`/`aria-selected` and a `tabpanel` (`aria-current` kept); the 3D view has an accessible name. The part list already marks the selected part with `aria-current`. |
| L6 | `lib/paramApplies.ts`: a Custom part with a box base lists length, width, height; a cylinder diameter, height; a tube diameter, inner diameter, height. Revolve, loft and sweep list everything. In Parts and in Systems. |
| L7 | The motor's source now says "(FORGE's label: the drawing number was not found on the drawing that was read)"; it is in the page, `bom.csv`, drawing and report. Gallery picture 03 shows the old text. |
| L8 | `ViewGizmo`: under 640 px wide the axis gizmo is at the top-right instead of the bottom-right. |

Tests added: `backend/tests/test_topopt_coarse_note.py` (4), `test_host_settings.py::test_the_websites_stated_times_follow_the_live_measurement`, an assertion in `test_systems_validate.py`, `frontend/e2e/judge-b-1214.spec.ts` (4) and a test in `e2e/llm-providers.spec.ts`.

Test runs (this branch, local production build, backend 8086 / frontend 3086): backend `test_host_settings`, `test_topopt_coarse_note`,
`test_systems_validate`, `test_topopt_problem`, `test_systems_api`: 63 passed. Browser: `judge-b-1214`, `llm-providers`, `systems`,
`systems-faults`, `parts-faults-a11y`, `parts`, `judge-1211`: 70 passed, 2 skipped (the stub-provider tests), 1 failed: judge-1211's recorded-Architect
test, which edited `#sys-length` on the recorded shaft. L6 no longer lists that box field for a cylinder base, so the test now edits the
pinion's face width (the faked change response names it too); every assertion is unchanged. It passes (2.2 min). The full suites were not run.

## Codex review of [revision omitted] (HOLD), fixes
- **High (L6 hid inputs that links read):** in Systems a value is listed whatever the base shape if a link (`build.driven[*].reads`) or a feature expression reads it (`paramApplies(…, readBy, partId)`, `readByExpressions`). Test: `frontend/config-tests/param-applies.test.mjs` (`npm run test:config` now runs every `config-tests/*.test.mjs`).
- **Medium (recording test):** the faked `ok: true` is gone. The test edits the back plate's length 160 → 164 against the real backend (accepted; the front plate follows) and asserts the value and the change card. The pinion's face width, which I had used, is refused by the backend (gear and shaft overlap).
- **Medium (tabs):** arrow keys, Home and End move and select, with a roving tabindex; test in `judge-b-1214.spec.ts`.
- **Medium (coarse note):** the problem knows an explicit budget and a grid set by the minimum member size (`member_limited`); the note names the budget, or says no preset changes a member-limited grid, and says finer presets "give smaller voxels" rather than that they "resolve the walls". Tests in `test_topopt_coarse_note.py` (7).
- **Low (gizmo vs highlight banner):** on Systems at phone width the gizmo is at the right edge above the status chip (below the banner's rows), not at the top; Parts keeps the top-right. Browser test measures it.
- **Low (recording guide):** the dated 2026-12-05 walkthrough keeps "≈ 2½ min", with the new default stated beside it.

Runs: backend `test_topopt_coarse_note`, `test_topopt_problem`, `test_host_settings` 34 passed; browser `systems`, `systems-faults`, `parts-faults-a11y`, `llm-providers`, `parts`, `judge-b-1214` 64 passed, 2 skipped (stub provider), and the `judge-1211` recorded-Architect test 1 passed; `npm run test:config` 8 passed.

## Codex round 2 ([revision omitted]), decisions and fixes
- **High:** Systems' Part tab lists every value again, as at rc22; the base-shape filter stays only on the single-part page (`Parameters.tsx`). The link/expression-reading code (`readByExpressions`) and its tests are removed. Test: `judge-b-1214.spec.ts` "Systems lists every value of a Custom part" (the gripper's box-based Finger A shows Diameter and Inner diameter too); `config-tests/param-applies.test.mjs` keeps the Parts rules.
- **Medium (coarse note):** the builder's grid fitting is now a function (`fit_grid`); when the voxels are coarse the note names a preset only if fitting THAT preset's budget gives voxels at least 2 % smaller for this run, with the computed size ("Fast would give 1.29 mm; High would give 0.81 mm (desktop app)"). Otherwise it says nothing about presets, so a member-size-limited grid gets no promise. Tests: `test_topopt_coarse_note.py`.
- **Low (gizmo in a short canvas):** the Systems gizmo's lift is clamped so its centre stays 48 px inside the canvas; browser test at 568 × 320.

Runs: backend `test_topopt_coarse_note`, `test_topopt_problem` 26 passed; browser `judge-b-1214` 7 passed; `systems`, `parts-faults-a11y`, `parts`, `llm-providers` 29 passed with 5 timeouts while the Mac's load average was about 27 (other sessions): the CAD limit of 90 s returned 504 on the server's builds. The five were rerun on my backend with `FORGE_CAD_TIMEOUT=400 FORGE_QUEUE_WAIT=400` (a test-environment setting only; no assertion changed) and passed: `systems` (robot base, save/share, gear reduction, gripper), `parts` (inch and fine thread) and `judge-1211` (recorded Architect, real edit); the robot-base `systems` test failed once more on the same timeout, then passed (6.8 min) on a correctly started backend.
