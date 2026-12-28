#!/usr/bin/env python3
"""End-to-end check that what MatPilot works out is said in Thai on a Thai page (ADR 0029,
docs/translation/thai.md), in headless Chromium. These sentences are made in `src/lib/`, from
numbers and names, so no list of the page's words holds them:

- the LEGO model dialog: why a file is no model, the notes about a robot, the axle check;
- a run on a mat: why it cannot start, a file that is no program, what a "real" robot did, what
  happened, and what the saved robot lacks;
- the Path tab: what is wrong with a step and what it resets; the steps themselves are in the
  blocks' language, English until "แปลเป็นไทย" is pressed beside the blocks;
- a recorded controller in unit 8: what the driver does;
- what is wrong with the blocks (a block that is not attached, two “when the program starts”): in
  Thai while the blocks are English, each block named as it reads, and said again in Thai words
  once the blocks are Thai (2026-12-29);
- the Python editor: what is wrong is said in Thai too while the blocks are English;
- no errors on the page, and nothing scrolls sideways at a phone's width.

Usage: thai_sentences.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PICTURES = os.path.join(os.path.dirname(HERE), "docs-pictures")
sys.path.insert(0, PICTURES)
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="thai-sentences-shots-")
T = dp.by_testid
THAI = re.compile("[\u0e01-\u0e5b]")
# Three English words in a row: a sentence, not a name ("Pybricks", "LEGO", "colour sensor D").
ENGLISH = re.compile(r"[a-z]{2,}(?: [a-z]{1,}){2,}")
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height=900):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})


def texts(page, testid):
    """The words of every element with this test id."""
    return page.eval(f"[...document.querySelectorAll('[data-testid=\"{testid}\"]')].map((el) => el.innerText.trim())")


def english(words):
    """An English sentence in `words`, outside its quotes: “run until it stalls” is a block."""
    return ENGLISH.search(re.sub("“[^”]*”", "", words))


def thai(name, words, least=1):
    """All of `words` are there, in Thai, with no English sentence among them."""
    words = [words] if isinstance(words, str) else list(words or [])
    wrong = [each for each in words if not THAI.search(each) or english(each)]
    check(name, len(words) >= least and not wrong, wrong or words)
    for each in words:
        print("     " + each.replace("\n", " | ")[:260], flush=True)


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def sideways(page, name):
    # A phone's browser makes the window wider for a page that is too wide, and shows all of it
    # smaller: so compare with the screen, and ask what sticks out.
    wide = page.eval("[document.documentElement.scrollWidth, window.innerWidth, screen.width]")
    out = page.eval("[...document.querySelectorAll('body *')].filter((el) => el.checkVisibility() && getComputedStyle(el).position !== 'fixed'"
                    " && el.getBoundingClientRect().right > screen.width + 1).map((el) => el.dataset.testid || el.className || el.tagName).slice(0, 6)")
    check(f"{name}: the page is no wider than the screen", max(wide[:2]) <= wide[2], (wide, out))


def file_of(name, words):
    path = os.path.join(tempfile.mkdtemp(prefix="thai-sentences-"), name)
    with open(path, "w", encoding="utf-8") as out:
        out.write(words)
    return path


def model(page):
    page.go(f"{BASE}/robot")
    page.eval("localStorage.clear(); localStorage.setItem('matpilot.locale.v1', 'th')")
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=60)
    page.click(T("robot-example"))
    page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.click(T("robot-model"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("model-file", file_of("notes.ldr", "hello"))
    page.until(f"!!{T('model-error')}", timeout=60)
    thai("model: a file that is no model says why", texts(page, "model-error"))
    shot(page, "model-refused")
    page.set_file("model-file", os.path.join(PICTURES, "driving-base.mpd"))
    page.until(f"!!{T('model-apply')}", timeout=120)
    page.wait(1)
    check("model: the old file's error is gone", not texts(page, "model-error"), texts(page, "model-error"))
    thai("model: its notes", texts(page, "model-notes"), least=0)
    thai("model: the axle check", texts(page, "model-moving-check"), least=0)
    shot(page, "model-notes")
    # One wheel is no robot that drives.
    hub = open(os.path.join(PICTURES, "driving-base.mpd"), encoding="utf-8").read()
    page.set_file("model-file", file_of("no-wheels.mpd", re.sub(r"(?m)^1 .*(39367|49295|5601|wheel).*$", "", hub)))
    page.wait(3)
    thai("model: a robot without wheels says why", texts(page, "model-error"), least=0)
    shot(page, "model-wheels")


def example(page):
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=60)
    page.click(T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)


def open_mats(page, tab):
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-' + tab)}", timeout=60)
    page.click(T("mats-tab-" + tab))
    page.wait(0.5)


DRIVE = """from pybricks.parameters import Direction, Port
from pybricks.pupdevices import ColorSensor, Motor, UltrasonicSensor
from pybricks.robotics import DriveBase

left = Motor(Port.B, Direction.COUNTERCLOCKWISE)
right = Motor(Port.A)
drive = DriveBase(left, right, 56, 112)
eyes = UltrasonicSensor(Port.F)
print(eyes.distance())
drive.straight(300)
drive.turn(90)
drive.straight(2500)
"""


def run(page):
    open_mats(page, "run")
    page.wait(0.5)
    # What is real in the run is folded under the button (ADR 0016, 2026-12-28).
    page.eval(f"{T('run-how')}.open = true")
    thai("run: why it cannot start yet", texts(page, "run-blocked") + texts(page, "run-hint"))
    page.set_file("run-file-input", file_of("broken.json", "{}"))
    page.wait(1)
    thai("run: a file that is no program says so", texts(page, "run-file-error"), least=0)
    program = {"name": "My program", "files": [{"name": "main.py", "code": DRIVE}], "problems": 0, "robotId": None}
    page.eval(f"localStorage.setItem('matpilot.blocks.python.v1', {json.dumps(json.dumps(program))})")
    open_mats(page, "run")
    page.until(f"!!{T('run-start')} && !{T('run-start')}.disabled", timeout=60)
    page.eval(f"{T('run-drift')}.checked || {T('run-drift')}.click()")
    page.click(T("run-start"))
    page.until(f"!!{T('run-result')} || !!{T('run-error')}", timeout=120)
    page.wait(1)
    page.eval(f"({T('run-result')} ?? {T('run-error')}).scrollIntoView({{ block: 'start' }})")
    result = page.eval(f"{T('run-result')}?.innerText ?? ''")
    lines = [line.strip() for line in result.split("\n") if english(line)]
    check("run: the whole result has no English sentence", result and not lines, lines or "no result")
    thai("run: what a “real” robot did", texts(page, "run-drift-robot"))
    thai("run: what is different from the robot", texts(page, "run-differences"), least=0)
    print("     result: " + result.replace("\n", " | ")[:900])
    shot(page, "run-result")
    size(page, 390, 844)
    page.wait(0.5)
    sideways(page, "run at 390")
    shot(page, "run-390")
    # The mat is as narrow beside the panel of a tablet as it is on a big phone.
    for width in (390, 600, 820, 1024, 1366):
        size(page, width, 900)
        page.wait(0.4)
        seek = page.eval(f"Math.round({T('playback-time')}.getBoundingClientRect().width)")
        check(f"run at {width}: the seek bar has room for a finger to move along", seek >= 120, seek)
    size(page, 1366)


def path(page):
    mat = page.eval("localStorage.getItem('matpilot.mats.open.v1')")
    moves = [{"kind": "straight", "mm": 200}, {"kind": "turn", "degrees": 90}, {"kind": "straight", "mm": 5000}]
    page.eval(f"localStorage.setItem('matpilot.mats.paths.v1', {json.dumps(json.dumps({mat: moves}))})")
    open_mats(page, "path")
    page.until(f"!!{T('path-items')}", timeout=60)
    page.eval(f"{T('path-add-toLine')}?.click()")
    page.wait(1)
    rows = texts(page, "path-item")
    print("     rows: " + " || ".join(row.replace("\n", " | ") for row in rows)[:700])
    thai("path: what is wrong with a step", texts(page, "path-item-problem") + texts(page, "path-item-note"), least=0)
    thai("path: what a step resets", texts(page, "path-item-resets"), least=0)
    steps = "[...document.querySelectorAll('[data-testid=path-item] .path-item-blocks, [data-testid=path-item] .path-item-words')].map((el) => el.innerText.trim())"
    english = page.eval(steps)
    check("path: the steps are English while the blocks are", english and not any(THAI.search(each) for each in english), english)
    shot(page, "path-blocks-english")
    page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
    open_mats(page, "path")
    page.until(f"!!{T('path-items')}", timeout=60)
    page.wait(1)
    thai("path: the steps are Thai once the blocks are", page.eval(steps))
    shot(page, "path-blocks-thai")
    size(page, 390, 844)
    page.wait(0.5)
    sideways(page, "path at 390")
    size(page, 1366)
    page.eval("localStorage.removeItem('matpilot.blockWords.v1')")


def tape(page):
    page.go(f"{BASE}/learn/controller-1")
    page.until(f"!!{T('learn-tape')}", timeout=60)
    page.wait(1.5)
    words = page.eval("[...document.querySelectorAll('.learn-tape-list li')].map((el) => el.innerText.trim())")
    thai("unit 8: what the driver does", words, least=5)
    page.eval(f"{T('learn-tape')}.scrollIntoView({{ block: 'center' }})")
    shot(page, "tape")


# A block beside the program, and a second start: one does not run, the other stops Run.
WRONG = {"blocks": {"blocks": [{"type": "mp_program", "x": 24, "y": 24}, {"type": "mp_program", "x": 24, "y": 400},
                               {"type": "mp_forever", "x": 400, "y": 200}]}}


def blocks(page):
    """What is wrong with the blocks, under them, and again when a language changes."""
    kept = {"tabs": [{"name": "main", "workspace": WRONG}], "active": "main"}
    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(kept))})")
    page.go(f"{BASE}/blocks")
    said = f"(({T('loose-blocks')}?.innerText ?? '') + ' ' + ({T('block-problems')}?.innerText ?? ''))"
    page.until(f"/“when the program starts”[^]*“repeat forever/.test({said}) || /“repeat forever[^]*“when the program starts”/.test({said})", timeout=60)
    page.until(f"/ไม่ได้ต่อ/.test({said})", timeout=20)
    thai("blocks: with English blocks, what is wrong is in Thai", texts(page, "loose-blocks") + texts(page, "block-problems"), least=2)
    shot(page, "blocks-english")
    page.click(T("block-words"))
    page.until(f"/“เมื่อโปรแกรมเริ่ม”/.test({said})", timeout=20)
    left = re.findall("[a-z]{3,}", page.eval(said))
    check("blocks: with Thai blocks, the blocks it names are Thai too", not left, left)
    shot(page, "blocks-thai")
    page.click(T("block-words"))
    page.until(f"/ไม่ได้ต่อ[^]*“when the program starts”/.test({said})", timeout=20)
    thai("blocks: and Thai with the English names once the blocks are English again", texts(page, "loose-blocks"))
    page.eval("localStorage.removeItem('matpilot.blocks.tabs.v2')")


def python(page):
    """A wrong line typed in a level's Python: said in Thai, whatever the blocks speak."""
    page.go(f"{BASE}/learn/moves-3")
    page.until(f"!!{T('learn-python')}", timeout=60)
    page.wait(1.5)
    page.eval(f"{T('learn-python')}.click()")
    page.until(f"!!{T('python-edit')}", timeout=30)
    page.eval(f"{T('python-edit')}.click()")
    page.until(f"!!{T('python-editor')}?.querySelector('.cm-content')", timeout=30)
    page.wait(1)
    lines = page.eval("[...document.querySelectorAll('[data-testid=python-editor] .cm-line')].map((l) => l.textContent)")
    where = next((n for n, line in enumerate(lines) if line.strip().startswith(("drive.", "drive_base.")) or "straight(" in line), None)
    if where is None:
        where = next((n for n, line in enumerate(lines) if line.strip() in ("pass", "...")), len(lines) - 1)
    line = f"document.querySelectorAll('[data-testid=python-editor] .cm-line')[{where}]"
    page.eval(f"{line}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(line)
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "End", "code": "End", "windowsVirtualKeyCode": 35})
    page.send("Input.insertText", {"text": "; jump(3)"})
    page.wait(1.5)
    problems = page.eval(f"{T('python-problems')}?.innerText ?? ''")
    thai("Python: with English blocks, what is wrong is said in Thai", problems)
    shot(page, "python-english")
    page.eval(f"{T('block-words')}.click()")
    page.wait(1.5)
    problems = page.eval(f"[...{T('python-problems')}.querySelectorAll('li')].map((el) => el.innerText.trim())")
    thai("Python: and in Thai once the blocks are Thai", problems)
    shot(page, "python-thai")
    page.eval("localStorage.removeItem('matpilot.blockWords.v1')")


def saved(page):
    """Another language makes a level's blocks say their words again: the program is the same, and
    is not saved again over what another tab may just have kept."""
    page.go(f"{BASE}/learn/moves-1")
    page.until(f"!!document.querySelector('.injectionDiv .blocklyDraggable') && !{T('learn-run')}.disabled", timeout=60)
    page.wait(1.5)
    page.eval("""(() => { window.__saves = 0; const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) { if (key.startsWith('matpilot.learn.progress')) window.__saves += 1; return set.call(this, key, value); }; })()""")
    words = "document.querySelector('.learn-workspace')?.textContent ?? ''"
    page.eval(f"{T('block-words')}.click()")
    page.until(f"/เมื่อโปรแกรมเริ่ม/.test({words})", timeout=20)
    page.eval(f"{T('block-words')}.click()")
    page.until(f"/when\\s+the\\s+program/.test({words})", timeout=20)
    page.wait(1)
    check("a level: its program is not saved again for a change of language", page.eval("window.__saves") == 0, page.eval("window.__saves"))
    page.eval(f"document.querySelector('.injectionDiv .blocklyDraggable') && {T('learn-run')}.click()")
    page.until("window.__saves > 0", timeout=60)
    check("a level: what is played is still saved", True)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9382"))
    profile = tempfile.mkdtemp(prefix="thai-sentences-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        size(page, 1366)
        for step in (model, example, run, path, tape, blocks, python, saved):
            try:
                step(page)
            except Exception as error:  # the other parts still tell something
                shot(page, f"{step.__name__}-stopped")
                check(f"{step.__name__}: went through", False, repr(error)[:300])
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [each for each in results if not each[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed; screenshots in {SHOTS}")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
