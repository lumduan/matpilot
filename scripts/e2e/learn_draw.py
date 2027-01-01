#!/usr/bin/env python3
"""End-to-end check of Draw with the robot (ADR 0059), on the built site, in headless Chromium:
- the page asks nothing: no goal, no help tiles, no banner and no star, and the Learn map's counts
  and Carry on stay as they were after a drawing;
- a program that draws a square leaves a closed line on the mat, in the colour chosen; another
  colour, and the rainbow, paint the same line again, and the colour is there after a reload;
- the picture shown is the one saved: a PNG with the line's own colour on white;
- a picture to try puts dots on the mat, and another press takes them away;
- a robot that did not drive has no drawing, and the page says why; nor has a device too slow to
  work a long one out, and the page says that, never that the robot has to drive;
- the line is there in the view from above too, on a device that cannot draw 3D;
- Thai, dark, and nothing scrolls sideways on a phone.

Usage: learn_draw.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS keeps pictures)
Names of checks after the address run only those; --no-mouse runs all in a browser without a mouse.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import Image, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-draw-")
PORT = int(os.environ.get("E2E_PORT", "9427"))
PROGRESS = "matpilot.learn.progress.v1"
VIEW = T("mat-3d")
DONE = T("draw-done")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def number(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": number(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn",
            "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


def repeat(times, *body):
    return {"type": "controls_repeat_ext", "inputs": {"TIMES": number(times), "DO": {"block": chain(*body)}}}


def chain(first, *rest):
    return {**first, "next": {"block": chain(*rest)}} if rest else first


def program(*blocks):
    return {"blocks": {"languageVersion": 0, "blocks": [{**chain({"type": "mp_program"}, *blocks), "x": 40, "y": 40}]}}


SQUARE = program(repeat(4, move(200), turn(90)))
FLOWER = program(repeat(8, repeat(4, move(150), turn(90)), turn(45)))
STILL = program(turn(90))


def size(page, width, height, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})


def shot(page, name, clip=None):
    page.shot(clip).save(os.path.join(SHOTS, f"{name}.png"))


def opened(page, blocks=None, locale="en", more=None):
    """The page with this program kept, nothing else in the browser's store but `more`."""
    page.go(f"{BASE}/docs")
    levels = {"draw": {"passed": False, "stars": 0, "blocks": None, "program": blocks}} if blocks else {}
    kept = {"matpilot.locale.v1": locale, PROGRESS: json.dumps({"robotPorts": 2, "levels": levels}), **(more or {})}
    page.eval(f"localStorage.clear(); for (const [key, value] of Object.entries({json.dumps(kept)})) localStorage.setItem(key, value)")
    page.go(f"{BASE}/learn/draw")
    ready(page)


def ready(page):
    page.until(f"{VIEW}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled", timeout=150)
    page.wait(0.5)


def run(page):
    """Runs, and goes to the run's end."""
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-skip')} || !!{DONE}", timeout=60)
    # A short run may be over before the button is found.
    page.eval(f"{T('learn-skip')}?.click()")
    page.until(f"!!{DONE}", timeout=30)
    page.wait(1)


HUES = {
    "blue": lambda r, g, b: b > r + 60 and b > g + 30,
    "red": lambda r, g, b: r > g + 90 and r > b + 90,
    "green": lambda r, g, b: g > r + 60 and g > b + 40,
    "purple": lambda r, g, b: b > g + 60 and r > g + 25 and b > r + 20,
    "orange": lambda r, g, b: r > g + 50 and g > b + 40,
}


def coloured(picture, hue):
    """How many of a picture's points have a colour near `hue`."""
    is_it = HUES[hue]
    return sum(count for count, colour in picture.convert("RGB").getcolors(1 << 24) if is_it(*colour))


def on_mat(page, hue):
    return coloured(page.shot(page.rect(VIEW)), hue)


def nothing_asked(page):
    size(page, 1280, 720)
    opened(page)
    shot(page, "page-en")
    for name in ("learn-goal", "learn-hint-button", "learn-watch", "learn-real-mat", "learn-help"):
        check(f"nothing is asked: no {name}", not page.eval(f"!!{T(name)}"))
    nameless = page.eval("[...document.querySelectorAll('.learn-level button')].filter((b) => b.checkVisibility() && (b.innerText + (b.getAttribute('aria-label') ?? '') + b.title).trim() === '').map((b) => b.outerHTML).join(' ')")
    check("every button says what it does", nameless == "", nameless[:300])
    run(page)
    check("the first Run draws something", page.eval(f"{DONE}.dataset.drawn") == "true")
    check("no banner and no verdict", not page.eval(f"!!{T('learn-banner')} || !!{T('learn-result')}"))
    kept = json.loads(page.eval(f"localStorage.getItem('{PROGRESS}')") or "{}")
    check("no star is kept, and Carry on does not come here",
          not kept.get("levels", {}).get("draw", {}).get("passed") and kept.get("last") != "draw", str(kept)[:200])


def square(page):
    # A taller window: the robot's view is taller, and a line on it more than a point wide.
    size(page, 1280, 900)
    opened(page, SQUARE)
    page.click(T("draw-ink-blue"))
    page.click(T("learn-camera-whole"))
    before = on_mat(page, "blue")
    run(page)
    after = on_mat(page, "blue")
    shot(page, "square-blue")
    check("the square is on the mat, in blue", after > before + 300, f"{before} → {after}")
    line = page.eval(f"""(() => {{
      const c = {T('draw-picture')}; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const blue = (x, y) => {{ const at = 4 * (y * c.width + x); return d[at + 2] > d[at] + 60; }};
      let box = [c.width, c.height, 0, 0];
      for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) if (blue(x, y))
        box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
      // Closed: every way out of the middle meets the line.
      const [mx, my] = [Math.round((box[0] + box[2]) / 2), Math.round((box[1] + box[3]) / 2)];
      let closed = 0;
      for (let a = 0; a < 360; a += 3) {{
        for (let r = 0; r < 800; r += 2) {{
          const x = Math.round(mx + r * Math.cos(a * Math.PI / 180)), y = Math.round(my + r * Math.sin(a * Math.PI / 180));
          if (x < 0 || y < 0 || x >= c.width || y >= c.height) break;
          if (blue(x, y)) {{ closed += 1; break; }}
        }}
      }}
      return {{ box, closed }};
    }})()""")
    box = line["box"]
    check("the drawing is a square, and closed",
          abs((box[2] - box[0]) - (box[3] - box[1])) < 12 and box[2] - box[0] > 600 and line["closed"] == 120, str(line))
    page.click(T("draw-ink-red"))
    page.wait(0.7)
    check("another colour paints the same line again, with no Run",
          on_mat(page, "blue") < before + 100 and on_mat(page, "red") > 300, f"blue {on_mat(page, 'blue')}, red {on_mat(page, 'red')}")
    page.click(T("draw-ink-rainbow"))
    page.wait(0.7)
    rainbow = {hue: on_mat(page, hue) for hue in ("red", "green", "blue", "purple")}
    shot(page, "square-rainbow")
    check("the rainbow has them all", all(count > 25 for count in rainbow.values()), str(rainbow))
    page.click(T("draw-ink-green"))
    page.go(f"{BASE}/learn/draw")
    ready(page)
    check("the colour chosen is there after a reload",
          page.eval(f"{T('draw-ink-green')}.getAttribute('aria-pressed')") == "true")


def saving(page):
    size(page, 1280, 720)
    folder = tempfile.mkdtemp(prefix="matpilot-draw-saved-")
    page.send("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": folder})
    opened(page, SQUARE, more={"matpilot.draw.ink.v1": "purple"})
    run(page)
    page.click(T("draw-save"))
    path = os.path.join(folder, "matpilot-drawing.png")
    until = time.time() + 15
    while time.time() < until and not os.path.exists(path):
        page.wait(0.3)
    page.wait(0.5)
    check("Save the picture saves a PNG", os.path.exists(path), str(os.listdir(folder)))
    if not os.path.exists(path):
        return
    with Image.open(path) as picture:
        picture.save(os.path.join(SHOTS, "saved-square.png"))
        check("it has the line in its colour, on white",
              coloured(picture, "purple") > 20000 and picture.convert("RGB").getpixel((5, 5)) == (255, 255, 255),
              f"{coloured(picture, 'purple')} purple points")
    check("the page says it is saved", "aved" in page.eval(f"{DONE}.innerText"), page.eval(f"{DONE}.innerText"))
    shutil.rmtree(folder, ignore_errors=True)


def to_try(page):
    opened(page)
    page.click(T("learn-camera-whole"))
    empty = page.shot(page.rect(VIEW)).convert("L")
    blocks = "document.querySelector('.learn-level .blocklySvg').textContent"
    program_was = page.eval(blocks)
    page.click(T("draw-shape-star"))
    page.wait(0.7)
    dotted = page.shot(page.rect(VIEW)).convert("L")
    shot(page, "dots-star")

    def changed(a, b):
        return sum(1 for x, y in zip(a.tobytes(), b.tobytes()) if abs(x - y) > 24)

    check("a picture to try puts dots on the mat", changed(empty, dotted) > 80, str(changed(empty, dotted)))
    check("its button is pressed, and the blocks stay the child's",
          page.eval(f"{T('draw-shape-star')}.getAttribute('aria-pressed')") == "true" and page.eval(blocks) == program_was)
    page.click(T("draw-shape-star"))
    page.wait(0.7)
    again = page.shot(page.rect(VIEW)).convert("L")
    check("another press takes them away", changed(empty, again) < 20, str(changed(empty, again)))


def standing(page):
    opened(page, STILL)
    run(page)
    said = page.eval(f"{DONE}.innerText")
    check("a robot that did not drive has no drawing, and the page says why",
          page.eval(f"{DONE}.dataset.drawn") == "false" and "has to drive" in said and not page.eval(f"!!{T('draw-save')}"), said)


def too_slow(page):
    """The page's own clock ends the run at once, as it does after a minute on a very slow device."""
    early = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": """(() => {
      const real = window.setTimeout;
      window.setTimeout = (run, ms, ...more) => real(run, ms === 60000 ? 1 : ms, ...more);
    })()"""})
    for locale, true_words, untrue in (("en", "too long for this device", ("has to drive", "loop")),
                                       ("th", "ยาวเกินไปสำหรับเครื่องนี้", ("ต้องขับ", "ลูป", "ข้างใน"))):
        opened(page, program(repeat(1000, move(20), turn(10))), locale=locale)
        run(page)
        said = page.eval(f"{DONE}.innerText")
        shot(page, f"too-slow-{locale}")
        check(f"a device too slow for a drawing is told so, and nothing untrue ({locale})",
              true_words in said and not any(each in said for each in untrue) and not page.eval(f"!!{T('draw-save')}"), said)
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": early["identifier"]})


def the_flower(page):
    opened(page, FLOWER, more={"matpilot.draw.ink.v1": "rainbow"})
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-skip')}", timeout=60)
    page.wait(6)
    shot(page, "flower-half")
    check("the line grows while the robot drives", sum(on_mat(page, hue) for hue in HUES) > 200 and not page.eval(f"!!{DONE}"))
    page.click(T("learn-skip"))
    page.until(f"!!{DONE}", timeout=30)
    page.wait(1)
    shot(page, "flower-en")
    page.click(T("learn-camera-above"))
    page.wait(1.2)
    shot(page, "flower-above")
    page.eval(f"{DONE}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    shot(page, "flower-done")
    url = page.eval(f"{T('draw-picture')}.toDataURL('image/png')")
    import base64
    with open(os.path.join(SHOTS, "saved-flower.png"), "wb") as out:
        out.write(base64.b64decode(url.split(",", 1)[1]))


def motion(page, wanted):
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}, {"name": "prefers-reduced-motion", "value": wanted}]})


def unlike(a, b):
    """How many points of two pictures clearly differ: a drawn edge may be a shade softer after it
    has moved (at most 15 of 255, measured), which nobody sees."""
    if a.size != b.size:
        return a.width * a.height
    red, green, blue = ImageChops.difference(a.convert("RGB"), b.convert("RGB")).split()
    return sum(ImageChops.lighter(ImageChops.lighter(red, green), blue).histogram()[25:])


def to_the_card(page):
    page.eval(f"{T('draw-card')}.scrollIntoView({{ block: 'center' }})")
    # The mouse may be left where the card now is: off it.
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 4, "y": 400})


def the_card(page):
    """The card's picture moves while a mouse points at it, or, on a device without one, for a
    moment as it comes into the window (useMovesInView); then it is as it was."""
    to_the_card(page)
    page.wait(0.7)
    still = page.shot(page.rect(T("draw-card")))
    shot(page, "map-card")
    moving = f"({T('draw-card')}.getAnimations({{ subtree: true }}).length > 0 || !!{T('draw-card')}.dataset.moving)"
    mouse = not page.eval("matchMedia('(hover: none)').matches")
    if mouse:
        motion(page, "no-preference")
        page.wait(0.5)
        check("a mouse: the card's picture is at rest until it is pointed at",
              unlike(page.shot(page.rect(T("draw-card"))), still) == 0)
        box = page.rect(T("draw-card"))
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": box[0] + 500, "y": box[1] + 60})
    else:
        page.eval("window.scrollTo(0, 0)")
        page.until(f"!{moving}", timeout=10)
        motion(page, "no-preference")
        page.wait(0.5)
        to_the_card(page)
    page.wait(1.9)
    half = page.shot(page.rect(T("draw-card")))
    half.save(os.path.join(SHOTS, f"map-card-moving{'' if mouse else '-no-mouse'}.png"))
    check(f"{'a mouse' if mouse else 'no mouse'}: then the robot draws its star", unlike(half, still) > 500, str(unlike(half, still)))
    page.until(f"!{moving}", timeout=10)
    # Off it again: a card pointed at stands a little higher.
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 4, "y": 400})
    page.wait(0.7)
    rest = page.shot(page.rect(T("draw-card")))
    check(f"{'a mouse' if mouse else 'no mouse'}: once, and is at rest again", unlike(rest, still) == 0, str(unlike(rest, still)))
    motion(page, "reduce")


def no_mouse(page):
    size(page, 1280, 720)
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('draw-card')}", timeout=30)
    page.wait(1.5)
    check("this browser has no mouse", page.eval("matchMedia('(hover: none)').matches"))
    the_card(page)


def the_map(page):
    size(page, 1280, 720)
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('draw-card')}", timeout=30)
    page.wait(1.5)
    shot(page, "map-top")
    box = page.rect(T("draw-card"))
    print(f"     the card is {round(box[1])} px down the map at 1280 x 720")
    check("the card is below what the map shows when it opens", box[1] >= 720, str(box))
    check("the map counts nothing of it", "level" not in page.eval(f"{T('draw-card')}.innerText").lower())
    check("no level is passed", not page.eval("!!document.querySelector('.learn-bubble[data-passed=true]')"))
    the_card(page)
    page.click(T("draw-card"))
    page.until("location.pathname === '/learn/draw'", timeout=20)
    check("the card leads to the page", True)


def sideways(page):
    return page.eval("document.documentElement.scrollWidth - window.innerWidth")


def thai_phone(page):
    size(page, 390, 844, mobile=True)
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark"}, {"name": "prefers-reduced-motion", "value": "reduce"}]})
    opened(page, FLOWER, locale="th", more={"matpilot.draw.ink.v1": "rainbow"})
    check("the page is Thai", page.eval("document.querySelector('h1').innerText") == "วาดรูปด้วยหุ่น")
    check("nothing scrolls sideways on a phone", sideways(page) <= 0, str(sideways(page)))
    shot(page, "phone-th")
    run(page)
    shot(page, "phone-th-run")
    page.eval(f"{DONE}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    shot(page, "phone-th-done")
    tall = page.eval("document.documentElement.scrollHeight")
    page.shot([0, 0, 390, tall], beyond=True).save(os.path.join(SHOTS, "phone-th-all.png"))
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('draw-card')}", timeout=30)
    check("nor on the map", sideways(page) <= 0, str(sideways(page)))
    page.eval(f"{T('draw-card')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.7)
    shot(page, "map-card-phone-th")
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}, {"name": "prefers-reduced-motion", "value": "reduce"}]})


def from_above(page):
    size(page, 1280, 720)
    opened(page, FLOWER, more={"matpilot.draw.ink.v1": "blue"})
    check("no 3D: the page is drawn from above", page.eval(f"{VIEW}.dataset.flat ?? null") == "no-webgl")
    before = on_mat(page, "blue")
    page.click(T("draw-shape-flower"))
    run(page)
    after = on_mat(page, "blue")
    shot(page, "flat-flower")
    check("and the line is on the mat there too", after > before + 300, f"{before} → {after}")


# The computers of GitHub's checks have no mouse, so Chromium there says `hover: none`, and the card
# rightly moves by itself: say which it has, and look at both (as home_cards.py does).
MOUSE = "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"
NO_MOUSE = "--blink-settings=primaryHoverType=1,availableHoverTypes=1,primaryPointerType=1,availablePointerTypes=1"
CHECKS = [nothing_asked, square, saving, to_try, standing, too_slow, the_flower, the_map, thai_phone]


def browser_with(flags, checks):
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    profile = tempfile.mkdtemp(prefix="matpilot-draw-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", *flags, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        for each in checks:
            each(page)
        errors = [error for error in page.errors() if "WebGL" not in error]
        check("no errors on the page", not errors, "; ".join(errors)[:300])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    only = [name for name in sys.argv[2:] if name != "--no-mouse"]
    wanted = [each for each in CHECKS if not only or each.__name__ in only]
    if wanted:
        # Only the 3D on the graphics chip Chromium pretends to have, as in learn_watch.py.
        browser_with(["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader",
                      NO_MOUSE if "--no-mouse" in sys.argv else MOUSE], wanted)
    if not only or "no_mouse" in only:
        browser_with([NO_MOUSE], [no_mouse])
    if not only or "from_above" in only:
        browser_with(["--disable-gpu", "--disable-software-rasterizer"], [from_above])
    print(f"{sum(results)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
