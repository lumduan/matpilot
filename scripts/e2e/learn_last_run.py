#!/usr/bin/env python3
"""End-to-end check of the last run on the mat (ADR 0022, "the last run on the mat";
src/lib/learn/last-run.ts), on the built site, in headless Chromium: level 1-1, one number changed
between two runs, at 1280 × 720 in English and 390 × 844 in Thai and Spanish:

- a first run has no dashes and no word;
- after the number is changed, the next run has the dashes where the robot went before, with the
  word at the place where it stopped, and the mat's other words as they were;
- the same program run again has none: there is nothing to compare;
- drawn from straight above, where there is no 3D, they are there too;
- Draw with the robot has none: its line is the run itself.

Screenshots go to E2E_SHOTS, or a new temporary folder: look at them, the dashes must be easy to
tell from a line of the mat.

Usage: learn_last_run.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

from why_it_stopped import T, check, dp, move, open_level, program, results

SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="last-run-shots-")
WORD = {"en": "last time", "th": "รอบที่แล้ว", "es": "la vez pasada"}
WORDS = "[...document.querySelectorAll('.mat-3d-tag > span')].filter((e) => e.offsetParent).map((e) => e.textContent)"


def ink(picture):
    """How many pixels have the dashes' violet, or the pale one of the robot's outline: none of the
    things in these levels has it."""
    return sum(count for count, (r, g, b) in picture.convert("RGB").getcolors(maxcolors=1 << 24)
               if b > 170 and b - g >= 28 and b - r >= 18 and r - g >= 8)


def run(page, name, skip=True):
    page.eval(f"{T('learn-run')}.click()")
    # On a slow machine a short run may have been played to its end before this looks.
    page.until(f"!!{T('learn-skip')} || !!{T('learn-banner')}", timeout=120)
    if skip:
        page.eval(f"{T('learn-skip')}?.click()")
    page.until(f"!!{T('learn-banner')}", timeout=240)
    page.eval("document.querySelector('[data-testid=learn-banner-close]')?.click()")
    page.wait(0.6)
    return view(page, name)


def view(page, name):
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    box = page.eval(f"(() => {{ const r = {T('mat-3d')}.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }})()")
    picture = page.shot()
    picture.save(os.path.join(SHOTS, f"{name}.png"))
    scale = picture.width / page.eval("innerWidth")
    left, top, width, height = box
    return ink(picture.crop(tuple(round(v * scale) for v in (left, top, left + width, top + height)))), page.eval(WORDS)


def change(page, was, now):
    """Types another number into the block, as a child does."""
    spot = page.eval(f"""(() => {{
      const at = [...document.querySelectorAll('.blocklyBlockCanvas .blocklyEditableField')].find((e) => e.textContent.trim() === '{was}' && !e.closest('.blocklyFlyout'));
      at.scrollIntoView({{ block: 'center' }});
      const r = at.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }})()""")
    for kind in ("mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": spot[0], "y": spot[1], "button": "left", "clickCount": 1})
    page.until("!!document.querySelector('.blocklyHtmlInput')", timeout=10)
    page.eval("document.querySelector('.blocklyHtmlInput').select()")
    page.send("Input.insertText", {"text": str(now)})
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.4)


def level(page, width, height, locale):
    where = f"{width} {locale}"
    open_level(page, width, height, locale, "moves-1", {"moves-1": program(move(200, "b-move"))})
    none, words = run(page, f"{width}-{locale}-1-first")
    check(f"{where}: a first run has no dashes", none < 40 and words == [], (none, words))
    change(page, 200, 320)
    some, words = run(page, f"{width}-{locale}-2-changed")
    check(f"{where}: after a change, the last run's dashes are on the mat", some > 250, some)
    check(f"{where}: and say what they are", words == [WORD[locale]], words)
    again, words = run(page, f"{width}-{locale}-3-same")
    check(f"{where}: the same program again has none", again < 40 and words == [], (again, words))


def flat(page):
    open_level(page, 1280, 720, "en", "moves-1", {"moves-1": program(move(200, "b-move"))})
    check("without 3D: the level is drawn from above", page.eval(f"{T('mat-3d')}.dataset.flat ?? null") is not None)
    none, _ = run(page, "flat-1-first")
    change(page, 200, 320)
    some, words = run(page, "flat-2-changed")
    check("without 3D: the dashes are there too, after a change only", none < 40 and some > 250, (none, some))
    check("without 3D: and say what they are", words == [WORD["en"]], words)


def draw(page):
    open_level(page, 1280, 720, "en", "draw", {"draw": program(move(200, "b-move"))})
    for number in (1, 2):
        if number == 2:
            change(page, 200, 120)
        page.eval(f"{T('learn-run')}.click()")
        page.until(f"!!{T('learn-skip')} || !!{T('learn-again')}", timeout=120)
        page.eval(f"{T('learn-skip')}?.click()")
        page.until(f"!{T('learn-skip')} && !!{T('learn-again')}", timeout=60)
        page.wait(0.6)
    _, words = view(page, "draw")
    check("Draw with the robot has no last run", words == [], words)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9391"))
    chip = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    none = ["--disable-gpu", "--disable-software-rasterizer"]
    parts = [(chip, [(f"{w} {locale}", lambda page, a=(w, h, locale): level(page, *a))
                     for w, h, locale in ((1280, 720, "en"), (390, 844, "th"), (390, 844, "es"))] + [("draw", draw)]),
             (none, [("without 3D", flat)])]
    for flags, those in parts:
        profile = tempfile.mkdtemp(prefix="last-run-e2e-")
        browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                    "--no-first-run", "--no-sandbox", "--hide-scrollbars", *flags, "about:blank"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            page = dp.open_page(port)
            for name, part in those:
                try:
                    part(page)
                except Exception as error:  # one part that breaks must not hide the others
                    page.shot().save(os.path.join(SHOTS, f"broken-{name.replace(' ', '-')}.png"))
                    check(f"{name} runs through", False, f"{type(error).__name__}: {error}")
            # The level tries 3D first, and the browser says that it has none.
            errors = [each for each in page.errors() if "WebGL" not in each]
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
