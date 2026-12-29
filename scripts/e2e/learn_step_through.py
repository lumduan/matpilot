#!/usr/bin/env python3
"""End-to-end check of Step by step on a Learn level (ADR 0028, steps 18c to 18e), on the built
site, in headless Chromium:

- after a run, Step by step goes through the run one block at a time: Next plays the robot to the
  next block, Back goes back, the slider, ← and →, Play to the end and how the run ended, Done;
- the step's block glows, its Python line is marked, a block that ran more than once shows "×2",
  and the values card shows the robot and what changed;
- tapping a block goes to the next time it runs;
- in "at the same time", both places' blocks glow, and the timeline marks each place's blocks on
  its bar;
- Pause during the playback opens Step by step where the robot is;
- in a level with two robots Next goes through both robots' steps on their one clock: it says whose
  block it is and what the other robot is doing, the blocks and values are the chosen robot's, and
  going over to the other robot stays at the same moment, in English and in Thai;
- a variable is shown by the name the child gave it, in Thai or with a space, not by Python's;
- the blocks are locked while stepping, and the result comes back after Done.

Usage: learn_step_through.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="step-through-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def chain(blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return chained


def workspace(blocks, variables=()):
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chain(blocks)}} if blocks else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]},
            **({"variables": [{"name": name, "id": f"v-{name}"} for name in variables]} if variables else {})}


def set_to(name, value, ident):
    return {"type": "variables_set", "id": ident, "fields": {"VAR": {"id": f"v-{name}"}}, "inputs": {"VALUE": num(value)}}


def move(mm, ident):
    return {"type": "mp_move", "id": ident, "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees, ident):
    return {"type": "mp_move_turn", "id": ident, "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


def repeat(times, body, ident):
    return {"type": "controls_repeat_ext", "id": ident, "inputs": {"TIMES": num(times), "DO": {"block": chain(body)}}}


def wait(seconds, ident):
    return {"type": "mp_wait_seconds", "id": ident, "inputs": {"SECONDS": num(seconds)}}


def light(ident):
    return {"type": "mp_light_button", "id": ident, "fields": {"COLOR": "GREEN"}}


def at_once(places, ident):
    inputs = {f"DO{i}": {"block": chain(blocks)} for i, blocks in enumerate(places)}
    return {"type": "mp_at_once", "id": ident, "fields": {"MODE": "ALL"}, "extraState": {"parts": len(places)}, "inputs": inputs}


def send(word, ident):
    return {"type": "mp_message_send", "id": ident, "inputs": {"MESSAGE": {"shadow": {"type": "text", "fields": {"TEXT": word}}}}}


def wait_for(word, ident):
    return {**send(word, ident), "type": "mp_message_wait"}


def open_level(page, level, program, partner=None, locale="en"):
    """A level with `program` in it, and robot B's in a level with two robots."""
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    kept = {"passed": False, "stars": 0, "blocks": None}
    levels = {level: {**kept, "program": program}}
    if partner:
        levels[f"{level}:b"] = {**kept, "program": partner}
    store = {"levels": levels}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def run_to_end(page):
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    page.wait(0.8)


def step_text(page):
    return page.eval(f"{T('learn-step-count')}?.textContent ?? ''")


def glowing(page, kind="mp-step-now"):
    return page.eval(f"[...document.querySelectorAll('[data-testid=learn-workspace] g.{kind}')].map(g => g.getAttribute('data-id'))")


def enter(page):
    page.click(T("learn-step-by-step"))
    page.until(f"!!{T('learn-stepbar')}", timeout=120)
    page.wait(0.5)


def run(page):
    # --- A loop: 1-?, any level; the program is ours ---------------------------------------
    program = workspace([repeat(2, [move(120, "m1"), turn(90, "t1")], "r1"), move(50, "m2")])
    open_level(page, "loops-2", program)
    run_to_end(page)
    check("Step by step is offered after a run", page.eval(f"!!{T('learn-step-by-step')}"))
    enter(page)
    total = int(step_text(page).split(" of ")[1].split(" ")[0])
    # The hat, the loop each round, move and turn each round, the last move, and the run's end.
    check("the steps are each block each time it ran, and the end", total >= 9, step_text(page))
    check("step 1 is the first block, glowing", step_text(page).startswith("Step 1 of") and len(glowing(page)) == 1)
    check("the step bar takes the place of Run and the other buttons", page.eval(f"{T('learn-run')} === null || {T('learn-run')}.offsetParent === null"))
    check("the result is hidden while stepping", not page.eval(f"!!{T('learn-result')}"))
    first_values = page.eval(f"{T('learn-step-values')}.textContent")
    check("the values card shows the time and the robot", "Time" in first_values and "Robot" in first_values, first_values)

    # Next until the first move, and check the robot moved by the next step.
    for _ in range(10):
        if "m1" in glowing(page):
            break
        page.click(T("learn-step-next"))
        page.wait(0.6)
    check("Next reaches the first move block", "m1" in glowing(page), glowing(page))
    at_move = page.eval(f"{T('learn-step-values')}.textContent")
    page.click(T("learn-step-next"))
    page.wait(2.0)
    check("Next plays the robot to the next block", page.eval(f"{T('learn-step-values')}.textContent") != at_move)
    page.click(dp.by_text(".learn-step-buttons button", "Python"))
    page.wait(0.5)
    check("with the Python view open, the step's line is marked", page.eval("!!document.querySelector('[data-testid=learn-python-view] .code-mark')"))
    page.wait(0.8)  # it slides there
    side = page.eval("document.querySelector('[data-testid=learn-python-view] .code-view').scrollLeft")
    check("and seen from its beginning, not under the line numbers", side == 0, side)

    # Tap the move block: the next time it runs is the second round.
    before = step_text(page)
    # The block's left end: with the Python view open, the panel may cover the rest of it.
    box = page.rect("document.querySelector('[data-testid=learn-workspace] g[data-id=\"m1\"] > .blocklyPath')")
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": box[0] + 14, "y": box[1] + 14, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    page.wait(0.8)
    after = step_text(page)
    check("tapping a block goes to the next time it runs", after != before and "m1" in glowing(page), f"{before} → {after}")
    check("a block that ran twice shows ×2", page.eval("[...document.querySelectorAll('[data-testid=learn-workspace] g.mp-step-count text')].some(t => t.textContent === '×2')"))
    page.click(T("learn-step-back"))
    page.wait(0.6)
    check("Back goes back a step", step_text(page) != after)
    page.eval("document.body.focus()")
    page.send("Input.dispatchKeyEvent", {"type": "rawKeyDown", "key": "ArrowRight", "code": "ArrowRight", "windowsVirtualKeyCode": 39})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "ArrowRight", "code": "ArrowRight", "windowsVirtualKeyCode": 39})
    page.wait(0.8)
    check("→ steps forward", step_text(page) == after, f"{step_text(page)} vs {after}")
    page.click(T("learn-step-end"))
    page.wait(0.8)
    check("Play to the end reaches the run's end, after the last block, and says how the run ended",
          step_text(page).startswith(f"Step {total} of") and "The program ended." in page.eval(f"{T('learn-step-ending')}?.textContent ?? ''")
          and not glowing(page),
          step_text(page))
    page.click(T("learn-step-done"))
    page.wait(0.8)
    check("Done goes back: the result shows again and nothing glows",
          page.eval(f"!!{T('learn-result')}") and not glowing(page) and not page.eval(f"!!{T('learn-stepbar')}"))

    # --- At the same time: both places glow --------------------------------------------------
    program = workspace([at_once([[move(250, "p1")], [wait(0.3, "w2"), light("l2")]], "tasks")])
    open_level(page, "together-1", program)
    run_to_end(page)
    enter(page)
    both = False
    for _ in range(12):
        now, other = glowing(page), glowing(page, "mp-step-other")
        if now and other:
            both = True
            break
        page.click(T("learn-step-next"))
        page.wait(0.8)
    check("in at the same time, the other place's block glows too", both, f"{glowing(page)} / {glowing(page, 'mp-step-other')}")
    check("the step says what else is running", "also running" in page.eval(f"{T('learn-step-words')}.textContent"))
    # 18e: each block that started in a place is a mark on that place's bar of the timeline.
    marks = page.eval(f"""(() => {{ const t = {T('run-timeline')}; if (!t) return null;
      return {{ steps: t.dataset.steps, rows: [...t.querySelectorAll('.run-timeline-row')].map(r => r.querySelectorAll('.run-timeline-tick').length) }}; }})()""")
    check("step by step, the timeline marks each place's blocks on its bar",
          bool(marks) and marks["steps"] == "true" and len(marks["rows"]) == 2 and all(n >= 1 for n in marks["rows"]), json.dumps(marks))
    page.click(T("learn-step-done"))
    page.wait(0.5)
    check("after Done, the timeline has no marks", page.eval(f"{T('run-timeline')}?.querySelectorAll('.run-timeline-tick').length") == 0)
    page.wait(0.5)

    # --- Values by the child's own names ---------------------------------------------------------
    program = workspace([set_to("ระยะ", 12, "s1"), set_to("my speed", 34, "s2"), move(60, "m1")], ("ระยะ", "my speed"))
    open_level(page, "loops-2", program)
    run_to_end(page)
    enter(page)
    page.click(T("learn-step-end"))
    page.wait(0.8)
    values = page.eval(f"{T('learn-step-values')}.textContent")
    check("the values are named as the child named them: ระยะ and my speed",
          "ระยะ" in values and "12" in values and "my speed" in values and "34" in values, values)
    check("and not as Python writes them", "_E0_" not in values and "my_speed" not in values, values)
    page.shot().save(os.path.join(SHOTS, "step-names.png"))
    page.click(T("learn-step-done"))
    page.wait(0.5)

    # --- Pause during the playback ---------------------------------------------------------------
    program = workspace([move(400, "a"), move(400, "b"), move(400, "c")])
    open_level(page, "moves-3", program)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-pause')}", timeout=180)
    page.wait(1.6)
    page.click(T("learn-pause"))
    page.until(f"!!{T('learn-stepbar')}", timeout=120)
    page.wait(0.5)
    check("Pause opens Step by step where the robot is, not at the start", not step_text(page).startswith("Step 1 of"), step_text(page))
    page.click(T("learn-step-done"))


def two_robots(page, locale):
    """15-2: robot A drives and sends "go"; robot B waits for it, then drives."""
    en = locale == "en"
    name = f"two robots, {locale}"
    a = lambda text: f"Robot A: {text}" if en else f"หุ่น A: {text}"
    b = lambda text: f"Robot B: {text}" if en else f"หุ่น B: {text}"
    # The same id in both programs: a tap or a glow must keep to the robot shown.
    open_level(page, "team-2", workspace([move(320, "drive"), send("go", "tell")]),
               workspace([wait_for("go", "hear"), move(300, "drive")]), locale)
    run_to_end(page)
    enter(page)
    words = lambda: page.eval(f"{T('learn-step-words')}.textContent")
    values = lambda: page.eval(f"{T('learn-step-values')}.textContent")
    dot = lambda: page.eval("[...document.querySelectorAll('.learn-team-switch [data-now]')].map((e) => e.dataset.testid)")
    total = int(page.eval(f"{T('learn-step-slider')}.max")) + 1
    # Each robot's hat and two blocks, and the run's end.
    check(f"{name}: the steps are both robots' and the end", total == 7, total)
    said, dots, glows, at = [words()], [dot()], [glowing(page)], {}
    for n in range(1, total):
        page.click(T("learn-step-next"))
        page.until(f"{T('learn-step-slider')}.value === '{n}'", timeout=10)
        page.wait(0.4)
        said.append(words())
        dots.append(dot())
        glows.append(glowing(page))
        for key, start in (("a-drives", a("move forward for 320")), ("b-waits", b("wait until message")), ("b-drives", b("move forward for 300"))):
            if said[-1].startswith(start):
                at[key] = n
                page.wait(1.2)
                page.shot().save(os.path.join(SHOTS, f"{locale}-{key}.png"))
    check(f"{name}: every step was found", set(at) == {"a-drives", "b-waits", "b-drives"}, said)
    check(f"{name}: each step says whose block it is", all(line.startswith((a(""), b(""))) for line in said[:-1]), said)
    first = lambda start: next(i for i, line in enumerate(said) if line.startswith(start))
    check(f"{name}: robot B drives only after robot A has sent", first(b("move")) > first(a("send")), said)
    owners = [["learn-robot-A" if line.startswith(a("")) else "learn-robot-B"] for line in said[:-1]]
    check(f"{name}: a dot is on the robot whose step it is", dots == [*owners, []], (said, dots))
    check(f"{name}: a step says what the other robot is doing then",
          a("move forward for 320") in said[at["b-waits"]] or b("wait until message") in said[at["a-drives"]], said)
    check(f"{name}: robot A's blocks are shown: a step of robot B's glows none of them as its own",
          glows[at["b-drives"]] == [] and glows[at["a-drives"]] == ["drive"], glows)
    ending = page.eval(f"{T('learn-step-ending')}.textContent")
    check(f"{name}: at the end it says how each program ended", ending.count(a("")) == 1 and ending.count(b("")) == 1, ending)

    # Over to robot B, at the same moment: its blocks, its glow, its values.
    slide = "Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set"
    page.eval(f"(() => {{ const s = {T('learn-step-slider')}; {slide}.call(s, {at['b-drives']}); s.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
    page.wait(0.6)
    before, count = values(), step_text(page)
    page.click(T("learn-robot-B"))
    page.wait(1.2)
    check(f"{name}: going over to robot B stays at the same step", step_text(page) == count and words().startswith(b("move forward for 300")),
          (step_text(page), count, words()))
    check(f"{name}: its own block glows, and its values are shown", glowing(page) == ["drive"] and values() != before
          and ("Robot B" if en else "หุ่น B") in values(), (glowing(page), values()))
    page.shot().save(os.path.join(SHOTS, f"{locale}-robot-b.png"))
    # A tap on robot B's first block goes to robot B's step, not to robot A's of the same place.
    box = page.rect("document.querySelector('[data-testid=learn-workspace] g[data-id=\"hear\"] > .blocklyPath')")
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": box[0] + 14, "y": box[1] + 14, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})
    page.wait(0.8)
    check(f"{name}: tapping robot B's block goes to its step", words().startswith(b("wait until message")) and glowing(page) == ["hear"],
          (words(), glowing(page)))
    page.click(T("learn-step-done"))
    page.wait(0.8)
    check(f"{name}: Done goes back to the result", page.eval(f"!!{T('learn-result')}") and not glowing(page))
    if not en:
        page.eval(f"{T('block-words')}.click()")
        page.wait(1.5)
        enter(page)
        for _ in range(at["b-waits"]):
            page.click(T("learn-step-next"))
            page.wait(0.4)
        thai = words()
        check(f"{name}: with the blocks in Thai, both robots' are said in Thai",
              a("") in thai and b("") in thai and "320" in thai and not re.search("wait|move|message", thai), thai)
        check(f"{name}: and the step's block glows", glowing(page) == ["hear"], glowing(page))
        page.shot().save(os.path.join(SHOTS, f"{locale}-thai-blocks.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9368"))
    profile = tempfile.mkdtemp(prefix="step-through-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run(page)
        for locale in ("en", "th"):
            two_robots(page, locale)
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
