// FORGE Systems: several parts as one design (backend/forge/systems, /api/systems/*).
// Everything here is what the server measured or calculated; this file only carries it.
import { ApiError, baseHeaders } from "./api";
import type { ParamDef, ParamValue } from "./types";

export interface SysPartSpec {
  id: string; template: string | null; hardware: string | null; name: string; material: string | null;
  params?: Record<string, ParamValue>; features?: unknown[];
}
export interface SysDuty {
  kind: "wheeled_base" | "gear_drive" | "gripper"; [k: string]: unknown;
}
export interface SysSpec {
  kind: "system"; name: string; ground: string; parts: SysPartSpec[]; duty?: SysDuty | null;
  links: { set: string; to: string; why: string }[]; mates: unknown[]; joints: unknown[];
  [k: string]: unknown;
}
export interface SysMesh {
  positions: string; indices: string; edges: string; vertex_count: number; triangle_count: number;
}
export interface SysComponent { name: string; part: string; kind: "made" | "purchased"; material: string; color: string; mesh: SysMesh }
export interface SysPart {
  id: string; kind: "made" | "purchased"; label: string; material: string | null; components: string[];
  placed_by: string | null; source: string | null;
  bought?: boolean;      // modelled with a solid, but a bought part: listed as purchased
  bought_dropped?: string[];   // why a bought_from claim no longer holds: it is made then
}
export type Basis = "measured" | "calculated" | "estimate" | "assumption" | "not checked";
export type SysStatus = "pass" | "warn" | "fail" | "unknown";
export interface SysCheck {
  id: string; title: string; status: SysStatus; basis: Basis; detail: string; formula?: string;
  gate?: boolean; assumptions?: string[];
  /** One plain sentence from the check's own values and status (the server writes it); absent when it has none. */
  plain?: string;
  /** The parts the check's own data names (clashing pairs, mates that don't hold, joints that aren't
   *  ok); empty when it passes. Only the geometry checks carry it. */
  parts?: string[];
  /** Structured numbers some checks carry next to their text: the shaft and bearing checks as `numbers`
   *  (`safety_factor`, `s_mm` along the shaft, `static_safety_factor`), a part's strength as `results`
   *  (`safety_factor_p99` against `target_sf`). The headline reads only these, never the text. */
  numbers?: Record<string, number | string | null>;
  results?: Record<string, unknown>;
}
export interface SysMate { a: string; b: string; kind: string; title: string; placed: boolean; ok: boolean; detail: string }
export interface SysJoint {
  kind: "bolt" | "pass"; title: string; at: string; size?: string; ok?: boolean; notes?: string[]; opening_mm?: number;
  screw?: string; clamp_mm?: number; engagement_mm?: number; engagement_d?: number; minimum_d?: number;
  meets_minimum?: boolean; clearance_hole_mm?: number; tap_drill_mm?: number; into?: string | null;
  /** bolt: the parts clamped under the head. */
  stack?: { part: string; from_mm: number; to_mm: number }[];
  /** pass: the parts the opening is cut in; `lip_mm` when it is a blind seat with a lip behind it. */
  through?: { part: string; from_mm: number; to_mm: number; lip_mm?: number; lip_opening_mm?: number }[];
  /** set screw: the part whose shaft its tip presses on. */
  press_on?: string;
}
export interface SysBomRow {
  item: number; part: string; qty: number; ids: string[]; material: string; volume_cm3: number | null;
  mass_g: number | null; process: string; source: string | null;
}
export interface SysDriven { to: string; value: ParamValue; reads: string[]; why: string }
export interface SysBuild {
  spec: SysSpec; driven: Record<string, SysDriven>; parts: SysPart[]; mates: SysMate[]; joints: SysJoint[];
  interference: { pairs_checked: number; clashes: { a: string; b: string; volume_mm3?: number }[] };
  checks: SysCheck[]; duty?: Record<string, unknown> | null;
  mass: { made_g: number; parts: { id: string; mass_g: number | null }[]; without_mass: string[];
          center_of_gravity: [number, number, number] | null; basis: Basis; note: string };
  bbox: { min: [number, number, number]; max: [number, number, number]; size: [number, number, number] };
  components: SysComponent[]; bom: SysBomRow[];
  explode: { component: string; direction: [number, number, number]; distance: number }[];
  motion?: SysMotion | null;
}
/** How a system moves, from its duty's checks: each group of solids turns about the line through
 *  `origin` along `axis` (world, mm) by `per_unit` degrees for every unit of the motion. */
export interface SysMotionGroup { components: string[]; origin: [number, number, number]; axis: [number, number, number]; per_unit: number }
export interface SysMotion {
  id: string; label: string; kind: "turn"; unit: string; min: number; max: number; of: string; note: string;
  groups: SysMotionGroup[];
}
export interface SysChangeRow { ref: string; before: ParamValue; after: ParamValue; via: string | null }
export interface SysSaved {
  id: string; name: string; version: number; updated_at: number; shared: boolean;
  summary: { size_mm: number[]; mass_g: number; parts: number; checks: Record<string, SysStatus> } | null;
  /** False: the stored design is damaged, and opening it gives an error that says so. */
  readable?: boolean;
  /** Not in the list. `op`: the id the request that made this version came with. */
  versions?: { number: number; message: string; op: string | null }[];
}
export interface SysChange {
  ok: boolean; spec: SysSpec; changed: SysChangeRow[]; errors: string[]; build: SysBuild | null; system?: SysSaved;
  /** Refused after building: the parts the failing checks of the refused build name. */
  error_parts?: string[];
}
export interface ArchAttempt { n: number; ok: boolean; built: boolean; problems: string[]; parts: number }
export interface ArchResult {
  ok: boolean; build: SysBuild | null; notes: string[]; attempts: ArchAttempt[]; tokens: number;
  stopped_by: string | null; provider: string; model: string; error: string | null;
}
export type ArchEvent = { type: "working"; text: string } | ({ type: "attempt" } & ArchAttempt)
  | { type: "result"; data: ArchResult } | { type: "error"; message: string };
export type SysEdit = { part: string; param: string; value: ParamValue } | { part: string; hardware: string };
export interface LibraryItem {
  id: string; name: string; category: string; source: string; props: Record<string, number>;
  options: ParamDef[]; note: string;
}
export interface SysVerification { ok: boolean; [k: string]: unknown }
export interface StrengthPlan { load_factor: number; budget_s: number; parts: { part: string; label: string; why_not: string | null }[] }
/** The strength entry of a package's read-back report: each part's verdict, and why for one not checked. */
export interface PackageStrength {
  target_sf: number; parts: Record<string, string>;
  results?: Record<string, { label: string; status: string; safety_factor: number | null; target_sf: number; why: string | null }>;
}

/** No answer, part of one, or an error FORGE did not word itself (a proxy, a crash; `send` gives it status 0): whether the
 *  server did what was asked is not known. */
export const noAnswer = (e: unknown) => !(e instanceof ApiError) || e.status === 0;

const CUT_OFF = "The connection to the FORGE server was lost before its answer arrived.";

/** Every request of this page: what goes wrong leaves as an ApiError in the server's own words
 *  when it gave any. An aborted request throws the browser's AbortError. */
async function send(path: string, init: RequestInit, withKey = false): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api/systems${path}`, { ...init, headers: { "Content-Type": "application/json", ...baseHeaders(withKey) } });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new ApiError("Cannot reach the FORGE server.");
  }
  if (!res.ok) {
    const b: { error?: string; errors?: string[]; detail?: unknown } = await res.json().catch(() => ({}));
    const detail = Array.isArray(b.detail) ? b.detail.map((d: { msg?: string }) => d?.msg).filter(Boolean).join("; ")
      : typeof b.detail === "string" ? b.detail : "";
    const said = b.error || detail;
    throw new ApiError(said || `Request failed (${res.status})`, b.errors || [], said || res.status < 500 ? res.status : 0);
  }
  return res;
}

/** Reads a body; one that breaks off is a lost answer, not a parser's error message. */
async function whole<T>(read: Promise<T>, signal?: AbortSignal): Promise<T> {
  try { return await read; } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(CUT_OFF);
  }
}

async function call<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const res = await send(path, { method: method ?? (body === undefined ? "GET" : "POST"), body: body === undefined ? undefined : JSON.stringify(body) });
  return whole(res.json() as Promise<T>);
}

/** The purchased parts of a build by id and designation: sent with the next edit, so the server can list the parts that
 *  edit swapped without building the old system again. */
export function purchasedNames(b: SysBuild): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of b.bom) if (r.process === "Purchased") for (const id of r.ids) out[id] = r.part;
  return out;
}

export const systems = {
  examples: () => call<{ examples: { id: string; name: string; spec: SysSpec }[] }>("/examples"),
  library: () => call<{ items: LibraryItem[] }>("/library"),
  build: (spec: SysSpec) => call<SysBuild>("/build", { spec }),
  /** Finite-element check of one made part under the loads the system puts on it. Seconds to minutes. */
  strength: (spec: SysSpec, part: string) => call<{ part: string; check: SysCheck }>("/strength", { spec, part, field: false }),
  /** Before a strength run: for each made part whether it will be analysed and, if not, why (no solve runs). */
  strengthPlan: (spec: SysSpec) => call<StrengthPlan>("/strength-plan", { spec }),
  /** With `saved`, an accepted change is stored as its next version; 409 when the server's version is not `saved.version`.
   *  `op` is this write's own id, by which the stored version can be recognised when the answer gets lost. */
  change: (spec: SysSpec, edits: SysEdit[], saved: SysSaved | null, op: string, previous?: Record<string, string>) =>
    call<SysChange>("/change", { spec, edits, ...(previous && Object.keys(previous).length ? { previous } : {}),
                                 ...(saved ? { system_id: saved.id, base_version: saved.version, op } : {}) }),
  saved: () => call<{ systems: SysSaved[] }>("/saved"),
  save: (spec: SysSpec) => call<{ system: SysSaved; build: SysBuild }>("/saved", { spec }),
  openSaved: (id: string) => call<{ system: SysSaved; build: SysBuild }>(`/saved/${encodeURIComponent(id)}`),
  putSaved: (saved: SysSaved, spec: SysSpec, message: string, op: string) =>
    call<{ system: SysSaved; build: SysBuild }>(`/saved/${encodeURIComponent(saved.id)}`, { spec, message, base_version: saved.version, op }, "PUT"),
  deleteSaved: (id: string) => call<{ deleted: string }>(`/saved/${encodeURIComponent(id)}`, undefined, "DELETE"),
  share: (id: string) => call<{ token: string }>(`/saved/${encodeURIComponent(id)}/share`, {}),
  /** Ends the system's share link: it answers 404 from then on. */
  unshare: (id: string) => call<{ shared: boolean }>(`/saved/${encodeURIComponent(id)}/share`, undefined, "DELETE"),
  shared: (token: string) => call<{ name: string; build: SysBuild }>(`/share/${encodeURIComponent(token)}`),
  /** The visitor's own model proposes a system; FORGE builds and checks each proposal. The key
   *  goes with this request only. Aborting the signal stops the run. */
  async architect(request: string, onEvent: (e: ArchEvent) => void, signal: AbortSignal): Promise<void> {
    const res = await send("/architect", { method: "POST", body: JSON.stringify({ request }), signal }, true);
    if (!res.body) throw new ApiError(CUT_OFF);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", ended = false;
    const line = (text: string) => {
      if (!text.trim()) return;
      let e: ArchEvent;
      try { e = JSON.parse(text) as ArchEvent; } catch { throw new ApiError("The FORGE server sent something this page cannot read. The run has ended without a result."); }
      ended ||= e.type === "result" || e.type === "error";
      onEvent(e);
    };
    for (;;) {
      const { value, done } = await whole(reader.read(), signal);
      buf += dec.decode(value, { stream: !done });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const text = buf.slice(0, i);
        buf = buf.slice(i + 1);
        line(text);
      }
      if (done) break;
    }
    // a run ends with its result or an error; a last line without its line break may be half of one
    if (!ended && buf.trim()) { try { JSON.parse(buf); } catch { buf = ""; } line(buf); }
    if (!ended) throw new ApiError("The connection ended before the run did, so there is no result.");
  },
  /** Downloads the file and returns the server's read-back report on it. Aborting the signal drops it. */
  async download(spec: SysSpec, what: "assembly" | "part" | "package", fmt: "step" | "stl" | "zip", part: string | undefined,
                 strength: boolean, signal: AbortSignal): Promise<SysVerification | null> {
    const res = await send(`/export/${what}/${fmt}${part ? `?part=${encodeURIComponent(part)}` : ""}`,
      { method: "POST", body: JSON.stringify(strength ? { spec, strength: true } : { spec }), signal });
    const v = res.headers.get("X-Forge-Verification");
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || `forge.${fmt}`;
    const url = URL.createObjectURL(await whole(res.blob(), signal));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return v ? (JSON.parse(v) as SysVerification) : null;
  },
};

/** 12.50 → "12.5", 8.350000000000001 → "8.35"; text and booleans as they are. */
export function fmtVal(v: ParamValue | undefined): string {
  if (typeof v === "number") return String(Math.round(v * 1000) / 1000);
  if (typeof v === "boolean") return v ? "yes" : "no";
  return v == null ? "" : String(v);
}
