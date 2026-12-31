#!/usr/bin/env python3
"""End-to-end check that a run shows the hub's 5 x 5 lights and its round button as the program
lights them (src/lib/sim/hub-lights.ts), on the built site, in headless Chromium:

- mats: a program shows a picture, then a number, then one light, on the Mats page. At a moment of
  each, the pixels of the hub's small face over the mat and, in 3D, of the lights on the robot's own
  hub are the ones the real hub lights; the button has its colour; going back in time shows the
  lights of then; once the program has ended, both show the hub's own picture;
- none: a program that lights nothing gets no face, and the 3D view draws nothing on the hub;
- learn: a Learn level's run as it plays, and step by step, on a phone in Thai and in the dark;
- watch: Watch how to pass, of a level whose solution lights the button, has the small hub too;
- team: two robots, one of which lights its hub: one face, with that robot's letter.

The page has no hook for the 3D lights: a script put into the page before it loads keeps the
matrices the 25 lights are drawn with (the only shape of 150 corners), and this works out from them
where each light is on the screen.

Usage: run_hub_lights.py http://127.0.0.1:3399 [mats none learn watch team]   (CHROME names the browser;
E2E_PORT, E2E_SHOTS a folder; all of them when none is named)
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
STAGES = sys.argv[2:] or ["mats", "none", "learn", "watch", "team"]
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="run-hub-lights-shots-")
os.makedirs(SHOTS, exist_ok=True)
T = dp.by_testid
results = []

# The last matrices the 25 lights were drawn with, for each hub in the picture.
WATCH = """(() => {
  window.__mpHubs = [];
  const gl = WebGL2RenderingContext.prototype;
  const places = new Map();
  const program = new WeakMap();
  const buffer = new WeakMap();
  const sent = new Map();
  const wrap = (name, before) => {
    const real = gl[name];
    gl[name] = function (...args) {
      before(this, args);
      return real.apply(this, args);
    };
  };
  const getUniformLocation = gl.getUniformLocation;
  gl.getUniformLocation = function (of, name) {
    const place = getUniformLocation.call(this, of, name);
    if (place && (name === 'modelViewMatrix' || name === 'projectionMatrix')) places.set(place, [of, name]);
    return place;
  };
  wrap('useProgram', (context, [next]) => program.set(context, next));
  wrap('bindFramebuffer', (context, [, next]) => buffer.set(context, next));
  wrap('uniformMatrix4fv', (context, [place, , value]) => {
    const known = place && places.get(place);
    // Sent only when it changes, so the last one is kept.
    if (known) sent.set(known[0], { ...sent.get(known[0]), [known[1]]: [...value] });
  });
  wrap('clear', (context) => {
    if (!buffer.get(context) && context.canvas.closest?.('[data-testid=mat-3d]')) window.__mpHubs = [];
  });
  wrap('drawElements', (context, [, count]) => {
    if (count !== 150 || buffer.get(context) || !context.canvas.closest?.('[data-testid=mat-3d]')) return;
    window.__mpHubs.push(sent.get(program.get(context)));
  });
})();"""

HEART = ["01010", "11111", "11111", "01110", "00100"]
FORTY_TWO = ["10011", "11001", "11011", "01010", "01011"]
ONE_LIGHT = ["00001", "00000", "00000", "00000", "00000"]
IDLE = ["01110", "01110", "01110", "00000", "10000"]
DARK = ["00000"] * 5
# "H", then "i".
LETTERS = [["10010", "10010", "11110", "10010", "10010"], ["01000", "00000", "01000", "01000", "01000"]]

LIGHTS = """from pybricks.hubs import PrimeHub
from pybricks.parameters import Color, Icon
from pybricks.tools import wait

hub = PrimeHub()
hub.light.on(Color.RED)
hub.display.icon(Icon.HEART)
wait(1000)
hub.display.number(42)
wait(1000)
hub.light.off()
hub.display.off()
hub.display.pixel(0, 4)
wait(1000)
"""


# How much taller the page is than its window, px: words for a screen reader only are laid out with no
# place of their own, and could make it so.
TALLER = "document.documentElement.scrollHeight - window.innerHeight"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, scale=2, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": mobile})


def frames(page):
    page.eval("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50))))")


def is_lit(pixel):
    """Amber: far more red than blue."""
    return pixel[0] - pixel[2] > 90 and pixel[0] > 170


def read_rows(picture, points, scale):
    """Which of 25 places of a screenshot are lit, as rows of 0 and 1."""
    lit = ["1" if is_lit(picture.getpixel((round(x * scale), round(y * scale)))[:3]) else "0" for x, y in points]
    return ["".join(lit[row * 5:row * 5 + 5]) for row in range(5)]


def face_points(page, index=0):
    """The middles of the 25 lights of the small hub over the view, on the screen; then its button's."""
    return page.eval(f"""(() => {{
      const face = document.querySelectorAll('[data-testid=hub-faces] [data-testid=hub-face]')[{index}];
      if (!face) return null;
      return [...face.querySelectorAll('.hub-face-light, .hub-face-button')].map((cell) => {{
        const box = cell.getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      }});
    }})()""")


def hub_points(page, index=0):
    """The middles of the 25 lights on the robot's hub in the 3D view, on the screen."""
    hubs = page.eval("window.__mpHubs")
    if len(hubs) <= index:
        return None
    lens, place = hubs[index]["projectionMatrix"], hubs[index]["modelViewMatrix"]
    x0, y0, w, h = page.rect(f"{T('mat-3d')}.querySelector('canvas')")

    def times(m, p):
        return [sum(m[column * 4 + row] * p[column] for column in range(4)) for row in range(4)]

    points = []
    for light in range(25):
        # Where src/lib/ldraw/hub-face.ts has them, in the hub's own frame (LDU).
        at = times(lens, times(place, [-42 + light % 5 * 21, -79.3, 40 - light // 5 * 20, 1]))
        points.append((x0 + w * (1 + at[0] / at[3]) / 2, y0 + h * (1 - at[1] / at[3]) / 2))
    return points


def example(page):
    """The example claw robot on the example mat, as "Try an example" makes them."""
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=60)
    page.click(T("robot-example"))
    page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=60)
    page.click(T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)


def run_python(page, code):
    """The program the Blocks page last made, run on the Mats page."""
    program = {"name": "My program", "files": [{"name": "main.py", "code": code}], "problems": 0, "robotId": None}
    page.eval(f"localStorage.setItem('matpilot.blocks.python.v1', {json.dumps(json.dumps(program))})")
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-run')}", timeout=60)
    page.click(T("mats-tab-run"))
    page.until(f"!!{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    page.eval(f"{T('run-start')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.click(T("run-start"))
    page.until(f"!!{T('run-result')}", timeout=60)
    page.wait(0.5)


def view(page, three_d):
    if page.eval(f"!!{T('mat-3d')}") != three_d:
        page.click(T("playback-3d" if three_d else "playback-above"))
    if three_d:
        page.until(f"['ready', 'error'].includes({T('mat-3d')}?.dataset.status)", timeout=120)
    page.wait(0.8)


def seek(page, ms):
    page.set_value("playback-time", str(ms))
    frames(page)


def mouse(page, kind, x, y, button="none", buttons=0, **more):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": button, "buttons": buttons, **more})


def look_down(page):
    """Turns the view to look at the robot from high above, and goes nearer."""
    x, y, w, h = page.rect(T("mat-3d"))
    x, y = x + w / 2, y + h / 2
    mouse(page, "mouseMoved", x, y)
    mouse(page, "mousePressed", x, y, "left", 1, clickCount=1)
    for i in range(1, 9):
        mouse(page, "mouseMoved", x, y + 14 * i, "left", 1)
    mouse(page, "mouseReleased", x, y + 112, "left", 0, clickCount=1)
    for _ in range(6):
        mouse(page, "mouseWheel", x, y, deltaX=0, deltaY=-300)
        page.wait(0.1)
    page.wait(0.5)


MOMENTS = [(500, "a picture", HEART, True), (1500, "a number", FORTY_TWO, True), (2500, "one light", ONE_LIGHT, False)]


def mats(page):
    size(page, 1280, 900)
    example(page)
    run_python(page, LIGHTS)
    end = int(page.eval(f"+{T('playback-time')}.max"))
    check("mats: the run lasts as long as its waits", end == 3000, end)
    listed = page.eval(f"{T('run-output')}.innerText")
    pictures = page.eval(f"{T('run-output')}.querySelectorAll('[data-testid=hub-face]').length")
    # "off" and the one light come at the same moment: the picture is the light's.
    check("mats: a heart, 42 and one light are listed with their pictures", pictures == 3, f"{pictures}: {listed}")
    check("mats: the page is no taller than the window", page.eval(TALLER) <= 0, page.eval(TALLER))
    page.eval(f"{T('run-output')}.scrollIntoView({{ block: 'center' }})")
    page.shot(page.rect(T("run-output"))).convert("RGB").save(os.path.join(SHOTS, "mats-list.png"))

    for three_d in (False, True):
        where = "3D" if three_d else "from above"
        view(page, three_d)
        if three_d:
            look_down(page)
        # In order, then back to the first: the lights of that moment, whatever was shown before.
        for ms, name, rows, red in [*MOMENTS, MOMENTS[0]]:
            seek(page, ms)
            picture = page.shot().convert("RGB")
            points = face_points(page)
            got = read_rows(picture, points[:25], 2) if points else None
            check(f"mats, {where}: at {ms} ms the small hub shows {name}", got == rows, got)
            button = picture.getpixel((round(points[25][0] * 2), round(points[25][1] * 2)))
            check(f"mats, {where}: and its button is {'red' if red else 'dark'}",
                  (button[0] > 180 and button[1] < 110) == red, button)
            if three_d:
                on_hub = hub_points(page)
                got = read_rows(picture, on_hub, 2) if on_hub else None
                check(f"mats, 3D: at {ms} ms the robot's own hub shows {name}", got == rows, got)
            picture.save(os.path.join(SHOTS, f"mats-{'3d' if three_d else '2d'}-{ms}.png"))
        was = page.rect(f"{T('hub-faces')}.querySelector('[data-testid=hub-face]')")
        seek(page, end)
        now = page.rect(f"{T('hub-faces')}.querySelector('[data-testid=hub-face]')")
        check(f"mats, {where}: the small hub stays where it is when the program ends", was == now, f"{was} {now}")
        picture = page.shot().convert("RGB")
        check(f"mats, {where}: once the program has ended, the small hub shows the hub's own picture",
              read_rows(picture, face_points(page)[:25], 2) == IDLE)
        if three_d:
            check("mats, 3D: and so does the robot's hub", read_rows(picture, hub_points(page), 2) == IDLE)
        picture.save(os.path.join(SHOTS, f"mats-{'3d' if three_d else '2d'}-end.png"))


def none(page):
    size(page, 1280, 900)
    example(page)
    run_python(page, "from pybricks.tools import wait\n\nprint('hello')\nwait(1000)\n")
    check("none: a program that lights nothing gets no hub, from above", not page.eval(f"!!{T('hub-faces')}"))
    view(page, True)
    seek(page, 500)
    check("none: nor in 3D, and nothing is drawn on the robot's",
          not page.eval(f"!!{T('hub-faces')}") and page.eval("window.__mpHubs.length") == 0)
    check("none: nor in the list of what it printed", not page.eval(f"!!{T('run-output')}?.querySelector('[data-testid=hub-face]')"))


# --- Learn ------------------------------------------------------------------------------------------


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def wait(seconds):
    return {"type": "mp_wait_seconds", "inputs": {"SECONDS": num(seconds)}}


def show(rows):
    return {"type": "mp_light_show", "fields": {"PICTURE": "".join(rows).replace("1", "a")}}


def write(text):
    return {"type": "mp_light_write", "inputs": {"TEXT": {"shadow": {"type": "text", "fields": {"TEXT": text}}}}}


def button(colour):
    return {"type": "mp_light_button", "fields": {"COLOR": colour}}


def program(*blocks):
    chain = None
    for block in reversed(blocks):
        chain = {**block, **({"next": {"block": chain}} if chain else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": chain}}]}}


def open_level(page, level, blocks, locale="en", theme=None):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    store = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": blocks}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
    if theme:
        page.eval(f"localStorage.setItem('matpilot.theme.v1', '{theme}')")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def lights_of(page, inside="hub-faces", index=0):
    """What a hub's face says it shows (its picture is read from the pixels in `mats`)."""
    values = page.eval(f"{T(inside)}?.querySelectorAll('[data-testid=hub-face]')[{index}]?.dataset.lights ?? null")
    if values is None:
        return None
    return as_rows(values)


def shown_step(page):
    """The hub's picture in the values of a step, and its words."""
    return page.eval(f"""(() => {{
      const box = {VALUES};
      const face = box?.querySelector('[data-testid=hub-face]');
      const words = box?.querySelector('.hub-face-row')?.parentElement;
      return {{ lights: face?.dataset.lights ?? null, words: words?.textContent ?? null,
        hidden: !!words?.querySelector('.visually-hidden') }};
    }})()""")


def press(page, testid):
    """Presses a button of the page, wherever it is: on a phone, Run is below the screen."""
    button_js = f"document.querySelector('[data-testid=\"{testid}\"]')"
    page.eval(f"{button_js}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(button_js)


# The values of a step that are on the screen: in the bar on a phone, else beside the story.
VALUES = "[...document.querySelectorAll('.learn-step-values-box')].find((each) => each.offsetParent)"


# Notes each change of the small hub's lights as the page makes it.
RECORD = """(() => {
  window.__mpShown = [];
  new MutationObserver(() => {
    const lights = document.querySelector('[data-testid=hub-faces] [data-testid=hub-face]')?.dataset.lights;
    if (lights && window.__mpShown.at(-1) !== lights) window.__mpShown.push(lights);
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-lights'] });
})()"""


def as_rows(lights):
    cells = ["1" if float(value) > 0 else "0" for value in lights.split(" ")]
    return ["".join(cells[row * 5:row * 5 + 5]) for row in range(5)]


def playback(page, name, blocks, locale, theme):
    """All the lights of a run as it plays, in order. Each picture moves the run on by the same little,
    however slow the browser draws, so none can be jumped over."""
    clock = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": dp.STEPPED_CLOCK})["identifier"]
    open_level(page, "moves-4", blocks, locale, theme)
    page.eval(RECORD)
    press(page, "learn-run")
    page.until(f"!!{T('learn-result')} && !!{T('learn-again')} && !{T('learn-again')}.disabled", timeout=240)
    page.wait(1.0)
    seen = [as_rows(lights) for lights in page.eval("window.__mpShown")]
    check(f"{name}: while it plays, the picture, each letter and the dark after it, then the hub's own picture",
          seen[seen.index(HEART):] == [HEART, LETTERS[0], DARK, LETTERS[1], DARK, IDLE] if HEART in seen else False, seen)
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": clock})


def level_run(page, name, locale, theme):
    blocks = program(button("GREEN"), show(HEART), move(150), write("Hi"), move(150))
    playback(page, name, blocks, locale, theme)
    open_level(page, "moves-4", blocks, locale, theme)
    press(page, "learn-camera-follow")
    press(page, "learn-run")
    page.until(f"!!{T('hub-faces')}", timeout=60)
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.until(f"{T('hub-faces')}.querySelector('[data-testid=hub-face]').dataset.lights.includes('100')", timeout=60)
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"learn-{name}-play.png"))
    page.until(f"!!{T('learn-again')} && !{T('learn-again')}.disabled", timeout=120)
    page.wait(1.0)
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"learn-{name}-end.png"))
    said = page.eval(f"{T('hub-faces')}.querySelector('[role=img]').getAttribute('aria-label')")
    check(f"{name}: a screen reader hears it", len(said) > 10, said)
    print(f"     it says: {said}")

    press(page, "learn-step-by-step")
    page.until(f"!!{T('learn-stepbar')}", timeout=120)
    page.wait(0.5)
    steps, taller = [], []
    for _ in range(12):
        steps.append((shown_step(page), lights_of(page)))
        taller.append(page.eval(TALLER))
        page.shot().convert("RGB").save(os.path.join(SHOTS, f"learn-{name}-step-{len(steps)}.png"))
        page.eval(f"{VALUES}.scrollIntoView({{ block: 'center' }})")
        page.shot(page.rect(VALUES)).convert("RGB").save(os.path.join(SHOTS, f"learn-{name}-values-{len(steps)}.png"))
        if page.eval(f"{T('learn-step-next')}.disabled"):
            break
        press(page, "learn-step-next")
        page.wait(2.4)
    hearts = [step for step, _ in steps if step["lights"] and step["lights"].count("100") == 16]
    check(f"{name}: step by step, the values show the picture, its words for a screen reader only",
          any(step["hidden"] and "a picture" in (step["words"] or "") for step in hearts), steps)
    check(f"{name}: and the hub over the view shows the same lights at every step",
          all(step["lights"] is None or as_rows(step["lights"]) == rows for step, rows in steps), steps)
    if name.startswith("laptop"):
        check(f"{name}: the page is no taller than the window at any step", max(taller) <= 0, taller)
    press(page, "learn-step-done")


def learn(page):
    size(page, 1280, 800, 1)
    level_run(page, "laptop-en", "en", "light")
    size(page, 390, 844, 2, mobile=True)
    level_run(page, "phone-th-dark", "th", "dark")


def watch(page):
    """Watch how to pass, of a level whose own solution lights the button."""
    size(page, 1280, 800, 2)
    open_level(page, "together-3", program())
    press(page, "learn-watch-open")
    page.until(f"!!{T('learn-watch')}?.querySelector('[data-testid=hub-faces]')", timeout=120)
    page.until(f"!!{T('learn-watch')}.querySelector('[data-button]:not([data-button=\"\"])')", timeout=60)
    check("watch: the small picture of a pass has the robot's hub, its button lit", True)
    page.shot(page.rect(T("learn-watch"))).convert("RGB").save(os.path.join(SHOTS, "watch.png"))


def team(page):
    size(page, 1280, 800, 1)
    open_level(page, "crossing-1", program(button("BLUE"), show(HEART), wait(20), move(100)))
    press(page, "learn-run")
    page.until(f"!!{T('hub-faces')}", timeout=60)
    page.wait(1.0)
    names = page.eval(f"[...{T('hub-faces')}.querySelectorAll('[role=img]')].map((each) => each.dataset.robot)")
    check("team: the robot that lights its hub has a face, with its letter", names == ["A"], names)
    check("team: with its lights", lights_of(page) == HEART, lights_of(page))
    check("team: and only that robot's hub is lit in 3D", page.eval("window.__mpHubs.length") == 1, page.eval("window.__mpHubs.length"))
    page.shot().convert("RGB").save(os.path.join(SHOTS, "team.png"))


def stage(name):
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9384"))
    profile = tempfile.mkdtemp(prefix="run-hub-lights-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WATCH})
        try:
            {"mats": mats, "none": none, "learn": learn, "watch": watch, "team": team}[name](page)
        except (TimeoutError, RuntimeError) as problem:
            page.shot().save(os.path.join(SHOTS, f"{name}-failed.png"))
            check(f"{name}: goes to its end", False, f"{type(problem).__name__}: {problem}")
        errors = page.errors()
        check(f"{name}: no errors on the page", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    for name in STAGES:
        stage(name)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
