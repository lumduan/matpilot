#!/usr/bin/env python3
"""End-to-end check of the robot a block program is for (ADR 0016, amendment of 2026-12-18), in
headless Chromium. On 2026-12-18 a claw robot wired left B, right A drove backward: its program
had No robot, so it drove on MatPilot's default ports (left A, right B), and the page said nothing.

- a new program starts with the robot last opened on the Robots page, and shows its ports;
- No robot shows the default ports as a warning, and a notice offers the robots ("Use …?");
- Run with No robot asks which robot the program is for, and sends nothing to the hub until it
  is answered (a pretend USB hub, ./fake_usb_hub.js, counts what the page sends);
- Start over starts with the robot last opened; a program opened from a file, or kept in this
  browser, keeps exactly its own robot, none included;
- the Robots page's LEGO model dialog fills in the claw's moving parts for MatPilot's claw robot
  (claw-bot.ldr) on the claw motor's port, and not for another model;
- a sensor block the child adds takes its port from the program's robot (ADR 0016, amendment of
  2026-12-19): with Robot 1, colour blocks from Sensors take F (its left colour sensor), distance
  and touch blocks C (the port it leaves free), "line up on the line" from the search box F left
  and E right, and a colour sensor's "set up" block F; with No robot, the old D, E and F; blocks
  already in the program keep their ports when the robot changes;
- another robot chosen offers to move the blocks on the old robot's ports (ADR 0016, amendment
  "move the blocks to another robot's ports"): Robot 1 to the course's claw robot moves the claw
  D → E and the colour sensors F → C and E → D only when Move is pressed, one Undo puts them back,
  Not now keeps them, and nothing is offered after No robot;
- a motor block the child adds takes the robot's claw, never a wheel (ADR 0016, amendment "new
  motor blocks take the robot's ports"): with Robot 1, D from Motors, the search box, the
  Controller and Setup, ⊕ adds C, "set movement motors" starts on B and A; Rover (wheels C and D)
  with a block that drives gives A; No robot keeps A, or C with a block that drives;
- the port picker names the robot's devices (ADR 0016, amendment "the port picker names the
  robot's devices"): a colour block's picker with Robot 1 says F left colour sensor, E right
  colour sensor, B left wheel, A right wheel, D Motor 1, "set movement motors" and a "set up"
  block's list too, the blocks keep their letters, No robot names nothing, the names in Thai with
  the blocks in Thai, and at a phone's width;
- the pictures of the real hub, motor and sensors (scripts/part-pictures/): every one loads, the port
  picker shows the hub and a small picture beside each port in use, and the light window has the hub
  behind its lights, whole on a computer, every light in sight on a phone, and a light can be lit;
- Thai, and a phone's width with nothing scrolling sideways.

Usage: blocks_robot.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS=<dir> keeps
screenshots of each step there, English and Thai, desktop and phone; FONTCONFIG_FILE may name a
fontconfig with a Thai font, for the Thai screenshots; E2E_ONLY="motor_ports move_ports" runs only
those steps)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = os.environ.get("E2E_SHOTS")
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def robot(rid, name, left, right, motors=(), sensors=()):
    return {
        "id": rid, "name": name, "notes": "",
        "body": {"widthMm": 160, "lengthMm": 200, "heightMm": 120, "axleFromBackMm": 70},
        "wheels": {"diameterMm": 56, "widthMm": 14, "trackMm": 112},
        "drive": {"left": left, "right": right, "mirrored": "left", "motor": "spike-large"},
        "motors": [{"port": port, "name": label} for port, label in motors],
        "sensors": [{"type": "color", "port": port, "xMm": 60, "yMm": y, "facing": "down"} for port, y in sensors],
        "speed": {"mode": "auto"}, "massG": None, "drift": {"perMetreMm": None, "per90Deg": None},
    }


# The maintainer's claw robot of 2026-12-18: left wheel B (turned round), right A, the claw's
# "Motor 1" on D, the colour sensors F (left) and E (right).
CLAW = robot("r-claw", "Robot 1", "B", "A", motors=[("D", "Motor 1")], sensors=[("F", 16), ("E", -16)])
ROVER = robot("r-rover", "Rover", "C", "D")


def library(*robots, open_id):
    return json.dumps({"robots": list(robots), "openId": open_id})


def statements(*blocks):
    out = None
    for block in reversed(blocks):
        out = {**block, "next": {"block": out}} if out else block
    return {"block": out}


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


# "move ↑ for 3 rotations", as the maintainer ran it, then drive to a line on colour sensor F.
MOVE_TABS = [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 40, "next": statements(
        {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "ROTATIONS"}, "inputs": {"AMOUNT": num(3)}},
        {"type": "mp_move_until", "fields": {"DIRECTION": "FORWARD", "PORT": "F", "TARGET": "LINE"}},
    )}]}}}]
# The same program as a file saved with No robot (version 2: a file with a robot is version 3).
MOVE_FILE = {"format": "matpilot-blocks", "version": 2, "name": "Three turns", "savedBy": "", "savedAt": "2026-12-18T15:00:00.000Z",
             "python": [], "tabs": MOVE_TABS}

PICKER = dp.by_testid("robot-picker-select")
PORTS = dp.by_testid("robot-ports")
OFFER = dp.by_testid("robot-offer")
QUESTION = "document.querySelector('dialog[open][data-testid=robot-question]')"
COMMANDS = "window.__fakeHub.commands.map(c => c[0])"
# Writes that send a program: the size (3), the data (4), and the start (1, without a program id).
SENT = "window.__fakeHub.commands.filter(c => c[0] === 3 || c[0] === 4 || (c[0] === 1 && c.length === 1)).length"


def ports(page):
    return page.eval(f"(() => {{ const p = {PORTS}; return p && {{ from: p.dataset.from, warn: p.dataset.warn, left: p.dataset.left,"
                     " right: p.dataset.right, text: p.textContent, colour: p.querySelector('[data-testid=robot-ports-color]')?.dataset.ports ?? null }; })()")


def fresh(page, robots=None, tabs=None, meta=None, locale="en", thai_blocks=False):
    """Opens /blocks with only what is given kept in this browser (`thai_blocks`: the blocks shown
    in Thai, the "แปลเป็นไทย" choice)."""
    # The page asks before it is left while a program runs on the hub (useHubRunner's beforeunload),
    # and nobody answers that question here: stop the program of the step before first.
    stop = dp.by_text("button", "Stop")
    if page.eval(f"!!{stop}"):
        page.click(stop)
        page.until(f"!{stop}", timeout=20)
    # A page of the site without the block editor: on /blocks the program left by the step before
    # could be saved again after the clear below, and open instead of `tabs`.
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    if thai_blocks:
        page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
    page.eval("localStorage.setItem('matpilot.live.enabled.v1', 'off')")
    page.eval("localStorage.setItem('matpilot.blocks.python-panel.v1', 'closed')")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    if robots:
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {json.dumps(robots)})")
    if tabs:
        page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps({'tabs': tabs, 'active': 'main'}))})")
    if meta is not None:
        page.eval(f"localStorage.setItem('matpilot.blocks.program.v1', {json.dumps(json.dumps(meta))})")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.by_testid('blocks-workspace')}?.dataset.status === 'ready' && !!{PORTS}", timeout=60)
    page.wait(0.8)


def choose(page, value):
    page.set_value("robot-picker-select", value, kind="HTMLSelectElement", event="change")
    page.wait(0.6)


def shot(page, name, clip=None):
    if not SHOTS:
        return
    os.makedirs(SHOTS, exist_ok=True)
    page.shot(clip).save(os.path.join(SHOTS, f"{name}.png"))


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def new_program(page):
    fresh(page, robots=library(ROVER, CLAW, open_id="r-claw"))
    check("a new program starts with the robot last opened on the Robots page", page.eval(f"{PICKER}.value") == "r-claw")
    p = ports(page)
    check("its ports are shown beside the choice: the robot's wheels, left B and right A",
          p and p["from"] == "robot" and p["left"] == "B" and p["right"] == "A" and p["warn"] == "false", json.dumps(p))
    check("no notice offers a robot to a program that has one", not page.eval(f"!!{OFFER}"))
    shot(page, "en-desktop-new-program")
    # Without one open, the first robot that can be chosen.
    fresh(page, robots=json.dumps({"robots": [ROVER, CLAW]}))
    check("with no robot open there, the first robot", page.eval(f"{PICKER}.value") == "r-rover")
    # With no robots at all: No robot, the default as a warning, and nothing to offer.
    fresh(page)
    p = ports(page)
    check("with no robots at all: No robot, the default ports A and B as a warning",
          page.eval(f"{PICKER}.value") == "" and p["from"] == "default" and p["left"] == "A" and p["right"] == "B" and p["warn"] == "true",
          json.dumps(p))
    check("and no notice, since there is no robot to offer", not page.eval(f"!!{OFFER}"))


def no_robot(page):
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": CLAW})
    p = ports(page)
    check("a kept program with its robot keeps it, and shows its colour sensor F", page.eval(f"{PICKER}.value") == "r-claw"
          and p["colour"] == "F" and p["warn"] == "false", json.dumps(p))
    choose(page, "")
    p = ports(page)
    check("No robot: the wheels are MatPilot's default, left A and right B, as a warning",
          p["from"] == "default" and p["left"] == "A" and p["right"] == "B" and p["warn"] == "true"
          and "MatPilot’s default" in p["text"], json.dumps(p))
    check("No robot: the notice offers the robots, the one last opened first",
          page.eval(f"[...{OFFER}?.querySelectorAll('[data-testid=robot-offer-use]') ?? []].map(b => b.dataset.robot).join()") == "r-claw,r-rover")
    check("the notice names the default ports", "left A and right B" in page.eval(f"{OFFER}.textContent"))
    shot(page, "en-desktop-no-robot")
    page.click(f"{OFFER}.querySelector('[data-testid=robot-offer-use]')")
    page.wait(0.6)
    p = ports(page)
    check("Use Robot 1 chooses it: the wheels are B and A again, the notice goes",
          page.eval(f"{PICKER}.value") == "r-claw" and p["from"] == "robot" and p["left"] == "B" and not page.eval(f"!!{OFFER}"),
          json.dumps(p))
    py = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files.map(f => f.code).join('\\n')")
    check("and the Python drives on the robot's ports", "LEFT_WHEEL_PORT = Port.B" in py and "RIGHT_WHEEL_PORT = Port.A" in py)
    choose(page, "")
    page.click(dp.by_testid("robot-offer-dismiss"))
    check("Not now puts the notice away; the ports still warn", not page.eval(f"!!{OFFER}") and ports(page)["warn"] == "true")
    # A block's port the robot does not have.
    choose(page, "r-rover")
    check("a block's colour port that the robot lacks is marked",
          page.eval(f"!!{PORTS}.querySelector('[data-testid=robot-ports-off]')") and ports(page)["warn"] == "true")


def run_question(page):
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": None})
    page.click(dp.by_testid("connect-usb"))
    page.until(f"{dp.by_testid('link-status')}?.dataset.status === 'ready' && !{dp.by_testid('run')}.disabled", timeout=60)
    check("the pretend USB hub connects", True)
    page.click(dp.by_testid("run"))
    page.until(f"!!{QUESTION}", timeout=10)
    check("Run with No robot asks which robot the program is for", True)
    choices = page.eval(f"[...{QUESTION}.querySelectorAll('[data-testid=robot-question-robot]')].map(b => b.dataset.robot).join()")
    check("the question lists each robot, the one last opened first, then No robot",
          choices == "r-claw,r-rover" and page.eval(f"!!{QUESTION}.querySelector('[data-testid=robot-question-none]')"), choices)
    check("its first robot has the focus", page.eval("document.activeElement?.dataset.robot") == "r-claw")
    check("nothing is sent to the hub while it asks", page.eval(SENT) == 0, json.dumps(page.eval(COMMANDS)))
    shot(page, "en-desktop-question")
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.5)
    check("Escape closes it and sends nothing", not page.eval(f"!!{QUESTION}") and page.eval(SENT) == 0)
    page.click(dp.by_testid("run"))
    page.until(f"!!{QUESTION}", timeout=10)
    page.click(dp.by_testid("robot-question-cancel"))
    check("Cancel closes it and sends nothing", not page.eval(f"!!{QUESTION}") and page.eval(SENT) == 0)
    page.click(dp.by_testid("run"))
    page.until(f"!!{QUESTION}", timeout=10)
    page.click(f"{QUESTION}.querySelector('[data-robot=r-claw]')")
    page.until("window.__fakeHub.commands.some(c => c[0] === 1 && c.length === 1)", timeout=60)
    check("choosing Robot 1 sends the program and starts it", page.eval(SENT) >= 3, json.dumps(page.eval(COMMANDS)))
    p = ports(page)
    check("and the program is now for Robot 1, wheels B and A", page.eval(f"{PICKER}.value") == "r-claw" and p["left"] == "B", json.dumps(p))
    py = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files.map(f => f.code).join('\\n')")
    check("its Python drives on B and A", "LEFT_WHEEL_PORT = Port.B" in py)
    page.until(f"!!{dp.by_text('button', 'Stop')}", timeout=20)
    page.click(dp.by_text("button", "Stop"))
    page.until(f"!!{dp.by_testid('run')} && !{dp.by_testid('run')}.disabled && {dp.by_testid('run')}.ariaDisabled !== 'true'", timeout=20)
    # No robot, chosen in the question: sent as it is, and not asked again for this program.
    choose(page, "")
    before = page.eval(SENT)
    page.click(dp.by_testid("run"))
    page.until(f"!!{QUESTION}", timeout=10)
    page.click(dp.by_testid("robot-question-none"))
    page.until(f"{SENT} > {before}", timeout=60)
    check("No robot sends the program as it is", page.eval(f"{PICKER}.value") == "")
    page.until(f"!!{dp.by_text('button', 'Stop')}", timeout=20)
    page.click(dp.by_text("button", "Stop"))
    page.until(f"!!{dp.by_testid('run')} && !{dp.by_testid('run')}.disabled && {dp.by_testid('run')}.ariaDisabled !== 'true'", timeout=20)
    before = page.eval(SENT)
    page.click(dp.by_testid("run"))
    page.wait(1.5)
    check("and Run does not ask again for the same program", not page.eval(f"!!{QUESTION}") and page.eval(SENT) > before)


def start_over_and_load(page):
    # A kept program with No robot keeps it, though the Robots page has robots.
    fresh(page, robots=library(CLAW, ROVER, open_id="r-rover"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": None})
    check("a program kept in this browser with No robot keeps No robot", page.eval(f"{PICKER}.value") == ""
          and page.eval(f"!!{OFFER}"))
    # A kept program with its robot keeps that one, not the one open on the Robots page.
    fresh(page, robots=library(CLAW, ROVER, open_id="r-rover"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": CLAW})
    check("a program kept with its robot keeps that robot", page.eval(f"{PICKER}.value") == "r-claw")
    # Start over: the robot last opened on the Robots page.
    page.eval("window.confirm = () => true")
    page.click(dp.by_testid("start-over"))
    page.wait(0.8)
    check("Start over starts with the robot last opened on the Robots page", page.eval(f"{PICKER}.value") == "r-rover")
    # A file saved with No robot opens with No robot, though this program had one.
    path = os.path.join(tempfile.mkdtemp(prefix="blocks-robot-"), "three-turns.matpilot.json")
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(MOVE_FILE, handle)
    page.click(dp.by_testid("load"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("load-file-input", path)
    page.until(f"{PICKER}.value === '' && !document.querySelector('dialog[open]')", timeout=20)
    p = ports(page)
    check("a file saved with No robot opens with No robot (it used to take this browser's robot)",
          page.eval(f"{PICKER}.value") == "" and p["from"] == "default" and page.eval(f"!!{OFFER}"), json.dumps(p))
    shutil.rmtree(os.path.dirname(path), ignore_errors=True)


def model_dialog(page):
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear(); localStorage.setItem('matpilot.locale.v1', 'en')")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {json.dumps(library(ROVER, open_id='r-rover'))})")
    size(page, 1280, 2400)
    page.go(f"{BASE}/robot")
    page.until(f"!!{dp.by_testid('robot-model')}")
    page.click(dp.by_testid("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", os.path.join(ROOT, "src", "lib", "ldraw", "fixtures", "claw-bot.ldr"))
    page.until("document.querySelectorAll('[data-testid=model-moving-row]').length === 2", timeout=120)
    page.wait(0.5)
    rows = page.eval("[0, 1].map(i => ['port', 'axis', 'ratio'].map(k => document.querySelector(`[data-testid=model-moving-${k}-${i}]`).value))")
    names = page.eval("[...document.querySelectorAll('[data-testid=model-moving-row] code')].map(c => c.textContent)")
    motor = page.eval(f"{dp.by_testid('model-motor-port-0')}.value")
    by_name = dict(zip(names, rows))
    check("claw-bot.ldr fills in the claw: claw-right.ldr on Motor 1's port, axis y, ratio 1",
          by_name.get("claw-right.ldr") == [motor, "y", "1"], json.dumps(by_name))
    check("and claw-left.ldr on the same motor, ratio -1", by_name.get("claw-left.ldr") == [motor, "y", "-1"], json.dumps(by_name))
    check("the dialog says it filled them in", page.eval(f"!!{dp.by_testid('model-moving-filled')}"))
    dialog = page.rect("document.querySelector('dialog[open]')")
    moving = page.rect(dp.by_testid("model-moving"))
    shot(page, "en-desktop-model-moving", clip=[dialog[0], moving[1] - 120, dialog[2], moving[3] + 220])
    # The child gives the claw's motor port F (Rover's wheels are C and D): the fingers follow.
    page.set_value("model-motor-port-0", "F", kind="HTMLSelectElement", event="change")
    page.wait(0.5)
    rows = page.eval("[0, 1].map(i => document.querySelector(`[data-testid=model-moving-port-${i}]`).value)")
    check("Motor 1 on F: both fingers follow it to F", rows == ["F", "F"], json.dumps(rows))
    page.eval(dp.by_testid("model-apply") + ".scrollIntoView({ block: 'center' })")
    page.wait(0.3)
    page.click(dp.by_testid("model-apply"))
    page.until("!document.querySelector('dialog[open]')", timeout=10)
    page.wait(0.8)
    kept = page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots.find(r => r.id === 'r-rover')?.model?.moving ?? null")
    check("Use these numbers keeps the claw on F in the robot",
          kept == [{"submodel": "claw-right.ldr", "port": "F", "axis": "y", "ratio": 1},
                   {"submodel": "claw-left.ldr", "port": "F", "axis": "y", "ratio": -1}], json.dumps(kept))
    # Another model's parts start at Nothing.
    page.click(dp.by_testid("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", os.path.join(ROOT, "scripts", "docs-pictures", "driving-base.mpd"))
    page.until("[...document.querySelectorAll('[data-testid=model-moving-row] code')].every(c => !c.textContent.startsWith('claw'))"
               " && document.querySelectorAll('[data-testid=model-moving-row]').length > 0", timeout=120)
    values = page.eval("[...document.querySelectorAll('[data-testid^=model-moving-port-]')].map(s => s.value)")
    check("another model's moving parts start at Nothing", values and all(v == "" for v in values), json.dumps(values))
    size(page, dp.WIDTH, dp.HEIGHT)


# Every block of the program kept in this browser, top blocks and those inside them, with its fields.
SAVED_BLOCKS = """(() => { const out = [];
  const walk = (b) => { if (!b) return; out.push({ id: b.id, type: b.type, fields: b.fields || {} });
    for (const input of Object.values(b.inputs || {})) { walk(input.block); walk(input.shadow); } walk(b.next && b.next.block); };
  const saved = JSON.parse(localStorage.getItem('matpilot.blocks.tabs.v2') || '{"tabs": []}');
  for (const tab of saved.tabs) for (const b of ((tab.workspace.blocks || {}).blocks || [])) walk(b);
  return out; })()"""
# The blocks the open flyout shows, top level only, in order: their words (the SVG texts run
# together, "colour sensorFsees") and where they are.
FLYOUT = """[...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable')]
  .map(g => { const r = g.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
    return { text: g.textContent.replace(/\\u00a0/g, ' ').trim(), box: [r.left, r.top, r.width, r.height] }; })
  .filter(b => b.box[2] > 20 && b.box[3] > 10)"""


def category(page, name):
    page.click(f"[...document.querySelectorAll('.blocklyToolboxCategory')].find(c => c.textContent.trim() === {json.dumps(name)})")
    page.wait(0.6)


def eventually(page, read, done, timeout=15):
    """`read()` once `done` holds for it, or its last value after `timeout` s. The page keeps the
    program in this browser on the animation frame after a change (editor.ts `schedule`, then
    `update` and `saveProgram`), and the Python a moment later (useBlocksEditor's hand-over), so a
    fixed wait after a click races them. On a stalled machine 0.8 s once read the ports from
    before Move (["D", "F", "F", "E"], production, 2026-12-21), and the program from before a
    block was added (2026-12-22)."""
    end = time.time() + timeout
    value = read()
    while not done(value) and time.time() < end:
        page.wait(0.2)
        value = read()
    return value


def add_from_flyout(page, pattern, reopen=None):
    """Clicks the first block the open flyout shows whose words match `pattern` (a JS regex): a
    click on a toolbox block adds it to the program, and the flyout closes. `reopen` opens it again
    when it is closed (a category's name). Returns the block it added, as the program kept in
    this browser has it ({id, type, fields}), or None."""
    before = {b["id"] for b in page.eval(SAVED_BLOCKS)}
    blocks = page.eval(FLYOUT)
    if not blocks and reopen:
        category(page, reopen)
        blocks = page.eval(FLYOUT)
    found = next((b for b in blocks if page.eval(f"/{pattern}/.test({json.dumps(b['text'])})")), None)
    if not found:
        raise RuntimeError(f"no block matching {pattern} in {[b['text'] for b in blocks]}")
    x, y = found["box"][0] + 10, found["box"][1] + found["box"][3] / 2
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left", "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    new = eventually(page, lambda: [b for b in page.eval(SAVED_BLOCKS) if b["id"] not in before
                                    and not b["type"].startswith(("math_", "mp_turn", "mp_percent"))], bool)
    return new[0] if new else None


def fields(block, *names):
    return [block["fields"].get(name) for name in names] if block else None


def search(page, words):
    page.click(dp.by_testid("block-search"))
    page.set_value("block-search", words)
    page.wait(0.8)


def sensor_ports(page):
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"))
    check("sensor blocks: the program is for Robot 1 (colour F left, E right, claw D)", page.eval(f"{PICKER}.value") == "r-claw")
    category(page, "Sensors")
    shot(page, "en-desktop-sensors-robot-1")
    colour = fields(add_from_flyout(page, "^colour sensor.*sees$", "Sensors"), "PORT")
    distance = fields(add_from_flyout(page, "distance sensor.*is closer than", "Sensors"), "PORT")
    touch = fields(add_from_flyout(page, "^touch sensor.*is pressed$", "Sensors"), "PORT")
    check("Robot 1: a colour block from Sensors takes F, its left colour sensor", colour == ["F"], json.dumps(colour))
    check("Robot 1: a distance block takes C, the port the robot leaves free (it has none)", distance == ["C"], json.dumps(distance))
    check("Robot 1: a touch block takes C too (it has none)", touch == ["C"], json.dumps(touch))
    # (Added by a click, they are not under "when the program starts" yet, so the ports beside
    # the Robot choice, which list what the program runs, do not count them.)
    shot(page, "en-desktop-sensors-added-robot-1")
    # The search box shows the categories' own blocks: "line up on the line" by the robot's sides.
    search(page, "line up")
    shot(page, "en-desktop-search-line-up-robot-1")
    pair = fields(add_from_flyout(page, "^line up on the line"), "LEFT_PORT", "RIGHT_PORT")
    check("Robot 1: “line up on the line” from the search box takes F left and E right", pair == ["F", "E"], json.dumps(pair))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.4)
    # The detailed blocks: a colour sensor's "set up" block takes F as well.
    category(page, "Advanced")
    category(page, "Setup")
    setup = fields(add_from_flyout(page, "colour sensor.*on port"), "PORT")
    check("Robot 1: a colour sensor’s “set up” block (Advanced, Setup) takes F", setup == ["F"], json.dumps(setup))
    # Another robot: the blocks already in the program keep their ports.
    before = sorted(json.dumps(b) for b in page.eval(SAVED_BLOCKS))
    choose(page, "r-rover")
    after = sorted(json.dumps(b) for b in page.eval(SAVED_BLOCKS))
    check("choosing Rover changes no block of the program, and the summary warns", before == after
          and ports(page)["warn"] == "true", f"{len(before)} -> {len(after)}")
    # No robot: the old defaults, the bench layout D, E and F.
    choose(page, "")
    got = [fields(add_from_flyout(page, pattern, "Sensors"), "PORT")
           for pattern in ("^colour sensor.*sees$", "distance sensor.*is closer than", "^touch sensor.*is pressed$")]
    check("No robot: new colour, distance and touch blocks take D, E and F, as before", got == [["D"], ["E"], ["F"]], json.dumps(got))
    shot(page, "en-desktop-sensors-no-robot")
    search(page, "line up")
    pair = fields(add_from_flyout(page, "^line up on the line"), "LEFT_PORT", "RIGHT_PORT")
    check("No robot: “line up on the line” takes D left and C right, each on its own side of the hub", pair == ["D", "C"], json.dumps(pair))


# The Learn course's claw robot, as the Robots page's example: wheels B (left) and A, the claw E,
# colour D (left) and C (right), the parking sensor F (a distance sensor at its back).
COURSE = robot("r-course", "Claw robot", "B", "A", motors=[("E", "claw")], sensors=[("D", 16), ("C", -16)])
COURSE["sensors"].append({"type": "distance", "port": "F", "xMm": -90, "yMm": 0, "facing": "backward"})
# A program for Robot 1: the claw on D, a colour block on F (its left sensor), "line up" F and E.
CLAW_TABS = [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 40, "next": statements(
        {"type": "mp_motor_run_for", "fields": {"PORT": "D", "DIRECTION": "CLOCKWISE", "UNIT": "ROTATIONS"}, "inputs": {"AMOUNT": num(1)}},
        {"type": "mp_wait_until", "inputs": {"CONDITION": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "F", "COLOR": "RED"}}}}},
        {"type": "mp_line_up", "fields": {"DIRECTION": "FORWARD", "LEFT_PORT": "F", "RIGHT_PORT": "E"}},
    )}]}}}]
MOVE = dp.by_testid("robot-move")


def block_ports(page):
    """The ports of the program's claw, colour and "line up" blocks, as the browser keeps them."""
    found = {b["type"]: b["fields"] for b in page.eval(SAVED_BLOCKS)}
    return [found.get("mp_motor_run_for", {}).get("PORT"), found.get("mp_sensor_color_is", {}).get("PORT"),
            found.get("mp_line_up", {}).get("LEFT_PORT"), found.get("mp_line_up", {}).get("RIGHT_PORT")]


def python(page):
    return page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files.map(f => f.code).join('\\n')")


def ports_become(page, expected, timeout=15):
    """The blocks' ports as the browser keeps them, once they are `expected` or after `timeout`."""
    return eventually(page, lambda: block_ports(page), lambda ports: ports == expected, timeout)


def move_ports(page):
    """Another robot chosen: Move these blocks to its ports? (ADR 0016, amendment "move the blocks
    to another robot's ports", the first of PR #289's follow-ups)."""
    fresh(page, robots=library(CLAW, COURSE, ROVER, open_id="r-claw"), tabs=CLAW_TABS,
          meta={"name": "Claw", "github": None, "robot": CLAW})
    check("move: a program for Robot 1 keeps its robot, and nothing offers to move its blocks",
          page.eval(f"{PICKER}.value") == "r-claw" and not page.eval(f"!!{MOVE}"))
    blocks, code = sorted(json.dumps(b) for b in page.eval(SAVED_BLOCKS)), python(page)
    choose(page, "r-course")
    offer = page.eval(f"(() => {{ const m = {MOVE}; return m && {{ moves: m.dataset.moves, text: m.textContent }}; }})()")
    check("move: choosing the course's claw robot offers to move the claw D → E, colour F → D and E → C",
          offer and offer["moves"] == "DE EC FD" and "Move these blocks to Claw robot’s ports?" in offer["text"]
          and "F → D" in offer["text"], json.dumps(offer))
    check("move: choosing the robot changed no block, and the blocks' ports in the Python are the same",
          sorted(json.dumps(b) for b in page.eval(SAVED_BLOCKS)) == blocks
          and [line for line in python(page).splitlines() if "_PORT = Port." in line and "WHEEL" not in line]
          == [line for line in code.splitlines() if "_PORT = Port." in line and "WHEEL" not in line])
    shot(page, "a-en-desktop-move-offer")
    page.click(dp.by_testid("robot-move-yes"))
    moved = ports_become(page, ["E", "D", "D", "C"])
    check("move: Move puts the claw on E, the colour block on D and “line up” on D and C",
          moved == ["E", "D", "D", "C"], json.dumps(moved))
    notice = page.eval(f"{dp.by_testid('opened-notice')}?.textContent ?? ''")
    check("move: the offer goes, and a notice says 3 blocks moved, with Undo",
          not page.eval(f"!!{MOVE}") and "Moved 3 blocks to the ports of the robot “Claw robot”" in notice, notice)
    named = eventually(page, lambda: python(page), lambda code: "Port.C" in code and "= Port.F" not in code)
    check("move: the Python names the new ports", "Port.C" in named and "= Port.F" not in named)
    shot(page, "a-en-desktop-moved")
    page.click(dp.by_testid("undo"))
    back = ports_become(page, ["D", "F", "F", "E"])
    check("move: one Undo puts every port back (D, F, F and E)", back == ["D", "F", "F", "E"], json.dumps(back))
    # Its blocks are on Robot 1's ports again: choosing Robot 1 back offers to move nothing.
    choose(page, "r-claw")
    check("move: back to Robot 1 after Undo, nothing is offered (its blocks are on its ports)",
          not page.eval(f"!!{MOVE}"))
    # Not now keeps every port.
    choose(page, "r-course")
    page.click(dp.by_testid("robot-move-dismiss"))
    page.wait(0.4)
    check("move: Not now puts the offer away and keeps every port",
          not page.eval(f"!!{MOVE}") and block_ports(page) == ["D", "F", "F", "E"])
    # From No robot: never offered.
    choose(page, "")
    check("move: nothing is offered when No robot is chosen", not page.eval(f"!!{MOVE}"))
    choose(page, "r-claw")
    check("move: nor after No robot, whose ports are no robot's", not page.eval(f"!!{MOVE}"))
    # Thai, and a phone's width.
    for locale in ("en", "th"):
        for width, height, where in ((dp.WIDTH, dp.HEIGHT, "desktop"), (390, 844, "phone")):
            if locale == "en" and where == "desktop":
                continue
            size(page, width, height)
            fresh(page, robots=library(CLAW, COURSE, open_id="r-claw"), tabs=CLAW_TABS,
                  meta={"name": "Claw", "github": None, "robot": CLAW}, locale=locale)
            choose(page, "r-course")
            box = page.rect(MOVE)
            wide = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            text = page.eval(f"{MOVE}?.textContent ?? ''")
            check(f"move, {locale}, {where}: the offer shows, on screen, nothing scrolls sideways",
                  box and box[0] >= 0 and box[0] + box[2] <= width and wide <= 0
                  and (locale == "en" or "ย้ายบล็อกเหล่านี้ไปที่พอร์ตของ Claw robot ไหม" in text), f"{box} {wide} {text}")
            if where == "phone":
                page.eval(f"{MOVE}.scrollIntoView({{ block: 'center' }})")
                page.wait(0.3)
            shot(page, f"a-{locale}-{where}-move-offer")
            page.click(dp.by_testid("robot-move-yes"))
            moved = ports_become(page, ["E", "D", "D", "C"])
            check(f"move, {locale}, {where}: Move moves them", moved == ["E", "D", "D", "C"], json.dumps(moved))
            shot(page, f"a-{locale}-{where}-moved")
    size(page, dp.WIDTH, dp.HEIGHT)


RUN_FOR = "motor.*run.*for.*rotations"
# ⊕ on a block (src/lib/blocks/functions.ts ADD_PICTURE: a circle with a plus), the one on screen.
PLUS = ("[...document.querySelectorAll('g[data-id=\"{id}\"] image')].find(i => (i.getAttribute('xlink:href') || "
        "i.getAttribute('href') || '').includes('M12%208v8') && i.getBoundingClientRect().width > 0)")


def motor_ports(page):
    """A motor block takes the robot's claw, never a wheel (ADR 0016, amendment "new motor blocks
    take the robot's ports", the second of PR #289's follow-ups)."""
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"))
    check("motors: the program is for Robot 1 (wheels B and A, the claw D)", page.eval(f"{PICKER}.value") == "r-claw")
    category(page, "Motors")
    shot(page, "b-en-desktop-motors-robot-1")
    run_for = add_from_flyout(page, RUN_FOR, "Motors")
    check("motors: “motor … run for” from Motors takes D, the claw, not A (its right wheel)",
          fields(run_for, "PORT") == ["D"], json.dumps(run_for))
    # ⊕ adds a free port, never a wheel.
    page.click(PLUS.replace("{id}", run_for["id"]))
    added = eventually(page, lambda: next((b for b in page.eval(SAVED_BLOCKS) if b["id"] == run_for["id"]), None),
                       lambda block: bool(block) and "PORT1" in block["fields"])
    check("motors: ⊕ on it adds C, the port Robot 1 leaves free", fields(added, "PORT", "PORT1") == ["D", "C"],
          json.dumps(added))
    shot(page, "b-en-desktop-motor-plus")
    search(page, "motor")
    found = add_from_flyout(page, RUN_FOR)
    check("motors: the search box's “motor … run for” takes D too", fields(found, "PORT") == ["D"], json.dumps(found))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.4)
    category(page, "Controller")
    ctrl = add_from_flyout(page, "runs motors", "Controller")
    check("motors: the Controller's motor block turns D", fields(ctrl, "MOTORS") == ["D+"], json.dumps(ctrl))
    category(page, "Movement")
    pair = add_from_flyout(page, "set movement motors", "Movement")
    check("motors: a new “set movement motors” starts on Robot 1's wheels, left B and right A",
          fields(pair, "PORTS") == ["BA"], json.dumps(pair))
    category(page, "Advanced")
    category(page, "Setup")
    setup = add_from_flyout(page, "motor on port", "Setup")
    check("motors: a motor's “set up” block (Advanced, Setup) takes D", fields(setup, "PORT") == ["D"], json.dumps(setup))
    # Rover's wheels are C and D: with a block that drives, a new motor block used to take C.
    fresh(page, robots=library(CLAW, ROVER, open_id="r-rover"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": ROVER})
    category(page, "Motors")
    rover = add_from_flyout(page, RUN_FOR, "Motors")
    check("motors: Rover (wheels C and D), with a block that drives: A, never a wheel",
          fields(rover, "PORT") == ["A"], json.dumps(rover))
    # No robot: as before (A and B are the wheels when a block drives).
    choose(page, "")
    none = add_from_flyout(page, RUN_FOR, "Motors")
    check("motors: No robot, with a block that drives: C, as before", fields(none, "PORT") == ["C"], json.dumps(none))
    fresh(page)
    category(page, "Motors")
    bare = add_from_flyout(page, RUN_FOR, "Motors")
    check("motors: No robot and no robots at all: A, as before", fields(bare, "PORT") == ["A"], json.dumps(bare))
    # Thai and a phone's width: the Motors category with Robot 1.
    for locale, width, height, where in (("th", dp.WIDTH, dp.HEIGHT, "desktop"), ("en", 390, 844, "phone"),
                                         ("th", 390, 844, "phone")):
        size(page, width, height)
        fresh(page, robots=library(CLAW, open_id="r-claw"), locale=locale)
        category(page, "Motors")
        shot(page, f"b-{locale}-{where}-motors-robot-1")
        # The category's motor blocks all show D. (On a phone a tap shows a block's help sheet
        # instead of adding it, src/lib/blocks/help/sheet.ts, so the blocks are read, not added.)
        shown = [b["text"] for b in page.eval(FLYOUT) if page.eval(f"/^\\d*motor/.test({json.dumps(b['text'])})")]
        wide = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"motors, {locale}, {where}: the Motors category's blocks show D, nothing scrolls sideways",
              shown and all("motorD" in text for text in shown) and wide <= 0, f"{shown} {wide}")
        if where == "desktop":
            block = add_from_flyout(page, RUN_FOR, "Motors")
            check(f"motors, {locale}, {where}: “motor … run for” takes D", fields(block, "PORT") == ["D"],
                  json.dumps(block))
            shot(page, f"b-{locale}-{where}-motor-added")
    size(page, dp.WIDTH, dp.HEIGHT)


# A program for Robot 1 with a port picker of each kind: "set movement motors" (two wheels), a
# colour block, and a colour sensor's "set up" block (a list of ports).
NAMES_TABS = [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 40, "next": statements(
        {"type": "mp_move_motors", "id": "e2e-pair", "fields": {"PORTS": "BA"}},
        {"type": "mp_wait_until", "inputs": {"CONDITION": {"block": {
            "type": "mp_sensor_color_is", "id": "e2e-colour", "fields": {"PORT": "F", "COLOR": "RED"}}}}},
    )},
    {"type": "mp_setup", "x": 40, "y": 260, "inputs": {"DEVICES": {"block": {
        "type": "mp_setup_color_sensor", "id": "e2e-setup", "fields": {"VAR": {"id": "v-eye"}, "PORT": "E"}}}}},
], }, "variables": [{"name": "eye", "id": "v-eye", "type": "ColorSensor"}]}}]
DROPDOWN = "document.querySelector('.blocklyDropDownDiv')"
PICKER_OPEN = (f"(() => {{ const d = {DROPDOWN}; return !!d && getComputedStyle(d).display !== 'none'"
               " && getComputedStyle(d).opacity !== '0' && !!d.querySelector('.mp-picker, .blocklyMenuItem'); })()")
# The names beside the open picker's ports, by port, and which are bold.
NAMES = ("Object.fromEntries([...document.querySelectorAll('.blocklyDropDownDiv .mp-port-name')]"
         ".map(t => [t.dataset.port, t.textContent]))")
BOLD = ("[...document.querySelectorAll('.blocklyDropDownDiv .mp-port-name')]"
        ".filter(t => t.getAttribute('font-weight') === '700').map(t => t.dataset.port).sort().join('')")


def field_text(block_id, text):
    return (f"[...document.querySelectorAll('g[data-id=\"{block_id}\"] text')]"
            f".find(t => t.getBoundingClientRect().width > 0 && t.textContent.replace(/\\u00a0/g, ' ').trim() === {json.dumps(text)})")


def open_field(page, block_id, text):
    page.click(field_text(block_id, text))
    page.until(PICKER_OPEN, timeout=10)
    page.wait(0.5)


def close_field(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.4)


def dropdown_shot(page, name):
    box = page.rect(DROPDOWN)
    if box:
        shot(page, name, clip=[max(0, box[0] - 8), max(0, box[1] - 8), box[2] + 16, box[3] + 16])


def port_names(page):
    """The port picker names the robot's devices (ADR 0016, amendment "the port picker names the
    robot's devices", the third of PR #289's follow-ups)."""
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"), tabs=NAMES_TABS,
          meta={"name": "Names", "github": None, "robot": CLAW})
    robot_1 = {"F": "left colour sensor", "E": "right colour sensor", "B": "left wheel", "A": "right wheel", "D": "Motor 1"}
    open_field(page, "e2e-colour", "F")
    names = page.eval(NAMES)
    check("names: a colour block's picker says F left colour sensor, E right colour sensor, B and A the wheels, D Motor 1",
          names == robot_1, json.dumps(names))
    check("names: the colour sensors are bold (the kind the block wants)", page.eval(BOLD) == "EF", page.eval(BOLD))
    note = page.eval(f"{DROPDOWN}.textContent")
    check("names: the picker says whose names they are", "Names from the robot “Robot 1”." in note, note)
    dropdown_shot(page, "c-en-desktop-colour-picker")
    close_field(page)
    open_field(page, "e2e-pair", "B + A")
    names = page.eval(NAMES)
    check("names: “set movement motors”'s picker names them too, the wheels and the motor bold",
          names == robot_1 and page.eval(BOLD) == "ABD", f"{json.dumps(names)} {page.eval(BOLD)}")
    dropdown_shot(page, "c-en-desktop-wheels-picker")
    close_field(page)
    open_field(page, "e2e-setup", "E")
    items = page.eval("[...document.querySelectorAll('.blocklyDropDownDiv .blocklyMenuItem')].map(i => i.textContent.trim())")
    check("names: a “set up” block's list says “F: left colour sensor”, and C, which is free, alone",
          "F: left colour sensor" in items and "B: left wheel" in items and "C" in items, json.dumps(items))
    dropdown_shot(page, "c-en-desktop-setup-list")
    close_field(page)
    check("names: the “set up” block still shows the letter E", bool(page.eval(f"!!{field_text('e2e-setup', 'E')}")))
    saved = {b["id"]: b["fields"] for b in page.eval(SAVED_BLOCKS)}
    check("names: the blocks keep their letters (F, B and A, E)", saved.get("e2e-colour", {}).get("PORT") == "F"
          and saved.get("e2e-pair", {}).get("PORTS") == "BA" and saved.get("e2e-setup", {}).get("PORT") == "E",
          json.dumps(saved))
    # No robot: no names.
    choose(page, "")
    open_field(page, "e2e-colour", "F")
    check("names: No robot names no port", page.eval(NAMES) == {}, json.dumps(page.eval(NAMES)))
    close_field(page)
    # The blocks in Thai (แปลเป็นไทย): the names in Thai.
    fresh(page, robots=library(CLAW, open_id="r-claw"), tabs=NAMES_TABS,
          meta={"name": "Names", "github": None, "robot": CLAW}, locale="th", thai_blocks=True)
    open_field(page, "e2e-colour", "F")
    names = page.eval(NAMES)
    check("names: with the blocks in Thai, F is เซนเซอร์สีตัวซ้าย and B ล้อซ้าย",
          names.get("F") == "เซนเซอร์สีตัวซ้าย" and names.get("E") == "เซนเซอร์สีตัวขวา" and names.get("B") == "ล้อซ้าย",
          json.dumps(names, ensure_ascii=False))
    dropdown_shot(page, "c-th-desktop-colour-picker")
    shot(page, "c-th-desktop-page")
    close_field(page)
    # In Thai with the blocks in English (as they start): the names in English.
    fresh(page, robots=library(CLAW, open_id="r-claw"), tabs=NAMES_TABS,
          meta={"name": "Names", "github": None, "robot": CLAW}, locale="th")
    open_field(page, "e2e-colour", "F")
    check("names: in Thai with the blocks in English, the names are English",
          page.eval(NAMES).get("F") == "left colour sensor", json.dumps(page.eval(NAMES)))
    close_field(page)
    # A phone's width.
    for locale in ("en", "th"):
        size(page, 390, 844)
        fresh(page, robots=library(CLAW, open_id="r-claw"), tabs=NAMES_TABS,
              meta={"name": "Names", "github": None, "robot": CLAW}, locale=locale, thai_blocks=locale == "th")
        page.eval(f"{field_text('e2e-colour', 'F')}.scrollIntoView({{ block: 'center' }})")
        open_field(page, "e2e-colour", "F")
        box = page.rect(DROPDOWN)
        wide = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"names, {locale}, 390 px: the picker names the ports, nothing scrolls sideways",
              len(page.eval(NAMES)) == 5 and wide <= 0, f"{box} {wide}")
        shot(page, f"c-{locale}-phone-colour-picker")
        close_field(page)
    size(page, dp.WIDTH, dp.HEIGHT)


def part_pictures(page):
    """The real hub, motor and sensors on the blocks, in the port picker and in the light window."""
    blocks = [{"type": "mp_light_show", "id": "e2e-light"}, {"type": "mp_motor_run_for", "fields": {"PORT": "D"}}]
    for kind, port in (("mp_sensor_color_is", "F"), ("mp_sensor_closer", "C"), ("mp_sensor_pressed", "C")):
        blocks.append({"type": "mp_wait_until", "inputs": {"CONDITION": {"block": {
            "type": kind, "id": f"e2e-{kind}", "fields": {"PORT": port}}}}})
    tabs = [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 20, "y": 20, "next": statements(*blocks)}]}}}]
    for locale, width, height, where in (("en", dp.WIDTH, dp.HEIGHT, "desktop"), ("th", 390, 844, "phone")):
        size(page, width, height)
        fresh(page, robots=library(CLAW, open_id="r-claw"), tabs=tabs,
              meta={"name": "Parts", "github": None, "robot": CLAW}, locale=locale)
        page.eval("window.__parts = null; Promise.all([...new Set([...document.querySelectorAll('.blocklyBlockCanvas image')]"
                  ".map(i => i.getAttribute('href') || i.getAttributeNS('http://www.w3.org/1999/xlink', 'href'))"
                  ".filter(h => h && h.startsWith('/parts/')))].map(h => { const i = new Image(); i.src = h;"
                  " return i.decode().then(() => h + ' ' + (i.naturalWidth > 0), () => h + ' missing'); }))"
                  ".then(all => { window.__parts = all.sort(); }); true")
        page.until("!!window.__parts", timeout=15)
        loaded = page.eval("window.__parts")
        check(f"pictures, {where}: the blocks show the hub, the motor and the three sensors, and each loads",
              loaded == [f"/parts/{name}.webp true" for name in ("colour", "distance", "hub-smile", "motor", "touch")],
              json.dumps(loaded))
        if where == "desktop":
            open_field(page, "e2e-mp_sensor_color_is", "F")
            shown = page.eval(f"[...{DROPDOWN}.querySelectorAll('image')].map(i => i.getAttribute('href'))")
            check("pictures: the port picker shows the hub, and what is on each of Robot 1's five ports",
                  shown.count("/parts/hub.webp") == 1 and shown.count("/parts/motor.webp") == 3
                  and shown.count("/parts/colour.webp") == 2, json.dumps(shown))
            dropdown_shot(page, "d-en-desktop-picker")
            close_field(page)
        page.click("document.querySelector('g[data-id=\"e2e-light\"] .mp-matrix-preview')")
        page.until(PICKER_OPEN, timeout=10)
        page.wait(0.5)
        room, view = page.rect(dp.by_testid("blocks-workspace")), page.rect("document.querySelector('.mp-matrix-window')")
        hub, cell = page.rect("document.querySelector('.mp-matrix-hub')"), page.rect("document.querySelector('.mp-matrix-grid button')")
        shot(page, f"d-{locale}-{where}-lights")
        # On a computer the whole hub is in sight; in a phone's small block area, all its lights are.
        grid = page.rect("document.querySelector('.mp-matrix-grid')")
        seen = view if where == "desktop" else grid
        check(f"pictures, {where}: {'the whole hub' if where == 'desktop' else 'every light'} of the light window is in sight",
              seen[1] >= room[1] - 1 and seen[1] + seen[3] <= room[1] + room[3] + 1
              and (view[3] >= hub[3] - 1) == (where == "desktop"),
              f"room {room} view {view} hub {hub} grid {grid}")
        check(f"pictures, {where}: a light is big enough to press", min(cell[2], cell[3]) >= (28 if where == "desktop" else 32), str(cell))
        lit = "document.querySelector('.mp-matrix-grid button').getAttribute('aria-pressed') + document.querySelector('.mp-matrix-grid button').getAttribute('aria-label')"
        before = page.eval(lit)
        page.click("document.querySelector('.mp-matrix-grid button')")
        check(f"pictures, {where}: pressing the first light lights it", page.eval(lit) != before, f"{before} {page.eval(lit)}")
        close_field(page)
    size(page, dp.WIDTH, dp.HEIGHT)


def thai_and_phone(page):
    # Thai, desktop: the ports, the notice and the question in Thai.
    fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"), tabs=MOVE_TABS,
          meta={"name": "Three turns", "github": None, "robot": None}, locale="th")
    p = ports(page)
    check("Thai: the ports say ค่าเริ่มต้นของ MatPilot", "ค่าเริ่มต้นของ MatPilot" in p["text"] and "ซ้าย A" in p["text"], p["text"])
    check("Thai: the notice offers ใช้ Robot 1", "ใช้ Robot 1" in page.eval(f"{OFFER}.textContent"))
    shot(page, "th-desktop-no-robot")
    page.click(dp.by_testid("connect-usb"))
    page.until(f"{dp.by_testid('link-status')}?.dataset.status === 'ready' && !{dp.by_testid('run')}.disabled", timeout=60)
    page.click(dp.by_testid("run"))
    page.until(f"!!{QUESTION}", timeout=10)
    check("Thai: the question is in Thai", "โปรแกรมนี้ใช้กับหุ่นยนต์ตัวไหน" in page.eval(f"{QUESTION}.textContent"))
    shot(page, "th-desktop-question")
    page.click(dp.by_testid("robot-question-cancel"))
    # A phone: everything fits, nothing scrolls sideways.
    for locale in ("en", "th"):
        size(page, 390, 844)
        fresh(page, robots=library(CLAW, ROVER, open_id="r-claw"), tabs=MOVE_TABS,
              meta={"name": "Three turns", "github": None, "robot": None}, locale=locale)
        box = page.rect(PORTS)
        wide = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"{locale}, 390 px: the ports are on screen, nothing scrolls sideways",
              box and box[0] >= 0 and box[0] + box[2] <= 390 and wide <= 0, f"{box} {wide}")
        offer = page.rect(OFFER)
        check(f"{locale}, 390 px: the notice fits", offer and offer[0] >= 0 and offer[0] + offer[2] <= 390, f"{offer}")
        shot(page, f"{locale}-phone-no-robot")
        choose(page, "r-claw")
        shot(page, f"{locale}-phone-robot")
        page.click(dp.by_testid("connect-usb"))
        page.until(f"{dp.by_testid('link-status')}?.dataset.status === 'ready' && !{dp.by_testid('run')}.disabled", timeout=60)
        choose(page, "")
        page.click(dp.by_testid("run"))
        page.until(f"!!{QUESTION}", timeout=10)
        dialog = page.rect(QUESTION)
        check(f"{locale}, 390 px: the question fits", dialog and dialog[0] >= 0 and dialog[0] + dialog[2] <= 390, f"{dialog}")
        shot(page, f"{locale}-phone-question")
        page.click(dp.by_testid("robot-question-cancel"))
    size(page, dp.WIDTH, dp.HEIGHT)
    fresh(page, robots=library(CLAW, open_id="r-claw"), locale="th")
    shot(page, "th-desktop-new-program")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9371"))
    profile = tempfile.mkdtemp(prefix="blocks-robot-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        with open(os.path.join(HERE, "fake_usb_hub.js"), encoding="utf-8") as handle:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": handle.read()})
        steps = (new_program, no_robot, run_question, start_over_and_load, model_dialog, sensor_ports, move_ports,
                 motor_ports, port_names, part_pictures, thai_and_phone)
        only = os.environ.get("E2E_ONLY", "").split()
        for step in steps:
            if only and step.__name__ not in only:
                continue
            try:
                step(page)
            except Exception as error:  # noqa: BLE001 — a step that cannot go on fails, the others still run
                check(f"{step.__name__} ran to its end", False, repr(error))
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
