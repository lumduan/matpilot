#!/usr/bin/env python3
"""End-to-end check of the list blocks (ADR 0041) on the built site, in headless Chromium:

- the Blocks page's Lists category is there before any list is, with a button that makes one and
  every list block, for a list called my_list; a block dragged out makes that list; Create list…
  makes another, and the category's blocks are then for it; a name already used is refused;
- the category says the same in Thai blocks; it opens on a phone, with nothing scrolling sideways;
- the program's Python, changed by hand, turns back into list blocks;
- each list block's help card, with its picture, in English and in Thai;
- a list block that cannot do what it is told, on the hub: the program's sentence (a pretend hub
  prints it, scripts/e2e/fake_debug_hub.js) is shown on the page, in English and in Thai, and goes
  with the next Run;
- on a Learn level: a route kept in a list drives the robot past every flag to the goal (Zigzag:
  one length, four turns), Step by step shows the list growing, and "item 7" of a list of 3 stops
  the run with a sentence, in English and in Thai.

Usage: blocks_lists.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder for
its pictures, light and dark, 1280 and 390 px wide)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-lists-shots-")
FAKE = open(os.path.join(HERE, "fake_debug_hub.js"), encoding="utf-8").read()
T = dp.by_testid
MISTAKE = "There is no item 7: the list has 3."
MISTAKE_TH = "ไม่มีอันที่ 7: รายการนี้มี 3 อัน"
BLOCKS = ["mp_list_add", "mp_list_each", "variables_get", "mp_list_item", "mp_list_count", "mp_list_take",
          "mp_list_take", "mp_list_set", "mp_list_clear"]
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


ROUTE = {"id": "v-route", "name": "route", "type": "list"}
ITEM = {"id": "v-item", "name": "item", "type": ""}


def add(value, ident=None):
    return {"type": "mp_list_add", **({"id": ident} if ident else {}), "fields": {"LIST": ROUTE}, "inputs": {"VALUE": num(value)}}


def move(mm, ident=None):
    return {"type": "mp_move", **({"id": ident} if ident else {}), "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


DRIVE_ROUTE = {"type": "mp_list_each", "id": "l-each", "fields": {"ITEM": ITEM, "LIST": ROUTE}, "inputs": {"DO": dp.statements(
    move(60, "l-move"),
    {"type": "mp_move_turn", "id": "l-turn", "inputs": {"ANGLE": {"block": {"type": "variables_get", "fields": {"VAR": ITEM}}}}})}}
# Zigzag (moves-10): every slant is as long, and the turns are the list.
ZIGZAG = "moves-10"
ZIGZAG_TURNS = (-45, 90, -90, 90)
DRIVE_ZIGZAG = {"type": "mp_list_each", "id": "l-each", "fields": {"ITEM": ITEM, "LIST": ROUTE}, "inputs": {"DO": dp.statements(
    {"type": "mp_move_turn", "id": "l-turn", "inputs": {"ANGLE": {"block": {"type": "variables_get", "fields": {"VAR": ITEM}}}}},
    move(283, "l-move"))}}
ITEM_7 = {"type": "mp_print", "id": "l-item", "inputs": {"VALUE": {"block": {
    "type": "mp_list_item", "fields": {"LIST": ROUTE}, "inputs": {"PLACE": num(7)}}}}}


def workspace(*blocks):
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "id": "l-start", "x": 40, "y": 40, "next": dp.statements(*blocks)}]},
        "variables": [ROUTE, {"id": "v-item", "name": "item"}]}


def program(*blocks):
    return {"tabs": [{"id": "main", "name": "main", "workspace": workspace(*blocks)}], "active": "main"}


def wait_for(page, expression, timeout=10):
    try:
        page.until(expression, timeout=timeout)
        return True
    except TimeoutError:
        return False


def mouse(page, kind, x, y, down=False):
    page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left" if kind != "mouseMoved" or down else "none",
                                           "buttons": 1 if down else 0, "clickCount": 0 if kind == "mouseMoved" else 1})


def key(page, name, code, text=None):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": code,
                                             **({"text": text} if text and kind == "keyDown" else {})})
    page.wait(0.1)


def shoot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def look(page, width=1280, height=800, scheme="light"):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": scheme}, {"name": "prefers-reduced-motion", "value": "reduce"}]})


def language(locale, blocks=False):
    """What the browser keeps for the site's language, and for the blocks in Thai too."""
    return {"matpilot.locale.v1": locale, **({"matpilot.blockWords.v1": "translated"} if blocks else {})}


FLYOUT = ("[...document.querySelectorAll('[data-testid=blocks-workspace] svg.blocklyFlyout')]"
          ".find(f => f.getBoundingClientRect().width > 0 && getComputedStyle(f).display !== 'none')")
CANVAS = "document.querySelector('[data-testid=blocks-workspace] svg.blocklySvg > g .blocklyBlockCanvas')"


def words(page, element):
    return page.eval(f"({element}?.textContent ?? '').replace(/\\u00a0/g, ' ')") or ""


def python(page):
    return words(page, T("python-code"))


def open_lists(page, name="Lists"):
    page.click(dp.by_text(".blocklyToolboxCategoryLabel", name))
    ok = wait_for(page, f"!!{FLYOUT}")
    page.wait(0.5)
    return ok


# Blockly asks in a <dialog> of its own on the page: its words, a box to type in, OK and Cancel.
DIALOG = "document.querySelector('dialog.blocklyDialog[open]')"


def answer(page, text=None):
    """What the open dialog says; then `text` typed into it, if it asks, and OK pressed."""
    if not wait_for(page, f"!!{DIALOG}", 5):
        return None
    said = page.eval(f"{DIALOG}.querySelector('.blocklyDialogPrompt').textContent")
    if text is not None:
        page.click(f"{DIALOG}.querySelector('input')")
        page.eval(f"{DIALOG}.querySelector('input').select()")
        page.send("Input.insertText", {"text": text})
    page.click(f"{DIALOG}.querySelector('.blocklyDialogConfirmButton')")
    page.wait(0.3)
    return said


def press_create_list(page):
    if not page.eval(f"!!{FLYOUT}"):
        open_lists(page, "Lists" if page.eval(f"!!{dp.by_text('.blocklyToolboxCategoryLabel', 'Lists')}") else "รายการ")
    page.click(f"{FLYOUT}.querySelector('.blocklyFlyoutButton')")
    page.wait(0.4)


def drag_out(page, index, to):
    """Drags the open category's block `index` to a place on the page, by its left edge."""
    block = page.rect(f"[...{FLYOUT}.querySelectorAll('.blocklyBlockCanvas > .blocklyDraggable')][{index}]")
    x, y = block[0] + 6, block[1] + 12
    mouse(page, "mouseMoved", x, y)
    mouse(page, "mousePressed", x, y, True)
    for step in range(1, 13):
        mouse(page, "mouseMoved", x + (to[0] - x) * step / 12, y + (to[1] - y) * step / 12, True)
        page.wait(0.03)
    mouse(page, "mouseReleased", *to)
    page.wait(0.8)


def category(page):
    look(page)
    dp.open_blocks(page, BASE, python=True)
    names = page.eval("[...document.querySelectorAll('.blocklyToolboxCategoryLabel')].map(e => e.textContent.trim())")
    check("Lists comes after Variables in the toolbox", "Lists" in names and names[names.index("Lists") - 1] == "Variables", names)
    check("the category opens", open_lists(page))
    held = words(page, FLYOUT)
    count = page.eval(f"{FLYOUT}.querySelectorAll('.blocklyBlockCanvas > .blocklyDraggable').length")
    check("it has every list block, before any list is", count == len(BLOCKS) and held.count("my_list") == len(BLOCKS) - 1, f"{count}: {held}")
    check("and a button that makes a list", "Create list..." in held, held)
    shoot(page, "lists-category-en-1280-light")

    code = python(page)
    check("a program without a list says nothing of one", code != "" and "my_list" not in code, code[:200])
    # With the Python closed there is room to drop a block beside the category's own.
    dp.open_blocks(page, BASE, python=False)
    open_lists(page)
    ws = page.rect(dp.WS)
    drag_out(page, 0, (ws[0] + ws[2] - 330, ws[1] + ws[3] - 170))
    on_page = page.eval(f"[...document.querySelectorAll('[data-testid=blocks-workspace] svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')].filter(b => !b.closest('.blocklyFlyout')).map(b => b.textContent.replace(/\\u00a0/g, ' '))")
    check("“add” dragged out is on the page, for my_list", any("add" in text and "my_list" in text for text in on_page), on_page)

    # Create list…: a name already used is refused, then a new one is made.
    press_create_list(page)
    asked = [answer(page, "my_list")]
    shoot(page, "lists-name-taken-en-1280-light")
    asked += [answer(page), answer(page, "route")]
    check("Create list… refuses a name there is, and asks again", asked == [
        "Name of the new list:", "There is already a list called “my_list”.", "Name of the new list:"], asked)
    check("and then the dialog is gone", page.eval(f"!{DIALOG}"))
    if not page.eval(f"!!{FLYOUT}"):
        open_lists(page)
    held = words(page, FLYOUT)
    check("the blocks are then for the new list", held.count("route") == len(BLOCKS) - 1 and "my_list" not in held, held)

    # The same category in dark, in Thai blocks, and on a phone.
    look(page, scheme="dark")
    dp.open_blocks(page, BASE, python=True)
    open_lists(page)
    shoot(page, "lists-category-en-1280-dark")
    press_create_list(page)
    check("dark: Create list… asks for the name", wait_for(page, f"!!{DIALOG}", 5))
    shoot(page, "lists-create-en-1280-dark")
    look(page)
    dp.open_blocks(page, BASE, python=True, keep=language("th", blocks=True))
    thai = page.eval("[...document.querySelectorAll('.blocklyToolboxCategoryLabel')].map(e => e.textContent.trim())")
    check("the category is called รายการ in Thai blocks", "รายการ" in thai, thai)
    open_lists(page, "รายการ")
    held = words(page, FLYOUT)
    check("its blocks and button are in Thai", "เพิ่ม" in held and "สร้างรายการ" in held and "add" not in held, held)
    shoot(page, "lists-category-th-1280-light")
    for scheme, keep, name in (("light", None, "Lists"), ("dark", language("th", blocks=True), "รายการ")):
        look(page, 390, 844, scheme)
        dp.open_blocks(page, BASE, python=False, keep=keep)
        label = dp.by_text(".blocklyToolboxCategoryLabel", name)
        page.eval(f"{label}?.scrollIntoView({{ block: 'nearest' }})")
        page.wait(0.3)
        check(f"390 px, {scheme}: the category opens", open_lists(page, name))
        check(f"390 px, {scheme}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        first = page.rect(f"{FLYOUT}.querySelector('.blocklyBlockCanvas > .blocklyDraggable')")
        check(f"390 px, {scheme}: the first block shows without a swipe", first and first[0] < 330, first)
        shoot(page, f"lists-category-{'th' if keep else 'en'}-390-{scheme}")
        press_create_list(page)
        box = page.rect(DIALOG)
        check(f"390 px, {scheme}: the dialog fits the phone", box and box[0] >= 0 and box[0] + box[2] <= 390, box)
        shoot(page, f"lists-create-{'th' if keep else 'en'}-390-{scheme}")


def on_the_page(page):
    """A program with a list, its Python, and its Python changed by hand."""
    for scheme, keep in (("light", None), ("dark", None), ("light", language("th", blocks=True))):
        look(page, scheme=scheme)
        dp.open_blocks(page, BASE, program(add(90), add(-90), add(90), DRIVE_ROUTE), python=True, keep=keep)
        shoot(page, f"lists-program-{'th' if keep else 'en'}-1280-{scheme}")
        check(f"the saved program opens, {'Thai' if keep else 'English'}, {scheme}", "route" in words(page, CANVAS), words(page, CANVAS)[:200])
    look(page)
    dp.open_blocks(page, BASE, program(add(90), add(-90), DRIVE_ROUTE), python=True)
    code = python(page)
    check("the Python starts the list empty, adds to it and goes through it",
          all(line in code for line in ("route = []", "list_add(route, 90)", "for item in list(route):")), code[-900:])
    check("the program has no problems", page.eval(f"!{T('block-problems')}"))
    page.click(T("python-edit"))
    page.until(f"!!{T('python-editor')}?.querySelector('.cm-content')", timeout=20)
    page.wait(0.5)
    # A line typed after "list_add(route, -90)", as a child would: its end, Enter, the words. The
    # editor draws only the lines in sight, so scroll until that one is.
    line = "[...document.querySelectorAll('[data-testid=python-editor] .cm-line')].find(l => l.textContent.includes('list_add(route, -90)'))"
    for _ in range(12):
        if page.eval(f"!!{line}"):
            break
        page.eval("document.querySelector('[data-testid=python-editor] .cm-scroller').scrollBy(0, 200)")
        page.wait(0.2)
    page.eval(f"{line}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(line)
    key(page, "End", 35)
    key(page, "Enter", 13, "\r")
    page.send("Input.insertText", {"text": "list_set(route, 1, 45)"})
    page.wait(0.3)
    key(page, "Escape", 27)
    check("the editor says the line can become a block", wait_for(page, f"!!{T('python-ok')}"), words(page, T("python-edit-status")))
    page.click(T("python-update"))
    wait_for(page, f"!{T('python-editor')}", 20)
    page.wait(0.8)
    held = page.eval("[...document.querySelectorAll('[data-testid=blocks-workspace] svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')].filter(b => !b.closest('.blocklyFlyout')).map(b => b.textContent.replace(/\\u00a0/g, ' ')).join(' | ')")
    check("a list line typed in the Python becomes its block", "set item" in held and "45" in held, held[:400])


def help_cards(page):
    for keep, title in ((None, "at the end of the list"), (language("th"), "ต่อท้ายรายการ")):
        look(page)
        dp.open_blocks(page, BASE, python=False, keep=keep)
        open_lists(page)
        for index in (0, 1):
            box = page.rect(f"[...{FLYOUT}.querySelectorAll('.blocklyBlockCanvas > .blocklyDraggable')][{index}]")
            mouse(page, "mouseMoved", 700, 700)
            page.wait(0.3)
            mouse(page, "mouseMoved", box[0] + 5, box[1] + 10)
            mouse(page, "mouseMoved", box[0] + 7, box[1] + 12)
            shown = wait_for(page, "[...document.querySelectorAll('.block-help-tip')].some(e => e.getBoundingClientRect().width > 0)", 5)
            page.wait(0.4)
            text = page.eval("[...document.querySelectorAll('.block-help-tip')].find(e => e.getBoundingClientRect().width > 0)?.textContent ?? ''")
            where = f"{'Thai' if keep else 'English'}, {BLOCKS[index]}"
            check(f"help card ({where}): shown with its picture", shown and page.eval("!!document.querySelector('.block-help-tip svg')"))
            if index == 0:
                check(f"help card ({where}): says what it does", title in text and "list_add(my_list, 90)" in text, text)
            shoot(page, f"lists-help-{'th' if keep else 'en'}-{index}")


def on_the_hub(page):
    """The sentence a list block stops the program with, as the hub prints it."""
    script = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": FAKE})["identifier"]
    try:
        for keep, sentence, start in ((None, MISTAKE, "The robot stopped."), (language("th"), MISTAKE_TH, "หุ่นหยุด")):
            who = "Thai" if keep else "English"
            look(page, scheme="dark" if keep else "light")
            dp.open_blocks(page, BASE, program(add(1), add(2), add(3), ITEM_7), python=False, keep=keep)
            page.eval(f"Object.assign(window.__fakeHub, {{ hello: {json.dumps(MISTAKE)} }})")
            page.click("document.querySelector('.button-connect')")
            check(f"{who}: the pretend hub connects", wait_for(page, f"{T('link-status')}?.dataset.status === 'ready'"))
            page.click(T("run"))
            shown = wait_for(page, f"!!{T('why-stopped')}")
            text = words(page, T("why-stopped"))
            check(f"{who}: the page says why the program stopped", shown and sentence in text and text.startswith(start), text)
            shoot(page, f"lists-hub-mistake-{'th' if keep else 'en'}")
            page.click("document.querySelector('.studio-actions .button-stop')")
            wait_for(page, "!window.__fakeHub.running")
            page.wait(1.2)
            page.eval("Object.assign(window.__fakeHub, { hello: 'fine' })")
            page.click(T("run"))
            wait_for(page, "window.__fakeHub.running")
            check(f"{who}: the next Run takes it away", wait_for(page, f"!{T('why-stopped')}"))
            page.click("document.querySelector('.studio-actions .button-stop')")
            wait_for(page, "!window.__fakeHub.running")
            page.wait(0.5)
    finally:
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})


def open_level(page, level, blocks, keep=None):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    store = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": workspace(*blocks)}}}
    for key, value in {"matpilot.learn.progress.v1": json.dumps(store), **(keep or {})}.items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)


def run_level(page):
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    page.wait(0.8)


def on_a_level(page):
    look(page)
    open_level(page, ZIGZAG, [*(add(turn) for turn in ZIGZAG_TURNS), DRIVE_ZIGZAG])
    run_level(page)
    check("a route in a list drives past every flag to the goal", page.eval(f"{T('learn-result')}.classList.contains('learn-result-pass')"), words(page, T("learn-result")))
    shoot(page, "lists-level-passed-en-1280")
    page.click(T("learn-step-by-step"))
    page.until(f"!!{T('learn-stepbar')}", timeout=120)
    page.wait(0.5)
    seen = []
    for _ in range(11):
        seen.append(words(page, T("learn-step-values")))
        if len(seen) == 7:
            shoot(page, "lists-steps-en-1280")
        page.click(T("learn-step-next"))
        page.wait(0.7)
    every = " ".join(seen)
    check("Step by step shows the list growing", all(part in every for part in ("[]", "[-45]", "[-45, 90, -90, 90]")), seen)
    check("and the thing “for each” is at", "item-45" in every.replace(" ", "") and "item90" in every.replace(" ", ""), seen[-1])

    for keep, sentence in ((None, MISTAKE), (language("th"), MISTAKE_TH)):
        open_level(page, "loops-2", [add(1), add(2), add(3), move(40), ITEM_7, move(200)], keep)
        run_level(page)
        text = words(page, T("learn-result"))
        who = "Thai" if keep else "English"
        check(f"a level says what a list block could not do, in {who}", sentence in text, text)
        # With "why it stopped" (src/lib/blocks/why-stopped.ts): the block itself, found in the run.
        named = wait_for(page, f"!!{T('learn-stopped-block')}")
        check(f"and names the block, in {who}", named and "item 7 of my_list" in words(page, T("learn-stopped-block")), text)
        check(f"and never Python's own words, in {who}", "Traceback" not in text and "SystemExit" not in text and "IndexError" not in text, text)
        shoot(page, f"lists-level-mistake-{'th' if keep else 'en'}")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9379"))
    profile = tempfile.mkdtemp(prefix="blocks-lists-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for part in (category, on_the_page, help_cards, on_the_hub, on_a_level):
            try:
                part(page)
            except (TimeoutError, RuntimeError, TypeError) as error:
                shoot(page, f"stuck-{part.__name__}")
                check(f"{part.__name__} went to its end", False, f"{type(error).__name__}: {error}")
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; pictures in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
