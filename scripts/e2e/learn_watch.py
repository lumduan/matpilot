#!/usr/bin/env python3
"""End-to-end check of Watch how to pass (the maintainer's ask and decisions of 2026-12-17;
src/components/learn/WatchToPass.tsx, src/lib/learn/watch.ts), on the built site, in headless
Chromium:

- on an ordinary level (1-5), a button "Watch how to pass" is right under the goal and the panel
  is not there; pressing it opens the panel in its place, its small 3D view draws, and the robot
  plays; its close button (×) puts it away, and after a reload it is still put away;
- on a challenge (1-10, the maintainer's example) the button is there before a run, as on an
  ordinary level (the maintainer's ask of 2026-12-18); a run that does not pass opens the panel
  as its Try again shows, and after a reload it is still open; the
  panel holds still while the child's own run plays, and plays on when that run ends; it loops,
  and Pause and Play work;
- on a competition table (13-1) there is no button before a run, and the panel shows after a run
  that does not pass;
- it shows nothing of the program: its words and the names a screen reader is given are its own
  (the title, Pause or Play, the close button's, the view's name), and no block or Python is in
  its markup;
- the view is a picture: it takes no taps or drags (a finger on it scrolls the page);
- at a phone's width it plays, pauses by itself scrolled off screen and plays on screen again,
  and nothing scrolls sideways;
- when the device asks for less motion, a panel kept open waits at the start with Play, and Play
  plays it once; pressed open, it plays once;
- in Thai its button and title are "ดูวิธีผ่านด่าน";
- a level with other versions of its mat (3-1) says which version it shows, and 7-4, a level with
  two robots (15-1) and one driven by a recording (8-1) play it;
- it is never on a guide level (1-9) or a predict level (1-7), even with it kept open;
- no page errors.

Usage: learn_watch.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import json
import os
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-watch-")
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
PANEL = T("learn-watch")
BUTTON = T("learn-watch-open")
TIME = f"Number({PANEL}?.dataset.time ?? -1)"
results = []

# What the panel may say and be named, in each language: nothing else.
SAYS = {
    "en": ["Close Watch how to pass", "Watch how to pass", "Pause", "Play", "×",
           "The robot passing this level, in 3D", "Getting it ready…"],
    "th": ["ปิด ดูวิธีผ่านด่าน", "ดูวิธีผ่านด่าน", "หยุดชั่วคราว", "เล่น", "×",
           "หุ่นกำลังผ่านด่านนี้ แบบ 3D", "กำลังเตรียม…"],
}
VERSION_NOTE = ("Shown on version", "นี่คือสนามแบบที่")

# Everything the panel puts in the page that a person or a screen reader is given.
PANEL_WORDS = f"""(() => {{
  const panel = {PANEL};
  if (!panel) return null;
  const names = [...panel.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label'));
  return {{ text: panel.innerText, names, html: panel.outerHTML }};
}})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, less_motion=False, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if less_motion else "no-preference"}]})


def move(mm, direction="FORWARD"):
    return {"type": "mp_move", "fields": {"DIRECTION": direction, "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}


def program(*blocks):
    """A program under "when the program starts", the blocks one after another."""
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}]}}


def kept(level, watch=None, blocks=None):
    """A learner's progress with one level: its program left in it, Watch how to pass as kept."""
    entry = {"passed": False, "stars": 0, "blocks": None, "program": blocks}
    if watch:
        entry["watch"] = watch
    return {"levels": {level: entry}}


def open_level(page, level, locale="en", guide=False, progress=None):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    if progress is not None:
        page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")
    page.go(f"{BASE}/learn/{level}")
    reload_level(page, guide, go=False)


def reload_level(page, guide=False, go=True):
    if go:
        page.send("Page.reload")
        page.wait(1)
    ready = f"{T('mat-3d')}?.dataset.status === 'ready'"
    if not guide:
        ready += f" && !!{T('learn-run')} && !{T('learn-run')}.disabled"
    page.until(ready, timeout=180)
    page.wait(1)


def wait_playing(page, timeout=180):
    page.until(f"{PANEL}?.dataset.status === 'ready' && {PANEL}.querySelector('canvas')?.dataset.view === 'ready'",
               timeout=timeout)


def times(page, seconds, every=0.25):
    out = []
    end = time.time() + seconds
    while time.time() < end:
        out.append(page.eval(TIME))
        page.wait(every)
    return out


def moves_on(page, seconds=30):
    """Whether the time the panel shows changes, within `seconds`. Headless Chromium draws 3D a
    frame every second or few, and the panel's time changes as each frame is drawn."""
    first = page.eval(TIME)
    end = time.time() + seconds
    while time.time() < end:
        page.wait(0.25)
        if page.eval(TIME) != first:
            return True
    return False


def stands_still(page, seconds=6):
    """Whether the time the panel shows stays the same for `seconds`: longer than a frame takes."""
    seen = times(page, seconds)
    return len(set(seen)) == 1, seen


def program_hidden(page, label, locale="en"):
    seen = page.eval(PANEL_WORDS)
    rest = [seen["text"], *seen["names"]]
    for phrase in SAYS[locale]:
        rest = [each.replace(phrase, " ") for each in rest]
    strange = [line.strip() for each in rest for line in each.split("\n")
               if line.strip() and not line.strip().startswith(VERSION_NOTE)]
    check(f"{label}: the panel says only its own words", not strange, repr(strange))
    leaks = [word for word in ("pybricks", "import ", "def ", "drive_base", "mp_", "blocklyblock", "python")
             if word in seen["html"].lower()]
    check(f"{label}: no block or Python in the panel's markup", not leaks, repr(leaks))


def run_and_wait(page):
    """Presses Run and waits for the run's result (Success or Try again) to show."""
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1)


def ordinary(page):
    size(page, 1280, 800)
    open_level(page, "moves-5")
    check("1-5: the button is the first of the help tiles, right after the goal",
          page.eval(f"{T('learn-goal')}.nextElementSibling.querySelector('button') === {BUTTON}"))
    check("1-5: the panel is not shown at first", page.eval(f"{PANEL} === null"))
    check("1-5: the button says Watch how to pass",
          page.eval(f"{BUTTON}.innerText.trim()") == "Watch"
          and page.eval(f"{BUTTON}.getAttribute('aria-label')") == "Watch how to pass")
    page.shot().save(os.path.join(SHOTS, "moves-5-closed.png"))
    page.click(BUTTON)
    check("1-5: pressed, the panel is in its place",
          page.eval(f"{T('learn-goal')}.nextElementSibling === {PANEL}.parentElement")
          and page.eval(f"{BUTTON}.getAttribute('aria-expanded')") == "true")
    wait_playing(page)
    check("1-5: the robot plays", moves_on(page))
    program_hidden(page, "1-5")
    check("1-5: the view takes no taps or drags",
          page.eval(f"getComputedStyle({PANEL}.querySelector('canvas')).pointerEvents") == "none")
    page.click(T("learn-watch-close"))
    check("1-5: × puts it away: the button is back",
          page.eval(f"{PANEL} === null") and page.eval(f"{BUTTON}.getAttribute('aria-expanded')") == "false")
    reload_level(page)
    check("1-5: after a reload it is still put away", page.eval(f"{PANEL} === null && !!{BUTTON}"))


def challenge(page):
    size(page, 1280, 800)
    # Too short a drive: the run does not pass.
    open_level(page, "moves-10", progress=kept("moves-10", blocks=program(move(100))))
    check("1-10 (a challenge): the button before a run", page.eval(f"!!{BUTTON}"))
    check("1-10 (a challenge): no panel before a run", page.eval(f"{PANEL} === null"))
    page.shot().save(os.path.join(SHOTS, "moves-10-before.png"))
    run_and_wait(page)
    check("1-10: the run did not pass", "Try again" in (page.eval(f"{T('learn-result')}.innerText") or ""))
    page.until(f"!!{PANEL}", timeout=30)
    check("1-10: the run that did not pass opened the panel, right after what it was",
          page.eval(f"{T('learn-goal')}.nextElementSibling === {T('learn-result')}")
          and page.eval(f"{T('learn-result')}.nextElementSibling === {PANEL}.parentElement"))
    check("1-10: the column went to it, the result still in sight",
          page.eval(f"""(() => {{ const column = {T('learn-goal')}.parentElement.getBoundingClientRect();
            const inside = (e) => {{ const r = e.getBoundingClientRect(); return r.top >= column.top - 2 && r.bottom <= column.bottom + 2; }};
            return inside({T('learn-result')}) && inside({PANEL}); }})()"""))
    wait_playing(page)
    check("1-10: it plays", moves_on(page))
    page.shot().save(os.path.join(SHOTS, "moves-10-after-fail.png"))
    program_hidden(page, "1-10")
    # It loops: within a loop's length (and a slow frame or two) the time goes back to the start.
    looped = False
    last = page.eval(TIME)
    deadline = time.time() + 60
    while time.time() < deadline and not looped:
        page.wait(0.2)
        now = page.eval(TIME)
        looped = now < last
        last = now
    check("1-10: the run loops back to the start", looped, f"last {last}")
    check("1-10: the button says Pause", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Pause")
    page.click(T("learn-watch-toggle"))
    page.wait(1)
    still, seen = stands_still(page)
    check("1-10: Pause stops it", still and page.eval(f"{PANEL}.dataset.playing") == "false", repr(seen))
    check("1-10: the button then says Play", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Play")
    page.click(T("learn-watch-toggle"))
    again = moves_on(page)
    page.shot().save(os.path.join(SHOTS, "moves-10-played-again.png"))
    check("1-10: Play plays it again", again,
          page.eval(f"[{T('learn-watch-toggle')}.innerText.trim(), {PANEL}.dataset.playing, {PANEL}.dataset.holding, {TIME}, document.hidden]"))
    reload_level(page)
    check("1-10: after a reload it is still open", page.eval(f"!!{PANEL}"))


def holds_still(page):
    """The panel holds still while the child's own run plays, and plays on when it ends."""
    size(page, 1280, 800)
    # To and fro: several seconds of the child's run to watch.
    open_level(page, "moves-10", progress=kept("moves-10", "open", program(*[
        move(100, way) for way in ("FORWARD", "BACKWARD") * 4])))
    wait_playing(page)
    check("1-10 kept open: it plays", moves_on(page))
    # The page itself notes when the hold begins and ends and every new time the panel shows: on a slow
    # machine the child's run is over before this script has asked twice.
    page.eval(f"""(() => {{
      const panel = {PANEL};
      const notes = (window.__notes = []);
      new MutationObserver(() => notes.push([performance.now(), panel.dataset.holding === 'true', Number(panel.dataset.time)]))
        .observe(panel, {{ attributes: true, attributeFilter: ['data-holding', 'data-time'] }});
      return true;
    }})()""")
    page.click(T("learn-run"))
    page.until(f"{PANEL}.dataset.holding === 'true'", timeout=240)
    page.until(f"{PANEL}.dataset.holding === 'false'", timeout=240)
    notes = page.eval("window.__notes")
    first = next(k for k, note in enumerate(notes) if note[1])
    last = next(k for k in range(first, len(notes)) if not notes[k][1])
    held = notes[last][0] - notes[first][0]
    # The frame that was on its way when the hold began may still land (7 s later on a slow machine);
    # a panel that played on would show many.
    late = [(round(at - notes[first][0]), shown) for at, _, shown in notes[first + 1:last]]
    check("1-10: it holds still while the child's run plays", held > 3000 and len(late) <= 1,
          f"held {held:.0f} ms, new times in it {late}")
    check("1-10: when the child's run ends, it plays on", moves_on(page))


def table(page):
    size(page, 1280, 800)
    open_level(page, "tables-1", progress=kept("tables-1", blocks=program(move(100))))
    check("13-1 (a table): no button before a run", page.eval(f"{BUTTON} === null && {PANEL} === null"))
    run_and_wait(page)
    page.until(f"!!{PANEL}", timeout=30)
    check("13-1: a run that did not pass opened the panel", page.eval(f"!!{PANEL}"))
    # Below what the run was, points and all: it plays once it is in view.
    page.eval(f"{PANEL}.scrollIntoView({{ block: 'center' }})")
    wait_playing(page)
    check("13-1: it plays", moves_on(page))
    page.shot().save(os.path.join(SHOTS, "tables-1-after-fail.png"))
    reload_level(page)
    check("13-1: after a reload it is still open", page.eval(f"!!{PANEL}"))


def phone(page):
    size(page, 390, 844, mobile=True)
    open_level(page, "moves-5")
    check("390 px: the button fits", page.eval(f"{BUTTON}.getBoundingClientRect().right <= window.innerWidth"))
    # In one column the button is with the help, below the blocks.
    page.eval(f"{BUTTON}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(BUTTON)
    page.eval(f"{PANEL}.scrollIntoView({{ block: 'center' }})")
    wait_playing(page)
    check("390 px: the robot plays", moves_on(page))
    check("390 px: nothing scrolls sideways",
          page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"),
          page.eval("[document.documentElement.scrollWidth, window.innerWidth]"))
    box = page.rect(PANEL)
    check("390 px: the panel is as wide as the column", box and box[2] >= 330, repr(box))
    page.shot(box).save(os.path.join(SHOTS, "moves-5-phone-panel.png"))
    page.eval("window.scrollTo(0, 0)")
    # A frame being drawn as it went off screen may still land.
    page.wait(4)
    still, off = stands_still(page)
    check("390 px: scrolled off screen, it pauses by itself",
          page.eval(f"{PANEL}.getBoundingClientRect().top > window.innerHeight") and still, repr(off))
    page.eval(f"{PANEL}.scrollIntoView({{ block: 'center' }})")
    check("390 px: back on screen, it plays again", moves_on(page))


def less_motion(page):
    size(page, 1280, 800, less_motion=True)
    open_level(page, "moves-5", progress=kept("moves-5", "open"))
    wait_playing(page)
    still = times(page, 4)
    check("less motion: kept open, it waits at the start", set(still) == {0}, repr(still))
    check("less motion: its button says Play", page.eval(f"{T('learn-watch-toggle')}.innerText.trim()") == "Play")
    page.click(T("learn-watch-toggle"))
    check("less motion: Play plays it", moves_on(page))
    page.until(f"{PANEL}.dataset.playing === 'false'", timeout=120)
    end = page.eval(TIME)
    rest, seen = stands_still(page, 4)
    check("less motion: it plays once, and rests at the end", end > 0 and rest, f"{end} {seen}")
    page.click(T("learn-watch-close"))
    page.click(BUTTON)
    wait_playing(page)
    check("less motion: pressed open, it plays", moves_on(page))


def thai(page):
    size(page, 1280, 800)
    open_level(page, "moves-5", locale="th")
    check("Thai: the button says ดูวิธี, and is called ดูวิธีผ่านด่าน",
          page.eval(f"{BUTTON}.innerText.trim()") == "ดูวิธี"
          and page.eval(f"{BUTTON}.getAttribute('aria-label')") == "ดูวิธีผ่านด่าน")
    page.click(BUTTON)
    wait_playing(page)
    check("Thai: the title is ดูวิธีผ่านด่าน",
          page.eval(f"{PANEL}.querySelector('h2').innerText.trim()") == "ดูวิธีผ่านด่าน")
    program_hidden(page, "Thai 1-5", locale="th")


def other_levels(page):
    size(page, 1280, 800)
    for level, label in (("sensors-1", "3-1"), ("claw-4", "7-4"), ("team-1", "15-1"), ("controller-1", "8-1")):
        open_level(page, level, progress=kept(level, "open"))
        # Left open last time, under a long story: it plays once it is in view.
        page.until(f"!!{PANEL}", timeout=60)
        page.eval(f"{PANEL}.scrollIntoView({{ block: 'nearest' }})")
        wait_playing(page)
        check(f"{label}: the robot plays", moves_on(page))
        program_hidden(page, label)
        if level == "sensors-1":
            check("3-1: it says which version of the mat it shows",
                  (page.eval(f"{T('learn-watch-version')}?.innerText ?? ''") or "").startswith("Shown on version 1 of"))


def not_shown(page):
    size(page, 1280, 800)
    for level, label, guide in (("moves-9", "guide level 1-9", True), ("moves-7", "predict level 1-7", False)):
        open_level(page, level, guide=guide, progress=kept(level, "open"))
        page.wait(2)
        check(f"{label}: no panel and no button, even kept open",
              page.eval(f"{PANEL} === null && {BUTTON} === null"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9377"))
    profile = tempfile.mkdtemp(prefix="matpilot-watch-profile-")
    # `swiftshader-webgl`: only the 3D goes through the graphics chip Chromium pretends to have, and the
    # page is drawn as Chrome draws it on a computer that has none. With the whole page on the pretended
    # chip, Chromium 158 on 3 or 4 cores drew nothing at all for up to a minute after the mouse came
    # onto a button beside the playing 3D view; a real chip took 0.1 s there (2026-12-30).
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle",
                                "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        ordinary(page)
        challenge(page)
        holds_still(page)
        table(page)
        phone(page)
        less_motion(page)
        thai(page)
        other_levels(page)
        not_shown(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
