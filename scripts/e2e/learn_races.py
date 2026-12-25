#!/usr/bin/env python3
"""End-to-end check of the race levels (docs/adr/0040-race-levels.md; src/lib/learn/race/,
src/hooks/useRace.ts, src/components/learn/RacePlayer.tsx, RaceChart.tsx), on the built site, in
headless Chromium. Each of the six races is played to its star:

- with the mouse, the boxes dragged, at 1280 px in English and light, and at 360 px in Thai and dark;
- race 1 by touch at 360 px in English and light: a box is tapped and its place tapped, one is
  dragged with the finger after a short press, and a finger that moves at once scrolls the page;
- race 6 with the keyboard alone at 1280 px in Thai and dark;
- race 4 with its motion on: the clock runs, and Skip ends it.

In every state of the page: nothing scrolls sideways; no text is cut or overflows its box; every box
is in its chart; every button is 44 px high; Undo and the main button are there (greyed when they
cannot be used), and there is never a second main button. And: the AI's plan is locked until the
child's has run; the first plan does not pass; the star is kept with three stars and Next goes on to
the next race; the project's page, its row and its certificate; no page errors, and no request to
another origin.

Usage: learn_races.py http://127.0.0.1:3399 [RACE ...]
(races: eggs bell tray bridge lift dinner; and `places`: the project's page, row and certificate)
CHROME names the browser; E2E_PORT, E2E_SHOTS.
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-races-")
PROGRESS = "matpilot.learn.progress.v1"
PROJECT_PAGE = "/learn/projects/two-plans"
RACES = ["eggs", "bell", "tray", "bridge", "lift", "dinner"]
ME = ".race-plan-me "
results = []

# How each race is won: a move of a box to a place (src/components/learn/RaceChart.tsx, `data-to`),
# `wait:5` for race 6's slider, `choose:` for race 3's box, `run`, `undo`, and `says:` with a part of
# the message in English. Before `race`, the child's own plan; after it, the better one.
PLAY = {
    "eggs": ["toast>beside:2", "run", "says:One pair of hands", "undo", "run", "says:30 min", "race",
             "says:A draw", "chop>beside:1", "toast>in:1,1,1", "run", "late:chop", "says:min late", "late:boil"],
    "bell": ["run", "says:Missed", "race", "says:Missed", "look>beside:0", "stir2>in:0,0,1", "stir3>in:0,0,2", "run"],
    "tray": ["choose:press", "run", "says:30 s", "race", "says:AI wins", "choose:stamp", "run", "late:check", "late:press"],
    "bridge": ["run", "says:Stuck", "race", "says:one waits 5", "blueLeft>in:0,1,0", "run"],
    "lift": ["run", "says:7.5 floors", "race", "says:AI wins", "floor5>level:4", "floor3>level:1", "run",
             "says:busy day", "run", "says:Floor 5 waits", "floor5>level:2", "run"],
    "dinner": ["run", "says:16 s", "race", "says:You win", "egg>beside:0", "run", "says:Cold egg", "breadOn>in:0,0,1",
               "eggOn>in:0,1,1", "wait>in:0,1,0", "wait:5", "run"],
}


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


# Everything about the page that must hold in every state.
LAYOUT = """(() => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const all = (q) => [...document.querySelectorAll(q)].filter(seen);
  const name = (e) => (e.dataset.job ?? e.dataset.testid ?? e.className) + ' "' + e.textContent.trim().slice(0, 30) + '"';
  const out = [];
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push('scrolls sideways by ' + wide);
  for (const e of all('.race-body button, .race-body a, .race-body summary, .studio-actions a')) {
    if (e.matches('.race-slot')) { if (e.offsetHeight < 28) out.push('low slot ' + e.offsetHeight + ' ' + e.dataset.to); continue; }
    if (e.offsetHeight < 44 && !e.closest('.studio-actions')) out.push('low ' + e.offsetHeight + ' ' + name(e));
  }
  for (const e of all('.race-body h1, .race-body h2, .race-body p, .race-body li, .race-body output, .race-body .race-pill, .race-body .button'))
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push('cut ' + name(e));
  // The words themselves, as drawn, against the box they are in.
  const inside = (e, box, what) => {
    const range = document.createRange(); range.selectNodeContents(e);
    const a = range.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.width && (a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 1 || a.bottom > b.bottom + 1)) out.push(what + ' ' + name(box));
  };
  for (const box of all('.race-box:not(.race-ghost)')) for (const e of box.querySelectorAll('.race-box-word, .race-box-top')) inside(e, box, 'out of its box');
  for (const head of all('.race-plan-head')) for (const e of head.children) inside(e, head, 'out of its line');
  for (const e of all('.race-flow .race-box, .race-flow .race-pill, .race-flow .race-free, .race-flow .race-guest, .race-flow .race-slot')) {
    const a = e.getBoundingClientRect(), b = e.closest('.race-flow').getBoundingClientRect();
    if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) out.push('out of the chart ' + name(e));
  }
  // Nothing written on something else written: the pills, the free time, the boxes.
  const words = all('.race-flow .race-box, .race-flow .race-pill, .race-flow .race-free');
  words.forEach((e, i) => words.slice(i + 1).forEach((f) => {
    if (e.closest('.race-flow') !== f.closest('.race-flow')) return;
    const a = e.getBoundingClientRect(), b = f.getBoundingClientRect();
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x > 2 && y > 2) out.push('on each other ' + name(e) + ' / ' + name(f));
  }));
  if (!document.querySelector('[data-testid=race-undo]')) out.push('no Undo');
  if (all('.race-go').length !== 1) out.push(all('.race-go').length + ' main buttons');
  return out;
})()"""


class Play:
    """One race on the page, by mouse, touch or keyboard."""

    def __init__(self, page, race, how, width, locale, theme):
        self.page, self.race, self.how, self.width, self.locale = page, race, how, width, locale
        self.level = f"race-{RACES.index(race) + 1}"
        self.name = f"{self.level} {race}, {how}, {width} px, {locale}, {theme}"
        self.shots = f"{self.level}-{how}-{width}-{locale}"
        self.n = 0
        self.bad = []
        self.theme = theme

    def open(self):
        page = self.page
        touch = self.how == "touch"
        page.send("Emulation.setDeviceMetricsOverride",
                  {"width": self.width, "height": 800, "deviceScaleFactor": 1, "mobile": touch})
        page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
        page.go(f"{BASE}/docs")
        page.eval("localStorage.clear()")
        for key, value in (("matpilot.locale.v1", self.locale), ("matpilot.theme.v1", self.theme)):
            page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")
        page.go(f"{BASE}/learn/{self.level}")
        page.until(f"!!{T('race-go')} && !!document.querySelector('.race-flow .race-box')", timeout=60)
        page.wait(0.6)

    def look(self, state, whole=True):
        """The page as it is now: a picture (`whole`: of all of it), and what is wrong with how it is drawn."""
        self.page.wait(0.35)
        wrong = self.page.eval(LAYOUT)
        if wrong:
            self.bad.append((state, wrong[:6]))
        self.n += 1
        picture = os.path.join(SHOTS, f"{self.shots}-{self.n:02}-{state}")
        self.page.shot().save(f"{picture}.png")
        if whole:
            # As a very tall window shows it, where nothing sticks to an edge.
            self.page.send("Emulation.setDeviceMetricsOverride",
                           {"width": self.width, "height": 1500, "deviceScaleFactor": 1, "mobile": self.how == "touch"})
            self.page.wait(0.15)
            self.page.shot().save(f"{picture}-tall.png")
            self.page.send("Emulation.setDeviceMetricsOverride",
                           {"width": self.width, "height": 800, "deviceScaleFactor": 1, "mobile": self.how == "touch"})

    def message(self):
        return self.page.eval(f"{T('race-message')}?.innerText ?? ''")

    def stage(self):
        return self.page.eval("document.querySelector('.race-body')?.dataset.stage")

    def key(self, key, code=None, vk=0, text=None):
        for kind in ("keyDown", "keyUp"):
            event = {"type": kind, "key": key, "code": code or key, "windowsVirtualKeyCode": vk}
            if text and kind == "keyDown":
                event["text"] = text
            self.page.send("Input.dispatchKeyEvent", event)
        self.page.wait(0.12)

    def enter(self):
        self.key("Enter", vk=13, text="\r")

    def middle(self, selector):
        """The middle of an element, brought into view, away from the bar at the bottom."""
        js = f"document.querySelector({json.dumps(selector)})"
        self.page.eval(f"{js}?.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
        self.page.wait(0.15)
        box = self.page.rect(js)
        if not box:
            raise RuntimeError(f"{self.name}: nothing at {selector}; the message is {self.message()!r}")
        return box[0] + box[2] / 2, box[1] + box[3] / 2

    def mouse(self, kind, x, y, down):
        self.page.send("Input.dispatchMouseEvent", {"type": kind, "x": x, "y": y, "button": "left",
                                                    "buttons": 1 if down else 0, "clickCount": 1})

    def finger(self, kind, x=0, y=0):
        self.page.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": y}]})

    def press(self, selector):
        """Presses something: a click, a tap, or the Tab key until it is reached and then Enter."""
        if self.how == "keys":
            for _ in range(80):
                if self.page.eval(f"document.activeElement?.matches({json.dumps(selector)}) ?? false"):
                    self.enter()
                    return
                self.key("Tab", vk=9)
            raise RuntimeError(f"{self.name}: Tab never reached {selector}")
        x, y = self.middle(selector)
        if self.how == "touch":
            self.finger("touchStart", x, y)
            self.finger("touchEnd")
        else:
            self.mouse("mouseMoved", x, y, False)
            self.mouse("mousePressed", x, y, True)
            self.mouse("mouseReleased", x, y, False)
        self.page.wait(0.25)

    def move(self, job, to, drag=True):
        slot = f'.race-plan-me [data-to="{to}"]'
        box = f'.race-plan-me [data-job="{job}"]'
        if self.how == "keys":
            # Arrow keys go from box to box, Enter picks one up, arrows go through the places.
            for _ in range(60):
                if self.page.eval(f"document.activeElement?.matches({json.dumps(box)}) ?? false"):
                    break
                if self.page.eval(f"!!document.activeElement?.closest({json.dumps(ME)})"):
                    self.key("ArrowDown", vk=40)
                else:
                    self.key("Tab", vk=9)
            self.enter()
            self.look(f"pick-{job}")
            for _ in range(20):
                if self.page.eval(f"document.activeElement?.matches({json.dumps(slot)}) ?? false"):
                    break
                self.key("ArrowDown", vk=40)
            self.enter()
            self.page.wait(0.3)
            here = self.page.eval(f"document.activeElement?.matches({json.dumps(box)}) ?? false")
            if not here:
                self.bad.append((f"{job} moved", "it has no focus after its move"))
            return
        if self.how == "touch" and not drag:
            self.press(box)
            self.look(f"pick-{job}")
            self.press(slot)
            return
        x, y = self.middle(box)
        if self.how == "touch":
            self.finger("touchStart", x, y)
            self.page.wait(0.3)
        else:
            self.mouse("mouseMoved", x, y, False)
            self.mouse("mousePressed", x, y, True)
            self.mouse("mouseMoved", x + 6, y + 6, True)
            self.mouse("mouseMoved", x + 12, y + 8, True)
        self.page.wait(0.4)
        goal = self.page.rect(f"document.querySelector({json.dumps(slot)})")
        if not goal:
            raise RuntimeError(f"{self.name}: no place {to} for {job}")
        a, b = goal[0] + goal[2] / 2, goal[1] + goal[3] / 2
        for i in range(1, 6):
            at = (x + (a - x) * i / 5, y + (b - y) * i / 5)
            if self.how == "touch":
                self.finger("touchMove", *at)
            else:
                self.mouse("mouseMoved", *at, True)
        self.page.wait(0.2)
        if not self.page.eval("!!document.querySelector('.race-ghost')"):
            self.bad.append((f"{job} dragged", "no box in the air"))
        if self.n < 60:
            self.look(f"drag-{job}", whole=False)
        if self.how == "touch":
            self.finger("touchEnd")
        else:
            self.mouse("mouseReleased", a, b, False)
        self.page.wait(0.35)

    def boxes(self):
        return self.page.eval("[...document.querySelectorAll('.race-plan-me [data-job]')]"
                              ".map((e) => e.dataset.job + '@' + Math.round(e.offsetTop) + ',' + Math.round(e.offsetLeft)).join(' ')")

    def play(self):
        page = self.page
        self.open()
        check(f"{self.name}: the AI's plan is locked, and one button to press", page.eval(f"!!{T('race-lock')}"))
        self.look("open")
        touched = False
        for act in PLAY[self.race]:
            if act == "run":
                self.press("[data-testid=race-go]")
                page.until("document.querySelector('.race-body').dataset.playing === 'false'", timeout=30)
                self.look("ran")
            elif act == "undo":
                self.press("[data-testid=race-undo]")
            elif act == "race":
                self.press("[data-testid=race-go]")
                self.look("guess")
                self.press(f"[data-testid=race-guess-{'ai' if self.race != 'dinner' else 'me'}]")
                page.until("document.querySelector('.race-body').dataset.playing === 'false'", timeout=30)
                self.look("raced")
                kept = self.kept()
                check(f"{self.name}: the first plan does not pass", self.stage() == "better" and not (kept or {}).get("passed"), kept)
            elif act.startswith("says:"):
                if self.locale == "en" and act[5:] not in self.message():
                    self.bad.append((act, self.message()))
            elif act.startswith("choose:"):
                self.press(f'.race-plan-me [data-job="{act[7:]}"]')
            elif act.startswith("late:"):
                self.press(f'.race-plan-me [data-job="{act[5:]}"]')
                self.look(act.replace(":", "-"))
            elif act.startswith("wait:"):
                if self.how == "keys":
                    page.eval(f"{T('race-wait')}.focus()")
                    for _ in range(int(act[5:]) - int(page.eval(f"{T('race-wait')}.value"))):
                        self.key("ArrowRight", vk=39)
                else:
                    page.set_value("race-wait", act[5:])
                self.look("wait")
            else:
                job, to = act.split(">")
                before = self.boxes()
                self.move(job, to, drag=not (self.how == "touch" and touched))
                touched = True
                if self.boxes() == before:
                    self.bad.append((act, "nothing moved"))
                self.look(f"moved-{job}")
        self.look("star")
        kept = self.kept() or {}
        check(f"{self.name}: won, with three stars kept",
              self.stage() == "done" and kept.get("passed") and kept.get("stars") == 3, (self.stage(), self.message(), kept))
        number = RACES.index(self.race) + 1
        after = PROJECT_PAGE if number == 6 else f"/learn/race-{number + 1}"
        href = page.eval(f"{T('learn-next')}?.getAttribute('href') ?? null")
        check(f"{self.name}: Next goes on to {after}", href == after, href)
        check(f"{self.name}: drawn right in every state", not self.bad, self.bad)
        if self.how == "mouse" and number < 6:
            self.press("[data-testid=learn-next]")
            page.until(f"{T('learn-level')}?.dataset.level === 'race-{number + 1}'", timeout=30)
            check(f"{self.name}: the next race starts afresh", self.stage() == "plan" and page.eval(f"!!{T('race-lock')}"), self.stage())

    def kept(self):
        return self.page.eval(f"JSON.parse(localStorage.getItem({json.dumps(PROGRESS)}) ?? '{{}}').levels?.[{json.dumps(self.level)}] ?? null")


def scrolls_by_finger(page):
    """A finger that moves at once on a box scrolls the page, and moves no box."""
    play = Play(page, "eggs", "touch", 360, "en", "light")
    play.open()
    x, y = play.middle('.race-plan-me [data-job="boil"]')
    before, from_ = play.boxes(), page.eval("window.scrollY")
    play.finger("touchStart", x, y)
    for i in range(1, 9):
        play.finger("touchMove", x, y - 25 * i)
        page.wait(0.02)
    play.finger("touchEnd")
    page.wait(0.5)
    check("a finger that moves at once scrolls the page and moves no box",
          play.boxes() == before and page.eval("window.scrollY") > from_ + 50 and not page.eval("!!document.querySelector('.race-slot')"),
          (from_, page.eval("window.scrollY")))


def clock(page):
    """With motion on: the run plays, its marks move, and Skip ends it."""
    media = lambda motion: page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "light"}, {"name": "prefers-reduced-motion", "value": motion}]})
    media("no-preference")
    play = Play(page, "eggs", "mouse", 1280, "en", "light")
    play.open()
    check("with motion on, a hand shows how a box is moved", page.eval("getComputedStyle(document.querySelector('.race-demo')).animationName") == "race-beside")
    play.press("[data-testid=race-go]")
    at = lambda: page.eval("parseFloat(document.querySelector('.race-plan-me .race-now')?.style.top ?? '-1')")
    page.wait(0.5)
    first = at()
    play.look("running")
    page.wait(0.5)
    second = at()
    check("the line of now goes down the chart", 0 < first < second, (first, second))
    check("Undo is greyed while it runs, and the button says Skip",
          page.eval(f"{T('race-undo')}.disabled && {T('race-go')}.dataset.act === 'skip'"))
    play.press("[data-testid=race-go]")
    page.until("document.querySelector('.race-body').dataset.playing === 'false'", timeout=5)
    check("Skip ends the run", "30 min" in play.message(), play.message())
    media("reduce")
    play.open()
    check("with less motion asked for, the hand keeps still",
          page.eval("getComputedStyle(document.querySelector('.race-demo')).animationName") == "none")


def in_words(page):
    """Under the race: its story, goal and hints in words, and the text for the learner's own AI."""
    play = Play(page, "eggs", "mouse", 360, "en", "light")
    play.open()
    page.eval(f"{T('race-words')}.open = true")
    for _ in range(3):
        page.eval(f"{T('learn-hint-button')}.click()")
        page.wait(0.2)
    said = page.eval(f"{T('race-words')}.innerText")
    check("In words: the goal, three hints, and that the AI's plan was written beforehand",
          page.eval(f"document.querySelectorAll('[data-testid=learn-hint]').length") == 3
          and page.eval(f"{T('learn-hint-button')}.disabled") and "sooner than the AI" in said and "beforehand" in said, said)
    play.look("in-words")
    page.eval(f"{T('ask-ai-open')}.click()")
    page.wait(0.5)
    text = page.eval("[...document.querySelectorAll('dialog[open] textarea, [role=dialog] textarea')].map((e) => e.value).join('\\n')") or ""
    dialog = page.eval("(document.querySelector('dialog[open]') ?? document.querySelector('[role=dialog]'))?.innerText ?? ''")
    check("Ask your own AI: a text about the race, with no plan in it",
          "While the eggs boil" in text + dialog and "Put the short jobs beside it" not in text + dialog, (text + dialog)[:400])
    page.shot().save(os.path.join(SHOTS, "ask.png"))
    check("drawn right in words too", not play.bad, play.bad)


def places(page):
    """The project on the map and on its page."""
    page.send("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{BASE}{PROJECT_PAGE}")
    page.wait(0.5)
    levels = page.eval("[...new Set([...document.querySelectorAll('a[href^=\"/learn/race-\"]')].map((a) => a.getAttribute('href')))]")
    # Its Start or Carry on, above them, leads to one of them too.
    check("the project's page has the six races", sorted(levels) == [f"/learn/race-{n}" for n in range(1, 7)], levels)
    check("and no link to a video", not page.eval("!!document.querySelector('a[href*=\"youtu\"]')"))
    check("nor to the robot's building steps: a race has no robot", not page.eval(f"!!{T('learn-project-build')}"))
    page.shot([0, 0, 1280, 1400], beyond=True).save(os.path.join(SHOTS, "project.png"))
    won = {f"race-{n}": {"passed": True, "stars": 3, "blocks": None, "program": None} for n in range(1, 7)}
    page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps({'levels': won}))})")
    page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
    page.send("Emulation.setDeviceMetricsOverride", {"width": 360, "height": 800, "deviceScaleFactor": 1, "mobile": False})
    page.go(f"{BASE}/learn/projects")
    button = T("learn-certificate-two-plans")
    page.until(f"!!{button}", timeout=30)
    row = T("learn-project-two-plans")
    page.eval(f"{row}.scrollIntoView()")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, "row-360-th.png"))
    said = page.eval(f"{row}.innerText")
    check("all six won: 6 of 6 and 18 stars on the project's row, in Thai", "6 จาก 6" in said and said.count("★") == 18, said)
    page.eval(f"{button}.click()")
    page.wait(0.3)
    said = page.eval(f"{T('learn-certificate')}?.innerText ?? ''")
    check("and its certificate, in Thai", "แข่งสองแผน" in said, said)
    page.shot().save(os.path.join(SHOTS, "certificate.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9379"))
    profile = tempfile.mkdtemp(prefix="learn-races-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    started = time.time()
    try:
        page = dp.open_page(port)
        only = sys.argv[2:] or RACES
        for how, width, locale, theme, races in (
            ("mouse", 1280, "en", "light", RACES),
            ("mouse", 360, "th", "dark", RACES),
            ("touch", 360, "en", "light", ["eggs"]),
            ("keys", 1280, "th", "dark", ["dinner"]),
        ):
            for race in [each for each in races if each in only]:
                play = Play(page, race, how, width, locale, theme)
                try:
                    play.play()
                except (RuntimeError, TimeoutError) as error:
                    play.look("broken")
                    check(f"{play.name}: played to its star", False, (str(error)[:300], play.bad))
        if len(only) == len(RACES):
            scrolls_by_finger(page)
            page.send("Emulation.setTouchEmulationEnabled", {"enabled": False})
            clock(page)
            in_words(page)
        if len(only) == len(RACES) or "places" in only:
            places(page)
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
