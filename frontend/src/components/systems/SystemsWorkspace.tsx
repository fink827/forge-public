"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, ArrowLeft, Check, Crosshair, Download, Link2, Link2Off, Loader2, Maximize, Package, Plus, Save, Undo2, X } from "lucide-react";
import clsx from "clsx";
import { api, ApiError } from "@/lib/api";
import type { ParamDef, ParamValue, TemplateDef } from "@/lib/types";
import {
  fmtVal, noAnswer, purchasedNames, systems, type ArchResult, type LibraryItem, type SysBuild, type SysChange, type SysEdit, type SysJoint,
  type SysPart, type SysPartSpec, type SysSaved, type SysSpec, type SysStatus, type SysVerification,
  type PackageStrength, type StrengthPlan,
} from "@/lib/systems";
import { refusalText } from "@/lib/refusal";
import { useRouter } from "next/navigation";
import { useForge } from "@/lib/store";
import TourCaption from "../TourCaption";
import ViewNote from "../ViewNote";
import { CheckText } from "./CheckHead";
import { PartStrength } from "./PartStrength";
import { DutyEditor, NewDialog, ProposalCard, RECORDED_PROVIDER, isRecording, useKeySettings, type RecordedRun, type RecordingId, type StrengthRun } from "./SystemsDialogs";
import NumberInput from "./NumberInput";
const SystemViewport = dynamic(() => import("./SystemViewport"), { ssr: false, loading: () => <ViewNote /> });

type Tab = "parts" | "part" | "checks" | "bom";

/** Phone and tablet width (below Tailwind's lg, 1024 px): one column, and the parts list is a tab of the panel. The two side
 *  columns take 624 px; below 1024 the view between them is too narrow for its controls. The server renders the desktop layout. */
const PHONE = "(max-width: 1023px)";
function usePhone() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(PHONE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}
/** What became of the last thing asked for. `title` is set when the server did not answer a change
 *  with "applied" or "refused": the request failed, or its answer was lost. */
/** The guided demo's request to this page ended without the change card's answer: say why, and let the demo go on. */
function unfinishedTour(why: string) {
  const { tourSystem: t, setTourSystem } = useForge.getState();
  if (t && t.phase !== "done") setTourSystem({ ...t, phase: "done", ok: false, rows: [], unfinished: why });
}

interface Outcome { ok: boolean; edit: string; rows: SysChange["changed"]; errors: string[]; failing: string[]; parts: string[]; title?: string }
/** A write to the saved system whose answer was lost and which could not be looked up yet. */
interface Unsure { was: SysSaved; op: string; what: string; error: unknown; landed: () => void }
type What = "assembly" | "part" | "package";
type Fmt = "step" | "stl" | "zip";
/** A file being made or delivered, and what it was made from: the screen may have moved on since. */
interface FileJob { key: string; what: What; fmt: Fmt; label: string; spec: string; strength?: boolean }
/** What an open puts on screen. `query` is the address it can be opened from again. */
interface Opened { build: SysBuild; saved?: SysSaved; query?: string; shared?: boolean; proposal?: { r: ArchResult; request: string; recorded?: string } }

/** A system that was not saved, had changes, and was replaced on screen by another: kept so it can be opened again. */
interface Left { build: SysBuild; past: SysBuild[]; changes: number; proposal: Opened["proposal"] | null }
const changesOf = (n: number) => `${n} change${n === 1 ? "" : "s"}`;

/** Seconds since this was put on screen: a wait that counts is a wait that is seen to go on. */
function Elapsed() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t0 = Date.now(), id = setInterval(() => setS(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums text-slate-400" data-testid="sys-elapsed">{s} s</span>;
}

/** Parts highlighted in the view because a check or a refused change names them. `key` says which. */
interface Focus { key: string; label: string; parts: string[] }

const newOp = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("-");
const isScrew = (id: string) => id.startsWith("screw_");
const msg = (e: unknown) => (e instanceof ApiError ? [e.message, ...e.errors] : [e instanceof Error ? e.message : String(e)]);

const BASIS_NOTE: Record<string, string> = {
  measured: "Measured on the CAD solids",
  calculated: "Calculated from a formula",
  estimate: "An estimate",
  assumption: "An assumption",
  "not checked": "Not checked",
};

const STATUS_WORD: Record<SysStatus, string> = { pass: "Pass", warn: "Warning", fail: "Fail", unknown: "No result" };

function StatusDot({ status }: { status: SysStatus }) {
  return <span role="img" aria-label={STATUS_WORD[status]} className={clsx("inline-block h-2 w-2 shrink-0 rounded-full",
    status === "pass" ? "bg-emerald-400" : status === "warn" ? "bg-amber-400" : status === "unknown" ? "bg-slate-600 ring-1 ring-slate-400" : "bg-red-400")} />;
}

/** One value of a part. A value another part drives is shown with its rule and can't be typed over. */
function Field({ def, value, driven, disabled, onCommit }: {
  def: ParamDef; value: ParamValue; driven?: { to: string; why: string }; disabled: boolean; onCommit: (v: ParamValue) => void;
}) {
  const id = `sys-${def.name}`;
  let input;
  if (driven) {
    input = <div className="rounded-md bg-white/[0.03] px-2 py-1 text-right font-mono text-[13px] text-slate-300 ring-1 ring-white/[0.06]"
      data-testid={`driven-${def.name}`}>{fmtVal(value)}{def.unit && <span className="ml-1 text-[11px] text-slate-500">{def.unit}</span>}</div>;
  } else if (def.kind === "bool") {
    input = <input id={id} type="checkbox" checked={!!value} disabled={disabled} onChange={(e) => onCommit(e.target.checked)} className="justify-self-end" />;
  } else if (def.kind === "enum") {
    input = (
      <select id={id} value={String(value)} disabled={disabled} onChange={(e) => onCommit(e.target.value)}
        className="w-full rounded-md bg-ground px-1.5 py-1 font-mono text-[13px] text-slate-100 ring-1 ring-white/[0.08]">
        {def.options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
      </select>
    );
  } else {
    input = <NumberInput id={id} value={Number(value)} unit={def.unit} whole={def.kind === "int"} disabled={disabled} onCommit={onCommit}
      title={`${def.description}${def.min != null && def.max != null ? ` · range ${def.min}–${def.max}` : ""}`} />;
  }
  return (
    <div className="py-1">
      <div className="grid grid-cols-[1fr_7.5rem] items-center gap-2">
        <label htmlFor={id} className="min-w-0 break-words text-[13px] leading-snug text-slate-300" title={def.description}>{def.label}</label>
        {input}
      </div>
      {driven && (
        <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
          Follows <span className="font-mono text-slate-400">{driven.to}</span>{driven.why && <> · {driven.why}</>}
        </div>
      )}
    </div>
  );
}

function ChangeCard({ out, parts, onClose, reveal, showing, where, onShow, onRecheck }: {
  out: Outcome; parts: SysPart[]; onClose: () => void; reveal: boolean; showing: boolean; where: string; onShow: () => void; onRecheck?: () => void;
}) {
  const [first, ...rest] = out.rows;
  const ref = useRef<HTMLDivElement>(null);
  // on a phone the panel is short: the card is above the value that was just edited, so bring it into view
  useEffect(() => { if (reveal) ref.current?.scrollIntoView({ block: "nearest" }); }, [out, reveal]);
  return (
    <div ref={ref} role="status" data-testid="sys-change" className={clsx("m-3 mb-0 rounded-lg p-3 text-[13px] ring-1",
      !out.ok ? "bg-red-500/[0.08] ring-red-500/25" : out.failing.length ? "bg-amber-500/[0.08] ring-amber-500/25" : "bg-emerald-500/[0.06] ring-emerald-500/20")}>
      <div className="flex items-start gap-2">
        {out.ok ? <Check size={15} className="mt-0.5 shrink-0 text-emerald-300" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0 text-red-300" />}
        <div className="min-w-0 flex-1">
          <div className={clsx("font-medium", out.ok ? "text-emerald-100" : "text-red-100")}>
            {out.title ? out.title : !out.ok ? "Change refused; nothing was changed"
              : out.failing.length ? `Change applied; ${out.failing.join(" and ")} now fail${out.failing.length === 1 ? "s" : ""}`
              : "Change applied; no check fails"}
          </div>
          {first && (
            <div className="mt-1 font-mono text-[12px] text-slate-300">
              {first.ref}: {fmtVal(first.before)} → {fmtVal(first.after)}
            </div>
          )}
          {!first && out.edit && <div className="mt-1 font-mono text-[12px] text-slate-300">{out.edit}</div>}
        </div>
        {!onRecheck && <button onClick={onClose} aria-label="Dismiss" className="text-slate-500 hover:text-slate-200"><X size={14} /></button>}
      </div>
      {rest.length > 0 && (
        <div className="mt-2 border-t border-white/[0.06] pt-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {out.ok ? "What else changed" : "What would have changed with it"}
          </div>
          <ul className="mt-1 space-y-1" data-testid="sys-also-changed">
            {rest.map((r) => (
              <li key={r.ref} className="text-[12px] leading-snug">
                <span className="font-mono text-slate-200">{r.ref}: {fmtVal(r.before)} → {fmtVal(r.after)}</span>
                {r.via && <span className="block font-mono text-[11px] text-slate-500">= {r.via}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {out.ok && !out.title && rest.length === 0 && <div className="mt-1 text-[12px] text-slate-400">No other value depends on it.</div>}
      {out.errors.length > 0 && (
        <ul className="mt-2 space-y-1 border-t border-white/[0.06] pt-2 text-[12px] leading-snug text-red-200" data-testid="sys-refused">
          {out.errors.map((e) => <li key={e}>{refusalText(e, parts)}</li>)}
        </ul>
      )}
      {onRecheck && (
        <button onClick={onRecheck} data-testid="sys-recheck" className="mt-2 rounded-md px-2 py-1 text-[12px] text-red-100 ring-1 ring-red-400/30 hover:bg-red-500/10">
          Check the saved system again</button>
      )}
      {!out.ok && out.parts.length > 0 && (
        <button onClick={onShow} aria-pressed={showing} data-testid="sys-show-where"
          className={clsx("mt-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] ring-1 transition-colors",
            showing ? "bg-accent/20 text-slate-50 ring-accent/50" : "text-red-100 ring-red-400/30 hover:bg-red-500/10")}>
          <Crosshair size={13} />{showing ? "Showing where" : "Show where"}
          <span className="text-slate-400">· {out.parts.length} part{out.parts.length === 1 ? "" : "s"} on the current model</span>
        </button>
      )}
      {showing && <p className="mt-1 text-[11px] leading-snug text-slate-300" data-testid="sys-where-names">{where}</p>}
    </div>
  );
}

export default function SystemsWorkspace() {
  const [build, setBuild] = useState<SysBuild | null>(null);
  const [templates, setTemplates] = useState<TemplateDef[]>([]);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [busy, setBusy] = useState<string | null>("Building the system");
  const [fatal, setFatal] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [explode, setExplode] = useState(0);
  const [pose, setPose] = useState(0);            // where along the build's motion the view is drawn (0: as built)
  const [fit, setFit] = useState(0);
  const [tab, setTab] = useState<Tab>("part");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const toggleFocus = useCallback((f: Focus) => setFocus((cur) => (cur?.key === f.key ? null : f)), []);
  const [past, setPast] = useState<SysBuild[]>([]);
  const [file, setFile] = useState<(FileJob & { v: SysVerification | null; error?: string }) | null>(null);
  const [exporting, setExporting] = useState<(FileJob & { stop: AbortController }) | null>(null);
  const [unsure, setUnsure] = useState<Unsure | null>(null);
  const [strength, setStrength] = useState<Record<string, StrengthRun>>({});   // by strengthKey
  const [saved, setSaved] = useState<SysSaved | null>(null);
  const [sharedView, setSharedView] = useState(false);
  const [link, setLink] = useState<{ url: string; copied: boolean } | null>(null);
  const [dialog, setDialog] = useState(false);
  const [recording, setRecording] = useState<RecordingId | null>(null);   // the recording the box was asked to open on (?recorded=)
  const tryRefusal = useRef(false);
  const [proposal, setProposal] = useState<Opened["proposal"] | null>(null);
  const [pending, setPending] = useState<string | null>(null);   // the change being rebuilt and checked, in the user's words
  const [left, setLeft] = useState<Left | null>(null);
  // changes made and not undone since this system was opened. Not the number of undo steps: those stop at 20,
  // and a change whose undo step fell off the end is still in the model
  const [changes, setChanges] = useState(0);
  const opening = useRef(0);   // opens asked for and not yet on screen: what a change says meanwhile is about a system on its way out
  const panel = useRef<HTMLDivElement>(null);   // the side panel's scrolling box
  const body = useRef<HTMLDivElement>(null);    // in it, the open tab's own content, under the cards about the last change or file
  /** Opens a tab at its own content: under a tall card (a refused change) on a phone, the tab seemed to do nothing. */
  const openTab = (t: Tab) => {
    setTab(t);
    requestAnimationFrame(() => {
      const p = panel.current, b = body.current;
      if (p && b) p.scrollTop += b.getBoundingClientRect().top - p.getBoundingClientRect().top;
    });
  };
  // the 3D code (about 1 MB) is fetched while the server builds, not after it has answered
  useEffect(() => { void import("./SystemViewport").catch(() => undefined); }, []);
  // what is on screen, for `show`: it replaces a system, and must know whether that one would be lost
  const now = useRef<Omit<Left, "build"> & { build: SysBuild | null; kept: boolean }>({ build: null, past: [], changes: 0, proposal: null, kept: true });
  now.current = { build, past, changes, proposal, kept: !!saved || sharedView };
  useKeySettings();
  const phone = usePhone();
  const fromList = useRef(false);   // a part was picked in the list that the part's panel now replaces: the focus goes with it
  useEffect(() => { if (!phone) setTab((t) => (t === "parts" ? "part" : t)); }, [phone]);

  // ---- one thing at a time
  // What replaces the system on screen or writes to the saved one (open, change, save, undo, delete)
  // runs through `exclusive`, one after the other, so no answer can land on another system or
  // overtake a later write. What may run beside them (a share link) asks `stillHere` when its
  // answer arrives: whether the page still shows the system it was asked for.
  const alive = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef(0);
  const exclusive = useCallback((label: string, op: () => Promise<void>): Promise<void> => {
    waiting.current++;
    const run = queue.current
      .then(async () => { if (alive.current) { setBusy(label); await op(); } })
      .finally(() => { if (--waiting.current === 0) setBusy(null); });
    queue.current = run.catch(() => undefined);
    return run;
  }, []);
  const shown = useRef(0);   // counts the systems put on screen
  const stillHere = useCallback(() => { const n = shown.current; return () => alive.current && shown.current === n; }, []);
  const address = (query?: string) => window.history.replaceState(null, "", query ? `/systems?${query}` : "/systems");

  /** Put a system on screen as a fresh start: nothing of the last one stays. */
  const show = useCallback((o: Opened) => {
    if (!alive.current) return;
    shown.current++;
    // an example or a new system with changes exists nowhere but here: opening another one sets it aside, it does not drop it
    const was = now.current;
    if (was.build && !was.kept && was.changes > 0) setLeft({ build: was.build, past: was.past, changes: was.changes, proposal: was.proposal });
    setBuild(o.build); setSaved(o.saved ?? null); setSharedView(!!o.shared); setProposal(o.proposal ?? null);
    setPast([]); setChanges(0); setOutcome(null); setFile(null); setLink(null); setSelected(null); setFocus(null); setUnsure(null); setStrength({}); setFatal(null);
    setPose(0); setExplode(0); setFit((n) => n + 1);
    panel.current?.scrollTo({ top: 0 });   // a new system is read from its top, where a card about the last one would be
    address(o.query);
  }, []);

  /** The saved record is gone: what is on screen stays, as a system that is not saved. */
  const detach = useCallback(() => {
    shown.current++;
    setSaved(null); setLink(null); setUnsure(null);
    address();
  }, []);

  const failed = (title: string, e: unknown, edit = "") =>
    setOutcome({ ok: false, title, edit, rows: [], errors: msg(e), failing: [], parts: [] });

  const loadExample = async (id?: string, keepAddress = false): Promise<Opened> => {
    const ex = await systems.examples();
    const found = ex.examples.find((e) => e.id === id);
    return { build: await systems.build((found ?? ex.examples[0]).spec),
             query: keepAddress && found ? `example=${encodeURIComponent(found.id)}` : undefined };
  };
  const loadSaved = async (id: string): Promise<Opened> => {
    const r = await systems.openSaved(id);
    return { build: r.build, saved: r.system, query: `id=${id}` };
  };

  useEffect(() => {
    let live = true;
    exclusive("Building the system", async () => {
      if (!live) return;
      try {
        const [lib, tpls] = await Promise.all([systems.library(), api.templates()]);
        if (!live) return;
        setLibrary(lib.items); setTemplates(tpls);
        const q = new URLSearchParams(window.location.search);
        const token = q.get("share"), id = q.get("id"), example = q.get("example");
        // the start screen's two other links: ?recorded=<id> opens the box on that recording of the Architect, and
        // ?try=narrow-deck asks the robot base for a deck FORGE refuses (below), once it is on screen
        const rec = q.get("recorded");
        if (!token && !id && isRecording(rec)) { setRecording(rec); setDialog(true); }
        if (!token && !id && !example && q.get("try") === "narrow-deck") tryRefusal.current = true;
        // ?example=<id> (the start screen's links to each example) opens that example and keeps the address;
        // an unknown id opens the first example, as /systems does
        const o = token ? { build: (await systems.shared(token)).build, query: `share=${token}`, shared: true }
          : id ? await loadSaved(id) : example ? await loadExample(example, true) : await loadExample();
        if (live) show(o);
      } catch (e) { if (live) setFatal(msg(e)); }
    });
    return () => { live = false; };
    // runs once: what to open is read from the address the page was opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(load: () => Promise<Opened>, failure = "Could not open that system; this one is unchanged") {
    setDialog(false); setRecording(null);
    unfinishedTour("Another system was opened before the change was answered.");
    // what was said about the last change is not about the system being opened: it goes at once, not when the build lands
    setOutcome(null); setFocus(null);
    opening.current++;
    exclusive("Building the system", async () => {
      try { const o = await load(); opening.current--; show(o); } catch (e) { opening.current--; failed(failure, e); }
    });
  }

  /** Back to the system that was set aside, with its changes and its undo. What is on screen is set aside in turn if it has changes. */
  function restore() {
    if (!left || waiting.current || unsure) return;
    const back = left;
    setLeft(null);
    show({ build: back.build, proposal: back.proposal ?? undefined });
    setPast(back.past); setChanges(back.changes);
  }

  /** A recorded proposal of the Architect, built and checked again now: the proposal is the recording, every number on screen is today's.
   *  `built` is that build when the recording's box has just made it (to say what today's checks find before anybody opens it). */
  function openRecorded(run: RecordedRun, built?: SysBuild) {
    pick(async () => {
      const b = built ?? await systems.build(run.spec as SysSpec);
      const r: ArchResult = { ok: !b.checks.some((c) => c.status === "fail"), build: b, notes: run.notes, attempts: run.attempts, tokens: run.tokens,
                              stopped_by: null, provider: RECORDED_PROVIDER, model: run.model, error: null };
      return { build: b, proposal: { r, request: run.request, recorded: run.date } };
    }, "Could not build the recorded proposal; the open system is unchanged");
  }

  function startPlate() {
    pick(async () => ({
      build: await systems.build({
        kind: "system", name: "Mounting plate", ground: "plate",
        parts: [{ id: "plate", name: "Mounting plate", template: "mounting_plate", hardware: null, material: null }],
        links: [], mates: [], joints: [],
      }),
    }), "Could not build the mounting plate. The open system is unchanged.");
  }

  function save() {
    if (!build || waiting.current) return;
    exclusive("Saving", async () => {
      try {
        const r = await systems.save(build.spec);
        if (!alive.current) return;
        setSaved(r.system); setBuild(r.build); setOutcome(null);
        address(`id=${r.system.id}`);
      } catch (e) {
        failed(noAnswer(e) ? "Saving could not be confirmed: look under New for it before you save again" : "Not saved", e);
      }
    });
  }

  async function share() {
    if (!saved) return;
    const here = stillHere();
    try {
      const { token } = await systems.share(saved.id);
      if (!here()) return;
      const url = `${window.location.origin}/systems?share=${token}`;
      let copied = false;
      try { await navigator.clipboard.writeText(url); copied = true; } catch { /* shown to copy by hand */ }
      if (!here()) return;
      setLink({ url, copied }); setSaved((s) => s && { ...s, shared: true });
    } catch (e) {
      if (here() && !gone(e)) failed("Could not make the share link", e);
    }
  }

  async function stopSharing() {
    if (!saved) return;
    const here = stillHere();
    try {
      await systems.unshare(saved.id);
      if (!here()) return;
      setLink(null); setSaved((s) => s && { ...s, shared: false });
    } catch (e) {
      if (here() && !gone(e)) failed("Sharing may not have stopped, so the link may still work", e);
    }
  }

  const savedId = useRef<string | undefined>(undefined);   // as it is when a queued delete gets its turn
  useEffect(() => { savedId.current = saved?.id; }, [saved]);
  async function remove(id: string) {
    await exclusive("Deleting", async () => {
      try { await systems.deleteSaved(id); } catch (e) { if (!(e instanceof ApiError && e.status === 404)) throw e; }
      if (savedId.current === id) detach();
    });
  }

  /** A 404 for the saved system on screen: it was deleted, here or in another tab. */
  function gone(e: unknown) {
    if (!(e instanceof ApiError && e.status === 404)) return false;
    detach();
    failed("This system is no longer saved on the server; Save keeps what you see as a new one", e);
    return true;
  }

  /** A change or undo of the saved system ended in an error. When the server may have stored it all
   *  the same, its record decides what is shown; until that can be read, nothing more is written.
   *  A 409 is sure: not stored, because the saved system is no longer the version on screen. When another
   *  write came first or after, the newest version is shown without the undo history: a step back would
   *  take that write with it. */
  async function settle(u: Unsure) {
    if (gone(u.error)) return;
    const stale = u.error instanceof ApiError && u.error.status === 409;
    // a 5xx in FORGE's own words is looked up too: it costs a rebuild, and the record is sure
    if (!stale && u.error instanceof ApiError && u.error.status && u.error.status < 500) { failed(`${u.what} not made; nothing was changed`, u.error); return; }
    try {
      const r = await systems.openSaved(u.was.id);
      if (!alive.current) return;
      setUnsure(null); setSaved(r.system);
      const now = r.system.version, mine = r.system.versions?.find((v) => v.op === u.op)?.number;
      if (mine === now) {
        u.landed(); setBuild(r.build); setFocus(null); setFile(null);
        setOutcome({ ok: true, title: `The answer was lost, but the saved system is now version ${now}, shown here`,
                     edit: "", rows: [], errors: [], failing: [], parts: [] });
      } else if (now === u.was.version) {
        failed(`${u.what} not saved; the saved system is still version ${now}`, u.error);
      } else {
        setBuild(r.build); setPast([]); setFocus(null); setFile(null);
        setOutcome({ ok: false, edit: "", rows: [], failing: [], parts: [],
                     title: `${u.what} ${mine ? `saved as version ${mine}, but this system was changed again` : "not saved: this system was changed"} somewhere else. Version ${now}, the newest, is now shown`,
                     errors: mine ? [] : ["Another tab or window changed it, or an earlier change of yours arrived late. If you still want this one, make it again here."] });
      }
    } catch (e) {
      if (gone(e) || !alive.current) return;
      setUnsure(u);
      failed(stale ? `${u.what} not saved, and the newer version of this system could not be loaded` : `${u.what} could not be confirmed: it may or may not be saved`,
        stale ? e : u.error);
    }
  }

  const spec = build?.spec as SysSpec | undefined;
  const partSpec = useMemo(() => new Map((spec?.parts ?? []).map((p) => [p.id, p])), [spec]);
  const massOf = useMemo(() => new Map((build?.mass.parts ?? []).map((m) => [m.id, m.mass_g])), [build]);

  const specKey = useMemo(() => JSON.stringify(build?.spec ?? null), [build]);

  function change(edit: SysEdit, label: string) {
    if (!build || waiting.current || unsure) return;
    // a change the visitor makes while the guided demo is showing this system ends the demo here: it would
    // otherwise go on to Parts over an edit that is not saved. (The demo's own change carries `tourEdit`.)
    if (label !== tourEdit.current && useForge.getState().tourSystem) useForge.getState().stopTour();
    setFile(null); setPending(label);
    exclusive("Rebuilding and checking", async () => {
      const op = newOp(), landed = () => { setPast((p) => [...p.slice(-19), build]); setChanges((n) => n + 1); };
      try {
        const r = await systems.change(build.spec, [edit], saved, op, purchasedNames(build));
        // a refused change leaves the model as it was: of the parts its failing checks name, those on it
        const here = new Set(build.parts.map((p) => p.id));
        // with another system already asked for, this answer is not shown: the model it is about is on its way out
        if (!opening.current) setOutcome({ ok: r.ok, edit: label, rows: r.changed, errors: r.errors,
                     failing: (r.build?.checks ?? []).filter((c) => c.status === "fail").map((c) => c.title),
                     parts: r.ok ? [] : (r.error_parts ?? []).filter((id) => here.has(id)) });
        setFocus(null);
        if (r.ok && r.build) { landed(); setBuild(r.build); }
        if (r.system) setSaved(r.system);
      } catch (e) {
        if (saved) await settle({ was: saved, op, what: "Change", error: e, landed });
        else if (!opening.current) failed("The change could not be made; nothing was changed", e, label);
      }
    }).finally(() => { if (alive.current) setPending(null); });
  }

  function undo() {
    const prev = past[past.length - 1];
    if (!prev || waiting.current || unsure) return;
    if (useForge.getState().tourSystem) useForge.getState().stopTour();   // the visitor's undo ends the guided demo here
    const op = newOp(), landed = () => { setPast((p) => p.slice(0, -1)); setChanges((n) => Math.max(0, n - 1)); };
    const back = (b: SysBuild) => { landed(); setBuild(b); setOutcome(null); setFile(null); setFocus(null); };
    if (!saved) { back(prev); return; }
    exclusive("Undoing", async () => {   // the saved system goes back too, as a new version; the view follows once it has
      try {
        const r = await systems.putSaved(saved, prev.spec, "Undo", op);
        back(r.build); setSaved(r.system);
      } catch (e) { await settle({ was: saved, op, what: "Undo", error: e, landed }); }
    });
  }

  // ---- the guided demo's Systems step (lib/store/core.ts, runTour): the demo opens this page on the robot base and
  // asks for one change; this page makes it as if typed into the part's panel, and reports the change card's answer
  const router = useRouter();
  useEffect(() => {
    const go = (href: string) => router.push(href);
    useForge.getState().setNavigate(go, "systems");
    return () => { if (useForge.getState().navigate === go) useForge.getState().setNavigate(null); };
  }, [router]);
  // the start screen's tile "A refused change": the same change a visitor can type into the deck's panel, made
  // once on the robot base as it was opened. The backend answers it now; nothing here knows the answer.
  useEffect(() => {
    if (!tryRefusal.current || !build || busy || waiting.current || unsure) return;
    tryRefusal.current = false;
    if (typeof partSpec.get("deck")?.params?.width !== "number") return;
    setSelected("deck"); setTab("part");
    change({ part: "deck", param: "width", value: 40 }, `deck.width: ${fmtVal(40)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build, busy, unsure]);
  const tourSystem = useForge((st) => st.tourSystem);
  const tourEdit = useRef<string | null>(null);
  useEffect(() => {
    const t = tourSystem;
    if (!t || t.phase !== "asked" || !build || busy || waiting.current || unsure) return;
    const set = useForge.getState().setTourSystem;
    const cur = partSpec.get(t.part)?.params?.[t.param];
    if (typeof cur !== "number") { set({ ...t, phase: "done", ok: false, rows: [], errors: [`${build.spec.name} has no ${t.part}.${t.param}.`] }); return; }
    const value = t.value ?? cur + 10;
    set({ ...t, phase: "running" });
    setSelected(t.part); setTab("part");
    tourEdit.current = `${t.part}.${t.param}: ${fmtVal(value)}`;
    change({ part: t.part, param: t.param, value }, tourEdit.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourSystem, build, busy, unsure]);
  useEffect(() => {
    const t = useForge.getState().tourSystem;
    if (!t || t.phase !== "running" || busy || !outcome || outcome.edit !== tourEdit.current) return;
    // a card with a title is a request that failed (no answer from the transaction), not a refusal: said as that
    if (!outcome.ok && outcome.title) {
      const why = [outcome.title, ...outcome.errors.slice(0, 1)].join(": ").replace(/\.?$/, ".");
      unfinishedTour(`The change to ${t.part}.${t.param} could not be made: ${why}`);
      return;
    }
    useForge.getState().setTourSystem({ ...t, phase: "done", ok: outcome.ok, rows: outcome.rows, failing: outcome.failing, errors: outcome.errors });
  }, [outcome, busy]);
  // every other way the step can end settles it too, with the reason, so the demo never waits on this page
  useEffect(() => { if (fatal) unfinishedTour(`The robot base could not be built: ${fatal[0] ?? "no reason given"}`); }, [fatal]);
  // a tab opens at its own content, so a card about the link or the package, which stands above it, is brought into view
  const card = (id: string) => panel.current?.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "nearest" });
  useEffect(() => { if (link) card("sys-link"); }, [link]);
  useEffect(() => { if (exporting?.what === "package") card("sys-exporting"); }, [exporting]);
  useEffect(() => { if (file?.what === "package") card("sys-file"); }, [file]);

  // checked a moment after the clean-up, so a remount (React's development double mount) is not taken for leaving
  useEffect(() => () => { setTimeout(() => { if (!alive.current) unfinishedTour("The Systems page was left before the change was answered."); }, 0); }, []);

  async function download(what: What, fmt: Fmt, part?: string, withStrength = false) {
    if (!build || exporting || waiting.current) return;   // not while a change is on its way: the file would miss it
    const name = build.spec.name, of = part && build.parts.find((p) => p.id === part)?.label;
    const job: FileJob = { key: `${what}-${fmt}-${part ?? ""}`, what, fmt, label: of ? `${of}, ${name}` : name, spec: specKey, strength: withStrength };
    const stop = new AbortController();
    setExporting({ ...job, stop }); setFile(null);
    try {
      const v = await systems.download(build.spec, what, fmt, part, withStrength, stop.signal);
      setFile({ ...job, v });
      // a part the package's run reported on gets that result in its own panel, not a bare "Check strength"
      const res = (v as { strength?: PackageStrength | null } | null)?.strength?.results;
      if (res) setStrength((m) => {
        const next = { ...m };
        for (const [id, r] of Object.entries(res)) {
          const key = `${id}:${job.spec}`;
          if (!next[key]?.check && !next[key]?.busy) next[key] = { busy: false, packaged: { status: r.status, safety_factor: r.safety_factor, target_sf: r.target_sf, why: r.why } };
        }
        return next;
      });
    }
    catch (e) { if (!stop.signal.aborted) setFile({ ...job, v: null, error: msg(e).join(" ") }); }
    setExporting(null);
  }

  const strengthKey = (part: string) => `${part}:${specKey}`;
  function runStrength(part: string) {
    const key = strengthKey(part);
    if (!build || strength[key]?.busy) return;
    const put = (r: StrengthRun) => setStrength((m) => ({ ...m, [key]: r }));
    put({ busy: true });
    systems.strength(build.spec, part).then((r) => put({ busy: false, check: r.check }), (e) => put({ busy: false, error: msg(e)[0] }));
  }

  if (fatal) {
    return (
      <div className="relative flex h-dvh items-center justify-center bg-ground p-6">
        <div className="absolute inset-x-0 top-0"><TourCaption /></div>
        <div role="alert" className="max-w-md rounded-lg bg-red-500/10 p-4 text-[13px] text-red-200 ring-1 ring-red-500/25">
          {fatal.map((m) => <p key={m}>{m}</p>)}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            {/* plain links: the page reads what to open from its address once, when it is loaded */}
            <button onClick={() => window.location.reload()} className="text-slate-300 underline">Try again</button>
            {window.location.search && <a href="/systems" className="text-slate-300 underline">Open the two-wheel robot base</a>}
            <Link href="/" className="text-slate-300 underline">Back to parts</Link>
          </div>
        </div>
      </div>
    );
  }

  const parts = build?.parts ?? [];
  const motion = build?.motion ?? null;
  const groups: { title: string; rows: SysPart[] }[] = [
    { title: "Made parts", rows: parts.filter((p) => p.kind === "made" && !p.bought) },
    { title: "Purchased hardware", rows: parts.filter((p) => (p.kind === "purchased" || p.bought) && !isScrew(p.id)) },
    { title: "Screws, chosen by FORGE", rows: parts.filter((p) => isScrew(p.id)) },
  ];
  const sel = parts.find((p) => p.id === selected) ?? null;
  const count = (st: SysStatus) => build?.checks.filter((c) => c.status === st).length ?? 0;
  const worst: SysStatus = count("fail") ? "fail" : count("warn") ? "warn" : count("unknown") ? "unknown" : "pass";
  const verdict = count("fail") ? `${count("fail")} of ${build?.checks.length} checks fail`
    : count("warn") || count("unknown")
      ? [`${count("pass")} of ${build?.checks.length} checks pass`, count("warn") && `${count("warn")} warning${count("warn") === 1 ? "" : "s"}`,
         count("unknown") && `${count("unknown")} without a result`].filter(Boolean).join(", ")
    : `All ${build?.checks.length} checks pass`;
  const locked = !!busy || !!unsure;
  /** Parts by name, the named ones first, the same screw once with its count. */
  const names = (ids: string[]) => {
    const n = new Map<string, number>();
    for (const id of [...ids].sort((a, b) => Number(isScrew(a)) - Number(isScrew(b)))) {
      const label = parts.find((p) => p.id === id)?.label ?? id;
      n.set(label, (n.get(label) ?? 0) + 1);
    }
    return [...n].map(([label, k]) => (k > 1 ? `${k} × ${label}` : label)).join(", ");
  };

  // the parts, grouped: a column on the left on a desktop, a tab of the panel on a phone
  const partsList = groups.filter((g) => g.rows.length).map((g) => (
    <section key={g.title} className="border-b border-white/[0.06] py-2">
      <h2 className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{g.title} · {g.rows.length}</h2>
      {g.rows.map((p) => (
        <button key={p.id} onClick={() => { setSelected(p.id); setTab("part"); fromList.current = phone; }} aria-current={p.id === selected || undefined}
          onMouseEnter={() => setHovered(p.id)} onMouseLeave={() => setHovered(null)} data-testid={`sys-part-${p.id}`}
          className={clsx("flex w-full items-baseline gap-2 px-3 py-1 text-left text-[13px] transition-colors",
            p.id === selected ? "bg-accent/15 text-slate-50" : p.id === hovered ? "bg-white/[0.05] text-slate-100" : "text-slate-300 hover:bg-white/[0.04]")}>
          <span className="min-w-0 flex-1 truncate">{p.label}</span>
          <span className="shrink-0 font-mono text-[11px] text-slate-500">
            {p.kind === "made" && massOf.get(p.id) != null ? `${massOf.get(p.id)!.toFixed(1)} g` : p.id === spec?.ground ? "fixed" : ""}
          </span>
        </button>
      ))}
    </section>
  ));

  // on a phone the five buttons share one row: a little smaller, the quiet ones sharing what Build package leaves
  const quiet = "flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[12px] text-slate-300 ring-1 ring-white/10 hover:bg-white/[0.05] disabled:opacity-35 lg:flex-initial lg:justify-start lg:gap-1.5 lg:px-2 lg:text-[13px]";
  return (
    <div className="flex h-dvh flex-col bg-ground text-slate-200" data-testid="systems">
      {dialog && <NewDialog recording={recording ?? undefined} onClose={() => { setDialog(false); setRecording(null); }} onStartPlate={startPlate}
        onOpenExample={(id) => pick(() => loadExample(id))} onOpenSaved={(id) => pick(() => loadSaved(id))}
        onDelete={remove} onRecorded={openRecorded} onProposal={(r, request) => { const b = r.build; if (b) pick(async () => ({ build: b, proposal: { r, request } })); }} />}
      {/* ---- top bar */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/[0.07] bg-panel px-3 py-2 lg:h-12 lg:flex-nowrap lg:py-0">
        <Link href="/" className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-slate-400 hover:bg-white/[0.05] hover:text-slate-100">
          <ArrowLeft size={14} />Parts
        </Link>
        <h1 className="text-[13px] font-semibold tracking-wide text-slate-100">FORGE <span className="text-accent">Systems</span></h1>
        {spec && <span className="min-w-0 truncate text-[13px] text-slate-400" data-testid="sys-name">{spec.name}</span>}
        {busy && <span className="flex items-center gap-1.5 text-[12px] text-slate-400" data-testid="sys-busy"><Loader2 size={13} className="animate-spin text-accent" />{busy}…</span>}
        {saved && <span className="shrink-0 text-[12px] text-slate-500" data-testid="sys-saved">saved · version {saved.version}</span>}
        {!saved && !sharedView && changes > 0 && <span className="shrink-0 text-[12px] text-amber-200/80" data-testid="sys-unsaved">not saved · {changesOf(changes)}</span>}
        {sharedView && <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[12px] text-slate-300" data-testid="sys-shared-view">shared view: your changes here are not saved</span>}
        {/* a shared system has a sixth button: on a phone the row then wraps, or Package would leave the screen */}
        <div className="flex w-full flex-wrap items-center gap-1.5 lg:ml-auto lg:w-auto lg:flex-nowrap lg:gap-2">
          <button onClick={() => setDialog(true)} data-testid="sys-new-button" className={quiet}><Plus size={14} />New</button>
          {!sharedView && (saved
            ? <>
                <button onClick={share} data-testid="sys-share" className={quiet}><Link2 size={14} />Share</button>
                {saved.shared && <button onClick={stopSharing} data-testid="sys-share-stop" title="End the share link: it stops working" className={quiet}><Link2Off size={14} />Stop sharing</button>}
              </>
            : <button onClick={save} disabled={!build || locked} data-testid="sys-save" className={quiet}><Save size={14} />Save</button>)}
          <button onClick={undo} disabled={!past.length || locked} data-testid="sys-undo" className={quiet}><Undo2 size={14} />Undo</button>
          <button onClick={() => download("assembly", "step")} disabled={!build || !!exporting || !!busy} data-testid="sys-export-assembly" className={quiet}>
            {exporting?.what === "assembly" ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}STEP
          </button>
          <button onClick={() => download("package", "zip")} disabled={!build || !!exporting || !!busy} data-testid="sys-export-package"
            title="Assembly STEP; every part as STL and STEP; print-ready STL files with PRINTING.md; an assembly drawing and a dimensioned sheet for each made part; parts list, assembly steps, validation report"
            className="flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-accent px-1.5 py-1 text-[12px] font-semibold text-on-accent hover:bg-accent-hover disabled:bg-white/[0.07] disabled:text-slate-500 lg:justify-start lg:gap-1.5 lg:px-3 lg:text-[13px]">
            {exporting?.what === "package" ? <Loader2 size={14} className="animate-spin" /> : <Package size={14} />}<span className="lg:hidden">Package</span><span className="hidden lg:inline">Build package</span>
          </button>
        </div>
      </header>
      {/* the guided demo's caption, in the page's flow: it covers neither the view nor the change card */}
      <TourCaption />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ---- parts */}
        {!phone && <aside className="w-64 shrink-0 overflow-y-auto border-r border-white/[0.07] bg-panel" data-testid="sys-parts">{partsList}</aside>}

        {/* ---- 3D view */}
        <main className="relative min-h-[30vh] min-w-0 flex-1">
          {build && <SystemViewport build={build} selected={selected} hovered={hovered} explode={explode} pose={motion ? Math.min(pose, motion.max) : 0} fitNonce={fit}
            focus={focus?.parts} onSelect={(p) => { setSelected(p); setFocus(null); if (p) setTab("part"); }} onHover={setHovered} />}
          {!build && (
            <div className="flex h-full items-center justify-center p-4 text-[13px] text-slate-400" data-testid="sys-first-wait">
              <Loader2 size={16} className="mr-2 shrink-0 animate-spin text-accent" />
              <div><span role="status">Building the system…</span> <Elapsed />
                <p className="text-[12px] text-slate-500">Every part is built, then the checks run. Usually under 30 seconds.</p></div>
            </div>
          )}
          {build && (
            <>
              <div className="absolute left-2 top-2 flex items-center gap-3 rounded-lg bg-raised/90 px-2.5 py-1.5 text-[12px] lg:left-3 lg:top-3 lg:px-3 lg:py-2 text-slate-300 shadow-lg ring-1 ring-white/[0.08]">
                <label className="flex items-center gap-2">Exploded view
                  <input type="range" min={0} max={1} step={0.01} value={explode} onChange={(e) => setExplode(Number(e.target.value))}
                    aria-label="Exploded view" data-testid="sys-explode" className="w-28 accent-[var(--color-accent)]" />
                </label>
                <button onClick={() => setFit((n) => n + 1)} title="Fit the view" aria-label="Fit the view" className="text-slate-400 hover:text-slate-100"><Maximize size={14} /></button>
              </div>
              {focus && (
                <div className={clsx("absolute left-2 right-2 flex items-center gap-2 rounded-lg bg-raised/90 px-2.5 py-1.5 text-[12px] text-slate-200 shadow-lg ring-1 ring-accent/40 lg:left-3 lg:right-auto lg:max-w-[22rem] lg:px-3 lg:py-2",
                  motion ? "top-20 lg:top-[6.25rem]" : "top-11 lg:top-14")} data-testid="sys-focus">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                  <span className="min-w-0 flex-1 truncate" title={names(focus.parts)}>{focus.label}: {focus.parts.length} part{focus.parts.length === 1 ? "" : "s"}</span>
                  <button onClick={() => setFocus(null)} aria-label="Clear the highlight" data-testid="sys-focus-clear" className="text-slate-400 hover:text-slate-100"><X size={14} /></button>
                </div>
              )}
              {motion && (
                <div className="absolute left-2 top-11 flex items-center gap-3 rounded-lg bg-raised/90 px-2.5 py-1.5 text-[12px] text-slate-300 shadow-lg ring-1 ring-white/[0.08] lg:left-3 lg:top-14 lg:px-3 lg:py-2">
                  <label className="flex items-center gap-2" title={motion.note}>{motion.label}
                    <input type="range" min={motion.min} max={motion.max} step={motion.max / 100} value={Math.min(pose, motion.max)}
                      onChange={(e) => setPose(Number(e.target.value))}
                      aria-label={motion.label} data-testid="sys-pose" className="w-28 accent-[var(--color-accent)]" />
                  </label>
                  <span className="w-10 text-right font-mono tabular-nums text-slate-400" data-testid="sys-pose-value">{fmtVal(Math.min(pose, motion.max))}{motion.unit}</span>
                </div>
              )}
              <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-raised/90 px-2.5 py-1.5 font-mono text-[11px] lg:bottom-3 lg:left-3 lg:right-auto lg:gap-x-4 lg:gap-y-1 lg:px-3 lg:py-2 lg:text-[12px] text-slate-300 shadow-lg ring-1 ring-white/[0.08]" data-testid="sys-summary">
                <span>{build.bbox.size.map((v) => fmtVal(v)).join(" × ")} mm</span>
                <span title={build.mass.note}>{build.mass.made_g.toFixed(0)} g{build.mass.without_mass.length > 0 && ` without ${build.mass.without_mass.map((id) => parts.find((p) => p.id === id)?.label ?? id).join(", ")}`}</span>
                <span>{parts.length} parts</span>
                <button onClick={() => openTab("checks")} className="flex items-center gap-1.5 font-sans hover:text-slate-50" data-testid="sys-checks-pill">
                  <StatusDot status={worst} />
                  {verdict}
                </button>
              </div>
            </>
          )}
        </main>

        {/* ---- right panel */}
        <aside className="flex h-[48vh] w-full shrink-0 flex-col border-t border-white/[0.07] bg-panel lg:h-auto lg:w-[23rem] lg:border-l lg:border-t-0">
          <div role="tablist" aria-label="System panel" className="flex shrink-0 border-b border-white/[0.07] text-[13px]"
            onKeyDown={(e) => {   // arrow keys, Home and End move between the tabs; Tab leaves the strip from the active one
              const ids = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
              const at = ids.findIndex((b) => b === document.activeElement);
              const to = at < 0 ? -1 : e.key === "ArrowRight" ? (at + 1) % ids.length : e.key === "ArrowLeft" ? (at - 1 + ids.length) % ids.length
                : e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : -1;
              if (to < 0) return;
              e.preventDefault(); ids[to].focus(); ids[to].click();
            }}>
            {([...(phone ? [["parts", "Parts"]] : []), ["part", sel ? "Part" : "System"], ["checks", "Checks"], ["bom", "Parts list"]] as [Tab, string][]).map(([id, label]) => (
              <button key={id} role="tab" tabIndex={tab === id ? 0 : -1} aria-selected={tab === id} id={`sys-tab-btn-${id}`} aria-controls="sys-panel-body" onClick={() => openTab(id)} aria-current={tab === id || undefined} data-testid={`sys-tab-${id}`}
                className={clsx("flex-1 px-2 py-2.5 transition-colors", tab === id ? "border-b-2 border-accent text-slate-50" : "text-slate-400 hover:text-slate-200")}>
                {label}
              </button>
            ))}
          </div>
          <div ref={panel} role="tabpanel" id="sys-panel-body" aria-labelledby={`sys-tab-btn-${tab}`} className="min-h-0 flex-1 overflow-y-auto" data-testid="sys-panel">
            {proposal && <ProposalCard r={proposal.r} request={proposal.request} recorded={proposal.recorded} edited={changes} onClose={() => setProposal(null)} />}
            {link && (
              <div className="m-3 mb-0 rounded-lg bg-white/[0.03] p-2.5 text-[12px] text-slate-300 ring-1 ring-white/[0.08]" data-testid="sys-link">
                {link.copied ? "Link copied. " : "Copy this link. "}Anyone with it sees this system as it is when they open it, and cannot change yours.
                <input readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Share link" data-testid="sys-link-url"
                  className="mt-1.5 w-full rounded bg-ground px-2 py-1 font-mono text-[11px] text-slate-200 ring-1 ring-white/10" />
              </div>
            )}
            {left && (
              <div className="m-3 mb-0 rounded-lg bg-amber-500/[0.07] p-2.5 text-[12px] text-slate-300 ring-1 ring-amber-400/20" data-testid="sys-left">
                <span className="text-slate-100">{left.build.spec.name}</span> with your {changesOf(left.changes)} was not saved. It was set aside when this system opened.
                <div className="mt-1.5 flex gap-4">
                  <button onClick={restore} disabled={locked} data-testid="sys-left-restore" className="text-accent underline-offset-2 hover:underline disabled:opacity-50">Go back to it</button>
                  <button onClick={() => setLeft(null)} data-testid="sys-left-drop" className="text-slate-400 underline-offset-2 hover:underline">Discard it</button>
                </div>
              </div>
            )}
            {pending && build && (
              <div role="status" className="m-3 mb-0 flex items-start gap-2 rounded-lg bg-white/[0.03] p-2.5 text-[12px] text-slate-300 ring-1 ring-white/[0.08]" data-testid="sys-pending">
                <Loader2 size={13} className="mt-0.5 shrink-0 animate-spin text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="font-mono text-[11px] text-slate-100">{pending}</span>
                  <span className="mt-0.5 block text-slate-400">Rebuilding every part this reaches, then running all {build.checks.length} checks on the result. A change that leaves the parts not fitting together is refused, and then nothing changes; one that only asks more of them than they can do is applied, and the check that fails says so. Usually under 20 seconds.</span>
                </span>
                <Elapsed />
              </div>
            )}
            {outcome && !pending && <ChangeCard out={outcome} parts={parts} reveal={phone} showing={focus?.key === "change"} where={names(outcome.parts)}
              onRecheck={unsure ? () => exclusive("Checking the saved system", () => settle(unsure)) : undefined}
              onClose={() => { setOutcome(null); setFocus((f) => (f?.key === "change" ? null : f)); }}
              onShow={() => toggleFocus({ key: "change", label: "Where the refused change fails", parts: outcome.parts })} />}
            {exporting && (
              <div className="m-3 mb-0 flex items-start gap-2 rounded-lg bg-white/[0.03] p-2.5 text-[12px] text-slate-300 ring-1 ring-white/[0.08]" data-testid="sys-exporting">
                <span className="min-w-0 flex-1">Making the {exporting.what === "package" ? "build package" : `${exporting.fmt.toUpperCase()} file`}: {exporting.label}
                  <span className="mt-0.5 block text-slate-400">{exporting.what === "package" && exporting.strength
                    ? "A finite-element run for each made part comes first, then the files are written and every CAD file is read back before it is sent. This can take a few minutes."
                    : exporting.what === "package"
                    ? "Writing each part's CAD and print files, the drawings and the reports; every CAD file is read back before it is sent. Usually under a minute."
                    : "The file is written, then read back and compared with the model before it is sent."}</span>
                </span>
                <Elapsed />
                <button onClick={() => exporting.stop.abort()} className="text-accent underline-offset-2 hover:underline">Cancel</button>
              </div>
            )}
            {file && <FileCard file={file} spec={build?.spec ?? null} current={file.spec === specKey} onStrength={() => download("package", "zip", undefined, true)} />}
            <div ref={body} data-testid="sys-tab-body">
            {build && spec && tab === "part" && !sel && <SystemTab build={build} spec={spec} busy={locked} onChange={change} />}
            {build && spec && tab === "part" && sel && (
              <PartTab key={sel.id} part={sel} ps={partSpec.get(sel.id)} build={build} templates={templates} library={library}
                busy={locked} exporting={exporting?.key ?? null} onChange={change} onDownload={download}
                strength={strength[strengthKey(sel.id)]} onStrength={() => runStrength(sel.id)} fromList={fromList} />
            )}
            {tab === "parts" && <div data-testid="sys-parts">{partsList}</div>}
            {build && tab === "checks" && <ChecksTab build={build} names={names} focus={focus?.key ?? null} onFocus={toggleFocus} />}
            {build && tab === "bom" && <BomTab build={build} selected={selected} onPick={(id) => setSelected(id)} />}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** A delivered file: what it was made from, and what FORGE read back from that kind of file. */
function FileCard({ file, spec, current, onStrength }: { file: FileJob & { v: SysVerification | null; error?: string }; spec: SysSpec | null; current: boolean; onStrength: () => void }) {
  const ok = !file.error && file.v?.ok;
  const st = (file.v as { strength?: PackageStrength | null } | null)?.strength;
  const rows = Object.values(st?.parts ?? {}), done = rows.filter((r) => r !== "unknown").length;
  const off = file.v?.volume_deviation;
  const offer = !!ok && file.what === "package" && !st && current;
  // before the run: which parts it will not check, and why, so the wait is no surprise (no solve runs for this)
  const [plan, setPlan] = useState<StrengthPlan | "failed" | null>(null);
  useEffect(() => {
    if (!offer || !spec) return;
    let live = true;
    systems.strengthPlan(spec).then((p) => live && setPlan(p), () => live && setPlan("failed"));
    return () => { live = false; };
  }, [offer, spec]);
  const will = plan && plan !== "failed" ? plan.parts.filter((p) => !p.why_not) : [];
  const wont = plan && plan !== "failed" ? plan.parts.filter((p) => p.why_not) : [];
  const word: Record<string, string> = { pass: "Pass", warn: "Warning", fail: "Fail", unknown: "Not checked" };
  return (
    <div className={clsx("m-3 mb-0 rounded-lg p-2.5 text-[12px] ring-1", ok ? "bg-white/[0.03] text-slate-300 ring-white/[0.08]" : "bg-red-500/10 text-red-200 ring-red-500/25")} data-testid="sys-file">
      <div className="font-medium text-slate-100">{file.label}</div>
      {file.error ?? (!file.v?.ok ? "The file was not verified."
        : file.what === "package" ? "Build package delivered. FORGE read every CAD file in it back before sending, and the zip itself."
        : file.fmt === "stl" ? `File delivered. FORGE read the mesh back before sending: it is watertight${typeof off === "number" ? `, and its volume is within ${(Math.ceil(off * 1e4) / 100).toFixed(2)} % of the model's` : ""}.`
        : "File delivered. FORGE read it back before sending: it holds the same solids and volume as the model.")}
      {!current && <p className="mt-1.5 text-amber-200" data-testid="sys-file-old">Made from an earlier model, not from the one on screen now.</p>}
      {ok && file.what === "package" && (st
        ? <>
            <p className="mt-1.5 text-slate-400" data-testid="sys-file-strength">Its validation report includes strength checks: {done} part{done === 1 ? "" : "s"} analysed, {rows.length - done} not checked (each with the reason).</p>
            {st.results && (
              <ul className="mt-1.5 space-y-1" data-testid="sys-file-strength-rows">
                {Object.entries(st.results).map(([id, r]) => (
                  <li key={id} data-testid={`sys-file-strength-row-${id}`} className="leading-snug">
                    <span className="text-slate-100">{r.label}</span>{" "}
                    <span className={r.status === "pass" ? "font-semibold text-emerald-300" : r.status === "warn" ? "font-semibold text-amber-300"
                      : r.status === "fail" ? "font-semibold text-red-300" : "font-semibold text-slate-300"}>{word[r.status] ?? r.status}</span>
                    {r.status !== "unknown" && r.safety_factor !== null
                      ? <span className="text-slate-400"> · safety factor {+r.safety_factor.toPrecision(3)} against {+r.target_sf.toPrecision(3)} asked</span>
                      : <span className="text-slate-400"> · {r.why ?? "no reason was given"}</span>}
                  </li>))}
              </ul>)}
          </>
        : <div className="mt-1.5 text-slate-400">
            <p>Its validation report says strength was not run.</p>
            {offer && (plan === "failed"
              ? <p className="mt-1" data-testid="sys-strength-plan">Which parts it can analyse is only known when it runs; a part it cannot analyse is listed as not checked, never as a pass.</p>
              : plan && (
                <div className="mt-1" data-testid="sys-strength-plan">
                  <p>Before you run it: {will.length} part{will.length === 1 ? " is" : "s are"} eligible for analysis{will.length ? ` (${will.map((p) => p.label).join(", ")})` : ""}
                    {wont.length ? `; ${wont.length} will not be checked and will not count as passing:` : "."}</p>
                  {wont.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4" data-testid="sys-strength-plan-wont">
                      {wont.map((p) => <li key={p.part} data-testid={`sys-strength-plan-wont-${p.part}`}><span className="text-slate-200">{p.label}</span>: {p.why_not}</li>)}
                    </ul>)}
                  <p className="mt-1" data-testid="sys-strength-plan-note">Eligible is not the same as analysed: the {plan.budget_s.toFixed(0)} s the package allows for strength checks, and the solver
                    (a mesh that fails, loads that do not balance), decide the final coverage. A part the run does not finish is listed as not checked, never as a pass.</p>
                </div>))}
            {current && <p className="mt-1"><button onClick={onStrength} data-testid="sys-package-strength" className="text-accent underline-offset-2 hover:underline">
              Build it again with strength checks</button> (a finite-element run per part; up to a few minutes).</p>}
          </div>)}
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) =>
  <h3 className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{children}</h3>;

function SystemTab({ build, spec, busy, onChange }: { build: SysBuild; spec: SysSpec; busy: boolean; onChange: (e: SysEdit, label: string) => void }) {
  const cg = build.mass.center_of_gravity;
  return (
    <div className="p-3 text-[13px]">
      <p className="leading-snug text-slate-400">
        Several parts designed as one machine. Pick a part in the list or in the view to see and change its values;
        values that follow another part update with it. A change that leaves the parts not fitting together is refused; one
        that only asks more of them than they can do is applied, and the check that fails says so.
      </p>
      <H>Measured on the model</H>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[12px]">
        <dt className="font-sans text-slate-400">Size</dt><dd className="text-right">{build.bbox.size.map((v) => fmtVal(v)).join(" × ")} mm</dd>
        <dt className="font-sans text-slate-400">{build.mass.without_mass.length ? "Mass without " + build.mass.without_mass.map((id) => build.parts.find((p) => p.id === id)?.label ?? id).join(", ") : "Mass"}</dt><dd className="text-right">{build.mass.made_g.toFixed(1)} g</dd>
        {cg && <><dt className="font-sans text-slate-400">Centre of gravity</dt><dd className="text-right">{cg.map((v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)).join(", ")} mm</dd></>}
        <dt className="font-sans text-slate-400">Fixed part</dt><dd className="text-right">{spec.ground}</dd>
      </dl>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">{build.mass.note}</p>
      {spec.duty && (
        <>
          <H>What it has to do</H>
          <DutyEditor duty={spec.duty} disabled={busy} onChange={onChange} />
          <p className="mt-1 text-[11px] leading-snug text-slate-500">Change a number and the checks run again against it.</p>
        </>
      )}
      <H>Rules between parts · {spec.links.length}</H>
      <ul className="space-y-1.5" data-testid="sys-links">
        {spec.links.map((l) => (
          <li key={l.set} className="rounded-md bg-white/[0.03] px-2 py-1.5 ring-1 ring-white/[0.06]">
            <div className="font-mono text-[12px] text-slate-200">{l.set} <span className="text-slate-500">=</span> {l.to}</div>
            {l.why && <div className="text-[11px] leading-snug text-slate-500">{l.why}</div>}
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-white/[0.06] pt-3 text-[11px] leading-snug text-slate-500">
        Everything on this page is built, measured and calculated by engineering code (a CAD kernel and formulas shown under
        Checks), not by AI. A language model is used only when you ask for a new system, and then only to write its specification.
      </p>
    </div>
  );
}

/** What a joint does to one part it touches. */
function jointText(j: SysJoint, part: string) {
  if (j.kind === "bolt") return <>{j.screw}{j.engagement_mm != null && <> · {fmtVal(j.engagement_mm)} mm of thread ({fmtVal(j.engagement_d)} × d, minimum {fmtVal(j.minimum_d)})</>}</>;
  const cut = j.through?.find((t) => t.part === part) ?? j.through?.[0];
  if (cut?.lip_mm == null) return "opening cut for a shaft or boss";
  return `blind seat Ø${fmtVal(j.opening_mm)} mm, ${fmtVal(cut.to_mm - cut.from_mm)} mm deep; ${fmtVal(cut.lip_mm)} mm lip behind it${cut.lip_opening_mm ? ` with a Ø${fmtVal(cut.lip_opening_mm)} mm hole` : ""}`;
}

function PartTab({ part, ps, build, templates, library, busy, exporting, onChange, onDownload, strength, onStrength, fromList }: {
  part: SysPart; ps: SysPartSpec | undefined; build: SysBuild; templates: TemplateDef[]; library: LibraryItem[]; busy: boolean;
  exporting: string | null; onChange: (e: SysEdit, label: string) => void;
  onDownload: (what: What, fmt: Fmt, part?: string) => void; strength: StrengthRun | undefined; onStrength: () => void;
  fromList: React.RefObject<boolean>;
}) {
  const head = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (fromList.current) head.current?.focus({ preventScroll: true }); fromList.current = false; }, [fromList]);
  const item = ps?.hardware ? library.find((i) => i.id === ps.hardware) : undefined;
  const tpl = ps?.template ? templates.find((t) => t.id === ps.template) : undefined;
  // every value is listed here, whatever the Custom part's base shape: a link or a feature expression of the system
  // may read one the part's own geometry ignores (single parts have neither, and filter them: Parameters.tsx)
  const defs = item ? item.options : tpl?.params ?? [];
  const same = item ? library.filter((i) => i.category === item.category) : [];
  const mates = build.mates.filter((m) => m.a.split(".")[0] === part.id || m.b.split(".")[0] === part.id);
  const joints = build.joints.filter((j) => [j.at.split(".")[0], j.into, j.press_on, ...(j.stack ?? []).map((t) => t.part), ...(j.through ?? []).map((t) => t.part)].includes(part.id));
  const screw = isScrew(part.id);
  const groupsOf = [...new Set(defs.map((d) => d.group))];
  const mass = build.mass.parts.find((m) => m.id === part.id)?.mass_g;
  return (
    <div className="p-3 text-[13px]" data-testid="sys-part-panel">
      <div className="flex items-baseline gap-2">
        <span ref={head} tabIndex={-1} role="heading" aria-level={2} data-testid="sys-part-head" className="text-[15px] font-semibold text-slate-50 outline-none">{part.label}</span>
        <span className="font-mono text-[11px] text-slate-500">{part.id}</span>
      </div>
      <div className="mt-0.5 text-[12px] text-slate-400">
        {part.kind === "made" && !part.bought ? <>Made part · {part.material?.toUpperCase()}{mass != null && <> · {mass.toFixed(1)} g</>}</>
          : <>Purchased{mass != null && !screw && (part.bought ? <> · {mass.toFixed(1)} g (from its modelled solid)</> : <> · {mass.toFixed(0)} g (datasheet)</>)}</>}
        {tpl && <> · {tpl.name}</>}
      </div>
      {part.bought_dropped && part.bought_dropped.length > 0 && <p className="mt-2 rounded-md bg-amber-500/10 px-2 py-1.5 text-[12px] leading-snug text-amber-200 ring-1 ring-amber-500/20" data-testid="sys-bought-dropped">Not the cited bought part any more ({part.bought_dropped.join("; ")}): FORGE lists it as made.</p>}
      {part.source && <p className="mt-2 rounded-md bg-white/[0.03] px-2 py-1.5 text-[12px] leading-snug text-slate-300 ring-1 ring-white/[0.06]" data-testid="sys-source">Dimensions from: {part.source}</p>}
      {screw && <p className="mt-2 text-[12px] leading-snug text-slate-400">FORGE picked this screw&apos;s length from the measured material under its head; it changes when the parts it joins change.</p>}

      {item && same.length > 1 && (
        <>
          <H>Model</H>
          <select value={item.id} disabled={busy} aria-label="Model" onChange={(e) => onChange({ part: part.id, hardware: e.target.value }, `${part.id}: ${e.target.value}`)}
            className="w-full rounded-md bg-ground px-1.5 py-1 text-[13px] text-slate-100 ring-1 ring-white/[0.08]">
            {same.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </>
      )}
      {item && (
        <>
          <H>Fixed by its source</H>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[12px]">
            {Object.entries(item.props).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-slate-400">{k.replace(/_/g, " ")}</dt><dd className="text-right font-mono text-slate-200">{fmtVal(v)}</dd></div>
            ))}
          </dl>
          {item.note && <p className="mt-1 text-[11px] leading-snug text-slate-500">{item.note}</p>}
        </>
      )}

      {groupsOf.map((g) => (
        <div key={g}>
          <H>{g || "Values"}</H>
          {defs.filter((d) => d.group === g).map((d) => {
            const dr = build.driven[`${part.id}.${d.name}`];
            const value = dr ? dr.value : ps?.params?.[d.name] ?? d.default;
            return <Field key={d.name} def={d} value={value} driven={dr} disabled={busy}
              onCommit={(v) => onChange({ part: part.id, param: d.name, value: v }, `${part.id}.${d.name}: ${fmtVal(v)}`)} />;
          })}
        </div>
      ))}

      {part.kind === "made" && (
        <>
          <H>Files for this part</H>
          <div className="flex gap-2">
            {(["stl", "step"] as const).map((f) => (
              <button key={f} disabled={!!exporting || busy} onClick={() => onDownload("part", f, part.id)} data-testid={`sys-part-${f}`}
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] text-slate-200 ring-1 ring-white/10 hover:bg-white/[0.05] disabled:opacity-40">
                {exporting === `part-${f}-${part.id}` ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}{f.toUpperCase()}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-500">With the holes its screws and shafts need, in the part&apos;s own coordinates, not at its place in the system.</p>
          <H>Strength</H>
          <PartStrength run={strength} onRun={onStrength} part={part.label} material={part.material} duty={build.spec.duty?.kind ?? null} />
        </>
      )}

      {mates.length > 0 && (
        <>
          <H>How it is placed · {mates.length}</H>
          <ul className="space-y-1">
            {mates.map((m, i) => (
              <li key={i} className="flex items-start gap-2 text-[12px] leading-snug">
                <span className="mt-1"><StatusDot status={m.ok ? "pass" : "fail"} /></span>
                <span><span className="text-slate-200">{m.title || `${m.a} on ${m.b}`}</span><span className="block text-slate-500">{m.detail}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
      {joints.length > 0 && (
        <>
          <H>Screws and openings · {joints.length}</H>
          <ul className="space-y-1">
            {joints.map((j, i) => (
              <li key={i} className="flex items-start gap-2 text-[12px] leading-snug">
                <span className="mt-1"><StatusDot status={j.ok === false ? "fail" : j.meets_minimum === false ? "warn" : "pass"} /></span>
                <span>
                  <span className="text-slate-200">{j.title}</span>
                  <span className="block text-slate-500">
                    {jointText(j, part.id)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ChecksTab({ build, names, focus, onFocus }: { build: SysBuild; names: (ids: string[]) => string; focus: string | null; onFocus: (f: Focus) => void }) {
  const here = new Set(build.parts.map((p) => p.id));
  return (
    <div className="space-y-2 p-3" data-testid="sys-checks">
      {build.checks.map((c) => {
        // a check whose own data names parts can show them; one that passes names none
        const parts = (c.parts ?? []).filter((id) => here.has(id));
        const key = `check:${c.id}`, on = focus === key;
        const show = parts.length ? () => onFocus({ key, label: c.title, parts }) : undefined;
        return (
        <div key={c.id} data-testid={`sys-check-${c.id}`}
          {...(show && { role: "button", tabIndex: 0, "aria-pressed": on, onClick: show,
                         onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } } })}
          className={clsx("rounded-lg p-3 ring-1", on ? "bg-accent/10 ring-accent/50" : "bg-white/[0.03] ring-white/[0.07]",
            show && "cursor-pointer transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-accent/60")}>
          <div className="flex items-center gap-2">
            <StatusDot status={c.status} />
            <span className="text-[13px] font-medium text-slate-100">{c.title}</span>
            <span className="ml-auto text-[11px] text-slate-300" aria-hidden>{STATUS_WORD[c.status]}</span>
            <span className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 ring-1 ring-white/10" title={BASIS_NOTE[c.basis]}>{c.basis}</span>
          </div>
          <CheckText c={c} />
          {show && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-accent" data-testid={`sys-check-where-${c.id}`}>
              <Crosshair size={12} />{on ? `Shown in the view (${parts.length} part${parts.length === 1 ? "" : "s"}); click again to clear`
                : `Show where: ${parts.length} part${parts.length === 1 ? "" : "s"}`}
            </p>
          )}
          {on && <p className="mt-1 text-[11px] leading-snug text-slate-300" data-testid={`sys-check-names-${c.id}`}>{names(parts)}</p>}
        </div>
        );
      })}
      <div className="rounded-lg p-3 text-[12px] leading-snug text-slate-400 ring-1 ring-white/10">
        <div className="mb-1 font-medium text-slate-300">Not checked by FORGE</div>
        Strength of the assembled parts under load, fatigue and wear, a motor&apos;s torque while it turns (unless its
        check above quotes the maker&apos;s torque curve), and the tolerances of your printer. This design has not been built or tested physically.
      </div>
    </div>
  );
}

function BomTab({ build, selected, onPick }: { build: SysBuild; selected: string | null; onPick: (id: string) => void }) {
  return (
    <div className="p-3" data-testid="sys-bom">
      <table className="w-full text-left text-[12px]">
        <thead className="text-[11px] uppercase tracking-wide text-slate-500">
          <tr><th className="pb-1 pr-2 font-semibold">Qty</th><th className="pb-1 pr-2 font-semibold">Item</th><th className="pb-1 text-right font-semibold">Each</th></tr>
        </thead>
        <tbody>
          {build.bom.map((r) => (
            <tr key={r.item} onClick={() => onPick(r.ids[0])} className="cursor-pointer border-t border-white/[0.06] align-top hover:bg-white/[0.03]">
              <td className="py-1.5 pr-2 font-mono text-slate-200">{r.qty}</td>
              <td className="py-1.5 pr-2">
                <button aria-pressed={!!selected && r.ids.includes(selected)} className="text-left text-slate-200">{r.part}</button>{/* the row takes its click */}
                <div className="text-[11px] leading-snug text-slate-500">{r.source ? `Buy · ${r.source}` : `${r.process} · ${r.material}`}</div>
              </td>
              <td className="whitespace-nowrap py-1.5 text-right font-mono text-slate-400">{r.mass_g != null ? `${r.mass_g.toFixed(1)} g` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] leading-snug text-slate-500">No prices: FORGE has no price source it can stand behind.</p>
    </div>
  );
}
