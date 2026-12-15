#!/usr/bin/env python3
"""End-to-end check of where a block's help card shows (src/lib/blocks/help/place.ts, the
maintainer's ask of 2026-12-15: a card for a block low on the screen ran off the bottom), on the
built site, in headless Chromium.

On Learn level 1-5 (the maintainer's screenshots) and on the Blocks page, at 1366x768, 1366x657,
1280x800 and 1920x1080, in English and at 1366x768 in Thai, the pointer is rested on blocks of the
toolbox and of the program, the lowest on the screen among them (where a page scrolls, with the
block also scrolled to the window's bottom, top and middle), and for each:
- the card shows, wholly inside the window;
- it does not cover the block the pointer is on (the block's own shape);
- nothing covers or cuts off the card: the card itself is what the window shows at its corners and
  its middle.

Usage: block_help_place.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="block-help-shots-")
T = dp.by_testid
KEY = "matpilot.learn.progress.v1"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


# The maintainer's program on level 1-5: turn, then two moves, under "when the program starts".
PROGRAM = {"blocks": {"languageVersion": 0, "blocks": [{
    "type": "mp_program", "x": 40, "y": 40, "next": {"block": {
        "type": "mp_move_turn",
        "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}},
        "next": {"block": {
            "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(100)},
            "next": {"block": {
                "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
                "inputs": {"AMOUNT": num(100)}}}}}}}}]}}

# The blocks' own shapes: the toolbox's (its flyout) and the program's, each by its path (a
# block's group holds the blocks joined under it too). Returns [where, index, box] per block.
BLOCKS = """(() => {
  const shapes = [];
  const add = (where, groups) => groups.forEach((g, i) => {
    const path = g.querySelector(':scope > path.blocklyPath');
    if (!path) return;
    const r = path.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    shapes.push([where, i, [r.left, r.top, r.width, r.height]]);
  });
  add('toolbox', [...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')]);
  add('program', [...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable')]
    .filter(g => !g.classList.contains('blocklyShadow')));
  return shapes;
})()"""

# The shown card: its box, its side (data-side), and what the window shows at its corners and
# middle (true when it is the card).
CARD = """(() => {
  const div = document.querySelector('.blocklyTooltipDiv');
  if (!div || getComputedStyle(div).display === 'none' || !div.classList.contains('block-help-tip')) return null;
  const r = div.getBoundingClientRect();
  const at = (x, y) => { const el = document.elementFromPoint(x, y); return !!el && div.contains(el); };
  const inset = 4;
  const seen = [at(r.left + inset, r.top + inset), at(r.right - inset, r.top + inset),
    at(r.left + inset, r.bottom - inset), at(r.right - inset, r.bottom - inset),
    at(r.left + r.width / 2, r.top + r.height / 2)];
  return { box: [r.left, r.top, r.width, r.height], side: div.dataset.side || '', seen,
    view: [document.documentElement.clientWidth, document.documentElement.clientHeight] };
})()"""


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})


def pointer(page, x, y):
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "button": "none", "buttons": 0})


def overlaps(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def scroll_to(page, where, index, how):
    """Scrolls the page so the block is at the window's bottom ('end'), top ('start') or middle."""
    if how == "as is":
        return
    page.eval(f"(() => {{ const s = {BLOCKS}.filter(b => b[0] === '{where}'); const b = s[{index}];"
              " if (!b) return; const top = b[2][1] + window.scrollY;"
              f" const goal = '{how}' === 'end' ? top + b[2][3] - innerHeight + 6 : '{how}' === 'start' ? top - 6"
              " : top + b[2][3] / 2 - innerHeight / 2; window.scrollTo(0, Math.max(0, goal)); })()")
    page.wait(0.35)


def hover(page, label, where, index, how, shots):
    scroll_to(page, where, index, how)
    shapes = [b for b in page.eval(BLOCKS) if b[0] == where]
    if index >= len(shapes):
        check(f"{label}: {where} block {index} is there", False, f"{len(shapes)} blocks")
        return
    block = shapes[index][2]
    view_h = page.eval("document.documentElement.clientHeight")
    # Rest the pointer on the block's left end (its icon), coming from outside it.
    x, y = block[0] + 14, block[1] + min(block[3] / 2, 22)
    if not 0 <= y < view_h:
        check(f"{label}: {where} block {index} on screen", False, f"y {y:.0f}")
        return
    pointer(page, 4, 4)
    page.wait(0.2)
    pointer(page, x, y)
    pointer(page, x + 1, y)
    card = None
    for _ in range(30):
        page.wait(0.1)
        card = page.eval(CARD)
        if card:
            break
    name = f"{label}: {where} block {index}, scrolled to {how}"
    if not card:
        check(f"{name}: the card shows", False)
        return
    box, (vw, vh) = card["box"], card["view"]
    inside = box[0] >= -0.5 and box[1] >= -0.5 and box[0] + box[2] <= vw + 0.5 and box[1] + box[3] <= vh + 0.5
    check(f"{name}: the card is inside the window", inside,
          f"card {[round(v) for v in box]} in {vw}x{vh}, side {card['side']}")
    check(f"{name}: the card is off the block", not overlaps(box, block),
          f"card {[round(v) for v in box]} block {[round(v) for v in block]}, side {card['side']}")
    check(f"{name}: nothing covers the card", all(card["seen"]), f"seen {card['seen']}")
    if shots is not None and how in ("end", "as is"):
        page.shot().save(os.path.join(SHOTS, f"{shots}-{where}{index}-{how}.png"))
    pointer(page, 4, 4)
    page.wait(0.3)


def open_level(page):
    page.go(f"{BASE}/learn/moves-5")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!document.querySelector('.blocklyFlyout g.blocklyDraggable')",
               timeout=120)
    page.wait(1.0)


def level_round(page, width, height, lang):
    size(page, width, height)
    page.wait(0.6)
    label = f"1-5 {lang} {width}x{height}"
    count = len([b for b in page.eval(BLOCKS) if b[0] == "toolbox"])
    check(f"{label}: the toolbox shows blocks", count >= 2, str(count))
    scrolls = page.eval("document.documentElement.scrollHeight > innerHeight + 4")
    for how in ("end", "start", "middle") if scrolls else ("as is",):
        for index in range(min(count, 2)):
            hover(page, label, "toolbox", index, how, f"level-{lang}-{width}x{height}")
        for index in (1, 3):
            hover(page, label, "program", index, how, f"level-{lang}-{width}x{height}")


def blocks_page(page, width, height):
    size(page, width, height)
    page.go(f"{BASE}/blocks")
    page.until("!!document.querySelector('.blocklyToolboxCategory, .blocklyTreeRow')", timeout=60)
    page.wait(1.0)
    # Open the first category (after the search row) so its blocks show in the flyout, then rest on
    # its first block and on the lowest one wholly on the screen.
    box = page.eval("(() => { const c = [...document.querySelectorAll('.blocklyToolboxCategory')]"
                    ".find(c => !c.classList.contains('mp-toolbox-search-row'));"
                    " if (!c) return null; const r = c.getBoundingClientRect();"
                    " return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    if box:
        for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
            page.send("Input.dispatchMouseEvent", {"type": kind, "x": box[0], "y": box[1], "button": "left",
                                                   "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    page.wait(0.8)
    shapes = [b for b in page.eval(BLOCKS) if b[0] == "toolbox"]
    label = f"Blocks {width}x{height}"
    check(f"{label}: the toolbox shows blocks", len(shapes) >= 2, str(len(shapes)))
    # Blocks a pointer can reach: the page's own point there is the block (not the status bar
    # below the workspace, nor past the flyout's end).
    reach = page.eval(f"{BLOCKS}.filter(b => b[0] === 'toolbox').map(b => {{"
                      " const e = document.elementFromPoint(b[2][0] + 14, b[2][1] + Math.min(b[2][3] / 2, 22));"
                      " return !!e?.closest('.blocklyFlyout g.blocklyDraggable'); })")
    shown = [i for i, ok in enumerate(reach) if ok]
    for index in sorted({shown[0], shown[-1]}) if shown else ():
        hover(page, label, "toolbox", index, "as is", f"blocks-{width}x{height}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9372"))
    profile = tempfile.mkdtemp(prefix="block-help-e2e-")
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
        page.go(f"{BASE}/learn")
        page.eval("localStorage.clear()")
        levels = {"moves-5": {"passed": False, "stars": 0, "blocks": None, "program": PROGRAM}}
        page.eval(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps({'levels': levels}))})")
        size(page, 1366, 768)
        open_level(page)
        for width, height in ((1366, 768), (1366, 657), (1280, 800), (1920, 1080)):
            level_round(page, width, height, "English")
        page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
        size(page, 1366, 768)
        open_level(page)
        level_round(page, 1366, 768, "Thai")
        page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
        for width, height in ((1366, 768), (1280, 800)):
            blocks_page(page, width, height)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
