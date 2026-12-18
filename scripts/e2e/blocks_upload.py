#!/usr/bin/env python3
"""End-to-end check of Upload on the Blocks page (upload only, the maintainer's ask of
2026-12-18; ADR 0007, amendment of 2026-12-18), in headless Chromium, against a pretend USB hub
(./fake_usb_hub.js, put into the page before its scripts, which keeps every command the page sends
and has a centre button and slots of its own):

- Upload is off until a hub is connected, beside Run;
- it sends the program without START_USER_PROGRAM, and says which slot it went to, from the hub's
  status ("slot 1 of 5"); another slot chosen on the hub, the next Upload says that one;
- the hub's centre button starts it: the page shows it running and Stop stops it (STOP sent);
- with No robot, Upload asks which robot first, as Run does (ADR 0016, amendment of 2026-12-18),
  and Cancel sends nothing;
- Thai, and a phone's width (the button shows its picture only, and nothing scrolls sideways).

Usage: blocks_upload.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS=<dir> keeps
screenshots; FONTCONFIG_FILE may name a fontconfig with a Thai font, for the Thai screenshots)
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
from blocks_robot import CLAW, ROVER, library  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = os.environ.get("E2E_SHOTS")
results = []

UPLOAD = dp.by_testid("upload")
RUN = dp.by_testid("run")
NOTICE = dp.by_testid("uploaded-notice")
QUESTION = "document.querySelector('dialog[open][data-testid=robot-question]')"
COMMANDS = "window.__fakeHub.commands.map(c => c[0])"
# Starting a program: START_USER_PROGRAM without a program id (with id 128 it is the REPL).
STARTS = "window.__fakeHub.commands.filter(c => c[0] === 1 && c.length === 1).length"
WRITES = "window.__fakeHub.commands.filter(c => c[0] === 3 || c[0] === 4).length"
STOP_BUTTON = dp.by_text("button", "Stop")


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def fresh(page, robots, locale="en"):
    """/blocks with a new program, the given robots and the live values off."""
    page.go(f"{BASE}/blocks")
    page.eval("localStorage.clear()")
    page.eval("localStorage.setItem('matpilot.live.enabled.v1', 'off')")
    page.eval("localStorage.setItem('matpilot.blocks.python-panel.v1', 'closed')")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    if robots:
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {json.dumps(robots)})")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.by_testid('blocks-workspace')}?.dataset.status === 'ready'", timeout=60)
    page.wait(0.8)


def connect(page):
    page.click(dp.by_testid("connect-usb"))
    page.until(f"{dp.by_testid('link-status')}?.dataset.status === 'ready' && !{UPLOAD}.disabled", timeout=60)


def upload(page):
    before = page.eval(WRITES)
    page.click(UPLOAD)
    page.until(f"!!{NOTICE} && {WRITES} > {before}", timeout=60)
    page.wait(0.3)


def uploads(page):
    fresh(page, library(CLAW, ROVER, open_id="r-claw"))
    check("Upload is beside Run, off until a hub is connected",
          page.eval(f"!!{UPLOAD} && {UPLOAD}.disabled && {UPLOAD}.parentElement === {RUN}.parentElement"))
    check("its words say what it does", "without running it" in page.eval(f"{UPLOAD}.title"))
    connect(page)
    upload(page)
    commands = page.eval(COMMANDS)
    check("Upload sends the program: clear the size, the data, the size", commands[:1] == [3] and commands[-1] == 3 and 4 in commands,
          json.dumps(commands))
    check("and never START_USER_PROGRAM", page.eval(STARTS) == 0, json.dumps(page.eval("window.__fakeHub.commands.map(c => c.slice(0, 2))")))
    text = page.eval(f"{NOTICE}.textContent")
    check("the page says which slot: slot 1 of 5, and to press the centre button",
          "slot 1 of 5" in text and "centre button" in text, text)
    check("the status line says it is sent, not started", "not started" in page.eval(f"{dp.by_testid('program-status')}.textContent"))
    check("Run is still there, and nothing runs", page.eval(f"!!{RUN} && !{STOP_BUTTON}"))
    shot(page, "en-desktop-uploaded")
    page.click(dp.by_testid("toggle-monitor"))
    page.wait(0.5)
    check("the Monitor notes it", page.eval("document.body.textContent.includes('Program sent to slot 1, not started.')"))
    page.click(dp.by_testid("toggle-monitor"))
    # Another slot chosen on the hub: the next Upload says that one.
    page.eval("window.__fakeHub.selectSlot(2)")
    page.wait(0.3)
    upload(page)
    text = page.eval(f"{NOTICE}.textContent")
    check("another slot chosen on the hub: Upload says slot 3 of 5", "slot 3 of 5" in text, text)
    # The hub's centre button starts it.
    started = page.eval("window.__fakeHub.pressCentre()")
    page.until(f"!!{STOP_BUTTON}", timeout=10)
    check("the hub's centre button starts it: the page shows it running", started and page.eval(f"!!{STOP_BUTTON}"))
    check("and the sent notice goes", not page.eval(f"!!{NOTICE}"))
    check("Upload is off while it runs", page.eval(f"{UPLOAD}.disabled"))
    page.click(STOP_BUTTON)
    page.until(f"!!{RUN} && !{RUN}.disabled", timeout=20)
    check("Stop stops it (STOP sent)", page.eval(COMMANDS)[-1] == 0)


def question(page):
    fresh(page, library(CLAW, ROVER, open_id="r-claw"))
    page.set_value("robot-picker-select", "", kind="HTMLSelectElement", event="change")
    page.wait(0.5)
    connect(page)
    page.click(UPLOAD)
    page.until(f"!!{QUESTION}", timeout=10)
    check("with No robot, Upload asks which robot first", True)
    page.click(dp.by_testid("robot-question-cancel"))
    check("Cancel sends nothing", page.eval(WRITES) == 0 and not page.eval(f"!!{NOTICE}"))
    page.click(UPLOAD)
    page.until(f"!!{QUESTION}", timeout=10)
    page.click(f"{QUESTION}.querySelector('[data-robot=r-claw]')")
    page.until(f"!!{NOTICE}", timeout=60)
    check("a robot chosen there: the program is sent for it, and not started",
          page.eval(f"{dp.by_testid('robot-picker-select')}.value") == "r-claw" and page.eval(STARTS) == 0)


def thai_and_phone(page):
    fresh(page, library(CLAW, open_id="r-claw"), locale="th")
    check("Thai: the button says ส่งเข้าฮับ", "ส่งเข้าฮับ" in page.eval(f"{UPLOAD}.textContent"))
    connect(page)
    upload(page)
    text = page.eval(f"{NOTICE}.textContent")
    check("Thai: the notice says the slot and the centre button", "ช่องโปรแกรมที่ 1" in text and "ปุ่มกลาง" in text, text)
    shot(page, "th-desktop-uploaded")
    for locale in ("en", "th"):
        size(page, 390, 844)
        fresh(page, library(CLAW, open_id="r-claw"), locale=locale)
        box = page.rect(UPLOAD)
        wide = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"{locale}, 390 px: Upload is on screen and nothing scrolls sideways",
              box and box[0] >= 0 and box[0] + box[2] <= 390 and wide <= 0, f"{box} {wide}")
        check(f"{locale}, 390 px: Upload shows its picture only", page.eval(f"{UPLOAD}.querySelector('.button-text').getBoundingClientRect().width") <= 1)
        connect(page)
        upload(page)
        notice = page.rect(NOTICE)
        check(f"{locale}, 390 px: the notice fits", notice and notice[0] >= 0 and notice[0] + notice[2] <= 390, f"{notice}")
        shot(page, f"{locale}-phone-uploaded")
    size(page, dp.WIDTH, dp.HEIGHT)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9376"))
    profile = tempfile.mkdtemp(prefix="blocks-upload-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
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
        with open(os.path.join(HERE, "fake_usb_hub.js"), encoding="utf-8") as handle:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": handle.read()})
        for step in (uploads, question, thai_and_phone):
            try:
                step(page)
            except Exception as error:  # noqa: BLE001 — a step that cannot go on fails, the others still run
                check(f"{step.__name__} ran to its end", False, repr(error))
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
