#!/usr/bin/env python3
"""End-to-end check of two keyboard paths in headless Chromium (accessibility review 2026-12,
fixed 2026-12-06):

1. On /blocks, the search box is the first row of the block categories, and kept every key, so a
   keyboard never reached the categories: Down now goes to Movement, Blockly's own keys go on from
   there, and Up from Movement comes back to the box.
2. A dialog opens with the focus on its first field to type in (the Save dialog's name), or with
   nothing to type in on its title (MatPilot on this device), never on Close.
3. A level passed without a mouse (2026-12-31): the first Tab shows "To the blocks", which goes to
   the blocks the level gives; Enter takes one, the arrows and Enter place it, a number is typed,
   and Shift+Tab goes back to Run. The keys are the ones Docs > Blocks names, Blockly's own: when
   Blockly changes one, this fails, and the Docs' words change with it.

Usage: keyboard.py http://127.0.0.1:3399   (CHROME names the browser)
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
results = []
FOCUSED = """(() => { const e = document.activeElement; if (!e) return null;
  return {tag: e.tagName, role: e.getAttribute('role'), name: (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 40),
          inDialog: !!e.closest('dialog'), close: !!e.closest('.dialog-header button')}; })()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def key(page, name, code, vk, modifiers=0, text=None):
    for kind in ("keyDown", "keyUp"):
        typed = {"text": text} if text and kind == "keyDown" else {}
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": code, "windowsVirtualKeyCode": vk, "modifiers": modifiers, **typed})
    page.wait(0.25)


ENTER = ("Enter", "Enter", 13, 0, "\r")
SHIFT_TAB = ("Tab", "Tab", 9, 8)
TESTID = "document.activeElement?.dataset?.testid ?? null"
PLACED = """(() => { const saved = JSON.parse(localStorage.getItem('matpilot.learn.progress.v1') ?? '{}').levels?.['moves-1'];
  const first = saved?.program?.blocks?.blocks?.[0]?.next?.block;
  return {type: first?.type ?? null, mm: first?.inputs?.AMOUNT?.shadow?.fields?.NUM ?? null, more: !!first?.next, passed: !!saved?.passed}; })()"""


def without_a_mouse(page):
    """Level 1-1, from the page's first Tab to its stars, by the keys alone."""
    page.go(f"{BASE}/learn/moves-1")
    page.until(f"{dp.by_testid('learn-run')} && !{dp.by_testid('learn-run')}.disabled && !!document.querySelector('.learn-workspace .blocklyFlyout .blocklyDraggable')", 60)
    page.wait(0.5)
    key(page, "Tab", "Tab", 9)
    link = page.eval("(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return {id: e.dataset?.testid ?? null, seen: getComputedStyle(e).clipPath === 'none' && r.width > 60 && r.left >= 0 && r.top >= 0}; })()")
    check("the first Tab shows the link to the blocks", link == {"id": "skip-to-blocks", "seen": True}, json.dumps(link))
    key(page, *ENTER)
    key(page, *ENTER)
    key(page, "ArrowDown", "ArrowDown", 40)
    key(page, *ENTER)
    for _ in range(2):
        key(page, "ArrowRight", "ArrowRight", 39)
    key(page, *ENTER)
    for digit in "450":
        key(page, digit, f"Digit{digit}", ord(digit), 0, digit)
    key(page, *ENTER)
    page.wait(1)
    placed = page.eval(PLACED)
    check("Enter takes a block, the arrows and Enter place it, and its number is typed",
          placed == {"type": "mp_move", "mm": 450, "more": False, "passed": False}, json.dumps(placed))
    for _ in range(12):
        key(page, *SHIFT_TAB)
        if page.eval(TESTID) == "learn-run":
            break
    check("Shift+Tab goes back to Run", page.eval(TESTID) == "learn-run", str(page.eval(TESTID)))
    key(page, *ENTER)
    try:
        page.until(PLACED + ".passed", 45)
    except Exception:  # noqa: BLE001 - said by the check below
        pass
    done = page.eval(PLACED)
    check("the level is passed without a mouse", done["passed"], json.dumps(done))


def run(page):
    dp.open_blocks(page, BASE, python=False)
    page.eval(f"{dp.by_testid('block-search')}.focus()")
    key(page, "ArrowDown", "ArrowDown", 40)
    first = page.eval(FOCUSED)
    check("Down from the search box goes to the first category", first and first["role"] == "treeitem" and first["name"] == "Movement", json.dumps(first))
    key(page, "ArrowDown", "ArrowDown", 40)
    second = page.eval(FOCUSED)
    check("Down again goes on through the categories", second and second["role"] == "treeitem" and second["name"] == "Motors", json.dumps(second))
    key(page, "ArrowUp", "ArrowUp", 38)
    key(page, "ArrowUp", "ArrowUp", 38)
    back = page.eval(FOCUSED)
    check("Up comes back to the search box", back and back["tag"] == "INPUT" and back["name"] == "Search the blocks", json.dumps(back))

    page.click("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save')")
    page.wait(0.6)
    saved = page.eval(FOCUSED)
    check("the Save dialog opens on its name field", saved and saved["inDialog"] and saved["tag"] == "INPUT" and not saved["close"], json.dumps(saved))
    key(page, "Escape", "Escape", 27)
    page.click(dp.by_testid("offline-button"))
    page.wait(0.6)
    titled = page.eval(FOCUSED)
    check("a dialog with nothing to type in opens on its title, not Close",
          titled and titled["inDialog"] and titled["tag"] == "H2" and titled["name"] == "MatPilot on this device", json.dumps(titled))
    key(page, "Escape", "Escape", 27)
    check("Escape closes it", not page.eval("!!document.querySelector('dialog[open]')"))
    page.eval("document.activeElement?.blur()")

    dp.open_blocks(page, BASE, python=False)
    key(page, "Tab", "Tab", 9)
    check("the Blocks page's first Tab is the link too", page.eval(TESTID) == "skip-to-blocks", str(page.eval(TESTID)))
    key(page, *ENTER)
    check("it goes to the search box, the categories' first row", page.eval(TESTID) == "block-search", str(page.eval(TESTID)))

    page.click(dp.by_testid("tab-add"))
    page.until("document.querySelectorAll('[data-testid=block-search]').length === 2", 10)
    page.wait(0.4)
    page.eval("document.activeElement?.blur()")
    page.eval(f"{dp.by_testid('skip-to-blocks')}.focus()")
    key(page, *ENTER)
    check("with a second tab of the program open it goes to that one's box",
          page.eval("document.activeElement?.dataset?.testid === 'block-search' && !document.activeElement.closest('[inert]')"), str(page.eval(TESTID)))
    page.eval("localStorage.clear()")

    without_a_mouse(page)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9366"))
    profile = tempfile.mkdtemp(prefix="keyboard-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle",
                                "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run(page)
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
