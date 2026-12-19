# FORGE: an engineering design studio

> Edit one part. See what changes across the machine.

> **About this copy.** This repository started as a one-commit public copy of the author's development repository, made on 2026-12-19, so it carries no history; commit numbers of that history are marked as omitted. Internal working notes and 3 files over 5 MB (`docs/demo/forge-demo.mp4`, `docs/evidence/generative/bracket_part.stl`, `docs/evidence/generative/bracket_part_stress.stl`; available on request) were left out; [`NOTICE.md`](NOTICE.md) covers third-party licences and binary distribution.

**[Try it live](https://34-9-229-137.sslip.io)** (no sign-in, no key) ·
**[Watch the 2:38 demo](https://youtu.be/JqgIGrEwemw)** ·
[Run it locally](#quick-start-local) · [Screenshots](docs/screenshots/) · [Evidence](docs/evidence/) ·
[Development timeline](docs/HISTORY.md)

![The built-in robot base pulled apart: 25 parts, checked by calculation and CAD measurement](docs/screenshots/systems/02-robot-base-exploded.png)

FORGE turns a sentence into editable CAD for a part or a small machine, and checks the result with
engineering code. FORGE's own code builds the solid with a CAD kernel (OpenCascade) and measures it. An ordinary build runs geometric and engineering checks; stress analysis (FEA) is run on request for supported cases. When an AI model is connected it proposes a specification, and engineering code checks it.

**See it in 30 seconds:** open the [live site](https://34-9-229-137.sslip.io) → **Open a whole machine: a
two-wheel robot base** → **Left wheel** → **Outer diameter** → 100 → Enter. The other wheel and both skids
follow, each with the rule that moved it. Make the deck too narrow and the change is refused, with the
parts that would overlap shown. The gear reduction and the gripper are linked just below that button.

| One edit, the linked parts follow | A stress check under the machine's own loads |
|---|---|
| ![Wheel diameter changed from 90 to 100 mm](docs/screenshots/systems/04-wheel-diameter-change.png) | ![Finite-element check of a motor bracket](docs/screenshots/systems/10-bracket-strength.png) |

## What is in it

- **Single parts** start from plain language and become real, parametric B-rep solids built by the
  OpenCascade kernel (17 part types: wheels, brackets, gears, pulleys, enclosures, threaded fasteners, sheet
  metal and more). You can edit them conversationally or through their parameters, run a finite-element
  stress analysis ("will it hold 5 kg?"), watch gears and belt drives move at the correct ratio, and export
  STEP, STL and 3MF files (each checked after export), plus PDF drawings and a BOM.
- **Three built-in machines** (a robot base, a gear reduction, a gripper) where dimensions are linked
  between parts, every change is rebuilt and checked, and a build package comes out as one zip. They are
  built-in designs, written into the code during development with Claude Code; the model in the app did not
  generate them. They are checked by calculation and CAD measurement and have not been built or tested.
- **Engineering checks written for this project:** finite-element stress analysis tested against
  closed-form answers, topology optimisation, assembly overlap and mate measurement, design-review fixes
  that are re-checked on the rebuilt part. This is deterministic code, not AI.
- **A toolbox for AI agents:** FORGE is an MCP server (14 single-part tools and 7 for whole machines).
  On 30 held-out design briefs a model using them passed 51 of 55 runs (29 of 30 on the first attempt), graded on the saved design
  by FORGE's code ([method and every transcript](docs/evidence/agent/README.md)).
- **Tests:** 13,934 backend tests and 257 browser tests ([how to run them](#tests)).

**Who it's for:** makers, students, robotics teams and hardware founders who need a bracket, gear,
pulley, enclosure or fastener they can print or machine, without CAD skills.

## How it was built

One student built FORGE from Nov 7, 2026. I chose what to build, set the engineering rules and tested it.
AI coding tools wrote most of the code under my direction: **Claude Code** (as of 2026-12-19, 874 of the 880 commits that are
not merges carry its co-author line) and **OpenAI Codex** for reviews, plans, some tests and a few first
drafts. Neither is part of the app. Libraries and licences: [`NOTICE.md`](NOTICE.md). The commit timeline is in
[`docs/HISTORY.md`](docs/HISTORY.md). FORGE is entered in several student hackathons in December 2026.

## Limits

Nothing FORGE designed has been physically built or tested. Every result is a CAD measurement or a
calculation; the stress analysis is linear-static and isotropic. What is measured, what is estimated and
what has not been run with a real model is listed under [Feature status](#feature-status).

The weakest place found so far is the flat in a printed wheel or gear bore. "Torque through the flats" estimates
what it carries at twice the motor's holding torque, and it warns on all three built-in machines: a real build
wants a metal or clamping hub there. "Gears on their shafts: pass" means the geometry fits, not that the bore is
strong enough.

**Results in detail:**

- **An AI model as the design engineer, measured on single parts:** a model with FORGE's 14 single-part
  MCP tools gets a written brief, and FORGE's checker grades the saved design, not the model's words. On
  30 held-out briefs, Gemini 3.5 Flash-Lite on a free-tier key passed **51 of 55 runs** (29 of 30 first,
  22 of 25 on a repeat that the free daily quota cut short). A re-run on 2026-12-06 after one tool fix
  passed 28 of 30 ([27 of 30](docs/evidence/agent/test/recheck-2026-12-11.md) after its five designs with a load were checked again on 2026-12-11), one fewer pass than the first attempt; these runs do not establish the fix's effect on the pass rate. Both
  figures were graded by FORGE's code of their own dates (2026-12-05 and 12-06),
  before the stricter checks of 2026-12-08, and were not fully regraded (the 2026-12-11 recheck of thirteen saved load designs is described just above).
  [Every transcript](docs/evidence/agent/README.md), [one run as a picture](docs/screenshots/34-ai-design-run.png).
- **A model designing whole machines:** in the first held-out set, 7 of 11 designs passed the build and the benchmark's requested-number checks and the one impossible request was declined; the second set scored 11 of 13 on its machine criteria and 5 of 13 on post-run geometry grading; limits under [Systems](#systems-several-parts-as-one-machine).
- **Requirements the part is held to:** type *"it must hold 8 kg with a safety factor of 2 and weigh
  under 12 g"* and every version is measured against it. **Meet the requirements** (a fixed search with
  FEA, no AI) met 19 of 30 held-out briefs on 2026-12-06, and 18 of 30 in two re-measures on newer code on a busy
  machine, where one bracket ran out of time ([evidence](docs/evidence/solver/README.md), [re-measure](docs/evidence/solver/remeasured-2026-12-11.md)). **Design it for
  me** gives the job to a model on your own key; that button has only been tested against a scripted
  stand-in.
- **Sketch to CAD:** a vision model on your own key copies the numbers from a photographed sketch and you
  confirm every one before the part is built. Gemini got 33 of 33 held-out pictures right, but a script
  drew them, in the same layouts as the development set: **no real handwriting has been measured yet**
  ([evidence](docs/evidence/sketch/README.md)). Without a key, "Start from a sketch" has an example whose
  AI answer is a recording; its form and build are live.
- **In-app AI, stated plainly:** with your own key a model reads your requests. Gemini has run for real
  (60 of 62 held-out requests read completely right, [evidence](docs/evidence/assistant/README.md)); the
  Claude-key path is unit-tested against a stand-in but has **not been run with a real key**. Without a
  key (the website, and the request typed in the video, whose AI clip is Claude Code using FORGE's MCP tools) an offline
  rule-based parser reads them, and the app says so.
- **Engineering that is checked:** FEA validated against closed-form solutions, generative design
  given an attempted independent analysis, and scripts in [`docs/evidence/`](docs/evidence/) that regenerate the
  engineering results in the write-up.
- **AR:** open a share link on an iPhone or iPad and tap *View in AR* (the USDZ files pass Apple's
  `usdchecker`; not yet tried on a physical device).


## Try it

| Way | What you need | How |
|---|---|---|
| **Website** | A browser | **[34-9-229-137.sslip.io](https://34-9-229-137.sslip.io)**. No sign-up; press "Run the guided demo" or type a request. It runs on a small 2-vCPU server, where generative design offers Draft and Fast (about 4 minutes at Draft on the 2026-12-14 check); the desktop app also runs High. |
| **Desktop app** | macOS on Apple Silicon | No download is published, and no signed build exists. The desktop app is built from this repository with one command (see [desktop/README.md](desktop/README.md)); a build is about 520–540 MB and needs nothing installed first. |
| **Docker** | Docker Compose ≥ 2.24 | `docker compose up --build`, then http://localhost:3000 ([below](#docker)). |
| **From source** | Python ≥ 3.10, Node ≥ 20 | [Quick start](#quick-start-local) below. |

Every way runs without an API key: requests are read by FORGE's offline parser. When a request names no part FORGE makes, the parser (fixed rules, not AI) says what FORGE makes, asks what the part needs to do, and offers parts that build. To have an AI
model read them instead, paste your own key in **Settings**: a free Google Gemini, Groq or
OpenRouter key, or an Anthropic key ([who pays](#api-keys-and-who-pays)).

```
 Browser (Next.js · React Three Fiber · Zustand)
    │  /api/*  (Next rewrite proxy — the server's own keys never reach the browser)
    ▼
 FastAPI ──► AI interpreter ──► DesignAction (JSON-schema structured output)
    │           ├─ Claude (Anthropic SDK)             │
    │           ├─ Gemini / Groq / OpenRouter (OpenAI-compatible)
    │           └─ deterministic rule-based parser     ▼
    │                                      merge + Pydantic + template constraints
    │                                                  │  (errors fed back to the LLM, ≤2 repairs)
    ▼                                                  ▼
 SQLite (projects, immutable versions, chat)   CAD worker pool (separate processes, hard timeout)
                                                 CadQuery → OpenCascade B-rep
                                                   ├─ tessellation (BRepMesh) → viewer
                                                   ├─ analysis (mass props, ray-cast walls, overhangs)
                                                   ├─ HLR drawings (front/top/right/iso, dimensioned)
                                                   ├─ FEA: gmsh tets → P2 elements → AMG-CG solve
                                                   ├─ generative design: voxel SIMP → marching cubes → gmsh tets → the same FEA
                                                   └─ STEP / STL / 3MF export → read back & check (STEP re-import and solid checks, STL mesh checks, a basic 3MF archive and triangle check)
```

## Systems: several parts as one machine

Press **Open a whole machine** on the start screen (`/systems`). A system is a specification of parts, links
between their parameters, mates between their interfaces, joints that cut holes where hardware sits,
and a duty to check it against. Code: `backend/forge/systems/`.

- Three built-in examples, not generated by the Architect: a two-wheel robot base, a single-stage gear
  reduction, a two-finger gripper. All three go through the same build code; none has been built physically.
- An edit travels through the links and is rebuilt and checked before it is kept; a change that
  makes parts overlap or breaks a mate is refused with the reason.
- Purchased hardware (a StepperOnline NEMA 17, ISO 15 bearings, ISO 4762 socket head screws, ISO 4026
  set screws) carries its source, and the values from that source cannot be edited. A generic NEMA 17
  has a few open values (length, mass, torque) for your own motor's datasheet.
- Checks state their basis: measured on the solids, calculated, or not checked, with a formula and
  assumptions where they have them. The gearbox and the gripper also get calculated "Shaft stress" (an elastic yield screening of the
  output shaft, section by section, for stepped shafts of coaxial cylinders and flats only; a chamfer, fillet, cone, rounded groove or cross hole in a loaded stretch makes it "not checked") and "Bearing load" checks; the gearbox's bought hardened D-shaft passes it (the 1700 MPa yield is Ovako's for 100Cr6, assumed from the seller's hardness) while "Held along the axis" (Retention in the code) warns that nothing clamps that shaft, and its 34 mm end-reaching flat is FORGE's assumption (the seller gives only the 1 mm depth); the gripper's screened shaft is its pivot shaft; the bearing verdict assumes an SKF 625-2Z or a
  bearing rated at least as high, and an unrated bearing leaves the combined verdict "not checked" unless a rated bearing already fails. The robot base's drive check uses the motor maker's
  speed-torque curve; the gearbox and the gripper are judged on holding torque. A failed fit,
  ground or clearance check blocks a change; too little torque or grip is shown and does not.
- A made part's strength under the system's loads runs by FEA on request, where FORGE can work the
  loads out: the robot base's deck and brackets, the gearbox's front plate, and the gripper's front plate and
  two fingers. The gripper's loads are the motor's holding torque through the gears at standstill (no mesh
  loss), the friction at the object, a load factor of 2, and the weights: on the plate, for any direction
  of gravity (worst case at each point, with the whole axial thrust on the bearing seat's lip and with none); on a finger, left out as under
  5 % of its smallest load. The rest, including the gripper's back plate, gears, shaft and spacers, say "not
  checked" and why.
- The build package is one zip: assembly STEP, STL and STEP per made part, print-ready STL files with
  `PRINTING.md`, `drawing.pdf` (the assembly, then a dimensioned sheet for each made part with a hole
  table, where they can be projected), `REPORT.pdf`, parts list, assembly steps, validation report and the specification
  (`system.json`).
- The Systems Architect lets a model (your own Gemini, Groq or OpenRouter key) propose a system that
  FORGE then builds and checks, for up to six proposals by default. It accepts a proposal that builds
  with no failed check; the benchmark also compares the request's numbers with the design. Measured on 2026-12-08 with
  `gemini-3.5-flash-lite` on a free key, each request sent once: **8 of 12** on a held-out set written
  before any change and run once (7 of 11 designs, and one impossible request correctly declined). The
  development set passed 8 of 8, but the code was changed until it did, so that is not a success rate.
  Five of the 7 passing designs carry warnings. Two corrections made after the held-out run were not measured. Method, failures and limits:
  [`docs/evidence/systems/ARCHITECT.md`](docs/evidence/systems/ARCHITECT.md).
- The same build, change, strength and save steps are MCP tools ([below](#use-forge-from-claude-or-another-model-mcp)).

Tests: `backend/tests/test_systems_*.py`, `backend/tests/test_mcp_systems.py`,
`frontend/e2e/systems.spec.ts`, `frontend/e2e/systems-faults.spec.ts` and `frontend/e2e/systems-start.spec.ts`
(start from a single plate, edit, save, reopen, export, and a refused starter build that leaves the saved
system unchanged). OpenAI Codex reviewed the code
and wrote some of the tests (`test_systems_codex_*.py`).

## Use FORGE from Claude or another model (MCP)

FORGE is also a [Model Context Protocol](https://modelcontextprotocol.io) server, so a model can
design with FORGE's 21 tools. Fourteen are for single parts:

| Tool | What it does |
|---|---|
| `list_part_types`, `describe_part_type` | the part catalog and each part's parameters |
| `build_part` | build a part and measure it (size, mass, checks) |
| `check_strength` | FEA for a load: safety factor and deflection |
| `size_for_load` | change the part's dimensions until it carries a load |
| `check_requirements` | grade a design against written requirements (mass, size, strength, checks) |
| `fix_warnings` | apply the design review's verified fixes |
| `start_generative`, `generative_status` | topology optimisation as a background job |
| `check_assembly` | mates and interference between an assembly's parts |
| `flat_pattern` | the unfolded sheet-metal outline |
| `compare_designs` | what differs between two designs |
| `natural_frequencies` | modal analysis |
| `save_design` | a link with a 3D view and STEP/STL downloads; with `requirements`, the page shows whether the design meets them |

Seven are for systems, several parts designed as one machine:

| Tool | What it does |
|---|---|
| `list_example_systems`, `list_hardware` | the example systems; the purchased parts, each with the source of its dimensions |
| `describe_system_format` | how to write a SystemSpec (generated from the code that builds it) |
| `build_system` | build and check a whole system: size, mass, parts list, every check with its basis, and its assumptions where it has them |
| `change_system` | change it as one transaction: what else followed, or a refusal with the reasons and the parts involved |
| `check_system_strength` | FEA of one made part under the loads the system puts on it; "unknown" when they can't be derived |
| `save_system` | a link to the system in 3D and a link to its build package (zip) |

No real model has used these seven yet. A recorded session with them, made by a script:
[`docs/evidence/systems/mcp_session.md`](docs/evidence/systems/mcp_session.md).

The model runs on your side (your own Claude, or any MCP client); FORGE holds no key and calls no
model. The tools are deterministic engineering code; FORGE's tool results provide the engineering numbers, and the benchmark grades the saved design independently of the model's answer.

```bash
claude mcp add --transport http forge http://127.0.0.1:8000/api/mcp
```

That is the address of a local backend (`backend/run.sh`); the desktop app's is
`http://127.0.0.1:47800/api/mcp` and the website's `https://34-9-229-137.sslip.io/api/mcp`. In the
Claude apps, add the same address as a custom connector. Then ask, for example: *"Design a PETG
wall bracket for a shelf that holds 4 kg, check it with a safety factor of at least 2, and give
me the link."* A recorded real run of exactly that request, every tool call and result unedited:
[`docs/evidence/mcp/agent-run-shelf-bracket.md`](docs/evidence/mcp/agent-run-shelf-bracket.md).
Transport: Streamable HTTP, stateless JSON (`backend/forge/routes/mcp.py`, tests in
`backend/tests/test_mcp.py`, `test_mcp_full.py` and `test_mcp_systems.py`).

### The design-brief benchmark

How well does a model do as the design engineer? `backend/scripts/agent_bench.py` gives a model a
written brief and the 14 single-part tools, lets it design and save a part, and then grades the **saved
design** with `check_requirements`, whatever the model claimed. The 40 briefs
(`backend/scripts/agent_briefs/`: 10 for development, 30 held out) were committed before any
model ran, each with a witness design proving it can be met. Any OpenAI-compatible endpoint works
(a hosted free tier, or a local `llama-server`); the key is read from `backend/.env` and never
written.

```bash
cd backend
.venv/bin/python scripts/agent_bench.py run --set test --forge http://127.0.0.1:8000 \
  --base-url https://generativelanguage.googleapis.com/v1beta/openai --model gemini-3.5-flash-lite --key-env GEMINI_API_KEY
.venv/bin/python scripts/agent_bench.py grade --set test --forge http://127.0.0.1:8000
.venv/bin/python scripts/agent_bench.py evidence --set test
```

The recorded runs were made before the systems tools existed. A server now offers those too, and its
instructions mention them; `--tools` with the 14 names offers the same tools as then.

Results, method and every transcript: [`docs/evidence/agent/`](docs/evidence/agent/README.md).

## Quick start (local)

Requirements: Python ≥ 3.10 (tested on 3.14) and Node ≥ 20. Every command in this README runs from
the repository root (the folder `git clone` made). The two servers need a terminal each.

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env        # optional: add ANTHROPIC_API_KEY to enable Claude
./run.sh                    # http://127.0.0.1:8000  (GET /api/health)
```

```bash
cd frontend
npm install
npm run dev                 # http://localhost:3000
npx playwright install chromium   # only for the browser tests and screenshots (Linux CI: add --with-deps)
```

The backend is ready when `GET /api/health` answers. The first start after installing takes a few minutes at most:
measured on 2026-12-14 on a Mac (Python 3.14), installing the requirements took 43 s and the first start took 133 s
(a review run on another machine saw 83 s and just over 2 minutes); every later start took 10 s.
The first start is most likely long because the CAD kernel's native libraries (OpenCascade, gmsh) are loaded for the
first time (not isolated further); FORGE's own bytecode is not the cause (starting without it took 10 s). Wait for the health answer, and
do not stop it during the first start. For other ports,
start the backend with `PORT=8100 ./run.sh` and the frontend with
`FORGE_API_URL=http://127.0.0.1:8100 npm run dev -- -p 3100`.

The same tools the app uses are open to a script or an agent over MCP (JSON-RPC on one URL):

```bash
curl -s http://127.0.0.1:8000/api/mcp -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"build_part","arguments":{"part_type":"bracket"}}}'
```

### API keys and who pays

FORGE picks an interpreter for each request:

1. **The visitor's own key.** Anyone can paste a key in **Settings** (or the assistant panel) and
   pick the provider: Anthropic, or the free tiers of Google Gemini, Groq or OpenRouter. It's held
   in that browser tab's memory, and in localStorage only if they tick "remember". It's sent only
   with their AI requests (`X-Anthropic-Key`, or `X-LLM-Provider` + `X-LLM-Key`), used for that
   single request, and never written to the server's disk, database or logs. A request can only
   name a provider from FORGE's fixed list, never an address. A server owner can point FORGE at
   their own OpenAI-compatible endpoint (for example a local `llama-server`) with
   `FORGE_LLM_BASE_URL` and `FORGE_LLM_MODEL` in `backend/.env`.
2. **A server key**, if `ANTHROPIC_API_KEY` is set in `backend/.env`. Use this for local
   development or a private demo only. **Don't set it on a public deployment**, or every
   visitor spends your credits.
3. **Neither:** the offline rule-based parser, which is free and handles all templates, the
   demo phrases and a 60+ prompt regression corpus of everyday phrasing (inch fractions,
   "80 mm across", "double the width", "3 more teeth", "remove the vents", tapped holes, ducts,
   bent tubes, bolts and nuts). On three held-out sets of everyday requests it reads 48 of 59,
   48 of 61 and 53 of 62 completely right (81 %, 79 %, 85 %); numbers it can't place are reported
   ("Not used: 3 mm"), not dropped. How that is
   measured, and what it still misses: [docs/evidence/parser/](docs/evidence/parser/README.md)
   (`backend/scripts/parser_evidence.py`).

Claude runs as `claude-opus-5-5` by default (set `FORGE_ANTHROPIC_MODEL` to change it; `FORGE_LLM_MODEL`
is its fallback only when no custom endpoint `FORGE_LLM_BASE_URL` is configured, because it names the custom
endpoint's model otherwise) with strict JSON-schema structured output. If Claude fails (bad key, outage), FORGE falls back to the rule-based parser
and says so in the chat. Set `FORGE_ALLOW_BYOK=false` to disable visitor keys. Public hosting
instructions are in [docs/DEPLOY.md](docs/DEPLOY.md).

### Measuring Claude when you have a key

```bash
cd backend
ANTHROPIC_API_KEY=sk-ant-... .venv/bin/python scripts/eval_claude.py   # shows an estimate, asks first
.venv/bin/python scripts/eval_claude.py --rules-only                   # free offline baseline
```

27 realistic requests (create, edit, load check, unsupported) graded deterministically: the
action, the template and every stated parameter (within 1 %), and the spec must build in the
kernel. It reports pass rate, latency, repair attempts, tokens and cost to `docs/eval/`. The
offline parser passes all 27, but many of these phrasings also live in its own test corpus, so
treat that as a ceiling, not an unbiased score.

### Docker

```bash
docker compose up --build               # http://localhost:3000  (Compose ≥ 2.24)
```

`backend/.env` is optional (copy `backend/.env.example` only for a private server key). The
backend image runs a smoke test at build time (import the API, build and mesh a wheel; FEA and
generative design must be available on x86-64), so a missing system library fails
`docker build` instead of the first request. CI builds and starts both images on x86-64 Linux,
with and without the Caddy HTTPS proxy (`docker-compose.prod.yml`, runbook
[docs/DEPLOY_VM.md](docs/DEPLOY_VM.md)).

## Guided demo and by-hand script

The fastest way: press **Run the guided demo** on the start screen (it takes a few minutes; how long depends on the
server, and the website's small server is slower). It drives the
real app (no recordings) through a wheel from plain language, a conversational edit, measured
analysis, a design-review fix re-measured on the rebuilt wheel, a feature → face trace, a moving belt drive, an FEA load check on a bracket, and a
generative-design run on that bracket. The run is checked by a second, separate solver when tetrahedral meshing works; when it does not, only by the optimiser's own voxel model, which is weaker evidence, and the demo's last caption says which. The generative step can also end with no result, and then the closing card leaves it out.

By hand:

1. **New Design** → type: *"Design a 65 mm diameter wheel, 15 mm wide, with a 4 mm D-shaped
   shaft hole and a recessed groove for a rubber tire."*
2. The real wheel appears. Dimension overlay: X 65.00 / Y 65.00 / Z 15.00 mm.
3. Type: *"Make the wheel 20% wider and add traction grooves."* The chat shows a verified diff
   (Width 15 → 18 mm, Traction grooves 0 → 24), and the D-shaft parameters are unchanged.
4. **Analysis** tab: exact volume, mass (density × volume), ray-cast minimum wall, and
   labelled checks. The **Design review** card lists the wheel's print warning with its fix:
   **Fix it and re-check** moves the web flush with one face, rebuilds the wheel and shows
   "Print orientation warn → pass".
5. **Make** tab: print-orientation ranking, filament estimate, BOM, hidden-line drawings.
6. **Export → STEP / STL.** Each download carries a verification report: the STEP is
   re-imported and volume-compared; the STL is checked watertight and volume-matched.
7. Open the STEP in FreeCAD/Fusion/Onshape and the STL in PrusaSlicer/Cura/Bambu Studio.
8. **New Design → L-Bracket**, then ask *"Will it hold 5 kg on the shelf?"* FORGE fixes the
   wall face, loads the shelf, runs a finite-element analysis and answers in the chat with the
   safety factor, deflection and the load at which it would reach the material's strength.
   The **FEA** tab shows the stress map; pick other faces or forces there.
9. *"Make a GT2 belt drive with a 20-tooth driver and a 60-tooth driven pulley about 80 mm
   apart"* → **Play motion**: the pulleys turn at 30 and 10 rpm on a 121-tooth belt.

Also try: *"Make a 24-tooth HTD 5M pulley for a 15 mm belt with an 8 mm D-shaft bore and two M4 set
screws"*, *"Design a pillow block for a 608 bearing with M5 mounting slots"*, *"Make a 60 x 40 x
20 mm block, hollow with 2 mm walls"*, clicking features in the **Features** tab, *"Change the shaft hole to 6 mm"*, *"Add six evenly spaced mounting holes"*,
*"Round the outer edges"*, *"Print it without supports"*, the measure tool (M), section view,
undo/redo (⌘Z), and restoring an old version from **Design History**.

Screenshots are in [docs/screenshots/](docs/screenshots/); the demo video is at https://youtu.be/JqgIGrEwemw.

## Templates (all parametric, all exportable)

| Template | Highlights |
|---|---|
| Motor Wheel | D / double-D / hex / round bore with clearance, tire groove, traction grooves (circular pattern), lightening holes, mounting bolt circle, rim fillet/chamfer, centred or flush web, optional TPU tire (assembly) |
| L-Bracket | inner bend radius, hole rows per leg, slotted holes, gusset, corner fillets, chamfer |
| Electronics Enclosure | shell with corner radius, screw bosses with pilot holes, lid with locating lip and fit clearance, vent slots, cable port (2-part assembly) |
| Spur / Helical Gear | involute flanks (a B-spline through analytic points, about 1 µm off between them at module 2), module / teeth / pressure angle / backlash, **helix angle and hand** (the transverse involute swept along a true helix; transverse module/pressure angle, lead, overlap ratio, axial thrust), undercut check (2·cos β / sin² α_t), hub, lightening holes |
| Shaft Coupler | two independent bores (any profile), set screws aimed at the D-flat, clamp slot, chamfers |
| Mounting Plate | corner holes, grid or circular patterns, NEMA 17/23 presets, centre hole, countersinks |
| Gear Pair (assembly) | spur or **helical** (pinion right-hand, gear left-hand) pinion + gear at a = m_t(z₁+z₂)/2 with tooth phasing 180° + 180°/z₂ (tested for zero interference; same-hand helical gears are tested to collide), base plate with shaft holes at the centre distance, transverse + overlap contact ratios, hunting-tooth check |
| Timing Belt Pulley | GT2 2 mm / HTD 3M / HTD 5M; exact pitch and outside diameters (PD = z·p/π, OD = PD − 2·PLD); GT2 grooves follow the community-measured profile used by droftarts' parametric pulley (0.764 mm deep, 1.494 mm wide at the OD); HTD grooves are round-bottom with tapered flanks (an approximation, labelled as one); flanges, hub, radial set screws, any bore |
| Bearing Housing | ISO 625 … 6204 deep-groove bearings; round flange (bolt circle), square flange (4 corner bolts) or pillow block with tensioning slots; pocket = D + fit allowance; retaining lip sized to bear on the outer race only |
| Belt Drive (assembly) | two real timing pulleys and a closed-loop belt with a whole number of teeth; exact centre distance from the open-belt length; wrap angle, teeth in mesh, ratio, tension note; belt in the BOM; optional base plate; motion preview |
| Threaded Fastener | **real helical threads** (ISO 68-1 basic profile; M2–M24 coarse, eight ISO 261 fine pitches such as M8×1, and eight Unified inch sizes such as 1/4-20 UNC and 3/8-24 UNF): hex bolt (ISO 4017 head, full or partial thread, 45° lead-in), threaded rod, hex nut (ISO 4032, countersunk). Radial print clearance capped at h/4 so a printed bolt and nut mate (modelled with print clearance: zero interference in the tested phase, collision half a pitch out; physical fit depends on the process and is untested) |
| Motor Mount (assembly) | L-bracket, NEMA 17 motor envelope, rigid coupler and output shaft; FORGE picks the four ISO 4762 screws for the motor's tapped holes, measures all 17 mates on the built solids and intersects every pair of parts; exploded view; a hand-set screw length that runs into the motor shows as red overlaps |
| Sheet-Metal Bracket | one bend (an L), or two (a U-channel or a Z, same angle and radius for both); flat length from the bend-allowance formulas (K-factor as an input); DXF flat pattern (outline, holes, a line per bend) verified by reading it back; shop-rule checks for radius, flange and hole-to-bend distances |
| Snap-Fit Clip | cantilever hook on a base; assembly strain, deflection and mating force from beam theory, judged against the material's strength ÷ modulus, and cross-checked against FORGE's own FEA in the tests |
| Butt Hinge (assembly) | two leaves with interleaved knuckles and a steel pin; opening angle 0° to 270° (no overlap at the six angles tested, 0° to 270°); pin clearance and knuckle gap measured on the solids; pin-joint shear and bearing estimates |
| Standoff / Spacer | hex or round, M2 to M8; spacer, female-female or male-female; tap-drill pilot holes or real helical threads (a modelled M5 rod screws in with zero overlap) |
| Custom Part | box / cylinder / tube / **revolved / lofted / swept** base plus an ordered, validated feature list: hole, **tapped hole** (real internal thread, through or blind, countersunk, patternable), circular/grid hole patterns, pocket, slot, boss, **revolve (add or cut, partial angles)**, **loft** (circle/rounded-rect sections, ruled or smooth, add or cut), **sweep** (circle/tube/rect profile along a polyline with radiused or mitred bends, or a spline; add or cut), **linear pattern** (1D or 2D), **shell** (open top/bottom/both or closed), fillet, chamfer |

## Engineering intelligence — what is measured vs. estimated

Every check in the UI and PDF is tagged with what kind of result it is:

* **Measured** (geometry): volume, surface area, centre of mass and bounding box come from the
  exact OpenCascade B-rep. GT2 pulleys, whose spline grooves OpenCascade's default volume rule
  reads up to 0.4 % high, are integrated adaptively instead; that agrees with an independent
  NURBS integration to 2e-6 and with a 0.01 mm mesh to 1e-3 (`tests/test_volume.py`). Minimum wall thickness comes from ray casts along the inward surface
  normal (400 samples, vectorised Möller–Trumbore). The overhang/contact ranking is computed
  from mesh facets for six orientations, and the smallest cylindrical feature from B-rep faces.
  Tessellation fidelity compares mesh volume against B-rep volume.
* **Estimate**: mass is volume × datasheet density. FDM filament use assumes a 1.2 mm shell
  plus 20 % infill. CNC stock assumes the bounding box + 2 mm. Beam section modulus and
  torsional section use the stated formulas.
* **Rule**: DFM guidelines such as hole-to-edge ligament ≥ 1·d, lid fit clearance 0.15–0.3 mm,
  gear face-width ratio and D-flat fit advice.

These checks are rule-of-thumb estimates; the stress analysis lives in the FEA tab (below). FORGE
does **not** certify parts as safe.

### Design review: fixes that are checked on the rebuilt part

Each warning or failure comes with the change that cures it. `backend/forge/review.py` holds a
table of which dimension cures which check (87 ways to cure 54 checks across 16 part types) and
searches for the smallest change, on a 0.1 mm grid, for which the part type's own check passes.
Applying a fix rebuilds the part and runs every check again; the fix is kept only if its check passes on the rebuilt part and no other check's status is worse (a margin can still shrink without changing status). Measured checks are handled by rebuilding:
a wheel's print overhang (a flush web), the web between a coupler's bores (lengthened step by step
until the ray-cast wall passes), a thinnest wall that is one thickness parameter. Fixes that
change how the part fits others are offered as decisions and never applied by "Fix all". Type
"fix the warnings" or "make it printable" in the chat, or use the Design review card in the
Analysis tab. Deterministic rules, not AI. Evidence: `docs/evidence/review/`.

### Feature tree → faces

Clicking a feature in the **Features** tab highlights the faces it created in the viewport, and
the face inspector (select tool) shows "Created by feature: …". This is traced, not guessed:
each template records the solid after every named feature step. Each face of the final solid is
assigned to the latest step whose *preceding* solid does not contain it. The check first uses
OCC face identity (booleans keep untouched faces as the same `TopoDS_Face`). If that fails, it
classifies exact points sampled inside the face (UV centroids of its largest mesh triangles,
evaluated on the surface) against the earlier solid with `BRepClass3d_SolidClassifier`. Tests
check that, for example, a 6-hole pattern maps to exactly six Ø3.2 cylinders and a custom
fillet maps to its four R3 faces.

### Threads and helical sweeps

A single-start thread is invariant under a screw motion, so FORGE builds it as the twisted
extrusion of its exact transverse section (`forge/threads.py`): one sweep, no fragile union
of a swept tooth with a core. The volume matches the analytic Pappus value to 1e-4. Helical
gears use the same construction on the transverse involute. Threaded parts mesh 3× coarser
(about 180k triangles instead of 340k+) and skip thread teeth in the wall ray-cast; a dedicated
check judges thread printability instead. Drawings and thumbnails show threads in the ISO 6410
simplified form, at their major diameter: hidden-line removal on true helices took over
10 minutes, and drawings never show helices anyway. STL verification passes if the error is
under 0.5 % or under the rigorous chordal bound tol·A/V, which thread flanks need.

### Finite-element analysis

`forge/fea.py` runs linear-static FEA on the exact B-rep: gmsh meshes the part into
tetrahedra (refined on curvature), FORGE assembles 10-node quadratic elements with a
vectorised isotropic stiffness, and an algebraic-multigrid-preconditioned conjugate-gradient
solve (3×3 nodal blocks, rigid-body modes, direct-solver fallback) gives displacements in
seconds. Stresses are evaluated at element corners (exact for bending) and reported as von
Mises peak and 99th percentile, with safety factor against the material's yield (metals) or
tensile strength (plastics), and an **equilibrium check**: the support reactions must balance
the applied load (the solver reports the residual for each load case; about 1e-12 in the recorded cases). Supports and loads go on B-rep faces picked in the
viewer, or are suggested (a shelf bracket is fixed at its wall face and loaded on its shelf).
**Self-weight** can be added as a body force ρ·g on every element, scaled by a multiple of g to
model steady acceleration (3 g in a vehicle, say); on its own or with the face load.

**Mesh convergence.** One click re-runs the analysis on the coarse, normal and fine meshes,
streams each row into a table, and reports how much p99 stress and deflection change from normal
to fine (converged < 5 %, nearly < 15 %). A peak stress that keeps rising sits on a sharp corner,
where linear elasticity has no finite answer, and FORGE says so instead of hiding it.

Validated in `tests/test_fea.py` against closed-form solutions: cantilever tip deflection vs.
Timoshenko beam theory (< 1.5 %), bending stress M·c/I (< 1 %), uniform tension σ = F/A and
δ = FL/EA, and the Peterson stress-concentration factor of a hole in a wide plate
(Kt = 3.03, within 3 %), and a cantilever under its own weight (exact total weight, bending
stress qs²c/2I within 1 %, tip deflection qL⁴/8EI + shear within 2 %). The notes are explicit about what it is not: linear, isotropic,
small-deflection; printed parts are weaker across layers; peaks at sharp corners are
singular, and deflections beyond 5 % of the part's size are flagged as outside small-
displacement theory. Normal-mesh timing varies with geometry and hardware (the 2026-12-02 host benchmark recorded 20.7 s for the default bracket); FEA is not offered on parts with real
threads. Each run is stored with the version and printed as a "Structural check" in its PDF.

**Vibration, load cases and sliding supports.** The same finite-element model, on its own
coarser mesh, gives the six lowest natural frequencies with animated mode shapes (within 0.9 %
of Euler–Bernoulli theory on a test beam). Several load cases (four in the tab, eight through
the API) are solved with one stiffness matrix and preconditioner, with the governing case and
a worst-of-all stress envelope. Supports can slide: a flat face resting on a frictionless surface or a
bore on a pin. Supports that leave the part free to move are refused and the free motion is
named ("free to turn about an axis along Z"). Numbers and their regeneration:
`docs/evidence/features/`.

**Generative design.** FEA tab → Generative design: a 3D topology optimiser carves the part to
a mass target, the result becomes a watertight STL/3MF (plus a STEP file for CAD: a faceted solid,
planar faces, not smooth NURBS; on the four evidence brackets one valid closed solid each,
5.8–6.3 MB, within 0.13 mm of the generated mesh, `docs/evidence/generative/step.md`), and FORGE attempts an independent tetrahedral FEA of it against the original under the same load (if meshing fails it reports a weaker voxel check of the first load case only; `docs/evidence/generative/`). An optional "Limit stress" setting also holds down
the 99th-percentile stress of the optimiser's voxel model (approximately, with a p-norm); the
result says whether the verified safety factor reached the target. A deterministic optimiser, not AI.

**Presets.** Suggest picks a physical setup per part type: a bracket bolted to the wall
through its upright holes with the shelf loaded, a plate bolted at its outermost holes, a
bearing housing bolted down with a radial load in its pocket (holes are told apart from
convex rounds by the direction of the surface normal relative to the cylinder axis).

**Sizing.** *"Make it as light as possible while still holding 5 kg with a safety factor of 2"*
sizes the part's main thickness (bracket/plate thickness, housing/enclosure wall, block
height): bracket the target, bisect to 0.1 mm with coarse FEA, confirm on the fine mesh
(if the fine mesh says it falls short, jump by the shortfall and bisect again on the fine mesh),
save as a new version, and post the table of runs. A size counts only if three safety factors
reach the target: the 99th-percentile stress, the section from the loaded area to the supports,
and the hot spot away from the supports and sharp corners (when no hot-spot figure can be read,
the first two, and the answer says so). The answer names the figure that decided and, because
the hot spot's figure depends on the mesh, gives it on both meshes at the size the search chose.
The analysis verdict is laxer on purpose: there a hot spot counts only once it is over the strength.
The runs stream into the FEA tab as they finish (`POST /api/optimize/stream`, NDJSON), drawn live
on a mass-vs-safety-factor chart (`docs/screenshots/17-sizing-optimiser.png`). The default bracket goes
4.0 → 3.3 mm (−17 % mass, 11 runs, 186 s on the live server on 2026-12-09), decided by the hot spot: the search chose 3.0 mm, where the
hot spot reads 2.06 on the search mesh and 1.72 on the fine mesh; at 3.3 mm the fine mesh reads
2.04 (99th percentile 3.55). For this recorded example the earlier sizing rule (until 2026-12-09 the governing criterion differed: a hot spot over the material's strength could be rejected, but the hot-spot safety factor did not have to reach the target) stopped at 2.5 mm. At 15 kg the bracket now goes to 6.3 mm on a Mac (17.3 g; it was 4.4 mm) and to 6.4 mm on the
live server: the hot spot is mesh-sensitive, so the 15 kg size can differ by 0.1 mm between machines. Add *"…and deflect less than 1 mm"* and stiffness governs instead: 4.0 → 5.1 mm (0.99 mm), and the answer says the deflection limit decided.

### Assemblies, fits and imported parts

Assemblies are checked by measurement, not by construction: every pair of parts is intersected
with the kernel's boolean and each declared mate (coaxial, fit, contact, clearance) is measured
on the finished solids. The mates table groups mates that only differ in a number and hold
with the same measurement; one that fails always keeps its own row. **ISO 286 fits** (Analysis
tab): type "25 H7/g6" for both sets of limits, the clearance range and what the fit is for.
**STEP import** (start screen): FORGE reads someone else's part, finds its round holes and bolt
patterns, and designs a plate that bolts to the chosen pattern, measured against the imported
solid; the inferred screw size can be overruled on the card.

### Motion

Templates declare their kinematics (pivot, axis, speed ratio per component). Gear pairs turn
at −z₁/z₂, belt drives at z₁/z₂ (same direction), and single rotating parts spin; the HUD
shows each component's rpm. The **Belt Drive** template solves the exact centre distance for
the nearest whole-tooth closed-loop belt from L = 2C·cos β + π(D+d)/2 + β(D−d).

### Drawings

Front/top/right/isometric views come from OpenCascade's hidden-line removal and follow
drafting convention (Z up; front view +X right; right view +Y right). The exporter's
projector leaves the front view mirrored and the right view on its side; FORGE re-orients
them (measured empirically and pinned by `tests/test_drawings.py`). Orthographic views carry
overall dimensions in the app and the PDF.

### Requests, sharing and reports

Without an API key the rule-based parser handles requests; it refuses a request whose subject
names no part it knows ("a lifelike alligator statue") and lists any words it ignored. Voice
input dictates into the prompt box with the browser's own speech recognition and never sends
by itself. **Share** makes a read-only link to one version (`/s/<token>`), rebuilt from its
specification for whoever opens it. The PDF report covers measurements, checks, BOM, an
assembly's overlaps and mates, a sheet-metal flat pattern drawn to scale, and the stored FEA
run with its load cases.

**Requirements** (a tab, or a sentence in the chat): mass, overall size, material, one load with a
safety factor or a deflection limit, no failed checks or warnings, printing without supports. Rules
read the sentence and list what they did not understand; `forge/requirements.py` measures every
version. A strength result belongs to the exact design it was run on and is never carried over.
A share link carries the requirements as they were when it was made, and the PDF lists them for its
version. **Meet the requirements** (`forge/solve.py`, no AI) sets required values and sizes, applies
the design review's fixes and sizes the part for the load: seconds without a load, up to about ten
minutes with one. **Design it for me** (`forge/design_agent.py`) runs the benchmark's
agent loop on the user's own key, at most 20 model replies, 150,000 tokens and 15 minutes; Claude
keys are not supported there.

**Start from a sketch** (start screen): `forge/sketch.py` asks a vision model which of six part types a
picture shows (flat plate, L-bracket, box, round flange, tube, block) and for the numbers written on
it. "Read" is checked by code: the number must be in the text the model quoted. Nothing is built until
every value is confirmed. Gemini, OpenRouter and Anthropic keys (only Gemini has been run for real);
Groq is not supported. Pictures are treated as hostile input (`forge/picture.py`): JPEG or PNG by
content, 3 MB and 12 megapixels at most, decoded in a worker process, rebuilt from the pixels without
metadata, never stored or logged. A server owner's own endpoint needs `FORGE_LLM_VISION=1`.

### Thumbnails

Sidebar thumbnails for projects and saved components are the kernel's isometric hidden-line
view (OCC HLR), simplified with Ramer–Douglas–Peucker and served as SVG. They are cached in
SQLite by canonical spec hash and are private to the workspace.

## Reliability & security

* The single-part interpreter requests schema-constrained output where the provider supports it and validates every reply (Pydantic, typed and bounded parameters, cross-feature constraints) before any CAD runs; the Architect prompts for a machine specification and validates it before it is built.
* Geometry operations are allow-listed per template. No LLM-generated code is ever executed.
* CAD runs in a separate process pool with a hard timeout (`FORGE_CAD_TIMEOUT`, default 45 s).
  A hung or crashed worker is killed and only that worker's slot is recreated; a synchronous job that was
  queued behind a job that FORGE timed out is run once more (a worker that dies for another reason gives that caller an error).
* Every built solid must pass `isValid()` and remain a single connected body.
* A geometry export (STEP, STL, 3MF, DXF, USDZ) is refused unless its verification passes; the PDF summary, BOM CSV and JSON spec are generated and do not go through that gate.
* The server's own keys are read from the environment (`backend/run.sh` loads an optional `backend/.env`;
  `ANTHROPIC_API_KEY`, or `FORGE_LLM_BASE_URL` with `FORGE_LLM_API_KEY`). They never reach the browser.
  A visitor's own key stays in the browser tab's memory (in localStorage only if they choose Remember) and
  is sent with each AI request; the server does not store it. The browser talks to Next, which proxies
  `/api/*`. `GET /api/health` shows `llm.configured` and `llm.server_provider`.
* One incident: on 2026-12-02 the first demo server was broken into, most likely through a published Next.js 15.5.4 vulnerability, and used for crypto-mining. It held no key and no accounts. It was deleted and the site rebuilt on Next.js 15.5.29 the next day; CI now fails on any known Python advisory and any high-severity npm one (pip-audit, npm audit).
* Invalid conversational edits create no new version, and the last valid geometry stays on screen.
* Public-hosting guards: an anonymous per-browser workspace ID (visitors can't see each
  other's projects), per-IP rate limits (`FORGE_RATE_AI`, `FORGE_RATE_CAD`), and a
  per-workspace project cap. Visitor API keys are validated for shape and never persisted.
  The client IP is the hop appended by your outermost trusted proxy, counted from the right
  of `X-Forwarded-For` (`FORGE_TRUSTED_PROXIES`, default 1). A client-supplied left-most
  entry can't dodge the limit.

## Tests

Files named after a review or a date (`test_rc10_review.py`, `test_security_1211.py`) hold the regression tests that review produced.

```bash
cd backend && .venv/bin/python -m pytest -q    # 13,934 backend tests; the optimiser tests run real FEA and topology-optimisation loops. The last full run (2026-12-19; docs/evidence/release-rc30-runs-2026-12-19.md) passed 13,929 and skipped 5, and run times depend on the machine
cd backend && .venv/bin/python scripts/feature_evidence.py   # regenerates docs/evidence/features/ (every quoted number, ~6 min)
cd backend && .venv/bin/python scripts/sweep_templates.py    # random parameter sweep of the newer part types (~3 min)
cd backend && .venv/bin/python scripts/review_evidence.py    # regenerates docs/evidence/review/ (design-review fixes on rebuilt parts, ~5–7 min)
```

```bash
cd frontend && npm run test:e2e                 # 257 Playwright tests in 31 files (starts/reuses both servers; the last full run passed 254, skipped 3 and failed none, with FORGE_CAD_TIMEOUT=90; see docs/evidence/release-rc30-runs-2026-12-19.md); some provider tests need scripted stand-ins, and the no-key sketch case needs server vision to be disabled
cd frontend && npm run screenshots              # regenerates the root gallery in docs/screenshots/ (37 PNGs; the 13 in docs/screenshots/systems/ come from `node shots/systems-live.mjs`, and picture 34 is photographed from a run page by `node shots/run-view.mjs <page.html> <out.png>`; the two PDF pages come from the Systems README steps in `docs/screenshots/systems/README.md`)
# Optional local recording workflow, not part of the tests. Needs the backend and frontend running, ffmpeg, a macOS font for the caption
# step and a development-only Python package (see the top of frontend/video/postprocess.py). It writes docs/demo/forge-demo.mp4,
# which is not in this copy.
cd frontend && npm run demo-video && ../backend/.venv/bin/python video/postprocess.py
                                                      # docs/demo/forge-demo.mp4: real app, captioned;
                                                      # only logged computation waits sped up 4× (labelled)
```

The browser tests drive the real UI with a real backend and real WebGL rendering. They cover
the full judge demo (NL wheel → edit → dimension overlay → params → analysis → HLR drawings →
verified STEP/STL → undo), rejection and revert of an invalid parameter edit, per-browser
workspace privacy, and feature → face highlighting (verified by reading back WebGL pixels,
plus the face → feature link). They also cover a shelled custom part from plain language with
its measured wall, the pulley and bearing housing (including hardware in the in-app BOM),
thumbnails that follow the head version, a threaded bolt from plain language (thread
feature highlight, ISO 6410 drawing note), FEA from the tab and from a chat question (results,
legend, equilibrium, invalidation on edit), sizing from a chat request (new version, run
table), a belt drive's motion at the right ratio, the whole guided demo, and two generative-design
runs (live iterations, a verified result, the generated shape read back from WebGL pixels, a real
STL download; mirror symmetry, a second load case and the refusal of an asymmetric request), and the
design review (a thin-walled enclosure fixed from the card with before → after, "fix the warnings"
on a wheel, a decision left to the user, a load sized from the card, a template's warning fixed in
the Params tab, a screw clash cured).

The suite covers:

* the full demo flow through the HTTP API: NL → CAD → edit → measurements → verified
  STL/STEP/3MF/PDF/BOM/JSON → reopen → restore;
* hand-calculated volumes and exact gear diameters;
* the ray-cast wall measurement on a part of known thickness;
* constraint rejection and malicious-spec rejection;
* every template exporting valid STEP and STL;
* the LLM orchestration (strict schema, request shape, validation-feedback repair loop, bounded
  retries, refusal handling), using a stubbed client;
* the rule-based parser on the demo phrases;
* public-hosting guards: workspace isolation, the visitor key reaching Claude while never
  touching the database, disabling BYOK, and per-IP rate limits;
* gear-pair meshing: zero interference when phased, and interference when mis-phased;
* feature → face attribution for every template;
* exact volumes for revolve (incl. partial), revolve-cut grooves, pocket and 2D hole patterns,
  and open/closed shells, plus validation of bad profiles, overlapping or out-of-bounds patterns
  and over-thick shells;
* pulley OD per belt standard (GT2/HTD3M/HTD5M), groove count, axial stack; exact flange-housing
  volumes for three bearings; pillow-block axis height from the B-rep; parser phrases;
* thumbnails (fitted SVG, spec-hash cache, workspace isolation) and spoof-resistant client IPs;
* a 104-case offline-parser corpus of realistic create and edit prompts (83 create, 21 edit; each must also validate);
* threads: analytic volume for M3/M8/M12, bolt + nut and tapped hole + rod mating with
  positive controls (half-pitch and turned parts must collide), clearance capping, fast
  simplified drawings, exports; helical gears: volume = section area × width, opposite-hand
  pair meshes and same-hand collides, lower undercut limit;
* loft/sweep: exact frustum, prismatoid, Pappus (radiused bend), mitred and cut-channel
  volumes; exact ruled-loft shells for each opening; folding/fit validation; parser phrases;
* the newer features against closed forms: natural frequencies vs beam theory, load-case
  superposition, sliding supports (uniaxial strain, fixed–guided beam), assembly overlaps and
  mates (a deliberate clash of π/4·2.98²·3.5 mm³ per screw), bend allowance and the DXF read
  back, snap-fit beam formulas vs FEA, ISO 286 limits, fine and inch thread mating, STEP-import
  recognition with wrong plates that must fail, share-link privacy, and the PDF report's
  assembly, flat-pattern and load-case sections;
* a fixed-seed random parameter sweep of the newer part types (every set builds cleanly or is
  refused with a message a user can act on) and the evidence script's cheap groups.

## Feature status

**Complete and tested**
- NL → validated spec → OpenCascade B-rep for 16 part families plus the feature-based custom
  part, including assemblies of up to nine parts.
- Feature tree → 3D face highlight (and face → feature), traced through the build history.
- Design review: verified fixes for check warnings, from the Analysis tab or the chat, with a
  decision left to the user wherever a fix changes how the part fits others.
- Requirements measured on every version, the keyless solver that tries to meet them, and the
  table on share pages, in the PDF and through MCP.
- Sketch to CAD with a Gemini key: read, confirm every value, build. Measured on script-drawn pictures
  only (`docs/evidence/sketch/`).
- Custom-part revolve, linear pattern and shell; timing-belt pulley and bearing housing.
- Real ISO metric threads (bolts, rods, nuts, tapped holes), helical gears, loft and sweep.
- Linear-static FEA with validated accuracy, from the FEA tab or a plain-language load
  question answered in the chat; motion preview for gears, pulleys and belt drives; belt-drive
  assemblies; dimensioned drawings; a guided demo.
- Load-driven sizing (strength and optional stiffness), physical FEA presets, FEA in the PDF.
- **Real-world parts:** a bent sheet-metal bracket with a verified DXF flat pattern
  (bend-allowance maths), a snap-fit clip sized by beam theory and cross-checked by FEA, a
  butt hinge with measured clearances, and an ISO 286 fit lookup.
- **Assemblies:** a NEMA 17 motor mount with coupler and output shaft. FORGE picks the ISO 4762
  screws, measures every mate on the built solids, intersects every pair of parts to find
  overlaps (and draws them in red), and shows an exploded view.
- **Vibration and load cases** (FEA tab): natural frequencies and animated mode shapes, within
  0.9 % of beam theory on a test beam; several load cases analysed on one mesh with the
  governing case and a stress envelope.
- **Sliding supports and pins** (FEA tab): a face can rest on a frictionless surface, a bore on a
  pin; supports that leave the part free to move are refused and the free motion is named.
- **More parts:** fine-pitch and inch threads (M8×1, 1/4-20 UNC), standoffs and spacers.
- **STEP import:** read someone else's part, recognise its bolt pattern, and get a plate that
  bolts to it, measured against the imported solid.
- **Share links:** a read-only page for one version of a design, with the 3D view, the measured
  analysis and STEP/STL downloads.
- **Offline parser that knows its limits:** it refuses requests about something it can't build
  and reports the words it ignored. **Voice input** dictates into the prompt box (the text
  waits for Enter).
- **Generative design** (FEA tab → Generative design): pick the fixed and loaded faces and a mass
  target; a 3D topology optimiser carves the part while you watch, the result becomes a
  watertight STL/3MF, and FORGE attempts a separate FEA of it against the original (a labelled, weaker voxel check of the first load case if meshing fails). On the
  default bracket: 11.1 g → 6.6 g (−40 %), 22× stiffer, safety factor 5.3 → 21.6 on 99th-percentile stress (1.3 → 2.5 at the single most stressed point) (`docs/evidence/generative/`).
  **Limit stress** (optional): aim for a safety factor; the optimiser then also limits a p-norm of
  its voxel stresses, scaled to their 99th percentile. It is an approximation, the peak at sharp
  corners is not limited, and a target can be out of reach: on the part-only bracket at 60 % mass
  with a target of 5 the verified safety factor went from 3.79 to 3.95 (not reached) and the peak
  stress from 96 to 58 MPa, for 32 % more deflection. The recorded run did not reach 5 at that mass and settings. A deterministic
  optimiser, not AI.
- Kernel-rendered project/component thumbnails in the sidebar; purchased hardware in the BOM.
- Conversational edits: the interpreter receives the current design, FORGE validates the proposed edit, with a per-change diff shown in chat.
- Direct parameter editing (mm/in display), material selection, feature tree.
- Immutable version history with undo/redo/restore, plus **version compare** (a blue ghost
  overlay of the old geometry, with volume/mass/size deltas and a parameter diff). Projects
  persist in SQLite, and saved components can be reused.
- Bring-your-own-key Claude access; the deployment can run with no server key.
- Responsive layout: the sidebar becomes a drawer below 1024 px, and on phones the viewport and
  panel stack vertically.
- Measured analysis, labelled estimates and rules; print-orientation ranking; HLR drawings.
- STEP (AP214, named and coloured assembly), STL and 3MF exports, each checked after export; PDF summary, BOM CSV and JSON spec exports are generated, not verified.
- Viewport: orbit/pan/zoom, perspective/orthographic, iso/front/top/right presets, grid,
  axes gizmo, feature edges, x-ray, wireframe, section plane, face selection with
  type/area/diameter, two-point measurement, overall-dimension overlay, thin-wall markers,
  component visibility.
- A desktop app for macOS on Apple Silicon ([desktop/README.md](desktop/README.md)): its own
  Python 3.12 and every dependency in one app, the API and the pages on one localhost port;
  smoke-tested (health, pages, a part, FEA, STEP round trip, Draft generative design).

**Implemented but not verified end-to-end in this environment**
- "Design it for me" with a real model (tested against a scripted stand-in).
- Sketch to CAD on real handwriting, and with an OpenRouter or Anthropic key.
- A full Claude design round-trip in the app with a real Anthropic key. Live calls to Anthropic
  are verified only up to authentication: a fake key reaches the API and is rejected cleanly. The
  request/response handling and repair loop are covered by stubbed-client tests. (The Gemini
  free-tier path has run for real: `docs/evidence/assistant/`. Groq and OpenRouter have not.)
- The desktop app on a real Windows or Linux desktop: the "Desktop app" CI workflow builds and
  smoke-tests both, but nobody has opened them by hand. Opening a built macOS .dmg on
  another account has not been checked either, and no .dmg is published.

**Not supported (FORGE says so instead of faking it)**
- Multi-start, tapered (NPT), left-hand and machine-screw (#4 to #10) threads; real threads
  longer than 52 turns in one part (the kernel's helical sweep fails past about 64 turns, and
  meshing slows steeply before that); freeform/organic surfaces; sheet metal with more than
  two bends, or two bends of different angles or radii.
- Standard timing-belt groove data: GT2 uses a community-measured profile, HTD an
  approximation (ISO 13050 / manufacturer groove data couldn't be obtained); pitch and OD are
  exact.
- Uniform walls on shelled *smooth* lofts: OCC's offset fails on B-spline lofts, so the cavity
  is lofted through shrunk sections. That is exact for ruled lofts, and the measured wall is
  reported otherwise.
- Multi-part mechanisms are supported only in the bounded Systems format (up to its part, link and mate
  limits, with the supported checks); other machines are not. A caller can write its own `SystemSpec`, and the
  app offers a single-plate starter and the Architect.
- Very large helical gear pairs (around 400 teeth on the gear, wide faces) can take longer than
  the 45 s CAD timeout and are stopped there.
- Any safety certification.

## Licence

FORGE's own code is under the [MIT licence](LICENSE). From source, the third-party libraries are
installed alongside it by `pip` and `npm`; the backend Docker image and a desktop build
bundle them, notably **gmsh (GPL-2.0-or-later)**, used for FEA meshing, casadi
(LGPL-3.0-or-later) and OpenCascade (LGPL-2.1 with an exception). A build that includes gmsh is
subject to the GPL for that part; MIT is GPL-compatible. Every library, its licence and where its
source code is (including gmsh 4.15.2's exact source): [`NOTICE.md`](NOTICE.md).
