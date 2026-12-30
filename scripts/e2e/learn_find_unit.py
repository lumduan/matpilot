#!/usr/bin/env python3
"""End-to-end check of the quick way to a unit on the Learn map (2026-12-30), on the built site, in
headless Chromium:

- on a wide window a column of the units' little pictures stands beside the map, over none of it; a
  press on one brings its heading into the window, and that one is marked, also after scrolling;
- on a phone, a tablet and a low window one round button is there instead; it opens every unit and
  project with its picture and name, a press closes that and goes there, and Back comes back;
- the ring round a unit says how much of it is passed;
- nothing scrolls sideways, in both languages.

Usage: learn_find_unit.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-find-unit-shots-")
T = dp.by_testid
UNITS = 18
# All of unit 1, five of unit 2's eleven levels.
PLAYED = {
    "levels": {
        **{f"moves-{n}": {"passed": True, "stars": 3, "blocks": 1} for n in range(1, 12)},
        **{f"loops-{n}": {"passed": True, "stars": 2, "blocks": 3} for n in range(1, 6)},
    },
    "last": "loops-5",
}
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def shown(page, element):
    return page.eval(f"!!{element} && getComputedStyle({element}).display !== 'none'")


def top_of(page, heading):
    return page.eval(f"document.getElementById('{heading}').getBoundingClientRect().top")


def sideways(page):
    return page.eval("document.documentElement.scrollWidth - innerWidth")


def open_map(page, width, height, language, scheme="light"):
    touch = width < 1000
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch})
    page.send("Emulation.setEmulatedMedia",
              {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(PLAYED))})")
    page.go(f"{BASE}/learn")
    page.until("!document.documentElement.hasAttribute('data-words-wait') && "
               f"{T('learn-count')}?.textContent.includes('16')", timeout=60)


def arrived(page, heading, height):
    """The heading is in the window's upper half: waited for, since the pictures above it load."""
    page.until(f"(() => {{ const top = document.getElementById('{heading}').getBoundingClientRect().top;"
               f" return top >= 0 && top < {height / 2}; }})()", timeout=10)


def wide(page, language, scheme):
    name = f"1280 {language} {scheme}"
    open_map(page, 1280, 720, language, scheme)
    rail = T("unit-rail")
    check(f"{name}: the column of units is there, the button is not",
          shown(page, rail) and not shown(page, T("unit-finder")))
    room = page.eval(f"""(() => {{
      const rail = {rail}.getBoundingClientRect();
      const map = document.querySelector('.learn-map-body .learn-unit-row').getBoundingClientRect();
      return [{rail}.querySelectorAll('a').length, rail.left >= 0 && rail.right <= map.left,
        rail.top >= 0 && rail.bottom <= innerHeight, {rail}.scrollHeight <= {rail}.clientHeight + 1];
    }})()""")
    check(f"{name}: all {UNITS} units stand beside the map, over none of it, in the window",
          room == [UNITS, True, True, True], str(room))
    share = page.eval(f"""['moves', 'loops', 'lines'].map((id) => {{
      const ring = document.querySelector(`[data-testid=rail-${{id}}] .unit-find-ring`);
      return [ring.dataset.passed, Math.round(parseFloat(ring.style.getPropertyValue('--share')))];
    }})""")
    check(f"{name}: the rings say what is passed", share == [["all", 100], ["some", 45], ["none", 0]], str(share))
    page.click(T("rail-lines"))
    arrived(page, "unit-lines", 720)
    page.until(f"{T('rail-lines')}.getAttribute('aria-current') === 'location'", timeout=5)
    shot(page, f"wide-{language}-{scheme}")
    check(f"{name}: a press goes to unit 4 and marks it alone",
          page.eval(f"{rail}.querySelectorAll('[aria-current]').length") == 1)
    page.eval("document.getElementById('unit-team').scrollIntoView()")
    page.until(f"{T('rail-team')}.getAttribute('aria-current') === 'location'", timeout=5)
    check(f"{name}: scrolling marks the unit that is read", True)
    page.click(T("unit-rail-all"))
    page.until("!!document.querySelector('[data-testid=unit-finder-all][open]')", timeout=5)
    page.eval(f"{T('find-lane-keeping')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(T("find-lane-keeping"))
    arrived(page, "project-lane-keeping", 720)
    check(f"{name}: the button under the column goes to a project", True)
    check(f"{name}: nothing scrolls sideways", sideways(page) <= 0)


def small(page, width, height, language, scheme="light"):
    name = f"{width}x{height} {language}"
    open_map(page, width, height, language, scheme)
    button = T("unit-finder")
    check(f"{name}: the button is there, the column is not",
          shown(page, button) and not shown(page, T("unit-rail")))
    box = page.rect(button)
    check(f"{name}: the button is a finger's size and in the window",
          box[2] >= 44 and box[3] >= 44 and box[0] >= 0 and box[0] + box[2] <= width and box[1] + box[3] <= height,
          str(box))
    page.click(button)
    page.until("!!document.querySelector('[data-testid=unit-finder-all][open]')", timeout=5)
    page.wait(0.3)
    shot(page, f"all-{width}-{language}")
    grid = page.eval("""(() => { const all = [...document.querySelectorAll('.unit-finder-grid a')];
      const dialog = document.querySelector('[data-testid=unit-finder-all]');
      return [all.length, all.every((a) => a.querySelector('.unit-picture svg') && a.textContent.trim()),
        all.every((a) => a.getBoundingClientRect().height >= 44), dialog.scrollWidth <= dialog.clientWidth]; })()""")
    projects = page.eval("document.querySelectorAll('.learn-project-row').length")
    check(f"{name}: every unit and project is in it, with its picture, name and a finger's room",
          grid == [UNITS + projects, True, True, True], str(grid))
    # On a low screen it is further down in the window that opened.
    page.eval(f"{T('find-where')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(T("find-where"))
    arrived(page, "unit-where", height)
    check(f"{name}: a press closes it and goes to unit 17",
          not page.eval("!!document.querySelector('dialog[open]')"))
    page.until(f"{button}.textContent.includes('17')", timeout=5)
    shot(page, f"there-{width}-{language}")
    check(f"{name}: the button shows where one is", True)
    page.eval("history.back()")
    page.until("scrollY < 100", timeout=5)
    check(f"{name}: Back comes back to the top", True)
    check(f"{name}: nothing scrolls sideways", sideways(page) <= 0)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="learn-find-unit-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        wide(page, "en", "light")
        wide(page, "th", "dark")
        small(page, 390, 844, "th")
        small(page, 360, 640, "en", "dark")
        small(page, 768, 1024, "th")
        small(page, 1280, 580, "en")
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
