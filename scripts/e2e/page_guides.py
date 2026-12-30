#!/usr/bin/env python3
"""End-to-end check of the clips about using a page (the maintainer's ask of 2026-12-28: a
teaching clip in every menu, easy for children), in headless Chromium:

1. In English and Thai, at 360, 390, 768, 1024 and 1280 px: "How to" is in the top bar of the
   Blocks, Robots, Mats and Learn pages and of a level, whole, in the window, over no other button,
   and the page is no wider than the window. At 1024 and 1280 px it takes no new row of the bar; on
   a phone the Mats and Robots bars are two rows.
2. A page with nothing on it yet shows its clip as a card with a picture: Robots (two), Mats.
3. Pressed, each opens the player under the clip's own name, in the site's language, and Escape
   puts it away, back on the button.
4. Where the site has the clips (they are not in git: docs/adr/0030-lesson-videos.md), each plays,
   as long as the list says, in both languages.

Usage: page_guides.py http://127.0.0.1:3399 [folder for pictures]   (CHROME names the browser)
"""
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
T = dp.by_testid
PAGES = {"blocks": "/blocks", "robots": "/robot", "mats": "/mats", "learn": "/learn", "level": "/learn/moves-1",
         "maker": "/learn/make"}
CLIP_OF = {"blocks": "blocks", "robots": "robots", "mats": "mats", "learn": "learn", "level": "learn", "maker": "level-maker"}
WIDTHS = {360: 740, 390: 844, 768: 1024, 1024: 768, 1280: 800}
results = []

with open(os.path.join(ROOT, "src", "lib", "learn", "lessons", "lessons.ts"), encoding="utf-8") as handle:
    SECONDS = {key: float(seconds) for key, seconds in re.findall(r"guide\('([a-z-]+)', ([\d.]+)\)", handle.read())}

# What is wrong with the button in the bar: cut off, outside the window, or over another control.
BAR = """((id) => {
  const button = document.querySelector(`[data-testid="page-guide-${id}"]`);
  const bar = button.closest('header');
  const r = button.getBoundingClientRect();
  const others = [...bar.querySelectorAll('button, a, select, .segmented')].filter((each) =>
    !each.contains(button) && !button.contains(each) && each.checkVisibility());
  const over = others.filter((each) => { const o = each.getBoundingClientRect();
    return o.left < r.right - 1 && o.right > r.left + 1 && o.top < r.bottom - 1 && o.bottom > r.top + 1; });
  const tall = bar.getBoundingClientRect().height;
  button.style.display = 'none';
  const without = bar.getBoundingClientRect().height;
  button.style.display = '';
  return { inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.width > 40 && r.height >= 28,
    whole: button.scrollWidth <= button.clientWidth + 1, over: over.map((each) => each.textContent.trim().slice(0, 20)),
    row: Math.round(tall - without), page: document.documentElement.scrollWidth <= innerWidth, words: button.textContent.trim() };
})"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def window(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def motion(page, less):
    """The device's own setting: a clip plays as it opens, unless the device asks for less motion."""
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if less else "no-preference"}]})


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        data = page.send("Page.captureScreenshot", {"format": "png"})["data"]
        with open(os.path.join(SHOTS, name + ".png"), "wb") as handle:
            handle.write(base64.b64decode(data))


def open_page(page, name, locale):
    if name == "maker":  # a made level's own page: its bar holds the most buttons
        page.go(BASE + "/learn")
        page.until(f"!!{T('learn-make-level')} && !{T('learn-make-level')}.disabled", 60)
        page.click(T("learn-make-level"))
        page.until(f"location.pathname.startsWith('/learn/make') && !!{T('maker-mat')}", 60)
    else:
        page.go(BASE + PAGES[name])
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.until(f"!!document.querySelector('[data-testid=\"page-guide-{CLIP_OF[name]}\"]')", 60)
    page.wait(0.6)


def bars(page, locale):
    word = {"en": "How to", "th": "วิธีใช้"}[locale]
    for name in PAGES:
        window(page, 1280, 800)
        open_page(page, name, locale)
        for width, height in WIDTHS.items():
            window(page, width, height)
            page.wait(0.4)
            seen = page.eval(f"{BAR}({json.dumps(CLIP_OF[name])})")
            where = f"{name}, {locale}, {width} px"
            check(f"{where}: the button is whole and in the window", seen["inside"] and seen["whole"] and seen["words"] == word, str(seen))
            check(f"{where}: it is over no other button, and the page is no wider", not seen["over"] and seen["page"], str(seen))
            if width >= 1024:
                check(f"{where}: it takes no new row of the bar", seen["row"] <= 1, str(seen["row"]))
            if width < 768 and name in ("mats", "robots"):
                tall = page.eval("document.querySelector('.studio-bar').getBoundingClientRect().height")
                check(f"{where}: the bar is two rows, the language button in the second", tall < 100, str(tall))
            if width in (390, 1280):
                shot(page, f"bar-{name}-{locale}-{width}")


def cards(page, locale):
    window(page, 1280, 800)
    for name, ids in {"robots": ["robots", "robots-model"], "mats": ["mats"]}.items():
        open_page(page, name, locale)
        for each in ids:
            state = page.eval(f"""(() => {{ const card = document.querySelector('[data-testid="page-guide-card-{each}"]');
              if (!card) return null; card.scrollIntoView({{ block: 'center' }}); const img = card.querySelector('img');
              return {{ picture: img.complete && img.naturalWidth === 400, words: card.textContent }}; }})()""")
            page.wait(0.3)
            check(f"{name}, {locale}: the empty page shows the clip “{each}” with its picture and length",
                  state and state["picture"] and re.search(r"\d:\d\d", state["words"]), str(state))
        shot(page, f"cards-{name}-{locale}")


def player(page, locale):
    motion(page, False)
    for each, name in {"blocks": "blocks", "robots": "robots", "robots-model": "robots", "mats": "mats", "learn": "learn", "level-maker": "maker"}.items():
        window(page, 1280, 800)
        open_page(page, name, locale)
        button = f"page-guide-card-{each}" if each == "robots-model" else f"page-guide-{each}"
        title = page.eval(f"{T(button)}.title || {T(button)}.querySelector('strong').textContent")
        page.eval(f"{T(button)}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
        page.wait(0.3)
        page.click(T(button))
        page.until(f"!!{T('lesson-clip')}", 10)
        heading = page.eval(f"{T('lesson-clip')}.closest('[role=dialog], dialog').textContent")
        named = re.sub(r" \(\d+:\d\d\)$", "", title)
        thai = bool(re.search(r"[฀-๿]", named))
        check(f"{each}, {locale}: the player opens under the clip's own name", named in heading and thai == (locale == "th"), f"{title!r}")
        if served(each, locale):
            video = f"{T('lesson-clip-video')}"
            page.until(f"{video} && {video}.readyState >= 2", 60)
            for _ in range(20):
                if page.eval(f"{video}.currentTime > 0.3 && {video}.duration > 0"):
                    break
                page.wait(0.5)
            seen = page.eval(f"({{ long: {video}.duration, now: {video}.currentTime, wide: {video}.videoWidth, error: {video}.error?.message ?? null }})")
            check(f"{each}, {locale}: the clip plays, as long as the list says",
                  abs(seen["long"] - SECONDS[each]) < 0.6 and seen["now"] > 0.3 and seen["wide"] == 1280 and not seen["error"], str(seen))
            shot(page, f"plays-{each}-{locale}")
        page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
        page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
        page.wait(0.4)
        check(f"{each}, {locale}: Escape puts it away, back on the button",
              page.eval(f"!{T('lesson-clip')} && document.activeElement?.dataset.testid === '{button}'"))
    if served("learn", locale):
        motion(page, True)
        open_page(page, "learn", locale)
        page.click(T("page-guide-learn"))
        page.until(f"{T('lesson-clip-video')} && {T('lesson-clip-video')}.readyState >= 2", 60)
        page.wait(1)
        check(f"learn, {locale}: a device that asks for less motion gets the clip still, until ▶ is pressed",
              page.eval(f"{T('lesson-clip-video')}.paused && {T('lesson-clip-video')}.currentTime === 0"))


def served(each, locale):
    """Whether this site has the clip: a build without the clips answers 404."""
    try:
        # A browser's name: Cloudflare refuses Python's own (403), and the clips would look missing.
        asked = urllib.request.Request(f"{BASE}/lessons/guide-{each}.{locale}.mp4", method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(asked, timeout=20) as answer:
            return answer.status == 200 and "video" in answer.headers.get("Content-Type", "")
    except OSError:
        return False

def one_language(chrome, port, locale):
    """Every check in one language, in a browser of its own."""
    profile = tempfile.mkdtemp(prefix=f"page-guides-{locale}-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--mute-audio",
                                "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.go(BASE + "/robots.txt")
        page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
        bars(page, locale)
        cards(page, locale)
        player(page, locale)
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9374"))
    # The two languages side by side: half the time.
    with ThreadPoolExecutor(2) as pool:
        for done in [pool.submit(one_language, chrome, port + n, locale) for n, locale in enumerate(("en", "th"))]:
            done.result()
    missing = [f"{each}.{locale}" for each in SECONDS for locale in ("en", "th") if not served(each, locale)]
    if missing:
        print("NOTE: this site has no clips for " + ", ".join(missing) + ": they were not played")
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
