#!/usr/bin/env python3
"""End-to-end check of two keyboard paths in headless Chromium (accessibility review 2026-12,
fixed 2026-12-06):

1. On /blocks, the search box is the first row of the block categories, and kept every key, so a
   keyboard never reached the categories: Down now goes to Movement, Blockly's own keys go on from
   there, and Up from Movement comes back to the box.
2. A dialog opens with the focus on its first field to type in (the Save dialog's name), or with
   nothing to type in on its title (MatPilot on this device), never on Close.

Usage: keyboard.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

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


def key(page, name, code, vk):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": code, "windowsVirtualKeyCode": vk})
    page.wait(0.25)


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


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9366"))
    profile = tempfile.mkdtemp(prefix="keyboard-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
                break
            except OSError:
                time.sleep(0.1)
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        run(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
