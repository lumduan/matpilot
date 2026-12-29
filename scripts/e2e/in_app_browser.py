#!/usr/bin/env python3
"""End-to-end check of the site opened inside another app (ADR 0049), on the built site, in headless
Chromium that gives those apps' user agents (their sources are in src/lib/compat/in-app.test.ts):

- in LINE, Learn says that stars stay in this app, with a link that is LINE's own way out; put away,
  it never comes back; told on one page, no other page tells it again;
- it is in the page's flow at 360, 390, 768 and 1280 px, light and dark, English and Thai: it covers
  nothing, nothing scrolls sideways, and the Blocks page still ends at the window's edge;
- a level with it runs and passes;
- in Facebook on Android the link is an intent link for this page; where the page is still here
  after a press, it shows where the app's own menu is instead; on an iPhone it shows that at once,
  and Copy link copies the page's address;
- a program that came in a link goes along, though the page took it out of its address;
- the home page, the Docs, Robots and Mats say nothing, and in a browser no page does;
- Save on the Blocks page saves no file in an app, does not say it did, and says why; where the
  device has a share sheet, the file goes to it; in a browser it downloads as ever;
- an address with LINE's parameter opens the same page, whose canonical address has none.

What it cannot show is what the apps do: no phone is here (docs/compatibility.md).

Usage: in_app_browser.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import glob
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="in-app-shots-")
DOWNLOADS = tempfile.mkdtemp(prefix="in-app-downloads-")
HOST = BASE.split("://", 1)[1]
T = dp.by_testid
PIXEL = ("Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) "
         "Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36")
LINE_ANDROID = PIXEL + " Line/15.12.1/IAB"
LINE_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
               "Mobile/15E148 Safari Line/15.12.1")
FACEBOOK_ANDROID = PIXEL + " [FB_IAB/FB4A;FBAV/482.0.0.71.108;]"
FACEBOOK_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 "
                   "[FBAN/FBIOS;FBAV/488.0.0.68.101;FBBV/658219612;FBDV/iPhone12,8;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/2;"
                   "FBID/phone;FBLC/en_US;FBOP/5;FBRV/0;IABMV/1]")
CHROME_ANDROID = ("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) "
                  "Chrome/144.0.0.0 Mobile Safari/537.36")
NOTICE = T("in-app-notice")
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name):
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}.png"))


def device(page, agent, width=390, height=760, dark=False, thai=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 900})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": width < 900, "maxTouchPoints": 5 if width < 900 else 1})
    page.send("Emulation.setTimezoneOverride", {"timezoneId": "Asia/Bangkok" if thai else "UTC"})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})
    page.send("Emulation.setUserAgentOverride", {"userAgent": agent, "platform": "iPhone" if "iPhone" in agent else "Linux armv81"})


def fresh(page, path, keep=None):
    """Opens `path` as a device that was never here."""
    page.go(BASE + "/404")
    page.eval("localStorage.clear()")
    for key, value in (keep or {}).items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(json.dumps(value))})")
    page.go(BASE + path)
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)


def told(page):
    """The notice's words, or None. It comes with the page's scripts, so it has a moment."""
    try:
        page.until(f"!!{NOTICE}", 4)
    except TimeoutError:
        return None
    return page.eval(f"{NOTICE}.querySelector('.in-app-says').textContent.trim()")


def href(page, testid="in-app-open"):
    return page.eval(f"{T(testid)}?.getAttribute('href') ?? null")


def way(page):
    return page.eval(f"{NOTICE}?.dataset.way ?? null")


def in_line(page):
    device(page, LINE_ANDROID)
    fresh(page, "/learn")
    words = told(page)
    check("in LINE, Learn says that stars stay in this app",
          words == "Stars you get here stay in this app. Use your browser to keep them.", words)
    check("the link is LINE's own way to the browser", href(page) == f"{BASE}/learn?openExternalBrowser=1", href(page))
    page.click(T("in-app-close"))
    check("× puts it away", not page.eval(f"!!{NOTICE}"))
    for path in ("/learn", "/learn/moves-1", "/blocks"):
        page.go(BASE + path)
        check(f"put away, {path} does not tell it again", told(page) is None)
    fresh(page, "/learn/moves-1")
    check("a level tells it first, for one who came to the level", told(page) is not None)
    page.go(BASE + "/learn/moves-1")
    check("the same page opened again still tells it, as it was not put away", told(page) is not None)
    page.go(BASE + "/learn")
    check("told on one page, another does not tell it again", told(page) is None)
    # LINE did not open the browser: the page comes back with LINE's parameter in its address.
    fresh(page, "/learn")
    told(page)
    page.click(T("in-app-open"))
    page.until("location.search === '?openExternalBrowser=1'", 20)
    check("where LINE does nothing, the next way is offered",
          told(page) is not None and href(page) == f"intent://{HOST}/learn#Intent;scheme={BASE.split(':')[0]};end", href(page))
    device(page, LINE_IPHONE)
    fresh(page, "/learn")
    told(page)
    check("LINE on an iPhone has the same link", href(page) == f"{BASE}/learn?openExternalBrowser=1", href(page))


def in_flow(page):
    layouts = [(360, 640, False, True), (390, 760, True, False), (768, 1024, True, True), (1280, 800, False, False)]
    for path in ("/learn", "/learn/moves-1", "/blocks"):
        for agent, who in ((LINE_ANDROID, "link"), (FACEBOOK_IPHONE, "menu")):
            for width, height, dark, thai in layouts:
                device(page, agent, width, height, dark, thai)
                fresh(page, path)
                words = told(page) or ""
                name = f"{path[1:].replace('/', '-')}-{who}-{width}{'-dark' if dark else ''}{'-th' if thai else ''}"
                if path == "/blocks":
                    page.until("document.querySelector('.blocklySvg') !== null", 60)
                    page.wait(0.5)
                shot(page, name)
                place = page.eval(f"""(() => {{ const n = {NOTICE}.getBoundingClientRect();
                  const next = document.querySelector('main').getBoundingClientRect();
                  const inside = [...{NOTICE}.querySelectorAll('p, a, button, svg')].every((e) => {{
                    const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= n.bottom + 1; }});
                  return {{ top: n.top, covers: n.bottom - next.top, height: n.height, inside,
                    wide: document.documentElement.scrollWidth - innerWidth,
                    tall: document.documentElement.scrollHeight - innerHeight }}; }})()""")
                if width < 700:
                    small = page.eval(f"[...{NOTICE}.querySelectorAll('a, button')].filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).length")
                    check(f"{name}: its buttons are big enough for a finger", small == 0, small)
                fits = place["top"] == 0 and place["covers"] <= 1 and place["inside"] and place["wide"] <= 0
                check(f"{name}: at the top, covers nothing, nothing sideways, not tall", fits and place["height"] <= (150 if width < 700 else 90), place)
                if (path == "/blocks" and height >= 760) or (path == "/learn/moves-1" and width >= 900):
                    check(f"{name}: the page still ends at the window's edge", place["tall"] <= 0, place)
                if path == "/blocks" and height < 700:
                    check(f"{name}: in a short window the blocks keep their room, and the page scrolls past the notice",
                          0 < place["tall"] <= place["height"], place)
                if thai:
                    check(f"{name}: in Thai", "แอปนี้" in words, words)


def plays(page):
    device(page, LINE_ANDROID)
    fresh(page, "/learn/moves-1", {"matpilot.learn.progress.v1": {"levels": {"moves-1": {
        "passed": False, "stars": 0, "blocks": None, "program": program(450)}}}})
    told(page)
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", 120)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", 120)
    check("a level with the notice runs and passes", page.eval(f"{T('learn-result')}.dataset.result") == "pass" and page.eval(f"!!{NOTICE}"),
          page.eval(f"{T('learn-result')}.dataset.result"))


def program(mm):
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": mm}}}}}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}


def facebook_android(page):
    device(page, FACEBOOK_ANDROID)
    fresh(page, "/learn/moves-1")
    told(page)
    intent = f"intent://{HOST}/learn/moves-1#Intent;scheme={BASE.split(':')[0]};end"
    check("in Facebook on Android the link is an intent link for this page", href(page) == intent, href(page))
    page.click(T("in-app-open"))
    page.until(f"{NOTICE}?.dataset.way === 'menu'", 10)
    check("still here after a press: it shows the app's own menu, and the page is as it was",
          page.eval("location.pathname") == "/learn/moves-1" and page.eval(f"!!{T('in-app-copy')}"))
    shot(page, "facebook-android-still-here")


# A tab of its own: after an intent link headless Chromium sends a tab no more clicks.
def facebook_iphone(page):
    device(page, FACEBOOK_IPHONE)
    fresh(page, "/learn/moves-1")
    words = told(page)
    check("on an iPhone it shows the app's own menu at once",
          way(page) == "menu" and words == "Stars you get here stay in this app. To keep them, press ⋯ and open in browser.", words)
    # Kept as it is written: reading the clipboard back needs a permission that ends with a closed tab.
    page.eval("(() => { navigator.clipboard.writeText = async (text) => { window.copied = text; }; })()")
    page.click(T("in-app-copy"))
    page.until(f"{T('in-app-copied')}.textContent !== ''", 10)
    said, copied = page.eval(f"{T('in-app-copied')}.textContent"), page.eval("window.copied ?? null")
    check("Copy link copies the page's address, and says so", copied == f"{BASE}/learn/moves-1" and "Copied" in said, [said, copied])
    shot(page, "facebook-iphone-copied")


def shared(page):
    """A program sent as a link: made in a browser, opened in LINE, then on to the browser."""
    device(page, CHROME_ANDROID)
    fresh(page, "/blocks")
    page.until("document.querySelector('.blocklySvg') !== null", 60)
    page.click(T("share"))
    page.until(f"!!{T('share-link')}", 30)
    link = page.eval(f"{T('share-link')}.value")
    part = link.split("#", 1)[1]
    device(page, LINE_ANDROID)
    fresh(page, "/blocks#" + part)
    words = told(page)
    check("the Blocks page says what you make stays in this app",
          words == "What you make here stays in this app. Use your browser to keep it.", words)
    # Over a program nobody changed it opens at once, and leaves the address.
    page.until("location.hash === ''", 30)
    page.eval(f"{T('in-app-open')}.addEventListener('click', (event) => event.preventDefault())")
    page.click(T("in-app-open"))
    check("the program that came in the link goes along to the browser",
          href(page) == f"{BASE}/blocks?openExternalBrowser=1#{part}", (href(page) or "")[:120])


def quiet_elsewhere(page):
    device(page, LINE_ANDROID)
    for path in ("/", "/docs", "/robot", "/mats", "/videos"):
        fresh(page, path)
        check(f"in LINE, {path} says nothing", told(page) is None)
    device(page, CHROME_ANDROID)
    for path in ("/learn", "/learn/moves-1", "/blocks"):
        fresh(page, path)
        check(f"in a browser, {path} says nothing", told(page) is None)


def files():
    return sorted(os.path.basename(name) for name in glob.glob(os.path.join(DOWNLOADS, "*")))


def save_dialog(page):
    page.until("document.querySelector('.blocklySvg') !== null", 60)
    page.click(T("save"))
    page.until(f"!!{T('save-computer')}", 20)
    page.click(T("save-computer"))
    page.wait(1.5)


def saving(page):
    page.send("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": DOWNLOADS})
    device(page, LINE_ANDROID)
    fresh(page, "/blocks")
    save_dialog(page)
    said = page.eval(f"{T('refused-file')}?.innerText ?? ''")
    check("in an app, Save says that this app cannot save files", "This app cannot save files" in said and "still here" in said, said)
    check("it names Share, which takes the program along", "Copy link" in said, said)
    check("no file was saved, and the Save window does not say so",
          files() == [] and not page.eval(f"{T('save-dialog')}.querySelector('.notice-ok') !== null"), files())
    check("with no share sheet there is no button for one", not page.eval(f"!!{T('refused-file-share')}"))
    check("the way to the browser is there", (href(page, "refused-file-open") or "").startswith(f"{BASE}/blocks?openExternalBrowser=1"),
          href(page, "refused-file-open"))
    check("it is over the Save window", page.eval(f"(() => {{ const r = {T('refused-file')}.getBoundingClientRect(); const at = document.elementFromPoint(r.x + r.width / 2, r.y + 20); return {T('refused-file')}.contains(at); }})()"))
    shot(page, "blocks-save-refused")
    # An iPhone app's web view has the device's share sheet: a stand-in that keeps what it is given.
    stand_in = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": """
      navigator.canShare = (data) => data.files?.length === 1;
      navigator.share = async (data) => { window.sent = { name: data.files[0].name, text: await data.files[0].text() }; };"""})
    device(page, FACEBOOK_IPHONE, thai=True)
    fresh(page, "/blocks")
    save_dialog(page)
    shot(page, "blocks-save-share-th")
    page.click(T("refused-file-share"))
    sent = page.eval("window.sent ?? null") or {}
    check("on an iPhone the file goes to the share sheet, whole",
          sent.get("name", "").endswith(".matpilot.json") and "tabs" in json.loads(sent.get("text") or "{}"), str(sent)[:200])
    check("and none is downloaded", files() == [], files())
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": stand_in["identifier"]})
    # The same button in a browser: a file, and no such window.
    device(page, CHROME_ANDROID)
    fresh(page, "/blocks")
    save_dialog(page)
    check("in a browser Save downloads the file as ever, and says so",
          len(files()) == 1 and page.eval(f"{T('save-dialog')}.querySelector('.notice-ok') !== null") and not page.eval(f"!!{T('refused-file')}"), files())


def parameter(page):
    device(page, CHROME_ANDROID)
    for path in ("/", "/learn", "/learn/moves-1", "/blocks"):
        fresh(page, path + "?openExternalBrowser=1")
        own = page.eval("document.querySelector('link[rel=canonical]').href")
        check(f"{path} with LINE's parameter is the same page, and its canonical address has none",
              page.eval("document.querySelector('main') !== null") and "openExternalBrowser" not in own and page.eval("location.pathname") == path, own)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9396"))
    profile = tempfile.mkdtemp(prefix="in-app-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                                "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        errors = []
        for part in (in_line, in_flow, plays, facebook_android, facebook_iphone, shared, quiet_elsewhere, saving, parameter):
            started = time.time()
            try:
                part(page)
            except (TimeoutError, RuntimeError) as error:
                shot(page, f"{part.__name__}-stopped")
                check(f"{part.__name__} went to its end", False, str(error)[:300])
            print(f"  ({part.__name__}: {time.time() - started:.0f} s)", flush=True)
            errors += page.errors()
            page = dp.new_page(port)
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
        shutil.rmtree(DOWNLOADS, ignore_errors=True)
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in bad:
        print("  FAILED:", name, detail)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
