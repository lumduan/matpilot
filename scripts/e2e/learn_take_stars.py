#!/usr/bin/env python3
"""End-to-end check of taking a learner's stars to another device by a code and a link (ADR 0031,
amendment of 2026-12-31; src/lib/share/stars-link.ts, src/lib/learn/stars-here.ts,
src/components/learn/TakeStars.tsx and StarsOffer.tsx), on the built site, in headless Chromium. One
browser is the school's tablet, and a second one, with a profile of its own, is the phone at home.

- the learner's menu on the Learn map has "Take my stars to another device"; before the first pass
  it is grey and, pressed, says why; the map's top is as it was at 1280 x 720;
- its window has a code and a link that starts with this site's address and says so, the face, the
  levels and the stars, and says that programs stay here;
- on a phone that never saw the site the link shows the face, the levels and the stars, and keeps
  nothing until one press; then the map has the stars, the face, and goes on from the same level;
- the same link again says that they are here, and nothing kept changes; Not now keeps nothing;
- back on the tablet, where three children learn, the phone's link asks whose the stars are, the same
  face first, with what each would gain; the better result of each level stays, with the tablet's
  programs, names and faces; somebody new can be added; the other learners are as they were;
- a browser that will not keep them says so and loses nothing;
- a link that is cut, changed or of a newer MatPilot is refused in words; levels this MatPilot does
  not have are said, and kept;
- inside another app (ADR 0049) the way to the phone's browser comes first, with the link;
- in Thai and English, 390 and 1280 px, light and dark: nothing scrolls sideways, what there is to
  press is 44 px high;
- a browser without CompressionStream (an old tablet) makes and opens the link like any other;
- no page errors, no request to another origin, and no request that carries the stars.

Usage: learn_take_stars.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
HOST = BASE.split("://", 1)[1]
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-take-stars-")
T = dp.by_testid
LOCALE = "matpilot.locale.v1"
PROGRESS = "matpilot.learn.progress.v1"
LEARNERS = "matpilot.learn.learners.v1"
PLOY = {"hair": "bob", "extra": "glasses", "skin": 2, "hairColour": 1, "ground": 4}
TON = {"hair": "side", "extra": "cap", "skin": 1, "hairColour": 1, "ground": 0}
MINT = {"hair": "tails", "extra": "none", "skin": 1, "hairColour": 0, "ground": 2}
OLD_TABLET = "delete window.CompressionStream; delete window.DecompressionStream;"
# localStorage that keeps nothing more, as a full or a blocked one does.
FULL = "Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }"
LINE_ANDROID = ("Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) "
                "Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36 Line/15.12.1/IAB")
FACEBOOK_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 "
                   "[FBAN/FBIOS;FBAV/488.0.0.68.101;FBDV/iPhone12,8;FBSN/iOS;FBSV/18.1]")
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def text(page, testid):
    return (page.eval(f"{T(testid)}?.innerText ?? ''") or "").strip()


def there(page, testid):
    return page.eval(f"!!{T(testid)}")


def stored(page, key):
    return page.eval(f"JSON.parse(localStorage.getItem({json.dumps(key)}) ?? 'null')")


def store(page, key, value):
    page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value if isinstance(value, str) else json.dumps(value))})")


def everything(page):
    """Who learns here and all they have, as this browser keeps it."""
    return page.eval("Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('matpilot.learn')).map(([key, value]) => [key, JSON.parse(value)]))")


def level(stars, program=None, blocks=5):
    return {"passed": stars > 0, "stars": stars, "blocks": blocks if stars else None, "program": program}


def program(distance, ports=2):
    """A kept program, with old-ports.ts's mark (ROBOT_PORTS); `None`: from before there was one."""
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": distance}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]},
            **({"robotPorts": ports} if ports else {})}


def size(page, width, height, dark=False, agent=None):
    phone = width < 900
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": phone})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": phone, "maxTouchPoints": 5 if phone else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "pointer", "value": "coarse" if phone else "fine"},
        {"name": "prefers-reduced-motion", "value": "reduce"}]})
    if agent is not None:
        page.send("Emulation.setUserAgentOverride", {"userAgent": agent})


def shot(page, name):
    page.wait(0.3)
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}.png"))


def fresh(page, locale="en"):
    """This browser with nothing kept but its language."""
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    store(page, LOCALE, locale)


def visit(page, address):
    """A new visit to `address`, as from a camera: never only another `#` of the page open now."""
    page.go(f"{BASE}/404")
    page.go(address)
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)


def the_map(page):
    visit(page, f"{BASE}/learn")
    page.until(f"!!{T('learner-0')} && !{T('learner-0')}.disabled", 30)


def on_every_page(page, script):
    page.send("Page.enable")
    return page.send("Page.addScriptToEvaluateOnNewDocument", {"source": script})["identifier"]


def not_any_more(page, identifier):
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": identifier})


def escape(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.3)


def menu(page):
    if not there(page, "learner-menu"):
        page.click("document.querySelector('.learner-chip[aria-pressed=true]')")
        page.until(f"!!{T('learner-menu')}", 5)


def take(page):
    """The link the learner's own menu gives."""
    menu(page)
    page.click(T("learners-take"))
    page.until(f"!!{T('share-link')}", 20)
    return page.eval(f"{T('share-link')}.value")


def offer(page, link):
    visit(page, link)
    page.until(f"!!{T('stars-offer')}", 60)
    page.wait(0.3)


def fits(page, testid):
    """In the window, nothing scrolls sideways, and every button is high enough for a finger."""
    return page.eval(f"""(() => {{ const box = {T(testid)}.getBoundingClientRect();
      const low = [...{T(testid)}.querySelectorAll('button, a.button')].filter((b) => !b.classList.contains('link-button'))
        .map((b) => [b.innerText.trim(), Math.round(b.getBoundingClientRect().height)]).filter(([, high]) => high < 44);
      return [box.x >= 0 && box.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth, low]; }})()""")


def the_tablet(page):
    """The school's tablet: a class's three learners, and Ploy takes the stars along."""
    size(page, 1280, 720)
    fresh(page)
    the_map(page)
    top = page.eval("JSON.stringify([...document.querySelectorAll('.learn-intro button, .learn-intro a')].map((e) => e.dataset.testid ?? e.className))")
    check("the map's top has nothing new", "take" not in top and "stars" not in top, top)
    menu(page)
    check("before the first pass Take my stars is there, grey",
          page.eval(f"{T('learners-take')}.getAttribute('aria-disabled')") == "true")
    page.click(T("learners-take"))
    check("pressed, it says why", text(page, "stars-none") == "No stars yet. Pass a level first.", text(page, "stars-none"))
    escape(page)

    store(page, LEARNERS, {"list": [{"id": "first", "name": "Ton", "face": TON}, {"id": "mint0001", "name": "Mint", "face": MINT},
                                    {"id": "ploy0001", "name": "Ploy", "face": PLOY}], "current": "ploy0001"})
    store(page, PROGRESS, {"levels": {"claw-1": level(2)}, "last": "claw-1"})
    store(page, f"{PROGRESS}.mint0001", {"levels": {"moves-1": level(1)}, "last": "moves-1"})
    ploy = {"levels": {**{f"moves-{k}": level(3 if k % 2 else 2, program(100 * k)) for k in range(1, 8)},
                       "moves-8": level(0, program(80, ports=None)), "own-abcd1234": level(3)}, "last": "moves-8"}
    store(page, f"{PROGRESS}.ploy0001", ploy)
    the_map(page)
    menu(page)
    check("with stars it is on", page.eval(f"{T('learners-take')}.getAttribute('aria-disabled')") == "false")
    shot(page, "menu-1280")
    link = take(page)
    check("the link opens this site's Learn page, and holds the stars after its #",
          link.startswith(f"{BASE}/learn#stars=1.") and link.endswith(".z") and len(link) < 80, link)
    said = text(page, "share-dialog")
    check("the window says what stays, who can see it, and how the link starts",
          "Your programs and the levels you made stay on this device" in said and "Anybody with the link" in said and
          text(page, "share-look").endswith(f"{BASE}/"), said)
    check("it shows 7 levels and 18 stars", "Levels passed: 7, stars: 18" in page.eval(f"{T('stars-held')}.textContent"), page.eval(f"{T('stars-held')}.textContent"))
    version = page.eval(f"Number({T('share-qr')}?.dataset.version ?? 99)")
    check("a beginner's code is a small one", version <= 5, version)
    shot(page, "take-1280")
    escape(page)
    page.wait(0.3)
    check("closed, the keyboard is back at the face", page.eval("document.activeElement?.className ?? ''").startswith("learner-chip"))
    for width, height, dark, locale in ((390, 844, False, "th"), (390, 844, True, "en"), (1280, 720, False, "th")):
        size(page, width, height, dark)
        store(page, LOCALE, locale)
        the_map(page)
        check(f"the same link, {locale} {width}{' dark' if dark else ''}", take(page) == link)
        wide, low = fits(page, "share-dialog")
        check(f"the window fits, {locale} {width}{' dark' if dark else ''}", wide and low == [], repr(low))
        shot(page, f"take-{locale}-{width}{'-dark' if dark else ''}")
    # An old tablet's browser has no CompressionStream.
    size(page, 768, 1024)
    store(page, LOCALE, "en")
    old = on_every_page(page, OLD_TABLET)
    the_map(page)
    check("an old tablet makes the same link", page.eval("typeof CompressionStream") == "undefined" and take(page) == link)
    not_any_more(page, old)
    return link


def the_phone(page, link):
    """A phone that never saw the site; then a day of play on it, and the link back."""
    size(page, 390, 844)
    page.go(link)
    page.until(f"!!{T('stars-offer')}", 60)
    page.wait(0.5)
    kind = page.eval("document.querySelector('.stars-offer').dataset.kind")
    held = page.eval(f"{T('stars-held')}.textContent")
    check("a phone where nobody has learned is not asked who", kind == "fresh" and not there(page, "stars-whose"), kind)
    check("it shows the levels and the stars, and a face", "Levels passed: 7, stars: 18" in held and
          page.eval(f"!!{T('stars-held')}.querySelector('.learner-face')"), held)
    check("nothing is kept before the press", stored(page, PROGRESS) is None and stored(page, LEARNERS) is None)
    check("it says that they stay in this browser, with the link for another", "They stay in this browser" in text(page, "stars-offer"))
    shot(page, "offer-390")
    page.click(T("stars-copy"))
    page.wait(0.3)
    check("Copy link copies the link", page.eval("navigator.clipboard.readText()") == link)
    page.click(T("stars-not-now"))
    page.until(f"!{T('stars-offer')}", 10)
    check("Not now keeps nothing, and the link is gone from the address",
          stored(page, PROGRESS) is None and page.eval("location.hash") == "", page.eval("location.href"))

    store(page, LOCALE, "th")
    old = on_every_page(page, OLD_TABLET)
    offer(page, link)
    check("in Thai, the address still brings them", text(page, "stars-offer").startswith("ดาวจากอีกเครื่อง"), text(page, "stars-offer")[:80])
    wide, low = fits(page, "stars-offer")
    check("the window fits a phone in Thai", wide and low == [], repr(low))
    shot(page, "offer-th-390")
    page.click(T("stars-keep"))
    page.until(f"!!{T('stars-kept')}", 20)
    shot(page, "kept-th-390")
    check("one press keeps them, and says how many", page.eval(f"{T('stars-kept')}.dataset.gained") == "18")
    page.click(T("stars-done"))
    page.until(f"!{T('stars-offer')}", 10)
    not_any_more(page, old)
    page.wait(0.5)
    kept = stored(page, PROGRESS)
    check("every level is there with its stars, no program, nothing of their own levels",
          {k: v["stars"] for k, v in kept["levels"].items()} == {f"moves-{k}": 3 if k % 2 else 2 for k in range(1, 8)}
          and all(v["program"] is None and v["passed"] for v in kept["levels"].values()), repr(kept)[:300])
    check("with their face, and no second learner", [each.get("face") for each in stored(page, LEARNERS)["list"]] == [PLOY], repr(stored(page, LEARNERS)))
    check("the map shows them at once", page.eval(f"{T('learn-bubble-moves-1')}.dataset.state") == "passed" and
          page.eval(f"{T('learn-bubble-moves-1')}.querySelector('.learn-stars').dataset.stars") == "3")
    check("Carry on goes to the level they were in", page.eval(f"{T('learn-continue')}.getAttribute('href')").endswith("/learn/moves-8"),
          page.eval(f"{T('learn-continue')}.getAttribute('href')"))
    shot(page, "map-after-th-390")

    before = everything(page)
    for _ in range(2):
        offer(page, link)
        check("the same link again says that they are here", there(page, "stars-here") and not there(page, "stars-keep"), text(page, "stars-offer"))
        page.click(T("stars-ok"))
        page.until(f"!{T('stars-offer')}", 10)
    check("and nothing that is kept has changed", everything(page) == before, repr([before, everything(page)])[:400])

    # An evening on the phone: 1-8 passed, 1-2 better.
    store(page, LOCALE, "en")
    kept["levels"]["moves-2"]["stars"] = 3
    kept["levels"]["moves-8"] = level(1, program(77))
    kept["levels"]["moves-1"]["stars"] = 1  # as if this link were older than the tablet
    store(page, PROGRESS, kept)
    the_map(page)
    return take(page)


def back_at_school(page, link, first):
    """The phone's stars on the tablet, where three learn."""
    page.go(f"{BASE}/404")
    size(page, 1280, 720)
    store(page, LOCALE, "en")
    was = {key: stored(page, key) for key in (PROGRESS, f"{PROGRESS}.mint0001", f"{PROGRESS}.ploy0001", LEARNERS)}
    offer(page, link)
    order = page.eval(f"[...{T('stars-whose')}.querySelectorAll('button')].map((b) => [b.dataset.testid, b.dataset.likely ?? '', b.dataset.gains ?? ''])")
    check("it asks whose they are, their face first, with what each would gain",
          order == [["stars-for-ploy0001", "true", "2"], ["stars-for-first", "false", "18"], ["stars-for-mint0001", "false", "17"], ["stars-new", "", ""]], repr(order))
    shot(page, "whose-1280")
    size(page, 390, 844)
    store(page, LOCALE, "th")
    offer(page, link)
    wide, low = fits(page, "stars-offer")
    check("the question fits a phone in Thai", wide and low == [], repr(low))
    shot(page, "whose-th-390")
    size(page, 390, 844, dark=True)
    shot(page, "whose-th-390-dark")
    size(page, 1280, 720)
    store(page, LOCALE, "en")
    offer(page, link)
    page.click(T("stars-for-ploy0001"))
    page.until(f"!!{T('stars-kept')}", 20)
    page.click(T("stars-done"))
    page.wait(0.5)
    now, then = stored(page, f"{PROGRESS}.ploy0001"), was[f"{PROGRESS}.ploy0001"]
    check("the better of each level stays", {k: v["stars"] for k, v in now["levels"].items()} ==
          {**{f"moves-{k}": 3 if k % 2 else 2 for k in range(1, 8)}, "moves-2": 3, "moves-8": 1, "own-abcd1234": 3}, repr(now)[:400])
    then["levels"]["moves-8"]["program"] = program(80)  # one from before gets its mark as it is read
    lost = {k: [v["program"], now["levels"][k]["program"]] for k, v in then["levels"].items() if now["levels"][k]["program"] != v["program"]}
    check("the tablet's programs stay", len(then["levels"]) == 9 and lost == {}, repr(lost)[:400])
    check("names, faces and the other learners are as they were",
          stored(page, LEARNERS) == was[LEARNERS] and stored(page, PROGRESS) == was[PROGRESS]
          and stored(page, f"{PROGRESS}.mint0001") == was[f"{PROGRESS}.mint0001"])

    # Somebody else's: asked after all, and added as somebody new.
    offer(page, first)
    check("their first link is known on the tablet", "Ploy has all of these stars" in text(page, "stars-here"), text(page, "stars-offer"))
    page.click(T("stars-another"))
    page.until(f"!!{T('stars-whose')}", 5)
    page.click(T("stars-new"))
    page.until(f"!!{T('stars-kept')}", 20)
    page.click(T("stars-done"))
    page.wait(0.5)
    people = stored(page, LEARNERS)
    check("a new learner gets them, and is the one shown", len(people["list"]) == 4 and people["current"] == people["list"][3]["id"]
          and people["list"][:3] == was[LEARNERS]["list"], repr(people))
    check("the others keep theirs", stored(page, f"{PROGRESS}.ploy0001") == now)


def not_kept(page, link):
    """A browser that keeps nothing more."""
    size(page, 390, 844)
    fresh(page)
    store(page, PROGRESS, {"levels": {"claw-1": level(2, program(10))}, "last": "claw-1"})
    before = everything(page)
    full = on_every_page(page, FULL)
    offer(page, link)
    page.click(T("stars-for-first"))
    page.wait(0.5)
    check("a browser that will not keep them says so, and the link stays in the address",
          there(page, "stars-not-kept") and page.eval("location.hash").startswith("#stars="), text(page, "stars-offer"))
    check("and what was there is there", everything(page) == before)
    not_any_more(page, full)
    offer(page, link)
    page.click(T("stars-for-first"))
    page.until(f"!!{T('stars-kept')}", 20)
    kept = stored(page, PROGRESS)["levels"]
    check("a learner with no name and no face of their own gets the face that came, and keeps the program there was",
          [each.get("face") for each in stored(page, LEARNERS)["list"]] == [PLOY] and kept["claw-1"]["program"] == program(10)
          and kept["claw-1"]["stars"] == 2 and kept["moves-1"]["stars"] == 3, repr(stored(page, LEARNERS)))


def refused(page, link):
    size(page, 390, 844)
    fresh(page)
    bad = {"cut": (link[:-5], "This link is damaged"), "changed": (link[:-9] + ("A" if link[-9] != "A" else "B") + link[-8:], "This link is damaged"),
           "newer": (link.replace("#stars=1.", "#stars=2."), "newer MatPilot"),
           "made up": (f"{BASE}/learn#stars=1.%3Cimg%20src=x%20onerror=alert(1)%3E.z", "This link is damaged")}
    for name, (address, words) in bad.items():
        offer(page, address)
        check(f"a link that is {name} is refused in words", words in text(page, "stars-refused") and not there(page, "stars-keep"), text(page, "stars-offer"))
        check(f"{name}: nothing is kept", stored(page, PROGRESS) is None)
    shot(page, "refused-390")
    # Made by a later MatPilot, with a unit of its own written out (stars-link.test.ts has this link).
    offer(page, f"{BASE}/learn#stars=1.JCAEF_Lsolar-powerDHMAAADZIAAI_Lsolar-powerCEgNrC.z")
    check("a level this MatPilot does not have is said", "does not have 1 of the levels" in text(page, "stars-unknown"), text(page, "stars-offer"))
    page.click(T("stars-keep"))
    page.until(f"!!{T('stars-kept')}", 20)
    check("and kept for later", sorted(stored(page, PROGRESS)["levels"]) == ["ai-answer-8", "claw-12", "solar-power-2"])


def inside_an_app(page, link):
    part = link.split("#", 1)[1]
    fresh(page, "th")
    size(page, 390, 844, agent=LINE_ANDROID)
    offer(page, link)
    check("inside LINE the way out comes before the question, and takes the link along",
          page.eval(f"{T('stars-out-open')}?.getAttribute('href')") == f"{BASE}/learn?openExternalBrowser=1#{part}",
          page.eval(f"{T('stars-out-open')}?.getAttribute('href')"))
    check("they can still be kept there", there(page, "stars-keep"))
    wide, low = fits(page, "stars-offer")
    check("it fits", wide and low == [], repr(low))
    shot(page, "line-th-390")
    size(page, 390, 844, agent=FACEBOOK_IPHONE)
    offer(page, link)
    check("where an app has no documented way out, the link is there to copy",
          page.eval(f"{T('stars-out')}?.dataset.way") == "menu" and there(page, "in-app-copy"), text(page, "stars-offer"))
    shot(page, "facebook-th-390")


def start(chrome, port, profile):
    return subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}",
                             f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
                             "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                             dp.stay_here(BASE), "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9368"))
    pages, links = [], {}
    tablet = tempfile.mkdtemp(prefix="matpilot-stars-tablet-")
    phone = tempfile.mkdtemp(prefix="matpilot-stars-phone-")
    for who, profile in (("the tablet's", tablet), ("the phone's", phone), ("the tablet's, a day later,", tablet)):
        browser = start(chrome, port, profile)
        try:
            page = dp.open_page(port)
            page.send("Browser.grantPermissions", {"origin": BASE, "permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"]})
            if profile == phone:
                links["phone"] = the_phone(page, links["tablet"])
                inside_an_app(page, links["tablet"])
            elif "tablet" not in links:
                links["tablet"] = the_tablet(page)
                page.go(f"{BASE}/404")
            else:
                back_at_school(page, links["phone"], links["tablet"])
                not_kept(page, links["tablet"])
                refused(page, links["tablet"])
            errors = page.errors()
            check(f"{who} page has no errors", not errors, "; ".join(errors[:5]))
            pages.append(page)
        finally:
            dp.stop_browser(browser)
    for profile in (tablet, phone):
        shutil.rmtree(profile, ignore_errors=True)
    requests = [event["params"]["request"] for page in pages for event in page.events
                if event.get("method") == "Network.requestWillBeSent"]
    others = sorted({r["url"] for r in requests if not r["url"].startswith((BASE, "blob:", "data:", "about:"))})
    check("no request to another origin", requests and not others, repr(others))
    parts = [link.split("#stars=")[1] for link in links.values()]
    carries = [r["url"][:120] for r in requests
               if any(part in json.dumps([r["url"], r.get("postData", ""), r.get("headers", {})]) for part in parts)]
    check("no request carries the stars", carries == [], repr(carries))
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    for name in failed:
        print("  FAILED:", name)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
