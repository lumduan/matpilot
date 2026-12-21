#!/usr/bin/env python3
"""End-to-end check of a block's warning bubble in Thai (the maintainer's report of 2026-12-21,
from a phone: level 14-6's note in Thai, its lines on top of each other and its letters too bold to
read), on the built site, in headless Chromium.

On level 14-6 (together-6), with motor E in both places of "at the same time", the warning mark
is pressed, at a phone's size (390 x 844, three device pixels to one) and a laptop's
(1366 x 768), and it checks that:
- with the blocks in Thai ("แปลเป็นไทย"), the note says "ในสองช่อง", with no spaces round the
  number word, and the blocks carry their language (`lang="th"`);
- each line of the bubble is below the one before it, clear of it, and inside the bubble
  (src/lib/blocks/bubble-text.ts: Blockly put the lines 1em apart, less than Thai type is tall);
- the Thai is in a normal weight (src/app/globals.css), not Blockly's bold;
- with English blocks on the Thai page, and on the English page, the blocks say `lang="en"`, the
  note keeps Blockly's bold, and its lines are clear of each other too.

The pictures of each bubble are kept in E2E_SHOTS (a new folder when it is not set), to look at.

Usage: block_bubble_lines.py http://127.0.0.1:3399   (CHROME names the browser)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-bubble-")
os.makedirs(SHOTS, exist_ok=True)
LEVEL = "together-6"
WS = "[data-testid=learn-workspace]"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def motor_to(degrees):
    return {"type": "mp_motor_run_to", "fields": {"PORT": "E"}, "inputs": {"ANGLE": num(degrees)}}


# "at the same time" with motor E in both places: the shape of the level's own answer.
PROGRAM = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
    "type": "mp_at_once", "fields": {"MODE": "ALL"}, "extraState": {"parts": 2},
    "inputs": {"DO0": {"block": motor_to(0)}, "DO1": {"block": motor_to(90)}}}}}]}}

VIEWS = {"phone": (390, 844, 3, True), "laptop": (1366, 768, 1, False)}

# The bubble's lines: their words, weight, and boxes in the window; the bubble's box.
BUBBLE = """(() => {
  const bubble = document.querySelector('.blocklyTextBubble');
  if (!bubble) return null;
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const lines = [...bubble.querySelectorAll('text')].map((t) => ({
    text: t.textContent, weight: getComputedStyle(t).fontWeight, box: box(t) }));
  // Blockly's bubble: its background, a rect in its emboss group, then the lines.
  const shape = bubble.querySelector('rect.blocklyDraggable') || bubble;
  return { lines, box: box(shape), lang: document.querySelector('%s').lang };
})()""" % WS


def open_level(page, view, site, translated):
    width, height, scale, mobile = VIEWS[view]
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": mobile})
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(site)})")
    if translated:
        page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
    store = {"levels": {LEVEL: {"passed": False, "stars": 0, "blocks": None, "program": PROGRAM}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"!!document.querySelector('{WS} .blocklyWarningIcon')", timeout=120)
    page.wait(1.0)
    page.eval(f"document.querySelector('{WS}').scrollIntoView({{block: 'start'}})")
    page.wait(0.5)
    page.click(f"document.querySelector('{WS} .blocklyWarningIcon')")
    page.until("!!document.querySelector('.blocklyTextBubble')", timeout=10)
    page.wait(0.5)
    return page.eval(BUBBLE)


def lines_clear(bubble):
    """The first pair of lines whose boxes meet, or a line outside the bubble, or None."""
    lines = bubble["lines"]
    for before, after in zip(lines, lines[1:]):
        if after["box"][1] < before["box"][3] - 0.01:
            return f"“{after['text'][:20]}” starts at {after['box'][1]:.1f}, above the end of “{before['text'][:20]}” at {before['box'][3]:.1f}"
    left, top, right, bottom = bubble["box"]
    for line in lines:
        x0, y0, x1, y1 = line["box"]
        if y0 < top - 0.5 or y1 > bottom + 0.5 or x0 < left - 0.5 or x1 > right + 0.5:
            return f"“{line['text'][:20]}” {line['box']} is outside the bubble {bubble['box']}"
    return None


def shoot(page, name, bubble):
    left, top, right, bottom = bubble["box"]
    clip = [max(0, left - 8), max(0, top - 8), right - left + 16, bottom - top + 16]
    path = os.path.join(SHOTS, f"{name}.png")
    page.shot(clip).save(path)
    print("  picture:", path, flush=True)


def run(page):
    page.send("Emulation.setTimezoneOverride", {"timezoneId": "Asia/Bangkok"})
    for view in VIEWS:
        bubble = open_level(page, view, "th", True)
        shoot(page, f"{view}-thai-blocks", bubble)
        words = "\n".join(line["text"] for line in bubble["lines"])
        check(f"{view}, Thai blocks: the blocks say lang=\"th\"", bubble["lang"] == "th", bubble["lang"])
        check(f"{view}, Thai blocks: the note says “ในสองช่อง”, no spaces round the number word",
              "ถูกใช้ในสองช่องพร้อมกัน" in words and " สอง " not in words, words)
        check(f"{view}, Thai blocks: the note is on more than one line", len(bubble["lines"]) > 1, words)
        clash = lines_clear(bubble)
        check(f"{view}, Thai blocks: each line clear of the one before, inside the bubble", clash is None, clash or "")
        weights = sorted({line["weight"] for line in bubble["lines"]})
        check(f"{view}, Thai blocks: the note in a normal weight", weights == ["400"], str(weights))

        for name, site, translated in (("English blocks on the Thai page", "th", False), ("the English page", "en", False)):
            bubble = open_level(page, view, site, translated)
            shoot(page, f"{view}-{site}-english-blocks", bubble)
            check(f"{view}, {name}: the blocks say lang=\"en\"", bubble["lang"] == "en", bubble["lang"])
            clash = lines_clear(bubble)
            check(f"{view}, {name}: each line clear of the one before, inside the bubble", clash is None, clash or "")
            weights = sorted({line["weight"] for line in bubble["lines"]})
            check(f"{view}, {name}: the note keeps Blockly's bold", weights == ["700"], str(weights))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9380"))
    profile = tempfile.mkdtemp(prefix="bubble-e2e-")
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
