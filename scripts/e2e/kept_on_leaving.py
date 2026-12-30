#!/usr/bin/env python3
"""End-to-end check that a change is kept when the page is left right after it, on the built site, in
headless Chromium:

- on the Mats page (src/lib/storage/save-soon.ts), with the example mat: a tick, and two ticks one
  after the other, then at once a reload, a link to another page and back, or the tab put away;
- where a level is made (src/components/learn/make/LevelMaker.tsx): its name typed, then a reload.

Before 2026-12-29 such a change waited a moment to be saved, and leaving dropped it.

Usage: kept_on_leaving.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
WALLS = T("mat-walls")
# Two ticks as two presses: React draws the page between them.
PRESS = f"{WALLS}.click()"
TWO = f"{PRESS}; await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))); {PRESS}"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def ready(page):
    page.until(f"!!{WALLS}", timeout=60)
    page.wait(0.6)


def ticked(page):
    return page.eval(f"{WALLS}.checked")


def in_the_store(page):
    """The mat's walls as IndexedDB has them, while the page stays open."""
    return page.eval("""(async () => {
      const db = await new Promise((done, not) => {
        const request = indexedDB.open('matpilot');
        request.onsuccess = () => done(request.result);
        request.onerror = () => not(request.error);
      });
      const all = await new Promise((done) => {
        const request = db.transaction('mats').objectStore('mats').getAll();
        request.onsuccess = () => done(request.result);
      });
      db.close();
      return all[0].walls;
    })()""")


def reloads(page):
    for what, presses, turns in (("a tick", PRESS, True), ("two ticks", TWO, False)):
        was = ticked(page)
        page.eval(f"window.__old = true; (async () => {{ {presses}; location.reload(); }})(); 0")
        page.until("window.__old === undefined", timeout=30)
        ready(page)
        check(f"{what}, then a reload at once: kept", ticked(page) == (was != turns), [was, ticked(page)])


def links(page):
    for what, presses, turns in (("a tick", PRESS, True), ("two ticks", TWO, False)):
        was = ticked(page)
        page.eval(f"(async () => {{ {presses}; document.querySelector('header a[href=\"/robot\"], header a[href=\"/robot/\"]').click(); }})(); 0")
        page.until(f"!!{T('robots-empty')}", timeout=60)
        page.eval("document.querySelector('header a[href=\"/mats\"], header a[href=\"/mats/\"]').click()")
        ready(page)
        check(f"{what}, then a link at once, and back: kept", ticked(page) == (was != turns), [was, ticked(page)])


def put_away(page):
    was = ticked(page)
    page.eval(f"""(async () => {{ {TWO};
      Object.defineProperty(document, 'visibilityState', {{ value: 'hidden', configurable: true }});
      document.dispatchEvent(new Event('visibilitychange'));
    }})()""")
    page.wait(0.1)
    check("two ticks, then the tab put away: kept at once", in_the_store(page) == was, [was, in_the_store(page)])


def maker(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-own-make')}", timeout=60)
    page.eval(f"{T('learn-own-make')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.click(T("learn-own-make"))
    page.until(f"!!{T('maker-mat')}", timeout=60)
    page.click(T("maker-tab-words"))
    page.until(f"!!{T('maker-title')}")
    page.eval(f"""(() => {{ window.__old = true; const el = {T('maker-title')};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Go green');
      el.dispatchEvent(new Event('input', {{ bubbles: true }}));
      requestAnimationFrame(() => setTimeout(() => location.reload(), 0)); }})()""")
    page.until("window.__old === undefined", timeout=30)
    page.until(f"!!{T('maker-mat')}", timeout=60)
    titles = page.eval("JSON.parse(localStorage.getItem('matpilot.learn.own.v1')).levels.map((level) => level.title)")
    check("a level's name typed, then a reload at once: kept", titles == ["Go green"], titles)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9374"))
    profile = tempfile.mkdtemp(prefix="kept-on-leaving-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Emulation.setDeviceMetricsOverride", {"width": 1366, "height": 768, "deviceScaleFactor": 1, "mobile": False})
        page.go(f"{BASE}/mats")
        page.until(f"!!{T('mat-example')}", timeout=60)
        page.click(T("mat-example"))
        ready(page)
        reloads(page)
        links(page)
        put_away(page)
        maker(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
