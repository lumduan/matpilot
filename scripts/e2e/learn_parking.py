#!/usr/bin/env python3
"""End-to-end check of Learn unit 12 (the parking sensor, ADR 0022) on the built site, in headless
Chromium: its levels load their own robot (claw-bot-parking.ldr), run in the simulation's worker,
and pass with their solutions; the claw robot's levels still load theirs.

Usage: learn_parking.py http://127.0.0.1:3399   (CHROME names the browser)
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
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def workspace(blocks):
    """A program: "when the program starts" with `blocks` under it, chained."""
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [first]}}


BACK_UP = [
    {"type": "mp_move_start", "fields": {"DIRECTION": "BACKWARD"}},
    {"type": "mp_wait_until", "inputs": {"CONDITION": {"block": {
        "type": "mp_sensor_closer", "fields": {"PORT": "F"},
        "inputs": {"DISTANCE": {"shadow": {"type": "math_number", "fields": {"NUM": 100}}}}}}}},
    {"type": "mp_move_stop"},
]


def set_program(page, ident, program):
    """Leaves a program in a level, as the page keeps it (progress in this browser)."""
    progress = {"levels": {ident: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")


def open_level(page, ident):
    page.go(f"{BASE}/learn/{ident}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def run_level(page):
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    page.wait(0.8)
    return page.eval(f"{T('learn-result')}.dataset.result"), page.eval(f"{T('learn-result')}.textContent")


def run(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-map')} || !!document.querySelector('.learn-bubbles')", timeout=30)
    page.eval("localStorage.clear()")

    # 12-1 with its solution: it backs up to the wall on all three versions of the mat.
    set_program(page, "parking-1", workspace(BACK_UP))
    open_level(page, "parking-1")
    check("12-1 shows the parking robot (its model is claw-bot-parking.ldr)",
          page.eval("performance.getEntriesByType('resource').some(e => e.name.endsWith('/vendor/learn/claw-bot-parking.ldr'))"))
    result, words = run_level(page)
    check("12-1's solution passes on every version of the mat", result == "pass", words)

    # 12-3 as it starts: driving the wrong way fails.
    page.eval("localStorage.clear()")
    open_level(page, "parking-3")
    result, words = run_level(page)
    check("12-3's starting program fails", result == "fail", words)

    # 12-4: choose B and run: the robot stops in B.
    page.eval("localStorage.clear()")
    open_level(page, "parking-4")
    page.click(T("learn-choice-b"))
    result, words = run_level(page)
    check("12-4: the robot stops where the answer says", result == "pass", words)

    # A level of another unit still loads the claw robot alone.
    page.eval("performance.clearResourceTimings()")
    open_level(page, "moves-1")
    names = page.eval("JSON.stringify(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('/vendor/learn/')))")
    check("1-1 uses the claw robot, without the parking sensor",
          "claw-bot.ldr" in names and "parking" not in names, names)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9363"))
    profile = tempfile.mkdtemp(prefix="parking-e2e-")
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
