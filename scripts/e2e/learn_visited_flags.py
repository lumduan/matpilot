#!/usr/bin/env python3
"""End-to-end check of the visited flags on a Learn level's mat (the maintainer's ask of
2026-12-17: in a level with many yellow flags, a child loses track of which the robot has already
driven over), on the built site, in headless Chromium.

On level 1-10 (moves-10, Bonus: Zigzag), with its solution, seen from above, it checks that:
- before a run every flag is bright, and the page says none is visited;
- as the run plays, the flags turn visited one by one, in the order the robot reaches them, and
  part-way (between flag 2 and flag 3) the mat's pixels show flags 1 and 2 faded and flag 3
  still bright yellow, in the light and in the dark colour scheme;
- each flag chimes once, when the robot first reaches it (three chimes for three flags), and
  Watch again starts with every flag bright and chimes again;
- step by step, the flags are as at the step: Back before a flag's visit makes it bright again
  without a chime, Next that plays the robot onto a flag chimes, and a jump to the end shows them
  all visited without one;
- with the block sounds switched off, nothing chimes;
- on a level made on the page (/learn/play), a flag its "visit" goal names is visited too.

The chime is counted in the page's Web Audio: the flag sound's ringing note is 1567.98 Hz
(src/lib/sound/synth.ts), which no other sound uses. The run's clock is stepped frame by frame
(as scripts/docs-pictures/ does), so the run can be held still at a moment for its pictures.

Usage: learn_visited_flags.py http://127.0.0.1:3399   (CHROME names the browser)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-flags-")
LEVEL = "moves-10"
# Level 1-10's mat: 1200 x 900 mm, its three flags' middles (src/lib/learn/units/moves.ts).
MAT = (1200, 900)
FLAGS = {"flag-1": (350, 450), "flag-2": (550, 250), "flag-3": (750, 450)}
PROGRESS = "matpilot.learn.progress.v1"
results = []

# Counts the flag chimes (the ringing note's frequency set on an oscillator), before the page's
# own scripts run; and steps the page's clock 40 ms a frame, which `__mpHold` stops.
SETUP = """(() => {
  window.__chimes = 0;
  const set = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (value, at) {
    if (Math.abs(value - 1567.98) < 0.01) window.__chimes++;
    return set.call(this, value, at);
  };
  const realFrame = window.requestAnimationFrame.bind(window);
  const realNow = performance.now.bind(performance);
  let clock = realNow();
  let drawnAt = realNow();
  window.__mpHold = false;
  window.__mpFrames = 0;
  performance.now = () => clock + (realNow() - drawnAt) / 100;
  window.requestAnimationFrame = (callback) => realFrame(() => {
    if (!window.__mpHold) {
      clock = Math.max(clock + 40, performance.now());
      drawnAt = realNow();
      window.__mpFrames++;
    }
    callback(clock);
  });
})();"""

VISITED = f"({T('mat-3d')}?.dataset.visited ?? null)"
CHIMES = "window.__chimes"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


def program(*blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


# Level 1-10's solution (src/lib/learn/units/moves.ts).
ZIGZAG = program(turn(-45), move(283), turn(90), move(283), turn(-90), move(283), turn(90), move(283))


def press_somewhere(page):
    """A first key press (Shift): browsers let a page make sound only after one."""
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Shift", "code": "ShiftLeft", "windowsVirtualKeyCode": 16})
    page.wait(0.2)


def open_level(page, theme="light", sounds=True):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    store = {"levels": {LEVEL: {"passed": False, "stars": 0, "blocks": None, "program": ZIGZAG}}}
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(store))})")
    page.eval(f"localStorage.setItem('matpilot.theme.v1', {json.dumps(theme)})")
    if not sounds:
        page.eval("localStorage.setItem('matpilot.sound.effects.v1', 'off')")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.eval("document.querySelectorAll('.mat-3d-hint, .mat-3d-note').forEach((el) => { el.style.display = 'none'; })")
    page.click(T("learn-camera-above"))
    page.eval(f"{T('mat-3d')}.scrollIntoView({{block: 'center'}})")
    press_somewhere(page)
    page.wait(1.5)


def view_shot(page, name=None):
    image = page.shot(page.rect(T("mat-3d"))).convert("RGB")
    if name:
        image.save(os.path.join(SHOTS, f"{name}.png"))
    return image


def mat_box(image):
    """The mat's rectangle in a picture from above: the bounding box of its white (not the sky's
    pale blue beside the table, in a view wider than the mat, nor the page in its round corners)."""
    width, height = image.size
    pixels = image.load()
    xs, ys = [], []
    for y in range(12, height - 12, 2):
        for x in range(12, width - 12, 2):
            r, g, b = pixels[x, y]
            if min(r, g, b) >= 244 and b - r <= 3:
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def flag_looks(image, box):
    """Each flag's look, by the mean colour of a patch in its bottom-left quarter (its name is at
    the top-left, the tick at the bottom-right): "bright", "faded" or what it is."""
    left, top, right, bottom = box
    pixels = image.load()
    looks = {}
    for ident, (x, y) in FLAGS.items():
        px = left + (x - 25) / MAT[0] * (right - left)
        py = top + (MAT[1] - (y - 25)) / MAT[1] * (bottom - top)
        patch = [pixels[int(px) + dx, int(py) + dy] for dx in range(-4, 5) for dy in range(-4, 5)]
        r, g, b = (sum(p[k] for p in patch) / len(patch) for k in range(3))
        if r > 180 and g > 140 and b < 120:
            looks[ident] = "bright"
        elif r > 200 and g > 190 and 120 <= b < 215 and r - b > 30:
            looks[ident] = "faded"
        else:
            looks[ident] = f"rgb({r:.0f}, {g:.0f}, {b:.0f})"
    return looks


def frames(page):
    return page.eval("window.__mpFrames")


def play_until(page, expression, timeout=240):
    page.eval("window.__mpHold = false")
    page.until(expression, timeout)


def hold_after(page, more):
    """Lets `more` frames of the run play (40 ms of the run each), then holds it there."""
    target = frames(page) + more
    page.eval("window.__mpHold = false")
    page.until(f"window.__mpFrames >= {target}", 120)
    page.eval("window.__mpHold = true")
    page.wait(1.5)


def watch(page, until):
    """Plays the run until `until`, noting each change of the flags visited and the frame it came
    in."""
    seen = []
    page.eval("window.__mpHold = false")
    deadline = time.time() + 240
    while time.time() < deadline:
        now = page.eval(VISITED)
        if now is not None and (not seen or seen[-1][0] != now):
            seen.append((now, frames(page)))
        if page.eval(until):
            break
        page.wait(0.05)
    page.wait(1.0)
    now = page.eval(VISITED)
    if not seen or seen[-1][0] != now:
        seen.append((now, frames(page)))
    return seen


def run_and_watch(page, tag):
    """Runs the solution, then watches it again, held between flags 2 and 3 for its picture.
    Gives the chimes of the run and of the watch again."""
    box = mat_box(view_shot(page, f"{tag}-0-before"))
    ratio = (box[2] - box[0]) / max(1, box[3] - box[1])
    check(f"{tag}: from above, the mat is found in the view", box[2] - box[0] > 300 and 1.2 < ratio < 1.45,
          f"{box}, {ratio:.2f}")
    looks = flag_looks(view_shot(page), box)
    check(f"{tag}: before a run every flag is bright", set(looks.values()) == {"bright"}, json.dumps(looks))
    check(f"{tag}: and the page says none is visited", page.eval(VISITED) == "", page.eval(VISITED))
    chimes = page.eval(CHIMES)
    page.click(T("learn-run"))
    seen = watch(page, f"!!{T('learn-result')}")
    ran = page.eval(CHIMES) - chimes
    check(f"{tag}: the flags turn visited one by one, as the robot reaches them",
          [state for state, _ in seen] == ["", "flag-1", "flag-1 flag-2", "flag-1 flag-2 flag-3"], json.dumps(seen))
    check(f"{tag}: the solution passes", page.eval(f"{T('learn-result')}.dataset.result") == "pass")
    page.click(T("learn-banner-close"))
    page.wait(1.0)
    looks = flag_looks(view_shot(page, f"{tag}-3-end"), box)
    check(f"{tag}: at the end, every flag looks faded", set(looks.values()) == {"faded"}, json.dumps(looks))

    # Watch again: every flag bright at the start. Then on from flag 2, 0.2 s of the run at a
    # time (5 frames of 40 ms), until the robot has left flag 2 and is not yet over flag 3.
    chimes = page.eval(CHIMES)
    page.eval("window.__mpHold = true")
    page.click(T("learn-again"))
    page.wait(1.0)
    check(f"{tag}: Watch again starts with every flag bright", page.eval(VISITED) == "", page.eval(VISITED))
    looks = flag_looks(view_shot(page), box)
    check(f"{tag}: and they look bright", set(looks.values()) == {"bright"}, json.dumps(looks))
    page.eval("window.__mpHold = false")
    page.until(f"{VISITED} === 'flag-1 flag-2'", 240)
    wanted = {"flag-1": "faded", "flag-2": "faded", "flag-3": "bright"}
    while page.eval(VISITED) == "flag-1 flag-2":
        hold_after(page, 5)
        picture = view_shot(page)
        looks = flag_looks(picture, box)
        if looks == wanted:
            picture.save(os.path.join(SHOTS, f"{tag}-1-flags-1-2-visited.png"))
            page.shot().save(os.path.join(SHOTS, f"{tag}-1-page.png"))
            break
    check(f"{tag}: part-way, between flag 2 and flag 3, flags 1 and 2 look faded and flag 3 bright",
          looks == wanted, json.dumps(looks))
    play_until(page, f"!!{T('learn-banner')}")
    page.wait(1.0)
    return ran, page.eval(CHIMES) - chimes


def light(page):
    open_level(page)
    ran, again = run_and_watch(page, "light")
    check("each flag chimed once as the robot first reached it", ran == 3, str(ran))
    check("Watch again chimes for each flag again", again == 3, str(again))

    # Step by step: the flags are as at the step.
    page.click(T("learn-step-by-step"))
    page.until(f"!!{T('learn-stepbar')}", timeout=120)
    page.wait(1.0)
    chimes = page.eval(CHIMES)
    check("Step by step's first step shows every flag bright, without a chime",
          page.eval(VISITED) == "" and page.eval(CHIMES) == chimes, page.eval(VISITED))
    reached = None
    for step in range(12):
        before = page.eval(CHIMES)
        page.click(T("learn-step-next"))
        page.until(f"!{T('learn-pause')}", 120)
        page.wait(0.8)
        if page.eval(VISITED) == "flag-1":
            reached = page.eval(CHIMES) - before
            break
    check("Next, playing the robot onto flag 1, chimes once", reached == 1, f"{reached} at step {step}")
    view_shot(page, "light-3-step-flag-1")
    for _ in range(3):
        page.click(T("learn-step-back"))
        page.wait(0.8)
        if page.eval(VISITED) == "":
            break
    check("Back before flag 1's visit makes it bright again, without a chime",
          page.eval(VISITED) == "" and page.eval(CHIMES) == chimes + 1, f"{page.eval(VISITED)!r}, {page.eval(CHIMES)}")
    page.click(T("learn-step-end"))
    page.wait(1.5)
    check("a jump to the run's end shows every flag visited, without a chime",
          page.eval(VISITED) == "flag-1 flag-2 flag-3" and page.eval(CHIMES) == chimes + 1,
          f"{page.eval(VISITED)!r}, {page.eval(CHIMES)}")
    page.click(T("learn-step-done"))
    page.wait(0.8)


def quiet(page):
    open_level(page, sounds=False)
    chimes = page.eval(CHIMES)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1.0)
    check("with the block sounds off, the flags are visited but nothing chimes",
          page.eval(VISITED) == "flag-1 flag-2 flag-3" and page.eval(CHIMES) == chimes,
          f"{page.eval(VISITED)!r}, {chimes} → {page.eval(CHIMES)}")


def dark(page):
    open_level(page, theme="dark")
    check("dark: the page is dark", page.eval("document.documentElement.dataset.theme") == "dark")
    run_and_watch(page, "dark")


# A level made on the page (ADR 0023): drive 500 mm, past a flag on the way.
MADE = {
    "id": "own-flags001", "title": "Past the flag", "kind": "build", "story": "Drive past the flag.",
    "goal": "", "hints": [], "madeBy": "", "seconds": 30, "program": None, "solution": None, "provedFor": None,
    "updatedAt": "2026-12-17T00:00:00.000Z", "blocks": ["move", "turn"], "variables": [],
    "scene": {"widthMm": 1200, "heightMm": 900, "walls": False, "grid": True,
              "zones": [{"id": "zone-1", "label": "flag", "kind": "plain", "colour": "yellow",
                         "xMm": 450, "yMm": 400, "widthMm": 100, "heightMm": 100}],
              "roads": [], "parcels": [], "obstacles": []},
    "start": {"xMm": 200, "yMm": 450, "headingDeg": 0},
    "goals": [{"kind": "visit", "zone": "zone-1"}],
}


def made_level(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.learn.own.v1', {json.dumps(json.dumps({'levels': [MADE]}))})")
    store = {"levels": {MADE["id"]: {"passed": False, "stars": 0, "blocks": None, "program": program(move(500))}}}
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(store))})")
    page.go(f"{BASE}/learn/play?level={MADE['id']}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    check("a made level: before a run its flag is not visited", page.eval(VISITED) == "", page.eval(VISITED))
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1.0)
    result = page.eval(f"{T('learn-result')}.dataset.result")
    check("a made level: after the run its flag is visited, and the level passes",
          page.eval(VISITED) == "zone-1" and result == "pass", f"{page.eval(VISITED)!r}, {result}")
    view_shot(page, "made-level-end")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9375"))
    profile = tempfile.mkdtemp(prefix="matpilot-flags-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required", "about:blank"],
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
        # The flags fade as a child's device would show them: with motion.
        page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"},
                                                              {"name": "prefers-reduced-motion", "value": "no-preference"}]})
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": SETUP})
        # A window big enough that the view from above shows the flags at a good size.
        page.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
        light(page)
        quiet(page)
        dark(page)
        made_level(page)
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
