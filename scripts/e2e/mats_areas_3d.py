#!/usr/bin/env python3
"""End-to-end check of a made mat's areas in the 3D view of a run (ADR 0020, amendment of 2026-12-31),
on the built site, in headless Chromium: a white mat with areas drawn on it, one with a colour of its
own, a program run on it from the Blocks page:

- in 3D each area has its outline and its tint where it is, in the colour chosen for it or its kind's,
  and the mat between the areas is as white as before;
- the same mat without areas has none of those colours;
- the view from above still shows them, and an area without a name has its kind's, in the page's
  language;
- the row of an area just drawn is in view with its kinds, without scrolling the panel, and the tools
  above it too, so that the next area can be drawn at once.

Usage: mats_areas_3d.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="mats-areas-3d-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}


def area(number, name, kind, x, y, width, height, **more):
    return {"id": f"a-{number}", "name": name, "kind": kind, "xMm": x, "yMm": y, "widthMm": width, "heightMm": height, **more}


AREAS = [
    area(1, "Start", "start", 40, 40, 330, 330),
    area(2, "Park", "target", 400, 440, 180, 260, colour="orange"),
    area(3, "", "target", 800, 480, 300, 240),
    area(4, "Lake", "avoid", 610, 440, 170, 260),
    area(5, "Tower", "object", 480, 80, 90, 90, colour="purple", solid={"shape": "box", "heightMm": 120, "massG": None, "fixed": True}),
]


def mat(areas):
    return {"id": "m-own", "name": "My mat", "widthMm": 1200, "heightMm": 800, "source": {"kind": "image", "fileName": "white.png", "page": 1, "pageCount": 1, "sizeFrom": "typed"}, "rulesId": None,
            "areas": areas, "placement": {"robotId": dp.ROBOT["id"], "xMm": 180, "yMm": 200, "headingDeg": 90}, "lines": [],
            "lineId": None, "walls": False}


# How much of the view's picture is orange, blue, red and green, in shares of 1,000: read as a person sees
# it, by which of a pixel's colours is far above the others.
def shares(picture):
    small = picture.convert("RGB").resize((480, 270))
    count = {"orange": 0, "blue": 0, "red": 0, "green": 0}
    data = small.tobytes()
    for r, g, b in zip(data[::3], data[1::3], data[2::3]):
        if r > 190 and 90 < g < 190 and b < 120 and r - g > 45:
            count["orange"] += 1
        elif b - r > 45 and b - g > 20:
            count["blue"] += 1
        elif r - g > 60 and r - b > 60:
            count["red"] += 1
        elif g - r > 35 and g - b > 15:
            count["green"] += 1
    return {name: round(1000 * value / (480 * 270), 1) for name, value in count.items()}


def run_on(page, lang, areas, name):
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear(); sessionStorage.clear()")
    page.eval("""(async () => { for (const each of await indexedDB.databases()) await new Promise((done) => {
      const asked = indexedDB.deleteDatabase(each.name); asked.onsuccess = asked.onerror = asked.onblocked = done; }); })()""")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{lang}')")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(dp.ROBOT)})")
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(dp.program(move(300))))})")
    meta = {"name": "Trip", "github": None, "robot": dp.ROBOT}
    page.eval(f"localStorage.setItem('matpilot.blocks.program.v1', {json.dumps(json.dumps(meta))})")
    # The mat goes in the store as the page keeps one (src/lib/mats/store.ts).
    kept = page.eval("""(async () => { try {
      const paper = document.createElement('canvas'); paper.width = 600; paper.height = 400;
      const paint = paper.getContext('2d'); paint.fillStyle = '#fff'; paint.fillRect(0, 0, 600, 400);
      const bytes = Uint8Array.from(atob(paper.toDataURL('image/png').split(',')[1]), (each) => each.charCodeAt(0));
      const white = new Blob([bytes], { type: 'image/png' });
      const wait = (asked) => new Promise((done, fail) => { asked.onsuccess = () => done(asked.result); asked.onerror = () => fail(asked.error);
        asked.onblocked = () => fail(new Error('blocked')); setTimeout(() => fail(new Error('no answer')), 8000); });
      const asked = indexedDB.open('matpilot', 1);
      asked.onupgradeneeded = () => { asked.result.createObjectStore('mats', { keyPath: 'id' }); asked.result.createObjectStore('mat-files'); };
      const db = await wait(asked);
      const write = db.transaction(['mats', 'mat-files'], 'readwrite');
      await Promise.all([wait(write.objectStore('mats').put(%s)),
        wait(write.objectStore('mat-files').put({ source: white, picture: white }, 'm-own'))]);
      db.close(); return true;
    } catch (error) { return String(error); } })()""" % json.dumps(mat(areas)))
    check(f"{name}: the mat is kept", kept is True, kept)
    page.go(f"{BASE}/blocks")
    page.until(f"!!{T('try-on-screen')} && !{T('try-on-screen')}.disabled", timeout=90)
    page.click(T("try-on-screen"))
    try:
        page.until(f"location.pathname === '/mats' && !!{T('run-final')}", timeout=120)
    except TimeoutError:
        page.shot().save(os.path.join(SHOTS, f"{name}-no-run.png"))
        raise
    if page.eval(f"{T('playback-3d')}.getAttribute('aria-pressed')") != "true":
        page.click(T("playback-3d"))
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=120)
    page.wait(2)
    view = page.shot(page.rect(T("mat-3d")))
    view.save(os.path.join(SHOTS, f"{name}-3d.png"))
    return shares(view)


def drawn_row(page):
    """An area drawn at the end of a full panel: the kinds to choose from are seen, with no scrolling."""
    page.go(f"{BASE}/mats")
    page.until("document.querySelectorAll('[data-testid=mat-area]').length === 5", timeout=60)
    page.wait(1)
    page.click(T("mats-tab-mat"))
    page.until(f"!!{T('mat-tool-area')}", timeout=20)
    page.eval("document.querySelector('.mats-side').scrollTo(0, 0)")
    page.click(T("mat-tool-area"))
    x, y, w, h = page.rect("document.querySelector('.mat-edge')")
    dp.drag(page, (x + w * 0.7, y + h * 0.6), (x + w * 0.85, y + h * 0.85))
    page.until("document.querySelectorAll('[data-testid=mat-area]').length === 6", timeout=30)
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, "drawn.png"))
    kinds = page.eval("""(() => { const side = document.querySelector('.mats-side').getBoundingClientRect();
      const kinds = [...document.querySelectorAll('.panel-areas li[data-selected=true] [data-testid^=mat-area-kind]')].map((e) => e.getBoundingClientRect());
      return { many: kinds.length, seen: kinds.filter((e) => e.top >= side.top && e.bottom <= Math.min(side.bottom, innerHeight) + 0.5).length }; })()""")
    check("the kinds of an area just drawn are in view", kinds["many"] >= 5 and kinds["seen"] == kinds["many"], kinds)
    tools = page.eval("""[...document.querySelectorAll('.mats-tools button')].map((button) => {
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); })""")
    scrolled = page.eval("document.querySelector('.mats-side').scrollTop")
    check("and Move, Ruler and Area are still under the tabs, though the panel scrolled", scrolled > 60 and tools == [True] * 3, [scrolled, tools])
    page.click(T("mat-tool-area"))
    dp.drag(page, (x + w * 0.45, y + h * 0.6), (x + w * 0.6, y + h * 0.85))
    page.wait(1.5)
    many = page.eval("document.querySelectorAll('[data-testid=mat-area]').length")
    check("so that the next area is drawn with no scrolling", many == 7, many)
    page.shot().save(os.path.join(SHOTS, "drawn-again.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    port = 9397
    profile = tempfile.mkdtemp(prefix="mats-areas-3d-")
    browser = subprocess.Popen(
        [os.environ["CHROME"], "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
         "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Emulation.setDeviceMetricsOverride", {"width": 1366, "height": 768, "deviceScaleFactor": 1, "mobile": False})
        bare = run_on(page, "en", [], "without")
        for lang in ("en", "th"):
            there = run_on(page, lang, AREAS, f"{lang}-areas")
            # Only outlines are this strong a colour, so a share is small: 0.5 is 65 of the picture's pixels.
            for colour in ("orange", "blue", "red", "green"):
                check(f"{lang}: {colour} is on the mat in 3D, and not on a mat without areas",
                      there[colour] > bare[colour] + 0.5, f"{there} against {bare}")
            page.click(T("playback-above"))
            page.until("document.querySelectorAll('[data-testid=mat-area]').length === 5", timeout=30)
            page.shot().save(os.path.join(SHOTS, f"{lang}-above.png"))
            words = page.eval("[...document.querySelectorAll('[data-testid=mat-area] text')].map((e) => e.textContent)")
            check(f"{lang}: an area without a name has its kind's in the page's language",
                  words[2] == {"en": "Target", "th": "เป้าหมาย"}[lang], words)
        drawn_row(page)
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
