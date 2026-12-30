#!/usr/bin/env python3
"""End-to-end check of Today's level (ADR 0055; src/lib/learn/today.ts), on the built site, in
headless Chromium, on a day set by the check (Tuesday 5 January 2027), so it is the same check on
every day it is run:

- the Learn map has the day's card, with the mat drawn on it, and the six days before beside it,
  each with a picture; the card opens /learn/today;
- the level is the day's: its weekday and date over the title, and the program its last hint
  says passes it, with three stars;
- a pass puts a star on its day, there and on the map, and the next button leads to a day not yet
  played;
- a day before is another level; a day that has not come yet, and a word that is no day, are today;
- when the day changes at midnight, the level being played stays;
- Carry on, on the map, still goes on from the course's level played last;
- in Thai the day, the title and the goal are Thai;
- nothing scrolls sideways at a phone's width;
- no page errors.

Usage: learn_today.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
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

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-today-")
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
TODAY = "2027-01-05"
results = []

# The page's calendar: `new Date()` and `Date.now()` go on from the time set; every other use of
# Date is the browser's own.
CLOCK = """(() => {
  const Real = Date;
  const began = Real.now();
  window.setDay = (iso) => sessionStorage.setItem('e2e.day', iso);
  const now = () => Real.parse((sessionStorage.getItem('e2e.day') ?? '%s') + 'T03:00:00Z') + (Real.now() - began);
  window.Date = class extends Real {
    constructor(...given) { if (given.length) super(...given); else super(now()); }
    static now() { return now(); }
  };
})()""" % TODAY


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})


def start(page, locale="en", progress=None):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    if progress is not None:
        page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")


def level_ready(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled",
               timeout=180)
    page.wait(1)


def text(page, testid):
    return page.eval(f"({T(testid)}?.innerText ?? '').replace(/\\s+/g, ' ').trim()")


def sideways(page):
    return page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def shadow(kind, field, value):
    return {"shadow": {"type": kind, "fields": {field: value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": shadow("math_number", "NUM", mm)}}


def program(*blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": chained}}]}}


def last_hint(page):
    """The level's hints, one press after another: the last one is nearly the answer."""
    button = T("learn-hint-button")
    for _ in range(3):
        if not page.eval(f"!!{button} && !{button}.disabled && {button}.getAttribute('aria-disabled') !== 'true'"):
            break
        page.eval(f"{button}.scrollIntoView({{ block: 'center' }})")
        page.click(button)
        page.wait(0.4)
    return page.eval("[...document.querySelectorAll('[data-testid=\"learn-hint\"]')].map((each) => each.innerText).join(' ')")


def the_map(page):
    size(page, 1280, 800)
    start(page, progress={"levels": {"moves-1": {"passed": True, "stars": 3, "blocks": 1, "program": None}},
                          "last": "moves-4"})
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('today-card')} && !!{T('learn-continue')}", timeout=60)
    page.wait(1)
    check("the map has today's level", "Today’s level" in text(page, "today-card"), text(page, "today-card"))
    check("its card has the day's mat, drawn", page.eval(f"{T('today-card')}.querySelectorAll('svg.today-picture rect').length") > 5)
    days = page.eval(f"[...{T('today-days')}.querySelectorAll('a')].map((each) => each.getAttribute('href'))")
    check("the six days before are beside it, each with a picture",
          days == [f"/learn/today?day={day}" for day in
                   ("2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04")]
          and page.eval(f"{T('today-days')}.querySelectorAll('svg.today-picture').length") == 6, str(days))
    check("nothing scrolls sideways on the map", sideways(page) <= 0, str(sideways(page)))
    page.shot().save(os.path.join(SHOTS, "map.png"))
    page.click(T("today-card"))
    page.until("location.pathname === '/learn/today'", timeout=30)


def the_level(page):
    level_ready(page)
    where = page.eval("document.querySelector('.learn-unit').innerText")
    check("the level names its day", "Today’s level · Tuesday 5 January" in where, where)
    page.shot().save(os.path.join(SHOTS, "level.png"))
    said = last_hint(page)
    found = re.search(r"Forward (\d+) mm, turn (left|right) 90°, forward (\d+) mm", said)
    check("the last hint says a way through", found, said[-400:])
    if not found:
        return
    first, side, second = int(found[1]), found[2], int(found[3])
    blocks = program(move(first),
                     {"type": "mp_move_turn", "inputs": {"ANGLE": shadow("mp_turn_angle", "ANGLE", 90 if side == "right" else -90)}},
                     move(second))
    kept = page.eval(f"localStorage.getItem({json.dumps(PROGRESS)})")
    progress = json.loads(kept)
    progress["robotPorts"] = 2
    progress["levels"][f"today-{TODAY}"] = {"passed": False, "stars": 0, "blocks": None, "program": blocks}
    page.go(f"{BASE}/docs")
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")
    page.go(f"{BASE}/learn/today")
    level_ready(page)
    # Midnight, while the level is open.
    page.eval("window.setDay('2027-01-06')")
    page.eval("document.dispatchEvent(new Event('visibilitychange'))")
    page.wait(0.5)
    check("at midnight the level being played stays",
          "Tuesday 5 January" in page.eval("document.querySelector('.learn-unit').innerText"))
    link = lambda day: page.eval(f"[...{T('today-days')}.querySelectorAll('a')].filter((e) => e.dataset.testid === 'today-day-{day}').map((e) => [e.getAttribute('href'), e.innerText.trim()])[0] ?? null")
    check("and the new day's is offered beside it", link("2027-01-06") == ["/learn/today?day=2027-01-06", "Today"]
          and link(TODAY) == ["/learn/today", "Tue"], [link("2027-01-06"), link(TODAY)])
    page.eval(f"window.setDay('{TODAY}'); document.dispatchEvent(new Event('visibilitychange'))")
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(1)
    check("the hint's program passes, with three stars",
          page.eval(f"{T('learn-result')}.dataset.result") == "pass"
          and page.eval("document.querySelector('.learn-title-row [data-stars]')?.dataset.stars") == "3",
          text(page, "learn-result"))
    check("its day has a star", page.eval(f"!!{T(f'today-day-{TODAY}')}?.querySelector('.today-day-star')"))
    check("the next button leads to a day not yet played",
          page.eval(f"[...{T('learn-result')}.querySelectorAll('a')].map((each) => each.getAttribute('href'))")
          .count("/learn/today?day=2027-01-04") == 1, page.eval(f"{T('learn-result')}.innerText"))
    page.shot().save(os.path.join(SHOTS, "passed.png"))
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('today-card')} && !!{T('learn-continue')}", timeout=60)
    page.wait(1)
    check("the map's card has the level's stars", page.eval(f"{T('today-card')}.querySelector('[data-stars]')?.dataset.stars") == "3")
    check("Carry on still goes on from the course's level played last",
          page.eval(f"{T('learn-continue')}.getAttribute('href')") == "/learn/moves-4",
          page.eval(f"{T('learn-continue')}.getAttribute('href')"))


def other_days(page):
    title = "document.querySelector('#learn-title').innerText.trim()"
    where = "document.querySelector('.learn-unit').innerText"
    page.go(f"{BASE}/learn/today")
    level_ready(page)
    today = page.eval(title)
    page.go(f"{BASE}/learn/today?day=2027-01-04")
    level_ready(page)
    check("a day before is its own level", "Monday 4 January" in page.eval(where) and page.eval(title) != today, page.eval(where))
    for named in ("2027-01-06", "tomorrow"):
        page.go(f"{BASE}/learn/today?day={named}")
        level_ready(page)
        check(f"“{named}” is today's level", "Tuesday 5 January" in page.eval(where), page.eval(where))


def thai_phone(page):
    size(page, 390, 844, mobile=True)
    start(page, locale="th")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('today-card')}", timeout=60)
    page.wait(1.5)
    check("in Thai the map's card is Thai", "ด่านวันนี้" in text(page, "today-card"), text(page, "today-card"))
    check("nothing scrolls sideways on a phone's map", sideways(page) <= 0, str(sideways(page)))
    page.shot().save(os.path.join(SHOTS, "map-phone-th.png"))
    page.go(f"{BASE}/learn/today")
    level_ready(page)
    where = page.eval("document.querySelector('.learn-unit').innerText")
    check("the day is Thai", "วันอังคารที่ 5 มกราคม" in where, where)
    goal = text(page, "learn-goal")
    check("the goal is Thai", "แปลงดอกไม้" in goal and "{" not in goal, goal)
    check("nothing scrolls sideways on a phone's level", sideways(page) <= 0, str(sideways(page)))
    page.shot().save(os.path.join(SHOTS, "level-phone-th.png"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9411"))
    profile = tempfile.mkdtemp(prefix="matpilot-today-profile-")
    # Only the 3D on the graphics chip Chromium pretends to have, as in learn_watch.py.
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle",
                                "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": CLOCK})
        the_map(page)
        the_level(page)
        other_days(page)
        thai_phone(page)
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
