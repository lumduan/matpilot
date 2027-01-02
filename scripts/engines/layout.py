#!/usr/bin/env python3
"""The built site in Safari's engine, looked at beside Chrome's.

The checks of scripts/e2e/ all use Chrome, so a fault only an iPad or an iPhone shows passes them all:
on 2026-12-30 the new face chooser was cut and its heads cropped in WebKit, with every check green.
This one opens the pages, and every dialog their buttons open, in Playwright's WebKit and its
Chromium, at an iPad's and a phone's size, and fails when in WebKit alone

- a part sticks out of what holds it,
- a part's words are cut off,
- a box's label stands somewhere else (a <legend>: Safari keeps it on the box's top edge),
- a button opens no dialog,
- the page throws an error, or
- the first Learn level does not run to its result;

and when a page could not be looked at to its end.

Lines that wrap a little earlier or later in one engine are no fault and are not told. WebKit here is
Safari's engine on Linux, not Safari: a real iPad is still looked at by hand (docs/compatibility.md).

    python3 scripts/engines/layout.py http://127.0.0.1:3399 [FOLDER FOR THE PICTURES]

It needs Playwright and its browsers: scripts/engines/README.md says how it is run in their image.
"""
import os
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor

from playwright.sync_api import Error, sync_playwright

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="engines-")
SIZES = [("tablet", 1180, 820), ("phone", 390, 844)]
# A page, and what is pressed first on it so that it has something to show.
PAGES = [
    ("/", []), ("/learn", []), ("/learn/moves-1", []), ("/learn/projects/lane-keeping", []),
    ("/blocks", []), ("/robot", []), ("/robot", ["robot-example"]), ("/mats", []), ("/mats", ["mat-example"]),
    ("/program", []), ("/videos", []), ("/room", []), ("/docs", []), ("/docs/learn", []), ("/docs/blocks", []),
    ("/docs/teaching", []), ("/docs/teaching/units", []), ("/docs/grown-ups", []),
]
# More tabs of a page above, whose buttons were pressed there: only looked at.
TABS = [("/robot", ["robot-example", f"robot-tab-{tab}"]) for tab in ("wheels", "motors", "sensors", "more")]
# A learner's stars from another device (ADR 0031, D11): what a phone's camera opens, then the window that
# makes such a link. A browser where nobody has learned shows Keep, and one where a level was opened, as
# above, asks whose they are: whichever is there is pressed.
STARS = "/learn#stars=1.DBCBECCBD5CBw7MHn.z"
TABS += [(STARS, []), (STARS, ["stars-keep", "stars-for-first", "stars-done", "learner-0", "learners-take"])]
# Two children at one computer (ADR 0060): the friend made, the two on one button, and on a level. They stay
# for what is looked at last, below: the run of level 1-1 is with both here.
TABS += [("/learn", ["learner-0", "pair-two"]), ("/learn", ["learner-0", "pair-two", "learners-ok", "learner-0"]),
         ("/learn/moves-1", ["pair-strip"])]
# Pixels a part may stand out further in WebKit than in Chromium: a letter's rounding, a border.
SLACK = 5
# More than any page needs, even on a slow machine. A page not finished by then is told, as a failure: a
# look that quietly skips buttons passes for the wrong reason.
SECONDS_A_PAGE = 300

# Every part of the page or of the open dialog: how far it stands out of its parent, whether its words
# are cut, and how far below its box's top a label stands. Blockly's, CodeMirror's and three.js's own
# insides are left out, and what is placed by hand.
LOOK = """(root) => {
  const top = root ? document.querySelector(root) : document.body;
  const parts = {}, seen = {};
  const name = (e) => `${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').split(' ')[0]}`;
  for (const e of top ? top.querySelectorAll('*') : []) {
    if (e.closest('svg, canvas, .injectionDiv, .cm-editor, .blocklyWidgetDiv, .visually-hidden')) continue;
    const parent = e.parentElement;
    const r = e.getBoundingClientRect(), q = parent.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || q.width < 2 || q.height < 2) continue;
    const style = getComputedStyle(e), around = getComputedStyle(parent);
    if (/fixed|absolute/.test(style.position) || style.visibility === 'hidden') continue;
    if (around.display === 'contents') continue;
    const words = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    const at = `${name(parent)} > ${name(e)}`;
    seen[at] = (seen[at] ?? 0) + 1;
    const free = !/auto|scroll|hidden|clip/.test(around.overflowX + around.overflowY);
    parts[`${at} #${seen[at]}`] = {
      out: free ? Math.max(q.top - r.top, r.bottom - q.bottom, q.left - r.left, r.right - q.right, 0) : 0,
      cut: words && style.display !== 'inline' && e.scrollWidth > e.clientWidth + 2,
      label: e.tagName === 'LEGEND' && parent.children.length > 1
        ? r.top - parent.children[1].getBoundingClientRect().top : null,
      words: e.textContent.trim().slice(0, 40),
    };
  }
  return parts;
}"""
# The i-th button, when pressing it is safe and can open something: its name, or nothing, and it is kept
# for the press: a part that loads in between moves the others along, and another button would be
# pressed. Never a language's (LanguageMenu) nor light's or dark's (ThemeMenu): they open nothing, and
# the last one pressed is how every page after it looks; nor one in a dialog that opened late: a lesson
# clip's own language buttons change the site's. One engine was looked at in English and light,
# the other in Thai and dark, and the longer words were told as Safari's fault (2027-01-02).
BUTTON = """(i) => {
  const b = document.querySelectorAll('button')[i];
  if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true' || !b.offsetParent) return '';
  if (b.closest('.injectionDiv, .language-menu-panel, .theme-menu-panel, dialog')) return '';
  if (/run$/.test(b.dataset.testid ?? '')) return '';
  window.toPress = b;
  return b.dataset.testid ?? b.textContent.trim().slice(0, 30);
}"""
# What every page opens with, in both engines, whatever was pressed on the page before.
STARTS = """try {
  localStorage.setItem('matpilot.locale.v1', 'th');
  localStorage.setItem('matpilot.theme.v1', 'light');
  localStorage.setItem('matpilot.blockWords.v1', 'translated');
} catch { /* a frame with no storage of its own */ }"""
DIALOG = "!!document.querySelector('dialog[open]')"
READY = "document.readyState === 'complete' && !document.documentElement.hasAttribute('data-words-wait')"


def until(page, js, seconds=30):
    """Whether js becomes true. Not wait_for_function, whose eval() the site's CSP refuses in WebKit."""
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        try:
            if page.evaluate(js):
                return True
        except Error:
            pass  # the page is on its way to another address
        page.wait_for_timeout(100)
    return False


def file_name(*parts):
    return "-".join("".join(c if c.isascii() and c.isalnum() else "-" for c in p).strip("-") or "home" for p in parts)


class Walk:
    """One engine at one size: what every page and dialog looks like, and what went wrong on them."""

    ran, typed = False, ""

    def __init__(self, browser, engine, size, again=None):
        self.engine, (self.size, width, height) = engine, size
        self.found, self.errors, self.short, self.shut = {}, [], [], []
        context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
        context.add_init_script(STARTS)
        self.page = context.new_page()
        self.page.on("pageerror", self.an_error)
        self.loading, self.loaded = set(), 0.0
        self.page.on("request", lambda request: self.loading.add(request))
        self.page.on("requestfinished", self.a_load_ends)
        self.page.on("requestfailed", self.a_load_ends)
        if again is None:
            for path, first in PAGES:
                self.walk(path, first)
            for path, first in TABS:
                self.open(path, first)
                self.keep(" + ".join([path, *first]))
            self.a_number()
            self.a_level()
        else:
            for name in again:
                self.once_more(name)
        context.close()

    def an_error(self, error):
        # What WebKit says of a page fetched ahead and dropped as the next one opens: no fault.
        if "due to access control checks" not in str(error):
            self.errors.append(f"{self.page.url}: {error}")

    def a_load_ends(self, request):
        self.loading.discard(request)
        self.loaded = time.monotonic()

    def press(self, seconds=0.8):
        """Presses the button BUTTON kept and gives a dialog the time to open: its code may be fetched only now."""
        self.loading.clear()
        here = self.page.url
        self.page.evaluate("window.toPress.click()")
        start = time.monotonic()
        while not until(self.page, DIALOG, 0.2):
            now = time.monotonic()
            busy = self.loading or now - self.loaded < 1
            if self.page.url != here or now - start > (20 if busy else seconds):
                return False
        return True

    def open(self, path, first=()):
        answer = self.page.goto(BASE + path)
        if answer and answer.status >= 400:
            sys.exit(f"{path} answers {answer.status}: is that the built site at {BASE}?")
        until(self.page, READY)
        self.page.wait_for_timeout(1200)
        for test_id in first:
            button = self.page.locator(f'[data-testid="{test_id}"]').first
            if button.count() and button.is_visible():
                button.click()
                self.page.wait_for_timeout(1500)

    def keep(self, name, root=None):
        self.found[name] = self.page.evaluate(LOOK, root)
        try:
            self.page.screenshot(path=os.path.join(SHOTS, f"{self.size}-{file_name(name)}-{self.engine}.png"))
        except Error:
            # A slow machine still drawing a 3D view. The sizes above are what is compared.
            print(f"  no picture of {name} in {self.engine}", flush=True)

    def walk(self, path, first):
        page, name, start = self.page, " + ".join([path, *first]), time.monotonic()
        self.open(path, first)
        self.keep(name)
        buttons = page.evaluate("document.querySelectorAll('button').length")
        for i in range(buttons):
            if time.monotonic() - start > SECONDS_A_PAGE:
                self.short.append(f"{name}, at button {i} of {buttons}")
                break
            button = page.evaluate(BUTTON, i)
            if not button or f"{name}: {button}" in self.found:
                continue
            opened = self.press()
            if page.url.split("#")[0].split("?")[0].rstrip("/") != (BASE + path).rstrip("/"):
                self.open(path, first)
            elif opened:
                page.wait_for_timeout(200)
                self.keep(f"{name}: {button}", "dialog[open]")
                page.keyboard.press("Escape")
                if not until(page, f"!({DIALOG})", 2):
                    self.open(path, first)

    def once_more(self, name):
        """A dialog only the other engine opened: pressed again on the page just opened, with patience."""
        where, button = name.rsplit(": ", 1)
        path, *first = where.split(" + ")
        self.open(path, first)
        for i in range(self.page.evaluate("document.querySelectorAll('button').length")):
            if self.page.evaluate(BUTTON, i) == button:
                if self.press(10):
                    self.page.wait_for_timeout(200)
                    self.keep(name, "dialog[open]")
                else:
                    self.shut.append(name)
                return

    def a_number(self):
        """A press on a number box and a new number: Safari's press puts the caret back as it ends."""
        self.open("/robot")
        self.page.locator('[data-testid="robot-width"]').click()
        self.page.keyboard.type("81")
        self.typed = self.page.locator('[data-testid="robot-width"]').input_value()

    def a_level(self):
        """The first level's run, as the page opens it: the engine, the worker and the result."""
        self.open("/learn/moves-1")
        run = "document.querySelector('[data-testid=\"learn-run\"]')"
        until(self.page, f"{run} && !{run}.disabled && {run}.getAttribute('aria-disabled') !== 'true'", 60)
        self.page.locator('[data-testid="learn-run"]').click()
        self.ran = until(self.page, "!!document.querySelector('[data-testid=\"learn-result\"]')", 90)


def faults(chrome, safari):
    """What only Safari's engine does, by the kind of part: [(what, where, the words)]."""
    told = {}
    for where, parts in chrome.items():
        for part, here in safari.get(where, {}).items():
            there = parts.get(part)
            if there is None:
                continue
            kind = None
            if here["out"] > there["out"] + SLACK:
                kind = f"sticks out by {here['out']:.0f} px"
            elif here["cut"] and not there["cut"]:
                kind = "its words are cut"
            elif here["label"] is not None and there["label"] is not None and abs(here["label"] - there["label"]) > SLACK:
                kind = f"the label stands {here['label'] - there['label']:+.0f} px off"
            if kind:
                told.setdefault(part.split(" #")[0], []).append((kind, where, here["words"]))
    return told


def look(engine, size, again=None):
    """One walk, in a process of its own: what it saw, for main() to compare."""
    with sync_playwright() as play:
        browser = (play.webkit if engine == "safari" else play.chromium).launch()
        walk = Walk(browser, engine, size, again)
        browser.close()
    return {"found": walk.found, "errors": walk.errors, "short": walk.short, "shut": walk.shut, "ran": walk.ran,
            "typed": walk.typed}


def only_in(one, other):
    return [name for name in one["found"] if name not in other["found"]]


def main():
    os.makedirs(SHOTS, exist_ok=True)
    bad = 0
    with ProcessPoolExecutor(max_workers=2) as pool:
        for size in SIZES:
            chrome, safari = pool.map(look, ("chrome", "safari"), (size, size))
            missed = only_in(safari, chrome), only_in(chrome, safari)
            more = pool.map(look, ("chrome", "safari"), (size, size), missed)
            for engine, seen in zip((chrome, safari), more):
                engine["found"] |= seen["found"]
                engine["errors"] += seen["errors"]
                engine["shut"] = seen["shut"]
            # A dialog that opened late in Chromium may bear the next button's name: Chromium presses again
            # what opened nothing in WebKit, and only what it opens then is a fault.
            if safari["shut"]:
                opens = pool.submit(look, "chrome", size, safari["shut"]).result()["found"]
                safari["shut"] = [name for name in safari["shut"] if name in opens]
            both = [name for name in chrome["found"] if name in safari["found"]]
            alone = [name for name in only_in(safari, chrome) + only_in(chrome, safari) if name not in safari["shut"]]
            print(f"{size[0]} {size[1]}x{size[2]}: {len(both)} pages and dialogs seen in both engines", flush=True)
            if alone:
                print(f"  seen in one engine only, so not compared: {'; '.join(alone)}", flush=True)
            told = [
                f"{part}: {seen[0][0]} on {seen[0][1]} ({len(seen)} in all) — {seen[0][2]}"
                for part, seen in sorted(faults(chrome["found"], safari["found"]).items())
            ]
            told += [f"an error in Safari's engine — {error[:300]}" for error in dict.fromkeys(safari["errors"])]
            told += [f"opens nothing in Safari's engine — {button}" for button in safari["shut"]]
            told += [f"not finished in {SECONDS_A_PAGE} s — {page}" for page in chrome["short"] + safari["short"]]
            if safari["typed"] != "81":
                told.append(f"81 typed in the robot's Width gave {safari['typed'] or 'nothing'} in Safari's engine")
            if not safari["ran"]:
                told.append("level 1-1 gave no result in Safari's engine")
            # Half of the dialogs missing would mean the walk itself broke, and its silence nothing.
            if len(both) < len(PAGES) * 3:
                told.append("too few pages and dialogs were seen for this to say anything")
            for fault in told:
                print(f"FAIL {fault}", flush=True)
            bad += len(told)
    print(f"{bad} faults; pictures of both engines in {SHOTS}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
