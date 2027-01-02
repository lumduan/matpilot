#!/usr/bin/env python3
"""End-to-end check of Docs > Unit by unit, a sheet for the teacher of each unit (ADR 0058), in
headless Chromium:

1. In English, Thai and Spanish, at 1280 and 390 px, light and dark: a sheet for every unit of the
   course, nothing wider than the window and no word cut off.
2. The way in: a unit of the Teaching page's plan leads to its own sheet, in sight. The sheet's
   button leads to the unit on the Learn map.
3. On paper, A4 and Letter, in each language: Print all gives one page for each sheet, a sheet's own
   button that sheet alone, and the browser's own Print all of them again. The paper has the sheets
   and nothing else, black on white from a dark page too, and ten lines a
   sheet (thirteen in Spanish) beside their labels.

The PDFs it makes are kept beside the pictures: unit-sheets-<language>-<paper>.pdf.

Usage: unit_sheets.py http://127.0.0.1:3399   (CHROME names the browser, E2E_SHOTS the folder)
"""
import base64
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="unit-sheets-shots-")
T = dp.by_testid
UNITS = 18
# A sheet is filled in ten lines (ADR 0058), and in Spanish, whose words are longer, in thirteen. Two
# more are let pass, for a computer with wider letters than Noto Sans: the longest is told either way.
LINES_WANTED = {"en": 10, "th": 10, "es": 13}
MORE_LINES = 2
# Millimetres: `@page unit-sheet` in globals.css.
MARGIN = 14
PAGE = "/docs/teaching/units"
# Inches, as the protocol has them.
PAPERS = {"a4": (8.27, 11.69), "letter": (8.5, 11)}
results = []

# What stands out of its card or of the window, and words that are cut.
LAYOUT = """(() => {
  const wrong = [];
  for (const card of document.querySelectorAll('.unit-sheet')) {
    const box = card.getBoundingClientRect();
    for (const part of card.querySelectorAll('h2, p, dt, dd, a, button')) {
      const r = part.getBoundingClientRect();
      if (r.left < box.left - 1 || r.right > box.right + 1 || part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline')
        wrong.push(part.textContent.trim().slice(0, 40));
    }
  }
  return { wrong, sheets: document.querySelectorAll('.unit-sheet').length, over: document.documentElement.scrollWidth - innerWidth,
    index: document.querySelectorAll('.unit-sheets-index a').length };
})()"""

# The rows of words of each sheet on paper, without the labels: the two questions stand side by side.
LINES = """[...document.querySelectorAll('.unit-sheet')].map((sheet) => {
  const rows = [...sheet.querySelectorAll('dd')].map((dd) => {
    const range = document.createRange();
    range.selectNodeContents(dd);
    const tops = [];
    for (const r of range.getClientRects()) if (r.width > 1 && !tops.some((top) => Math.abs(top - r.top) < 8)) tops.push(r.top);
    return tops.length;
  });
  const [idea, play, before, wrong, ...rest] = rows;
  return { id: sheet.dataset.testid.slice(6), rows, lines: idea + play + Math.max(before, wrong) + rest.reduce((a, b) => a + b, 0),
    height: Math.round(sheet.getBoundingClientRect().height) };
})"""

# The colours on paper of a sheet's words, and what else would be printed.
INK = """(() => {
  const seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const words = [...document.querySelectorAll('.unit-sheet h2, .unit-sheet h2 span, .unit-sheet p, .unit-sheet dt, .unit-sheet dd, .unit-sheet a')].filter(seen);
  return { inks: [...new Set(words.map((e) => getComputedStyle(e).color))],
    grounds: [...new Set([document.body, ...document.querySelectorAll('.unit-sheet')].map((e) => getComputedStyle(e).backgroundColor))],
    others: [...document.querySelectorAll('header.studio-bar, footer, nav, button, h1, .docs-next, .doc-section')].filter(seen).map((e) => e.className || e.tagName) };
})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def window(page, width=1280, height=900, phone=False, dark=False, paper=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})
    page.send("Emulation.setEmulatedMedia", {"media": "print" if paper else "", "features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"}]})


def visit(page, path, locale):
    page.go(BASE + "/robots.txt")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)})")
    page.go(BASE + path)
    page.until("!document.documentElement.hasAttribute('data-words-wait')")
    heading = "/[ก-๙]/" if locale == "th" else "/[A-Za-z]/"
    page.until(f"{heading}.test(document.querySelector('.docs-main h1')?.textContent ?? '')")
    page.wait(0.4)


def pdf(page, name, paper):
    """The page printed, kept, and how many pages it has."""
    width, height = PAPERS[paper]
    data = page.send("Page.printToPDF", {"printBackground": False, "paperWidth": width, "paperHeight": height})["data"]
    raw = base64.b64decode(data)
    with open(os.path.join(SHOTS, f"{name}.pdf"), "wb") as out:
        out.write(raw)
    return len(re.findall(rb"/Type\s*/Page\b", raw))


def sheets(page, locale):
    for width, height, phone in ((1280, 900, False), (390, 844, True)):
        for dark in (False, True):
            where = f"{locale}, {width} px, {'dark' if dark else 'light'}"
            window(page, width, height, phone, dark)
            visit(page, PAGE, locale)
            seen = page.eval(LAYOUT)
            check(f"{where}: a sheet for each unit, nothing cut off or wider than the window",
                  seen["sheets"] == UNITS and seen["index"] == UNITS and not seen["wrong"] and seen["over"] <= 0, json.dumps(seen, ensure_ascii=False))
            page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-{'dark' if dark else 'light'}.png"))
            page.eval("document.getElementById('unit-variables').scrollIntoView({ block: 'start', behavior: 'instant' })")
            page.wait(0.3)
            page.shot().save(os.path.join(SHOTS, f"{locale}-{width}-{'dark' if dark else 'light'}-sheet.png"))


def way_in(page, locale):
    window(page)
    visit(page, "/docs/teaching", locale)
    link = "document.querySelector('.course-plan-units a[href$=\"#unit-parking\"]')"
    page.eval(f"{link}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.2)
    page.click(link)
    page.until(f"location.pathname.endsWith({json.dumps(PAGE)}) && !!{T('sheet-parking')}")
    page.wait(1)
    top = page.eval("document.getElementById('unit-parking').getBoundingClientRect().top")
    check(f"{locale}: a unit of the plan leads to its sheet, in sight", 0 <= top < 200, f"top {top}")
    page.click(f"{T('sheet-parking')}.querySelector('.unit-sheet-actions a')")
    page.until("location.pathname.endsWith('/learn') && location.hash === '#unit-parking'")
    check(f"{locale}: the sheet's button leads to the unit on the Learn map", True)


def paper(page, locale):
    window(page, dark=True)
    visit(page, PAGE, locale)
    # A browser without a window prints nothing by itself: the button's press is counted, and the
    # protocol prints, telling the page as a browser does (`beforeprint`).
    page.eval("window.__prints = 0; window.print = () => { window.__prints++; }")
    for name, (width, height) in PAPERS.items():
        page.click(T("print-all"))
        count = pdf(page, f"unit-sheets-{locale}-{name}", name)
        check(f"{locale}, {name}: Print all gives a page for each sheet", count == UNITS, f"{count} pages")
        page.eval(f"{T('print-variables')}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
        page.click(T("print-variables"))
        count = pdf(page, f"unit-sheet-variables-{locale}-{name}", name)
        check(f"{locale}, {name}: a sheet's own button prints it alone", count == 1, f"{count} pages")
        count = pdf(page, "again", name)
        check(f"{locale}, {name}: the browser's own Print prints them all again", count == UNITS, f"{count} pages")
        os.remove(os.path.join(SHOTS, "again.pdf"))
        # The paper's width without its margins of 14 mm, at 96 pixels an inch.
        window(page, round(width * 96 - 2 * MARGIN / 25.4 * 96), 1000, dark=True, paper=True)
        page.wait(0.3)
        lines = page.eval(LINES)
        long = [each for each in lines if each["lines"] > LINES_WANTED[locale] + MORE_LINES]
        over = [f"{each['id']} {each['lines']}" for each in lines if each["lines"] > LINES_WANTED[locale]]
        print(f"     {locale}, {name}: the longest sheet has {max(each['lines'] for each in lines)} lines{', over what is wanted: ' + ', '.join(over) if over else ''}")
        room = (height - 2 * MARGIN / 25.4) * 96
        check(f"{locale}, {name}: about {LINES_WANTED[locale]} lines a sheet, all on their page",
              len(lines) == UNITS and not long and all(each["height"] < room for each in lines), json.dumps(long))
        ink = page.eval(INK)
        check(f"{locale}, {name}: from a dark page, black on white, and nothing but the sheets",
              ink["inks"] == ["rgb(0, 0, 0)"] and set(ink["grounds"]) <= {"rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"} and not ink["others"],
              json.dumps(ink))
        if name == "a4":
            page.shot().save(os.path.join(SHOTS, f"paper-{locale}.png"))
        window(page, dark=True)
    check(f"{locale}: each press asked the browser to print", page.eval("window.__prints") == 2 * len(PAPERS))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9377"))
    profile = tempfile.mkdtemp(prefix="matpilot-unit-sheets-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--lang=en-US", dp.stay_here(BASE), "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for locale in ("en", "th", "es"):
            sheets(page, locale)
            way_in(page, locale)
            paper(page, locale)
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed; pictures and PDFs in {SHOTS}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
