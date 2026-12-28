#!/usr/bin/env python3
"""End-to-end check of Read to me (ADR 0043; src/components/ReadAloud.tsx, src/lib/speech/), on the
built site, in headless Chromium with a made speech engine (fake_speech.js) in the browser's place:

- a Learn level's goal, each open hint and what the run's check says have a loudspeaker, at least
  44 px each way; nothing is read until one is pressed, and then inside the press itself;
- a second press stops it; so do Run, another text's button, the language, the blocks' language, the
  hidden tab and leaving the level; the text beside the button never moves;
- **the remote voices are never used**, though they come first and are the default: in English, in
  Thai, and for the English words a Thai text quotes;
- with no voice of the language on the device, or a browser that does not say where its voices are
  (Chromium on Android), or no speech, the button is there, greyed, and says why when pressed; no
  word is read;
- the keyboard works it, and a screen reader is told its name and whether it is pressed;
- at 360 px, light and dark, English and Thai: nothing scrolls sideways, and the note is in view;
- no page errors, and no request to another origin.

What it cannot tell: how a real voice sounds, and what a real phone does. Listen on one.

Usage: learn_read_aloud.py http://127.0.0.1:3354   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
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

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3354"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-read-aloud-")
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
GOAL, HINT, RESULT = T("read-goal"), T("read-hint-1"), T("read-result")
ENGLISH, THAI = "Samantha", "Kanya"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, dark=False, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 2 if mobile else 1, "mobile": mobile})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce"}]})


def program(mm):
    """Under "when the program starts": move forward `mm`."""
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}


def open_level(page, level, locale="en", speech="mixed", mm=100, ready=None):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.eval(f"localStorage.setItem('e2e.speech', {json.dumps(speech)})")
    progress = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": program(mm)}}}
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")
    page.go(f"{BASE}/learn/{level}")
    page.until(ready or f"!!{T('learn-run')} && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1)


def into_view(page, selector_js):
    page.eval(f"{selector_js}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)


def press(page, selector_js):
    into_view(page, selector_js)
    page.click(selector_js)


def said(page):
    return page.eval("window.__speech?.said ?? []")


def now(page):
    return page.eval("window.__speech?.now() ?? []")


def pressed(page, selector_js):
    return page.eval(f"{selector_js}.getAttribute('aria-pressed')") == "true"


def silent(page, name):
    page.wait(0.4)
    check(f"{name}: silent", now(page) == [], repr(now(page)))
    check(f"{name}: no button is pressed", page.eval(
        "document.querySelectorAll('.read-aloud-button[aria-pressed=true]').length") == 0)


def only(page, name, voices):
    """Everything said since the page opened was said by these voices, all on the device."""
    all_said = said(page)
    check(f"{name}: only with a voice on the device", all_said and all(
        each["local"] is True and each["voice"] in voices for each in all_said), repr(all_said))


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def shot_of(page, name, selector_js):
    into_view(page, selector_js)
    shot(page, name)


def key(page, name, code, text=None):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name if name != " " else "Space",
                                             "windowsVirtualKeyCode": code, **({"text": text} if text and kind == "keyDown" else {})})
    page.wait(0.3)


def run_and_wait(page):
    press(page, T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1)


# Whether the page scrolls sideways, and the loudspeakers smaller than a finger wants.
FITS = """(() => {
  const root = document.documentElement;
  const small = [...document.querySelectorAll('.read-aloud-button')].map((el) => el.getBoundingClientRect())
    .filter((box) => box.width < 43.9 || box.height < 43.9).map((box) => [box.width, box.height]);
  return { sideways: root.scrollWidth > root.clientWidth, small, buttons: document.querySelectorAll('.read-aloud-button').length };
})()"""


def fits(page, name):
    seen = page.eval(FITS)
    check(f"{name}: nothing scrolls sideways", not seen["sideways"])
    check(f"{name}: each loudspeaker is 44 px", seen["buttons"] > 0 and not seen["small"], repr(seen))


def in_english(page):
    size(page, 1280, 900)
    open_level(page, "moves-2")
    check("the goal has its loudspeaker, with a name", page.eval(f"{GOAL}.getAttribute('aria-label')") == "Read the goal to me")
    check("it is on once the voices are in", page.eval(f"!{GOAL}.hasAttribute('aria-disabled')"))
    check("nothing is read by itself", said(page) == [])
    fits(page, "1280 px")
    words = f"{T('learn-goal')}.querySelector('p')"
    was = page.rect(words)
    shot(page, "goal-en-1280")
    page.click(GOAL)
    first = said(page)
    check("a press reads the goal, its name first", first and first[0]["text"].startswith("Goal: "), repr(first))
    check("the first words come inside the press", first and first[0]["inPress"], repr(first))
    check("the button is pressed", pressed(page, GOAL))
    check("the goal's text has not moved", page.rect(words) == was, f"{was} {page.rect(words)}")
    shot(page, "goal-en-1280-reading")
    page.click(GOAL)
    silent(page, "a second press")
    check("the goal's text has still not moved", page.rect(words) == was)
    page.click(GOAL)
    while page.eval("window.__speech.finish()"):
        page.wait(0.1)
    silent(page, "the end of the goal")

    page.eval(f"{GOAL}.focus()")
    check("the keyboard finds it", page.eval(f"document.activeElement === {GOAL}"))
    key(page, "Enter", 13, "\r")
    check("Enter reads", pressed(page, GOAL) and now(page))
    key(page, " ", 32, " ")
    silent(page, "Space")

    page.click(GOAL)
    press(page, T("learn-hint-button"))
    check("opening a hint reads nothing", len(now(page)) >= 1 and pressed(page, GOAL))
    count = len(said(page))
    press(page, HINT)
    page.wait(0.4)
    new = said(page)[count:]
    check("a hint read in the goal's place", new and new[0]["text"].startswith("Hint 1: ") and pressed(page, HINT) and not pressed(page, GOAL), repr(new))
    check("a number is said with its unit in words", not any(re.search(r"\d ?(mm|°)", each["text"]) for each in said(page)))
    shot_of(page, "hint-en-1280-reading", HINT)

    press(page, T("learn-run"))
    silent(page, "Run")
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1)
    check("the end of a run reads nothing by itself", now(page) == [])
    count = len(said(page))
    press(page, RESULT)
    new = [each["text"] for each in said(page)[count:]]
    shown = page.eval(f"{T('learn-result')}.innerText")
    check("what the check says is read, all of it", new and new[0] == "Try again." and new[-1] == "Change the blocks and press Run again."
          and len(new) >= 3 and shown.startswith("Try again."), f"{new} / {shown}")
    shot(page, "result-en-1280-reading")
    # A hidden tab: this browser cannot hide its only one, so the page is told so.
    page.eval("Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'))")
    silent(page, "a hidden tab")
    page.eval("delete document.visibilityState")

    press(page, GOAL)
    check("the goal is read again", pressed(page, GOAL))
    only(page, "English", {ENGLISH})
    into_view(page, T("learn-map-link"))
    page.click(T("learn-map-link"))
    page.until("location.pathname === '/learn'")
    page.wait(0.5)
    check("leaving the level: silent", now(page) == [], repr(now(page)))


def languages(page):
    size(page, 1280, 900)
    open_level(page, "moves-2")
    press(page, GOAL)
    check("English is read", now(page))
    press(page, T("language-button"))
    page.click(T("language-th"))
    page.until("document.documentElement.lang === 'th'")
    silent(page, "another language")
    check("the button's name is Thai", page.eval(f"{GOAL}.getAttribute('aria-label')") == "อ่านเป้าหมายให้ฟัง")
    count = len(said(page))
    press(page, GOAL)
    new = said(page)[count:]
    check("Thai is read by the Thai voice", new and new[0]["voice"] == THAI and new[0]["lang"] == "th-TH" and new[0]["text"].startswith("เป้าหมาย"), repr(new))
    check("the first Thai words too come inside the press", new and new[0]["inPress"])
    press(page, GOAL)
    # A hint that quotes a block, in English while the blocks are.
    quoted = None
    for n in range(1, 5):
        if page.eval(f"!!{T('learn-hint-button')}"):
            press(page, T("learn-hint-button"))
        if page.eval(f"/“[^”]*[a-z][^”]*”/.test({T(f'read-hint-{n}')}?.closest('.learn-hint').innerText ?? '')"):
            quoted = T(f"read-hint-{n}")
            break
    check("a Thai hint quotes a block in English", quoted is not None)
    if quoted:
        count = len(said(page))
        press(page, quoted)
        new = said(page)[count:]
        check("its English words are read by the English voice, the rest by the Thai one",
              {each["voice"] for each in new} == {ENGLISH, THAI}
              and all((each["voice"] == THAI) == bool(re.search(r"[฀-๿]", each["text"])) for each in new), repr(new))
        shot_of(page, "hint-th-1280-reading", quoted)
        press(page, T("block-words"))
        silent(page, "the blocks' words in Thai")
        count = len(said(page))
        press(page, quoted)
        new = said(page)[count:]
        check("with the blocks in Thai, the Thai voice reads it all", new and {each["voice"] for each in new} == {THAI}, repr(new))
        press(page, quoted)
    only(page, "Thai", {ENGLISH, THAI})


def greyed(page, name, why, thai=False):
    check(f"{name}: the button is there, greyed", page.eval(f"{GOAL}.getAttribute('aria-disabled')") == "true" and page.rect(GOAL)[2] >= 43.9)
    check(f"{name}: its tooltip says why", why in page.eval(f"{GOAL}.title"), page.eval(f"{GOAL}.title"))
    press(page, GOAL)
    note = page.eval(f"{T('read-goal-note')}?.innerText ?? ''")
    check(f"{name}: a press says why", why in note and bool(re.search(r"[฀-๿]", note)) == thai, note)
    box = page.rect(T("read-goal-note"))
    width = page.eval("document.documentElement.clientWidth")
    check(f"{name}: the note is in view", box and box[0] >= 0 and box[0] + box[2] <= width and box[3] > 20, repr(box))
    fits(page, name)
    check(f"{name}: nothing is said", said(page) == [] and not pressed(page, GOAL), repr(said(page)))


def no_voice(page):
    size(page, 1280, 900)
    open_level(page, "moves-2", speech="remote")
    greyed(page, "only remote voices", "made on the internet")
    shot(page, "off-remote-en-1280")
    page.click(GOAL)
    check("a second press puts the note away", page.eval(f"{T('read-goal-note')} === null"))
    page.click(GOAL)
    key(page, "Escape", 27)
    check("Escape puts the note away", page.eval(f"{T('read-goal-note')} === null"))
    page.click(GOAL)
    page.click("document.querySelector('#learn-title')")
    check("a press elsewhere puts the note away", page.eval(f"{T('read-goal-note')} === null"))
    check("still nothing is said", said(page) == [])
    for speech, locale, why in (("english", "th", "ยังไม่มีเสียงอ่านภาษานี้"), ("remote", "th", "สร้างบนอินเทอร์เน็ต"),
                                ("android", "en", "does not say if its voices stay on this device"),
                                ("none", "en", "cannot read aloud")):
        for dark in (False, True):
            size(page, 360, 740, dark, mobile=True)
            open_level(page, "moves-2", locale, speech)
            name = f"{speech}, {locale}, 360 px{', dark' if dark else ''}"
            greyed(page, name, why, thai=locale == "th")
            shot(page, f"off-{speech}-{locale}-360{'-dark' if dark else ''}")


def on_a_phone(page):
    for locale in ("en", "th"):
        for dark in (False, True):
            size(page, 360, 740, dark, mobile=True)
            name = f"{locale}-360{'-dark' if dark else ''}"
            open_level(page, "moves-2", locale)
            words = f"{T('learn-goal')}.querySelector('p')"
            into_view(page, GOAL)
            was = page.rect(words)
            page.click(GOAL)
            check(f"{name}: the goal is read, its text where it was", pressed(page, GOAL) and page.rect(words) == was)
            fits(page, name)
            shot(page, f"goal-{name}-reading")
            press(page, T("learn-hint-button"))
            press(page, T("learn-hint-button"))
            shot_of(page, f"hints-{name}", HINT)
            run_and_wait(page)
            press(page, RESULT)
            check(f"{name}: the result is read", pressed(page, RESULT) and now(page))
            fits(page, f"{name}, with a result")
            shot(page, f"result-{name}-reading")
            only(page, name, {ENGLISH, THAI} if locale == "th" else {ENGLISH})


def other_levels(page):
    size(page, 1280, 900)
    open_level(page, "moves-1", mm=450)
    run_and_wait(page)
    press(page, RESULT)
    new = [each["text"] for each in said(page)]
    check("a pass is read too", new and new[0].startswith("Success"), repr(new))
    shot(page, "result-pass-en-1280")
    # "AI wrote this. Is it right?": its result box is another one (JudgeAnswer.tsx).
    yes = T("learn-judge-yes")
    open_level(page, "ai-answer-1", ready=f"!!{yes} && !{yes}.disabled")
    press(page, yes)
    run_and_wait(page)
    press(page, RESULT)
    new = [each["text"] for each in said(page)]
    title = page.eval(f"{T('learn-result')}.querySelector('.learn-result-title').innerText.trim()")
    check("who judged right is read, and each goal", len(new) >= 3 and new[0].rstrip(".!") == title.rstrip(".!")
          and any(re.match(r"(tick|cross) ", text) for text in new), f"{title}: {new}")
    shot(page, "result-judge-en-1280")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9354"))
    profile = tempfile.mkdtemp(prefix="matpilot-read-aloud-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        with open(os.path.join(HERE, "fake_speech.js"), encoding="utf-8") as made:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": f"if (location.protocol.startsWith('http')) {{ {made.read()} }}"})
        in_english(page)
        languages(page)
        no_voice(page)
        on_a_phone(page)
        other_levels(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
        asked = {event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"}
        others = sorted(url for url in asked if not url.startswith((BASE, "blob:", "data:", "about:")))
        check("no request to another origin", asked and not others, repr(others))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
