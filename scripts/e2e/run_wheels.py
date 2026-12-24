#!/usr/bin/env python3
"""End-to-end check that the robot's drive wheels turn as it drives, in every 3D view of a run
(ADR 0020, amendment of 2026-12-24; src/lib/sim/wheels.ts), on the built site, in headless
Chromium.

The page has no hook for it: this reads the numbers the page hands the graphics card. A script put
into the page before it loads keeps, for each picture the 3D view draws, where every group of
shapes is (WebGL's `modelViewMatrix`). From those alone it works out where the robot is on the mat,
which way it faces and how far each wheel is turned on its axle, and checks between every two
pictures that each wheel rolled exactly as far as the robot carried it:

    turned (degrees) = (forward ∓ heading change × track / 2) / (π × diameter) × 360

- mats: the Mats page's Path tab in 3D, the example claw robot: forward, back and a turn on the
  spot; going back to an earlier time shows the wheels exactly as they were then; the wheels start
  as the model has them; close-up pictures of a wheel;
- learn: a Learn level's run as it plays;
- team: a level with two robots, both robots' wheels, each by its own drive;
- box: a robot with no LEGO model, a box on two plain wheels with marks.

Usage: run_wheels.py http://127.0.0.1:3399 [mats learn team box]   (CHROME names the browser;
E2E_PORT, E2E_SHOTS a folder; all four when none is named)
"""
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
STAGES = sys.argv[2:] or ["mats", "learn", "team", "box"]
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="run-wheels-shots-")
os.makedirs(SHOTS, exist_ok=True)
T = dp.by_testid
results = []

# Keeps what each picture of the page's 3D view is drawn from. `__mpPictures` is a list of pictures,
# each a list of groups of shapes: the group's matrix (column by column), how many points it draws,
# its largest draw, its draw calls and which shapes they are; with the number of draw calls in all, and in the shadows, and
# the camera's lens (`projectionMatrix`).
WATCH = """(() => {
  const gl = WebGL2RenderingContext.prototype;
  const matrices = new WeakMap();
  const lenses = new WeakSet();
  const shapes = new WeakMap();
  let shapesSeen = 0;
  const states = new WeakMap();
  window.__mpPictures = [];
  const stateOf = (context) => {
    let state = states.get(context);
    if (!state) {
      state = { program: null, buffer: null, at: new Map(), picture: null, shadows: 0 };
      states.set(context, state);
    }
    return state;
  };
  const wrap = (name, before) => {
    const real = gl[name];
    gl[name] = function (...args) {
      before(this, args);
      return real.apply(this, args);
    };
  };
  const getUniformLocation = gl.getUniformLocation;
  gl.getUniformLocation = function (program, name) {
    const place = getUniformLocation.call(this, program, name);
    if (place && name === 'modelViewMatrix') matrices.set(place, program);
    if (place && name === 'projectionMatrix') lenses.add(place);
    return place;
  };
  wrap('useProgram', (context, [program]) => { stateOf(context).program = program; });
  wrap('bindFramebuffer', (context, [, buffer]) => { stateOf(context).buffer = buffer; });
  wrap('bindVertexArray', (context, [shape]) => {
    if (shape && !shapes.has(shape)) shapes.set(shape, (shapesSeen += 1));
    stateOf(context).shape = shape ? shapes.get(shape) : 0;
  });
  wrap('uniformMatrix4fv', (context, [place, , value]) => {
    const program = place && matrices.get(place);
    if (program) stateOf(context).at.set(program, [...value]);
    const state = stateOf(context);
    // Sent only when it changes, so the last one is kept.
    if (place && lenses.has(place) && !state.buffer) state.lens = [...value];
  });
  wrap('clear', (context) => {
    const state = stateOf(context);
    if (state.buffer) return;
    state.picture = null;
    if (!context.canvas.closest?.('[data-testid=mat-3d]')) return;
    state.picture = { groups: new Map(), calls: 0, shadows: state.shadows };
    state.shadows = 0;
    window.__mpPictures.push(state.picture);
    if (window.__mpPictures.length > 3000) window.__mpPictures.shift();
  });
  const draw = (context, count) => {
    const state = stateOf(context);
    if (state.buffer) { state.shadows += 1; return; }
    if (!state.picture) return;
    state.picture.calls += 1;
    state.picture.lens = state.lens;
    const matrix = state.at.get(state.program);
    if (!matrix) return;
    const key = matrix.join();
    const group = state.picture.groups.get(key) ?? { matrix, points: 0, largest: 0, calls: 0, shapes: [] };
    group.shapes.push(state.shape);
    group.points += count;
    group.largest = Math.max(group.largest, count);
    group.calls += 1;
    state.picture.groups.set(key, group);
  };
  wrap('drawArrays', (context, [, , count]) => draw(context, count));
  wrap('drawElements', (context, [, count]) => draw(context, count));
  window.__mpTake = (all) => {
    const pictures = all ? window.__mpPictures : window.__mpPictures.slice(-1);
    return pictures.map((picture) => ({ calls: picture.calls, shadows: picture.shadows, lens: picture.lens,
      groups: [...picture.groups.values()] }));
  };
})();"""

# The example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr), LDU: its front is −Z, its left +X,
# its wheels' middles on the line y −70, z −80, 140 either side.
MIDDLE = (0, -70, -80)
SIDE = 140
FORWARD = (0, 0, -1)
WHEEL_MM = 56
TRACK_MM = 112


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


# --- Matrices: 16 numbers, column by column, as WebGL has them -----------------------------------


def multiply(a, b):
    return [sum(a[k * 4 + row] * b[column * 4 + k] for k in range(4)) for column in range(4) for row in range(4)]


def turn_det(m):
    return (m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2])
            + m[8] * (m[1] * m[6] - m[5] * m[2]))


def inverse(m):
    """Of a turn, an even scale and a move."""
    s2 = turn_det(m) ** (2 / 3)
    r = [m[0] / s2, m[4] / s2, m[8] / s2, m[1] / s2, m[5] / s2, m[9] / s2, m[2] / s2, m[6] / s2, m[10] / s2]
    t = [-(r[i] * m[12] + r[i + 3] * m[13] + r[i + 6] * m[14]) for i in range(3)]
    return [*r[0:3], 0, *r[3:6], 0, *r[6:9], 0, *t, 1]


def point(m, p):
    return [m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] for i in range(3)]


def direction(m, v):
    return [m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] for i in range(3)]


def wrap(degrees):
    """To between −180 and 180."""
    return (degrees + 180) % 360 - 180


# --- What a picture shows ------------------------------------------------------------------------


def floor_of(picture, first=None):
    """The mat, or another flat thing on it: the first shape drawn of two triangles, the same one in
    every picture (as `first` has it). In its frame x and y are the mat's and z is up."""
    flat = [group for group in picture["groups"] if group["largest"] == 6]
    if first:
        shape = floor_of(first)["shapes"][0]
        return next(group for group in flat if shape in group["shapes"])
    return flat[0]


def robots_in(picture, first=None):
    """Each LEGO robot of a picture: where its wheels' middle is on the mat, mm, which way it faces,
    degrees, and how far its left and right wheels are turned, degrees, forward positive."""
    to_mat = inverse(floor_of(picture, first)["matrix"])
    lego = [group for group in picture["groups"] if abs(turn_det(group["matrix"]) - 0.4 ** 3) < 1e-3]
    most = max((group["points"] for group in lego), default=0)
    robots = []
    for body in lego:
        if body["points"] < most / 2:
            continue
        on_mat = multiply(to_mat, body["matrix"])
        x, y, z = point(on_mat, MIDDLE)
        fx, fy, _ = direction(on_mat, FORWARD)
        from_body = inverse(body["matrix"])
        wheels = [None, None]
        for group in lego:
            m = multiply(from_body, group["matrix"])
            for side, at in enumerate((SIDE, -SIDE)):
                if math.dist(m[12:15], (at, MIDDLE[1], MIDDLE[2])) < 0.5:
                    # Its axle is the model's x: a right-handed turn about the robot's left rolls it
                    # forward. Anything but a turn about it would show in the first column.
                    wheels[side] = {"angle": math.degrees(math.atan2(m[6], m[5])), "calls": group["calls"],
                                    "tilt": math.dist(m[0:3], (1, 0, 0)), "off": math.dist(m[12:15], (at, *MIDDLE[1:]))}
        robots.append({"x": x, "y": y, "z": z, "heading": math.degrees(math.atan2(fy, fx)), "wheels": wheels})
    return robots


def place_of(picture):
    """Where a picture's first robot is, mm."""
    robot = robots_in(picture)[0]
    return robot["x"], robot["y"]


def rolled(a, b, track=TRACK_MM):
    """How far the robot carried its left and right wheels between two pictures, mm."""
    turn = math.radians(wrap(b["heading"] - a["heading"]))
    middle = math.radians(a["heading"]) + turn / 2
    forward = (b["x"] - a["x"]) * math.cos(middle) + (b["y"] - a["y"]) * math.sin(middle)
    return forward - turn * track / 2, forward + turn * track / 2


def degrees_of(mm, diameter=WHEEL_MM):
    return mm / (math.pi * diameter) * 360


def follow(track):
    """A robot's pictures in order: the largest disagreement between what a wheel turned and what
    the robot's way asks of it, in one step and in all, and each wheel's whole turn, degrees."""
    worst, where = 0, None
    total = [0, 0]
    asked = [0, 0]
    most = 0
    for a, b in zip(track, track[1:]):
        for side, mm in enumerate(rolled(a, b)):
            want = degrees_of(mm)
            got = wrap(b["wheels"][side]["angle"] - a["wheels"][side]["angle"])
            if abs(wrap(got - want)) > worst:
                worst, where = abs(wrap(got - want)), (track.index(a), a, b)
            most = max(most, abs(want))
            asked[side] += want
            total[side] += want + wrap(got - want)
    return {"worst": worst, "where": where, "total": total, "asked": asked, "step": most}


def fixed_axles(track):
    return all(wheel and wheel["tilt"] < 1e-3 and wheel["off"] < 1e-2 for robot in track for wheel in robot["wheels"])


def wheels_ok(name, track, low):
    """The checks every robot's drive gets."""
    seen = all(robot["wheels"][0] and robot["wheels"][1] for robot in track)
    check(f"{name}: both wheels are groups of their own in all {len(track)} pictures", len(track) > 5 and seen)
    if not seen or len(track) < 2:
        return None
    check(f"{name}: each turns about its own axle, through its middle", fixed_axles(track))
    way = follow(track)
    check(f"{name}: between every two pictures each wheel rolled as far as the robot carried it",
          way["worst"] < 1.5 and way["step"] < 180, f"{way}")
    check(f"{name}: and over the whole drive", all(abs(a - b) < 6 for a, b in zip(way["total"], way["asked"])), f"{way}")
    check(f"{name}: the wheels turned far enough to tell", max(abs(way["total"][0]), abs(way["total"][1])) > low, f"{way}")
    print(f"     turned {way['total'][0]:.0f}° and {way['total'][1]:.0f}°, the drive asks "
          f"{way['asked'][0]:.0f}° and {way['asked'][1]:.0f}°; at most {way['worst']:.2f}° apart in a step")
    return way


# --- The pages ------------------------------------------------------------------------------------


def size(page, width, height, scale=1):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": False})


def ready(page):
    page.until(f"['ready', 'error'].includes({T('mat-3d')}?.dataset.status)", timeout=120)


def seek(page, ms):
    """Moves the playhead there, and gives the picture then drawn."""
    page.set_value("playback-time", str(ms))
    page.eval("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0))))")
    return page.eval("window.__mpTake(false)")[0]


def open_path(page, moves):
    """The Mats page's Path tab with these moves on the example mat, run, in 3D."""
    mat = page.eval("localStorage.getItem('matpilot.mats.open.v1')")
    page.eval(f"localStorage.setItem('matpilot.mats.paths.v1', {json.dumps(json.dumps({mat: moves}))})")
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-path')}", timeout=60)
    page.click(T("mats-tab-path"))
    page.until(f"!!{T('path-run')} && !{T('path-run')}.disabled", timeout=60)
    page.eval(f"{T('path-run')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.click(T("path-run"))
    page.until(f"!!{T('run-result')}", timeout=60)
    page.wait(0.5)
    if not page.eval(f"!!{T('mat-3d')}"):
        page.click(T("playback-3d"))
    ready(page)
    page.wait(1)


def example_mat(page, robot):
    """The example mat, with the example claw robot or, given one, a robot of these numbers."""
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear()")
    if robot:
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(robot)})")
    else:
        page.go(f"{BASE}/robot")
        page.until(f"!!{T('robot-example')}", timeout=60)
        page.click(T("robot-example"))
        page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=60)
    page.click(T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)


PATH = [{"kind": "straight", "mm": 260}, {"kind": "straight", "mm": -120}, {"kind": "turn", "degrees": 90},
        {"kind": "straight", "mm": 100}]


def mouse(page, kind, x, y, button="none", buttons=0, **more):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": button, "buttons": buttons, **more})


def look_at_wheel(page):
    """Turns the view to the robot's right side, low, and zooms in on the wheel."""
    x, y, w, h = page.rect(T("mat-3d"))
    x, y = x + w / 2, y + h / 2
    mouse(page, "mouseMoved", x, y)
    mouse(page, "mousePressed", x, y, "left", 1, clickCount=1)
    for i in range(1, 9):
        mouse(page, "mouseMoved", x - 23 * i, y - 12 * i, "left", 1)
    mouse(page, "mouseReleased", x - 184, y - 96, "left", 0, clickCount=1)
    for _ in range(8):
        mouse(page, "mouseWheel", x, y, deltaX=0, deltaY=-300)
        page.wait(0.1)
    page.wait(0.5)


def around_right_wheel(page, picture):
    """The part of the page the right wheel fills in this picture, with a little round it."""
    lego = [group for group in picture["groups"] if abs(turn_det(group["matrix"]) - 0.4 ** 3) < 1e-3]
    body = max(lego, key=lambda group: group["points"])
    at = point(body["matrix"], (-SIDE, MIDDLE[1], MIDDLE[2]))
    lens = picture["lens"]
    x, y, w, h = page.rect(T("mat-3d"))
    middle = (x + w * (1 + lens[0] * at[0] / -at[2]) / 2, y + h * (1 - lens[5] * at[1] / -at[2]) / 2)
    side = 1.5 * WHEEL_MM * lens[5] * h / 2 / -at[2]
    return [middle[0] - side / 2, middle[1] - side / 2, side, side]


def mats(page):
    example_mat(page, None)
    open_path(page, PATH)
    end = int(page.eval(f"+{T('playback-time')}.max"))
    first = seek(page, 0)
    robots = robots_in(first)
    check("mats: one robot, its wheels as the model has them at the start",
          len(robots) == 1 and all(w and abs(w["angle"]) < 1e-3 for w in robots[0]["wheels"]), robots)
    times = list(range(0, end + 1, 60))
    pictures = {ms: seek(page, ms) for ms in times}
    track = [robots_in(pictures[ms], first)[0] for ms in times]
    wheels_ok("mats", track, low=300)

    # Move by move, from where the robot is: forward and back, then the turn on the spot.
    far = max(range(len(track)), key=lambda i: math.dist((track[i]["x"], track[i]["y"]), (track[0]["x"], track[0]["y"])))
    there = follow(track[: far + 1])["total"]
    check("mats: 260 mm forward is 532° of a 56 mm wheel, both wheels", all(abs(a - 532) < 6 for a in there), there)
    turning = next(i for i in range(far, len(track)) if abs(wrap(track[i]["heading"] - track[0]["heading"])) > 1) - 1
    back = follow(track[far: turning + 1])["total"]
    check("mats: backing up 120 mm turns both back by 246°", all(abs(a + 246) < 8 for a in back), back)
    turned = next(i for i in range(turning, len(track)) if abs(wrap(track[i]["heading"] - track[-1]["heading"])) < 0.01)
    spot = follow(track[turning: turned + 1])["total"]
    check("mats: a 90° turn on the spot turns them 180° opposite ways",
          abs(abs(spot[0]) - 180) < 8 and abs(spot[0] + spot[1]) < 4, spot)

    # Back in time, and in any order, the wheels are where they were.
    again = [(ms, robots_in(seek(page, ms), first)[0]) for ms in [*reversed(times[::4]), times[7], times[3], times[-1], 0]]
    apart = max(abs(wrap(w["angle"] - was["angle"]))
                for ms, robot in again
                for w, was in zip(robot["wheels"], robots_in(pictures[ms], first)[0]["wheels"]))
    check("mats: going back in time, or anywhere, shows the wheels as they were then", apart < 1e-3, apart)

    last = pictures[times[-1]]
    calls = sum(w["calls"] for w in robots_in(last)[0]["wheels"])
    print(f"     draw calls: {last['calls']} a picture, {calls} of them the two wheels'")

    size(page, 1280, 900, 3)
    look_at_wheel(page)
    marks = {"forward": times[far] // 2, "back": (times[far] + times[turning]) // 2, "spot": (times[turning] + times[turned]) // 2}
    for name, at in marks.items():
        for step in range(4):
            ms = at + step * 40
            picture = seek(page, ms)
            page.wait(0.2)
            page.shot(around_right_wheel(page, picture)).convert("RGB").save(os.path.join(SHOTS, f"mats-{name}-{step}-{ms}ms.png"))


def level_with(page, level, program, most):
    """The pictures the 3D view draws while a level's run of this program plays."""
    size(page, 1000, 700)
    store = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    # Each picture moves the run on by the same little, however slow the browser draws.
    clock = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": dp.STEPPED_CLOCK})["identifier"]
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1)
    page.eval("window.__mpPictures.length = 0")
    page.click(T("learn-run"))
    # To the run's end, or `most` pictures of it: a computer drawing in software is slow.
    page.until(f"(!!{T('learn-result')} && !{T('learn-skip')}) || window.__mpPictures.length >= {most}", timeout=150)
    # A new view draws itself before the page puts the run in it, its robots still at the mat's
    # corner: those first pictures are not the run's.
    pictures = page.eval("window.__mpTake(true)")
    corner = robots_in(pictures[0])
    while pictures and corner and math.dist(place_of(pictures[0]), (corner[0]["x"], corner[0]["y"])) < 1:
        pictures = pictures[1:]
    page.shot().save(os.path.join(SHOTS, f"{level}.png"))
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": clock})
    return pictures


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm, way="FORWARD"):
    return {"type": "mp_move", "fields": {"DIRECTION": way, "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def program(*blocks):
    chain = None
    for block in reversed(blocks):
        chain = {**block, **({"next": {"block": chain}} if chain else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": chain}}]}}


def learn(page):
    turn = {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}}
    pictures = level_with(page, "moves-4", program(move(300), turn, move(80), move(80, "BACKWARD")), 200)
    wheels_ok("learn", [robots[0] for robots in (robots_in(p, pictures[0]) for p in pictures) if robots], low=300)
    print(f"     draw calls: {pictures[-1]['calls']} a picture and {max(p['shadows'] for p in pictures)} for the shadows")


def team(page):
    pictures = level_with(page, "crossing-1", program(move(250)), 90)
    shown = [robots for robots in (robots_in(p, pictures[0]) for p in pictures) if len(robots) == 2]
    check("team: two robots in the pictures", len(shown) > 5, len(shown))
    if len(shown) < 2:
        return
    # Each robot is the one nearest to where it was in the picture before.
    tracks = [[shown[0][0]], [shown[0][1]]]
    for pair in shown[1:]:
        near = lambda track, robot: math.dist((track[-1]["x"], track[-1]["y"]), (robot["x"], robot["y"]))  # noqa: E731
        if near(tracks[0], pair[0]) + near(tracks[1], pair[1]) > near(tracks[0], pair[1]) + near(tracks[1], pair[0]):
            pair = pair[::-1]
        for track, robot in zip(tracks, pair):
            track.append(robot)
    for name, track in zip(("one robot", "the other robot"), tracks):
        # One of them is soon stopped by the other, and its wheels with it.
        wheels_ok(f"team, {name}", track, low=100)
    print(f"     draw calls: {pictures[-1]['calls']} a picture and {max(p['shadows'] for p in pictures)} for the shadows")


def box(page):
    example_mat(page, dp.ROBOT)
    open_path(page, PATH)
    end = int(page.eval(f"+{T('playback-time')}.max"))
    first = seek(page, 0)
    r = dp.ROBOT["wheels"]["diameterMm"] / 2
    track_mm = dp.ROBOT["wheels"]["trackMm"]

    def marks(picture):
        """The robot's body, and each wheel's two bars: every one a box of 36 corners, the bars'
        middles a wheel's radius above the mat."""
        to_mat = inverse(floor_of(picture, first)["matrix"])
        boxes = [multiply(to_mat, group["matrix"]) for group in picture["groups"] if group["largest"] == 36]
        bars = [m for m in boxes if abs(m[14] - r) < 0.01]
        return bars

    def state(picture):
        bars = marks(picture)
        x, y = (sum(m[i] for m in bars) / len(bars) for i in (12, 13))
        # A bar's own z is the robot's right, whichever way the wheel is turned.
        rx, ry = bars[0][8], bars[0][9]
        fx, fy = -ry, rx
        wheels = [None, None]
        for m in bars:
            side = 0 if (m[12] - x) * rx + (m[13] - y) * ry < 0 else 1
            along = m[0] * fx + m[1] * fy
            # Four bars' ends look the same: known to a quarter turn.
            wheels[side] = math.degrees(math.atan2(-m[2], along)) % 90
        return {"x": x, "y": y, "heading": math.degrees(math.atan2(fy, fx)), "wheels": wheels}

    check("box: two wheels with two bars each", len(marks(first)) == 4, len(marks(first)))
    states = [state(seek(page, ms)) for ms in range(0, end + 1, 60)]
    worst = 0
    for a, b in zip(states, states[1:]):
        for side, mm in enumerate(rolled(a, b, track_mm)):
            apart = (b["wheels"][side] - a["wheels"][side] - degrees_of(mm)) % 90
            worst = max(worst, min(apart, 90 - apart))
    check("box: its wheels roll as far as it drives, forward, back and on the spot", worst < 1.5, worst)
    look_at_wheel(page)
    for ms in (0, 800, 840, 880):
        seek(page, ms)
        page.wait(0.3)
        page.shot(page.rect(T("mat-3d"))).save(os.path.join(SHOTS, f"box-robot-{ms}ms.png"))


def stage(name):
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9381"))
    profile = tempfile.mkdtemp(prefix="run-wheels-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WATCH})
        size(page, 1280, 900)
        try:
            {"mats": mats, "learn": learn, "team": team, "box": box}[name](page)
        except (TimeoutError, RuntimeError, StopIteration) as problem:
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
