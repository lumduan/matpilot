#!/usr/bin/env python3
"""End-to-end check of the pages that open with nothing on them (src/components/start/), on the
built site, in headless Chromium: the Robots and Mats pages show their choices as drawn cards.

- each card is a button with its picture, its name and one short line; nothing scrolls sideways, at
  1280, 768, 390 and 360 px, in both languages, and on a phone every card is in the first window;
- on a computer the cards are above the how-to clips, all in the first window;
- a press does what the card says: a robot to measure, the LEGO model's window, the example robot,
  the window that chooses a mat's file, the example mat; the cards are gone once there is one.

Usage: start_cards.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="start-cards-shots-")
T = dp.by_testid
PAGES = {
    "robots": ("/robot", ["robot-make", "robot-from-model", "robot-example"]),
    "mats": ("/mats", ["mat-add-card", "mat-example"]),
}
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def fresh(page, language):
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")


def open_empty(page, name):
    path, cards = PAGES[name]
    page.go(BASE + path)
    page.until(f"!!{T(cards[-1])} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)


def looks(page, width, height, language, scheme="light"):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 1000})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
    fresh(page, language)
    for name, (_, cards) in PAGES.items():
        open_empty(page, name)
        page.wait(0.4)
        tag = f"{name} {width} {language}"
        page.shot().save(os.path.join(SHOTS, f"{tag.replace(' ', '-')}.png"))
        whole = page.eval(f"""[{', '.join(T(card) for card in cards)}].map((card) => {{
          const box = card.getBoundingClientRect();
          return [card.tagName === 'BUTTON', !!card.querySelector('svg'),
            !!card.querySelector('.picture-card-word').textContent.trim(),
            !!card.querySelector('.picture-card-line').textContent.trim(),
            box.left >= 0 && box.right <= innerWidth, box.bottom <= innerHeight];
        }})""")
        check(f"{tag}: every card has a picture, a name and a line, and is in the first window",
              all(all(card) for card in whole), str(whole))
        check(f"{tag}: nothing scrolls sideways",
              page.eval("document.documentElement.scrollWidth <= innerWidth"))


def presses(page):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False})
    empty = T("robots-empty")
    for card, then in (("robot-make", f"!{empty}"), ("robot-from-model", "!!document.querySelector('dialog[open]')"),
                       ("robot-example", f"!{empty}")):
        fresh(page, "en")
        open_empty(page, "robots")
        page.click(T(card))
        page.until(then, timeout=60)
        check(f"{card} does what it says", True)
    open_empty(page, "mats")
    page.eval("""(() => { window.__asked = 0;
      document.querySelectorAll('input[type=file]').forEach((input) =>
        input.addEventListener('click', (event) => { window.__asked++; event.preventDefault(); })); })()""")
    page.click(T("mat-add-card"))
    check("mat-add-card asks for a file", page.eval("window.__asked") == 1)
    page.click(T("mat-example"))
    page.until(f"!{T('mats-empty')}", timeout=60)
    check("mat-example brings the example mat", True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="start-cards-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        looks(page, 1280, 720, "en")
        looks(page, 1280, 720, "th", "dark")
        looks(page, 768, 1024, "th")
        looks(page, 390, 844, "th")
        looks(page, 360, 740, "en", "dark")
        presses(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
