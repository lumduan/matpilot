#!/usr/bin/env python3
"""
A level in a low window (ADR 0022, amendment of 2027-01-01): the robot keeps its room in the page a
laptop has when its screen is enlarged, on a large phone on its side, and with the browser's text at
its largest. The buttons that show only their picture there still say what they are, no button is lost,
and the blocks stay as they were while the window changes. A tablet's keyboard, which makes the window
lower in some browsers, leaves everything in its place. The Python opens under the blocks where the
window is too narrow for both. A window 720 px high is as it was.

    CHROME=... uv run --with websocket-client --with pillow python scripts/e2e/learn_low_window.py http://127.0.0.1:3400
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3400"
SHOTS = os.environ.get("E2E_SHOTS", "/tmp/learn-low-window")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS" if ok else "FAIL"), name, "" if ok else f"— {detail}", flush=True)


# Where the parts are, in CSS pixels, and what each of the stage's buttons shows and is called.
LOOK = """(() => {
  const box = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height) }; };
  const stage = document.querySelector('.learn-stage');
  const buttons = [...document.querySelectorAll('.learn-cameras button, .learn-controls button')].filter((e) => e.getClientRects().length).map((e) => {
    const words = e.querySelector('.swap-label > :not(.swap-label-off) .button-words, :scope > .button-words');
    return { id: e.dataset.testid, name: (e.getAttribute('aria-label') || e.innerText || e.textContent).trim(), title: e.title, picture: !!e.querySelector('svg, img'), words: !words || words.getBoundingClientRect().width > 4, ...box(e) }; });
  return { columns: document.querySelector('.learn-body').dataset.columns, robot: box(document.querySelector('[data-testid=mat-3d]')), run: box(document.querySelector('[data-testid=learn-run]')),
    blocks: box(document.querySelector('[data-testid=learn-workspace]')), rows: new Set(buttons.filter((b) => b.id !== 'learn-run').map((b) => Math.round((b.top + b.bottom) / 2 / 12))).size,
    wide: document.documentElement.scrollWidth - innerWidth, high: innerHeight, placed: document.querySelectorAll('.learn-workspace .blocklyBlockCanvas > g').length, buttons, stage: box(stage) };
})()"""


def browser_on(port, text=16):
    profile = tempfile.mkdtemp(prefix="learn-low-window-")
    if text != 16:  # Chrome's own setting, Appearance, Font size.
        os.makedirs(os.path.join(profile, "Default"))
        with open(os.path.join(profile, "Default", "Preferences"), "w", encoding="utf-8") as file:
            json.dump({"webkit": {"webprefs": {"default_font_size": text}}}, file)
    browser = subprocess.Popen(
        [os.environ["CHROME"], "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle", "--use-angle=swiftshader-webgl",
         "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return browser, profile


def window(page, width, height, name):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})
    page.wait(1)
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}-{width}x{height}.png"))
    return page.eval(LOOK)


def opened(page, lang, path="/learn/moves-1"):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 720, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{BASE}/robots.txt")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{lang}')")
    page.go(BASE + path)
    page.until("!!document.querySelector('[data-testid=mat-3d][data-status=ready]')", timeout=60)
    page.until("!!document.querySelector('.learn-workspace .blocklyBlockCanvas > g')", timeout=60)


def named(look):
    """The buttons that show no words: each has a picture, a name and a title."""
    bare = [b for b in look["buttons"] if not b["words"]]
    return bare, [b["id"] for b in bare if not (b["picture"] and b["name"] and b["title"])]


def side_by_side(page, lang):
    opened(page, lang)
    before = window(page, 1280, 720, lang)
    check(f"{lang}: 1280 x 720 has two columns, and every button its words", before["columns"] == "2" and all(b["words"] for b in before["buttons"]), before)
    for width, height, robot, blocks in ((1366, 650, 215, 190), (1280, 600, 190, 190), (1093, 520, 155, 150), (1024, 600, 190, 190), (912, 600, 190, 190)):
        look = window(page, width, height, lang)
        at = f"{lang}: {width} x {height}:"
        check(f"{at} the robot is {robot} px high or more, the blocks {blocks}", look["robot"]["height"] >= robot and look["blocks"]["height"] >= blocks, (look["robot"], look["blocks"]))
        check(f"{at} two rows of buttons, and nothing runs off the side", look["rows"] <= 2 and look["wide"] <= 0, (look["rows"], look["wide"], [(b["id"], b["top"]) for b in look["buttons"]]))
        bare, nameless = named(look)
        check(f"{at} pictures in place of words, each with its name and its title", bare and not nameless, nameless or "no picture alone")
        check(f"{at} Run keeps its word, and no button is lost", next(b for b in look["buttons"] if b["id"] == "learn-run")["words"] and len(look["buttons"]) == len(before["buttons"]), len(look["buttons"]))
        check(f"{at} the blocks are as they were", look["placed"] == before["placed"], (look["placed"], before["placed"]))


def very_low(page):
    """A tablet whose browser makes the window lower for the keyboard: nothing changes its place."""
    opened(page, "en")
    page.eval("document.querySelector('.learn-help').__same = true")
    for height in (400, 330):
        look = window(page, 1180, height, "keyboard")
        at = f"a tablet with its keyboard open, 1180 x {height}:"
        check(f"{at} still two columns, the same help tiles, and the robot 120 px high or more", look["columns"] == "2" and page.eval("document.querySelector('.learn-help').__same === true") and look["robot"]["height"] >= 120, (look["columns"], look["robot"]))
        check(f"{at} the page scrolls down to the end of the blocks", page.eval("(() => { scrollTo(0, 9999); const b = document.querySelector('[data-testid=learn-workspace]').getBoundingClientRect(); const ok = b.bottom <= innerHeight + 1 && b.height > 100; scrollTo(0, 0); return ok; })()"))


    small = window(page, 960, 400, "keyboard")
    check("a small tablet with its keyboard open, 960 x 400: still two columns, the same help tiles", small["columns"] == "2" and page.eval("document.querySelector('.learn-help').__same === true"), small["columns"])


def after_a_run(page):
    """Watch again had no title once there was something to watch."""
    opened(page, "th")
    window(page, 1093, 520, "before-run")
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-again')} && !{T('learn-again')}.disabled", timeout=60)
    bare, nameless = named(page.eval(LOOK))
    check("after a run too every button without words has a title", bare and not nameless, nameless or "no picture alone")


# The program's own width (the workspace less the level's blocks), and the Python's place.
PYTHON = """(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), work = box('[data-testid=learn-workspace]'), blocks = box('.learn-workspace .blocklyFlyout'), python = box('[data-testid=learn-python-view]');
  const undo = box('.learn-blocks .learn-history'); return { program: Math.round(work.right - blocks.right), under: python.top >= work.bottom - 1, beside: python.left >= work.right - 1, python: [Math.round(python.width), Math.round(python.height)], undo: undo.bottom <= work.bottom + 1 && undo.right <= work.right + 1 }; })()"""


def python_open(page):
    """On a tablet lying down the program keeps its width when the Python opens."""
    opened(page, "th")
    page.click(T("learn-python"))
    page.until(f"!!{T('learn-python-view')}", timeout=20)
    for width, height, program, side in ((1180, 820, 400, "under"), (1024, 768, 250, "under"), (1093, 520, 250, "under"), (1280, 720, 160, "beside")):
        window(page, width, height, "python")
        at = page.eval(PYTHON)
        check(f"the Python at {width} x {height}: {side} the blocks, the program {program} px wide or more", at[side] and at["program"] >= program and at["python"][1] >= 150, at)
        check(f"the Python at {width} x {height}: Undo and Redo are on the blocks", at["undo"], at)
    window(page, 1093, 520, "python-again")
    page.click(T("learn-python"))
    page.until(f"!{T('learn-python-view')}", timeout=20)
    page.eval("scrollTo(0, 0)")
    page.click(T("learn-python"))
    page.until(f"!!{T('learn-python-view')}", timeout=20)
    page.wait(0.6)
    seen = page.eval(f"(() => {{ const box = {T('learn-python-view')}.getBoundingClientRect(); return [Math.round(box.top), Math.round(box.bottom), innerHeight]; }})()")
    check("the Python opened in a low window is in it whole", seen[0] >= 0 and seen[1] <= seen[2] + 1, seen)
    inside = page.eval(f"(() => {{ const panel = {T('learn-python-view')}, code = panel.querySelector('.code-view').getBoundingClientRect(), box = panel.getBoundingClientRect(); return [Math.round(code.height), Math.round(box.bottom - code.bottom), panel.scrollHeight - panel.clientHeight]; }})()")
    check("its lines are inside the panel, with one place to scroll", inside[0] >= 80 and inside[1] >= 0 and inside[2] <= 1, inside)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-again')} && !{T('learn-again')}.disabled", timeout=60)
    page.wait(0.6)
    look = page.eval(LOOK)
    check("Run beside the open Python goes back to the robot", look["robot"]["top"] >= -5 and look["robot"]["bottom"] <= look["high"] + 5, look["robot"])


# The question of a level that asks first: its buttons that are topmost at their middle once scrolled to, and
# the room between the blocks and it.
QUESTION = """(() => {
  const ask = document.querySelector('.learn-judge'), buttons = [...ask.querySelectorAll('button')];
  const free = buttons.filter((e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }).length;
  const gap = Math.round(ask.getBoundingClientRect().top - document.querySelector('.learn-blocks').getBoundingClientRect().bottom);
  scrollTo(0, 0); return { answers: buttons.length, free, gap }; })()"""


def judge(page):
    opened(page, "th", "/learn/ai-answer-3")
    look = window(page, 1093, 520, "judge")
    check("a level that asks first, 1093 x 520: the robot is 110 px high or more (it had 37), the program to judge 150", look["robot"]["height"] >= 110 and look["blocks"]["height"] >= 150, (look["robot"], look["blocks"]))
    for opens in (False, True):
        if opens:
            page.click(T("learn-python"))
            page.until(f"!!{T('learn-python-view')}", timeout=20)
        for width, height in ((1093, 520), (1024, 600), (1133, 660), (1280, 720)):
            look = window(page, width, height, "judge-python" if opens else "judge")
            seen = page.eval(QUESTION)
            check(f"a level that asks first, {width} x {height}{', the Python open' if opens else ''}: its question is under the blocks, each answer can be pressed", seen["answers"] >= 2 and seen["free"] == seen["answers"] and seen["gap"] >= 0, seen)


def on_its_side(page):
    """A large phone on its side is wide enough for two columns, and too low for them."""
    opened(page, "th")
    placed = page.eval(LOOK)["placed"]
    for width, height in ((956, 440), (932, 400), (844, 390)):
        look = window(page, width, height, "side")
        at = f"a phone on its side, {width} x {height}:"
        check(f"{at} one column, the robot 250 px high or more", look["columns"] == "1" and look["robot"]["height"] >= 250, (look["columns"], look["robot"]))
        check(f"{at} the robot and Run fit in the window together", look["run"]["bottom"] - look["robot"]["top"] <= look["high"], (look["robot"], look["run"], look["high"]))
        check(f"{at} the blocks are as they were", look["placed"] == placed, (look["placed"], placed))
    page.eval(f"{T('learn-run')}.scrollIntoView({{ block: 'start' }})")
    page.wait(0.5)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-skip')} || !!{T('learn-result')}", timeout=60)
    page.wait(1.5)
    look = page.eval(LOOK)
    check("Run there brings the robot into the window", look["robot"]["top"] >= -5 and look["robot"]["bottom"] <= look["high"] + 5, look["robot"])
    back = window(page, 1280, 720, "back")
    check("and a wide window has its two columns back", back["columns"] == "2" and back["placed"] == placed, (back["columns"], back["placed"]))


def large_text():
    browser, profile = browser_on(9410, text=24)
    try:
        page = dp.open_page(9410)
        opened(page, "th")
        look = window(page, 1280, 720, "large")
        check("the browser's text at its largest: one column, the robot 400 px high or more (it had 19)", look["columns"] == "1" and look["robot"]["height"] >= 400, (look["columns"], look["robot"]))
        check("nothing runs off the side there", look["wide"] <= 0, look["wide"])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    browser, profile = browser_on(9409)
    try:
        page = dp.open_page(9409)
        side_by_side(page, "th")
        side_by_side(page, "en")
        judge(page)
        after_a_run(page)
        very_low(page)
        python_open(page)
        on_its_side(page)
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    large_text()
    failed = [r for r in results if not r[1]]
    print(f"{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
