#!/usr/bin/env python3
"""End-to-end check of MatPilot on paper (/docs/on-paper, ADR 0053), on the built site, in headless
Chromium:

- the page at 1280, 768, 390 and 360 px, in both languages, light and dark: nothing scrolls sideways,
  every word of a sheet is inside the sheet, and no word lies over a box or another word;
- the cards are in the language of the blocks: English on the Thai page until "แปลเป็นไทย";
- a Print button prints its set and nothing else: as many sheets as the page says, on A4 and on US
  Letter, the whole of each sheet on its page and no empty page; the browser's own Print prints all;
- each game has three pictures, its answers and its levels in Learn; the Teaching page leads here;
- an app's own browser, which cannot print, says so.

Usage: docs_on_paper.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder, which
also gets each set as a PDF)
"""
import base64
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="on-paper-shots-")
T = dp.by_testid
# In millimetres: what is printed on, and a sheet as it is drawn (src/lib/paper/sheets.ts).
PAPERS = {"a4": (210, 297), "letter": (215.9, 279.4)}
SHEET = (186, 255)
SETS = {"set": 4, "games": 2}
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def fresh(page, language, thai_blocks=False):
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    open_page(page)
    if thai_blocks:
        press(page, T("block-words"))
        page.until(f"{T('block-words')}.dataset.translated === 'true'")


def open_page(page, path="/docs/on-paper"):
    page.go(BASE + path)
    page.until("!document.documentElement.hasAttribute('data-words-wait') && !!document.querySelector('.docs-main h1')",
               timeout=60)


# Every text of the sheets shown: outside its sheet, or over something that it is not inside of.
WORDS = """[...document.querySelectorAll('.paper-set-sheets .paper-sheet')].flatMap((sheet) => {
  const whole = sheet.getBoundingClientRect(), mm = 186 / whole.width;
  const box = (node) => { const b = node.getBoundingClientRect();
    return [(b.left - whole.left) * mm, (b.right - whole.left) * mm, (b.top - whole.top) * mm, (b.bottom - whole.top) * mm]; };
  const texts = [...sheet.querySelectorAll('text')], things = [...texts, ...sheet.querySelectorAll('rect, circle')];
  return texts.flatMap((text) => {
    const a = box(text), said = [];
    if (a[0] < 0 || a[1] > 186 || a[2] < 0 || a[3] > 255) said.push(`outside: ${text.textContent}`);
    for (const thing of things) {
      if (thing === text) continue;
      const b = box(thing);
      const across = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), down = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
      if (across > 0.2 && down > 1.6 && !(b[0] <= a[0] && b[1] >= a[1]))
        said.push(`${sheet.dataset.sheet}: ${text.textContent} over ${thing.tagName} ${thing.textContent}`);
    }
    return said;
  });
})"""


def looks(page, width, height, language, scheme="light"):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 1000})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
    fresh(page, language)
    page.wait(0.4)
    tag = f"{width} {language}"
    # Down the page and up again: a picture is loaded when it is near the window.
    page.eval("""(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((done) => setTimeout(done, 100));
      }
      scrollTo({ top: 0, behavior: 'instant' });
    })()""")
    page.shot(beyond=True).save(os.path.join(SHOTS, f"page-{width}-{language}-{scheme}.png"))
    check(f"{tag}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth"))
    check(f"{tag}: six sheets, four games of three pictures",
          page.eval("""[document.querySelectorAll('.paper-set-sheets .paper-sheet').length,
            [...document.querySelectorAll('.paper-game')].map((game) => game.querySelectorAll('.paper-frames svg').length)]""")
          == [6, [3, 3, 3, 3]])
    # The blocks' language button is every page's own, and not looked at here.
    small = page.eval("""[...document.querySelectorAll('.paper-set button, .paper-game summary, .paper-twins a')]
      .filter((node) => node.getBoundingClientRect().height < 40).map((node) => node.textContent)""")
    check(f"{tag}: every button is high enough for a finger", not small, str(small))


def press(page, node):
    page.eval(f"{node}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.3)
    page.click(node)


def cards(page):
    return page.eval("[...document.querySelectorAll('[data-sheet=\"cards1\"] text')].map((text) => text.textContent)")


def words_fit(page):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 900, "deviceScaleFactor": 1, "mobile": False})
    for language, thai_blocks in (("en", False), ("th", False), ("th", True)):
        fresh(page, language, thai_blocks)
        tag = f"{language}, {'Thai' if thai_blocks else 'English'} blocks"
        page.eval("document.fonts.ready.then(() => true)")
        wrong = page.eval(WORDS)
        check(f"{tag}: every word of the sheets has its place", not wrong, str(wrong[:4]))
        said = cards(page)
        check(f"{tag}: the cards speak it",
              ("เคลื่อนที่" in said) == thai_blocks and ("move" in said) != thai_blocks, str(said[:4]))
        check(f"{tag}: the switch is there on a Thai page only", page.eval(f"!!{T('block-words')}") == (language == "th"))


def pdf(page, paper):
    width, height = PAPERS[paper]
    # Without the browser's own line at the head and foot, as the print window's "Headers" switched off.
    answer = page.send("Page.printToPDF", {"paperWidth": width / 25.4, "paperHeight": height / 25.4,
                                           "printBackground": False, "preferCSSPageSize": False})
    return base64.b64decode((answer.get("result") or answer)["data"])


def pages_of(data):
    return len(re.findall(rb"/Type\s*/Page\b(?!s)", data))


def prints(page):
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 900, "deviceScaleFactor": 1, "mobile": False})
    for name, language, thai_blocks in (("en", "en", False), ("th", "th", True)):
        fresh(page, language, thai_blocks)
        page.eval("window.print = () => { window.__printed = (window.__printed || 0) + 1; }")
        page.eval("window.dispatchEvent(new Event('beforeprint'))")
        check(f"{name}: the browser's own Print has all six sheets",
              page.eval(f"{T('paper-print')}.querySelectorAll('.paper-sheet').length") == 6)
        for time, (which, sheets) in enumerate(SETS.items(), 1):
            press(page, T(f"paper-print-{which}"))
            check(f"{name} {which}: Print opens the browser's print window, with its {sheets} sheets",
                  page.eval(f"[window.__printed, {T('paper-print')}.querySelectorAll('.paper-sheet').length]") == [time, sheets])
            told = page.eval(f"{T(f'paper-{which}')}.querySelector('.paper-set-head > span').textContent")
            check(f"{name} {which}: the page says how many", str(sheets) in told, told)
            for paper in PAPERS:
                data = pdf(page, paper)
                with open(os.path.join(SHOTS, f"{name}-{which}-{paper}.pdf"), "wb") as out:
                    out.write(data)
                check(f"{name} {which}: {sheets} pages of {paper}", pages_of(data) == sheets, str(pages_of(data)))
        on_paper(page, name)


def on_paper(page, name):
    """The page as the printer sees it: only the sheets, each its own size and inside the paper."""
    page.eval("window.dispatchEvent(new Event('beforeprint'))")
    press(page, T("paper-print-set"))
    page.send("Emulation.setEmulatedMedia", {"media": "print"})
    others = page.eval("""[...document.body.children].filter((node) => !node.matches('.paper-print')
      && node.getBoundingClientRect().height > 0).map((node) => node.className || node.tagName)""")
    check(f"{name}: nothing but the sheets is printed", not others, str(others))
    mm = page.eval("""[...document.querySelectorAll('.paper-print .paper-sheet')].map((sheet) => {
      const box = sheet.getBoundingClientRect(); return [box.width / 96 * 25.4, box.height / 96 * 25.4]; })""")
    check(f"{name}: a sheet is its size, inside 10 mm edges on both papers",
          all(abs(w - SHEET[0]) < 0.3 and abs(h - SHEET[1]) < 0.3 for w, h in mm)
          and all(SHEET[0] <= w - 20 and SHEET[1] <= h - 20 for w, h in PAPERS.values()), str(mm))
    page.send("Emulation.setEmulatedMedia", {"media": ""})


def games(page):
    fresh(page, "en")
    press(page, "document.querySelector('[data-testid=\"paper-game-fewest\"] summary')")
    said = page.eval("""[...document.querySelectorAll('[data-testid="paper-game-fewest"] figcaption')]
      .filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.textContent[0])""")
    page.shot().save(os.path.join(SHOTS, "answers.png"))
    check("the answers of game 3 have 6, 5 and 3 cards", said == ["6", "5", "3"], str(said))
    twins = page.eval("[...document.querySelectorAll('.paper-twins a')].map((link) => link.getAttribute('href'))")
    check("each game has its twin in Learn",
          twins == [f"/learn/{level}" for level in ("moves-3", "moves-6", "moves-5", "loops-1", "sensors-2")], str(twins))
    press(page, T("paper-twin-moves-3"))
    page.until("location.pathname.replace(/\\/$/, '') === '/learn/moves-3'", timeout=60)
    check("a press on a twin opens its level", True)
    open_page(page, "/docs/teaching")
    page.eval(f"{T('teaching-on-paper')}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, "teaching.png"))
    press(page, T("teaching-on-paper"))
    page.until("location.pathname.replace(/\\/$/, '') === '/docs/on-paper'", timeout=60)
    check("the Teaching page leads here", True)
    page.until(f"!!{T('paper-set')}", timeout=60)
    page.go(f"{BASE}/docs")
    page.until("!!document.querySelector('.docs-main h1')", timeout=60)
    check("printing another page is as before: its body is not the sheets' own",
          page.eval("!document.body.classList.contains('paper-page')"))


def in_an_app(page):
    page.send("Network.setUserAgentOverride", {"userAgent":
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0"})
    fresh(page, "th")
    check("inside LINE: Print is off, and the page says where to open it",
          page.eval(f"{T('paper-print-set')}.disabled && {T('paper-cannot-print')}.textContent.includes('matpilot.org/docs/on-paper')"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="on-paper-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9417",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9417)
        looks(page, 1280, 720, "en")
        looks(page, 1280, 720, "th", "dark")
        looks(page, 768, 1024, "th")
        looks(page, 390, 844, "th")
        looks(page, 360, 740, "en", "dark")
        page.send("Emulation.setEmulatedMedia", {"features": []})
        words_fit(page)
        prints(page)
        games(page)
        in_an_app(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
