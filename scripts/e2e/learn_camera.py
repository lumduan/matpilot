#!/usr/bin/env python3
"""End-to-end check of the limits on a Learn level's 3D camera (src/lib/ldraw/run-camera.ts; the
maintainer's ask of 2026-12-11, after a child zoomed far out, dragged the view under the mat and
then off it, until neither the robot nor the mat was on screen), in headless Chromium.

It does what the child did with the mouse (the wheel, a left drag that turns the view, a right
drag that moves it) and checks, at a laptop's and a phone's width, that:
- after all that, the middle of the view is still on the mat: the level's ruler, which measures
  only on the mat, takes a tap there;
- zoomed out as far as it goes from above, the mat still fills the middle of the view: taps left
  and right of the middle both land on it;
- pressing the view button already chosen puts the camera back where that view starts.

Usage: learn_camera.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

from PIL import ImageChops, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
LEVEL = "moves-5"  # 1-5 Around the flower bed: the level in the maintainer's recording.
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-camera-")
results = []

MEASURE_WORDS = f"({T('learn-measure')}?.textContent ?? '')"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def view_box(page):
    return page.rect(T("mat-3d"))


def middle(page):
    x, y, w, h = view_box(page)
    return x + w / 2, y + h / 2


def mouse(page, kind, x, y, button="none", buttons=0, **more):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": button, "buttons": buttons, **more})


def drag(page, dx, dy, button="left", times=1):
    """Drags from the view's middle by (dx, dy) pixels, `times` over: the left button turns the
    view, the right one moves it."""
    mask = {"left": 1, "right": 2}[button]
    for _ in range(times):
        x, y = middle(page)
        mouse(page, "mouseMoved", x, y)
        mouse(page, "mousePressed", x, y, button, mask, clickCount=1)
        for i in range(1, 9):
            mouse(page, "mouseMoved", x + dx * i / 8, y + dy * i / 8, button, mask)
        mouse(page, "mouseReleased", x + dx, y + dy, button, 0, clickCount=1)
        page.wait(0.15)


def wheel(page, notches, delta=400):
    """Turns the mouse wheel over the view's middle: positive zooms out."""
    x, y = middle(page)
    mouse(page, "mouseMoved", x, y)
    for _ in range(notches):
        mouse(page, "mouseWheel", x, y, deltaX=0, deltaY=delta if notches > 0 else -delta)
        page.wait(0.05)


def tap(page, x, y):
    mouse(page, "mouseMoved", x, y)
    mouse(page, "mousePressed", x, y, "left", 1, clickCount=1)
    mouse(page, "mouseReleased", x, y, "left", 0, clickCount=1)
    page.wait(0.6)


def settle(page):
    """The 3D view is drawn at 1 to 3 frames a second in headless Chromium: wait for a frame."""
    page.wait(1.5)


def shot(page, name):
    image = page.shot(view_box(page)).convert("RGB")
    image.save(os.path.join(SHOTS, f"{name}.png"))
    return image


def difference(a, b):
    """How unlike two pictures are: the mean difference of their pixels, 0 to 255."""
    if a.size != b.size:
        return 255
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3


def camera_button(value):
    return T(f"learn-camera-{value}")


def open_level(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", 120)
    page.eval("document.querySelectorAll('.mat-3d-hint, .mat-3d-note').forEach((el) => { el.style.display = 'none'; })")
    # On a phone the view is below the story: bring it up, with the view buttons under it.
    page.eval(f"{T('mat-3d')}.scrollIntoView({{block: 'start'}})")
    settle(page)


def as_the_child_did(page):
    """Zooms far out, turns the view down as low as it goes, and drags it far off, every way."""
    wheel(page, 40)
    drag(page, 0, -150, "left", times=4)
    drag(page, 120, 0, "left", times=3)
    drag(page, 200, 0, "right", times=6)
    drag(page, 0, -120, "right", times=6)
    drag(page, -200, 120, "right", times=4)
    settle(page)


def one_size(page, width, height):
    tag = f"{width}x{height}"
    open_level(page, width, height)
    start = shot(page, f"{tag}-1-whole")

    # Whole mat, turned and zoomed about, then Whole mat pressed again.
    as_the_child_did(page)
    lost = shot(page, f"{tag}-2-after-dragging")
    check(f"{tag}: the drags and the wheel moved the view", difference(start, lost) > 4,
          f"difference {difference(start, lost):.1f}")
    page.click(camera_button("whole"))
    settle(page)
    back = shot(page, f"{tag}-3-whole-again")
    check(f"{tag}: pressing Whole mat again puts the view back", difference(start, back) < 2,
          f"difference {difference(start, back):.1f}")
    title = page.eval(f"{camera_button('whole')}.title")
    check(f"{tag}: the chosen view's button says so", "again" in (title or ""), title)

    # The ruler measures only on the mat: a tap in the middle of the view must land on it.
    page.click(T("learn-ruler"))
    settle(page)
    as_the_child_did(page)
    shot(page, f"{tag}-4-ruler-after-dragging")
    tap(page, *middle(page))
    words = page.eval(MEASURE_WORDS)
    check(f"{tag}: after zooming out, turning down and dragging away, the middle of the view is on the mat",
          "now tap where to measure to" in words.lower(), words)

    # From above, zoomed out as far as it goes: taps a little left and right of the middle both
    # land on the mat. The ruler is put away and taken out again, which clears its end, and
    # pressing From above again (it is chosen) puts the view back first.
    page.click(T("learn-ruler"))
    page.click(T("learn-ruler"))
    page.click(camera_button("above"))
    settle(page)
    wheel(page, 40)
    settle(page)
    shot(page, f"{tag}-5-above-zoomed-out")
    x, y, w, h = view_box(page)
    tap(page, x + w * 0.42, y + h / 2)
    tap(page, x + w * 0.58, y + h / 2)
    words = page.eval(MEASURE_WORDS)
    check(f"{tag}: zoomed out as far as it goes, the mat still fills the middle of the view",
          " mm" in words, words)
    page.click(T("learn-ruler"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9368"))
    profile = tempfile.mkdtemp(prefix="matpilot-camera-profile-")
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
        for width, height in ((1280, 800), (390, 844)):
            one_size(page, width, height)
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
