#!/usr/bin/env python3
"""End-to-end check of two children at one computer (ADR 0060; src/lib/learn/pair.ts,
src/hooks/usePair.ts, src/components/learn/PairStrip.tsx), on the built site, in headless Chromium:

- the menu on one's own face on the Learn map has "Two of us"; with nobody else here it makes the
  friend at once, and the page stays the first one's;
- with others here it asks who, in faces; then the button of the one learning shows both faces;
- on a level the two faces are beside a hand and a speech bubble; a level passed gives both their
  stars, each their own best, and nobody else; the next level opened changes them over, and so does
  a press on them, or Enter;
- the map's Carry on stays the first one's, and the friend's own page has what they passed;
- "Just me", another learner's face, an hour of nobody and another tab each show one learner again, and
  the map and a level are then as they were, to the pixel;
- a guide and a race show the two as well;
- Thai and English, 390 and 1280 px, light and dark, a mouse and a finger: nothing scrolls
  sideways, what there is to press is 44 px high; no page errors.

Usage: learn_two.py http://127.0.0.1:3399 [map level looks]   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
PARTS = sys.argv[2:] or ["map", "level", "looks"]
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-two-")
T = dp.by_testid
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
LEARNERS = "matpilot.learn.learners.v1"
PAIR = "matpilot.learn.pair.tab"
OWN = "document.querySelector('.learner-chip[aria-pressed=true]')"
PLOY = {"hair": "bob", "extra": "glasses", "skin": 2, "hairColour": 1, "ground": 4}
TON = {"hair": "side", "extra": "cap", "skin": 1, "hairColour": 1, "ground": 0}
MINT = {"hair": "tails", "extra": "none", "skin": 3, "hairColour": 0, "ground": 2}
THREE = {"list": [{"id": "first", "name": "Ploy", "face": PLOY}, {"id": "ton00001", "name": "Ton", "face": TON},
                  {"id": "mint0001", "name": "Mint", "face": MINT}], "current": "first"}
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def there(page, testid):
    return page.eval(f"!!{T(testid)}")


def stored(page, key):
    return page.eval(f"JSON.parse(localStorage.getItem({json.dumps(key)}) ?? 'null')")


def store(page, key, value):
    page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value if isinstance(value, str) else json.dumps(value))})")


def move(distance, direction="FORWARD"):
    """A kept program of one move, with old-ports.ts's mark (ROBOT_PORTS)."""
    block = {"type": "mp_move", "fields": {"DIRECTION": direction, "UNIT": "MM"},
             "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": distance}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": block}}]}, "robotPorts": 2}


def level(stars, blocks=5, program=None):
    return {"passed": stars > 0, "stars": stars, "blocks": blocks if stars else None, "program": program}


def size(page, width, height, dark=False, less_motion=True):
    phone = width < 900
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": phone, "maxTouchPoints": 5 if phone else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if less_motion else "no-preference"}]})


def shot(page, name):
    page.wait(0.3)
    picture = page.shot().convert("RGB")
    picture.save(os.path.join(SHOTS, f"{name}.png"))
    return picture


def fresh(page, locale="en", learners=None):
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear(); sessionStorage.removeItem('" + PAIR + "')")
    store(page, LOCALE, locale)
    if learners:
        store(page, LEARNERS, learners)


def the_map(page):
    page.go(f"{BASE}/learn")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.until(f"!!{T('learner-0')} && !{T('learner-0')}.disabled", 30)
    # Today's level comes a moment later than the map.
    page.until(f"!!{T('today-card')} || !document.querySelector('.today-row[aria-hidden]')", 30)
    page.wait(0.8)


def menu(page, item=None):
    if not there(page, "learner-menu"):
        page.click(OWN)
        page.until(f"!!{T('learner-menu')}", 5)
    if item:
        page.click(T(item))


def sit(page, friend="ton00001"):
    menu(page, "pair-two")
    page.until(f"!!{T('pair-dialog')}", 5)
    page.click(T(f"pair-with-{friend}"))
    page.until("!document.querySelector('dialog[open]')", 5)
    page.wait(0.3)


def own_button(page):
    """The name on the button of the one learning, and how many faces are on it."""
    return page.eval(f"[{OWN}.innerText.trim(), {OWN}.querySelectorAll('.learner-face').length]")


def key(page, name, code):
    for kind in ("rawKeyDown", "char", "keyUp") if name == "Enter" else ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": code, **({"text": "\r"} if kind == "char" else {})})
    page.wait(0.3)


def presses(page):
    """Who presses: as the strip says it, and as the two faces stand."""
    return page.eval(f"""(() => {{ const strip = {T('pair-strip')}; if (!strip) return null;
      const at = (who) => strip.querySelector(`[data-testid=pair-face-${{who}}] .learner-face`).getBoundingClientRect().x;
      return [strip.dataset.presses, at('learner') < at('partner') ? 'learner' : 'partner']; }})()""")


def same(a, b):
    return a.size == b.size and ImageChops.difference(a, b).getbbox() is None


def on_the_map(page):
    size(page, 1280, 720)
    fresh(page)
    the_map(page)
    alone = shot(page, "map-one-1280")
    menu(page)
    check("the menu of the only learner here has Two of us", page.eval(f"{T('pair-two')}?.innerText.trim()") == "Two of us")
    shot(page, "menu-one-1280")
    page.click(T("pair-two"))
    page.until(f"!!{T('learner-dialog')}", 5)
    check("with nobody else here, the friend is made at once", "Who is with you?" in page.eval(f"{T('learner-dialog')}.innerText"))
    page.eval(f"{T('learners-name')}.focus()")
    page.send("Input.insertText", {"text": "Nok"})
    page.click(T("learners-ok"))
    page.until("!document.querySelector('dialog[open]')", 5)
    kept = stored(page, LEARNERS)
    check("the friend is a learner here now, and the page is still the first one's",
          [each["name"] for each in kept["list"]] == ["", "Nok"] and kept["current"] == "first", repr(kept))
    check("one button shows both faces and both names", own_button(page) == ["Learner 1 and Nok", 2], repr(own_button(page)))
    check("and the friend has no second button", page.eval("document.querySelectorAll('.learners .learner-chip').length") == 1)

    fresh(page, learners=THREE)
    store(page, PROGRESS, {"levels": {"moves-1": level(3, 1)}, "last": "moves-1"})
    the_map(page)
    before = shot(page, "map-three-1280")
    menu(page, "pair-two")
    page.until(f"!!{T('pair-dialog')}", 5)
    faces = page.eval(f"[...{T('pair-dialog')}.querySelectorAll('.pair-choices button')].map((b) => b.innerText.trim())")
    check("with others here it asks who, in faces", faces == ["Ton", "Mint", "A new learner"], repr(faces))
    check("the keyboard is on the first of them", page.eval("document.activeElement?.dataset.testid") == "pair-with-ton00001")
    shot(page, "who-1280")
    key(page, "Enter", 13)
    page.until("!document.querySelector('dialog[open]')", 5)
    page.wait(0.4)
    check("the two are on one button, and the others keep theirs",
          own_button(page) == ["Ploy and Ton", 2] and page.eval("[...document.querySelectorAll('.learners .learner-chip')].length") == 2, repr(own_button(page)))
    check("the keyboard is back at it", page.eval(f"document.activeElement === {OWN}"))
    page.eval("document.activeElement.blur()")
    shot(page, "map-two-1280")
    check("the map is the first one's", page.eval(f"{T('learn-count')}.textContent").startswith("1 "), page.eval(f"{T('learn-count')}.textContent"))
    other = dp.new_page(PORT)
    size(other, 1280, 720)
    the_map(other)
    check("another tab shows one learner", own_button(other) == ["Ploy", 1], repr(own_button(other)))
    other.send("Page.close")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learner-0')} && !{T('learner-0')}.disabled", 30)
    check("a reload keeps the two", own_button(page) == ["Ploy and Ton", 2], repr(own_button(page)))

    menu(page)
    check("the menu has Just me now", page.eval(f"{T('pair-alone')}?.innerText.trim()") == "Just me" and not there(page, "pair-two"))
    shot(page, "menu-two-1280")
    page.click(T("pair-alone"))
    check("Just me: nothing is kept of it", page.eval(f"sessionStorage.getItem('{PAIR}')") is None)
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 5, "y": 700})
    the_map(page)
    check("and the map is as it was, to the pixel", same(before, shot(page, "map-three-again-1280")))
    sit(page)
    page.click(T("learner-2"))
    page.wait(0.3)
    check("another learner's face ends it: the page is theirs, alone", own_button(page) == ["Mint", 1], repr(own_button(page)))
    page.click(T("learner-0"))
    page.wait(0.3)
    check("and it does not come back by itself", own_button(page) == ["Ploy", 1], repr(own_button(page)))
    sit(page)
    page.eval(f"(() => {{ const p = JSON.parse(sessionStorage.getItem('{PAIR}')); p.used -= 3600001; sessionStorage.setItem('{PAIR}', JSON.stringify(p)); }})()")
    the_map(page)
    check("after an hour of nobody it is over", own_button(page) == ["Ploy", 1], repr(own_button(page)))
    store(page, LEARNERS, {"list": [{"id": "first", "name": ""}], "current": "first"})
    page.eval(f"localStorage.removeItem('{PROGRESS}')")
    the_map(page)
    check("one learner's map is the same before and after", same(alone, shot(page, "map-one-again-1280")))
    size(page, 390, 844)
    store(page, LEARNERS, {**THREE, "current": "mint0001"})
    the_map(page)
    menu(page)
    page.wait(0.3)
    box = page.eval(f"(() => {{ const r = {T('learner-menu')}.getBoundingClientRect(); return [r.x, r.right, r.y, r.bottom, innerWidth, innerHeight, scrollX]; }})()")
    check("on a phone the menu of a learner at the side is wholly in the window, and the page stays 390 px wide",
          box[0] >= 0 and box[1] <= 390 and box[2] >= 0 and box[3] <= 844 and box[4:] == [390, 844, 0], repr(box))
    shot(page, "menu-side-390")


def open_level(page, ident):
    page.go(f"{BASE}/learn/{ident}")
    page.until("!!document.querySelector('.learn-workspace .blocklySvg')", 60)


def ready_to_run(page):
    page.until(f"!!{T('learn-run')} && !{T('learn-run')}.disabled && {T('mat-3d')}?.dataset.status === 'ready'", 90)


def at_a_level(page):
    size(page, 1280, 720)
    fresh(page, learners=THREE)
    store(page, PROGRESS, {"levels": {"moves-1": level(0, program=move(450)), "moves-2": level(0, program=move(425, "BACKWARD"))}})
    # The friend was better at 1-1 once, with a program of their own.
    store(page, f"{PROGRESS}.ton00001", {"levels": {"moves-1": level(2, 9, move(440)), "moves-5": level(0)}, "last": "moves-5"})
    open_level(page, "moves-1")
    check("one learner sees no hands", not there(page, "pair-strip") and there(page, "learn-who"))
    # Ton looks at 1-2 alone, and does nothing: the editor keeps the program it starts with.
    the_map(page)
    page.click(T("learner-1"))
    open_level(page, "moves-2")
    page.until(f"!!JSON.parse(localStorage.getItem('{PROGRESS}.ton00001')).levels['moves-2']?.program", 20)
    opened = stored(page, f"{PROGRESS}.ton00001")["levels"]["moves-2"]["program"]["blocks"]["blocks"]
    check("a level only opened has its start program kept", len(opened) == 1 and "next" not in opened[0], repr(opened))
    the_map(page)
    page.click(T("learner-0"))
    page.wait(0.3)
    sit(page)
    open_level(page, "moves-1")
    page.until(f"!!{T('pair-strip')}", 10)
    page.wait(1.2)
    check("on a level: Ploy presses, Ton tells", presses(page) == ["first", "learner"], repr(presses(page)))
    check("it says so in words", page.eval(f"{T('pair-strip')}.getAttribute('aria-label')") == "Ploy presses, Ton tells. Change over",
          page.eval(f"{T('pair-strip')}.getAttribute('aria-label')"))
    check("their two faces are there once", not there(page, "learn-who"))
    ready_to_run(page)
    shot(page, "level-1280")
    page.click(T("learn-run"))
    page.until(f"{T('learn-result')}?.dataset.result === 'pass'", 90)
    mine, theirs = stored(page, PROGRESS), stored(page, f"{PROGRESS}.ton00001")
    check("passed: both have its stars", [p["levels"]["moves-1"]["stars"] for p in (mine, theirs)] == [3, 3] and theirs["levels"]["moves-1"]["passed"],
          repr([mine, theirs])[:400])
    check("the friend's program is still their own, and so is their place", theirs["levels"]["moves-1"]["program"] == move(440) and theirs["last"] == "moves-5",
          repr(theirs)[:400])
    check("nobody else has them", stored(page, f"{PROGRESS}.mint0001") is None)
    check("the hands stay while they look at it", presses(page) == ["first", "learner"], repr(presses(page)))
    shot(page, "passed-1280")
    # With motion on, the next level's page shows them change places.
    size(page, 1280, 720, less_motion=False)
    page.click(T("learn-next"))
    page.until(f"{T('learn-level')}?.dataset.level === 'moves-2' && !!{T('pair-strip')}", 30)
    page.until(f"{T('pair-strip')}.dataset.presses === 'ton00001'", 60)
    check("the faces move to their places", page.eval(f"getComputedStyle({T('pair-face-learner')}).transitionDuration") == "0.55s")
    page.wait(0.8)
    check("the next level: Ton presses", presses(page) == ["ton00001", "partner"], repr(presses(page)))
    check("a screen reader is told", page.eval("document.querySelector('.pair [role=status]').textContent") == "Ton presses, Ploy tells.")
    shot(page, "next-1280")
    size(page, 1280, 720)
    page.click(T("pair-strip"))
    check("a press changes them over", presses(page) == ["first", "learner"], repr(presses(page)))
    page.eval(f"{T('pair-strip')}.focus()")
    key(page, "Enter", 13)
    check("and so does Enter", presses(page) == ["ton00001", "partner"], repr(presses(page)))
    ready_to_run(page)
    page.click(T("learn-run"))
    page.until(f"{T('learn-result')}?.dataset.result === 'pass'", 90)
    try:
        page.until(f"!!JSON.parse(localStorage.getItem('{PROGRESS}.ton00001')).levels['moves-2'].program.blocks.blocks[0].next", 20)
    except TimeoutError:
        pass
    theirs = stored(page, f"{PROGRESS}.ton00001")["levels"]["moves-2"]
    check("a level the friend had only opened: the stars, and the program",
          theirs["stars"] == 3 and theirs["program"]["blocks"]["blocks"][0].get("next", {}).get("block", {}).get("type") == "mp_move", repr(theirs)[:300])

    the_map(page)
    check("Carry on is the first one's", page.eval(f"{T('learn-continue')}.getAttribute('href')").endswith("/learn/moves-3"),
          page.eval(f"{T('learn-continue')}.getAttribute('href')"))
    menu(page, "pair-alone")
    page.click(T("learner-1"))
    page.wait(0.5)
    check("the friend's own map has both levels, and goes on from their place",
          page.eval(f"['moves-1', 'moves-2'].map((id) => document.querySelector(`[data-testid=learn-bubble-${{id}}]`).dataset.state).join()") == "passed,passed"
          and page.eval(f"{T('learn-continue')}.getAttribute('href')").endswith("/learn/moves-5"),
          page.eval(f"{T('learn-continue')}.getAttribute('href')"))


def looks(page):
    """Every size, and the pages with no blocks: a guide and a race."""
    pair = {"learner": "first", "partner": "ton00001", "hands": "ton00001"}
    for width, height, dark, locale, paths in (
            (390, 844, False, "th", ("/learn", "/learn/moves-2", "/learn/build-1", "/learn/race-1")),
            (390, 844, True, "en", ("/learn", "/learn/team-1")),
            (1280, 720, True, "th", ("/learn", "/learn/moves-2", "/learn/race-1"))):
        size(page, width, height, dark)
        fresh(page, locale, THREE)
        page.eval(f"sessionStorage.setItem('{PAIR}', JSON.stringify({{ ...{json.dumps(pair)}, used: Date.now() }}))")
        for path in paths:
            where = f"{locale} {width}{' dark' if dark else ''} {path}"
            name = f"{path.rsplit('/', 1)[-1]}-{locale}-{width}{'-dark' if dark else ''}"
            if path == "/learn":
                the_map(page)
                menu(page)
                low = page.eval(f"[...{T('learner-menu')}.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length")
                inside = page.eval(f"(() => {{ const r = {T('learner-menu')}.getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight; }})()")
                check(f"{where}: all of the menu is in the window, and a finger can press all of it", low == 0 and inside)
                shot(page, f"menu-{name}")
                page.click(T("pair-alone"))
                menu(page, "pair-two")
                page.until(f"!!{T('pair-dialog')}", 5)
                shot(page, f"who-{name}")
                page.click(T("pair-with-ton00001"))
                page.wait(0.4)
                page.eval(f"sessionStorage.setItem('{PAIR}', JSON.stringify({{ ...{json.dumps(pair)}, used: Date.now() }}))")
            else:
                page.go(f"{BASE}{path}")
                page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
                page.until(f"!!{T('pair-strip')}", 30)
                page.until("!document.querySelector('.learn-workspace') || !!document.querySelector('.learn-blocks[hidden]') || !!document.querySelector('.learn-workspace .blocklySvg')", 60)
                page.wait(1.5)
                box = page.eval(f"(() => {{ const r = {T('pair-strip')}.getBoundingClientRect(); return [r.x, r.right, r.y, r.bottom, r.height]; }})()")
                check(f"{where}: the two are wholly in the window, high enough for a finger",
                      box[0] >= 0 and box[1] <= width and box[2] >= 0 and box[3] <= height and box[4] >= 44, repr(box))
                cut = page.eval(f"[...{T('pair-strip')}.querySelectorAll('.pair-job')].filter((e) => e.scrollWidth > e.clientWidth).length")
                check(f"{where}: no word is cut", cut == 0)
                # A phone has no mouse (the touch emulation says so). At a computer's width the machine answers
                # for itself, and GitHub's have none: Chrome does not pretend `hover`.
                finger, hand, no_mouse = page.eval("""[...['.pair-finger', '.pair-mouse'].map((part) =>
                  getComputedStyle(document.querySelector(part)).display !== 'none'), matchMedia('(hover: none)').matches]""")
                check(f"{where}: a finger where there is no mouse, else a hand on one",
                      finger == no_mouse and hand != finger and (no_mouse or width > 900), repr([finger, hand, no_mouse]))
                shot(page, f"level-{name}")
            check(f"{where}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth"))


def main():
    global PORT
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    PORT = int(os.environ.get("E2E_PORT", "9374"))
    profile = tempfile.mkdtemp(prefix="matpilot-two-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader-webgl",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", dp.stay_here(BASE), "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        for part, run in (("map", on_the_map), ("level", at_a_level), ("looks", looks)):
            if part in PARTS:
                run(page)
        errors = page.errors()
        check("no page errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS}")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
