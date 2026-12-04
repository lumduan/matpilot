#!/usr/bin/env python3
"""End-to-end check of ADR 0023 D11-D13 (a loaded proof run again, versions of the mat, predict
levels) on the built site, in headless Chromium. Reuses learn_own_level.py's browser and fake GitHub.
Usage: learn_own_versions.py http://127.0.0.1:3399
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import learn_own_level as base  # noqa: E402

BASE = sys.argv[1]
base.BASE = BASE
T = base.T
check = base.check
store = base.store
SHOTS = base.SHOTS
DOWNLOADS = base.DOWNLOADS


def level_of(page, ident):
    return next(level for level in store(page) if level["id"] == ident)


def program_of(drive):
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": drive}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}


def set_progress(page, ident, program):
    progress = {"levels": {ident: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")


def run_level(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=120)
    page.wait(0.8)
    return page.eval(f"{T('learn-result')}.dataset.result")


def load_file(page, path):
    # A fresh page: going to the same address with only its #part would keep the old notice.
    page.go(f"{BASE}/docs")
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-load')} && !{T('learn-own-load')}.disabled")
    page.click(T("learn-own-load"))
    page.until(f"!!{T('file-load-input')}")
    page.set_file("file-load-input", path)
    page.until(f"!!{T('learn-own-note')} || !!{T('file-load-error')}", timeout=90)
    page.wait(0.3)
    return page.eval(f"({T('learn-own-note')} ?? {T('file-load-error')}).textContent")


def run(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-make')} && !{T('learn-own-make')}.disabled")
    page.click(T("learn-own-make"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    ident = page.eval("new URLSearchParams(location.search).get('level')")
    page.wait(0.8)
    check("one version: only + Another version of the mat", page.eval(f"!{T('maker-version-0')} && {T('maker-add-version')}.textContent.includes('of the mat')"))
    page.click(T("maker-add-zone"))
    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.wait(0.5)
    level = level_of(page, ident)
    zone = level["scene"]["zones"][0]
    # Version 2: a copy, then its zone moved up 300 mm (a program that does not look fails it).
    page.click(T("maker-add-version"))
    page.wait(0.5)
    check("+ Another version shows a row of versions, the new one shown",
          page.eval(f"{T('maker-version-1')}?.getAttribute('aria-pressed') === 'true' && {T('maker-version-0')}.textContent === 'The mat'"))
    base.drag_svg(page, T("piece-zone-1"), (zone["xMm"] + 100, zone["yMm"] + 100 + 300), 900)
    page.wait(0.6)
    level = level_of(page, ident)
    check("dragging on version 2 moves its zone only",
          level["scene"]["zones"][0]["yMm"] == zone["yMm"] and level["trials"][0]["scene"]["zones"][0]["yMm"] >= zone["yMm"] + 250,
          json.dumps([level["scene"]["zones"][0], level["trials"][0]["scene"]["zones"][0]]))
    page.click(T("maker-tab-mat"))
    page.set_value("maker-version-name", "Zone up")
    page.wait(0.5)
    check("the version is renamed", level_of(page, ident)["trials"][0]["label"] == "Zone up")
    check("the goals tab counts the version's goals", page.eval(f"{T('maker-tab-goals')}.textContent === 'Goals (1)'"))
    page.shot().save(os.path.join(SHOTS, "v-1-versions.png"))
    # Try it with a program that drives to the first version's zone: it fails on Zone up.
    drive = zone["xMm"] + zone["widthMm"] / 2 - level["start"]["xMm"]
    set_progress(page, ident, program_of(drive))
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"!!{T('learn-try-note')}")
    check("Try it says every version must pass", page.eval(f"{T('learn-try-note')}.textContent.includes('every version of the mat')"))
    result = run_level(page)
    check("a guess fails the second version", result == "fail" and page.eval(f"{T('learn-result')}.textContent.includes('Zone up:')"),
          page.eval(f"{T('learn-result')}.textContent"))
    check("each version's button says how it went",
          page.eval(f"{T('learn-trial-0')}.textContent.endsWith('✓') && {T('learn-trial-1')}.textContent.endsWith('✗')"))
    check("a failed run proves nothing", not level_of(page, ident).get("provedFor"))
    page.shot().save(os.path.join(SHOTS, "v-2-failed.png"))
    # Back in the maker: Zone up's zone brought nearly back, so the same drive passes both.
    page.click(T("learn-map-link"))
    page.until(f"!!{T('maker-mat')}")
    page.wait(0.6)
    page.click(T("maker-version-1"))
    page.wait(0.3)
    base.drag_svg(page, T("piece-zone-1"), (zone["xMm"] + 100, zone["yMm"] + 100 + 50), 900)
    page.wait(0.6)
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    result = run_level(page)
    check("a program that passes both versions passes", result == "pass", page.eval(f"{T('learn-result')}.textContent"))
    page.wait(1.0)
    level = level_of(page, ident)
    check("passing both proves the level", bool(level.get("provedFor")) and level.get("solution") is not None)
    # Save to this computer, then load it into an empty browser: the proof is run again.
    page.click(T("learn-map-link"))
    page.until(f"!!{T('maker-save')}")
    page.wait(0.5)
    page.click(T("maker-save"))
    page.until(f"!!{T('file-save-dialog')}")
    page.click(T("file-save-computer"))
    page.wait(1.5)
    path = os.path.join(DOWNLOADS, "My level.matpilot-level.json")
    check("the file is saved", os.path.exists(path), str(os.listdir(DOWNLOADS)))
    with open(path) as f:
        saved = json.load(f)
    check("a level with versions is a version 2 file", saved["version"] == 2 and len(saved["level"]["trials"]) == 1)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.removeItem('matpilot.learn.own.v1')")
    note = load_file(page, path)
    check("loading runs its maker's solution again, and it holds",
          "solution was run here and passed, in one block" in note, note)
    check("the loaded level is proved", bool(store(page)[0].get("provedFor")))
    page.shot().save(os.path.join(SHOTS, "v-3-loaded.png"))
    # A file that claims a proof its solution does not have: a drive of 100 mm.
    saved["level"]["id"] = "own-forged01"
    saved["level"]["title"] = "Forged"
    saved["level"]["solution"] = program_of(100)
    forged = os.path.join(DOWNLOADS, "forged.matpilot-level.json")
    with open(forged, "w") as f:
        json.dump(saved, f)
    note = load_file(page, forged)
    check("a forged proof is run, fails, and is dropped",
          "did not pass" in note and "not solved yet" in note and not level_of(page, "own-forged01").get("provedFor"), note)
    check("the forged level says not solved yet on the map",
          page.eval(f"{T('learn-own-own-forged01')}.textContent.includes('not solved yet')"))

    # Predict (D13): make your own version of 4-? “Where does the loop end?”.
    page.go(f"{BASE}/learn/loops-4")
    page.until(f"!!{T('learn-remix')} && !{T('learn-remix')}.disabled")
    page.click(T("learn-remix"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    page.wait(0.8)
    quiz = page.eval("new URLSearchParams(location.search).get('level')")
    level = level_of(page, quiz)
    check("a predict level stays a predict level, with its question", level["kind"] == "predict"
          and level["prediction"]["choices"] == ["a", "b", "c"] and level["prediction"]["answer"] == "a", json.dumps(level.get("prediction")))
    check("a predict level has one version", page.eval(f"{T('maker-add-version')}.disabled"))
    page.click(T("maker-tab-goals"))
    page.wait(0.3)
    check("the Goals tab shows the question", page.eval(f"!!{T('maker-question')} && {T('maker-answer-a')}.checked"))
    page.shot().save(os.path.join(SHOTS, "v-4-question.png"))
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"!!{T('learn-predict')}")
    check("Try it asks the question", page.eval(f"{T('learn-try-note')}.textContent.includes('Choose the answer as a player would')"))
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.click(T("learn-choice-b"))
    result = run_level(page)
    check("a wrong choice fails, saying where the robot really stopped",
          result == "fail" and page.eval(f"{T('learn-predict-wrong')}?.textContent") == "You chose B: the robot stopped in A.",
          str(page.eval(f"{T('learn-result')}.textContent")))
    page.click(T("learn-choice-a"))
    result = run_level(page)
    check("the right choice passes and proves it", result == "pass")
    page.wait(1.0)
    check("the predict level is proved", bool(level_of(page, quiz).get("provedFor")))
    # Review finding 1: a pass with another program that stops in the answer proves nothing.
    turn = {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}}
    other = program_of(200)
    other["blocks"]["blocks"][0]["next"] = {"block": {**turn, "next": other["blocks"]["blocks"][0]["next"]}}
    set_progress(page, quiz, other)
    proof_before = level_of(page, quiz)["provedFor"]
    page.go(f"{BASE}/learn/play?level={quiz}&try=1")
    page.until(f"!!{T('learn-predict')}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.click(T("learn-choice-a"))
    result = run_level(page)
    page.wait(1.5)
    check("another program passes, but does not prove a predict level",
          result == "pass" and "proved by its starting program" in page.eval(f"{T('learn-try-note')}.textContent")
          and level_of(page, quiz)["provedFor"] == proof_before,
          page.eval(f"{T('learn-try-note')}.textContent"))
    # Review finding 2: without its starting program it can still be tried, to make one.
    page.go(f"{BASE}/learn/make?level={quiz}")
    page.until(f"!!{T('maker-mat')}")
    page.click(T("maker-tab-words"))
    page.click(f"{T('maker-start-program')}.querySelector('button')")
    page.wait(0.6)
    check("a predict level without its program can still be tried",
          page.eval(f"!{T('maker-try')}.disabled && {T('maker-to-play')}?.textContent.includes('A Predict level starts with a program')"))
    page.click(T("maker-try"))
    page.until(f"!!{T('learn-predict')} || !!{T('learn-level-unfinished')}", timeout=30)
    check("its Try it page opens", page.eval(f"!!{T('learn-predict')}"))
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.click(T("learn-use-as-start"))
    page.wait(0.6)
    page.click(T("learn-choice-a"))
    result = run_level(page)
    page.wait(1.5)
    level = level_of(page, quiz)
    check("its new starting program, run as it is, proves it",
          result == "pass" and level["kind"] == "predict" and bool(level.get("provedFor"))
          and page.eval(f"{T('learn-try-proof')}.textContent.includes('Solved in 2 blocks')"),
          page.eval(f"{T('learn-try-note')}.textContent"))
    # The course's predict level says the same.
    page.go(f"{BASE}/learn/loops-4")
    page.until(f"!!{T('learn-predict')}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.click(T("learn-choice-c"))
    result = run_level(page)
    check("the course's predict level: where it really stopped",
          page.eval(f"{T('learn-predict-wrong')}?.textContent") == "You chose C: the robot stopped in A.",
          str(page.eval(f"{T('learn-result')}.textContent")))
    # A course level with versions, made your own: its versions come along.
    page.go(f"{BASE}/learn/sensors-2")
    page.until(f"!!{T('learn-remix')} && !{T('learn-remix')}.disabled")
    page.click(T("learn-remix"))
    page.until(f"!!{T('maker-version-1')}")
    check("make your own version keeps the versions of the mat",
          page.eval(f"{T('maker-version-0')}.textContent === 'Blue card' && {T('maker-version-1')}.textContent === 'Green card'"))
    # The phone: the maker's versions row fits.
    page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
    page.go(page.eval("location.href"))
    page.until(f"!!{T('maker-version-1')}")
    page.wait(1.0)
    check("on a phone, the maker does not scroll sideways",
          page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"),
          str(page.eval("[document.documentElement.scrollWidth, window.innerWidth]")))
    page.shot().save(os.path.join(SHOTS, "v-5-phone.png"))


if __name__ == "__main__":
    base.run = run
    base.main()
