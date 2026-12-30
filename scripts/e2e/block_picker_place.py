#!/usr/bin/env python3
"""End-to-end check of where a block's picker opens (src/lib/blocks/fields/place.ts), on the built
site, in headless Chromium: the port window with the hub, the turn dial and the light window, which
Blockly drew partly outside the block area when neither below nor above the block had room, so
that the title was cut off and the window lay on its own block.

On the Blocks page at 1280x720 and 1366x768 and at a phone's 390x844, in English and Thai, the
pickers of motor, turn and light blocks at every height are opened with a real click, and for each:
- the window is wholly inside the block area, and nothing covers its corners;
- on the two computers it is off its own block (on a phone neither side has room);
- Escape closes it.

Usage: block_picker_place.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="block-picker-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def motor(at, x, y):
    return {"type": "mp_motor_run_for", "id": f"motor-{at}", "x": x, "y": y, "fields": {"PORT": "E"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 1}}}}}


def turn(at, x, y):
    return {"type": "mp_move_turn", "id": f"turn-{at}", "x": x, "y": y,
            "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "id": f"angle-{at}", "fields": {"ANGLE": 90}}}}}


def light(at, x, y):
    return {"type": "mp_light_show", "id": f"light-{at}", "x": x, "y": y}


def tabs(blocks):
    first = {"type": "mp_program", "x": 20, "y": 20}
    return [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [first, *blocks]}}}]


# The block's own outline, the field to click in it, the open window and the block area.
SEEN = """(() => {
  const div = document.querySelector('.blocklyDropDownDiv');
  const at = (r) => r && [r.left, r.top, r.width, r.height].map(Math.round);
  const style = div && getComputedStyle(div);
  if (!div || style.display === 'none' || style.visibility === 'hidden' || style.opacity !== '1'
    || !div.querySelector('.mp-picker')) return null;
  const r = div.getBoundingClientRect();
  const has = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && div.contains(e); };
  const group = document.querySelector('g[data-id="%s"]');
  const path = group.querySelector(':scope > path.blocklyPath');
  return { box: at(r), block: at(path.getBoundingClientRect()),
    area: at(document.querySelector('.injectionDiv').getBoundingClientRect()),
    corners: [has(r.left + 5, r.top + 5), has(r.right - 5, r.top + 5), has(r.left + 5, r.bottom - 5),
      has(r.right - 5, r.bottom - 5)],
    arrow: getComputedStyle(div.querySelector('.blocklyDropDownArrow')).display !== 'none' };
})()"""

# Where to click: the last of the block's fields that opens a picker, when it can be reached.
FIELD = """(() => {
  const group = document.querySelector('g[data-id="%s"]');
  const field = %s;
  if (!field) return null;
  const r = field.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return hit && group.contains(hit) ? [x, y] : null;
})()"""
TEXT = "[...group.querySelectorAll('text')].find(t => t.textContent.replace(/\\u00a0/g, ' ').trim() === %s)"


def press(page, x, y):
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})


def escape(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})


def overlaps(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def open_one(page, label, block, field, off_block, shot):
    """Opens one picker and looks at its place. False when the block is out of the area."""
    point = page.eval(FIELD % (block, field))
    if point is None:
        return False
    press(page, *point)
    try:
        page.until(f"!!{SEEN % block}", timeout=10)
    except TimeoutError:
        check(f"{label}, {block}: its window opens", False)
        return True
    # It slides to its place: look once it stands still.
    last = None
    for _ in range(30):
        seen = page.eval(SEEN % block)
        if seen == last:
            break
        last = seen
        page.wait(0.12)
    box, area = seen["box"], seen["area"]
    inside = (box[0] >= area[0] - 1 and box[1] >= area[1] - 1 and box[0] + box[2] <= area[0] + area[2] + 1
              and box[1] + box[3] <= area[1] + area[3] + 1)
    check(f"{label}, {block}: the window is wholly inside the block area", inside and all(seen["corners"]), json.dumps(seen))
    if off_block:
        check(f"{label}, {block}: it is off its own block, with its arrow",
              not overlaps(box, seen["block"]) and seen["arrow"], json.dumps(seen))
    if shot:
        page.shot().save(os.path.join(SHOTS, f"{shot}-{block}.png"))
    escape(page)
    page.until(f"!{SEEN % block}", timeout=10)
    page.wait(0.3)
    return True


def round_of(page, locale, width, height, blocks, off_block, enough):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})
    # A page without the block editor, so that the round before does not save its blocks again.
    page.go(f"{BASE}/docs")
    program = json.dumps({"tabs": tabs(blocks), "active": "main"})
    page.eval("localStorage.clear();"
              f"localStorage.setItem('matpilot.locale.v1', '{locale}');"
              "localStorage.setItem('matpilot.blocks.python-panel.v1', 'closed');"
              f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(program)})")
    page.go(f"{BASE}/blocks")
    page.until(f"{T('blocks-workspace')}?.dataset.status === 'ready' && !!document.querySelector('g[data-id=\"{blocks[-1]['id']}\"]')",
               timeout=60)
    page.wait(0.8)
    label = f"{locale} {width}x{height}"
    seen = 0
    for block in blocks:
        kind, name = block["id"].split("-", 1)
        field = {"motor": TEXT % "'E'", "turn": f"document.querySelector('g[data-id=\"angle-{name}\"]')",
                 "light": "group.querySelector('.mp-matrix-preview')"}[kind]
        seen += open_one(page, label, block["id"], field, off_block, f"{locale}-{width}")
    check(f"{label}: enough blocks are on the screen", seen >= enough, f"{seen} of {len(blocks)}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9387"))
    profile = tempfile.mkdtemp(prefix="block-picker-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        # Along the left, where the window opened over the toolbox and the block, and further right.
        wide = [motor("top", 20, 120), turn("upper", 20, 200), motor("middle", 20, 280), turn("low", 20, 360),
                light("low", 20, 440), motor("lowest", 20, 520), motor("right", 760, 280), turn("right", 760, 360)]
        round_of(page, "en", 1280, 720, wide, True, 5)
        round_of(page, "th", 1366, 768, wide, True, 5)
        phone = [motor("top", 20, 100), turn("upper", 20, 180), motor("middle", 20, 260), turn("low", 20, 340),
                 light("low", 20, 420)]
        round_of(page, "th", 390, 844, phone, False, 2)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
