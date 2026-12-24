#!/usr/bin/env python3
"""End-to-end check of the ESP32 bench (/lab/esp32), on the built site, in headless Chromium, with a
pretend board behind Web Serial (fake_esp32.js; no real port is ever opened, and nothing leaves the
machine):

- the page: in no menu, not in the sitemap, noindex; what it says before Connect; Stop always there;
- Connect to MicroPython: version, chip, memory; the first run, a count on the screen; a pin's On,
  Off and Blink, read back each time (the pretend board has no light); a pin read live, a program with an error, an example that ends, Stop, Disconnect: the pins off after each;
- a program that Ctrl-C does not stop: the board is restarted, and the page says so;
- not MicroPython: another program that says a few words and then nothing, an empty board, a board
  that says nothing; an empty list; a board that restarts as the port opens;
- the cable pulled while a program runs, and leaving the page while one runs;
- the report: what happened, without the board's own words; no soft reset, ever;
- Thai, a phone's width (390 px: nothing wider than the screen), dark, and no console errors;
- a browser without Web Serial.

Screenshots go to E2E_SHOTS, or a new temporary folder.

Usage: esp32_bench.py http://127.0.0.1:3352   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "scripts", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3352"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="esp32-bench-shots-")
T = dp.by_testid
FAKE = open(os.path.join(HERE, "fake_esp32.js"), encoding="utf-8").read()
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


def press(testid):
    PAGE.eval(f"{T(testid)}?.scrollIntoView({{ block: 'center' }})")
    PAGE.wait(0.15)
    PAGE.click(T(testid))


def text(testid):
    return PAGE.eval(f"{T(testid)}?.textContent.replace(/\\u00a0/g, ' ').trim() ?? null")


def board(js):
    return PAGE.eval(f"(() => {{ const b = window.__board; {js} }})()")


def status(name, timeout=10):
    return wait_for(f"{T('bench-status')}?.dataset.status === {json.dumps(name)}", timeout)


def last(end, pins, timeout=10):
    return wait_for(f"{T('bench-last')}?.dataset.end === {json.dumps(end)}"
                    f" && {T('bench-last')}?.dataset.pins === {json.dumps(pins)}", timeout)


def ended():
    return PAGE.eval(f"[{T('bench-last')}?.dataset.end, {T('bench-last')}?.dataset.pins]")


def choose(testid, value):
    PAGE.set_value(testid, value, kind="HTMLSelectElement", event="change")


def open_page(locale="en", width=1280, height=900, **kind):
    PAGE.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    PAGE.go(f"{BASE}/lab/esp32")
    PAGE.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    PAGE.go(f"{BASE}/lab/esp32")
    PAGE.until(f"!!{T('bench-connect')} && !{T('bench-connect')}.disabled")
    if kind:
        board(f"Object.assign(b, {json.dumps(kind)})")


def connect(until="ready", timeout=25):
    press("bench-connect")
    return status(until, timeout)


def shoot(name):
    PAGE.wait(0.3)
    PAGE.shot(beyond=True).save(os.path.join(SHOTS, f"{name}.png"))


def run(page):
    global PAGE
    PAGE = page
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE})

    # --- The page itself --------------------------------------------------------------------------
    open_page()
    check("noindex", page.eval("document.querySelector('meta[name=robots]')?.content") == "noindex, nofollow")
    check("in no menu", page.eval("![...document.querySelectorAll('header a, footer a')].some((a) => a.href.includes('/lab/'))"))
    check("not in the sitemap", "/lab/" not in page.eval("fetch('/sitemap.xml').then((r) => r.text())"))
    before = text("bench-before") or ""
    check("before Connect: it may restart the board, and a board in use is not for this",
          "may restart the board" in before and "Do not use one that has a job at home" in before, before)
    check("Stop is there and off while nothing runs", page.eval(f"{T('bench-stop')}.disabled === true"))
    install = f"{T('bench-install')}"
    check("installing is explained: it erases, and the link is MicroPython's own",
          "erases everything" in (text("bench-install") or "")
          and page.eval(f"[...{install}.querySelectorAll('a')].every((a) => new URL(a.href).hostname.endsWith('micropython.org')"
                        " && a.target === '_blank' && a.rel === 'noopener noreferrer')"))
    shoot("start-en-1280")

    # --- MicroPython ------------------------------------------------------------------------------
    check("Connect finds MicroPython", connect())
    facts = text("bench-facts") or ""
    check("version, chip and memory", all(w in facts for w in ("MicroPython 1.29.0", "ESP32", "163 KB", "Silicon Labs CP210x")), facts)
    check("only the likely ports are listed", board("return b.filters[0]") == 5)
    check("no restart was seen as the port opened", "did not seem to restart" in (text("bench-opened") or ""))
    check("no light is promised: some boards have one, yours may not",
          "yours may not" in (text("bench-card-light") or "") and "220 to 330 ohms" in (text("bench-card-light") or ""))
    press("bench-count")
    check("the first run shows on the screen: which board it is, and a count",
          wait_for(f"/Hello from Generic ESP32 module with ESP32\\n1\\n2\\n3/.test({T('bench-output-count')}.textContent)"), text("bench-output-count"))
    shoot("count-en-1280")
    press("bench-stop")
    check("and Stop ends it: it used no pins", last("stopped", "none"), ended())
    check("the light starts on pin 2", page.eval(f"{T('bench-light-pin')}.value") == "2")
    check("the flash's and the cable's pins are not offered",
          page.eval(f"[...{T('bench-light-pin')}.options].every((o) => ![0, 1, 3, 6, 7, 8, 9, 10, 11, 34].includes(Number(o.value)))"))

    press("bench-light-on")
    check("On: the pin is on, and stays on", wait_for("window.__board.on.has(2)") and "Pin 2 is switched on" in (text("bench-bar") or ""), text("bench-bar"))
    check("and is read back", wait_for(f"{T('bench-back')}?.textContent.includes('Pin 2 is on, and reads back 1.')"), text("bench-back"))
    press("bench-light-blink")
    check("Blink takes over from On", wait_for(f"{T('bench-bar')}.textContent.includes('Blinking pin 2')")
          and wait_for(f"{T('bench-back')}?.textContent.includes('Pin 2 is off, and reads back 0.')"), text("bench-bar"))
    shoot("blink-en-1280")
    press("bench-light-off")
    check("Off: the pin is off, read back, and the board said so", last("finished", "off") and board("return b.on.size") == 0
          and "Pin 2 is off, and reads back 0." in (text("bench-back") or ""), (ended(), text("bench-back")))
    check("the page's own pins-off came after each", board("return b.log.filter((l) => l === 'pins off').length") == 3, board("return b.log"))
    press("bench-light-off")
    check("Off with nothing running is a program that ends", last("finished", "off"), ended())
    board("b.held = true")
    press("bench-light-on")
    check("a pin that something holds: the page says that it reads wrong", wait_for(f"{T('bench-back')}?.textContent.includes('It should read back 1.')"), text("bench-back"))
    press("bench-stop")
    last("stopped", "off")
    board("b.held = false")

    press("bench-read-start")
    check("a pin is read live", wait_for(f"{T('bench-value')}?.textContent.includes('Pin 0 reads 1')"), text("bench-value"))
    board("b.level = 0")
    check("and changes as it does", wait_for(f"{T('bench-value')}?.textContent.includes('reads 0')"), text("bench-value"))
    shoot("read-en-1280")
    press("bench-stop")
    check("Stop ends it", status("ready") and last("stopped", "off"), ended())

    page.set_value("bench-source", "from machine import Pin\nlight = Pin(2, Pin.OUT, value=1)\nprint(1 / 0)\n", kind="HTMLTextAreaElement")
    press("bench-run")
    check("an error in the program: said, with its line, and the pins off", last("error", "off"), ended())
    error = text("bench-last") or ""
    check("without the page's own lines", "line 3" in error and "ZeroDivisionError" in error and "stdin" not in error, error)
    check("what it printed before is there", "before" in (text("bench-output-program") or ""))
    shoot("error-en-1280")

    check("and no other card shows it", (text("bench-output-count") or "") == "Nothing yet.", text("bench-output-count"))

    choose("bench-example", "blink")
    choose("bench-example", "count")
    check("an example fills the box", "counts to 10" in page.eval(f"{T('bench-source')}.value"))
    press("bench-run")
    check("and runs to its end", last("finished", "none", 15) and "10" in (text("bench-output-program") or ""), ended())

    board("b.deaf = true")
    press("bench-light-blink")
    status("running")
    page.wait(0.6)
    press("bench-stop")
    check("a program that does not stop: the board is restarted, and the page says so",
          status("ready", 20) and last("stuck", "restarted"), ended())
    check("once, into its own program", board("return b.resets") == 1 and "BOOT LOADER" not in board("return b.log"))
    shoot("restarted-en-1280")
    board("b.deaf = false")

    leave = "[...document.querySelectorAll('[data-testid=bench-card-connect] button')].find((b) => b.textContent.includes('Disconnect'))"
    page.eval(f"{leave}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.15)
    page.click(leave)
    check("Disconnect", status("idle"))
    check("RTS goes off before DTR", board("return b.log.slice(-3)") == ["DTR on, RTS off", "DTR off, RTS off", "close"], board("return b.log.slice(-3)"))
    check("MicroPython was never soft-reset", board("return b.softResets") == 0)
    report = page.eval(f"{T('bench-report-text')}.value")
    check("the report says what happened", all(w in report for w in ("run: blink, pin 2", "ZeroDivisionError", "it did not stop", "disconnected")), report)
    page.send("Browser.grantPermissions", {"permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"], "origin": BASE})
    press("bench-copy")
    check("and is copied", wait_for(f"{T('bench-card-report')}?.textContent.includes('Report copied')"))

    # --- The cable, the page left -----------------------------------------------------------------
    connect()
    press("bench-light-blink")
    status("running")
    page.wait(0.5)
    board("b.unplug()")
    check("the cable pulled while a program runs: the pins are not known", status("idle") and last("lost", "unknown"), ended())
    shoot("unplugged-en-1280")

    open_page()
    connect()
    press("bench-light-on")
    wait_for("window.__board.on.has(2)")
    page.eval("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
    check("leaving the page stops the program and closes the port",
          wait_for("window.__board.on.size === 0 && window.__board.log.at(-1) === 'close'"), board("return b.log"))

    # --- Not MicroPython --------------------------------------------------------------------------
    open_page(kind="at")
    check("another program that says nothing when asked", connect("other"))
    other = text("bench-other") or ""
    check("is said plainly, with the chip", page.eval(f"{T('bench-other')}.dataset.guess") == "other-program"
          and "not running MicroPython, or it did not answer" in other and "name the chip: ESP32." in other, other)
    check("what it sent is shown", "2nd stage bootloader" in (text("bench-seen") or ""))
    check("what to do next is there, and installing is open", "What to do next" in other and page.eval(f"{install}.open"))
    check("no program can be started", page.eval(f"[{T('bench-run')}, {T('bench-light-on')}, {T('bench-read-start')}].every((b) => b.disabled)"))
    report = page.eval(f"{T('bench-report-text')}.value")
    check("its report has the chip's own words and counts the others",
          "ets Jun  8 2016 00:22:57" in report and "(and 2 other lines" in report and "Loaded app" not in report, report)
    shoot("other-en-1280")
    resets = board("return b.resets")
    press("bench-again")
    check("Restart and listen again", wait_for(f"{T('bench-status')}.dataset.status === 'other'", 15) and wait_for(f"window.__board.resets === {resets + 1}"))

    open_page(kind="empty")
    check("an empty board", connect("other") and page.eval(f"{T('bench-other')}.dataset.guess") == "empty")
    shoot("empty-en-1280")
    open_page(kind="dead")
    check("a board that says nothing at all", connect("other") and page.eval(f"{T('bench-other')}.dataset.guess") == "silent")

    open_page(hidden=True)
    press("bench-connect-every")
    check("an empty list: the cable is named", wait_for(f"{T('bench-problem')}?.textContent.includes('the cable only charges')"))
    check("Show every port asks for all of them", board("return b.filters[0]") == 0)

    open_page(restartsOnOpen=True)
    check("a board that restarts as the port opens", connect() and "restarted when the port opened" in (text("bench-opened") or ""), text("bench-opened"))

    # --- Thai, a phone's width, dark --------------------------------------------------------------
    for locale, width, dark in (("en", 390, False), ("th", 390, False), ("th", 1280, True)):
        where = f"{locale} {width} px{' dark' if dark else ''}"
        page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark" if dark else "light"}]})
        open_page(locale, width, kind="at")
        connect("other")
        shoot(f"other-{locale}-{width}{'-dark' if dark else ''}")
        check(f"{where}: nothing is wider than the screen", page.eval("document.documentElement.scrollWidth <= innerWidth"),
              page.eval("document.documentElement.scrollWidth"))
        open_page(locale, width)
        connect()
        press("bench-light-blink")
        wait_for(f"!!{T('bench-back')}")
        shoot(f"running-{locale}-{width}{'-dark' if dark else ''}")
        check(f"{where}: Stop is on the screen from the page's end", page.eval(
            "(() => { scrollTo(0, 1e6); const r = document.querySelector('[data-testid=bench-stop]').getBoundingClientRect();"
            " return r.top >= 0 && r.bottom <= innerHeight; })()"))
        press("bench-stop")
        check(f"{where}: Stop", last("stopped", "off"), ended())
    check("Thai words", "บอร์ดบอกว่าขาที่ใช้ปิดแล้ว" in (text("bench-last") or ""), text("bench-last"))
    page.send("Emulation.setEmulatedMedia", {"features": []})

    # --- No Web Serial ----------------------------------------------------------------------------
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": "delete Navigator.prototype.serial;"})
    page.go(f"{BASE}/lab/esp32")
    check("a browser without Web Serial is told so", wait_for(f"!!{T('bench-unsupported')}") and page.eval(f"{T('bench-connect')}.disabled"))
    print(f"screenshots in {SHOTS}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9352"))
    profile = tempfile.mkdtemp(prefix="esp32-bench-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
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
