#!/usr/bin/env python3
"""End-to-end check of what stops somebody on their first day (proposed 2027-01-02, from a walk through the
site as three newcomers), on the built site, in headless Chromium:

- Run with no blocks says that there are none yet, and to add one, in three languages, and not how far
  the robot is from the house;
- on a phone, Run on a predict level before A, B or C brings the question into the window, and says there
  that it comes first; choosing takes the words away;
- the answers' letters, too small on the mat to be read (5 px high on a phone, 6 in a 1280 x 720 window),
  stand over their areas;
- on a phone, with the thinking helper open, a changed block leaves the page where the child is;
- the Blocks page on a phone keeps its blocks in view when one lies loose: the notes are one line, which
  opens and closes; on a laptop they stand open as before;
- the turn dial's window shows its number, its angles and Done on a laptop, with nothing to scroll; the
  word at the handle's side is not under it; its handle still turns the robot.

Usage: learn_newcomers.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import learn_coach as coach  # noqa: E402
from learn_coach import FIELD, T, dp, move, open_level, press, turn, turn_to  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-newcomers-shots-")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "reduce"}]})


def shot(page, name):
    page.wait(0.4)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def in_window(page, js):
    return page.eval(f"(() => {{ const e = {js}; if (!e) return false; const r = e.getBoundingClientRect();"
                     " return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 && r.height > 0; })()")


def no_blocks(page):
    for width, height, language, says, then in (
            (360, 740, "es", "Todavía no hay bloques debajo de", "Agrega un bloque y presiona Ejecutar otra vez."),
            (1280, 720, "en", "There are no blocks under", "Add a block and press Run again."),
            (390, 844, "th", "ยังไม่มีบล็อกใต้", "ใส่บล็อก แล้วกด Run อีกครั้ง")):
        size(page, width, height)
        open_level(page, "moves-1", [], language)
        page.eval(f"{T('learn-run')}.click()")
        page.until(f"{T('learn-result')}?.dataset.result === 'fail'", timeout=60)
        lines = page.eval(f"[...{T('learn-result')}.querySelectorAll('li, .field-hint')].map((e) => e.innerText.trim())")
        check(f"no blocks, {language}: it says so and nothing else", len(lines) == 2 and lines[0].startswith(says) and lines[1] == then, lines)
        sign = page.eval(f"{T('learn-banner')}?.innerText ?? ''")
        check(f"no blocks, {language}: the sign over the robot says the same", sign == "" or says in sign, sign)
        shot(page, f"no-blocks-{language}")
    open_level(page, "moves-1", [move(50)])
    page.eval(f"{T('learn-run')}.click()")
    page.until(f"{T('learn-result')}?.dataset.result === 'fail'", timeout=60)
    words = page.eval(f"{T('learn-result')}.innerText")
    check("one block too short: how far it is, as before", "cm" in words and "Change the blocks" in words and "no blocks" not in words, words)


def choose_first(page):
    for width, height, language in ((360, 640, "es"), (1280, 720, "en")):
        size(page, width, height)
        open_level(page, "moves-7", None, language)
        said = T("learn-choose-first")
        check(f"predict {width}: nothing is said before Run", page.eval(f"!{said}"))
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=90)
        page.wait(1)
        letters = page.eval("[...document.querySelectorAll('.mat-3d-tag')].filter((e) => !e.hidden).map((e) => e.textContent.trim()).sort().join('')")
        check(f"predict {width}: the letters over the mat", letters == "ABC", letters)
        page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
        shot(page, f"letters-{width}")
        page.eval(f"{T('learn-run')}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        page.click(T("learn-run"))
        page.until(f"!!{said}", timeout=10)
        page.wait(0.6)
        check(f"predict {width}: the question and the words are in the window", in_window(page, said) and in_window(page, T("learn-choice-a")
              if page.eval(f"!!{T('learn-choice-a')}") else "document.querySelector('.learn-choice')"))
        check(f"predict {width}: nothing ran", page.eval(f"!{T('learn-skip')} && !{T('learn-result')}"))
        shot(page, f"choose-first-{width}")
        page.click("document.querySelector('.learn-choice')")
        page.wait(0.3)
        check(f"predict {width}: a choice takes them away", page.eval(f"!{said}"))


def helper_stays(page):
    size(page, 360, 740)
    open_level(page, "moves-3", [move(300), turn(45), move(300)])
    coach.run(page)
    page.until(f"{T('coach-ask')}?.getAttribute('aria-disabled') === 'false'", timeout=30)
    press(page, "coach-ask")
    page.until(f"{T('coach-talk')}.dataset.stage !== 'closed'", timeout=60)
    page.wait(1)
    page.eval("document.querySelector('.learn-workspace').scrollIntoView({ block: 'center' })")
    page.wait(0.5)
    before = page.eval("scrollY")
    turn_to(page, "right 45°", "right 90°", degrees=90)
    page.wait(1.5)
    after = page.eval("scrollY")
    check("phone: the helper says that the program changed", "changed" in coach.keys(page), coach.keys(page))
    check("phone: and the blocks stay in the window", in_window(page, FIELD % json.dumps("right 90°")), f"{before} -> {after}")
    shot(page, "helper-changed")


LOOSE = {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "x": 40, "y": 30, "next": {"block": move(100)}}, {**move(200), "x": 60, "y": 190}]}}


def notes_fold(page):
    notes, fold = T("loose-blocks"), T("notes-fold")
    for width, height, language in ((360, 640, "es"), (390, 844, "th"), (1280, 720, "en")):
        size(page, width, height)
        page.go(f"{BASE}/404")
        page.eval("localStorage.clear()")
        page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
        tabs = {"tabs": [{"name": "main", "workspace": LOOSE}], "active": "main"}
        page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(tabs))})")
        page.go(f"{BASE}/blocks")
        page.until(f"{T('blocks-workspace')}?.dataset.status === 'ready' && !!{notes}", timeout=90)
        page.wait(0.8)
        shown = page.eval(f"[{notes}.offsetHeight > 0, {fold}.offsetHeight > 0]")
        room = page.eval("document.querySelector('.injectionDiv').getBoundingClientRect().height")
        if width > 768:
            check("laptop: the notes stand open, with no line to press", shown == [True, False], shown)
            continue
        line = page.eval(f"(() => {{ const r = {fold}.getBoundingClientRect(); return [r.height, r.right <= innerWidth, {fold}.innerText]; }})()")
        check(f"{width} {language}: the notes are one line", shown == [False, True] and line[0] < 45 and line[1], [shown, line])
        check(f"{width} {language}: with the number of blocks in it", "1" in line[2], line)
        check(f"{width} {language}: the blocks keep their room", room > 110, room)
        shot(page, f"notes-{width}-{language}")
        page.click(fold)
        page.wait(0.4)
        check(f"{width} {language}: a press opens them", page.eval(f"{notes}.offsetHeight > 0 && {fold}.getAttribute('aria-expanded') === 'true'"))
        shot(page, f"notes-{width}-{language}-open")
        page.click(fold)
        page.wait(0.3)
        check(f"{width} {language}: another closes them", page.eval(f"{notes}.offsetHeight === 0"))


DIAL = """(() => { const p = document.querySelector('.mp-turn-picker'); if (!p) return null;
  const box = document.querySelector('.injectionDiv').getBoundingClientRect();
  const whole = (e) => { const r = e.getBoundingClientRect(), q = p.getBoundingClientRect();
    return r.top >= Math.max(q.top, box.top) - 1 && r.bottom <= Math.min(q.bottom, box.bottom) + 1 && r.left >= box.left - 1 && r.right <= box.right + 1; };
  const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const svg = p.querySelector('svg'), handle = [...svg.querySelectorAll('circle')].at(-1).getBoundingClientRect();
  const buttons = [...p.querySelectorAll('button, input')];
  return { scrolls: p.scrollHeight > p.clientHeight + 1, hidden: buttons.filter((b) => !whole(b)).map((b) => b.textContent || 'number'),
    dial: svg.getBoundingClientRect().height, words: [...svg.querySelectorAll('text')].filter((t) => over(t.getBoundingClientRect(), handle)).map((t) => t.textContent),
    cut: [...svg.querySelectorAll('text')].filter((t) => !whole(t)).map((t) => t.textContent),
    at: [handle.left + handle.width / 2, handle.top + handle.height / 2], low: p.classList.contains('mp-turn-low') }; })()"""


def dial(page):
    for width, height, language, shown in ((1366, 650, "en", "right 90°"), (1280, 720, "th", None), (1280, 720, "es", None),
                                           (1093, 520, "en", "right 90°"), (1920, 1000, "en", "right 90°"), (360, 740, "en", "right 90°")):
        size(page, width, height)
        open_level(page, "moves-3", [move(300), turn(90)], language)
        if language != "en":
            page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
            page.go(f"{BASE}/learn/moves-3")
            coach.ready(page)
            shown = {"th": "ขวา 90°", "es": "90° a la derecha"}[language]
        at = FIELD % json.dumps(shown)
        page.eval(f"{at}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        page.click(at)
        page.until("!!document.querySelector('.mp-turn-picker')", timeout=10)
        page.wait(0.6)
        seen = page.eval(DIAL)
        name = f"dial {width}x{height} {language}"
        if width > 600:
            check(f"{name}: all of it is there, with nothing to scroll", seen and not seen["scrolls"] and not seen["hidden"], seen)
            check(f"{name}: left and right are whole", not seen["cut"], seen)
        check(f"{name}: no word is under the handle", not seen["words"], seen)
        shot(page, f"dial-{width}x{height}-{language}")
        if width == 1093:
            # From 90° right, a quarter of the way up: the handle follows the mouse in the smaller dial too.
            x, y = seen["at"]
            radius = seen["dial"] * 86 / 220
            send = lambda kind, px, py, down: page.send("Input.dispatchMouseEvent", {  # noqa: E731
                "type": kind, "x": px, "y": py, "button": "left", "buttons": 1 if down else 0, "clickCount": 1})
            send("mousePressed", x, y, True)
            send("mouseMoved", x - radius * 0.293, y - radius * 0.707, True)
            send("mouseReleased", x - radius * 0.293, y - radius * 0.707, False)
            page.wait(0.3)
            degrees = page.eval("document.querySelector('.mp-turn-degrees').value")
            check(f"{name}: its handle still turns the robot", degrees == "45", degrees)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="learn-newcomers-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        for part in (dial, notes_fold, choose_first, no_blocks, helper_stays):
            try:
                part(page)
            except (TimeoutError, TypeError, KeyError) as error:
                check(f"{part.__name__} went through", False, repr(error)[:300])
                shot(page, f"broke-{part.__name__}")
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
