#!/usr/bin/env python3
"""End-to-end check of "My real robot has one colour sensor" (src/lib/learn/real-robot.ts; the
maintainer's ask of 2026-12-28), in headless Chromium, in English and Thai, in a wide window and on
a phone: the choice beside the building guide, on the map and on a level; what to build; the levels
that need two, marked on the map and told on their pages; and the robot the Blocks page gets, which
has the left sensor only, so a block on port C is marked there. With two, nothing differs.

Usage: learn_colour_sensors.py http://127.0.0.1:3399 [OUT_DIR]   (CHROME names the browser; E2E_PORT)
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
OUT = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("E2E_SHOTS")
T = dp.by_testid
KEY = "matpilot.learn.colourSensors.v1"
results = []

SAYS = {
    "en": {"build": "page 24", "both": "needs two colour sensors", "right": "choose port D", "mark": "2 sensors"},
    "th": {"build": "หน้า 24", "both": "ต้องใช้เซนเซอร์สี 2 ตัว", "right": "เลือกพอร์ต D", "mark": "เซนเซอร์ 2 ตัว"},
}
# Levels whose own answer looks with both sensors, and with the right one only (cards.test.ts).
BOTH, RIGHT, LEFT = "lines-1", "sensors-9", "moves-1"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def picture(page, name):
    if not OUT:
        return
    os.makedirs(OUT, exist_ok=True)
    data = page.send("Page.captureScreenshot", {"format": "png"})["data"]
    with open(os.path.join(OUT, f"{name}.png"), "wb") as file:
        file.write(base64.b64decode(data))


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText ?? ''")


def marks(page):
    return page.eval("[...document.querySelectorAll('.learn-thumb-sensors')].map((el) => el.innerText)")


def level_ids(page):
    """The address of each level whose tile carries the mark."""
    return page.eval("[...document.querySelectorAll('.learn-thumb-sensors')].map((el) => el.closest('a').getAttribute('href'))")


def sideways(page):
    return page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def open_level(page, level):
    page.go(f"{BASE}/learn/{level}")
    page.until(f"!!{T('learn-real-mat')} && {T('learn-real-robot')} && !{T('learn-real-robot')}.disabled", timeout=120)
    page.eval(f"{T('learn-real-mat')}.open = true")
    page.eval(f"{T('learn-sensors')}?.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)


def view(page, language, width, height):
    name, says = f"{language} {width}", SAYS[language]
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    page.eval("localStorage.setItem('matpilot.blockHelp.touchHint.v1', '1')")

    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-sensors')}", timeout=60)
    page.wait(0.5)
    check(f"{name}: the map asks once, beside the building guide",
          page.eval(f"document.querySelectorAll('[data-testid=learn-sensors]').length === 1 && !!{T('learn-sensors')}.parentElement.querySelector('[data-testid=learn-building-guide]')"))
    check(f"{name}: two is what it says until one is chosen, and no level is marked",
          page.eval(f"{T('learn-sensors-2')}.checked && !{T('learn-sensors-1')}.checked && !{T('learn-sensors-build')}") and marks(page) == [])
    tall = page.eval("[...document.querySelectorAll('.learn-sensors label')].map((el) => el.getBoundingClientRect().height)")
    check(f"{name}: each answer is tall enough for a finger", len(tall) == 2 and min(tall) >= 44, tall)
    page.eval(f"{T('learn-sensors')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(f"{T('learn-sensors-1')}.closest('label')")
    page.until(f"!!{T('learn-sensors-build')}", timeout=10)
    check(f"{name}: with one, it says which sensor to put on, and where", says["build"] in text(page, "learn-sensors-build")
          and "D" in text(page, "learn-sensors-build"), text(page, "learn-sensors-build"))
    check(f"{name}: the 16 levels that need two are marked", marks(page) == [says["mark"]] * 16, marks(page))
    check(f"{name}: ... unit 4's first among them, and no level that needs the left one only",
          f"/learn/{BOTH}" in level_ids(page) and f"/learn/{LEFT}" not in level_ids(page) and f"/learn/{RIGHT}" not in level_ids(page),
          level_ids(page))
    check(f"{name}: the choice is kept", page.eval(f"localStorage.getItem('{KEY}')") == "1")
    check(f"{name}: nothing sticks out of the page", sideways(page) <= 0, sideways(page))
    picture(page, f"{language}-{width}-map")
    page.eval(f"document.querySelector('a[href=\"/learn/{BOTH}\"]').scrollIntoView({{ block: 'center' }})")
    page.wait(1.2)
    picture(page, f"{language}-{width}-marks")

    open_level(page, BOTH)
    check(f"{name}: a level that needs two says so, and that the screen has it",
          page.eval(f"{T('learn-sensors-need')}?.dataset.need") == "both" and says["both"] in text(page, "learn-sensors-need"),
          text(page, "learn-sensors-need"))
    picture(page, f"{language}-{width}-both")
    open_level(page, RIGHT)
    check(f"{name}: a level whose answer looks with the right one says to choose D",
          page.eval(f"{T('learn-sensors-need')}?.dataset.need") == "right" and says["right"] in text(page, "learn-sensors-need"),
          text(page, "learn-sensors-need"))
    check(f"{name}: a level's page does not stick out either", sideways(page) <= 0, sideways(page))
    open_level(page, LEFT)
    check(f"{name}: a level that needs no more than the left one has nothing to say",
          page.eval(f"{T('learn-sensors-1')}.checked && !{T('learn-sensors-need')}"))


def hand_over(page, level):
    """The level's program on the Blocks page: the robot's name, its colour ports and the marked ones."""
    open_level(page, level)
    page.click(T("learn-real-robot"))
    page.until("location.pathname === '/blocks'", timeout=60)
    page.until(f"!!{T('blocks-from-learn')} || !!{T('robot-ports')}", timeout=120)
    page.wait(1.5)
    return page.eval("""(() => { const kept = JSON.parse(localStorage.getItem('matpilot.blocks.fromLearn.v1') ?? 'null');
      return kept && JSON.parse(kept.text).robot; })()""")


def on_the_blocks_page(page):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False})
    for count in (1, 2):
        page.go(f"{BASE}/learn")
        page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.locale.v1', 'en'); {f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(str(1))})' if count == 1 else ''}")
        robot = hand_over(page, BOTH)
        colour = sorted(sensor["port"] for sensor in (robot or {}).get("sensors", []) if sensor["type"] == "color")
        check(f"with {count}: the Blocks page gets a robot with colour sensors on {'D' if count == 1 else 'C and D'}",
              colour == (["D"] if count == 1 else ["C", "D"]), json.dumps(robot)[:300])
        check(f"with {count}: ... under a name that says so" if count == 1 else "with 2: ... the course's robot, by its name",
              (robot or {}).get("name") == ("Claw bot, one colour sensor" if count == 1 else "Claw bot"), (robot or {}).get("name"))
        picture(page, f"blocks-{count}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9364"))
    profile = tempfile.mkdtemp(prefix="colour-sensors-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for language, width, height in (("en", 1280, 800), ("th", 390, 844), ("th", 1280, 800), ("en", 390, 844)):
            view(page, language, width, height)
        on_the_blocks_page(page)
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    passed = sum(ok for _, ok, _ in results)
    print(f"\n{passed} of {len(results)} passed")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
