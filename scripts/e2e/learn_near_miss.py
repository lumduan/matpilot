#!/usr/bin/env python3
"""End-to-end check of the first miss a child meets, on the built site, in headless Chromium: level
1-1 with the robot a little short of the Green house, its claw on the green already, at 1280 × 720
and 390 × 844, in English and Thai, light and dark:

- the words say it is the robot's middle that counts, under the goal and on the sign over the robot;
- the sign is not on the robot: at the view's bottom while the robot is near its top, at the top
  while it is not, and it stays where it came while the view is turned;
- further away, the words are the short ones; a pass is a pass.

Screenshots go to E2E_SHOTS, or a new temporary folder: look at them, the sign must be off the robot.

Usage: learn_near_miss.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import os
import shutil
import subprocess
import sys
import tempfile

from why_it_stopped import T, check, dp, move, open_level, program, results, text

SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="near-miss-shots-")
MIDDLE = {"en": "middle, between its wheels, stopped 50 mm from the Green house", "th": "กลางตัวหุ่น ตรงระหว่างล้อ หยุดห่างจากบ้านสีเขียว 50 มม."}
SHORT = {"en": "The robot stopped 25 cm from the Green house", "th": "หุ่นหยุดห่างจากบ้านสีเขียว 25 ซม."}
SIDE = "document.querySelector('.mat-3d-sign')?.dataset.side ?? null"
# Whether all of the sign is inside the 3D view, and at which end of it.
PLACE = """(() => {
  const box = document.querySelector('[data-testid=learn-banner]').getBoundingClientRect();
  const view = document.querySelector('[data-testid=mat-3d]').getBoundingClientRect();
  return { inside: box.top >= view.top && box.bottom <= view.bottom && box.left >= view.left && box.right <= view.right,
    low: box.top - view.top > view.bottom - box.bottom, top: Math.round(box.top - view.top) };
})()"""


def run(page, name):
    # In the page, by the button itself: on a phone it is below the window's edge.
    page.eval(f"{T('learn-run')}.click()")
    page.until(f"!!{T('learn-banner')} && !!{T('learn-result')}", timeout=240)
    page.wait(0.8)
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def level(page, width, height, locale, theme):
    where = f"{width} {locale} {theme}"
    open_level(page, width, height, locale, "moves-1", {"moves-1": program(move(300, "b-move"))})
    page.eval(f"localStorage.setItem('matpilot.theme.v1', '{theme}')")
    page.send("Page.reload")
    page.wait(1.0)
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=180)
    page.wait(1.0)
    page.eval(f"{T('mat-3d')}.scrollIntoView({{ block: 'center' }})")
    page.shot().save(os.path.join(SHOTS, f"{where.replace(' ', '-')}-before.png"))

    run(page, f"{where.replace(' ', '-')}-near")
    said = text(page, "learn-result") or ""
    check(f"{where}: under the goal, the robot's middle is what counts", MIDDLE[locale] in said, said[:200])
    said = text(page, "learn-banner") or ""
    check(f"{where}: on the sign too", MIDDLE[locale] in said, said)
    place = page.eval(PLACE)
    check(f"{where}: the sign is whole in the view", place["inside"], place)
    if width > 600:
        check(f"{where}: the sign is at the bottom, off the robot", page.eval(SIDE) == "bottom" and place["low"], (page.eval(SIDE), place))
        page.eval("document.querySelector('[data-testid=learn-banner-close]').focus()")
        page.wait(0.3)
        check(f"{where}: and stays there", page.eval(PLACE) == place, page.eval(PLACE))


def others(page, locale):
    where = f"1280 {locale}"
    open_level(page, 1280, 720, locale, "moves-1", {"moves-1": program(move(100, "b-move"))})
    run(page, f"{locale}-far")
    said = text(page, "learn-result") or ""
    check(f"{where}: far from the house, the short words", SHORT[locale] in said, said[:200])
    open_level(page, 1280, 720, locale, "moves-1", {"moves-1": program(move(400, "b-move"))})
    run(page, f"{locale}-in")
    check(f"{where}: a pass is a pass", page.eval(f"{T('learn-banner')}.dataset.result") == "pass")
    place = page.eval(PLACE)
    check(f"{where}: its sign is whole in the view", place["inside"], place)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9384"))
    profile = tempfile.mkdtemp(prefix="near-miss-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    parts = [(f"{w} {locale} {theme}", lambda page, a=(w, h, locale, theme): level(page, *a))
             for w, h, locale, theme in ((1280, 720, "en", "light"), (1280, 720, "th", "dark"), (390, 844, "en", "dark"), (390, 844, "th", "light"))]
    parts += [(f"Far and in, {locale}", lambda page, a=locale: others(page, a)) for locale in ("en", "th")]
    try:
        page = dp.open_page(port)
        for name, part in parts:
            try:
                part(page)
            except Exception as error:  # one part that breaks must not hide the others
                check(f"{name} runs through", False, f"{type(error).__name__}: {error}")
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
