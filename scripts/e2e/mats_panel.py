#!/usr/bin/env python3
"""End-to-end check of the Mats page's side panel (ADR 0016, "the side panel as pictures"), on the
built site, in headless Chromium: its three tabs, in English and in Thai, light and dark, on a
computer and on phones 390 and 360 px wide.

- every button is 44 px or more high and wide, every word 13 px or more, none is cut, and nothing
  scrolls sideways;
- an area's picture has the colour the mat has there: red for the red house, yellow with a dark
  drawing for the yellow one, the red and white sign for Keep out;
- a press on an area's picture opens its kinds, its numbers and a solid object's weight, and only it;
- an area drawn over a white road does not take the colour of the grass beside it; a colour chosen for
  an area is on its picture, on the five kinds and on the mat, comes back after a reload and from a
  mat file, and goes when "From the mat" is pressed; Keep out stays the sign, its colours off;
- the robot can be chosen on the Path tab and on the Run tab while there is none;
- the moves' rows are in the page's language, and a press opens the exact numbers; Undo brings back
  what the bin took;
- the bar over the mat is there on a phone, in the panel's pictures, and not on a computer, where the
  chosen move's −10 and +10 mm, one sensor or two on a line, and why Line up is grey are in the panel,
  as near for the Tab key as they were in the bar;
- the small moving picture of a tool stands still where the device asks for less motion.

Usage: mats_panel.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import glob
import json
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


def key(page, name, code):
    for kind in ("rawKeyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": code})


def drawn(page, index):
    """How an area is drawn on the mat: its outline's colour, its tint, and the colour chosen for it."""
    return page.eval(f"""(() => {{ const area = document.querySelectorAll('[data-testid=mat-area]')[{index}];
      const look = getComputedStyle([...area.querySelectorAll('rect')].at(-1));
      return {{ line: look.stroke, tint: look.fill, much: +look.fillOpacity, chosen: area.dataset.colour ?? null }}; }})()""")


def swatches(page, name, language):
    """The colours in the second area's open row (the red house's)."""
    row = f"{T('mat-areas')}.children[1]"
    own = f"{row}.querySelector('.panel-kind .panel-picture').style.getPropertyValue('--picture')"
    swatch = lambda each: f"{row}.querySelector('[data-testid=mat-area-colour-{each}]')"
    listed = page.eval(f"[...{row}.querySelectorAll('.panel-colour')].map((e) => [e.dataset.testid.slice(16), e.ariaLabel, e.ariaPressed === 'true', !!e.querySelector('.panel-colour-tick')])")
    wanted = {"en": ["From the mat", "Green", "Red", "Blue", "Yellow", "Grey", "Orange", "Purple"],
              "th": ["ตามสนาม", "เขียว", "แดง", "น้ำเงิน", "เหลือง", "เทา", "ส้ม", "ม่วง"]}[language]
    check(f"{name}: the colours are named in the page's language, the mat's own first and chosen",
          [each[1] for each in listed] == wanted and [each[2] for each in listed] == [True] + [False] * 7, listed)
    was = page.eval(own)
    page.click(swatch("orange"))
    page.wait(0.3)
    listed = page.eval(f"[...{row}.querySelectorAll('.panel-colour')].map((e) => [e.dataset.testid.slice(16), e.ariaPressed === 'true', !!e.querySelector('.panel-colour-tick')])")
    check(f"{name}: the chosen colour has a tick too, and only it", [each[0] for each in listed if each[1]] == ["orange"] == [each[0] for each in listed if each[2]], listed)
    kinds = page.eval(f"[...{row}.querySelectorAll('.panel-kinds .panel-picture')].map((e) => e.style.getPropertyValue('--picture'))")
    check(f"{name}: orange is on the area's picture and on the kinds, but not on the sign",
          page.eval(own) == "#f08022" and kinds == ["#f08022", "#f08022", "#ffffff", "#f08022", "#f08022"], [page.eval(own), kinds])
    check(f"{name}: its name is said", wanted[6] in page.eval(f"{row}.querySelector('[data-testid=mat-area-colour-name]').textContent"))
    on = drawn(page, 1)
    check(f"{name}: orange is on the mat, its outline and a light tint",
          on["chosen"] == "orange" and on["line"] == on["tint"] == "rgb(240, 128, 34)" and 0.1 < on["much"] < 0.3, on)
    page.click(f"{row}.querySelector('[data-testid=mat-area-kind-avoid]')")
    page.wait(0.3)
    sign = page.eval(f"[{own}, [...{row}.querySelectorAll('.panel-colour')].every((e) => e.disabled && e.offsetHeight > 0 && e.title !== ''), {row}.querySelector('[data-testid=mat-area-colour-name]').textContent]")
    reason = {"en": "Keep out: always the red and white sign", "th": "ห้ามเข้า: ใช้ป้ายแดงขาวเสมอ"}[language]
    check(f"{name}: Keep out stays the sign: its colours are off, and say why",
          sign == ["#ffffff", True, reason] and drawn(page, 1)["chosen"] is None and drawn(page, 1)["line"] == "rgb(200, 40, 40)", [sign, drawn(page, 1)])
    page.shot().save(os.path.join(SHOTS, f"{name}-keep-out.png"))
    page.click(f"{row}.querySelector('[data-testid=mat-area-kind-target]')")
    page.wait(0.3)
    check(f"{name}: another kind has its orange again", page.eval(own) == "#f08022" and drawn(page, 1)["chosen"] == "orange")
    page.click(swatch("mat"))
    page.wait(0.3)
    check(f"{name}: From the mat gives the mat's own back", page.eval(own) == was and drawn(page, 1)["chosen"] is None, page.eval(own))


def called_orange(page, name, width, height):
    """The maintainer's own: an area drawn over a white road between the grass, called orange. Then the
    mat is opened again, saved to a file, and the file opened."""
    tap(page, "mat-tool-area")
    high = page.eval("+document.querySelector('.mat-edge').getAttribute('height')")
    dp.drag(page, dp.mat_point(page, 900, 608, high), dp.mat_point(page, 1200, 458, high))
    at = page.eval(f"{T('mat-areas')}.children.length") - 1
    row = f"{T('mat-areas')}.children[{at}]"
    own = f"{row}.querySelector('.panel-kind .panel-picture').style.getPropertyValue('--picture')"
    page.until(f"{T('mat-areas')}.children.length === 7", timeout=10)
    page.wait(0.4)
    check(f"{name}: an area over a white road is not green for the grass beside it: a target's blue", page.eval(own) == "#1677a8", page.eval(own))
    page.eval(f"""(() => {{ const e = {row}.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, 'orange');
      e.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()""")
    page.eval(f"{row}.querySelector('.panel-colours').scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(f"{row}.querySelector('[data-testid=mat-area-colour-orange]')")
    page.wait(0.4)
    page.shot().save(os.path.join(SHOTS, f"{name}-orange.png"))
    size(page, width, 1000)
    page.wait(0.5)
    page.eval(f"{row}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    x, y, w, h = page.rect(row)
    page.shot().crop((int(x) - 8, int(y) - 8, int(x + w) + 8, int(y + h) + 8)).save(os.path.join(SHOTS, f"{name}-orange-row.png"))
    size(page, width, height)
    page.go(f"{BASE}/mats")
    page.until(f"{T('mat-areas')}?.children.length === 7", timeout=60)
    page.wait(1)
    check(f"{name}: orange is there after the page is opened again", colours(page).get("orange", [None])[0] == "#f08022" and drawn(page, at)["chosen"] == "orange", colours(page))
    folder = tempfile.mkdtemp(prefix="mats-panel-downloads-")
    page.send("Page.setDownloadBehavior", {"behavior": "allow", "downloadPath": folder})
    page.click(T("mat-save"))
    page.until(f"!!{T('file-save-computer')} && !{T('file-save-computer')}.disabled", timeout=20)
    page.click(T("file-save-computer"))
    files = []
    for _ in range(60):
        files = glob.glob(os.path.join(folder, "*.matpilot-mat.json"))
        if files:
            break
        page.wait(0.5)
    page.wait(0.5)
    data = json.load(open(files[0], encoding="utf-8")) if files else {}
    areas = data.get("mat", {}).get("areas", [])
    check(f"{name}: the mat's file has the colour by its name, on that area only, and the number the live site opens",
          [each.get("colour") for each in areas] == [None] * 6 + ["orange"] and data.get("version") == 2, [each.get("colour") for each in areas])
    key(page, "Escape", 27)
    page.wait(0.4)
    if not files:
        return
    page.click(T("mat-load"))
    page.until(f"!!{T('file-load-input')}", timeout=20)
    page.set_file("file-load-input", files[0])
    page.until(f"{T('mat-choice')}?.options.length === 2 && {T('mat-areas')}?.children.length === 7", timeout=60)
    page.wait(1)
    check(f"{name}: opened from the file, the area is orange", colours(page).get("orange", [None])[0] == "#f08022" and drawn(page, at)["chosen"] == "orange", colours(page))


def press_row(page, index):
    """A move's row pressed so that it is the chosen one: a press on the open one closes it."""
    for _ in range(2):
        page.eval(f"document.querySelectorAll('[data-testid=path-item-number]')[{index}].click()")
        page.wait(0.2)
        if page.eval(f"document.querySelectorAll('[data-testid=path-item-number]')[{index}].ariaExpanded") == "true":
            return


def bar(page, name, width, height):
    """The bar over the mat, or what it did, in the panel. Five moves are there, a drive of 100 mm first."""
    first = "document.querySelector('[data-testid=path-item]')"
    over = "document.querySelector('.path-bar')"
    chosen = lambda each: f"[...document.querySelectorAll('[data-testid={each}]')]"
    where = page.eval(f"[!!{over}, !!{SIDE}.querySelector('[data-testid=path-chosen]'), {chosen('path-chosen')}.length]")
    if width > 700:
        check(f"{name}: no bar over the mat: the chosen move is in the panel, once", where == [False, True, 1], where)
        why = page.eval(f"{T('path-add-why')}?.innerText ?? ''")
        check(f"{name}: why Line up is grey is said in words", page.eval(f"{T('path-add-lineUp')}.disabled") and "2 " in why or "two" in why.lower(), why)
        page.eval(f"{T('path-add-forward')}.focus()")
        page.eval(f"{T('path-add-forward')}.click()")
        page.wait(0.3)
        steps = 0
        while steps < 20 and page.eval("document.activeElement?.dataset.testid") != "path-straight-less":
            key(page, "Tab", 9)
            page.wait(0.05)
            steps += 1
        check(f"{name}: from a move's button to its −10 mm is no further for the Tab key than in the bar (9)", steps <= 9, steps)
        clear = page.eval(f"""(() => {{ const box = document.activeElement.getBoundingClientRect();
          const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); return document.activeElement.contains(at); }})()""")
        check(f"{name}: and it is in sight there, not under the tabs or the foot", clear)
        was = page.eval(f"{T('path-straight-readout')}.innerText")
        page.click(T("path-straight-more"))
        check(f"{name}: +10 mm in the panel", "100" in was and "110" in page.eval(f"{T('path-straight-readout')}.innerText"), was)
        tap(page, "path-undo")
        tap(page, "path-undo")
        check(f"{name}: Undo takes both back", page.eval(f"{T('path-items')}.children.length") == 5)
        # A laptop's low window, with nothing scrolled: the move just added is seen above Run.
        size(page, 1366, 650)
        notice = "document.querySelector('[data-testid=mat-notice]')"
        page.eval(f"{notice}?.style.setProperty('display', 'none'); {SIDE}.scrollTo(0, 0)")
        page.wait(0.3)
        room = page.eval(f"document.querySelector('.path-foot').getBoundingClientRect().top - {T('path-straight-more')}.getBoundingClientRect().bottom")
        page.shot().save(os.path.join(SHOTS, f"{name}-chosen.png"))
        page.eval(f"{notice}?.style.removeProperty('display')")
        size(page, width, height)
        page.wait(0.3)
        check(f"{name}: in a low window the chosen move is seen above Run, with nothing scrolled", room >= 0, room)
        # A move pressed on the mat while the panel shows its end: its card comes into view.
        page.eval(f"{SIDE}.scrollTo(0, {SIDE}.scrollHeight)")
        page.wait(0.2)
        page.click("document.querySelector('[data-testid=mat-plan-badge]')")
        page.wait(0.3)
        seen = page.eval(f"""(() => {{ const card = {T('path-chosen')}.getBoundingClientRect();
          return [card.top >= document.querySelector('.mats-tabs').getBoundingClientRect().bottom - 1,
            card.bottom <= document.querySelector('.path-foot').getBoundingClientRect().top + 1]; }})()""")
        check(f"{name}: a move pressed on the mat brings its card into view", seen == [True, True], seen)
    else:
        check(f"{name}: the bar is over the mat, and the chosen move in it, once", where == [True, False, 1], where)
        same = page.eval(f"""['forward', 'backward', 'turn', 'follow', 'toLine', 'lineUp', 'wall', 'speed', 'wait'].filter((each) => {{
          const look = (id) => {{ const e = document.querySelector(`[data-testid=${{id}}${{each}}]`); return e.innerHTML.replace(/--size: ?[^;"]*;?/, '') + e.disabled; }};
          return look('path-bar-add-') !== look('path-add-'); }})""")
        check(f"{name}: its pictures are the panel's, in the same colours", not same, same)
        small = page.eval(f"[...{over}.querySelectorAll('button')].filter((e) => e.offsetHeight < 43.5 || e.offsetWidth < 43.5).map((e) => e.dataset.testid)")
        check(f"{name}: every button of the bar is 44 px or more", not small, small)
        tiny = page.eval(f"[...{over}.querySelectorAll('*')].filter((e) => e.offsetHeight > 0 && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map((e) => e.textContent)")
        check(f"{name}: every word of the bar is 13 px or more", not tiny, tiny)
        page.eval("scrollTo(0, 0)")
        page.wait(0.3)
        box = page.rect(over)
        stage = page.rect("document.querySelector('.mats-stage')")
        check(f"{name}: the bar leaves the mat most of its place", box[3] < 0.4 * stage[3], [box, stage])
        page.shot().save(os.path.join(SHOTS, f"{name}-bar.png"))
    # Each kind of move chosen: what changes it stays inside its card (the lever once ran out of it).
    out = []
    for each in range(page.eval(f"{T('path-items')}.children.length")):
        press_row(page, each)
        out += page.eval(f"""(() => {{ const box = {chosen('path-chosen')}[0], edge = box.getBoundingClientRect(), kind = {T('path-controls')}.dataset.kind;
          return [...box.querySelectorAll('*')].filter((e) => !e.closest('.path-presets') || e.matches('.path-presets')).map((e) => [e, e.getBoundingClientRect()])
            .filter(([, b]) => b.width > 0 && (b.right > edge.right + 0.5 || b.left < edge.left - 0.5))
            .map(([e, b]) => `${{kind}} ${{e.dataset.testid ?? e.tagName}} ${{Math.round(b.right - edge.right)}}`)
            .concat([...box.querySelectorAll('button, input, select')].filter((e) => e.offsetHeight > 0 && e.offsetHeight < 43.5).map((e) => `${{kind}} ${{e.dataset.testid}} ${{e.offsetHeight}} px`)); }})()""")
    check(f"{name}: every kind of move, chosen, keeps its controls in its card, 44 px high", not out, out[:6])
    page.shot().save(os.path.join(SHOTS, f"{name}-last.png"))
    press_row(page, 0)
    # The two places turn into each other at the width where the panel goes under the mat.
    size(page, 768, height)
    page.wait(0.3)
    under = page.eval(f"[!!{over}, {T('mats-tab-path')}.getBoundingClientRect().top > document.querySelector('.mats-stage').getBoundingClientRect().bottom - 2]")
    size(page, 769, height)
    page.wait(0.3)
    beside = page.eval(f"[!!{over}, {T('mats-tab-path')}.getBoundingClientRect().top > document.querySelector('.mats-stage').getBoundingClientRect().bottom - 2]")
    check(f"{name}: the bar comes and goes with the panel's place, at 768 px", under == [True, True] and beside == [False, False], [under, beside])
    size(page, width, height)
    page.wait(0.3)


def two_sensors(page, name, width, height):
    """One sensor or two on a line, with the robot that has two: only the bar had it."""
    tap(page, "mats-tab-mat")
    choose(page, "mat-robot-choice", "r-line")
    tap(page, "mats-tab-path")
    tap(page, "path-add-follow")
    page.until(f"!!{T('path-follow-mode-edge')}", timeout=10)
    fits(page, f"{name} path, two sensors")
    picture(page, f"{name}-path-follow", width, height)
    tap(page, "path-follow-mode-edge")
    one = page.eval(f"[{T('path-controls')}.dataset.kind, {T('path-follow-mode-edge')}.ariaPressed]")
    tap(page, "path-follow-mode-between")
    two = page.eval(f"[{T('path-controls')}.dataset.kind, {T('path-follow-mode-between')}.ariaPressed]")
    check(f"{name}: one sensor or two is chosen in the panel", one == ["follow", "true"] and two == ["followBetween", "true"], [one, two])
    check(f"{name}: with two sensors nothing is grey, and no reason is said", page.eval(f"!{T('path-add-lineUp')}.disabled && !{T('path-add-why')}"))
    tap(page, "path-undo")
    tap(page, "path-undo")
    tap(page, "path-undo")
    tap(page, "mats-tab-mat")
    choose(page, "mat-robot-choice", "r-docs")
    tap(page, "mats-tab-path")


def under_the_tabs(page, name, width, height):
    """After a run its result is under Run and Send to Blocks: scrolled down to it, they go up past the
    tabs, which stay in front and can be pressed."""
    tap(page, "path-run")
    page.until(f"!!{T('run-checks')}", timeout=90)
    size(page, width, 520)
    page.eval(f"{T('run-how')}.open = true")  # a longer result, so that there is room to scroll
    page.wait(0.3)
    tabs, foot = "document.querySelector('.mats-tabs')", "document.querySelector('.path-foot')"
    # The foot holds to the panel's bottom until its own place comes: a few steps bring it to the tabs.
    for _ in range(6):
        page.eval(f"{SIDE}.scrollBy(0, {foot}.getBoundingClientRect().top - {tabs}.getBoundingClientRect().top)")
        page.wait(0.1)
    meet = page.eval(f"{foot}.getBoundingClientRect().top < {tabs}.getBoundingClientRect().bottom")
    hidden = page.eval(f"""[...{tabs}.querySelectorAll('[role=tab]')].filter((tab) => {{ const b = tab.getBoundingClientRect();
      return !tab.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); }}).map((tab) => tab.innerText)""")
    page.shot().save(os.path.join(SHOTS, f"{name}-under-tabs.png"))
    check(f"{name}: scrolled down to a run's result, the tabs stay in front of Run and Send to Blocks", meet and not hidden, [meet, hidden])
    page.eval(f"{SIDE}.scrollTo(0, 0)")
    size(page, width, height)
    page.wait(0.3)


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
    swatches(page, name, language)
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

    if name == "en-light-1280":
        called_orange(page, name, width, height)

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
    bar(page, name, width, height)
    if width > 700:
        two_sensors(page, name, width, height)
        page.eval(f"{first}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.2)
        if not page.eval(f"{first}.querySelector('[data-testid=path-straight-mm]').offsetHeight"):
            page.click(f"{first}.querySelector('[data-testid=path-item-number]')")
            page.wait(0.3)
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

    if width > 700:
        under_the_tabs(page, name, width, height)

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
