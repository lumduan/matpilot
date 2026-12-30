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

And, on a guide level, whose view is taller than a level's (2026-12-16: P1-5's showed a strip
down the mat's middle, the robot's start off its left side), that "Whole mat" and "From above"
show the whole mat: taps just inside the view's left and right sides, half-way up, land beside the
mat, and one in the middle on it; that the view is no taller than the window; that the camera is
fitted again when the window changes shape; and that it is not when the view was zoomed first.

That a view whose graphics the device took away, as a phone does while another app is in front, is
drawn again by itself when they are given back (2026-12-29).

And that the blocks are there before the view begins to read the robot's model (2026-12-28), which
keeps a slow phone busy for seconds, on a first visit and with everything already in the browser.

Usage: learn_camera.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import ImageChops, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
LEVEL = "moves-5"  # 1-5 Around the flower bed: the level in the maintainer's recording.
GUIDE = "lane-5"  # P1-5 Keep the lane for real: a guide level with a long brief.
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
    for _ in range(abs(notches)):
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


def press(page, button):
    """Presses one of the view's buttons. On a phone they are below the blocks, and the page goes
    back to the robot by itself after a press: then the view is put at the window's top again."""
    if page.eval(f"(() => {{ const r = {button}.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }})()"):
        page.click(button)
        return
    page.eval(f"{button}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.3)
    page.click(button)
    try:
        page.until(f"{T('mat-3d')}.getBoundingClientRect().top >= 0", 5)
    except TimeoutError:
        check("the page goes back to the robot after a press below the blocks", False, button)
    page.wait(0.5)
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'start', behavior: 'instant' }})")
    page.wait(0.2)


def window(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def open_level(page, width, height, level=LEVEL):
    window(page, width, height)
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", 120)
    page.eval("document.querySelectorAll('.mat-3d-hint, .mat-3d-note').forEach((el) => { el.style.display = 'none'; })")
    # On a phone the view is below the story: bring it up.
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
    press(page, camera_button("whole"))
    settle(page)
    back = shot(page, f"{tag}-3-whole-again")
    check(f"{tag}: pressing Whole mat again puts the view back", difference(start, back) < 2,
          f"difference {difference(start, back):.1f}")
    title = page.eval(f"{camera_button('whole')}.title")
    check(f"{tag}: the chosen view's button says so", "again" in (title or ""), title)

    # The ruler measures only on the mat: a tap in the middle of the view must land on it.
    press(page, T("learn-ruler"))
    settle(page)
    as_the_child_did(page)
    shot(page, f"{tag}-4-ruler-after-dragging")
    # Those drags leave the view's middle on the mat's edge itself, and a view's middle may lie between
    # two pixels, one on the mat and one past it (a view 204.2 px high): within 2 px of it is the middle.
    x, y = middle(page)
    for beside in (0, 2, -2):
        tap(page, x, y + beside)
        words = page.eval(MEASURE_WORDS)
        if "now tap where to measure to" in words.lower():
            break
    check(f"{tag}: after zooming out, turning down and dragging away, the middle of the view is on the mat",
          "now tap where to measure to" in words.lower(), words)

    # From above, zoomed out as far as it goes: taps a little left and right of the middle both
    # land on the mat. The ruler is put away and taken out again, which clears its end, and
    # pressing From above again (it is chosen) puts the view back first.
    press(page, T("learn-ruler"))
    press(page, T("learn-ruler"))
    press(page, camera_button("above"))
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
    press(page, T("learn-ruler"))


def ruler_fresh(page, view):
    """The ruler on with no end placed, and the camera where `view` starts (turning the ruler on
    chooses From above; pressing a view's button, chosen or not, places its camera)."""
    if page.eval(f"{T('learn-ruler')}.getAttribute('aria-pressed') === 'true'"):
        press(page, T("learn-ruler"))
    press(page, T("learn-ruler"))
    press(page, camera_button(view))
    settle(page)


def lands(page, across, up=0.5):
    """Whether a tap `across` the view's width and `up` its height lands on the mat: the ruler
    measures only there, so then what it says changes (no end, one end and two ends each say
    something else)."""
    before = page.eval(MEASURE_WORDS)
    x, y, w, h = view_box(page)
    tap(page, x + w * across, y + h * up)
    return page.eval(MEASURE_WORDS) != before


def whole_mat_in_view(page, tag, what):
    """Taps just inside the view's sides, half-way up, land beside the mat; one in the middle on
    it."""
    left, right, middle_ = lands(page, 0.03), lands(page, 0.97), lands(page, 0.5)
    check(f"{tag}: {what}, the whole mat is in view (beside it at the sides, on it in the middle)",
          not left and not right and middle_, f"left {left}, right {right}, middle {middle_}")


def guide_level(page):
    """A guide level's view takes the whole right side: it is no taller than the window, and
    "Whole mat" and "From above" show the whole mat however wide or tall the view is."""
    open_level(page, 1280, 800, GUIDE)
    x, y, w, h = view_box(page)
    check(f"{GUIDE} 1280x800: the 3D view is no taller than the window", y + h <= 800,
          f"{w:.0f} x {h:.0f} at y {y:.0f}")
    shot(page, f"{GUIDE}-1-whole")
    for view, label in (("whole", "Whole mat"), ("above", "From above")):
        ruler_fresh(page, view)
        whole_mat_in_view(page, f"{GUIDE} 1280x800", label)
    # A narrower window: the view becomes taller than it is wide. The camera, not moved by
    # anyone, is placed again for the view's new shape.
    ruler_fresh(page, "whole")
    window(page, 920, 800)
    settle(page)
    x, y, w, h = view_box(page)
    shot(page, f"{GUIDE}-2-narrower")
    whole_mat_in_view(page, f"{GUIDE} 920x800 ({w:.0f} x {h:.0f} view)", "after the window narrowed")
    # Zoomed in, then the window widened: the zoom is kept, not undone by fitting the view again.
    ruler_fresh(page, "whole")
    wheel(page, -6)
    settle(page)
    window(page, 1280, 800)
    settle(page)
    shot(page, f"{GUIDE}-3-zoomed-then-wider")
    check(f"{GUIDE}: zoomed in, the view stays zoomed when the window widens (a tap near its side lands on the mat)",
          lands(page, 0.03))
    ruler_fresh(page, "whole")
    whole_mat_in_view(page, f"{GUIDE} 1280x800", "Whole mat pressed again after zooming")


# When the blocks were there and when the 3D view began, from the page's start, ms.
ORDER = """(() => {
  const seen = window.__mpOrder = { blocks: null, view: null };
  new MutationObserver(() => {
    const view = document.querySelector('[data-testid=mat-3d]')?.dataset.status;
    if (seen.blocks === null && document.querySelector('[data-testid=learn-workspace] .blocklyBlockCanvas .blocklyDraggable')) seen.blocks = performance.now();
    if (seen.view === null && view && view !== 'off') seen.view = performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-status'] });
})();"""


def comes_back(page):
    """The graphics are taken away and given back, with nothing pressed in between."""
    open_level(page, 1280, 800)
    before = shot(page, "before-lost")
    page.eval(f"""(() => {{
      const canvas = {T('mat-3d')}.querySelector('canvas');
      window.__graphics = (canvas.getContext('webgl2') || canvas.getContext('webgl')).getExtension('WEBGL_lose_context');
      window.__graphics.loseContext();
    }})()""")
    page.wait(0.5)
    check("with its graphics taken away the view is empty", difference(before, shot(page, "lost")) > 20)
    page.eval("window.__graphics.restoreContext()")
    page.wait(2)
    unlike = difference(before, shot(page, "given-back"))
    check("given back, the view is drawn again by itself", unlike < 2, f"{unlike:.1f}")


def blocks_first(page):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
    script = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": ORDER})["identifier"]
    for visit in ("a first visit", "the next visit"):
        page.send("Network.setCacheDisabled", {"cacheDisabled": visit == "a first visit"})
        page.go(f"{BASE}/learn/{LEVEL}")
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=90)
        seen = page.eval("window.__mpOrder")
        check(f"{visit}: the blocks are there before the 3D view begins",
              seen["blocks"] is not None and seen["view"] is not None and seen["blocks"] <= seen["view"], seen)
    page.send("Network.setCacheDisabled", {"cacheDisabled": False})
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})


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
        page = dp.open_page(port)
        for width, height in ((1280, 800), (390, 844)):
            one_size(page, width, height)
        guide_level(page)
        comes_back(page)
        blocks_first(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
