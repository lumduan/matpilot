#!/usr/bin/env python3
"""End-to-end check of a first mat on the Mats page (ADR 0016, amendment "fewer steps to a first
path", 2026-12-28), on the built site, in headless Chromium:

- adding a picture: "Where does it lie?" starts at the floor and the mat has no walls; a press on the
  table gives it walls;
- the robot open on the Robots page stands on it, in the middle;
- the tools are first on the Mat tab, so Area is in view on a low window; it draws one rectangle, the
  robot goes and stands in that start area, and the hand is Move's again: the next drag moves the robot;
- the Path tab shows all of the mat under its bar, and a mat somebody zoomed stays as they left it;
- the robot's round handle has a turning arrow each side, and a drag on it turns the robot;
- on the Thai page the list of moves has the blocks' language button beside it;
- Send to Blocks opens the Blocks page, which offers the path.

On a computer and on a phone, in English and Thai.

Usage: mats_first.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
from PIL import Image, ImageDraw  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="mats-first-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def mouse(page, kind, x, y):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                           "buttons": 0 if kind == "mouseReleased" else 1, "clickCount": 1})


def drag(page, start, end):
    mouse(page, "mousePressed", *start)
    for k in range(1, 9):
        mouse(page, "mouseMoved", start[0] + (end[0] - start[0]) * k / 8, start[1] + (end[1] - start[1]) * k / 8)
    mouse(page, "mouseReleased", *end)
    page.wait(0.4)


def tap(page, testid):
    """A click where the button is, after scrolling it into the window."""
    page.until(f"!!{T(testid)}", timeout=30)
    page.eval(f"{T(testid)}.scrollIntoView({{block: 'center'}})")
    page.wait(0.2)
    page.click(T(testid))
    page.wait(0.3)


def place(page, x, y):
    """Where a point of the mat (MAT frame, mm) is in the window."""
    return page.eval(f"""(() => {{ const g = document.querySelector('.mat-robot'), m = g.getScreenCTM();
      return [m.a * {x} + m.e, m.d * ({HEIGHT} - {y}) + m.f]; }})()""")


WIDTH, HEIGHT = 1200, 800


def picture(path):
    image = Image.new("RGB", (1200, 800), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle([6, 6, 1193, 793], outline="black", width=8)
    draw.line([300, 100, 300, 700], fill="black", width=20)
    image.save(path)


def add_mat(page, name, path, table):
    page.set_file("mat-add-input", path)
    page.until(f"!!{T('add-mat-width')}", timeout=30)
    check(f"{name}: a picture starts on the floor", page.eval(f"{T('add-mat-floor')}.checked"))
    page.set_value("add-mat-width", "1200")
    if table:
        page.eval(f"{T('add-mat-table')}.click()")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, f"add-{name.replace(' ', '-')}.png"))
    tap(page, "add-mat-save")
    page.until("!document.querySelector('dialog[open]')", timeout=60)
    page.wait(0.8)
    tap(page, "mats-tab-mat")
    check(f"{name}: {'with' if table else 'without'} walls, as chosen", page.eval(f"{T('mat-walls')}.checked") is table)


def whole(page):
    """All of the mat is inside its view."""
    return page.eval(f"""(() => {{ const m = document.querySelector('.mat-robot').getScreenCTM(), v = {T('mat-view')}.getBoundingClientRect();
      const x = [m.e, m.a * {WIDTH} + m.e], y = [m.f, m.d * {HEIGHT} + m.f];
      return {{ ok: x[0] >= v.left - 1 && x[1] <= v.right + 1 && y[0] >= v.top - 1 && y[1] <= v.bottom + 1, x, y, view: [v.left, v.top, v.right, v.bottom] }}; }})()""")


def robot_at(page):
    return page.eval("(() => { const e = document.querySelector('.mat-robot-pivot'); return [+e.getAttribute('cx'), +e.getAttribute('cy')]; })()")


def heading(page):
    return page.eval("document.querySelector('.mat-robot-heading').outerHTML")


def first_path(page, name, wide):
    # On a phone the panel is under the mat, and the page scrolls between them.
    show = lambda: (page.eval(f"{T('mat-view')}.scrollIntoView({{block: 'start'}})"), page.wait(0.3))
    page.wait(0.5)
    check(f"{name}: the robot open on the Robots page stands on it", page.eval("!!document.querySelector('.mat-robot')"))
    if wide:
        page.eval("document.querySelector('.mats-side')?.scrollTo(0, 0)")
        box = page.rect(T("mat-tool-area"))
        check(f"{name}: Area is in view without scrolling, on a low window too", box[1] >= 0 and box[1] + box[3] <= 720, box)
    tap(page, "mat-tool-area")
    show()
    drag(page, place(page, 100, 700), place(page, 420, 380))
    check(f"{name}: one rectangle drawn, and the hand is Move's again",
          page.eval(f"{T('mat-areas')}.children.length") == 1 and page.eval(f"{T('mat-tool-move')}.getAttribute('aria-pressed')") == "true")
    before = robot_at(page)
    inside = page.eval(f"[...{T('mat-checks')}.children].map(e => e.dataset.ok)")
    check(f"{name}: and the robot stands in its start area", 100 < before[0] < 420 and inside[1] == "true", (before, inside))
    show()
    at = place(page, before[0], HEIGHT - before[1])
    drag(page, at, (at[0] + 60, at[1] + 20))
    after = robot_at(page)
    check(f"{name}: the next drag moves the robot", abs(after[0] - before[0]) > 20 and page.eval(f"{T('mat-areas')}.children.length") == 1, (before, after))
    show()
    handle = page.rect(T("mat-robot-handle"))
    middle = (handle[0] + handle[2] / 2, handle[1] + handle[3] / 2)
    arrow = page.rect("document.querySelector('.mat-robot-turn')")
    check(f"{name}: a turning arrow each side of the round handle", arrow[0] < handle[0] + handle[2] and arrow[1] < handle[1] - 6
          and arrow[1] + arrow[3] > handle[1] + handle[3] + 6, (handle, arrow))
    was = heading(page)
    drag(page, middle, (middle[0] + 30, middle[1] + 50))
    check(f"{name}: and turns the robot", heading(page) != was)
    page.shot().save(os.path.join(SHOTS, f"mat-{name.replace(' ', '-')}.png"))

    tap(page, "mats-tab-path")
    page.wait(0.6)
    seen = whole(page)
    check(f"{name}: the Path tab shows all of the mat", seen["ok"], seen)
    show()
    for x, y in ((700, 500), (900, 250)):
        at = place(page, x, y)
        mouse(page, "mousePressed", *at)
        mouse(page, "mouseReleased", *at)
        page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, f"path-{name.replace(' ', '-')}.png"))
    in_english = "drive" in page.eval(f"{T('path-items')}.innerText")
    if name.startswith("th"):
        tap(page, "block-words")
        said = page.eval(f"{T('path-items')}.innerText")
        check(f"{name}: the moves in English like the blocks, and in Thai after a press beside them", in_english and "drive" not in said, said[:80])
        tap(page, "block-words")
    else:
        check(f"{name}: the moves in English, with nothing to translate", in_english and not page.eval(f"!!{T('block-words')}"))
    if wide:
        tap(page, "mats-tab-mat")
        check(f"{name}: and the Mat tab too", whole(page)["ok"])
        page.eval("document.querySelector('.mat-zoom button').click()")
        page.wait(0.3)
        zoomed = page.eval("document.querySelector('.mat-robot').getScreenCTM().a")
        tap(page, "mats-tab-path")
        page.wait(0.5)
        check(f"{name}: a mat somebody zoomed stays zoomed", abs(page.eval("document.querySelector('.mat-robot').getScreenCTM().a") - zoomed) < 1e-6)
        tap(page, "mat-fit")
        check(f"{name}: until Fit", whole(page)["ok"])
    tap(page, "path-send")
    page.until("location.pathname.startsWith('/blocks')", timeout=30)
    page.until(f"!!{T('incoming-blocks')}", timeout=60)
    said = page.eval(f"{T('incoming-blocks')}.innerText")
    check(f"{name}: Send to Blocks opens the Blocks page, which offers the path in the page's language",
          page.eval(f"!!{T('incoming-add')}") and ("การเดิน และการเลี้ยว" if name.startswith("th") else "moves and turns") in said, said[:120])
    page.wait(0.8)
    page.shot().save(os.path.join(SHOTS, f"blocks-{name.replace(' ', '-')}.png"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9385"))
    profile = tempfile.mkdtemp(prefix="mats-first-e2e-")
    mat = os.path.join(profile, "my-mat.png")
    picture(mat)
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}/chrome",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for locale, width, height, table in (("en", 1280, 800, False), ("th", 1366, 768, True), ("en", 390, 844, True), ("th", 390, 844, False)):
            name = f"{locale} {width}"
            page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
            page.go(f"{BASE}/robot")
            page.eval("localStorage.clear()")
            page.eval("""new Promise(async (done) => { for (const { name } of await indexedDB.databases())
              await new Promise((next) => { const gone = indexedDB.deleteDatabase(name); gone.onsuccess = gone.onerror = gone.onblocked = next; }); done(); })""")
            page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}'); localStorage.setItem('matpilot.robots.v1', {dp.robots_store(dp.ROBOT)})")
            page.go(f"{BASE}/mats")
            page.until(f"!!{T('mats-empty')}", timeout=60)
            add_mat(page, name, mat, table)
            first_path(page, name, width > 700)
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
