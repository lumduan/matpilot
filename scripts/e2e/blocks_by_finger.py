#!/usr/bin/env python3
"""End-to-end check of building a program with a finger (src/lib/blocks/toolbox-swipe.ts and help/join.ts,
proposed 2027-01-02), on the built site, in headless Chromium with touch:

- on a phone, level 2-1: a swipe along the row of blocks that begins on a block moves the row, until
  "repeat", off its right end before, is there to be tapped; no block is taken;
- a finger that pulls a block down into the program still takes it out;
- a tap on "repeat", Add; a tap on the next block then offers Add inside and Add below, each with its
  picture, and inside is where it goes: in the "repeat", with one Undo; below goes under it;
- on the Blocks page, a category's blocks over the program on a phone and beside it on a tablet: a swipe
  along them that begins on a block moves them, and a block pulled to the program is taken;
- with a mouse nothing changed: a drag from a block along the row takes the block.

Usage: blocks_by_finger.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import block_help_touch as touch  # noqa: E402
from block_help_touch import LOOSE, PROGRAM_COUNT, SHAPES, SHEET, dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-by-finger-shots-")
T = dp.by_testid
results = []
# The toolbox's blocks with their types, by place.
TOOLS = """(() => [...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')].map((g) => {
  const own = [...g.children].filter((e) => !e.matches('.blocklyDraggable')).map((e) => e.textContent).join(' ');
  const r = g.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
  return { text: own.replace(/\\u00a0/g, ' ').trim(), box: [r.left, r.top, r.width, r.height] }; })
  .filter((t) => t.box[2] > 20).sort((a, b) => a.box[0] - b.box[0] || a.box[1] - b.box[1]))()"""
ROOM = "(() => { const r = document.querySelector('.injectionDiv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"
# The blocks inside the first "repeat" of the program: everything drawn within its group, less its numbers.
IN_REPEAT = """(() => { const all = [...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable:not(.blocklyShadow)')];
  const repeat = all.find((g) => [...g.children].some((e) => !e.matches('.blocklyDraggable') && /^repeat/.test(e.textContent.replace(/\\u00a0/g, ' ').trim())));
  if (!repeat) return null;
  const mouth = repeat.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
  return all.filter((g) => g !== repeat && repeat.contains(g)).map((g) => { const r = g.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
    return r.top > mouth.top + 4 && r.bottom < mouth.bottom + 1 && r.left > mouth.left + 4 ? 'inside' : 'under'; }); })()"""


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def finger(page, start, end, steps=12):
    """A finger put down at `start`, moved to `end` and lifted."""
    touch.quiet(page)
    at = lambda k: [{"x": start[0] + (end[0] - start[0]) * k / steps, "y": start[1] + (end[1] - start[1]) * k / steps,
                     "radiusX": 3, "radiusY": 3, "force": 1}]
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": at(0)})
    for k in range(1, steps + 1):
        time.sleep(0.03)
        page.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": at(k)})
    time.sleep(0.12)
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait(0.6)


def grip(box):
    """A point on the block itself, off its number boxes: its left end, near the top."""
    return [box[0] + 12, box[1] + min(box[3] / 2, 18)]


def press(page, test_id):
    if page.eval(f"!{T(test_id)}"):
        page.shot().save(os.path.join(SHOTS, f"no-{test_id}.png"))
        raise TimeoutError(f"{test_id} is not on the page: {page.eval(SHEET)}")
    at = page.eval(f"(() => {{ const r = {T(test_id)}.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }})()")
    touch.tap(page, *at)
    page.wait(0.8)


def start_level(page, level):
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
    page.eval(f"localStorage.setItem('{touch.HINT_KEY}', '1')")
    page.go(f"{BASE}/learn/{level}")
    page.until("!!document.querySelector('.blocklyFlyout g.blocklyDraggable')", timeout=120)
    page.wait(1.0)
    touch.show_editor(page)


def seen(tool, room):
    left, _, width, _ = tool["box"]
    return left >= room[0] - 1 and left + min(width, 60) <= room[0] + room[2] + 1


def phone_level(page):
    touch.size(page, 390, 844, True)
    start_level(page, "loops-1")
    room = page.eval(ROOM)
    tools = page.eval(TOOLS)
    repeat = next(t for t in tools if t["text"].startswith("repeat"))
    check("phone: “repeat” is off the row's end at first", not seen(repeat, room), f"{repeat['box']} in {room}")
    page.shot().save(os.path.join(SHOTS, "phone-before.png"))
    before = page.eval(PROGRAM_COUNT)
    for _ in range(4):
        # From whichever block lies under the finger, at the right of the row, to the left.
        tools = page.eval(TOOLS)
        if seen(next(t for t in tools if t["text"].startswith("repeat")), room):
            break
        under = max((t for t in tools if seen(t, room)), key=lambda t: t["box"][0])
        x, y = grip(under["box"])
        finger(page, [max(x, room[0] + 60), y], [max(x, room[0] + 60) - 150, y + 14])
    repeat = next(t for t in page.eval(TOOLS) if t["text"].startswith("repeat"))
    check("phone: a swipe that begins on a block brings it", seen(repeat, room), f"{repeat['box']} in {room}")
    check("phone: and takes no block", page.eval(PROGRAM_COUNT) == before and page.eval(f"!{SHEET}"), page.eval(PROGRAM_COUNT))
    page.shot().save(os.path.join(SHOTS, "phone-swiped.png"))

    touch.tap(page, *grip(repeat["box"]))
    sheet = touch.sheet_after(page)
    check("phone: the first block has the one button", bool(sheet) and sheet["add"] == "Add to the program" and page.eval(f"!{T('block-help-add-inside')}"), str(sheet))
    press(page, "block-help-add")
    check("phone: “repeat” joins the program", page.eval(LOOSE) == 1 and page.eval(IN_REPEAT) == [], page.eval(IN_REPEAT))
    count = page.eval(PROGRAM_COUNT)
    back = [room[0] + 60, grip(repeat["box"])[1]]
    finger(page, back, [back[0] + 260, back[1]])
    finger(page, back, [back[0] + 260, back[1]])
    first = page.eval(TOOLS)[0]
    touch.tap(page, *grip(first["box"]))
    sheet = touch.sheet_after(page)
    both = page.eval(f"""(() => {{ const a = {T('block-help-add-inside')}, b = {T('block-help-add')}; if (!a || !b) return null;
      const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
      return {{ words: [a.textContent, b.textContent], heights: [r.height, s.height], pictures: !!a.querySelector('svg') && !!b.querySelector('svg'),
        row: Math.abs(r.top - s.top) < 2 && r.right <= s.left, in: r.left >= 0 && s.right <= innerWidth }}; }})()""")
    check("phone: the next block may go inside or below, in pictures", bool(both) and both["words"] == ["Add inside", "Add below"] and both["pictures"], both)
    check("phone: two buttons of a finger's size in one row", bool(both) and min(both["heights"]) >= 44 and both["row"] and both["in"], both)
    page.shot().save(os.path.join(SHOTS, "phone-inside-or-below.png"))
    press(page, "block-help-add-inside")
    check("phone: inside is in the “repeat”", page.eval(IN_REPEAT) == ["inside"] and page.eval(LOOSE) == 1, page.eval(IN_REPEAT))
    page.shot().save(os.path.join(SHOTS, "phone-inside.png"))
    touch.tap(page, *page.eval("(() => { const r = document.querySelector('.learn-history button').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"))
    page.wait(0.6)
    check("phone: one Undo takes it out again", page.eval(PROGRAM_COUNT) == count and page.eval(IN_REPEAT) == [], page.eval(IN_REPEAT))
    touch.tap(page, *grip(page.eval(TOOLS)[0]["box"]))
    touch.sheet_after(page)
    press(page, "block-help-add")
    check("phone: below is under the “repeat”", page.eval(IN_REPEAT) == ["under"] and page.eval(LOOSE) == 1, page.eval(IN_REPEAT))

    # A block pulled down, and one pulled down at a slant, still come out of the toolbox.
    for name, by in (("down", [10, 190]), ("at a slant", [120, 190])):
        count = page.eval(PROGRAM_COUNT)
        at = grip(page.eval(TOOLS)[0]["box"])
        finger(page, at, [at[0] + by[0], at[1] + by[1]])
        check(f"phone: a block pulled {name} is taken", page.eval(PROGRAM_COUNT) == count + 1, f"{count} -> {page.eval(PROGRAM_COUNT)}")
    for language, words in (("th", ["ใส่ข้างใน", "ต่อข้างล่าง"]), ("es", ["Agregar adentro", "Agregar abajo"])):
        touch.size(page, 360, 740, True)
        start_level(page, "loops-1")
        page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
        page.go(f"{BASE}/learn/loops-1")
        page.until("!!document.querySelector('.blocklyFlyout g.blocklyDraggable')", timeout=120)
        page.wait(1.0)
        touch.show_editor(page)
        for _ in range(5):
            row = page.eval(TOOLS)
            if seen(next(t for t in row if t["text"].startswith("repeat")), page.eval(ROOM)):
                break
            under = max((t for t in row if seen(t, page.eval(ROOM))), key=lambda t: t["box"][0])
            x, y = grip(under["box"])
            finger(page, [max(x, 70), y], [max(x, 70) - 140, y])
        touch.tap(page, *grip(next(t for t in page.eval(TOOLS) if t["text"].startswith("repeat"))["box"]))
        touch.sheet_after(page)
        press(page, "block-help-add")
        touch.tap(page, *grip(next(t for t in page.eval(TOOLS) if seen(t, page.eval(ROOM)))["box"]))
        touch.sheet_after(page)
        said = page.eval(f"[{T('block-help-add-inside')}, {T('block-help-add')}].map((b) => b && [b.textContent, b.scrollWidth <= b.clientWidth, b.getBoundingClientRect().right <= innerWidth])")
        check(f"phone in {language}: both say it, uncut", [s and s[0] for s in said] == words and all(s and s[1] and s[2] for s in said), said)
        page.shot().save(os.path.join(SHOTS, f"phone-{language}.png"))


def a_category(page, width, height, swipe, pull):
    """A category's blocks stand in rows over the program on a phone, in a column beside it on a tablet: a
    swipe along them moves them, a pull to the program takes one."""
    name = f"{width}x{height}"
    touch.size(page, width, height, True)
    page.go(f"{BASE}/blocks")
    page.until("!!document.querySelector('.blocklyToolboxCategory')", timeout=60)
    page.wait(1.5)
    touch.tap(page, *touch.first_category(page))
    page.wait(0.8)
    touch.steady(page)
    before, tools = page.eval(PROGRAM_COUNT), page.eval(TOOLS)
    area = page.eval(ROOM)
    room = lambda t: t["box"][0] + 12 < width - 20 and t["box"][1] + 30 < area[1] + area[3]  # noqa: E731
    on = [t for t in tools if room(t)]
    x, y = grip(on[-1]["box"])
    page.shot().save(os.path.join(SHOTS, f"blocks-{name}-before.png"))
    finger(page, [x, y], [x + swipe[0], y + swipe[1]])
    axis = 0 if abs(swipe[0]) > abs(swipe[1]) else 1
    moved = tools[0]["box"][axis] - page.eval(TOOLS)[0]["box"][axis]
    check(f"Blocks page {name}: a swipe along the blocks that begins on one moves them", moved > 60, moved)
    check(f"Blocks page {name}: and takes none", page.eval(PROGRAM_COUNT) == before, page.eval(PROGRAM_COUNT))
    page.shot().save(os.path.join(SHOTS, f"blocks-{name}-after.png"))
    shown = [t for t in page.eval(TOOLS) if room(t) and t["box"][0] > 0 and t["box"][1] > area[1]]
    x, y = grip(shown[0]["box"])
    finger(page, [x, y], [x + pull[0], y + pull[1]], steps=20)
    check(f"Blocks page {name}: a block pulled to the program is taken", page.eval(PROGRAM_COUNT) == before + 1, f"{before} -> {page.eval(PROGRAM_COUNT)}")
    page.shot().save(os.path.join(SHOTS, f"blocks-{name}-pulled.png"))


def mouse(page):
    touch.size(page, 1280, 720, False)
    start_level(page, "loops-1")
    before = page.eval(PROGRAM_COUNT)
    x, y = grip(page.eval(TOOLS)[0]["box"])
    left = page.eval(TOOLS)[0]["box"][0]
    send = lambda kind, at, down: page.send("Input.dispatchMouseEvent", {"type": kind, "x": at[0], "y": at[1], "button": "left", "buttons": 1 if down else 0, "clickCount": 1})
    send("mousePressed", [x, y], True)
    for k in range(1, 9):
        send("mouseMoved", [x + 12 * k, y], True)
        time.sleep(0.03)
    page.wait(0.3)
    check("mouse: a drag along the row holds the block, as before", page.eval("!!document.querySelector('.blocklyDragging, .blocklyBlockDragSurface g.blocklyDraggable')"))
    check("mouse: and the row stays", abs(page.eval(TOOLS)[0]["box"][0] - left) < 1)
    # Down to the free part of the program, a hand's width from the blocks there.
    area = page.eval(ROOM)
    end = [area[0] + area[2] / 2, area[1] + area[3] * 0.7]
    for k in range(1, 9):
        send("mouseMoved", [x + 96 + (end[0] - x - 96) * k / 8, y + (end[1] - y) * k / 8], True)
        time.sleep(0.03)
    page.shot().save(os.path.join(SHOTS, "mouse-over-the-program.png"))
    send("mouseReleased", end, False)
    page.wait(0.6)
    check("mouse: let go over the program, it is there", page.eval(PROGRAM_COUNT) == before + 1, page.eval(PROGRAM_COUNT))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="blocks-by-finger-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        try:
            phone_level(page)
        except TimeoutError as error:
            check("the phone's level went through", False, repr(error)[:400])
        errors = page.errors()
        # A fresh tab, as block_help_touch.py does after a phone's taps.
        page = dp.new_page(9399)
        a_category(page, 390, 844, [-150, 20], [10, 330])
        a_category(page, 820, 1180, [10, -160], [330, 20])
        mouse(page)
        errors += page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
