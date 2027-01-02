#!/usr/bin/env python3
"""End-to-end check of the addresses in a language of their own (ADR 0048: /th, /th/learn, …; ADR 0061:
/es, …), in headless Chromium. This runs it for Thai, `spanish_addresses.py` for Spanish; here "own" is that
language:

- with JavaScript off, on a device set to English, each own address shows its words: the heading,
  the title, `<html lang>`, and a link to the same page in English;
- with JavaScript on, still on an English device, it stays in its language: with the CPU slowed 4x no
  frame shows English words or hides its own, and the page keeps the built page's own elements (a
  mismatch between the built page and the first render would draw it again);
- its links lead to the other pages' own addresses, and to the page itself where it has none: that
  page is in the language too, by a press and loaded again, while another tab on this device is in
  English;
- the language button leads to the page's English address, in English, and the choice is kept: each
  own address then shows English, with none of its own words first (a Docs page at its English
  address), and links on to the English addresses;
- on the addresses there were before, nothing is different: a device of that language sees it at /,
  its links stay there, and the language button changes the words where they are;
- at a phone's width nothing scrolls sideways;
- if the file with the language's words does not come, the page still starts (in English, as the
  other addresses do then), and is no error page;
- no errors on the pages.

Usage: thai_addresses.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
       thai_addresses.py http://127.0.0.1:3399 --first-view   (only how soon a reader of the language
       sees it at a page's two addresses, 3 times each)
"""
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
import language  # noqa: E402  (its sampler of the first frames)

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="own-addresses-shots-")
T = dp.by_testid
results = []

# The language looked at: main() sets these.
LOCALE, NAME, OWN_NAME = "th", "Thai", "ไทย"
# The headings and titles of the English pages: what a page must not show in another language.
ENGLISH = set()

SMALL_SPANISH = set("de la el que en y los las un una con por para se del es al lo su tu más o como cada".split())
SMALL_ENGLISH = set("the of and to in is it you that for on with your this are or".split())


def OWN(value):
    """Words in the language looked at: Thai by its letters, another by not being the English ones."""
    if LOCALE == "th":
        return language.THAI(value)
    return bool(value) and value.strip() not in ENGLISH


def own_share(text):
    """How much of a page's text is in the language: its letters in Thai, its small words in Spanish."""
    if LOCALE == "th":
        return sum("\u0e00" <= letter <= "\u0e7f" for letter in text) / max(1, len(text))
    words = re.findall(r"[^\W\d_]+", text.lower())
    own, english = (sum(word in small for word in words) for small in (SMALL_SPANISH, SMALL_ENGLISH))
    return own / max(1, own + english)

# Each page (its address in English), and where its heading is.
PAGES = [
    ("/", ".home-hero h1"),
    ("/learn", ".learn-intro h2"),
    ("/learn/projects", "#projects-title"),
    ("/learn/projects/adaptive-cruise", "#project-title"),
    ("/learn/projects/two-plans", "#project-title"),
    ("/docs", ".docs-main h1"),
    ("/docs/get-started", ".docs-main h1"),
    ("/docs/teaching", ".docs-main h1"),
    ("/docs/teaching/units", ".docs-main h1"),
    ("/docs/grown-ups", ".docs-main h1"),
    ("/docs/privacy", ".docs-main h1"),
]


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def own_address(path):
    return f"/{LOCALE}" + ("" if path == "/" else path)


def device(page, own=False, width=dp.WIDTH, height=dp.HEIGHT, phone=False):
    """An English device, or with `own` one that says the language: Thailand's time, or Spanish first."""
    page.send("Emulation.setTimezoneOverride", {"timezoneId": "Asia/Bangkok" if own and LOCALE == "th" else "UTC"})
    first = "es-MX,es,en" if own and LOCALE == "es" else "en-US,en"
    page.send("Emulation.setUserAgentOverride", {"userAgent": page.eval("navigator.userAgent"), "acceptLanguage": first})
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})


def forget(page):
    """A device and a tab that have not been here before."""
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear(); sessionStorage.clear()")


def heading(page, selector):
    return page.eval(f"document.querySelector({json.dumps(selector)})?.textContent.trim() ?? null")


def where(page):
    return page.eval("location.pathname + location.hash")


def href(page, selector_js):
    return page.eval(f"{selector_js}?.getAttribute('href') ?? null")


def arrived(page, path, selector):
    """After a press: the address changed and its page is drawn."""
    page.until(f"location.pathname === {json.dumps(path)} && !!document.querySelector({json.dumps(selector)})", timeout=60)
    page.wait(0.6)


def shot(page, name, whole=False):
    clip = None
    if whole:
        clip = [0, 0, page.eval("innerWidth"), min(page.eval("document.documentElement.scrollHeight"), 6000)]
    page.shot(clip, beyond=whole).save(os.path.join(SHOTS, f"{name}.png"))


# Keeps the built page's <main>, to see that the page started on it and did not draw another.
KEEP_MAIN = """(() => {
  const look = () => {
    const main = document.querySelector('main');
    if (main) window.__mpBuiltMain = main; else requestAnimationFrame(look);
  };
  document.addEventListener('readystatechange', look, { once: true });
})();"""


def frames_of(page, path, selector, slower=4):
    """Opens `path` afresh, slowed; the frames language.py's sampler saw: (ms, hidden, words)."""
    page.send("Network.setCacheDisabled", {"cacheDisabled": True})
    scripts = [page.send("Page.addScriptToEvaluateOnNewDocument", {"source": source})["identifier"]
               for source in (language.SAMPLER % (json.dumps(selector), json.dumps(language.WAIT)), KEEP_MAIN)]
    page.send("Emulation.setCPUThrottlingRate", {"rate": slower})
    try:
        page.send("Page.navigate", {"url": f"{BASE}{path}"})
        # Started: React has put its own names on the built page's elements.
        page.until("document.readyState === 'complete' && Object.keys(document.querySelector('main') ?? {})"
                   ".some((key) => key.startsWith('__react'))", timeout=60)
        page.wait(1.5)
        return page.eval("window.__mpFirstView")
    finally:
        page.send("Emulation.setCPUThrottlingRate", {"rate": 1})
        for script in scripts:
            page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})
        page.send("Network.setCacheDisabled", {"cacheDisabled": False})


def english_words(page):
    """The headings and titles of the built English pages."""
    device(page)
    for path, selector in PAGES:
        page.go(f"{BASE}{path}")
        ENGLISH.update(words.strip() for words in (heading(page, selector), page.eval("document.title")) if words)


def without_scripts(page):
    device(page)
    forget(page)
    page.send("Emulation.setScriptExecutionDisabled", {"value": True})
    try:
        english_words(page)
        for path, selector in PAGES:
            own = own_address(path)
            page.go(f"{BASE}{own}")
            fill = page.eval(f"getComputedStyle(document.querySelector({json.dumps(selector)})).webkitTextFillColor")
            words, title = heading(page, selector), page.eval("document.title")
            english = href(page, "document.querySelector('.language-menu a[hreflang=en]')")
            check(f"no JavaScript, an English device, {own}: it is in {NAME}, and links to {path}",
                  OWN(words) and OWN(title) and page.eval("document.documentElement.lang") == LOCALE
                  and (LOCALE == "th" or own_share(page.eval("document.querySelector('main').innerText")) > 0.9)
                  and fill != "rgba(0, 0, 0, 0)" and english == path, f"{words} / {title} / {fill} / {english}")
        page.go(f"{BASE}/{LOCALE}")
        shot(page, "home-no-scripts", whole=True)
    finally:
        page.send("Emulation.setScriptExecutionDisabled", {"value": False})


def first_frames(page):
    for path, selector in PAGES:
        own = own_address(path)
        device(page)
        forget(page)
        frames = frames_of(page, own, selector)
        wrong = [frame for frame in frames if frame[1] or (frame[2] and not OWN(frame[2]))]
        same = page.eval("document.querySelector('main') === window.__mpBuiltMain")
        check(f"an English device, {own}: {NAME} from the first frame on, with the CPU 4x slower",
              frames and OWN(frames[-1][2]) and not wrong and page.eval("document.documentElement.lang") == LOCALE,
              str(wrong or frames)[:300])
        check(f"{own}: the page starts on the built page's own elements", same)
        shot(page, "first" + own.replace("/", "-"))


def links(page, port):
    device(page)
    forget(page)
    page.go(f"{BASE}/{LOCALE}")
    found = {name: href(page, T(name)) for name in ("nav-learn", "nav-docs", "nav-blocks", "home-card-learn", "footer-privacy")}
    check(f"a page in {NAME} links to the others' own addresses, and to the Blocks page itself",
          found == {"nav-learn": own_address("/learn"), "nav-docs": own_address("/docs"), "nav-blocks": "/blocks",
                    "home-card-learn": own_address("/learn"), "footer-privacy": own_address("/docs/privacy")}, str(found))
    page.click(T("home-card-learn"))
    arrived(page, own_address("/learn"), ".learn-intro h2")
    check(f"pressing one goes there, in {NAME}", OWN(heading(page, ".learn-intro h2")), heading(page, ".learn-intro h2"))
    page.eval(f"{T('learn-project-about-adaptive-cruise')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T("learn-project-about-adaptive-cruise"))
    arrived(page, own_address("/learn/projects/adaptive-cruise"), "#project-title")
    check("and on to a project's own address", OWN(heading(page, "#project-title")))
    first = T("learn-project-continue")
    check("whose Start leads to its first level, at the level's one address",
          (href(page, first) or "").startswith("/learn/"), href(page, first))
    level = href(page, first)
    ENGLISH.add(page.eval(f"""fetch({json.dumps(BASE + (level or ''))}).then((answer) => answer.text()).then((text) =>
      new DOMParser().parseFromString(text, 'text/html').querySelector('#learn-title')?.textContent.trim() ?? '')"""))
    page.click(first)
    arrived(page, level, "#learn-title")
    page.until("!document.documentElement.hasAttribute('data-words-wait')")
    check(f"a page with no address of its own stays in {NAME} after a press",
          OWN(heading(page, "#learn-title")) and page.eval("document.documentElement.lang") == LOCALE, heading(page, "#learn-title"))
    frames = frames_of(page, level, "#learn-title")
    english = [frame for frame in frames if not frame[1] and frame[2] and not OWN(frame[2])]
    check("and loaded again, with no English words first", OWN(frames[-1][2]) and not english, str(frames)[:300])
    other = dp.new_page(port)
    device(other)
    other.go(f"{BASE}/learn")
    other.wait(0.6)
    check("another tab on the same device is in English", not OWN(heading(other, ".learn-intro h2")), heading(other, ".learn-intro h2"))
    other.send("Page.close")


def language_button(page):
    device(page)
    forget(page)
    page.go(f"{BASE}{own_address('/docs/teaching')}")
    page.wait(0.6)
    page.click(T("language-button"))
    page.wait(0.3)
    shot(page, "language-menu")
    page.click(T("language-en"))
    arrived(page, "/docs/teaching", ".docs-main h1")
    check("the language button leads to the same page in English, at its English address",
          heading(page, ".docs-main h1") == "Teaching with MatPilot" and page.eval("document.documentElement.lang") == "en",
          f"{where(page)}: {heading(page, '.docs-main h1')}")
    # The Docs' own pages are texts of their own: English is at the English address (OwnDocsMain).
    for path, selector in [each for each in PAGES if each[0] != "/learn"] + [("/learn", ".learn-intro h2")]:
        own = own_address(path)
        frames_of(page, own, selector)
        page.until("!document.documentElement.hasAttribute('data-words-wait')", timeout=30)
        page.wait(0.5)
        frames = page.eval("window.__mpFirstView")
        own_words = [frame for frame in frames if not frame[1] and OWN(frame[2])]
        share = own_share(page.eval("document.querySelector('main').innerText"))
        there = path if path.startswith("/docs") else own
        check(f"the choice is kept: {own} is in English then, all of it, with no {NAME} words first",
              frames[-1][2] and not OWN(heading(page, selector)) and not own_words and share < 0.03
              and where(page) == there and page.eval("document.documentElement.lang") == "en",
              f"{where(page)}, {share:.0%} {NAME}: {frames}"[:300])
    check("and its links lead back to the English addresses", href(page, T("nav-docs")) == "/docs", href(page, T("nav-docs")))
    page.click(T("language-button"))
    page.wait(0.3)
    page.click(T(f"language-{LOCALE}"))
    page.wait(0.6)
    check(f"{OWN_NAME} there puts it in {NAME} again, where it is",
          OWN(heading(page, ".learn-intro h2")) and where(page) == own_address("/learn") and href(page, T("nav-docs")) == own_address("/docs"),
          f"{where(page)}: {heading(page, '.learn-intro h2')}")


def as_before(page):
    device(page, own=True)
    forget(page)
    page.go(f"{BASE}/")
    page.until("!document.documentElement.hasAttribute('data-words-wait')")
    check(f"a device in {NAME} at /: {NAME}, at the same address, with the same links",
          OWN(heading(page, ".home-hero h1")) and where(page) == "/" and href(page, T("nav-learn")) == "/learn",
          f"{where(page)}: {heading(page, '.home-hero h1')} / {href(page, T('nav-learn'))}")
    page.click(T("language-button"))
    page.wait(0.3)
    page.click(T("language-en"))
    page.wait(0.6)
    check("the language button changes the words where they are",
          not OWN(heading(page, ".home-hero h1")) and where(page) == "/", f"{where(page)}: {heading(page, '.home-hero h1')}")


def on_a_phone(page):
    device(page, width=390, height=844, phone=True)
    forget(page)
    for path, selector in PAGES:
        own = own_address(path)
        page.go(f"{BASE}{own}")
        page.wait(0.5)
        wide = page.eval("document.documentElement.scrollWidth > innerWidth + 1")
        check(f"phone, {own}: in {NAME}, and nothing scrolls sideways", OWN(heading(page, selector)) and not wide)
        shot(page, "phone" + own.replace("/", "-"))


def words_missing(port):
    """The language's words' file cannot be had: a tab of its own, as React says the page then differs."""
    page = dp.new_page(port)
    device(page)
    page.go(f"{BASE}/robots.txt")
    file = page.eval(f"""fetch({json.dumps(BASE + '/' + LOCALE)}).then((answer) => answer.text())
      .then((text) => /t=\\{{[^}}]*?"{LOCALE}":"(\\/_next\\/[^"]+)"/.exec(text)?.[1] ?? null)""")
    check(f"the page names the file with its {NAME} words", bool(file), str(file))
    page.send("Network.setCacheDisabled", {"cacheDisabled": True})
    page.send("Network.setBlockedURLs", {"urls": [f"*{file}*"]})
    page.go(f"{BASE}{own_address('/learn')}")
    page.until("Object.keys(document.querySelector('main') ?? {}).some((key) => key.startsWith('__react'))", timeout=60)
    page.wait(1)
    page.click(T("language-button"))
    page.wait(0.3)
    words = heading(page, ".learn-intro h2")
    check(f"without the {NAME} words' file the page still starts, and is no error page",
          bool(words) and page.eval(f"{T('language-menu')}.open") and page.eval("!document.documentElement.hasAttribute('data-words-wait')"),
          str(words))
    print(f"     it says: {words}", flush=True)
    shot(page, "words-missing")
    page.send("Page.close")


def first_view_times(page):
    """How soon a reader sees the heading in the language, at both addresses."""
    for path, selector in PAGES:
        for address in (path, own_address(path)):
            seen = sorted(language.first_view(page, address, selector)[0] for _ in range(3))
            print(f"     {address}: {NAME} drawn at " + ", ".join(f"{t / 1000:.2f} s" for t in seen) + " (CPU 4x slower)", flush=True)


def main(locale="th"):
    global LOCALE, NAME, OWN_NAME
    LOCALE, NAME, OWN_NAME = {"th": ("th", "Thai", "ไทย"), "es": ("es", "Spanish", "Español")}[locale]
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9391"))
    profile = tempfile.mkdtemp(prefix="matpilot-own-addresses-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--lang=en-US", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        if "--first-view" in sys.argv:
            first_view_times(page)
            return
        without_scripts(page)
        first_frames(page)
        links(page, port)
        language_button(page)
        as_before(page)
        on_a_phone(page)
        words_missing(port)
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed; pictures in {SHOTS}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
