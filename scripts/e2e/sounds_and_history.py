#!/usr/bin/env python3
"""End-to-end check of the sounds (src/lib/sound/), a Learn level's Undo and Redo, its Success or
Try again sign, and the box a number is typed into on a block, in headless Chromium.

The page's Web Audio is counted, not heard: every oscillator and noise source the page makes is
tallied, so a sound "played" when the tally grows. It checks that:
- typing a number on a block clicks, and the block sounds switch off from the top bar;
- the typed number is dark on white, with a pale yellow selection, in both colour schemes;
- Run beeps, the motors whine while the run plays, the run's end has its sign and its sound, and
  Motor sound mutes the motors on Watch again;
- a Learn level's Undo and Redo are on the page at several widths, clear of Blockly's buttons, and
  take a change back and put it back.

Usage: sounds_and_history.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
LEVEL = "moves-2"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


# Counts what the page asks of Web Audio, before any of its own scripts run.
COUNT_AUDIO = """(() => {
  const log = window.__audio = { contexts: 0, oscillators: 0, noises: 0 };
  const Original = window.AudioContext;
  if (!Original) return;
  const oscillator = BaseAudioContext.prototype.createOscillator;
  const buffer = BaseAudioContext.prototype.createBufferSource;
  BaseAudioContext.prototype.createOscillator = function () { log.oscillators++; return oscillator.call(this); };
  BaseAudioContext.prototype.createBufferSource = function () { log.noises++; return buffer.call(this); };
  window.AudioContext = class extends Original { constructor(...args) { super(...args); log.contexts++; } };
})()"""

AUDIO = "JSON.parse(JSON.stringify(window.__audio || {}))"
# A number on a block of the program (the main workspace's svg), never in the toolbox's flyout.
NUMBER = "[...document.querySelectorAll('{ws} svg.blocklySvg .blocklyBlockCanvas .blocklyEditableField')].find(t => /\\d/.test(t.textContent.trim()))"
PROGRAM_BLOCKS = "document.querySelectorAll('[data-testid=learn-workspace] svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable').length"


def press_somewhere(page):
    """A first key press on the page (Shift, which does nothing): browsers let a page make sound
    only after one."""
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Shift", "code": "ShiftLeft", "windowsVirtualKeyCode": 16})
    page.wait(0.2)


def tap(page, selector_js):
    """Scrolls an element into the middle of the window, then clicks it (on a phone the Learn
    page's blocks are below the fold)."""
    page.eval(f"(() => {{ const e = {selector_js}; if (e) e.scrollIntoView({{block: 'center'}}); }})()")
    page.wait(0.2)
    page.click(selector_js)


def type_number(page, workspace, text):
    tap(page, NUMBER.format(ws=workspace))
    page.until("!!document.querySelector('.blocklyHtmlInput')")
    page.send("Input.insertText", {"text": text})
    page.wait(0.3)


def close_input(page):
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13})
    page.wait(0.4)


def heard_by(page, kind, before, seconds):
    """Waits up to `seconds` for the page to make a sound of `kind`: a first page load is slow."""
    try:
        page.until(f"(window.__audio || {{}}).{kind} > {before.get(kind, 0)}", seconds)
    except TimeoutError:
        pass


def blocks_page(page):
    for scheme in ("light", "dark"):
        page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
        dp.open_blocks(page, BASE, python=False)
        press_somewhere(page)
        before = page.eval(AUDIO)
        type_number(page, "[data-testid=blocks-workspace]", "7")
        look = page.eval("""(() => { const i = document.querySelector('.blocklyHtmlInput'); i.select();
          const s = getComputedStyle(i), sel = getComputedStyle(i, '::selection');
          return {color: s.color, background: s.backgroundColor, selColor: sel.color, selBackground: sel.backgroundColor}; })()""")
        check(f"{scheme}: the typed number is dark on white",
              look["color"] == "rgb(17, 20, 24)" and look["background"] == "rgb(255, 255, 255)", json.dumps(look))
        check(f"{scheme}: its selection is pale yellow under dark text",
              look["selBackground"] == "rgb(255, 216, 77)" and look["selColor"] == "rgb(17, 20, 24)", json.dumps(look))
        heard_by(page, "noises", before, 3)
        after = page.eval(AUDIO)
        check(f"{scheme}: typing a number clicks", after.get("noises", 0) > before.get("noises", 0), f"{before} → {after}")
        close_input(page)

    # The top bar's loudspeaker switches the block sounds off; typing is then silent.
    tap(page, dp.by_testid("sound-button"))
    page.until("document.querySelector('[data-testid=sound-menu]').open")
    tap(page, dp.by_testid("sound-effects"))
    check("the Sounds menu switches the block sounds off",
          page.eval("!document.querySelector('[data-testid=sound-effects]').checked"))
    tap(page, "document.querySelector('[data-testid=blocks-workspace]')")
    before = page.eval(AUDIO)
    type_number(page, "[data-testid=blocks-workspace]", "5")
    close_input(page)
    after = page.eval(AUDIO)
    check("with block sounds off, typing is silent", after == before, f"{before} → {after}")
    page.eval("localStorage.clear()")


def open_level(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
    page.go(f"{BASE}/learn/{LEVEL}")
    page.until("!!document.querySelector('[data-testid=learn-workspace] .blocklyBlockCanvas .blocklyDraggable')", 60)
    page.until("!!document.querySelector('.learn-history')")
    page.wait(1)


MEASURE = """(() => {
  const box = e => { const b = e.getBoundingClientRect(); return {l: b.left, t: b.top, r: b.right, b: b.bottom}; };
  const group = document.querySelector('.learn-history');
  const ws = document.querySelector('[data-testid=learn-workspace]');
  if (!group || !ws) return null;
  group.scrollIntoView({block: 'center'});
  const g = box(group), w = box(ws);
  const covered = [...group.querySelectorAll('button')].flatMap(button => {
    const b = box(button);
    return [[(b.l + b.r) / 2, (b.t + b.b) / 2]]
      .filter(([x, y]) => !document.elementFromPoint(x, y)?.closest('.history-button'))
      .map(([x, y]) => `${button.dataset.testid} at ${Math.round(x)},${Math.round(y)}`);
  });
  // Blockly's zoom buttons and bin, as much of each as shows: each is drawn from a sprite sheet
  // cut by a clip path, so the picture's own box is far bigger than the button.
  const controls = [...ws.querySelectorAll('.blocklyZoom image[clip-path], .blocklyTrash image[clip-path]')].flatMap(image => {
    const id = /url\\(["']?#([^"')]+)/.exec(image.getAttribute('clip-path'))?.[1];
    const clip = id && document.getElementById(id);
    const matrix = image.getScreenCTM();
    if (!clip || !matrix) return [];
    return [...clip.querySelectorAll('rect')].map(rect => {
      const x = +rect.getAttribute('x') || 0, y = +rect.getAttribute('y') || 0;
      const a = new DOMPoint(x, y).matrixTransform(matrix);
      const b = new DOMPoint(x + +rect.getAttribute('width'), y + +rect.getAttribute('height')).matrixTransform(matrix);
      return {l: Math.min(a.x, b.x), t: Math.min(a.y, b.y), r: Math.max(a.x, b.x), b: Math.max(a.y, b.y)};
    });
  }).filter(c => c.r > c.l && c.b > c.t);
  const hit = controls.filter(c => c.l < g.r && c.r > g.l && c.t < g.b && c.b > g.t).length;
  // The level's own blocks at the side (Blockly's flyout): the buttons must leave them free.
  const offered = [...ws.querySelectorAll('svg.blocklyFlyout .blocklyDraggable')].map(box)
    .filter(c => c.l < g.r && c.r > g.l && c.t < g.b && c.b > g.t).length;
  const python = document.querySelector('[data-testid=learn-python-view]');
  const p = python ? box(python) : null;
  const overPython = !!p && p.l < g.r && p.r > g.l && p.t < g.b && p.b > g.t;
  return {covered, controls: controls.length, hit, overPython, offered,
          inside: g.l >= w.l && g.r <= w.r && g.t >= w.t && g.b <= w.b, group: [g.l, g.t, g.r, g.b].map(Math.round)};
})()"""


def learn_history(page):
    global LEVEL
    # A level with short blocks to offer, and one with long ones (unit 17's navigator).
    for level, width, height, python in [(level, w, h, p) for level in ("moves-2", "where-5")
                                         for w, h in [(390, 844), (768, 1024), (1280, 800)]
                                         for p in (False, True)]:
        LEVEL = level
        open_level(page, width, height)
        if python:
            tap(page, dp.by_testid("learn-python"))
            page.until("!!document.querySelector('[data-testid=learn-python-view]')")
            page.wait(0.5)
        where = f"{level}, {width} px{' with the Python open' if python else ''}"
        m = page.eval(MEASURE)
        check(f"{where}: Undo and Redo are on the page", m is not None)
        if m is None:
            continue
        check(f"{where}: nothing covers them", not m["covered"], "; ".join(m["covered"]))
        check(f"{where}: they are inside the blocks", m["inside"], json.dumps(m))
        check(f"{where}: they cover none of Blockly's buttons", m["controls"] > 0 and m["hit"] == 0, json.dumps(m))
        check(f"{where}: they are not over the Python", not m["overPython"], json.dumps(m))
        check(f"{where}: they leave the level's own blocks free", m["offered"] == 0, json.dumps(m))

    LEVEL = "moves-2"

    open_level(page, 1280, 800)
    press_somewhere(page)
    state = "[...document.querySelectorAll('.learn-history button')].map(b => b.disabled)"
    check("before a change, Undo and Redo have nothing to do", page.eval(state) == [True, True], json.dumps(page.eval(state)))
    # Drag the level's "move" block from its blocks into the program, under its first block.
    hat = page.rect("[...document.querySelectorAll('[data-testid=learn-workspace] svg.blocklySvg .blocklyText')].find(t => t.textContent.includes('when'))")
    move = page.rect("[...document.querySelectorAll('[data-testid=learn-workspace] svg.blocklyFlyout .blocklyText')].find(t => t.textContent.trim() === 'move')")
    blocks = page.eval(PROGRAM_BLOCKS)
    before = page.eval(AUDIO)
    dp.drag(page, [move[0] + 4, move[1] + move[3] / 2], [hat[0] + 4, hat[1] + hat[3] / 2 + 34], steps=12)
    page.wait(0.6)
    after = page.eval(AUDIO)
    check("a block dragged into the program joins it", page.eval(PROGRAM_BLOCKS) > blocks, f"{blocks} → {page.eval(PROGRAM_BLOCKS)}")
    check("it clicks as it snaps in", after.get("noises", 0) > before.get("noises", 0), f"{before} → {after}")
    check("after it, Undo can take it back", page.eval(state) == [False, True], json.dumps(page.eval(state)))
    joined = page.eval(PROGRAM_BLOCKS)
    tap(page, dp.by_testid("undo"))
    page.wait(0.4)
    check("Undo takes the block out again", page.eval(PROGRAM_BLOCKS) == blocks, f"{blocks}, then {joined}, then {page.eval(PROGRAM_BLOCKS)}")
    check("then Redo can put it back", page.eval(state) == [True, False], json.dumps(page.eval(state)))
    quiet = page.eval(AUDIO)
    tap(page, dp.by_testid("redo"))
    page.wait(0.4)
    check("Redo puts the block back", page.eval(PROGRAM_BLOCKS) == joined)
    check("Undo and Redo make no block sounds", page.eval(AUDIO) == quiet, f"{quiet} → {page.eval(AUDIO)}")


def learn_run(page):
    page.eval("localStorage.clear()")
    open_level(page, 1280, 800)
    press_somewhere(page)
    before = page.eval(AUDIO)
    tap(page, dp.by_testid("learn-run"))
    page.until("!!document.querySelector('[data-testid=learn-banner]')", 90)
    page.wait(0.5)
    ended = page.eval(AUDIO)
    # Run's two notes (two oscillators each), the two wheels' motors (a whine and a hum each,
    # and a rattle of noise each) and the verdict's two or more notes.
    check("Run beeps, the motors whine as the run plays, and the end has its sound",
          ended["oscillators"] - before["oscillators"] >= 10 and ended["noises"] - before["noises"] >= 2,
          f"{before} → {ended}")
    banner = page.eval("""(() => { const b = document.querySelector('[data-testid=learn-banner]');
      const r = document.querySelector('[data-testid=learn-result]');
      return {result: b.dataset.result, words: b.innerText, matches: r && r.dataset.result === b.dataset.result,
              background: getComputedStyle(b).backgroundColor, inView: !!b.closest('[data-testid=mat-3d]')}; })()""")
    expected = "rgb(21, 128, 61)" if banner["result"] == "pass" else "rgb(194, 65, 12)"
    check("the sign over the robot agrees with the result beside the story", banner["matches"], json.dumps(banner))
    check("it says Success or Try again, in green or orange",
          banner["background"] == expected and ("Success" in banner["words"] or "Try again" in banner["words"]), json.dumps(banner))
    check("it has a hint under it", len(banner["words"].split("\n")) >= 2, json.dumps(banner))
    tap(page, dp.by_testid("learn-banner-close"))
    check("× closes it", page.eval("!document.querySelector('[data-testid=learn-banner]')"))

    # Watch again, with the motors heard: two motors' sounds start again, and no verdict sound.
    tap(page, dp.by_text("button", "Watch again"))
    page.until("!!document.querySelector('[data-testid=learn-banner]')", 90)
    again = page.eval(AUDIO)
    check("Watch again whines again, without the verdict's sound again",
          again["oscillators"] - ended["oscillators"] == 4, f"{ended} → {again}")

    tap(page, dp.by_testid("motor-sound"))
    check("Motor sound mutes the motors", page.eval("document.querySelector('[data-testid=motor-sound]').getAttribute('aria-pressed') === 'false'"))
    tap(page, dp.by_text("button", "Watch again"))
    page.until("!!document.querySelector('[data-testid=learn-banner]')", 90)
    muted = page.eval(AUDIO)
    check("muted, Watch again is silent", muted == again, f"{again} → {muted}")
    tap(page, dp.by_testid("sound-button"))
    check("the top bar's menu shows the motors off too",
          page.eval("!document.querySelector('[data-testid=sound-motors]').checked"))
    page.eval("localStorage.clear()")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9367"))
    profile = tempfile.mkdtemp(prefix="matpilot-sounds-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
                break
            except OSError:
                time.sleep(0.1)
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": COUNT_AUDIO})
        blocks_page(page)
        # Reduced motion: headless Chromium draws the 3D view at 1 to 3 frames a second, so the
        # sign's 0.28 s pop-in could still be growing when its × is pressed.
        page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"},
                                                              {"name": "prefers-reduced-motion", "value": "reduce"}]})
        learn_history(page)
        learn_run(page)
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
