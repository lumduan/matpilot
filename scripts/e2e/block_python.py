#!/usr/bin/env python3
"""End-to-end check of a block and its Python (ADR 0045), on the built site, in headless Chromium:

- a block pressed (one in a loop, the loop, a value block) marks its own lines in the Python beside
  the blocks, which come into view without the page moving; the empty workspace takes the mark away;
- a line pressed selects its block and brings it into view; a line of no block does nothing;
- neither is a change: Undo stays off and the saved program is the same;
- two tabs: a block of a tab whose Python is not shown marks nothing and changes nothing; a line of
  the other tab's file opens that tab;
- a block dragged off the program has no lines, and has them again once back;
- the keyboard: up and down go through the lines, Enter goes to the block;
- nothing is marked while the Python is edited;
- light and dark: the bar at the left edge has 3:1 with the page;
- a phone in Thai, by touch: a tap on a block, a tap on a line (the block clear of the Python lying
  over the blocks), and the Python filling the window (the block is selected on going back);
- the help card: a block of the program shows its own lines, at most 8; a toolbox block its own
  values; "if ... else" its own words and Python;
- a Learn level: the same in its Python;
- with 300 blocks: how long a press takes to mark the lines (printed, and under 200 ms).

Usage: block_python.py http://127.0.0.1:3399 [part ...]   (CHROME names the browser; E2E_SHOTS a
folder; a part is one of the functions below: laptop, keyboard, dragging, ...)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="block-python-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value, **more):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}, **more}}


def move(id_, mm):
    return {"type": "mp_move", "id": id_, "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(id_, angle):
    return {"type": "mp_move_turn", "id": id_, "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": angle}}}}}


def say(id_, value):
    return {"type": "mp_print", "id": id_, "inputs": {"VALUE": num(value)}}


YES = {"block": {"type": "logic_boolean", "id": "yes", "fields": {"BOOL": "TRUE"}}}
LOOP = {"type": "controls_repeat_ext", "id": "loop", "inputs": {"TIMES": num(4), "DO": dp.statements(move("inside", 200), turn("corner", 90))}}
CHOICE = {"type": "controls_if", "id": "choice", "extraState": {"hasElse": True},
          "inputs": {"IF0": YES, "DO0": dp.statements(say("then", 1)), "ELSE": dp.statements(say("other", 2))}}
CALL = {"type": "mp_func_call", "id": "call", "fields": {"FUNC": "dance"}, "extraState": {"name": "dance", "inputs": []}}
DANCE = {"type": "mp_func_define", "id": "dance", "x": 60, "y": 60, "fields": {"NAME": "dance"}, "extraState": {"inputs": []},
         "inputs": {"DO": dp.statements(say("step", 7), say("clap", 8))}}
SETUP = {"type": "mp_setup", "id": "setup", "x": 420, "y": 40, "inputs": {"DEVICES": {"block": {
    "type": "mp_setup_motor", "id": "arm", "fields": {"VAR": {"id": "v-arm"}, "PORT": "C"}}}}}


def workspace(blocks, variables=()):
    return {"blocks": {"languageVersion": 0, "blocks": blocks}, "variables": list(variables)}


def saved(main, tabs=(), extra=(), variables=()):
    start = {"type": "mp_program", "id": "start", "x": 40, "y": 40, "next": dp.statements(*main)}
    return {"tabs": [{"id": "main", "name": "main", "workspace": workspace([start, *extra], variables)}, *tabs], "active": "main"}


ONE_TAB = saved([move("first", 100), LOOP, CHOICE, *(say(f"p{i}", 100 + i) for i in range(30)), turn("last", 45)])
TWO_TABS = saved([move("first", 100), LOOP, CALL],
                 tabs=[{"id": "moves", "name": "moves", "workspace": workspace([DANCE])}],
                 extra=[SETUP], variables=[{"name": "arm", "id": "v-arm", "type": "Motor"}])
SHORT = saved([move("first", 100), LOOP, CHOICE])
BIG = saved([*({"type": "controls_repeat_ext", "id": f"r{i}", "inputs": {"TIMES": num(2), "DO": dp.statements(
    *(move(f"m{i}-{k}", 10 * k) for k in range(1, 5)))}} if i % 10 == 0 else say(f"p{i}", i) for i in range(214))])

# What is marked: the bands' first and last lines, the numbers in bold, and the text of those lines.
MARKED = """(() => {
  const view = document.querySelector('[data-testid=python-code]');
  if (!view) return null;
  const bands = [...view.querySelectorAll('[data-testid=code-band]')].map(b => [+b.dataset.from, +b.dataset.to]);
  const lines = view.querySelector('.code-text').textContent.split('\\n');
  const bold = [...view.querySelectorAll('.code-gutter span')].flatMap((s, i) => s.classList.contains('code-gutter-band') ? [i + 1] : []);
  const v = view.getBoundingClientRect();
  const seen = [...view.querySelectorAll('[data-testid=code-band]')].map(b => { const r = b.getBoundingClientRect();
    return r.top >= v.top - 1 && r.bottom <= v.bottom + 1; });
  const at = [...view.querySelectorAll('.code-gutter span')].findIndex(s => s.classList.contains('code-gutter-at')) + 1;
  return { bands, bold, seen, at, text: bands.map(([a, b]) => lines.slice(a - 1, b).join('\\n')), scroll: view.scrollTop };
})()"""

# The selected block, as Blockly shows it, and the one with the thin outline.
SELECTED = "document.querySelector('.blocks-tab[data-active=true] .blocklySelected')?.getAttribute('data-id') ?? null"
OUTLINED = "document.querySelector('.mp-python-block')?.getAttribute('data-id') ?? null"
ACTIVE_TAB = "document.querySelector('.blocks-tab[data-active=true]')?.dataset.tab"
FILE = "document.querySelector('[role=tab][aria-selected=true].python-file, .python-files [aria-selected=true]')?.textContent.trim() ?? null"
SAVED = "localStorage.getItem('matpilot.blocks.tabs.v2')"


def size(page, width, height, touch=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "hover", "value": "none" if touch else "hover"},
                                                          {"name": "pointer", "value": "coarse" if touch else "fine"}]})


def press(page, x, y, wait=0.6):
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "button": "none", "buttons": 0})
    for kind in ("mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    page.wait(wait)


def tap(page, x, y, wait=0.8):
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    page.wait(0.08)
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait(wait)


def key(page, name, code=None, wait=0.25):
    extra = {"text": "\r"} if name == "Enter" else {}
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": name, "code": code or name,
                                         "windowsVirtualKeyCode": {"ArrowDown": 40, "ArrowUp": 38, "Enter": 13}[name], **extra})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": name, "code": code or name})
    page.wait(wait)


def block_box(page, block_id):
    return page.rect(f"document.querySelector('.blocks-tab[data-active=true] .blocklyBlockCanvas g[data-id=\"{block_id}\"] > .blocklyPath')")


def on_block(page, block_id):
    """A point on a block's own left end, clear of its fields."""
    x, y, _, h = block_box(page, block_id)
    return x + 9, y + min(h / 2, 18)


def on_side(page, block_id):
    """A point on the upright side of a block that holds others, beside "do"."""
    x, y, _, _ = block_box(page, block_id)
    return x + 8, y + 58


def on_foot(page, block_id):
    """A point on the lower arm of a block that holds others: "if" has its gear at the left end."""
    x, y, _, h = block_box(page, block_id)
    return x + 60, y + h - 12


def line_of(page, words, nth=0):
    """The number of the nth line of the Python with these words."""
    lines = page.eval(f"{T('python-code')}.querySelector('.code-text').textContent").split("\n")
    return [i + 1 for i, line in enumerate(lines) if words in line][nth]


def on_line(page, line):
    """A point on a line of the Python, scrolled into the pane first."""
    page.eval(f"(() => {{ const v = {T('python-code')}; const s = v.querySelectorAll('.code-gutter span')[{line - 1}];"
              " const b = v.getBoundingClientRect(), r = s.getBoundingClientRect();"
              " if (r.top < b.top || r.bottom > b.bottom) v.scrollTop += r.top - b.top - b.height / 2; })()")
    page.wait(0.2)
    box = page.rect(f"{T('python-code')}.querySelectorAll('.code-gutter span')[{line - 1}]")
    return box[0] + box[2] + 60, box[1] + box[3] / 2


def expect_marked(page, name, texts):
    marked = page.eval(MARKED)
    check(f"{name}: its own lines are marked", marked and marked["text"] == texts, json.dumps(marked))
    if marked and marked["bands"]:
        numbers = [n for a, b in marked["bands"] for n in range(a, b + 1)]
        check(f"{name}: their numbers are bold, and no others", marked["bold"] == numbers, json.dumps(marked))
        check(f"{name}: they are in view", any(marked["seen"]), json.dumps(marked))
    return marked


LOOP_TEXT = "    for count in range(4):\n        robot.straight(200)\n        robot.turn(90)"


def open_blocks(page, program, keep=None):
    dp.open_blocks(page, BASE, program, robot=dp.ROBOT, robots=dp.robots_store(dp.ROBOT), keep=keep)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def laptop(page):
    size(page, 1366, 768)
    open_blocks(page, ONE_TAB)
    check("nothing is marked before a block is chosen", page.eval(MARKED)["bands"] == [], json.dumps(page.eval(MARKED)))
    before = page.eval(SAVED)
    press(page, *on_block(page, "loop"))
    expect_marked(page, "a loop", [LOOP_TEXT])
    shot(page, "laptop-loop")
    press(page, *on_block(page, "inside"))
    expect_marked(page, "a block in the loop", ["        robot.straight(200)"])
    shot(page, "laptop-inside")
    press(page, *on_foot(page, "choice"))
    expect_marked(page, "if ... else", ["    if True:\n        print(1)\n    else:\n        print(2)"])
    press(page, *on_block(page, "yes"))
    check("a value block is selected itself", page.eval(SELECTED) == "yes", str(page.eval(SELECTED)))
    expect_marked(page, "a value block, its statement's", ["    if True:\n        print(1)\n    else:\n        print(2)"])
    press(page, *on_block(page, "start"))
    start = page.eval(MARKED)
    check("the start block: from try: to its end", len(start["text"]) == 1 and start["text"][0].startswith("try:")
          and start["text"][0].rstrip().endswith("right_wheel.stop()"), json.dumps(start)[:300])

    # A line: its block.
    top = page.eval("window.scrollY")
    press(page, *on_line(page, line_of(page, "robot.turn(90)")))
    check("a line pressed selects its block", page.eval(SELECTED) == "corner", str(page.eval(SELECTED)))
    expect_marked(page, "the line's block", ["        robot.turn(90)"])
    press(page, *on_line(page, line_of(page, "from pybricks")))
    check("a line of no block changes nothing", page.eval(MARKED)["text"] == ["        robot.turn(90)"], json.dumps(page.eval(MARKED)))
    check("the block keeps a thin outline while the Python has the focus", page.eval(OUTLINED) == "corner", str(page.eval(OUTLINED)))
    shot(page, "laptop-outline")

    # Far down: a line brings its block into view, and a block its line.
    press(page, *on_line(page, line_of(page, "robot.turn(45)")))
    host = page.rect(dp.WS)
    box = block_box(page, "last")
    check("the block of a far line is selected", page.eval(SELECTED) == "last", str(page.eval(SELECTED)))
    check("and comes into view", box and box[1] >= host[1] and box[1] + box[3] <= host[1] + host[3], f"{box} in {host}")
    shot(page, "laptop-far-line")
    page.eval(f"{T('python-code')}.scrollTop = 0")
    press(page, *on_block(page, "p29"), wait=1.0)
    marked = expect_marked(page, "a block whose line is out of view", ["    print(129)"])
    check("only the Python scrolled", marked["scroll"] > 0 and page.eval("window.scrollY") == top, json.dumps(marked))
    scrolled = marked["scroll"]
    press(page, *on_block(page, "p28"), wait=1.0)
    check("a line in view does not move the Python", page.eval(MARKED)["scroll"] == scrolled, str(page.eval(MARKED)["scroll"]))

    # A block selected while the Python is closed: its lines are marked once it opens.
    page.click(T("toggle-python"))
    press(page, *on_block(page, "p27"))
    check("with the Python closed there is nothing to mark", page.eval(MARKED) is None)
    page.click(T("toggle-python"))
    page.until(f"!!{T('python-code')}")
    page.wait(0.8)
    expect_marked(page, "the Python opened after a block was selected", ["    print(127)"])

    # None of it is a change to the program.
    check("Undo stays off", page.eval(f"{T('undo')}.disabled"))
    check("the saved program is the same", page.eval(SAVED) == before)

    # The empty workspace.
    press(page, host[0] + host[2] - 120, host[1] + host[3] - 60)
    check("the empty workspace takes the mark away", page.eval(MARKED)["bands"] == [], json.dumps(page.eval(MARKED)))


def keyboard(page):
    size(page, 1366, 768)
    open_blocks(page, SHORT)
    press(page, *on_block(page, "inside"))
    page.eval(f"{T('python-code')}.querySelector('.code-text').focus()")
    page.wait(0.3)
    key(page, "ArrowDown")
    marked = page.eval(MARKED)
    check("down starts at the marked line", marked["at"] == line_of(page, "robot.straight(200)"), json.dumps(marked))
    key(page, "ArrowDown")
    marked = expect_marked(page, "the next line down", ["        robot.turn(90)"])
    check("the block of that line has the outline", page.eval(OUTLINED) == "corner", str(page.eval(OUTLINED)))
    shot(page, "laptop-keyboard")
    key(page, "ArrowUp")
    key(page, "ArrowUp")
    expect_marked(page, "up to the loop's own line", [LOOP_TEXT])
    key(page, "Enter", wait=0.6)
    check("Enter goes to the block", page.eval(SELECTED) == "loop", str(page.eval(SELECTED)))
    check("the focus is on the block", page.eval("document.activeElement?.closest('.blocks-tab') !== null"))
    key(page, "ArrowDown", wait=0.6)
    check("the arrows then go through the blocks, and the lines follow",
          page.eval(MARKED)["bands"] != [] and page.eval(SELECTED) is not None, json.dumps(page.eval(MARKED)))

    # While the Python is edited there is no such view, and the blocks are locked.
    page.click(T("python-edit"))
    page.until(f"!!{T('python-cancel')}")
    page.wait(1.0)
    check("nothing is marked while the Python is edited",
          page.eval("document.querySelectorAll('[data-testid=code-band], .mp-python-block').length") == 0)
    page.click(T("python-cancel"))
    page.wait(0.8)
    check("the marks come back after", page.eval(MARKED) is not None)


def dragging(page):
    """A block dragged off the program makes no Python, so nothing is marked; dragged back, its lines are."""
    size(page, 1366, 768)
    open_blocks(page, SHORT)
    x, y = on_side(page, "choice")
    dp.drag(page, (x, y), (x + 420, y + 60))
    page.wait(0.8)
    shot(page, "laptop-loose")
    marked = page.eval(MARKED)
    check("a block dragged off the program has no lines", marked["bands"] == [] and page.eval(SELECTED) == "choice", json.dumps(marked))
    x, y = on_side(page, "choice")
    dp.drag(page, (x, y), (x - 420, y - 60))
    page.wait(0.8)
    shot(page, "laptop-dragged-back")
    expect_marked(page, "dragged back", ["    if True:\n        print(1)\n    else:\n        print(2)"])


def file_tabs(page):
    return page.eval("[...document.querySelectorAll('.studio-side [role=tab]')].map(t => [t.textContent.trim(), t.getAttribute('aria-selected')])")


def file_tab(name):
    return f"[...document.querySelectorAll('.studio-side [role=tab]')].find(t => t.textContent.trim() === {json.dumps(name)})"


def two_tabs(page):
    size(page, 1366, 768)
    open_blocks(page, TWO_TABS)
    files = file_tabs(page)
    check("three files", [name for name, _ in files] == ["main.py", "moves.py", "setup.py"] or len(files) == 3, json.dumps(files))
    page.click(file_tab("moves.py"))
    press(page, *on_block(page, "loop"))
    check("a block whose Python is in another file marks nothing", page.eval(MARKED)["bands"] == [], json.dumps(page.eval(MARKED)))
    check("and the file stays", [n for n, on in file_tabs(page) if on == "true"] == ["moves.py"], json.dumps(file_tabs(page)))
    # A line of the other tab's file.
    press(page, *on_line(page, line_of(page, "print(8)")), wait=1.0)
    check("a line of another tab's file opens that tab", page.eval(ACTIVE_TAB) != "main", str(page.eval(ACTIVE_TAB)))
    check("and selects its block", page.eval(SELECTED) == "clap", str(page.eval(SELECTED)))
    expect_marked(page, "its lines", ["    print(8)"])
    shot(page, "laptop-two-tabs")
    press(page, *on_block(page, "dance"))
    expect_marked(page, "a block of your own", ["def dance():\n    print(7)\n    print(8)"])
    # setup.py: the "set up" block's lines are in it, the block in main; the file stays shown.
    page.click(file_tab("setup.py"))
    press(page, *on_line(page, line_of(page, "arm = Motor(")), wait=1.0)
    check("a line of setup.py opens main", page.eval(ACTIVE_TAB) == "main", str(page.eval(ACTIVE_TAB)))
    check("and selects the set-up block", page.eval(SELECTED) == "arm", str(page.eval(SELECTED)))
    check("setup.py stays shown", [n for n, on in file_tabs(page) if on == "true"] == ["setup.py"], json.dumps(file_tabs(page)))
    marked = page.eval(MARKED)
    check("a device's two lines are marked", [t.strip() for t in marked["text"]] == ["ARM_PORT = Port.C", "arm = Motor(ARM_PORT)"], json.dumps(marked))
    shot(page, "laptop-setup")


CONTRAST = """(() => {
  const view = document.querySelector('[data-testid=python-code]');
  const bar = getComputedStyle(view.querySelector('.code-gutter-band')).borderLeftColor;
  const back = getComputedStyle(view).backgroundColor;
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const lum = (c) => { canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data;
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(d[0]) + 0.7152 * f(d[1]) + 0.0722 * f(d[2]); };
  const [a, b] = [lum(bar), lum(back)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
})()"""


def themes(page):
    size(page, 1366, 768)
    for theme in ("light", "dark"):
        open_blocks(page, SHORT, keep={"matpilot.theme.v1": theme})
        for block, what in (("loop", "loop"), ("first", "move")):
            press(page, *on_block(page, block))
            ratio = page.eval(CONTRAST)
            check(f"{theme}: the bar of a {what} block has 3:1 with the page", ratio >= 3, f"{ratio:.2f}")
            shot(page, f"{theme}-{what}")


def phone(page):
    keep = {"matpilot.locale.v1": "th"}
    size(page, 390, 844, touch=True)
    open_blocks(page, SHORT, keep=keep)
    # The Python lies over the lower half of the blocks: the start block is above it.
    x, y, w, h = block_box(page, "start")
    tap(page, x + w / 2, y + 18)
    marked = page.eval(MARKED)
    check("phone: a tap on a block marks its lines", marked and marked["text"] and marked["text"][0].startswith("try:"), json.dumps(marked))
    shot(page, "phone-block")
    # Not the last blocks: Blockly scrolls the end of a program no higher than the middle of its
    # view, which on this phone the Python covers.
    tap(page, *on_line(page, line_of(page, "robot.straight(200)")), wait=1.0)
    check("phone: a tap on a line selects its block", page.eval(SELECTED) == "inside", str(page.eval(SELECTED)))
    box, pane = block_box(page, "inside"), page.rect("document.querySelector('.studio-side')")
    host = page.rect(dp.WS)
    check("phone: the block is clear of the Python over the blocks",
          box and pane and box[1] >= host[1] and box[1] + box[3] <= pane[1] + 0.5, f"block {box} pane {pane}")
    shot(page, "phone-line")
    page.click(T("view-python"))
    page.wait(0.8)
    tap(page, *on_line(page, line_of(page, "robot.turn(90)")), wait=0.8)
    expect_marked(page, "phone, the Python fills the window: a tap on a line", ["        robot.turn(90)"])
    shot(page, "phone-full")
    page.click(T("view-blocks"))
    page.wait(1.0)
    check("phone: back at the blocks, that block is selected", page.eval(SELECTED) == "corner", str(page.eval(SELECTED)))
    shot(page, "phone-back")
    size(page, 1366, 768)


CARD = """(() => { const div = document.querySelector('.blocklyTooltipDiv');
  if (!div || getComputedStyle(div).display === 'none' || !div.classList.contains('block-help-tip')) return null;
  return { python: div.querySelector('.block-help-python')?.textContent ?? '', what: div.textContent }; })()"""


def card(page, x, y):
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 4, "y": 4, "button": "none", "buttons": 0})
    page.wait(0.4)
    for dx in (0, 1):
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x + dx, "y": y, "button": "none", "buttons": 0})
    for _ in range(30):
        page.wait(0.1)
        found = page.eval(CARD)
        if found:
            page.wait(0.4)
            return found
    return None


def flyout_block(words):
    """A toolbox block by its words, in the open category."""
    return ("[...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')]"
            f".find(g => g.textContent.replace(/[\\u00a0\\s]+/g, ' ').includes({json.dumps(words)}))?.querySelector(':scope > .blocklyPath')")


def cards(page):
    size(page, 1366, 768)
    open_blocks(page, ONE_TAB)
    found = card(page, *on_block(page, "inside"))
    check("the card of a block of the program has its own line", found and found["python"] == "robot.straight(200)", json.dumps(found))
    shot(page, "card-program")
    found = card(page, *on_block(page, "start"))
    lines = (found or {"python": ""})["python"].split("\n")
    check("at most 8 lines, then …", len(lines) == 9 and lines[0] == "try:" and lines[-1] == "…", json.dumps(found))
    # The toolbox: its block's own values, which Every block's example does not have.
    page.click(dp.by_text(".blocklyToolboxCategoryLabel", "Movement"))
    page.wait(0.8)
    counts = page.eval("[document.querySelectorAll('.blocks-tab[data-active=true] .blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable').length, localStorage.getItem('matpilot.blocks.tabs.v2')]")
    seen = page.eval("[...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')].map(g => g.textContent.replace(/[\\u00a0\\s]+/g, ' '))")
    until = next((words for words in seen if "sees" in words and "until" in words), None)
    check("the toolbox has “move until D sees the line”", until is not None, json.dumps(seen))
    if until:
        box = page.rect(flyout_block(until))
        found = card(page, box[0] + 9, box[1] + min(box[3] / 2, 18))
        check("a toolbox block's card has its Python", found and found["python"] != "", json.dumps(found))
        shot(page, "card-toolbox")
    page.click(dp.by_text(".blocklyToolboxCategoryLabel", "Control"))
    page.wait(0.8)
    box = page.rect("[...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')].find(g => /if.*else/.test(g.textContent))?.querySelector(':scope > .blocklyPath')")
    check("the toolbox has “if … else”", box is not None)
    if box:
        found = card(page, box[0] + 9, box[1] + 16)
        check("its card is that of “if … else”", found and "else:" in found["python"], json.dumps(found))
        shot(page, "card-if-else")
    after = page.eval("[document.querySelectorAll('.blocks-tab[data-active=true] .blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable').length, localStorage.getItem('matpilot.blocks.tabs.v2')]")
    check("a card changes nothing in the program", after == counts and page.eval(f"{T('undo')}.disabled"))


def learn(page):
    size(page, 1366, 768)
    program = workspace([{"type": "mp_program", "id": "start", "x": 40, "y": 40, "next": dp.statements(move("first", 100), turn("corner", 90))}])
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    levels = {"moves-5": {"passed": False, "stars": 0, "blocks": None, "program": program}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps({'levels': levels}))})")
    page.go(f"{BASE}/learn/moves-5")
    page.until("!!document.querySelector('.blocklyFlyout g.blocklyDraggable')", timeout=120)
    page.wait(1.0)
    page.click(T("learn-python"))
    page.until(f"!!{T('python-code')}")
    page.wait(1.0)
    # The toolbox's block moves 100 mm; Every block's example for its type is one turn of the wheels.
    box = page.rect(flyout_block("for"))
    found = card(page, box[0] + 9, box[1] + min(box[3] / 2, 18))
    check("the card of “move for 100 mm” says robot.straight(100)", found and found["python"] == "robot.straight(100)", json.dumps(found))
    shot(page, "learn-card")
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 4, "y": 4, "button": "none", "buttons": 0})
    page.wait(0.4)
    press(page, *on_block(page, "corner"))
    marked = page.eval(MARKED)
    check("a Learn level: a block marks its line", marked and [t.strip() for t in marked["text"]] == ["robot.turn(90)"], json.dumps(marked))
    press(page, *on_line(page, line_of(page, "robot.straight(100)")))
    check("a Learn level: a line selects its block", page.eval(SELECTED) == "first", str(page.eval(SELECTED)))
    shot(page, "learn")


# From the press to the band drawn, in the page's own time.
WATCH = """(() => { const view = document.querySelector('[data-testid=python-code]'); window.__marks = [];
  new MutationObserver(() => window.__marks.push([performance.now(), view.querySelectorAll('[data-testid=code-band]').length]))
    .observe(view, { subtree: true, childList: true, attributes: true });
  window.addEventListener('pointerdown', () => { window.__down = performance.now(); window.__marks.length = 0; }, true); })()"""


def big(page):
    size(page, 1366, 768)
    open_blocks(page, BIG)
    count = page.eval("document.querySelectorAll('.blocks-tab[data-active=true] .blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable:not(.blocklyShadow)').length")
    page.eval(WATCH)
    times = []
    for block in ("p1", "p2", "p3", "p4", "p5"):
        press(page, *on_block(page, block), wait=0.7)
        found = page.eval("(() => { const m = window.__marks.find(([, n]) => n > 0); return m ? m[0] - window.__down : null; })()")
        times.append(found)
    print(f"With {count} blocks, from a press on a block to its lines marked: "
          + ", ".join("none" if t is None else f"{t:.0f} ms" for t in times) + " (the first works out whose lines are whose)")
    check("with 300 blocks a press marks the lines within 200 ms", count >= 300 and all(t is not None and t < 200 for t in times), f"{count} blocks, {times}")
    check("the last one is marked", page.eval(MARKED)["text"] == ["    print(5)"] or page.eval(MARKED)["text"] == ["print(5)"], json.dumps(page.eval(MARKED)))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9393"))
    profile = tempfile.mkdtemp(prefix="block-python-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for part in (laptop, keyboard, dragging, two_tabs, themes, phone, cards, learn, big):
            if sys.argv[2:] and part.__name__ not in sys.argv[2:]:
                continue
            try:
                part(page)
            except Exception as error:  # one part's failure leaves the others to run
                shot(page, f"failed-{part.__name__}")
                check(f"{part.__name__} ran to its end", False, repr(error))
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
