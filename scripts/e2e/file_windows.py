#!/usr/bin/env python3
"""The Save, Load and GitHub windows of the Blocks, Robots and Mats pages (src/components/files/):

- this computer and the team's GitHub are a drawn card each, big enough for a finger;
- with GitHub not set up, its card opens the settings; set up, its box shows the repository and the
  team's files, each with its page's picture, and a press opens one;
- Save puts a file on this computer and into the team's folder;
- in Thai and English, light and dark, 1280 and 390 wide: nothing scrolls sideways.

    python3 scripts/e2e/file_windows.py [http://127.0.0.1:3399]

GitHub is a fake that answers in the browser (learn_own_level.py); no request leaves this machine.
The pictures (E2E_SHOTS) are for a person to look at.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import docs_pictures as dp  # noqa: E402
import learn_own_level as own  # noqa: E402

BASE, T, check, results = own.BASE, dp.by_testid, own.check, own.results
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="file-windows-")
SAY = {"en": ("Load", "Save"), "th": ("เปิด", "บันทึก")}
GITHUB = {"repository": "test-owner/levels", "folder": "matpilot", "author": "", "rememberToken": True}
PAGES = {"blocks": ("/blocks", None, "load-dialog", "save-dialog", "load-computer", "load-setup-github", "save-computer", "save-setup-github"),
         "robots": ("/robot", "robot-example", "file-load-dialog", "file-save-dialog", "file-load-computer", "file-setup-github", "file-save-computer", "file-setup-github"),
         "mats": ("/mats", "mat-example", "file-load-dialog", "file-save-dialog", "file-load-computer", "file-setup-github", "file-save-computer", "file-setup-github")}


def size(page, width, height, dark):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
                                                         {"name": "prefers-reduced-motion", "value": "reduce"}]})


def button(word):
    return f"[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === {json.dumps(word)} && b.offsetParent)"


def shot(page, name):
    page.wait(0.3)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def look(page, name, dialog, cards):
    """What holds for every window."""
    page.until(f"{T(dialog)}?.open", timeout=20)
    page.wait(0.3)
    fits = page.eval(f"{T(dialog)}.scrollWidth <= {T(dialog)}.clientWidth && document.documentElement.scrollWidth <= innerWidth")
    check(f"{name}: nothing scrolls sideways", fits)
    for card in cards:
        box = page.eval(f"(() => {{ const r = {T(card)}?.getBoundingClientRect(); return r ? [r.x, r.width, r.height, {T(card)}.querySelectorAll('svg').length] : null; }})()")
        check(f"{name}: {card} is a card with a picture", bool(box) and box[1] >= 200 and box[2] >= 88 and box[3] == 1, repr(box))
    shot(page, name)


def close(page, dialog):
    page.eval(f"{T(dialog)}.close()")
    page.until(f"!{T(dialog)}", timeout=10)


def start(page, which, locale, github):
    address, example, *_ = PAGES[which]
    page.go(f"{BASE}/docs")
    page.eval(f"""localStorage.clear(); localStorage.setItem('matpilot.locale.v1', {json.dumps(locale)});
      {"localStorage.setItem('matpilot.github.v1', " + json.dumps(json.dumps(GITHUB)) + "); localStorage.setItem('matpilot.github.token.v1', 'fake-token-for-test');" if github else ""}""")
    page.go(f"{BASE}{address}")
    page.until(button(SAY[locale][0]) + " !== undefined", timeout=40)
    page.wait(1.0)
    if example and page.eval(f"!!{T(example)}"):
        page.click(T(example))
        page.wait(1.5)
    page.until(f"!!({button(SAY[locale][1])}) && !({button(SAY[locale][1])}).disabled", timeout=40)


def run(page):
    for which, (_, _, load, save, load_here, load_team, save_here, save_team) in PAGES.items():
        # Robots and Mats share their windows (src/components/files/): one look is enough for Robots.
        looks = (("en", 1280, 800, False), ("th", 1280, 800, True), ("th", 390, 844, False))
        for locale, width, height, dark in looks[:1] if which == "robots" else looks:
            size(page, width, height, dark)
            for github in (False, True):
                name = f"{which}-{locale}-{width}-{'team' if github else 'alone'}"
                start(page, which, locale, github)
                page.click(button(SAY[locale][1]))
                look(page, f"save-{name}", save, [save_here] if github else [save_here, save_team])
                if github and locale == "en":
                    page.click(T("save-github" if which == "blocks" else "file-save-github"))
                    page.until(f"!!{T('save-result' if which == 'blocks' else 'file-save-result')}", timeout=20)
                    said = page.eval(f"{T('save-result' if which == 'blocks' else 'file-save-result')}.textContent")
                    check(f"{name}: saved into the team's folder", "Saved" in said, said)
                    shot(page, f"saved-{name}")
                close(page, save)
                page.click(button(SAY[locale][0]))
                look(page, f"load-{name}", load, [load_here] if github else [load_here, load_team])
                if github and locale == "en":
                    listed = "github-programs" if which == "blocks" else "file-github-list"
                    page.until(f"!!{T(listed)}", timeout=20)
                    check(f"{name}: the team's file is listed with a picture", page.eval(f"{T(listed)}.querySelectorAll('li .page-icon svg').length") >= 1)
                    shot(page, f"load-{name}")
                    page.click(f"{T(listed)}.querySelector('button')")
                    page.until(f"!{T(load)}", timeout=20)
                    check(f"{name}: a press opens it", True)
                    continue
                if not github:
                    page.click(T(load_team))
                    page.until(f"{T('github-dialog')}?.open", timeout=20)
                    look(page, f"github-{name}", "github-dialog", [])
                    close(page, "github-dialog")
                else:
                    close(page, load)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port, profile = int(os.environ.get("E2E_PORT", "9363")), tempfile.mkdtemp(prefix="file-windows-e2e-")
    os.makedirs(SHOTS, exist_ok=True)
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", dp.stay_here(BASE), "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port, own.Page)
        run(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
