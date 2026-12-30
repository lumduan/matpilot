#!/usr/bin/env python3
"""End-to-end check of the Mats page's side panel (ADR 0016, "the side panel as pictures"), on the
built site, in headless Chromium: its three tabs, in English and in Thai, light and dark, on a
computer and on phones 390 and 360 px wide.

- every button is 44 px or more high and wide, every word 13 px or more, none is cut, and nothing
  scrolls sideways;
- an area's picture has the colour the mat has there: red for the red house, yellow with a dark
  drawing for the yellow one, the red and white sign for Keep out;
- a press on an area's picture opens its kinds, its numbers and a solid object's weight, and only it;
- the robot can be chosen on the Path tab and on the Run tab while there is none;
- the moves' rows are in the page's language, and a press opens the exact numbers; Undo brings back
  what the bin took;
- the small moving picture of a tool stands still where the device asks for less motion.

Usage: mats_panel.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="mats-panel-shots-")
T = dp.by_testid
THAI = re.compile(r"[\u0e00-\u0e7f]")
SIDE = "document.querySelector('.mats-side')"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def look(page, scheme, motion="reduce"):
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": scheme}, {"name": "prefers-reduced-motion", "value": motion}]})


def tap(page, testid):
    page.eval(f"{T(testid)}.scrollIntoView({{block: 'center'}})")
    page.wait(0.15)
    page.click(T(testid))
    page.wait(0.3)


def choose(page, testid, value):
    page.eval(f"""(() => {{ const e = {T(testid)};
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, {value!r});
      e.dispatchEvent(new Event('change', {{ bubbles: true }})); }})()""")
    page.wait(0.4)


def fits(page, name):
    """What a small screen or a long word can break, on the tab shown."""
    small = page.eval(f"""[...{SIDE}.querySelectorAll('button, a.panel-card, .panel-card, .panel-switch, .panel-name')]
      .map((e) => [e.dataset.testid ?? e.className, e.getBoundingClientRect()]).filter(([, b]) => b.width > 0)
      .filter(([, b]) => b.height < 43.5 || b.width < 43.5).map(([id, b]) => `${{id}} ${{Math.round(b.width)}}x${{Math.round(b.height)}}`)""")
    check(f"{name}: every button is 44 px or more", not small, small[:6])
    tiny = page.eval(f"""[...{SIDE}.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 1 &&
      [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9 &&
      !e.closest('.path-item-found')).map((e) => `${{e.className || e.tagName}} ${{getComputedStyle(e).fontSize}} ${{e.textContent.slice(0, 20)}}`)""")
    check(f"{name}: every word is 13 px or more", not tiny, tiny[:6])
    cut = page.eval(f"""[...{SIDE}.querySelectorAll('.panel-tile-word, .panel-words, .mats-tab span, .panel-go .button, .panel-send, .path-item-open strong, .panel-chip span')]
      .filter((e) => e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
      .map((e) => `${{e.textContent}} ${{e.scrollWidth}} in ${{e.clientWidth}}`)""")
    check(f"{name}: no word is cut", not cut, cut[:6])
    # The name of a kind of area or of a move is one Thai word: on one line, in its tile.
    if name.startswith("th"):
        two = page.eval(f"""[...{SIDE}.querySelectorAll('.panel-tile-word')].filter((e) => e.offsetHeight > 26)
          .map((e) => `${{e.textContent}} ${{e.offsetHeight}}`)""")
        check(f"{name}: no Thai word is in two", not two, two)
    # A row that touches the one above it, or lies over it.
    close = page.eval(f"""[...{SIDE}.querySelectorAll('.notice, .robot-checks, .panel-chips, .panel-numbers, .mat-line-list')]
      .filter((e) => e.offsetHeight > 0 && e.nextElementSibling?.offsetHeight > 0)
      .map((e) => [e.className, e.nextElementSibling.getBoundingClientRect().top - e.getBoundingClientRect().bottom]).filter(([, gap]) => gap < 5)""")
    check(f"{name}: no row touches the one under it", not close, close)
    wide = page.eval(f"""(() => {{ const s = {SIDE}, edge = s.getBoundingClientRect().right;
      const out = [...s.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > edge + 1)
        .map((e) => e.dataset.testid ?? (e.getAttribute('class') || e.tagName));
      return {{ page: document.scrollingElement.scrollWidth - innerWidth, panel: s.scrollWidth - s.clientWidth, out: out.slice(0, 5) }}; }})()""")
    check(f"{name}: nothing scrolls sideways", wide["page"] <= 0 and wide["panel"] <= 0 and not wide["out"], wide)


def picture(page, name, width, height):
    """The window as it is, and the whole panel in a window as tall as it needs."""
    page.eval(f"{SIDE}.scrollTo(0, 0); scrollTo(0, 0)")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))
    if width < 700:
        page.eval(f"{SIDE}.scrollIntoView({{ block: 'start' }})")
        need = int(page.eval(f"{SIDE}.getBoundingClientRect().height")) + 20
    else:
        need = int(page.eval(f"{SIDE}.scrollHeight")) + 90
    size(page, width, max(need, height))
    page.wait(0.4)
    if width < 700:
        page.eval(f"{SIDE}.scrollIntoView({{ block: 'start' }})")
        page.wait(0.2)
    x, y, w, h = page.rect(SIDE)
    page.shot().crop((int(x), int(max(0, y)), int(x + w), int(y + h))).save(os.path.join(SHOTS, f"{name}-panel.png"))
    size(page, width, height)
    page.wait(0.3)


def colours(page):
    """Each area's name, its picture's colour, and what is drawn on it."""
    return page.eval(f"""Object.fromEntries([...{T('mat-areas')}.children].map((li) => [li.querySelector('input').value,
      ['--picture', '--ink'].map((each) => li.querySelector('.panel-picture').style.getPropertyValue(each))]))""")


def rgb(value):
    return [int(value[i:i + 2], 16) for i in (1, 3, 5)]


def panel(page, language, scheme, width, height):
    name = f"{language}-{scheme}-{width}"
    size(page, width, height)
    look(page, scheme)
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval("""new Promise(async (done) => { for (const { name } of await indexedDB.databases())
      await new Promise((next) => { const gone = indexedDB.deleteDatabase(name); gone.onsuccess = gone.onerror = gone.onblocked = next; }); done(); })""")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}');"
              f"localStorage.setItem('matpilot.robots.v1', {dp.robots_store(dp.ROBOT, dp.LINE_ROBOT)})")
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)
    page.click(T("mat-example"))
    page.until(f"!!{T('mat-areas')} && getComputedStyle({T('mat-areas')}.querySelector('.panel-picture')).backgroundColor !== ''", timeout=120)
    # The mat's picture is drawn a moment after the mat is there.
    page.until(f"!document.querySelector('[data-testid=mats-busy]') && new Set([...{T('mat-areas')}.querySelectorAll('.panel-kind .panel-picture')].map((e) => e.style.getPropertyValue('--picture'))).size > 4", timeout=60)
    page.wait(0.5)

    # --- Mat
    found = colours(page)
    print(f"     {name}: {found}")
    red, yellow = rgb(found["Red"][0]), rgb(found["Yellow"][0])
    check(f"{name}: the red house's picture is red, the yellow one's yellow with a dark drawing",
          red[0] > 150 and red[1] < 100 and red[2] < 100 and yellow[0] > 180 and yellow[1] > 130 and yellow[2] < 120
          and found["Red"][1] == "#ffffff" and found["Yellow"][1] == "#3a2800", found)
    signs = page.eval(f"""[...{T('mat-areas')}.children].filter((li) => li.querySelector('[data-testid=mat-area-kind-avoid]').ariaPressed === 'true')
      .map((li) => li.querySelector('.panel-picture').style.getPropertyValue('--ink'))""")
    check(f"{name}: Keep out has the red sign", all(each == "#d3222a" for each in signs), signs)
    fits(page, f"{name} mat")
    picture(page, f"{name}-mat", width, height)
    row = f"{T('mat-areas')}.children[1]"
    page.eval(f"{row}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(f"{row}.querySelector('[data-testid=mat-area-open]')")
    page.wait(0.3)
    opened = page.eval(f"[...{T('mat-areas')}.children].map((li) => li.querySelector('[data-testid=mat-area-open]').ariaExpanded === 'true' && li.querySelector('.panel-open').offsetHeight > 0)")
    check(f"{name}: a press opens that area's row, and only it", opened.index(True) == 1 and opened.count(True) == 1, opened)
    kind = lambda each: f"{row}.querySelector('[data-testid=mat-area-kind-{each}]')"
    page.click(kind("object"))
    page.wait(0.3)
    check(f"{name}: a solid object has its weight there",
          page.eval(f"{row}.querySelector('[data-testid=mat-area-mass]').offsetHeight > 0 && {kind('object')}.ariaPressed === 'true'"))
    fits(page, f"{name} open area")
    tap(page, "mat-pose-open")
    tap(page, "mat-edit")
    tap(page, "mat-lines-open")
    tap(page, "mat-rules-open")
    check(f"{name}: the place, the name, the lines and the rules open where they are pressed",
          page.eval(f"[{T('mat-pose-x')}, {T('mat-name')}, {T('mat-line-pick')}, {T('mat-rules')}].every((e) => e.offsetHeight > 0)"))
    fits(page, f"{name} all open")
    picture(page, f"{name}-mat-open", width, height)
    page.eval(f"{row}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(kind("target"))
    if width > 700:
        for tool in ("ruler", "area", "move"):
            tap(page, f"mat-tool-{tool}")
            x, y, w, h = page.rect("document.querySelector('.tool-how')")
            page.shot().crop((int(x), int(y), int(x + w), int(y + h))).save(os.path.join(SHOTS, f"{name}-{tool}.png"))

    # --- Path, first with no robot on the mat
    choose(page, "mat-robot-choice", "")
    tap(page, "mats-tab-path")
    check(f"{name}: with no robot, the Path tab has the card to choose one", page.eval(f"{T('mat-robot-choice')}?.offsetHeight > 40 && {T('path-run')}.disabled"))
    fits(page, f"{name} path, no robot")
    picture(page, f"{name}-path-no-robot", width, height)
    choose(page, "mat-robot-choice", "r-docs")
    check(f"{name}: chosen there, the card is gone and the path can start", page.eval(f"!{T('mat-robot-choice')}"))
    for move in ("forward", "turn", "backward", "wait", "speed"):
        tap(page, f"path-add-{move}")
    rows = page.eval("[...document.querySelectorAll('[data-testid=path-item-number] strong')].map((e) => e.innerText)")
    wanted = ["Forward 100 mm", "Turn right 90°", "Backward 100 mm", "Wait 1 s", "Speed 40 %"] if language == "en" else \
        ["เดินหน้า 100 มม.", "เลี้ยวขวา 90°", "ถอยหลัง 100 มม.", "รอ 1 วินาที", "ความเร็ว 40 %"]
    check(f"{name}: the rows say the moves in a few words of the page's language", rows == wanted, rows)
    paints = page.eval("[...document.querySelectorAll('[data-testid=path-item] .panel-picture')].map((e) => e.style.getPropertyValue('--picture'))")
    check(f"{name}: driving, turning, the speed and waiting have a colour each", len(set(paints)) == 5, paints)
    first = "document.querySelector('[data-testid=path-item]')"
    page.eval(f"{first}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(f"{first}.querySelector('[data-testid=path-item-number]')")
    page.wait(0.3)
    check(f"{name}: a press on a row opens its exact numbers",
          page.eval(f"{first}.querySelector('[data-testid=path-straight-mm]').offsetHeight > 0 && {first}.querySelector('[data-testid=path-item-number]').ariaExpanded === 'true'"))
    fits(page, f"{name} path")
    picture(page, f"{name}-path", width, height)
    said = page.eval(f"{T('path-panel')}.innerText")
    english = [line for line in said.split("\n") if len(re.findall(r"[a-z]{3,}", line)) > 1] if language == "th" else []
    check(f"{name}: no English line on the Thai tab", not english, english)
    page.eval(f"{first}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(f"{first}.querySelector('[data-testid=path-item-remove]')")
    page.wait(0.3)
    left = page.eval(f"{T('path-items')}.children.length")
    tap(page, "path-undo")
    check(f"{name}: the bin takes a move, and Undo brings it back", left == 4 and page.eval(f"{T('path-items')}.children.length") == 5, left)

    # --- Run
    tap(page, "mats-tab-run")
    fits(page, f"{name} run")
    picture(page, f"{name}-run", width, height)
    page.eval(f"{T('run-drift')}.scrollIntoView({{ block: 'center' }})")
    was = page.eval(f"[{T('run-physics')}.checked, {T('run-drift')}.checked]")
    page.click(T("run-physics-field"))
    page.click(T("run-drift"))
    page.wait(0.2)
    check(f"{name}: a press anywhere on a switch's row turns it", page.eval(f"[{T('run-physics')}.checked, {T('run-drift')}.checked]") == [not each for each in was], was)
    tap(page, "mats-tab-mat")
    choose(page, "mat-robot-choice", "")
    tap(page, "mats-tab-run")
    check(f"{name}: with no robot, the Run tab has the card too", page.eval(f"{T('mat-robot-choice')}?.offsetHeight > 40"))
    picture(page, f"{name}-run-no-robot", width, height)


def moving(page):
    """The hint's picture moves, unless the device asks for less motion."""
    tap(page, "mats-tab-mat")
    playing = "document.querySelector('.tool-picture').getAnimations({ subtree: true }).length"
    look(page, "light", "no-preference")
    page.wait(0.3)
    moves = page.eval(playing)
    look(page, "light", "reduce")
    page.wait(0.3)
    check("the tool's picture moves, and stands still when the device asks for less motion", moves > 0 and page.eval(playing) == 0, moves)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9431"))
    profile = tempfile.mkdtemp(prefix="mats-panel-e2e-")
    browser = subprocess.Popen(
        [chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
         "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
         "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for language, scheme, width, height in (("en", "light", 1280, 800), ("th", "dark", 1280, 720),
                                                ("th", "light", 390, 844), ("en", "dark", 360, 740)):
            panel(page, language, scheme, width, height)
        moving(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
