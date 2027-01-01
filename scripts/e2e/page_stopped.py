#!/usr/bin/env python3
"""A page that breaks down (src/app/error.tsx), in a real Chrome.

Without it Next.js shows its own page: "This page couldn't load", in English only. The page is made to
break down here by one browser call that throws while the page is drawn; nothing of the site is changed.

- a level's page that breaks down says so in the language of the site, in Thai and in English, at
  1280 and at 390 pixels, and nothing runs past the edge;
- "Open it again" opens the page, and the program kept in it is there;
- "Save my work as a file" gives the backup, with the learner's progress in it;
- the line for a screenshot says what went wrong; the way home leads home.

And a page that lost one part on the way does not break down: the file of the thinking helper, of a
Docs page's Thai and of the AI helper are each dropped, and the rest of the page is there.

And the site renewed while a page stands open (ADR 0024, D12): a press asks for a file of the page that
is there no longer. The notice of a new version is shown then, in Thai and in English, Later puts it off
until the next press, and Reload now opens the page anew. Run in a level, whose worker loads its own
files, shows it too. A file that only got lost on the way, with no
word from the host that it is gone, shows none.

    python3 scripts/e2e/page_stopped.py http://127.0.0.1:3399
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS")
SAYS = {
    "en": ("This page stopped working", "Open it again", "Saved “"),
    "th": ("หน้านี้หยุดทำงาน", "เปิดอีกครั้ง", "บันทึก “"),
}
LEVEL = "moves-1"
PROGRAM = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
    "type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
    "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": 321}}}}}}}]}, "robotPorts": 2}
PROGRESS = {"levels": {LEVEL: {"passed": True, "stars": 2, "blocks": 1, "program": PROGRAM}}}
# A level's page asks the browser whether to move less, as it is drawn: here the question throws,
# while the tab's "break" is set.
BREAK = """(() => {
  const ask = window.matchMedia.bind(window);
  window.matchMedia = (query) => {
    if (sessionStorage.getItem('break') && /reduced-motion/.test(query)) throw new Error('broken for the check');
    return ask(query);
  };
})();"""
STOPPED = dp.by_testid("page-stopped")
failed = []


def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'} {name}{'' if ok else f' — {detail}'}", flush=True)
    if not ok:
        failed.append(name)


def window(page, width, height=800):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})


def shot(page, name):
    if SHOTS:
        page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def stopped(page, locale, width, folder):
    title, again, saved = SAYS[locale]
    name = f"{locale} at {width}"
    window(page, width)
    page.go(BASE + "/robots.txt")
    page.eval(f"(localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)}), sessionStorage.setItem('break', '1'), "
              f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(PROGRESS))}))")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"!!{STOPPED} && !document.documentElement.hasAttribute('data-words-wait')", 30)
    page.wait(0.3)
    shot(page, f"{locale}-{width}")
    text = page.eval(f"{STOPPED}.innerText")
    check(f"{name}: the page says it stopped, in the site's language", title in text and again in text and "couldn’t load" not in text, text)
    check(f"{name}: the line for a screenshot says what went wrong",
          page.eval(f"{dp.by_testid('page-stopped-line')}.textContent") == "Error: broken for the check", text)
    edge = page.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    small = page.eval(f"[...{STOPPED}.querySelectorAll('button, a')].map((b) => b.getBoundingClientRect().height)")
    check(f"{name}: nothing runs past the edge, and the buttons are big enough to tap", edge <= 0 and min(small) >= 36, (edge, small))

    for old in glob.glob(os.path.join(folder, "*")):
        os.remove(old)
    page.click(dp.by_testid("page-stopped-backup"))
    page.until(f"{STOPPED}.querySelector('[role=status]').innerText.includes({json.dumps(saved)})", 30)
    for _ in range(50):
        files = [f for f in glob.glob(os.path.join(folder, "*")) if not f.endswith(".crdownload")]
        if files:
            break
        page.wait(0.1)
    with open(files[0], encoding="utf-8") as kept:
        text = kept.read()
    check(f"{name}: the backup is a file with the program in it", "321" in text and LEVEL in text, text[:200])

    page.eval("sessionStorage.removeItem('break')")
    page.click(dp.by_testid("page-stopped-again"))
    page.until("!!document.querySelector('[data-testid=learn-level] .blocklyDraggable')", 60)
    check(f"{name}: opened again, the level is there with its program",
          page.eval("[...document.querySelectorAll('.blocklyDraggable')].some((b) => b.textContent.includes('321'))"))

    page.eval("sessionStorage.setItem('break', '1')")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"!!{STOPPED} && !document.documentElement.hasAttribute('data-words-wait')", 30)
    page.click(dp.by_testid("page-stopped-home"))
    page.until("location.pathname === '/' && !!document.querySelector('.home-card, .home-cards')", 30)
    check(f"{name}: the way home leads home", True)


def file_with(text):
    """The site's script that holds this text, found in its own list of files."""
    names = [f[0] for f in json.load(urllib.request.urlopen(f"{BASE}/offline-files.json"))["files"]]
    return [n for n in names if n.endswith(".js") and "/_next/" in n and text in urllib.request.urlopen(BASE + n).read().decode()]


def dropped(page, what, locale, path, text, there, then=None):
    """`path` opened with the script holding `text` lost on the way: `there` is what must be on it."""
    lost = file_with(text)
    page.go(BASE + "/robots.txt")
    page.eval(f"(localStorage.clear(), sessionStorage.clear(), localStorage.setItem('matpilot.locale.v1', '{locale}'))")
    page.send("Network.setBlockedURLs", {"urls": ["*" + name for name in lost]})
    page.go(f"{BASE}{path}")
    if then:
        page.until(f"!!({then})", 60)
        page.click(then)
    try:
        page.until(f"!!{STOPPED} || !!({there})", 60)
    except TimeoutError:
        pass
    page.wait(1)
    shot(page, f"dropped-{what.replace(' ', '-')}")
    check(f"{what} dropped on the way: the rest of the page is there", len(lost) == 1 and page.eval(f"!{STOPPED} && !!({there})"),
          (lost, page.eval("document.body.innerText.slice(0, 200)")))
    page.send("Network.setBlockedURLs", {"urls": []})


# The host says of a file of the build that it is gone, as Cloudflare Pages does after a release.
GONE = """(() => { const real = window.fetch; window.fetch = (address, init) => init?.method === 'HEAD'
  ? Promise.resolve(new Response(null, { status: 404 })) : real(address, init); })()"""


def renewed(page, locale, width, says):
    """The Mats page, open while the site was renewed: Example needs a file that is gone."""
    name = f"renewed, {locale} at {width}"
    notice, example = dp.by_testid("update-notice"), dp.by_testid("mat-example")
    window(page, width)
    page.go(BASE + "/robots.txt")
    page.eval(f"(localStorage.clear(), sessionStorage.clear(), localStorage.setItem('matpilot.locale.v1', '{locale}'))")
    page.eval("window.empty = false; indexedDB.deleteDatabase('matpilot').onsuccess = () => { window.empty = true; }; 0")
    page.until("window.empty", 10)
    page.go(f"{BASE}/mats")
    page.until(f"!!{example}", 60)
    page.wait(1)
    page.send("Network.setBlockedURLs", {"urls": ["*/_next/static/*"]})
    page.click(example)
    page.wait(2)
    check(f"{name}: a file lost on the way shows no notice", page.eval(f"!{notice}"))
    page.eval(GONE)
    page.click(example)
    page.until(f"!!{notice}", 10)
    text = page.eval(f"{notice}.innerText")
    check(f"{name}: a file that is gone shows it", says in text, text)
    shot(page, f"renewed-{locale}-{width}")
    check(f"{name}: nothing past the edge", page.eval("document.documentElement.scrollWidth <= innerWidth"))
    page.click(dp.by_testid("update-notice-later"))
    page.wait(0.3)
    check(f"{name}: Later puts it off", page.eval(f"!{notice}"))
    page.click(example)
    page.until(f"!!{notice}", 10)
    page.send("Network.setBlockedURLs", {"urls": []})
    page.eval("window.before = true")
    page.click(dp.by_testid("update-notice-reload"))
    page.until(f"!window.before && !!{example}", 60)
    page.wait(1)
    page.click(example)
    page.until("document.querySelectorAll('[data-testid=mat-area]').length > 2", 60)
    check(f"{name}: Reload now opens the page anew, and the press works", page.eval(f"!{notice}"))


# A worker whose own files are not on the server: their names, in its address, are changed. What the page is told to
# block does not reach a worker's requests, so blocking them here would check nothing.
NO_WORKER = """(() => { const Real = window.Worker; window.asked = 0;
  window.Worker = class extends Real { constructor(address, options) {
    window.asked += 1; super(String(address).replace(/chunks(\\/|%2F)(?!turbopack-worker)/g, 'chunks$1gone-'), options); } }; })()"""


def renewed_run(page):
    """A level, open while the site was renewed: Run's worker cannot load its files."""
    notice, run = dp.by_testid("update-notice"), dp.by_testid("learn-run")
    page.go(BASE + "/robots.txt")
    page.eval("(localStorage.clear(), sessionStorage.clear())")
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until(f"!!{run} && !{run}.disabled && !!document.querySelector('[data-testid=learn-level] .blocklyDraggable')", 60)
    page.wait(1)
    page.eval(NO_WORKER)
    page.click(run)
    page.wait(3)
    check("renewed, Run: a worker lost on the way shows no notice, and the page says that the simulation did not load",
          page.eval(f"window.asked > 0 && !{notice} && [...document.querySelectorAll('[role=alert]')].some((e) => e.innerText.startsWith('The simulation did not load.'))"),
          page.eval("window.asked + document.body.innerText.slice(0, 300)"))
    shot(page, "renewed-run-lost")
    page.eval(GONE)
    page.click(run)
    try:
        page.until(f"!!{notice}", 15)
    except TimeoutError:
        pass
    shot(page, "renewed-run")
    check("renewed, Run: a worker that is gone shows it", page.eval(f"!!{notice}"), page.eval("document.body.innerText.slice(0, 300)"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9391"))
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    profile, folder = tempfile.mkdtemp(prefix="page-stopped-e2e-"), tempfile.mkdtemp(prefix="page-stopped-files-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": BREAK})
        page.send("Page.setDownloadBehavior", {"behavior": "allow", "downloadPath": folder})
        for locale, width in (("en", 1280), ("th", 390)):
            stopped(page, locale, width, folder)
        window(page, 1280)
        page.send("Network.enable")
        page.send("Network.setCacheDisabled", {"cacheDisabled": True})
        dropped(page, "the thinking helper", "en", f"/learn/{LEVEL}", "coach-what-text",
                "document.querySelector('[data-testid=learn-level] .blocklyDraggable')")
        dropped(page, "a Docs page's Thai", "th", "/docs/teaching", "สอนด้วย MatPilot",
                "!document.documentElement.hasAttribute('data-words-wait') && document.querySelector('.docs-main h1')")
        dropped(page, "the AI helper", "en", "/blocks", "ai-open-settings",
                "document.querySelector('[data-testid=ai-missing]') && document.querySelector('.blocklyDraggable')",
                "document.querySelector('[data-testid=toggle-ai]')")
        renewed(page, "en", 1280, "A new version of MatPilot is ready.")
        renewed(page, "th", 390, "MatPilot รุ่นใหม่พร้อมแล้ว")
        window(page, 1280)
        renewed_run(page)
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
        shutil.rmtree(folder, ignore_errors=True)
    print(f"\n{len(failed)} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
