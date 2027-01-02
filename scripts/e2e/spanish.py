#!/usr/bin/env python3
"""End-to-end check of the site in Spanish (ADR 0061), in headless Chromium, as in a browser set to
Mexico's Spanish (`es-MX`):

- the site is in Spanish by itself: the home page, the Learn map, a level's own words, the names on
  its mat and what a run's check says; `<html lang>` follows, and the footer says how the Spanish was
  made, with the link to say a word better;
- no English word of the home page or of a level shows before the Spanish ones, or before the limit
  (src/lib/i18n/first-paint.ts);
- the blocks start in English, the button beside them says "En español" and shows them in
  Spanish, and a level's hint quotes the blocks as they are shown;
- a Docs page is in Spanish; a lesson clip speaks English, with Spanish captions, says so, and has
  the buttons of the two voices it has (ADR 0030 D12; learn_lessons.py plays it);
- the language button goes to English and the choice is kept; Thailand's time still means Thai;
- Spanish words are long: nothing scrolls sideways and no word of a top bar's or a level's button
  stands out of its button, at a phone's width and at 1024, 1280 and 1600;
- no errors on the pages.

Usage: spanish.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS keeps pictures)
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
SHOTS = os.environ.get("E2E_SHOTS")
T = dp.by_testid
results = []

# The first view: each change of the heading's words, and whether they are hidden.
SAMPLER = """(() => {
  const seen = []; window.__mpSeen = seen; let last = '';
  const look = () => {
    const heading = document.querySelector('.home-hero h1, #learn-title');
    const key = [document.documentElement.hasAttribute('data-words-wait'), heading?.textContent.trim() ?? ''];
    if (String(key) !== last) { seen.push([performance.now(), ...key]); last = String(key); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  const plain = CanvasRenderingContext2D.prototype.fillText;
  window.__mpWritten = [];
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    window.__mpWritten.push(String(text));
    return plain.call(this, text, ...rest);
  };
})();"""
LIMIT_MS = 3000

BLOCKS = ("[...document.querySelectorAll('[data-testid=blocks-workspace] .blocklyBlockCanvas .blocklyText,"
          " .learn-blocks .blocklyBlockCanvas .blocklyText')].map((e) => e.textContent).join(' ')"
          ".replace(/\\u00a0/g, ' ')")

# Buttons whose words stand out of them, by more than two pixels. A word kept for a screen reader only is
# one pixel wide and no fault.
OUT = """(() => [...document.querySelectorAll('button, .button, summary, .studio-nav a')]
  .filter((e) => e.checkVisibility() && !e.closest('.blocklySvg, .visually-hidden, [inert]') && e.getClientRects().length)
  .filter((e) => {
    const box = e.getBoundingClientRect(), walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const own = node.parentElement.getBoundingClientRect();
      if (!node.data.trim() || (node.parentElement !== e && own.width <= 2)) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const word = range.getBoundingClientRect();
      if (word.width && (word.right > box.right + 2 || word.left < box.left - 2 || word.bottom > box.bottom + 3)) return true;
    }
    return false;
  }).map((e) => `${e.dataset.testid ?? ''} ${e.textContent.trim().slice(0, 30)}`))()"""

# A phone, tablets and small laptops.
ROOMS = ((390, 844), (1024, 768), (1180, 820), (1280, 720), (1366, 768))

# What stands above the blocks or the mat: the bar's height, and where the blocks and a level's buttons begin.
ROOM = """(() => { const at = (q, side) => { const e = document.querySelector(q);
    return e ? Math.round(e.getBoundingClientRect()[side]) : 0; };
  const mat = document.querySelector('.learn-stage [data-testid=mat-3d]');
  return [at('.studio-bar', 'height'), at('[data-testid=blocks-workspace]', 'top'),
    at('[data-testid=learn-workspace]', 'top'), mat ? 1000 - Math.round(mat.getBoundingClientRect().height) : 0]; })()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def text(page, js):
    return page.eval(f"(() => {{ const e = {js}; return e ? e.textContent.trim() : ''; }})()") or ""


def heading(page):
    return text(page, "document.querySelector('.home-hero h1, .learn-intro h2, #learn-title')")


def visit(page, path, clear=False, zone="America/Mexico_City"):
    page.send("Emulation.setTimezoneOverride", {"timezoneId": zone})
    if clear:
        page.go(f"{BASE}/robots.txt")
        page.eval("localStorage.clear(); sessionStorage.clear()")
    page.go(f"{BASE}{path}")
    page.until(f"!!{T('language-button')}", timeout=60)
    page.wait(0.8)


def open_maker(page):
    """A level of one's own: the level maker shows its bar and buttons only with a level in it."""
    visit(page, "/learn")
    page.until(f"!!{T('learn-make-level')} && !{T('learn-make-level')}.disabled", timeout=60)
    page.click(T("learn-make-level"))
    page.until(f"location.pathname.startsWith('/learn/make') && !!{T('maker-mat')}", timeout=60)
    page.wait(0.8)
    return page.eval("location.pathname + location.search + location.hash")


def size(page, width, height, phone=False):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})
    page.wait(0.3)


def shot(page, name):
    if SHOTS:
        page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}.png"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9374"))
    profile = tempfile.mkdtemp(prefix="matpilot-spanish-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        agent = page.eval("navigator.userAgent")
        page.send("Emulation.setUserAgentOverride", {"userAgent": agent, "acceptLanguage": "es-MX,es,en"})
        sampler = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": SAMPLER})["identifier"]

        # --- By itself, with no English before it ----------------------------------------------
        for path, english in (("/", "Build a robot, code it, watch it go"), ("/learn/moves-1", "Hello, robot")):
            visit(page, path, clear=True)
            page.until("!document.documentElement.hasAttribute('data-words-wait')", timeout=30)
            page.wait(0.5)
            seen = page.eval("window.__mpSeen")
            early = [s for s in seen if not s[1] and s[2] == english and s[0] < LIMIT_MS]
            check(f"{path}: Spanish by itself, and no English words before it",
                  heading(page) not in ("", english) and not early, f"{heading(page)} / {seen}")
        check("<html lang> is es, and the button says ES",
              page.eval("document.documentElement.lang") == "es" and text(page, T("language-button")) == "ES",
              f"{page.eval('document.documentElement.lang')} / {text(page, T('language-button'))}")

        # --- A level: its words, its mat, its check --------------------------------------------
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=180)
        page.click(T("learn-hint-button"))
        page.wait(0.4)
        said = " / ".join((heading(page), text(page, T("learn-goal")), text(page, T("learn-hint"))))
        check("a level's title, goal and hint are in Spanish",
              "Hola, robot" in said and "Casa verde" in said and "Green house" not in said, said[:200])
        written = page.eval("window.__mpWritten")
        check("the mat says “Casa verde”, as the goal does", "Casa verde" in written and "Green house" not in written,
              str(written)[:200])
        check("the level's buttons are in Spanish", "Ejecutar" in text(page, T("learn-run")), text(page, T("learn-run")))
        page.click(T("learn-run"))
        page.until(f"!!{T('learn-result')}", timeout=240)
        page.wait(0.5)
        result = text(page, T("learn-result"))
        check("what the run's check says is in Spanish, naming the mat's house in Spanish",
              "El robot se detuvo a" in result and "Casa verde" in result, result[:200])
        shot(page, "level-result")
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": sampler})

        # --- The map, the footer -----------------------------------------------------------------
        visit(page, "/learn")
        check("the Learn map is in Spanish",
              "un nivel a la vez" in heading(page) and "Hola, robot" in text(page, T("learn-bubble-moves-1")),
              f"{heading(page)} / {text(page, T('learn-bubble-moves-1'))}")
        visit(page, "/docs")
        link = f"{T('footer-translation')}?.querySelector('a')"
        check("the footer says the Spanish was made with AI's help, and where to say a word better",
              "IA" in text(page, T("footer-translation")) and "/issues/new" in (page.eval(f"{link}?.href ?? ''") or ""),
              text(page, T("footer-translation")))

        # --- The blocks: English first -----------------------------------------------------------
        visit(page, "/learn/moves-3")
        page.until("!!document.querySelector('.learn-blocks .blocklyText')", timeout=120)
        page.wait(0.5)
        for _ in range(3):
            page.click(T("learn-hint-button"))
            page.wait(0.3)
        check("the blocks start in English, with the button En español beside them",
              "when the program starts" in page.eval(BLOCKS) and text(page, T("block-words")) == "En español",
              f"{page.eval(BLOCKS)[:80]} / {text(page, T('block-words'))}")
        check("a hint quotes the English blocks", "“turn left 45°”" in page.eval("document.body.innerText"))
        page.click(T("block-words"))
        page.until(f"/mover/.test({BLOCKS})", timeout=30)
        page.wait(0.5)
        check("the button shows the blocks in Spanish, and then offers English back",
              "cuando empieza el programa" in page.eval(BLOCKS) and text(page, T("block-words")) == "En inglés",
              f"{page.eval(BLOCKS)[:80]} / {text(page, T('block-words'))}")
        check("the same hint then quotes the Spanish blocks",
              "“girar 45° a la izquierda”" in page.eval("document.body.innerText")
              and "“turn left 45°”" not in page.eval("document.body.innerText"))
        shot(page, "level-spanish-blocks")
        visit(page, "/blocks")
        page.until(f"/cuando empieza/.test({BLOCKS})", timeout=120)
        check("the Blocks page keeps the choice", "cuando empieza el programa" in page.eval(BLOCKS), page.eval(BLOCKS)[:80])
        shot(page, "blocks")

        # --- The Docs, and a lesson clip's captions -------------------------------------------------
        visit(page, "/docs/get-started")
        check("a Docs page is in Spanish, and is marked so",
              text(page, "document.querySelector('.docs-main h1')") == "Primeros pasos"
              and page.eval("document.querySelector('.docs-main').lang") == "" and page.eval("document.documentElement.lang") == "es",
              text(page, "document.querySelector('.docs-main h1')"))
        visit(page, "/learn")
        page.eval(f"{T('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.4)
        page.click(T("learn-lesson-moves"))
        page.until(f"!!{T('lesson-clip-lang-en')}", timeout=30)
        page.wait(0.5)
        clip = page.eval(f"{T('lesson-clip')}.innerText")
        check("a lesson clip speaks English, says its captions are in Spanish, and offers its two voices",
              page.eval(f"{T('lesson-clip-lang-en')}.getAttribute('aria-pressed')") == "true"
              and page.eval(f"!!{T('lesson-clip-lang-th')}") and "Subtítulos en español" in clip
              and "no está en español" not in clip, clip)
        captions = page.eval("""(async () => {
          const r = await fetch('/lesson-captions/u01-moves.es.vtt', { cache: 'no-store' });
          return [r.status, r.headers.get('content-type') ?? '', (await r.text()).slice(0, 6)];
        })()""")
        check("…which the site has, in git and not among the clips' files",
              captions[0] == 200 and captions[1].startswith("text/vtt") and captions[2] == "WEBVTT", str(captions))
        shot(page, "clip")

        # --- Long words --------------------------------------------------------------------------
        maker = open_maker(page)
        for path in ("/", "/learn", "/learn/moves-3", "/blocks", "/robot", "/mats", maker, "/videos"):
            for width, height, phone in ((390, 844, True), (1024, 768, False), (1280, 800, False), (1600, 900, False)):
                size(page, width, height, phone)
                visit(page, path)
                wide = page.eval("document.documentElement.scrollWidth - innerWidth")
                out = page.eval(OUT)
                check(f"{path.split('#')[0].split('?')[0]} at {width}: nothing scrolls sideways, and no word stands out of its button",
                      wide <= 1 and not out, f"{wide} px too wide / {out[:5]}")
                if wide > 1 or out:
                    name = path.split("#")[0].split("?")[0].strip("/").replace("/", "-") or "home"
                    shot(page, f"long-{name}-{width}")
        size(page, dp.WIDTH, dp.HEIGHT)

        # --- The room: the bars take no more of a small laptop than the English ones -------------
        rooms = {}
        for locale in ("en", "es"):
            page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
            for path in ("/blocks", "/robot", "/mats", "/learn/moves-3", maker):
                size(page, 1366, 768)
                visit(page, path)
                page.wait(1.5)
                for width, height in ROOMS:
                    size(page, width, height, width < 600)
                    page.wait(0.3)
                    rooms[(locale, path, width)] = page.eval(ROOM)
        page.eval("localStorage.removeItem('matpilot.locale.v1')")
        for path in ("/blocks", "/robot", "/mats", "/learn/moves-3", maker):
            less = []
            for width, _ in ROOMS:
                es, en = rooms[("es", path, width)], rooms[("en", path, width)]
                # On a phone the button for the blocks' language has a row that English does not need.
                pairs = list(zip(es, en))[: 1 if width < 600 else None]
                if any(mine > theirs + 3 for mine, theirs in pairs):
                    less.append(f"{width} px wide: {es} against {en}")
            check(f"{path.split('#')[0].split('?')[0]}: the Spanish bars and buttons leave the blocks and the mat"
                  " the room the English ones do", not less, "; ".join(less))
        size(page, dp.WIDTH, dp.HEIGHT)

        # --- The button wins; Thailand's time is still Thai --------------------------------------
        visit(page, "/")
        page.click(T("language-button"))
        page.wait(0.3)
        page.click(T("language-en"))
        page.wait(0.6)
        visit(page, "/")
        check("English chosen with the button is kept over the browser's Spanish",
              heading(page) == "Build a robot, code it, watch it go", heading(page))
        check("an English page has no line about its translation", not page.eval(f"!!{T('footer-translation')}"))
        visit(page, "/", clear=True, zone="Asia/Bangkok")
        check("on a device that keeps Thailand's time the site is in Thai (ADR 0029 D3)",
              page.eval("document.documentElement.lang") == "th")
        page.eval("localStorage.clear()")
        # The clips' films are not in a build: the site's host has them (ADR 0030).
        errors = [error for error in page.errors() if "/lessons/" not in error]
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
