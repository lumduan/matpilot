#!/usr/bin/env python3
"""End-to-end check of the letters the hub's lights cannot show (src/lib/blocks/display-letters.ts),
on the built site, in headless Chromium, on a phone's width (390 x 844) and a laptop's (1280 x 800),
in English and in Thai with the blocks in Thai:

- "write “Hello”" has no warning; with สวัสดี typed into it, the block has the warning mark before
  the typing is even done, and the page's list of things that are good to know says the same;
- the mark's bubble names the letters, in the blocks' language, each line clear of the one before
  it and all of them in the window;
- the program can still run: nothing is listed as a problem to fix;
- with English letters typed again, the mark and the note are gone;
- run on the example mat, a program that writes "Hi ก" ends with the hub's own error.

The pictures are kept in E2E_SHOTS (a new folder when it is not set), to look at.

Usage: display_letters.py http://127.0.0.1:3399   (CHROME names the browser)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-letters-")
os.makedirs(SHOTS, exist_ok=True)
T = dp.by_testid
VIEWS = {"phone": (390, 844, True), "laptop": (1280, 800, False)}
SAYS = {
    "en": "The hub’s lights can’t show “ส” “วั” “ดี”, so the program would stop here. "
          "Use A to Z, 0 to 9 or signs such as ! and ?, or show a picture.",
    "th": "ไฟของฮับแสดง “ส” “วั” “ดี” ไม่ได้ โปรแกรมจะหยุดตรงนี้ "
          "ใช้ A ถึง Z, 0 ถึง 9 หรือเครื่องหมายอย่าง ! กับ ? หรือแสดงเป็นรูปแทน",
}
# The blocks on the workspace, not those of the toolbox's flyout.
MARK = f"[...{dp.WS}.querySelectorAll('.blocklyWarningIcon')].find((e) => !e.closest('.blocklyFlyout'))"
INPUT = "document.querySelector('.blocklyHtmlInput')"
NOTES = f"({T('block-warnings')}?.innerText ?? '')"
# The bubble's lines and their boxes in the window, and the bubble's own box.
BUBBLE = """(() => {
  const bubble = document.querySelector('.blocklyTextBubble');
  if (!bubble) return null;
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const lines = [...bubble.querySelectorAll('text')].map((t) => ({ text: t.textContent, box: box(t) }));
  return { lines, box: box(bubble.querySelector('rect.blocklyDraggable') || bubble) };
})()"""
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shoot(page, name):
    path = os.path.join(SHOTS, f"{name}.png")
    page.shot().save(path)
    print("  picture:", path, flush=True)


def field(words):
    """The text field on the workspace that holds these words (Blockly draws spaces as U+00A0)."""
    return (f"[...{dp.WS}.querySelectorAll('.blocklyText')].find((e) => !e.closest('.blocklyFlyout')"
            f" && e.textContent.replaceAll('\\u00a0', ' ').includes({json.dumps(words)}))")


def write(words):
    return {"type": "mp_light_write", "inputs": {"TEXT": {"shadow": {"type": "text", "fields": {"TEXT": words}}}}}


def open_blocks(page, words, language):
    page.go(f"{BASE}/blocks")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(language)})")
    page.eval(f"localStorage.setItem('matpilot.blockWords.v1', '{'translated' if language == 'th' else 'english'}')")
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(dp.program(write(words))))})")
    page.eval("localStorage.setItem('matpilot.blocks.python-panel.v1', 'closed')")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready' && !!{field(words)}", timeout=60)
    page.wait(1)


def start_typing(page, old, new):
    """Opens the text's editor, which selects all of it, and types over it, without Enter."""
    page.click(field(old))
    page.until(f"!!{INPUT}", timeout=10)
    page.send("Input.insertText", {"text": new})
    page.wait(0.6)


def enter(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.until(f"!{INPUT}", timeout=10)
    page.wait(0.5)


def bubble_fault(page, bubble):
    """What is wrong with the bubble's place, or None."""
    lines, (left, top, right, bottom) = bubble["lines"], bubble["box"]
    for before, after in zip(lines, lines[1:]):
        if after["box"][1] < before["box"][3] - 0.01:
            return f"“{after['text']}” is over “{before['text']}”"
    for line in lines:
        x0, y0, x1, y1 = line["box"]
        if x0 < left - 0.5 or x1 > right + 0.5 or y0 < top - 0.5 or y1 > bottom + 0.5:
            return f"“{line['text']}” is outside the bubble"
    width, height = page.eval("[innerWidth, innerHeight]")
    return None if left >= 0 and top >= 0 and right <= width and bottom <= height else f"{bubble['box']} in {width} x {height}"


def on_the_blocks(page, view, language):
    label = f"{view}, {language}"
    open_blocks(page, "Hello", language)
    check(f"{label}: “Hello” has no warning", page.eval(f"!{MARK} && {NOTES} === ''"), page.eval(NOTES))

    start_typing(page, "Hello", "สวัสดี")
    check(f"{label}: the mark is on the block while สวัสดี is being typed", page.eval(f"!!{INPUT} && !!{MARK}"))
    enter(page)
    notes = page.eval(NOTES)
    check(f"{label}: the page's note says which letters, and what works", SAYS[language] in notes, notes)
    check(f"{label}: nothing to fix before Run", page.eval(f"!{T('block-problems')}"))
    page.click(MARK)
    page.until("!!document.querySelector('.blocklyTextBubble')", timeout=10)
    page.wait(0.5)
    bubble = page.eval(BUBBLE)
    said = " ".join(line["text"].replace("\u00a0", " ").strip() for line in bubble["lines"])
    check(f"{label}: the block's bubble says the same", said.replace(" ", "") == SAYS[language].replace(" ", ""), said)
    fault = bubble_fault(page, bubble)
    check(f"{label}: the bubble's lines are clear of each other, and in the window", fault is None, fault or "")
    shoot(page, f"{view}-{language}-bubble")
    page.eval(f"{T('block-warnings')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    shoot(page, f"{view}-{language}-note")
    page.eval("window.scrollTo(0, 0)")

    start_typing(page, "สวัสดี", "Sawasdee!")
    enter(page)
    check(f"{label}: with English letters the warning is gone", page.eval(f"!{MARK} && {NOTES} === ''"), page.eval(NOTES))


def example(page):
    """The example robot on the example mat, as "Try an example" makes them (kept in the browser)."""
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=60)
    page.click(T("robot-example"))
    page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=60)
    page.click(T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)


def on_the_mat(page, view, language):
    """The Blocks page's own program run on the example mat."""
    open_blocks(page, "Hi ก", language)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-run')}", timeout=60)
    page.click(T("mats-tab-run"))
    page.until(f"!!{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    page.eval(f"{T('run-start')}.click()")
    page.until(f"!!{T('run-end')}", timeout=120)
    page.wait(0.5)
    said = page.eval(f"{T('run-end')}.innerText")
    check(f"{view}, {language}: a run on the mat ends with the hub's error, at the program's line",
          "ValueError: Invalid argument" in said and "main.py" in said and "pybricks/" not in said, said)
    print("  said:", said.replace("\n", " "), flush=True)
    page.eval(f"{T('run-end')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    shoot(page, f"{view}-{language}-run")


def size(page, view):
    width, height, mobile = VIEWS[view]
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 2 if mobile else 1, "mobile": mobile})


def run(page):
    for view in VIEWS:
        size(page, view)
        for language in ("en", "th"):
            page.go(f"{BASE}/blocks")
            page.eval("localStorage.clear()")
            on_the_blocks(page, view, language)
    size(page, "laptop")
    page.eval("localStorage.clear()")
    example(page)
    for view, language in (("laptop", "en"), ("phone", "th")):
        size(page, view)
        on_the_mat(page, view, language)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9382"))
    profile = tempfile.mkdtemp(prefix="letters-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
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
