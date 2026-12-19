#!/usr/bin/env python3
"""Preflight for the SLAY HACKS video (recorded Dec 22; the script is the author's SLAYHACKS_VIDEO_PLAN.md).

    python3 scripts/preflight_slayhacks.py

Asks the live site for every number that script says aloud and prints GO, or NO-GO with what differs. The sizing run
takes minutes; the rest about two. Needs no key and only Python's standard library, and saves nothing on the site
(see preflight_video.py, whose checks of the shots both videos share it reuses).
"""
import time

import preflight_video as pv
from preflight_video import checks_by_id, expect, get, step


def rows(shot, build, total, not_passing):
    bad = [(c["id"], c["status"]) for c in build["checks"] if c["status"] != "pass"]
    expect("%s: %d checks, not passing: %s" % (shot, total, not_passing), len(build["checks"]) == total and sorted(bad) == sorted(not_passing),
           "%d checks, not passing: %s" % (len(build["checks"]), bad))


def says(shot, check, *words):
    for w in words:
        expect("%s: %s says '%s'" % (shot, check["title"], w), w in check["detail"], check["detail"][:260])


def example(sid):
    return {e["id"]: e for e in get("/api/systems/examples")["examples"]}[sid]["spec"]


def shot4(spec):
    b = get("/api/systems/build", {"spec": spec})
    by = checks_by_id(b)
    flats = by["flat_torque"]
    expect("shot 4: the warning is Torque through the flats, calculated", (flats["status"], flats["basis"]) == ("warn", "calculated"))
    expect("shot 4: the bore could give way at twice the motor's torque (factor under 1, load factor 2)",
           flats["numbers"]["safety_factor"] < 1 and flats["numbers"]["load_factor"] == 2, flats["numbers"])
    says("shot 4", by["drive"], "needs 7.8 N\u00b7cm", "41.2 N\u00b7cm (its maker's curve)", "5.3 times")


def shot6():
    b = get("/api/systems/build", {"spec": example("gear_reduction")})
    by = checks_by_id(b)
    rows("shot 6", b, 12, [("retention", "warn"), ("flat_torque", "warn"), ("motor_shaft_load", "unknown")])
    says("shot 6", by["mesh"], "47.250 mm apart", "Ratio 2.5 : 1")
    says("shot 6", by["teeth"], "motor's holding torque", "safety factor 2.1")
    says("shot 6", by["motor_shaft_load"], "Not checked: no sourced radial rating")


def shot7():
    b = get("/api/systems/build", {"spec": example("gripper")})
    by = checks_by_id(b)
    rows("shot 7", b, 13, [("flat_torque", "warn")])
    says("shot 7", by["travel"], "no moving part overlaps anything")
    says("shot 7", by["jaw"], "8.75 mm closed", "75.74 mm", "40 mm wide: it fits")
    says("shot 7", by["grip"], "3.68 N", "2.25 times")


def shot8(spec):
    r = get("/api/systems/strength", {"spec": spec, "part": "bracket_l"})
    r = r.get("check", r)
    expect("shot 8: the left motor bracket passes under the machine's loads", r.get("status") == "pass", r.get("status"))
    print("    on screen: %s" % str(r.get("detail"))[:170])


def shot10(spec):
    r = get("/api/optimize", {"spec": spec, "load_n": round(5 * 9.81, 2), "target_sf": 2}, wait=480)
    f = r["final"]
    expect("shot 10: the sized bracket holds 5 kg with a factor of 2 or more", f["sf"] >= 2, f)
    expect("shot 10: it got lighter", r["mass_change_pct"] < 0, r["mass_change_pct"])
    print("    on screen: %s %s -> %s %s, %.1f -> %.1f g, factor %.2f, %d analyses" % (
        r["label"], r["from"], r["to"], r["unit"], r["start"]["mass_g"], f["mass_g"], f["sf"], len(r["evaluations"])))


def main():
    pv.DEADLINE = time.monotonic() + 900
    print("Preflight for the SLAY HACKS script against %s" % pv.SITE)
    step("health, keyless, pages", 1, pv.health)
    spec = step("shot 1: robot base", 8, pv.shot1)
    if spec:
        step("shot 4: the warning, drive torque", 8, lambda: shot4(spec))
        wide = step("shot 2: wheel 90 -> 100", 8, lambda: pv.shot2(spec))
        if wide:
            step("shot 3: deck 40 refused", 8, lambda: pv.shot3(wide))
            step("shot 5: build package", 30, lambda: pv.shot5(wide))
        step("shot 8: bracket strength", 25, lambda: shot8(spec))
    step("shot 6: gearbox", 15, shot6)
    step("shot 7: gripper", 25, shot7)
    part = step("shot 9: bracket from the sentence", 1, pv.shot6)
    if part:
        step("shot 9: strength, coarse", 11, lambda: pv.shot7(part))
        step("shot 10: sizing for 5 kg", 180, lambda: shot10(part))
    pv.finish("the AI step of shot 11 (needs your key), and your own browser and screen")


if __name__ == "__main__":
    main()
