#!/usr/bin/env python3
"""End-to-end check of Learn unit 13 (Competition tables, ADR 0022) on the built site, in headless
Chromium: the map lists the unit, a level's title is the page's heading, and the score sheet shows
the points of a run, when it fails and when it passes, over every version of the mat; made levels
keep a level's points, show them in the maker, and score their runs (ADR 0023 D17).

Usage: learn_tables.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def chain(blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return chained


def workspace(blocks):
    """A program: "when the program starts" with `blocks` under it, chained."""
    first = {"type": "mp_program", "x": 40, "y": 40}
    if blocks:
        first["next"] = {"block": chain(blocks)}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm, direction="FORWARD"):
    return {"type": "mp_move", "fields": {"DIRECTION": direction, "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


CLOSE = {"type": "mp_motor_run_until_stalled", "fields": {"PORT": "E", "DIRECTION": "COUNTERCLOCKWISE", "STRENGTH": 40}}
OPEN = {"type": "mp_motor_run_for", "fields": {"PORT": "E", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
        "inputs": {"AMOUNT": num(40)}}


def until_red(body):
    return {"type": "controls_whileUntil", "fields": {"MODE": "UNTIL"},
            "inputs": {"BOOL": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "C", "COLOR": "RED"}}},
                       "DO": {"block": chain(body)}}}


def set_program(page, ident, program):
    """Leaves a program in a level, as the page keeps it (progress in this browser)."""
    progress = {"levels": {ident: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")


def open_level(page, ident):
    page.go(f"{BASE}/learn/{ident}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def run_level(page):
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(0.8)
    score = page.eval(f"{T('learn-score')}?.textContent ?? ''")
    return page.eval(f"{T('learn-result')}.dataset.result"), page.eval(f"{T('learn-result')}.textContent"), score


def run(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-map')} || !!document.querySelector('.learn-bubbles')", timeout=30)
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn")
    page.until("document.body.textContent.includes('Competition tables')", timeout=30)
    check("the map lists unit 13, Competition tables",
          page.eval("document.body.textContent.includes('Competition tables')"))
    check("the map links all ten of its levels",
          page.eval("[1,2,3,4,5,6,7,8,9,10].every(n => document.querySelector(`a[href$='/learn/tables-${n}']`))"))

    # 13-1 with nothing under "when the program starts": not passed, but the barriers score.
    open_level(page, "tables-1")
    heading = page.eval("[...document.querySelectorAll('h1')].map(h => h.textContent).join(' | ')")
    check("13-1's title is the page's one h1", "The score sheet" in heading and "|" not in heading, heading)
    result, words, score = run_level(page)
    check("13-1 with no blocks does not pass", result == "fail", words)
    check("... and its score is the barriers' 20 points: parking waits for a job, as at WRO",
          score.startswith("Score: 20 of 100 points.") and "parking count only when a job has scored" in score, score)
    check("... and each job not done says its points", "(30 points)" in words and "(20 points)" in words, words)

    # 13-1 with its solution: full marks.
    set_program(page, "tables-1", workspace([move(250), CLOSE, move(680), OPEN, move(930, "BACKWARD")]))
    open_level(page, "tables-1")
    result, words, score = run_level(page)
    check("13-1's solution passes", result == "pass", words)
    check("... with full marks", score == "Score: 100 of 100 points. Full marks!", score)
    check("... within the two minutes", "of the 120 s allowed" in words, words)

    # 13-6 with its solution: every version of the mat in full.
    page.eval("localStorage.clear()")
    set_program(page, "tables-6", workspace([CLOSE, until_red([move(400)]), turn(-90), move(400), OPEN]))
    open_level(page, "tables-6")
    result, words, score = run_level(page)
    check("13-6's solution passes on all three versions of the mat", result == "pass", words)
    check("... its score the lowest of the 3",
          score == "Score: 100 of 100 points, the lowest of the 3 versions of the mat. Full marks!", score)

    # 13-6 with a program that guesses room 2: the other versions score lower.
    page.eval("localStorage.clear()")
    set_program(page, "tables-6", workspace([CLOSE, move(800), turn(-90), move(400), OPEN]))
    open_level(page, "tables-6")
    result, words, score = run_level(page)
    check("13-6: a program that guesses room 2 does not pass", result == "fail", words)
    check("... and scores the lowest version's 10 points",
          score == "Score: 10 of 100 points, the lowest of the 3 versions of the mat.", score)

    # Make your own version of 13-1 (ADR 0023 D17): its goals keep their points.
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn/tables-1")
    page.until(f"!!{T('learn-remix')} && !{T('learn-remix')}.disabled", timeout=60)
    page.click(T("learn-remix"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    page.wait(1.0)
    made_id = page.eval("new URLSearchParams(location.search).get('level')")
    made = next(level for level in page.eval(
        "JSON.parse(localStorage.getItem('matpilot.learn.own.v1') || '{\"levels\":[]}').levels") if level["id"] == made_id)
    points = [goal.get("points") for goal in made["goals"]]
    check("your own version of 13-1 keeps its points", points == [30, 20, None, 10, 10, 30], json.dumps(made["goals"]))
    check("... and parking still waits for a job", made["goals"][5].get("afterAJob") is True, json.dumps(made["goals"][5]))
    page.click(T("maker-tab-goals"))
    page.wait(0.5)
    check("the Goals tab shows a goal's points", page.eval(f"{T('maker-goal-points-0')}.value") == "30")
    check("... and how they count", page.eval(f"{T('maker-goal-counts-5')}.value") == "after")
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    result, words, score = run_level(page)
    check("Try it scores the made level's run too", score.startswith("Score: 20 of 100 points."), score or words)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9363"))
    profile = tempfile.mkdtemp(prefix="tables-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
                break
            except OSError:
                time.sleep(0.1)
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        run(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
