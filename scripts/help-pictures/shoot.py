#!/usr/bin/env python3
"""Pictures of every block's help picture (./gallery.ts, built by ./build.mjs and served).

Takes the whole gallery page twice, 0.8 s and 1.8 s after it is drawn, so the pictures can be
seen moving, in light and in dark: <out>-light-1.png, <out>-light-2.png, <out>-dark-1.png, ...

Usage: shoot.py http://127.0.0.1:3399 /path/to/out [only]   (CHROME names the browser; `only` is
a group's name or a block type, as the gallery's ?only=)
"""
import base64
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


def main():
    base, out = sys.argv[1], sys.argv[2]
    only = sys.argv[3] if len(sys.argv) > 3 else None
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9371"))
    profile = tempfile.mkdtemp(prefix="matpilot-help-pictures-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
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
        page.send("Emulation.setDeviceMetricsOverride", {"width": 1200, "height": 900, "deviceScaleFactor": 1, "mobile": False})
        # docs_pictures.Page asks for less motion, which draws every picture still: ask for motion
        # (REDUCED=1 keeps it, to see the still pictures).
        motion = "reduce" if os.environ.get("REDUCED") == "1" else "no-preference"
        page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": motion}]})
        for theme in ("light", "dark"):
            query = f"?theme={theme}" + (f"&only={only}" if only else "")
            page.go(f"{base}/index.html{query}")
            page.until("document.body.dataset.ready === 'true'", timeout=60)
            height = page.eval("document.documentElement.scrollHeight")
            for index, wait in enumerate((0.8, 1.0), start=1):
                page.wait(wait)
                shot = page.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True,
                                                            "clip": {"x": 0, "y": 0, "width": 1200, "height": height, "scale": 1}})
                path = f"{out}-{theme}-{index}.png"
                with open(path, "wb") as file:
                    file.write(base64.b64decode(shot["data"]))
                print(path)
        print(page.eval("document.getElementById('count').textContent"))
        errors = page.errors()
        if errors:
            print("errors:", "; ".join(errors[:3]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    main()
