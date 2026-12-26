#!/usr/bin/env python3
"""End-to-end check of a child's first minutes on a phone (2026-12-26), on the built site, in
headless Chromium that says it is Chrome on Android, 390x844, touch, in Thai:

- the pages' menu closes when a page is chosen in it, and nothing covers the new page;
- in Learn level 1-1 a swipe up that starts on the 3D view scrolls the page, one that starts
  sideways turns the view, and two fingers zoom it;
- the one-time tip about the blocks waits until the blocks are in the window;
- a tap on a block's number opens a window (src/lib/blocks/value-dialog.ts) with the old number
  selected, the numbers' keyboard, Thai words and a finger's sizes, so 450 typed is 450;
- Run pressed beside the blocks brings the robot into the window, and a pass its result, with the
  button to the next level (src/lib/learn/in-view.ts); a run that does not pass, the robot;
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


def level(page):
    open_level(page)
    page.wait(3.5)  # The tip came 1.5 s after the editor started.
    check("the tip waits while no block is in the window", not page.eval("!!document.querySelector('[data-testid=block-help-hint]')"))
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
    page.until("!!document.querySelector('[data-testid=block-help-hint]')", 10)
    check("the tip comes once the blocks are in the window", True)
    shot(page, "tip")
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
        for part in (menu, level, failed, wide):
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
