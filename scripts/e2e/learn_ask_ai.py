#!/usr/bin/env python3
"""End-to-end check of Ask your own AI (the maintainer's ask of 2026-12-24;
src/components/learn/AskYourOwnAi.tsx, src/lib/learn/ask-ai/), on the built site, in headless
Chromium:

- in a level, the button is with the hints and 44 px high; its dialog shows three things to ask,
  and "Help me find what went wrong" is there but off, with the reason, before a run, after a run
  that passed and on a guide level;
- the box holds the whole text: the level, its goal, the program in the words on its blocks, how
  the AI is to help, and what the learner thinks, which goes into the text as it is typed;
- Copy puts exactly that text on the clipboard and says so; a text changed by hand is copied as it
  is, keeps its changes when the learner's thinking changes, and Put the text back undoes them;
- with no clipboard the older way is asked for, and when that is refused too the text is selected
  and the page says what to press; with the internet gone it still copies;
- after a run that did not pass, the dialog opens on what went wrong: the program that ran (not the
  one changed since), what the check said and where the robot stopped, for both robots of a team;
- for what went wrong there are five things to press ("Too far"), each a sentence written into the box
  for the learner's own thinking; pressed again it goes, and their own words stay; there are none
  for the other things to ask;
- never the level's hints; no company's name and no link in the dialog or its text;
- a unit's row on the map and a project's page have one about the idea of the whole, with a quiz;
- in Thai, at 390 px and at 360 px, light and dark: nothing scrolls sideways, what is typed in is
  16 px, everything to press is 44 px high, and the text and the dialog are in Thai;
- focus goes into the dialog and back to the button; Escape closes it;
- no page errors, and no request to another origin.

Usage: learn_ask_ai.py http://127.0.0.1:3354   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-ask-ai-")
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
OPEN = T("ask-ai-open")
DIALOG = T("ask-ai")
TEXT = f"{T('ask-ai-text')}.value"
COPIED = f"({T('ask-ai-copied')}?.innerText ?? '')"
# Another company's or product's name, or a link to one: never in the dialog.
NAMES = re.compile(r"https?:|www\.|ChatGPT|OpenAI|Gemini|Claude|Anthropic|Copilot|DeepSeek", re.I)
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


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}


def program(*blocks):
    """A program under "when the program starts", the blocks one after another."""
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}]}}


def open_page_at(page, path, locale="en", progress=None):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    # The tip a phone shows once, for seven seconds, over the bottom of the page.
    page.eval("localStorage.setItem('matpilot.blockHelp.touchHint.v1', '1')")
    if progress is not None:
        page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")
    page.go(f"{BASE}{path}")
    page.wait(1)


def open_level(page, level, locale="en", blocks=None, guide=False):
    progress = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": blocks}}} if blocks else None
    open_page_at(page, f"/learn/{level}", locale, progress)
    page.until(f"!!{OPEN}" if guide else f"!!{T('learn-run')} && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1)


def run_and_wait(page):
    page.eval(f"{T('learn-run')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1)


def into_view(page, selector_js):
    """In view, standing still, and nothing over it: after a run a phone's page is still gliding to
    the result, for longer on a slow machine, and a press then would miss."""
    was = None
    for _ in range(60):
        page.eval(f"{selector_js}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
        page.wait(0.15)
        now = page.eval(f"""(() => {{ const el = {selector_js}, r = el.getBoundingClientRect();
          const over = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return [Math.round(r.top), !!over && (el.contains(over) || over.contains(el))]; }})()""")
        if now == was and now[1]:
            return
        was = now


def open_dialog(page, button=OPEN):
    into_view(page, button)
    page.click(button)
    page.until(f"!!{DIALOG} && !{T('ask-ai-copy')}.disabled", timeout=60)


def close_dialog(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.until(f"!{DIALOG}", timeout=10)


def choose(page, kind):
    into_view(page, T(f"ask-ai-kind-{kind}"))
    page.click(T(f"ask-ai-kind-{kind}"))


def copy(page):
    into_view(page, T("ask-ai-copy"))
    page.click(T("ask-ai-copy"))
    page.wait(0.3)


def pasted(page):
    return page.eval("navigator.clipboard.readText()")


def said_in_view(page):
    """What became of the copy, wholly inside the dialog's window."""
    return page.eval(f"(() => {{ const a = {T('ask-ai-copied')}.getBoundingClientRect(), b = {DIALOG}.getBoundingClientRect(); return a.height > 0 && a.top >= b.top && a.bottom <= b.bottom; }})()")


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def dialog_shots(page, name):
    """The dialog from its top, then scrolled to its end."""
    page.eval(f"{DIALOG}.closest('dialog').scrollTo(0, 0); document.activeElement?.blur()")
    page.wait(0.3)
    shot(page, name)
    page.eval(f"{DIALOG}.closest('dialog').scrollTo(0, 1e6)")
    page.wait(0.3)
    shot(page, f"{name}-end")


# What is too small to press or to type in, inside the dialog, and whether anything scrolls sideways.
FITS = f"""(() => {{
  const box = {DIALOG}.closest('dialog') ?? {DIALOG};
  const small = [...box.querySelectorAll('button, .ask-ai-kind')]
    .filter((el) => el.getBoundingClientRect().height < 43.5)
    .map((el) => el.dataset.testid || el.innerText || el.getAttribute('aria-label'));
  const type = [...box.querySelectorAll('textarea')]
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => el.dataset.testid);
  const root = document.documentElement;
  return {{ small, type, sideways: root.scrollWidth > root.clientWidth || box.scrollWidth > box.clientWidth + 1 }};
}})()"""


def fits(page, name):
    seen = page.eval(FITS)
    check(f"{name}: nothing scrolls sideways", not seen["sideways"])
    check(f"{name}: everything to press is 44 px high", not seen["small"], repr(seen["small"]))
    check(f"{name}: what is typed in is 16 px", not seen["type"], repr(seen["type"]))


def no_names(page, name):
    seen = page.eval(f"{DIALOG}.innerText + {TEXT}")
    check(f"{name}: no company's name and no link", not NAMES.search(seen) and page.eval(f"{DIALOG}.querySelector('a') === null"))


def before_a_run(page):
    size(page, 1280, 900)
    open_level(page, "moves-2", blocks=program(move(100)))
    check("1-2: the button is with the other ways out, the help tiles", page.eval(f"!!{OPEN}.closest('.learn-help')"))
    check("1-2: it says Ask your own AI", page.eval(f"{OPEN}.getAttribute('aria-label') ?? {OPEN}.innerText.trim()") == "Ask your own AI")
    check("1-2: it is 44 px high", page.rect(OPEN)[3] >= 44)
    into_view(page, OPEN)
    shot(page, "level-button")
    open_dialog(page)
    check("the first thing to ask has the focus", page.eval(f"document.activeElement === {T('ask-ai-kind-idea')} && {T('ask-ai-kind-idea')}.checked"))
    check("what went wrong is there, off, with the reason", page.eval(
        f"{T('ask-ai-kind-wrong')}.disabled && {T('ask-ai-off-wrong')}.innerText") == "Press Run first. This is for a run that did not pass.")
    text = page.eval(TEXT)
    for part in ("SPIKE Prime", "The level: 1-2", "What I have to do:", "when the program starts\nmove forward for 100 mm",
                 "Ask me one question at a time", "Do not write or show me the finished program", "Answer in English."):
        check(f"the text has: {part.splitlines()[-1]}", part in text, text)
    check("without a thought the text asks the AI to ask for it", text.endswith("(I have not written this yet. Ask me what I think first.)"))
    check("the page says the learner's own names are in the text", "The names you gave your variables" in page.eval(f"{DIALOG}.innerText"))
    no_names(page, "1-2")
    fits(page, "1280 px")
    dialog_shots(page, "level-en-1280")

    thought = "I think 100 is too short, but I do not know how far the house is."
    page.set_value("ask-ai-think", thought, "HTMLTextAreaElement")
    check("what the learner thinks ends the text", page.eval(TEXT).endswith(f"What I think:\n{thought}"))
    copy(page)
    check("Copied is said", page.eval(COPIED).startswith("Copied."), page.eval(COPIED))
    check("the clipboard has exactly the text", pasted(page) == page.eval(TEXT))
    shot(page, "copied-en-1280")

    page.set_value("ask-ai-text", page.eval(TEXT).replace("Be a kind tutor.", "Be a very kind tutor."), "HTMLTextAreaElement")
    check("a change to the text takes Copied away", page.eval(COPIED).strip() == "")
    page.set_value("ask-ai-think", "It is far.", "HTMLTextAreaElement")
    text = page.eval(TEXT)
    check("a changed text keeps its change as the thought changes",
          "Be a very kind tutor." in text and text.endswith("What I think:\nIt is far."))
    copy(page)
    check("a changed text is copied as it is", pasted(page) == text)
    page.click(T("ask-ai-again"))
    check("Put the text back undoes the change", "Be a kind tutor." in page.eval(TEXT))
    choose(page, "life")
    check("another thing to ask changes the text", "used in real life" in page.eval(TEXT))
    check("and has its own thought", page.eval(f"{T('ask-ai-think')}.value") == "")
    choose(page, "idea")
    check("the first one's thought is kept", page.eval(f"{T('ask-ai-think')}.value") == "It is far.")
    into_view(page, T("ask-ai-text"))
    box = page.rect(T("ask-ai-text"))
    for kind, x in (("mousePressed", box[0] + 30), ("mouseMoved", 20), ("mouseReleased", 20)):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": box[1] + 30, "button": "left", "buttons": 1, "clickCount": 1})
    page.wait(0.3)
    check("selecting words out past the dialog's edge does not close it", page.eval(f"!!{DIALOG}"))
    close_dialog(page)
    check("closed, the focus is back on the button", page.eval(f"document.activeElement === {OPEN}"))


def refused(page):
    """No clipboard, as on a page not on https: the older way, then no way."""
    page.eval("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })")
    page.eval("window.__asked = []; document.execCommand = (what) => { window.__asked.push([what, document.activeElement.value.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd)]); return true; }")
    open_dialog(page)
    copy(page)
    asked = page.eval("window.__asked")
    check("with no clipboard, the selected text is copied the older way", asked == [["copy", page.eval(TEXT)]] and page.eval(COPIED).startswith("Copied."))
    page.eval("document.execCommand = () => false")
    copy(page)
    check("refused, the page says what to do", "All of the text is selected" in page.eval(COPIED), page.eval(COPIED))
    check("and all of the text is selected", page.eval(
        f"(() => {{ const el = {T('ask-ai-text')}; return document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length; }})()"))
    shot(page, "refused-en-1280")
    close_dialog(page)


def after_a_failed_run(page):
    size(page, 1280, 900)
    open_level(page, "moves-2", blocks=program(move(100)))
    run_and_wait(page)
    check("the run did not pass", "Try again" in page.eval(f"{T('learn-result')}.innerText"))
    open_dialog(page)
    check("after it, the dialog opens on what went wrong", page.eval(f"{T('ask-ai-kind-wrong')}.checked && document.activeElement === {T('ask-ai-kind-wrong')}"))
    text = page.eval(TEXT)
    for part in ("The program I ran", "move forward for 100 mm", "What happened when I ran it:", "It stopped at x ", "The mat is "):
        check(f"what went wrong has: {part}", part in text, text)
    think = f"{T('ask-ai-think')}.value"
    page.set_value("ask-ai-think", "Mine.", "HTMLTextAreaElement")
    page.click(T("ask-ai-saw-short"))
    page.wait(0.3)
    check("a press writes its sentence under the learner's own words", page.eval(think) == "Mine.\nThe robot stopped too early.", page.eval(think))
    check("and into the text", page.eval(TEXT).endswith("Mine.\nThe robot stopped too early."), page.eval(TEXT)[-200:])
    check("it is pressed in", page.eval(f"{T('ask-ai-saw-short')}.getAttribute('aria-pressed')") == "true")
    dialog_shots(page, "wrong-en-1280")
    page.click(T("ask-ai-saw-short"))
    page.wait(0.3)
    check("pressed again the sentence goes, and the learner's own words stay", page.eval(think) == "Mine.", page.eval(think))
    choose(page, "idea")
    check("nothing of the kind for the other things to ask", page.eval(f"!{T('ask-ai-saw-short')}"))
    choose(page, "wrong")
    close_dialog(page)
    # The block deleted after the run: what went wrong keeps the program that ran.
    block = "[...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable:not(.blocklyShadow)')].at(-1).querySelector('.blocklyText')"
    into_view(page, block)
    box = page.rect(block)
    x, y = box[0] + 4, box[1] + box[3] / 2
    for kind in ("mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left", "clickCount": 1})
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Delete", "code": "Delete", "windowsVirtualKeyCode": 46})
    page.wait(1)
    open_dialog(page)
    if page.eval(f"!{T('ask-ai-kind-wrong')}.disabled"):
        choose(page, "wrong")
        check("a block deleted after the run is still in the program that ran", "move forward for 100 mm" in page.eval(TEXT))
    choose(page, "idea")
    check("and gone from the program now", "move forward for 100 mm" not in page.eval(TEXT), page.eval(TEXT))
    close_dialog(page)


def after_a_passed_run(page):
    open_level(page, "moves-1", blocks=program(move(450)))
    run_and_wait(page)
    passed = "Success" in page.eval(f"{T('learn-result')}.innerText")
    check("1-1: the run passed", passed, page.eval(f"{T('learn-result')}.innerText"))
    open_dialog(page)
    check("after a run that passed, there is nothing to find", page.eval(
        f"{T('ask-ai-kind-wrong')}.disabled && {T('ask-ai-off-wrong')}.innerText") == "Your last run passed, so there is nothing to find.")
    close_dialog(page)


def other_levels(page):
    open_level(page, "moves-9", guide=True)
    open_dialog(page)
    text = page.eval(TEXT)
    check("1-9 (a guide): its steps, and no program", "The steps, done with the real robot:" in text and "My program now" not in text)
    check("1-9 (a guide): what went wrong is off, with its reason", "real robot" in (page.eval(f"{T('ask-ai-off-wrong')}?.innerText") or ""))
    close_dialog(page)
    open_level(page, "moves-7")
    open_dialog(page)
    check("1-7 (a predict level): the AI is told not to say where the robot stops", "Do not tell me where the robot will stop." in page.eval(TEXT))
    close_dialog(page)
    open_level(page, "team-1")
    run_and_wait(page)
    open_dialog(page)
    text = page.eval(TEXT)
    check("15-1 (two robots): both programs, and where both stopped",
          all(part in text for part in ("Robot A:\n", "Robot B:\n", "Robot A started at", "Robot B started at")), text)
    close_dialog(page)


def places(page):
    size(page, 1280, 900)
    open_page_at(page, "/learn")
    button = T("ask-ai-open-loops")
    page.until(f"!!{button}")
    check("the map: each unit has its button", page.eval("document.querySelectorAll('.learn-unit-row .ask-ai-open').length") == 18,
          str(page.eval("document.querySelectorAll('.learn-unit-row .ask-ai-open').length")))
    check("the map: a unit's button says which unit it is about", "Ask your own AI: " in page.eval(f"{button}.getAttribute('aria-label')"))
    into_view(page, button)
    shot(page, "map-en-1280")
    open_dialog(page, button)
    text = page.eval(TEXT)
    check("a unit: its idea with an everyday example, and a quiz", "chorus" in text and "Then quiz me" in text, text)
    check("a unit: nothing said of the learner's own names, none being in it",
          "names you gave" not in page.eval(f"{DIALOG}.innerText"))
    check("a unit: one thing to ask, so no choice", page.eval(f"{DIALOG}.querySelector('input[type=radio]') === null"))
    no_names(page, "a unit")
    dialog_shots(page, "unit-en-1280")
    copy(page)
    check("a unit: copied", pasted(page) == text)
    for kind in ("mousePressed", "mouseReleased"):
        page.send("Input.dispatchMouseEvent", {"type": kind, "x": 20, "y": 400, "button": "left", "clickCount": 1})
    page.wait(0.3)
    check("a click outside the dialog closes it", page.eval(f"!{DIALOG}"))
    open_page_at(page, "/learn/projects/lane-keeping")
    button = T("ask-ai-open-lane-keeping")
    page.until(f"!!{button}")
    into_view(page, button)
    shot(page, "project-page-en-1280")
    open_dialog(page, button)
    text = page.eval(TEXT)
    check("a project: its idea, how the real thing works, and a quiz",
          all(part in text for part in ("steering a little", "How the real thing works:", "Then quiz me")), text)
    no_names(page, "a project")
    close_dialog(page)


THAI = re.compile(r"[฀-๿]")


def thai(page):
    for width, dark in ((390, False), (390, True), (360, False)):
        name = f"Thai, {width} px{', dark' if dark else ''}"
        size(page, width, 844 if width == 390 else 740, dark, mobile=True)
        open_level(page, "moves-2", "th", program(move(100)))
        check(f"{name}: the button is in Thai", page.eval(f"{OPEN}.getAttribute('aria-label') ?? {OPEN}.innerText.trim()") == "คัดลอกไปถาม AI ที่คุณใช้")
        run_and_wait(page)
        into_view(page, OPEN)
        shot(page, f"level-button-th-{width}{'-dark' if dark else ''}")
        open_dialog(page)
        text = page.eval(TEXT)
        check(f"{name}: the text is in Thai, the blocks as they are shown", "ตอบเป็นภาษาไทย" in text and "move forward for 100 mm" in text, text)
        said = [line for line in page.eval(f"{DIALOG}.innerText").split("\n") if line.strip()]
        check(f"{name}: the dialog is in Thai", all(THAI.search(line) for line in said), repr([l for l in said if not THAI.search(l)]))
        for saw in ("wrongWay", "lost"):
            into_view(page, T(f"ask-ai-saw-{saw}"))
            page.click(T(f"ask-ai-saw-{saw}"))
            page.wait(0.2)
        check(f"{name}: two sentences written by pressing, in Thai", page.eval(f"{T('ask-ai-think')}.value").count("\n") == 1 and THAI.search(page.eval(f"{T('ask-ai-think')}.value")))
        fits(page, name)
        dialog_shots(page, f"wrong-th-{width}{'-dark' if dark else ''}")
        page.set_value("ask-ai-think", "น่าจะไปไม่ถึงบ้าน เพราะ 100 มม. สั้นไป", "HTMLTextAreaElement")
        copy(page)
        check(f"{name}: what is said of the copy is in view", said_in_view(page))
        check(f"{name}: copied", pasted(page) == page.eval(TEXT) and page.eval(COPIED).startswith("คัดลอกแล้ว"))
        shot(page, f"copied-th-{width}{'-dark' if dark else ''}")
        close_dialog(page)
    size(page, 390, 844, mobile=True)
    open_page_at(page, "/learn", "th")
    button = T("ask-ai-open-moves")
    page.until(f"!!{button}")
    into_view(page, button)
    shot(page, "map-th-390")
    open_dialog(page, button)
    fits(page, "Thai, a unit, 390 px")
    dialog_shots(page, "unit-th-390")
    close_dialog(page)
    size(page, 390, 844, mobile=True)
    open_level(page, "moves-2", "en", program(move(100)))
    run_and_wait(page)
    open_dialog(page)
    fits(page, "English, 390 px")
    dialog_shots(page, "wrong-en-390")
    close_dialog(page)
    size(page, 1280, 900, dark=True)
    open_level(page, "moves-2", "th", program(move(100)))
    open_dialog(page)
    dialog_shots(page, "level-th-1280-dark")
    # The internet gone while the page is open: it copies as before.
    page.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0})
    choose(page, "life")
    copy(page)
    check("with the internet gone it still copies", pasted(page) == page.eval(TEXT) and page.eval(COPIED).startswith("คัดลอกแล้ว"))
    page.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
    close_dialog(page)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9354"))
    profile = tempfile.mkdtemp(prefix="matpilot-ask-ai-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Browser.grantPermissions", {"origin": BASE, "permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"]})
        before_a_run(page)
        refused(page)
        after_a_failed_run(page)
        after_a_passed_run(page)
        other_levels(page)
        places(page)
        thai(page)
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
