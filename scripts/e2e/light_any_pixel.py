#!/usr/bin/env python3
"""End-to-end check of "light column … row … at …" with numbers (ADR 0010, amendment of
2026-12-26), on the built site, in headless Chromium:

- a program saved with the lists the block had before opens on the Blocks page with the same words
  and the same Python, kept in the browser and as a program file, and runs on the example mat: its
  lights are in the run's list of what the hub did;
- a program with a repeat and a variable lights row 3 one light after another in a run, 0.2 s
  apart, and runs off the edge without a stop;
- at 390 px by touch, light and dark, with English and Thai blocks: the block with its numbers and
  with a variable, in the toolbox and in the program, inside the page's width; a tap on a number
  shows the list of 1 to 5, no keyboard dialog, and choosing 5 changes the program; the help card;
- with a mouse, the help card of the block with a variable in it: its lights come on one after
  another along the row, and stay on.

The screenshots are for looking at. Usage: light_any_pixel.py http://127.0.0.1:3399
(CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="light-any-pixel-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def percent(value):
    return {"shadow": {"type": "mp_percent", "fields": {"PERCENT": value}}}


def place(value, block=None):
    made = {"shadow": {"type": "mp_light_place", "fields": {"PLACE": str(value)}}}
    return {**made, "block": block} if block else made


def light(column, row, brightness=100):
    return {"type": "mp_light_pixel", "inputs": {"COLUMN": column, "ROW": row, "BRIGHTNESS": percent(brightness)}}


def old_light(column, row, brightness=100):
    return {"type": "mp_light_pixel", "fields": {"COLUMN": column, "ROW": row}, "inputs": {"BRIGHTNESS": percent(brightness)}}


def tabs(blocks, variables=()):
    top = {"type": "mp_program", "id": "start", "x": 16, "y": 20, "next": dp.statements(*blocks)}
    workspace = {"blocks": {"languageVersion": 0, "blocks": [top]}, "variables": list(variables)}
    return {"tabs": [{"id": "main", "name": "main", "workspace": workspace}], "active": "main"}


DOT = {"name": "dot", "id": "v-dot"}
GET_DOT = {"type": "variables_get", "fields": {"VAR": {"id": "v-dot"}}}
WAIT = {"type": "mp_wait_seconds", "inputs": {"SECONDS": num(0.2)}}
SET_DOT = {"type": "variables_set", "fields": {"VAR": {"id": "v-dot"}}, "inputs": {"VALUE": num(1)}}
CHANGE_DOT = {"type": "math_change", "fields": {"VAR": {"id": "v-dot"}}, "inputs": {"DELTA": num(1)}}


def repeat(times, *blocks):
    return {"type": "controls_repeat_ext", "inputs": {"TIMES": num(times), "DO": dp.statements(*blocks)}}


OLD = tabs([old_light("2", "4"), WAIT, old_light("5", "1", 40)])
DOTS = tabs([SET_DOT, repeat(6, light(place(3, GET_DOT), place(3)), WAIT, CHANGE_DOT)], [DOT])
PHONE = tabs([{**light(place(3), place(3)), "id": "plain"}, SET_DOT, repeat(5, {**light(place(3, GET_DOT), place(3)), "id": "with-dot"}, WAIT, CHANGE_DOT)], [DOT])

# A block's words from left to right, as it is drawn: the texts on its own shape, those of the values
# in it too, and not those of the blocks under it.
WORDS_OF = """((g) => { const own = g.querySelector(':scope > path.blocklyPath').getBoundingClientRect();
  return [...g.querySelectorAll('text')].map(t => [t.getBoundingClientRect(), t.textContent.replace(/[\\u00a0\\s]+/g, ' ').replace('▾', '').trim()])
    .filter(([r, words]) => words && r.top + r.height / 2 > own.top && r.top + r.height / 2 < own.bottom)
    .sort((a, b) => a[0].left - b[0].left).map(([, words]) => words).join(' '); })"""
# The words of the program's blocks of this type, from the top down.
WORDS = f"""((type) => [...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable.' + type)]
  .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map({WORDS_OF}))"""


def example(page):
    """The example robot on the example mat, as "Try an example" makes them."""
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=60)
    page.click(T("robot-example"))
    page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=60)
    page.click(T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)


def open_program(page, program, panel="open"):
    """The program as an earlier visit left it, open on the Blocks page. Returns its Python."""
    page.go(f"{BASE}/robot")
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(program))})")
    page.eval(f"localStorage.setItem('matpilot.blocks.python-panel.v1', '{panel}')")
    page.eval("localStorage.removeItem('matpilot.blocks.python.v1')")
    page.go(f"{BASE}/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'", timeout=120)
    page.until("(localStorage.getItem('matpilot.blocks.python.v1') ?? '').includes('light') "
               "|| (localStorage.getItem('matpilot.blocks.python.v1') ?? '').includes('pixel')", timeout=60)
    page.wait(1.0)
    handed = json.loads(page.eval("localStorage.getItem('matpilot.blocks.python.v1')"))
    return handed["files"][0]["code"]


def run_on_mat(page, name):
    """Runs the Blocks page's program on the mat: what the hub did, as [time, words]."""
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-run')}", timeout=60)
    page.click(T("mats-tab-run"))
    page.until(f"!!{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    page.eval(f"{T('run-start')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.click(T("run-start"))
    page.until(f"!!{T('run-end')} && !{T('run-start')}.disabled", timeout=120)
    page.wait(0.5)
    page.eval(f"{T('run-output')}?.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))
    print("  ended:", page.eval(f"{T('run-end')}.innerText.trim()"))
    return page.eval(f"[...({T('run-output')}?.children ?? [])].map(li => li.innerText.replace(/\\s+/g, ' ').trim())")


def programs(page):
    code = open_program(page, OLD)
    words = page.eval(f"{WORDS}('mp_light_pixel')")
    check("an old program opens with the same numbers", words == ["light column 2 row 4 at 100 %", "light column 5 row 1 at 40 %"], json.dumps(words))
    check("an old program makes the same Python, and no helper",
          "hub.display.pixel(3, 1, 100)\nwait(200)\nhub.display.pixel(0, 4, 40)" in code and "light_at" not in code, code)
    page.shot().save(os.path.join(SHOTS, "old-program.png"))
    output = run_on_mat(page, "old-program-run")
    check("an old program runs on the mat and lights the same lights",
          [line.split("display: ")[-1] for line in output] == ["light column 2 row 4 at 100 %", "light column 5 row 1 at 40 %"], json.dumps(output))

    code = open_program(page, DOTS)
    words = page.eval(f"{WORDS}('mp_light_pixel')")
    check("a program with a variable shows it in the block", words == ["light column dot row 3 at 100 %"], json.dumps(words))
    check("a program with a variable calls light_at", "    light_at(dot, 3, 100)\n" in code and "def light_at(column, row, brightness):" in code, code)
    page.shot().save(os.path.join(SHOTS, "dots-program.png"))
    output = run_on_mat(page, "dots-run")
    lit = [line.split("display: ")[-1] for line in output]
    check("the variable lights row 3 one light after another, and nothing past the edge",
          lit == [f"light column {n} row 3 at 100 %" for n in range(1, 6)], json.dumps(output))
    times = [line.split(" ")[0] for line in output]
    check("the lights come one at a time", len(set(times)) == 5, json.dumps(times))


def old_file(page):
    """An old program as a file, through Load."""
    file = {"format": "matpilot-blocks", "version": 2, "name": "Old lights", "savedBy": "", "savedAt": "2026-11-20T10:00:00.000Z",
            "tabs": [{"name": "main", "workspace": OLD["tabs"][0]["workspace"]}], "python": []}
    path = os.path.join(tempfile.mkdtemp(prefix="light-any-file-"), "old-lights.matpilot.json")
    with open(path, "w", encoding="utf-8") as out:
        json.dump(file, out)
    open_program(page, DOTS)
    page.click(T("load"))
    page.until(f"!!{T('load-file-input')}", timeout=30)
    page.set_file("load-file-input", path)
    page.wait(1.5)
    words = page.eval(f"{WORDS}('mp_light_pixel')")
    if words != ["light column 2 row 4 at 100 %", "light column 5 row 1 at 40 %"]:
        page.shot().save(os.path.join(SHOTS, "old-file.png"))
    check("an old program file opens with the same numbers", words == ["light column 2 row 4 at 100 %", "light column 5 row 1 at 40 %"], json.dumps(words))


LIT = """(() => { const card = document.querySelector('.blocklyTooltipDiv.block-help-tip');
  if (!card || getComputedStyle(card).display === 'none') return null;
  return [...card.querySelectorAll('svg *')].filter(e => getComputedStyle(e).fill === 'rgb(255, 179, 0)' && +getComputedStyle(e).opacity > 0.8).length; })()"""


def moving_card(page):
    """The card of the block with a variable, its picture moving."""
    open_program(page, PHONE, panel="closed")
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"},
                                                          {"name": "prefers-reduced-motion", "value": "no-preference"}]})
    box = page.rect(f"{block_at('with-dot')}.querySelector(':scope > path.blocklyPath')")
    for x, y in ((4, 4), (box[0] + 14, box[1] + 18), (box[0] + 15, box[1] + 18)):
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "button": "none", "buttons": 0})
        page.wait(0.2)
    page.until("!!document.querySelector('.blocklyTooltipDiv.block-help-tip svg')", timeout=10)
    seen = []
    for index in range(24):
        seen.append(page.eval(LIT))
        if index % 6 == 0:
            page.shot().save(os.path.join(SHOTS, f"card-moving-{index}.png"))
        page.wait(0.2)
    print("  lights on in the card's picture:", seen)
    check("the card's picture lights the row one light after another", len({n for n in seen if n}) >= 4 and max(n or 0 for n in seen) == 5, json.dumps(seen))
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})


def size(page, width, height, touch):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 2 if touch else 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "hover", "value": "none" if touch else "hover"},
                                                          {"name": "pointer", "value": "coarse" if touch else "fine"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})


def tap(page, box):
    x, y = box[0] + box[2] / 2, box[1] + box[3] / 2
    page.wait(0.6)
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "radiusX": 3, "radiusY": 3, "force": 1}]})
    page.wait(0.05)
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait(0.9)


def block_at(block_id):
    return f"document.querySelector('.blocklyMainBackground ~ .blocklyBlockCanvas g.blocklyDraggable[data-id=\"{block_id}\"]')"


LIST = "[...document.querySelectorAll('.blocklyDropDownDiv .blocklyMenuItem')].map(e => e.textContent.trim())"


def phone(page, theme, thai):
    label = f"{theme}, {'Thai' if thai else 'English'} blocks"
    shots = f"phone-{theme}-{'th' if thai else 'en'}"
    size(page, 390, 844, True)
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.theme.v1', '{theme}')")
    page.eval("localStorage.setItem('matpilot.blockHelp.touchHint.v1', '1')")
    if thai:
        page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
        page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
    open_program(page, PHONE, panel="closed")
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'center' })")
    page.wait(1.0)
    page.shot().save(os.path.join(SHOTS, f"{shots}-program.png"))
    words = page.eval(f"{WORDS}('mp_light_pixel')")
    want = (["เปิดไฟ คอลัมน์ 3 แถว 3 ที่ 100 %", "เปิดไฟ คอลัมน์ dot แถว 3 ที่ 100 %"] if thai
            else ["light column 3 row 3 at 100 %", "light column dot row 3 at 100 %"])
    check(f"{label}: the block's words", words == want, json.dumps(words, ensure_ascii=False))
    widths = page.eval(f"['plain', 'with-dot'].map(id => document.querySelector(`.blocklyMainBackground ~ .blocklyBlockCanvas g[data-id=\"${{id}}\"] > path.blocklyPath`).getBoundingClientRect().width)")
    print(f"  {label}: the block is {[round(w) for w in widths]} px wide")
    # A tap on the column's number: the list, and nothing to type.
    column = page.rect(f"{block_at('plain')}.querySelector('g.mp_light_place')")
    page.eval("window.__asked = 0; window.prompt = () => { window.__asked += 1; return null; }")
    tap(page, column)
    listed = page.eval(LIST)
    check(f"{label}: a tap on a number lists 1 to 5, with no keyboard dialog", listed == ["1", "2", "3", "4", "5"] and page.eval("window.__asked") == 0, json.dumps(listed))
    page.shot().save(os.path.join(SHOTS, f"{shots}-list.png"))
    five = page.rect("[...document.querySelectorAll('.blocklyDropDownDiv .blocklyMenuItem')].find(e => e.textContent.trim() === '5')")
    if five:
        tap(page, five)
    words = page.eval(f"{WORDS}('mp_light_pixel')")
    check(f"{label}: choosing 5 changes the block", words[:1] == [want[0].replace("3", "5", 1)], json.dumps(words, ensure_ascii=False))
    # The toolbox's own block, and its card.
    category = "[...document.querySelectorAll('.blocklyToolboxCategoryLabel')].find(e => ['Light', 'ไฟ', 'แสงไฟ'].includes(e.textContent.trim()))"
    if not page.rect(category):
        check(f"{label}: the Light category is there", False, json.dumps(page.eval("[...document.querySelectorAll('.blocklyToolboxCategoryLabel')].map(e => e.textContent.trim())"), ensure_ascii=False))
        return
    page.eval(f"{category}.scrollIntoView({{ block: 'nearest' }})")
    tap(page, page.rect(category))
    made = "[...document.querySelectorAll('.blocklyFlyout .blocklyBlockCanvas > g.mp_light_pixel')][0]"
    shape = f"{made}?.querySelector(':scope > path.blocklyPath')"
    # On a phone the toolbox's blocks are one row, to be moved along sideways.
    first = page.rect("document.querySelector('.blocklyFlyout .blocklyBlockCanvas > g.blocklyDraggable > path.blocklyPath')")
    for _ in range(30):
        path = page.rect(shape)
        if not path or path[0] + path[2] <= 388:
            break
        page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": 195, "y": first[1] + 20, "deltaX": 60, "deltaY": 0})
        page.wait(0.15)
    page.wait(0.5)
    path = page.rect(shape)
    page.shot().save(os.path.join(SHOTS, f"{shots}-toolbox.png"))
    check(f"{label}: the toolbox shows the block, 3, 3 and 100 %, inside the page", bool(path) and path[0] >= 0 and path[0] + path[2] <= 390.5
          and page.eval(f"{WORDS_OF}({made})") == want[0], json.dumps([path, page.eval(f"{WORDS_OF}({made})") if path else None], ensure_ascii=False))
    if path:
        tap(page, [path[0], path[1], 18, path[3]])
        page.wait(0.6)
        check(f"{label}: a tap on it shows its card", page.eval("!!document.querySelector('[data-testid=block-help-sheet] svg')"))
        page.shot().save(os.path.join(SHOTS, f"{shots}-card.png"))
    check(f"{label}: the page does not scroll sideways", page.eval("document.documentElement.scrollWidth <= innerWidth + 1"))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9377"))
    profile = tempfile.mkdtemp(prefix="light-any-pixel-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        example(page)
        programs(page)
        old_file(page)
        moving_card(page)
        errors = page.errors()
        for theme in ("light", "dark"):
            for thai in (False, True):
                tab = dp.new_page(port)
                phone(tab, theme, thai)
                errors += tab.errors()
        check("no errors in the console", not errors, "; ".join(errors)[:600])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; pictures in {SHOTS}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
