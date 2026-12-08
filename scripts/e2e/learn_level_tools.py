#!/usr/bin/env python3
"""End-to-end check of a Learn level's tools added on 2026-12-08 (ADR 0022), on the built site, in
headless Chromium:

- Robot to start: after a run, the robot goes back where it starts and the blocks stay;
- the turn dial: which way (↶ left, ↷ right) and the degrees typed, the robot on the dial and the
  block following, and keys typed in the box never reaching the blocks;
- the Python view's Edit: Python that needs a block the level does not give, or has a mistake, is
  marked and the blocks stay; Python made of the level's blocks becomes blocks; Undo takes it back.

Usage: learn_level_tools.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

from PIL import ImageChops, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
LEVEL = "moves-3"  # 1-3 Turn the corner: the move and turn blocks only.
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def workspace(blocks):
    """A program: "when the program starts" with `blocks` under it, chained."""
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


PROGRAM = workspace([move(300), turn(-90), move(250)])


def set_program(page, program):
    progress = {"levels": {LEVEL: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")


def saved_types(page):
    """The block types of the program the page keeps for the level, in order."""
    return page.eval(
        "(() => { const p = JSON.parse(localStorage.getItem('matpilot.learn.progress.v1') || '{}');"
        f" const s = JSON.stringify(p.levels?.['{LEVEL}']?.program ?? null);"
        " return [...s.matchAll(/\"type\":\"([^\"]+)\"/g)].map(m => m[1]); })()"
    )


def key(page, name, code, vk, text=None, modifiers=0):
    base = {"key": name, "code": code, "windowsVirtualKeyCode": vk, "modifiers": modifiers}
    page.send("Input.dispatchKeyEvent", {"type": "rawKeyDown" if text is None else "keyDown", **base, **({"text": text} if text else {})})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", **base})
    page.wait(0.15)


def view_picture(page):
    return page.shot(page.rect(T("mat-3d"))).convert("RGB")


def difference(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3


def open_level(page):
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.5)


def tap_in_picker(page, selector_js):
    """A control in a part that scrolls (a picker taller than the block area, the Python panel):
    bring it into view first."""
    page.eval(f"{selector_js}.scrollIntoView({{ block: 'nearest' }})")
    page.wait(0.2)
    page.click(selector_js)


def block_says(page, words):
    """Whether a block in the level's blocks shows these words (after it has been drawn again)."""
    try:
        page.until(f"!!{dp.by_text('[data-testid=learn-workspace] .blocklyBlockCanvas text', words)}", timeout=3)
        return True
    except TimeoutError:
        return False


def python_text(page):
    return page.eval(f"{T('learn-python-view')}?.textContent ?? ''")


def run(page):
    page.go(f"{BASE}/learn")
    page.until("document.readyState === 'complete'", timeout=30)
    page.eval("localStorage.clear()")
    set_program(page, PROGRAM)
    open_level(page)

    # --- Robot to start ---------------------------------------------------------------------
    before = view_picture(page)
    check("Robot to start is there before a run, and off (the robot is at the start)",
          page.eval(f"!!{T('learn-robot-to-start')} && {T('learn-robot-to-start')}.disabled"))
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    page.wait(1.0)
    after_run = view_picture(page)
    moved = difference(before, after_run)
    check("after the run the robot stands somewhere else", moved > 0.5, f"difference {moved:.2f}")
    check("Robot to start works after the run", page.eval(f"!{T('learn-robot-to-start')}.disabled"))
    types = saved_types(page)
    page.click(T("learn-robot-to-start"))
    page.wait(1.5)
    back = difference(before, view_picture(page))
    check("Robot to start puts the robot back where it started", back < moved / 4, f"difference {back:.2f} (the run moved it {moved:.2f})")
    check("Robot to start takes the result away", not page.eval(f"!!{T('learn-result')}"))
    check("Robot to start is off again, the robot being at the start",
          page.eval(f"{T('learn-robot-to-start')}.disabled"))
    check("Robot to start keeps the blocks", saved_types(page) == types, f"{saved_types(page)} vs {types}")
    check("Run can be pressed again", not page.eval(f"{T('learn-run')}.disabled"))

    # --- The turn dial: which way and the degrees typed --------------------------------------
    page.click(dp.by_text("[data-testid=learn-workspace] .blocklyBlockCanvas text", "left 90°"))
    page.until(f"!!{T('turn-degrees')}", timeout=10)
    check("the dial shows the turn's degrees in its box", page.eval(f"{T('turn-degrees')}.value") == "90")
    check("the dial shows the way chosen, left",
          page.eval("[...document.querySelectorAll('.mp-turn-way button')].map(b => b.getAttribute('aria-pressed')).join()") == "true,false")
    robot_before = page.eval("document.querySelector('.mp-turn-picker svg > g:last-of-type')?.getAttribute('transform')")
    page.eval(f"{T('turn-degrees')}.focus(); {T('turn-degrees')}.select()")
    page.send("Input.insertText", {"text": "37"})
    page.wait(0.4)
    robot_after = page.eval("document.querySelector('.mp-turn-picker svg > g:last-of-type')?.getAttribute('transform')")
    check("typing 37 turns the robot on the dial", robot_after and robot_after != robot_before and "rotate(-37)" in robot_after, f"{robot_before} → {robot_after}")
    check("typing 37 makes the block turn left 37°", block_says(page, "left 37°"))
    key(page, "Backspace", "Backspace", 8)
    key(page, "Backspace", "Backspace", 8)
    check("Backspace in the box changes the number, not the blocks",
          saved_types(page) == types and page.eval(f"{T('turn-degrees')}.value") == "", saved_types(page))
    page.send("Input.insertText", {"text": "120"})
    page.wait(0.3)
    tap_in_picker(page, "document.querySelectorAll('.mp-turn-way button')[1]")
    check("↷ right turns the other way, the same degrees", block_says(page, "right 120°"))
    tap_in_picker(page, dp.by_text(".mp-picker-button", "↶ 1° more"))
    check("↶ 1° more takes one degree off a right turn",
          page.eval(f"{T('turn-degrees')}.value") == "119")
    tap_in_picker(page, T("turn-degrees"))
    page.eval(f"{T('turn-degrees')}.select()")
    page.send("Input.insertText", {"text": "-45"})
    page.wait(0.3)
    check("a minus turns the other way from the way chosen", block_says(page, "left 45°"))
    key(page, "Enter", "Enter", 13, "\r")
    page.wait(0.4)
    check("Enter closes the dial",
          not page.eval("(() => { const d = document.querySelector('.blocklyDropDownDiv'); return !!d && getComputedStyle(d).display !== 'none' && !!d.querySelector('.mp-turn-picker'); })()"))
    page.click(T("learn-python"))
    page.until(f"!!{T('learn-python-view')}", timeout=10)
    check("the Python says the turn typed", "robot.turn(-45)" in python_text(page), python_text(page)[-300:])

    # --- Editing the Python ------------------------------------------------------------------
    types = saved_types(page)
    tap_in_picker(page, T("python-edit"))
    page.until(f"!!{T('python-editor')}?.querySelector('.cm-content')", timeout=20)
    page.wait(0.5)
    check("Edit opens the Python editor, and Run waits", page.eval(f"{T('learn-run')}.disabled"))

    def line_click(text):
        line = f"[...document.querySelectorAll('[data-testid=python-editor] .cm-line')].find(l => l.textContent.includes({json.dumps(text)}))"
        page.eval(f"{line}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        page.click(line)
        key(page, "End", "End", 35)

    line_click("robot.turn(-45)")
    key(page, "Enter", "Enter", 13, "\r")
    page.send("Input.insertText", {"text": "wait(500)"})
    page.until(f"!!{T('python-problems')}", timeout=10)
    words = page.eval(f"{T('python-problems')}.textContent")
    check("a wait, which 1-3 does not give, is marked", "does not give you the block" in words, words)
    page.click(T("python-update"))  # in sight: the panel's top row stays put
    page.wait(1.0)
    check("Update blocks keeps the editor open and the blocks as they were",
          page.eval(f"!!{T('python-editor')}") and saved_types(page) == types)

    # Take the wait out (the editor's own undo), and add a move: a block 1-3 gives.
    key(page, "z", "KeyZ", 90, modifiers=2)
    key(page, "z", "KeyZ", 90, modifiers=2)
    page.wait(0.4)
    line_click("robot.turn(-45)")
    key(page, "Enter", "Enter", 13, "\r")
    page.send("Input.insertText", {"text": "robot.straight(50"})
    page.until(f"!!{T('python-problems')}", timeout=10)
    check("Python with a mistake is marked", page.eval(f"!!{T('python-problems')}"))
    page.send("Input.insertText", {"text": ")"})
    page.until(f"!!{T('python-ok')}", timeout=10)
    check("Python made of 1-3's blocks can become blocks", page.eval(f"!!{T('python-ok')}"))
    page.click(T("python-update"))  # in sight: the panel's top row stays put
    page.until(f"!{T('python-editor')}", timeout=20)
    page.wait(0.8)
    now = saved_types(page)
    check("Update blocks makes the new move block", now.count("mp_move") == types.count("mp_move") + 1, f"{types} → {now}")
    check("the Python shows the new move", "robot.straight(50)" in python_text(page))
    check("a notice offers Undo", page.eval(f"!!{T('learn-change-undo')}"))
    tap_in_picker(page, T("learn-change-undo"))
    page.wait(0.8)
    check("Undo puts the blocks back", saved_types(page) == types, f"{saved_types(page)} vs {types}")
    check("Run can be pressed after editing", not page.eval(f"{T('learn-run')}.disabled"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9367"))
    profile = tempfile.mkdtemp(prefix="level-tools-e2e-")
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
