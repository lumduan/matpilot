#!/usr/bin/env python3
"""End-to-end check of "It drives the wrong way?" on the Robots page, on the built site in headless
Chromium (no hub: Run waits for one, and the questions do not need it):

- each of the four things a robot can do gives the ports and the motor turned round that explain it,
  and Put it right keeps them;
- "round and round" gives the cables to look at, and asks no second question;
- nothing pressed changes nothing;
- the window fits, in English and Thai, on a computer and on a phone, in light and dark.

Usage: robots_wrong_way.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="robots-wrong-way-shots-")
PORT = 9384
T = dp.by_testid
results = []
# The profile says left A, right B, the left motor turned round.
ROBOT = {**dp.ROBOT, "id": "r-1", "sensors": []}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def tap(page, testid):
    page.eval(f"{T(testid)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.15)
    page.click(T(testid))


def open_dialog(page, locale, width, height, theme="light"):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.eval(f"localStorage.setItem('matpilot.theme.v1', {json.dumps(theme)})")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(ROBOT, open_id='r-1')})")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-tab-motors')}")
    tap(page, "robot-tab-motors")
    page.until(f"!!{T('robot-wrong-way')}")
    tap(page, "robot-wrong-way")
    page.until(f"!!{T('wrong-way')}")
    page.wait(0.3)


def drive(page):
    kept = page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0].drive")
    return [kept["left"], kept["right"], kept["mirrored"]]


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="robots-wrong-way-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        for went, turned, want in (("forward", "right", ["A", "B", "left"]),
                                   ("backward", "right", ["B", "A", "left"]),
                                   ("backward", "left", ["A", "B", "right"]),
                                   ("forward", "left", ["B", "A", "right"])):
            open_dialog(page, "en", 1280, 800)
            tap(page, f"way-went-{went}")
            check(f"{went}: one answer is not enough", not page.eval(f"!!{T('way-apply')}"))
            tap(page, f"way-turned-{turned}")
            same = want == drive(page)
            check(f"{went}, {turned}: {'nothing' if same else 'something'} to put right",
                  page.eval(f"!!{T('way-apply')}") != same, page.eval(f"{T('way-result')}.innerText"))
            check(f"{went}, {turned}: nothing changes before the button", drive(page) == ["A", "B", "left"], drive(page))
            if not same:
                page.shot().save(os.path.join(SHOTS, f"en-{went}-{turned}.png"))
                tap(page, "way-apply")
                check(f"{went}, {turned}: the robot is put right", drive(page) == want, drive(page))
                check(f"{went}, {turned}: and says so", page.eval(f"!!{T('way-saved')}"))
        open_dialog(page, "en", 1280, 800)
        tap(page, "way-turned-left")
        tap(page, "way-went-round")
        check("round and round names the two cables and asks no turn",
              "port A" in page.eval(f"{T('way-result')}.innerText") and page.eval(f"{T('way-turned-left')}.disabled")
              and not page.eval(f"!!{T('way-apply')}"), page.eval(f"{T('way-result')}.innerText"))
        # Every word under question 3's pictures can be read before it is answered, on a low window too.
        for locale, height in (("en", 720), ("th", 720), ("en", 620)):
            open_dialog(page, locale, 1280, height)
            tap(page, "way-went-forward")
            page.eval(f"{T('way-turned-left')}.scrollIntoView({{block: 'nearest'}})")
            page.wait(0.2)
            page.shot().save(os.path.join(SHOTS, f"{locale}-low-{height}.png"))
            words = page.eval(f"""[{T('way-turned-left')}, {T('way-turned-right')}].map((e) => {{
                const s = e.querySelector('span'), b = s.getBoundingClientRect();
                return document.elementFromPoint(b.left + b.width / 2, b.bottom - 2) === s; }})""")
            check(f"{locale}, {height} high: nothing covers the words of question 3", words == [True, True], words)
        for locale, width, height, theme in (("en", 1280, 800, "dark"), ("th", 1280, 800, "light"),
                                             ("en", 390, 844, "light"), ("th", 360, 740, "light")):
            open_dialog(page, locale, width, height, theme)
            tap(page, "way-went-backward")
            tap(page, "way-turned-right")
            page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-{theme}.png"))
            check(f"{locale} {width}: the window does not scroll sideways",
                  page.eval(f"{T('wrong-way')}.scrollWidth <= {T('wrong-way')}.clientWidth"
                            " && document.documentElement.scrollWidth <= innerWidth"))
            seen = page.eval(f"(() => {{ const b = {T('way-apply')}.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === {T('way-apply')}; }})()")
            check(f"{locale} {width}: the answer and Put it right are in view", seen)
            sizes = page.eval("[...document.querySelectorAll('.way-choice')].map((e) => e.getBoundingClientRect()).map((b) => [b.width, b.height])")
            check(f"{locale} {width}: every picture is big enough to tap", all(min(size) >= 60 for size in sizes), sizes)
        errors = [error for error in page.errors() if "WebGL" not in error]
        check("no console errors", not errors, "; ".join(errors[:4]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    bad = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(bad)} of {len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
