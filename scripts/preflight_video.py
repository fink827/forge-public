#!/usr/bin/env python3
"""Preflight for the AI OpenBuild video (docs/demo/OPENBUILD_VIDEO.md).

    python3 scripts/preflight_video.py

Asks the live site for every number the script says aloud and prints GO, or NO-GO with what differs.
Takes about a minute. Needs no key and only Python's standard library. Saves nothing on the site: it
uses only the routes that compute and answer (no project, no saved system, no stored analysis), and
the build package is read into memory and dropped.
"""
import json
import os
import ssl
import sys
import time
import uuid
import urllib.error
import urllib.request

SITE = (sys.argv[1] if len(sys.argv) > 1 else "https://34-9-229-137.sslip.io").rstrip("/")
SENTENCE = "A shelf bracket 60 mm wide and 4 mm thick with 5 mm holes"   # typed in shot 6
DEADLINE = time.monotonic() + 175                                         # never over 3 minutes
differs, slow = [], []
WHO = uuid.uuid4().hex   # some routes want a workspace id; nothing is stored under it
# python.org's Python on a Mac ships without root certificates until they are installed; macOS keeps
# its own here. The site's certificate is verified either way.
TLS = ssl.create_default_context()
if os.path.exists("/etc/ssl/cert.pem"):
    TLS.load_verify_locations("/etc/ssl/cert.pem")


def call(path, body=None, wait=120):
    """(headers, bytes) of one request; `wait` is the longest silence allowed, in seconds."""
    left = DEADLINE - time.monotonic()
    if left <= 1:
        raise RuntimeError("out of time: the site is too slow to check")
    req = urllib.request.Request(SITE + path, data=None if body is None else json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "preflight", "X-Forge-Client": WHO})
    try:
        with urllib.request.urlopen(req, timeout=min(left, wait), context=TLS) as r:
            return r.headers, r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError("%s answered %s: %s" % (path, e.code, e.read()[:200].decode("utf-8", "replace")))


def get(path, body=None, wait=120):
    return json.loads(call(path, body, wait)[1])


def expect(what, ok, got=""):
    if not ok:
        differs.append(what + (" (the site shows: %s)" % got if got != "" else ""))


def step(name, usual_s, fn):
    start = time.monotonic()
    try:
        return fn()
    except Exception as e:  # one failed step must not hide what the others say
        differs.append("%s: could not be checked: %s" % (name, e))
        print("  %-34s FAILED" % name)
        return None
    finally:
        took = time.monotonic() - start
        if not differs or not differs[-1].startswith(name + ":"):
            print("  %-34s %5.1f s" % (name, took))
        if took > 2 * usual_s + 3:
            slow.append("%s took %.0f s (usually about %.0f s)" % (name, took, usual_s))


def health():
    h = get("/api/health")
    expect("health is ok", h.get("status") == "ok" and h.get("cad") == "ok" and h.get("db") == "ok",
           {k: h.get(k) for k in ("status", "cad", "db")})
    expect("the site holds no key (configured: false)", h.get("llm", {}).get("configured") is False)
    expect("Gemini is offered for a visitor's own key",
           any(p.get("id") == "gemini" and p.get("model") == "gemini-3.5-flash-lite"
               for p in h.get("llm", {}).get("providers", [])))
    expect("strength analysis is on", h.get("fea") is True)
    for page in ("/", "/systems"):
        call(page)


def checks_by_id(build):
    return {c["id"]: c for c in build["checks"]}


def size(build):
    return [round(v) for v in build["bbox"]["size"]]


def all_pass(build, when):
    # since the engineering fixes of 2026-12-14 the base has a ninth row, Torque through the flats, which warns
    # (a printed bore on a 3 mm flat at twice the holding torque): the page reads "8 of 9 checks pass, 1 warning"
    bad = [(c["id"], c["status"]) for c in build["checks"] if c["status"] != "pass"]
    expect("%s: 8 of 9 checks pass, the one warning is the flats" % when, len(build["checks"]) == 9 and bad == [("flat_torque", "warn")],
           "%d checks, not passing: %s" % (len(build["checks"]), bad))


def shot1():
    ex = {e["id"]: e for e in get("/api/systems/examples")["examples"]}["robot_chassis"]
    expect("shot 1: the name Two-wheel robot base", ex["name"] == "Two-wheel robot base", ex["name"])
    b = get("/api/systems/build", {"spec": ex["spec"]})
    expect("shot 1: 25 parts", len(b["parts"]) == 25, len(b["parts"]))
    expect("shot 1: 170 x 160 x 90 mm", size(b) == [170, 160, 90], size(b))
    all_pass(b, "shot 1")
    return ex["spec"]


def shot2(spec):
    r = get("/api/systems/change", {"spec": spec, "edits": [{"part": "wheel_l", "param": "diameter", "value": 100}]})
    expect("shot 2: the 100 mm wheel is applied", r["ok"], r.get("problems") or r.get("reasons"))
    b = r["build"]
    followed = {c["ref"]: [round(c["before"], 2), round(c["after"], 2)] for c in r["changed"]}
    for ref, pair in (("wheel_l.diameter", [90, 100]), ("wheel_r.diameter", [90, 100]),
                      ("skid_front.height", [8.35, 13.35]), ("skid_rear.height", [8.35, 13.35])):
        expect("shot 2: %s %s -> %s" % (ref, pair[0], pair[1]), followed.get(ref) == pair, followed.get(ref))
    expect("shot 2: 170 x 160 x 100 mm", size(b) == [170, 160, 100], size(b))
    all_pass(b, "shot 2")
    return b


def shot3(build):
    r = get("/api/systems/change", {"spec": build["spec"], "edits": [{"part": "deck", "param": "width", "value": 40}]})
    expect("shot 3: the 40 mm deck is refused", r["ok"] is False)
    text = json.dumps(r, ensure_ascii=False)
    for words in ("22 pairs of parts overlap", "wheel_l hits bracket_r as it turns"):
        expect("shot 3: the refusal says '%s'" % words, words in text)


def shot4(build):
    d = checks_by_id(build)["drive"]
    said = d["detail"] + " " + " ".join(d.get("assumptions", []))
    expect("shot 4: Drive torque passes and is calculated", d["status"] == "pass" and d["basis"] == "calculated",
           "%s, %s" % (d["status"], d["basis"]))
    for words in ("needs 8.8 N·cm", "41.2 N·cm", "4.7 times", "Crr = 0.03", "wheels do not slip", "DM542T", "24 V"):
        expect("shot 4: Drive torque says '%s'" % words, words in said, d["detail"][:160])


def shot5(build):
    headers, data = call("/api/systems/export/package/zip", {"spec": build["spec"]})
    v = json.loads(headers.get("X-Forge-Verification") or "{}")
    expect("shot 5: the package is read back", v.get("ok") is True and v.get("zip_reads_back") is True
           and all(f.get("verified") is not False for f in v.get("files", [])) and data[:2] == b"PK")
    names = [f["name"] for f in v.get("files", [])]
    for name in ("assembly.step", "drawing.pdf", "REPORT.pdf", "PRINTING.md", "bom.csv", "ASSEMBLY.md"):
        expect("shot 5: the zip holds %s" % name, name in names)
    expect("shot 5: the zip holds print-ready files", any(n.startswith("print/") for n in names))


def shot6():
    r = get("/api/interpret", {"message": SENTENCE})
    p = (r.get("spec") or {}).get("params", {})
    expect("shot 6: the offline parser makes an L bracket, 60 wide, 4 thick, 5 mm holes",
           (r.get("spec") or {}).get("template") == "bracket" and p.get("width") == 60
           and p.get("thickness") == 4 and p.get("hole_diameter") == 5, p)
    return r["spec"]


def shot7(spec):
    s = get("/api/fea/suggest", {"spec": spec})
    expect("shot 7: Suggest says bolted to a wall through its 2 upright holes",
           s["description"].startswith("Bolted to a wall through its 2 upright holes"), s["description"])
    r = get("/api/fea", {"spec": spec, "component": s["component"], "fixtures": s["fixtures"], "quality": "coarse",
                         "loads": [{"faces": s["load_faces"], "force_n": 50, "direction": s["direction"]}]})
    res = r["results"]
    sf, peak, defl = res["safety_factor_p99"], res["safety_factor"], res["max_displacement_mm"]
    expect("shot 7: safety factor 10.5 at 50 N", abs(sf - 10.5) < 0.05, round(sf, 2))
    expect("shot 7: safety factor 2.46 at the highest point", abs(peak - 2.46) < 0.005, round(peak, 2))
    expect("shot 7: max deflection 1.11 mm", abs(defl - 1.11) < 0.006, round(defl, 3))


def finish(not_checked):
    """The verdict; leaves with 1 on NO-GO."""
    print()
    for s in slow:
        print("SLOW: " + s)
    if slow:
        print("The server may be busy with someone else's work. Wait 5 minutes and run this again.")
    if differs:
        print("NO-GO. What differs from the script:")
        for d in differs:
            print("  - " + d)
        sys.exit(1)
    print("GO. Every number the script says matches the site.")
    print("Not checked here: %s." % not_checked)


def main():
    print("Preflight against %s" % SITE)
    step("health, keyless, pages", 1, health)
    spec = step("shot 1: robot base", 8, shot1)
    build = step("shot 2: wheel 90 -> 100", 8, lambda: shot2(spec)) if spec else None
    if build:
        step("shot 3: deck 40 refused", 8, lambda: shot3(build))
        step("shot 4: drive torque", 0, lambda: shot4(build))
        step("shot 5: build package", 30, lambda: shot5(build))
    else:
        differs.append("shots 3 to 5 were not checked, because shot 1 or 2 failed")
    part = step("shot 6: bracket from the sentence", 1, shot6)
    if part:
        step("shot 7: strength, coarse", 11, lambda: shot7(part))
    else:
        differs.append("shot 7 was not checked, because shot 6 failed")
    finish("the Gemini step (needs your key), and your own browser and screen")


if __name__ == "__main__":
    main()
