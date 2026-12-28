#!/usr/bin/env python3
"""End-to-end check of a block's help card on a touch screen (src/lib/blocks/help/sheet.ts, the
maintainer's ask of 2026-12-15), on the built site, in headless Chromium with touch:

- on a phone (390x844), Learn level 1-5: a tap on a toolbox block shows its card as a sheet,
  wholly inside the window and off the block, with its picture and words; "Add to the program" joins
  the block to the end of the program, with one snap, and one Undo takes it off; the close button, and a tap elsewhere, close it; a long press on a
  program block shows the block menu with "What does this block do?" first, which shows the card;
  the one-time tip shows on the first visit only; in Thai the sheet and the menu speak Thai;
- on a tablet (820x1180) the card floats beside the block;
- on the Blocks page by touch, a tap on a toolbox block shows the card instead of adding the
  block, and its Add button adds it;
- with a mouse (1366x768) nothing changed: a click on a toolbox block of the Blocks page adds it,
  and the right-click menu has the item too.

Usage: block_help_touch.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="block-help-touch-shots-")
KEY = "matpilot.learn.progress.v1"
HINT_KEY = "matpilot.blockHelp.touchHint.v1"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


PROGRAM = {"blocks": {"languageVersion": 0, "blocks": [{
    "type": "mp_program", "x": 40, "y": 40, "next": {"block": {
        "type": "mp_move_turn",
        "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}},
        "next": {"block": {
            "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(100)}}}}}}]}}

# Top-level blocks: the toolbox's, and every non-shadow block of the program.
SHAPES = """((where) => {
  const groups = where === 'toolbox'
    ? [...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')]
    : [...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable')]
        .filter(g => !g.classList.contains('blocklyShadow'));
  return groups.map(g => { const r = g.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
    return [r.left, r.top, r.width, r.height]; }).filter(b => b[2] > 20 && b[3] > 10);
})"""
PROGRAM_COUNT = "document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable:not(.blocklyShadow)').length"
# How many blocks lie on their own: 1 when every block is joined under "when the program starts".
LOOSE = "document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas > g.blocklyDraggable').length"
# Counts the parts of the sounds the page starts, as sounds_and_history.py does.
COUNT_AUDIO = """(() => { const log = window.__audio = { oscillators: 0, noises: 0 }; if (!window.BaseAudioContext) return;
  const proto = BaseAudioContext.prototype, oscillator = proto.createOscillator, buffer = proto.createBufferSource;
  proto.createOscillator = function () { log.oscillators++; return oscillator.call(this); };
  proto.createBufferSource = function () { log.noises++; return buffer.call(this); }; })()"""
AUDIO = "[window.__audio.oscillators, window.__audio.noises]"
SNAP = [2, 1]  # src/lib/sound/synth.ts: a click, a knock and a thump
SHEET = """(() => { const s = document.querySelector('[data-testid=block-help-sheet]'); if (!s) return null;
  const r = s.getBoundingClientRect();
  return { box: [r.left, r.top, r.width, r.height], side: s.dataset.side, lang: s.getAttribute('lang'),
    picture: !!s.querySelector('.block-help-scene, svg.block-help-scene'), title: s.querySelector('.block-help-title')?.textContent,
    add: s.querySelector('[data-testid=block-help-add]')?.textContent ?? null,
    view: [document.documentElement.clientWidth, document.documentElement.clientHeight] }; })()"""
MENU = ("[...document.querySelectorAll('.blocklyContextMenu .blocklyMenuItem, .blocklyWidgetDiv .blocklyMenuItem')]"
        ".map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), r.left + r.width / 2, r.top + r.height / 2]; })")


def size(page, width, height, touch):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
    # Reduced motion: the sheet does not slide in, so it is measured where it stays (headless
    # Chromium draws a busy page at a few frames a second).
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "hover", "value": "none" if touch else "hover"},
                                                          {"name": "pointer", "value": "coarse" if touch else "fine"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})


# Two animation frames: whatever changed before (a scroll, a block moved) has been drawn.
FRAMES = "new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))"
# How long the page takes to draw two frames, in ms.
TWO_FRAMES_MS = ("(async () => { const start = performance.now();"
                 f" await {FRAMES}; return performance.now() - start; }})()")


def quiet(page, timeout=30):
    """Waits until the page draws two frames in under 250 ms, three times running: it is no longer
    busy starting (its 3D view, MicroPython, its words), so a tap's end reaches Blockly well within
    the 750 ms after which Blockly 13 takes a touch for a long press (`Touch.longStart`)."""
    end = time.time() + timeout
    fast = 0
    while time.time() < end:
        fast = fast + 1 if page.eval(TWO_FRAMES_MS) < 250 else 0
        if fast >= 3:
            return
    print("  (the page was still busy after 30 s; tapping anyway)")


def tap(page, x, y, hold=0.06):
    # Still busy starting, the page handled a 60 ms tap's end 0.9 to 1.7 s after its start (the
    # CPU slowed 6x, 2026-12-22): a long press to Blockly, so no card showed. Under load that
    # was "phone in Thai: the card shows" failing. Every tap waits until the page is quiet.
    quiet(page)
    point = [{"x": x, "y": y, "radiusX": 3, "radiusY": 3, "force": 1}]
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point})
    held = 0.0
    while held < hold:
        time.sleep(min(0.15, hold))
        held += min(0.15, hold)
        if hold > 0.2:
            page.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": point})
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def mouse(page, x, y, button="left"):
    buttons = {"left": 1, "right": 2}[button]
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y})
    page.send("Input.dispatchMouseEvent", {"type": "mousePressed", "x": x, "y": y, "button": button, "buttons": buttons, "clickCount": 1})
    page.send("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": x, "y": y, "button": button, "buttons": 0, "clickCount": 1})


# A point outside the sheet on nothing that a tap would work: the program's background or text.
ELSEWHERE = """(() => { const s = document.querySelector('[data-testid=block-help-sheet]')?.getBoundingClientRect();
  const quiet = (e) => e && !e.closest('button, a, input, select, textarea, summary, [role=button], [tabindex], canvas, .blocklyDraggable, .blocklyFlyout, .blocklyScrollbarHandle, .blocklyZoom, .blocklyTrash');
  for (let y = innerHeight - 6; y > 6; y -= 13) for (let x = 6; x < innerWidth - 6; x += 19) {
    if (s && x >= s.left && x <= s.right && y >= s.top && y <= s.bottom) continue;
    if (quiet(document.elementFromPoint(x, y))) return [x, y];
  } return null; })()"""


def tap_elsewhere(page):
    point = page.eval(ELSEWHERE)
    if point:
        tap(page, *point)
    page.wait(0.4)
    return point


def overlaps(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def inside(box, view):
    return box[0] >= -0.5 and box[1] >= -0.5 and box[0] + box[2] <= view[0] + 0.5 and box[1] + box[3] <= view[1] + 0.5


def sheet_after(page, timeout=15.0):
    end = time.time() + timeout
    while time.time() < end:
        if page.eval(SHEET):
            page.wait(0.4)  # the sheet slides in (160 ms): measure where it stops
            return page.eval(SHEET)
        page.wait(0.1)
    return None


def judge(name, sheet, block):
    if not sheet:
        check(f"{name}: the card shows", False)
        return False
    check(f"{name}: the card shows, with its picture and title", sheet["picture"] and bool(sheet["title"]), json.dumps(sheet)[:200])
    check(f"{name}: inside the window", inside(sheet["box"], sheet["view"]), f"{[round(v) for v in sheet['box']]} side {sheet['side']}")
    check(f"{name}: off the block", not overlaps(sheet["box"], block),
          f"sheet {[round(v) for v in sheet['box']]} block {[round(v) for v in block]} side {sheet['side']}")
    return True


def open_level(page, base):
    page.go(f"{base}/learn/moves-5")
    page.until("!!document.querySelector('.blocklyFlyout g.blocklyDraggable') && !!document.querySelector('[data-testid=mat-3d]')", timeout=120)
    page.wait(1.5)
    show_editor(page)


def show_editor(page):
    """On a phone the blocks are below the 3D view and the buttons: scroll them into the window,
    and wait until the toolbox's blocks stay put, so a tap is aimed at where they are."""
    page.eval("document.querySelector('.injectionDiv')?.scrollIntoView({ block: 'center' })")
    page.wait(0.5)
    steady(page)


def steady(page, timeout=30):
    """Waits until the page shows its words in its language and the toolbox's blocks are where
    they were two frames before."""
    page.until("!document.documentElement.hasAttribute('data-words-wait')", timeout)
    end = time.time() + timeout
    before = None
    while time.time() < end:
        page.eval(FRAMES)
        now = page.eval(f"JSON.stringify({SHAPES}('toolbox').map(b => b.map(Math.round)))")
        if now == before and now != "[]":
            return
        before = now
        page.wait(0.2)
    raise TimeoutError("the toolbox's blocks did not stay put")


def seed(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    levels = {"moves-5": {"passed": False, "stars": 0, "blocks": None, "program": PROGRAM}}
    page.eval(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps({'levels': levels}))})")


# Notes on every page this tab opens whether the one-time tip has shown at all: it shows from
# 1.5 s to 8.5 s after the editor starts (sheet.ts), and a look at one moment, after the waits
# before a tap, could fall outside that (2026-12-22).
HINT_WATCH = """(() => { window.__hintSeen = false;
  new MutationObserver(() => { if (document.querySelector('[data-testid=block-help-hint]')) window.__hintSeen = true; })
    .observe(document, { childList: true, subtree: true }); })()"""


def hint_seen(page, timeout):
    try:
        page.until("window.__hintSeen === true", timeout)
    except TimeoutError:
        pass
    return page.eval("window.__hintSeen === true")


def phone(page):
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": HINT_WATCH})
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": COUNT_AUDIO})
    size(page, 390, 844, True)
    open_level(page, BASE)
    check("phone: the one-time tip shows on the first visit", hint_seen(page, 15))
    if page.eval("!!document.querySelector('[data-testid=block-help-hint]')"):
        page.shot().save(os.path.join(SHOTS, "phone-hint.png"))
    tools = page.eval(f"{SHAPES}('toolbox')")
    check("phone: the toolbox shows blocks", len(tools) >= 2, str(len(tools)))
    before = page.eval(PROGRAM_COUNT)
    block = tools[0]
    tap(page, block[0] + 14, block[1] + block[3] / 2)
    sheet = sheet_after(page)
    if judge("phone, a tap on a toolbox block", sheet, block):
        check("phone: the card has Add to the program", sheet["add"] == "Add to the program", str(sheet["add"]))
        page.shot().save(os.path.join(SHOTS, "phone-sheet.png"))
    check("phone: the tap added no block by itself", page.eval(PROGRAM_COUNT) == before, f"{before} -> {page.eval(PROGRAM_COUNT)}")
    add = page.eval("(() => { const b = document.querySelector('[data-testid=block-help-add]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    if add:
        silent = page.eval(AUDIO)
        tap(page, *add)
        page.wait(0.8)
        check("phone: Add to the program adds the block and closes the card",
              page.eval(PROGRAM_COUNT) == before + 1 and not page.eval(SHEET), f"{before} -> {page.eval(PROGRAM_COUNT)}")
        # Joined under the last block, in view: every block hangs from "when the program starts".
        shapes = sorted(page.eval(f"{SHAPES}('program')"), key=lambda b: b[1])
        added, last = shapes[-1], shapes[-2]
        area = page.eval("(() => { const r = document.querySelector('.injectionDiv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        check("phone: the added block is joined to the end of the program, in view",
              page.eval(LOOSE) == 1 and abs(added[0] - last[0]) <= 1 and abs(added[1] - (last[1] + last[3])) <= 10
              and inside(added, [area[0] + area[2], area[1] + area[3]]) and added[1] >= area[1],
              f"loose {page.eval(LOOSE)} added {[round(v) for v in added]} last {[round(v) for v in last]} area {[round(v) for v in area]}")
        heard = [now - was for was, now in zip(silent, page.eval(AUDIO))]
        check("phone: it snaps on, once", heard == SNAP, f"{heard} for {SNAP}")
        page.shot().save(os.path.join(SHOTS, "phone-added.png"))
        undo = page.eval("(() => { const r = document.querySelector('.learn-history button').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
        tap(page, *undo)
        page.wait(0.6)
        check("phone: one Undo takes it off again", page.eval(PROGRAM_COUNT) == before and page.eval(LOOSE) == 1, f"{before} -> {page.eval(PROGRAM_COUNT)}")
    tools = page.eval(f"{SHAPES}('toolbox')")
    tap(page, tools[1][0] + 14, tools[1][1] + tools[1][3] / 2)
    sheet = sheet_after(page)
    judge("phone, another toolbox block", sheet, tools[1])
    close = page.eval("(() => { const b = document.querySelector('[data-testid=block-help-close]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; })()")
    check("phone: the close button is a finger's size (44 px)", bool(close) and close[2] >= 44 and close[3] >= 44, str(close))
    if close:
        tap(page, close[0], close[1])
        page.wait(0.4)
        check("phone: the close button closes the card", not page.eval(SHEET))
    tap(page, tools[0][0] + 14, tools[0][1] + tools[0][3] / 2)
    sheet_after(page)
    point = tap_elsewhere(page)
    check("phone: a tap elsewhere closes the card", bool(point) and not page.eval(SHEET), str(point))
    # A program block: the long press's menu.
    program = page.eval(f"{SHAPES}('program')")
    target = program[1] if len(program) > 1 else program[0]
    tap(page, target[0] + 14, target[1] + min(target[3] / 2, 18), hold=1.2)
    page.wait(0.5)
    menu = page.eval(MENU)
    check("phone: a long press on a program block shows the menu, What does this block do? first",
          bool(menu) and menu[0][0] == "What does this block do?", json.dumps([m[0] for m in menu]))
    if menu and menu[0][0] == "What does this block do?":
        tap(page, menu[0][1], menu[0][2])
        sheet = sheet_after(page)
        target = page.eval(f"{SHAPES}('program')")[1] if len(program) > 1 else target
        if judge("phone, the menu's item on a program block", sheet, target):
            check("phone: a program block's card has no Add button", sheet["add"] is None, str(sheet["add"]))
            page.shot().save(os.path.join(SHOTS, "phone-menu-sheet.png"))
        tap_elsewhere(page)
    open_level(page, BASE)
    page.wait(2.0)
    # More than the tip's 1.5 s after the editor started: it has not shown on this visit at all.
    check("phone: the tip shows only once", not page.eval("window.__hintSeen === true"))
    check("phone: no page scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth + 1"))


def thai(page):
    page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
    size(page, 390, 844, True)
    open_level(page, BASE)
    page.wait(1.0)
    tools = page.eval(f"{SHAPES}('toolbox')")
    tap(page, tools[0][0] + 14, tools[0][1] + tools[0][3] / 2)
    sheet = sheet_after(page)
    if judge("phone in Thai", sheet, tools[0]):
        check("phone in Thai: the card is in Thai, Add too", sheet["lang"] == "th" and sheet["add"] == "ใส่ในโปรแกรม", f"{sheet['lang']} {sheet['add']}")
        page.shot().save(os.path.join(SHOTS, "phone-thai-sheet.png"))
    tap_elsewhere(page)
    program = page.eval(f"{SHAPES}('program')")
    target = program[-1]
    tap(page, target[0] + 14, target[1] + min(target[3] / 2, 18), hold=1.2)
    page.wait(0.5)
    menu = page.eval(MENU)
    check("phone in Thai: the menu says บล็อกนี้ทำอะไร first", bool(menu) and menu[0][0] == "บล็อกนี้ทำอะไร", json.dumps([m[0] for m in menu], ensure_ascii=False))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
    # Back to the map while the tip is up: it goes with the blocks.
    tip = "!!document.querySelector('[data-testid=block-help-hint]')"
    page.eval(f"localStorage.removeItem('{HINT_KEY}')")
    open_level(page, BASE)
    page.until(tip, 15)
    page.eval("document.querySelector('[data-testid=learn-map-link]').click()")
    page.until("!!document.querySelector('[data-testid=learn-continue]')", 15)
    page.wait(0.3)
    check("phone: the tip goes when another page is opened", not page.eval(tip))
    # The phone's own Back with a card open: no tap closes it first.
    page.eval("document.querySelector('[data-testid=learn-bubble-moves-5]').click()")
    page.until("!!document.querySelector('.blocklyFlyout g.blocklyDraggable')", 60)
    page.wait(1.5)
    show_editor(page)
    tools = page.eval(f"{SHAPES}('toolbox')")
    tap(page, tools[0][0] + 14, tools[0][1] + tools[0][3] / 2)
    card = "!!document.querySelector('[data-testid=block-help-sheet]')"
    page.until(card, 10)
    page.eval("history.back()")
    page.until("!!document.querySelector('[data-testid=learn-continue]')", 15)
    page.wait(0.3)
    check("phone: an open card goes with the phone's Back", not page.eval(card))


def tablet(page):
    size(page, 820, 1180, True)
    open_level(page, BASE)
    page.wait(2.0)
    tools = page.eval(f"{SHAPES}('toolbox')")
    x, y = tools[0][0] + 14, tools[0][1] + tools[0][3] / 2
    tap(page, x, y)
    sheet = sheet_after(page)
    if not sheet:
        # Seen only after the phone's parts in one run (each passes alone, 2026-12-15): say so, try once more.
        print(f"  (tablet: the first tap at {round(x)},{round(y)} showed no card; tapping again)")
        page.wait(1.0)
        tools = page.eval(f"{SHAPES}('toolbox')")
        x, y = tools[0][0] + 14, tools[0][1] + tools[0][3] / 2
        tap(page, x, y)
        sheet = sheet_after(page)
    if judge("tablet, a tap on a toolbox block", sheet, tools[0]):
        check("tablet: the card floats beside the block", sheet["side"] == "float", sheet["side"])
        page.shot().save(os.path.join(SHOTS, "tablet-sheet.png"))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.3)
    check("tablet: Escape closes the card", not page.eval(SHEET))


def first_category(page):
    return page.eval("(() => { const c = [...document.querySelectorAll('.blocklyToolboxCategory')].find(c => !c.classList.contains('mp-toolbox-search-row')); const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")


def blocks_page(page):
    size(page, 390, 844, True)
    page.go(f"{BASE}/blocks")
    page.until("!!document.querySelector('.blocklyToolboxCategory')", timeout=60)
    page.wait(1.5)
    before = page.eval(PROGRAM_COUNT)
    tap(page, *first_category(page))
    page.wait(0.8)
    tools = page.eval(f"{SHAPES}('toolbox')")
    check("Blocks page by touch: a category shows its blocks", len(tools) >= 1, str(len(tools)))
    if not tools:
        return
    tap(page, tools[0][0] + 14, tools[0][1] + tools[0][3] / 2)
    sheet = sheet_after(page)
    judge("Blocks page by touch, a tap on a toolbox block", sheet, tools[0])
    check("Blocks page by touch: the tap shows the card instead of adding the block", page.eval(PROGRAM_COUNT) == before,
          f"{before} -> {page.eval(PROGRAM_COUNT)}")
    page.shot().save(os.path.join(SHOTS, "blocks-phone-sheet.png"))
    add = page.eval("(() => { const b = document.querySelector('[data-testid=block-help-add]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    if add:
        tap(page, *add)
        page.wait(0.8)
        check("Blocks page by touch: Add to the program adds it, joined", page.eval(PROGRAM_COUNT) == before + 1 and page.eval(LOOSE) == 1,
              f"{before} -> {page.eval(PROGRAM_COUNT)}, loose {page.eval(LOOSE)}")
        page.shot().save(os.path.join(SHOTS, "blocks-phone-added.png"))
    else:
        check("Blocks page by touch: the card has Add to the program", False)


def desktop(page):
    size(page, 1366, 768, False)
    page.go(f"{BASE}/blocks")
    page.until("!!document.querySelector('.blocklyToolboxCategory')", timeout=60)
    page.wait(1.5)
    before = page.eval(PROGRAM_COUNT)
    mouse(page, *first_category(page))
    page.wait(0.8)
    tools = page.eval(f"{SHAPES}('toolbox')")
    if tools:
        mouse(page, tools[0][0] + 14, tools[0][1] + tools[0][3] / 2)
        page.wait(0.8)
        check("mouse: a click on a toolbox block of the Blocks page still adds it, no sheet",
              page.eval(PROGRAM_COUNT) == before + 1 and not page.eval(SHEET), f"{before} -> {page.eval(PROGRAM_COUNT)}")
    program = page.eval(f"{SHAPES}('program')")
    target = program[-1]
    mouse(page, target[0] + 14, target[1] + min(target[3] / 2, 18), button="right")
    page.wait(0.5)
    menu = page.eval(MENU)
    check("mouse: the right-click menu has What does this block do? first", bool(menu) and menu[0][0] == "What does this block do?",
          json.dumps([m[0] for m in menu]))
    if menu and menu[0][0] == "What does this block do?":
        mouse(page, menu[0][1], menu[0][2])
        sheet = sheet_after(page)
        if judge("mouse, the menu's item", sheet, page.eval(f"{SHAPES}('program')")[-1]):
            check("mouse: the card floats beside the block", sheet["side"] == "float", sheet["side"])
    check("mouse: no tip on a device with a pointer that hovers", not page.eval("!!document.querySelector('[data-testid=block-help-hint]')"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9373"))
    profile = tempfile.mkdtemp(prefix="block-help-touch-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        seed(page)
        phone(page)
        thai(page)
        errors = page.errors()
        # A fresh tab for the rest: after the phone's long presses, headless Chromium sometimes
        # drops the next tap in the same tab (each part passes on its own, 2026-12-15).
        page = dp.new_page(port)
        seed(page)
        page.eval(f"localStorage.setItem('{HINT_KEY}', '1')")
        tablet(page)
        blocks_page(page)
        desktop(page)
        errors += page.errors()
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
