#!/usr/bin/env python3
"""End-to-end check of what ideas made apart do together on one page (2026-12-26), on the built
site, in headless Chromium:

- a Learn level, on a phone in Thai and in a wide window in English: a program that lights the hub
  and then asks a list for an item it does not have. The run's small hub shows its lights, clear of
  the Try again sign and of the view's words; the result says why and names the block, on a phone
  between Run and the blocks, with Watch how to pass open below them; its loudspeaker reads the reason and what to try, never the block's words or Python's,
  and is silent at the next Run (a made speech engine, fake_speech.js); with the Python shown, the
  lines of the block that stopped are marked in it;
- the Blocks page: a list, "light column … row …" with a list's item and Thai letters go through a
  link into a fresh browser and make the same Python; a list block and a light by number mark their
  own lines, a pressed line selects its block, and a line of the lists' helpers is no block's;
- a video's program nobody changed, then a shared link, then a video's program again: a child's
  work is asked about, and no question comes twice at once;
- on a phone, Share is with Load and Save, and nothing scrolls sideways.

Usage: together.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import block_python as lines  # noqa: E402  (its helpers; its main() is not called)
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="together-shots-")
T = dp.by_testid
LIST = {"id": "v-list", "name": "my_list", "type": "list"}
HEART = ["01010", "11111", "11111", "01110", "00100"]
SAYS = {"en": ("There is no item 7", "The first is item 1, the last is item 2"),
        "th": ("ไม่มีอันที่ 7", "อันสุดท้ายคืออันที่ 2")}
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def add(value):
    return {"type": "mp_list_add", "fields": {"LIST": LIST}, "inputs": {"VALUE": num(value)}}


def item(place):
    return {"type": "mp_list_item", "fields": {"LIST": LIST}, "inputs": {"PLACE": num(place)}}


def light(column):
    listed = {"shadow": {"type": "mp_light_place", "fields": {"PLACE": "3"}}}
    return {"type": "mp_light_pixel", "inputs": {"COLUMN": {**listed, "block": column}, "ROW": listed,
            "BRIGHTNESS": {"shadow": {"type": "mp_percent", "fields": {"PERCENT": 100}}}}}


SHOW = {"type": "mp_light_show", "fields": {"PICTURE": "".join(HEART).replace("1", "a")}}
WAIT = {"type": "mp_wait_seconds", "inputs": {"SECONDS": num(1)}}
MOVE = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(100)}}
WRITE = {"type": "mp_light_write", "inputs": {"TEXT": {"shadow": {"type": "text", "fields": {"TEXT": "สวัสดี"}}}}}
STOPS = [add(1), add(3), SHOW, WAIT, MOVE, {**light(item(7)), "id": "t-light"}]


def workspace(*blocks):
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "id": "t-start", "x": 40, "y": 40, "next": dp.statements(*blocks)}]}, "variables": [LIST]}


def size(page, width, height):
    touch = width < 700
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "reduce"},
                                                          {"name": "prefers-color-scheme", "value": "light"}]})


def clear(page, locale, **keep):
    page.go(f"{BASE}/robots.txt")
    page.eval("localStorage.clear()")
    for key, value in {"matpilot.locale.v1": locale, "e2e.speech": "mixed", **keep}.items():
        page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(value)})")


OVER = """(() => { const box = (e) => { const r = e?.getBoundingClientRect(); return r && r.width ? [r.left, r.top, r.right, r.bottom] : null; };
  const over = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const hub = box(document.querySelector('.learn-stage [data-testid=hub-faces]')), sign = box(document.querySelector('[data-testid=learn-banner]'));
  return { hub, sign, over: over(hub, sign), sideways: document.documentElement.scrollWidth > innerWidth }; })()"""


def level(page, width, height, locale):
    where = f"Learn {width} {locale}"
    size(page, width, height)
    kept = {"levels": {"moves-3": {"passed": False, "stars": 0, "blocks": None, "program": workspace(*STOPS)}}}
    clear(page, locale, **{"matpilot.learn.progress.v1": json.dumps(kept)})
    page.go(f"{BASE}/learn/moves-3")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", 180)
    page.wait(1)
    page.eval(f"{T('learn-run')}.click()")
    page.until("document.querySelector('.learn-stage [data-testid=hub-face]')?.dataset.lights?.includes('1')", 60)
    check(f"{where}: the hub in the corner shows the heart while the program runs", True)
    shot(page, f"level-runs-{width}-{locale}")
    page.until(f"!!{T('learn-stopped-block')}", 240)
    page.wait(1.5)
    shot(page, f"level-stopped-{width}-{locale}")
    seen = page.eval(OVER)
    check(f"{where}: the hub's picture is clear of the Try again sign", seen["hub"] and seen["sign"] and not seen["over"], seen)
    check(f"{where}: nothing scrolls sideways", not seen["sideways"])
    words = page.eval(f"{T('learn-stopped')}.innerText")
    check(f"{where}: the result says why, and what to try", all(each in words for each in SAYS[locale]), words)
    order = page.eval(f"""(() => {{ const at = {json.dumps(['mat-3d', 'learn-run', 'learn-result', 'learn-workspace', 'learn-watch'])}
      .map(id => document.querySelector(`[data-testid="${{id}}"]`).getBoundingClientRect().top); return at; }})()""")
    if width < 700:
        check(f"{where}: the robot, Run, why it stopped, the blocks, then Watch how to pass", order == sorted(order), order)
        far = order[3] - order[1]
        print(f"     from Run to the blocks: {round(far)} px (the window is {height})", flush=True)
    page.eval(f"{T('learn-python')}.click()")
    page.until(f"!!{T('python-code')}", 30)
    page.wait(1)
    marked = page.eval(lines.MARKED)
    check(f"{where}: in the Python, the lines of the block that stopped are marked",
          marked and [each.strip() for each in marked["text"]] == ["light_at(list_item(my_list, 7), 3, 100)"], marked)
    shot(page, f"level-python-{width}-{locale}")
    page.eval(f"{T('learn-python')}.click()")
    page.wait(0.3)
    page.eval(f"{T('read-result')}.scrollIntoView({{ block: 'center', behavior: 'instant' }})")
    page.wait(0.3)
    shot(page, f"level-why-{width}-{locale}")
    page.click(T("read-result"))
    for _ in range(12):
        page.wait(0.05)
        if not page.eval("window.__speech.finish()"):
            break
    said = " ".join(each["text"] for each in page.eval("window.__speech.said"))
    code = page.eval(f"{T('learn-stopped-technical')}?.innerText ?? ''")
    check(f"{where}: the loudspeaker reads why, and what to try", all(each in said for each in SAYS[locale]), said)
    check(f"{where}: and neither the block's words nor Python's", "light column" not in said and "Error" not in said and "main.py" not in said, [said, code])
    page.click(T("read-result"))
    page.wait(0.2)
    page.eval(f"{T('learn-run')}.click()")
    page.wait(0.3)
    check(f"{where}: silent at the next Run", page.eval("window.__speech.now()") == [])


def python_of(page):
    return page.eval("JSON.parse(localStorage.getItem('matpilot.blocks.python.v1') ?? '{}').files?.map(f => f.code) ?? []")


def blocks_ready(page):
    page.until(f"{dp.WS}?.dataset.status === 'ready'", 90)
    page.wait(1.2)


def whose(page):
    """Which lines are whose, for the blocks made apart from it: a list's and a light by number."""
    if not page.eval(f"!!{T('python-code')}"):
        page.click(T("toggle-python"))
        page.until(f"!!{T('python-code')}", 30)
        page.wait(0.8)
    lines.press(page, *lines.on_block(page, "t-light"))
    lines.expect_marked(page, "Blocks: a light by number", ["light_at(list_item(my_list, 2), 3, 100)"])
    shot(page, "blocks-python")
    lines.press(page, *lines.on_line(page, lines.line_of(page, "list_add(my_list, 3)")))
    check("Blocks: the line of a list selects its block", page.eval(lines.SELECTED) == "t-add", page.eval(lines.SELECTED))
    lines.press(page, *lines.on_line(page, lines.line_of(page, "def list_item")))
    lines.expect_marked(page, "Blocks: a line of the lists' helpers is no block's, so the list's", ["list_add(my_list, 3)"])


def share(page):
    size(page, 1280, 800)
    saved = {"tabs": [{"id": "main", "name": "main", "workspace": workspace(
        add(1), {**add(3), "id": "t-add"}, {**light(item(2)), "id": "t-light"}, WRITE)}], "active": "main"}
    clear(page, "en", **{"matpilot.blocks.tabs.v2": json.dumps(saved)})
    page.go(f"{BASE}/blocks")
    blocks_ready(page)
    before = python_of(page)
    check("Blocks: a list and a light by number make their Python", before and "light_at(list_item(my_list, 2), 3, 100)" in before[0], before)
    whose(page)
    page.click(T("share"))
    page.until(f"!!{T('share-dialog')} && !{T('share-copy')}.disabled", 30)
    page.wait(0.3)
    shot(page, "share")
    link = page.eval(f"{T('share-link')}.value")
    clear(page, "en")
    page.go(link)
    blocks_ready(page)
    page.until("!location.hash", 20)
    page.wait(0.5)
    check("a fresh browser opens the link at once, with the same Python", python_of(page) == before, python_of(page))
    return link


def videos(page, link):
    asks = f"[!!{T('share-offer')}, !!{T('from-video')}]"
    page.go(f"{BASE}/videos?show=all")
    page.until("!!document.querySelector('.videos-programs button')", 60)
    page.eval("document.querySelector('.videos-programs button').click()")
    page.until("location.pathname === '/blocks'", 30)
    blocks_ready(page)
    check("a video's program over a shared one asks first", page.eval(asks) == [False, True], page.eval(asks))
    page.eval(f"{T('from-video-open')}.click()")
    page.wait(1)
    opened = python_of(page)
    check("Open it opens the video's program", page.eval(asks) == [False, False] and opened, page.eval(asks))
    page.go(f"{BASE}/robots.txt")
    page.go(link)
    blocks_ready(page)
    check("a shared program over a video's asks first, once", page.eval(asks) == [True, False], page.eval(asks))
    shot(page, "share-asks")
    check("and the video's program is still there", python_of(page) == opened)


def phone(page):
    for locale in ("en", "th"):
        size(page, 390, 844)
        clear(page, locale)
        page.go(f"{BASE}/blocks")
        blocks_ready(page)
        shot(page, f"blocks-390-{locale}")
        tops = page.eval("['load', 'save', 'share'].map(id => document.querySelector(`[data-testid='${id}']`)?.getBoundingClientRect()).map(r => r && [Math.round(r.left), Math.round(r.top)])")
        share_box = page.rect(T("share"))
        check(f"Blocks 390 {locale}: Share is in one row with Load and Save", all(tops) and len({y for _, y in tops}) == 1, tops)
        check(f"Blocks 390 {locale}: Share is in the window", share_box and share_box[0] >= 0 and share_box[0] + share_box[2] <= 390, [share_box, tops])
        check(f"Blocks 390 {locale}: nothing scrolls sideways", not page.eval("document.documentElement.scrollWidth > innerWidth"))
        top = page.eval(f"{dp.WS}.getBoundingClientRect().top")
        print(f"     the blocks start {round(top)} px down of 844", flush=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9391"))
    profile = tempfile.mkdtemp(prefix="together-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                                "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        with open(os.path.join(HERE, "fake_speech.js"), encoding="utf-8") as made:
            page.send("Page.addScriptToEvaluateOnNewDocument", {"source": f"if (location.protocol.startsWith('http')) {{ {made.read()} }}"})
        level(page, 390, 844, "th")
        level(page, 1280, 800, "en")
        videos(page, share(page))
        phone(page)
        errors = page.errors()
        check("no errors on the page", not errors, "; ".join(errors))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    results.extend(lines.results)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
