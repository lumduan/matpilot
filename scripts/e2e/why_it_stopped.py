#!/usr/bin/env python3
"""End-to-end check of "why it stopped, shown at the block" (src/lib/blocks/why-stopped.ts), on the
built site, in headless Chromium, at 1280 and 390 px, in English and Thai:

- Blocks page, after a run on a fake hub (fake_debug_hub.js: it prints a traceback as the firmware
  does and ends): the reason, what to try and the small technical line; the block that stopped comes
  into view, marked, by itself and again at a press; the words are inside the page and nothing is
  cut off; a cable that came out, an empty port and an error MatPilot has no words for; a changed
  program and a good run take the words away, and a program sent again never shows the old error;
- Mats page, the Blocks page's program run on the example mat: the same words and the block's own,
  and where to find it;
- a Learn level: the same words under Try again, the block marked among the level's blocks; in a
  level with two robots, robot B's name, and a press goes to B's program.

Screenshots go to E2E_SHOTS, or a new temporary folder.

Usage: why_it_stopped.py http://127.0.0.1:3399   (CHROME names the browser)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="why-stopped-shots-")
FAKE = open(os.path.join(HERE, "fake_debug_hub.js"), encoding="utf-8").read()
T = dp.by_testid
SIZES = [(1280, 800, "en"), (1280, 800, "th"), (390, 844, "en"), (390, 844, "th")]
results = []

ZERO = "ZeroDivisionError: divide by zero"
# As the hub prints it (lib/pbio error text): several lines after the first.
LOST = """OSError: [Errno 19] ENODEV: 

A motor or sensor is not connected to the specified port:
--> Check the cables to each motor and sensor.
--> Check the port settings in your script.
--> Check the line in your script that matches
    the line number given in the 'Traceback' above."""
SAYS = {
    "en": "The robot stopped because a block divides by 0.",
    "th": "หุ่นหยุดเพราะมีบล็อกที่หารด้วย 0",
}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm, ident):
    return {"type": "mp_move", "id": ident, "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def show(value, ident):
    return {"type": "mp_print", "id": ident, "inputs": {"VALUE": value}}


def divide(by, ident="b-divide"):
    return show({"block": {"type": "math_arithmetic", "id": f"{ident}-sum", "fields": {"OP": "DIVIDE"}, "inputs": {"A": num(10), "B": {"shadow": {"type": "math_number", "id": f"{ident}-by", "fields": {"NUM": by}}}}}}, ident)


def program(*blocks):
    first = {"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(*blocks)}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


# Long enough that the block that divides is out of view when the page opens.
BEFORE = [show(num(i), f"b-print-{i}") for i in range(1, 19)]
LONG = program(*BEFORE, divide(0), show(num(99), "b-after"))
# Port A, where the fake hub's live values have a motor: Run waits for a port that is wrong.
CABLE = program(*BEFORE, {"type": "mp_motor_run_for", "id": "b-motor", "fields": {"PORT": "A", "UNIT": "ROTATIONS"}, "inputs": {"AMOUNT": num(1)}}, show(num(99), "b-after"))


def wait_for(page, expression, timeout=10):
    try:
        page.until(expression, timeout=timeout)
        return True
    except TimeoutError:
        return False


def press(page, testid):
    """A click, the control brought into the window first: a phone's page is longer than its window."""
    page.eval(f"{T(testid)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    page.click(T(testid))


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText.replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim() ?? null")


def marked(page, where="blocks-workspace"):
    """The blocks marked (Blockly's selection), by id."""
    return page.eval(f"[...document.querySelectorAll('[data-testid={where}] g.blocklySelected')].map(g => g.getAttribute('data-id'))")


def wait_for_mark(page, where="blocks-workspace"):
    """Waits until a block is marked, 20 s at most. A run's end marks it two drawn frames after the
    words, and without a graphics card the 3D views hold those frames up for a second or two."""
    deadline = time.time() + 20
    while not marked(page, where) and time.time() < deadline:
        page.wait(0.1)
    page.wait(0.5)


def in_view(page, block_id, where="blocks-workspace"):
    """Whether the block's own shape is inside the blocks' area, and in the window."""
    return page.eval(f"""(() => {{
      const area = {T(where)}?.getBoundingClientRect();
      const shape = document.querySelector('[data-testid={where}] g[data-id="{block_id}"] > .blocklyPath')?.getBoundingClientRect();
      if (!area || !shape) return false;
      const y = shape.top + Math.min(20, shape.height / 2);
      return y > Math.max(0, area.top) && y < Math.min(innerHeight, area.bottom) && shape.left < area.right && shape.right > area.left;
    }})()""")


def panel_fits(page, testid):
    """Nothing scrolls sideways, and the panel's words are not cut off by the box they are in."""
    return page.eval(f"""(() => {{
      const panel = {T(testid)};
      if (!panel) return 'no panel';
      const wide = document.documentElement.scrollWidth - innerWidth;
      if (wide > 1) return 'the page is ' + wide + ' px too wide';
      const r = panel.getBoundingClientRect();
      if (r.left < 0 || r.right > innerWidth + 1) return 'the panel leaves the window';
      const box = panel.closest('.studio-problems');
      if (box && box.scrollHeight > box.clientHeight + 1) return 'cut off: ' + box.scrollHeight + ' px in ' + box.clientHeight;
      const small = [...panel.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height < 32).length;
      return small ? 'a button is too low to press' : '';
    }})()""")


def says(page, testid, where, kind, here=True):
    """The panel's picture, reason, block, try and technical line, in the site's language."""
    locale = page.eval("document.documentElement.lang")
    shown = text(page, testid) or ""
    check(f"{where}: the picture is the error's", page.eval(f"{T(testid)}?.dataset.kind") == kind
          and page.eval(f"!!{T(testid)}?.querySelector('svg.why-picture')"), page.eval(f"{T(testid)}?.outerHTML.slice(0, 200)"))
    if kind == "zero":
        check(f"{where}: it says why, in {locale}", SAYS[locale] in shown, shown)
    check(f"{where}: one thing to try", bool(text(page, testid + "-try")), shown)
    technical = text(page, testid + "-technical") or ""
    check(f"{where}: Python's own words, small, with the file and line", "main.py" in technical and "Error" in technical, technical)
    first = page.eval(f"{T(testid)}?.querySelector('.why-reason')?.innerText ?? ''")
    check(f"{where}: Python's words are not in the reason", "Error" not in first and "main.py" not in first, first)
    if here:
        check(f"{where}: the block in its own words", "10" in (text(page, testid + "-block") or ""), text(page, testid + "-block"))
    fits = panel_fits(page, testid)
    check(f"{where}: it fits, nothing is cut off", fits == "", fits)


# --- The Blocks page ------------------------------------------------------------------------------

def open_blocks(page, width, height, locale, workspace):
    size(page, width, height)
    page.go(f"{BASE}/blocks")
    page.eval("localStorage.clear()")
    saved = {"tabs": [{"id": "main", "name": "main", "workspace": workspace}], "active": "main"}
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(saved))})")
    page.eval("localStorage.setItem('matpilot.blocks.python-panel.v1', 'closed')")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'")
    page.wait(1.2)
    page.click("document.querySelector('.button-connect')")
    return wait_for(page, f"{T('link-status')}?.dataset.status === 'ready'")


def line_of(page, code):
    """The line of the program's main.py that has `code`, as the page keeps its Python."""
    files = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files")
    lines = files[0]["code"].split("\n")
    return next(i + 1 for i, line in enumerate(lines) if code in line)


def crash(page, code, message):
    """The next program the fake hub starts prints this error, at the line that has `code`, and ends."""
    trace = f'Traceback (most recent call last):\n  File "main.py", line {line_of(page, code)}, in <module>\n'
    page.eval(f"window.__fakeHub.crash = {json.dumps(trace + message)}")


def run_on_hub(page):
    before = page.eval("window.__fakeHub.writes.filter(b => b[0] === 1 && b[1] !== 128).length")
    page.click(T("run"))
    started = wait_for(page, f"window.__fakeHub.writes.filter(b => b[0] === 1 && b[1] !== 128).length > {before}", timeout=20)
    return started and wait_for(page, f"!window.__fakeHub.running && {T('run')} && !{T('run')}.disabled && {T('run')}.ariaDisabled !== 'true'", timeout=10)


def blocks_page(page, width, height, locale):
    where = f"Blocks {width} {locale}"
    check(f"{where}: the fake hub connects", open_blocks(page, width, height, locale, LONG))
    check(f"{where}: the block is out of view before the run", not in_view(page, "b-divide"))
    crash(page, "print(10 / 0)", ZERO)
    check(f"{where}: the program runs and ends", run_on_hub(page))
    check(f"{where}: why it stopped is said", wait_for(page, f"!!{T('why-stopped')}"))
    wait_for_mark(page)
    says(page, "why-stopped", where, "zero")
    check(f"{where}: the block came into view by itself", in_view(page, "b-divide"))
    check(f"{where}: and is marked", marked(page) == ["b-divide"], marked(page))
    page.shot().save(os.path.join(SHOTS, f"blocks-{width}-{locale}.png"))
    box = page.rect(T("blocks-workspace"))
    page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": box[0] + box[2] * 0.7, "y": box[1] + box[3] / 2, "deltaX": 0, "deltaY": -3000})
    page.wait(0.6)
    away = not in_view(page, "b-divide")
    page.click(T("why-stopped-block"))
    page.wait(0.6)
    check(f"{where}: after scrolling away, a press brings the block back", away and in_view(page, "b-divide") and marked(page) == ["b-divide"],
          f"away {away}, marked {marked(page)}")


def blocks_rest(page):
    """What comes after: the program put right, other errors, and a program with no error."""
    page.eval("window.__fakeHub.crash = null")
    # Put right: 0 becomes 5, as a child types it.
    page.click("document.querySelector('[data-testid=blocks-workspace] g[data-id=\"b-divide-by\"] .blocklyText')")
    page.wait(0.5)
    page.eval("document.querySelector('.blocklyHtmlInput')?.select()")
    page.send("Input.insertText", {"text": "5"})
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.8)
    changed = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files[0].code.includes('10 / 5')")
    check("Blocks: the number is changed", changed)
    check("Blocks: a changed program takes the words away", not page.eval(f"!!{T('why-stopped')}"))
    # The panel coming back while the new program is sent would show the old error as the new one's.
    page.eval(f"""(() => {{ window.__seen = 0; window.__watch = new MutationObserver(() => {{ if ({T('why-stopped')}) window.__seen += 1; }});
      window.__watch.observe(document.body, {{ childList: true, subtree: true }}); }})()""")
    page.click(T("run"))
    check("Blocks: the good program runs", wait_for(page, "window.__fakeHub.running", timeout=20))
    page.wait(0.6)
    check("Blocks: the old error is never said of the new program", page.eval("window.__seen") == 0, page.eval("window.__seen"))
    page.click("document.querySelector('.studio-actions .button-stop')")
    wait_for(page, f"!window.__fakeHub.running && {T('run')} && !{T('run')}.disabled && {T('run')}.ariaDisabled !== 'true'")
    page.wait(0.5)
    check("Blocks: a program stopped with Stop has nothing to explain", not page.eval(f"!!{T('why-stopped')}"))

    # An error MatPilot has no words for keeps Python's, with its block.
    crash(page, "print(10 / 5)", "NameError: name 'y' isn't defined")
    run_on_hub(page)
    wait_for(page, f"!!{T('why-stopped')}")
    page.wait(0.6)
    shown = text(page, "why-stopped") or ""
    check("Blocks: an unknown error keeps Python's words, and names the block",
          "NameError" in shown and page.eval(f"{T('why-stopped')}?.dataset.kind") == "other" and "10" in (text(page, "why-stopped-block") or ""), shown)
    page.shot().save(os.path.join(SHOTS, "blocks-unknown-error.png"))


def blocks_cables(page):
    """ENODEV: a cable that came out while the program ran, and a port that was empty at its start."""
    open_blocks(page, 1280, 800, "en", CABLE)
    code = page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1')).files[0].code")
    calls = [line.strip() for line in code.split("\n") if ".run_angle(" in line]
    made = [line.strip() for line in code.split("\n") if "= Motor(" in line]
    check("Blocks: the motor program has its lines", len(calls) == 1 and len(made) == 1, code)
    if not calls or not made:
        return
    for name, line, kind, port in (("a cable that came out", calls[0], "lost", "port A"), ("an empty port", made[0], "empty", "port A")):
        crash(page, line, LOST)
        run_on_hub(page)
        wait_for(page, f"{T('why-stopped')}?.dataset.kind === '{kind}'")
        page.wait(0.8)
        shown = text(page, "why-stopped") or ""
        says(page, "why-stopped", f"Blocks, {name}", kind, here=False)
        check(f"Blocks, {name}: names a motor and the port", "a motor" in shown and port in shown, shown)
        check(f"Blocks, {name}: the block reads as it shows, without its button's words", "motor A run clockwise for 1 rotations" in shown, shown)
        check(f"Blocks, {name}: its block is in view, marked", in_view(page, "b-motor") and marked(page) == ["b-motor"], marked(page))
        page.shot().save(os.path.join(SHOTS, f"blocks-{kind}.png"))


# --- The Mats page ---------------------------------------------------------------------------------

def example_mat(page):
    """The example robot on the example mat, as "Try an example" makes them."""
    size(page, 1280, 800)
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
    saved = {"tabs": [{"id": "main", "name": "main", "workspace": program(move(100, "b-move"), divide(0))}], "active": "main"}
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(saved))})")
    # For its robot: a program for none would drive the example robot's motors the wrong way round.
    page.eval("""localStorage.setItem('matpilot.blocks.program.v1', JSON.stringify({ name: 'My program', github: null,
      robot: JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0] }))""")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'")
    return wait_for(page, "(localStorage.getItem('matpilot.blocks.python.v1') ?? '').includes('10 / 0')", timeout=15)


def mats_page(page, width, height, locale):
    where = f"Mats {width} {locale}"
    size(page, width, height)
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-run')}", timeout=60)
    press(page, "mats-tab-run")
    page.until(f"!!{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    press(page, "run-start")
    check(f"{where}: the run is worked out", wait_for(page, f"!!{T('run-result')}", timeout=120))
    check(f"{where}: the block is found", wait_for(page, f"!!{T('run-end-block')}", timeout=30))
    says(page, "run-end", where, "zero")
    shown = text(page, "run-end") or ""
    if locale == "en":
        check(f"{where}: and where to find it", "It stopped here:" in shown and "Find this block on the Blocks page." in shown, shown)
    check(f"{where}: no block to press on a page with no blocks", page.eval(f"!{T('run-end')}?.querySelector('button')"))
    page.eval(f"{T('run-end')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, f"mats-{width}-{locale}.png"))


# --- A Learn level ---------------------------------------------------------------------------------

def open_level(page, width, height, locale, level, programs):
    size(page, width, height)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    store = {"levels": {key: {"passed": False, "stars": 0, "blocks": None, "program": value} for key, value in programs.items()}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1.0)


def run_level(page):
    press(page, "learn-run")
    page.until(f"!!{T('learn-result')}", timeout=240)
    return wait_for(page, f"!!{T('learn-stopped-block')}", timeout=60)


def learn_page(page, width, height, locale):
    where = f"Learn {width} {locale}"
    open_level(page, width, height, locale, "moves-3", {"moves-3": program(move(100, "b-move"), divide(0))})
    check(f"{where}: the level stops and names the block", run_level(page))
    wait_for_mark(page, "learn-workspace")
    if width > 700:  # a phone's page is longer than its window: the press scrolls to the blocks
        check(f"{where}: the block came into view by itself", in_view(page, "b-divide", "learn-workspace"))
    says(page, "learn-stopped", where, "zero")
    result = text(page, "learn-result") or ""
    check(f"{where}: the reason is said once", result.count(SAYS[locale]) == 1, result)
    check(f"{where}: the block is marked", marked(page, "learn-workspace") == ["b-divide"], marked(page, "learn-workspace"))
    page.eval(f"{T('learn-stopped')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    page.shot().save(os.path.join(SHOTS, f"learn-{width}-{locale}.png"))
    press(page, "learn-stopped-block")
    page.wait(0.8)
    check(f"{where}: a press brings the block into view, marked",
          in_view(page, "b-divide", "learn-workspace") and marked(page, "learn-workspace") == ["b-divide"], marked(page, "learn-workspace"))
    page.shot().save(os.path.join(SHOTS, f"learn-{width}-{locale}-pressed.png"))


def learn_team(page):
    level = "team-1"
    good, bad = program(move(100, "a-move")), program(move(50, "b-move"), divide(0))
    open_level(page, 1280, 800, "en", level, {level: good, f"{level}:b": bad})
    check("Learn, two robots: the block is found", run_level(page))
    page.wait(1.0)
    shown = text(page, "learn-stopped") or ""
    check("Learn, two robots: robot B is named", "Robot B stopped because a block divides by 0." in shown and "Robot B stopped here:" in shown, shown)
    check("Learn, two robots: robot A's blocks stay in view", page.eval("!!document.querySelector('[data-testid=learn-workspace] g[data-id=\"a-move\"]')"))
    press(page, "learn-stopped-block")
    page.wait(1.0)
    check("Learn, two robots: a press goes to robot B's program, at the block",
          in_view(page, "b-divide", "learn-workspace") and marked(page, "learn-workspace") == ["b-divide"], marked(page, "learn-workspace"))
    page.shot().save(os.path.join(SHOTS, "learn-team.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9381"))
    profile = tempfile.mkdtemp(prefix="why-stopped-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    parts = [(f"Blocks at {width} {locale}", lambda page, a=(width, height, locale): blocks_page(page, *a)) for width, height, locale in SIZES]
    parts += [("Blocks, after a change", blocks_rest_from_start), ("Blocks, cables", blocks_cables), ("the example mat", example_mat)]
    parts += [(f"Mats at {width} {locale}", lambda page, a=(width, height, locale): mats_page(page, *a)) for width, height, locale in SIZES]
    parts += [(f"Learn at {width} {locale}", lambda page, a=(width, height, locale): learn_page(page, *a)) for width, height, locale in SIZES]
    parts += [("Learn, two robots", learn_team)]
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE})
        for name, part in parts:
            try:
                part(page)
            except Exception as error:  # one part that breaks must not hide the others
                check(f"{name} runs through", False, f"{type(error).__name__}: {error}")
                try:
                    page.shot().save(os.path.join(SHOTS, f"broke-{len(results)}.png"))
                except Exception:
                    pass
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


def blocks_rest_from_start(page):
    """The rest, from a run at a laptop's size in English that stopped."""
    blocks_page(page, 1280, 800, "en")
    blocks_rest(page)


if __name__ == "__main__":
    main()
