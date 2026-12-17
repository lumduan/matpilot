#!/usr/bin/env python3
"""End-to-end check of Watch how to pass (a prototype, the maintainer's ask of 2026-12-17;
src/components/learn/WatchToPass.tsx), on the built site, in headless Chromium:

- on level 1-10 (moves-10), the panel is right under the goal, its small 3D view draws, and the
  robot plays: the time it shows moves on, and loops back to the start;
- it shows nothing of the program: its words and the names a screen reader is given are its own
  (the title, its button, the view's name), and no block or Python is in its markup;
- the view is a picture: it takes no taps or drags (a finger on it scrolls the page);
- its button pauses and plays it; scrolled off screen it pauses by itself (a phone's width);
- when the device asks for less motion it waits at the start with Play, and Play plays it once;
- in Thai its title is "ดูวิธีผ่านด่าน";
- a level with other versions of its mat (3-1) says which version it shows, a level with two
  robots (15-1) and one driven by a recording (8-1) play it too;
- it is not on a guide level (1-9) or a predict level (1-7);
- at a phone's width nothing scrolls sideways; no page errors.

Usage: learn_watch.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-watch-")
LOCALE = "matpilot.locale.v1"
PANEL = T("learn-watch")
TIME = f"Number({PANEL}?.dataset.time ?? -1)"
results = []

# What the panel may say and be named, in each language: nothing else.
SAYS = {
    "en": ["Watch how to pass", "Pause", "Play", "The robot passing this level, in 3D"],
    "th": ["ดูวิธีผ่านด่าน", "หยุดชั่วคราว", "เล่น", "หุ่นกำลังผ่านด่านนี้ แบบ 3D"],
}

# Everything the panel puts in the page that a person or a screen reader is given.
PANEL_WORDS = f"""(() => {{
  const panel = {PANEL};
  if (!panel) return null;
  const names = [...panel.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label'));
  return {{ text: panel.innerText, names, html: panel.outerHTML }};
}})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, less_motion=False, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if less_motion else "no-preference"}]})


def open_level(page, level, locale="en", guide=False):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.go(f"{BASE}/learn/{level}")
    ready = f"{T('mat-3d')}?.dataset.status === 'ready'"
    if not guide:
        ready += f" && !!{T('learn-run')} && !{T('learn-run')}.disabled"
    page.until(ready, timeout=180)


def wait_playing(page, timeout=120):
    page.until(f"{PANEL}?.dataset.status === 'ready' && {PANEL}.querySelector('canvas')?.dataset.view === 'ready'",
               timeout=timeout)


def times(page, seconds, every=0.25):
    out = []
    end = time.time() + seconds
    while time.time() < end:
        out.append(page.eval(TIME))
        page.wait(every)
    return out


def moves_on(page, seconds=12):
    """Whether the time the panel shows changes, within `seconds`. Headless Chromium draws 3D a
    frame every second or few, and the panel's time changes as each frame is drawn."""
    first = page.eval(TIME)
    end = time.time() + seconds
    while time.time() < end:
        page.wait(0.25)
        if page.eval(TIME) != first:
            return True
    return False


def stands_still(page, seconds=6):
    """Whether the time the panel shows stays the same for `seconds`: longer than a frame takes."""
    seen = times(page, seconds)
    return len(set(seen)) == 1, seen


def program_hidden(page, label, locale="en"):
    seen = page.eval(PANEL_WORDS)
    lines = [line.strip() for line in seen["text"].split("\n") if line.strip()]
    allowed = SAYS[locale] + [line for line in lines if line.startswith(("Shown on version", "นี่คือสนามแบบที่"))]
    strange = [line for line in lines + seen["names"] if line not in allowed]
    check(f"{label}: the panel says only its own words", not strange, repr(strange))
    leaks = [word for word in ("pybricks", "import ", "def ", "drive_base", "mp_", "blocklyBlock", "python")
             if word in seen["html"].lower()]
    check(f"{label}: no block or Python in the panel's markup", not leaks, repr(leaks))


def moves_10(page):
    size(page, 1280, 800)
    open_level(page, "moves-10")
    check("1-10: the panel is right after the goal",
          page.eval(f"{T('learn-goal')}.nextElementSibling === {PANEL}"))
    wait_playing(page)
    check("1-10: the robot plays (its time moves on)", moves_on(page))
    check("1-10: the button says Pause", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Pause")
    program_hidden(page, "1-10")
    check("1-10: the view takes no taps or drags",
          page.eval(f"getComputedStyle({PANEL}.querySelector('canvas')).pointerEvents") == "none")
    page.shot(page.rect(PANEL)).save(os.path.join(SHOTS, "moves-10-panel.png"))
    # It loops: within a loop's length (and a slow frame or two) the time goes back to the start.
    looped = False
    last = page.eval(TIME)
    longest = last
    deadline = time.time() + 60
    while time.time() < deadline and not looped:
        page.wait(0.2)
        now = page.eval(TIME)
        looped = now < last
        last = now
        longest = max(longest, now)
    check("1-10: the run loops back to the start", looped, f"last {last}, seen up to {longest}")
    page.click(T("learn-watch-toggle"))
    page.wait(1)
    still, seen = stands_still(page)
    check("1-10: Pause stops it", still and page.eval(f"{PANEL}.dataset.playing") == "false", repr(seen))
    check("1-10: the button then says Play", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Play")
    page.click(T("learn-watch-toggle"))
    check("1-10: Play plays it again", moves_on(page))


def phone(page):
    size(page, 390, 844, mobile=True)
    open_level(page, "moves-10")
    page.eval(f"{PANEL}.scrollIntoView({{ block: 'center' }})")
    wait_playing(page)
    check("390 px: the robot plays", moves_on(page))
    check("390 px: nothing scrolls sideways",
          page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"),
          page.eval("[document.documentElement.scrollWidth, window.innerWidth]"))
    box = page.rect(PANEL)
    check("390 px: the panel is as wide as the column", box and box[2] >= 330, repr(box))
    page.shot(box).save(os.path.join(SHOTS, "moves-10-phone-panel.png"))
    page.eval("window.scrollTo(0, document.documentElement.scrollHeight)")
    # A frame being drawn as it went off screen may still land.
    page.wait(4)
    still, off = stands_still(page)
    check("390 px: scrolled off screen, it pauses by itself",
          page.eval(f"{PANEL}.getBoundingClientRect().bottom < 0") and still, repr(off))
    page.eval(f"{PANEL}.scrollIntoView({{ block: 'center' }})")
    check("390 px: back on screen, it plays again", moves_on(page))


def less_motion(page):
    size(page, 1280, 800, less_motion=True)
    open_level(page, "moves-10")
    wait_playing(page)
    still = times(page, 4)
    check("less motion: it waits at the start", set(still) == {0}, repr(still))
    check("less motion: its button says Play", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Play")
    page.click(T("learn-watch-toggle"))
    check("less motion: Play plays it", moves_on(page))
    page.until(f"{PANEL}.dataset.playing === 'false'", timeout=90)
    end = page.eval(TIME)
    rest, seen = stands_still(page, 4)
    check("less motion: it plays once, and rests at the end", end > 0 and rest, f"{end} {seen}")


def thai(page):
    size(page, 1280, 800)
    open_level(page, "moves-10", locale="th")
    wait_playing(page)
    check("Thai: the title is ดูวิธีผ่านด่าน",
          page.eval(f"{PANEL}.querySelector('h2').innerText.trim()") == "ดูวิธีผ่านด่าน")
    program_hidden(page, "Thai 1-10", locale="th")


def other_levels(page):
    size(page, 1280, 800)
    for level, label in (("sensors-1", "3-1"), ("claw-4", "7-4"), ("team-1", "15-1"), ("controller-1", "8-1")):
        open_level(page, level)
        wait_playing(page)
        check(f"{label}: the robot plays", moves_on(page))
        program_hidden(page, label)
        if level == "sensors-1":
            check("3-1: it says which version of the mat it shows",
                  (page.eval(f"{T('learn-watch-version')}?.innerText ?? ''") or "").startswith("Shown on version 1 of"))


def not_shown(page):
    size(page, 1280, 800)
    for level, label, guide in (("moves-9", "guide level 1-9", True), ("moves-7", "predict level 1-7", False)):
        open_level(page, level, guide=guide)
        page.wait(3)
        check(f"{label}: no panel", page.eval(f"{PANEL} === null"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9377"))
    profile = tempfile.mkdtemp(prefix="matpilot-watch-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
                break
            except OSError:
                time.sleep(0.1)
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        moves_10(page)
        phone(page)
        less_motion(page)
        thai(page)
        other_levels(page)
        not_shown(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
