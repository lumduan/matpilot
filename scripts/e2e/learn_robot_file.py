#!/usr/bin/env python3
"""End-to-end check that a Learn level opens its robot from one file (src/lib/learn/robot-pack.ts;
ADR 0022 D5, 2026-12-23), in headless Chromium: each course robot is drawn as its LEGO model from
its one pack, with no part file, no size table and no model file asked for; and when the pack does
not come, the robot is drawn all the same, from those files.

Usage: learn_robot_file.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
results = []
# A level of each robot: the claw robot, unit 12's and project 2's.
LEVELS = {"claw-1": "claw-bot", "parking-1": "claw-bot-parking", "cruise-1": "claw-bot-cruise"}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def open_level(page, level):
    """The robot files a level asked for, by their paths, and whether its LEGO model is drawn."""
    page.events.clear()
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=180)
    asked = [event["params"]["request"]["url"].split("?")[0] for event in page.events
             if event.get("method") == "Network.requestWillBeSent"]
    files = [url.split("/vendor/", 1)[1] for url in asked if "/vendor/ldraw/" in url or "/vendor/learn/" in url]
    return files, page.eval(f"!{T('mat-3d-box')}")


def run(page):
    for level, robot in LEVELS.items():
        files, drawn = open_level(page, level)
        check(f"{level} draws its robot's LEGO model", drawn)
        check(f"{level} asks for its robot's one file and the colours only",
              sorted(files) == ["ldraw/LDConfig.ldr", f"learn/{robot}.pack.json"], json.dumps(files[:6]))
    page.send("Network.setBlockedURLs", {"urls": ["*.pack.json*"]})
    files, drawn = open_level(page, "claw-1")
    check("without its one file, the robot is still drawn as its LEGO model", drawn)
    check("... from its model, the parts' sizes and the part files",
          "learn/claw-bot.ldr" in files and "ldraw/boxes.json" in files
          and sum(name.startswith("ldraw/library/") for name in files) > 200, json.dumps(files[:6]))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9363"))
    profile = tempfile.mkdtemp(prefix="robot-file-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        run(dp.open_page(port))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    passed = sum(ok for _, ok, _ in results)
    print(f"\n{passed} of {len(results)} passed")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
