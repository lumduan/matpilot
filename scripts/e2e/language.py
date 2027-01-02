#!/usr/bin/env python3
"""End-to-end check of the site's language (ADR 0029), in headless Chromium:

- a device that keeps UTC gets English, and one that keeps Thailand's time gets Thai, by itself:
  the top bar, the home page's own words, the Learn map with its units' and levels' names, and a
  level's buttons and own words (title, goal, hints), the names written on its mat, and what a
  run's check says; `<html lang>` follows;
- the language button at the right end of the top bar changes it, and the choice is kept after a
  reload, over the device's time;
- at a phone's width the button is in the top bar and nothing scrolls sideways;
- the blocks start in English on a Thai page, and its "แปลเป็นไทย" button beside them shows them
  in Thai and back (2026-12-14), with a level's hint quoting the blocks as they are shown; an
  English page has no such button;
- a Thai visitor's first view (U7 of the 2026-12-14 review, src/lib/i18n/first-paint.ts): with
  the CPU slowed 4x, the home page, the Learn map, a level and a Docs page show no English words
  before the Thai ones (or before the 3 s limit, on a machine too busy to start the page by then),
  and the time to Thai is printed; an English visitor's words are never hidden; with JavaScript
  off nothing is hidden;
- no errors on the page (a mismatch between the built page and the first render would be one).

Usage: language.py http://127.0.0.1:3399   (CHROME names the browser)
       language.py http://127.0.0.1:3399 --first-view   (only the first view, 3 times each)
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
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def THAI(value):
    """True when a text has a Thai letter in it."""
    return any("\u0e00" <= ch <= "\u0e7f" for ch in value or "")


def text(page, js):
    return page.eval(f"(() => {{ const e = {js}; return e ? e.textContent.trim() : null; }})()")


# Notes every text written on a canvas: the names on a level's mat are part of its picture.
WRITTEN = """(() => {
  const plain = CanvasRenderingContext2D.prototype.fillText;
  window.__mpWritten = [];
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    window.__mpWritten.push(String(text));
    return plain.call(this, text, ...rest);
  };
})();"""

# The words a Thai visitor sees first (src/lib/i18n/first-paint.ts): the head script's attribute,
# and on each page a heading, by the selector the checks below use.
WAIT = "data-words-wait"
# After this long a page that has not started shows its words (WORDS_WAIT_MS); one that has, later.
LIMIT_MS = 3000
FIRST_VIEW = [
    ("/", ".home-hero h1"),
    ("/learn", ".learn-intro h2"),
    ("/learn/moves-1", "#learn-title"),
    ("/docs/get-started", ".docs-main h1"),
]
# Each frame drawn from the start in which the heading's words, or their hiding, changed: the time,
# whether the words are hidden, and the heading's words.
SAMPLER = """(() => {
  const frames = [];
  window.__mpFirstView = frames;
  let last = null;
  const look = () => {
    const heading = document.querySelector(%s);
    const hidden = document.documentElement.hasAttribute(%s);
    const words = heading ? heading.textContent.trim() : null;
    const key = String(hidden) + '|' + words;
    if (key !== last) { frames.push([performance.now(), hidden, words]); last = key; }
    if (performance.now() < 30000) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})();"""


def first_view(page, path, selector, time_zone="Asia/Bangkok", slower=4):
    """Opens `path` afresh with the CPU slowed `slower` times. Returns, in ms from the start, when
    its heading was first drawn in Thai (None if never); how long its English words showed before
    that, in all and before the head script's limit (LIMIT_MS); whether the words were ever hidden;
    and the words its heading ended with."""
    page.send("Emulation.setTimezoneOverride", {"timezoneId": time_zone})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.send("Network.setCacheDisabled", {"cacheDisabled": True})
    script = page.send("Page.addScriptToEvaluateOnNewDocument",
                       {"source": SAMPLER % (json.dumps(selector), json.dumps(WAIT))})["identifier"]
    page.send("Emulation.setCPUThrottlingRate", {"rate": slower})
    thai = "/[\\u0e00-\\u0e7f]/.test(l[2])" if time_zone == "Asia/Bangkok" else "true"
    try:
        page.send("Page.navigate", {"url": f"{BASE}{path}"})
        page.until("(() => { const f = window.__mpFirstView || []; const l = f[f.length - 1];"
                   f" return document.readyState === 'complete' && !!l && !l[1] && l[2] !== null && {thai}; }})()",
                   timeout=60)
        page.wait(0.5)
        frames = page.eval("window.__mpFirstView")
    finally:
        page.send("Emulation.setCPUThrottlingRate", {"rate": 1})
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": script})
        page.send("Network.setCacheDisabled", {"cacheDisabled": False})
    thai_at = next((t for t, hidden, words in frames if not hidden and THAI(words)), None)
    english = early = 0.0
    ends = [frame[0] for frame in frames[1:]] + [thai_at if thai_at is not None else frames[-1][0]]
    for (t, hidden, words), end in zip(frames, ends):
        if thai_at is not None and t >= thai_at:
            break
        if not hidden and words and not THAI(words):
            english += end - t
            early += max(0.0, min(end, LIMIT_MS) - t)
    return thai_at, english, early, any(hidden for _, hidden, _ in frames), frames[-1][2]


def first_view_checks(page, runs=1):
    """A Thai visitor's first view (U7): no English words before the Thai, on a 4x slower CPU. A
    page that has not started by the head script's limit shows its English then, by design: that
    is counted and printed, not failed, as it depends on how busy the machine is."""
    for path, selector in FIRST_VIEW:
        seen = [first_view(page, path, selector) for _ in range(runs)]
        thai = sorted(t for t, *_ in seen if t is not None)
        english = max(e for _, e, *_ in seen)
        early = max(e for _, _, e, *_ in seen)
        late = sum(1 for t in thai if t > LIMIT_MS)
        timing = ", ".join(f"{t / 1000:.2f} s" for t in thai)
        limit = f"{LIMIT_MS / 1000:.0f} s limit"
        print(f"     {path}: Thai drawn at {timing} (CPU 4x slower); English shown for up to {english / 1000:.2f} s"
              + (f"; {late} of {runs} started after the {limit}" if late else ""), flush=True)
        check(f"first view {path}, CPU 4x slower: Thai, and no English words before it or the {limit}",
              len(thai) == runs and early == 0, f"Thai at {timing}; English for {early:.0f} ms before the limit")
    _, _, _, hidden, words = first_view(page, "/learn", ".learn-intro h2", time_zone="UTC")
    check("first view, an English visitor: the words are never hidden", not hidden and words and not THAI(words),
          f"hidden {hidden}, heading {words}")
    page.send("Emulation.setTimezoneOverride", {"timezoneId": "Asia/Bangkok"})
    page.send("Emulation.setScriptExecutionDisabled", {"value": True})
    try:
        page.go(f"{BASE}/learn")
        fill = page.eval("getComputedStyle(document.querySelector('.learn-intro h2')).webkitTextFillColor")
        check("first view without JavaScript: nothing is hidden",
              not page.eval(f"document.documentElement.hasAttribute('{WAIT}')") and fill != "rgba(0, 0, 0, 0)", fill)
    finally:
        page.send("Emulation.setScriptExecutionDisabled", {"value": False})


# Where the button is in the bar, what it lies over there, and whether the page scrolls sideways.
CORNER = """(() => {
  const bar = document.querySelector('.studio-bar').getBoundingClientRect();
  const button = document.querySelector('[data-testid=language-button]');
  const r = button.getBoundingClientRect();
  const over = [...document.querySelectorAll('.studio-bar button, .studio-bar a, .studio-bar summary, .studio-bar .status-pill')]
    .filter((other) => other !== button && !button.parentElement.contains(other) && other.checkVisibility())
    .filter((other) => {
      const o = other.getBoundingClientRect();
      return o.width > 1 && o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top;
    })
    .map((other) => other.textContent.trim() || other.dataset.testid);
  return { top: Math.round(r.top - bar.top), right: Math.round(innerWidth - r.right), rows: Math.round(bar.height), over,
           wide: document.documentElement.scrollWidth > innerWidth + 1 };
})()"""


def visit(page, path, time_zone, clear=False):
    page.send("Emulation.setTimezoneOverride", {"timezoneId": time_zone})
    page.go(f"{BASE}{path}")
    if clear:
        page.eval("localStorage.clear()")
        page.go(f"{BASE}{path}")
    page.until(f"!!{T('language-button')}")
    page.wait(0.8)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9370"))
    profile = tempfile.mkdtemp(prefix="matpilot-language-profile-")
    # SwiftShader, as the other scripts: without it this Chromium has no WebGL, and the Learn level's
    # 3D view never gets ready.
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--lang=en-US", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        if "--first-view" in sys.argv:
            first_view_checks(page, runs=3)
            return

        # --- English by itself, on a device that keeps UTC -------------------------------------
        visit(page, "/", "UTC", clear=True)
        check("UTC: the home page is in English", text(page, "document.querySelector('.home-hero h1')") ==
              "Build a robot, code it, watch it go")
        check("UTC: <html lang> is en, and the button says EN",
              page.eval("document.documentElement.lang") == "en" and text(page, T("language-button")) == "EN")
        check("UTC: no note that parts are still in English", not page.eval(f"!!{T('language-note')}"))
        visit(page, "/blocks", "UTC")
        page.until("!!document.querySelector('.blocklyToolboxCategory')", timeout=120)
        check("UTC /blocks: no button to translate the blocks", not page.eval(f"!!{T('block-words')}"))

        # --- Thai by itself, on a device that keeps Thailand's time ----------------------------
        visit(page, "/", "Asia/Bangkok", clear=True)
        check("Bangkok: the home page is in Thai",
              text(page, "document.querySelector('.home-hero h1')") == "สร้างหุ่น เขียนโค้ด แล้วดูมันวิ่ง",
              text(page, "document.querySelector('.home-hero h1')"))
        check("Bangkok: <html lang> is th, and the button says TH",
              page.eval("document.documentElement.lang") == "th" and text(page, T("language-button")) == "TH")
        check("each language has its flag, on the button and in the list",
              page.eval("document.querySelectorAll('.language-button .language-flag').length") == 1
              and page.eval("[...document.querySelectorAll('.language-option')]"
                            ".every((each) => each.querySelector('.language-flag') && each.textContent.trim())"))
        check("Bangkok: the top bar's Learn link is เรียน", text(page, T("nav-learn")) == "เรียน", text(page, T("nav-learn")))
        check("Bangkok: a note says parts are still in English", page.eval(f"!!{T('language-note')}"))
        visit(page, "/learn", "Asia/Bangkok")
        check("Bangkok: the Learn map's title and unit 1 are in Thai",
              text(page, "document.querySelector('.learn-intro h2')") == "เรียนเขียนโปรแกรมหุ่นยนต์ ทีละด่าน"
              and "ขยับครั้งแรก" in (text(page, "document.querySelector('#unit-moves')") or ""),
              text(page, "document.querySelector('#unit-moves')"))
        check("Bangkok: the map's level titles are in Thai",
              THAI(text(page, "document.querySelector('[data-testid=learn-bubble-moves-1] .learn-bubble-title')")),
              text(page, "document.querySelector('[data-testid=learn-bubble-moves-1] .learn-bubble-title')"))
        check("Bangkok: the map counts in Thai", "จาก" in (text(page, T("learn-count")) or ""), text(page, T("learn-count")))
        # The names on the mat are the ones the goal says (ADR 0029, proposed 2026-12-29).
        writes = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WRITTEN})["identifier"]
        for zone, house, other in (("Etc/UTC", "Green house", "บ้านสีเขียว"),
                                   ("Asia/Bangkok", "บ้านสีเขียว", "Green house")):
            visit(page, "/learn/moves-1", zone)
            page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && window.__mpWritten.length > 0", timeout=120)
            page.wait(0.5)
            written = page.eval("window.__mpWritten")
            check(f"{zone}: the mat says “{house}”, as the goal does", house in written and other not in written,
                  str(written)[:200])
            check(f"{zone}: the mat's picture is made once", written.count(house) == 1, str(written)[:200])
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": writes})
        page.until(f"!!{T('learn-run')}", timeout=120)
        page.wait(0.5)
        check("Bangkok: a level's buttons are in Thai",
              text(page, T("learn-camera-whole")) == "ทั้งสนาม" and text(page, T("learn-map-link")) == "ด่านทั้งหมด"
              and "เป้าหมาย" in (text(page, T("learn-goal")) or ""),
              f"{text(page, T('learn-camera-whole'))} / {text(page, T('learn-map-link'))}")
        page.click(T("learn-hint-button"))
        page.wait(0.4)
        title = text(page, "document.getElementById('learn-title')") or ""
        goal = text(page, T("learn-goal")) or ""
        hint = text(page, T("learn-hint")) or ""
        check("Bangkok: the level's own words are in Thai (ADR 0029 step 2): its title, goal and hint",
              all(THAI(x) for x in (title, goal.replace("เป้าหมาย", ""), hint.replace("คำใบ้", ""))),
              f"{title} / {goal} / {hint}")
        named = page.eval(f"{T('learn-hint-button')}.getAttribute('aria-label')") or ""
        check("Bangkok: the hint button counts in Thai", "จาก" in named, named)
        # The level's own program does not reach the house: what the check says is in Thai (step 2b).
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
        page.click(T("learn-run"))
        page.until(f"!!{T('learn-result')}", timeout=180)
        page.wait(0.5)
        result = text(page, T("learn-result")) or ""
        check("Bangkok: after a run, what the check says is in Thai, naming the mat's house in Thai",
              "ลองอีกครั้ง" in result and "หุ่นหยุดห่างจากบ้านสีเขียว" in result, result[:160])
        # The ruler and Step by step say their words in Thai too (step 2c).
        page.click(T("learn-ruler"))
        page.wait(0.4)
        ruler = text(page, T("learn-measure")) or ""
        check("Bangkok: the ruler explains itself in Thai", "แตะจุดหนึ่งบนสนาม" in ruler, ruler[:120])
        page.click(T("learn-ruler"))
        page.click(T("learn-step-by-step"))
        page.until(f"!!{T('learn-step-count')}", timeout=120)
        page.wait(0.4)
        count = text(page, T("learn-step-count")) or ""
        check("Bangkok: Step by step counts in Thai", count.startswith("ขั้นที่ 1 จาก"), count)
        page.click(T("learn-step-done"))
        page.wait(0.4)

        # --- The blocks start in English; the button beside them translates them (2026-12-14) ---
        blocks_js = ("[...document.querySelectorAll('.blocks-tab[data-active=\"true\"] .blocklyBlockCanvas .blocklyText,"
                     " .learn-blocks .blocklyBlockCanvas .blocklyText')].map((e) => e.textContent).join(' ')")
        visit(page, "/blocks", "Asia/Bangkok")
        page.until("!!document.querySelector('.blocklyToolboxCategory')", timeout=120)
        page.wait(1.0)
        check("Bangkok /blocks: the blocks start in English, with a แปลเป็นไทย button beside them",
              not THAI(page.eval(blocks_js)) and text(page, T("block-words")) == "แปลเป็นไทย",
              f"{page.eval(blocks_js)[:80]} / {text(page, T('block-words'))}")
        page.click(T("block-words"))
        page.wait(1.2)
        check("Bangkok /blocks: the button shows the blocks in Thai, and then offers English back",
              THAI(page.eval(blocks_js)) and text(page, T("block-words")) == "กลับเป็นภาษาอังกฤษ",
              f"{page.eval(blocks_js)[:80]} / {text(page, T('block-words'))}")
        visit(page, "/learn/moves-3", "Asia/Bangkok")
        page.until(f"!!{T('learn-run')}", timeout=120)
        for _ in range(3):
            page.click(T("learn-hint-button"))
            page.wait(0.3)
        hints = page.eval("document.body.innerText")
        check("Bangkok, Thai blocks: a level's hint quotes the Thai block", "“เลี้ยว ซ้าย 45°”" in hints)
        page.click(T("block-words"))
        page.wait(1.2)
        hints = page.eval("document.body.innerText")
        check("Bangkok, English blocks: the same hint quotes the English block, and the blocks are English",
              "“turn left 45°”" in hints and "“เลี้ยว ซ้าย 45°”" not in hints and not THAI(page.eval(blocks_js)))

        # --- The button wins, and is kept ------------------------------------------------------
        page.click(T("language-button"))
        page.wait(0.3)
        page.click(T("language-en"))
        page.wait(0.6)
        check("the button turns a Thai device's page to English",
              text(page, T("learn-camera-whole")) == "Whole mat" and page.eval("document.documentElement.lang") == "en")
        visit(page, "/", "Asia/Bangkok")
        check("the choice is kept after a reload, over Thailand's time",
              text(page, "document.querySelector('.home-hero h1')") == "Build a robot, code it, watch it go")
        visit(page, "/", "UTC")
        page.click(T("language-button"))
        page.wait(0.3)
        page.click(T("language-th"))
        page.wait(0.6)
        visit(page, "/learn", "UTC")
        check("choosing Thai on a UTC device is kept too",
              text(page, "document.querySelector('.learn-intro h2')") == "เรียนเขียนโปรแกรมหุ่นยนต์ ทีละด่าน")

        # --- A Thai visitor's first view, on a slow laptop (U7) ---------------------------------
        first_view_checks(page)

        # --- A computer: always in the top right corner -----------------------------------------
        for zone in ("UTC", "Asia/Bangkok"):
            for path in ("/", "/docs", "/learn", "/learn/moves-1", "/learn/make", "/blocks", "/robot", "/mats"):
                visit(page, path, zone, clear=True)
                for width in (800, 1024, 1280, 1600, 1920):
                    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": 900, "deviceScaleFactor": 1, "mobile": False})
                    page.wait(0.15)
                    at = page.eval(CORNER)
                    check(f"{path} {zone} {width}: the button keeps the top right corner, clear of the others",
                          at and at["top"] <= 12 and at["right"] <= 30 and not at["over"] and not at["wide"], repr(at))
        page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})

        # --- A phone ----------------------------------------------------------------------------
        page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
        for path in ("/", "/learn", "/learn/moves-1", "/blocks"):
            visit(page, path, "Asia/Bangkok")
            box = page.rect(T("language-button"))
            bar = page.rect("document.querySelector('.studio-bar')")
            wide = page.eval("document.documentElement.scrollWidth > innerWidth + 1")
            check(f"phone {path}: the button is in the top bar, and nothing scrolls sideways",
                  box and bar and box[1] >= bar[1] - 1 and box[1] + box[3] <= bar[1] + bar[3] + 1
                  and box[0] + box[2] <= 390 and not wide, f"button {box}, bar {bar}, wide {wide}")
        page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})
        visit(page, "/", "UTC")
        page.eval("localStorage.clear()")
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
