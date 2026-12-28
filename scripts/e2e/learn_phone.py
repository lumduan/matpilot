#!/usr/bin/env python3
"""End-to-end check of a child's first minutes on a phone (2026-12-26), on the built site, in
headless Chromium that says it is Chrome on Android, 390x844, touch, in Thai:

- the pages' menu closes when a page is chosen in it, and nothing covers the new page;
- the home page has one line for parents, with its link to For grown-ups;
- a tap a little beside a small button still presses it, and never one meant for its neighbour;
- on the Learn map Start, and once a level was run Carry on, is right under the title;
- in Learn level 1-1 a swipe up that starts on the 3D view scrolls the page, one that starts
  sideways turns the view, and two fingers zoom it;
- the one-time tip about the blocks waits until the blocks are in the window;
- a tap on a block's number opens a window (src/lib/blocks/value-dialog.ts) with the old number
  selected, the numbers' keyboard, Thai words and a finger's sizes, so 450 typed is 450;
- Run pressed beside the blocks brings the robot into the window, and a pass its result, with the
  button to the next level (src/lib/learn/in-view.ts); a run that does not pass, the robot;
- a level in one column is its goal, the robot, Run and the blocks, then everything else, in the
  page itself as on the screen, at 360 px too, where nothing scrolls sideways and every button
  shows its name; a view chosen below the blocks brings the robot back into the window;
- what a run was comes under Run, so the robot and Run stay where they are, and after a run that
  does not pass Watch how to pass opens there; by its button it opens where its button is;
- with two learners on the computer, a level says who is learning beside its number; with one, not;
- turned to a wide window the level is laid out as before, with the same blocks and robot;
- on a wide window nothing scrolls by itself and the view keeps every swipe.

Usage: learn_phone.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import ImageChops, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-phone-shots-")
KEY = "matpilot.learn.progress.v1"
T = dp.by_testid
ANDROID = ("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) "
           "Chrome/144.0.0.0 Mobile Safari/537.36")
WINDOW = "document.querySelector('dialog.blocklyDialog')"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def phone(page, width=390, height=844, touch=True):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
    page.send("Emulation.setTimezoneOverride", {"timezoneId": "Asia/Bangkok"})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "hover", "value": "none" if touch else "hover"},
                                                          {"name": "pointer", "value": "coarse" if touch else "fine"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})
    if touch:
        page.send("Emulation.setUserAgentOverride", {"userAgent": ANDROID, "platform": "Linux armv81"})


def quiet(page, timeout=30):
    """Waits until the page draws two frames in under 250 ms, three times running, so that a tap's
    end reaches Blockly before it takes the touch for a long press (as block_help_touch.py)."""
    two = ("(async () => { const s = performance.now(); await new Promise(d => requestAnimationFrame("
           "() => requestAnimationFrame(() => d(1)))); return performance.now() - s; })()")
    end, fast = time.time() + timeout, 0
    while time.time() < end and fast < 3:
        fast = fast + 1 if page.eval(two) < 250 else 0


def fingers(page, kind, points):
    page.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
        {"x": x, "y": y, "id": i, "radiusX": 5, "radiusY": 5, "force": 1} for i, (x, y) in enumerate(points)]})


def swipe(page, *paths, steps=14):
    """One finger along each path ((x0, y0), (x1, y1)), together."""
    quiet(page)
    fingers(page, "touchStart", [a for a, _ in paths])
    for i in range(1, steps + 1):
        fingers(page, "touchMove", [(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps) for a, b in paths])
        time.sleep(0.02)
    fingers(page, "touchEnd", [])
    page.wait(0.9)


def tap(page, selector_js):
    box = page.rect(selector_js)
    if not box:
        raise RuntimeError(f"nothing to tap: {selector_js}")
    quiet(page)
    fingers(page, "touchStart", [(box[0] + box[2] / 2, box[1] + box[3] / 2)])
    time.sleep(0.06)
    fingers(page, "touchEnd", [])
    page.wait(0.6)


def in_window(page, selector_js):
    """Whether all of it is in the window, and not under something else at its middle."""
    return page.eval(f"""(() => {{ const e = {selector_js}; if (!e) return false; const r = e.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.top >= -1 && r.bottom <= innerHeight + 1 && !!at && (e.contains(at) || at.contains(e)); }})()""")


def places(page, *ids):
    return {i: [round(v) for v in page.rect(T(i)) or []] for i in ids}


def program(*moves):
    chained = None
    for mm in reversed(moves):
        chained = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
                   "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}},
                   **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


def open_level(page, mm=100):
    page.go(BASE + "/learn")
    page.eval("localStorage.clear()")
    levels = {"moves-1": {"passed": False, "stars": 0, "blocks": None, "program": program(mm)}}
    page.eval(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps({'levels': levels}))})")
    page.go(BASE + "/learn/moves-1")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", 120)
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)


def view(page):
    return page.shot(page.rect("document.querySelector('.learn-stage .mat-3d-canvas')")).convert("RGB")


def differ(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3 if a.size == b.size else 99


def menu(page):
    page.go(BASE + "/")
    page.eval("localStorage.clear()")
    page.go(BASE + "/")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    tap(page, "document.querySelector('.studio-nav-menu summary')")
    check("the pages' menu opens", page.eval("document.querySelector('.studio-nav-menu').open"))
    tap(page, "document.querySelector('.studio-nav-menu [data-testid=nav-docs]')")
    page.until("location.pathname === '/docs'", 30)
    page.wait(0.8)
    shot(page, "menu-chosen")
    check("choosing the Docs closes the menu", not page.eval("document.querySelector('.studio-nav-menu').open"))
    check("nothing covers the Docs' search box", in_window(page, T("docs-search")))


def parents(page):
    phone(page, 360, 740)
    page.go(BASE + "/")
    page.eval("localStorage.clear()")
    page.go(BASE + "/")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.wait(0.5)
    line = page.eval(f"{T('home-parents')}.textContent.trim()")
    check("the home page's line for parents speaks to them, in Thai", line.startswith("สำหรับผู้ปกครอง: ใช้ฟรี") and "ไม่มีโฆษณา" in line, line)
    check("nothing on the home page is wider than the phone", page.eval("document.documentElement.scrollWidth <= innerWidth"))
    shot(page, "home")
    link = f"{T('home-parents')}.querySelector('a')"
    page.eval(f"{link}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.3)
    tap(page, link)
    page.until("location.pathname === '/docs/grown-ups'", 30)
    check("its link opens For grown-ups", True)


# For each small button in view that a tap reaches: its name, over how many px up and down around its
# middle a tap still presses it, and whether its own four sides are its own.
TAPS = """(() => [...document.querySelectorAll('.studio-bar a, .studio-bar button, .studio-bar summary, '
      + 'main .button-small, main .icon-button, main .link-button')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && e.checkVisibility(); })
    .flatMap((e) => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const mine = (a, b) => { const at = document.elementFromPoint(a, b); return !!at && (at === e || e.contains(at)); };
      if (!mine(x, y)) return [];
      let tall = 0;
      for (let d = -22; d <= 22; d += 1) tall += mine(x, y + d);
      return [[e.dataset.testid || e.textContent.trim().slice(0, 20), tall,
               mine(r.x + 2, y) && mine(r.right - 2, y) && mine(x, r.y + 2) && mine(x, r.bottom - 2)]];
    }))()"""


def taps(page):
    """A small button takes a tap a little beside it (`--finger` in globals.css), and never a tap
    meant for its neighbour."""
    for path in ("/", "/learn", "/learn/moves-1"):
        page.go(f"{BASE}{path}")
        page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
        # The help card's one-time tip lies over the bottom of a phone page for a few seconds.
        page.eval("localStorage.setItem('matpilot.blockHelp.touchHint.v1', '1')")
        page.go(f"{BASE}{path}")
        page.wait(4.0)
        seen = page.eval(TAPS)
        low = [t for t in seen if t[1] < 36 or not t[2]]
        check(f"{path}: a tap counts over 36 px or more on each of {len(seen)} small buttons, and is its own",
              len(seen) >= 5 and not low and page.eval(WIDER) == [], low[:6] or page.eval(WIDER))
    page.eval("localStorage.clear()")


def learn_map(page):
    for width, height in ((360, 740), (390, 844)):
        phone(page, width, height)
        for button, stored in (("เริ่ม", None), ("เล่นต่อ", {"last": "moves-2", "levels": {"moves-1": {"passed": True, "stars": 3, "blocks": 1}}})):
            page.go(BASE + "/learn")
            page.eval("localStorage.clear()")
            if stored:
                page.eval(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(stored))})")
            page.go(BASE + "/learn")
            page.until(f"!!{T('learn-continue')} && !document.documentElement.hasAttribute('data-words-wait')", 30)
            page.wait(0.5)
            words = page.eval(f"{T('learn-continue')}.textContent.trim()")
            gap = page.eval(f"{T('learn-continue')}.getBoundingClientRect().top - document.querySelector('.learn-intro h2').getBoundingClientRect().bottom")
            box = page.rect(T("learn-continue"))
            order = in_order(page, ["learn-continue", "learners", "learn-files-open"])
            check(f"the Learn map at {width} px: {words} is right under the title, before the rest",
                  words.startswith(button) and 0 <= gap <= 20 and box[3] >= 44 and in_window(page, T("learn-continue")) and order == [], [words, gap, box, order])
            check(f"and nothing there is wider than the phone ({words})", page.eval("document.documentElement.scrollWidth <= innerWidth"))
            shot(page, f"map-{width}-{'carry-on' if stored else 'start'}")
            files(page, width, words)
    phone(page, 1180, 820)
    page.wait(0.5)
    order = in_order(page, ["learners", "learn-count", "learn-continue", *FILES[1:]])
    check("the Learn map in a wide window: the button and the files are where they were, with no line to press",
          order == [] and not page.eval(f"{T('learn-files-open')}.checkVisibility()"), order)


FILES = ["learn-count", "learn-save-progress", "learn-load-progress", "backup-save", "backup-restore"]


def files(page, width, words):
    """On a phone the files are under one line: closed first, open at a press, closed at another. And
    the note about the Thai words is there on the first visit, gone on the next."""
    note = "!!document.querySelector('[data-testid=language-note]')"
    seen = f"{json.dumps(FILES)}.filter(id => document.querySelector(`[data-testid=\"${{id}}\"]`)?.checkVisibility())"
    bar = T("learn-files-open")
    first = page.eval("document.querySelector('[data-testid=learn-bubble-moves-1]')?.getBoundingClientRect().top + scrollY")
    closed = page.eval(seen)
    tall = page.rect(bar)[3]
    check(f"the files are under one line, a finger tall, closed ({width} px, {words})",
          closed == [] and tall >= 44 and page.eval(f"{bar}.getAttribute('aria-expanded')") == "false", [closed, tall])
    page.eval(f"{bar}.click()")
    page.wait(0.2)
    order = in_order(page, ["learn-files-open", *FILES])
    check("a press opens it, every button right under it",
          order == [] and page.eval(f"{bar}.getAttribute('aria-expanded')") == "true"
          and page.eval("document.documentElement.scrollWidth <= innerWidth"), order)
    shot(page, f"map-files-{width}")
    page.eval(f"{bar}.click()")
    page.wait(0.2)
    check("another press closes it", page.eval(seen) == [], page.eval(seen))
    was = page.eval(note)
    page.go(BASE + "/learn")
    page.until(f"!!{T('learn-continue')} && !document.documentElement.hasAttribute('data-words-wait')", 30)
    page.wait(0.5)
    again = page.eval("document.querySelector('[data-testid=learn-bubble-moves-1]')?.getBoundingClientRect().top + scrollY")
    check("what is in Thai is said on the first visit only", was and not page.eval(note), [was, page.eval(note)])
    print(f"     level 1-1 is {first:.0f} px down on the first visit, {again:.0f} on the next ({width} px)" if first and again else f"     no bubble {first} {again}")


def level(page):
    phone(page, 390, 600)  # A small phone: here the blocks are under the window's edge.
    open_level(page)
    page.wait(3.5)  # The tip came 1.5 s after the editor started.
    check("the tip waits while no block is in the window", not page.eval("!!document.querySelector('[data-testid=block-help-hint]')"))
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'end', behavior: 'instant' })")
    page.until("!!document.querySelector('[data-testid=block-help-hint]')", 10)
    check("the tip comes once the blocks are in the window", True)
    shot(page, "tip")
    page.until("!document.querySelector('[data-testid=block-help-hint]')", 15)
    phone(page)
    page.eval("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait(0.8)
    shot(page, "level")
    box = page.rect("document.querySelector('.learn-stage .mat-3d-canvas')")
    x, y = box[0] + box[2] / 2, box[1] + box[3] / 2
    before = view(page)
    swipe(page, ((x - 90, y), (x + 90, y + 8)))
    turned = differ(before, view(page))
    check("a swipe sideways on the 3D view turns it, and the page stays",
          turned > 1 and page.eval("scrollY") < 3, f"difference {turned:.2f}, scrollY {page.eval('scrollY')}")
    before = view(page)
    swipe(page, ((x, y - 20), (x, y - 95)), ((x, y + 20), (x, y + 95)))
    zoomed = differ(before, view(page))
    check("two fingers apart zoom the 3D view, not the page",
          zoomed > 1 and page.eval("scrollY") < 3 and page.eval("visualViewport.scale") == 1,
          f"difference {zoomed:.2f}, scrollY {page.eval('scrollY')}, scale {page.eval('visualViewport.scale')}")
    before = view(page)
    swipe(page, ((x, y + 60), (x, y - 340)))
    check("a swipe up that starts on the 3D view scrolls the page", page.eval("scrollY") > 150, page.eval("scrollY"))
    page.eval("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait(0.5)
    turned = differ(before, view(page))
    check("and leaves the view as it was", turned < 0.5, f"difference {turned:.2f}")
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'end', behavior: 'instant' })")
    page.wait(0.4)
    number(page)
    run(page)


def number(page):
    field = ("[...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas .blocklyNumberField')]"
             ".find(g => g.textContent.trim() === '100')")
    tap(page, field)
    page.until(f"!!{WINDOW}", 10)
    page.wait(0.4)
    shot(page, "number")
    asked = page.eval(f"""(() => {{ const d = {WINDOW}, i = d.querySelector('input'); const size = (e) => {{ const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }};
      return {{ words: [...d.querySelectorAll('label, button')].map(e => e.textContent), type: i.type, focus: document.activeElement === i,
        font: parseFloat(getComputedStyle(i).fontSize), sizes: [i, ...d.querySelectorAll('button')].map(size), bottom: d.getBoundingClientRect().bottom }}; }})()""")
    check("the number's window speaks Thai", asked["words"] == ["เปลี่ยนค่า:", "ตกลง", "ยกเลิก"], asked["words"])
    check("it asks with the numbers' keyboard", asked["type"] == "number" and asked["focus"], asked)
    check("its parts are a finger's size, its type 16 px or more (an iPhone zooms in for less)",
          all(h >= 44 and w >= 44 for w, h in asked["sizes"]) and asked["font"] >= 16, asked)
    check("it is in the window's upper half, clear of the keyboard", asked["bottom"] <= 844 * 0.5, asked["bottom"])
    for digit in "450":
        page.send("Input.insertText", {"text": digit})
    check("450 typed over the old 100 is 450", page.eval(f"{WINDOW}.querySelector('input').value") == "450",
          page.eval(f"{WINDOW}.querySelector('input').value"))
    tap(page, f"{WINDOW}.querySelector('.blocklyDialogConfirmButton')")
    kept = page.eval(f"JSON.parse(localStorage.getItem('{KEY}')).levels['moves-1'].program.blocks.blocks[0].next.block.inputs.AMOUNT")
    check("the block has 450", "450" in json.dumps(kept), json.dumps(kept))


def run(page):
    phone(page, 390, 640)  # At 844 the robot, Run and all of the blocks are in the window at once.
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'end', behavior: 'instant' })")
    page.wait(0.4)
    check("beside the blocks the 3D view is not all in the window", not in_window(page, T("mat-3d")))
    tap(page, T("learn-run"))
    page.wait(0.5)
    shot(page, "running")
    check("Run brings the robot into the window", in_window(page, T("mat-3d")) and in_window(page, T("learn-run")),
          places(page, "mat-3d", "learn-run"))
    page.until(f"!!{T('learn-result')}", 120)
    page.wait(1.0)
    shot(page, "passed")
    check("a pass: its result, its button to the next level and the robot are in the window",
          page.eval(f"{T('learn-result')}.dataset.result") == "pass" and in_window(page, T("learn-next"))
          and in_window(page, T("learn-result")) and in_window(page, T("mat-3d")),
          places(page, "learn-result", "learn-next", "mat-3d"))
    tap(page, T("learn-next"))
    page.until("location.pathname.endsWith('/moves-2')", 30)
    page.wait(0.6)
    check("the next level starts at its top", page.eval("scrollY") < 3, page.eval("scrollY"))


def failed(page):
    open_level(page, 200)
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'end', behavior: 'instant' })")
    page.wait(0.4)
    tap(page, T("learn-run"))
    page.until(f"!!{T('learn-result')}", 120)
    page.wait(1.5)
    shot(page, "not-passed")
    check("a run that does not pass: Try again, the robot and Run are in the window",
          in_window(page, T("learn-banner")) and in_window(page, T("mat-3d")) and in_window(page, T("learn-run")),
          places(page, "learn-banner", "mat-3d", "learn-run"))
    # The next try, from where the page stands. Where Run is in the window, not scrollY: the last
    # run's result, above the window, goes and comes back.
    at = places(page, "learn-run", "mat-3d")
    tap(page, T("learn-run"))
    page.until(f"!{T('learn-result')}", 30)
    page.wait(0.3)
    started = places(page, "learn-run", "mat-3d")
    page.until(f"!!{T('learn-result')}", 120)
    page.wait(1.5)
    ended = places(page, "learn-run", "mat-3d")
    still = all(abs(now["learn-run"][1] - at["learn-run"][1]) <= 1 for now in (started, ended))
    check("the next try, the robot in the window: Run stays under the finger, to the end", still, [at, started, ended])


# A level's parts from the top of the page to its end, on a phone.
COLUMN = ["learn-goal", "mat-3d", "learn-run", "learn-robot-to-start", "learn-workspace", "block-words",
          "learn-python", "learn-real-robot", "learn-start-over", "learn-camera-whole", "learn-ruler",
          "learn-again", "learn-step-by-step", "learn-speed-1", "learn-hint-button", "learn-watch-open",
          "learn-real-mat", "ask-ai-open", "learn-remix"]
WIDER = """(() => { const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page');
  for (const e of document.querySelectorAll('.learn-level button, .learn-level a, .learn-level summary, .learn-level p, .learn-level div')) {
    if (e.closest('.injectionDiv, .mat-view-3d, .visually-hidden') || !e.checkVisibility()) continue;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(e.dataset.testid || e.className || e.tagName);
    if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(s.overflowX)) out.push('scrolls sideways: ' + e.className);
  } return out; })()"""


def in_order(page, ids):
    """Which of these are missing, or before the one listed above them: in the page (the Tab key's
    and a screen reader's order) or on the screen (lower, or on the same line and further right)."""
    return page.eval(f"""(() => {{ const out = []; let was = null;
      for (const id of {json.dumps(ids)}) {{ const e = document.querySelector(`[data-testid="${{id}}"]`);
        if (!e || !e.checkVisibility()) {{ out.push('missing ' + id); continue; }}
        const r = e.getBoundingClientRect();
        if (was) {{ const b = was.getBoundingClientRect();
          if (!(was.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)) out.push(id + ' in the page');
          if (!(r.top >= b.bottom - 1 || (r.left >= b.right - 1 && r.bottom > b.top))) out.push(id + ' on the screen'); }}
        was = e; }}
      return out; }})()""")


def column(page):
    for width, height in ((360, 740), (390, 844)):
        phone(page, width, height)
        open_level(page, 200)
        page.wait(0.5)
        shot(page, f"column-{width}")
        name = f"one column, {width} px"
        check(f"{name}: the goal, the robot, Run, the blocks, then everything else", in_order(page, COLUMN) == [], in_order(page, COLUMN))
        check(f"{name}: nothing is wider than the phone or scrolls sideways", page.eval(WIDER) == [], page.eval(WIDER))
        first = [i for i in ("learn-goal", "mat-3d", "learn-run", "learn-robot-to-start") if not in_window(page, T(i))]
        seen = page.eval(f"innerHeight - {T('learn-workspace')}.getBoundingClientRect().top")
        check(f"{name}: the goal, the robot, Run and the first blocks need no scrolling", not first and seen >= 120, [first, seen])
        cut = page.eval("[...document.querySelectorAll('.learn-under button, .learn-stage button')].filter(e => e.checkVisibility() && !e.closest('.mat-view-3d') && (!(e.textContent.trim() || e.getAttribute('aria-label')) || e.scrollWidth > e.clientWidth + 1)).map(e => e.dataset.testid)")
        check(f"{name}: every button shows its whole name", cut == [], cut)
    loading(page)
    # The view's buttons are under the blocks now: a press on one brings the robot back.
    page.eval(f"{T('learn-camera-above')}.scrollIntoView({{ block: 'end', behavior: 'instant' }})")
    page.wait(0.4)
    check("beside the view's buttons the robot is out of the window", not in_window(page, T("mat-3d")))
    tap(page, T("learn-camera-above"))
    page.wait(0.6)
    check("a view chosen there brings the robot into the window",
          in_window(page, T("mat-3d")) and page.eval(f"{T('learn-camera-above')}.getAttribute('aria-pressed')") == "true", places(page, "mat-3d"))
    watch(page)
    turned(page)


def loading(page):
    """Run is right under the robot: it stays where it is while the robot is still on its way."""
    note = """(() => { window.__run = []; const look = () => {
      const run = document.querySelector('[data-testid=learn-run]');
      if (run && document.querySelector(".learn-body[data-columns='1']") && !document.documentElement.hasAttribute('data-words-wait'))
        window.__run.push([!!document.querySelector('.learn-stage > .learn-loading'), Math.round(run.getBoundingClientRect().top)]);
      requestAnimationFrame(look); }; look(); })()"""
    kept = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": note})
    page.go(BASE + "/learn/moves-1")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", 120)
    page.wait(0.5)
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": kept["identifier"]})
    before, after = (page.eval(f"[...new Set(window.__run.filter(r => r[0] === {k}).map(r => r[1]))]") for k in ("true", "false"))
    check("Run does not move when the robot has loaded", before and after and max(before + after) - min(before + after) <= 2, [before, after])


def watch(page):
    tap(page, T("learn-run"))
    page.until(f"!!{T('learn-result')}", 120)
    page.until(f"!!{T('learn-watch')}", 30)
    page.wait(1.5)
    shot(page, "watch-under-run")
    now = places(page, "learn-run", "learn-result", "learn-watch", "learn-workspace")
    under = ["mat-3d", "learn-run", "learn-result", "learn-watch", "learn-workspace"]
    check("a run that does not pass says why under Run, then opens Watch how to pass, before the blocks", in_order(page, under) == [], now)
    check("the picture there is in the window", in_window(page, "document.querySelector('.learn-watch-view')"), now)
    tap(page, T("learn-watch-close"))
    check("put away, its button is with the help below the blocks", in_order(page, COLUMN) == [], in_order(page, COLUMN))
    page.eval(f"{T('learn-watch-open')}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.4)
    at = places(page, "learn-watch-open")["learn-watch-open"]
    tap(page, T("learn-watch-open"))
    page.until(f"!!{T('learn-watch')}", 10)
    page.wait(0.5)
    box = places(page, "learn-watch")["learn-watch"]
    check("its button opens it where the button was", abs(box[1] - at[1]) <= 2, [at, box])
    check("in its button's place, not beside it", page.eval(f"!{T('learn-watch-open')}"))
    # Step by step, from below the blocks: the steps are under the robot.
    page.until(f"!{T('learn-step-by-step')}.disabled", 30)
    page.eval(f"{T('learn-step-by-step')}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    tap(page, T("learn-step-by-step"))
    page.until("!!document.querySelector('.learn-stepbar')", 60)
    page.wait(1.0)
    shot(page, "steps")
    check("Step by step brings the robot and the steps into the window",
          in_window(page, T("mat-3d")) and in_window(page, "document.querySelector('.learn-stepbar .learn-step-now')"), places(page, "mat-3d"))


def turned(page):
    """A tablet turned on its side: the wide layout, with the same robot and blocks."""
    page.eval(f"{T('learn-workspace')}.dataset.kept = 'yes'; document.querySelector('.learn-stage .mat-3d-canvas').dataset.kept = 'yes'")
    phone(page, 1180, 820)
    page.wait(1.0)
    shot(page, "turned")
    check("turned to a wide window: the wide level, with the same robot and blocks",
          page.eval(f"!{T('learn-under')} && !!document.querySelector('.learn-brief .learn-hints') && !!document.querySelector('.learn-stage .learn-cameras')"
                    f" && {T('learn-workspace')}.dataset.kept === 'yes' && document.querySelector('.learn-stage .mat-3d-canvas').dataset.kept === 'yes'"))


def recording(page):
    page.go(BASE + "/learn/controller-1")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", 120)
    page.wait(0.5)
    ids = ["learn-goal", "mat-3d", "learn-run", "learn-tape", "learn-workspace", "learn-python"]
    check("a controller level: the driver's recording is right under the robot it drives", in_order(page, ids) == [], in_order(page, ids))
    check("and nothing there scrolls sideways", page.eval(WIDER) == [], page.eval(WIDER))
    shot(page, "recording")


def learning(page):
    phone(page, 360, 740)
    open_level(page)
    check("one learner: no name beside the level's number", not page.eval(f"!!{T('learn-who')}"))
    # The longest name there may be, on the narrowest phone, then a short one and one with none.
    for name, shown in (("Maximiliana-Alexandra Montgomery-Fitzgerald"[:40], None), ("Ana", "Ana"), ("", "ผู้เรียนคนที่ 2")):
        learners = {"list": [{"id": "first", "name": "Ben"}, {"id": "second1", "name": name}], "current": "second1"}
        page.eval(f"localStorage.setItem('matpilot.learn.learners.v1', {json.dumps(json.dumps(learners))})")
        page.go(BASE + "/learn/moves-1")
        page.until(f"!!{T('learn-who')} && !document.documentElement.hasAttribute('data-words-wait')", 30)
        page.wait(0.5)
        who, title = page.rect(T("learn-who")), page.rect("document.querySelector('#learn-title .learn-number')")
        said = page.eval(f"{T('learn-who')}.querySelector('.learn-who-name').textContent")
        check(f"two learners: who is learning is beside the number ({said})",
              said == (shown or name) and page.eval(f"{T('learn-who')}.title") == f"กำลังเรียน: {said}"
              and who[0] > title[0] + title[2] and who[1] < title[1] + title[3] and title[1] < who[1] + who[3]
              and page.eval(WIDER) == [], [said, who, title, page.eval(WIDER)])
        shot(page, f"learning-{'none' if not name else name[:3]}")


def wide(page):
    phone(page, 1180, 820)
    open_level(page, 450)
    check("on a wide touch screen the 3D view keeps every swipe",
          page.eval("getComputedStyle(document.querySelector('.learn-stage .mat-3d-canvas')).touchAction") == "none")
    top = page.eval("document.querySelector('.learn-brief').scrollTop")
    tap(page, T("learn-run"))
    page.until(f"!!{T('learn-result')}", 120)
    page.wait(1.0)
    check("on a wide window nothing scrolls by itself",
          page.eval("scrollY") == 0 and page.eval("document.querySelector('.learn-brief').scrollTop") == top)
    shot(page, "wide")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9394"))
    profile = tempfile.mkdtemp(prefix="learn-phone-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                                "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        errors = []
        for part in (menu, parents, taps, learn_map, level, failed, column, recording, learning, wide):
            # A fresh tab for each: after long touches headless Chromium sometimes drops the next.
            phone(page)
            try:
                part(page)
            except (TimeoutError, RuntimeError) as error:
                shot(page, f"{part.__name__}-stopped")
                check(f"{part.__name__} went to its end", False, str(error)[:300])
            errors += page.errors()
            page = dp.new_page(port)
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in bad:
        print("  FAILED:", name, detail)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
