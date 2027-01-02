#!/usr/bin/env python3
"""End-to-end check of Learn for a child without a robot (ADR 0031, D17), on the built site, in headless
Chromium:

- a level for the real robot has a button to the next one from the start: level 1-9 to 1-10, unit 0 to 1-1,
  a project's to its page; on a phone it is under the steps, with nothing over it;
- opened and left, Carry on goes to the next level, not back to it;
- with every level on the screen passed, the unit's certificate is there, with those levels only; with the
  real run passed too, it is on it; without one of the others there is none;
- its steps ticked, the level passes as before, and the button for no robot is gone.

Usage: learn_no_robot.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-no-robot-shots-")
T = dp.by_testid
PROGRESS = "matpilot.learn.progress.v1"
SKIP = T("learn-skip-robot")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def fresh(page, width, language, passed=(), last=None):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": 720 if width > 900 else 740, "deviceScaleFactor": 1, "mobile": width < 900})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    progress = {"levels": {each: {"passed": True, "stars": 3, "blocks": 1} for each in passed}, "robotPorts": 2}
    if last:
        progress["last"] = last
    page.eval(f"localStorage.setItem('{PROGRESS}', {json.dumps(json.dumps(progress))})")


def open_map(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-continue')} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)
    page.wait(0.5)


def skips(page, level, to):
    page.go(f"{BASE}/learn/{level}")
    page.until(f"!!{SKIP} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)
    check(f"{level}: no robot, and the way on is {to}", page.eval(f"{SKIP}.getAttribute('href')") == to,
          page.eval(f"{SKIP}.getAttribute('href')"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="learn-no-robot-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        # Level 1-9 is the real robot's; the unit's Bonus levels come after it.
        screen = [f"moves-{at}" for at in range(1, 12) if at != 9]
        before = screen[:8]
        for width, language in ((360, "es"), (390, "th"), (1280, "en")):
            fresh(page, width, language, before)
            skips(page, "moves-9", "/learn/moves-10")
            page.eval(f"{SKIP}.scrollIntoView({{ block: 'center' }})")
            page.wait(0.5)
            box = page.eval(f"(() => {{ const b = {SKIP}.getBoundingClientRect(); return [b.left, b.right, innerWidth, b.height, {SKIP}.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))]; }})()")
            check(f"{width} {language}: it is in the window, with nothing over it", box[0] >= 0 and box[1] <= box[2] and box[4], box)
            page.shot().save(os.path.join(SHOTS, f"guide-{width}-{language}.png"))
        # Its way on is taken; the map then carries on from there, and not from the guide.
        page.click(SKIP)
        page.until("location.pathname === '/learn/moves-10'", timeout=60)
        fresh(page, 1280, "en", before, "moves-9")
        open_map(page)
        check("Carry on goes past a guide that was opened", page.eval(f"{T('learn-continue')}.getAttribute('href')") == "/learn/moves-10",
              page.eval(f"{T('learn-continue')}.getAttribute('href')"))
        fresh(page, 1280, "en", before, "moves-8")
        open_map(page)
        check("but it comes up in its turn", page.eval(f"{T('learn-continue')}.getAttribute('href')") == "/learn/moves-9")

        certificate = T("learn-certificate-moves")
        for passed, levels in ((screen[:-1], 0), (screen, 10), (screen + ["moves-9"], 11)):
            fresh(page, 1280, "en", passed)
            open_map(page)
            if levels == 0:
                check("a level on the screen not passed: no certificate", page.eval(f"!{certificate}"))
                continue
            page.until(f"!!{certificate}")
            page.eval(f"{certificate}.click()")
            page.until(f"!!{T('learn-certificate')}")
            page.wait(0.5)
            shown = page.eval("document.querySelectorAll('.learn-certificate-levels li').length")
            stars = page.eval(f"{T('learn-certificate-stars')}.textContent")
            check(f"{len(passed)} levels passed: the certificate has {levels}", shown == levels and f"{levels * 3}" in stars, f"{shown} {stars}")
            page.shot().save(os.path.join(SHOTS, f"certificate-{levels}.png"))
        fresh(page, 1280, "en", ["build-1"])
        open_map(page)
        check("unit 0 takes all of its own", page.eval(f"!{T('learn-certificate-build')}"))

        skips(page, "build-1", "/learn/moves-1")
        skips(page, "lane-5", "/learn/projects/lane-keeping")
        page.go(f"{BASE}/learn/moves-9")
        page.until(f"!!{T('learn-step-4')}", timeout=60)
        page.eval("document.querySelectorAll('[data-testid^=learn-step-]').forEach((box) => box.click())")
        page.until(f"!!{T('learn-next')}", timeout=20)
        check("its steps ticked, it passes, and the button for no robot has gone", page.eval(f"!{SKIP}"))
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
