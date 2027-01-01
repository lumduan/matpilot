#!/usr/bin/env python3
"""A 3D view that the page has put away is let go of, on the built site, in headless Chromium.

Every view is a canvas with pictures of its own on the graphics chip. three.js ties a view to each
geometry and material it draws, and the course robot's are shared by all of them, so a page kept
every view it ever had: eight levels in a row, nine views. A phone short of memory then takes the
graphics away, or closes the page.

It goes from level to level by the page's own links, and checks that
- only the view on the page has graphics;
- the browser has cleared the others away, all but the last ones;
- a run on the last level is still drawn, and so is Watch how to pass beside it.

Usage: views_let_go.py http://127.0.0.1:3399   (CHROME names the browser)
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

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-views-")
PORT = int(os.environ.get("E2E_PORT", "9396"))
LEVELS = 6
READY = f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled"
# The graphics of every canvas that got some, held weakly: null once the browser cleared them away.
COUNT = """(() => {
  window.views = [];
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const graphics = real.call(this, kind, ...rest);
    if (graphics && /webgl/.test(kind) && !this.counted) {
      this.counted = true;
      window.views.push(new WeakRef(graphics));
    }
    return graphics;
  };
})()"""
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{f'  ({detail})' if detail else ''}", flush=True)


def views(page):
    """How many views were made, are still there, and still have their graphics."""
    for _ in range(2):
        page.send("HeapProfiler.collectGarbage")
        page.wait(0.3)
    return json.loads(page.eval("""JSON.stringify([window.views.length,
      window.views.filter((view) => view.deref()).length,
      window.views.filter((view) => view.deref() && !view.deref().isContextLost()).length])"""))


def colours(page, selector):
    picture = page.shot(page.rect(selector)).convert("RGB").resize((120, 60))
    return len(picture.getcolors(8000))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="matpilot-views-")
    flags = ["--use-gl=angle", "--use-angle=gl-egl", "--enable-gpu", "--ignore-gpu-blocklist"] if os.environ.get("GPU") else [
        "--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader"]
    browser = subprocess.Popen([os.environ.get("CHROME") or shutil.which("google-chrome"), "--headless=new", f"--remote-debugging-port={PORT}",
                                f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", *flags, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": COUNT})
        page.go(f"{BASE}/learn/moves-1")
        page.until(READY, timeout=90)
        for n in range(2, LEVELS + 1):
            page.eval("[...document.querySelectorAll('a[href=\"/learn\"]')].at(-1).click()")
            page.until(f"!!{T('learn-map')}", timeout=30)
            page.eval(f"document.querySelector('a[href=\"/learn/moves-{n}\"]').click()")
            page.until(f"location.pathname === '/learn/moves-{n}' && {READY}", timeout=90)
        made, there, drawing = views(page)
        check("every level had a 3D view", made >= LEVELS, f"{made} views")
        check("only the one on the page has graphics", drawing == 1, f"{drawing} of {made}")
        check("the browser has cleared the others away, but for the last ones", there <= 3, f"{there} of {made} still there")
        page.click(T("learn-watch-open"))
        page.until("document.querySelector('.learn-watch-canvas')?.dataset.view === 'ready'", timeout=90)
        page.click(T("learn-run"))
        page.until(f"!!{T('learn-result')} && {READY}", timeout=90)
        page.wait(1)
        page.shot().save(os.path.join(SHOTS, "views-after-run.png"))
        run, watch = colours(page, T("mat-3d")), colours(page, "document.querySelector('.learn-watch-canvas')")
        check("a run is drawn, and Watch how to pass beside it", run > 200 and watch > 200, f"{run} and {watch} colours")
        errors = [each for each in page.errors() if "WebGL" not in each]
        check("no errors in the console", not errors, "; ".join(errors[:2]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} checks pass; pictures in {SHOTS}")
    sys.exit(0 if all(results) else 1)


main()
