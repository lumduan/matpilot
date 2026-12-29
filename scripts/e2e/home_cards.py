#!/usr/bin/env python3
"""End-to-end check of the home page's five picture cards in headless Chromium (the maintainer's
ask of 2026-12-29: children look at pictures, not at a page of words):

1. In English and Thai, at 360, 390, 768 and 1280 px, light and dark: five cards, Learn first and
   widest; no word cut off, nothing wider than the window, and all five in sight or one short
   scroll away; the top bar still names the same pages. All below the cards has their left and
   right edges: the steps come first, the words for grown-ups last.
2. The whole card is the link: a click in the middle of its picture opens its page, and so do a
   tap and the keyboard.
3. The pictures rest until pointed at; on a touch screen they move by themselves for a moment, then
   rest; with less motion asked for nothing moves at all.

Usage: home_cards.py http://127.0.0.1:3399 [folder for pictures]   (CHROME names the browser)
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
T = dp.by_testid
CARDS = {"learn": "/learn", "blocks": "/blocks", "robots": "/robot", "mats": "/mats", "docs": "/docs"}
# A computer with a mouse. Without this, Chrome on a machine that has none, such as GitHub's, says
# `hover: none`, and the page rightly behaves as on a touch screen. (Touch is emulated on top.)
MOUSE = "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"
results = []

# How many of the pictures' parts are moving now.
MOVING = """[...document.querySelectorAll('.picture-card')].flatMap((card) => card.getAnimations({ subtree: true }))
  .filter((a) => a.animationName?.startsWith('picture-') && a.playState === 'running').length"""

# What is wrong with the cards' words: cut off, outside their card, or under something else.
LAYOUT = """(() => {
  const wrong = [];
  const cards = [...document.querySelectorAll('.picture-card')];
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    for (const part of card.querySelectorAll('.picture-card-word, .picture-card-first, .picture-card-line')) {
      const r = part.getBoundingClientRect();
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || part.scrollWidth > part.clientWidth + 1)
        wrong.push(part.textContent.trim());
    }
    const picture = card.querySelector('svg').getBoundingClientRect();
    if (picture.width < box.width - 8 || picture.height < 80) wrong.push('picture of ' + card.dataset.testid);
  }
  return { wrong, order: cards.map((c) => c.dataset.testid.slice(10)), widths: cards.map((c) => Math.round(c.getBoundingClientRect().width)),
    end: Math.round(Math.max(...cards.map((c) => c.getBoundingClientRect().bottom + scrollY))),
    edge: Math.round(Math.min(...cards.map((c) => Math.min(c.getBoundingClientRect().left, innerWidth - c.getBoundingClientRect().right)))),
    page: document.documentElement.scrollWidth <= innerWidth };
})()"""

# The page under the cards: each section's distance from the cards' own two edges, and what comes last.
BELOW = """(() => {
  const cards = document.querySelector('.picture-cards').getBoundingClientRect();
  const parts = [...document.querySelectorAll('main .doc-section, main .home-cards, main .doc-credit')];
  return { off: parts.map((each) => { const r = each.getBoundingClientRect(); return Math.round(Math.max(Math.abs(r.left - cards.left), Math.abs(r.right - cards.right))); }),
    last: document.querySelector('main').lastElementChild.lastElementChild.dataset.testid,
    next: document.querySelector('main .doc-section h2').id,
    boxes: [...document.querySelectorAll('.home-about > li')].map((each) => Math.round(each.getBoundingClientRect().top)) };
})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def window(page, width, height, touch=False, dark=False, still=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if still else "no-preference"}]})


def home(page, locale="en"):
    page.go(BASE + "/robots.txt")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.go(BASE + "/")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.until("document.querySelectorAll('.picture-card').length === 5", 30)
    page.wait(0.5)


def middle(page, selector):
    page.eval(f"{selector}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.2)
    return page.eval(f"(() => {{ const r = {selector}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }})()")


def mouse(page, x, y, press=False):
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y})
    if press:
        for kind in ("mousePressed", "mouseReleased"):
            page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left", "clickCount": 1})


def looks(page):
    for locale in ("en", "th"):
        for width, height, touch, dark in ((1280, 800, False, False), (768, 1024, True, True), (390, 844, True, False), (360, 740, True, True)):
            window(page, width, height, touch, dark)
            home(page, locale)
            seen = page.eval(LAYOUT)
            where = f"{locale} {width} px{' dark' if dark else ''}"
            check(f"{where}: no word of a card is cut off, and nothing is wider than the window", not seen["wrong"] and seen["page"], json.dumps(seen, ensure_ascii=False))
            check(f"{where}: Learn is first and widest", seen["order"] == list(CARDS) and seen["widths"][0] == max(seen["widths"]) > seen["widths"][1] * 1.5, json.dumps(seen["widths"]))
            check(f"{where}: the cards keep clear of the window's edges", seen["edge"] >= 12, str(seen["edge"]))
            check(f"{where}: all five are within one and a third windows", seen["end"] <= height * 1.34, f"they end at {seen['end']} of {height}")
            below = page.eval(BELOW)
            check(f"{where}: all below the cards has the cards' own left and right edges", len(below["off"]) >= 6 and max(below["off"]) <= 1, json.dumps(below["off"]))
            check(f"{where}: the steps come right after the cards, the words for grown-ups last",
                  below["next"] == "start-title" and below["last"] == "home-about" and len(below["boxes"]) == (2 if locale == "en" else 3)
                  and (width < 1000 or len(set(below["boxes"])) == 1), json.dumps(below))
            if SHOTS:
                page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
                save(page, f"home-{locale}-{width}")
                save(page, f"whole-{locale}-{width}", whole=True)
    window(page, 1280, 800)
    home(page, "th")
    bar = page.eval("[...document.querySelectorAll('nav.studio-nav a')].map((a) => a.textContent.trim())")
    check("the top bar still names the same pages", {"บล็อก", "หุ่นยนต์", "สนาม", "เรียน", "คู่มือ"} <= set(bar), json.dumps(bar, ensure_ascii=False))


def save(page, name, whole=False):
    data = page.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": whole, **({"clip": {
        "x": 0, "y": 0, "width": page.eval("innerWidth"), "height": page.eval("document.documentElement.scrollHeight"), "scale": 1}} if whole else {})})["data"]
    with open(os.path.join(SHOTS, name + ".png"), "wb") as out:
        out.write(base64.b64decode(data))


def opens(page):
    window(page, 1280, 800)
    for card, path in CARDS.items():
        home(page)
        mouse(page, *middle(page, f"{T('home-card-' + card)}.querySelector('svg')"), press=True)
        page.until(f"location.pathname === '{path}'", 30)
        check(f"a click on the picture of {card} opens {path}", True)
    home(page)
    page.eval(f"{T('home-card-blocks')}.focus()")
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13, "text": "\r"})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.until("location.pathname === '/blocks'", 30)
    check("Enter on a card opens its page", True)
    window(page, 390, 844, touch=True)
    home(page)
    x, y = middle(page, f"{T('home-card-mats')}.querySelector('svg')")
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.until("location.pathname === '/mats'", 30)
    check("a tap on a card opens its page", True)


def moves(page):
    window(page, 1280, 800)
    home(page)
    check("this browser has a mouse to point with", page.eval("matchMedia('(hover: hover)').matches"))
    mouse(page, 2, 2)
    page.wait(0.3)
    check("with a mouse the pictures rest", page.eval(MOVING) == 0, str(page.eval(MOVING)))
    for card in CARDS:
        mouse(page, *middle(page, f"{T('home-card-' + card)}.querySelector('svg')"))
        page.wait(0.3)
        moving = page.eval(MOVING)
        check(f"pointed at, the picture of {card} moves", moving > 0, str(moving))
        if SHOTS:
            page.wait(0.4)
            save(page, f"moving-{card}")
    mouse(page, 2, 2)
    page.wait(0.3)
    check("and rests again when the mouse leaves", page.eval(MOVING) == 0, str(page.eval(MOVING)))
    window(page, 390, 844, touch=True)
    home(page)
    check("and none on a touch screen", page.eval("matchMedia('(hover: none)').matches"))
    page.until(f"{MOVING} > 0", 6)
    check("on a touch screen the pictures in view move by themselves", True)
    page.until(f"{MOVING} === 0", 12)
    check("and rest after a moment", True)
    window(page, 1280, 800, still=True)
    home(page)
    mouse(page, *middle(page, f"{T('home-card-learn')}.querySelector('svg')"))
    page.wait(0.4)
    still = page.eval("[...document.querySelectorAll('.picture-card')].flatMap((card) => card.getAnimations({ subtree: true })).length")
    check("with less motion asked for, nothing moves", still == 0, str(still))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9371"))
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="home-cards-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", MOUSE, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        looks(page)
        moves(page)
        opens(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
