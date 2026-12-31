#!/usr/bin/env python3
"""MatPilot open in two windows of one browser (ADR 0031, D15), on the built site, in headless
Chromium. One browser keeps one program and one of each mat, and the newest is never lost:

- Blocks: a number changed in the second window is not written over by the first: coming back to the
  first shows the newest program and says why, and its Undo puts the first one's own program back,
  which the second window then follows in turn;
- the site's language changed in the second window, there and back, which makes both say again what is
  wrong with the program, leaves the newest program and its Python (the Mats page runs it) as they are;
- a window that comes back to the same blocks says nothing, and its Undo steps stay;
- a window whose Python is being edited is left alone until the editing ends;
- Mats: an area drawn in each window in turn, and both are kept; moves added in the second window are
  there in the first, where Undo takes them back.

Usage: two_windows.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="two-windows-shots-")
TABS = "matpilot.blocks.tabs.v2"
MADE = "matpilot.blocks.python.v1"  # the Python the Blocks page last made
KEPT = f"(localStorage.getItem('{TABS}') || '').match(/\"NUM\":(\\d+)/)?.[1] ?? null"
MADE_HAS = f"(localStorage.getItem('{MADE}') || '')"
# The number on the drive block in the program (the other blocks are in the toolbox).
FIELD = ("[...document.querySelectorAll('.blocks-tab[data-active=true] .blocklyBlockCanvas .blocklyEditableField')]"
         ".find((e) => !e.closest('.blocklyFlyout') && /^\\d+$/.test(e.textContent.trim()))")
SHOWN = f"{FIELD}?.textContent.trim() ?? null"
READY = "document.querySelector('[data-testid=blocks-workspace]')?.dataset.status === 'ready'"
NOTICE = f"{T('opened-notice')}?.textContent ?? ''"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def program(mm):
    return dp.program({"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
                       "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}})


def front(page):
    page.send("Page.bringToFront")
    page.wait(1.0)


def retype(page, mm):
    """Changes the drive block's number as a person does: a press on it, the digits, Enter."""
    front(page)
    page.click(FIELD)
    page.until("!!document.querySelector('.blocklyHtmlInput')", timeout=5)
    page.eval("document.querySelector('.blocklyHtmlInput').select()")
    page.send("Input.insertText", {"text": str(mm)})
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.6)


def shot(page, name):
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}.png"))


def blocks(first, second):
    for page in (first, second):
        page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 720, "deviceScaleFactor": 1, "mobile": False})
    dp.open_blocks(first, BASE, saved=program(111))
    second.go(f"{BASE}/blocks")
    second.until(READY, timeout=60)
    second.wait(1)
    check("both windows open with the same program", first.eval(SHOWN) == second.eval(SHOWN) == "111")

    retype(second, 333)
    check("a number changed in the second window is kept", second.eval(KEPT) == "333", second.eval(KEPT))
    front(first)
    check("the first window shows the newest program", first.eval(SHOWN) == "333", first.eval(SHOWN))
    check("and says why", "two windows" in first.eval(NOTICE), first.eval(NOTICE))
    check("nothing was written over", first.eval(KEPT) == "333", first.eval(KEPT))
    shot(first, "1-newest")

    first.click(T("notice-undo"))
    first.wait(0.6)
    check("Undo puts the first window's own program back", first.eval(SHOWN) == "111" and first.eval(KEPT) == "111",
          f"{first.eval(SHOWN)} {first.eval(KEPT)}")
    front(second)
    check("which the second window follows in turn", second.eval(SHOWN) == "111" and "two windows" in second.eval(NOTICE),
          second.eval(SHOWN))

    retype(second, 444)
    for language in ("th", "en", "th"):
        second.click(T("language-button"))
        second.wait(0.3)
        second.click(T(f"language-{language}"))
        second.until(f"document.documentElement.lang === '{language}'", timeout=10)
        second.wait(1.2)
    check("another language in the second window leaves the newest program", second.eval(KEPT) == "444", second.eval(KEPT))
    check("and its Python, for the Mats page", "444" in second.eval(MADE_HAS) and "111" not in second.eval(MADE_HAS))
    front(first)
    first.wait(1)
    check("the first window shows it, in Thai", first.eval(SHOWN) == "444" and "สองหน้าต่าง" in first.eval(NOTICE),
          f"{first.eval(SHOWN)} {first.eval(NOTICE)}")
    check("still the newest", first.eval(KEPT) == "444", first.eval(KEPT))
    shot(first, "2-thai")

    # The same blocks: nothing is said, and Undo still takes back the last change.
    first.eval(f"{T('opened-notice')}?.querySelector('.icon-button')?.click()")
    retype(first, 555)
    front(second)
    second.wait(0.6)
    second.eval(f"{T('opened-notice')}?.querySelector('.icon-button')?.click()")
    front(first)
    check("coming back to the same blocks says nothing", first.eval(NOTICE) == "" and first.eval(SHOWN) == "555")
    check("and Undo is still there", first.eval(f"{T('undo')}?.disabled === false"))

    # The Python of the first window is being edited.
    first.click(T("python-edit"))
    first.until(f"!!{T('python-cancel')}", timeout=30)
    first.wait(0.5)
    retype(second, 666)
    front(first)
    check("a window whose Python is edited is left alone", first.eval(f"!!{T('python-cancel')}") and first.eval(NOTICE) == "",
          first.eval(NOTICE))
    first.click(T("python-cancel"))
    first.wait(1.5)
    check("until the editing ends", first.eval(SHOWN) == "666" and first.eval(KEPT) == "666", f"{first.eval(SHOWN)} {first.eval(KEPT)}")
    shot(first, "3-after-python")


AREAS = "document.querySelectorAll('[data-testid=mat-area]').length"
MOVES = f"{T('path-items')}?.children.length ?? 0"


def draw_area(page, x0, y0, x1, y1):
    """Draws a box on the mat with the Area tool, in parts of the mat's width and height."""
    page.click(T("mat-tool-area"))
    x, y, w, h = page.rect("document.querySelector('.mat-edge')")
    dp.drag(page, (x + w * x0, y + h * y0), (x + w * x1, y + h * y1))
    page.wait(0.8)


def mats(first, second):
    first.go(f"{BASE}/robots.txt")
    first.eval("localStorage.clear()")
    first.go(f"{BASE}/mats")
    first.until(f"!!{T('mat-example')}", timeout=30)
    front(first)
    first.click(T("mat-example"))
    first.until(f"{AREAS} > 2", timeout=40)
    first.wait(1)
    second.go(f"{BASE}/mats")
    front(second)  # A window out of sight draws no mat.
    second.until(f"{AREAS} > 2", timeout=40)
    was = second.eval(AREAS)
    draw_area(second, 0.40, 0.42, 0.50, 0.55)
    front(first)
    check("an area drawn in the second window is in the first", first.eval(AREAS) == was + 1, f"{was} {first.eval(AREAS)}")
    draw_area(first, 0.55, 0.42, 0.65, 0.55)
    front(second)
    check("and one drawn in the first beside it", second.eval(AREAS) == was + 2, f"{was} {second.eval(AREAS)}")

    for page in (first, second):
        front(page)
        page.click(T("mats-tab-path"))
        page.wait(0.4)
    for move in ("forward", "wait"):
        second.click(T(f"path-add-{move}"))
        second.wait(0.4)
    made = second.eval(MOVES)
    front(first)
    check("moves added in the second window are in the first", made == 2 and first.eval(MOVES) == 2, f"{made} {first.eval(MOVES)}")
    shot(first, "4-mats")
    first.click(T("path-undo"))
    first.wait(0.4)
    check("Undo there takes them back", first.eval(MOVES) == 0, first.eval(MOVES))
    front(second)
    check("in both", second.eval(MOVES) == 0, second.eval(MOVES))
    first.go(f"{BASE}/mats")
    front(first)
    first.until(f"{AREAS} > 2", timeout=40)
    check("both areas are kept", first.eval(AREAS) == was + 2, first.eval(AREAS))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    port = 9482
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", f"--remote-debugging-port={port}",
         f"--user-data-dir={tempfile.mkdtemp()}", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        first, second = dp.open_page(port), dp.new_page(port)
        blocks(first, second)
        mats(first, second)
        check("no errors", not first.errors() and not second.errors(), json.dumps([first.errors(), second.errors()]))
    finally:
        dp.stop_browser(browser)
    print(f"{sum(results)}/{len(results)} passed; pictures in {SHOTS}")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
