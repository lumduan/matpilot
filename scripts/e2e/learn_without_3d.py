#!/usr/bin/env python3
"""End-to-end check of a Learn level on a device that cannot draw in 3D, or takes long to
(ADR 0054), on the built site, in headless Chromium.

In a browser without WebGL it checks that:
- a level's view is drawn from straight above, says so in one line, and shows no error;
- the robot is seen on the mat, and moves over it as a run plays, to the run's end;
- the view buttons work: "Follow robot" comes nearer, "Whole mat" goes back;
- the ruler measures between two taps on the mat;
- "Watch how to pass" plays there too;
- it is so in Thai, on a phone, and on the next level.
In a browser whose 3D takes long to draw it checks that the level goes over to the view from
above by itself, that its "3D" button brings 3D back, and that this is kept for the visit.
When the device takes the 3D view's graphics away, as a phone short of memory does, it checks that the
view is drawn again as they come back, that it is made anew, in 3D, when they do not, and that it is
drawn from above when a new view gets none either.

Usage: learn_without_3d.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-flat-")
PORT = int(os.environ.get("E2E_PORT", "9393"))
VIEW = T("mat-3d")
READY = f"{VIEW}?.dataset.status === 'ready' && !{T('learn-run')}.disabled"
FLAT = f"({VIEW}?.dataset.flat ?? null)"
LEVEL = "moves-5"
# Every reading back of a pixel takes half a second: a 3D view the device draws slowly.
SLOW = """(() => {
  for (const kind of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    const read = kind.prototype.readPixels;
    kind.prototype.readPixels = function (...args) {
      const until = performance.now() + 500;
      while (performance.now() < until);
      return read.apply(this, args);
    };
  }
})();"""
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{f'  ({detail})' if detail else ''}", flush=True)


def number(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


PROGRAM = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
    "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": number(300)}, "next": {"block": {
        "type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}, "next": {"block": {
            "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": number(200)}}}}}}}}]}}


def with_browser(flags, body):
    profile = tempfile.mkdtemp(prefix="matpilot-flat-")
    browser = subprocess.Popen([os.environ.get("CHROME") or shutil.which("google-chrome"), "--headless=new", f"--remote-debugging-port={PORT}",
                                f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", *flags, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        page.go(f"{BASE}/docs")
        # The checks keep 3D however slow the machine is (docs_pictures.Page): not here.
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": page.keep_3d})
        page.eval("localStorage.clear(); sessionStorage.clear()")
        body(page)
        errors = [each for each in page.errors() if "WebGL" not in each]
        check("no errors in the console", not errors, "; ".join(errors[:2]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def fresh(page, locale="en"):
    page.go(f"{BASE}/docs")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
    progress = {"robotPorts": 2, "levels": {LEVEL: {"passed": False, "stars": 0, "blocks": None, "program": PROGRAM}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def seen(page):
    """The picture of the view alone."""
    return page.shot(page.rect(VIEW)).convert("RGB")


def differs(a, b):
    """How many of the two pictures' points differ clearly."""
    if a.size != b.size:
        return a.width * a.height
    difference = ImageChops.difference(a, b).split()
    most = ImageChops.lighter(ImageChops.lighter(difference[0], difference[1]), difference[2])
    return sum(most.histogram()[41:])


def tap(page, share_x, share_y):
    x, y, width, height = page.rect(VIEW)
    at = {"x": x + width * share_x, "y": y + height * share_y, "button": "left", "clickCount": 1}
    page.send("Input.dispatchMouseEvent", {"type": "mousePressed", "buttons": 1, **at})
    page.send("Input.dispatchMouseEvent", {"type": "mouseReleased", "buttons": 0, **at})
    page.wait(0.3)


def without_webgl(page):
    fresh(page)
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(READY, timeout=90)
    page.wait(1)
    check("no WebGL: the level is drawn from above", page.eval(FLAT) == "no-webgl", page.eval(FLAT))
    check("it says so in one line", page.eval(f"{T('mat-flat')}?.textContent") == "From above: this device cannot draw 3D.")
    check("no error is shown", page.eval(f"!{VIEW}.querySelector('[role=alert]')"))
    page.click(T("learn-ruler"))
    tap(page, 0.4, 0.4)
    tap(page, 0.6, 0.6)
    measured = page.eval(f"{T('learn-measure')}?.textContent")
    labels = page.eval(f"[...{VIEW}.querySelectorAll('.mat-3d-ruler-label')].map((e) => e.textContent).join(' | ')")
    check("the ruler measures", "mm" in (measured or "") and labels, f"{measured} / {labels}")
    shot(page, "2-ruler")
    page.click(T("learn-ruler"))
    page.click(T("learn-camera-whole"))
    before = seen(page)
    shot(page, "1-ready")
    page.click(T("learn-run"))
    page.until(f"{T('learn-result')} !== null", timeout=90)
    page.wait(0.5)
    after = seen(page)
    shot(page, "3-after-run")
    moved = differs(before, after)
    check("the robot has moved on the mat", moved > 1500, f"{moved} points")
    page.click(T("learn-camera-follow"))
    near = seen(page)
    check("Follow robot comes nearer", differs(after, near) > 20000, f"{differs(after, near)} points")
    shot(page, "4-follow")
    page.click(T("learn-camera-whole"))

    fresh(page, "th")
    page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
    page.go(f"{BASE}/learn/claw-3")
    page.until(READY, timeout=90)
    page.wait(1)
    check("a phone, Thai, the claw: from above", page.eval(FLAT) == "no-webgl" and "3 มิติ" in page.eval(f"{T('mat-flat')}.textContent"))
    check("nothing sideways", page.eval("document.documentElement.scrollWidth <= innerWidth"))
    shot(page, "5-phone")
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{BASE}/learn/claw-3")
    page.until(READY, timeout=90)
    if not page.eval(f"{T('learn-watch')} !== null && {T('learn-watch')}.querySelector('canvas') !== null"):
        page.click(T("learn-watch-open"))
    page.until("document.querySelector('.learn-watch-canvas')?.dataset.view === 'ready'", timeout=90)
    page.wait(2)
    shot(page, "6-watch")
    canvas = "document.querySelector('.learn-watch-canvas')"
    first = page.shot(page.rect(canvas)).convert("RGB")
    page.wait(2)
    second = page.shot(page.rect(canvas)).convert("RGB")
    shot(page, "7-watch-later")
    check("Watch how to pass is drawn", page.eval(f"{canvas}.getContext('2d') !== null") and len(first.resize((40, 30)).getcolors(1200)) > 20)
    if not page.eval("matchMedia('(prefers-reduced-motion: reduce)').matches"):
        check("and plays", differs(first, second) > 30)


def slow_3d(page):
    fresh(page)
    script = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": SLOW})["identifier"]
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"{FLAT} === 'slow'", timeout=120)
    page.until(READY, timeout=60)
    check("slow 3D: the level goes over to the view from above", True)
    shot(page, "8-slow")
    page.click(T("mat-flat-3d"))
    page.until(f"{FLAT} === null && {READY}", timeout=120)
    page.wait(3)
    check("its 3D button brings 3D back", page.eval(FLAT) is None)
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(READY, timeout=120)
    page.wait(3)
    check("and that is kept for the visit", page.eval(FLAT) is None)
    page.eval("sessionStorage.clear()")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"{FLAT} === 'slow'", timeout=120)
    check("but not for good: another visit is judged again", True)
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})


def many_colours(picture):
    return len(picture.resize((160, 80)).getcolors(20000))


def graphics_lost(page):
    fresh(page)
    page.eval("sessionStorage.setItem('matpilot.view-3d.tab', 'always')")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(READY, timeout=90)
    page.wait(2)
    before = seen(page)
    lose = f"""(() => {{ const canvas = {VIEW}.querySelector('canvas'); canvas.old = true;
      window.taken = canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.taken.loseContext(); }})()"""
    old = f"!!{VIEW}.querySelector('canvas').old"

    page.eval(lose)
    page.wait(0.5)
    page.eval("window.taken.restoreContext()")
    page.wait(3.5)
    back = seen(page)
    check("graphics taken away and given back: the same view is drawn again", page.eval(old) and differs(before, back) < 500,
          f"{differs(before, back)} points differ")

    page.eval(lose)
    page.until(f"!({old}) && {READY}", timeout=60)
    page.wait(2)
    anew = seen(page)
    shot(page, "9-made-anew")
    check("taken away for good: the view is made anew, in 3D", page.eval(FLAT) is None and differs(before, anew) < 500,
          f"{differs(before, anew)} points differ")

    page.eval("""(() => { const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) && !this.old ? null : real.call(this, kind, ...rest); }; })()""")
    page.eval(lose)
    page.until(f"{FLAT} === 'no-webgl' && {READY}", timeout=60)
    page.wait(1)
    shot(page, "10-from-above")
    check("and a new view that gets none either is drawn from above", many_colours(seen(page)) > 20, many_colours(seen(page)))

    # A new visit: Run pressed at once, before the graphics can be called gone.
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(READY, timeout=90)
    page.wait(1)
    page.eval(lose)
    page.click(dp.by_testid("learn-run"))
    page.until(f"!({old}) && {READY}", timeout=90)
    page.wait(2)
    shot(page, "11-run-pressed-meanwhile")
    check("Run pressed while they are away: the run is shown in 3D, on a new view",
          page.eval(FLAT) is None and many_colours(seen(page)) > 20, page.eval(FLAT))


def main():
    with_browser(["--disable-gpu", "--disable-software-rasterizer"], without_webgl)
    with_browser(["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader"], slow_3d)
    with_browser(["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader"], graphics_lost)
    print(f"{sum(results)} of {len(results)} checks pass; pictures in {SHOTS}")
    sys.exit(0 if all(results) else 1)


main()
