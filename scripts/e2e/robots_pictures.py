#!/usr/bin/env python3
"""End-to-end check of the Robots page as pictures (ADR 0016, "the Robots page as pictures", the
maintainer's ask of 2026-12-30), on the built site, in headless Chromium:

- its five tabs in English and in Thai, light and dark, on a computer and on phones 390 and 360 px
  wide: every button is 44 px or more, every word 13 px or more, none is cut, no Thai word is in
  two, nothing scrolls sideways; on a computer the drawing stays in the window beside every box;
- a new robot says what is still to be measured: the number on a tab, a ruler on each card, "?" on
  the drawing; a number typed, Enter, or a press on the mark makes it measured, and a reload keeps
  it; an example or an older robot has no marks;
- a picture moves while it is pointed at or gone into, always to the end of its round; the first
  length to measure shows itself once; on a touch screen the cards take turns, each once; with less
  motion asked for nothing moves;
- the numbers, the rules and the words for each tab open where they are pressed.

Usage: robots_pictures.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="robots-pictures-shots-")
T = dp.by_testid
PAGE = "document.querySelector('.robots-page')"
TABS = ("body", "wheels", "motors", "sensors", "more")
# A computer with a mouse, also on a machine that has none (home_cards.py says more).
MOUSE = "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"
ROBOT = {**dp.ROBOT, "id": "r-old", "name": "Claw robot",
         "motors": [{"port": "E", "name": "claw"}],
         "sensors": [{"type": "color", "port": "D", "xMm": 24, "yMm": 16, "facing": "down"},
                     {"type": "distance", "port": "F", "xMm": 60, "yMm": -30, "facing": "backward"}]}
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def window(page, width, height, dark=False, still=True):
    touch = width < 700
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if still else "no-preference"}]})


def start(page, locale, *robots):
    page.go(f"{BASE}/robots.txt")
    page.eval(f"localStorage.clear(); localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    if robots:
        page.eval(f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(*robots, open_id=robots[0]['id'])})")
    page.go(f"{BASE}/robot")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 60)
    page.until(f"!!{T('robot-form' if robots else 'robot-make')}", 60)


def tap(page, element):
    page.eval(f"{element}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.15)
    page.click(element)
    page.wait(0.2)


def key(page, text):
    for each in text:
        page.send("Input.dispatchKeyEvent", {"type": "keyDown", "text": each, "key": each})
        page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": each})


def fits(page, name):
    """What a small screen or a long word can break, on the tab shown."""
    # A list lies unseen over its picture, and the words are the picture's; the top bar has checks of its own.
    small = page.eval(f"""[...{PAGE}.querySelectorAll('button, select, input, textarea')].filter((e) => !e.closest('.studio-bar, dialog'))
      .map((e) => [e.dataset.testid ?? e.className, e.getBoundingClientRect()]).filter(([, b]) => b.width > 0)
      .filter(([, b]) => b.height < 43.5 || b.width < 43.5).map(([id, b]) => `${{id}} ${{Math.round(b.width)}}x${{Math.round(b.height)}}`)""")
    check(f"{name}: every button and box is 44 px or more", not small, small[:6])
    words = f"""[...{PAGE}.querySelectorAll('*')].filter((e) => !e.closest('.studio-bar, svg, select, .visually-hidden') &&
      e.getBoundingClientRect().width > 1 && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))"""
    tiny = page.eval(f"{words}.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12.9)"
                     ".map((e) => `${e.className || e.tagName} ${getComputedStyle(e).fontSize} ${e.textContent.slice(0, 20)}`)")
    check(f"{name}: every word is 13 px or more", not tiny, tiny[:6])
    cut = page.eval(f"{words}.filter((e) => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1)"
                    ".map((e) => `${e.textContent.slice(0, 30)} ${e.scrollWidth} in ${e.clientWidth}`)")
    check(f"{name}: no word is cut", not cut, cut[:6])
    # One word under a picture: on one line, two at the most where it is more than a word.
    lines = page.eval(f"""[...{PAGE}.querySelectorAll('.robot-tab-word, .panel-tile-word, .measure-card .field-label, .robot-pick-word')]
      .filter((e) => e.offsetHeight > 0).map((e) => {{ const r = document.createRange(); r.selectNodeContents(e);
        return [e.textContent.trim(), new Set([...r.getClientRects()].filter((b) => b.width > 1).map((b) => Math.round(b.top / 8))).size]; }})
      .filter(([, n]) => n > 1)""")
    check(f"{name}: a picture's word is on one line", not lines, lines[:6])
    wide = page.eval(f"""(() => {{ const out = [...{PAGE}.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.getBoundingClientRect().width > 0 &&
      e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.dataset.testid ?? (e.getAttribute('class') || e.tagName));
      return {{ page: document.scrollingElement.scrollWidth - innerWidth, out: out.slice(0, 5) }}; }})()""")
    check(f"{name}: nothing scrolls sideways", wide["page"] <= 0 and not wide["out"], wide)


def looks(page):
    for locale, dark, width, height in (("en", False, 1280, 800), ("th", True, 1280, 720), ("th", False, 390, 844), ("th", True, 360, 740), ("en", False, 360, 740)):
        window(page, width, height, dark)
        start(page, locale, ROBOT)
        name = f"{locale} {'dark' if dark else 'light'} {width}"
        marks = page.eval("document.querySelectorAll('.measure-mark, .robot-tab-mark, [data-testid=robot-to-do]').length")
        check(f"{name}: a robot from before has nothing marked to measure", marks == 0, marks)
        rows = page.eval("[...new Set(['robot-new', 'robot-copy', 'robot-delete'].map((id) => Math.round(document.querySelector(`[data-testid=${id}]`).getBoundingClientRect().top)))]")
        check(f"{name}: New, Copy and Delete are on one row", len(rows) == 1, rows)
        for tab in TABS:
            tap(page, T(f"robot-tab-{tab}"))
            page.until(f"!!{T('robot-panel-' + tab)}")
            on = page.eval(f"[...document.querySelectorAll('.robot-tab')].filter((e) => e.ariaPressed === 'true').map((e) => e.dataset.testid)")
            check(f"{name}: the tab {tab} alone is on", on == [f"robot-tab-{tab}"], on)
            fits(page, f"{name} {tab}")
            page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-{tab}.png"))
        # The drawing beside the box: a computer never scrolls it away.
        if width > 1000:
            for tab, box in (("body", "robot-axle"), ("wheels", "robot-track"), ("sensors", "robot-sensor-left")):
                tap(page, T(f"robot-tab-{tab}"))
                tap(page, T(box))
                seen = page.eval("""(() => { const box = document.querySelector('.measure-arrow[data-active] rect')?.getBoundingClientRect();
                  return !!box && box.top >= 0 && box.bottom <= innerHeight; })()""")
                check(f"{name}: the length lit up on the drawing is in the window beside {box}", seen)


def opens(page):
    """What is folded away opens where it is pressed, and nothing of the old page is gone."""
    window(page, 1280, 800)
    start(page, "en", ROBOT)
    for tab in TABS:
        tap(page, T(f"robot-tab-{tab}"))
        info = T(f"measure-info-{tab}")
        shut = page.eval(f"!document.querySelector('.robot-measure-help').innerText")
        tap(page, info)
        told = page.eval("document.querySelector('.robot-measure-help').innerText.trim().length")
        check(f"the i of {tab} opens its words", shut and told > 40 and page.eval(f"{info}.ariaExpanded === 'true'"), told)
        tap(page, info)
    tap(page, T("robot-more-numbers"))
    check("More numbers has the exact ones", page.eval("document.querySelectorAll('.robot-fact-lines dd').length") == 5)
    tap(page, T("robot-rules-open"))
    check("the rules open with their checks", page.eval(f"{T('robot-checks')}?.children.length > 0 && {T('robot-rules')}.offsetHeight > 0"))
    card = page.eval(f"{T('page-guide-robots-model')}.closest('.robot-action-card')?.contains({T('robot-model')})")
    check("Watch how is in the LEGO model's own card", card)
    # My own speeds: their four boxes.
    tap(page, T("robot-tab-more"))
    tap(page, T("robot-speed-set"))
    check("My own speeds has its boxes", page.eval(f"{T('robot-speed-straight')}?.offsetHeight > 0"))
    # Next leads through the tabs, and the last has none.
    tap(page, T("robot-tab-body"))
    for tab in TABS[1:]:
        tap(page, T("robot-next"))
        check(f"Next opens {tab}", page.eval(f"!!{T('robot-panel-' + tab)}"))
    check("the last tab has no Next", page.eval(f"!{T('robot-next')}"))


def number_on(page, tab):
    """What a tab's mark says: a number, "done" or nothing."""
    return page.eval(f"(() => {{ const m = {T('robot-tab-' + tab)}.querySelector('.robot-tab-mark'); return !m ? null : m.dataset.mark === 'left' ? m.firstChild.data : m.dataset.mark; }})()")


def drawn(page):
    return page.eval("Object.fromEntries([...document.querySelectorAll('.robot-drawing .measure-arrow')].map((a) => [a.dataset.measure, a.querySelector('text').textContent.trim()]))")


def to_measure(page):
    window(page, 1280, 800)
    start(page, "en")
    tap(page, T("robot-make"))
    page.until(f"!!{T('robot-form')}")
    check("a new robot has four lengths to measure on Body and three on Wheels",
          [number_on(page, tab) for tab in TABS] == ["4", "3", None, None, None], [number_on(page, tab) for tab in TABS])
    check("and the drawing says ? for each", drawn(page) == dict.fromkeys(("width", "length", "height", "axle"), "?"), drawn(page))
    tap(page, T("robot-width"))
    key(page, "126")
    page.until(f"{T('robot-tab-body')}.querySelector('.robot-tab-mark').firstChild.data === '3'")
    check("a number typed is measured: on the tab, the card and the drawing",
          drawn(page)["width"] == "126" and page.eval(f"{T('measure-card-width-mark')}.ariaPressed === 'true'"), drawn(page))
    tap(page, T("robot-length"))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13, "text": "\r"})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.2)
    check("Enter says the number there is right", number_on(page, "body") == "2", number_on(page, "body"))
    tap(page, T("measure-card-height-mark"))
    once = number_on(page, "body")
    tap(page, T("measure-card-height-mark"))
    check("a press on the mark says so too, and another takes it back", [once, number_on(page, "body")] == ["1", "2"], [once, number_on(page, "body")])
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-form')}")
    check("a reload keeps what is left", [number_on(page, "body"), number_on(page, "wheels")] == ["2", "3"], number_on(page, "body"))
    for each in ("height", "axle"):
        tap(page, T(f"measure-card-{each}-mark"))
    check("all measured: a tick on the tab", number_on(page, "body") == "done", number_on(page, "body"))
    kept = page.eval("JSON.stringify(JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0])")
    check("the robot itself knows nothing of the marks", "measure" not in kept.lower(), kept[:200])
    # Something wrong is said on its tab, whatever is left there.
    tap(page, T("robot-tab-motors"))
    tap(page, T("robot-add-motor"))
    page.eval(f"""(() => {{ const e = document.querySelector('[data-testid=robot-motor-row] select');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'A'); e.dispatchEvent(new Event('change', {{bubbles: true}})); }})()""")
    page.wait(0.3)
    check("two things on one port: ! on Motors, and Measure on the floor is grey",
          number_on(page, "motors") == "wrong" and page.eval(f"{T('robot-calibrate')}.disabled && !!{T('robot-calibrate')}.title"), number_on(page, "motors"))


MOVING = "[...document.querySelectorAll('.measure-card[data-moving]')].map((e) => e.dataset.testid.slice(13))"
# The parts that move, without the picture's own clock (measure-round), which draws nothing.
RUNNING = ("document.querySelector('.robot-form').getAnimations({ subtree: true }).filter((a) => a.animationName?.startsWith('measure-') &&"
           " a.animationName !== 'measure-round' && a.effect.getTiming().duration > 0 && a.playState === 'running').length")
# One card's round, a tenth of a second at a time: the parts that never leave their place, and those
# that are not where they were at its beginning and its end.
ROUND = """((card) => {
  const parts = [...card.querySelectorAll('[class^="m-"]')];
  const at = (e) => { const s = getComputedStyle(e); return [s.transform === 'none' ? 'matrix(1, 0, 0, 1, 0, 0)' : s.transform, s.opacity, s.clipPath].join(' '); };
  const still = parts.map((e) => { const a = e.getAnimations(); a.forEach((each) => each.cancel()); return at(e); });
  card.removeAttribute('data-moving'); void card.offsetWidth; card.setAttribute('data-moving', 'true'); void card.offsetWidth;
  const all = card.getAnimations({ subtree: true });
  const seen = (ms) => { all.forEach((a) => { a.pause(); a.currentTime = ms; }); return parts.map(at); };
  const ends = [seen(0), seen(4399.9)], moved = parts.map(() => false);
  for (let ms = 100; ms < 4400; ms += 100) seen(ms).forEach((now, i) => { moved[i] ||= now !== still[i]; });
  const near = (a, b) => { const [m, n] = [a, b].map((x) => x.match(/-?[\\d.]+(e-?\\d+)?/g).map(Number)); return m.length === n.length && m.every((v, i) => Math.abs(v - n[i]) < 0.05); };
  all.forEach((a) => a.play());
  return { parts: parts.length, still: parts.filter((_, i) => !moved[i]).map((e) => e.getAttribute('class')),
    off: parts.filter((_, i) => ends.some((end) => !near(end[i], still[i]))).map((e) => e.getAttribute('class')) };
})"""


def point(page, element):
    x, y = page.eval(f"(() => {{ const r = {element}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }})()")
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y})


def moves(page):
    window(page, 1280, 800, still=False)
    start(page, "en", ROBOT)
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
    page.wait(0.4)
    check("with a mouse the pictures rest until pointed at", page.eval(MOVING) == [] and page.eval(RUNNING) == 0, page.eval(MOVING))
    point(page, T("measure-card-width"))
    page.until(f"{MOVING}.length > 0")
    check("the one pointed at moves, and only that one", page.eval(MOVING) == ["width"] and page.eval(RUNNING) > 0, page.eval(MOVING))
    page.wait(1)
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
    page.wait(0.3)
    on = page.eval(MOVING)
    page.until(f"{MOVING}.length === 0", 10)
    check("left half way it goes on to the end of its round, then rests", on == ["width"] and page.eval(RUNNING) == 0, on)
    page.eval(f"{T('robot-height')}.focus()")
    page.until(f"{MOVING}.includes('height')")
    check("the one whose box is open moves", page.eval(MOVING) == ["height"], page.eval(MOVING))
    page.eval(f"{T('robot-height')}.blur()")
    page.until(f"{MOVING}.length === 0", 10)

    # Every picture there is: all its parts move, and stand as they began at both ends of the round.
    for tab, cards in (("body", ("width", "length", "height", "axle")), ("wheels", ("diameter", "wheelWidth", "track")),
                       ("sensors", ("ahead", "left")), ("more", ("mass", "drift", "drift-turn"))):
        tap(page, T(f"robot-tab-{tab}"))
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 2, "y": 2})
        page.until(f"{MOVING}.length === 0", 10)
        for each in cards:
            seen = page.eval(f"{ROUND}({T('measure-card-' + each)})")
            check(f"{tab}: every part of {each}'s picture moves, and ends where it began", seen["parts"] > 0 and not seen["still"] and not seen["off"], seen)
            page.eval(f"{T('measure-card-' + each)}.removeAttribute('data-moving')")

    # A new robot begins by itself with the first length, once.
    start(page, "en")
    page.eval(f"""(() => {{ window.__moved = []; new MutationObserver((all) => {{ for (const each of all) if (each.target.dataset?.moving) window.__moved.push(each.target.dataset.testid); }})
      .observe(document.body, {{ subtree: true, attributes: true, attributeFilter: ['data-moving'] }}); }})()""")
    page.eval(f"{T('robot-make')}.click()")
    page.until(f"{MOVING}.length > 0", 10)
    first = page.eval(MOVING)
    page.until(f"{MOVING}.length === 0", 10)
    page.wait(1)
    check("on a new robot the first length shows itself, once", first == ["width"] and page.eval(MOVING) == [] and page.eval("window.__moved.length") <= 1,
          [first, page.eval("window.__moved")])
    tap(page, T("robot-tab-wheels"))
    page.until(f"{MOVING}.includes('diameter')", 10)
    check("and so does the first of the wheels", True)

    # A finger has nothing to point with: the cards take turns, each once.
    window(page, 390, 844, still=False)
    start(page, "th", ROBOT)
    page.eval("document.querySelector('.measure-cards').scrollIntoView({ block: 'center', behavior: 'instant' })")
    seen = []
    for each in ("width", "length", "height", "axle"):
        page.until(f"{MOVING}.includes({json.dumps(each)})", 12)
        seen.append(page.eval(MOVING))
    page.until(f"{MOVING}.length === 0", 12)
    check("on a touch screen the cards move one after the other, each once", seen == [["width"], ["length"], ["height"], ["axle"]], seen)

    window(page, 1280, 800, still=True)
    start(page, "en", ROBOT)
    point(page, T("measure-card-width"))
    page.wait(0.6)
    check("with less motion asked for nothing moves", page.eval(RUNNING) == 0, page.eval(RUNNING))


def backspace(page):
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Backspace", "code": "Backspace", "windowsVirtualKeyCode": 8})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Backspace", "code": "Backspace", "windowsVirtualKeyCode": 8})


def names(page):
    """The name is typed a letter at a time: its space stays, and the box can be emptied."""
    window(page, 1280, 800)
    start(page, "en")
    tap(page, T("robot-make"))
    page.until(f"!!{T('robot-form')}")
    shown = f"{T('robot-name')}.value"
    kept = "JSON.parse(localStorage.getItem('matpilot.robots.v1')).robots[0].name"
    tap(page, T("robot-name"))
    key(page, "Claw robot")
    check("a name typed a letter at a time keeps its space",
          [page.eval(shown), page.eval(kept)] == ["Claw robot"] * 2, [page.eval(shown), page.eval(kept)])
    page.eval(f"{T('robot-name')}.blur()")
    tap(page, T("robot-name"))
    backspace(page)
    page.wait(0.2)
    check("the box can be emptied, and says that a name is wanted",
          page.eval(shown) == "" and page.eval(f"{T('robot-name')}.ariaInvalid === 'true'"), page.eval(shown))
    page.eval(f"{T('robot-name')}.blur()")
    page.wait(0.2)
    check("left empty, it has its name again", [page.eval(shown), page.eval(kept)] == ["Claw robot"] * 2, page.eval(shown))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9437"))
    profile = tempfile.mkdtemp(prefix="robots-pictures-e2e-")
    browser = subprocess.Popen(
        [chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", MOUSE, "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        looks(page)
        opens(page)
        to_measure(page)
        names(page)
        moves(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
