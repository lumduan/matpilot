#!/usr/bin/env python3
"""End-to-end check of the thinking helper on a Learn level (docs/adr/0039-ai-on-the-device.md,
steps 26a and 26b; src/lib/learn/coach/, src/hooks/useCoach.ts,
src/components/learn/ThinkingHelper.tsx), on the built site, in headless Chromium:

- it is on the levels of src/lib/learn/coach/scope.ts, one of each unit looked at here, and on no
  other: there is no button, and none of its code is loaded; the search is loaded only once it is
  asked;
- its button is always there: before a run, with an empty program, after a changed block and after
  a pass it is greyed, with the reason as its tooltip and in words when it is pressed; it never
  opens by itself; "What is it?" says what it is made of and that it sends nothing;
- the whole conversation on level 1-3 with a turn the wrong way, in English and in Thai, at 1280 and
  390 px, light and dark: it asks first; it points at the block, which glows, and at the moment of
  the child's own run; a wrong look is asked again; it names one idea; it gives another example and
  stops, with nothing more to press for. "I see it differently" is at every step after the first;
- with the keyboard alone: the focus goes to the first answer of each step, and back to the button
  when it is closed; what it says is in a live region; an answer is told apart by words;
- no line has a number or a block that passes the level; nothing scrolls sideways; everything to
  press is 44 px high;
- each block's answer has the block's own colour, and every other thing to press one of its own, with
  a picture; no answer about the mat is green or red; the words read at 4.5:1 on all of them;
- "Take this to my own AI" is in every step, greyed with its reason before the first answer; then it
  opens Ask your own AI on what went wrong, with what the child found in the box for their own
  thinking, to change; it is there from the Ask button too, after the helper is closed, and goes
  with the run it was about; what the child typed stays;
- before the next run it asks what the child expects, beside Run, never holding Run back, and says
  afterwards whether it was so; after the pass it asks why it works, keeps the words through a
  reload, and shows them again on another day;
- Run and a changed block end its search, with no worker left; a run is the same run after it as
  before it;
- a program it finds nothing for: it says that it does not know, and gives a smaller piece;
- in a loop (2-1): each block in its own words only, the block inside it that glows, the round of the
  child's run it is about, and the loop's first round as the smaller piece when it does not know;
- how long a whole search takes in this browser, on unit 1's levels and one with a loop;
- no page errors, and no request to another origin.

Usage: learn_coach.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import colorsys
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-coach-")
PROGRESS, LOCALE, THEME = "matpilot.learn.progress.v1", "matpilot.locale.v1", "matpilot.theme.v1"
# Levels with the helper and without it, one of each kind (src/lib/learn/coach/scope.ts).
COACHED = ("moves-1", "moves-10", "loops-1", "sensors-2")
WITHOUT = ("moves-4", "moves-7", "moves-11", "claw-1", "team-1", "vacuum-2", "ai-answer-1")
results = []

# Words of the page to look for, in each language (src/lib/i18n/en.ts, th.ts, "coach.*").
SAYS = {
    "en": {"soon": "Answer the first question", "told": ["from block 2 (", "at block 1 (", "on the robot’s left", "think about the robot’s own left and right", "cannot put it into words"], "check": "from what you pressed",
           "ask": "Help me think", "honest": ["on this device", "send nothing", "rules that people wrote", "I can be wrong"],
           "press": "Press Run first", "playing": "still driving", "first": "from which block",
           "idea": "left and right belong to the robot", "right": "That is what you expected", "why": "why did it work"},
    "th": {"soon": "ตอบคำถามแรกก่อน", "told": ["บล็อกที่ 2 (", "บล็อกที่ 1 (", "ทางซ้ายของหุ่น", "ซ้ายกับขวาของหุ่น", "พูดออกมาเป็นคำไม่ถูก"], "check": "จากที่คุณกด",
           "ask": "ช่วยคิดหน่อย", "honest": ["อยู่ในเครื่องนี้", "ไม่ส่งอะไรออกไปไหน", "กฎที่คนเขียนไว้", "ฉันผิดได้"],
           "press": "กด Run ก่อน", "playing": "หุ่นยังวิ่งไม่จบ", "first": "ตั้งแต่บล็อกไหน",
           "idea": "ซ้ายกับขวาเป็นของหุ่น", "right": "เป็นอย่างที่คุณคิดไว้", "why": "ทำไมถึงได้ผล"},
}

# Counts the simulation's workers that are alive, and those ever made. With window.__slow, each
# starts that many ms late: a search on a slow device, long enough to do something during it.
WORKERS = """(() => { const Real = window.Worker; window.__made = 0; window.__alive = 0; window.__slow = 0;
  window.Worker = class extends Real {
    constructor(...args) { super(...args); window.__made += 1; window.__alive += 1; this.on = true; }
    postMessage(...args) { setTimeout(() => { if (this.on) super.postMessage(...args); }, window.__slow); }
    terminate() { if (this.on) { this.on = false; window.__alive -= 1; } super.terminate(); } }; })()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def move(amount, unit="MM"):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": unit},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": amount}}}}}


def turn(angle):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": angle}}}}}


def repeat(times, *blocks):
    """"repeat ... times do", with the blocks inside it."""
    inside = None
    for index, block in reversed(list(enumerate(blocks))):
        inside = {**block, "id": f"in{index + 1}", **({"next": {"block": inside}} if inside else {})}
    return {"type": "controls_repeat_ext", "inputs": {
        "TIMES": {"shadow": {"type": "math_number", "fields": {"NUM": times}}}, "DO": {"block": inside}}}


def program(*blocks):
    """A program under "when the program starts", the blocks one after another."""
    chained = None
    for index, block in reversed(list(enumerate(blocks))):
        chained = {**block, "id": f"b{index + 1}", **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}]}}


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText ?? ''") or ""


def attr(page, testid, name):
    return page.eval(f"{T(testid)}?.getAttribute({json.dumps(name)}) ?? null")


def there(page, testid):
    return page.eval(f"!!{T(testid)}")


def press(page, testid):
    page.eval(f"{T(testid)}.click()")
    page.wait(0.25)


def key(page, name, code=None):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": code or {"Enter": 13, "Tab": 9, "Escape": 27}[name],
                                             **({"text": "\r"} if name == "Enter" and kind == "keyDown" else {})})
    page.wait(0.25)


def focused(page):
    return page.eval("document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null")


def size(page, width, theme="light"):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": 800 if width > 600 else 844, "deviceScaleFactor": 1, "mobile": width < 600})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": theme}, {"name": "prefers-reduced-motion", "value": "reduce"}]})


def shot(page, name):
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def open_level(page, level, blocks=None, locale="en"):
    """A level with `blocks` as the program kept in it, in a browser with nothing else kept."""
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.eval("localStorage.setItem('matpilot.blockHelp.touchHint.v1', '1')")  # the one-time tip lies over a phone's page
    if blocks is not None:
        kept = {"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": program(*blocks)}}}
        page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(kept))})")
    page.go(f"{BASE}/learn/{level}")
    ready(page)


def ready(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled"
               f" && !!document.querySelector('.learn-workspace .blocklyDraggable')", timeout=180)
    page.wait(1)


def run(page):
    """Presses Run and goes to the end of the playback; the result's words and outcome. The page
    itself presses the button to the end: on a slow machine a short drive is over between this
    script's seeing the button and pressing it."""
    page.eval(f"""(() => {{
        window.__drove = false;
        const look = () => {{
          const skip = {T('learn-skip')};
          if (!skip) return requestAnimationFrame(look);
          window.__drove = true;
          skip.click();
        }};
        {T('learn-run')}.click();
        look();
    }})()""")
    page.until("window.__drove", timeout=120)
    page.until(f"!!{T('learn-result')}", timeout=60)
    page.wait(0.5)
    return {"result": attr(page, "learn-result", "data-result"), "text": text(page, "learn-result")}


FIELD = """(() => [...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas .blocklyEditableField')]
  .find((el) => el.textContent.replace(/\\s/g, ' ').trim() === %s && !el.closest('.blocklyFlyout')))()"""


def soon(page, expression, timeout=8):
    """Whether it comes true in that time: a slow machine's page answers late, and is still right."""
    try:
        page.until(expression, timeout=timeout)
    except TimeoutError:
        return False
    return True


def turn_to(page, old, new, side=None, degrees=None):
    """Turns a turn block another way, as a child does: "right 45°" is pressed, then ↶ left or a
    number of degrees in its picker. `old` and `new` are what the block shows."""
    at = FIELD % json.dumps(old)
    page.eval(f"{at}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(at)
    page.until("!!document.querySelector('.mp-turn-picker')", timeout=10)
    if side is not None:
        page.click(f"document.querySelectorAll('.mp-turn-way button')[{side}]")
    if degrees is not None:
        page.eval("document.querySelector('.mp-turn-degrees').focus()")
        page.eval("document.querySelector('.mp-turn-degrees').select()")
        page.send("Input.insertText", {"text": str(degrees)})
    key(page, "Escape")
    page.wait(0.4)
    return soon(page, f"!!{FIELD % json.dumps(new)}")


LEFT = 0


def stage(page):
    return attr(page, "coach-talk", "data-stage")


def lines(page):
    """[who, which line, its words] of the conversation so far."""
    return page.eval(f"[...{T('coach-lines')}.querySelectorAll('p')].map((p) => [p.dataset.by, p.dataset.line, p.innerText])")


def keys(page):
    return [line[1] for line in lines(page)]


def small(page):
    """What there is to press under 44 px high in the helper and beside Run, and typed in under 16 px."""
    return page.eval("""[...document.querySelectorAll('.coach button, .coach summary, .coach-beside button')]
      .filter((el) => el.offsetParent && el.getBoundingClientRect().height < 43.5).map((el) => el.innerText)
      .concat([...document.querySelectorAll('.coach textarea')].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map(() => 'textarea'))""")


def fits(page):
    return page.eval("document.documentElement.scrollWidth <= window.innerWidth")


def gives_away(page):
    """What the helper's own lines hold that passes 1-3: a number that is no block's, "left", ..."""
    said = [line for line in lines(page) if line[0] == "helper"]
    bad = [line for line in said if re.search(r"\d", re.sub(r"\b[12]\b", "", line[2]))]
    return bad + [line for line in said if re.search(r"-?45|570|turn left|เลี้ยวซ้าย|หันซ้าย", line[2])]


def glows(page):
    """The blocks that glow as Step by step's do."""
    return page.eval("""[...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas .blocklyDraggable')]
      .filter((el) => /mp-step/.test(el.getAttribute('class'))).map((el) => el.dataset.id)""")


def in_view(page, testid):
    """Whether the newest thing said, its first line at least, and the button are in view."""
    return page.eval(f"""(() => {{ const all = [...{T('coach-lines')}.querySelectorAll('p')];
      const line = all[all.findLastIndex((p) => p.dataset.by === 'child') + 1].getBoundingClientRect();
      const button = {T(testid)}.getBoundingClientRect();
      const top = {T('coach')}.closest('.learn-brief')?.getBoundingClientRect().top ?? 0; // on a phone it is under the robot
      return line.top >= Math.max(0, top) - 1 && button.bottom <= window.innerHeight + 1; }})()""")


def robot_above(page):
    """How much of the robot's mat is in view above the conversation, in px (a phone's page)."""
    return page.eval(f"""(() => {{ const mat = {T('mat-3d')}.getBoundingClientRect(), talk = {T('coach-talk')}.getBoundingClientRect();
      return talk.top >= mat.bottom - 1 ? Math.round(Math.min(mat.bottom, window.innerHeight) - Math.max(mat.top, 0)) : -1; }})()""")


def the_time(page):
    """The moment of the run the mat shows, in ms."""
    return page.eval(f"Number({T('coach')}.dataset.time)")


def everywhere(page, name):
    check(f"{name}: nothing scrolls sideways", fits(page), page.eval("document.documentElement.scrollWidth"))
    check(f"{name}: everything to press is 44 px high", not small(page), small(page))


# The colours of what can be pressed in the conversation: [data-testid, background, border, words].
COLOURS = """[...document.querySelectorAll('.coach-talk .coach-choice')].map((e) => {
  const s = getComputedStyle(e); return [e.dataset.testid, s.backgroundColor, s.borderTopColor, s.color, !!e.querySelector('svg')]; })"""


def rgb(colour):
    return [float(n) for n in re.findall(r"[\d.]+", colour)[:3]]


def contrast(a, b):
    light = lambda c: sum(k * (v / 3294.6 if v <= 10.31 else ((v / 255 + 0.055) / 1.055) ** 2.4) for k, v in zip((0.2126, 0.7152, 0.0722), rgb(c)))
    low, high = sorted((light(a), light(b)))
    return (high + 0.05) / (low + 0.05)


def coloured(page, name, block=False):
    """Everything to press here has a colour of its own, on which its words read."""
    found = [each for each in page.eval(COLOURS) if each[0] != "coach-done"]
    pale = [(each[0], round(contrast(each[1], each[3]), 2)) for each in found if contrast(each[1], each[3]) < 4.5]
    check(f"{name}: the words read at 4.5:1 on every colour", found and not pale, pale)
    looks = [each for each in found if each[0].startswith("coach-look-")]
    check(f"{name}: each answer about the mat has its own colour and picture", len({each[2] for each in looks}) == len(looks) and all(each[4] for each in looks), looks)
    def red_or_green(colour):
        hue, _, much = colorsys.rgb_to_hls(*(part / 255 for part in rgb(colour)))
        return much > 0.25 and (hue * 360 < 18 or hue * 360 > 342 or 80 < hue * 360 < 165)

    check(f"{name}: none of them is green or red", not [each for each in looks if red_or_green(each[2])], looks)
    if block:
        mine = page.eval("document.querySelector('.blocklyDraggable[data-id=\"b1\"] > .blocklyPath')?.getAttribute('fill') ?? ''")
        shown = [each[1] for each in found if each[0] == "coach-block"]
        check(f"{name}: a block's answer has the block's own colour", mine and rgb(shown[0]) == [int(mine[n:n + 2], 16) for n in (1, 3, 5)], (mine, shown))


def close_ask(page):
    key(page, "Escape")
    page.until(f"!{T('ask-ai')}", timeout=10)


def take_to_ai(page, name, says):
    """What the child found, in the box for their own thinking of Ask your own AI."""
    page.eval(f"{T('coach-to-ai')}.focus()")
    key(page, "Enter")
    page.until(f"!!{T('ask-ai')} && !{T('ask-ai-copy')}.disabled", timeout=60)
    page.wait(0.3)
    box = page.eval(f"{T('ask-ai-think')}.value")
    check(f"{name}: it opens Ask your own AI on what went wrong", page.eval(f"{T('ask-ai-kind-wrong')}.checked"))
    check(f"{name}: what the child found is in the box for their own thinking", all(each in box for each in says["told"]), box)
    check(f"{name}: and says that the helper wrote it, to change", says["check"] in text(page, "ask-ai-think-hint"), text(page, "ask-ai-think-hint"))
    check(f"{name}: the whole text ends with it", page.eval(f"{T('ask-ai-text')}.value").rstrip().endswith(box), page.eval(f"{T('ask-ai-text')}.value")[-300:])
    check(f"{name}: no found value in it", "45" not in re.sub(r"\([^)]*\)", "", box), box)
    check(f"{name}: the box shows all of it", page.eval(f"{T('ask-ai-think')}.scrollHeight <= {T('ask-ai-think')}.clientHeight + 60"))
    shot(page, f"{name.replace(' ', '-').replace(',', '')}-in-the-dialog")
    close_ask(page)
    check(f"{name}: closed, the focus is back on its button", focused(page) == "coach-to-ai", focused(page))


def before_a_run(page, name, says):
    check(f"{name}: the button is there before a run, greyed, with why as its tooltip",
          says["ask"] in (attr(page, "coach-ask", "aria-label") or text(page, "coach-ask")) and attr(page, "coach-ask", "aria-disabled") == "true"
          and says["press"] in (attr(page, "coach-ask", "title") or ""), attr(page, "coach-ask", "title"))
    check(f"{name}: and it says so nowhere until it is pressed", text(page, "coach-off") == "")
    press(page, "coach-ask")
    check(f"{name}: pressed, it says why in words, and opens nothing",
          says["press"] in text(page, "coach-off") and stage(page) == "closed", text(page, "coach-off"))
    press(page, "coach-what")
    what = text(page, "coach-what-text")
    check(f"{name}: What is it? says what it is made of, that it sends nothing, and that it can be wrong",
          attr(page, "coach-what", "aria-expanded") == "true" and all(each in what for each in says["honest"]), what)
    page.eval(f"{T('coach-what-text')}.scrollIntoView({{ block: 'center' }})")
    everywhere(page, f"{name}, what it is")
    shot(page, f"{name.replace(' ', '-')}-0-what")
    press(page, "coach-what")


def conversation(page, locale, width, theme):
    """1-3 with a turn the wrong way: every step, what the child expects, the pass and the reason."""
    name, says = f"{locale} {width} {theme}", SAYS[locale]
    pic = name.replace(" ", "-")
    size(page, width, theme)
    open_level(page, "moves-3", [turn(45), move(570)], locale)
    page.eval(WORKERS)
    before_a_run(page, name, says)
    out = run(page)
    check(f"{name}: the run does not pass, and the helper does not open by itself",
          out["result"] == "fail" and stage(page) == "closed" and attr(page, "coach-ask", "aria-disabled") == "false", out)
    check(f"{name}: nothing is asked beside Run before the help", text(page, "coach-expected") == "" and not there(page, "coach-expects-yes"))
    end = the_time(page)

    # Step 1: it asks. With the keyboard from here to the end.
    page.eval(f"{T('coach-ask')}.focus()")
    key(page, "Enter")
    page.wait(0.4)
    check(f"{name}: 1. it asks first, and points at nothing", keys(page) == ["first"] and stage(page) == "ask"
          and says["first"] in lines(page)[0][2] and not glows(page), (keys(page), glows(page)))
    check(f"{name}: 1. the answers are the program's blocks and Not sure",
          page.eval(f"document.querySelectorAll('[data-testid=coach-block]').length") == 2 and there(page, "coach-unsure"))
    check(f"{name}: 1. the focus is on the first answer, and the words are in a live region",
          focused(page) == "coach-block" and attr(page, "coach-lines", "aria-live") == "polite", focused(page))
    coloured(page, f"{name}, step 1", block=True)
    check(f"{name}: 1. taking it to their own AI is there, greyed, with why",
          attr(page, "coach-to-ai", "aria-disabled") == "true" and says["soon"] in attr(page, "coach-to-ai", "title"))
    page.eval(f"{T('coach-to-ai')}.click()")
    page.wait(0.2)
    check(f"{name}: 1. pressed, it says why in words, and opens nothing", says["soon"] in text(page, "coach-to-ai-off") and not there(page, "ask-ai"))
    page.eval(f"{T('coach-block')}.focus()")
    everywhere(page, f"{name}, step 1")
    shot(page, f"{pic}-1-asks")
    key(page, "Tab")
    key(page, "Enter")  # The second block: not where the mistake is.
    page.until(f"{T('coach-talk')}.dataset.stage === 'look'", timeout=60)

    # Step 2: it points, and asks what is there.
    page.wait(1)
    said = keys(page)
    check(f"{name}: 2. it points at the turn, not at the block the child named, and asks where to",
          [each for each in said if each != "trying"] == ["first", "block", "other", "sideBefore"], said)
    check(f"{name}: 2. the block glows, and the robot stands where it was as the block began",
          glows(page) == ["b1"] and the_time(page) < end / 10, (glows(page), the_time(page), end))
    check(f"{name}: 2. the focus is on the first answer", focused(page) == "coach-look-ahead", focused(page))
    check(f"{name}: 2. I see it differently is there", there(page, "coach-differ"))
    mat, panel = page.rect(T("mat-3d")), page.rect(T("coach-talk"))
    if width > 600:
        check(f"{name}: 2. the mat and the question are in view together",
              mat[1] < 700 and panel[1] + panel[3] <= 801, (mat, panel))
    else:
        newest = page.rect("document.querySelector('.coach-line-helper:nth-last-of-type(1)')")
        check(f"{name}: 2. the question is in view, and the robot above it",
              0 <= newest[1] < 844 and robot_above(page) > 120, (newest, panel, mat))
    coloured(page, f"{name}, step 2")
    everywhere(page, f"{name}, step 2")
    shot(page, f"{pic}-2-points")
    press(page, "coach-look-right")
    check(f"{name}: 2. a wrong look is asked again, kindly, and is no dead end",
          keys(page)[-1] == "lookSide" and there(page, "coach-look-left") and there(page, "coach-more"), keys(page))
    press(page, "coach-look-left")
    check(f"{name}: 2. a right look: read the block again", keys(page)[-1] == "yes" and there(page, "coach-got") and there(page, "coach-differ"))
    shot(page, f"{pic}-3-looked")

    # Steps 3 and 4: one idea, then another example, then no more.
    press(page, "coach-more")
    idea = lines(page)[-1]
    check(f"{name}: 3. it names one idea", idea[1] == "idea.turn" and says["idea"] in idea[2] and there(page, "coach-differ"), idea)
    check(f"{name}: 3. what it says and the answers are in view", in_view(page, "coach-more"))
    if width < 900:
        check(f"{name}: 3. on a phone the robot is in view above it", robot_above(page) > 120, robot_above(page))
    everywhere(page, f"{name}, step 3")
    shot(page, f"{pic}-4-idea")
    press(page, "coach-more")
    check(f"{name}: 4. another example, and it stops: nothing asks for more",
          keys(page)[-2:] == ["like.turn", "end"] and not there(page, "coach-more") and there(page, "coach-differ") and there(page, "coach-done"), keys(page))
    check(f"{name}: 4. what it says and the answers are in view", in_view(page, "coach-done"))
    if width < 900:
        check(f"{name}: 4. on a phone the robot is in view above it", robot_above(page) > 120, robot_above(page))
        # A phone folds what was said before the newest answer; one press shows it again.
        shown = lambda: page.eval(f"[...{T('coach-lines')}.querySelectorAll('p')].filter((p) => p.offsetHeight > 0).length")
        folded = shown()
        check(f"{name}: only the newest answer and what follows it are shown", folded == 3 < len(lines(page)), (folded, len(lines(page))))
        press(page, "coach-before")
        check(f"{name}: Show what we said before shows all of it, and is put away",
              shown() == len(lines(page)) and not there(page, "coach-before") and focused(page) == "coach-talk", (shown(), focused(page)))
    else:
        check(f"{name}: a wide window shows all that was said", not there(page, "coach-before"))
    everywhere(page, f"{name}, step 4")
    check(f"{name}: the child's answers are told apart by words, not by colour",
          all(re.match(r"\S+:? ", line[2]) and line[2].split()[0] == lines(page)[1][2].split()[0] for line in lines(page) if line[0] == "child"))
    check(f"{name}: no line gives the answer away", not gives_away(page), gives_away(page))
    shot(page, f"{pic}-5-example")

    coloured(page, f"{name}, step 4")
    take_to_ai(page, f"{name}, to their own AI", says)

    # What the child expects, beside Run.
    check(f"{name}: what do you expect? is asked beside Run, and Run does not wait for it",
          there(page, "coach-expects-yes") and page.eval(f"!{T('learn-run')}.disabled && {T('learn-run')}.getAttribute('aria-disabled') !== 'true'"))
    near = page.eval(f"Math.abs({T('coach-expects-yes')}.getBoundingClientRect().top - {T('learn-run')}.getBoundingClientRect().bottom)")
    check(f"{name}: near Run", near < 200, near)
    page.eval(f"{T('coach-done')}.focus()")
    key(page, "Enter")
    check(f"{name}: closed, the focus goes back to its button, and no block glows",
          stage(page) == "closed" and focused(page) == "coach-ask" and not glows(page), (stage(page), focused(page), glows(page)))
    press(page, "coach-expects-yes")
    check(f"{name}: the answer is pressed", attr(page, "coach-expects-yes", "aria-pressed") == "true" and attr(page, "coach-expects-no", "aria-pressed") == "false")
    page.eval(f"{T('learn-run')}.scrollIntoView({{ block: 'center' }})")
    everywhere(page, f"{name}, what do you expect")
    shot(page, f"{pic}-6-expects")
    check(f"{name}: the turn is mended by the child", turn_to(page, "right 45°", "left 45°", side=LEFT))
    check(f"{name}: a changed program: greyed, with why", attr(page, "coach-ask", "aria-disabled") == "true" and says["press"] in attr(page, "coach-ask", "title"))
    out = run(page)
    check(f"{name}: it passes, and the page says that it is what was expected",
          out["result"] == "pass" and says["right"] in text(page, "coach-expected"), (out["result"], text(page, "coach-expected")))
    check(f"{name}: after a pass the button is greyed", attr(page, "coach-ask", "aria-disabled") == "true")
    check(f"{name}: and it asks why it works", there(page, "coach-why") and says["why"] in page.eval("document.querySelector('.coach-why')?.innerText ?? ''"))
    words = "It turned the wrong way, so I made it turn to the other side." if locale == "en" else "มันหันผิดทาง เลยให้มันหันไปอีกข้าง"
    page.eval(f"{T('coach-why')}.focus()")
    page.send("Input.insertText", {"text": words})
    page.wait(0.4)
    page.eval(f"{T('coach-why')}.scrollIntoView({{ block: 'center' }})")
    everywhere(page, f"{name}, why it works")
    shot(page, f"{pic}-7-why")
    kept = page.eval(f"JSON.parse(localStorage.getItem({json.dumps(PROGRESS)})).levels['moves-3']")
    check(f"{name}: the words are kept with the learner's progress, beside the stars", kept.get("reason") == words and kept.get("stars") == 3, kept)
    page.send("Page.reload")
    page.wait(1)
    ready(page)
    check(f"{name}: after a reload they are there to read, folded away, and nothing is asked",
          page.eval(f"{T('coach-why-kept')}?.open === false && {T('coach-why')}?.value === {json.dumps(words)}") and stage(page) == "closed")


def after_the_helper(page):
    """What the helper wrote stays for the run it was about, beside what the child typed."""
    size(page, 1280)
    open_level(page, "moves-3", [turn(45), move(570)])
    run(page)
    wait = lambda: page.until(f"!!{T('ask-ai')} && !{T('ask-ai-copy')}.disabled", timeout=60)
    box = lambda: page.eval(f"{T('ask-ai-think')}.value")
    press(page, "ask-ai-open")
    wait()
    page.eval(f"{T('ask-ai-think')}.focus()")
    page.send("Input.insertText", {"text": "My own words."})
    close_ask(page)
    press(page, "coach-ask")
    press(page, "coach-unsure")
    page.until(f"{T('coach-talk')}.dataset.stage === 'look'", timeout=60)
    press(page, "coach-close")
    press(page, "ask-ai-open")
    wait()
    check("the helper closed, Ask your own AI still has what was found, under the child's own words",
          box().startswith("My own words.\nI am not sure from which block") and "at block 1 (" in box(), box())
    page.eval(f"{T('ask-ai-think')}.focus(); {T('ask-ai-think')}.setSelectionRange(0, 0)")
    page.send("Input.insertText", {"text": "First: "})
    close_ask(page)
    press(page, "ask-ai-open")
    wait()
    check("it is written in once: opening it again changes nothing", box().startswith("First: My own words.\nI am not sure") and box().count("I am not sure") == 1, box())
    close_ask(page)
    run(page)
    press(page, "ask-ai-open")
    wait()
    check("after another run it is gone, and the child's own words are not", box() == "First: My own words.", box())
    close_ask(page)


def other_ways(page):
    """The ends that are not step 4, on 1-3: another view, a changed block, Run, and not knowing."""
    size(page, 1280)
    wrong = [turn(45), move(570)]
    open_level(page, "moves-3", wrong)
    page.eval(WORKERS)
    first = run(page)
    before = {"text": first["text"], "end": the_time(page), "made": page.eval("window.__made")}
    press(page, "coach-ask")
    press(page, "coach-unsure")
    page.until(f"{T('coach-talk')}.dataset.stage === 'look'", timeout=60)
    check("not sure: let us look together", "together" in keys(page), keys(page))
    press(page, "coach-differ")
    check("I see it differently: the child decides, and it is over", keys(page)[-2:] == ["differ", "free"] and stage(page) == "over", keys(page))
    # The last try's worker goes a moment after the words change.
    page.eval("""(async () => { const began = performance.now();
      while (window.__alive && performance.now() - began < 5000) await new Promise((go) => setTimeout(go, 50)); })()""")
    check("the search used one worker a try, and left none", page.eval("window.__alive") == 0 and page.eval("window.__made") > before["made"],
          page.eval("[window.__made, window.__alive]"))
    press(page, "coach-expects-no")
    again = run(page)
    check("the same program runs the same after the help as before it",
          again["text"] == before["text"] and the_time(page) == before["end"], (again["text"], the_time(page), before))
    check("expected not to pass, and it did not: as expected", SAYS["en"]["right"] in text(page, "coach-expected") and "not what" not in text(page, "coach-expected"))

    # A changed block, and Run, while it is still trying: many tries, because a move that is not in
    # millimetres cannot be worked out on paper (src/lib/learn/coach/reckon.ts).
    open_level(page, "moves-10", [turn(-45), move(290), turn(90), move(1, "ROTATIONS")])
    page.eval(WORKERS)
    run(page)
    page.eval("window.__slow = 700")
    press(page, "coach-ask")
    page.until("window.__alive > 0", timeout=20)
    press(page, "coach-unsure")
    check("faster than the search: it says that it is still trying", keys(page) == ["first", "unsure", "trying"] and stage(page) == "wait", keys(page))
    shot(page, "trying")
    check("a block is changed while it tries", turn_to(page, "right 90°", "right 80°", degrees=80))
    soon(page, f"{T('coach-talk')}.dataset.stage === 'over'")
    made = page.eval("window.__made")
    check("it says so and stops at once", keys(page)[-1] == "changed" and stage(page) == "over" and page.eval("window.__alive") == 0 and made < 40,
          (keys(page), made))
    page.wait(2)
    check("nothing more is tried", page.eval("window.__made") == made)
    page.eval("window.__slow = 0")
    run(page)
    page.eval("window.__slow = 700")
    press(page, "coach-ask")
    page.until("window.__alive > 0", timeout=20)
    made = page.eval("window.__made")
    # The page notes what it shows while the robot drives: on a slow machine the drive is over
    # before this script has asked twice.
    page.eval(f"""(() => {{
        window.__driving = null;
        const look = () => {{
          if ({T('learn-skip')}) {{
            const ask = {T('coach-ask')};
            window.__driving = [ask.getAttribute('aria-disabled'), ask.title];
          }}
          requestAnimationFrame(look);
        }};
        look();
        window.__slow = 0;
        {T('learn-run')}.click();
    }})()""")
    page.until("window.__driving?.[0] === 'true'", timeout=120)
    check("Run ends the conversation and the search; the robot drives", stage(page) == "closed" and page.eval("window.__alive") == 0
          and page.eval("window.__made") <= made + 2, (stage(page), made, page.eval("[window.__made, window.__alive]")))
    driving = page.eval("window.__driving")
    check("while the robot drives the button is greyed, with why", driving[0] == "true" and SAYS["en"]["playing"] in driving[1], driving)
    page.eval(f"{T('learn-skip')}?.click()")

    # Nothing one change mends: it says so.
    open_level(page, "moves-10", [turn(90), move(100), turn(20)])
    run(page)
    press(page, "coach-ask")
    press(page, "coach-unsure")
    page.until(f"{T('coach-talk')}.dataset.stage === 'over'", timeout=60)
    check("it does not know, says so, and gives a smaller piece with its block marked",
          keys(page)[-1] == "lostTwo" and glows(page) == ["b2"], (keys(page), glows(page)))
    shot(page, "does-not-know")

    # An empty program.
    open_level(page, "moves-3")
    press(page, "learn-run")
    page.wait(3)
    check("an empty program: greyed", attr(page, "coach-ask", "aria-disabled") == "true", attr(page, "coach-ask", "title"))


def inside_a_loop(page):
    """2-1 with the turn in the loop the wrong way: the blocks inside count, each in its own words."""
    for locale, width in (("en", 1280), ("th", 390)):
        name = f"in a loop, {locale} {width}"
        size(page, width)
        open_level(page, "loops-1", [repeat(4, move(350), turn(90))], locale)
        out = run(page)
        end = the_time(page)
        press(page, "coach-ask")
        answers = page.eval("[...document.querySelectorAll('[data-testid=coach-block]')].map((b) => b.innerText.replace(/\\s+/g, ' '))")
        check(f"{name}: three blocks to press, the loop in its own words only", out["result"] == "fail" and len(answers) == 3
              and "4" in answers[0] and "350" not in answers[0] and "350" in answers[1] and "90" in answers[2], answers)
        shot(page, f"loop-{locale}-1-asks")
        press(page, "coach-unsure")
        page.until(f"['look', 'over'].includes({T('coach-talk')}.dataset.stage)", timeout=60)
        page.wait(1)
        last = lines(page)[-1]
        check(f"{name}: it points at the turn inside the loop: block 3, which glows",
              last[1] == "sideBefore" and "3" in last[2] and glows(page) == ["in2"], (last, glows(page)))
        check(f"{name}: at the first round of the run", 0 < the_time(page) < end / 4, (the_time(page), end))
        check(f"{name}: the flag it did not reach is on the robot's left: a true answer", there(page, "coach-look-left"))
        press(page, "coach-look-left")
        check(f"{name}: a right look", keys(page)[-1] == "yes", keys(page))
        press(page, "coach-more")
        press(page, "coach-more")
        check(f"{name}: one idea, one example, and it stops", keys(page)[-4:] == ["idea.turn", "more", "like.turn", "end"], keys(page))
        said = [line[2] for line in lines(page) if line[0] == "helper"]
        check(f"{name}: no line has a number but the block's", not [each for each in said if re.search(r"\d", each.replace("3", ""))], said)
        everywhere(page, name)
        shot(page, f"loop-{locale}-2-end")

    # Only a loop, and nothing one change mends: its first round is the piece to look at.
    size(page, 1280)
    open_level(page, "loops-2", [repeat(2, turn(120), move(60), turn(20))])
    run(page)
    end = the_time(page)
    press(page, "coach-ask")
    press(page, "coach-unsure")
    page.until(f"['look', 'over'].includes({T('coach-talk')}.dataset.stage)", timeout=60)
    page.wait(1)
    check("it does not know: the loop's first round is the smaller piece", keys(page)[-1] == "lostRound" and glows(page) == ["b1"]
          and 0 < the_time(page) < end * 0.75, (keys(page), glows(page), the_time(page), end))
    shot(page, "loop-does-not-know")


def the_blocks_language(page):
    """The Thai page with the blocks in English, then in Thai: the helper names them as they are."""
    open_level(page, "moves-3", [turn(45), move(570)], "th")
    run(page)
    press(page, "coach-ask")
    answers = page.eval("[...document.querySelectorAll('[data-testid=coach-block]')].map((b) => b.innerText)")
    check("Thai page, English blocks: named as they are shown", len(answers) == 2 and "turn" in answers[0] and "move" in answers[1], answers)
    page.eval(f"{T('block-words')}?.click()")
    page.wait(3)
    answers = page.eval("[...document.querySelectorAll('[data-testid=coach-block]')].map((b) => b.innerText)")
    check("and in Thai once the blocks are", len(answers) == 2 and "turn" not in answers[0] and "move" not in answers[1] and "45" in answers[0], answers)
    shot(page, "th-blocks")


def scripts_with(page, needle):
    """How many of the page's scripts hold these words."""
    return page.eval(f"""Promise.all([...new Set(performance.getEntriesByType('resource').map((r) => r.name))]
      .filter((url) => /\\.js(\\?|$)/.test(url)).map((url) => fetch(url).then((r) => r.text()).then((t) => t.includes({json.dumps(needle)}))))
      .then((found) => found.filter(Boolean).length)""")


def where_it_is(page):
    size(page, 1280)
    for level in WITHOUT:
        page.go(f"{BASE}/docs")
        page.eval("localStorage.clear()")
        page.go(f"{BASE}/learn/{level}")
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=180)
        page.wait(1.5)
        found = scripts_with(page, "coach-unsure")
        check(f"{level}: no thinking helper, and none of it loaded", not page.eval("!!document.querySelector('.coach, .coach-beside, .coach-ask')") and found == 0, found)
    for level in COACHED:
        open_level(page, level)
        check(f"{level}: the button is there", attr(page, "coach-ask", "aria-disabled") == "true", attr(page, "coach-ask", "title"))
    page.go(f"{BASE}/docs")
    open_level(page, "moves-3", [turn(45), move(570)])
    run(page)
    count = "performance.getEntriesByType('resource').filter((r) => /\\.js(\\?|$)/.test(r.name)).length"
    before = page.eval(count)
    check("its own part of the page is loaded there", scripts_with(page, "coach-unsure") == 1)
    before = page.eval(count)
    press(page, "coach-ask")
    page.until(f"{count} > {before}", timeout=20)
    check("the search is loaded only once it is asked", page.eval(count) > before)


# A program that does not pass, for some levels. In 1-2 and 1-5 more than one thing is wrong.
MISTAKES = {
    "moves-1": [move(100)],
    "moves-2": [move(200)],
    "moves-3": [turn(45), move(570)],
    "moves-5": [turn(45), move(420), turn(-90), move(420)],
    "moves-6": [move(400), turn(90), move(400)],
    "moves-8": [move(500), turn(90), move(100)],
    "moves-10": [turn(-45), move(290), turn(90), move(290), turn(90), move(290), turn(90), move(290)],
    "loops-1": [repeat(3, move(350), turn(90))],
}


def how_long(page):
    """From the press to the end of the whole search, for a child who is not sure at once."""
    size(page, 1280)
    took = {}
    for level, blocks in MISTAKES.items():
        open_level(page, level, blocks)
        page.eval(WORKERS)
        out = run(page)
        made = page.eval("window.__made")
        ms = page.eval(f"""(async () => {{ const began = performance.now(); {T('coach-ask')}.click();
          for (;;) {{ await new Promise((go) => setTimeout(go, 20));
            const unsure = {T('coach-unsure')}; if (unsure) {{ unsure.click(); break; }} }}
          while (!['look', 'over'].includes({T('coach-talk')}.dataset.stage)) {{
            if (performance.now() - began > 40000) return null; await new Promise((go) => setTimeout(go, 20)); }}
          return Math.round(performance.now() - began); }})()""")
        runs = page.eval("window.__made") - made
        took[level] = ms
        print(f"     {level}: {ms} ms, {runs} runs, then {keys(page)[-1]}", flush=True)
        check(f"{level}: the search ends within its 20 s", out["result"] == "fail" and ms is not None and ms < 22000, (out["result"], ms))
    print(f"     whole searches: {sorted(value for value in took.values() if value)} ms", flush=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9391"))
    profile = tempfile.mkdtemp(prefix="learn-coach-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    started = time.time()
    try:
        page = dp.open_page(port)
        where_it_is(page)
        for locale, width, theme in (("en", 1280, "light"), ("th", 390, "light"), ("en", 390, "dark"), ("th", 1280, "dark")):
            conversation(page, locale, width, theme)
        after_the_helper(page)
        other_ways(page)
        inside_a_loop(page)
        the_blocks_language(page)
        how_long(page)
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
