#!/usr/bin/env python3
"""How long MatPilot's pages take on a slow computer: headless Chromium with its CPU slowed down
(DevTools' CPU throttling), each page opened in a fresh profile, so nothing is cached. For each
page it prints the time until the page is usable (its own sign of being ready, below), the time
the main thread was blocked by long tasks (over 50 ms) until then, and the JavaScript and
WebAssembly it downloaded. A maintainer's measurement, not a pass/fail test.

Usage: slow_laptop.py http://127.0.0.1:3399 [rate ...]   (rates default to 1 4 6; CHROME names
the browser)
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
RATES = [float(r) for r in sys.argv[2:]] or [1, 4, 6]
T = dp.by_testid

# Each page, and what says it is usable.
PAGES = [
    ("home", "/", "document.readyState === 'complete' && !!document.querySelector('main')"),
    ("blocks", "/blocks", "document.querySelectorAll('.blocks-workspace .blocklyBlockCanvas .blocklyDraggable').length > 0"),
    ("learn map", "/learn", f"!!{T('learn-map')} && document.querySelectorAll('.learn-map img').length > 0"),
    ("a level (3D ready)", "/learn/claw-1", f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled"),
    ("robots", "/robots", "document.readyState === 'complete' && !!document.querySelector('.studio-bar')"),
    ("mats", "/mats", "document.readyState === 'complete' && !!document.querySelector('.studio-bar')"),
    ("docs", "/docs", "document.readyState === 'complete' && !!document.querySelector('h1')"),
]

OBSERVE = """window.__long = 0; new PerformanceObserver(list => { for (const e of list.getEntries()) window.__long += Math.max(0, e.duration - 50); })
  .observe({type: 'longtask', buffered: true});"""
BYTES = """performance.getEntriesByType('resource').filter(e => /\\.(m?js|wasm)(\\?|$)/.test(e.name))
  .reduce((sum, e) => sum + (e.encodedBodySize || e.transferSize || 0), 0)"""


def browser(port, profile):
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    process = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
            break
        except OSError:
            time.sleep(0.1)
    request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
    page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
    # A slowed page can keep the main thread busy past the helper's 60 s socket wait.
    waited = page.wait

    def wait(seconds):
        waited(seconds)
        page.ws.settimeout(300)

    page.wait = wait
    page.ws.settimeout(300)
    return process, page


def measure(rate, path, ready, extra=None):
    port = int(os.environ.get("E2E_PORT", "9367"))
    profile = tempfile.mkdtemp(prefix="slow-")
    process, page = browser(port, profile)
    try:
        page.ws.settimeout(300)
        page.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": OBSERVE})
        started = time.time()
        page.send("Page.navigate", {"url": BASE + path})
        deadline = started + 180
        while time.time() < deadline:
            try:
                if page.eval(ready):
                    break
            except RuntimeError:
                pass
            page.wait(0.1)
        else:
            return None
        usable = time.time() - started
        page.wait(0.5)
        result = {"usable": usable, "blocked": page.eval("window.__long") / 1000, "mb": page.eval(BYTES) / 1e6}
        if extra:
            result.update(extra(page))
        return result
    finally:
        process.terminate()
        process.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)


def run_level(page):
    """Press Run on the level and time it to the result (the simulation in its worker)."""
    started = time.time()
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    return {"run": time.time() - started}


def next_level(rate):
    """A level, then back to the map and the next level without reloading the page: what a child
    does, and what keeps the robot's model read once (src/lib/ldraw/view3d.ts)."""
    port = int(os.environ.get("E2E_PORT", "9367"))
    profile = tempfile.mkdtemp(prefix="slow-")
    process, page = browser(port, profile)
    ready = f"location.pathname === '/learn/claw-2' && {T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled"
    try:
        page.ws.settimeout(300)
        page.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        page.go(BASE + "/learn/claw-1")
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=300)
        page.click(T("learn-map-link"))
        page.until("!!document.querySelector('a[href=\"/learn/claw-2\"]')", timeout=120)
        page.eval("document.querySelector('a[href=\"/learn/claw-2\"]').scrollIntoView({block: 'center'})")
        page.wait(0.5)
        started = time.time()
        page.click("document.querySelector('a[href=\"/learn/claw-2\"]')")
        page.until(ready, timeout=300)
        return time.time() - started
    finally:
        process.terminate()
        process.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    print(f"{'page':22} {'CPU':>5} {'usable s':>9} {'blocked s':>10} {'JS+wasm MB':>11} {'run s':>7}")
    for name, path, ready in PAGES:
        for rate in RATES:
            extra = run_level if path.startswith("/learn/") else None
            result = measure(rate, path, ready, extra)
            if result is None:
                print(f"{name:22} {rate:>4.0f}x {'not ready in 180 s':>20}")
                continue
            run = f"{result['run']:7.1f}" if "run" in result else ""
            print(f"{name:22} {rate:>4.0f}x {result['usable']:9.1f} {result['blocked']:10.1f} {result['mb']:11.2f} {run}")
    for rate in RATES:
        print(f"{'next level (no reload)':22} {rate:>4.0f}x {next_level(rate):9.1f}")


if __name__ == "__main__":
    main()
