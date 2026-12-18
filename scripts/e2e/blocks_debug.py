#!/usr/bin/env python3
"""End-to-end check of Debug on the real hub (ADR 0036) on the Blocks page, on the built site, in
headless Chromium, with a fake hub inside the browser (fake_debug_hub.js: a fake Web Bluetooth
that answers as Pybricks v4.1.3 does and plays a debug copy's side; nothing leaves the machine):

- Debug sits beside Run and Upload, greyed until a hub is connected, and Run is as it was: what Run sends has
  no `_mp_dbg`, what Debug sends has;
- Debug answers the copy's hello with one stdin letter, `n`, and the bar says the program is
  paused before its first block, which glows; the values card shows the variables and the colour
  sensor's readings in words;
- Next sends `n`, and the bar and the glow follow the hub's pause lines; a pause that stopped a
  moving robot is said; a value that changed is marked;
- Continue sends `c`: the block the hub reaches glows sky blue; Pause sends `n` and it pauses again;
- the end: "The program ended.", Close takes the bar and the glow away, and the blocks can change
  again; Stop while paused sends STOP;
- the Monitor shows the program's own print and never an `@stp` line, and takes no typed input
  during a debug run;
- the bar in Thai; at a phone's width nothing scrolls sideways and the buttons are in view.

Screenshots of the bar (English and Thai, a laptop's and a phone's width) go to E2E_SHOTS, or a
new temporary folder.

Usage: blocks_debug.py http://127.0.0.1:3399   (CHROME names the browser)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-debug-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


# The program: when the program starts (step 0), move forward 200 mm (1), set count to 1 (2),
# repeat 2 times (3, and again at the end of each round) turn right 90° (4), print colour sensor
# C's colour (5). Six steps, numbered as the generator numbers its markers.
PROGRAM = {"tabs": [{"id": "main", "name": "main", "workspace": {
    "blocks": {"languageVersion": 0, "blocks": [{
        "type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(
            {"type": "mp_move", "id": "b-move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(200)}},
            {"type": "variables_set", "id": "b-set", "fields": {"VAR": {"id": "v-count"}}, "inputs": {"VALUE": num(1)}},
            {"type": "controls_repeat_ext", "id": "b-repeat", "inputs": {"TIMES": num(2), "DO": dp.statements(
                {"type": "mp_move_turn", "id": "b-turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}})}},
            {"type": "mp_print", "id": "b-print", "inputs": {"VALUE": {"block": {"type": "mp_sensor_color", "fields": {"PORT": "C"}}}}},
        )}]},
    "variables": [{"name": "count", "id": "v-count"}]}}], "active": "main"}
STEPS = 6
SCRIPT = [
    {"n": 0, "values": ["count", 0, "#Cr", 44, "#Cc", "Color.WHITE"]},
    {"n": 1},
    {"n": 2, "moving": True},
    {"n": 3, "values": ["count", 1]},
    {"n": 4},
    {"n": 3},
    {"n": 4},
    {"n": 3},
    {"n": 5, "values": ["#Cr", 12, "#Cc", "Color.BLACK"]},
]

FAKE = open(os.path.join(HERE, "fake_debug_hub.js"), encoding="utf-8").read()


def glow(block_id):
    """'now' (amber), 'other' (sky blue) or '' for the block's light."""
    return PAGE.eval(f"""(() => {{ const g = document.querySelector('g[data-id="{block_id}"]');
      if (!g) return 'missing'; return g.classList.contains('mp-step-now') ? 'now' : g.classList.contains('mp-step-other') ? 'other' : ''; }})()""")


def text(testid):
    return PAGE.eval(f"{T(testid)}?.textContent.replace(/\\u00a0/g, ' ').trim() ?? null")


def stdin():
    return PAGE.eval("window.__fakeHub.stdin.join('')")


def uploaded_has(word):
    """Whether the bytes written to the hub's program area (WRITE_USER_RAM) since `mark` have `word`."""
    return PAGE.eval(f"""(() => {{ const w = window.__fakeHub.writes.slice(window.__fakeHub.mark ?? 0)
      .filter(b => b[0] === 4).map(b => String.fromCharCode(...b.slice(5))).join('');
      return w.includes({json.dumps(word)}); }})()""")


def wait_for(expression, timeout=10):
    try:
        PAGE.until(expression, timeout=timeout)
        return True
    except TimeoutError:
        return False


def open_page(width=1280, height=800, locale="en", robots=None):
    mobile = width < 700
    PAGE.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    dp.open_blocks(PAGE, BASE, PROGRAM, python=not mobile, robots=robots)
    PAGE.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    PAGE.go(f"{BASE}/blocks")
    PAGE.until(f"{dp.WS}?.dataset.status === 'ready'")
    PAGE.wait(1.0)
    PAGE.eval(f"Object.assign(window.__fakeHub, {{ steps: {STEPS}, script: {json.dumps(SCRIPT)}, gap: 400 }})")


def connect():
    PAGE.click("document.querySelector('.button-connect')")
    return wait_for(f"{T('link-status')}?.dataset.status === 'ready'")


def start_debug():
    PAGE.eval("window.__fakeHub.mark = window.__fakeHub.writes.length")
    PAGE.click(T("debug"))
    return wait_for(f"{T('debug-bar')}?.dataset.phase === 'paused'")


def run(page):
    global PAGE
    PAGE = page
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE})

    # --- Debug beside Run; Run as it was ------------------------------------------------------------
    open_page()
    check("Debug sits beside Run and Upload", page.eval(f"{T('run')}?.parentElement === {T('debug')}?.parentElement && {T('upload')}?.nextElementSibling === {T('debug')}"))
    check("Debug is greyed until a hub is connected", page.eval(f"{T('debug')}.disabled"))
    check("the fake hub connects", connect())
    check("Debug is offered once connected", page.eval(f"!{T('debug')}.disabled"))
    page.eval("window.__fakeHub.mark = window.__fakeHub.writes.length")
    page.click(T("run"))
    ran = wait_for("window.__fakeHub.running")
    check("Run starts the program", ran)
    check("Run sends the plain program: no _mp_dbg", ran and not uploaded_has("_mp_dbg"))
    check("Run shows no debug bar", page.eval(f"{T('debug-bar')} === null"))
    # Run is Stop while the program runs.
    page.click("document.querySelector('.studio-actions .button-stop')")
    wait_for("!window.__fakeHub.running")
    wait_for(f"!{T('debug')}.disabled")

    # --- Debug: paused before the first block ----------------------------------------------------------
    paused = start_debug()
    check("Debug sends the debug copy: _mp_dbg in what is uploaded", uploaded_has("_mp_dbg"))
    check("Debug answers the hello with n, and the program pauses before its first block", paused and stdin() == "n", f"stdin {stdin()!r}")
    check("the bar says it is paused before “when the program starts”", "when the program starts" in (text("debug-state") or ""), text("debug-state"))
    check("the first block glows amber", glow("b-start") == "now", glow("b-start"))
    check("the bar says every motor holds still", text("debug-held") is not None)
    values = text("debug-values") or ""
    check("the values: count 0, the colour sensor's light and colour in words",
          "count" in values and "0" in values and "Colour sensor C: light" in values and "44 %" in values and "white" in values, values)
    check("Debug, Load and Start over are greyed while it runs", page.eval(f"{T('debug')}.disabled && {T('load')}.disabled && {T('start-over')}.disabled"))
    check("the Python view marks the first block's line", wait_for(f"{T('code-mark')} !== null", timeout=3))
    dp_shot = page.shot()
    dp_shot.save(os.path.join(SHOTS, "debug-paused-en-1280.png"))

    # --- Next ----------------------------------------------------------------------------------------------
    page.click(T("debug-next"))
    check("Next sends n", wait_for("window.__fakeHub.stdin.join('') === 'nn'"), stdin())
    check("then the bar is at “move”, and it glows", wait_for(f"{T('debug-state')}?.textContent.includes('move')") and glow("b-move") == "now", text("debug-state"))
    check("the first block no longer glows", glow("b-start") == "")
    page.click(T("debug-next"))
    check("a pause that stopped a moving robot is said", wait_for(f"{T('debug-moved')} !== null"), text("debug-state"))
    page.click(T("debug-next"))
    check("a value that changed is marked", wait_for("document.querySelector('.debug-changed')?.textContent.includes('count')"),
          page.eval("document.querySelector('.debug-values')?.innerHTML ?? ''")[:300])
    mark_line = page.eval(f"{T('code-mark')}?.style.top ?? ''")
    check("the Python mark moved with the block", "calc" in mark_line, mark_line)

    # --- Continue and Pause -------------------------------------------------------------------------------
    page.click(T("debug-continue"))
    check("Continue sends c", wait_for("window.__fakeHub.stdin.join('').endsWith('c')"), stdin())
    check("running on: Pause is offered", wait_for(f"{T('debug-pause')} !== null"))
    check("running on: the block the hub reached glows sky blue",
          wait_for("!!document.querySelector('g.mp-step-other')", timeout=5))
    page.click(T("debug-pause"))
    check("Pause sends n and it pauses again", wait_for(f"{T('debug-bar')}?.dataset.phase === 'paused'") and stdin().endswith("cn"), stdin())
    check("a block run more than once shows how many times", page.eval("[...document.querySelectorAll('g.mp-step-count text')].some(t => /×[2-9]/.test(t.textContent))"))

    # --- The end and Close -------------------------------------------------------------------------------
    page.click(T("debug-continue"))
    check("the end: “The program ended.”", wait_for(f"{T('debug-bar')}?.dataset.phase === 'ended'", timeout=15) and "The program ended" in (text("debug-state") or ""), text("debug-state"))
    check("the last block reached is named", "print" in (text("debug-last") or ""), text("debug-last"))
    check("the values at the end: black", "black" in (text("debug-values") or ""), text("debug-values"))
    page.click(T("toggle-monitor"))
    monitor = text("monitor") or ""
    check("the Monitor shows the program's own print", "Hello from the program" in monitor, monitor[:200])
    check("the Monitor shows no @stp line", "@stp" not in monitor, monitor[:300])
    page.click(T("debug-close"))
    check("Close takes the bar away", wait_for(f"{T('debug-bar')} === null"))
    check("and the light", page.eval("document.querySelectorAll('g.mp-step-now, g.mp-step-other').length === 0"))

    # --- Stop while paused, and no typed input ----------------------------------------------------------
    page.eval("window.__fakeHub.stdin = []")
    check("Debug again pauses at the first block", start_debug())
    check("the Monitor takes no typed input during a debug run", page.eval("document.querySelector('.monitor-input input')?.disabled === true"))
    page.eval("window.__fakeHub.mark = window.__fakeHub.writes.length")
    page.click(T("debug-stop"))
    stopped = page.eval("window.__fakeHub.writes.slice(window.__fakeHub.mark).some(b => b.length === 1 && b[0] === 0)")
    check("Stop sends STOP (0x00)", stopped)
    check("the bar says it was stopped", wait_for(f"{T('debug-state')}?.textContent.includes('stopped')"), text("debug-state"))
    page.click(T("debug-close"))

    # --- Debug asks which robot first, as Run does (ADR 0016's amendment of 2026-12-18) -------------
    open_page(robots=dp.robots_store(dp.ROBOT))
    connect()
    page.eval("window.__fakeHub.mark = window.__fakeHub.writes.length")
    page.click(T("debug"))
    check("a program with no robot, while the Robots page has one: Debug asks which robot first",
          wait_for(f"{T('robot-question-robot')} !== null", timeout=5))
    started = page.eval("window.__fakeHub.writes.slice(window.__fakeHub.mark).some(b => b[0] === 1 && b[1] !== 128)")
    check("nothing is started before the answer", not started)
    page.click(T("robot-question-robot"))
    check("the robot chosen, the debug run starts, paused before the first block",
          wait_for(f"{T('debug-bar')}?.dataset.phase === 'paused'", timeout=25),
          f"bar: {text('debug-state')!r}, problem: {text('debug-problem')!r}, status: {text('program-status')!r}, "
          f"robot: {page.eval(T('robot-picker') + '?.value ?? null')!r}, writes: {page.eval('window.__fakeHub.writes.length')}")
    if page.eval(f"{T('debug-stop')} !== null"):
        page.click(T("debug-stop"))
        wait_for(f"{T('debug-bar')}?.dataset.phase === 'ended'")

    # --- Thai, and a phone's width --------------------------------------------------------------------------
    for width, height, locale in ((1280, 800, "th"), (390, 844, "en"), (390, 844, "th")):
        open_page(width, height, locale)
        where = f"{locale} {width} px"
        if not connect():
            check(f"{where}: connects", False)
            continue
        paused = start_debug()
        check(f"{where}: paused before the first block", paused)
        if locale == "th":
            check(f"{where}: the bar speaks Thai", "หยุดรอก่อนบล็อก" in (text("debug-state") or ""), text("debug-state"))
            check(f"{where}: Next, Continue and Stop in Thai", text("debug-next") == "ถัดไป" and text("debug-continue") == "รันต่อ" and text("debug-stop") == "หยุด",
                  f"{text('debug-next')} {text('debug-continue')} {text('debug-stop')}")
        page.click(T("debug-next"))
        wait_for(f"{T('debug-state')}?.textContent.length > 0 && {T('debug-bar')}?.dataset.phase === 'paused'")
        page.wait(0.6)
        check(f"{where}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"),
              page.eval("[document.documentElement.scrollWidth, window.innerWidth]"))
        inside = page.eval(f"""(() => {{ const b = {T('debug-bar')}.getBoundingClientRect();
          return [...{T('debug-bar')}.querySelectorAll('button')].every(x => {{ const r = x.getBoundingClientRect();
            return r.left >= 0 && r.right <= window.innerWidth && r.width > 0; }}); }})()""")
        check(f"{where}: the bar's buttons are in view", inside)
        folded = page.eval("(() => { const d = document.querySelector('.debug-hint-narrow'); return !!d && getComputedStyle(d).display !== 'none' && !d.open; })()")
        check(f"{where}: what to know is " + ("folded, so the blocks keep room" if width < 700 else "shown in full"),
              folded if width < 700 else page.eval(f"getComputedStyle({T('debug-hint')}).display !== 'none'"))
        bar = page.rect(T("debug-bar"))
        page.shot().save(os.path.join(SHOTS, f"debug-page-{locale}-{width}.png"))
        if bar:
            page.shot([0, 0, width, min(height, bar[1] + bar[3] + 8)]).save(os.path.join(SHOTS, f"debug-bar-{locale}-{width}.png"))
        page.click(T("debug-stop"))
        wait_for(f"{T('debug-bar')}?.dataset.phase === 'ended'")
    print(f"screenshots in {SHOTS}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9378"))
    profile = tempfile.mkdtemp(prefix="blocks-debug-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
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
        run(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
