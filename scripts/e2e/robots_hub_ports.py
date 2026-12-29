#!/usr/bin/env python3
"""End-to-end check of Fill in from the hub… (ADR 0037) in the Robots page's LEGO model dialog, on
the built site, in headless Chromium, with a pretend hub inside the browser (fake_ports_hub.js: a
fake Web Bluetooth answering as Pybricks v4.1.3 does, whose REPL prints the live values reader's
`@mpv` lines from what is "plugged in"; the check turns its wheels and covers its sensors as a
child's hands would; nothing leaves the machine):

- the claw robot's flow: Fill in from the hub… above the Ports list, Connect, what the hub sees
  (its one medium motor found at once), the left wheel turned (a wheel turned before the step does
  not count; both wheels turned starts the step again; That was the wrong one), the left colour
  sensor covered, the result with every port and what it was, a row lighting up when its port
  moves, Use these ports (the lists changed and marked, the claw's moving parts following Motor 1,
  nothing saved), Use these numbers (the robot saved with the hub's ports), and nothing written to a
  program slot, nothing moved;
- each mismatch: a device not plugged in (the parking robot's distance sensor), one the model lacks
  (Also plugged in), a medium motor on a wheel (said; with both, the speeds' choice), a touch sensor
  where a colour sensor should be (said as both), and a wheel unplugged: 20 seconds, It is not
  plugged in, Pick by hand;
- the robot's program first: the panel waits while it runs and never stops it, and reads again
  when it ends; a lost link: the answers kept when the hub sees the same, the steps started again
  when a cable moved;
- Thai, a phone's width (390 px), the USB button, and no console errors.

Screenshots (English and Thai, 1280 and 390 px) go to E2E_SHOTS, or a new temporary folder.

Usage: robots_hub_ports.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="robots-hub-ports-shots-")
T = dp.by_testid
FIXTURES = os.path.join(ROOT, "src", "lib", "ldraw", "fixtures")
CLAW = os.path.join(FIXTURES, "claw-bot.ldr")
PARKING = os.path.join(FIXTURES, "claw-bot-parking.ldr")
FAKE = open(os.path.join(HERE, "fake_ports_hub.js"), encoding="utf-8").read()
FAKE_USB = open(os.path.join(HERE, "fake_usb_hub.js"), encoding="utf-8").read()
# A robot with a motor on E and no sensors: the dialog starts the claw robot on L A, R B, M1 E, S1 C,
# S2 D (ADR 0037). On a robot with no ports of its own it starts at the course's (robots_measure.py).
ROBOT = {**dp.ROBOT, "motors": [{"port": "E", "name": "Motor 1"}], "sensors": []}
results = []
PAGE = None


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def wait_for(expression, timeout=10):
    try:
        PAGE.until(expression, timeout=timeout)
        return True
    except TimeoutError:
        return False


def press(selector_js):
    """Clicks an element as a mouse would, after scrolling it into view (the dialog scrolls)."""
    PAGE.eval(f"{selector_js}?.scrollIntoView({{ block: 'center' }})")
    PAGE.wait(0.2)
    PAGE.click(selector_js)


def text(testid):
    return PAGE.eval(f"{T(testid)}?.textContent.replace(/\\u00a0/g, ' ').trim() ?? null")


def value(testid):
    return PAGE.eval(f"{T(testid)}?.value ?? null")


def phase():
    return PAGE.eval(f"{T('hub-ports')}?.dataset.phase ?? null")


def hub(js):
    return PAGE.eval(f"(() => {{ const h = window.__fakeHub; {js} }})()")


def open_dialog(model=CLAW, width=1280, height=900, locale="en", ports=None):
    """The Robots page with the robot, its LEGO model dialog with `model`; the pretend hub wired as
    the maintainer's claw robot, or as `ports` says."""
    PAGE.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    PAGE.go(f"{BASE}/robot")
    PAGE.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {dp.robots_store(ROBOT)});"
              f" localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    PAGE.go(f"{BASE}/robot")
    PAGE.until(f"!!{T('robot-model')}")
    if ports:
        hub(f"Object.assign(h.ports, {json.dumps(ports)})")
    press(T("robot-model"))
    PAGE.until("!!document.querySelector('dialog[open]')")
    PAGE.set_file("model-file", model)
    return wait_for(f"!!{T('model-hub-ports')}", timeout=60)


def start_panel():
    press(T("model-hub-ports"))
    return wait_for(f"!!{T('hub-ports')}")


def connect():
    press(f"{T('hub-ports')}.querySelector('.button-connect')")
    return wait_for(f"{T('link-status')}?.dataset.status === 'ready'")


def until_phase(name, timeout=10):
    return wait_for(f"{T('hub-ports')}?.dataset.phase === {json.dumps(name)}", timeout)


def step_tag():
    return PAGE.eval(f"{T('hub-ports-step')}?.dataset.tag ?? null")


def turn(port, by):
    """A child turns a motor, a little at a time, as a hand does."""
    for _ in range(3):
        hub(f"h.turn({json.dumps(port)}, {by / 3})")
        PAGE.wait(0.2)


def cover(port, near=40):
    """A hand under a colour sensor, then away."""
    was = hub(f"return h.ports.{port}.v")
    hub(f"h.set({json.dumps(port)}, {near})")
    PAGE.wait(0.5)
    hub(f"h.set({json.dumps(port)}, {was})")
    PAGE.wait(0.4)


def row(tag):
    return PAGE.eval(f"(() => {{ const r = {T('hub-ports-row-' + tag)}; return r ? [r.dataset.port, r.dataset.how, r.textContent] : null; }})()")


def claw_steps():
    """The two steps of the maintainer's claw robot: the left wheel (B), the left colour sensor (F)."""
    ok = until_phase("sees") and step_go()
    ok = ok and step_tag() == "L"
    turn("B", 90)
    ok = ok and until_phase("found")
    press(T("hub-ports-next"))
    ok = ok and wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'")
    PAGE.wait(0.4)
    cover("F")
    ok = ok and until_phase("found")
    press(T("hub-ports-next"))
    return ok and until_phase("result")


def step_go():
    press(T("hub-ports-next"))
    return until_phase("step") or until_phase("result", 1)


def no_sideways(where):
    check(f"{where}: nothing scrolls sideways",
          PAGE.eval("document.documentElement.scrollWidth <= window.innerWidth + 1 && (() => { const d = document.querySelector('dialog[open]'); return !d || d.scrollWidth <= d.clientWidth + 1; })()"),
          PAGE.eval("[document.documentElement.scrollWidth, window.innerWidth]"))


def shot_panel(name):
    box = PAGE.rect(T("hub-ports"))
    if not box:
        return
    PAGE.eval(f"{T('hub-ports')}.scrollIntoView({{ block: 'start' }})")
    PAGE.wait(0.3)
    box = PAGE.rect(T("hub-ports"))
    width = PAGE.eval("window.innerWidth")
    height = PAGE.eval("window.innerHeight")
    top = max(0, box[1] - 8)
    PAGE.shot([0, top, width, min(height - top, box[3] + 16)]).save(os.path.join(SHOTS, name))


def run(page):
    global PAGE
    PAGE = page
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE})

    # --- The claw robot as wired: the whole flow -------------------------------------------------------
    check("the LEGO model dialog reads the claw robot", open_dialog())
    check("Fill in from the hub… sits above the Ports list",
          page.eval(f"{T('model-hub-ports')}.closest('.model-ports-head')?.parentElement.querySelector('.model-ports-head ~ .model-ports') !== null"))
    guesses = lambda: page.eval("[...document.querySelectorAll('.model-port-guess')].map(e => e.dataset.testid.at(-2) + e.dataset.testid.at(-1))")
    check("the two sensors' ports, which the robot did not have, are marked as guesses, and the list says why",
          guesses() == ["S1", "S2"] and page.eval(f"!!{T('model-ports-guessed')}"), guesses())
    starts = [value(t) for t in ("model-port-left", "model-port-right", "model-motor-port-0", "model-sensor-port-0", "model-sensor-port-1")]
    check("the dialog starts on L A, R B, M1 E, S1 C, S2 D", starts == ["A", "B", "E", "C", "D"], starts)
    page.shot().save(os.path.join(SHOTS, "dialog-en-1280.png"))
    check("the panel opens in the Ports list's place", start_panel() and page.eval(f"!document.querySelector('.model-ports')"))
    check("Use these numbers waits while the panel is open", page.eval(f"{T('model-apply')}.disabled"))
    check("the panel says it only reads, before connecting", "only reads" in (text("hub-ports") or ""))
    check("the fake hub connects from the panel", connect())
    check("the ports are read: what the hub sees", until_phase("sees"))
    sees = {p: page.eval(f"{T('hub-ports-port-' + p)}?.textContent ?? ''") for p in "ABCDEF"}
    check("A and B large motors, C empty, D the medium motor (Motor 1, the only one), E and F colour sensors",
          "large motor" in sees["A"] and "large motor" in sees["B"] and "empty" in sees["C"]
          and "Motor 1: the only medium motor" in sees["D"] and "colour sensor" in sees["E"] and "colour sensor" in sees["F"], sees)
    check("the wheels ask for a step", "a wheel: which one?" in sees["A"], sees["A"])
    shot_panel("sees-en-1280.png")
    check("the reader runs in the REPL; nothing is written to a program slot", hub("return h.replStarts >= 1 && h.slotWrites === 0"))

    # A wheel turned before the step does not count.
    turn("A", 200)
    check("Next: the step for the left wheel", step_go() and step_tag() == "L")
    page.wait(1.0)
    check("a wheel turned before the step does not count", phase() == "step")
    check("the step shows the robot from above with the left wheel marked",
          page.eval(f"{T('hub-ports-step')}.querySelectorAll('.model-part-mark').length >= 1"))
    check("it says to lift the robot and turn the left wheel",
          "Lift the robot" in (text("hub-ports-step") or "") and "Turn the left wheel by hand" in (text("hub-ports-step") or ""))
    check("it watches ports A and B live", page.eval(f"!!{T('hub-ports-readout-A')} && !!{T('hub-ports-readout-B')}"))
    shot_panel("step-wheel-en-1280.png")
    # Both wheels at once: the robot rolled.
    hub("h.turn('A', 70); h.turn('B', 70)")
    check("both wheels turned: it says so and starts the step again", wait_for(f"!!{T('hub-ports-more')}") and phase() == "step",
          text("hub-ports-step"))
    check("…in the words of ADR 0037", "Both wheels turned: the robot rolled" in (text("hub-ports-more") or ""), text("hub-ports-more"))
    page.wait(0.5)
    turn("A", 90)
    check("the wrong wheel turned is found as the left wheel", until_phase("found") and "Port A moved" in (text("hub-ports-found") or ""), text("hub-ports-found"))
    press(T("hub-ports-wrong"))
    check("That was the wrong one: the step again", until_phase("step") and step_tag() == "L")
    page.wait(0.4)
    turn("B", 90)
    check("the left wheel is B, so the right wheel is A",
          until_phase("found") and "Port B moved: that is the left wheel" in (text("hub-ports-found") or "")
          and "So the right wheel is on port A" in (text("hub-ports-found") or ""), text("hub-ports-found"))
    press(T("hub-ports-next"))
    check("Next: the left colour sensor", wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'"))
    check("it says to hold a hand under it", "Hold your hand under the left colour sensor" in (text("hub-ports-step") or ""))
    shot_panel("step-colour-en-1280.png")
    page.wait(0.4)
    cover("F")
    check("the left colour sensor is F, the right one E",
          until_phase("found") and "So the right colour sensor is on port E" in (text("hub-ports-found") or ""), text("hub-ports-found"))
    press(T("hub-ports-next"))
    check("the result", until_phase("result"))
    rows = {tag: row(tag) for tag in ("L", "R", "M1", "S1", "S2")}
    check("left wheel B, was A; you turned it", rows["L"] and rows["L"][0] == "B" and "was A" in rows["L"][2] and "you turned it" in rows["L"][2], rows["L"])
    check("right wheel A, was B; the one left", rows["R"] and rows["R"][0] == "A" and "was B" in rows["R"][2] and "the one left" in rows["R"][2], rows["R"])
    check("Motor 1 D, was E; the only medium motor", rows["M1"] and rows["M1"][0] == "D" and "the only medium motor" in rows["M1"][2], rows["M1"])
    check("left colour sensor F, was C; right E, was D",
          rows["S1"] and rows["S1"][0] == "F" and "was C" in rows["S1"][2] and rows["S2"] and rows["S2"][0] == "E" and "was D" in rows["S2"][2], [rows["S1"], rows["S2"]])
    check("nothing else is plugged in", "Nothing else is plugged in" in (text("hub-ports") or ""))
    turn("A", 60)
    check("turning a wheel again lights its row", wait_for(f"{T('hub-ports-row-R')}?.dataset.lit === 'yes'", 3))
    check("…and only that row", page.eval(f"{T('hub-ports-row-L')}?.dataset.lit !== 'yes'"))
    shot_panel("result-en-1280.png")
    check("nothing on the hub was written to a slot, nothing stopped", hub("return h.slotWrites === 0 && h.programStops === 0"))
    press(T("hub-ports-use"))
    check("Use these ports closes the panel and lets the hub go",
          wait_for(f"{T('hub-ports')} === null") and wait_for("!window.__fakeHub.reading", 5))
    after = [value(t) for t in ("model-port-left", "model-port-right", "model-motor-port-0", "model-sensor-port-0", "model-sensor-port-1")]
    check("the lists are the hub's: L B, R A, M1 D, S1 F, S2 E", after == ["B", "A", "D", "F", "E"], after)
    check("each changed row is marked from the hub, with what it was",
          "from the hub · was A" in (text("model-port-hub-L") or "") and "was E" in (text("model-port-hub-M1") or ""), text("model-port-hub-L"))
    check("and nothing is a guess any more", guesses() == [] and not page.eval(f"!!{T('model-ports-guessed')}"), guesses())
    check("it says nothing is saved until Use these numbers", "Nothing is saved until Use these numbers" in (text("model-hub-note") or ""))
    check("the claw's moving parts follow Motor 1 to D", wait_for(f"{T('model-moving-port-0')}?.value === 'D'", 5), value("model-moving-port-0"))
    saved = page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0].drive.left")
    check("nothing is saved yet", saved == "A", saved)
    check("Use these numbers is offered again", page.eval(f"!{T('model-apply')}.disabled"))
    page.eval(f"{T('model-port-hub-L')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, "filled-en-1280.png"))
    # A port changed by hand is no longer from the hub.
    page.set_value("model-sensor-port-1", "C", kind="HTMLSelectElement", event="change")
    check("a row changed by hand loses its mark, and is no guess", page.eval(f"{T('model-port-hub-S2')} === null") and guesses() == [])
    page.set_value("model-sensor-port-1", "E", kind="HTMLSelectElement", event="change")
    press(T("model-apply"))
    stored = page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0]")
    check("Use these numbers saves the hub's ports",
          stored["drive"]["left"] == "B" and stored["drive"]["right"] == "A" and stored["motors"][0]["port"] == "D"
          and [s["port"] for s in stored["sensors"]] == ["F", "E"], [stored["drive"], stored["motors"], stored["sensors"]])

    # --- A wheel unplugged: 20 seconds, It is not plugged in, Pick by hand --------------------------------
    open_dialog(ports={"B": None})
    start_panel()
    connect()
    until_phase("sees")
    step_go()
    check("one large motor: the left wheel's step watches A only", step_tag() == "L" and page.eval(f"{T('hub-ports-readout-B')} === null"))
    check("nothing in 20 seconds: Try again, It is not plugged in, Pick by hand",
          wait_for(f"!!{T('hub-ports-timeout')}", 25) and page.eval(f"!!{T('hub-ports-try-again')} && !!{T('hub-ports-not-plugged')} && !!{T('hub-ports-pick')}"))
    shot_panel("timeout-en-1280.png")
    press(T("hub-ports-try-again"))
    check("Try again watches again", wait_for(f"{T('hub-ports-timeout')} === null", 3) and phase() == "step")
    wait_for(f"!!{T('hub-ports-timeout')}", 25)
    press(T("hub-ports-not-plugged"))
    check("It is not plugged in: the next step is the colour sensor's", wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'"))
    press(T("hub-ports-pick"))
    check("Pick by hand closes the panel", wait_for(f"{T('hub-ports')} === null"))
    picked = [value(t) for t in ("model-port-left", "model-port-right", "model-motor-port-0")]
    check("…and keeps what was found: the right wheel A, Motor 1 D; the left wheel as it was",
          picked == ["A", "A", "D"], picked)
    check("…saying the rest is picked by hand", "pick the rest by hand" in (text("model-hub-note") or ""))
    check("the right wheel is marked from the hub, the left one not",
          text("model-port-hub-R") is not None and text("model-port-hub-L") is None)

    # --- The parking robot without its distance sensor -------------------------------------------------
    open_dialog(PARKING)
    start_panel()
    connect()
    check("the parking robot: the distance sensor is not on the hub", until_phase("sees") and "not on the hub" in (text("hub-ports-missing-S3") or ""), text("hub-ports-sees"))
    claw_steps()
    s3 = row("S3")
    check("its row: not plugged in, plug it into C (empty now)", s3 and s3[1] == "missing" and s3[0] == "C" and "Plug it into C" in s3[2], s3)
    shot_panel("missing-en-1280.png")
    press(T("hub-ports-use"))
    wait_for(f"{T('hub-ports')} === null")
    check("Use these ports: the distance sensor on C, marked amber",
          value("model-sensor-port-2") == "C" and page.eval(f"{T('model-port-hub-S3')}.closest('li').classList.contains('hub-warn')"))

    # --- A distance sensor the model does not have ----------------------------------------------------
    open_dialog(ports={"C": {"id": 62, "v": None}})
    start_panel()
    connect()
    check("an extra distance sensor on C: not in the model", until_phase("sees") and "not in the model" in (page.eval(f"{T('hub-ports-port-C')}?.textContent") or ""))
    claw_steps()
    check("…listed under Also plugged in, not added to the robot",
          "The model has none" in (text("hub-ports-also-C") or "") and "It is not added to the robot" in (text("hub-ports-also-C") or ""), text("hub-ports-also-C"))
    shot_panel("extra-en-1280.png")
    press(T("hub-ports-use"))
    wait_for(f"{T('hub-ports')} === null")
    check("…and the robot keeps its two sensors", page.eval(f"!{T('model-sensor-port-2')}"))

    # --- A medium motor on the right wheel ---------------------------------------------------------------
    open_dialog(ports={"A": {"id": 48, "v": 120}})
    start_panel()
    connect()
    until_phase("sees")
    step_go()
    turn("B", 90)
    until_phase("found")
    press(T("hub-ports-next"))
    check("a medium motor on a wheel: the right wheel gets a step of its own", wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'R'"))
    page.wait(0.4)
    turn("A", 90)
    check("…and is found", until_phase("found") and "So Motor 1 is on port D" in (text("hub-ports-found") or ""), text("hub-ports-found"))
    press(T("hub-ports-next"))
    wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'")
    page.wait(0.4)
    cover("F")
    until_phase("found")
    press(T("hub-ports-next"))
    until_phase("result")
    r = row("R")
    check("its row says the sizes differ", r and r[0] == "A" and "The hub has a medium motor here; the model has a large motor" in r[2], r)
    check("one wheel only: no speeds to choose", page.eval(f"{T('hub-ports-use-size')} === null"))
    shot_panel("medium-en-1280.png")

    # Both drive motors medium: the speeds' choice, never by itself. The robot has medium drive
    # motors and the model large ones, so What changes starts with the drive motors' row.
    open_dialog(ports={"A": {"id": 48, "v": 120}, "B": {"id": 48, "v": 300}})
    check("What changes names the model's large drive motors",
          "SPIKE large motor" in (page.eval(f"{T('model-changes')}?.textContent") or ""), page.eval(f"{T('model-changes')}?.textContent"))
    start_panel()
    connect()
    until_phase("sees")
    step_go()
    turn("B", 90)
    until_phase("found")
    press(T("hub-ports-next"))
    wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'R'")
    page.wait(0.4)
    turn("A", 90)
    until_phase("found")
    press(T("hub-ports-next"))
    wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'")
    page.wait(0.4)
    cover("F")
    until_phase("found")
    press(T("hub-ports-next"))
    until_phase("result")
    check("both drive motors medium: Use SPIKE medium motors for the speeds is offered, unticked",
          page.eval(f"!!{T('hub-ports-use-size')} && !{T('hub-ports-use-size')}.checked")
          and "Use SPIKE medium motors for the speeds" in (text("hub-ports") or ""))
    press(T("hub-ports-use-size"))
    press(T("hub-ports-use"))
    wait_for(f"{T('hub-ports')} === null")
    check("…and once chosen, the drive motors stay medium: said beside the wheels, gone from What changes",
          wait_for(f"!!{T('model-drive-motor-left')}", 3) and "SPIKE medium motor" in (text("model-drive-motor-left") or "")
          and "SPIKE large motor" not in (page.eval(f"{T('model-changes')}?.textContent") or ""),
          page.eval(f"{T('model-changes')}?.textContent"))

    # --- A touch sensor where the right colour sensor should be ----------------------------------------
    open_dialog(ports={"E": {"id": 63, "v": 0}})
    start_panel()
    connect()
    until_phase("sees")
    check("a touch sensor on E: not in the model", "touch sensor" in (page.eval(f"{T('hub-ports-port-E')}?.textContent") or "")
          and "not in the model" in (page.eval(f"{T('hub-ports-port-E')}?.textContent") or ""))
    step_go()
    turn("B", 90)
    until_phase("found")
    press(T("hub-ports-next"))
    check("after the wheels, the colour sensors' step watches F only",
          wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'") and page.eval(f"{T('hub-ports-readout-E')} === null"))
    page.wait(0.4)
    cover("F")
    until_phase("found")
    check("…and says the right colour sensor is not on the hub", "So the right colour sensor is not on the hub" in (text("hub-ports-found") or ""), text("hub-ports-found"))
    press(T("hub-ports-next"))
    until_phase("result")
    s2 = row("S2")
    check("said as both: the right colour sensor not plugged in, the touch sensor also plugged in",
          s2 and s2[1] == "missing" and "touch sensor" in (text("hub-ports-also-E") or ""), [s2, text("hub-ports-also-E")])
    shot_panel("touch-en-1280.png")

    # --- The robot's program first -------------------------------------------------------------------
    open_dialog()
    hub("h.programRunning = true")
    start_panel()
    connect()
    check("a program running on the hub: the panel waits and says so", wait_for(f"!!{T('hub-ports-busy')}"),
          text("hub-ports"))
    check("…and the reader is not started", hub("return h.replStarts === 0"))
    shot_panel("program-running-en-1280.png")
    hub("h.pressCentre()")  # the hub's button stops the program
    check("the program stopped on the hub: the ports are read", until_phase("sees", 10))
    step_go()
    hub("h.pressCentre()")  # the button stops the reader…
    check("the hub's button stops the reading: the panel says so", wait_for(f"!!{T('hub-ports-stopped')}", 5), text("hub-ports"))
    hub("h.pressCentre()")  # …and starts the program
    check("…then the program runs: the panel waits", wait_for(f"!!{T('hub-ports-busy')}", 5))
    hub("h.turn('A', 300); h.turn('B', 300)")  # the program drives the wheels
    page.wait(0.5)
    hub("h.pressCentre()")  # the program ends
    check("the program ended: the ports are read again, the step goes on", wait_for(f"{T('hub-ports-busy')} === null && {T('hub-ports-stopped')} === null", 8)
          and wait_for("window.__fakeHub.reading", 8) and phase() == "step")
    page.wait(0.6)
    check("…what the program turned does not count", phase() == "step")
    turn("B", 90)
    check("…and the left wheel is found", until_phase("found"))
    check("the page never stopped the robot's program", hub("return h.programStops === 0"))

    # --- A lost link -----------------------------------------------------------------------------------
    press(T("hub-ports-next"))
    wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'")
    hub("h.drop()")
    check("a lost link: the panel says so and offers Connect hub", wait_for(f"!!{T('hub-ports-lost')}", 5)
          and page.eval(f"!!{T('hub-ports')}.querySelector('.button-connect')"))
    shot_panel("lost-en-1280.png")
    connect()
    check("connected again, the same devices: the answers are kept, the step goes on",
          wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'", 10) and "your answers are kept" in (text("hub-ports-note") or ""), text("hub-ports"))
    hub("h.drop()")
    wait_for(f"!!{T('hub-ports-lost')}", 5)
    hub("h.ports.C = { id: 62, v: null }")
    connect()
    check("connected again with a cable moved: the steps start again",
          until_phase("sees", 10) and "start again" in (text("hub-ports-note") or ""), text("hub-ports-note"))
    press(f"{T('hub-ports')}.querySelector('.button-row .button:not(.button-primary)')")
    check("Cancel closes the panel and lets the hub go", wait_for(f"{T('hub-ports')} === null") and wait_for("!window.__fakeHub.reading", 5))

    # --- Thai, and a phone's width ---------------------------------------------------------------------------
    for width, height, locale in ((1280, 900, "th"), (390, 844, "en"), (390, 844, "th")):
        where = f"{locale} {width} px"
        check(f"{where}: the dialog reads the model", open_dialog(width=width, height=height, locale=locale))
        if locale == "th":
            check(f"{where}: the button in Thai", text("model-hub-ports") == "ให้ฮับบอกพอร์ต…", text("model-hub-ports"))
        page.eval(f"{T('model-hub-ports')}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        page.shot().save(os.path.join(SHOTS, f"dialog-{locale}-{width}.png"))
        start_panel()
        connect()
        until_phase("sees")
        if locale == "th":
            check(f"{where}: what the hub sees, in Thai", "ฮับเห็นอะไรบ้าง" in (text("hub-ports") or "") and "มอเตอร์ใหญ่" in (text("hub-ports-port-A") or ""))
        no_sideways(f"{where}, what the hub sees")
        shot_panel(f"sees-{locale}-{width}.png")
        step_go()
        if locale == "th":
            check(f"{where}: the step in Thai", "ล้อซ้าย อยู่ที่พอร์ตไหน?" in (text("hub-ports-step") or "") and "หมุนล้อซ้ายด้วยมือ" in (text("hub-ports-step") or ""),
                  text("hub-ports-step"))
        no_sideways(f"{where}, the step")
        shot_panel(f"step-wheel-{locale}-{width}.png")
        turn("B", 90)
        until_phase("found")
        shot_panel(f"found-{locale}-{width}.png")
        press(T("hub-ports-next"))
        wait_for(f"{T('hub-ports-step')}?.dataset.tag === 'S1'")
        page.wait(0.4)
        shot_panel(f"step-colour-{locale}-{width}.png")
        cover("F")
        until_phase("found")
        press(T("hub-ports-next"))
        check(f"{where}: the result", until_phase("result"))
        if locale == "th":
            check(f"{where}: the result in Thai", "พอร์ตที่ฮับบอก" in (text("hub-ports") or "") and "เดิม A" in (text("hub-ports-row-L") or ""), text("hub-ports-row-L"))
        no_sideways(f"{where}, the result")
        inside = page.eval(f"""[...{T('hub-ports')}.querySelectorAll('button')].every(b => {{ const r = b.getBoundingClientRect();
          return r.width > 0 && r.left >= 0 && r.right <= window.innerWidth; }})""")
        check(f"{where}: the panel's buttons fit the width", inside)
        shot_panel(f"result-{locale}-{width}.png")
        press(T("hub-ports-use"))
        wait_for(f"{T('hub-ports')} === null")
        page.eval(f"{T('model-port-hub-L')}?.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        page.shot().save(os.path.join(SHOTS, f"filled-{locale}-{width}.png"))
        if locale == "th":
            check(f"{where}: the marks in Thai", "จากฮับ · เดิม A" in (text("model-port-hub-L") or ""), text("model-port-hub-L"))

    # --- USB -------------------------------------------------------------------------------------------
    usb = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE_USB})["identifier"]
    open_dialog()
    start_panel()
    check("with a USB cable possible, the panel offers USB beside Connect hub",
          page.eval(f"!!{T('hub-ports')}.querySelector('[data-testid=connect-usb]')"))
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": usb})
    print(f"screenshots in {SHOTS}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9379"))
    profile = tempfile.mkdtemp(prefix="robots-hub-ports-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run(page)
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
