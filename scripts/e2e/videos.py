#!/usr/bin/env python3
"""End-to-end check of the Videos page (docs/adr/0044-video-programs.md) on the built site, in
headless Chromium:

- /videos while no episode is out: "The first video is coming soon." and a button to Learn's
  projects, nothing else to press; no other page links to it, and it asks not to be indexed. Once
  episodes are out: their cards, and the links;
- /videos?show=all: every season and episode, each with its picture, its title, its one idea and
  Watch (greyed while the video is not on the list, never a link then); an episode that is not out
  says so; a project's episode leads to its project's page, which exists;
- no program's file is fetched before Open in Blocks is pressed, then only that one;
- at 360 px and 1280 px, in English and in Thai, light and dark: nothing scrolls sideways, no word
  is cut off, and the whole page is photographed;
- one press: the Blocks page opens the program over the starter program, with no question, and
  says so; its blocks, its name and its robot are there; the film's next program opens in its place
  with no question either, while nobody has changed it (`--every`: all of the programs);
- a child's own blocks are never replaced without asking: the offer waits, Dismiss keeps the
  blocks, Open it opens the program and Undo brings the child's blocks back; so also for a video's
  program the child has changed;
- a program for a bench offers no robot on the Blocks page; one that drives does;
- a file that does not come is said beside its button, and the page stays;
- the offline copy has every program and picture; no request to another origin, no page errors.

Usage: videos.py http://127.0.0.1:3399 [--every]   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

ARGS = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
BASE = ARGS[0] if ARGS else "http://127.0.0.1:3399"
EVERY = "--every" in sys.argv
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="videos-shots-")
LOCALE = "matpilot.locale.v1"
TABS = "matpilot.blocks.tabs.v2"
META = "matpilot.blocks.program.v1"
HANDED = "matpilot.blocks.fromVideo.v1"
ROBOTS_KEY = "matpilot.robots.v1"
SOME = ["s4-e1-1", "s4-e1-2", "s2-e6-1", "s3-e3-1", "s5-e6-3", "s2-e1-3"]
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


def fetched(page, since=0):
    """The program files asked for since an event."""
    return [event["params"]["request"]["url"].rsplit("/", 1)[-1] for event in page.events[since:]
            if event.get("method") == "Network.requestWillBeSent"
            and "/video-programs/" in event["params"]["request"]["url"]]


def fresh(page, locale="en", keep=None):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('{LOCALE}', '{locale}')")
    for key, value in (keep or {}).items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")


def videos(page, query="?show=all"):
    page.go(f"{BASE}/videos{query}")
    page.until(f"!!{T('videos-page')}")
    page.wait(0.4)


def nothing_out(page):
    fresh(page)
    videos(page, "")
    cards = page.eval("document.querySelectorAll('.videos-episode').length")
    linked = []
    for path in ("/", "/blocks", "/learn"):
        page.go(f"{BASE}{path}")
        linked.append(page.eval("document.querySelectorAll('a[href=\"/videos\"]').length"))
    videos(page, "")
    if cards:
        check("with episodes out, the other pages link to Videos", all(linked), repr(linked))
        check("every card is of an episode that is out", not page.eval("!!document.querySelector('.videos-not-out')"))
        return
    check("with nothing out, the page says the first video is coming",
          "coming soon" in (page.eval(f"{T('videos-none')}?.innerText") or ""))
    check("and leads to Learn's projects",
          page.eval(f"{T('videos-none')}?.querySelector('a')?.getAttribute('href')") == "/learn/projects")
    check("no other page links to it", linked == [0, 0, 0], repr(linked))
    check("it asks not to be indexed",
          "noindex" in (page.eval("document.querySelector('meta[name=robots]')?.content") or ""))
    size(page, 360, 740, mobile=True)
    videos(page, "")
    page.shot().save(os.path.join(SHOTS, "nothing-out-360.png"))
    size(page, 1280, 900)


CUT = """[...document.querySelectorAll(['h1', 'h2', 'h3', 'p', 'button', 'a', 'li'].map(tag => '.videos-page ' + tag).join())]
  .filter(el => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && el.clientWidth > 1
    && !el.closest('.studio-bar')).map(el => el.textContent.slice(0, 40))"""


def looks(page):
    for locale in ("en", "th"):
        for width, height in ((360, 740), (1280, 900)):
            for dark in (False, True):
                name = f"{locale}-{width}-{'dark' if dark else 'light'}"
                fresh(page, locale)
                size(page, width, height, dark, mobile=width < 600)
                videos(page)
                # The pictures load as they come near: go down the page once.
                page.eval("""(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) {
                  window.scrollTo(0, y); await new Promise(done => setTimeout(done, 60)); }
                  window.scrollTo(0, 0); })()""")
                page.until("[...document.querySelectorAll('.videos-picture')].every(img => img.complete && img.naturalWidth > 0)")
                wide = page.eval("document.documentElement.scrollWidth - window.innerWidth")
                check(f"{name}: nothing scrolls sideways", wide <= 0, f"{wide} px")
                cut = page.eval(CUT)
                check(f"{name}: no word is cut off", not cut, repr(cut[:4]))
                tall = page.eval("document.documentElement.scrollHeight")
                # In pieces: a phone's page is long.
                step = 2400 if width < 600 else 2000
                for part, top in enumerate(range(0, tall, step)):
                    page.shot([0, top, width, min(step, tall - top)], beyond=True).save(
                        os.path.join(SHOTS, f"{name}-{part + 1}.png"))
    size(page, 1280, 900)


def every_episode(page):
    fresh(page)
    since = len(page.events)
    videos(page)
    seasons = page.eval("document.querySelectorAll('.videos-season').length")
    cards = page.eval("[...document.querySelectorAll('.videos-episode')].map(el => el.id)")
    check("?show=all has six seasons of six episodes", seasons == 6 and len(cards) == 36, f"{seasons}, {len(cards)}")
    states = page.eval("[...document.querySelectorAll('[data-testid^=watch-]')].map(el => [el.tagName, el.dataset.state])")
    check("Watch is on every card, a link only when the video is on the list",
          len(states) == 36 and all((tag == "A") == (state == "ready") for tag, state in states), repr(states[:3]))
    projects = page.eval("[...document.querySelectorAll('[data-testid^=project-]')].map(el => el.getAttribute('href'))")
    found = page.eval(f"Promise.all({json.dumps(projects)}.map(href => fetch(href).then(r => r.ok)))")
    check("the projects' episodes lead to their projects' pages", len(projects) == 7 and all(found), repr(projects))
    buttons = page.eval("[...document.querySelectorAll('[data-testid^=open-]')].map(el => el.dataset.testid.slice(5))")
    names = page.eval("[...document.querySelectorAll('[data-testid^=open-]')].map(el => el.getAttribute('aria-label'))")
    check("every program has one button, with its name for a screen reader",
          len(buttons) == 70 and len(set(names)) == 70, f"{len(buttons)}, {len(set(names))}")
    check("no program's file is fetched before one is opened", fetched(page, since) == [], repr(fetched(page, since)))
    kept = page.eval("fetch('/offline-files.json').then(r => r.text())")
    missing = [i for i in buttons if f"/video-programs/{i}.json" not in kept] + \
              [c for c in cards if f"/video-thumbs/{c}.webp" not in kept]
    check("the offline copy has every program and picture", not missing, repr(missing[:4]))
    videos(page, "?show=all#s4-e1")
    top = page.rect("document.getElementById('s4-e1')")[1]
    check("an episode has an address of its own", 0 <= top < 500, f"{top}")
    return buttons


def file_of(program):
    path = os.path.join(HERE, "..", "..", "out", "video-programs", f"{program}.json")
    return json.load(open(path, encoding="utf-8")) if os.path.exists(path) else None


def types(state):
    """How many blocks of each type a program's tabs hold."""
    count = {}

    def walk(value):
        if isinstance(value, list):
            for each in value:
                walk(each)
        elif isinstance(value, dict):
            if "type" in value and "shadow" not in value:
                count[value["type"]] = count.get(value["type"], 0) + 1
            for key, each in value.items():
                # A shadow under a real block is not shown.
                if key == "shadow" and "block" in value:
                    continue
                walk(each)

    for tab in state["tabs"]:
        walk(tab["workspace"].get("blocks", {}))
    return count


def press(page, program):
    """Open in Blocks, on the Videos page; waits for the Blocks page to be ready."""
    page.eval(f"{T('open-' + program)}.scrollIntoView({{block: 'center'}})")
    page.wait(0.2)
    page.click(T(f"open-{program}"))
    page.until("location.pathname === '/blocks'")
    page.until(f"{dp.WS}?.dataset.status === 'ready'")
    page.wait(0.6)


def kept(page):
    return json.loads(page.eval(f"localStorage.getItem('{TABS}')") or "{}")


def one_press(page, every):
    fresh(page)
    first = True
    for program in every:
        videos(page)
        since = len(page.events)
        press(page, program)
        asked = page.eval(f"!!{T('from-video')}")
        notice = page.eval(f"{T('opened-notice')}?.innerText") or ""
        made = file_of(program)
        same = made and types(kept(page)) == types(made)
        meta = json.loads(page.eval(f"localStorage.getItem('{META}')") or "{}")
        ok = (not asked and "as in the video" in notice and same and meta.get("name") == made["name"]
              and (meta.get("robot") or {}).get("name") == (made.get("robot") or {}).get("name")
              and fetched(page, since) == [f"{program}.json"]
              and page.eval(f"localStorage.getItem('{HANDED}')") is None)
        check(f"one press opens {program} “{made and made['name']}”" + (" over the starter program" if first else " over the last one"),
              ok, f"asked {asked}, notice {notice!r}, same blocks {same}, meta {str(meta)[:90]}, {fetched(page, since)}")
        if program in SOME:
            page.shot().save(os.path.join(SHOTS, f"opened-{program}.png"))
        first = False


OWN = dp.program(
    {"type": "mp_motor_run_for", "fields": {"PORT": "C", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
     "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 123}}}}})


def own_work(page):
    fresh(page, keep={TABS: json.dumps(OWN)})
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'")
    mine = types(kept(page))
    check("the child's own program is there to begin with", "mp_motor_run_for" in mine and "123" in json.dumps(kept(page)), repr(mine))
    videos(page)
    press(page, "s4-e1-2")
    offer = page.eval(f"{T('from-video')}?.innerText") or ""
    check("over a child's own blocks it asks first", "At the same time" in offer and "Open it" in offer, repr(offer))
    check("and the child's blocks are still there", types(kept(page)) == mine)
    page.shot().save(os.path.join(SHOTS, "asks-first.png"))
    size(page, 360, 740, mobile=True)
    page.wait(0.6)
    page.shot().save(os.path.join(SHOTS, "asks-first-360.png"))
    size(page, 1280, 900)
    page.click(T("from-video-dismiss"))
    check("Dismiss keeps them and puts the offer away",
          types(kept(page)) == mine and not page.eval(f"!!{T('from-video')}")
          and page.eval(f"localStorage.getItem('{HANDED}')") is None)
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'")
    page.wait(0.6)
    check("it does not come back", not page.eval(f"!!{T('from-video')}") and types(kept(page)) == mine)
    videos(page)
    press(page, "s4-e1-2")
    page.click(T("from-video-open"))
    page.wait(0.6)
    check("Open it opens the program", types(kept(page)) == types(file_of("s4-e1-2")))
    page.click(T("notice-undo"))
    page.wait(0.8)
    check("Undo brings the child's blocks back", types(kept(page)) == mine and "123" in json.dumps(kept(page)))


def changed_program(page):
    fresh(page)
    videos(page)
    press(page, "s4-e1-1")
    state = kept(page)
    # The toast's motor turns 185 degrees instead of 184.
    changed = json.dumps(state).replace('"NUM": 184', '"NUM": 185', 1)
    check("(the program was changed)", changed != json.dumps(state))
    page.go(f"{BASE}/docs")
    page.eval(f"localStorage.setItem('{TABS}', {json.dumps(changed)})")
    videos(page)
    press(page, "s4-e1-2")
    check("a video's program the child has changed is the child's: it asks",
          page.eval(f"!!{T('from-video')}") and "At the same time" in page.eval(f"{T('from-video')}.innerText"))


def with_a_robot(page):
    """A child who has a robot on the Robots page: a bench's program does not offer it, nor does Run ask."""
    fresh(page, keep={ROBOTS_KEY: json.loads(dp.robots_store(dp.ROBOT))})
    size(page, 360, 740, mobile=True)
    videos(page)
    press(page, "s4-e1-2")
    check("a program for a bench offers no robot", not page.eval(f"!!{T('robot-offer')}"))
    page.shot().save(os.path.join(SHOTS, "with-a-robot-360.png"))
    size(page, 1280, 900)
    videos(page)
    press(page, "s2-e5-2")
    check("a program that drives on the child's robot still offers it", page.eval(f"!!{T('robot-offer')}"))


def did_not_come(page):
    fresh(page)
    videos(page)
    page.send("Network.setBlockedURLs", {"urls": ["*/video-programs/*"]})
    page.eval(f"{T('open-s4-e1-1')}.scrollIntoView({{block: 'center'}})")
    page.wait(0.2)
    page.click(T("open-s4-e1-1"))
    page.until(f"!!{T('episode-s4-e1')}.querySelector('[role=alert]')")
    said = page.eval(f"{T('episode-s4-e1')}.querySelector('[role=alert]').innerText")
    check("a file that does not come is said beside its button", "did not come" in said and page.eval("location.pathname") == "/videos", said)
    page.shot().save(os.path.join(SHOTS, "did-not-come.png"))
    page.send("Network.setBlockedURLs", {"urls": []})
    press(page, "s4-e1-1")
    check("and a second press opens it", page.eval(f"!!{T('opened-notice')}"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    for old in glob.glob(os.path.join(SHOTS, "*.png")):
        os.remove(old)
    port = int(os.environ.get("E2E_PORT", "9361"))
    profile = tempfile.mkdtemp(prefix="matpilot-videos-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        size(page, 1280, 900)
        nothing_out(page)
        buttons = every_episode(page)
        one_press(page, buttons if EVERY else SOME)
        own_work(page)
        changed_program(page)
        with_a_robot(page)
        looks(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
        did_not_come(page)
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
