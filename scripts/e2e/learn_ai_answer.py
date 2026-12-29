#!/usr/bin/env python3
"""End-to-end check of "AI wrote this. Is it right?" (a trial of a new kind of level,
docs/adr/0033-projects-in-learn.md; src/lib/learn/ai-answer.ts, src/hooks/useJudgement.ts,
src/components/learn/JudgeAnswer.tsx), on the built site, in headless Chromium:

- the map: project 8 after project 7, called a trial, with no video; the course still counts 180;
  its page has no video link;
- before an answer: the request, the AI's answer and "MatPilot wrote this answer beforehand" show;
  Run is there but off, with the reason beside it; the question is under the blocks; the blocks
  are locked (a number does not open), and Undo, Redo, the Python's Edit, On the real robot and
  Start over are off; only the hint about reading is offered; nothing tells whether it is right;
- P8-1, where the AI is wrong: after No the page says the child judged right, in green, with what
  the robot did, and that is no pass; the number is mended with the mouse, and the run passes with
  three stars and the reason; after a reload the mended program is there and nothing is asked;
  Start over brings the AI's program and the question back, and its Undo the child's program;
- P8-1 after Yes: the AI was wrong, in orange, and the program can be mended;
- P8-2, where the AI is right: Yes passes it at once, with the reason; No does not pass it: the
  question is asked again, and Yes then passes it;
- P8-3 to P8-8 (one for each episode of season 3), each at 390 and 1280 px in English and in Thai:
  the same before an answer; judged No and judged Yes; a wrong program mended in its Python to a pass
  with three stars and the reason, a right one doubted, asked again and passed; P8-6's robot B can
  be read, and is locked too, before the answer;
- at 390 and 1280 px, in English and in Thai: nothing scrolls sideways, and each run's result shows;
- no page errors, and no request to another origin.

Usage: learn_ai_answer.py http://127.0.0.1:3399 [LEVEL ...]
With levels named, only theirs (ai-answer-1 and -2 are checked together). CHROME names the browser;
E2E_PORT, E2E_SHOTS.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-ai-answer-")
PROGRESS = "matpilot.learn.progress.v1"
LOCALE = "matpilot.locale.v1"
ONE, TWO = "ai-answer-1", "ai-answer-2"
PROJECT_PAGE = "/learn/projects/ai-wrote-this"
# Levels 3 to 8: the AI's blocks (each block, a question in a block included), and how a wrong program
# is mended in its Python: from the first line that says this, so many lines, what they say instead.
MORE = {
    "ai-answer-3": {"blocks": 5},
    "ai-answer-4": {"blocks": 4, "mend": ("wait(2000)", 1, ("while not colour_sensor_d.color() == Color.RED:", "wait(10)"))},
    "ai-answer-5": {"blocks": 5, "mend": ("robot.straight(700)", 5, (
        "robot.turn(-90)", "robot.straight(500)", "robot.turn(90)", "robot.straight(700)", "robot.turn(90)", "robot.straight(500)"))},
    "ai-answer-6": {"blocks": 3},
    "ai-answer-7": {"blocks": 5, "mend": ("robot.turn(90)", 1, ("robot.straight(-100)", "robot.turn(90)"))},
    "ai-answer-8": {"blocks": 2, "mend": ("set_movement_speed(100)", 2, (
        "robot.turn(-90)", "robot.straight(200)", "robot.turn(90)", "robot.straight(750)"))},
}
BLOCKS = {ONE: 5, TWO: 5, **{level: each["blocks"] for level, each in MORE.items()}}
results = []

# What the page says, in each language (src/lib/i18n/en.ts, th.ts, "judge.*").
SAYS = {
    "en": {"beforehand": "MatPilot wrote this answer beforehand", "none": "No AI is running here",
           "right": "You judged right!", "wrong": "The AI was wrong", "was": "The AI was right",
           "wait": "Run waits for your answer", "no": "You said No", "yes": "You said Yes", "why": "Why:"},
    "th": {"beforehand": "MatPilot เขียนคำตอบนี้ไว้ล่วงหน้า", "none": "ไม่มี AI ทำงานอยู่ตรงนี้",
           "right": "คุณตัดสินถูก!", "wrong": "รอบนี้ AI ผิด", "was": "รอบนี้ AI ถูก",
           "wait": "ปุ่ม Run รอคำตอบของคุณอยู่", "no": "คุณตอบว่าไม่ถูก", "yes": "คุณตอบว่าถูก", "why": "เพราะอะไร:"},
}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def text(page, selector_js):
    return page.eval(f"({selector_js})?.innerText ?? ''") or ""


def attr(page, testid, name):
    return page.eval(f"{T(testid)}?.getAttribute({json.dumps(name)}) ?? null")


def off(page, testid):
    return page.eval(f"{T(testid)}?.disabled ?? null")


def size(page, width):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": 800 if width > 600 else 844, "deviceScaleFactor": 1, "mobile": width < 600})


def shot(page, name):
    page.wait(0.4)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def ready(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-judge')}"
               f" && !!document.querySelector('.learn-workspace .blocklyDraggable')", timeout=180)
    page.wait(1)


def fresh(page, level, locale="en"):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.go(f"{BASE}/learn/{level}")
    ready(page)


def kept(page, level):
    return page.eval(f"JSON.parse(localStorage.getItem({json.dumps(PROGRESS)}) ?? '{{}}').levels?.[{json.dumps(level)}] ?? null") or {}


def say(page, answer):
    page.eval(f"{T(f'learn-judge-{answer}')}.click()")
    page.wait(0.3)


def run(page):
    """Presses Run and goes to the end of the playback; returns the result's outcome."""
    page.eval(f"{T('learn-run')}.click()")
    # A program that stops at once has no playback to skip: its result is there already.
    page.until(f"!!{T('learn-skip')} || !!{T('learn-result')}", timeout=120)
    during = page.eval(f"[{T('learn-judge-yes')}?.disabled ?? null, {T('learn-judge-no')}?.disabled ?? null]")
    page.eval(f"{T('learn-skip')}?.click()")
    page.until(f"!!{T('learn-result')}", timeout=60)
    page.wait(0.5)
    return {"during": during, "judged": attr(page, "learn-result", "data-judged"),
            "result": attr(page, "learn-result", "data-result"), "text": text(page, T("learn-result")),
            "banner": text(page, T("learn-banner")), "colour": attr(page, "learn-banner", "data-result")}


NUMBER = """(() => [...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas .blocklyEditableField, .learn-workspace .blocklyBlockCanvas .blocklyNonEditableField')]
  .find((el) => el.textContent.trim() === %s && !el.closest('.blocklyFlyout')))()"""


def number(page, value):
    """The program's number `value`, as its field on a block."""
    return NUMBER % json.dumps(str(value))


def open_number(page, value):
    """Clicks the number on its block, as a child does; whether it opened to be changed."""
    page.eval(f"{number(page, value)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(number(page, value))
    page.wait(0.4)
    return page.eval("!!document.querySelector('.blocklyHtmlInput')")


def mend(page, old, new):
    opened = open_number(page, old)
    page.eval("document.querySelector('.blocklyHtmlInput')?.select()")
    page.send("Input.insertText", {"text": str(new)})
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.6)
    return opened and page.eval(f"!!{number(page, new)} && !{number(page, old)}")


def fits(page):
    return page.eval("document.documentElement.scrollWidth <= window.innerWidth")


def the_map(page):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn")
    row, before = T("learn-project-ai-wrote-this"), T("learn-project-two-minutes")
    page.until(f"!!{row} && !!{T('learn-project-continue-ai-wrote-this')}", timeout=30)
    said = text(page, row)
    check("the map: P8 comes after P7", page.eval(f"!!({before}.compareDocumentPosition({row}) & 4)") and "P8" in said, said)
    check("it is called a trial, and from no video", "A trial of a new kind of level" in said and "From the video" not in said, said)
    pictures = page.eval(f"""Promise.all([...{row}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("its eight levels have their pictures", len(pictures) == 8 and all(pictures), pictures)
    check("the course still counts 180", text(page, T("learn-count")).startswith("0 of 180 levels passed"), text(page, T("learn-count")))
    page.eval(f"{row}.scrollIntoView({{ block: 'center' }})")
    page.wait(1)
    shot(page, "map")
    page.go(f"{BASE}/learn/projects/ai-wrote-this")
    page.until(f"!!{T('learn-project-page')}", timeout=30)
    said = text(page, T("learn-project-page"))
    check("its page: a trial, no video link, and no AI is used",
          "A trial" in said and not page.eval(f"!!{T('video-link')}") and "nothing is sent anywhere" in said, said[:200])
    shot(page, "project-page")


def before_an_answer(page, level, locale, width):
    """What a level shows before it is judged: the same on every one of them."""
    name, says = f"{level} {locale} {width}", SAYS[locale]
    ai = text(page, T("learn-ai"))
    check(f"{name}: says MatPilot wrote the answer and no AI is running", says["beforehand"] in ai and says["none"] in ai, ai)
    first = text(page, T("learn-answer-first"))
    check(f"{name}: Run is there, off, with the reason beside it",
          off(page, "learn-run") is True and page.eval(f"{T('learn-run')}.offsetHeight > 0") and says["wait"] in first, first)
    order = page.eval(f"[{T('learn-workspace')}, {T('learn-judge')}].map((el) => Math.round(el.getBoundingClientRect().top))")
    check(f"{name}: the question is under the blocks", order[0] < order[1], order)
    closed = {each: off(page, each) for each in ("learn-start-over", "learn-real-robot")}
    history = page.eval("[...document.querySelectorAll('.learn-history button')].map((b) => b.disabled)")
    check(f"{name}: what would change or use the program is off", all(closed.values()) and history and all(history), (closed, history))
    hint = page.eval(f"{T('learn-hint-button')}.getAttribute('aria-label')") or text(page, T("learn-hint-button"))
    check(f"{name}: one hint is offered, about reading", re.findall(r"\d+", hint) == ["1", "1"], hint)
    check(f"{name}: Measure, which the hint names, can be pressed", off(page, "learn-ruler") is False)
    if width > 600:
        # "When the program starts" and the AI's blocks, with their numbers (each a block of its own
        # to Blockly), can be read without scrolling.
        seen = page.eval("""(() => { const panel = document.querySelector('.learn-workspace').getBoundingClientRect();
          return [...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas .blocklyDraggable')]
            .filter((el) => !el.closest('.blocklyFlyout')).map((el) => el.querySelector('.blocklyPath').getBoundingClientRect())
            .map((box) => box.top >= panel.top && box.bottom <= panel.bottom); })()""")
        check(f"{name}: the whole program is in view", len(seen) > BLOCKS[level] and all(seen), seen)
    check(f"{name}: no Watch how to pass, which would tell", not page.eval(f"!!{T('learn-watch-open')} || !!{T('learn-watch')}"))
    check(f"{name}: nothing scrolls sideways", fits(page), page.eval("document.documentElement.scrollWidth"))


def wrong_answer(page, locale, width):
    """P8-1: the AI is wrong. Judged No, mended, passed, kept; Start over and its Undo."""
    name, says = f"{ONE} {locale} {width}", SAYS[locale]
    size(page, width)
    fresh(page, ONE, locale)
    shot(page, f"{ONE}-{locale}-{width}-open")
    before_an_answer(page, ONE, locale, width)
    check(f"{name}: the blocks are locked: a number does not open", not open_number(page, 800))
    page.eval(f"{T('learn-python')}.click()")
    page.until(f"!!{T('python-edit')}", timeout=20)
    check(f"{name}: the Python cannot be edited yet", off(page, "python-edit") is True)
    page.eval(f"{T('learn-python')}.click()")
    page.eval(f"{T('learn-judge')}.scrollIntoView({{ block: 'end' }})")
    shot(page, f"{ONE}-{locale}-{width}-question")
    say(page, "no")
    check(f"{name}: No is pressed, and Run waits no more",
          attr(page, "learn-judge-no", "aria-pressed") == "true" and off(page, "learn-run") is False
          and not page.eval(f"!!{T('learn-answer-first')}") and says["no"] in text(page, T("learn-judge")))
    box = page.rect(T("learn-run"))
    check(f"{name}: Run is in view after the answer", box and 0 <= box[1] and box[1] + box[3] <= page.eval("window.innerHeight"), box)
    out = run(page)
    shot(page, f"{ONE}-{locale}-{width}-judged")
    if width > 600:
        box = page.rect(T("learn-result"))
        check(f"{name}: the whole result is in view beside the robot", box and box[1] >= 0 and box[1] + box[3] <= 800, box)
    check(f"{name}: the answer cannot change while the robot runs", out["during"] == [True, True], out["during"])
    check(f"{name}: judging that the AI was wrong is celebrated, in green",
          out["judged"] == "caught" and says["right"] in out["text"] and says["right"] in out["banner"] and out["colour"] == "pass", out)
    check(f"{name}: with what the robot did, each goal marked", out["text"].count("✗") == 1 and out["text"].count("✓") == 2, out["text"])
    check(f"{name}: it is no pass yet, and does not say why", out["result"] == "fail" and says["why"] not in out["text"]
          and kept(page, ONE).get("passed") is False and kept(page, ONE).get("judged") == "no", kept(page, ONE))
    check(f"{name}: the number is mended on its block", mend(page, 800, 500))
    out = run(page)
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
    shot(page, f"{ONE}-{locale}-{width}-passed")
    stars = kept(page, ONE)
    check(f"{name}: the mended program passes, three stars, and the page says why",
          out["result"] == "pass" and out["judged"] is None and stars.get("passed") and stars.get("stars") == 3 and says["why"] in out["text"], (out, stars.get("stars")))
    check(f"{name}: Next goes to the other level", attr(page, "learn-next", "href") == f"/learn/{TWO}")
    page.send("Page.reload")
    page.wait(1)
    ready(page)
    page.until(f"{T('learn-judge')}.dataset.asking === 'false'", timeout=10)
    check(f"{name}: after a reload, the mended program, and nothing asked",
          page.eval(f"!!{number(page, 500)}") and off(page, "learn-run") is False and says["no"] in text(page, T("learn-judge")))
    page.eval(f"{T('learn-start-over')}.click()")
    page.wait(1)
    check(f"{name}: Start over brings back the AI's program and the question",
          page.eval(f"!!{number(page, 800)}") and attr(page, "learn-judge", "data-asking") == "true" and off(page, "learn-run") is True
          and not open_number(page, 800))
    page.eval(f"{T('learn-change-undo')}.click()")
    page.wait(1)
    check(f"{name}: its Undo brings back the child's, unlocked, and asks nothing",
          page.eval(f"!!{number(page, 500)}") and attr(page, "learn-judge", "data-asking") == "false" and open_number(page, 500))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.eval(f"{T('learn-start-over')}.click()")
    page.wait(1)
    say(page, "yes")
    out = run(page)
    check(f"{name}: judged again after Start over, as asked again", out["judged"] == "fooled" and kept(page, ONE).get("judged") == "yes"
          and kept(page, ONE).get("passed") is True, out)
    page.eval(f"{T('learn-again')}.click()")
    page.until(f"!!{T('learn-skip')}", timeout=20)
    asking = attr(page, "learn-judge", "data-asking")
    page.eval(f"{T('learn-skip')}.click()")
    page.until(f"!!{T('learn-result')}", timeout=60)
    check(f"{name}: watching the run again asks nothing, and says the same at its end",
          asking == "false" and attr(page, "learn-result", "data-judged") == "fooled", asking)


def fooled(page, locale, width):
    """P8-1 judged Yes: the AI was wrong, and the child may mend it."""
    name, says = f"{ONE} {locale} {width}, Yes", SAYS[locale]
    size(page, width)
    fresh(page, ONE, locale)
    say(page, "yes")
    check(f"{name}: Yes is pressed", attr(page, "learn-judge-yes", "aria-pressed") == "true" and says["yes"] in text(page, T("learn-judge")))
    out = run(page)
    shot(page, f"{ONE}-{locale}-{width}-fooled")
    check(f"{name}: the page says the AI was wrong, in orange, not that the child was right",
          out["judged"] == "fooled" and says["wrong"] in out["text"] and says["wrong"] in out["banner"]
          and out["colour"] == "fail" and says["right"] not in out["text"], out)
    check(f"{name}: and the blocks open to be mended", open_number(page, 800))


def right_answer(page, locale, width):
    """P8-2: the AI is right. Yes passes it; No asks again, then Yes passes it."""
    name, says = f"{TWO} {locale} {width}", SAYS[locale]
    size(page, width)
    fresh(page, TWO, locale)
    before_an_answer(page, TWO, locale, width)
    shot(page, f"{TWO}-{locale}-{width}-open")
    say(page, "yes")
    out = run(page)
    shot(page, f"{TWO}-{locale}-{width}-judged")
    progress = kept(page, TWO)
    check(f"{name}: Yes passes it, three stars, celebrated, with the reason",
          out["judged"] == "trusted" and out["result"] == "pass" and out["colour"] == "pass" and says["right"] in out["text"]
          and says["why"] in out["text"] and progress.get("passed") and progress.get("stars") == 3 and progress.get("judged") == "yes", (out, progress.get("passed")))
    check(f"{name}: Next goes to the next level", attr(page, "learn-next", "href") == "/learn/ai-answer-3")
    fresh(page, TWO, locale)
    say(page, "no")
    out = run(page)
    shot(page, f"{TWO}-{locale}-{width}-doubted")
    progress = kept(page, TWO)
    check(f"{name}: after No, the page says the AI was right; no pass, no reason yet",
          out["judged"] == "doubted" and out["result"] == "fail" and out["colour"] == "fail" and says["was"] in out["text"]
          and says["why"] not in out["text"] and progress.get("passed") is False and progress.get("judged") is None, (out, progress))
    check(f"{name}: and asks again, with neither pressed and Run waiting",
          attr(page, "learn-judge", "data-asking") == "true" and off(page, "learn-run") is True
          and attr(page, "learn-judge-no", "aria-pressed") == "false" and attr(page, "learn-judge-yes", "aria-pressed") == "false")
    say(page, "yes")
    out = run(page)
    check(f"{name}: Yes then passes it", out["judged"] == "trusted" and kept(page, TWO).get("passed") is True, out)


def press(page, name, vk, times=1, shift=False):
    for _ in range(times):
        typed = {"text": "\r"} if name == "Enter" else {}
        for kind in ("keyDown" if typed else "rawKeyDown", "keyUp"):
            page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": vk,
                                                 "modifiers": 8 if shift else 0, **(typed if kind == "keyDown" else {})})
        page.wait(0.1)


def mend_python(page, change):
    """Mends the program in its Python: Edit, the lines selected and typed over, Update blocks."""
    first, lines, new = change
    page.eval(f"{T('learn-python')}.click()")
    page.until(f"!!{T('python-edit')}", timeout=20)
    page.eval(f"{T('python-edit')}.click()")
    page.until(f"!!{T('python-editor')}?.querySelector('.cm-content')", timeout=20)
    page.wait(0.5)
    line = f"[...document.querySelectorAll('[data-testid=python-editor] .cm-line')].find((l) => l.textContent.trim() === {json.dumps(first)})"
    if not page.eval(f"!!{line}"):
        return f"no line says {first}"
    page.eval(f"{line}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(line)
    press(page, "Home", 36)
    press(page, "ArrowDown", 40, times=lines - 1, shift=True)
    press(page, "End", 35, shift=True)
    for index, words in enumerate(new):
        if index:
            press(page, "Enter", 13)  # the editor indents the next line itself
        page.send("Input.insertText", {"text": words})
        page.wait(0.3)
        press(page, "Escape", 27)  # puts away the words it suggests, which Enter would take
    page.wait(1.5)  # it is checked a moment after the last change
    page.until(f"!!{T('python-ok')} || !!{T('python-problems')}", timeout=20)
    if page.eval(f"!!{T('python-problems')} || !!{T('python-locked')}"):
        shot(page, "mend-problem")
        return text(page, T("python-edit-status"))
    page.eval(f"{T('python-update')}.click()")
    page.until(f"!{T('python-editor')}", timeout=20)
    page.wait(0.5)
    python = page.eval(f"{T('python-code')}.querySelector('.code-text').textContent")
    page.eval(f"{T('learn-python')}.click()")
    page.wait(0.5)
    said = [each.strip() for each in python.split("\n")]
    # The program's first line is under "try:", or under "async def main():" where stacks run beside it.
    at = min(said.index(line) for line in ("try:", "async def main():") if line in said) + 1
    return "" if any(said[i:i + len(new)] == list(new) for i in range(at, len(said))) else f"the blocks' Python is still {python[-500:]!r}"


def robot_b(page, name):
    """P8-6: robot B's finished program can be read before the answer, and is locked too."""
    page.eval(f"{T('learn-robot-B')}.click()")
    page.wait(1)
    words = page.eval("""[...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas')]
      .find((canvas) => !canvas.closest('.blocklyFlyout')).textContent""")
    check(f"{name}: robot B's program can be read before the answer", "free" in words and "600" in words, words)
    check(f"{name}: and is locked too", not open_number(page, 600))
    page.eval(f"{T('learn-robot-A')}.click()")
    page.wait(1)


def one_more(page, level, locale, width, answer):
    """One of P8-3 to P8-8, judged `answer`, and gone on with to a pass."""
    name, says, changes = f"{level} {locale} {width}, {answer}", SAYS[locale], MORE[level].get("mend")
    right = changes is None
    size(page, width)
    fresh(page, level, locale)
    shot(page, f"{level}-{locale}-{width}-open")
    before_an_answer(page, level, locale, width)
    if page.eval(f"!!{T('learn-robot-B')}"):
        robot_b(page, name)
    page.eval(f"{T('learn-judge')}.scrollIntoView({{ block: 'end' }})")
    shot(page, f"{level}-{locale}-{width}-question")
    say(page, answer)
    out = run(page)
    shot(page, f"{level}-{locale}-{width}-judged-{answer}")
    expected = {(True, "yes"): "trusted", (True, "no"): "doubted", (False, "no"): "caught", (False, "yes"): "fooled"}[(right, answer)]
    check(f"{name}: the page says who was right", out["judged"] == expected
          and says[{"trusted": "right", "caught": "right", "doubted": "was", "fooled": "wrong"}[expected]] in out["text"]
          and out["colour"] == ("pass" if expected in ("trusted", "caught") else "fail"), out)
    if not right:
        check(f"{name}: with a goal the robot missed, no pass, and no reason yet", "✗" in out["text"] and out["result"] == "fail"
              and says["why"] not in out["text"] and kept(page, level).get("passed") is False, out["text"])
        problem = mend_python(page, changes)
        check(f"{name}: the program is mended in its Python", problem == "", problem)
        out = run(page)
    elif answer == "no":
        check(f"{name}: a right answer doubted is no pass, and the question is asked again",
              out["result"] == "fail" and attr(page, "learn-judge", "data-asking") == "true" and kept(page, level).get("passed") is False, out)
        say(page, "yes")
        out = run(page)
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
    shot(page, f"{level}-{locale}-{width}-passed-{answer}")
    progress = kept(page, level)
    check(f"{name}: it passes, three stars, with the reason", out["result"] == "pass" and progress.get("passed")
          and progress.get("stars") == 3 and says["why"] in out["text"], (out, progress.get("stars")))
    number_ = int(level.rsplit("-", 1)[1])
    after = PROJECT_PAGE if number_ == 8 else f"/learn/ai-answer-{number_ + 1}"
    check(f"{name}: Next goes on to {after}", attr(page, "learn-next", "href") == after, attr(page, "learn-next", "href"))
    check(f"{name}: nothing scrolls sideways at the end", fits(page))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9378"))
    profile = tempfile.mkdtemp(prefix="learn-ai-answer-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    started = time.time()
    try:
        page = dp.open_page(port)
        size(page, 1280)
        only = sys.argv[2:]
        if not only:
            the_map(page)
        if not only or {ONE, TWO} & set(only):
            for locale, width in (("en", 1280), ("th", 390)):
                wrong_answer(page, locale, width)
                right_answer(page, locale, width)
            for locale, width in (("th", 1280), ("en", 390)):
                fooled(page, locale, width)
                size(page, width)
                fresh(page, TWO, locale)
                before_an_answer(page, TWO, locale, width)
                shot(page, f"{TWO}-{locale}-{width}-open")
        for level in [each for each in MORE if not only or each in only]:
            for locale, width, answer in (("en", 1280, "no"), ("th", 390, "no"), ("th", 1280, "yes"), ("en", 390, "yes")):
                one_more(page, level, locale, width, answer)
        errors = page.errors()
        check("no page errors", not errors, "; ".join(errors[:5]))
        asked = {event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"}
        others = sorted(url for url in asked if not url.startswith((f"{BASE}/", "data:", "blob:", "about:")))
        check(f"no request to another origin ({len(asked)} addresses asked for)", asked and not others, others[:5])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS} ({time.time() - started:.0f} s)")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
