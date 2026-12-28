#!/usr/bin/env python3
"""End-to-end check that leaving a page, or closing a dialog, stops the robot (ADR 0007, amendment of
2026-12-22; HubConnection.leave() in src/lib/ble/hub-connection.ts), in headless Chromium, against
the fake Bluetooth hub (./fake_debug_hub.js), which refuses a write while another is unanswered, as
Chrome does. Each time the program has just been started and the hub has not answered START yet, the
moment at which STOP used to be refused and the robot drove on:

- on the Blocks page, Mats is pressed in the top bar: another page of the site, without loading it
  again;
- on the Robots page, the calibration dialog is closed with Escape while its program starts;
- on the Blocks page, the tab is loaded again while the program runs (amendment of 2026-12-24): the
  browser asks, and the robot is stopped whichever answer is given. With nothing running, no question.

Usage: hub_leave_page.py http://127.0.0.1:3399   (CHROME names the browser)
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
from blocks_robot import CLAW, library  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
# START_USER_PROGRAM without a program id (with id 128 it is the REPL), and the last command.
STARTS = "window.__fakeHub.writes.filter(b => b[0] === 1 && b.length === 1).length"
LAST = "window.__fakeHub.writes.at(-1)?.[0]"
# Later than the 1.5 s that Disconnect waits for STOP: leaving a page waits longer.
ANSWER_MS = 2200
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail and not ok else ""), flush=True)


def prepare(page, path):
    page.go(BASE + path)
    page.eval("localStorage.clear()")
    page.eval("localStorage.setItem('matpilot.live.enabled.v1', 'off')")
    page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
    page.eval(f"localStorage.setItem('matpilot.robots.v1', {json.dumps(library(CLAW, open_id='r-claw'))})")
    page.go(BASE + path)
    page.wait(1.0)
    page.eval(f"Object.assign(window.__fakeHub, {{ startAnswerMs: {ANSWER_MS}, mark: 'the same page' }})")


def press(page, selector_js):
    """Clicks an element once it is under the pointer. One scroll may not bring it there: the Robots
    page's right-hand column is sticky and moves along with the first part of the scroll."""
    under = f"""(() => {{ const el = {selector_js}; el.scrollIntoView({{ block: 'center' }});
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }})()"""
    page.until(under, timeout=10)
    page.wait(0.3)
    page.until(under, timeout=10)
    page.click(selector_js)


def connect(page, inside="document"):
    page.click(f"{inside}.querySelector('.button-connect')")
    page.until(f"{inside}.querySelector('[data-testid=link-status]')?.dataset.status === 'ready'", timeout=30)


def judge(page, name):
    """The hub has had time to answer START, then STOP."""
    page.wait(ANSWER_MS / 1000 + 1)
    state = page.eval("(({ running, refused, mark }) => ({ running, refused, mark }))(window.__fakeHub ?? {})")
    check(f"{name}: the site was not loaded again", state.get("mark") == "the same page", json.dumps(state))
    check(f"{name}: the robot is stopped", state.get("running") is False and page.eval(LAST) == 0, f"{json.dumps(state)} last {page.eval(LAST)}")
    check(f"{name}: no write was refused", state.get("refused") == 0, json.dumps(state))
    check(f"{name}: and the hub is let go", page.eval("window.__fakeHub.linked()") is False)


def another_page(page):
    prepare(page, "/blocks")
    page.until(f"{dp.by_testid('blocks-workspace')}?.dataset.status === 'ready'", timeout=60)
    connect(page)
    run = dp.by_testid("run")
    page.until(f"!!{run} && !{run}.disabled", timeout=60)
    page.click(run)
    page.until(f"{STARTS} === 1 && window.__fakeHub.running", timeout=30)
    page.click("document.querySelector('header a[href=\"/mats\"]')")
    page.until("location.pathname.startsWith('/mats')", timeout=10)
    judge(page, "Blocks, then Mats")


def closed_dialog(page):
    prepare(page, "/robot")
    button = dp.by_testid("robot-calibrate")
    page.until(f"!!{button} && !{button}.disabled", timeout=60)
    press(page, button)
    dialog = "document.querySelector('dialog[open]')"
    page.until(f"!!{dialog}", timeout=10)
    connect(page, dialog)
    run = dp.by_testid("calibrate-run-turn")
    press(page, run)
    page.until(f"{STARTS} === 1 && window.__fakeHub.running", timeout=30)
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.until(f"!{dialog}", timeout=10)
    judge(page, "The calibration dialog closed")


def try_to_leave(page, stay):
    """Loads the page again, as closing it would end it; returns whether the browser asked. The page
    stands still while it asks, so what the hub got is read after "stay"."""
    page.send("Page.enable")
    page.next_id += 1
    page.ws.send(json.dumps({"id": page.next_id, "method": "Page.navigate", "params": {"url": BASE + "/docs"}}))
    asked = False
    page.ws.settimeout(4)
    try:
        while True:
            message = json.loads(page.ws.recv())
            if message.get("method") == "Page.javascriptDialogOpening":
                asked = message["params"]["type"] == "beforeunload"
                break
            if message.get("method") == "Page.loadEventFired":
                break
    except Exception:  # noqa: BLE001 — nothing came: no question
        pass
    finally:
        page.ws.settimeout(60)
    if asked:
        page.send("Page.handleJavaScriptDialog", {"accept": not stay})
    return asked


def closing_tab(page):
    prepare(page, "/blocks")
    page.until(f"{dp.by_testid('blocks-workspace')}?.dataset.status === 'ready'", timeout=60)
    connect(page)
    run = dp.by_testid("run")
    # Off while a program just ended is `aria-disabled` (src/lib/ble/run-guard.ts).
    ready = f"!!{run} && !{run}.disabled && {run}.getAttribute('aria-disabled') !== 'true'"
    page.until(ready, timeout=60)
    monitor = dp.by_testid("toggle-monitor")
    if page.eval(f"{monitor}.getAttribute('aria-pressed') !== 'true'"):
        page.click(monitor)
    page.eval("window.__fakeHub.startAnswerMs = 0")
    page.click(run)
    page.until(f"{STARTS} === 1 && window.__fakeHub.running", timeout=30)
    page.wait(0.5)
    check("Closing while a program runs: the browser asks", try_to_leave(page, stay=True))
    page.wait(1.0)
    state = page.eval("(({ running, refused, mark }) => ({ running, refused, mark }))(window.__fakeHub ?? {})")
    check("Stay: the robot is stopped", state.get("running") is False and page.eval(LAST) == 0, json.dumps(state))
    check("Stay: the same page, still connected", state.get("mark") == "the same page" and page.eval("window.__fakeHub.linked()"), json.dumps(state))
    check("Stay: the log says why", page.eval("document.body.textContent.includes('about to close')"))
    page.until(ready, timeout=10)
    page.click(run)
    page.until(f"{STARTS} === 2 && window.__fakeHub.running", timeout=30)
    check("Run works again", True)
    page.click("document.querySelector('.button-stop')")
    page.until("!window.__fakeHub.running", timeout=10)
    page.wait(0.5)
    check("Nothing runs: the browser does not ask", not try_to_leave(page, stay=False))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9392"))
    profile = tempfile.mkdtemp(prefix="hub-leave-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        with open(os.path.join(HERE, "fake_debug_hub.js"), encoding="utf-8") as handle:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": handle.read()})
        for step in (another_page, closed_dialog, closing_tab):
            try:
                step(page)
            except Exception as error:  # noqa: BLE001 — a step that cannot go on fails, the other still runs
                check(f"{step.__name__} ran to its end", False, repr(error))
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
