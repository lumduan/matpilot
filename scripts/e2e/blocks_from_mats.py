#!/usr/bin/env python3
"""End-to-end check of a path handed over from the Mats page, in headless Chromium, in English and
in Thai:
- while main still holds the example a first visit starts with, the button says the path takes its
  place, and then only the path is there; the notice's Undo puts the example back;
- a program somebody made keeps every block, and the path goes at its end.

Usage: blocks_from_mats.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-from-mats-shots-")
PATH = {"from": "mats", "name": "To the blanket",
        "steps": [{"kind": "straight", "mm": 300}, {"kind": "turn", "degrees": 90}, {"kind": "straight", "mm": 450}]}
OWN = {"tabs": [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
    {"type": "mp_program", "id": "start", "x": 24, "y": 24, "deletable": False,
     "next": {"block": {"type": "mp_print", "id": "mine", "inputs": {
         "VALUE": {"shadow": {"type": "text", "fields": {"TEXT": "my own"}}}}}}}]}}}]}
SAID = {
    "en": {"instead": "Use this path in place of the example", "end": "Add at the end of main",
           "put": "Put 3 blocks in main, in place of the example.", "added": "Added 3 blocks at the end of main."},
    "th": {"instead": "ใช้เส้นทางนี้แทนโปรแกรมตัวอย่าง", "end": "ต่อท้ายใน main",
           "put": "ใส่ 3 บล็อก ใน main แทนโปรแกรมตัวอย่างแล้ว", "added": "เพิ่ม 3 บล็อก ต่อท้ายใน main แล้ว"},
}
results = []
T = dp.by_testid


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def types(page):
    """The types of main's blocks as the page keeps them, without the numbers inside them."""
    kept = page.eval("localStorage.getItem('matpilot.blocks.tabs.v2')")
    found = []

    def walk(block):
        while block:
            found.append(block["type"])
            for each in block.get("inputs", {}).values():
                walk(each.get("block"))
            block = block.get("next", {}).get("block")

    for top in json.loads(kept)["tabs"][0]["workspace"]["blocks"]["blocks"]:
        walk(top)
    return found


def opened(page, locale, saved=None):
    dp.open_blocks(page, BASE, saved=saved, python=False,
                   keep={"matpilot.blocks.incoming.v1": json.dumps(PATH), "matpilot.locale.v1": locale})
    page.until(f"!!{T('incoming-blocks')}")


def run(page, locale):
    said = SAID[locale]
    text = lambda name: page.eval(f"{T(name)}?.textContent.trim() ?? ''")  # noqa: E731

    opened(page, locale)
    check(f"{locale}: beside the example, the button says the path takes its place",
          text("incoming-add") == said["instead"], text("incoming-add"))
    page.shot().save(os.path.join(SHOTS, f"{locale}-offered.png"))
    page.click(T("incoming-add"))
    page.until(f"!!{T('opened-notice')}")
    page.wait(1.2)
    now = types(page)
    check(f"{locale}: then main holds the path and nothing of the example",
          len(now) == 4 and now[0] == "mp_program" and not {"mp_print", "mp_plot", "controls_repeat_ext"} & set(now), now)
    check(f"{locale}: the notice says so", said["put"] in text("opened-notice"), text("opened-notice"))
    page.shot().save(os.path.join(SHOTS, f"{locale}-in-place.png"))
    page.click(f"{T('opened-notice')}.querySelector('button')")
    page.wait(1.5)
    back = types(page)
    check(f"{locale}: the notice's Undo puts the example back", "mp_plot" in back and "mp_print" in back, back)

    opened(page, locale, OWN)
    check(f"{locale}: beside a program of your own, the button says at the end",
          text("incoming-add") == said["end"], text("incoming-add"))
    page.click(T("incoming-add"))
    page.until(f"!!{T('opened-notice')}")
    page.wait(1.2)
    now = types(page)
    check(f"{locale}: and your own blocks stay, with the path after them",
          now[:2] == ["mp_program", "mp_print"] and len(now) == 5, now)
    check(f"{locale}: the notice says that", said["added"] in text("opened-notice"), text("opened-notice"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9379"))
    profile = tempfile.mkdtemp(prefix="from-mats-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        for locale in SAID:
            run(page, locale)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS}")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
