#!/usr/bin/env python3
"""Takes the pictures of LEGO parts the blocks show (./parts.json), from the page ./build.mjs makes.

Each is drawn on nothing: a transparent WebP, public/parts/<name>.webp. For the hub's (`hub`) it also
prints where its lights, its button and its ports are in the picture, as shares of its width and its
height, which src/lib/hub/picture.ts holds.

With --robots it takes the Learn course's robots from above instead, for a run's flat view
(src/lib/ldraw/flat-view.ts): public/parts/robots/, and where each picture lies on the robot in
places.json there, which goes to src/lib/learn/robot-top.json.

With --ours it takes the example robot as the Robots page shows it
(./robot-views.json), and prints where each picture's edges are, which
src/lib/robots/robot-picture.ts holds.

Usage: shoot.py http://127.0.0.1:3399 public/parts [--robots | --ours]   (CHROME names the browser)
"""
import base64
import io
import json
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

# The robots' pictures: pixels to a millimetre.
ROBOT_PX_PER_MM = 2.4


def robots(page, base, out):
    """Each course robot without its claw's fingers, and the fingers, which are the same on all."""
    axles = json.loads(page.eval(f"fetch('{base}/axles.json').then((r) => r.text())"))
    page.go(f"{base}/robots.html")
    page.until("typeof window.drawRobot === 'function'", timeout=60)
    folder = os.path.join(out, "robots")
    os.makedirs(folder, exist_ok=True)
    places = {"robots": {}, "moving": {}}
    kinds = [kind for kind in page.eval("Object.keys(ROBOT_PICTURES.robots).join(' ')").split() if kind != "ours"]
    for kind in kinds:
        if axles[kind] != axles[kinds[0]]:
            sys.exit(f"{kind}: its moving parts are not where {kinds[0]}'s are: draw them for each robot.")
    for name, kind, part in [(kind, kind, None) for kind in kinds] + [(part.replace(".ldr", ""), kinds[0], part) for part in axles[kinds[0]]]:
        drawn = page.eval(f"drawRobot({json.dumps(kind)}, {json.dumps(part)}, {ROBOT_PX_PER_MM})")
        picture = Image.open(io.BytesIO(base64.b64decode(drawn["picture"].split(",")[1]))).convert("RGBA")
        small = picture.resize((picture.width // 2, picture.height // 2), Image.LANCZOS)
        path = os.path.join(folder, f"{name}.webp")
        small.save(path, "WEBP", quality=84, method=6)
        print(f"{path}: {small.width} x {small.height}, {os.path.getsize(path)} bytes")
        place = {key: round(drawn[key], 1) for key in ("minX", "maxX", "minY", "maxY")}
        if part:
            places["moving"][part] = {"file": name, **place, "axle": axles[kind][part]}
        else:
            places["robots"][kind] = place
    with open(os.path.join(folder, "places.json"), "w", encoding="utf-8") as file:
        json.dump(places, file, indent=2)
        file.write("\n")


def ours(page, base, out):
    """The example robot as the Robots page shows it (./robot-views.json), and where its edges are."""
    page.go(f"{base}/robots.html")
    page.until("typeof window.drawOurs === 'function'", timeout=60)
    for name in page.eval("Object.keys(ROBOT_PICTURES.views).join(' ')").split():
        drawn = page.eval(f"drawOurs({json.dumps(name)})")
        picture = Image.open(io.BytesIO(base64.b64decode(drawn["picture"].split(",")[1]))).convert("RGBA")
        small = picture.resize((picture.width // 2, picture.height // 2), Image.LANCZOS)
        path = os.path.join(out, f"{name}.webp")
        small.save(path, "WEBP", quality=86, method=6)
        edges = ", ".join(f"{key}: {round(drawn[key], 1)}" for key in ("left", "right", "bottom", "top"))
        print(f"{path}: {small.width} x {small.height}, {os.path.getsize(path)} bytes; mm: {edges}")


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
        if "--robots" in sys.argv:
            robots(page, base, out)
        if "--ours" in sys.argv:
            ours(page, base, out)
        names = "" if {"--robots", "--ours"} & set(sys.argv) else page.eval("Object.keys(PART_PICTURES.packed).join(' ')")
        for name in names.split():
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
