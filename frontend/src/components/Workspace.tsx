"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activeAi } from "@/lib/llm";
import { useEffect, useLayoutEffect, useRef } from "react";
import { AlertTriangle, Boxes, ChevronDown, CircleHelp, FileUp, History, Loader2, PlayCircle, X } from "lucide-react";
import { useState } from "react";
import clsx from "clsx";
import { useForge, type RightTab } from "@/lib/store";
import Sidebar from "./Sidebar";
import SketchCard from "./SketchCard";
import Toolbar from "./Toolbar";
import TourCaption from "./TourCaption";
import { SHORT_STEPS } from "@/lib/store/tour";
import ViewNote from "./ViewNote";
import ViewportHud from "./ViewportHud";
import ComparePanel from "./ComparePanel";
import EverydayList from "./EverydayList";
import Assistant, { Elapsed, PromptBox } from "./Assistant";
import Parameters from "./Parameters";
import { AnalysisPanel, FeatureTree, ManufacturePanel } from "./Panels";
import { TemplateIcon } from "./TemplateIcon";
import { FeaLegend } from "./Simulate";
import RequirementsPanel, { ReqBadge, useRequirementsCheck } from "./Requirements";
import { GenLegend, StructuralTab } from "./Generative";
import { panelProps, tabKeys, tabProps } from "@/lib/tabs";
import { START_TILES, TILE_H, TILE_W } from "@/lib/startTiles";

/** "a", "a and b", "a, b and c" (falsy entries left out). */
const listed = (xs: (string | false)[]) => {
  const v = xs.filter(Boolean) as string[];
  return v.length > 1 ? `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}` : v[0] ?? "";
};

/** Screw sizes the STEP-import API takes (ISO 273 clearance holes). */
const SCREWS = ["m2", "m2.5", "m3", "m4", "m5", "m6", "m8", "m10", "m12"];

/** Import someone else's part as STEP: FORGE lists the holes it found and designs a plate that
 *  bolts onto the chosen bolt pattern, checked against the imported solid. */
function StepImportCard() {
  const { imp, importStep, setImport, buildAdapter, busy } = useForge();
  const r = imp.result;
  const a = r?.adapter;
  // the sample is docs/demo/nema17-motor.step, served from public/samples: FORGE's own motor model exported as STEP
  const trySample = async () => {
    // the import is claimed at once: both controls wait while the sample downloads, so a file chosen meanwhile
    // cannot be overwritten by it
    setImport({ busy: true, error: null });
    try {
      const res = await fetch("/samples/nema17-motor.step");
      if (!res.ok) throw new Error(`The sample file could not be loaded (HTTP ${res.status}).`);
      await importStep(new File([await res.blob()], "nema17-motor.step", { type: "model/step" }));
    } catch (e) {
      setImport({ busy: false, result: null, file: null, error: e instanceof Error ? e.message : String(e) });
    }
  };
  return (
    <div className={clsx("min-w-0 max-w-full", (r || imp.error) && "basis-full")} data-testid="step-import">
      <label className={clsx("flex w-fit max-w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium text-slate-200 ring-1 ring-white/10 transition-colors focus-within:ring-2 focus-within:ring-accent-soft hover:bg-white/[0.06]",
        (imp.busy || !!busy) && "pointer-events-none opacity-40")}>
        {imp.busy ? <Loader2 size={15} className="shrink-0 animate-spin" /> : <FileUp size={15} className="shrink-0 text-accent-soft" />}
        Import a STEP part and design a plate that bolts to it
        <input type="file" accept=".step,.stp,.STEP,.STP" className="sr-only" data-testid="step-file" disabled={imp.busy || !!busy}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importStep(f); }} />
      </label>
      {!r && (
        <button type="button" disabled={imp.busy || !!busy} onClick={trySample} data-testid="step-sample"
          title="A STEP file FORGE exported from its own NEMA 17 motor model, not a manufacturer's file"
          className="mt-1 px-1 text-left text-[12px] text-accent underline-offset-2 hover:underline disabled:opacity-40">
          No STEP file at hand? Try it with a sample NEMA 17 motor<span className="text-slate-500"> (FORGE&apos;s own motor model, exported as STEP)</span>
        </button>
      )}
      {imp.error && <div role="alert" className="mt-2 rounded-md bg-red-500/10 p-2 text-[12px] text-red-200 ring-1 ring-red-500/20" data-testid="step-error">{imp.error}</div>}
      {r && (
        <div className="mt-2 rounded-lg bg-white/[0.03] p-3 text-[13px] text-slate-300 ring-1 ring-white/[0.08]" data-testid="step-result">
          {/* a long file name wraps anywhere, so Dismiss stays on screen; on a phone the size goes on a line of its own */}
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="min-w-0 font-medium text-slate-100 [overflow-wrap:anywhere] max-sm:flex-1">{r.file.name}</span>
            <span className="font-mono text-[11px] text-slate-500 max-sm:order-last max-sm:basis-full">{r.part.bbox.size.map((v) => v.toFixed(1)).join(" × ")} mm · {r.part.faces} faces</span>
            <button onClick={() => setImport({ result: null, file: null, error: null })} className="hit ml-auto shrink-0 text-slate-500 hover:text-slate-200" aria-label="Dismiss the import"><X size={13} /></button>
          </div>
          <div className="mt-1 text-[12px] text-slate-400">
            Found {listed([
              `${r.part.holes.length} round hole${r.part.holes.length === 1 ? "" : "s"}`,
              r.part.bosses.length > 0 && `${r.part.bosses.length} round boss${r.part.bosses.length === 1 ? "" : "es"}`,
              (r.part.recesses?.length ?? 0) > 0 &&
                `${r.part.recesses!.length} ring-shaped recess${r.part.recesses!.length === 1 ? "" : "es"} around a hub`,
            ])}
            {r.file.solids > 1 && <> in the largest of {r.file.solids} solid bodies</>}.
          </div>
          {r.part.patterns.length > 0 ? (
            <div className="mt-2 space-y-1">
              {r.part.patterns.map((p, i) => (
                <label key={i} className={clsx("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 ring-1", i === (a?.pattern ?? imp.pattern) ? "bg-white/[0.06] ring-white/15" : "ring-transparent hover:bg-white/[0.03]")}>
                  <input type="radio" name="step-pattern" checked={i === (a?.pattern ?? imp.pattern)} disabled={imp.busy}
                    onChange={() => { setImport({ pattern: i }); importStep(); }} />
                  <span>{p.description}</span>
                  <span className="ml-auto font-mono text-[11px] text-slate-500">{p.through ? "through" : `blind ${p.depth.toPrecision(3)} mm`}</span>
                </label>
              ))}
            </div>
          ) : <div className="mt-2 text-[12px] text-amber-200/90">{r.no_adapter_reason}</div>}
          {a && (
            <>
              <ul className="mt-2 space-y-1 text-[12px] leading-snug text-slate-400">
                {a.notes.map((n) => <li key={n} className="flex gap-1.5"><span className="text-slate-600">•</span>{n}</li>)}
              </ul>
              <div className={clsx("mt-2 rounded-md px-2 py-1.5 text-[12px] ring-1", a.checks.ok ? "bg-emerald-500/[0.07] text-emerald-200 ring-emerald-500/20" : "bg-red-500/10 text-red-200 ring-red-500/20")} data-testid="step-checks">
                {a.checks.ok
                  ? <>Plate {a.plate.length} × {a.plate.width} × {a.plate.thickness} mm, measured against the imported solid: no overlap, seated on the face, all {a.checks.holes_checked} holes in line.</>
                  : <>The plate does not fit: {a.checks.overlap_mm3.toFixed(2)} mm³ of overlap, largest hole offset {a.checks.worst_axis_offset_mm.toFixed(4)} mm.</>}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <label className="text-[12px] text-slate-500">Screw
                  <select value={imp.screw} disabled={imp.busy} aria-label="Screw size" data-testid="step-screw"
                    onChange={(e) => { setImport({ screw: e.target.value }); importStep(); }}
                    className="ml-1.5 rounded-md bg-white/[0.04] px-1 py-1 font-mono text-[13px] text-slate-100 ring-1 ring-white/10">
                    <option value="">as detected</option>
                    {SCREWS.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
                  </select>
                </label>
                <label className="text-[12px] text-slate-500">Plate thickness (mm)
                  <input type="number" min={1} max={50} step={0.5} value={imp.thickness} disabled={imp.busy} aria-label="Plate thickness"
                    onChange={(e) => setImport({ thickness: Number(e.target.value) })} onBlur={() => imp.thickness !== a.plate.thickness && importStep()}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                    className="ml-1.5 w-16 rounded-md bg-white/[0.04] px-1.5 py-1 font-mono text-[13px] text-slate-100 ring-1 ring-white/10" />
                </label>
                <button disabled={imp.busy || !!busy || !a.checks.ok} onClick={buildAdapter} data-testid="step-build"
                  className="ml-auto rounded-md bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:bg-accent-hover disabled:bg-white/[0.07] disabled:text-slate-500">
                  Build the plate
                </button>
              </div>
            </>
          )}
          <p className="mt-2 text-[11px] leading-snug text-slate-500">
            Geometry recognition by the CAD kernel, not AI: round holes of one size on one axis that open onto the same flat face.
            The file is read in memory and not stored.
          </p>
        </div>
      )}
    </div>
  );
}

const Viewport = dynamic(() => import("./Viewport"), { ssr: false, loading: () => <ViewNote /> });

const TABS: { id: RightTab; label: string }[] = [
  { id: "assistant", label: "Assistant" },
  { id: "parameters", label: "Params" },
  { id: "features", label: "Features" },
  { id: "analysis", label: "Analysis" },
  { id: "requirements", label: "Requirements" },
  { id: "simulate", label: "FEA" },
  { id: "manufacture", label: "Make" },
];

const EXAMPLES = [
  "Design a 65 mm diameter wheel, 15 mm wide, with a 4 mm D-shaped shaft hole and a recessed groove for a rubber tire.",
  "Make an electronics enclosure 100 x 60 x 35 mm with 2 mm walls, M3 screw bosses, a lid and ventilation slots.",
  "Make a NEMA 17 motor mount assembly with a 4 mm plate and an 8 mm output shaft 60 mm long.",
  "Make a sheet metal bracket from 2 mm aluminium, 40 mm and 30 mm flanges, 50 mm wide, with two M4 holes in each flange.",
  "Make a 24-tooth HTD 5M pulley for a 15 mm belt with an 8 mm D-shaft bore and two M4 set screws.",
  "Make an M8 x 30 hex bolt.",
  "Generate a module 1.5 spur gear with 24 teeth, 8 mm face width and a 5 mm D-shaft bore.",
  "Design a rigid shaft coupler from a 5 mm motor shaft to an 8 mm lead screw, 25 mm long with M3 set screws.",
  "Design a pillow block for a 608 bearing with M5 mounting slots.",
  "Make a 60 x 30 x 8 mm bar with a row of 4 M5 tapped holes 12 mm apart.",
  "Design a 3:1 helical gear pair, module 1.5, 20° helix.",
  "Make a GT2 belt drive with a 20-tooth driver and a 60-tooth driven pulley about 80 mm apart.",
  "Make a snap-fit clip 20 mm long, 2 mm thick and 8 mm wide with a 1.5 mm hook in PETG.",
  "Make a hinge 40 mm long with 25 mm leaves, 3 mm thick, 5 knuckles and a 3 mm pin.",
  "Make an M4 hex standoff 12 mm long.",
  "Make a 1/4-20 bolt 1 inch long.",
];

const CAPS = ["Exact B-rep (OpenCascade)", "Verified STEP / STL, DXF for sheet metal", "Real ISO and inch threads", "FEA: stress and vibration, validated",
              "Generative design, checked by FEA", "Assemblies with measured mates", "Gears & belt drives that move", "Measured, not guessed"];

/** The start screen: the request box first, then the two other ways in (the guided demo, a STEP
 *  file), examples to try and the templates. */
function EmptyState() {
  const { templates, startFromTemplate, ask, busy, health, userKey, keyProvider, runTour } = useForge();
  // Toolbar names an open project in its own (screen-reader) h1: one page heading only
  const Head = useForge((s) => (s.project ? "h2" : "h1")) as "h1" | "h2";
  const ai = activeAi(health, userKey, keyProvider);
  const [more, setMore] = useState(false);
  const asks = useForge((s) => !s.busy && !!s.project?.messages?.[s.project.messages.length - 1]?.meta?.help);
  const quiet = "flex w-fit items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-[13px] font-medium text-slate-200 ring-1 ring-white/10 transition-colors hover:bg-white/[0.06]";
  return (
    <div className="absolute inset-0 overflow-y-auto" data-landing>
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-8 sm:px-8 sm:py-12">
        <Head className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-slate-50 sm:text-[30px]">
          From an idea to an engineered object in seconds.
        </Head>
        <p className="mt-2 max-w-[70ch] text-[13px] leading-snug text-slate-400" data-testid="what-forge-makes">
          Makes mechanical parts: brackets, gears, enclosures, wheels, pulleys, fasteners, hinges. Also simple things for the home or desk: a phone stand, a wall hook, a knob, a drawer handle.
        </p>
        <div className="mt-4"><PromptBox autoFocus large /></div>
        {asks && (
          <button type="button" data-testid="refusal-pointer" onClick={() => {
            useForge.getState().setRightTab("assistant");
            requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#refusal-question button")?.focus());
          }} className="mt-2 flex w-full items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-left text-[13px] text-slate-100 ring-1 ring-accent/40 transition-colors hover:bg-accent/15">
            <CircleHelp size={15} className="shrink-0 text-accent-soft" />
            <span>That didn&apos;t match a part FORGE makes. <span className="underline decoration-white/30 underline-offset-2">Choose what your part needs to do</span> in the Assistant panel.</span>
          </button>
        )}
        {/* what FORGE makes, in pictures: each tile does the real thing (lib/startTiles.ts); the box above stays the main way in */}
        <p className="mt-3 text-[12px] text-slate-400" id="start-tiles-label">Or click one. It runs live; nothing is replayed.</p>
        <ul aria-labelledby="start-tiles-label" data-testid="start-tiles" className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {START_TILES.map((t) => {
            const inside = (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- a 240 × 180 file of a few kB with its size given: nothing to optimise, no layout shift */}
                <img src={`/start/${t.id}.webp`} width={TILE_W} height={TILE_H} alt={`${t.label}: ${t.does}`} decoding="async"
                  className="block aspect-[4/3] h-auto w-full bg-ground object-cover" />
                <span aria-hidden className="flex h-9 items-center px-2 text-[12px] font-medium leading-tight text-slate-200">{t.label}</span>
              </>);
            const look = "block w-full overflow-hidden rounded-lg bg-white/[0.03] text-left ring-1 ring-white/10 transition-colors hover:bg-white/[0.07] hover:ring-white/25 disabled:opacity-40";
            return (
              <li key={t.id} className="min-w-0">
                {t.href
                  ? <Link href={t.href} data-testid={`tile-${t.id}`} title={t.does} className={look}>{inside}</Link>
                  : <button type="button" disabled={!!busy} onClick={() => ask(t.ask!)} data-testid={`tile-${t.id}`} title={t.does} className={look}>{inside}</button>}
              </li>);
          })}
        </ul>
        <div className="mt-2 flex items-center gap-2 text-[12px] text-slate-500">
          <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", health?.cad === "ok" ? "bg-emerald-400" : "bg-slate-500")} />OpenCascade kernel · {ai ? (ai.yours ? `${ai.name} (your key)` : `${ai.name} interpreter`) : `offline interpreter — add your key in Settings for ${!health || (health.llm.providers?.length ?? 1) > 1 ? "an AI model" : "Claude"}`}
        </div>
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <Link href="/systems?recorded=h2_inspection_bridge" className={quiet} data-testid="open-recorded"
            title="A saved run of a Gemini model from 9 December 2026: its proposals and FORGE's answers are replayed, the build and the checks are made again now. No key, no model call.">
            <History size={15} className="text-accent-soft" />See how an AI designed an assembly<span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[11px] text-slate-300">recorded</span>
          </Link>
          <button disabled={!!busy} onClick={() => runTour()} className={clsx(quiet, "disabled:opacity-40")} data-testid="tour-short"
                  title={`The short tour: ${SHORT_STEPS} steps, real requests, nothing pre-recorded`}>
            <PlayCircle size={15} className="text-accent-soft" />Run the guided demo
          </button>
          <Link href="/systems" className={quiet} data-testid="open-systems" title="Several parts designed as one machine, with rules between them">
            <Boxes size={15} className="text-accent-soft" />Open a whole machine: a two-wheel robot base
          </Link>
          <SketchCard />
          <StepImportCard />
        </div>
        <p className="mt-2 text-[12px] text-slate-500" data-testid="open-systems-more">
          Other whole machines:{" "}
          <Link href="/systems?example=gear_reduction" data-testid="open-systems-gear_reduction" className="text-slate-300 underline-offset-2 hover:text-slate-100 hover:underline">a single-stage gear reduction</Link>
          {" · "}
          <Link href="/systems?example=gripper" data-testid="open-systems-gripper" className="text-slate-300 underline-offset-2 hover:text-slate-100 hover:underline">a two-finger gripper</Link>
        </p>
        <p className="mt-2 text-[12px] text-slate-500" data-testid="tour-times">
          The guided demo is a short tour of {SHORT_STEPS} steps: about a minute and a half when the server is free, longer when it is busy.
          It sends real requests, nothing pre-recorded, and you can pause it, skip on or stop at any step.{" "}
          <button type="button" disabled={!!busy} onClick={() => runTour("full")} data-testid="tour-full"
                  className="hit text-slate-300 underline decoration-white/30 underline-offset-2 hover:text-slate-100 disabled:opacity-40">Run the full tour</button>
          {" "}instead: nine steps, with a belt drive and a generative redesign. Allow five minutes or more.
        </p>
        <EverydayList short title="Everyday things: click one to make it" />
        <h2 className="mt-7 text-[13px] font-semibold text-slate-300">Try a request</h2>
        <div className="mt-1.5 border-t border-white/[0.06]">
          {(more ? EXAMPLES : EXAMPLES.slice(0, 5)).map((e) => (
            <button key={e} disabled={!!busy} onClick={() => ask(e)}
              className="block w-full text-pretty border-b border-white/[0.06] px-1 py-1.5 text-left text-[13px] text-slate-400 transition-colors hover:bg-white/[0.03] hover:text-slate-100 disabled:opacity-40">
              {e}
            </button>
          ))}
          {!more && EXAMPLES.length > 5 && (
            <button onClick={() => setMore(true)} className="flex items-center gap-1 px-1 py-2 text-[12px] text-slate-500 hover:text-slate-200">
              <ChevronDown size={13} />{EXAMPLES.length - 5} more examples
            </button>
          )}
        </div>
        <h2 className="mt-7 text-[13px] font-semibold text-slate-300">Or start from a parametric template</h2>
        <div className="mt-1.5 grid grid-cols-2 gap-x-2 sm:grid-cols-3">
          {templates.filter((t) => t.id !== "custom").concat(templates.filter((t) => t.id === "custom")).map((t) => (
            <button key={t.id} disabled={!!busy} onClick={() => startFromTemplate(t.id)}
              className="flex min-w-0 items-center gap-2.5 rounded-md px-1.5 py-2 text-left transition-colors hover:bg-white/[0.05] disabled:opacity-40">
              <TemplateIcon id={t.id} size={17} className="shrink-0 text-slate-400" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-slate-200">{t.name}</span>
                <span className="block truncate text-[11px] text-slate-500">{t.category} · {t.params.length} params</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-8 border-t border-white/[0.06] pt-3 text-[12px] leading-relaxed text-slate-500">{CAPS.join(" · ")}</p>
      </div>
    </div>
  );
}

/** The sidebar on a small screen. The browser's own modal dialog: it takes the focus, keeps the page
 *  behind it out of reach, closes on Escape and gives the focus back. */
function Drawer() {
  const setDrawer = useForge((s) => s.setDrawer);
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {  // a wide window has the sidebar itself
    const wide = window.matchMedia("(min-width: 1024px)");
    const h = () => { if (wide.matches) setDrawer(false); };
    wide.addEventListener("change", h);
    return () => wide.removeEventListener("change", h);
  }, [setDrawer]);
  return (
    <dialog ref={ref} aria-label="Menu" onClose={() => setDrawer(false)} className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent text-slate-200 backdrop:bg-transparent">
      <div className="flex h-full">
        <div className="h-full shadow-2xl"><Sidebar /></div>
        <button aria-label="Close menu" className="flex-1 bg-black/60 focus-visible:-outline-offset-4" onClick={() => setDrawer(false)} />
      </div>
    </dialog>
  );
}

export default function Workspace() {
  const s = useForge();
  // the guided demo goes to Systems and back without a reload (lib/store/core.ts, runTour)
  const router = useRouter();
  useEffect(() => {
    const go = (href: string) => router.push(href);
    useForge.getState().setNavigate(go, "parts");
    return () => { if (useForge.getState().navigate === go) useForge.getState().setNavigate(null); };
  }, [router]);
  useRequirementsCheck();
  useEffect(() => { s.init(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the 3D code (about 1 MB) is fetched while the visitor reads the start screen, so the first part is drawn at once
  useEffect(() => { const t = setTimeout(() => void import("./Viewport").catch(() => undefined), 800); return () => clearTimeout(t); }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const st = useForge.getState();
      if (st.drawer) return;  // the keys belong to the menu
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "o") st.setTool("orbit");
      else if (k === "s") st.setTool("select");
      else if (k === "m") st.setTool("measure");
      else if (k === "f") st.requestView("fit");
      else if (k === "1") st.requestView("iso");
      else if (k === "2") st.requestView("front");
      else if (k === "3") st.requestView("top");
      else if (k === "4") st.requestView("right");
      else if (k === "escape") { st.select(null); st.clearMeasure(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // the Params tab lists the errors of a refused edit itself, but only while there is a design in it
  const showError = s.error && !(s.build && s.rightTab === "parameters" && s.error.errors.length);

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-ground text-slate-200">
      <div className="hidden lg:flex"><Sidebar /></div>
      {s.drawer && <Drawer />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar />
        {/* in the page's flow, above the view and the panel: it takes its own room and covers nothing */}
        <TourCaption />
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <main className="relative min-h-[38vh] min-w-0 flex-1">
            {s.build ? (
              <>
                <div className="absolute inset-0"><Viewport /></div>
                <div className="pointer-events-none absolute inset-0"><ViewportHud /><ComparePanel /><FeaLegend /><GenLegend /></div>
              </>
            ) : <EmptyState />}
            {!s.build && !s.busy && (
              <div data-restoring-note data-testid="restoring" className="absolute inset-0 place-items-center">
                <div role="status" className="flex items-center gap-3 rounded-lg bg-raised px-4 py-3 text-[13px] text-slate-300 ring-1 ring-white/10">
                  <Boxes size={16} className="animate-pulse text-accent" />Opening your last design…
                </div>
              </div>
            )}
            {s.busy && !s.build && (
              <div className="absolute inset-0 grid place-items-center bg-ground/70">
                <div role="status" className="flex items-center gap-3 rounded-lg bg-raised px-4 py-3 text-[13px] text-slate-300 ring-1 ring-white/10">
                  <Boxes size={16} className="shrink-0 animate-pulse text-accent" />
                  <span>{s.busy.label}… <Elapsed /><span className="block text-[12px] text-slate-500">Usually a few seconds; an assembly takes longer.</span></span>
                </div>
              </div>
            )}
            {showError && (
              <div role="alert" className="absolute left-1/2 top-3 z-30 w-[min(560px,90%)] -translate-x-1/2 rounded-lg bg-[#2a1a17] p-3 text-[13px] text-red-200 shadow-2xl ring-1 ring-red-500/30">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-red-400" />
                  <div className="flex-1">
                    <div className="font-semibold">{s.error!.message}</div>
                    {s.error!.errors.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-4 text-red-300/90">{s.error!.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
                  </div>
                  <button onClick={s.clearError} aria-label="Dismiss error" className="hit text-red-300/60 hover:text-red-200"><X size={14} /></button>
                </div>
              </div>
            )}
          </main>
          {/* on a phone the start screen has the whole height (it has its own request box); the panel comes with the first reply */}
          {/* on a phone an open design's name has a 37 px row of its own in the header (Toolbar): the panel gives it up, not the view */}
          <aside className={clsx("h-[52vh] min-h-0 w-full flex-col md:shrink-0 border-t border-white/[0.06] bg-panel md:h-auto md:w-[340px] md:border-l md:border-t-0 xl:w-[392px]",
            s.project && "max-sm:h-[calc(52vh-37px)]", !s.build && !s.project?.messages?.length ? "hidden md:flex" : "flex")}>
            {/* seven labels must fit the 340/392 px panel and a 390 px phone: text only, sized to their label; 44 px high
                (plus the border), and on a phone of 375 px or more at least 44 px wide each (they all fit) */}
            <div role="tablist" aria-label="Design panels" onKeyDown={tabKeys} className="flex h-[45px] shrink-0 items-stretch border-b border-white/[0.06] px-1">
              {TABS.map((t) => (
                <button key={t.id} {...tabProps(t.id, s.rightTab === t.id)} onClick={() => s.setRightTab(t.id)} aria-label={t.label} title={t.label}
                  aria-describedby={t.id === "analysis" && s.build?.review?.issues ? "review-badge" : t.id === "requirements" ? "req-badge" : undefined}
                  className={clsx("relative flex flex-auto items-center justify-center whitespace-nowrap px-0.5 text-[11px] font-medium transition-colors max-md:min-[375px]:min-w-11 xl:text-[12px]",
                    s.rightTab === t.id ? "text-slate-50" : "text-slate-500 hover:text-slate-200")}>
                  <span>{t.label}</span>
                  {s.rightTab === t.id && <i aria-hidden className="absolute inset-x-1 -bottom-px h-0.5 bg-accent" />}
                  {/* design review: how many checks need attention; absolute, so the labels keep their width */}
                  {t.id === "analysis" && !!s.build?.review?.issues && (
                    <span id="review-badge" data-testid="review-badge" title={`${s.build.review.issues} check${s.build.review.issues === 1 ? "" : "s"} with a warning or failure`}
                      aria-label={`${s.build.review.issues} check${s.build.review.issues === 1 ? "" : "s"} with a warning or failure`}
                      className="pointer-events-none absolute right-0 top-1 grid h-[14px] min-w-[14px] place-items-center rounded-full bg-amber-400 px-[3px] font-mono text-[10px] font-bold leading-none text-on-accent">{s.build.review.issues}</span>
                  )}
                  {t.id === "requirements" && <ReqBadge />}
                </button>
              ))}
            </div>
            <div {...panelProps(s.rightTab)} className="min-h-0 flex-1">
              {s.rightTab === "assistant" && <Assistant />}
              {s.rightTab === "parameters" && <Parameters />}
              {s.rightTab === "features" && <FeatureTree />}
              {s.rightTab === "analysis" && <AnalysisPanel />}
              {s.rightTab === "requirements" && <RequirementsPanel />}
              {s.rightTab === "simulate" && <StructuralTab />}
              {s.rightTab === "manufacture" && <ManufacturePanel />}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
