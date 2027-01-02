#!/usr/bin/env python3
"""The page for the big screen, /room (ADR 0057; src/components/room/RoomPage.tsx), on the built site, in
headless Chromium. The browser finds the site at the addresses a class would use, though it is served
here (docs_pictures.PageAt).

- at the address of a computer in the room, http://192.0.2.23:8000, and at https://matpilot.org: the
  address stands there letter for letter, on one line, in digits that can be read from afar, and the
  QR code, read out of the screenshot square by square, says exactly this address;
- only in a room it asks for the same Wi-Fi; https:// is not among what is typed, http:// is;
- in a room the last and smallest line says where a robot can be connected: http://localhost with the same
  number, at the computer that gives MatPilot away;
- at 1024 x 768 (a projector), 1280 x 720, 1920 x 1080 and 390 x 844, light and dark, all of it is in the
  window with nothing cut off; a longer address still has one line on a projector, and a short one, with its high
  letters, leaves room for all the rest, also under a browser's own bars (1280 x 600);
- at localhost and 127.0.0.1 there is neither an address to type nor a code: it says that no other
  device can open this one, and where the right one is;
- in English, Thai and Spanish; the language button changes it where it is; the name leads home;
- the Docs for grown-ups lead there in every language; it is not in the sitemap and not in the top menu;
- no page errors, no request to another origin.

Usage: room_page.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import functools
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-room-")
T = dp.by_testid
LOCALE = "matpilot.locale.v1"
ROOM = "http://192.0.2.23:8000"  # nobody's address (RFC 5737)
LONGEST = "http://192.168.100.200:18000"
SHORTEST = "http://10.0.0.7"
SITE = "https://matpilot.org"
SIZES = {"projector": (1024, 768), "laptop": (1280, 720), "wide": (1920, 1080), "phone": (390, 844)}
WORDS = {
    "en": (("Type", "Scan", "Same Wi-Fi"), ("Only this computer", "/room")),
    "th": (("พิมพ์", "สแกน", "Wi-Fi เดียวกัน"), ("เฉพาะคอมพิวเตอร์เครื่องนี้", "/room")),
    "es": (("Escribe", "Escanea", "El mismo Wi-Fi"), ("Solo esta computadora", "/room")),
}
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, name, dark=False):
    width, height = SIZES.get(name, (1280, 600))
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark" if dark else "light"}]})
    page.wait(0.3)


def open_room(page, address, locale="en"):
    page.go(f"{address}/docs/credits")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.go(f"{address}/room")
    page.until(f"!document.documentElement.hasAttribute('data-words-wait') && !!{T('room')}?.dataset.reach", timeout=30)
    page.wait(0.3)


def text(page, selector="document.querySelector('main')"):
    return page.eval(f"({selector}?.innerText ?? '').replace(/\\u00a0/g, ' ')")


def outside(page):
    """What is not wholly in the window, of all there is to read: names, or nothing."""
    return page.eval("""(() => {
      const wide = document.documentElement.scrollWidth - innerWidth, high = document.documentElement.scrollHeight - innerHeight;
      const out = [...document.querySelectorAll('.room p, .room svg, .room-code')].filter((each) => {
        const box = each.getBoundingClientRect();
        return box.width > 0 && (box.left < -0.5 || box.right > innerWidth + 0.5 || box.top < -0.5 || box.bottom > innerHeight + 0.5);
      }).map((each) => each.dataset.testid ?? each.getAttribute('class') ?? each.tagName);
      return [...(wide > 0 ? [`${wide} px too wide`] : []), ...(high > 0 ? [`${high} px too high`] : []), ...out];
    })()""")


def code(page):
    """What the code says, as a camera would see it: read from the screen, without its round corners."""
    x, y, side, _ = page.rect(T("room-qr"))
    edge = side * 0.05
    try:
        return dp.qr_text(page.shot(clip=[x + edge, y + edge, side - 2 * edge, side - 2 * edge]))
    except (ValueError, UnicodeDecodeError) as error:
        return f"cannot be read: {error}"


def line_of(page):
    """The address's letters: how high they are, and how many lines they take."""
    return page.eval(f"""(() => {{
      const line = {T('room-address')}, style = getComputedStyle(line);
      return [parseFloat(style.fontSize), Math.round(line.getBoundingClientRect().height / parseFloat(style.lineHeight))];
    }})()""")


def for_the_room(page, address, typed, name):
    in_a_room = address.startswith("http://")
    for locale, (ways, _) in WORDS.items():
        size(page, "projector")
        open_room(page, address, locale)
        said = text(page)
        check(f"{name}, {locale}: the address to type stands there", text(page, T("room-address")).strip() == typed, said[:200])
        check(f"{name}, {locale}: a word for each picture, the Wi-Fi only in a room",
              ways[0] in said and ways[1] in said and (ways[2] in said) == in_a_room == page.eval(f"!!{T('room-wifi')}"), said[:200])
        robot = text(page, T("room-robot"))
        check(f"{name}, {locale}: where a robot can be connected, in a room only, and last",
              said.rstrip().endswith(robot) and "http://localhost:8000 " in robot if in_a_room else not robot, robot or said[-200:])
        for window in SIZES:
            size(page, window)
            check(f"{name}, {locale}, {window}: all of it is in the window", not (out := outside(page)), "; ".join(out[:5]))
            page.shot().save(os.path.join(SHOTS, f"{name}-{locale}-{window}.png"))
    open_room(page, address)
    for window in SIZES:
        for dark in (False, True):
            size(page, window, dark)
            found = code(page)
            check(f"{name}, {window}, {'dark' if dark else 'light'}: the code on the screen says the address", found == f"{address}/", found)
        letters, lines = line_of(page)
        least = 20 if window == "phone" else SIZES[window][0] / 20
        check(f"{name}, {window}: the address is on one line, in letters {least:.0f} px high or more", lines == 1 and letters >= least, f"{letters} px, {lines} lines")
        side = page.rect(T("room-qr"))[3]
        check(f"{name}, {window}: the code is as large as there is room for", side >= min(0.45 * SIZES[window][1], 0.65 * SIZES[window][0]), f"{side} px")
    size(page, "projector", dark=True)
    page.shot().save(os.path.join(SHOTS, f"{name}-dark.png"))
    size(page, "projector")


def only_here(page, address, name):
    for locale, (_, said_there) in WORDS.items():
        size(page, "projector")
        open_room(page, address, locale)
        said = text(page)
        check(f"{name}, {locale}: it says that only this computer can open it, and where the right address is",
              all(each in said for each in said_there), said[:300])
        check(f"{name}, {locale}: neither a code nor an address to type", page.eval(f"!{T('room-qr')} && !{T('room-address')}"))
        for window in SIZES:
            size(page, window)
            check(f"{name}, {locale}, {window}: all of it is in the window", not (out := outside(page)), "; ".join(out[:5]))
            page.shot().save(os.path.join(SHOTS, f"{name}-{locale}-{window}.png"))


def ways_in_and_out(page):
    size(page, "wide")
    for locale in WORDS:
        page.go(f"{BASE}/docs")
        page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
        page.go(f"{BASE}/docs/grown-ups")
        page.until("!document.documentElement.hasAttribute('data-words-wait') && !!document.getElementById('room-title')", timeout=30)
        check(f"the Docs for grown-ups lead there, {locale}", page.eval(
            "!!document.getElementById('room-title').closest('section').querySelector('a[href=\"/room\"]')"))
        page.eval("document.getElementById('room-title').scrollIntoView({ block: 'start', behavior: 'instant' })")
        page.wait(0.5)
        page.shot().save(os.path.join(SHOTS, f"docs-{locale}.png"))
    check("the top menu does not", page.eval("!document.querySelector('header a[href=\"/room\"]')"))
    with urllib.request.urlopen(f"{BASE}/sitemap.xml", timeout=10) as answer:
        check("nor the sitemap", b"/room<" not in answer.read())
    open_room(page, BASE)
    page.click(T("language-button"))
    page.click(T("language-es"))
    page.until(f"(document.querySelector('main').innerText).includes({json.dumps(WORDS['es'][1][0])})", timeout=20)
    check("the language button changes the page where it is", page.eval("location.pathname") == "/room")
    page.click("document.querySelector('.room-bar a')")
    page.until("location.pathname === '/'", timeout=20)
    check("the name leads home", True)


def went_wrong(page, address):
    errors = page.errors()
    check(f"{address}: no page errors", not errors, "; ".join(errors)[:400])
    urls = [event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"]
    others = sorted({url[:120] for url in urls if not url.startswith((address, BASE, "blob:", "data:", "about:"))})
    check(f"{address}: no request to another origin", urls and not others, repr(others))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9397"))
    profile = tempfile.mkdtemp(prefix="matpilot-room-profile-")
    browser = subprocess.Popen(
        [chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox",
         "--hide-scrollbars", dp.stay_here(), "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for address, typed, name in ((ROOM, "http://192.0.2.23:8000", "room"), (SITE, "matpilot.org", "site")):
            page = dp.open_page(port, functools.partial(dp.PageAt, address=address, base=BASE))
            for_the_room(page, address, typed, name)
            went_wrong(page, address)
        page = dp.open_page(port, functools.partial(dp.PageAt, address=LONGEST, base=BASE))
        size(page, "projector")
        open_room(page, LONGEST)
        letters, lines = line_of(page)
        check("the longest address a room can have has one line on a projector too", lines == 1 and letters >= 45 and not outside(page),
              f"{letters} px, {lines} lines, {outside(page)}")
        check("and its code says it", (found := code(page)) == f"{LONGEST}/", found)
        page.shot().save(os.path.join(SHOTS, "longest.png"))
        page = dp.open_page(port, functools.partial(dp.PageAt, address=SHORTEST, base=BASE))
        for locale in WORDS:
            size(page, "projector")
            open_room(page, SHORTEST, locale)
            for window in [*SIZES, "under a browser's bars"]:
                size(page, window)
                check(f"the shortest address, {locale}, {window}: all of it is in the window", not (out := outside(page)), "; ".join(out[:5]))
        check("with no number in it, the robot's has none", "http://localhost en" in text(page, T("room-robot")), text(page, T("room-robot")))
        page.shot().save(os.path.join(SHOTS, "shortest.png"))
        page = dp.open_page(port)
        only_here(page, BASE, "here")
        open_room(page, f"http://localhost:{urllib.parse.urlsplit(BASE).port}")
        check("localhost is this computer too", page.eval(f"{T('room')}.dataset.reach") == "computer" and page.eval(f"!{T('room-qr')}"))
        ways_in_and_out(page)
        errors = page.errors()
        check("no page errors there", not errors, "; ".join(errors)[:400])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
