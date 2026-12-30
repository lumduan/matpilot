#!/usr/bin/env python3
"""
A level on a slow line (ADR 0056), on a phone: the level's own picture stands where the robot will be
long before the robot is drawn, the blocks come before what draws the robot, and no other page is
fetched ahead. On a quick line the pages it links to are fetched ahead once the blocks are there.

    CHROME=... uv run --with websocket-client --with pillow python scripts/e2e/learn_slow_line.py http://127.0.0.1:3400
"""

import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3400"
SHOTS = os.environ.get("E2E_SHOTS", "/tmp/learn-slow-line")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS" if ok else "FAIL"), name, "" if ok else f"— {detail}", flush=True)


# When each thing was first seen on the page, in its own milliseconds.
WATCH = """window.__seen = {}; setInterval(() => {
  const seen = window.__seen, note = (name, there) => { if (there && !(name in seen)) seen[name] = Math.round(performance.now()); };
  const first = document.querySelector('.mat-3d-first');
  note('picture', first && first.complete && first.naturalWidth > 0);
  note('blocks', document.querySelector('.learn-blocks .blocklyBlockCanvas .blocklyDraggable'));
  note('robot', document.querySelector('[data-testid=mat-3d][data-status=ready]'));
}, 50)"""
# The pages fetched ahead, and when: Next.js asks for them with _rsc in their address.
AHEAD = "performance.getEntriesByType('resource').filter((e) => e.name.includes('_rsc=')).map((e) => Math.round(e.startTime))"


def opened(line):
    """The level opened on such a line, in a browser of its own: nothing is kept from another run."""
    port = 9407 if line else 9408
    profile = tempfile.mkdtemp(prefix="learn-slow-line-")
    browser = subprocess.Popen(
        [os.environ["CHROME"], "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
         "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WATCH})
        if line:
            page.send("Network.enable")
            page.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": line, "uploadThroughput": line})
        name = "slow" if line else "quick"
        page.go(f"{BASE}/learn/moves-1")
        if line:
            page.until("'picture' in window.__seen", timeout=60)
            page.shot().save(os.path.join(SHOTS, f"{name}-waiting.png"))
        page.until("'robot' in window.__seen", timeout=150)
        page.wait(1)
        seen = page.eval("window.__seen")
        if not line:
            page.until(f"{AHEAD}.length > 0", timeout=30)
        ahead = page.eval(AHEAD)
        hidden = page.eval("[...document.querySelectorAll('.mat-3d-first')].map((e) => getComputedStyle(e).visibility)")
        page.shot().save(os.path.join(SHOTS, f"{name}-drawn.png"))
        print(f"{name}: {seen}, other pages asked for at {ahead[:3]}", flush=True)
        check(f"{name}: the picture has gone once the robot is drawn", hidden == ["hidden"], hidden)
        errors = page.errors()
        check(f"{name}: no console errors", not errors, "; ".join(errors[:5]))
        return seen, ahead
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    # 1.6 Mbit/s: a phone on 3G.
    seen, ahead = opened(200_000)
    check("slow: the level's picture is there well before the blocks", seen["picture"] < seen["blocks"] * 0.6, seen)
    check("slow: the blocks come before the robot", seen["blocks"] < seen["robot"], seen)
    check("slow: no other page is fetched ahead", ahead == [], ahead)
    seen, ahead = opened(None)
    check("quick: other pages are fetched ahead only after the blocks", min(ahead) >= seen["blocks"] - 100, [seen, ahead[:3]])
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
