#!/usr/bin/env python3
"""End-to-end check that a second press of Stop never starts the robot again (ADR 0007, amendment
of 2026-12-22; src/lib/ble/run-guard.ts), in headless Chromium, against the pretend USB hub
(./fake_usb_hub.js). Run and Stop share one place on the Blocks and the Program pages, so each
press here goes to the place where Stop was, whatever is there by then:

- Stop pressed twice, 250 ms and 600 ms apart, with a hub that answers Stop after 5, 200 or 900 ms:
  one start in all, and nothing runs at the end;
- Stop pressed on and on, every 250 ms for 3 s, or with Enter held down on it: nothing starts, and
  the keyboard's focus stays there;
- a press just after the program ended by itself starts nothing;
- Debug beside it is off as long as Run is (the Blocks page);
- Run is back about a second after the last press, and a press then starts the program.

Usage: hub_stop_twice.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
RUN = dp.by_testid("run")
DEBUG = dp.by_testid("debug")
STOP = dp.by_text("button", "Stop")


def on(button):
    """A button that a press can use: neither disabled nor off for a moment after Stop."""
    return f"(!!{button} && !{button}.disabled && {button}.ariaDisabled !== 'true')"


# Starting a program: START_USER_PROGRAM without a program id (with id 128 it is the REPL).
STARTS = "window.__fakeHub.commands.filter(c => c[0] === 1 && c.length === 1).length"
LAST = "window.__fakeHub.commands.at(-1)[0]"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail and not ok else ""), flush=True)


def press(page, at):
    """A real mouse press at a place on the screen, whatever is there."""
    for kind in ("mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": at[0], "y": at[1], "button": "left",
                                               "buttons": 1 if kind == "mousePressed" else 0, "clickCount": 1})


def middle(page, selector):
    box = page.rect(selector)
    return box[0] + box[2] / 2, box[1] + box[3] / 2


def start(page):
    page.until(on(RUN), timeout=60)
    before = page.eval(STARTS)
    press(page, middle(page, RUN))
    page.until(f"!!{STOP} && {STARTS} === {before + 1}", timeout=60)
    page.wait(0.3)


def one_page(page, path):
    name = path.strip("/")
    page.go(BASE + path)
    page.eval("localStorage.clear()")
    page.eval("localStorage.setItem('matpilot.live.enabled.v1', 'off')")
    page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
    page.go(BASE + path)
    if path == "/blocks":
        page.until(f"{dp.by_testid('blocks-workspace')}?.dataset.status === 'ready'", timeout=60)
    page.until(f"!!{dp.by_testid('connect-usb')} && !{dp.by_testid('connect-usb')}.disabled", timeout=60)
    page.wait(0.8)
    page.click(dp.by_testid("connect-usb"))
    page.until(on(RUN), timeout=60)
    for answer_ms, apart_ms in ((5, 250), (200, 250), (200, 600), (900, 250), (900, 1100)):
        page.eval(f"window.__fakeHub.stopMs = {answer_ms}")
        start(page)
        before = page.eval(STARTS)
        at = middle(page, STOP)
        press(page, at)
        page.wait(apart_ms / 1000)
        press(page, at)
        page.wait(max(0, answer_ms - apart_ms) / 1000 + 0.6)
        again = page.eval(STARTS) - before
        check(f"{name}: Stop twice, {apart_ms} ms apart, the hub answering after {answer_ms} ms: it stays stopped",
              again == 0 and page.eval(f"!{STOP}") and page.eval(LAST) == 0, f"{again} more starts")
        if page.eval(f"!!{STOP}"):
            page.click(STOP)
    page.eval("window.__fakeHub.stopMs = 200")
    # Pressed on and on, as a frightened child does.
    start(page)
    before = page.eval(STARTS)
    at = middle(page, STOP)
    for _ in range(12):
        press(page, at)
        page.wait(0.25)
    again = page.eval(STARTS) - before
    check(f"{name}: Stop pressed on and on for 3 s: it stays stopped", again == 0 and page.eval(f"!{STOP}"), f"{again} more starts")
    if page.eval(f"!!{STOP}"):
        page.click(STOP)
    # Enter held down on Stop: the key repeats, and each repeat presses the button.
    start(page)
    before = page.eval(STARTS)
    page.eval(f"{STOP}.focus()")
    for i in range(50):
        page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13, "text": "\r", "autoRepeat": i > 0})
        page.wait(0.05)
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    again = page.eval(STARTS) - before
    check(f"{name}: Enter held down on Stop for 2.5 s: it stays stopped", again == 0 and page.eval(f"!{STOP}"), f"{again} more starts")
    check(f"{name}: and the keyboard's focus stays on the button", page.eval(f"document.activeElement === {RUN}"))
    if page.eval(f"!!{STOP}"):
        page.click(STOP)
    page.eval("window.__fakeHub.stopMs = 5")
    # The program ends by itself; the press was meant for Stop.
    start(page)
    before = page.eval(STARTS)
    at = middle(page, STOP)
    page.eval("window.__fakeHub.finish()")
    page.until(f"!!{RUN}", timeout=10)
    off = not page.eval(f"{on(RUN)} || {on(DEBUG)}" if path == "/blocks" else on(RUN))
    press(page, at)
    page.wait(0.4)
    check(f"{name}: a press just after the program ended starts nothing", page.eval(STARTS) == before and page.eval(f"!{STOP}"))
    check(f"{name}: Run is off meanwhile" + (", and Debug" if path == "/blocks" else ""), off)
    if page.eval(f"!!{STOP}"):
        page.click(STOP)
    page.until(on(RUN), timeout=5)
    if path == "/blocks":
        check("blocks: Debug is back with Run", page.eval(on(DEBUG)))
    before = page.eval(STARTS)
    press(page, middle(page, RUN))
    page.until(f"!!{STOP} && {STARTS} === {before + 1}", timeout=30)
    check(f"{name}: a moment later Run runs the program again", True)
    page.click(STOP)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9391"))
    profile = tempfile.mkdtemp(prefix="hub-stop-twice-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        with open(os.path.join(HERE, "fake_usb_hub.js"), encoding="utf-8") as handle:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": handle.read()})
        for path in ("/blocks", "/program"):
            try:
                one_page(page, path)
            except Exception as error:  # noqa: BLE001 — a page that cannot go on fails, the other still runs
                check(f"{path} ran to its end", False, repr(error))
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
