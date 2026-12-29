#!/usr/bin/env python3
"""End-to-end check of Stop for a run on the mat (ADR 0016, amendment of 2026-12-23), on the built
site, in headless Chromium, with the example robot on the example mat:

- Stop is beside Run on the Mats page's Run tab before any run, greyed, with a tooltip saying why;
- a program stuck in an empty loop: Stop works from the press of Run on, ends the simulation's
  worker at once, says what happened, and Run is back after a moment. On a site without Stop it
  prints how long Run stays off instead, and fails;
- Run and Stop never move nor change size, at 1366x768, 1280x800 and 390x844, in English and Thai;
- no press starts a run by accident: Stop pressed again and again, and a double click on Run;
- the Path tab's own Run and Stop do the same for a drawn path;
- Run is in the window without scrolling the panel, on the Run tab and on the Path tab with a long
  path, in English and Thai, and "What is real in this run?" opens to its five lines;
- leaving the page ends a run still being worked out.

Usage: mats_stop.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="mats-stop-shots-")
T = dp.by_testid
results = []

# The simulation's Web Workers, made and ended: one per run (pdf.js has a worker of its own). Each is
# counted as ended once: one stopped while its script was loading also gives an error event, on
# which the page ends it again.
WORKERS = """(() => {
  const Original = window.Worker;
  window.__mpRuns = { made: 0, ended: 0 };
  window.Worker = class extends Original {
    constructor(url, ...rest) {
      super(url, ...rest);
      this.isRun = !String(url).includes('/vendor/');
      if (this.isRun) window.__mpRuns.made += 1;
    }
    terminate() {
      if (this.isRun && !this.isOver) window.__mpRuns.ended += 1;
      this.isOver = true;
      super.terminate();
    }
  };
})();"""

# What the generator makes of an empty "repeat forever": a program that never waits.
STUCK = "from pybricks.hubs import PrimeHub\n\nhub = PrimeHub()\nwhile True:\n    pass\n"
SHORT = "from pybricks.tools import wait\n\nwait(300)\nprint('done')\n"


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def click_at(page, x, y):
    for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})


def centre_of(page, testid):
    box = page.rect(T(testid))
    return box[0] + box[2] / 2, box[1] + box[3] / 2


def runs(page):
    return page.eval("window.__mpRuns")


def off(page, testid):
    return page.eval(f"{T(testid)}.disabled")


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText.trim() ?? null")


def places(page, *testids):
    return [[round(value, 1) for value in page.rect(T(testid))] for testid in testids]


def example(page):
    """The example robot on the example mat, as "Try an example" makes them."""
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


def open_mats(page, tab, code=STUCK, button="run-start"):
    program = {"name": "My program", "files": [{"name": "main.py", "code": code}], "problems": 0, "robotId": None}
    page.eval(f"localStorage.setItem('matpilot.blocks.python.v1', {json.dumps(json.dumps(program))})")
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-' + tab)}", timeout=60)
    page.click(T("mats-tab-" + tab))
    page.until(f"!!{T(button)} && !{T(button)}.disabled", timeout=60)
    page.eval(f"{T(button)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)


def stuck_run(page, label):
    """A program stuck in an empty loop, stopped. Returns False where the site has no Stop."""
    open_mats(page, "run")
    if not page.eval(f"!!{T('run-stop')}"):
        started = time.time()
        page.click(T("run-start"))
        page.until(f"!{T('run-start')}.disabled", timeout=120)
        check(f"{label}: a stuck program can be stopped", False,
              f"no Stop button; Run was off for {time.time() - started:.1f} s ({text(page, 'run-end')})")
        return False
    check(f"{label}: before a run, Stop is there, greyed, and says why",
          off(page, "run-stop") and page.rect(T("run-stop"))[2] > 20 and bool(page.eval(f"{T('run-stop')}.title")),
          page.eval(f"{T('run-stop')}.outerHTML"))
    before = places(page, "run-start", "run-stop")
    page.shot().save(os.path.join(SHOTS, f"before-{label.replace(' ', '-')}.png"))
    count = runs(page)
    x, y = centre_of(page, "run-start")
    pressed = time.time()
    click_at(page, x, y)
    page.until(f"!{T('run-stop')}.disabled", timeout=5)
    check(f"{label}: Stop works from the press of Run on", time.time() - pressed < 1, f"{time.time() - pressed:.2f} s")
    page.until(f"window.__mpRuns.made === {count['made'] + 1}", timeout=10)
    page.wait(1.5)
    check(f"{label}: the run is being worked out, and Run is off",
          off(page, "run-start") and runs(page)["ended"] == count["ended"], runs(page))
    check(f"{label}: neither button moved nor changed size", places(page, "run-start", "run-stop") == before,
          f"{before} → {places(page, 'run-start', 'run-stop')}")
    page.shot().save(os.path.join(SHOTS, f"running-{label.replace(' ', '-')}.png"))
    x, y = centre_of(page, "run-stop")
    stopped = time.time()
    click_at(page, x, y)
    now = runs(page)
    check(f"{label}: Stop ends the simulation's worker at once", now["made"] == now["ended"] == count["made"] + 1, now)
    check(f"{label}: right after Stop, Run waits and Stop is off", off(page, "run-start") and off(page, "run-stop"))
    check(f"{label}: the page says it was stopped", bool(text(page, "run-stopped")))
    page.until(f"!{T('run-start')}.disabled", timeout=5)
    took = time.time() - stopped
    check(f"{label}: Run is back after a moment", 0.6 < took < 2.5, f"{took:.2f} s")
    print(f"     Run is back {took:.1f} s after Stop")
    check(f"{label}: neither button moved after it", places(page, "run-start", "run-stop") == before,
          f"{before} → {places(page, 'run-start', 'run-stop')}")
    page.shot().save(os.path.join(SHOTS, f"stopped-{label.replace(' ', '-')}.png"))
    return True


def presses(page):
    """No press starts a run by accident."""
    open_mats(page, "run")
    count = runs(page)["made"]
    x, y = centre_of(page, "run-start")
    click_at(page, x, y)
    page.until(f"!{T('run-stop')}.disabled", timeout=5)
    x, y = centre_of(page, "run-stop")
    until = time.time() + 3
    pressed = 0
    while time.time() < until:
        click_at(page, x, y)
        pressed += 1
        page.wait(0.1)
    page.wait(0.5)
    check("Stop pressed again and again for 3 s starts no run",
          runs(page)["made"] - count <= 1 and off(page, "run-stop") and bool(text(page, "run-stopped")),
          f"{pressed} presses, {runs(page)}, from {count}")

    open_mats(page, "run", SHORT)
    count = runs(page)["made"]
    x, y = centre_of(page, "run-start")
    click_at(page, x, y)
    page.wait(0.12)
    click_at(page, x, y)
    page.until(f"!!{T('run-result')}", timeout=60)
    # The presses of someone who goes on after the run is worked out, inside the wait.
    click_at(page, x, y)
    page.wait(1.5)
    check("a double click on Run runs the program once and does not stop it",
          runs(page)["made"] - count == 1 and not page.eval(f"!!{T('run-stopped')}"), f"{runs(page)}, from {count}")
    check("after the run, Stop is greyed and Run can be pressed", off(page, "run-stop") and not off(page, "run-start"))
    page.shot().save(os.path.join(SHOTS, "done-1366x768.png"))


def path(page):
    """The Path tab's own Run and Stop, for a drawn path."""
    mat = page.eval("localStorage.getItem('matpilot.mats.open.v1')")
    moves = [{"kind": "straight", "mm": 200}, {"kind": "turn", "degrees": 90}] * 4
    page.eval(f"localStorage.setItem('matpilot.mats.paths.v1', {json.dumps(json.dumps({mat: moves}))})")
    open_mats(page, "path", button="path-run")
    check("the Path tab has its own Stop, greyed", page.eval(f"!!{T('path-stop')}") and off(page, "path-stop"))
    before = places(page, "path-run", "path-stop", "path-send")
    count = runs(page)["made"]
    # A path ends by itself, worked out in a moment: a slower CPU leaves time to press Stop.
    page.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    x, y = centre_of(page, "path-run")
    stop_x, stop_y = centre_of(page, "path-stop")
    click_at(page, x, y)
    page.until(f"!{T('path-stop')}.disabled", timeout=10)
    during = places(page, "path-run", "path-stop", "path-send")
    click_at(page, stop_x, stop_y)
    page.until(f"!!{T('run-stopped')}", timeout=5)
    page.send("Emulation.setCPUThrottlingRate", {"rate": 1})
    now = runs(page)
    check("the drawn path's run is stopped at once", now["made"] == now["ended"] and now["made"] - count <= 1, now)
    check("it says so, and nothing of loops, which a path has not", text(page, "run-stopped") == "You stopped the run.",
          text(page, "run-stopped"))
    check("the Path tab's buttons keep their places", during == before, f"{before} → {during}")
    page.shot().save(os.path.join(SHOTS, "path-stopped-1366x768.png"))
    page.until(f"!{T('path-run')}.disabled", timeout=5)
    page.click(T("path-run"))
    page.until(f"!!{T('run-result')}", timeout=60)
    check("then the path runs", page.eval(f"!!{T('playback')}"))


IN_WINDOW = """(() => {{ const e = {e}, b = e.getBoundingClientRect();
  return b.bottom <= innerHeight && e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }})()"""


def in_reach(page, name):
    """Run without scrolling: small print stood in the way until 2026-12-28, and a long path."""
    for tab, button in (("run", "run-start"), ("path", "path-run"), ("path", "path-send")):
        page.go(f"{BASE}/mats")
        page.until(f"!!{T('mats-tab-' + tab)}", timeout=60)
        page.click(T("mats-tab-" + tab))
        page.until(f"!!{T(button)}", timeout=60)
        page.wait(0.5)
        check(f"{name}: {button} is in the window without scrolling", page.eval(IN_WINDOW.format(e=T(button))))
        page.shot().save(os.path.join(SHOTS, f"reach-{name.replace(' ', '-')}-{button}.png"))
    page.click(T("mats-tab-run"))
    page.wait(0.3)
    # The whole fold's height: Chrome gives what is folded away a size of its own.
    shown = f"{T('run-how')}.getBoundingClientRect().height"
    closed = page.eval(shown)
    page.eval(f"{T('run-how')}.querySelector('summary').click()")
    page.wait(0.3)
    check(f"{name}: what is real in the run is one press away, in five lines",
          closed < 40 and page.eval(shown) > 100 and page.eval(f"{T('run-hint')}.children.length") == 5, closed)


def leaving(page):
    open_mats(page, "run")
    count = runs(page)["made"]
    page.click(T("run-start"))
    page.until(f"window.__mpRuns.made === {count + 1}", timeout=10)
    page.click("document.querySelector('header a[href=\"/robot\"]')")
    page.until("location.pathname.startsWith('/robot')", timeout=30)
    page.wait(0.5)
    check("leaving the page ends the run being worked out", runs(page)["made"] == runs(page)["ended"], runs(page))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9373"))
    profile = tempfile.mkdtemp(prefix="mats-stop-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WORKERS})
        size(page, 1366, 768)
        example(page)
        if stuck_run(page, "1366x768"):
            size(page, 1280, 800)
            stuck_run(page, "1280x800")
            size(page, 390, 844)
            stuck_run(page, "390x844")
            page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
            stuck_run(page, "390x844 Thai")
            size(page, 1366, 768)
            stuck_run(page, "1366x768 Thai")
            page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
            presses(page)
            path(page)
            in_reach(page, "1366x768")
            page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
            size(page, 1280, 800)
            in_reach(page, "1280x800 Thai")
            page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
            leaving(page)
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
