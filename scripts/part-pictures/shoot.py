#!/usr/bin/env python3
"""Takes the pictures of LEGO parts the blocks show (./parts.json), from the page ./build.mjs makes.

Each is drawn on nothing: a transparent WebP, public/parts/<name>.webp. For the hub's (`hub`) it also
prints where its lights, its button and its ports are in the picture, as shares of its width and its
height, which src/lib/hub/picture.ts holds.

Usage: shoot.py http://127.0.0.1:3399 public/parts   (CHROME names the browser)
"""
import base64
import io
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

# Points of the hub in its own file (third_party/ldraw/library/parts/45601p01.dat: the lights, 21 by
# 20 apart; u9395, the button; u9320, the ports), whose places src/lib/hub/picture.ts holds.
HUB_PLACES = {
    "lights, the first and the last": [[-42, -79, 40], [42, -79, -40]],
    "button, its middle and its edge": [[0, -79, -80], [19, -79, -80]],
    "ports A to F": [[x, -79, z] for z in (40, 0, -40) for x in (-70, 70)],
}


def main():
    base, out = sys.argv[1], sys.argv[2]
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9372"))
    profile = tempfile.mkdtemp(prefix="matpilot-part-pictures-")
    graphics = ["--use-gl=angle", "--use-angle=gl-egl", "--enable-gpu", "--ignore-gpu-blocklist"]
    if os.environ.get("GPU") != "1":
        graphics = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", *graphics, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.makedirs(out, exist_ok=True)
    try:
        page = dp.open_page(port)
        page.go(f"{base}/index.html")
        page.until("typeof window.drawPart === 'function'", timeout=60)
        for name in page.eval("Object.keys(PART_PICTURES.packed).join(' ')").split():
            data = page.eval(f"drawPart('{name}')").split(",")[1]
            picture = Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA")
            height = page.eval(f"PART_PICTURES.views['{name}'].height")
            small = picture.resize((round(picture.width * height / picture.height), height), Image.LANCZOS)
            path = os.path.join(out, f"{name}.webp")
            small.save(path, "WEBP", quality=86, method=6)
            print(f"{path}: {small.width} x {small.height}, {os.path.getsize(path)} bytes")
            if name == "hub":
                for what, points in HUB_PLACES.items():
                    print(f"  {what}: {page.eval(f'JSON.stringify(placesOf({points}).map((p) => p.map((v) => +v.toFixed(4))))')}")
        errors = page.errors()
        if errors:
            sys.exit("errors: " + "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    main()
