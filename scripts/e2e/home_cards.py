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
   rest; with less motion asked for nothing moves at all. A card pointed at by its lower edge lifts
   and stays lifted.
4. The mouse coming onto a card ticks once: not before the first press (the browsers' rule), not
   under a finger, not with the block sounds off.
5. The top bar has each page's little picture before its name on every page wider than 1264 px, and
   in a phone's menu; no bar gets another row because of them, at any width from 360 to 1920 px.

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
PAGES = ("/", "/blocks", "/robot", "/mats", "/learn", "/docs")
results = []
# Without this, headless Chrome lets a page make sound before anything on it is pressed; a person's does not.
PRESS_FIRST = "--autoplay-policy=document-user-activation-required"

# The sounds the page makes, counted before any of its own scripts run (as sounds_and_history.py).
COUNT_AUDIO = """(() => {
  window.__sounds = 0;
  const make = window.BaseAudioContext?.prototype.createOscillator;
  if (make) BaseAudioContext.prototype.createOscillator = function () { window.__sounds++; return make.call(this); };
})()"""

# The top bar: its height, what of its pages' names is cut off or broken over two rows, and the
# little pictures in sight; then its height with the pictures taken away.
BAR = """(() => {
  const bar = document.querySelector('.studio-bar');
  const names = [...bar.querySelectorAll('.studio-nav-link, .studio-nav-menu > summary')].filter((each) => each.offsetParent);
  const icons = [...bar.querySelectorAll('.studio-nav-link .page-icon')];
  const seen = { height: Math.round(bar.getBoundingClientRect().height),
    wrong: names.filter((each) => each.scrollWidth > each.clientWidth + 1 || each.getBoundingClientRect().height > 40).map((each) => each.textContent),
    icons: icons.filter((each) => each.offsetParent && each.getBoundingClientRect().width >= 18).length,
    links: names.filter((each) => each.matches('a')).length,
    pages: bar.querySelectorAll('nav.studio-nav a').length,
    over: document.documentElement.scrollWidth - innerWidth };
  for (const icon of icons) icon.style.display = 'none';
  const plain = { height: Math.round(bar.getBoundingClientRect().height), over: document.documentElement.scrollWidth - innerWidth };
  for (const icon of icons) icon.style.display = '';
  return { ...seen, plain };
})()"""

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


def edge(page):
    window(page, 1280, 800)
    home(page)
    mouse(page, 2, 2)
    page.wait(0.4)
    x, y = page.eval(f"(() => {{ const r = {T('home-card-blocks')}.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom - 2]; }})()")
    ups = []
    mouse(page, x, y)
    for _ in range(12):
        page.wait(0.06)
        ups.append(page.eval(f"new DOMMatrix(getComputedStyle({T('home-card-blocks')}).transform).m42"))
    check("pointed at by its lower edge, a card lifts and stays lifted", ups[-1] < -4 and ups == sorted(ups, reverse=True), json.dumps(ups))
    mouse(page, 2, 2)


def look(page, expression):
    """Reads something of the page as page.eval does, but not as if the person had pressed something."""
    return page.send("Runtime.evaluate", {"expression": expression, "returnByValue": True, "userGesture": False})["result"].get("value")


def ticks(page):
    window(page, 1280, 800)
    # Never pressed: from an empty page, and read only with look().
    page.send("Page.navigate", {"url": "about:blank"})
    page.wait(0.3)
    page.send("Page.navigate", {"url": BASE + "/"})
    for _ in range(100):
        page.wait(0.1)
        if look(page, "document.readyState === 'complete' && document.querySelectorAll('.picture-card').length === 5"):
            break
    page.wait(1)
    sounds = lambda: look(page, "window.__sounds")  # noqa: E731

    def over(card):
        """The mouse from outside every card onto this one: how many sounds that makes."""
        mouse(page, 2, 2)
        page.wait(0.15)
        before = sounds()
        x, y = look(page, f"(() => {{ const r = {T('home-card-' + card)}.querySelector('svg').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }})()")
        for step in range(6):  # moving about on it, as a hand does
            mouse(page, x + 6 * step, y + 3 * step)
            page.wait(0.04)
        page.wait(0.15)
        return sounds() - before

    quiet = [over("learn"), over("blocks")]
    pressed = look(page, "navigator.userActivation.hasBeenActive")
    check("before the first press on the page, no card makes a sound", quiet == [0, 0] and pressed is False, json.dumps([quiet, pressed]))
    mouse(page, 640, 790, press=True)
    page.wait(0.5)
    check("nothing missed is made up for at that press", sounds() == 0, str(sounds()))
    heard = [over(card) for card in CARDS]
    check("the mouse coming onto a card ticks, once", heard == [1] * 5, json.dumps(heard))
    page.eval("localStorage.setItem('matpilot.sound.effects.v1', 'off'); dispatchEvent(new StorageEvent('storage', { key: 'matpilot.sound.effects.v1' }))")
    check("and not with the block sounds off", over("mats") == 0)
    page.eval("localStorage.removeItem('matpilot.sound.effects.v1'); dispatchEvent(new StorageEvent('storage', { key: 'matpilot.sound.effects.v1' }))")
    before = sounds()
    page.eval(f"{T('home-card-robots')}.closest('li').dispatchEvent(new PointerEvent('pointerover', {{ bubbles: true, pointerType: 'touch' }}))")
    page.wait(0.2)
    check("nor under a finger", sounds() == before)
    page.eval(f"{T('home-card-robots')}.closest('li').dispatchEvent(new PointerEvent('pointerover', {{ bubbles: true, pointerType: 'mouse' }}))")
    page.wait(0.2)
    check("(which a mouse the same way does)", sounds() == before + 1)


def bars(page):
    for locale in ("en", "th"):
        for path in PAGES:
            window(page, 1280, 800)
            page.go(BASE + "/robots.txt")
            page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
            page.go(BASE + path)
            page.until("!document.documentElement.hasAttribute('data-words-wait') && !!document.querySelector('.studio-bar .studio-nav-link')", 30)
            page.wait(0.6)
            wrong = {}
            for width in (1920, 1440, 1366, 1280, 1279, 1265, 1264, 1201, 1180, 1121, 1024, 960, 834, 820, 769, 768, 390, 360):
                window(page, width, 800)
                page.wait(0.1)
                bar = page.eval(BAR)
                pictures = width <= 768 or bar["icons"] == (bar["pages"] if width > 1264 else 0)  # a phone has them in its menu (below)
                # One more row is 36 px or more; a few are only a taller button on the bar's other row.
                # Five pages, and Videos once an episode is out (ADR 0051: on its day, by itself).
                if bar["pages"] not in (5, 6) or bar["wrong"] or not pictures or bar["height"] > bar["plain"]["height"] + 12 or bar["over"] > max(0, bar["plain"]["over"]):
                    wrong[width] = bar
            check(f"{locale} {path}: the top bar has its pages' pictures where they fit, and no more rows for them", not wrong, json.dumps(wrong, ensure_ascii=False))
    window(page, 390, 844)
    page.eval("document.querySelector('.studio-nav-menu').open = true")
    menu = page.eval("[...document.querySelectorAll('.studio-nav-menu a')].map((a) => a.querySelector('.page-icon').getBoundingClientRect().width)")
    check("so has the menu on a phone", len(menu) in (5, 6) and min(menu) >= 18, json.dumps(menu))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9371"))
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="home-cards-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", MOUSE, PRESS_FIRST, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": COUNT_AUDIO})
        looks(page)
        moves(page)
        edge(page)
        ticks(page)
        bars(page)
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
