#!/usr/bin/env python3
"""Takes the Docs' screenshots (public/docs/*.webp) and writes where their parts are
(src/components/docs/pictures.ts), so the numbered marks in the Docs follow the pictures. With
--thumbs-only it takes each Learn level's picture for the map instead (public/learn-thumbs/
<level>.webp): the level's 3D view as it opens.

A maintainer's tool, run on a computer with a browser; the site never runs it. Retake the
pictures after a change to a page the Docs show:

    docker compose run --rm dev pnpm build          # the site in out/
    python3 scripts/docs-pictures/serve.py out 3399 &   # serve it like a static host
    python3 scripts/docs-pictures/docs_pictures.py http://127.0.0.1:3399
    docker compose run --rm dev pnpm format          # tidy pictures.ts

Some pictures only, by the functions that take them; the others' entries stay in pictures.ts:

    python3 scripts/docs-pictures/docs_pictures.py http://127.0.0.1:3399 --only learn_map_picture

The Learn map's picture shows unit 1's lesson clip (ADR 0030): its tile's picture is in git, so the
clips themselves are not needed for it.

The Learn levels' pictures are taken on their own, all or some (after a change to a level, the
course robot or the 3D view). Take them first, then build again, so the site, and the Docs'
picture of the Learn map, have them:

    python3 scripts/docs-pictures/docs_pictures.py http://127.0.0.1:3399 --thumbs-only
    python3 scripts/docs-pictures/docs_pictures.py http://127.0.0.1:3399 --thumbs-only moves-1 loops-2
    docker compose run --rm dev pnpm build

Needs Python 3.10+, the `websocket-client` and `Pillow` packages, and Chromium or Chrome
(`--chrome`, or the CHROME environment variable). It starts its own headless browser with a
fresh profile, so it never touches anyone's programs; the browser's DevTools port is 9339, or
`--port` when that one is in use. The 3D view needs WebGL; the software renderer (SwiftShader)
flags below give it one without a graphics card.

On another computer or in a container: the site's words use the computer's own fonts (the pictures
in git have Noto Sans), so give it the same ones, and a network, or the top bar says "No internet".
Unchanged pages then come out the same to the pixel: keep only the pictures that changed.

The two files beside this script are MatPilot's own: driving-base.mpd, an LDraw driving base
written by hand (ADR 0017's test model), and practice-mat.pdf, a plain practice mat with a black
line, a second line crossing it, a start area and a red square (see lines_pictures).
"""

import argparse
import base64
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

import websocket
from PIL import Image, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT_DIR = os.path.join(ROOT, "public", "docs")
INDEX = os.path.join(ROOT, "src", "components", "docs", "pictures.ts")
PORT = 9339
WIDTH, HEIGHT = 1280, 800

ROBOT = {
    "id": "r-docs", "name": "Rover", "notes": "", "body": {"widthMm": 160, "lengthMm": 200, "heightMm": 120, "axleFromBackMm": 70},
    "wheels": {"diameterMm": 56, "widthMm": 14, "trackMm": 112},
    "drive": {"left": "A", "right": "B", "mirrored": "left", "motor": "spike-medium"},
    "motors": [], "sensors": [{"type": "color", "port": "D", "xMm": 110, "yMm": 0, "facing": "down"}],
    "speed": {"mode": "auto"}, "massG": None, "drift": {"perMetreMm": None, "per90Deg": None},
}
# The same robot with two colour sensors looking down, D on its left and C on its right, 32 mm
# apart: about 1.5 times the practice mat's 20 mm line, as the Docs advise for following between
# two sensors (src/lib/robots/line-program.ts, spacingAdvice).
LINE_ROBOT = {
    **ROBOT, "id": "r-line", "name": "Line Rover",
    "sensors": [{"type": "color", "port": "D", "xMm": 110, "yMm": 16, "facing": "down"},
                {"type": "color", "port": "C", "xMm": 110, "yMm": -16, "facing": "down"}],
}
# Two colour sensors 80 mm apart, for Line up: the further apart they are, the squarer it ends
# (the same stopping error at each sensor turns the robot less).
WIDE_ROBOT = {
    **ROBOT, "id": "r-wide", "name": "Wide Rover",
    "sensors": [{"type": "color", "port": "D", "xMm": 110, "yMm": 40, "facing": "down"},
                {"type": "color", "port": "C", "xMm": 110, "yMm": -40, "facing": "down"}],
}
# An example drift for How sure (a made-up robot, as ADR 0021's mockup used): 20 mm per metre and
# 2° per quarter turn.
EXAMPLE_DRIFT = {"perMetreMm": 20, "per90Deg": 2}


def robots_store(*robots, open_id="r-docs"):
    """The Robots page's saved robots (localStorage), as a JavaScript string literal."""
    return json.dumps(json.dumps({"robots": list(robots), "openId": open_id}))


def colour(value):
    return {"shadow": {"type": "mp_color", "fields": {"COLOR": value}}}


def statements(*blocks):
    out = None
    for block in reversed(blocks):
        out = {**block, "next": {"block": out}} if out else block
    return {"block": out}


SWITCH = {
    "type": "mp_switch", "id": "docs-switch", "extraState": {"cases": 3},
    "inputs": {
        "VALUE": {"block": {"type": "mp_sensor_color", "fields": {"PORT": "D"}}},
        "CASE0": colour("RED"), "CASE1": colour("BLUE"), "CASE2": colour("YELLOW"),
        "DO0": statements({"type": "mp_move_stop"}),
        "DO1": statements({"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}}),
        "DO2": statements({"type": "mp_light_button", "fields": {"COLOR": "YELLOW"}}),
        "ELSE": statements({"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}}),
    },
}


def program(*blocks):
    return {"tabs": [{"id": "main", "name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": statements(*blocks)}]}}}], "active": "main"}


SWITCH_PROGRAM = program({"type": "mp_forever", "inputs": {"DO": {"block": SWITCH}}})
# "at the same time" (ADR 0025): drive to the parcel while the claw's motor opens.
TASKS_PROGRAM = program({
    "type": "mp_at_once", "id": "docs-tasks", "fields": {"MODE": "ALL"}, "extraState": {"parts": 2},
    "inputs": {
        "DO0": statements({"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
                           "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 300}}}}}),
        "DO1": statements({"type": "mp_motor_run_for", "fields": {"PORT": "C", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
                           "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 90}}}}}),
    },
}, {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}})
# "when …" (ADR 0025, D1 C): drive for 3 seconds, and beep at each red line on the way.
WHEN_PROGRAM = {"tabs": [{"id": "main", "name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 40, "next": statements(
        {"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}},
        {"type": "mp_wait_seconds", "inputs": {"SECONDS": {"shadow": {"type": "math_number", "fields": {"NUM": 3}}}}},
        {"type": "mp_move_stop"})},
    {"type": "mp_when", "id": "docs-when", "x": 40, "y": 300,
     "inputs": {"CONDITION": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "D", "COLOR": "RED"}}}},
     "next": statements({"type": "mp_sound_beep"})},
]}}}], "active": "main"}
# Lists (ADR 0041): a route is a list of turns, driven with "for each".
def add_to_route(degrees, **more):
    return {"type": "mp_list_add", **more, "fields": {"LIST": {"id": "v-route"}},
            "inputs": {"VALUE": {"shadow": {"type": "math_number", "fields": {"NUM": degrees}}}}}


LISTS_PROGRAM = {"tabs": [{"id": "main", "name": "main", "workspace": {
    "blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": statements(
        add_to_route(90), add_to_route(-90, id="docs-add"), add_to_route(90),
        {"type": "mp_list_each", "id": "docs-each", "fields": {"ITEM": {"id": "v-item"}, "LIST": {"id": "v-route"}},
         "inputs": {"DO": statements(
             {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
              "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 100}}}}},
             {"type": "mp_move_turn", "inputs": {"ANGLE": {"block": {"type": "variables_get", "fields": {"VAR": {"id": "v-item"}}}}}})}})}]},
    "variables": [{"name": "route", "id": "v-route", "type": "list"}, {"name": "item", "id": "v-item"}]}}], "active": "main"}
PATH_PROGRAM = program(
    {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 400}}}}},
    {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": -90}}}}},
    {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 250}}}}},
)

WS = "document.querySelector('[data-testid=blocks-workspace]')"
DROPDOWN_OPEN = ("(() => { const d = document.querySelector('.blocklyDropDownDiv'); return !!d && getComputedStyle(d).display !== 'none'"
                 " && d.querySelector('.mp-picker') !== null && getComputedStyle(d).opacity !== '0'; })()")


class Page:
    """A page in headless Chromium over the DevTools protocol."""

    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=60, suppress_origin=True)
        self.next_id = 0
        self.events = []
        for domain in ("Page", "Runtime", "Network", "DOM"):
            self.send(f"{domain}.enable")
        self.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
        self.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}, {"name": "prefers-reduced-motion", "value": "reduce"}]})
        # The site chooses Thai on a device that keeps Thailand's time (ADR 0029, D3), as this
        # machine does: the pictures and the checks are of the English site, so keep UTC here.
        self.send("Emulation.setTimezoneOverride", {"timezoneId": os.environ.get("MATPILOT_TIMEZONE", "UTC")})
        # A Learn level on a device that draws 3D slowly goes over to a view from above (ADR 0054):
        # these pictures and checks are of the 3D view, on machines without a graphics chip.
        self.keep_3d = self.send("Page.addScriptToEvaluateOnNewDocument", {"source": "try { sessionStorage.setItem('matpilot.view-3d.tab', 'always'); } catch {}"})["identifier"]

    def send(self, method, params=None):
        self.next_id += 1
        ident = self.next_id
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        while True:
            message = json.loads(self.ws.recv())
            if message.get("id") == ident:
                if "error" in message:
                    raise RuntimeError(f"{method}: {message['error']}")
                return message.get("result", {})
            self.heard(message)

    def heard(self, message):
        """One message of the browser's own, no answer to anything asked."""
        self.events.append(message)

    def wait(self, seconds):
        self.ws.settimeout(seconds)
        try:
            while True:
                self.heard(json.loads(self.ws.recv()))
        except websocket.WebSocketTimeoutException:
            pass
        finally:
            self.ws.settimeout(60)

    def eval(self, expression):
        result = self.send("Runtime.evaluate", {"expression": expression, "awaitPromise": True, "returnByValue": True, "userGesture": True})
        if "exceptionDetails" in result:
            raise RuntimeError(f"{expression[:100]}: {result['exceptionDetails'].get('exception', {}).get('description')}")
        return result["result"].get("value")

    def until(self, expression, timeout=30):
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.eval(expression):
                return
            self.wait(0.1)
        raise TimeoutError(expression)

    def go(self, url):
        self.send("Page.navigate", {"url": url})
        self.until("document.readyState === 'complete'")
        self.wait(0.5)

    def rect(self, selector_js):
        """[x, y, width, height] of an element, or None."""
        return self.eval(f"(() => {{ const el = {selector_js}; if (!el) return null; const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }})()")

    def click(self, selector_js):
        box = self.rect(selector_js)
        if not box:
            raise RuntimeError(f"nothing to click: {selector_js}")
        x, y = box[0] + box[2] / 2, box[1] + box[3] / 2
        for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
            self.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left", "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
        self.wait(0.5)

    def set_file(self, testid, path):
        doc = self.send("DOM.getDocument", {"depth": -1})
        node = self.send("DOM.querySelector", {"nodeId": doc["root"]["nodeId"], "selector": f"[data-testid={testid}]"})
        self.send("DOM.setFileInputFiles", {"nodeId": node["nodeId"], "files": [path]})

    def set_value(self, testid, value, kind="HTMLInputElement", event="input"):
        self.eval(f"""(() => {{ const el = document.querySelector('[data-testid={testid}]');
          Object.getOwnPropertyDescriptor({kind}.prototype, 'value').set.call(el, {json.dumps(value)});
          el.dispatchEvent(new Event({json.dumps(event)}, {{ bubbles: true }})); }})()""")
        self.wait(0.3)

    def shot(self, clip=None, beyond=False):
        """A PNG of `clip` ([x, y, width, height] in the window, as rect() gives them). `beyond`
        also draws what is below the window, for a clip taller than it on a page that scrolls."""
        params = {"format": "png"}
        if beyond:
            params["captureBeyondViewport"] = True
        if clip:
            # The protocol's clip is in page coordinates: add how far the page is scrolled.
            sx, sy = self.eval("[window.scrollX, window.scrollY]")
            params["clip"] = {"x": clip[0] + sx, "y": clip[1] + sy, "width": clip[2], "height": clip[3], "scale": 1}
        return Image.open(io.BytesIO(base64.b64decode(self.send("Page.captureScreenshot", params)["data"])))

    def errors(self):
        out = []
        for event in self.events:
            method, params = event.get("method"), event.get("params", {})
            if method == "Runtime.exceptionThrown":
                out.append(params["exceptionDetails"].get("text", ""))
            elif method == "Runtime.consoleAPICalled" and params.get("type") == "error":
                out.append(" ".join(str(a.get("value", a.get("description", ""))) for a in params["args"]))
        return out


class PageAt(Page):
    """A page that finds the built site at `address`, such as https://matpilot.org or the one of a
    computer in a school's room, though it is served at `base`: what the browser asks of `address` is
    answered from there. What browsers allow a page, and what the page says, goes by its address
    (src/lib/compat/address.ts). A Web Worker's own requests are not answered.

        open_page(port, functools.partial(PageAt, address="https://matpilot.org", base=base))
    """

    def __init__(self, ws_url, address, base):
        self.address, self.base = address, base
        super().__init__(ws_url)
        self.send("Fetch.enable", {"patterns": [{"urlPattern": f"{address}/*"}]})

    def heard(self, message):
        if message.get("method") != "Fetch.requestPaused":
            return super().heard(message)
        asked = message["params"]["request"]["url"]
        try:
            answer = urllib.request.urlopen(self.base + asked[len(self.address):], timeout=BROWSER_WAIT_S)
        except urllib.error.HTTPError as refused:
            answer = refused
        with answer:
            content = base64.b64encode(answer.read()).decode()
            kind = answer.headers.get("Content-Type", "application/octet-stream")
        # Not with send(), which waits for its answer: this is heard while something else is awaited.
        self.next_id += 1
        self.ws.send(json.dumps({"id": self.next_id, "method": "Fetch.fulfillRequest", "params": {
            "requestId": message["params"]["requestId"], "responseCode": answer.status,
            "responseHeaders": [{"name": "Content-Type", "value": kind}], "body": content}}))


# How long headless Chromium may take to start, open a tab and stop. Ten seconds was too short on
# a busy machine (a load average of 15 to 27, 2026-12-21): the scripts stopped with "Command …
# timed out after 10 seconds", Chromium still closing after every check had run.
BROWSER_WAIT_S = 30


def stay_here(base=""):
    """A flag for Chromium that keeps every request of its on this computer, but those to the site
    being checked (`base`): any other name, and any other address, is "not found", so what a check's
    stand-in for another site misses fails and is not sent."""
    hosts = dict.fromkeys(["127.0.0.1", "localhost", urllib.parse.urlsplit(base).hostname or "localhost"])
    return "--host-resolver-rules=" + " , ".join(["MAP * ~NOTFOUND", *(f"EXCLUDE {host}" for host in hosts)])


def open_page(port, kind=None):
    """A new tab in the headless Chromium whose DevTools are on `port`, once it answers. A script
    with a Page of its own (a subclass that does more) names it as `kind`: it gets a plain Page
    otherwise."""
    deadline = time.time() + BROWSER_WAIT_S
    while True:
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
            break
        except OSError:
            if time.time() > deadline:
                raise RuntimeError(f"Chromium did not answer on port {port} in {BROWSER_WAIT_S} s")
            time.sleep(0.1)
    return new_page(port, kind)


def new_page(port, kind=None):
    """Another tab in the headless Chromium whose DevTools are on `port`, as a `kind` (open_page)."""
    request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
    return (kind or Page)(json.loads(urllib.request.urlopen(request, timeout=BROWSER_WAIT_S).read())["webSocketDebuggerUrl"])


def stop_browser(browser):
    """Stops headless Chromium (its Popen): asked to close, then killed if it has not."""
    browser.terminate()
    try:
        browser.wait(timeout=BROWSER_WAIT_S)
    except subprocess.TimeoutExpired:
        browser.kill()
        browser.wait()


# A QR code's sizes up to version 6: its bytes, then for each error level how many of them correct
# errors in each block, and how many blocks there are (ISO/IEC 18004, Tables 7 and 9).
QR_BYTES = (26, 44, 70, 100, 134, 172)
QR_BLOCKS = {"L": ((7, 1), (10, 1), (15, 1), (20, 1), (26, 1), (18, 2)), "M": ((10, 1), (16, 1), (26, 1), (18, 2), (24, 2), (16, 4)),
             "Q": ((13, 1), (22, 1), (18, 2), (26, 2), (18, 4), (24, 4)), "H": ((17, 1), (28, 1), (22, 2), (16, 4), (22, 4), (28, 4))}
QR_MASKS = (lambda r, c: (r + c) % 2, lambda r, c: r % 2, lambda r, c: c % 3, lambda r, c: (r + c) % 3,
            lambda r, c: (r // 2 + c // 3) % 2, lambda r, c: r * c % 2 + r * c % 3,
            lambda r, c: (r * c % 2 + r * c % 3) % 2, lambda r, c: ((r + c) % 2 + r * c % 3) % 2)


def qr_text(picture):
    """What a QR code on a screenshot says, read from its squares as the standard tells: a small one
    (up to version 6) of plain bytes, upright, with nothing else dark in the picture. It corrects no
    errors, so a single wrong square shows."""
    dark = picture.convert("L").point([1] * 128 + [0] * 128)
    left, top, right, bottom = dark.getbbox()
    row = [dark.getpixel((x, top + 1)) for x in range(left, right)]
    square = row.index(0) / 7  # its first corner begins with seven dark ones
    size = round((right - left) / square)
    wide, high = (right - left) / size, (bottom - top) / size
    grid = [[dark.getpixel((int(left + (c + 0.5) * wide), int(top + (r + 0.5) * high))) for c in range(size)] for r in range(size)]
    version = (size - 17) // 4
    if size != 17 + 4 * version or not 1 <= version <= 6 or abs(wide - high) * size > 2:
        raise ValueError(f"no small QR code: {size} squares")
    said = [grid[8][c] for c in (0, 1, 2, 3, 4, 5, 7, 8)] + [grid[r][8] for r in (7, 5, 4, 3, 2, 1, 0)]
    about = int("".join(map(str, said)), 2) ^ 0b101010000010010
    level, mask = "MLHQ"[about >> 13], QR_MASKS[about >> 10 & 7]
    middle = size - 7  # of the one small square inside, from version 2 on

    def fixed(r, c):
        corner = (r < 9 and c < 9) or (r < 9 and c >= size - 8) or (r >= size - 8 and c < 9)
        return corner or r == 6 or c == 6 or (version > 1 and abs(r - middle) <= 2 and abs(c - middle) <= 2)

    bits, up = [], True
    for column in (c for c in range(size - 1, 0, -2)):
        column -= column <= 6  # the line of dots is jumped over
        for r in (range(size - 1, -1, -1) if up else range(size)):
            bits += [grid[r][c] ^ (mask(r, c) == 0) for c in (column, column - 1) if not fixed(r, c)]
        up = not up
    sent = [int("".join(str(int(bit)) for bit in bits[at:at + 8]), 2) for at in range(0, len(bits) - 7, 8)]
    correcting, blocks = QR_BLOCKS[level][version - 1]
    data = QR_BYTES[version - 1] - correcting * blocks
    short, longer = data // blocks, data % blocks  # the last blocks have one more
    lengths = [short + (block >= blocks - longer) for block in range(blocks)]
    parts, at = [[] for _ in range(blocks)], 0
    for place in range(max(lengths)):
        for block in range(blocks):
            if place < lengths[block]:
                parts[block].append(sent[at])
                at += 1
    stream = "".join(f"{byte:08b}" for part in parts for byte in part)
    if stream[:4] != "0100":
        raise ValueError("not plain bytes")
    count = int(stream[4:12], 2)
    return bytes(int(stream[12 + 8 * each:20 + 8 * each], 2) for each in range(count)).decode()


def by_testid(testid):
    return f"document.querySelector('[data-testid={testid}]')"


def by_text(selector, text):
    return f"[...document.querySelectorAll({json.dumps(selector)})].find(e => e.textContent.replace(/\\u00a0/g, ' ').trim() === {json.dumps(text)})"


class Pictures:
    def __init__(self, base):
        self.base = base
        self.index = {}

    def save(self, name, page, clip=None, marks=None, beyond=False):
        """Saves a screenshot (of `clip`, else the window) and its marks, as % of the picture."""
        clip = clip or [0, 0, WIDTH, HEIGHT]
        clip = [max(0, round(clip[0])), max(0, round(clip[1])), round(clip[2]), round(clip[3])]
        image = page.shot(clip, beyond).convert("RGB")
        image.save(os.path.join(OUT_DIR, f"{name}.webp"), "WEBP", quality=82, method=6)
        placed = {}
        for key, point in (marks or {}).items():
            if point is None:
                raise RuntimeError(f"{name}: no place for the mark {key}")
            x, y = point
            spot = [round((x - clip[0]) / clip[2] * 100, 1), round((y - clip[1]) / clip[3] * 100, 1)]
            if not all(0 <= value <= 100 for value in spot):
                raise RuntimeError(f"{name}: the mark {key} is outside the picture ({spot})")
            placed[key] = spot
        self.index[name] = {"file": f"{name}.webp", "width": image.width, "height": image.height, "marks": placed}
        print(f"{name}: {image.width}×{image.height}, marks {sorted(placed)}", flush=True)


def beside(page, selector_js, side, gap=22):
    """A spot just outside an element's text or box: "left", "right", "above" or "below"."""
    box = page.eval(f"""(() => {{ const el = {selector_js}; if (!el) return null;
      const range = document.createRange(); range.selectNodeContents(el);
      const text = range.getBoundingClientRect(), all = el.getBoundingClientRect();
      const r = text.width > 0 && el.children.length === 0 ? text : all;
      return [r.x, r.y, r.width, r.height]; }})()""")
    if not box:
        return None
    x, y, w, h = box
    return {"left": [x - gap, y + h / 2], "right": [x + w + gap, y + h / 2],
            "above": [x + w / 2, y - gap], "below": [x + w / 2, y + h + gap]}[side]


def centre(page, selector_js, dx=0.5, dy=0.5):
    box = page.rect(selector_js)
    return None if not box else [box[0] + box[2] * dx, box[1] + box[3] * dy]


def union(*boxes, pad=16):
    boxes = [b for b in boxes if b]
    x0 = min(b[0] for b in boxes) - pad
    y0 = min(b[1] for b in boxes) - pad
    x1 = max(b[0] + b[2] for b in boxes) + pad
    y1 = max(b[1] + b[3] for b in boxes) + pad
    x0, y0 = max(0, x0), max(0, y0)
    return [x0, y0, min(WIDTH, x1) - x0, y1 - y0]


def open_blocks(page, base, saved=None, python=True, robots=None, robot=None, keep=None):
    """/blocks with only `saved` (a program), `robots` (robots_store()) and the program's `robot`
    (a robot's profile, kept as the program's own copy) kept in the browser, and `keep`'s other
    keys and values."""
    # From a file of the site, not a page: an open Blocks page in Thai would see its language go,
    # make its blocks again and keep them over the program put there below.
    page.go(f"{base}/robots.txt")
    page.eval("localStorage.clear()")
    for key, value in (keep or {}).items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")
    if robots:
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {robots})")
    if saved:
        page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(saved))})")
    if robot:
        meta = {"name": "Docs", "github": None, "robot": robot}
        page.eval(f"localStorage.setItem('matpilot.blocks.program.v1', {json.dumps(json.dumps(meta))})")
    page.eval(f"localStorage.setItem('matpilot.blocks.python-panel.v1', {json.dumps('open' if python else 'closed')})")
    page.go(f"{base}/blocks")
    page.until(f"{WS}?.dataset.status === 'ready'")
    page.wait(1.2)


def from_the_top(page, clip):
    """The clip from the block area's top edge down: the Python panel's row of tools begins there, and
    a clip from the blocks' own top would cut through it."""
    top = page.rect(WS)[1]
    return [clip[0], top, clip[2], clip[1] + clip[3] - top]


def blocks_page_picture(page, pictures, base):
    """The Blocks page with its starter program and the Python beside it. A new program starts with
    the robot last opened on the Robots page (ADR 0016, amendment of 2026-12-18), so the page has
    one, and the ports it uses show beside the Robot choice."""
    open_blocks(page, base, robots=robots_store(ROBOT))
    start = by_text("svg.blocklySvg .blocklyBlockCanvas text", "when the program starts")
    # Each mark sits just beside what it points at, so it does not hide its words.
    pictures.save("blocks-page", page, marks={
        "search": beside(page, by_testid("block-search"), "right"),
        "categories": beside(page, "document.querySelector('.blocklyToolboxCategoryLabel')", "right"),
        "start": beside(page, start, "right"),
        "run": beside(page, by_testid("run"), "below"),
        "try": beside(page, by_testid("try-on-screen"), "below"),
        "upload": beside(page, by_testid("upload"), "below"),
        "connect": beside(page, "document.querySelector('.button-connect')", "below"),
        "devices": beside(page, by_testid("device-bar") + ".querySelector('p') ?? " + by_testid("device-bar"), "right"),
        "view": centre(page, "document.querySelector('.segmented')", 0.0, 1.0),
        "python": centre(page, by_testid("python-code"), 0.6, 0.12),
        "undo": beside(page, by_testid("undo"), "below"),
        "save": beside(page, by_testid("save"), "below"),
        "tabs": beside(page, by_testid("tab-add"), "right"),
        "robot": beside(page, by_testid("robot-picker"), "left"),
        "panes": beside(page, by_testid("toggle-monitor"), "above"),
        "help": beside(page, by_testid("blocks-help"), "right"),
    })


def conditions_picture(page, pictures, base):
    """The Conditions category open."""
    open_blocks(page, base)
    page.click(by_text(".blocklyToolboxCategoryLabel", "Conditions"))
    page.wait(0.8)
    flyout = page.rect("[...document.querySelectorAll('svg.blocklyFlyout')].find(f => f.getBoundingClientRect().width > 0 && getComputedStyle(f).display !== 'none')")
    toolbox = page.rect("document.querySelector('.blocklyToolbox')")
    pictures.save("blocks-conditions", page, clip=[toolbox[0], toolbox[1], flyout[0] + flyout[2] - toolbox[0], min(HEIGHT - toolbox[1], 640)])


def blocks_pictures(page, pictures, base):
    blocks_page_picture(page, pictures, base)
    conditions_picture(page, pictures, base)

    # A switch on the colour sensor, its ⊕, and its Python: the whole program, and its Python from
    # the line that reads the colour.
    open_blocks(page, base, SWITCH_PROGRAM)
    line_js = f"[...{by_testid('python-code')}.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.includes('switch_value'))[0]?.parentElement"
    page.eval(f"{line_js}.scrollIntoView({{ block: 'start' }})")
    page.wait(0.4)
    program = page.rect(by_text("svg.blocklySvg .blocklyBlockCanvas text", "when the program starts") + ".closest('g.blocklyDraggable')")
    python = page.rect(by_testid("python-code"))
    plus = centre(page, "[...document.querySelectorAll('g[data-id=\"docs-switch\"] image')].find(i => (i.getAttribute('xlink:href') || i.getAttribute('href') || '').includes('M12%208v8'))")
    line = centre(page, line_js, 0.35, 0.5)
    clip = union(program, [python[0], program[1], python[2], program[3]], pad=12)
    pictures.save("blocks-switch", page, clip=from_the_top(page, clip), marks={"plus": plus, "python": line})

    # The turn dial.
    page.click(by_text("svg.blocklySvg .blocklyBlockCanvas text", "right 90°"))
    page.until(DROPDOWN_OPEN, timeout=5)
    page.wait(0.4)
    pictures.save("blocks-turn", page, clip=union(page.rect("document.querySelector('.blocklyDropDownDiv')"), pad=0))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape"})
    page.wait(0.3)

    blocks_port_picture(page, pictures, base)
    tasks_picture(page, pictures, base)
    when_picture(page, pictures, base)
    lists_picture(page, pictures, base)
    debug_picture(page, pictures, base)


def blocks_port_picture(page, pictures, base):
    """The port picker, on the colour sensor's port of the switch program, for a robot with two
    colour sensors: each of the robot's ports says what it is (ADR 0016, amendment "the port picker
    names the robot's devices")."""
    open_blocks(page, base, SWITCH_PROGRAM, robots=robots_store(LINE_ROBOT, open_id="r-line"), robot=LINE_ROBOT)
    page.click(by_text("svg.blocklySvg .blocklyBlockCanvas text", "D"))
    page.until(DROPDOWN_OPEN, timeout=5)
    page.wait(0.4)
    pictures.save("blocks-port", page, clip=union(page.rect("document.querySelector('.blocklyDropDownDiv')"), pad=0))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape"})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape"})
    page.wait(0.5)


# Debug on the real hub (ADR 0036): a program to step through, with a colour sensor to read.
DEBUG_PROGRAM = {"tabs": [{"id": "main", "name": "main", "workspace": {
    "blocks": {"languageVersion": 0, "blocks": [{
        "type": "mp_program", "id": "docs-start", "x": 40, "y": 40, "next": statements(
            {"type": "mp_move", "id": "docs-move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
             "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 200}}}}},
            {"type": "variables_set", "fields": {"VAR": {"id": "v-count"}},
             "inputs": {"VALUE": {"shadow": {"type": "math_number", "fields": {"NUM": 1}}}}},
            {"type": "mp_print", "inputs": {"VALUE": {"block": {"type": "mp_sensor_color", "fields": {"PORT": "C"}}}}},
        )}]},
    "variables": [{"name": "count", "id": "v-count"}]}}], "active": "main"}


def debug_picture(page, pictures, base):
    """The debug bar, paused before “move”, with a hub that is a fake inside the browser
    (scripts/e2e/fake_debug_hub.js, as scripts/e2e/blocks_debug.py uses it): no hub needed."""
    fake = open(os.path.join(ROOT, "scripts", "e2e", "fake_debug_hub.js"), encoding="utf-8").read()
    script = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": fake})["identifier"]
    try:
        open_blocks(page, base, DEBUG_PROGRAM, python=True)
        page.eval("Object.assign(window.__fakeHub, { steps: 4, script: [{ n: 0, values: ['count', 0, '#Cr', 44, '#Cc', 'Color.WHITE'] }, { n: 1 }, { n: 2 }, { n: 3 }] })")
        page.click("document.querySelector('.button-connect')")
        page.until(f"{by_testid('link-status')}?.dataset.status === 'ready'")
        page.click(by_testid("debug"))
        page.until(f"{by_testid('debug-bar')}?.dataset.phase === 'paused'")
        page.click(by_testid("debug-next"))
        page.until(f"{by_testid('debug-state')}?.textContent.includes('move')")
        page.wait(0.8)
        bar = page.rect(by_testid("debug-bar"))
        block = page.rect("document.querySelector('g[data-id=\"docs-move\"]')")
        clip = [0, 0, WIDTH, min(HEIGHT, max(bar[1] + bar[3], block[1] + block[3]) + 24)]
        pictures.save("blocks-debug", page, clip=clip, marks={
            "debug": beside(page, by_testid("debug"), "below"),
            "state": beside(page, by_testid("debug-state"), "left", gap=12),
            "next": beside(page, by_testid("debug-next"), "below"),
            "continue": beside(page, by_testid("debug-continue"), "below"),
            "values": beside(page, "document.querySelector('.debug-values-title')", "right"),
            "block": beside(page, "document.querySelector('g[data-id=\"docs-move\"] .blocklyText')", "right"),
        })
        page.click(by_testid("debug-stop"))
        page.until(f"{by_testid('debug-bar')}?.dataset.phase === 'ended'")
    finally:
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})


def python_line(words):
    """A Range over the line of the Python panel that holds `words`, to the end of that line. The
    panel is one <pre> of coloured parts with no element per line, so a Range is what has the
    line's place on the screen."""
    return ("(() => { const pre = %s.querySelector('pre.code-text') ?? %s; const text = pre.textContent;"
            " const at = text.indexOf(%s); if (at < 0) return undefined;"
            " const stop = text.indexOf('\\n', at) < 0 ? text.length : text.indexOf('\\n', at);"
            " const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT); const range = document.createRange();"
            " let pos = 0, started = false;"
            " for (let node = walker.nextNode(); node; node = walker.nextNode()) { const length = node.textContent.length;"
            " if (!started && at < pos + length) { range.setStart(node, at - pos); started = true; }"
            " if (started && stop <= pos + length) { range.setEnd(node, stop - pos); break; }"
            " pos += length; }"
            " return range; })()"
            % (by_testid("python-code"), by_testid("python-code"), json.dumps(words)))


def tasks_picture(page, pictures, base):
    """"at the same time": its two places, its choice, its ⊕, and the Python from `async def main()`."""
    open_blocks(page, base, TASKS_PROGRAM)
    # The panel scrolls in a box of its own: bring `async def main()` to its top.
    scrolled = page.eval(
        f"(() => {{ const line = {python_line('async def main')}; let box = line.startContainer.parentElement;"
        " while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)))"
        " box = box.parentElement;"
        " if (!box) return false;"
        " box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - 8; return true; })()")
    if not scrolled:
        raise RuntimeError("blocks-tasks: the Python panel did not scroll")
    page.wait(0.4)
    program = page.rect(by_text("svg.blocklySvg .blocklyBlockCanvas text", "when the program starts") + ".closest('g.blocklyDraggable')")
    python = page.rect(by_testid("python-code"))
    run = page.rect(python_line("await multitask"))
    # Its own ⊕, not the one on the motor block inside it.
    plus = centre(page, "[...document.querySelectorAll('g[data-id=\"docs-tasks\"] image')].find(i => i.closest('g[data-id]')?.getAttribute('data-id') === 'docs-tasks' && (i.getAttribute('xlink:href') || i.getAttribute('href') || '').includes('M12%208v8'))")
    # Down to the line that runs both parts, and no lower than the Python panel shows.
    bottom = min(python[1] + python[3], max(program[1] + program[3], run[1] + run[3] + 8))
    clip = union(program, [python[0], program[1], python[2], bottom - program[1]], pad=12)
    pictures.save("blocks-tasks", page, clip=from_the_top(page, clip), marks={
        "plus": plus,
        "mode": centre(page, by_text("svg.blocklySvg .blocklyBlockCanvas text", "wait for all"), 0.5, 0.5),
        "python": centre(page, python_line("await multitask"), 0.3, 0.5),
    })


def when_picture(page, pictures, base):
    """"when …": its stack beside the program's, and the Python from `async def main()` to the line
    that runs both."""
    open_blocks(page, base, WHEN_PROGRAM)
    scrolled = page.eval(
        f"(() => {{ const line = {python_line('async def main')}; let box = line.startContainer.parentElement;"
        " while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)))"
        " box = box.parentElement;"
        " if (!box) return false;"
        " box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - 8; return true; })()")
    if not scrolled:
        raise RuntimeError("blocks-when: the Python panel did not scroll")
    page.wait(0.4)
    program = page.rect(by_text("svg.blocklySvg .blocklyBlockCanvas text", "when the program starts") + ".closest('g.blocklyDraggable')")
    when = page.rect("document.querySelector('g[data-id=\"docs-when\"]')")
    python = page.rect(by_testid("python-code"))
    run = page.rect(python_line("run_task(multitask"))
    blocks = union(program, when)
    bottom = min(python[1] + python[3], max(blocks[1] + blocks[3], run[1] + run[3] + 8))
    clip = union(blocks, [python[0], blocks[1], python[2], bottom - blocks[1]], pad=12)
    pictures.save("blocks-when", page, clip=from_the_top(page, clip), marks={
        "when": beside(page, "document.querySelector('g[data-id=\"docs-when\"]')", "right"),
        "python": centre(page, python_line("async def when_1"), 0.6, 0.5),
        "run": centre(page, python_line("run_task(multitask"), 0.6, 0.5),
    })


def lists_picture(page, pictures, base):
    """A list (ADR 0041): "add … to route" three times, "for each", and the Python that does it."""
    # A lower window, so the Python scrolls until the program's own lines are beside its blocks.
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 620, "deviceScaleFactor": 1, "mobile": False})
    open_blocks(page, base, LISTS_PROGRAM)
    scrolled = page.eval(
        f"(() => {{ const line = {python_line('list_add(route, 90)')}; let box = line.startContainer.parentElement;"
        " while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)))"
        " box = box.parentElement;"
        " if (!box) return false;"
        " box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - 60; return true; })()")
    if not scrolled:
        raise RuntimeError("blocks-lists: the Python panel did not scroll")
    page.wait(0.4)
    program = page.rect(by_text("svg.blocklySvg .blocklyBlockCanvas text", "when the program starts") + ".closest('g.blocklyDraggable')")
    python = page.rect(by_testid("python-code"))
    clip = union(program, [python[0], program[1], python[2], program[3]], pad=12)
    pictures.save("blocks-lists", page, clip=from_the_top(page, clip), marks={
        "add": beside(page, "document.querySelector('g[data-id=\"docs-add\"] .blocklyPath')", "right"),
        "each": beside(page, "document.querySelector('g[data-id=\"docs-each\"] .blocklyPath')", "right", gap=45),
        "python": centre(page, python_line("for item in list(route)"), 1.12, 0.5),
    })
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


def robots_pictures(page, pictures, base):
    """The Robots page as it is while a robot is measured (ADR 0016, "the Robots page as pictures"): two
    lengths of the body still to measure, and the width's box open, so its arrow is lit on the drawing."""
    page.go(f"{base}/robot")
    page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT)})")
    left = json.dumps(json.dumps({ROBOT["id"]: ["height", "axle", "track"]}))
    page.eval(f"localStorage.setItem('matpilot.robots.to-measure.v1', {left})")
    # A taller window, so everything beside the form is in it.
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 1150, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/robot")
    page.until(f"!!{by_testid('robot-model')}")
    page.click(by_testid("robot-width"))
    page.wait(0.8)
    cards = "document.querySelectorAll('.measure-card')"
    pictures.save("robots-page", page, clip=[0, 0, WIDTH, 1135], marks={
        "choice": beside(page, by_testid("robot-choice"), "above"),
        "tabs": centre(page, by_testid("robot-tab-more"), 0.9, 0.3),
        "card": centre(page, f"{cards}[1]", 0.08, 0.12),
        "drawing": centre(page, by_testid("robot-drawing"), 0.1, 0.07),
        "model": beside(page, by_testid("robot-model"), "right"),
        "calibrate": beside(page, by_testid("robot-calibrate"), "right"),
        "save": beside(page, by_testid("robot-save"), "below"),
    })
    robots_wrong_way_picture(page, pictures, base)
    robots_model_picture(page, pictures, base)
    robots_moving_picture(page, pictures, base)
    robots_hub_ports_picture(page, pictures, base)


def robots_wrong_way_picture(page, pictures, base):
    """It drives the wrong way?… (ADR 0016, 2026-12-28): the robot backed up and turned right, so the
    two cables are the other way round. In a window tall enough for the whole dialog, closed again."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 1150, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/robot")
    page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT)})")
    page.go(f"{base}/robot")
    page.until(f"!!{by_testid('robot-tab-motors')}")
    page.click(by_testid("robot-tab-motors"))
    page.until(f"!!{by_testid('robot-wrong-way')}")
    page.eval(f"{by_testid('robot-wrong-way')}.scrollIntoView({{block: 'center'}})")
    page.wait(0.3)
    page.click(by_testid("robot-wrong-way"))
    page.until("!!document.querySelector('dialog[open]')")
    page.click(by_testid("way-went-backward"))
    page.click(by_testid("way-turned-right"))
    page.until(f"!!{by_testid('way-apply')}")
    page.wait(0.5)
    dialog = page.rect("document.querySelector('dialog[open]')")
    pictures.save("robots-wrong-way", page, clip=list(dialog), marks={
        "run": centre(page, by_testid("way-run-start"), 1.0, 0.5),
        "went": centre(page, by_testid("way-went-round"), 1.0, 0.5),
        "turned": centre(page, by_testid("way-turned-right"), 1.0, 0.5),
        "apply": centre(page, by_testid("way-apply"), 1.0, 0.5),
    })
    page.eval("document.querySelector('dialog[open] .dialog-header button').click()")


def robots_model_picture(page, pictures, base):
    """The LEGO model dialog with the driving base: its drawings, the balance note with its With a
    load (ADR 0020, 2026-12-18), the ports. With the Robots page not open yet, it opens it."""
    if not page.eval(f"!!{by_testid('robot-model')}"):
        page.go(f"{base}/robot")
        page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT)})")
        page.go(f"{base}/robot")
        page.until(f"!!{by_testid('robot-model')}")
    # The LEGO model, in a taller window so the whole dialog fits.
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 2800, "deviceScaleFactor": 1, "mobile": False})
    page.click(by_testid("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", os.path.join(HERE, "driving-base.mpd"))
    page.until(f"{by_testid('model-3d')}?.dataset.status === 'ready'", timeout=120)
    page.wait(1.0)
    dialog = page.rect("document.querySelector('dialog[open]')")
    bottom = page.rect(by_testid("model-apply"))
    clip = [dialog[0], dialog[1], dialog[2], min(dialog[3], bottom[1] + bottom[3] + 16 - dialog[1])]
    pictures.save("robots-model", page, clip=clip, marks={
        "file": centre(page, "document.querySelector('label.model-file')", 1.0, 0.5),
        "view3d": centre(page, by_testid("model-3d"), 0.85, 0.15),
        # The weight's mark in the drawing from the side (the second drawing), and the note.
        "weight": centre(page, "document.querySelectorAll('[data-testid=model-weight-mark]')[1]", 0.5, 0.5),
        "front": centre(page, by_testid("model-front"), 0.0, 0.5),
        "balance": centre(page, by_testid("model-balance"), 0.0, 0.5),
        "ports": centre(page, "document.querySelector('dialog[open] select')", 0.0, 0.5),
        "apply": centre(page, by_testid("model-apply"), 1.0, 0.5),
    })


def robots_moving_picture(page, pictures, base):
    """Parts that move (ADR 0020, 13c): the example claw robot, half closed. MatPilot fills in its
    claw (the maintainer's decision of 2026-12-18): both fingers on the claw's motor, which the
    dialog gives port E for the robot open here. With the dialog not open yet, it opens it."""
    if not page.eval("!!document.querySelector('dialog[open] [data-testid=model-file]')"):
        page.go(f"{base}/robot")
        page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT)})")
        page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 2400, "deviceScaleFactor": 1, "mobile": False})
        page.go(f"{base}/robot")
        page.until(f"!!{by_testid('robot-model')}")
        page.click(by_testid("robot-model"))
        page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", os.path.join(ROOT, "src", "lib", "ldraw", "fixtures", "claw-bot.ldr"))
    # The table of the model shown before (the driving base has a submodel too) shows first.
    page.until(f"{by_testid('model-3d')}?.dataset.status === 'ready' && document.querySelector('[data-testid=model-moving-row] code')?.textContent === 'claw-right.ldr'", timeout=120)
    # Filled in, not chosen here: a change to the list would take the note away.
    page.until(f"!!{by_testid('model-moving-filled')} && {by_testid('model-moving-port-0')}.value === 'E' && {by_testid('model-moving-ratio-1')}.value === '-1'", timeout=10)
    page.set_value("model-moving-try", "-20")
    # The axle check's note (ADR 0020, 2026-12-01) under the table.
    page.until(f"{by_testid('model-moving-check')}?.dataset.result === 'ok'", timeout=120)
    page.wait(1.2)
    view = page.rect(by_testid("model-3d"))
    slider = page.rect(by_testid("model-moving-try"))
    dialog = page.rect("document.querySelector('dialog[open]')")
    clip = [dialog[0], view[1], dialog[2], slider[1] + slider[3] + 24 - view[1]]
    pictures.save("robots-moving", page, clip=clip, marks={
        "view": [view[0] + view[2] * 0.62, view[1] + view[3] * 0.62],
        "filled": centre(page, by_testid("model-moving-filled"), 0.97, 0.5),
        "list": centre(page, by_testid("model-moving"), 0.97, 0.35),
        "check": centre(page, by_testid("model-moving-check"), 0.97, 0.5),
        "try": centre(page, by_testid("model-moving-try"), 0.97, 0.5),
    })
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


def robots_hub_ports_picture(page, pictures, base):
    """Fill in from the hub… (ADR 0037) with MatPilot's claw robot, wired as the maintainer's was on
    2026-12-18, and a hub that is a fake inside the browser (scripts/e2e/fake_ports_hub.js, as
    scripts/e2e/robots_hub_ports.py uses it): no hub needed. Two pictures: the left wheel's step,
    the wheel a little turned, and the result."""
    fake = open(os.path.join(ROOT, "scripts", "e2e", "fake_ports_hub.js"), encoding="utf-8").read()
    script = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": fake})["identifier"]
    try:
        page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 2400, "deviceScaleFactor": 1, "mobile": False})
        page.go(f"{base}/robot")
        page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {robots_store({**ROBOT, 'motors': [dict(port='E', name='Motor 1')], 'sensors': []})})")
        page.go(f"{base}/robot")
        page.until(f"!!{by_testid('robot-model')}")
        page.click(by_testid("robot-model"))
        page.until("!!document.querySelector('dialog[open]')")
        page.set_file("model-file", os.path.join(ROOT, "src", "lib", "ldraw", "fixtures", "claw-bot.ldr"))
        page.until(f"!!{by_testid('model-hub-ports')}", timeout=120)
        page.click(by_testid("model-hub-ports"))
        page.click(f"{by_testid('hub-ports')}.querySelector('.button-connect')")
        page.until(f"{by_testid('hub-ports')}?.dataset.phase === 'sees'")
        page.click(by_testid("hub-ports-next"))
        page.until(f"{by_testid('hub-ports-step')}?.dataset.tag === 'L'")
        page.wait(0.6)
        # The left wheel (B), a little turned: its bar moves; not enough yet to be found.
        page.eval("window.__fakeHub.turn('B', 25)")
        page.wait(0.8)
        panel = page.rect(by_testid("hub-ports"))
        pictures.save("robots-hub-step", page, clip=union(panel, pad=12), marks={
            "stages": beside(page, "document.querySelector('.hub-ports-stages li.now')", "right", gap=14),
            "robot": centre(page, f"{by_testid('hub-ports-step')}.querySelector('.model-part-mark')", 0.5, 0.5),
            "todo": beside(page, "document.querySelector('.hub-ports-todo')", "left", gap=12),
            "live": centre(page, by_testid("hub-ports-readout-B"), 0.98, 0.5),
        })
        page.eval("window.__fakeHub.turn('B', 70)")
        page.until(f"{by_testid('hub-ports')}?.dataset.phase === 'found'")
        page.click(by_testid("hub-ports-next"))
        page.until(f"{by_testid('hub-ports-step')}?.dataset.tag === 'S1'")
        page.wait(0.6)
        page.eval("window.__fakeHub.set('F', 40)")
        page.until(f"{by_testid('hub-ports')}?.dataset.phase === 'found'")
        page.eval("window.__fakeHub.set('F', 3)")
        page.click(by_testid("hub-ports-next"))
        page.until(f"{by_testid('hub-ports')}?.dataset.phase === 'result'")
        page.wait(0.8)
        panel = page.rect(by_testid("hub-ports"))
        pictures.save("robots-hub-result", page, clip=union(panel, pad=12), marks={
            "row": centre(page, f"{by_testid('hub-ports-row-L')}.querySelector('.hub-ports-was')", 0.5, 1.6),
            "only": centre(page, f"{by_testid('hub-ports-row-M1')}.querySelector('small')", 0.9, 0.5),
            "use": beside(page, by_testid("hub-ports-use"), "right", gap=14),
        })
        page.click(f"{by_testid('hub-ports')}.querySelector('.button-row .button:not(.button-primary)')")
    finally:
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})
        page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


# The page's clock, stepped, for a picture taken while a run plays back: each frame the page
# draws moves its time on by STEP_MS, however long the software renderer takes to draw it, so the
# replay cannot jump past a moment; and `window.__mpHold = true` stops it still while the picture
# is taken. (In real time, a slow frame let the replay skip the moment, and the shot timed out.)
# Between frames the clock creeps on at a hundredth of real time, so code that waits on it ends.
STEP_MS = 40
STEPPED_CLOCK = """(() => {
  const realFrame = window.requestAnimationFrame.bind(window);
  const realNow = performance.now.bind(performance);
  let clock = realNow();
  let drawnAt = realNow();
  window.__mpHold = false;
  performance.now = () => clock + (realNow() - drawnAt) / 100;
  window.requestAnimationFrame = (callback) => realFrame(() => {
    if (!window.__mpHold) {
      clock = Math.max(clock + STEP, performance.now());
      drawnAt = realNow();
    }
    callback(clock);
  });
})();""".replace("STEP", str(STEP_MS))


# A made level for the maker's picture (ADR 0023): round a block to the Green house, past a
# flower bed, with a parcel and a line on the mat; a second version has the block further up.
OWN_LEVEL = {
    "id": "own-docs0001", "title": "Round the block", "kind": "challenge", "story": "The Green house is behind a block.",
    "goal": "", "hints": [], "madeBy": "", "seconds": 30, "program": None, "solution": None, "provedFor": None,
    "updatedAt": "2026-12-04T00:00:00.000Z", "blocks": ["move", "turn", "repeat"], "variables": [],
    "scene": {"widthMm": 1200, "heightMm": 900, "walls": True, "grid": True,
              "zones": [{"id": "zone-1", "label": "Green house", "kind": "goal", "colour": "green", "xMm": 900, "yMm": 350, "widthMm": 200, "heightMm": 200},
                        {"id": "zone-2", "label": "flower bed", "kind": "keep-out", "colour": "red", "xMm": 420, "yMm": 80, "widthMm": 200, "heightMm": 160}],
              "roads": [{"points": [[100, 750], [600, 750], [600, 620]], "widthMm": 20}],
              "parcels": [{"id": "parcel-1", "label": "blue parcel", "colour": "blue", "xMm": 530, "yMm": 450, "sizeMm": 32, "heightMm": 40, "massG": 40}],
              "obstacles": [{"id": "block-1", "label": "block", "xMm": 700, "yMm": 450, "lengthMm": 60, "widthMm": 200, "heightMm": 80}]},
    "start": {"xMm": 200, "yMm": 450, "headingDeg": 0},
    "goals": [{"kind": "robot-in", "zone": "zone-1"}, {"kind": "avoid", "zone": "zone-2"}, {"kind": "no-bump"}],
    "label": "Block in the middle", "prediction": None,
}
OWN_LEVEL["trials"] = [{
    "label": "Block further up",
    "scene": {**OWN_LEVEL["scene"], "obstacles": [{**OWN_LEVEL["scene"]["obstacles"][0], "yMm": 560}]},
    "start": OWN_LEVEL["start"], "goals": OWN_LEVEL["goals"],
}]


def learn_map_picture(page, pictures, base):
    """The Learn map: its two pictures to press, who is learning (two learners, ADR 0031), unit 0,
    and the First moves unit, nothing played yet."""
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    learners = {"list": [{"id": "first", "name": "Ann"}, {"id": "b2n", "name": "Ben"}], "current": "first"}
    page.eval(f"localStorage.setItem('matpilot.learn.learners.v1', {json.dumps(json.dumps(learners))})")
    page.go(f"{base}/learn")
    page.until(f"!!{by_testid('learn-continue')} && !!{by_testid('learner-1')}")
    page.wait(0.6)
    unit = page.rect("document.querySelector('[aria-labelledby=unit-moves]')")
    intro = page.rect("document.querySelector('.learn-intro')")
    # The intro and the whole First moves unit are taller than the window: draw below it too
    # (until 2026-12-12 the picture's lower half came out blank).
    # The unit's lesson clip (ADR 0030), first in its row, shows its picture from the site: the
    # pictures load as they come near the window, so bring the row there first.
    page.eval(f"{by_testid('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
    page.until(f"{by_testid('learn-lesson-moves')}.querySelector('img').complete && "
               f"{by_testid('learn-lesson-moves')}.querySelector('img').naturalWidth > 0")
    page.eval("window.scrollTo(0, 0)")
    page.wait(0.4)
    pictures.save("learn-map", page, clip=union(intro, unit, pad=12), marks={
        "learners": beside(page, by_testid("learners-add"), "right"),
        "continue": centre(page, by_testid("learn-continue"), 0.08, 0.36),
        "lesson": centre(page, by_testid("learn-lesson-moves"), 0.5, 0.0),
        "bubble": centre(page, by_testid("learn-bubble-moves-1"), 0.5, 0.0),
    }, beyond=True)


def learn_projects_picture(page, pictures, base):
    """The Learn map's Projects part (ADR 0033 D1): every project with its levels,
    nothing played yet, its own Start and About this project; the marks are on project 1's."""
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{base}/learn")
    page.until(f"!!{by_testid('learn-projects')} && !!{by_testid('learn-project-continue-lane-keeping')}")
    page.eval(f"{by_testid('learn-projects')}.scrollIntoView({{ block: 'start' }})")
    # The levels' pictures load lazily, so the rows far below the window (the last projects'
    # rows) would be blank: load every one of them before the picture is taken.
    page.eval(f"""Promise.all([...{by_testid('learn-projects')}.querySelectorAll('img')].map((img) => {{
      img.loading = 'eager';
      return img.complete && img.naturalWidth > 0 ? null
        : new Promise((done) => {{ img.addEventListener('load', done); img.addEventListener('error', done); }});
    }}))""")
    page.wait(0.8)
    row = by_testid("learn-project-lane-keeping")
    pictures.save("learn-projects", page, clip=union(page.rect(by_testid("learn-projects")), pad=12), marks={
        "project": beside(page, f"{row}.querySelector('.learn-unit-progress')", "right"),
        "start": beside(page, by_testid("learn-project-continue-lane-keeping"), "below"),
        "about": beside(page, by_testid("learn-project-about-lane-keeping"), "right"),
    }, beyond=True)


def settle_watch(page):
    """Watch how to pass, when a run that did not pass has shown it: its small view drawn (it is
    worked out after the run, in the simulation's worker), so a picture never catches it half
    made. Nothing to wait for when the level shows only its button, or nothing."""
    # It opens as the run's Success or Try again sign shows, once the run has played.
    page.until(f"!!{by_testid('learn-banner-close')}", timeout=180)
    page.wait(0.5)
    panel = by_testid("learn-watch")
    page.until(f"!{panel} || ({panel}.dataset.status === 'ready' && "
               f"{panel}.querySelector('canvas')?.dataset.view === 'ready')", timeout=180)


def learn_pictures(page, pictures, base):
    """The Learn course (ADR 0022): the map, its Projects part (ADR 0033), level 1-4 passed after
    a run, level 13-1's score sheet after a run, level 8-4's recording as its run plays back, and a
    level being made (ADR 0023)."""
    learn_map_picture(page, pictures, base)
    learn_projects_picture(page, pictures, base)
    # Level 1-4 with its program in it (as a child left it), run to the end.
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 530}}}}}
    program = {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}
    store = {"levels": {"moves-4": {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{base}/learn/moves-4")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' && !{by_testid('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(by_testid("learn-run"))
    page.until(f"!!{by_testid('learn-result')}", timeout=120)
    page.wait(1.2)
    pictures.save("learn-level", page, clip=[0, 0, WIDTH, HEIGHT], marks={
        "goal": centre(page, by_testid("learn-goal"), 1.0, 0.5),
        # A run that passed: Watch how to pass is its button, as the level opened.
        "watch": centre(page, by_testid("learn-watch-open"), 1.0, 0.5),
        "view": centre(page, by_testid("mat-3d"), 0.75, 0.3),
        "blocks": centre(page, by_testid("learn-workspace"), 0.55, 0.3),
        "result": centre(page, by_testid("learn-result"), 1.0, 0.3),
    })
    # Step by step (ADR 0028) on level 2-2: a repeat of a move and a turn, gone through to the
    # second round's move, with the Python open: the step bar, the block glowing, its line marked.
    def num(value):
        return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}
    step_move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(120)}}
    step_turn = {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}}
    loop = {"type": "controls_repeat_ext", "inputs": {"TIMES": num(2), "DO": {"block": {**step_move, "next": {"block": step_turn}}}}}
    program = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": loop}}]}}
    store = {"levels": {"loops-2": {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{base}/learn/loops-2")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' && !{by_testid('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(by_testid("learn-run"))
    page.until(f"!!{by_testid('learn-result')}", timeout=120)
    settle_watch(page)
    # Put away, so "At this step" and its values are in the window, under the goal and the hints.
    page.click(by_testid("learn-watch-close"))
    page.wait(1.0)
    page.click(by_testid("learn-step-by-step"))
    page.until(f"!!{by_testid('learn-stepbar')}", timeout=120)
    page.wait(0.5)
    for _ in range(5):
        page.click(by_testid("learn-step-next"))
        page.wait(0.5)
    page.click(by_text(".learn-step-buttons button", "Python"))
    page.wait(2.5)
    glow = "document.querySelector('[data-testid=learn-workspace] g.mp-step-now > .blocklyPath')"
    pictures.save("learn-steps", page, clip=[0, 0, WIDTH, HEIGHT], marks={
        "bar": centre(page, by_testid("learn-step-count"), 0.1, 0.5),
        "glow": centre(page, glow, 0.15, 0.5),
        "line": centre(page, "document.querySelector('[data-testid=learn-python-view] .code-mark')", 0.3, 0.5),
        "values": centre(page, by_testid("learn-step-values"), 0.3, 0.3),
    })
    page.click(by_testid("learn-step-done"))
    page.wait(0.5)
    # Level 13-1 (a competition table, unit 13): the blue box delivered, but the robot not back in
    # the start area, so the score sheet says 70 of 100 points and which job was left undone.
    def amount(mm):
        return {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}
    claw = {"PORT": "E", "DIRECTION": "COUNTERCLOCKWISE", "STRENGTH": 40}
    steps = [
        {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": amount(250)},
        {"type": "mp_motor_run_until_stalled", "fields": claw},
        {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": amount(680)},
        {"type": "mp_motor_run_for", "fields": {"PORT": "E", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
         "inputs": amount(40)},
    ]
    chained = None
    for step in reversed(steps):
        chained = {**step, **({"next": {"block": chained}} if chained else {})}
    program = {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": chained}}]}}
    store = {"levels": {"tables-1": {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    # The run does not pass, so Watch how to pass opens under the goal (2026-12-17) and the score
    # sheet sits lower in the brief, which scrolls on its own: a taller window shows both.
    tables_height = 1000
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": tables_height, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/learn/tables-1")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' && !{by_testid('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(by_testid("learn-run"))
    page.until(f"!!{by_testid('learn-score')}", timeout=180)
    settle_watch(page)
    page.wait(1.2)
    pictures.save("learn-tables", page, clip=[0, 0, WIDTH, tables_height], marks={
        "score": centre(page, by_testid("learn-score"), 1.0, 0.5),
        "table": centre(page, by_testid("mat-3d"), 0.5, 0.3),
    })
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    # Level 8-4 (a driver's recording, unit 8) with its program, part way through the replay: the
    # controller drawn as the program reads it, and the moment marked in the list.
    program = {"blocks": {"languageVersion": 0, "blocks": [{
        "type": "mp_program", "x": 40, "y": 40, "next": {"block": {
            "type": "mp_forever", "inputs": {"DO": {"block": {
                "type": "mp_ctrl_drive", "fields": {"STYLE": "ONE_STICK"}, "next": {"block": {
                    "type": "mp_ctrl_motor", "fields": {"SOURCE": "A_B", "MOTORS": "E-"}}}}}}}}}]}}
    store = {"levels": {"controller-4": {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    stepped = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": STEPPED_CLOCK})["identifier"]
    # A level's page is the window's height, its brief scrolling on its own (since 2026-12-16):
    # in a window 800 px high the driver's recording would be cut off at the brief's foot, so
    # this picture is taken in a taller one.
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 920, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/learn/controller-4")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' && !{by_testid('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(by_testid("learn-run"))
    # The replay is on its way once the run is worked out: take it as the driver drives up to the
    # parcel, held still (STEPPED_CLOCK: frame by frame, it cannot jump past the moment).
    page.until(f"{by_testid('learn-tape-now')}?.textContent.includes('up to the parcel')", timeout=180)
    page.eval("window.__mpHold = true")
    page.wait(1.0)
    tape = page.rect(by_testid("learn-tape"))
    view = page.rect(by_testid("mat-3d"))
    pictures.save("learn-controller", page, clip=union(tape, view, pad=12), marks={
        "drawing": centre(page, "document.querySelector('[data-testid=learn-tape] .controller-drawing')", 0.5, 0.5),
        "now": centre(page, "document.querySelector('.learn-tape-current')", 0.9, 0.5),
        "view": centre(page, by_testid("mat-3d"), 0.75, 0.3),
    })
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": stepped})
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    # A level being made (ADR 0023): its mat with a zone chosen, and the zone's numbers.
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.learn.own.v1', {json.dumps(json.dumps({'levels': [OWN_LEVEL]}))})")
    page.go(f"{base}/learn/make?level={OWN_LEVEL['id']}")
    page.until(f"!!{by_testid('maker-mat')}")
    page.wait(1.5)
    page.click(by_testid("piece-zone-1"))
    page.wait(0.6)
    pictures.save("learn-maker", page, clip=[0, 0, WIDTH, HEIGHT], marks={
        "versions": beside(page, by_testid("maker-add-version"), "right"),
        "add": beside(page, by_testid("maker-add-block"), "right"),
        "piece": centre(page, by_testid("piece-zone-1"), 0.5, 0.65),
        "tabs": centre(page, by_testid("maker-tab-blocks"), 0.5, 0.9),
        "fields": centre(page, by_testid("maker-fields"), 0.97, 0.06),
        "try": beside(page, by_testid("maker-try"), "below"),
    })
    page.eval("localStorage.clear()")


THUMBS_DIR = os.path.join(ROOT, "public", "learn-thumbs")
THUMB_SIZE = (400, 250)
# The window the levels' pictures are taken in: taller than the Docs' pictures', so a level's 3D
# view is nearer the map's 16:10. "Whole mat" fits the whole mat to the view's shape (since
# 2026-12-16, src/lib/ldraw/run-camera.ts), and in a 1280 x 800 window a level's view is about
# 860 x 270, too wide and short for a 16:10 picture of it to keep what stands at the mat's sides:
# the robot at its start was cut in two on some levels.
THUMB_WINDOW = (1280, 1200)


def frame_the_mat(view):
    """The part of a 3D view that shows the level, at the map's 16:10: the robot, the areas, the
    lines and whatever stands on the mat (everything darker or more colourful than the white mat
    and the light background), with room round it, and never less than half the view's width so
    a small level still shows its mat."""
    ratio = THUMB_SIZE[0] / THUMB_SIZE[1]
    grey = view.convert("L")
    spread = ImageChops.subtract(
        view.convert("HSV").split()[1], Image.new("L", view.size, 0))  # saturation
    content = ImageChops.lighter(grey.point(lambda value: 255 if value < 200 else 0),
                                 spread.point(lambda value: 255 if value > 60 else 0))
    left, top, right, bottom = content.getbbox() or (0, 0, view.width, view.height)
    room = 0.12 * max(right - left, bottom - top)
    left, top, right, bottom = left - room, top - room, right + room, bottom + room
    width = max(right - left, (bottom - top) * ratio, view.width * 0.5)
    height = width / ratio
    if width > view.width:
        width, height = view.width, view.width / ratio
    if height > view.height:
        width, height = view.height * ratio, view.height
    cx, cy = (left + right) / 2, (top + bottom) / 2
    x = min(max(cx - width / 2, 0), view.width - width)
    y = min(max(cy - height / 2, 0), view.height - height)
    return view.crop((round(x), round(y), round(x + width), round(y + height)))


def race_thumb(page):
    """A race's scene, drawn over the page at twice a thumb's size: all of it, with more of the wall
    above and of the floor below, which its drawing goes on into."""
    page.eval(f"""(() => {{ const scene = document.querySelector('.race-scene');
      scene.setAttribute('viewBox', '0 -35 360 225');
      scene.style.cssText = 'position:fixed;left:0;top:0;width:{THUMB_SIZE[0] * 2}px;height:{THUMB_SIZE[1] * 2}px;z-index:99;border-radius:0';
      scene.parentElement.style.cssText = 'position:static;z-index:auto'; }})()""")
    page.wait(0.4)
    return page.shot([0, 0, THUMB_SIZE[0] * 2, THUMB_SIZE[1] * 2]).convert("RGB").resize(THUMB_SIZE, Image.LANCZOS)


def learn_thumbs(page, base, only=None):
    """Each Learn level's picture for the map (ADR 0022): its 3D view as the level opens, the
    claw robot on the level's own mat, saved at 400 x 250 to public/learn-thumbs/<level>.webp.
    A race (ADR 0040) has no mat: its picture is the place over its plan, before a run.
    `only`: the level ids to retake (all when not given)."""
    os.makedirs(THUMBS_DIR, exist_ok=True)
    page.send("Emulation.setDeviceMetricsOverride", {"width": THUMB_WINDOW[0], "height": THUMB_WINDOW[1], "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{base}/learn")
    page.until(f"!!{by_testid('learn-map')}")
    ids = page.eval("[...document.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice('learn-bubble-'.length))")
    for level in ids:
        if only and level not in only:
            continue
        page.go(f"{base}/learn/{level}")
        page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' || !!document.querySelector('.race-scene')", timeout=120)
        if page.eval("!!document.querySelector('.race-scene')"):
            race_thumb(page).save(os.path.join(THUMBS_DIR, f"{level}.webp"), "WEBP", quality=80, method=6)
            print(f"learn thumb {level}", flush=True)
            continue
        page.eval("document.querySelectorAll('.mat-3d-hint, .mat-3d-note').forEach((el) => { el.style.display = 'none'; })")
        page.wait(1.2)
        box = page.rect(by_testid("mat-3d"))
        view = page.shot(box).convert("RGB")
        image = frame_the_mat(view).resize(THUMB_SIZE, Image.LANCZOS)
        image.save(os.path.join(THUMBS_DIR, f"{level}.webp"), "WEBP", quality=80, method=6)
        print(f"learn thumb {level}", flush=True)


def mat_point(page, x, y, height):
    """Where (x, y) mm in the MAT frame (y up) is in the window."""
    return page.eval(f"""(() => {{ const svg = document.querySelector('[data-testid=mat-overlay]');
      const vb = svg.viewBox.baseVal; const r = svg.getBoundingClientRect(); const scale = r.width / vb.width;
      return [r.left + ({x} - vb.x) * scale, r.top + (({height} - {y}) - vb.y) * scale]; }})()""")


def mat_click(page, x, y, height):
    """A click on the mat at (x, y) mm in the MAT frame (y up)."""
    sx, sy = mat_point(page, x, y, height)
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": sx, "y": sy, "button": "left", "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    page.wait(0.4)


def drag(page, start, end, steps=8):
    """A mouse drag from `start` to `end` (window pixels)."""
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": start[0], "y": start[1], "button": "none", "buttons": 0})
    page.send("Input.dispatchMouseEvent", {"type": "mousePressed", "x": start[0], "y": start[1], "button": "left", "buttons": 1, "clickCount": 1})
    for i in range(1, steps + 1):
        x = start[0] + (end[0] - start[0]) * i / steps
        y = start[1] + (end[1] - start[1]) * i / steps
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "button": "left", "buttons": 1})
    page.send("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": end[0], "y": end[1], "button": "left", "buttons": 0, "clickCount": 1})
    page.wait(0.4)


def look_at(page, x, y, zoom, height, pan=True):
    """Shows the whole mat (Fit), then zooms `zoom` times about (x, y) mm (the wheel) and, with
    `pan`, drags the mat so that point is in the middle of the view. Pan before a path's moves are
    added: a drag that starts on a move's number would move the move instead."""
    page.click(by_testid("mat-fit"))
    sx, sy = mat_point(page, x, y, height)
    # MatView zooms by exp(-deltaY * 0.0015) for each wheel event.
    page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": sx, "y": sy, "deltaX": 0, "deltaY": -math.log(zoom) / 0.0015})
    page.wait(0.5)
    if not pan:
        return
    view = page.rect(by_testid("mat-view"))
    sx, sy = mat_point(page, x, y, height)
    start = [view[0] + 15, view[1] + 15]
    drag(page, start, [start[0] + view[0] + view[2] / 2 - sx, start[1] + view[1] + view[3] / 2 - sy])


def place(page, x, y, heading):
    """The robot's place on the mat (the Mat tab's boxes), mm and degrees, MAT frame."""
    page.set_value("mat-pose-x", str(x))
    page.set_value("mat-pose-y", str(y))
    page.set_value("mat-pose-heading", str(heading))
    page.wait(0.4)


def end_mark(page, number):
    """The centre of move `number`'s numbered mark on the mat."""
    return centre(page, f"[...document.querySelectorAll('.mat-plan-point')].find(g => g.textContent.trim() === '{number}')")


def near_mark(page, number, dx_mm, dy_mm):
    """A spot (dx_mm, dy_mm) from move `number`'s mark on the mat, MAT frame (y up), so a Docs mark
    sits beside the move's own number instead of on it."""
    point = end_mark(page, number)
    scale = page.eval("(() => { const svg = document.querySelector('[data-testid=mat-overlay]'); return svg.getBoundingClientRect().width / svg.viewBox.baseVal.width; })()")
    return None if not point else [point[0] + dx_mm * scale, point[1] - dy_mm * scale]


def left_of(page, selector_js, gap=18):
    """A spot just left of an element's box, halfway down it."""
    box = page.rect(selector_js)
    return None if not box else [box[0] - gap, box[1] + box[3] / 2]


def after_text(page, selector_js, gap=22):
    """A spot just after the end of an element's text (its last line)."""
    return page.eval(f"""(() => {{ const el = {selector_js}; if (!el) return null;
      const range = document.createRange(); range.selectNodeContents(el);
      const rects = [...range.getClientRects()].filter(r => r.width > 0); const r = rects.at(-1);
      return r ? [r.right + {gap}, r.top + r.height / 2] : null; }})()""")


def path_item(number):
    """Move `number` in the Path tab's list."""
    return f"document.querySelectorAll('[data-testid=path-item]')[{number - 1}]"


def open_row(page, button):
    """Opens a row of the Mats page's panel, if it is closed (its button toggles). A click from
    script: the row may be under the panel's fold, its tabs or its foot."""
    if page.eval(f"{button}.getAttribute('aria-expanded')") != "true":
        page.eval(f"{button}.click()")
    page.wait(0.4)


def show(page, selector_js, block="center"):
    """Brings a part of the Mats page's panel into view."""
    page.eval(f"{selector_js}.scrollIntoView({{ block: '{block}' }})")
    page.wait(0.4)


def above_foot(page, selector_js):
    """Scrolls the Path tab until the end of a part of it is above the tab's foot, which stays in
    sight over the list."""
    page.eval(f"""(() => {{ const el = {selector_js}; const foot = document.querySelector('.path-foot');
      let box = el.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      const over = el.getBoundingClientRect().bottom + 12 - foot.getBoundingClientRect().top;
      if (over > 0) (box || document.scrollingElement).scrollBy(0, over); }})()""")
    page.wait(0.4)


def tile(page, testid):
    """The corner of one of the panel's pictures, clear of its drawing and of the word under it."""
    return centre(page, by_testid(testid), 0.86, 0.12)


def window(page, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": height, "deviceScaleFactor": 1, "mobile": False})
    page.wait(0.4)


# The Path tab's pictures: a window tall enough for the moves to add, the chosen move and the list.
PATH_HEIGHT = 1100


def select_move(page, number):
    """Chooses move `number` on the Path tab and opens its row: its numbers, what it resets and how
    sure it is. One row is open at a time."""
    button = f"{path_item(number)}.querySelector('[data-testid=path-item-number]')"
    open_row(page, button)
    show(page, path_item(number), "nearest")
    above_foot(page, path_item(number))


def mats_pictures(page, pictures, base):
    window(page, 900)
    # The program the Blocks page hands over, and the robot.
    open_blocks(page, base, PATH_PROGRAM, python=False)
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT, LINE_ROBOT, WIDE_ROBOT)})")
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mats-empty')}")
    page.set_file("mat-add-input", os.path.join(HERE, "practice-mat.pdf"))
    page.until("!!document.querySelector('[data-testid=add-mat][open]')")
    page.wait(0.4)
    page.click("document.querySelector('[data-testid=add-mat-save]')")
    page.until(f"!!{by_testid('mat-size')} && !document.querySelector('[data-testid=add-mat][open]')", timeout=60)
    # Open the page again: the notice that the mat was added is gone.
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mat-size')}", timeout=60)
    page.wait(0.8)
    page.set_value("mat-robot-choice", "r-docs", kind="HTMLSelectElement", event="change")
    page.set_value("mat-pose-x", "400")
    page.set_value("mat-pose-y", "300")
    page.set_value("mat-pose-heading", "0")
    page.wait(0.6)
    pictures.save("mats-page", page, clip=[0, 0, WIDTH, 900], marks={
        "add": centre(page, by_testid("mat-add"), 0.0, 0.5),
        "robot": centre(page, "document.querySelector('.mat-robot-body')", 0.5, 0.5),
        "pose": centre(page, by_testid("mat-pose-open"), 0.7, 0.5),
        "tools": tile(page, "mat-tool-area"),
        "tabs": centre(page, by_testid("mats-tab-path"), 0.5, 1.0),
    })

    # A path on the Path tab: two points forward, one backed up to, then a turn with its dial.
    page.click(by_testid("mats-tab-path"))
    window(page, PATH_HEIGHT)
    width, height = page.eval("[+document.querySelector('.mat-edge').getAttribute('width'), +document.querySelector('.mat-edge').getAttribute('height')]")
    look_at(page, 830, 560, 1.6, height)
    for x, y in [(0.55, 0.3), (0.55, 0.72)]:
        mat_click(page, width * x, height * y, height)
    page.click(by_testid("path-click-backward"))
    mat_click(page, width * 0.3, height * 0.72, height)
    page.click(by_testid("path-click-forward"))
    page.click(by_testid("path-add-turn"))
    page.click(by_testid("path-turn--45"))
    page.wait(0.6)
    pictures.save("mats-path", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "tap": tile(page, "path-click-backward"),
        "add": tile(page, "path-add-turn"),
        "turns": centre(page, "document.querySelector('.path-presets')", 0.96, 0.2),
        "dial": centre(page, by_testid("mat-dial-handle"), 0.5, 0.5),
        "back": centre(page, by_testid("mat-plan-back"), 0.5, 0.5),
        "list": after_text(page, f"{path_item(1)}.querySelector('strong')"),
    })

    # Run a block program from the Run tab (a click from script: the button may be below the
    # panel's fold).
    page.click(by_testid("mats-tab-run"))
    window(page, 900)
    page.click(by_testid("mat-fit"))
    page.eval(f"{by_testid('run-start')}.click()")
    page.until(f"!!{by_testid('run-result')}", timeout=90)
    page.until(f"!!{by_testid('playback')}", timeout=10)
    page.wait(1.0)
    page.set_value("playback-time", "100000")
    page.wait(0.6)
    pictures.save("mats-run", page, clip=[0, 0, WIDTH, 900], marks={
        "path": centre(page, "document.querySelector('.mat-path-all')", 0.5, 1.0),
        "playback": centre(page, by_testid("playback"), 0.0, 0.0),
    })

    # Finding the robot's place again (ADR 0021): the practice mat's black line runs from
    # x = 400 to 1900 mm at y = 560 to 580 mm (practice-mat.pdf). Pick it on the Mat tab, then
    # drive to it on the Path tab, facing up, and tap a point after it.
    page.click(by_testid("mats-tab-mat"))
    page.set_value("mat-pose-x", "800")
    page.set_value("mat-pose-y", "250")
    page.set_value("mat-pose-heading", "90")
    page.wait(0.4)
    # A click from script: the button may be below the panel's fold.
    open_row(page, by_testid("mat-lines-open"))
    page.eval(f"{by_testid('mat-line-pick')}.click()")
    page.wait(0.4)
    mat_click(page, 1000, 566, height)
    page.until(f"!!{by_testid('mat-line')}", timeout=10)
    # Open the page again: after a run the mat shows the run, not the path being made.
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mat-size')}", timeout=60)
    page.wait(0.8)
    page.click(by_testid("mats-tab-path"))
    window(page, PATH_HEIGHT)
    page.click(by_testid("path-clear"))
    look_at(page, 1000, 500, 1.6, height)
    page.click(by_testid("path-add-toLine"))
    page.until(f"!!{by_testid('path-item-resets')}", timeout=10)
    # Then forward 110 mm (the sensor's distance ahead), a right turn, and follow the line's
    # right edge (its lower edge, driving right) for 500 mm.
    page.click(by_testid("path-add-forward"))
    page.click(by_testid("path-straight-more"))
    page.click(by_testid("path-add-turn"))
    page.click(by_testid("path-add-follow"))
    page.click(by_testid("path-follow-right"))
    for _ in range(4):
        page.click(by_testid("path-follow-more"))
    select_move(page, 1)
    pictures.save("mats-lines", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "toline": tile(page, "path-add-toLine"),
        "follow": tile(page, "path-add-follow"),
        "lineup": tile(page, "path-add-lineUp"),
        "wall": tile(page, "path-add-wall"),
        "stop": near_mark(page, 1, -100, 0),
        "resets": left_of(page, by_testid("path-item-resets")),
    })

    # The same follow, closer: the sensor rides on the line's right edge.
    look_at(page, 1060, 430, 2.2, height)
    select_move(page, 4)
    pictures.save("lines-follow-edge", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "mode": centre(page, by_testid("path-follow-mode-edge"), -0.2, 0.7),
        "edge": centre(page, by_testid("path-follow-right"), 1.0, 0.0),
        "until": beside(page, by_testid("path-follow-until"), "right"),
        "curve": near_mark(page, 4, -230, 45),
        "resets": left_of(page, f"{path_item(4)}.querySelector('[data-testid=path-item-resets]')"),
    })

    lines_pictures(page, pictures, base, height)


def lines_pictures(page, pictures, base, height):
    """The Docs' Lines and walls page (ADR 0021): the Mat tab's lines and walls, and each move that
    finds the robot's place again, on the practice mat. Its black line runs from x = 400 to 1900 mm
    at y = 560 to 580 mm, and a second one crosses it at x = 1500 to 1520 mm, from y = 300 to
    850 mm (practice-mat.pdf). Line Rover's colour sensors are 110 mm ahead of its axle."""
    # The Mat tab, with the line picked before, and the walls.
    page.click(by_testid("mats-tab-mat"))
    window(page, 900)
    page.set_value("mat-robot-choice", "r-line", kind="HTMLSelectElement", event="change")
    place(page, 900, 250, 90)
    page.click(by_testid("mat-fit"))
    open_row(page, by_testid("mat-lines-open"))
    show(page, by_testid("mat-lines"))
    pictures.save("lines-mat", page, clip=[0, 0, WIDTH, 900], marks={
        "pick": beside(page, by_testid("mat-line-pick"), "right"),
        "line": mat_point(page, 1150, 570, height),
        "estimate": beside(page, by_testid("mat-line-source"), "right"),
        "readings": after_text(page, by_testid("mat-line-readings")),
        "measure": centre(page, by_testid("mat-line-measure"), 0.15, 1.0),
        "walls": after_text(page, f"{by_testid('mat-walls-field')}.querySelector('strong')"),
    })

    # Measure on the real mat: the dialog, before a hub is connected.
    page.click(by_testid("mat-line-measure"))
    page.until(f"!!{by_testid('measure-line')}?.open")
    page.wait(0.5)
    pictures.save("lines-measure", page, clip=union(page.rect(by_testid("measure-line")), pad=0), marks={
        "connect": after_text(page, "document.querySelector('[data-testid=measure-line] .calibrate-hub .field-hint')"),
        "sensor": centre(page, by_testid("measure-line-port"), 0.55, 0.5),
        "now": after_text(page, by_testid("measure-line-now")),
        "line": beside(page, by_testid("measure-line-read-line"), "right"),
        "mat": beside(page, by_testid("measure-line-read-mat"), "right"),
        "use": centre(page, by_testid("measure-line-save"), 0.97, 0.0),
    })
    page.click(by_text("[data-testid=measure-line] button", "Cancel"))
    page.until(f"!{by_testid('measure-line')}")

    # To a line: drive up until C sees the line, then turn right and drive on.
    page.click(by_testid("mats-tab-path"))
    window(page, PATH_HEIGHT)
    page.click(by_testid("path-clear"))
    look_at(page, 980, 420, 2, height)
    page.click(by_testid("path-add-toLine"))
    page.until(f"!!{by_testid('path-item-resets')}", timeout=10)
    page.click(by_testid("path-add-turn"))
    page.click(by_testid("path-add-forward"))
    for _ in range(5):
        page.click(by_testid("path-straight-more"))
    select_move(page, 1)
    pictures.save("lines-to-line", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "button": tile(page, "path-add-toLine"),
        "way": centre(page, by_testid("path-toline-backward"), 0.5, -0.5),
        "target": beside(page, by_testid("path-toline-target"), "right"),
        "stop": near_mark(page, 1, -110, 110),
        "after": near_mark(page, 3, 0, -45),
        "resets": left_of(page, f"{path_item(1)}.querySelector('[data-testid=path-item-resets]')"),
    })

    # Follow line between the two sensors, until both see the crossing line; then drive through
    # the crossing and follow on.
    page.click(by_testid("mats-tab-mat"))
    place(page, 850, 570, 0)
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    look_at(page, 1290, 570, 2.2, height)
    page.click(by_testid("path-add-follow"))
    page.set_value("path-between-until", "cross", kind="HTMLSelectElement", event="change")
    page.until(f"!!{by_testid('path-item-resets')}", timeout=10)
    page.click(by_testid("path-add-forward"))
    page.click(by_testid("path-straight-less"))
    page.click(by_testid("path-straight-less"))
    page.click(by_testid("path-add-follow"))
    for _ in range(2):
        page.click(by_testid("path-between-less"))
    select_move(page, 1)
    pictures.save("lines-follow-between", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "mode": centre(page, by_testid("path-follow-mode-between"), 0.5, -0.5),
        "until": left_of(page, by_testid("path-between-until")),
        "stop": near_mark(page, 1, 20, 110),
        "through": near_mark(page, 2, 70, -45),
        "resets": left_of(page, f"{path_item(1)}.querySelector('[data-testid=path-item-resets]')"),
    })

    # Line up, with Wide Rover: from 15° off, each wheel creeps to the line under its own side's
    # sensor.
    page.click(by_testid("mats-tab-mat"))
    page.set_value("mat-robot-choice", "r-wide", kind="HTMLSelectElement", event="change")
    place(page, 1000, 240, 75)
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    look_at(page, 1000, 420, 2.4, height)
    page.click(by_testid("path-add-lineUp"))
    page.until(f"!!{by_testid('path-item-resets')}", timeout=10)
    select_move(page, 1)
    pictures.save("lines-line-up", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "button": tile(page, "path-add-lineUp"),
        "ports": beside(page, by_testid("path-lineup-right"), "right"),
        "start": centre(page, "document.querySelector('.mat-robot-body')", 1.1, 0.5),
        "end": near_mark(page, 1, -120, 60),
        "resets": left_of(page, by_testid("path-item-resets")),
    })

    # Wall: back up to the bottom wall from 10° off and push flat; then a turn right beside the
    # wall, which the list says would sweep the robot into it.
    page.click(by_testid("mats-tab-mat"))
    page.set_value("mat-robot-choice", "r-line", kind="HTMLSelectElement", event="change")
    place(page, 1800, 330, 80)
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    look_at(page, 1800, 250, 2.6, height)
    page.click(by_testid("path-add-wall"))
    page.until(f"!!{by_testid('path-item-resets')}", timeout=10)
    page.click(by_testid("path-add-turn"))
    select_move(page, 1)
    above_foot(page, path_item(2))
    pictures.save("lines-wall", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "button": tile(page, "path-add-wall"),
        "push": beside(page, by_testid("path-wall-more"), "right"),
        "end": near_mark(page, 1, -105, 0),
        "resets": left_of(page, f"{path_item(1)}.querySelector('[data-testid=path-item-resets]')"),
        "problem": centre(page, f"{path_item(2)}.querySelector('[data-testid=path-item-problem]')", 0.92, 0.78),
    })

    # How sure: Line Rover with an example drift drives 600 mm right, turns and drives 250 mm up;
    # To a line and Follow line (until the crossing line) find its place again. How sure is opened.
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {robots_store(ROBOT, {**LINE_ROBOT, 'drift': EXAMPLE_DRIFT}, WIDE_ROBOT)})")
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mats-tab-mat')}", timeout=60)
    page.click(by_testid("mats-tab-mat"))
    page.until(f"!!{by_testid('mat-size')}", timeout=60)
    page.wait(0.8)
    place(page, 400, 150, 0)
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    look_at(page, 1060, 430, 2.6, height)
    mat_click(page, 1000, 150, height)
    mat_click(page, 1000, 400, height)
    page.click(by_testid("path-add-toLine"))
    page.click(by_testid("path-add-forward"))
    page.click(by_testid("path-straight-more"))
    page.click(by_testid("path-straight-more"))
    page.click(by_testid("path-add-turn"))
    page.click(by_testid("path-add-follow"))
    page.set_value("path-between-until", "cross", kind="HTMLSelectElement", event="change")
    page.until(f"!!{by_testid('path-sure-with')}", timeout=60)
    select_move(page, 3)
    page.until(f"!!{by_testid('mat-plan-spread')}", timeout=30)
    open_row(page, by_testid("path-sure-open"))
    show(page, by_testid("path-sure-with"))
    pictures.save("lines-how-sure", page, clip=[0, 0, WIDTH, PATH_HEIGHT], marks={
        "circle": centre(page, "document.querySelector('[data-testid=mat-plan-spread] .mat-spread-ring')", 1.0, 0.0),
        "toline": after_text(page, f"{path_item(3)}.querySelector('[data-testid=path-item-sure]')"),
        "sure": after_text(page, f"{by_testid('path-sure-open')}.querySelector('strong')"),
        "compare": beside(page, by_testid("path-sure-with"), "right"),
    })
    window(page, 900)


def physics_pictures(page, pictures, base):
    """Solid objects and physics (ADR 0020, steps 13a and 13b): a box of 120 g on the mat, a run
    that pushes it, and the run in 3D. Run last of the Mats pictures, and the box removed after,
    so the other pictures do not show it."""
    window(page, 900)
    page.go(f"{base}/mats")
    # The page opens on the tab used last; the mat's size shows on the Mat tab.
    page.until(f"!!{by_testid('mats-tab-mat')} || !!{by_testid('mats-empty')}", timeout=60)
    if page.eval(f"!!{by_testid('mats-empty')}"):
        page.set_file("mat-add-input", os.path.join(HERE, "practice-mat.pdf"))
        page.until("!!document.querySelector('[data-testid=add-mat][open]')")
        page.wait(0.4)
        page.click("document.querySelector('[data-testid=add-mat-save]')")
        page.until(f"!!{by_testid('mat-size')} && !document.querySelector('[data-testid=add-mat][open]')", timeout=60)
        page.go(f"{base}/mats")
    page.click(by_testid("mats-tab-mat"))
    page.until(f"!!{by_testid('mat-size')}", timeout=60)
    page.wait(0.8)
    page.set_value("mat-robot-choice", "r-docs", kind="HTMLSelectElement", event="change")
    place(page, 300, 250, 0)
    height = page.eval("+document.querySelector('.mat-edge').getAttribute('height')")
    page.click(by_testid("mat-fit"))
    page.click(by_testid("mat-tool-area"))
    drag(page, mat_point(page, 650, 310, height), mat_point(page, 730, 190, height))
    page.click(by_testid("mat-tool-move"))
    last = "[...document.querySelectorAll('[data-testid=mat-areas] li')].at(-1)"
    page.eval(f"""(() => {{ const name = {last}.querySelector('input[aria-label="Area name"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(name, 'Box');
      name.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()""")
    open_row(page, f"{last}.querySelector('[data-testid=mat-area-open]')")
    kind = f"{last}.querySelector('[data-testid=mat-area-kind-object]')"
    page.eval(f"{kind}.click()")
    page.wait(0.5)
    page.set_value("mat-area-height", "60")
    page.set_value("mat-area-mass", "120")
    show(page, last)
    pictures.save("mats-objects", page, clip=[0, 0, WIDTH, 900], marks={
        "object": centre(page, "[...document.querySelectorAll('[data-testid=mat-area]')].at(-1)", 0.5, 0.5),
        "kind": centre(page, kind, 0.86, 0.12),
        "colour": after_text(page, f"{last}.querySelector('[data-testid=mat-area-colour-name]')"),
        "shape": left_of(page, by_testid("mat-area-shape")),
        "weight": left_of(page, by_testid("mat-area-mass")),
        "fixed": left_of(page, by_testid("mat-area-fixed")),
    })

    # A path that drives 1000 mm into it, run with physics on.
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    page.click(by_testid("path-add-forward"))
    page.eval("""(() => { const el = document.querySelector('[data-testid=path-straight-mm]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '1000');
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new FocusEvent('blur')); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()""")
    page.wait(0.6)
    page.eval(f"{by_testid('path-run')}.click()")
    page.until(f"!!{by_testid('run-checks')}", timeout=90)
    page.wait(1.0)
    page.set_value("playback-time", "100000")
    page.wait(0.6)
    page.eval(f"{by_testid('run-checks')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    pictures.save("mats-physics", page, clip=[0, 0, WIDTH, 900], marks={
        "pushed": centre(page, "document.querySelector('[data-testid=mat-pushed] rect')", 0.5, 0.5),
        "start": centre(page, "[...document.querySelectorAll('[data-testid=mat-area]')].at(-1)", 0.5, 0.5),
        "happened": left_of(page, "[...document.querySelectorAll('[data-testid=run-checks] li')].find(li => li.textContent.includes('Pushed'))"),
    })

    # The same run in 3D, half way through.
    page.click(by_testid("playback-3d"))
    page.until("['ready', 'error'].includes(document.querySelector('[data-testid=mat-3d]')?.dataset.status)", timeout=90)
    page.set_value("playback-time", "2400")
    page.wait(1.5)
    view = page.rect(by_testid("mat-3d"))
    pictures.save("mats-3d", page, clip=[0, 0, WIDTH, 900], marks={
        "button": centre(page, by_testid("playback-3d"), 0.0, -0.1),
        # The camera follows the robot: half way through, its body is just right of the middle.
        "robot": [view[0] + view[2] * 0.53, view[1] + view[3] * 0.44],
    })

    # Tidy up: back to the view from above, the box and the path removed.
    page.click(by_testid("playback-above"))
    page.click(by_testid("mats-tab-mat"))
    page.eval(f"{last}.querySelector('[data-testid=mat-area-remove]').click()")
    page.wait(0.4)


def grown_up_pictures(page, pictures, base):
    # A taller window: the settings' window, with its picture, shows whole down to its button.
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    open_blocks(page, base, python=False)
    page.click(by_testid("save"))
    page.until("!!document.querySelector('dialog[open]')")
    page.click(by_testid("save-setup-github"))
    page.until(f"!!{by_testid('github-dialog')}?.open")
    page.wait(0.5)
    pictures.save("grown-ups-github", page, clip=union(page.rect(by_testid("github-dialog")), pad=0))
    page.eval(f"{by_testid('github-dialog')}.close()")
    page.wait(0.3)
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})

    open_blocks(page, base, python=False)
    page.click(by_testid("toggle-ai"))
    page.until(f"!!{by_testid('ai-set-up')}")
    page.click(by_testid("ai-set-up"))
    page.until("!!document.querySelector('dialog[open]')")
    page.wait(0.5)
    pictures.save("grown-ups-ai", page, clip=union(page.rect("document.querySelector('dialog[open]')"), pad=0))


def read_index():
    """The index as pictures.ts has it now (Prettier's TypeScript, read back as JSON), so that
    --only can replace some pictures and keep the others."""
    with open(INDEX, encoding="utf-8") as handle:
        text = handle.read()
    body = text[text.index("export const PICTURES = ") + len("export const PICTURES = "):text.index(" as const;")]
    body = body.replace("'", '"')
    body = re.sub(r"([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', body)
    body = re.sub(r",(\s*[}\]])", r"\1", body)
    return json.loads(body)


def write_index(index):
    lines = [
        "/**",
        " * The Docs' screenshots in public/docs/: size, and where the parts the Docs point at are, in % of",
        " * the picture. Written by scripts/docs-pictures/docs_pictures.py; do not edit by hand.",
        " */",
        "export const PICTURES = " + json.dumps(dict(sorted(index.items())), indent=2, ensure_ascii=False) + " as const;",
        "",
        "export type PictureName = keyof typeof PICTURES;",
        "",
    ]
    with open(INDEX, "w", encoding="utf-8") as handle:
        handle.write("\n".join(lines))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("base", help="where the built site is served, e.g. http://127.0.0.1:3399")
    parser.add_argument("--chrome", default=os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome"))
    parser.add_argument("--port", type=int, default=PORT,
                        help=f"the browser's DevTools port (default {PORT}); choose another when that one is in use")
    parser.add_argument("--thumbs-only", nargs="*", metavar="LEVEL",
                        help="take only the Learn levels' pictures (public/learn-thumbs/), not the Docs'; "
                             "name levels to retake only those")
    parser.add_argument("--only", nargs="+", metavar="FUNCTION",
                        help="take only these Docs pictures, by the function that takes them "
                             "(learn_map_picture, learn_projects_picture, …), keeping the others' index")
    args = parser.parse_args()
    only = [globals().get(name) for name in args.only or []]
    if not all(callable(function) and function.__name__.endswith(("_picture", "_pictures")) for function in only):
        sys.exit(f"--only takes picture functions, such as learn_map_picture: {args.only}")
    if not args.chrome:
        sys.exit("Chromium or Chrome is needed: pass --chrome or set CHROME.")
    port = args.port
    os.makedirs(OUT_DIR, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="matpilot-docs-")
    browser = subprocess.Popen([args.chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pictures = Pictures(args.base)
    try:
        page = open_page(port)
        if args.thumbs_only is not None:
            learn_thumbs(page, args.base, args.thumbs_only)
        elif only:
            for function in only:
                function(page, pictures, args.base)
        else:
            blocks_pictures(page, pictures, args.base)
            robots_pictures(page, pictures, args.base)
            learn_pictures(page, pictures, args.base)
            mats_pictures(page, pictures, args.base)
            physics_pictures(page, pictures, args.base)
            grown_up_pictures(page, pictures, args.base)
        errors = page.errors()
        if errors:
            print("Errors on the pages:", *errors, sep="\n  ", file=sys.stderr)
    finally:
        stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    if args.thumbs_only is None:
        index = {**read_index(), **pictures.index} if only else pictures.index
        write_index(index)
        print(f"{len(pictures.index)} pictures in {OUT_DIR}; their index in {INDEX}")
    else:
        print(f"the Learn levels' pictures in {THUMBS_DIR}")


if __name__ == "__main__":
    main()
