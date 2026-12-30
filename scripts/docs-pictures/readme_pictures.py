#!/usr/bin/env python3
"""Takes the README's pictures (docs/images/readme/*.webp) from the built site, with the same
headless browser and helpers as ./docs_pictures.py, and prints MatPilot's own example mat,
"Harbour Town" (./readme-mat/make_mat.py draws its SVG), to a PDF at its real size. The site
serves that PDF as the Mats page's example (src/lib/mats/example.ts): build again after printing
it.

A maintainer's tool, run on a computer with a browser; the site never runs it. Retake the
pictures after a change to a page they show:

    python3 scripts/docs-pictures/readme-mat/make_mat.py     # the mat's SVG, if it changed
    docker compose run --rm dev pnpm build                   # the site in out/
    python3 scripts/docs-pictures/serve.py out 3398 &        # serve it like a static host
    python3 scripts/docs-pictures/readme_pictures.py http://127.0.0.1:3398 --port 9340

Needs what ./docs_pictures.py needs (Python 3.10+, websocket-client, Pillow, and Chromium or
Chrome through --chrome or CHROME), and DejaVu Sans for the Learn mosaic's words. No emoji font
is needed: the pictures on the pages' buttons are drawn as SVG (src/components/Icon.tsx). The Learn
pictures use the levels' own pictures in public/learn-thumbs/, which ./docs_pictures.py
--thumbs-only takes. --only takes some of them (mat, blocks, robots, mats, learn, infographic, og,
share); the Mats pictures make the Robots picture's robot first. "share" is the projects' link
pictures, public/share/<project>.jpg (./readme-infographic/share.html): a new project needs one.

The infographic (./readme-infographic/infographic.html) is taken last, as it shows four of the
other pictures. Its numbers of levels and units are counted on the built site's Learn page and
written beside it, in docs/images/readme/infographic.json; src/lib/learn/readme-numbers.test.ts
fails when the course no longer has as many, so after adding a level, take it again:

    python3 scripts/docs-pictures/readme_pictures.py http://127.0.0.1:3398 --only infographic

Its fonts, and the link pictures' (Barlow Condensed, IBM Plex Mono, Nunito and Kanit, from Google Fonts, under the SIL Open Font
License) are downloaded the first time into ~/.cache/matpilot/readme-fonts/ (or under
XDG_CACHE_HOME), and taken from there afterwards, without the internet.
"""

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import docs_pictures as dp  # noqa: E402
from docs_pictures import (  # noqa: E402
    HEIGHT, ROOT, WIDTH, by_testid, by_text, drag, mat_click, mat_point, open_blocks, place, program,
    statements, union,
)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, "docs", "images", "readme")
MAT_DIR = os.path.join(HERE, "readme-mat")
MAT_SVG = os.path.join(MAT_DIR, "harbour-town.svg")
MAT_PDF = os.path.join(MAT_DIR, "harbour-town.pdf")
MAT_W, MAT_H = 2362, 1143
CLAW_BOT = os.path.join(ROOT, "src", "lib", "ldraw", "fixtures", "claw-bot.ldr")
THUMBS = os.path.join(ROOT, "public", "learn-thumbs")
# How far the Robots picture zooms its 3D view in: one turn of the mouse wheel, this far up.
ROBOT_ZOOM = -300


def save(page, name, clip=None, width=None):
    """A screenshot (of `clip`, else the window) as docs/images/readme/<name>.webp, made `width`
    pixels wide when given."""
    clip = clip or [0, 0, WIDTH, HEIGHT]
    clip = [max(0, round(clip[0])), max(0, round(clip[1])), round(clip[2]), round(clip[3])]
    image = page.shot(clip).convert("RGB")
    write(image, name, width)


def write(image, name, width=None):
    if width and image.width > width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    path = os.path.join(OUT_DIR, f"{name}.webp")
    image.save(path, "WEBP", quality=84, method=6)
    print(f"{name}: {image.width}×{image.height}, {os.path.getsize(path) // 1024} KB", flush=True)


def print_mat(page):
    """harbour-town.svg printed to harbour-town.pdf, one page of 2362 x 1143 mm."""
    html = os.path.join(tempfile.mkdtemp(prefix="matpilot-mat-"), "mat.html")
    with open(html, "w", encoding="utf-8") as out:
        out.write(f"""<!doctype html><html><head><style>
@page {{ size: {MAT_W}mm {MAT_H}mm; margin: 0; }}
html, body {{ margin: 0; padding: 0; }}
img {{ display: block; width: {MAT_W}mm; height: {MAT_H}mm; }}
</style></head><body><img src="file://{MAT_SVG}"></body></html>""")
    page.go(f"file://{html}")
    page.until("document.images[0]?.complete")
    result = page.send("Page.printToPDF", {"printBackground": True, "preferCSSPageSize": True,
                                            "marginTop": 0, "marginBottom": 0, "marginLeft": 0, "marginRight": 0})
    with open(MAT_PDF, "wb") as out:
        out.write(base64.b64decode(result["data"]))
    shutil.rmtree(os.path.dirname(html), ignore_errors=True)
    print(f"mat: {MAT_PDF}, {os.path.getsize(MAT_PDF) // 1024} KB", flush=True)


def robots_pictures(page, base):
    """The example claw robot made from its LEGO model: the dialog's 3D view and its drawings from
    above and from the side. The robot is then saved, so the Mats pictures drive it."""
    # In the dark theme: the 3D model stands out on it.
    theme(page, "dark")
    page.go(f"{base}/robot")
    robot = {**dp.ROBOT, "id": "r-claw", "name": "Claw robot"}
    page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.robots.v1', {dp.robots_store(robot, open_id='r-claw')})")
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": 2400, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{base}/robot")
    page.until(f"!!{by_testid('robot-model')}")
    page.wait(0.6)
    page.click(by_testid("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", CLAW_BOT)
    page.until(f"{by_testid('model-3d')}?.dataset.status === 'ready'", timeout=120)
    page.wait(1.0)
    # Closer (the wheel zooms), from the view's own angle: front and left, from above.
    view = page.rect(by_testid("model-3d"))
    cx, cy = view[0] + view[2] / 2, view[1] + view[3] / 2
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": cx, "y": cy, "button": "none", "buttons": 0})
    page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": cx, "y": cy, "deltaX": 0, "deltaY": ROBOT_ZOOM})
    page.wait(1.5)
    dialog = page.rect("document.querySelector('dialog[open]')")
    summary = page.rect("[...document.querySelectorAll('dialog[open] p')].find(p => p.textContent.includes('parts'))")
    legend = page.rect("[...document.querySelectorAll('dialog[open] *')].find(e => e.children.length > 2 && e.textContent.includes('Its weight') && e.textContent.includes('Stands on') && e.textContent.length < 120)")
    top = summary[1] - 14 if summary else view[1] - 50
    bottom = legend[1] + legend[3] + 16 if legend else view[1] + view[3] + 400
    save(page, "robots-3d", clip=[dialog[0], top, dialog[2], bottom - top])

    # Its ports, as the Learn course's robot has them (src/lib/learn/course-robot.ts), and the
    # claw's fingers on motor E; then the robot is saved for the Mats pictures.
    for testid, port in [("model-port-left", "B"), ("model-port-right", "A"), ("model-motor-port-0", "E"),
                         ("model-sensor-port-0", "D"), ("model-sensor-port-1", "C"),
                         ("model-moving-port-0", "E"), ("model-moving-port-1", "E")]:
        if page.eval(f"!!{by_testid(testid)}"):
            page.set_value(testid, port, kind="HTMLSelectElement", event="change")
    if page.eval(f"!!{by_testid('model-moving-ratio-1')}"):
        page.set_value("model-moving-ratio-1", "-1")
    problems = page.eval(f"{by_testid('model-problems')}?.textContent ?? ''")
    if problems:
        raise RuntimeError(f"the claw robot's model: {problems}")
    page.eval(f"{by_testid('model-apply')}.click()")
    page.until("!document.querySelector('dialog[open]')", timeout=30)
    page.wait(0.5)
    page.eval(f"{by_testid('robot-save')}.click()")
    page.until("(localStorage.getItem('matpilot.robots.v1') || '').includes('claw-bot')", timeout=30)
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    theme(page, "light")


def theme(page, scheme):
    """The pages' colour scheme, "light" or "dark", as the browser asks for it."""
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


# A program of the simple blocks, with their pictures: a smile on the hub, a square driven at 60 %
# speed, the claw closed when the colour sensor sees red, and a note.
BLOCKS_PROGRAM = program(
    {"type": "mp_light_show", "fields": {"PICTURE": "00000" "0a0a0" "00000" "a000a" "0aaa0"}},
    {"type": "mp_move_speed", "inputs": {"SPEED": {"shadow": {"type": "mp_percent", "fields": {"PERCENT": 60}}}}},
    {"type": "controls_repeat_ext", "inputs": {"TIMES": num(4), "DO": statements(
        {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(300)}},
        {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}},
    )}},
    {"type": "controls_if", "inputs": {
        "IF0": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "D", "COLOR": "RED"}}},
        "DO0": statements(
            {"type": "mp_motor_run_for", "fields": {"PORT": "C", "DIRECTION": "CLOCKWISE", "UNIT": "ROTATIONS"},
             "inputs": {"AMOUNT": num(1)}},
            {"type": "mp_light_button", "fields": {"COLOR": "GREEN"}},
        )}},
    {"type": "mp_sound_note", "fields": {"NOTE": "523"}, "inputs": {"SECONDS": num(0.5)}},
)


def blocks_pictures(page, base):
    """The Blocks page: the simple blocks with their pictures, and the Python they make beside
    them."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 820, "deviceScaleFactor": 1.5, "mobile": False})
    open_blocks(page, base, BLOCKS_PROGRAM)
    # The Python from its Main section: the lines the blocks make, beside them.
    found = page.eval("""(() => { const root = document.querySelector('[data-testid=python-code]');
      const line = [...root.querySelectorAll('*')].filter(e => e.textContent.trim().startsWith('# --- Main')).at(-1);
      let box = root; while (box && box.scrollHeight <= box.clientHeight + 1) box = box.parentElement;
      if (!line || !box) return null;
      box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - 6;
      return [line.tagName, box.tagName, box.className]; })()""")
    if not found:
        raise RuntimeError("the Python's Main section is not on the page")
    page.wait(1.0)
    save(page, "blocks", clip=[0, 0, 1440, 820], width=1600)
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_PLAIN = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def mosaic(units):
    """Every level's own picture (public/learn-thumbs/), a row for each unit with its number and
    title, as the Learn map shows them."""
    from PIL import ImageFont
    thumb_w, thumb_h, gap = 150, 94, 8
    label_w, row_h, pad = 330, thumb_h + 18, 24
    columns = max(len(unit["levels"]) for unit in units)
    width = pad * 2 + label_w + columns * (thumb_w + gap) - gap
    height = pad * 2 + len(units) * row_h - 18
    image = Image.new("RGB", (width, height), "#f4f6fa")
    draw = ImageDraw.Draw(image)
    bold, plain, number = ImageFont.truetype(FONT, 22), ImageFont.truetype(FONT_PLAIN, 17), ImageFont.truetype(FONT, 20)
    for row, unit in enumerate(units):
        y = pad + row * row_h
        draw.rounded_rectangle([pad - 10, y - 8, width - pad + 10, y + thumb_h + 8], radius=14, fill="#ffffff", outline="#dde3ee")
        cx, cy = pad + 22, y + thumb_h / 2 - 12
        draw.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill="#1f5fbf")
        draw.text((cx, cy), str(unit["number"]), font=number, fill="#ffffff", anchor="mm")
        # A long title in a smaller size, so it fits whole.
        title, size = unit["title"], 22
        font = bold
        while draw.textlength(title, font=font) > label_w - 64 and size > 15:
            size -= 1
            font = ImageFont.truetype(FONT, size)
        draw.text((pad + 52, cy), title, font=font, fill="#1b2433", anchor="lm")
        levels = len(unit["levels"])
        draw.text((pad + 52, cy + 30), f"{levels} level{'s' if levels != 1 else ''}", font=plain, fill="#5b6679", anchor="lm")
        for column, level in enumerate(unit["levels"]):
            picture = Image.open(os.path.join(THUMBS, f"{level}.webp")).convert("RGB").resize((thumb_w, thumb_h), Image.LANCZOS)
            x = pad + label_w + column * (thumb_w + gap)
            corner = Image.new("L", picture.size, 0)
            ImageDraw.Draw(corner).rounded_rectangle([0, 0, thumb_w - 1, thumb_h - 1], radius=10, fill=255)
            image.paste(picture, (x, y), corner)
    return image


def run_level(page, base, level, blocks, done_testid):
    """A Learn level with `blocks` in it, as a child left it, run until `done_testid` shows."""
    chained = None
    for step in reversed(blocks):
        chained = {**step, **({"next": {"block": chained}} if chained else {})}
    program_ = {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": chained}}]}}
    store = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": program_}}}
    page.go(f"{base}/learn")
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(store))})")
    page.go(f"{base}/learn/{level}")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' && !{by_testid('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(by_testid("learn-run"))
    page.until(f"!!{by_testid(done_testid)}", timeout=180)
    page.wait(1.5)


def learn_units(page, base):
    """The Learn map's units that have levels, in order: each one's number, title and levels' ids,
    as a child with no progress sees them."""
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{base}/learn")
    page.until(f"!!{by_testid('learn-map')}")
    return page.eval("""[...document.querySelectorAll('section.learn-unit-row[aria-labelledby^="unit-"]')].map((section) => ({
      number: section.querySelector('.learn-unit-number')?.textContent.trim(),
      title: [...section.querySelector('h3').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(),
      levels: [...section.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice('learn-bubble-'.length)),
    })).filter((unit) => unit.levels.length > 0)""")


def learn_pictures(page, base):
    """Every level of the Learn course as a mosaic of their pictures, and two levels after a run:
    a parcel pushed home (passed), and a competition table's score sheet."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1.5, "mobile": False})
    units = learn_units(page, base)
    write(mosaic(units), "learn-all", width=1600)
    print(f"learn-all: {len(units)} units, {sum(len(unit['levels']) for unit in units)} levels", flush=True)

    # Level 1-4: the parcel pushed home, passed.
    run_level(page, base, "moves-4", [{"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(530)}}],
              "learn-result")
    save(page, "learn-level", clip=[0, 0, WIDTH, HEIGHT], width=1600)
    # Level 10-4, "Busy day": the whole mission's mat, as the level opens.
    mission = next(unit for unit in units if str(unit["number"]) == "10")["levels"][3]
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{base}/learn/{mission}")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready'", timeout=120)
    page.click(by_text("button", "Whole mat"))
    page.wait(1.5)
    save(page, "learn-mission", clip=[0, 0, WIDTH, HEIGHT], width=1600)
    page.eval("localStorage.clear()")
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


# A delivery on Harbour Town, in the Mats page's frame (mm, y up): out of the garage, along the
# road to the warehouse, the red parcel, back to the road, and on to the red house's pad
# (./readme-mat/make_mat.py has the same places, y down).
GARAGE_START = (205, 190, 90)
DELIVERY = [
    ("to", 205, 470),
    ("to", 1190, 533),
    ("to", 1190, 345),
    # Not on point 2 itself: a click on a point's number picks it up instead of adding one.
    ("back", 1190, 490),
    ("to", 470, 533),
    ("to", 470, 805),
]


def mats_pictures(page, base, view_width=1600, view_height=960):
    """Harbour Town on the Mats page with the claw robot in its garage: the delivery planned on
    the Path tab, then the same path run, in 3D. A wide window at 1.5 pixels a point, so the mat
    is big and the path's lines and numbers stay sharp."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": view_width, "height": view_height, "deviceScaleFactor": 1.5, "mobile": False})
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mats-empty')} || !!{by_testid('mat-size')}", timeout=60)
    if page.eval(f"!!{by_testid('mats-empty')}"):
        page.set_file("mat-add-input", MAT_PDF)
        page.until("!!document.querySelector('[data-testid=add-mat][open]')")
        page.wait(0.4)
        page.click("document.querySelector('[data-testid=add-mat-save]')")
        page.until(f"!!{by_testid('mat-size')} && !document.querySelector('[data-testid=add-mat][open]')", timeout=90)
    # Opened again, so the notice that the mat was added is gone from the panel.
    page.go(f"{base}/mats")
    page.until(f"!!{by_testid('mat-size')}", timeout=60)
    page.wait(1.0)
    page.set_value("mat-robot-choice", "r-claw", kind="HTMLSelectElement", event="change")
    place(page, *GARAGE_START)
    page.click(by_testid("mats-tab-path"))
    page.click(by_testid("path-clear"))
    page.click(by_testid("mat-fit"))
    height = page.eval("+document.querySelector('.mat-edge').getAttribute('height')")
    # A tap on the mat drives forward at first; Forward and Backward are pressed only to change.
    tool = "to"
    for kind, x, y in DELIVERY:
        if kind != tool:
            page.click(by_testid("path-click-backward" if kind == "back" else "path-click-forward"))
            tool = kind
        mat_click(page, x, y, height)
        page.wait(0.3)
    # Nothing chosen, so the path shows as it will run: a press on a chosen move's row opens it, and
    # one on an open row closes it and lets go.
    last = f"document.querySelectorAll('[data-testid=path-item]')[{len(DELIVERY) - 1}]"
    for _ in range(2):
        if page.eval(f"{last}?.dataset.selected") == "true":
            page.eval(f"{last}.querySelector('[data-testid=path-item-number]').click()")
            page.wait(0.3)
    page.eval(f"{by_testid('path-item')}?.scrollIntoView({{ block: 'nearest' }})")
    page.wait(0.8)
    count = page.eval("document.querySelectorAll('[data-testid=path-item]').length")
    if count != len(DELIVERY):
        raise RuntimeError(f"the delivery has {count} moves, not {len(DELIVERY)}")
    save(page, "mats-path", clip=[0, 0, view_width, view_height], width=1600)

    # The same path, run on the mat, and watched in 3D.
    page.eval(f"{by_testid('path-run')}.click()")
    page.until(f"!!{by_testid('playback')}", timeout=120)
    page.wait(1.0)
    page.click(by_testid("playback-3d"))
    page.until("['ready', 'error'].includes(document.querySelector('[data-testid=mat-3d]')?.dataset.status)", timeout=120)
    page.set_value("playback-time", str(MATS_3D_AT_MS))
    page.wait(2.0)
    save(page, "mats-3d", clip=[0, 0, view_width, view_height], width=1600)
    page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})


# When in the delivery's run the 3D picture is taken, ms.
MATS_3D_AT_MS = 9000

INFOGRAPHIC_DIR = os.path.join(HERE, "readme-infographic")
INFOGRAPHIC_HTML = os.path.join(INFOGRAPHIC_DIR, "infographic.html")
OG_HTML = os.path.join(INFOGRAPHIC_DIR, "og.html")
SHARE_HTML = os.path.join(INFOGRAPHIC_DIR, "share.html")
INFOGRAPHIC_JSON = os.path.join(OUT_DIR, "infographic.json")
# The poster's width in the browser (CSS pixels), how many pixels each of them gets, and the
# picture's width: twice the README's 880, so it stays sharp on a phone.
POSTER_WIDTH, POSTER_SCALE, INFOGRAPHIC_WIDTH = 1000, 2, 1760
FONT_CACHE = os.path.join(os.environ.get("XDG_CACHE_HOME") or os.path.expanduser("~/.cache"), "matpilot", "readme-fonts")
# Google Fonts sends WOFF2 files to a browser that says it reads them.
FONTS_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
FONTS_LINK = re.compile(r'<link\s+id="fonts"[^>]*?href="([^"]+)"[^>]*>', re.S)
FONT_FAMILIES = ["Barlow Condensed", "IBM Plex Mono", "Nunito"]


def download(url, path, headers=None):
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(request, timeout=60) as response, open(path + ".part", "wb") as out:
        out.write(response.read())
    os.replace(path + ".part", path)


def cached_fonts(url):
    """The fonts' stylesheet at `url`, with each font file it names kept in FONT_CACHE (downloaded
    the first time) and named by a file:// URL."""
    folder = os.path.join(FONT_CACHE, hashlib.sha256(url.encode()).hexdigest()[:16])
    css_path = os.path.join(folder, "fonts.css")
    if not os.path.exists(css_path):
        os.makedirs(folder, exist_ok=True)
        download(url, os.path.join(folder, "remote.css"), {"User-Agent": FONTS_USER_AGENT})
        with open(os.path.join(folder, "remote.css"), encoding="utf-8") as remote:
            css = remote.read()

        def local(match):
            remote_url = match.group(1)
            suffix = os.path.splitext(urllib.parse.urlparse(remote_url).path)[1]
            path = os.path.join(folder, hashlib.sha256(remote_url.encode()).hexdigest()[:16] + suffix)
            if not os.path.exists(path):
                download(remote_url, path)
            return f"url(file://{path})"

        css = re.sub(r"url\((https://[^)]+)\)", local, css)
        with open(css_path + ".part", "w", encoding="utf-8") as out:
            out.write(css)
        os.replace(css_path + ".part", css_path)
    with open(css_path, encoding="utf-8") as cached:
        return cached.read()


def poster_html(counts, extra_css="", template_path=INFOGRAPHIC_HTML):
    """The infographic's page (or another page of its folder, such as og.html), its numbers filled
    in and its fonts from the cache, in a folder of its own: (the page's path, the folder to remove
    after)."""
    with open(template_path, encoding="utf-8") as template:
        html = template.read()
    fonts = FONTS_LINK.search(html)
    if not fonts:
        raise RuntimeError('the infographic\'s fonts link (id="fonts") is not in its template')
    html = html.replace(fonts.group(0), f"<style>{cached_fonts(fonts.group(1).replace('&amp;', '&'))}</style>")
    # Its pictures' paths are from the template's own folder.
    html = html.replace("<head>", f'<head>\n    <base href="file://{INFOGRAPHIC_DIR}/" />', 1)
    for name, value in counts.items():
        html = html.replace("{{" + name + "}}", str(value))
    left = sorted(set(re.findall(r"\{\{\w+\}\}", html)))
    if left:
        raise RuntimeError(f"the infographic has numbers nothing fills in: {', '.join(left)}")
    if extra_css:
        html = html.replace("</head>", f"<style>{extra_css}</style></head>", 1)
    folder = tempfile.mkdtemp(prefix="matpilot-infographic-")
    path = os.path.join(folder, "infographic.html")
    with open(path, "w", encoding="utf-8") as out:
        out.write(html)
    return path, folder


def infographic(page, base):
    """MatPilot's highlights as a poster (./readme-infographic/infographic.html), with the numbers
    of levels and units the built site's Learn page shows, and those numbers beside it in
    infographic.json for src/lib/learn/readme-numbers.test.ts."""
    units = learn_units(page, base)
    counts = {"levels": sum(len(unit["levels"]) for unit in units), "units": len(units)}
    path, folder = poster_html(counts)
    try:
        page.send("Emulation.setDeviceMetricsOverride", {"width": POSTER_WIDTH, "height": 4000, "deviceScaleFactor": POSTER_SCALE, "mobile": False})
        # Its rounded corners see through, onto the README's light or dark page.
        page.send("Emulation.setDefaultBackgroundColorOverride", {"color": {"r": 0, "g": 0, "b": 0, "a": 0}})
        page.go(f"file://{path}")
        page.eval("document.fonts.ready.then(() => true)")
        page.until("[...document.images].every((image) => image.complete)")
        broken = page.eval("[...document.images].filter((image) => !image.naturalWidth).map((image) => image.getAttribute('src'))")
        if broken:
            raise RuntimeError(f"the infographic's pictures did not load: {', '.join(broken)}")
        missing = page.eval(f"""{json.dumps(FONT_FAMILIES)}.filter((family) =>
          ![...document.fonts].some((face) => face.family.replace(/["']/g, '') === family && face.status === 'loaded'))""")
        if missing:
            raise RuntimeError(f"the infographic's fonts did not load: {', '.join(missing)}")
        crowded = page.eval("""[...document.querySelectorAll('.poster, .hero > div, .stat, .group, .tile, .tile > div, .strip figure')]
          .filter((box) => box.scrollWidth > box.clientWidth + 1).map((box) => box.className || box.tagName)""")
        if crowded:
            raise RuntimeError(f"words or pictures stick out of the infographic: {', '.join(crowded)}")
        poster = page.rect("document.querySelector('.poster')")
        if poster[3] > 4000:
            raise RuntimeError(f"the infographic is {poster[3]} px tall, taller than the window")
        image = page.shot([0, 0, POSTER_WIDTH, poster[3]]).convert("RGBA")
    finally:
        page.send("Emulation.setDefaultBackgroundColorOverride", {})
        page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
        shutil.rmtree(folder, ignore_errors=True)
    image = image.resize((INFOGRAPHIC_WIDTH, round(image.height * INFOGRAPHIC_WIDTH / image.width)), Image.LANCZOS)
    out_path = os.path.join(OUT_DIR, "infographic.webp")
    image.save(out_path, "WEBP", quality=84, method=6)
    with open(INFOGRAPHIC_JSON, "w", encoding="utf-8") as out:
        out.write(json.dumps(counts, indent=2) + "\n")
    print(f"infographic: {image.width}×{image.height}, {os.path.getsize(out_path) // 1024} KB, "
          f"{counts['levels']} levels in {counts['units']} units", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("base", help="where the built site is served, e.g. http://127.0.0.1:3398")
    parser.add_argument("--chrome", default=os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome"))
    parser.add_argument("--port", type=int, default=9340, help="the browser's DevTools port (default 9340)")
    parser.add_argument("--only", nargs="*", default=None, help="mat, robots, blocks, mats, learn, infographic, og, share: take only these")
    args = parser.parse_args()
    if not args.chrome:
        sys.exit("Chromium or Chrome is needed: pass --chrome or set CHROME.")
    only = set(args.only) if args.only else {"mat", "robots", "blocks", "mats", "learn", "infographic", "og"}
    os.makedirs(OUT_DIR, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="matpilot-readme-")
    browser = subprocess.Popen([args.chrome, "--headless=new", f"--remote-debugging-port={args.port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files",
                                "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(args.port)
        if "mat" in only:
            print_mat(page)
        if "blocks" in only:
            blocks_pictures(page, args.base)
        if "robots" in only or "mats" in only:
            # The Mats pictures drive the claw robot the Robots pictures make.
            robots_pictures(page, args.base)
        if "mats" in only:
            mats_pictures(page, args.base)
        if "learn" in only:
            learn_pictures(page, args.base)
        if "infographic" in only:
            # Last: it shows the Blocks, Robots, Mats and Learn pictures.
            infographic(page, args.base)
        if "og" in only:
            og_image(page)
        if "share" in only:
            share_pictures(page, args.base)
        errors = page.errors()
        if errors:
            print("Errors on the pages:", *errors, sep="\n  ", file=sys.stderr)
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


OG_IMAGE = os.path.join(os.path.dirname(os.path.dirname(HERE)), "public", "og-image.png")
OG_SIZE = (1200, 630)


def og_image(page):
    """The picture a shared link shows (LINE, Facebook, a chat): ./readme-infographic/og.html, the
    name, the words and the run in 3D on the infographic's blueprint, at 1200 × 630
    (public/og-image.png, named by src/app/share.ts). Square-safe: Messenger and LINE crop it to
    the square in its middle, where everything that matters is. No counts of levels or units, so it
    never needs taking again when a level is added. When the picture changes, change its `v` in
    src/app/layout.tsx (OG_IMAGE), or chat apps and the CDN keep showing the old one."""
    path, folder = poster_html({}, template_path=OG_HTML)
    try:
        page.send("Emulation.setDeviceMetricsOverride", {"width": OG_SIZE[0], "height": OG_SIZE[1], "deviceScaleFactor": 2, "mobile": False})
        page.go(f"file://{path}")
        page.eval("document.fonts.ready.then(() => true)")
        page.until("[...document.images].every((image) => image.complete)")
        # The view's picture is a CSS background: wait until the browser has it.
        page.eval("new Promise((done) => { const image = new Image(); image.onload = image.onerror = () => done(true); image.src = getComputedStyle(document.querySelector('.view')).backgroundImage.slice(5, -2); })")
        page.wait(0.3)
        image = page.shot(page.rect("document.querySelector('.card')")).convert("RGB")
    finally:
        page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
        shutil.rmtree(folder, ignore_errors=True)
    card = image.resize(OG_SIZE, Image.LANCZOS)
    card.save(OG_IMAGE, "PNG", optimize=True)
    print(f"og-image: {card.width}×{card.height}, {os.path.getsize(OG_IMAGE) // 1024} KB"
          " (if it changed, change its v in src/app/layout.tsx)", flush=True)



SHARE_DIR = os.path.join(ROOT, "public", "share")
# The level each project's link picture shows: one where the robot and what it does are both big.
SHARE_LEVELS = {
    "lane-keeping": "lane-3", "adaptive-cruise": "cruise-3", "where-am-i": "tunnel-1",
    "warehouse-robots": "shelf-1", "robots-that-talk": "crossing-2", "robot-vacuum": "vacuum-2",
    "two-minutes": "minutes-4", "ai-wrote-this": "ai-answer-4", "two-plans": "race-2",
    "too-hot-too-cold": "shower-3",
}


def share_pictures(page, base):
    """The picture a shared link to each project shows (./readme-infographic/share.html): its
    number, its title in English and Thai, and one of its levels in 3D, at 1200 × 630, saved as
    public/share/<project>.jpg and named by src/app/share.ts. Square-safe, as og_image's is."""
    learn = os.path.join(ROOT, "src", "lib", "learn")
    with open(os.path.join(learn, "cards.json"), encoding="utf-8") as cards:
        projects = json.load(cards)["projects"]
    missing = [project["id"] for project in projects if project["id"] not in SHARE_LEVELS]
    if missing:
        raise RuntimeError(f"give SHARE_LEVELS a level for {', '.join(missing)}")
    os.makedirs(SHARE_DIR, exist_ok=True)
    for project in projects:
        with open(os.path.join(learn, "texts", "th", f"{project['id']}.json"), encoding="utf-8") as words:
            thai = json.load(words)[project["id"]]["title"]
        view, folder = level_view(page, base, SHARE_LEVELS[project["id"]]), tempfile.mkdtemp(prefix="matpilot-share-")
        view_path = os.path.join(folder, "view.png")
        view.save(view_path)
        path, page_folder = poster_html({"number": project["number"], "title": project["title"], "thai": thai, "view": f"file://{view_path}"},
                                        template_path=SHARE_HTML)
        try:
            page.send("Emulation.setDeviceMetricsOverride", {"width": OG_SIZE[0], "height": OG_SIZE[1], "deviceScaleFactor": 2, "mobile": False})
            page.go(f"file://{path}")
            page.eval("document.fonts.ready.then(() => true)")
            page.until("[...document.images].every((image) => image.complete && image.naturalWidth > 0)")
            # A long title gets smaller, so that it stays inside the square a chat crops to.
            page.eval("""[...document.querySelectorAll('.name, .thai')].forEach((line) => {
              for (let size = parseFloat(getComputedStyle(line).fontSize); line.scrollWidth > 600 && size > 20; size -= 1) line.style.fontSize = `${size - 1}px`; })""")
            page.wait(0.3)
            image = page.shot(page.rect("document.querySelector('.card')")).convert("RGB")
        finally:
            page.send("Emulation.setDeviceMetricsOverride", {"width": WIDTH, "height": HEIGHT, "deviceScaleFactor": 1, "mobile": False})
            shutil.rmtree(folder, ignore_errors=True)
            shutil.rmtree(page_folder, ignore_errors=True)
        out_path = os.path.join(SHARE_DIR, f"{project['id']}.jpg")
        image.resize(OG_SIZE, Image.LANCZOS).save(out_path, "JPEG", quality=86, optimize=True, progressive=True)
        print(f"share: {project['id']}, {os.path.getsize(out_path) // 1024} KB", flush=True)


def level_view(page, base, level):
    """A level's 3D view as it opens (a race's scene), at 16:10 and twice the map's picture's size."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": dp.THUMB_WINDOW[0], "height": dp.THUMB_WINDOW[1], "deviceScaleFactor": 2, "mobile": False})
    page.go(f"{base}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{base}/learn/{level}")
    page.until(f"{by_testid('mat-3d')}?.dataset.status === 'ready' || !!document.querySelector('.race-scene')", timeout=180)
    if page.eval("!!document.querySelector('.race-scene')"):
        page.eval("""(() => { const scene = document.querySelector('.race-scene');
          scene.setAttribute('viewBox', '0 -35 360 225');
          scene.style.cssText = 'position:fixed;left:0;top:0;width:600px;height:375px;z-index:99;border-radius:0';
          scene.parentElement.style.cssText = 'position:static;z-index:auto'; })()""")
        page.wait(0.4)
        return page.shot([0, 0, 600, 375]).convert("RGB")
    page.eval("document.querySelectorAll('.mat-3d-hint, .mat-3d-note').forEach((el) => { el.style.display = 'none'; })")
    page.wait(2)
    return dp.frame_the_mat(page.shot(page.rect(by_testid("mat-3d"))).convert("RGB")).resize((1200, 750), Image.LANCZOS)


if __name__ == "__main__":
    main()
