#!/usr/bin/env python3
"""End-to-end check of measuring your own robot on the Robots page, in headless Chromium, in English
and in Thai, on a computer and on a phone:
- each section shows the robot with an arrow for every box, numbered as the boxes are;
- the box gone into has its arrow lit up, and only that one; a sensor's row shows that sensor;
- a tap selects the number that is there, so typing puts the new one in its place;
- a number on its way ("1", "12") is not called wrong until the typing stops;
- choosing the other wheel's port swaps the two, and a new motor starts with nothing wrong;
- the empty page goes straight to a robot from a LEGO model, where Use these numbers is in view all
  the way down the window.

Usage: robots_measure.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="robots-measure-shots-")
ROBOT = {"id": "r-1", "name": "Blue", "notes": "",
         "body": {"widthMm": 160, "lengthMm": 200, "heightMm": 120, "axleFromBackMm": 70},
         "wheels": {"diameterMm": 56, "widthMm": 14, "trackMm": 112},
         "drive": {"left": "A", "right": "B", "mirrored": "left", "motor": "spike-medium"}, "motors": [],
         "sensors": [{"type": "color", "port": "D", "xMm": 100, "yMm": 24, "facing": "down"},
                     {"type": "color", "port": "C", "xMm": 100, "yMm": -24, "facing": "down"}],
         "speed": {"mode": "auto"}, "massG": None, "drift": {"perMetreMm": None, "per90Deg": None}, "model": None}
BOXES = {"body": {"robot-width": "1", "robot-length": "2", "robot-height": "3", "robot-axle": "4"},
         "wheels": {"robot-wheel": "1", "robot-wheel-width": "2", "robot-track": "3"}}
results = []
T = dp.by_testid


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def lit(page):
    """The numbers of the arrows lit up, by section."""
    return page.eval("Object.fromEntries([...document.querySelectorAll('.measure-pictures')].map(p => [p.dataset.testid,"
                     " [...p.querySelectorAll('.measure-arrow[data-active] text')].map(t => t.textContent.trim())])"
                     ".filter(([, on]) => on.length))")


def key(page, text):
    for each in text:
        page.send("Input.dispatchKeyEvent", {"type": "keyDown", "text": each, "key": each})
        page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": each})


def tap(page, element):
    """A click in the middle of the window, where a person scrolls the box to first."""
    page.eval(f"{element}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.15)
    page.click(element)


# The choices of the robot's lists that are wider than the list's box: the arrow takes 20 px of it.
CUT = """[...document.querySelectorAll('.robot-fields select')].filter(s => s.offsetParent).flatMap(s => {
  const css = getComputedStyle(s), ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const room = s.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 20;
  return [...s.options].map(o => [o.text, Math.round(ctx.measureText(o.text).width - room)]).filter(([, over]) => over > 0);
})"""


def kept(page):
    return page.eval("JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0]")


def run(page, locale, width, height):
    name = f"{locale} {width}"
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(ROBOT, open_id='r-1')})")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-width')}")
    page.wait(0.8)

    for section, boxes in BOXES.items():
        marks = page.eval(f"[...{T('measure-' + section)}.querySelectorAll('.measure-arrow text')].map(t => t.textContent.trim()).sort()")
        check(f"{name}: {section}: an arrow for every box", marks == sorted(boxes.values()), marks)
        for box, mark in boxes.items():
            tap(page, T(box))
            page.wait(0.15)
            beside = page.eval(f"{T(box)}.closest('.robot-number').querySelector('.measure-mark')?.textContent")
            check(f"{name}: {box} is number {mark}, and its arrow alone is lit",
                  beside == mark and lit(page) == {f"measure-{section}": [mark]}, f"{beside} {lit(page)}")
            if box in ("robot-axle", "robot-track"):
                page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-{box}.png"))
    sideways = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(f"{name}: nothing runs off the side", sideways <= 0, sideways)
    cut = page.eval(CUT)
    check(f"{name}: every choice in a box fits in it", cut == [], cut)

    # One tap, then type: the old number goes. On the way, "1" and "12" are too small.
    tap(page, T("robot-width"))
    problem = f"{T('robot-width')}.closest('.robot-number').querySelector('.field-problem')?.textContent ?? ''"
    key(page, "1")
    page.wait(0.2)
    first = page.eval(problem)
    key(page, "26")
    page.wait(0.4)
    check(f"{name}: a tap and 126 make it 126", kept(page)["body"]["widthMm"] == 126, kept(page)["body"])
    check(f"{name}: and the first digit is not called wrong", first == "", first)
    tap(page, T("robot-width"))
    key(page, "3")
    page.wait(1.6)
    check(f"{name}: a number that stays too small is", page.eval(problem) != "", page.eval(problem))
    page.eval(f"{T('robot-width')}.select()")
    key(page, "126")
    page.wait(0.3)

    # The second sensor's row shows the second sensor.
    row = "document.querySelectorAll('[data-testid=robot-sensor-row]')[1].querySelectorAll('input[type=number]')[1]"
    tap(page, row)
    page.wait(0.2)
    shown = page.eval(f"[...{T('measure-sensors')}.querySelectorAll('.robot-sensor')].filter(s => !s.getAttribute('opacity')).map(s => s.textContent.trim())")
    check(f"{name}: a sensor's row shows where that sensor is", shown == ["C"] and lit(page) == {"measure-sensors": ["2"]},
          f"{shown} {lit(page)}")
    page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-sensors.png"))

    # The other wheel's port: the two change places.
    page.eval(f"""(() => {{ const e = {T('robot-left-port')};
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'B');
        e.dispatchEvent(new Event('change', {{bubbles: true}})); }})()""")
    page.wait(0.3)
    drive = kept(page)["drive"]
    check(f"{name}: choosing the right wheel's port for the left swaps the two",
          (drive["left"], drive["right"]) == ("B", "A") and not page.eval(f"!!{T('robot-problems')}"), drive)
    page.eval(f"{T('robot-add-motor')}.click()")
    page.wait(0.3)
    motors = kept(page)["motors"]
    check(f"{name}: a new motor starts with a name, and nothing is wrong",
          len(motors) == 1 and motors[0]["name"].strip() and not page.eval(f"!!{T('robot-problems')}"), motors)
    # One tap, then type: the name that was there goes, as a number does.
    tap(page, "document.querySelector('.robot-row input.field-input[maxlength=\"40\"]')")
    key(page, "claw")
    tap(page, T("robot-name"))
    key(page, "Red")
    page.wait(0.3)
    names = [kept(page)["motors"][0]["name"], kept(page)["name"]]
    check(f"{name}: a tap and a new name replace the old one", names == ["claw", "Red"], names)


def from_model(page, locale, width, height):
    """The empty page's way in from a LEGO model, and the window's foot in view all the way down."""
    name = f"{locale} {width}, from a LEGO model"
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-from-model')}")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-empty.png"))
    page.click(T("robot-from-model"))
    page.until(f"!!{T('model-dialog')}")
    page.eval(f"""(async () => {{
        const text = await (await fetch('/vendor/learn/claw-bot.ldr')).text();
        const files = new DataTransfer(); files.items.add(new File([text], 'claw-bot.ldr'));
        const input = {T('model-dialog')}.querySelector('input[type=file]');
        input.files = files.files; input.dispatchEvent(new Event('change', {{bubbles: true}})); return true; }})()""")
    page.until(f"!!{T('model-apply')}", timeout=60)
    page.wait(1)
    seen = f"(() => {{ const b = {T('model-apply')}.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === {T('model-apply')}; }})()"
    at_top = page.eval(seen)
    page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-model.png"))
    page.eval(f"(() => {{ const d = {T('model-dialog')}; d.scrollTop = d.scrollHeight; }})()")
    page.wait(0.4)
    check(f"{name}: Use these numbers is in view at the top and at the bottom", at_top and page.eval(seen), at_top)
    page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-model-end.png"))
    # Two things on one port, from the top of the window: the reason is over the grey button, in view.
    right = page.eval(f"{T('model-port-right')}.value")
    left = page.eval(f"{T('model-port-left')}.value")
    page.eval(f"{T('model-port-right')}.scrollIntoView({{block: 'center'}})")
    page.set_value("model-port-right", left, kind="HTMLSelectElement", event="change")
    why = page.eval(f"(() => {{ const e = {T('model-problems')}; if (!e) return null; const b = e.getBoundingClientRect(), a = {T('model-apply')}; return [e.innerText, b.top >= 0 && b.bottom <= innerHeight && e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)), a.disabled, a.getBoundingClientRect().top - b.bottom]; }})()")
    check(f"{name}: one port twice: why, over the grey button, in view", why and why[1] and why[2] and 0 <= why[3] < 30, why)
    page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-model-twice.png"))
    page.set_value("model-port-right", right, kind="HTMLSelectElement", event="change")
    check(f"{name}: and it goes with the mistake", page.eval(f"!{T('model-problems')} && !{T('model-apply')}.disabled"))
    page.click(T("model-apply"))
    page.wait(0.6)
    robot = kept(page)
    check(f"{name}: and it gives the robot the model's numbers",
          robot["model"] is not None and abs(robot["wheels"]["diameterMm"] - 56) < 1, robot["wheels"])
    ports = [robot["drive"]["left"], robot["drive"]["right"], robot["motors"][0]["port"],
             next(each["port"] for each in robot["sensors"] if each["yMm"] > 0),
             next(each["port"] for each in robot["sensors"] if each["yMm"] < 0)]
    check(f"{name}: MatPilot's own claw robot comes with the course's ports", ports == ["B", "A", "E", "D", "C"], ports)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9383"))
    profile = tempfile.mkdtemp(prefix="robots-measure-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for locale, width, height in (("en", 1280, 800), ("th", 1280, 800), ("en", 390, 844), ("th", 360, 740)):
            run(page, locale, width, height)
        for locale, width, height in (("en", 1280, 800), ("th", 390, 844)):
            from_model(page, locale, width, height)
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
