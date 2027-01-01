#!/usr/bin/env python3
"""End-to-end check of a Learn level's run controls (review items U1 and U8 of 2026-12-14), on the
built site, in headless Chromium:

- nothing moves under the pointer when a run ends: at 1366x768, 1366x657, 1280x800, 1536x864,
  1920x1080 and 390x844, in English and in Thai, the element under a pointer left where Run was
  pressed is Run, as the run plays and after it, and no button of the level moved;
- Start over is not beside Run, and it can be taken back: its notice's Undo brings the blocks back;
  the saved copy keeps the child's program until the notice is answered (a reload brings it back)
  or the new blocks change, and Undo puts the saved copy back too; a double click on Start over
  loses nothing;
- a run being worked out can be stopped: Run says Running… and, after a second, Stop, which ends
  the simulation's worker at once and gives Run back (one robot, and a level with two robots); a
  double click on Run does not stop the run;
- a program stuck in an empty loop on a level with two versions of the mat is stopped once, at the
  first version, and the result says what to do;
- Run runs the blocks as they are on the screen: a number changed and Run pressed in the same moment,
  before the page has drawn anything, as on a device that draws slowly.

Usage: learn_run_controls.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="run-controls-shots-")
T = dp.by_testid
KEY = "matpilot.learn.progress.v1"
results = []

# Counts the page's Web Workers, made and ended: the simulation runs in one per run. While
# `__mpHold` is set, a worker's answer is kept from the page: to the page, the run goes on.
WORKERS = """(() => {
  const Original = window.Worker;
  window.__mpWorkers = { made: 0, ended: 0 };
  window.Worker = class extends Original {
    constructor(...args) { super(...args); window.__mpWorkers.made += 1; }
    terminate() { window.__mpWorkers.ended += 1; super.terminate(); }
    addEventListener(type, listener, ...more) {
      super.addEventListener(type, type === 'message' ? event => { if (!window.__mpHold) listener(event); } : listener, ...more);
    }
  };
})();"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def workspace(blocks):
    """A program: "when the program starts" with `blocks` under it, chained."""
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


# An empty "repeat forever": a program that never waits (the review's probe).
STUCK = workspace([{"type": "mp_forever", "id": "f1"}])
# Two robots' programs give the other robot a turn in every loop (src/lib/blocks/async-python.ts),
# so an empty loop does not keep the computer busy there: they drive to and fro until the level's
# time is up instead.
BACK = {**move(40), "fields": {"DIRECTION": "BACKWARD", "UNIT": "MM"}}
TO_AND_FRO = workspace([{"type": "mp_forever", "id": "f2",
                         "inputs": {"DO": {"block": {**move(40), "next": {"block": BACK}}}}}])


def set_programs(page, programs):
    levels = {level: {"passed": False, "stars": 0, "blocks": None, "program": program} for level, program in programs.items()}
    page.eval(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps({'levels': levels}))})")


def saved_types(page, level):
    """The block types of the program kept for the level, in order, or None when there is none."""
    return page.eval(
        f"(() => {{ const p = JSON.parse(localStorage.getItem('{KEY}') || '{{}}');"
        f" const prog = p.levels?.['{level}']?.program; if (!prog) return null;"
        " return [...JSON.stringify(prog).matchAll(/\"type\":\"([^\"]+)\"/g)].map(m => m[1]); })()"
    )


def shown_types(page):
    """How many blocks the level's workspace shows (not the flyout's, not the number shadows)."""
    return page.eval(
        "document.querySelectorAll('[data-testid=learn-workspace] svg.blocklySvg g.blocklyBlock:not(.blocklyShadow)').length"
    )


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def open_level(page, level):
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def centre_of(page, selector_js):
    box = page.rect(selector_js)
    return box[0] + box[2] / 2, box[1] + box[3] / 2


def click_at(page, x, y):
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})


def under(page, x, y):
    """The test id of the button (or else the element) under a point of the window."""
    return page.eval(
        f"(() => {{ const el = document.elementFromPoint({x}, {y}); if (!el) return null;"
        " const b = el.closest('button, a, input'); const t = b ?? el;"
        " return t.dataset?.testid || (t.tagName + '.' + (t.className?.baseVal ?? t.className)).slice(0, 60); })()"
    )


# Every button of the level's stage but the sign's ×, which comes over the 3D view after a run.
BUTTONS = ("Object.fromEntries([...document.querySelectorAll('.learn-stage button')]"
           ".filter(b => b.offsetParent !== null && b.dataset.testid !== 'learn-banner-close')"
           ".map(b => { const r = b.getBoundingClientRect();"
           " return [b.dataset.testid || b.innerText.trim(), [Math.round(r.x), Math.round(r.y), Math.round(r.width)]]; }))")

# Notes each change of Run's state (off or on, Stop or not, its words), in the page's own time.
RECORD = """(() => {
  const run = document.querySelector('[data-testid=learn-run]');
  const marks = [];
  const note = () => {
    const now = { t: performance.now(), disabled: run.disabled, stop: run.dataset.stop === 'true', text: run.innerText.trim() };
    const last = marks[marks.length - 1];
    if (!last || last.disabled !== now.disabled || last.stop !== now.stop || last.text !== now.text) marks.push(now);
  };
  note();
  new MutationObserver(note).observe(run, { attributes: true, subtree: true, childList: true, characterData: true });
  window.__mpMarks = marks;
})()"""


def done_playing(page):
    return page.eval(f"!!{T('learn-result')} && !!{T('learn-again')}")


def pointer_stays(page, width, height, label):
    """Run pressed with the mouse and left there: the element under it, as the run plays and after."""
    size(page, width, height)
    open_level(page, "moves-1")
    page.eval(f"{T('learn-run')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    before = page.eval(BUTTONS)
    x, y = centre_of(page, T("learn-run"))
    click_at(page, x, y)
    page.until(f"!!{T('learn-skip')} || !!{T('learn-result')}", timeout=120)
    playing = under(page, x, y)
    page.until(f"!!{T('learn-result')} && !!{T('learn-again')}", timeout=120)
    page.wait(0.6)
    after_run = under(page, x, y)
    after = page.eval(BUTTONS)
    page.shot().save(os.path.join(SHOTS, f"pointer-{label}-{width}x{height}.png"))
    check(f"{label} {width}x{height}: as the run plays, the pointer is still on Run", playing == "learn-run", playing)
    check(f"{label} {width}x{height}: after the run, the pointer is still on Run", after_run == "learn-run", after_run)
    # A pixel's difference is rounding (a phone's page scrolls by fractions of one).
    moved = [f"{key} {box}→{after[key]}" for key, box in before.items()
             if key in after and any(abs(a - b) > 1 for a, b in zip(after[key], box))]
    came = sorted(set(after) - set(before))
    went = sorted(set(before) - set(after))
    check(f"{label} {width}x{height}: no button of the level moved or came or went",
          not moved and not came and not went, f"moved {moved[:4]}, came {came}, went {went}")
    run_box = page.rect(T("learn-run"))
    over_box = page.rect(T("learn-start-over"))
    same_line = abs(run_box[1] - over_box[1]) < 4
    gap = over_box[0] - (run_box[0] + run_box[2])
    check(f"{label} {width}x{height}: Start over is not beside Run",
          page.eval(f"{T('learn-run')}.nextElementSibling !== {T('learn-start-over')}") and (not same_line or gap > 150),
          f"same line {same_line}, gap {gap:.0f}")


def start_over(page):
    level = "moves-1"
    program = workspace([move(300), turn(-90), move(200)])
    size(page, 1366, 768)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    set_programs(page, {level: program})
    open_level(page, level)
    mine = saved_types(page, level)
    blocks = shown_types(page)
    check("the child's program is open: four blocks", blocks == 4 and mine.count("mp_move") == 2, f"{blocks} {mine}")

    x, y = centre_of(page, T("learn-start-over"))
    click_at(page, x, y)
    page.until(f"{T('learn-change')}?.dataset.change === 'startOver'", timeout=10)
    page.wait(1.5)
    check("Start over shows the level's own blocks", shown_types(page) == 1, shown_types(page))
    check("Start over's notice offers Undo", page.eval(f"!!{T('learn-change-undo')}"))
    check("the pointer is still on Start over: the notice moved nothing", under(page, x, y) == "learn-start-over", under(page, x, y))
    check("the saved copy is still the child's program while the notice shows", saved_types(page, level) == mine, saved_types(page, level))
    page.shot().save(os.path.join(SHOTS, "start-over-notice-1366x768.png"))
    page.click(T("learn-change-undo"))
    page.wait(1.0)
    check("Undo brings the child's blocks back", shown_types(page) == 4, shown_types(page))
    check("after Undo the saved copy is the child's program", saved_types(page, level) == mine, saved_types(page, level))
    check("after Undo the notice is gone", not page.eval(f"!!{T('learn-change')}"))

    # A double click on Start over, then Undo: still the child's program.
    click_at(page, x, y)
    page.wait(0.15)
    click_at(page, x, y)
    page.wait(1.2)
    page.click(T("learn-change-undo"))
    page.wait(1.0)
    check("a double click on Start over, then Undo: the child's blocks are back", shown_types(page) == 4 and saved_types(page, level) == mine,
          f"{shown_types(page)} {saved_types(page, level)}")

    # Start over, then leave without answering the notice: the program is kept.
    page.click(T("learn-start-over"))
    page.wait(1.2)
    open_level(page, level)
    check("Start over, then a reload: the child's program is still there", shown_types(page) == 4 and saved_types(page, level) == mine,
          f"{shown_types(page)} {saved_types(page, level)}")

    # Start over, then a change to the new blocks: saved from then on; Undo still brings them back.
    page.click(T("learn-start-over"))
    page.wait(1.2)
    flyout = "document.querySelector('[data-testid=learn-workspace] .blocklyFlyout .blocklyDraggable')"
    fx, fy = centre_of(page, flyout)
    ws = page.rect(T("learn-workspace"))
    dp.drag(page, (fx, fy), (ws[0] + ws[2] * 0.6, ws[1] + ws[3] * 0.7))
    page.wait(1.2)
    changed = saved_types(page, level)
    check("a block added after Start over is saved", changed is not None and changed != mine and len(changed) < len(mine), changed)
    page.click(T("learn-change-undo"))
    # The save follows the blocks a moment later: longer on a slow machine.
    for _ in range(40):
        page.wait(0.25)
        if shown_types(page) == 4 and saved_types(page, level) == mine:
            break
    check("Undo after a change still brings the child's blocks back, saved too",
          shown_types(page) == 4 and saved_types(page, level) == mine, f"{shown_types(page)} {saved_types(page, level)}")

    # Start over, then OK: the level's own blocks are kept.
    page.click(T("learn-start-over"))
    page.wait(1.2)
    page.click(T("learn-change-ok"))
    page.wait(1.0)
    check("Start over, then OK: the level's own blocks are saved", saved_types(page, level) == ["mp_program"], saved_types(page, level))


def stop(page):
    size(page, 1366, 768)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    set_programs(page, {"together-1": STUCK, "team-1": TO_AND_FRO, "team-1:b": TO_AND_FRO, "sensors-1": STUCK,
                        "moves-1": workspace([move(450)])})

    # A double click on Run: one run, worked out and played, not stopped. The program passes: after one
    # that does not, Watch how to pass opens and works out a run of its own, counted here as well when
    # the browser had a moment to begin it.
    open_level(page, "moves-1")
    page.eval(RECORD)
    workers = page.eval("window.__mpWorkers.made")
    x, y = centre_of(page, T("learn-run"))
    click_at(page, x, y)
    page.wait(0.12)
    click_at(page, x, y)
    page.until(f"!!{T('learn-result')}", timeout=120)
    marks = page.eval("window.__mpMarks")
    check("right after Run, it says Running… and waits", len(marks) > 1 and marks[1]["text"] == "Running…" and marks[1]["disabled"],
          marks[:3])
    check("a double click on Run runs the program once and does not stop it",
          not page.eval(f"!!{T('learn-stopped')}") and page.eval("window.__mpWorkers.made") - workers == 1,
          f"{page.eval('window.__mpWorkers.made') - workers} runs")

    for level, label in (("together-1", "one robot"), ("team-1", "two robots")):
        open_level(page, level)
        page.eval(RECORD)
        # The two robots' run ends by itself (TO_AND_FRO, above), on a fast computer before Stop can
        # be pressed (in CI even with the CPU slowed six times): its answer is kept from the page.
        page.eval(f"window.__mpHold = {json.dumps(level == 'team-1')}")
        width = page.rect(T("learn-run"))[2]
        page.click(T("learn-run"))
        page.until(f"{T('learn-run')}.dataset.stop === 'true'", timeout=20)
        marks = page.eval("window.__mpMarks")
        running = next((m for m in marks if m["text"] == "Running…"), None)
        stop_mark = next((m for m in marks if m["stop"]), None)
        armed = (stop_mark["t"] - running["t"]) / 1000 if running and stop_mark else None
        check(f"{label}: Run says Running… and waits, then becomes Stop after about a second",
              running is not None and running["disabled"] and armed is not None and 0.9 <= armed < 3,
              f"{armed} s; {marks}")
        check(f"{label}: Stop says Stop, can be pressed and keeps Run's size",
              page.eval(f"{T('learn-run')}.innerText.trim()") == "Stop" and not page.eval(f"{T('learn-run')}.disabled")
              and abs(page.rect(T("learn-run"))[2] - width) < 0.5,
              f"{page.eval(T('learn-run') + '.innerText')} {page.rect(T('learn-run'))[2]} vs {width}")
        page.shot().save(os.path.join(SHOTS, f"stop-{level}-1366x768.png"))
        workers = page.eval("window.__mpWorkers")
        check(f"{label}: the run is still being worked out when Stop is pressed", workers["made"] - workers["ended"] >= 1, workers)
        page.click(T("learn-run"))
        page.wait(0.2)
        ended = page.eval("window.__mpWorkers")
        check(f"{label}: Stop ends the simulation's worker at once, and starts no other",
              ended["made"] == workers["made"] and ended["made"] == ended["ended"], f"{workers} → {ended}")
        check(f"{label}: Stop says what happened and what to do",
              "a loop needs a block that takes time" in (page.eval(f"{T('learn-stopped')}?.innerText") or ""),
              page.eval(f"{T('learn-stopped')}?.innerText"))
        page.until(f"!{T('learn-run')}.disabled", timeout=20)
        # From what the page noted: asking now, on a slow machine, comes after the moment.
        marks = page.eval("window.__mpMarks")
        after = marks[max(i for i, m in enumerate(marks) if m["stop"]) + 1:]
        waited = (after[1]["t"] - after[0]["t"]) / 1000 if len(after) > 1 else 0
        check(f"{label}: right after Stop, Run waits a moment (a double click on Stop runs nothing)",
              len(after) == 2 and after[0]["disabled"] and waited > 0.5 and not after[1]["disabled"], f"{waited} s; {after}")
        check(f"{label}: then Run is back", page.eval(f"{T('learn-run')}.innerText.trim()") == "Run")
        page.shot().save(os.path.join(SHOTS, f"stopped-{level}-1366x768.png"))

    # Two versions of the mat, the program stuck: stopped once, at the first, with the right words.
    open_level(page, "sensors-1")
    started = time.time()
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=120)
    took = time.time() - started
    workers = page.eval("window.__mpWorkers")
    result = page.eval(f"{T('learn-result')}.innerText")
    check("a stuck program on two versions of the mat is stopped once, not once a version", took < 45 and workers["made"] == 1,
          f"{took:.1f} s, {workers}")
    check("the result says the loop needs a block that takes time, not 'Press Run again'",
          "a block that takes time" in result and "Press Run again" not in result, result[:300])
    check("the first version is marked ✗ and the second not tried",
          page.eval(f"{T('learn-trial-0')}.innerText.trim().endsWith('✗') && !{T('learn-trial-1')}.innerText.includes('✓') && !{T('learn-trial-1')}.innerText.includes('✗')"),
          f"{page.eval(T('learn-trial-0') + '.innerText')} / {page.eval(T('learn-trial-1') + '.innerText')}")
    page.shot().save(os.path.join(SHOTS, "busy-sensors-1-1366x768.png"))


def change_and_press(page, old, new, button):
    """Types a number over `old` on its block and presses the button before anything is drawn."""
    number = (f"[...document.querySelectorAll('.blocklyBlockCanvas .blocklyEditableField')]"
              f".find((each) => each.textContent.trim() === '{old}' && !each.closest('.blocklyFlyout'))")
    page.until(f"!!{number}")
    page.click(number)
    page.until("!!document.querySelector('.blocklyHtmlInput')")
    page.eval(f"""(() => {{ const input = document.querySelector('.blocklyHtmlInput');
      input.value = '{new}'; input.dispatchEvent(new InputEvent('input', {{ bubbles: true }}));
      {T(button)}.click(); }})()""")


def what_is_seen(page):
    size(page, 1366, 768)
    page.go(f"{BASE}/learn")
    set_programs(page, {"moves-1": workspace([move(100)])})
    open_level(page, "moves-1")
    # 100 mm is far from the Green house, and 450 mm goes into it.
    change_and_press(page, 100, 450, "learn-run")
    page.until(f"!!{T('learn-skip')} || !!{T('learn-result')}", timeout=120)
    page.eval(f"{T('learn-skip')}?.click()")
    page.until(f"!!{T('learn-result')}", timeout=120)
    result = page.eval(f"{T('learn-result')}.dataset.result")
    check("a number changed and Run pressed at once: the new number runs", result == "pass", result)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9371"))
    profile = tempfile.mkdtemp(prefix="run-controls-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WORKERS})
        page.go(f"{BASE}/learn")
        page.eval("localStorage.clear()")
        set_programs(page, {"moves-1": workspace([move(250)])})
        for width, height in ((1366, 768), (1366, 657), (1280, 800), (1536, 864), (1920, 1080), (390, 844)):
            pointer_stays(page, width, height, "English")
        # In Thai the words are longer: the rows must still stay put (ADR 0029).
        page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
        for width, height in ((1366, 768), (1366, 657), (390, 844)):
            pointer_stays(page, width, height, "Thai")
        page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
        start_over(page)
        stop(page)
        what_is_seen(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
