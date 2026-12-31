#!/usr/bin/env python3
"""End-to-end check of "Try on screen" on the Blocks page (ADR 0016, amendment of 2026-12-29), on the
built site, in headless Chromium:

- a visitor with nothing yet (no robot, no mat, no hub): one press adds MatPilot's claw robot and
  asks whether the program is for it, one more goes to the Mats page, where the example mat is put
  out with the robot in its garage and the blocks run in 3D by themselves;
- Back to the blocks is on that page, the program is as it was, and the next press goes straight to
  the run: still one robot and one mat;
- a changed program runs changed, a number typed just before the press too, and the program's own
  robot is the one on the mat;
- the Mats page opened by itself runs nothing;
- a program with a problem cannot be tried; no hub is needed, so Run may be off while this is on;
- the button is whole and inside the window at 1366x768, 1024x768 and 390x844, English and Thai;
- nothing asks another site, and no errors on the page.

Usage: try_on_screen.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="try-on-screen-shots-")
T = dp.by_testid
results = []
ROBOTS = "(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? [])"
FINAL = f"{T('run-final')}?.innerText ?? null"
MARKS = "[...document.querySelectorAll('[data-testid=run-checks] li')].map((each) => each.dataset.ok)"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, name + ".png"))


def reached(page, expression, timeout=60):
    """Whether it comes true in time: a check, not an end of the run."""
    try:
        page.until(expression, timeout=timeout)
        return True
    except Exception:  # noqa: BLE001 - the tool raises its own kinds
        return False


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}


def nothing_kept(page, lang):
    """A browser with nothing of MatPilot's in it but the language."""
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear(); sessionStorage.clear()")
    page.eval("""(async () => { for (const each of await indexedDB.databases()) await new Promise((done) => {
      const asked = indexedDB.deleteDatabase(each.name); asked.onsuccess = asked.onerror = asked.onblocked = done; }); })()""")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{lang}')")


def ready(page):
    page.go(f"{BASE}/blocks")
    page.until(f"!!{T('try-on-screen')} && !{T('try-on-screen')}.disabled", timeout=90)


def fresh(page, lang):
    nothing_kept(page, lang)
    ready(page)


def ran(page):
    """On the Mats page, with the run worked out and its last place told."""
    return (reached(page, "location.pathname === '/mats'")
            and reached(page, f"!!{T('run-final')}", 120))


def visitor(page, lang):
    size(page, 1366, 768)
    fresh(page, lang)
    check(f"{lang}: with no hub, Run is off and Try on screen is on",
          page.eval(f"{T('run')}.disabled && !{T('try-on-screen')}.disabled"))
    before = page.eval("localStorage.getItem('matpilot.blocks.tabs.v2')")
    page.click(T("try-on-screen"))
    check(f"{lang}: the question offers MatPilot's claw robot",
          reached(page, f"!!{T('robot-question-robot')}") and page.eval(f"{ROBOTS}.length") == 1)
    page.wait(0.4)
    shot(page, f"{lang}-question")
    page.click(T("robot-question-robot"))
    check(f"{lang}: the mat is put out and the blocks run by themselves", ran(page))
    page.wait(1.5)
    shot(page, f"{lang}-running")
    check(f"{lang}: in 3D", page.eval(f"{T('playback-3d')}?.getAttribute('aria-pressed') === 'true' && !!document.querySelector('.mats-stage canvas')"))
    check(f"{lang}: no error on the run", page.eval(f"!{T('run-error')} && !{T('run-blocked')}"))
    page.click(T("back-to-blocks"))
    check(f"{lang}: the way back", reached(page, f"location.pathname === '/blocks' && !!{T('try-on-screen')} && !{T('try-on-screen')}.disabled", 90))
    after = page.eval("localStorage.getItem('matpilot.blocks.tabs.v2')")
    check(f"{lang}: the program is as it was",
          before is None or json.loads(before)["tabs"][0]["name"] == json.loads(after)["tabs"][0]["name"])
    page.click(T("try-on-screen"))
    check(f"{lang}: the second press asks nothing and runs", ran(page) and not page.eval(f"!!{T('robot-question')}"))
    check(f"{lang}: still one robot", page.eval(f"{ROBOTS}.length") == 1)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('run-panel')} || !!{T('mats-tab-run')}", timeout=60)
    page.wait(3)
    check(f"{lang}: the Mats page opened by itself runs nothing",
          page.eval(f"!{T('run-final')} && !{T('from-blocks')}"))


def own_robot(page):
    """Two robots kept, the program for the second: it is the one on the mat, and drives its blocks."""
    size(page, 1366, 768)
    ends = []
    for mm in (150, 350):
        nothing_kept(page, "en")
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(dp.ROBOT, dp.WIDE_ROBOT)})")
        page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(dp.program(move(345 if mm == 350 else mm))))})")
        meta = {"name": "Trip", "github": None, "robot": dp.WIDE_ROBOT}
        page.eval(f"localStorage.setItem('matpilot.blocks.program.v1', {json.dumps(json.dumps(meta))})")
        ready(page)
        if mm == 350:
            # 345 on the block, and 350 typed over it as the button is pressed, before anything is drawn.
            number = "[...document.querySelectorAll('.blocklyBlockCanvas .blocklyEditableField')].find((each) => each.textContent.trim() === '345')"
            page.click(number)
            page.until("!!document.querySelector('.blocklyHtmlInput')")
            page.eval(f"""(() => {{ const input = document.querySelector('.blocklyHtmlInput');
              input.value = '350'; input.dispatchEvent(new InputEvent('input', {{ bubbles: true }}));
              {T('try-on-screen')}.click(); }})()""")
            python = page.eval("localStorage.getItem('matpilot.blocks.python.v1')") or ""
            check("a number typed just before the press is in the program that runs", "350" in python and "345" not in python, python[:300])
        else:
            page.click(T("try-on-screen"))
        check(f"{mm} mm: the program's own robot, with no question", ran(page))
        said = page.eval(f"{T('run-panel')}.innerText + ' ' + {T('run-final')}.innerText")
        ends.append(page.eval(FINAL))
        check(f"{mm} mm: the program's name is there", "Trip" in said, said[:200])
        marks = page.eval(MARKS)
        check(f"{mm} mm: ending outside the mat's targets is told, and is no mistake", "note" in marks and "false" not in marks, str(marks))
        page.click(T("mats-tab-mat"))
        check(f"{mm} mm: on the mat stands the program's robot",
              reached(page, "[...document.querySelectorAll('.mats-side select')].some((each) => each.selectedOptions[0]?.textContent.includes('Wide Rover'))", 10))
    check("a longer way ends in another place", ends[0] != ends[1], str(ends))
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-run')}", timeout=60)
    page.click(T("mats-tab-run"))
    page.until(f"{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    page.click(T("run-start"))
    check("run on the Mats page itself, the same end is marked as before", reached(page, f"!!{T('run-final')}", 120) and "false" in page.eval(MARKS), str(page.eval(MARKS)))


def with_a_problem(page):
    """A motor and a colour sensor on one port: a problem, which stops Run and this alike."""
    nothing_kept(page, "en")
    motor = {"type": "mp_motor_run_for", "fields": {"PORT": "D", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
             "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 90}}}}}
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(dp.program(motor, dp.SWITCH)))})")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'", timeout=90)
    page.wait(1.5)
    problems = page.eval("document.querySelector('[data-testid=problems]')?.innerText ?? null")
    check("a program with a problem cannot be tried", page.eval(f"{T('try-on-screen')}.disabled"), str(problems))


def places(page):
    for lang in ("en", "th"):
        for width, height in ((1366, 768), (1024, 768), (390, 844)):
            size(page, width, height)
            fresh(page, lang)
            page.wait(0.5)
            page.eval(f"{T('try-on-screen')}.scrollIntoView({{ block: 'nearest', inline: 'nearest' }})")
            box = page.rect(T("try-on-screen"))
            over = page.eval("document.documentElement.scrollWidth - innerWidth")
            check(f"{lang} {width}: the button is whole, and the page no wider than the window",
                  box[0] >= 0 and box[0] + box[2] <= width + 0.5 and box[2] >= 24 and over <= 0, f"{box} {over}")
            shot(page, f"{lang}-{width}-blocks")


def main():
    os.makedirs(SHOTS, exist_ok=True)
    port = 9391
    profile = tempfile.mkdtemp(prefix="try-on-screen-")
    browser = subprocess.Popen(
        [os.environ["CHROME"], "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
         "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for lang in ("en", "th"):
            visitor(page, lang)
        own_robot(page)
        with_a_problem(page)
        places(page)
        errors = page.errors()
        check("no errors on the page", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    good = sum(ok for _, ok, _ in results)
    print(f"{good} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if good == len(results) else 1)


main()
