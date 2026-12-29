#!/usr/bin/env python3
"""End-to-end check of a robot on tracks (ADR 0047), in headless Chromium, in English and in Thai, on
a computer and on a phone:
- the Robots page offers Wheels and Tracks as two pictures, Wheels pressed, and pressing Tracks and
  then Wheels gives back the very robot there was;
- with Tracks, each box has its numbered arrow in the pictures, and the body no longer asks for an
  axle; the drawings have belts; the note about rubbing opens Measure on the floor, which takes
  fewer turns than a robot on wheels may make, gives the program its own number between the belts and
  leaves the ruler's in its box;
- a robot from a LEGO model keeps its wheels: Tracks is there, off, with the reason;
- Blocks names its belts' ports, and its Python steers by the gyro, which a robot on wheels' does not;
- the Mats page draws belts from above, and in a run's 3D view their cleats move as the robot drives
  and are back where they were at an earlier moment.

Usage: robots_tracks.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
import run_wheels as runs  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="robots-tracks-shots-")
T = dp.by_testid
results = []
ROBOT = {"id": "r-1", "name": "Digger", "notes": "",
         "body": {"widthMm": 150, "lengthMm": 200, "heightMm": 90, "axleFromBackMm": 100},
         "wheels": {"diameterMm": 50, "widthMm": 20, "trackMm": 120},
         "drive": {"left": "A", "right": "B", "mirrored": "left", "motor": "spike-large"}, "motors": [],
         "sensors": [{"type": "color", "port": "D", "xMm": 88, "yMm": 0, "facing": "down"}],
         "speed": {"mode": "auto"}, "massG": None, "drift": {"perMetreMm": None, "per90Deg": None}, "model": None}
DIGGER = {**ROBOT, "tracks": {"heightMm": 50, "apartMm": 120, "onFloorMm": 120, "gyro": True}}
BOXES = {"tracks-height": "1", "tracks-width": "2", "tracks-apart": "3", "tracks-on-floor": "4", "tracks-middle": "5"}
WORDS = {"en": {"tracks": "Tracks", "ports": "Belts: left A, right B"},
         "th": {"tracks": "สายพาน", "ports": "สายพาน: ซ้าย A ขวา B"}}
DRIVES = [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
        "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
        "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 200}}}}}}}]}}}]

# Where the cleats of the belts are, as the page hands them to the graphics card: three.js keeps one
# matrix for each cleat, all of a belt's in one piece.
BELTS = """(() => {
  const gl = WebGL2RenderingContext.prototype;
  window.__cleats = new Map();
  window.__beltDraws = 0;
  let bound = null;
  const seen = (data) => {
    if (data instanceof Float32Array && data.length >= 12 * 16 && data.length % (6 * 16) === 0 && data[15] === 1 && data[31] === 1) {
      window.__cleats.set(bound, [data[12], data[13], data.length / 16]);
    }
  };
  for (const name of ['bufferData', 'bufferSubData']) {
    const real = gl[name];
    gl[name] = function (...args) { seen(args[name === 'bufferData' ? 1 : 2]); return real.apply(this, args); };
  }
  const bind = gl.bindBuffer;
  gl.bindBuffer = function (target, buffer) { bound = buffer; return bind.call(this, target, buffer); };
  const draw = gl.drawElementsInstanced;
  gl.drawElementsInstanced = function (...args) { window.__beltDraws += 1; return draw.apply(this, args); };
})();"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name, clip=None):
    page.shot(clip).save(os.path.join(SHOTS, f"{name}.png"))


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def fresh(page, locale, robot, **more):
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(robot, open_id=robot['id'])})")
    for key, value in more.items():
        page.eval(f"localStorage.setItem({json.dumps('matpilot.' + key.replace('__', '.'))}, {json.dumps(json.dumps(value))})")


def kept(page):
    return page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0]")


def tap(page, testid):
    page.eval(f"{T(testid)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.15)
    page.click(T(testid))
    page.wait(0.25)


def pressed(page):
    return page.eval(f"[{T('drive-on-wheels')}, {T('drive-on-tracks')}].map(b => b.getAttribute('aria-pressed'))")


def arrows(page, section):
    return page.eval(f"[...{T('measure-' + section)}.querySelectorAll('.measure-arrow text')].map(t => t.textContent.trim()).sort()")


def sideways(page):
    return page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def robots_page(page, locale, width, height):
    name = f"{locale} {width}"
    size(page, width, height)
    fresh(page, locale, ROBOT)
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('drive-on-tracks')}")
    page.wait(0.8)
    before = {key: value for key, value in kept(page).items() if key != "model"}  # no model: the page keeps no key
    check(f"{name}: a robot starts on wheels, with no belts drawn", pressed(page) == ["true", "false"]
          and "tracks" not in before and page.eval("document.querySelectorAll('.robot-tread').length") == 0, before)
    check(f"{name}: the choice names both", WORDS[locale]["tracks"] in page.eval(f"{T('drive-on-tracks')}.innerText"))
    tap(page, "drive-on-tracks")
    tap(page, "drive-on-wheels")
    back = kept(page)
    check(f"{name}: Tracks, then Wheels, is the same robot", back == before, back)

    tap(page, "drive-on-tracks")
    robot = kept(page)
    check(f"{name}: on tracks it starts from the wheels' sizes", pressed(page) == ["false", "true"] and robot.get("tracks") ==
          {"heightMm": 50, "apartMm": 120, "onFloorMm": 150, "gyro": True} and robot["wheels"] == ROBOT["wheels"], robot.get("tracks"))
    check(f"{name}: an arrow for every box of the belts", arrows(page, "tracks") == sorted(BOXES.values()), arrows(page, "tracks"))
    check(f"{name}: the body asks for no axle", arrows(page, "body") == ["1", "2", "3"] and page.eval(f"!{T('robot-axle')}"), arrows(page, "body"))
    for box, mark in BOXES.items():
        tap(page, box)
        beside = page.eval(f"{T(box)}.closest('.robot-number').querySelector('.measure-mark')?.textContent")
        lit = page.eval("[...document.querySelectorAll('.measure-arrow[data-active] text')].map(t => t.textContent.trim())")
        check(f"{name}: {box} is number {mark}, and its arrow alone is lit", beside == mark and lit == [mark], [beside, lit])
    page.eval(f"{T('tracks-on-floor')}.select()")
    for each in "120":
        page.send("Input.dispatchKeyEvent", {"type": "keyDown", "text": each, "key": each})
        page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": each})
    page.wait(0.4)
    check(f"{name}: a number typed is kept, and nothing is wrong", kept(page)["tracks"]["onFloorMm"] == 120
          and page.eval(f"!{T('robot-problems')}"), kept(page)["tracks"])
    drawn = page.eval("[...document.querySelectorAll('svg')].map(s => s.querySelectorAll('.robot-tread').length).filter(Boolean)")
    check(f"{name}: belts in the big drawing and in the measuring pictures", len(drawn) >= 3, drawn)
    check(f"{name}: nothing runs off the side", sideways(page) <= 0, sideways(page))
    page.eval(f"{T('drive-on')}.closest('fieldset').scrollIntoView({{ block: 'start' }})")
    page.wait(0.3)
    shot(page, f"{locale}-{width}-tracks")
    page.eval(f"{T('tracks-note')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    shot(page, f"{locale}-{width}-note")
    tap(page, "measure-info-tracks")
    help_box = page.eval(f"(() => {{ const e = {T('measure-help-tracks')}; const r = e.getBoundingClientRect(); return [e.querySelectorAll('svg text').length, r.right <= innerWidth + 1]; }})()")
    check(f"{name}: i shows how to measure belts", help_box and help_box[0] > 6 and help_box[1], help_box)
    page.eval(f"{T('measure-help-tracks')}.scrollIntoView({{ block: 'start' }})")
    page.wait(0.2)
    shot(page, f"{locale}-{width}-help")
    tap(page, "measure-info-tracks")

    # Measured on the floor: 6 of 10 turns.
    tap(page, "tracks-measure")
    page.until(f"!!{T('calibrate-turns')}")
    options = page.eval(f"[...{T('calibrate-turns')}.options].map(o => o.value)")
    check(f"{name}: Measure on the floor takes far fewer turns", options[1] == "3", options)
    check(f"{name}: and does not steer by the gyro", "use_gyro" not in page.eval(f"{T('calibrate-program-turn')}.textContent"))
    page.set_value("calibrate-turns", "6", kind="HTMLSelectElement", event="change")
    page.until(f"!!{T('calibrate-more')}", timeout=5)
    page.eval(f"{T('calibrate-result')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    shot(page, f"{locale}-{width}-measured")
    page.click(T("calibrate-apply"))
    page.wait(0.4)
    robot = kept(page)
    check(f"{name}: the program's number is wider, the ruler's is as typed",
          robot["wheels"]["trackMm"] == 200 and robot["tracks"]["apartMm"] == 120, robot)
    page.eval("document.querySelector('dialog[open] .dialog-header .icon-button').click()")
    page.wait(0.3)
    told = page.eval(f"[{T('tracks-told')}.dataset.measured, {T('tracks-told')}.innerText, {T('tracks-apart')}.value]")
    check(f"{name}: the note says which numbers programs use", told[0] == "true" and "200" in told[1] and told[2] == "120", told)
    tap(page, "tracks-gyro")
    check(f"{name}: the gyro can be switched off", kept(page)["tracks"]["gyro"] is False, kept(page)["tracks"])


def from_model(page, locale):
    size(page, 1280, 800)
    fresh(page, locale, {**ROBOT, "model": {"fileName": "mine.ldr", "text": "0 mine\n", "turned": False}})
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('drive-on-tracks')}")
    page.wait(0.5)
    before = kept(page)
    off = page.eval(f"[{T('drive-on-tracks')}.getAttribute('aria-disabled'), !!{T('tracks-model-only')}]")
    tap(page, "drive-on-tracks")
    check(f"{locale}: a robot from a LEGO model keeps its wheels, and the page says why",
          off == ["true", True] and kept(page) == before and pressed(page) == ["true", "false"], off)


def blocks_page(page, locale, width, height):
    python = {}
    for on, robot in (("wheels", ROBOT), ("tracks", DIGGER)):
        size(page, width, height)
        fresh(page, locale, robot, blocks__tabs__v2={"tabs": DRIVES, "active": "main"},
              blocks__program__v1={"name": "Dig", "github": None, "robot": robot})
        page.go(f"{BASE}/blocks")
        page.until(f"{dp.WS}?.dataset.status === 'ready'", 90)
        page.until("(JSON.parse(localStorage.getItem('matpilot.blocks.python.v1') ?? '{}').files ?? []).some(f => f.code.includes('DriveBase('))", 30)
        python[on] = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files.map(f => f.code).join('\\n')")
        says = page.eval(f"{T('robot-ports-wheels')}?.textContent")
        if on == "tracks":
            check(f"{locale} {width}: Blocks names the belts' ports", says == WORDS[locale]["ports"], says)
            shot(page, f"{locale}-{width}-blocks")
    line = [each for each in python["tracks"].split("\n") if "use_gyro" in each]
    check(f"{locale} {width}: the Python has one line more, and steers by the gyro", len(line) == 1
          and python["tracks"].replace(line[0] + "\n", "") == python["wheels"], line)


def mats_page(page):
    runs.example_mat(page, DIGGER)
    runs.open_path(page, runs.PATH)
    end = int(page.eval(f"+{T('playback-time')}.max"))

    def cleats(ms):
        runs.seek(page, ms)
        page.wait(0.2)
        return page.eval("[...window.__cleats.values()]")

    start = cleats(0)
    check("mats: two belts of cleats in the 3D view", len(start) == 2 and start[0][2] == start[1][2]
          and page.eval("window.__beltDraws") > 0, start)
    moments = [cleats(ms) for ms in (0, 100, 200, 300, 400)]
    along = [each[0][0] for each in moments]
    check("mats: they move forward along the top as it drives off", all(b > a for a, b in zip(along, along[1:])), along)
    check("mats: both sides alike while it drives straight", all(abs(each[0][0] - each[1][0]) < 0.5 for each in moments), moments)
    other = cleats(end // 2)
    check("mats: and are back where they were at an earlier moment", cleats(0) == start and other != start, [start, other])
    runs.look_at_wheel(page)
    for ms in (0, 400, end // 2):
        runs.seek(page, ms)
        page.wait(0.3)
        shot(page, f"mats-3d-{ms}ms", page.rect(T("mat-3d")))
    page.click(T("playback-3d"))
    page.until(f"!!{T('mat-robot')}", timeout=20)
    page.wait(0.5)
    lines = page.eval(f"{T('mat-robot')}.querySelectorAll('.mat-robot-tread').length")
    check("mats: belts from above too", lines > 10, lines)
    shot(page, "mats-above")


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9384"))
    profile = tempfile.mkdtemp(prefix="robots-tracks-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for locale, width, height in (("en", 1280, 800), ("th", 1280, 800), ("en", 390, 844), ("th", 360, 740)):
            robots_page(page, locale, width, height)
        for locale in ("en", "th"):
            from_model(page, locale)
        blocks_page(page, "en", 1280, 800)
        blocks_page(page, "th", 390, 844)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": runs.WATCH})
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": BELTS})
        size(page, 1280, 900)
        try:
            mats_page(page)
        except (TimeoutError, RuntimeError, IndexError) as problem:
            shot(page, "mats-failed")
            check("mats: goes to its end", False, f"{type(problem).__name__}: {problem}")
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS}")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
