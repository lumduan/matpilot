#!/usr/bin/env python3
"""End-to-end check of the note that says why a name typed on a block is not what was typed
(src/lib/blocks/name-note.ts, 2026-12-27), on the built site, in headless Chromium:

- on a laptop (1366x768), on the Blocks page, in English, in Thai with English blocks (dark) and in
  Thai with Thai blocks: a name in Thai brings a note beside the block, in the site's language,
  with the child's own text still in the box; Enter leaves the box open; going on to something else
  keeps the old name and says so; Python's own word ("long") offers "my_long", which a press takes; a
  name that is taken says which one the block gets; "Dance!" says what is left of it; a good name
  brings nothing; Escape is quiet;
- the note covers neither the block nor Run, stays inside the blocks' part of the page wherever the
  block is, and a screen reader's status has its words;
- an input of the block says the same, and the Python has the name the block shows;
- in a Learn level (laptop) the note covers neither the goal nor Run;
- on a phone (390x844, touch, Chrome on Android), on the Blocks page and in a Learn level: the
  window that asks for the name says what a name is made of from the start, OK on a name in Thai
  leaves it open and says why, no button moves under the finger, and once it closes nothing is left
  over the goal or Run;
- nothing asks another site, and no errors on the page.

Usage: names_say_why.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="names-say-why-shots-")
T = dp.by_testid
ANDROID = ("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) "
           "Chrome/144.0.0.0 Mobile Safari/537.36")
NOTE = T("name-note")
BOX = "document.querySelector('.blocklyWidgetDiv input.blocklyHtmlInput')"
WINDOW = "document.querySelector('dialog.blocklyDialog')"
NAMES = "[...document.querySelectorAll('.blocklyMainBackground ~ .blocklyBlockCanvas .blocklyInputField')]"
THAI_NAME = "เดินหน้า"
# What the note says in each language (src/lib/i18n/en.ts and th.ts, `names.*`).
SAYS = {
    "en": {
        "letters": "English letters, like go_forward",
        "input": "English letters, like speed",
        "long": "Python or the hub already uses long.",
        "use": "Use my_long",
        "taken": "go is taken, so this one is go2.",
        "cut": "The name becomes Dance. English letters only.",
        "still": "The name is still my_function.",
    },
    "th": {
        "letters": "ใช้ตัวอักษรภาษาอังกฤษ เช่น go_forward",
        "input": "ใช้ตัวอักษรภาษาอังกฤษ เช่น speed",
        "long": "Python หรือฮับใช้ชื่อ long อยู่แล้ว",
        "use": "ใช้ my_long",
        "taken": "มีชื่อ go อยู่แล้ว อันนี้จึงชื่อ go2",
        "cut": "ได้ชื่อ Dance เพราะใช้ได้แค่ตัวอักษรภาษาอังกฤษ",
        "still": "ชื่อยังเป็น my_function เหมือนเดิม",
    },
}
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def program(x=60, y=170, start=(60, 40)):
    """Two blocks of the child's own: "my_function" with the input "x", and "go"."""
    return {"tabs": [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": start[0], "y": start[1]},
        {"type": "mp_func_define", "id": "mine", "x": x, "y": y, "fields": {"NAME": "my_function", "INPUT_i1": "x"},
         "extraState": {"inputs": [{"id": "i1", "name": "x"}]}},
        {"type": "mp_func_define", "id": "other", "x": 60, "y": 420, "fields": {"NAME": "go"}}]}}}], "active": "main"}


def device(page, touch, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": touch})
    page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch, "maxTouchPoints": 5 if touch else 1})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "hover", "value": "none" if touch else "hover"},
                                                          {"name": "pointer", "value": "coarse" if touch else "fine"},
                                                          {"name": "prefers-reduced-motion", "value": "reduce"}]})
    if touch:
        page.send("Emulation.setUserAgentOverride", {"userAgent": ANDROID, "platform": "Linux armv81"})


def choices(language, blocks, theme):
    """What this browser keeps: the site's language, the blocks' and the theme."""
    kept = {"matpilot.locale.v1": language, "matpilot.theme.v1": theme, "matpilot.blockHelp.touchHint.v1": "1"}
    if blocks == "th":
        kept["matpilot.blockWords.v1"] = "translated"
    return kept


def open_blocks(page, saved, kept, python=True):
    """The Blocks page with only `saved` and `kept` in the browser. They are written from another
    page: the Blocks page keeps its own program as it is left, which would go over them."""
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    kept = {**kept, "matpilot.blocks.tabs.v2": json.dumps(saved), "matpilot.blocks.python-panel.v1": "open" if python else "closed"}
    for name, value in kept.items():
        page.eval(f"localStorage.setItem({json.dumps(name)}, {json.dumps(value)})")
    page.go(f"{BASE}/blocks")
    page.until(f"{T('blocks-workspace')}?.dataset.status === 'ready'")
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.wait(1.2)


def into_view(page, selector_js):
    """Scrolls the blocks, as a wheel does, until all of this is inside their part of the page."""
    for _ in range(12):
        blocks, box = page.rect("document.querySelector('.injectionDiv')"), page.rect(selector_js)
        if box and within(box, [blocks[0], blocks[1] + 110, blocks[2], blocks[3] - 150]):
            return
        page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": blocks[0] + blocks[2] * 0.75, "y": blocks[1] + blocks[3] * 0.4,
                                               "deltaX": 0, "deltaY": 60})
        page.wait(0.3)


def quiet(page, timeout=30):
    """Waits until the page draws two frames in under 250 ms, three times running, so that a tap's
    end reaches Blockly before it takes the touch for a long press (as block_help_touch.py)."""
    two = ("(async () => { const s = performance.now(); await new Promise(d => requestAnimationFrame("
           "() => requestAnimationFrame(() => d(1)))); return performance.now() - s; })()")
    end, fast = time.time() + timeout, 0
    while time.time() < end and fast < 3:
        fast = fast + 1 if page.eval(two) < 250 else 0


def tap(page, selector_js):
    box = page.rect(selector_js)
    if not box:
        raise RuntimeError(f"nothing to tap: {selector_js}")
    quiet(page)
    point = [{"x": box[0] + box[2] / 2, "y": box[1] + box[3] / 2, "radiusX": 5, "radiusY": 5, "force": 1}]
    page.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point})
    time.sleep(0.06)
    page.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait(0.6)


def key(page, name, code):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": name, "code": name, "windowsVirtualKeyCode": code})
    page.wait(0.4)


def field(name):
    """The name's box on its block."""
    return f"{NAMES}.find(e => e.textContent.trim() === {json.dumps(name)})"


def names(page):
    return page.eval(f"{NAMES}.map(e => e.textContent.trim())")


def write(page, text):
    """Types over what is selected, letter by letter."""
    for letter in text:
        page.send("Input.insertText", {"text": letter})


def note(page):
    """The note as it is shown, or None: its words, its button, its look, and where it is."""
    return page.eval(f"""(() => {{ const n = {NOTE}; if (!n || n.hidden) return null; const r = n.getBoundingClientRect();
      return {{ words: [...n.querySelectorAll('.name-note-line')].map(e => e.textContent), use: n.querySelector('button')?.textContent ?? null,
        tone: n.dataset.tone, side: n.dataset.side ?? null, lang: n.parentElement.lang, box: [r.x, r.y, r.width, r.height] }}; }})()""")


def wait_note(page, timeout=5):
    page.until(f"!!{NOTE} && !{NOTE}.hidden && {NOTE}.dataset.tone !== 'hint'", timeout)
    page.wait(0.25)
    return note(page)


def saved(page, block="mine"):
    """The block as the program keeps it: its fields and its inputs' names."""
    return page.eval(f"""(() => {{ const b = JSON.parse(localStorage.getItem('matpilot.blocks.tabs.v2')).tabs[0].workspace.blocks.blocks.find(e => e.id === '{block}');
      return {{ name: b.fields.NAME, inputs: (b.extraState?.inputs ?? []).map(i => i.name) }}; }})()""")


def python(page):
    return page.eval("document.body.innerText.match(/def [^\\n]*:/g)") or []


def apart(a, b):
    """Whether two boxes share nothing."""
    return a[0] + a[2] <= b[0] or b[0] + b[2] <= a[0] or a[1] + a[3] <= b[1] or b[1] + b[3] <= a[1]


def within(a, b):
    return a[0] >= b[0] and a[1] >= b[1] and a[0] + a[2] <= b[0] + b[2] and a[1] + a[3] <= b[1] + b[3]


def check_place(page, name, shown, keep_clear, whole=True):
    """The note is inside the blocks' part of the page, off the box being typed into, off the block
    (`whole`: all of it) and off what must stay in sight."""
    blocks = page.rect("[...document.querySelectorAll('.injectionDiv')].find(e => getComputedStyle(e).visibility !== 'hidden')")
    block = page.eval("""(() => { const r = document.querySelector('g[data-id=mine], g[data-id^=define]').querySelector(':scope > path.blocklyPath').getBoundingClientRect();
      return [r.x, r.y, r.width, r.height]; })()""")
    check(f"{name}: the note is inside the blocks' part of the page", within(shown["box"], blocks), [shown["box"], blocks])
    check(f"{name}: it does not cover the name", apart(shown["box"], page.rect(BOX)), [shown["box"], page.rect(BOX)])
    if whole:
        check(f"{name}: nor its block", apart(shown["box"], block), [shown["box"], block])
    for thing, selector in keep_clear.items():
        there = page.rect(selector)
        check(f"{name}: nor {thing}", there is not None and apart(shown["box"], there), [shown["box"], there])


def laptop(page, language, blocks, theme):
    says = SAYS[language]
    look = f"laptop, site {language}, blocks {blocks}, {theme}"
    open_blocks(page, program(), choices(language, blocks, theme))
    run = {"Run": T("run")}

    page.click(field("my_function"))
    write(page, THAI_NAME)
    shown = wait_note(page)
    shot(page, f"laptop-{language}-{blocks}-{theme}-letters")
    check(f"{look}: a name in Thai says why", shown["words"] == [says["letters"]] and shown["tone"] == "bad", shown)
    check(f"{look}: in the site's language", shown["lang"] == language, shown["lang"])
    check(f"{look}: the child's own text is still in the box",
          page.eval(f"[{BOX}.value, {BOX}.getAttribute('aria-invalid')]") == [THAI_NAME, "true"])
    check_place(page, look, shown, run)
    page.wait(1.0)
    heard = page.eval("document.querySelector('.name-note [role=status]').textContent")
    check(f"{look}: a screen reader hears it", heard == says["letters"], heard)

    key(page, "Enter", 13)
    check(f"{look}: Enter leaves the box open with that text", page.eval(f"{BOX}?.value") == THAI_NAME)
    page.click(T("blocks-workspace") + ".querySelector('.blocklyMainBackground')")
    left = note(page)
    shot(page, f"laptop-{language}-{blocks}-{theme}-still")
    check(f"{look}: going on keeps the old name, and says so",
          "my_function" in names(page) and left and left["words"] == [says["still"], says["letters"]], [names(page), left])
    page.click(T("blocks-workspace") + ".querySelector('.blocklyMainBackground')")
    check(f"{look}: the next press puts the note away", note(page) is None)

    page.click(field("my_function"))
    write(page, "long")
    shown = wait_note(page)
    shot(page, f"laptop-{language}-{blocks}-{theme}-long")
    check(f"{look}: Python's own word says so, and offers another",
          shown["words"] == [says["long"]] and shown["use"] == says["use"], shown)
    check_place(page, f"{look}, long", shown, run)
    page.click(T("name-note-use"))
    check(f"{look}: a press puts the offered name in the box",
          page.eval(f"{BOX}?.value") == "my_long" and note(page) is None, [page.eval(f"{BOX}?.value"), note(page)])
    key(page, "Enter", 13)
    page.wait(0.4)
    check(f"{look}: Enter gives it to the block", saved(page)["name"] == "my_long" and page.eval(BOX) is None, saved(page))
    check(f"{look}: and to the Python", any(line.startswith("def my_long(") for line in python(page)), python(page))

    page.click(field("my_long"))
    write(page, "go")
    shown = wait_note(page)
    shot(page, f"laptop-{language}-{blocks}-{theme}-taken")
    check(f"{look}: a taken name says which one the block gets", shown["words"] == [says["taken"]] and shown["tone"] == "change", shown)
    key(page, "Enter", 13)
    check(f"{look}: and it gets it", names(page).count("go") == 1 and "go2" in names(page), names(page))

    # Quicker than the note: it comes after Enter, and stays a while.
    page.click(field("go2"))
    page.eval(f"""(() => {{ const box = {BOX}; box.value = 'go'; box.dispatchEvent(new Event('input', {{ bubbles: true }}));
      box.dispatchEvent(new KeyboardEvent('keydown', {{ key: 'Enter', bubbles: true, cancelable: true }})); }})()""")
    page.wait(0.4)
    left = note(page)
    check(f"{look}: it is said to a quick typist too, after Enter",
          left and left["words"] == [says["taken"]] and page.eval(BOX) is None and "go2" in names(page), [left, names(page)])

    page.click(field("go2"))
    write(page, "Dance!")
    shown = wait_note(page)
    shot(page, f"laptop-{language}-{blocks}-{theme}-cut")
    check(f"{look}: “Dance!” says what is left of it", shown["words"] == [says["cut"]], shown)
    key(page, "Enter", 13)
    check(f"{look}: and that is the name", "Dance" in names(page), names(page))

    page.click(field("Dance"))
    write(page, "go_forward")
    page.wait(0.9)
    check(f"{look}: a good name brings no note", note(page) is None, note(page))
    key(page, "Enter", 13)
    check(f"{look}: and is the name", "go_forward" in names(page) and page.eval(BOX) is None, names(page))

    page.click(field("go_forward"))
    write(page, THAI_NAME)
    wait_note(page)
    key(page, "Escape", 27)
    check(f"{look}: Escape gives the old name back, quietly", "go_forward" in names(page) and note(page) is None, [names(page), note(page)])

    # The block's input: "lon" was a name on the way to "long", which is not.
    page.click(field("x"))
    write(page, "ความเร็ว")
    shown = wait_note(page)
    check(f"{look}: an input's name says the same, with its own example", shown["words"] == [says["input"]], shown)
    page.eval(f"{BOX}.select()")
    write(page, "long")
    shown = wait_note(page)
    check(f"{look}: an input's name offers another too", shown["use"] == says["use"], shown)
    page.click(T("blocks-workspace") + ".querySelector('.blocklyMainBackground')")
    page.wait(0.5)
    check(f"{look}: the input keeps its name, on the block and in the Python",
          "x" in names(page) and saved(page)["inputs"] == ["x"] and "def go_forward(x):" in python(page),
          [names(page), saved(page), python(page)])


def corners(page):
    """The note beside a block at the edges of the blocks' part of the page."""
    for where, (x, y) in {"at the top": (420, 12), "at the right edge": (900, 300), "at the bottom": (420, 640)}.items():
        open_blocks(page, program(x, y), choices("en", "en", "light"), python=False)
        if not page.rect(field("my_function")):
            check(f"{where}: the block is there", False)
            continue
        page.click(field("my_function"))
        write(page, "long")
        shown = wait_note(page)
        shot(page, f"laptop-{where.replace(' ', '-')}")
        check_place(page, where, shown, {"Run": T("run")})


def open_level(page, kept):
    """Level functions-1 as it starts, with its own block "go_round"."""
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    for name, value in kept.items():
        page.eval(f"localStorage.setItem({json.dumps(name)}, {json.dumps(value)})")
    page.go(f"{BASE}/learn/functions-1")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", 120)
    page.until("!document.documentElement.hasAttribute('data-words-wait')", 30)
    page.wait(1.0)


def learn_laptop(page):
    open_level(page, choices("th", "en", "light"))
    into_view(page, field("go_round"))
    page.click(field("go_round"))
    write(page, "เลี้ยว")
    shown = wait_note(page)
    shot(page, "laptop-learn")
    check("Learn, laptop: a name in Thai says why", shown["words"] == [SAYS["th"]["letters"]], shown)
    check_place(page, "Learn, laptop", shown, {"the goal": T("learn-goal"), "Run": T("learn-run")})
    key(page, "Escape", 27)


def buttons(page):
    return page.eval(f"[...{WINDOW}.querySelectorAll('.blocklyDialogButtonRow button')].map(e => Math.round(e.getBoundingClientRect().y))")


def ask(page, name, says, look):
    """The window that asks for a block's name on a phone: a Thai name, then a good one."""
    tap(page, field(name))
    page.until(f"!!{WINDOW}", 10)
    page.wait(0.4)
    first = note(page)
    shot(page, f"{look}-asks")
    check(f"{look}: the window says what a name is made of, from the start",
          first and first["words"] == [says["letters"]] and first["tone"] == "hint", first)
    at = buttons(page)
    write(page, THAI_NAME)
    shown = wait_note(page)
    shot(page, f"{look}-letters")
    window = page.rect(WINDOW)
    check(f"{look}: what is typed takes the old name's place", page.eval(f"{WINDOW}.querySelector('input').value") == THAI_NAME)
    check(f"{look}: a name in Thai says why, in the window",
          shown["words"] == [says["letters"]] and shown["tone"] == "bad" and within(shown["box"], window), [shown, window])
    check(f"{look}: OK stays where it was", buttons(page) == at, [at, buttons(page)])
    check(f"{look}: the window is all on the screen", within(window, [0, 0, 390, 844]), window)
    tap(page, f"{WINDOW}.querySelector('.blocklyDialogConfirmButton')")
    check(f"{look}: OK leaves it open, with the child's own text",
          page.eval(f"{WINDOW}?.querySelector('input').value") == THAI_NAME)
    page.eval(f"{WINDOW}.querySelector('input').select()")
    write(page, "long")
    page.until(f"!!{T('name-note-use')}", 5)
    page.wait(0.3)
    shot(page, f"{look}-long")
    tall = page.rect(T("name-note-use"))
    check(f"{look}: Python's own word offers another, a finger's size", note(page)["use"] == says["use"] and tall[3] >= 44, [note(page), tall])
    tap(page, T("name-note-use"))
    check(f"{look}: a tap puts it in the box", page.eval(f"{WINDOW}.querySelector('input').value") == "my_long")
    page.eval(f"{WINDOW}.querySelector('input').select()")
    write(page, "go_forward")
    tap(page, f"{WINDOW}.querySelector('.blocklyDialogConfirmButton')")
    page.wait(0.5)
    shot(page, f"{look}-named")
    check(f"{look}: a good name closes it, and is the block's", page.eval(f"!{WINDOW}") and "go_forward" in names(page), names(page))
    check(f"{look}: nothing of the note is left on the page", page.eval("!document.querySelector('.name-note')"))
    tap(page, field("go_forward"))
    page.until(f"!!{WINDOW}", 10)
    write(page, THAI_NAME)
    tap(page, f"{WINDOW}.querySelector('.blocklyDialogCancelButton')")
    check(f"{look}: Cancel keeps the name", page.eval(f"!{WINDOW}") and "go_forward" in names(page), names(page))


def phone_blocks(page, language, blocks, theme):
    # The block to name comes first: a phone shows little of the blocks.
    open_blocks(page, program(20, 40, (20, 260)), choices(language, blocks, theme), python=False)
    ask(page, "my_function", SAYS[language], f"phone-{language}-{blocks}-{theme}")


def phone_learn(page):
    open_level(page, choices("th", "en", "light"))
    page.eval("document.querySelector('.injectionDiv').scrollIntoView({ block: 'end', behavior: 'instant' })")
    page.wait(0.5)
    ask(page, "go_round", SAYS["th"], "phone-learn")
    page.eval("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait(0.4)
    shot(page, "phone-learn-top")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9397"))
    profile = tempfile.mkdtemp(prefix="names-say-why-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                                "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    parts = [
        ("laptop, English", False, lambda page: laptop(page, "en", "en", "light")),
        ("laptop, Thai, English blocks, dark", False, lambda page: laptop(page, "th", "en", "dark")),
        ("laptop, Thai, Thai blocks", False, lambda page: laptop(page, "th", "th", "light")),
        ("a block at the edges", False, corners),
        ("Learn, laptop", False, learn_laptop),
        ("phone, English", True, lambda page: phone_blocks(page, "en", "en", "light")),
        ("phone, Thai, Thai blocks, dark", True, lambda page: phone_blocks(page, "th", "th", "dark")),
        ("Learn, phone", True, phone_learn),
    ]
    try:
        page = dp.open_page(port)
        errors, asked = [], set()
        for name, touch, part in parts:
            device(page, touch, *((390, 844) if touch else (1366, 768)))
            try:
                part(page)
            except (TimeoutError, RuntimeError, TypeError) as error:
                shot(page, f"stopped-{name.replace(', ', '-').replace(' ', '-')}")
                check(f"{name} went to its end", False, repr(error)[:300])
            errors += page.errors()
            asked |= {event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"}
            page.go("about:blank")
            page = dp.new_page(port)
        others = sorted(url for url in asked if not url.startswith((BASE, "data:", "blob:")))
        check("nothing asks another site", asked and not others, others[:5])
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in bad:
        print("  FAILED:", name, detail)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
