#!/usr/bin/env python3
"""End-to-end check of sharing a Learn level someone made, by a link and a QR code (ADR 0042, amended
2026-12-29; src/lib/share/level-link.ts, src/components/learn/ShareLevelButton.tsx and
SharedLevelOffer.tsx), on the built site, in headless Chromium. One browser makes the level, and a
second one, with a profile of its own, opens the link as a phone does.

- the maker's bar and the map have Share, grey until the level is finished and solved by its maker;
  pressed then, it says what is still to do and leads there;
- solved in Try it, the level has a link and a code, the same from the maker and from the map; Copy
  link copies it; where the browser has the device's own share sheet, Send hands it the link and the
  level's name, says nothing when the sheet is put away, and says to copy when it is refused; where
  the browser has none, there is no Send; the Blocks page's Share has Send as well;
- in a browser that never saw the site the link shows the level's mat, name, maker and goal, and
  nothing is kept or run; one press on Play keeps it, solved, and plays it, to a pass;
- the same link again opens the same level and no second one; Not now keeps nothing; pasted into the
  page of a level being played, it asks, and Not now goes back to that level;
- a level whose own solution does not pass is said to be so before it is played;
- a link that is cut, of a newer MatPilot, that unpacks into something huge, that holds another file,
  or an unfinished level, is refused in words, and nothing is kept; words in a level are words, never
  HTML; a level with a long recording says that it is too big for a link, with Save beside it;
- in Thai and English, at 390 px and 1280 px, light and dark: nothing scrolls sideways, Play is seen
  without scrolling, and what there is to press is 44 px high;
- no page errors, no request to another origin, and no request that carries the level.

Usage: learn_share_level.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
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

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-share-level-")
T = dp.by_testid
LOCALE = "matpilot.locale.v1"
OWN = "matpilot.learn.own.v1"
PROGRESS = "matpilot.learn.progress.v1"
NAME = "Go green"
STORY_HTML = "<img src=x onerror=\"window.__ran = 1\">Bring it home."
results = []

# The device's own share sheet, played: what it was handed, and how it ends (window.__sheet).
SHEET = """(() => { window.__sent = []; window.__sheet = 'sent';
  Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true });
  Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: (data) => {
    window.__sent.push(data);
    return window.__sheet === 'sent' ? Promise.resolve() : Promise.reject(new DOMException('no', window.__sheet)); } }); })()"""
NO_SHEET = """(() => { for (const name of ['share', 'canShare']) {
  Object.defineProperty(Navigator.prototype, name, { configurable: true, value: undefined }); } })()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText ?? ''")


def there(page, testid):
    return page.eval(f"!!{T(testid)}")


def levels(page):
    return page.eval(f"JSON.parse(localStorage.getItem({json.dumps(OWN)}) || '{{\"levels\":[]}}').levels")


def size(page, width, height, dark=False):
    phone = width < 600
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": phone, "maxTouchPoints": 5 if phone else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "pointer", "value": "coarse" if phone else "fine"},
        {"name": "prefers-reduced-motion", "value": "reduce"}]})


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def fresh(page, locale="en"):
    """This browser with nothing kept but its language."""
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")


def visit(page, address):
    """A new visit to `address`, as from a message: never only another `#` of the page open now."""
    page.go(f"{BASE}/docs")
    page.go(address)


def close(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.until(f"!{T('share-dialog')}", timeout=10)


def on_every_page(page, script):
    page.send("Page.enable")
    return page.send("Page.addScriptToEvaluateOnNewDocument", {"source": script})["identifier"]


def program(distance):
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": distance}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}


def leave_program(page, level_id, distance):
    """The program this browser's player left in the level."""
    progress = {"levels": {level_id: {"passed": False, "stars": 0, "blocks": None, "program": program(distance)}}}
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")


def run_level(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=150)
    page.wait(1)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=150)
    page.wait(0.5)
    return page.eval(f"{T('learn-result')}.dataset.result")


def link_of(page, button):
    page.click(T(button))
    page.until(f"!!{T('share-link')} || !!{T('share-refused')}", timeout=30)
    page.wait(0.3)
    return page.eval(f"{T('share-link')}?.value ?? null")


def pack(page, value):
    """A link's part for any text, packed as MatPilot packs one (without its words table)."""
    return page.eval(f"""(async () => {{
      const stream = new Blob([{json.dumps(value)}]).stream().pipeThrough(new CompressionStream('deflate'));
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return '1.' + btoa(binary).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '') + '.z';
    }})()""")


def level_file(level, **more):
    return json.dumps({"format": "matpilot-level", "version": 1, "level": {**level, **more}})


def maker_shares(page):
    """Makes a level as a child does, solves it, and shares it. Gives its link and the level."""
    no_sheet = on_every_page(page, NO_SHEET)
    size(page, 1280, 800)
    fresh(page)
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-make-level')} && !{T('learn-make-level')}.disabled")
    page.click(T("learn-make-level"))
    page.until(f"location.pathname.startsWith('/learn/make') && !!{T('maker-share')}")
    page.wait(1)
    level_id = page.eval("new URLSearchParams(location.search).get('level')")
    off = page.eval(f"{T('maker-share')}.getAttribute('aria-disabled')")
    check("Share is in a new level's bar, grey, and says why",
          off == "true" and "Finish this level first" in page.eval(f"{T('maker-share')}.title"), off)
    page.click(T("maker-share"))
    page.until(f"!!{T('share-not-yet')}")
    check("pressed, it lists what is still to do", "Add at least one goal" in text(page, "share-not-yet"), text(page, "share-not-yet"))
    shot(page, "maker-not-finished")
    close(page)
    # A zone to stop in, named, and the level's name, its maker's and its words.
    page.click(T("maker-add-zone"))
    page.wait(0.5)
    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.click(T("maker-tab-words"))
    page.set_value("maker-title", NAME)
    page.set_value("maker-story", STORY_HTML, kind="HTMLTextAreaElement")
    page.set_value("maker-made-by", "Ploy")
    page.wait(0.8)
    check("finished and not solved, it is still grey, and says so",
          page.eval(f"{T('maker-share')}.getAttribute('aria-disabled')") == "true"
          and "Pass your own level first" in page.eval(f"{T('maker-share')}.title"), page.eval(f"{T('maker-share')}.title"))
    level = levels(page)[0]
    zone = level["scene"]["zones"][0]
    # The zone lies up the mat from the robot: set the start level with it.
    distance = zone["xMm"] + zone["widthMm"] / 2 - level["start"]["xMm"]
    level["start"]["yMm"] = zone["yMm"] + zone["heightMm"] / 2
    page.eval(f"localStorage.setItem({json.dumps(OWN)}, {json.dumps(json.dumps({'levels': [level]}))})")
    leave_program(page, level_id, distance)
    visit(page, f"{BASE}/learn/make?level={level_id}")
    page.until(f"!!{T('maker-share')}")
    page.wait(1)
    page.click(T("maker-share"))
    page.until(f"!!{T('share-try')}")
    shot(page, "maker-not-solved")
    page.click(T("share-try"))
    page.until(f"location.pathname.startsWith('/learn/play') && !!{T('learn-try-note')}", timeout=60)
    check("its button goes to Try it", page.eval("new URLSearchParams(location.search).get('try')") == "1")
    check("the maker passes the level", run_level(page) == "pass", text(page, "learn-result"))
    page.wait(1)
    page.click(T("learn-map-link"))
    page.until(f"location.pathname.startsWith('/learn/make') && !!{T('maker-share')}")
    page.wait(1)
    check("solved, Share is on", page.eval(f"{T('maker-share')}.getAttribute('aria-disabled')") == "false")
    save, share = page.rect(T("maker-save")), page.rect(T("maker-share"))
    check("beside Save", abs(save[1] - share[1]) < 2 and 0 < share[0] - save[0] - save[2] < 20, repr([save, share]))
    shot(page, "maker-bar-1280")
    link = link_of(page, "maker-share")
    check("the link opens this site's page of made levels, and holds the level after its #",
          link and link.startswith(f"{BASE}/learn/play#level=1.") and link.endswith(".z") and len(link) < 700, repr(link))
    said = text(page, "share-dialog")
    check("the dialog names the level, and says whose name goes along", NAME in said and "The name Ploy goes with it" in said, said)
    check("it has a code", there(page, "share-qr"))
    look = text(page, "share-look") or ""
    check("it says to look first, and how this link starts", "Look before you open" in look and look.strip().endswith(f"{BASE}/")
          and link.startswith(f"{BASE}/"), repr(look))
    check("without a share sheet there is no Send", not there(page, "share-send"))
    page.click(T("share-copy"))
    page.wait(0.3)
    check("Copy link copies exactly the link", page.eval("navigator.clipboard.readText()") == link and "Copied" in text(page, "share-said"))
    shot(page, "share-1280")
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": no_sheet})

    on_every_page(page, SHEET)
    size(page, 390, 844)
    visit(page, f"{BASE}/learn")
    page.until(f"!!{T('learn-own-share-' + level_id)}")
    page.wait(1)
    page.eval(f"{T('learn-own-share-' + level_id)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    shot(page, "map-390")
    check("on the map it gives the same link", link_of(page, f"learn-own-share-{level_id}") == link)
    order = page.eval(f"[...{T('share-dialog')}.querySelectorAll('.share-ways button')].map((b) => [b.dataset.testid, b.classList.contains('button-primary')])")
    check("on a phone Send comes first", order == [["share-send", True], ["share-copy", False]], repr(order))
    shot(page, "share-390")
    page.click(T("share-send"))
    page.wait(0.3)
    sent = page.eval("window.__sent")
    check("Send hands the sheet the link and the level's name, and no more", sent == [{"title": NAME, "url": link}], repr(sent))
    for how, words in (("AbortError", ""), ("NotAllowedError", "copy the link")):
        page.eval(f"window.__sheet = {json.dumps(how)}")
        page.click(T("share-send"))
        page.wait(0.3)
        said = text(page, "share-said").strip()
        check(f"{how}: {'it says to copy the link' if words else 'it says nothing'}", words in said and bool(said) == bool(words), said)
    close(page)
    # A program's Share has it too.
    size(page, 1280, 800)
    visit(page, f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready' && !{T('share')}.disabled", timeout=90)
    program_link = link_of(page, "share")
    order = page.eval(f"[...{T('share-dialog')}.querySelectorAll('.share-ways button')].map((b) => b.dataset.testid)")
    check("a program can be sent the same way; with a mouse, Copy link comes first", order == ["share-copy", "share-send"], repr(order))
    page.click(T("share-send"))
    page.wait(0.3)
    check("and the sheet gets the program's link", page.eval("window.__sent.at(-1).url") == program_link)
    close(page)

    # The bar keeps to one row on a computer and a tablet on its side, in both languages; the
    # dialog fits a phone in Thai, in the dark.
    for locale in ("en", "th"):
        page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
        size(page, 1280, 800)
        visit(page, f"{BASE}/learn/make?level={level_id}")
        page.until(f"!!{T('maker-share')}")
        page.wait(1)
        for width in (1440, 1280, 1180, 1024):
            size(page, width, 800)
            page.wait(0.4)
            # One row is 47 px high, two are 83 (measured 2026-12-29).
            high = page.eval("document.querySelector('.maker-bar').getBoundingClientRect().height")
            check(f"{locale}, {width} px: Share gives the maker's bar no second row", 0 < high < 60, repr(high))
            name = page.eval(f"{T('maker-share')}.innerText.trim() || {T('maker-share')}.textContent.trim()")
            check(f"{locale}, {width} px: and has its name", name == ("Share" if locale == "en" else "แชร์"), name)
            shot(page, f"bar-{locale}-{width}")
    size(page, 390, 844, dark=True)
    visit(page, f"{BASE}/learn/make?level={level_id}")
    page.until(f"!!{T('maker-share')}")
    page.wait(1)
    shot(page, "maker-th-390-dark")
    check("the same link in Thai", link_of(page, "maker-share") == link)
    check("the dialog fits a phone", page.eval(f"(() => {{ const box = {T('share-dialog')}.getBoundingClientRect(); return box.x >= 0 && box.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }})()"))
    shot(page, "share-th-390-dark")
    close(page)
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, 'en')")
    size(page, 1280, 800)

    # A recording of two minutes, both sticks moving all the time: no link holds it.
    long = dict(levels(page)[0], id="own-toolong1", title="Long drive", blocks=["forever", "controller-drive"], solution=None, provedFor=None,
                controller=[{"atMs": 100 * k, "left": [0, (k * 7919) % 201 - 100], "right": [(k * 104729) % 201 - 100, 0], "words": "Drive"} for k in range(1200)],
                kind="guide", steps=[{"text": "Drive it", "link": None}])
    page.eval(f"""(() => {{ const kept = JSON.parse(localStorage.getItem({json.dumps(OWN)}));
      kept.levels.push({json.dumps(long)}); localStorage.setItem({json.dumps(OWN)}, JSON.stringify(kept)); }})()""")
    visit(page, f"{BASE}/learn/make?level=own-toolong1")
    page.until(f"!!{T('maker-share')}")
    page.wait(1)
    check("a level too big for a link says so", link_of(page, "maker-share") is None and "too big for a link" in text(page, "share-refused"),
          text(page, "share-dialog"))
    page.click(T("share-save"))
    page.wait(0.5)
    check("and is one press from Save", there(page, "file-save-dialog") and not there(page, "share-dialog"))
    return link, next(each for each in levels(page) if each["id"] == level_id)


def friend_plays(page, link, level):
    """The first thing this browser ever opens on the site is the link."""
    size(page, 390, 844)
    page.go(link)
    page.until(f"!!{T('shared-level')}", timeout=60)
    page.wait(0.5)
    said = text(page, "shared-level")
    check("a fresh browser shows the level's name, its maker and its goal", all(each in said for each in (NAME, "Made by Ploy", "Green area")), said)
    check("and its mat", page.eval(f"!!{T('shared-level')}.querySelector('svg')"))
    check("nothing is kept before Play is pressed", levels(page) == [], repr(levels(page)))
    shot(page, "offer-390-first")
    page.click(T("shared-level-play"))
    page.until(f"new URLSearchParams(location.search).has('level') && !!{T('learn-goal')}", timeout=120)
    page.wait(1)
    kept = levels(page)
    check("one press keeps it, solved by its maker, and plays it",
          len(kept) == 1 and kept[0]["title"] == NAME and kept[0]["provedFor"] and kept[0]["solution"] and not there(page, "learn-unproved"), repr(kept)[:300])
    check("the level is gone from the address", page.eval("location.hash") == "", page.eval("location.href"))
    check("it is not said to be tried by its maker", not there(page, "learn-try-note"))
    check("words in a level are words, never HTML", page.eval("window.__ran === undefined") and
          page.eval("document.body.innerText.includes('<img src=x')"))
    check("the friend starts without the maker's solution",
          page.eval("document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas .blocklyDraggable').length") == 1)
    shot(page, "playing-390")
    kept_id = kept[0]["id"]
    zone = level["scene"]["zones"][0]
    leave_program(page, kept_id, zone["xMm"] + zone["widthMm"] / 2 - level["start"]["xMm"])
    visit(page, f"{BASE}/learn/play?level={kept_id}")
    check("the friend passes it", run_level(page) == "pass", text(page, "learn-result"))
    shot(page, "passed-390")
    # The same link again: the level that is here, with its stars.
    visit(page, link)
    page.until(f"!!{T('shared-level')}", timeout=30)
    page.click(T("shared-level-play"))
    page.until(f"new URLSearchParams(location.search).get('level') === {json.dumps(kept_id)}", timeout=120)
    check("the same link again opens the same level, and no second one", len(levels(page)) == 1)
    # Pasted into the page of a level that is open.
    page.until(f"!!{T('learn-goal')}", timeout=60)
    page.eval(f"location.hash = {json.dumps(link.split('#')[1])}")
    page.until(f"!!{T('shared-level')}", timeout=30)
    page.click(T("shared-level-dismiss"))
    page.until(f"!!{T('learn-goal')} && !{T('shared-level')}", timeout=60)
    check("pasted while a level is open, it asks, and Not now goes back to that level",
          page.eval("location.search") == f"?level={kept_id}" and page.eval("location.hash") == "")
    fresh(page)
    visit(page, link)
    page.until(f"!!{T('shared-level')}", timeout=30)
    page.click(T("shared-level-dismiss"))
    page.until("location.pathname === '/learn'", timeout=30)
    check("Not now, with nothing here, goes to the levels and keeps nothing", levels(page) == [] and page.eval("location.hash") == "")


def not_ours(page, link, level):
    """Links somebody made by hand, or damaged on the way."""
    size(page, 390, 844)
    part = link.split("#level=")[1]
    fresh(page)
    guess = {**level, "solution": program(10), "provedFor": None}
    visit(page, f"{BASE}/learn/play#level={pack(page, level_file(guess))}")
    page.until(f"!!{T('shared-level')}", timeout=30)
    page.click(T("shared-level-play"))
    page.until(f"!!{T('shared-level-unproved')}", timeout=120)
    check("a level whose solution does not pass here is said to be so before it is played",
          "did not pass" in text(page, "shared-level-unproved") and not levels(page)[0]["provedFor"], text(page, "shared-level-unproved"))
    shot(page, "unproved-390")
    page.click(T("shared-level-play"))
    page.until(f"!!{T('learn-unproved')}", timeout=60)
    check("and is played as not solved yet", "has not solved this level yet" in text(page, "learn-unproved"))
    cases = [
        ("a link that was cut", part[:120], "part of it is missing"),
        ("a link from a newer MatPilot", "2.AAAA.z", "newer MatPilot"),
        ("a link longer than any of ours", f"1.{'A' * 5000}.z", "more than a MatPilot level can"),
        ("a link that unpacks into something huge", pack(page, " " * 2_400_000), "more than a MatPilot level can"),
        ("a link that holds another file", pack(page, json.dumps({"format": "matpilot-blocks", "level": {}})), "part of it is missing"),
        ("a step that leads to another site", pack(page, level_file(level, kind="guide", steps=[{"text": "x", "link": "https://example.com"}])), "part of it is missing"),
        ("a level that is not finished", pack(page, level_file(level, goals=[])), "is not finished"),
    ]
    fresh(page)
    for name, bad, words in cases:
        visit(page, f"{BASE}/learn/play#level={bad}")
        page.until(f"!!{T('share-problem')}", timeout=30)
        said = text(page, "share-problem")
        check(f"{name} is refused in words, and nothing is kept",
              words in said and levels(page) == [] and page.eval("location.hash") == "" and not there(page, "shared-level"), said)
    shot(page, "refused-390")
    page.click(T("share-to-levels"))
    page.until("location.pathname === '/learn'", timeout=30)


def looks(page, link):
    """In both languages, both themes and both widths; the pictures are for a person to look at."""
    for locale, words in (("en", "A level for you"), ("th", "มีด่านมาให้คุณเล่น")):
        for width, height in ((1280, 720), (390, 664)):
            for dark in (False, True):
                name = f"{locale}-{width}-{'dark' if dark else 'light'}"
                size(page, width, height, dark)
                fresh(page, locale)
                visit(page, link)
                page.until(f"!!{T('shared-level')}", timeout=30)
                page.wait(0.7)
                shot(page, f"offer-{name}")
                check(f"{name}: in the language shown", words in text(page, "shared-level"), text(page, "shared-level"))
                check(f"{name}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth"))
                play, not_now = page.rect(T("shared-level-play")), page.rect(T("shared-level-dismiss"))
                check(f"{name}: Play is seen without scrolling, and both answers are 44 px high",
                      play[1] >= 0 and play[1] + play[3] <= height and min(play[3], not_now[3]) >= 44, repr([play, not_now]))


def start(chrome, port, profile):
    return subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                             "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                             "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", dp.stay_here(BASE), "about:blank"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9367"))
    pages, link, level = [], None, None
    for who in ("the maker's", "the friend's"):
        profile = tempfile.mkdtemp(prefix="matpilot-share-level-profile-")
        browser = start(chrome, port, profile)
        try:
            page = dp.open_page(port)
            page.send("Browser.grantPermissions", {"origin": BASE, "permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"]})
            if who == "the maker's":
                link, level = maker_shares(page)
            else:
                friend_plays(page, link, level)
                not_ours(page, link, level)
                looks(page, link)
            errors = page.errors()
            check(f"{who} page has no errors", not errors, "; ".join(errors[:5]))
            pages.append(page)
        finally:
            dp.stop_browser(browser)
            shutil.rmtree(profile, ignore_errors=True)
    requests = [event["params"]["request"] for page in pages for event in page.events
                if event.get("method") == "Network.requestWillBeSent"]
    others = sorted({r["url"] for r in requests if not r["url"].startswith((BASE, "blob:", "data:", "about:"))})
    check("no request to another origin", requests and not others, repr(others))
    packed = link.split("#level=")[1][:60]
    carries = [r["url"][:120] for r in requests if packed in r["url"] or packed in json.dumps(r.get("postData", "")) or packed in json.dumps(r.get("headers", {}))]
    check("no request carries the level", carries == [], repr(carries))
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    for name in failed:
        print("  FAILED:", name)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
