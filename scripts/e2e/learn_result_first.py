#!/usr/bin/env python3
"""End-to-end check that a Learn level says what a run was right under its goal, on the built site,
in headless Chromium, at 1280 × 800 and 390 × 844, in English and Thai (src/lib/learn/result-place.ts):

- beside the robot (a laptop), before a run: nothing under the goal but what was there;
- after an error, a run that missed its goal, and a pass: the result is the next thing under the
  goal, before Watch how to pass, the real mat, the hints and Ask your own AI, on the page as for the
  eye, and all of it (what to try, the way to the next level) is in the window without scrolling;
- the robot, Run and the blocks do not move, nor does the window; only the level's own column
  scrolls, also back up from the hints;
- the sign over the robot says only Try again when the panel says why the robot stopped, and what
  was missed when there is no panel;
- a run that did not start says why in the same place; an AI's program that was judged too;
- on a phone the parts keep their places, and the sign is as short.

Screenshots go to E2E_SHOTS, or a new temporary folder.

Usage: learn_result_first.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

import why_it_stopped as why  # its helpers; its main() is not called
from why_it_stopped import T, check, divide, dp, move, open_level, press, program, results, text, wait_for

SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="result-first-shots-")
LEVEL = "moves-3"
AGAIN = {"en": "Try again", "th": "ลองอีกครั้ง"}


def turn(degrees):
    return {"type": "mp_move_turn", "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


STOPS = program(move(100, "b-move"), divide(0))
MISSES = program(move(100, "b-move"))
PASSES = program(turn(-45), move(570, "b-move"))

# Every part of the level's column, by name, with where it is: in the page's own order.
COLUMN = """(() => {
  const named = { 'learn-story': 'story', 'learn-goal': 'goal', 'learn-result': 'result',
    'learn-real-mat': 'mat', 'learn-hints': 'hints', 'learn-ai': 'asked' };
  const of = (el) => Object.keys(named).filter((name) => el.classList.contains(name)).map((name) => named[name])[0]
    ?? (/^learn-watch/.test(el.dataset.testid ?? '') ? 'watch' : el.getAttribute('role') === 'alert' ? 'alert' : null);
  return [...document.querySelector('.learn-brief').children].map((el) => {
    const box = el.getBoundingClientRect();
    return { part: of(el), top: box.top, bottom: box.bottom, height: box.height };
  }).filter((each) => each.part && each.height > 0);
})()"""

# The robot, Run and the blocks, in the window, and how far the window itself is scrolled and can be.
RIGHT = """(() => ['mat-3d', 'learn-run', 'learn-workspace', 'learn-python'].map((id) => {
  const box = document.querySelector(`[data-testid=${id}]`).getBoundingClientRect();
  return [id, Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)].join(' ');
}).concat(`window ${Math.round(scrollX)} ${Math.round(scrollY)}`, `can scroll by ${document.documentElement.scrollHeight - innerHeight}`))()"""


def order(page):
    return [each["part"] for each in page.eval(COLUMN)]


def inside(page, testid):
    """Whether all of it can be seen now: in the window, and in the level's own column."""
    return page.eval(f"""(() => {{
      const el = {T(testid)};
      if (!el) return 'not there';
      const box = el.getBoundingClientRect();
      const column = el.closest('.learn-brief').getBoundingClientRect();
      const top = Math.max(0, column.top), bottom = Math.min(innerHeight, column.bottom);
      return box.height > 0 && box.top >= top - 1 && box.bottom <= bottom + 1 ? '' : `${{Math.round(box.top)}} to ${{Math.round(box.bottom)}} of ${{Math.round(top)}} to ${{Math.round(bottom)}}`;
    }})()""")


def run(page):
    """Run, by its place in the window (beside the robot nothing need scroll), to the result."""
    page.click(T("learn-run"))
    page.wait(0.3)
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(0.6)


def sign(page):
    said = text(page, "learn-banner") or ""
    return said.split("×")[0].strip()


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def first_under_goal(page, where, after=("watch", "mat", "hints")):
    """The result is the next thing under the goal, on the page and for the eye."""
    parts = page.eval(COLUMN)
    names = [each["part"] for each in parts]
    place = names.index("result") if "result" in names else -1
    check(f"{where}: the result is the next thing under the goal", place > 0 and names[place - 1] == "goal", names)
    if place > 0:
        gap = parts[place]["top"] - parts[place - 1]["bottom"]
        check(f"{where}: right under it", 0 <= gap <= 16, gap)
    check(f"{where}: Watch how to pass, the real mat and the hints come after it",
          all(name in names and names.index(name) > place for name in after), names)
    check(f"{where}: the eye meets them in the page's order", parts == sorted(parts, key=lambda each: each["top"]), parts)
    check(f"{where}: Ask your own AI comes after it",
          page.eval(f"!!({T('learn-result')}.compareDocumentPosition({T('ask-ai-open')}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check(f"{where}: the goal is in view over it", inside(page, "learn-goal") == "", inside(page, "learn-goal"))
    check(f"{where}: all of the result is in view", inside(page, "learn-result") == "", inside(page, "learn-result"))


def laptop(page, locale, theme):
    where = f"1280 {locale} {theme}"
    open_level(page, 1280, 800, locale, LEVEL, {LEVEL: STOPS})
    page.eval(f"localStorage.setItem('matpilot.theme.v1', '{theme}')")
    page.send("Page.reload")
    page.wait(1.0)
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1.0)
    before, right = order(page), page.eval(RIGHT)
    check(f"{where}: before a run, nothing new under the goal", before == ["story", "goal", "watch", "mat", "hints"], before)
    shot(page, f"{where.replace(' ', '-')}-before")

    # 1. It stopped with an error.
    run(page)
    check(f"{where}, an error: the block is found", wait_for(page, f"!!{T('learn-stopped-block')}", timeout=60))
    page.wait(0.8)
    shot(page, f"{where.replace(' ', '-')}-stopped")
    first_under_goal(page, f"{where}, an error")
    check(f"{where}, an error: what to try is in the first window", inside(page, "learn-stopped-try") == "", inside(page, "learn-stopped-try"))
    check(f"{where}, an error: the robot, Run, the blocks and the window did not move", page.eval(RIGHT) == right, (right, page.eval(RIGHT)))
    check(f"{where}, an error: the sign says only Try again", sign(page) == AGAIN[locale] and not page.eval("!!document.querySelector('.learn-banner-hint')"), sign(page))
    gap = page.eval("document.querySelector('.learn-banner-close').getBoundingClientRect().left - document.querySelector('.learn-banner-title').getBoundingClientRect().right")
    check(f"{where}, an error: its × is clear of the words", gap >= 8, gap)
    check(f"{where}, an error: the reason is once in the window", page.eval("document.body.innerText").count(why.SAYS[locale]) == 1)

    # 2. The same again, from the bottom of the level's column.
    page.eval("(() => { const column = document.querySelector('.learn-brief'); column.scrollTop = column.scrollHeight; })()")
    page.wait(0.3)
    far = page.eval("document.querySelector('.learn-brief').scrollTop")
    run(page)
    wait_for(page, f"!!{T('learn-stopped-block')}", timeout=60)
    page.wait(0.8)
    check(f"{where}, from the hints: the column was scrolled", far > 0, far)
    check(f"{where}, from the hints: the goal and the result are back in view",
          inside(page, "learn-goal") == "" and inside(page, "learn-result") == "", (inside(page, "learn-goal"), inside(page, "learn-result")))
    check(f"{where}, from the hints: the robot, Run, the blocks and the window did not move", page.eval(RIGHT) == right, page.eval(RIGHT))

    # 3. Step by step takes the result away, and it comes back in its place.
    page.click(T("learn-step-by-step"))
    check(f"{where}, step by step: no result", wait_for(page, f"!!{T('learn-stepbar')} && !{T('learn-result')}", timeout=60))
    page.click(T("learn-step-done"))
    check(f"{where}, step by step: it comes back under the goal", wait_for(page, f"!!{T('learn-result')}") and inside(page, "learn-result") == "", inside(page, "learn-result"))


def missed_and_passed(page, locale):
    where = f"1280 {locale}"
    open_level(page, 1280, 800, locale, LEVEL, {LEVEL: MISSES})
    right = page.eval(RIGHT)
    run(page)
    shot(page, f"1280-{locale}-missed")
    first_under_goal(page, f"{where}, a miss")
    said, listed = sign(page), text(page, "learn-result") or ""
    check(f"{where}, a miss: the sign still says what was missed", said.startswith(AGAIN[locale]) and len(said) > len(AGAIN[locale]) + 5
          and said[len(AGAIN[locale]):].strip() in listed, said)
    check(f"{where}, a miss: the robot, Run, the blocks and the window did not move", page.eval(RIGHT) == right, page.eval(RIGHT))

    open_level(page, 1280, 800, locale, LEVEL, {LEVEL: PASSES})
    right = page.eval(RIGHT)
    run(page)
    shot(page, f"1280-{locale}-passed")
    check(f"{where}, a pass: it passes", page.eval(f"{T('learn-result')}.dataset.result") == "pass", text(page, "learn-result"))
    first_under_goal(page, f"{where}, a pass")
    check(f"{where}, a pass: the way to the next level is in the window", inside(page, "learn-next") == "", inside(page, "learn-next"))
    check(f"{where}, a pass: the robot, Run, the blocks and the window did not move", page.eval(RIGHT) == right, page.eval(RIGHT))


def long_words(page, locale):
    """The level with the most to read before its goal: what to try is still in the first window."""
    where = f"1280 {locale}, the longest story"
    open_level(page, 1280, 800, locale, "shelf-4", {"shelf-4": STOPS})
    right = page.eval(RIGHT)
    check(f"{where}: the page is as high as the window", right[-1] == "can scroll by 0", right[-1])
    run(page)
    check(f"{where}: the block is found", wait_for(page, f"!!{T('learn-stopped-block')}", timeout=60))
    page.wait(0.8)
    shot(page, f"1280-{locale}-long")
    seen = {each: inside(page, each) for each in ("learn-goal", "learn-stopped-block", "learn-stopped-try")}
    check(f"{where}: the goal, the block and what to try are in the window", not any(seen.values()), seen)
    said, listed = text(page, "learn-result") or "", page.eval(f"{T('learn-result')}.querySelectorAll('[data-testid=learn-ended]').length")
    check(f"{where}: the reason all six versions of its mat share is said once", said.count(why.SAYS[locale]) == 1 and listed == 0, (said.count(why.SAYS[locale]), listed))
    lines = page.eval(f"[...{T('learn-result')}.querySelectorAll('li')].map((each) => each.textContent)")
    check(f"{where}: and so is each goal it missed the same way on all six", 0 < len(lines) <= 4 and len(set(lines)) == len(lines), lines)
    check(f"{where}: the robot, Run, the blocks and the window did not move", page.eval(RIGHT) == right, page.eval(RIGHT))


def rest(page):
    # A run that did not start.
    open_level(page, 1280, 800, "en", LEVEL, {LEVEL: program()})
    page.click(T("learn-run"))
    if wait_for(page, "!!document.querySelector('.learn-brief > [role=alert]')", timeout=20):
        check("No blocks: why it did not start is under the goal", order(page)[:3] == ["story", "goal", "alert"], order(page))
    else:
        # A program with nothing in it may run and miss its goal: then its result is there.
        page.until(f"!!{T('learn-result')}", timeout=120)
        page.wait(0.5)
        first_under_goal(page, "No blocks")
    shot(page, "1280-en-no-blocks")

    # A competition table: a long result, points and all, with Watch how to pass below the window.
    open_level(page, 1280, 800, "en", "tables-1", {"tables-1": MISSES})
    right = page.eval(RIGHT)
    run(page)
    page.until(f"!!{T('learn-watch')}", timeout=60)
    page.wait(1.0)
    check("A table: the goal and the points are in view", not inside(page, "learn-goal") and not inside(page, "learn-score"),
          (inside(page, "learn-goal"), inside(page, "learn-score")))
    check("A table: the robot, Run, the blocks and the window did not move, nor can the window", page.eval(RIGHT) == right, (right, page.eval(RIGHT)))
    shot(page, "1280-en-table")

    # An AI's program: who was right, before what the AI was asked.
    page.go(f"{why.BASE}/learn/ai-answer-1")
    # Run waits there for the answer.
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-judge-no')}", timeout=180)
    page.wait(1.0)
    check("Judged, before: what the AI was asked is in its place", "result" not in order(page), order(page))
    page.click(T("learn-judge-no"))
    page.wait(0.3)
    run(page)
    parts = sorted(page.eval(COLUMN), key=lambda each: each["top"])
    names = [each["part"] for each in parts]
    check("Judged: who was right is right under the goal", names.index("result") == names.index("goal") + 1, names)
    check("Judged: all of it is in view", inside(page, "learn-result") == "", inside(page, "learn-result"))
    shot(page, "1280-en-judged")


def phone(page, locale):
    where = f"390 {locale}"
    open_level(page, 390, 844, locale, LEVEL, {LEVEL: STOPS})
    before = order(page)
    press(page, "learn-run")
    page.until(f"!!{T('learn-result')}", timeout=240)
    check(f"{where}: the block is found", wait_for(page, f"!!{T('learn-stopped-block')}", timeout=60))
    page.wait(0.8)
    now = order(page)
    # Beside the robot it would be in the level's own column; here it is under Run, over the blocks.
    follows = "Node.DOCUMENT_POSITION_FOLLOWING"
    check(f"{where}: the parts keep their places, and the result comes between Run and the blocks",
          now == before and page.eval(f"!!({T('learn-run')}.compareDocumentPosition({T('learn-result')}) & {follows})"
                                      f" && !!({T('learn-result')}.compareDocumentPosition({T('learn-workspace')}) & {follows})"), (before, now))
    check(f"{where}: the sign says only Try again", sign(page) == AGAIN[locale], sign(page))
    shot(page, f"390-{locale}-stopped-at-run")
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'start' }})")
    page.wait(0.5)
    shot(page, f"390-{locale}-stopped")


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9383"))
    profile = tempfile.mkdtemp(prefix="result-first-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    parts = [(f"An error at 1280, {locale}, {theme}", lambda page, a=(locale, theme): laptop(page, *a))
             for locale, theme in (("en", "light"), ("th", "light"), ("en", "dark"), ("th", "dark"))]
    parts += [(f"A miss and a pass, {locale}", lambda page, a=locale: missed_and_passed(page, a)) for locale in ("en", "th")]
    parts += [(f"The longest story, {locale}", lambda page, a=locale: long_words(page, a)) for locale in ("en", "th")]
    parts += [("The rest", rest)] + [(f"A phone, {locale}", lambda page, a=locale: phone(page, a)) for locale in ("en", "th")]
    try:
        page = dp.open_page(port)
        for name, part in parts:
            try:
                part(page)
            except Exception as error:  # one part that breaks must not hide the others
                check(f"{name} runs through", False, f"{type(error).__name__}: {error}")
                try:
                    shot(page, f"broke-{len(results)}")
                except Exception:
                    pass
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
