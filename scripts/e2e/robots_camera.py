#!/usr/bin/env python3
"""End-to-end check of the limits on the Robots page's 3D view of a model (src/lib/ldraw/
model-camera.ts; the maintainer's ask of 2026-12-11, after the same limits on a Learn level's
view), in headless Chromium, with the example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr).

It does what a child would with the mouse (the wheel far out, left drags that turn the model,
right drags that move the view far off every way) and checks, at a laptop's and a phone's width,
that:
- the model is still a good size in the view, and the middle of the view is on it;
- "Put the view back" returns the view to where it started.

The model's share of the view is counted from its dark pixels: the parts' edge lines and the
black pins and axles. The floor's grid is light grey, and the motor and sensor tags and the
button are hidden while a picture is taken.

Usage: robots_camera.py http://127.0.0.1:3399   (CHROME names the browser)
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
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
MODEL = os.path.join(ROOT, "src", "lib", "ldraw", "fixtures", "claw-bot.ldr")
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-robots-camera-")
results = []

# Darker than this (0 to 255) is the model: its edge lines, pins and axles.
DARK = 90


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def view_box(page):
    return page.rect(f"{T('model-3d')}.querySelector('canvas')")


def middle(page):
    x, y, w, h = view_box(page)
    return x + w / 2, y + h / 2


def mouse(page, kind, x, y, button="none", buttons=0, **more):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": button, "buttons": buttons, **more})


def drag(page, dx, dy, button="left", times=1):
    """Drags from the view's middle by (dx, dy) pixels, `times` over: the left button turns the
    model, the right one moves the view."""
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
    for _ in range(abs(notches)):
        mouse(page, "mouseWheel", x, y, deltaX=0, deltaY=delta if notches > 0 else -delta)
        page.wait(0.05)


def settle(page):
    """The 3D view is drawn at 1 to 3 frames a second in headless Chromium: wait for a frame."""
    page.wait(1.5)


def shot(page, name):
    """The view without the tags and the button over it."""
    page.eval(f"{T('model-3d')}.querySelectorAll('.model-3d-labels, .model-3d-reset').forEach((el) => {{ el.style.visibility = 'hidden'; }})")
    image = page.shot(view_box(page)).convert("RGB")
    page.eval(f"{T('model-3d')}.querySelectorAll('.model-3d-labels, .model-3d-reset').forEach((el) => {{ el.style.visibility = ''; }})")
    image.save(os.path.join(SHOTS, f"{name}.png"))
    return image


def dark_share(image, box=None):
    """The share of the picture's pixels, or of `box` (fractions of it: left, top, right, bottom),
    that are dark: the model."""
    if box:
        w, h = image.size
        image = image.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    grey = image.convert("L")
    dark = sum(1 for value in grey.getdata() if value < DARK)
    return dark / (grey.size[0] * grey.size[1])


def difference(a, b):
    """How unlike two pictures are: the mean difference of their pixels, 0 to 255."""
    if a.size != b.size:
        return 255
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3


def open_model(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/robot")
    page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {json.dumps(json.dumps({'robots': [dp.ROBOT], 'openId': dp.ROBOT['id']}))})")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-model')}")
    page.eval(f"{T('robot-model')}.scrollIntoView({{block: 'center'}})")
    page.wait(0.3)
    page.click(T("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", MODEL)
    page.until(f"{T('model-3d')}?.dataset.status === 'ready'", 120)
    page.eval(f"{T('model-3d')}.scrollIntoView({{block: 'center'}})")
    settle(page)


def one_size(page, width, height):
    tag = f"{width}x{height}"
    open_model(page, width, height)
    start = shot(page, f"{tag}-1-start")
    at_start = dark_share(start)
    check(f"{tag}: the model is drawn", at_start > 0.01, f"dark share {at_start:.3%}")

    # Zoomed as far out as it goes, turned about, and dragged far off every way.
    wheel(page, 40)
    drag(page, 0, -150, "left", times=3)
    drag(page, 160, 0, "left", times=3)
    drag(page, 200, 0, "right", times=6)
    drag(page, 0, -150, "right", times=6)
    drag(page, -220, 150, "right", times=6)
    settle(page)
    moved = shot(page, f"{tag}-2-after-dragging")
    check(f"{tag}: the wheel and the drags moved the view", difference(start, moved) > 2,
          f"difference {difference(start, moved):.1f}")
    after = dark_share(moved)
    # At the farthest the model's sphere fills a third of the view's narrower side: its area is
    # about a ninth of the start's, and the model is turned, so a twentieth is the floor.
    check(f"{tag}: after all that, the model is still a good size in the view", after > at_start / 20,
          f"dark share {after:.3%} (at the start {at_start:.3%})")
    centre = dark_share(moved, (0.3, 0.3, 0.7, 0.7))
    check(f"{tag}: and the middle of the view is on it", centre > 0.002, f"dark share in the middle {centre:.3%}")

    # Put the view back.
    enabled = page.eval(f"!!{T('model-3d-reset')} && !{T('model-3d-reset')}.disabled")
    check(f"{tag}: Put the view back can be pressed", enabled)
    if not enabled:
        return
    page.click(T("model-3d-reset"))
    settle(page)
    back = shot(page, f"{tag}-3-put-back")
    check(f"{tag}: Put the view back returns the view to where it started", difference(start, back) < 2,
          f"difference {difference(start, back):.1f}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9369"))
    profile = tempfile.mkdtemp(prefix="matpilot-robots-camera-profile-")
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
        for width, height in ((1280, 900), (390, 844)):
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
