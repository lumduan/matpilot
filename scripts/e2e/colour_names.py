#!/usr/bin/env python3
"""End-to-end check of "Colours' names" (ADR 0052, src/lib/theme/colour-names.ts), for somebody who
cannot tell some colours apart, on the built site, in headless Chromium, at 1280 × 720 and 390 × 844,
in English and Thai:

- off, no colour is named and nothing is different; the switch is in the light or dark menu, seen
  whole in the window on a phone too;
- on, in a Learn level each coloured zone (and each parcel whose colour says which it is) whose name on the mat does not say its
  colour, or is too small to read, has its colour's name, whole in the 3D view, and no two names lie
  on each other; the circles on the blocks have their names, and the list of them; kept after the
  page is loaded again, and off again leaves the page as it was;
- a name goes with the parcel a run pushes, and the run is the same one with the names on and off:
  the robot's sensors and the goals know nothing of them;
- the Blocks page's circles and the level maker's colours have their names too.

Screenshots go to E2E_SHOTS, or a new temporary folder.

Usage: colour_names.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import ImageChops

from why_it_stopped import BASE, T, check, dp, move, open_level, press, program, results, size, text

SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="colour-names-shots-")
KEY = "matpilot.colourNames.v1"
SAYS = {
    "en": {"blue": "Blue", "green": "Green", "red": "Red"},
    "th": {"blue": "น้ำเงิน", "green": "เขียว", "red": "แดง"},
}
# The names shown over the mat: the thing each is on, its word and its box.
TAGS = """[...document.querySelectorAll('.mat-3d-tag')].filter((e) => !e.hidden).map((e) => {
  const r = e.getBoundingClientRect();
  return { on: e.dataset.thing, says: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height };
})"""
VIEW = "(() => { const r = document.querySelector('[data-testid=mat-3d]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()"
# The widths of the circles on the blocks in the page: 22 without a name.
CIRCLES = """[...document.querySelectorAll('.blocklySvg image')]
  .filter((i) => /circle/.test(decodeURIComponent(i.getAttribute('xlink:href') ?? i.getAttribute('href') ?? '')) && /r%3D%228%22|r="8"/.test(i.getAttribute('xlink:href') ?? i.getAttribute('href') ?? ''))
  .map((i) => Number(i.getAttribute('width')))"""


def sees(colour, ident):
    """wait until "colour sensor D sees ●", as the level gives it."""
    inside = {"block": {"type": "mp_sensor_color_is", "id": f"{ident}-is", "fields": {"PORT": "D", "COLOR": colour}}}
    return {"type": "mp_wait_until", "id": ident, "inputs": {"CONDITION": inside}}


def switch(page, on):
    """The switch in the light or dark menu, by hand; the menu is shut again."""
    page.eval("window.scrollTo(0, 0)")
    page.click(T("theme-button"))
    box = page.eval("""(() => { const r = document.querySelector('.theme-menu-panel').getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, h: innerHeight }; })()""")
    if page.eval(f"{T('theme-colour-names')}.checked") != on:
        page.click(T("theme-colour-names"))
    page.wait(0.5)
    return box


def shut_menu(page):
    page.eval("document.querySelector('[data-testid=theme-menu]').open = false")
    page.wait(0.6)


def overlapping(tags):
    return [(a["says"], b["says"]) for k, a in enumerate(tags) for b in tags[k + 1:]
            if min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]) > 1
            and min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]) > 1]


def level(page, width, height, locale):
    where = f"{width} {locale}"
    name = where.replace(" ", "-")
    open_level(page, width, height, locale, "mission-2", {"mission-2": program(sees("GREEN", "b-green"), move(100, "b-move"))})
    page.wait(1.0)
    check(f"{where}: off, no colour is named on the mat", page.eval(TAGS) == [], page.eval(TAGS))
    circles = page.eval(CIRCLES)
    check(f"{where}: and none on the blocks", circles and set(circles) == {22}, circles)
    before = page.shot()
    before.save(os.path.join(SHOTS, f"{name}-off.png"))

    box = switch(page, True)
    page.shot().save(os.path.join(SHOTS, f"{name}-menu.png"))
    check(f"{where}: the menu with its switch is whole in the window", box["left"] >= 0 and box["right"] <= box["w"] and box["bottom"] <= box["h"], box)
    shut_menu(page)
    page.shot().save(os.path.join(SHOTS, f"{name}-on.png"))
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, f"{name}-on-mat.png"))
    tags, view = page.eval(TAGS), page.eval(VIEW)
    said = {tag["on"]: tag["says"] for tag in tags}
    want = {"card": "blue", "blue": "blue", "green": "green", "red": "red"}  # not the grey start, nor the only parcel
    check(f"{where}: on, the card and the houses say their colours", said == {thing: SAYS[locale][colour] for thing, colour in want.items()}, said)
    out = [t["says"] for t in tags if t["x"] < view["x"] or t["x"] + t["w"] > view["x"] + view["w"] or t["y"] < view["y"] or t["y"] + t["h"] > view["y"] + view["h"]]
    check(f"{where}: each name is whole in the view", not out, out)
    check(f"{where}: no name lies on another", not overlapping(tags), overlapping(tags))
    circles = page.eval(CIRCLES)
    check(f"{where}: every circle on the blocks has its name", circles and min(circles) > 40, circles)
    wide = page.eval("document.documentElement.scrollWidth - innerWidth")
    check(f"{where}: the page is no wider than its window", wide <= 1, wide)

    page.send("Page.reload")
    page.wait(1.0)
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1.5)
    check(f"{where}: kept after the page is loaded again", len(page.eval(TAGS)) == len(tags) and min(page.eval(CIRCLES) or [0]) > 40, (page.eval(TAGS), page.eval(CIRCLES)))
    switch(page, False)
    shut_menu(page)
    check(f"{where}: off again, no name is left", page.eval(TAGS) == [] and set(page.eval(CIRCLES)) == {22}, (page.eval(TAGS), page.eval(CIRCLES)))
    check(f"{where}: nor anything kept", page.eval(f"localStorage.getItem('{KEY}')") is None)
    after = page.shot()
    after.save(os.path.join(SHOTS, f"{name}-off-again.png"))
    if width > 700:
        # The mat and its panel are the very same picture; the mouse rests elsewhere than before.
        x, y, w, h = page.rect(T("mat-3d"))
        area = (int(x), int(y), int(x + w), int(y + h))
        differs = ImageChops.difference(before.convert("RGB").crop(area), after.convert("RGB").crop(area)).point(lambda v: 255 if v > 24 else 0).getbbox()
        check(f"{where}: and the 3D view is as it was", differs is None, differs)


def crowd(page):
    """The most names over one mat, on a phone."""
    open_level(page, 390, 844, "th", "mission-11", {})
    switch(page, True)
    shut_menu(page)
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, "crowd.png"))
    tags = page.eval(TAGS)
    check("crowd: all twelve are there", len(tags) == 12, len(tags))
    check("crowd: no name lies on another", not overlapping(tags), overlapping(tags))


def pushed(page):
    """Level 1-4: the robot pushes the blue parcel; the same run with the names on and off."""
    ends = {}
    for names in (False, True):
        open_level(page, 1280, 720, "en", "moves-4", {"moves-4": program(move(530, "b-move"))})
        if names:
            switch(page, True)
            shut_menu(page)
        at_first = {t["on"]: t for t in page.eval(TAGS)}
        page.eval(f"{T('learn-run')}.click()")
        page.until(f"!!{T('learn-banner')} && !!{T('learn-result')}", timeout=240)
        page.wait(0.8)
        ends[names] = (page.eval(f"{T('learn-banner')}.dataset.result"), text(page, "learn-result"))
        page.shot().save(os.path.join(SHOTS, f"pushed-{'on' if names else 'off'}.png"))
        if names:
            tag = {t["on"]: t for t in page.eval(TAGS)}.get("parcel-blue")
            start = at_first.get("parcel-blue")
            check("pushed: the blue parcel says Blue", start and start["says"] == "Blue", at_first)
            check("pushed: its name went with it", start and tag and abs(tag["x"] - start["x"]) > 60, (start, tag))
    check("pushed: the run is the same with the names on and off", ends[True] == ends[False] and ends[True][0] == "pass", ends)


def blocks_page(page):
    size(page, 1280, 720)
    dp.open_blocks(page, BASE, dp.program(sees("RED", "b-red")), python=False, keep={KEY: "on"})
    circles = page.eval(CIRCLES)
    check("Blocks page: the circles have their names", circles and min(circles) > 40, circles)
    field = "[...document.querySelectorAll('g[data-id=\"b-red-is\"] image')].at(-1)"
    if page.rect(field):
        page.click(field)
        page.wait(0.6)
        items = page.eval("[...document.querySelectorAll('.blocklyDropDownDiv .blocklyMenuItem img')].map((i) => [i.alt, i.width])")
        check("Blocks page: and so does the list", [alt for alt, _ in items] == ["red", "yellow", "green", "blue", "white", "no colour"] and min(w for _, w in items) > 40, items)
        page.shot().save(os.path.join(SHOTS, "blocks-list.png"))
    else:
        check("Blocks page: the block is there", False)


def maker(page):
    size(page, 1280, 720)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('{KEY}', 'on')")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-make-level')} && !{T('learn-make-level')}.disabled")
    page.click(T("learn-make-level"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    page.wait(1.0)
    page.click(T("maker-add-zone"))
    names = page.eval("[...document.querySelectorAll('.maker-colour-named > span')].map((e) => e.textContent)")
    check("Level maker: each colour has its name under it", names == ["Green", "Red", "Blue", "Yellow", "Grey", "Orange", "Purple"], names)
    press(page, "maker-piece-name")
    page.shot().save(os.path.join(SHOTS, "maker.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9386"))
    profile = tempfile.mkdtemp(prefix="colour-names-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader-webgl",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    parts = [(f"{w} {locale}", lambda page, a=(w, h, locale): level(page, *a))
             for w, h, locale in ((1280, 720, "en"), (390, 844, "th"), (1280, 720, "th"), (390, 844, "en"))]
    parts += [("Crowd", crowd), ("Pushed", pushed), ("Blocks page", blocks_page), ("Level maker", maker)]
    try:
        page = dp.open_page(port)
        for name, part in parts:
            try:
                part(page)
            except Exception as error:  # one part that breaks must not hide the others
                check(f"{name} runs through", False, f"{type(error).__name__}: {error}")
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
