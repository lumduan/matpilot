#!/usr/bin/env python3
"""End-to-end check of the last programs on this computer (ADR 0031, "the last programs on this
computer"; src/lib/blocks/last-programs.ts), on the built site, in headless Chromium, at 1280 × 720
in English, and at 390 × 844 in Thai and in Spanish with the dark theme:

- the Load window has nothing new while there is only the program on the page;
- after Start over, and after the page is opened again, the program that was there is in the Load
  window, with its name, its time and its blocks as coloured bars, and a press brings it back;
- a program opened from a file puts the one before it there; the one on the page is not listed;
- Clear asks first, and takes them all away from the browser's storage;
- two windows side by side: each small change in one is followed by the other, and nobody's program
  goes off the shelf for it;
- a stack of 3,000 blocks opens, and puts nothing off the shelf;
- nothing scrolls sideways, and a card is big enough for a finger.

Screenshots go to E2E_SHOTS, or a new temporary folder: look at them, the bars must look like the
program's blocks.

Usage: blocks_last_programs.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

from why_it_stopped import BASE, T, check, dp, move, num, results

SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="last-programs-shots-")
SHELF = "matpilot.blocks.last.v1"
TITLE = {"en": "Last programs on this computer", "th": "โปรแกรมล่าสุดบนเครื่องนี้", "es": "Últimos programas en esta computadora"}
CARDS = "[...document.querySelectorAll('[data-testid=last-program]')].map((e) => [e.querySelector('.last-program-name').textContent, e.querySelector('.last-program-when').textContent, e.querySelectorAll('rect').length, [...e.querySelectorAll('rect')].map((r) => r.getAttribute('fill')).join(' ')])"
ON_PAGE = "JSON.parse(localStorage.getItem('matpilot.blocks.program.v1') ?? '{}').name"
BLOCKS = "document.querySelectorAll('.blocklyBlockCanvas .blocklyDraggable').length"


def turn(ident):
    return {"type": "mp_move_turn", "id": ident, "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": 90}}}}}


def square():
    loop = {"type": "controls_repeat_ext", "id": "b-loop",
            "inputs": {"TIMES": num(4), "DO": dp.statements(move(200, "b-side"), turn("b-turn"))}}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(loop, move(-50, "b-back"))}]}}


def there():
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(*[move(100 + k, f"b-{k}") for k in range(12)])}]}}


def blocks_page(page):
    page.go(f"{BASE}/blocks")
    page.until(f"{T('blocks-workspace')}?.dataset.status === 'ready'", timeout=120)
    page.eval("window.confirm = (words) => { window.asked = words; return true; }")
    page.wait(0.5)


def load_window(page):
    page.eval(f"{T('load')}.click()")
    page.until(f"!!{T('load-dialog')}", timeout=10)
    page.wait(0.6)  # the bars' colours come with their own file


def picture(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def whole(page, width, height, locale, dark):
    where = f"{width} {locale}"
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    kept = {"matpilot.locale.v1": locale, "matpilot.theme.v1": "dark" if dark else "light",
            "matpilot.blocks.tabs.v2": json.dumps({"tabs": [{"name": "main", "workspace": square()}], "active": "main"}),
            "matpilot.blocks.program.v1": json.dumps({"name": "Square", "github": None, "robot": None})}
    for key, value in kept.items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")
    blocks_page(page)
    load_window(page)
    check(f"{where}: with one program only, the Load window is as it was", page.eval(f"!{T('last-programs')}"), page.eval(CARDS))
    picture(page, f"{width}-{locale}-1-nothing-yet")
    page.eval("document.querySelector('[data-testid=load-dialog]').closest('dialog')?.close?.()")

    blocks_page(page)
    page.eval(f"{T('start-over')}.click()")
    page.wait(0.6)
    check(f"{where}: Start over gives the starter program", page.eval(ON_PAGE) != "Square", page.eval(ON_PAGE))
    blocks_page(page)  # opened again: the notice's Undo is gone
    load_window(page)
    cards = page.eval(CARDS)
    check(f"{where}: the program that was there is in the Load window", len(cards) == 1 and cards[0][0] == "Square" and cards[0][1] != "", cards)
    check(f"{where}: its bars are its blocks", cards and cards[0][2] == 5, cards)
    page.until("new Set([...document.querySelectorAll('[data-testid=last-program] rect')].map((r) => r.getAttribute('fill'))).size >= 2", timeout=15)
    check(f"{where}: in the blocks' colours", "#6b7280" not in page.eval(CARDS)[0][3], page.eval(CARDS))
    check(f"{where}: the title is in the page's language", page.eval("document.getElementById('last-programs-title').textContent") == TITLE[locale])
    box = page.eval("(() => { const r = document.querySelector('[data-testid=last-program]').getBoundingClientRect(); return [r.width, r.height]; })()")
    check(f"{where}: a card is big enough for a finger", box[0] >= 100 and box[1] >= 100, box)
    check(f"{where}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('dialog')].every((d) => d.scrollWidth <= d.clientWidth + 1)"))
    picture(page, f"{width}-{locale}-2-after-start-over")
    page.eval(f"{T('last-program')}.click()")
    page.wait(0.8)
    check(f"{where}: a press brings it back", page.eval(ON_PAGE) == "Square" and page.eval(f"!{T('load-dialog')}"), page.eval(ON_PAGE))
    check(f"{where}: with a word about it", page.eval(f"!!{T('opened-notice')}"))

    path = os.path.join(tempfile.mkdtemp(), "There.matpilot.json")
    with open(path, "w", encoding="utf-8") as file:
        json.dump({"format": "matpilot-blocks", "version": 2, "name": "There and back", "savedBy": "", "savedAt": "", "python": [], "tabs": [{"name": "main", "workspace": there()}]}, file)
    load_window(page)
    page.set_file("load-file-input", path)
    page.until(f"{ON_PAGE} === 'There and back'", timeout=15)
    blocks_page(page)
    load_window(page)
    names = [card[0] for card in page.eval(CARDS)]
    check(f"{where}: a file opened over it puts it there, and the page's own is not listed", names == ["Square"], names)
    page.eval(f"{T('last-program')}.click()")
    page.wait(0.8)
    load_window(page)
    names = [card[0] for card in page.eval(CARDS)]
    check(f"{where}: and the other way round", names == ["There and back"] and page.eval(ON_PAGE) == "Square", names)
    picture(page, f"{width}-{locale}-3-the-other")
    page.eval(f"{T('last-programs-clear')}.click()")
    page.wait(0.3)
    check(f"{where}: Clear asks, then takes them away", page.eval("!!window.asked") and page.eval(f"!{T('last-programs')}") and page.eval(f"localStorage.getItem('{SHELF}')") is None)
    check(f"{where}: and leaves the page's program", page.eval(ON_PAGE) == "Square" and page.eval(BLOCKS) > 3)


def window(port):
    """A page in a window of its own: a tab of the same window is hidden, and follows nothing."""
    about = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=20).read())
    browser = dp.websocket.create_connection(about["webSocketDebuggerUrl"], timeout=60, suppress_origin=True)
    try:
        browser.send(json.dumps({"id": 1, "method": "Target.createTarget",
                                 "params": {"url": "about:blank", "newWindow": True, "width": 1280, "height": 720}}))
        made = json.loads(browser.recv())
        while made.get("id") != 1:
            made = json.loads(browser.recv())
    finally:
        browser.close()
    return dp.Page(f"ws://127.0.0.1:{port}/devtools/page/{made['result']['targetId']}")


def others():
    """Five children's programs, on the shelf since the morning."""
    return [{"at": f"2027-01-02T0{k}:00:00.000Z", "name": f"Child {k}", "tabs": [{"name": "main", "workspace": {"blocks": {
        "languageVersion": 0, "blocks": [{"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(move(300 + k, "b-a"))}]}}}]}
        for k in range(1, 6)]


NAMES = f"JSON.parse(localStorage.getItem('{SHELF}') ?? '[]').map((e) => e.name)"


def start_with(page, workspace, name):
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    for key, value in {"matpilot.locale.v1": "en", SHELF: json.dumps(others()),
                       "matpilot.blocks.tabs.v2": json.dumps({"tabs": [{"name": "main", "workspace": workspace}], "active": "main"}),
                       "matpilot.blocks.program.v1": json.dumps({"name": name, "github": None, "robot": None})}.items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")


def side_by_side(port):
    first = window(port)
    start_with(first, {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(move(100, "b-a"))}]}}, "Nok's drive")
    blocks_page(first)
    second = window(port)
    blocks_page(second)
    seen = [first.eval("document.visibilityState"), second.eval("document.visibilityState")]
    check("two windows are both seen", seen == ["visible", "visible"], seen)
    before = second.eval(NAMES)
    for number in range(101, 107):
        at = first.eval("""(() => { const field = [...document.querySelectorAll('.blocklyBlockCanvas .blocklyEditableField')]
            .find((e) => /^\\d{3}$/.test(e.textContent.trim()) && !e.closest('.blocklyFlyout'));
          const r = field.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()""")
        for kind in ("mousePressed", "mouseReleased"):
            first.send("Input.dispatchMouseEvent", {"type": kind, "x": at[0], "y": at[1], "button": "left", "clickCount": 1})
        first.until("!!document.querySelector('.blocklyHtmlInput')", timeout=10)
        first.eval("document.querySelector('.blocklyHtmlInput').select()")
        first.send("Input.insertText", {"text": str(number)})
        for kind in ("keyDown", "keyUp"):
            first.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
        second.until(f"[...document.querySelectorAll('.blocklyBlockCanvas .blocklyEditableField')].some((e) => e.textContent.trim() === '{number}')", timeout=15)
    after = second.eval(NAMES)
    check("the second window follows six changes, and the shelf stays as it was", after == before and "Child 5" in after, (before, after))


def long_stack(page):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 720, "deviceScaleFactor": 1, "mobile": False})
    stop = [{"type": "mp_move_stop", "id": f"b-{k}"} for k in range(3000)]
    start_with(page, {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "id": "b-start", "x": 40, "y": 40, "next": dp.statements(*stop)}]}}, "Long")
    blocks_page(page)
    check("a stack of 3,000 blocks opens", True)
    names = page.eval(NAMES)
    check("and puts nobody's program off the shelf", [name for name in names if name != "Long"] == [f"Child {k}" for k in range(1, 6)], names)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9392"))
    profile = tempfile.mkdtemp(prefix="last-programs-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for size in ((1280, 720, "en", False), (390, 844, "th", False), (390, 844, "es", True)):
            try:
                whole(page, *size)
            except Exception as error:  # one size that breaks must not hide the others
                picture(page, f"broken-{size[0]}-{size[2]}")
                check(f"{size[0]} {size[2]} runs through", False, f"{type(error).__name__}: {error}")
        for part in (lambda: side_by_side(port), lambda: long_stack(page)):
            try:
                part()
            except Exception as error:
                check("the two windows and the long stack run through", False, f"{type(error).__name__}: {error}")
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
