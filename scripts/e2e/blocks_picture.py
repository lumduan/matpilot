#!/usr/bin/env python3
"""End-to-end check of Save as a picture (ADR 0042 D18 to D22; src/lib/share/picture.ts and
picture-draw.ts, src/lib/blocks/picture.ts), on the built site, in headless Chromium.

- the Share window has the button; what draws the picture comes only when it is pressed, from this
  site, and the page's own blocks stay as they were and go on working;
- the PNG that is saved has the program on white, with the QR code of the window: its squares are
  read out of the picture and compared one by one with those on the page (the code is also read as
  a link where the browser or OpenCV can);
- nothing of the page is in it: with a block chosen, zoomed out and in the dark theme it is the same
  picture, pixel for pixel; with the blocks in Thai it is another one;
- the parts' own pictures are on their blocks, and a loose block is grey;
- a long program is cut into columns, and the page says that it is small on paper; one too big for a
  code comes without one; one too big for a link can still be a picture;
- a tab with no blocks has the button off, with its reason;
- on a phone it goes to the share sheet as a file: closed, nothing is said; refused, it is saved
  instead; in an app that saves no file the page does not say that it was saved;
- no page errors, and no request to another origin;
- at an address that only this computer or this room can open (ADR 0057) the picture has no code, and
  the page says why;
- a program that says ⊕ is a picture on another site: the picture is made without asking for it.

The browser finds the site at https://matpilot.org, though it is served here (docs_pictures.PageAt): a
picture has a code only where everybody can open its link.

Usage: blocks_picture.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import base64
import functools
import io
import json
import os
import random
import shutil
import sys
import tempfile

from PIL import Image, ImageChops

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blocks_share as share  # noqa: E402
from blocks_share import (ROBOT, SQUARE, T, WS_BLOCKS, blocks_of, blocks_page, check, close_dialog, dp,  # noqa: E402
                          link_of, move, num, open_dialog, program, results, size, text, turn)

SHOTS = share.SHOTS
SERVED = share.BASE
BASE = share.BASE = "https://matpilot.org"
BLOCK_WORDS = "matpilot.blockWords.v1"
KEEP = """window.__pictures = [];
const make = URL.createObjectURL;
URL.createObjectURL = (blob) => {
  if (blob.type === 'image/png') {
    const reader = new FileReader();
    reader.onload = () => window.__pictures.push(reader.result);
    reader.readAsDataURL(blob);
  }
  return make.call(URL, blob);
};"""
LINE = ("Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240105.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) "
        "Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 Line/14.8.0/IAB")
PHONE = {"width": 390, "height": 844}


def repeat(times, *blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return {"type": "controls_repeat_ext", "inputs": {"TIMES": num(times), "DO": {"block": chained}}}


PARTS = program(
    {"type": "mp_motor_run_for"}, {"type": "mp_light_show"}, {"type": "mp_light_button"},
    {"type": "mp_print", "inputs": {"VALUE": {"block": {"type": "mp_sensor_color", "fields": {"PORT": "D"}}}}},
    {"type": "mp_print", "inputs": {"VALUE": {"block": {"type": "mp_sensor_distance"}}}},
    {"type": "mp_print", "inputs": {"VALUE": {"block": {"type": "mp_sensor_pressed"}}}})
BEEP = "[...document.querySelectorAll('.blocklyDraggable text')].find((text) => text.textContent.trim() === 'beep')"
LOOSE_REASON = {"disabledReasons": ["ORPHANED_BLOCK"]}


def with_loose():
    saved = json.loads(json.dumps(PARTS))
    saved["tabs"][0]["workspace"]["blocks"]["blocks"].append(
        {**move(55), **LOOSE_REASON, "x": 600, "y": 60, "next": {"block": {**turn(30), **LOOSE_REASON}}})
    saved["tabs"].append({"name": "dance", "workspace": {"blocks": {"languageVersion": 0, "blocks": []}}})
    return saved


def long_program(rounds):
    some = random.Random(3)
    blocks = []
    for _ in range(rounds):
        blocks += [move(some.randint(1, 999)), repeat(3, move(some.randint(1, 999)), turn(90), repeat(2, move(5), turn(45))),
                   {"type": "mp_sound_beep"}]
    return program(*blocks)


def press(page):
    """Presses the button and gives what the page says then."""
    page.eval("window.__pictures && (window.__pictures.length = 0)")
    # The window scrolls: on a phone the button is under its edge when a note above it is longer.
    page.eval(f"{T('share-picture')}.scrollIntoView({{ block: 'nearest' }})")
    page.wait(0.1)
    page.click(T("share-picture"))
    page.wait(0.1)
    page.until(f"!{T('share-picture')}.disabled", timeout=60)
    page.wait(0.3)
    return text(page, "share-picture-said")


def picture(page, name):
    """The picture as saved, and what the page said."""
    said = press(page)
    kept = page.eval("window.__pictures")
    if len(kept) != 1:
        return None, said
    data = base64.b64decode(kept[0].split(",")[1])
    with open(os.path.join(SHOTS, f"{name}.png"), "wb") as file:
        file.write(data)
    return Image.open(io.BytesIO(data)).convert("RGB"), said


def code_in(image):
    """The squares of the code in a picture, a string of 0 and 1 for each row; None without one. Its
    first square is the one place with a straight black line 70 pixels long."""
    black = image.convert("L").point([0] + [255] * 255).tobytes()
    width = image.width
    start = black.find(b"\0" * 70)
    if start < 0:
        return None
    top, left = divmod(start, width)
    end = start
    while black[end] == 0:
        end += 1
    square = (end - start) // 7
    middle = square // 2

    def dark(column, row):
        return black[(top + row * square + middle) * width + left + column * square + middle] == 0

    # Its last corner square ends the first row: the last dark one there is the code's side.
    side = max(column for column in range((width - left) // square) if dark(column, 0)) + 1
    return ["".join("1" if dark(column, row) else "0" for column in range(side)) for row in range(side)]


def code_on_page(page):
    return page.eval(f"""(() => {{
      const svg = {T('share-qr')};
      const path = svg.querySelector('path');
      const size = svg.viewBox.baseVal.width - 8;
      return Array.from({{ length: size }}, (_, row) => Array.from({{ length: size }}, (_, column) =>
        path.isPointInFill(new DOMPoint(column + 4.5, row + 4.5)) ? '1' : '0').join(''));
    }})()""")


def read(page, image):
    """The code of a picture as a link; None where nothing here can read one."""
    if page.eval("'BarcodeDetector' in window"):
        return page.eval("""(async () => {
          const image = new Image();
          image.src = window.__pictures[0];
          await image.decode();
          return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(image))[0]?.rawValue ?? '';
        })()""")
    try:
        import cv2
        import numpy
    except ImportError:
        return None
    return cv2.QRCodeDetector().detectAndDecode(numpy.array(image.convert("L")))[0]


def has(image, colour, near=6):
    """How many pixels have about this colour."""
    bands = [band.point([255 if abs(value - want) <= near else 0 for value in range(256)]) for band, want in zip(image.split(), colour)]
    both = ImageChops.multiply(ImageChops.multiply(bands[0], bands[1]), bands[2])
    return both.histogram()[255]


def same(one, other):
    return one.size == other.size and ImageChops.difference(one, other).getbbox() is None


def code_is_right(page, image, name):
    in_picture, on_page = code_in(image), code_on_page(page)
    check(f"{name}: the code in the picture is the window's, square by square",
          in_picture == on_page, f"{len(in_picture or [])} rows, {len(on_page)} on the page")
    said = read(page, image)
    if said is None:
        print("SKIP the code was not read as a link: no BarcodeDetector here, and no OpenCV")
    else:
        check(f"{name}: it reads as the link, letter for letter", said == link_of(page), said[:80])


def on_a_computer(page):
    size(page, 1280, 720)
    blocks_page(page, SQUARE, robot=ROBOT)
    before = blocks_of(page)
    page.eval("window.__scripts = () => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.js')).length")
    open_dialog(page)
    share.shot(page, "window-1280")
    check("the window has the button, and says what the picture is for",
          not page.eval(f"{T('share-picture')}.disabled") and text(page, "share-picture-said") == "To print, or to send.",
          text(page, "share-picture-said"))
    box = page.eval(f"(() => {{ const d = {T('share-dialog')}; return [d.scrollHeight - d.clientHeight, d.scrollWidth - d.clientWidth]; }})()")
    check("the window still needs no scrolling at 1280 x 720", max(box) <= 1, repr(box))
    scripts = page.eval("window.__scripts()")
    light, said = picture(page, "square-light")
    check("one press saves one picture, and the page says where", light is not None and said == "Saved in Downloads.", said)
    if light is None:
        return
    check("what draws it came with the press", page.eval("window.__scripts()") > scripts)
    check("it is on white, and a canvas of an older iPhone holds it",
          light.getpixel((0, 0)) == (255, 255, 255) and light.width * light.height <= 4096 * 4096, repr(light.size))
    check("the blocks are on it, in their colours", has(light, (180, 83, 9)) > 50_000 and has(light, (162, 28, 175)) > 50_000,
          repr([has(light, (180, 83, 9)), has(light, (162, 28, 175))]))
    code_is_right(page, light, "in English")
    check("the page's blocks are as they were", blocks_of(page) == before)
    check("nothing is left in the page", page.eval("document.querySelectorAll('.injectionDiv').length") == 1
          and page.eval(WS_BLOCKS) == page.eval("document.querySelectorAll('.blocklyDraggable:not(.blocklyFlyout *)').length"))
    close_dialog(page)

    # The page's state is not on it: a chosen block, the zoom, the dark theme.
    size(page, 1280, 720, dark=True)
    page.click(BEEP)
    chosen = page.eval("document.querySelectorAll('.blocklySelected').length")
    open_dialog(page)
    dark, _ = picture(page, "square-dark")
    check("with a block chosen and in the dark theme it is the same picture", chosen == 1 and dark is not None and same(light, dark), repr(chosen))
    code_is_right(page, dark, "in the dark theme")
    close_dialog(page)
    # The page's keys still go to its own blocks.
    page.click(BEEP)
    count = page.eval(WS_BLOCKS)
    share.key(page, "Delete", 46)
    page.wait(0.5)
    gone = page.eval(WS_BLOCKS)
    page.click(T("undo"))
    check("afterwards a block is still taken away with Delete, and Undo brings it back",
          gone == count - 1 and page.eval(WS_BLOCKS) == count, repr([count, gone, page.eval(WS_BLOCKS)]))
    size(page, 1280, 720)

    # The blocks in Thai.
    page.go(f"{BASE}/docs")
    page.eval(f"localStorage.setItem({json.dumps(share.LOCALE)}, 'th')")
    page.eval(f"localStorage.setItem({json.dumps(BLOCK_WORDS)}, 'translated')")
    page.go(f"{BASE}/blocks")
    share.ready(page)
    open_dialog(page)
    thai, said = picture(page, "square-thai")
    check("with the blocks in Thai it is another picture, and the page says so in Thai",
          thai is not None and not same(thai, light) and "บันทึกไว้" in said, said)
    code_is_right(page, thai, "in Thai")
    close_dialog(page)


def parts_and_tabs(page):
    blocks_page(page, with_loose(), name="Parts", robot=ROBOT)
    open_dialog(page)
    image, _ = picture(page, "parts")
    check("the motor's picture is on its block, and the lights are lit",
          image is not None and has(image, (103, 206, 240), 24) > 300 and has(image, (255, 235, 140), 24) > 300,
          repr(image and [has(image, (103, 206, 240), 24), has(image, (255, 235, 140), 24)]))
    check("a loose block is grey", image is not None and has(image, (110, 119, 129)) > 20_000)
    code_is_right(page, image, "with every part")
    close_dialog(page)
    page.click(T("tab-dance"))
    page.wait(0.5)
    open_dialog(page)
    check("a tab with no blocks has the button off, with its reason",
          page.eval(f"{T('share-picture')}.disabled") and text(page, "share-picture-said") == "This tab has no blocks yet.",
          text(page, "share-picture-said"))
    close_dialog(page)


def long_ones(page):
    blocks_page(page, long_program(12), name="A long walk", robot=ROBOT)
    open_dialog(page)
    image, said = picture(page, "long")
    check("a long program is in columns on one sheet, and the page says that it is small on paper",
          image is not None and "small on A4" in said and max(image.size) / min(image.size) < 1.8 and image.width * image.height <= 4096 * 4096,
          f"{said} {image and image.size}")
    code_is_right(page, image, "a long one")
    close_dialog(page)
    some = random.Random(1)
    blocks_page(page, program(*[move(some.randint(1, 99_999)) for _ in range(300)]), name="Longer still", robot=ROBOT)
    open_dialog(page)
    if page.rect(T("share-qr")):
        check("the program is too big for a code", False)
    image, said = picture(page, "no-code")
    check("one too big for a code is a picture without one", image is not None and code_in(image) is None and "Saved" in said, said)
    close_dialog(page)


def on_a_phone(page):
    page.send("Emulation.setDeviceMetricsOverride", {**PHONE, "deviceScaleFactor": 1, "mobile": True})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "pointer", "value": "coarse"}, {"name": "prefers-reduced-motion", "value": "reduce"}]})
    blocks_page(page, SQUARE, robot=ROBOT)
    page.eval("""(() => {
      window.__shared = [];
      window.__answer = null;
      navigator.canShare = (what) => !!what.files;
      navigator.share = async (what) => {
        window.__shared.push(what.files.map((file) => [file.name, file.type, file.size > 10000]));
        if (window.__answer) throw new DOMException('no', window.__answer);
      };
    })()""")
    open_dialog(page)
    page.eval(f"{T('share-picture')}.scrollIntoView({{ block: 'end' }})")
    share.shot(page, "window-390")
    rect = page.rect(T("share-picture"))
    check("on a phone the button is 44 px high, and nothing scrolls sideways",
          rect[3] >= 44 and page.eval("document.documentElement.scrollWidth <= window.innerWidth"), repr(rect))
    said = press(page)
    check("on a phone the picture goes to the share sheet as a file, and the page says nothing more",
          page.eval("window.__shared") == [[["Square dance.png", "image/png", True]]] and page.eval("window.__pictures.length") == 0
          and said == "To print, or to send.", repr([page.eval("window.__shared"), said]))
    page.eval("window.__answer = 'AbortError'")
    said = press(page)
    check("closed without choosing, nothing is said or saved", page.eval("window.__pictures.length") == 0 and said == "To print, or to send.", said)
    page.eval("window.__answer = 'NotAllowedError'")
    said = press(page)
    check("a sheet that refuses: it is saved instead", page.eval("window.__pictures.length") == 1 and said == "Saved in Downloads.", said)
    close_dialog(page)


def in_an_app(page):
    """Inside an app that saves no file (ADR 0049): never "saved"."""
    page.send("Emulation.setUserAgentOverride", {"userAgent": LINE, "platform": "Linux armv81"})
    blocks_page(page, SQUARE, robot=ROBOT)
    open_dialog(page)
    said = press(page)
    share.shot(page, "in-an-app")
    check("inside an app that saves no file the page does not say that it was saved",
          "Saved" not in said and page.rect(T("refused-file")) is not None, said)


def for_this_computer(page):
    """At http://127.0.0.1, whose link opens nowhere else: a picture goes home, so it has no code."""
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": KEEP})
    size(page, 1280, 720)
    share.BASE = SERVED
    try:
        blocks_page(page, SQUARE, robot=ROBOT)
        open_dialog(page)
        check("where only this computer can open the link, the window says so before",
              "Without the QR code" in text(page, "share-picture-said") and page.rect(T("share-qr")) is not None,
              text(page, "share-picture-said"))
        image, said = picture(page, "only-here")
        share.shot(page, "only-here-window")
        check("the picture has the blocks and no code, and the page says both",
              image is not None and has(image, (180, 83, 9)) > 50_000 and code_in(image) is None
              and said == "Saved in Downloads. Without the QR code: it would open only here.", said)
        close_dialog(page)
    finally:
        share.BASE = BASE


def from_elsewhere(page):
    """A program can name another site as the address of a picture on a block (⊕ on "define"). On the
    page the site's rules (CSP) stop it; what draws the picture must not even ask. In a tab of its
    own, since the browser reports each address that the rules stop."""
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": KEEP})
    size(page, 1280, 720)
    for address in ("/\\elsewhere.example/a.png", "//elsewhere.example/a.png"):
        saved = json.loads(json.dumps(SQUARE))
        saved["tabs"][0]["workspace"]["blocks"]["blocks"].append(
            {"type": "mp_func_define", "x": 500, "y": 60, "fields": {"NAME": "dance", "ADD": address}})
        blocks_page(page, saved, robot=ROBOT)
        # The block is there; whether the page itself keeps such an address is another matter.
        page.until("[...document.querySelectorAll('.blocklyBlockCanvas .blocklyText')].some((each) => each.textContent.trim() === 'dance')", timeout=20)
        page.eval("""(() => {
          window.__asked = [];
          const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
          Object.defineProperty(HTMLImageElement.prototype, 'src', {
            ...src, set(value) { window.__asked.push(String(value)); src.set.call(this, value); } });
        })()""")
        open_dialog(page)
        image, said = picture(page, "elsewhere")
        asked = [each for each in page.eval("window.__asked") if not each.startswith("data:")]
        check(f"a picture said to be at {address} is not asked for, and the rest is made",
              image is not None and "Saved" in said and asked and not any("elsewhere" in each for each in asked),
              repr([said, asked]))
        close_dialog(page)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9362"))
    profile = tempfile.mkdtemp(prefix="matpilot-picture-profile-")
    browser = share.start(chrome, port, profile)
    try:
        at_home = functools.partial(dp.PageAt, address=BASE, base=SERVED)
        page = dp.open_page(port, at_home)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": KEEP})
        for step in (on_a_computer, parts_and_tabs, long_ones, on_a_phone, in_an_app):
            step(page)
        errors = page.errors()
        check("no page errors", not errors, "; ".join(errors))
        urls = [event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"]
        others = sorted({url[:120] for url in urls if not url.startswith((BASE, "blob:", "data:", "about:"))})
        check("no request to another origin", urls and not others, repr(others))
        # A Blocks page left open would keep its own program over the next one's.
        page.go("about:blank")
        from_elsewhere(dp.open_page(port, at_home))
        for_this_computer(dp.open_page(port))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
