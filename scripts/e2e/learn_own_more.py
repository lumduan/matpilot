#!/usr/bin/env python3
"""End-to-end check of ADR 0023 D14-D16 (a recording, blocks of your own, guides) on the built
site, in headless Chromium. A pretend Xbox controller (navigator.getGamepads) drives the
recorder. Usage: learn_own_more.py http://127.0.0.1:3399
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import learn_own_level as base  # noqa: E402
import learn_own_versions as two  # noqa: E402  (its helpers; its run() is not called)

BASE = sys.argv[1]
base.BASE = BASE
two.BASE = BASE
T = base.T
check = base.check
store = base.store
SHOTS = base.SHOTS
DOWNLOADS = base.DOWNLOADS
# A block of the child's own: "drive to the house".
OWN_NAME = "ขับไปบ้าน"

# A pad that shows up when first asked for, waits out the countdown, holds the left stick up for
# 2.3 s, then presses Menu (standard mapping: button 9), which ends the recording.
FAKE_PAD = """(() => {
  // Its drive starts when the test says so (window.__padGo), right after Record is pressed.
  let first = null;
  window.__padGo = () => { first = performance.now(); };
  const at = () => (first === null ? 0 : performance.now() - first);
  const pad = {
    id: 'Pretend Xbox controller', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    get axes() { const t = at(); return t > 3600 && t < 5900 ? [0, -1, 0, 0] : [0, 0, 0, 0]; },
    get buttons() {
      const t = at();
      return Array.from({ length: 17 }, (_, i) => {
        const on = i === 9 && t > 6800;
        return { pressed: on, touched: on, value: on ? 1 : 0 };
      });
    },
  };
  navigator.getGamepads = () => [pad, null, null, null];
})();"""


def make_level(page):
    page.go(f"{BASE}/docs")
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-make')} && !{T('learn-own-make')}.disabled")
    page.click(T("learn-own-make"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    page.wait(0.6)
    return page.eval("new URLSearchParams(location.search).get('level')")


def run(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")

    # --- D16: a guide -------------------------------------------------------------------------
    guide = make_level(page)
    page.click(T("maker-tab-words"))
    page.click(T("maker-kind-guide"))
    page.wait(0.5)
    check("a guide shows its steps in place of the mat", page.eval(f"!!{T('maker-steps')} && {T('maker-mat')}.closest('[hidden]') !== null"))
    check("a guide has only the Words tab", page.eval(f"!{T('maker-tab-mat')} && !!{T('maker-tab-words')}"))
    page.click(T("maker-add-step"))
    page.click(T("maker-add-step"))
    page.set_value("maker-step-text-0", "Charge the hub.", kind="HTMLTextAreaElement")
    page.set_value("maker-step-text-1", "Build the robot.", kind="HTMLTextAreaElement")
    page.eval(f"""(() => {{ const s = {T('maker-step-link-1')};
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '/docs/robots');
        s.dispatchEvent(new Event('change', {{ bubbles: true }})); }})()""")
    page.wait(0.6)
    level = two.level_of(page, guide)
    check("the guide keeps its steps and link", level["kind"] == "guide" and level["steps"] == [
        {"text": "Charge the hub.", "link": None}, {"text": "Build the robot.", "link": "/docs/robots"}], json.dumps(level["steps"]))
    check("a guide needs no proof", page.eval(f"{T('maker-proof')}.textContent.includes('needs no proof')") and page.eval(f"!{T('maker-try')}.disabled"))
    page.shot().save(os.path.join(SHOTS, "g-1-maker.png"))
    page.click(T("maker-try"))
    page.until(f"!!{T('learn-steps')}", timeout=30)
    link = page.eval(f"[...{T('learn-steps')}.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.textContent, a.target])")
    check("its link goes to MatPilot's page, in the same tab", link == [["/docs/robots", "Docs: Robots", ""]], json.dumps(link))
    page.click(T("learn-step-0"))
    page.click(T("learn-step-1"))
    page.wait(0.6)
    check("ticking every step passes it", page.eval(f"{T('learn-result')}?.dataset.result") == "pass")
    page.go(f"{BASE}/docs")
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-' + guide)}")
    card = page.eval(f"{T('learn-own-' + guide)}.textContent")
    check("its card says so, and not 'not solved yet'", "with the real robot" in card and "not solved yet" not in card, card)

    # --- D15: blocks of your own ----------------------------------------------------------------
    own = make_level(page)
    page.click(T("maker-add-zone"))
    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.click(T("maker-tab-blocks"))
    page.click(T("maker-block-functions"))
    page.wait(0.3)
    check("blocks of your own ask for a name", page.eval(f"{T('maker-problems')}?.textContent.includes('Name a block of your own')"))
    page.set_value("maker-function-name", "  ")
    page.wait(0.2)
    check("a name with nothing to read is refused", page.eval(f"{T('maker-function-add')}.disabled"))
    # A name in any language (docs/adr/0046-names-in-any-language.md).
    page.set_value("maker-function-name", OWN_NAME)
    page.click(T("maker-function-add"))
    page.wait(0.5)
    level = two.level_of(page, own)
    check("a name in Thai is kept", level["functions"] == [OWN_NAME], json.dumps(level.get("functions")))
    zone = level["scene"]["zones"][0]
    drive = zone["xMm"] + zone["widthMm"] / 2 - level["start"]["xMm"]
    move = two.program_of(drive)["blocks"]["blocks"][0]["next"]["block"]
    program = {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
            "type": "mp_func_call", "fields": {"FUNC": "define-go"}, "extraState": {"name": OWN_NAME, "inputs": []}}}},
        {"type": "mp_func_define", "id": "define-go", "x": 40, "y": 200, "fields": {"NAME": OWN_NAME}, "inputs": {"DO": {"block": move}}}]}}
    two.set_progress(page, own, program)
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    toolbox = page.eval("[...document.querySelectorAll('.blocklyFlyout .blocklyText, .blocklyFlyout text')].map(t => t.textContent).join(' ')")
    on_blocks = page.eval("[...document.querySelectorAll('.blocklyBlockCanvas .blocklyInputField')].map(e => e.textContent).join(' ')")
    result = two.run_level(page)
    page.wait(1.2)
    check("a program with a block of your own passes and proves it, its define and the block in it counted",
          result == "pass" and page.eval(f"{T('learn-try-proof')}.textContent.includes('Solved in 3 blocks')"),
          page.eval(f"{T('learn-try-note')}.textContent"))
    page.click(T("learn-use-as-start"))
    page.wait(0.5)
    level = two.level_of(page, own)
    check("the block has its name on the level's page", OWN_NAME in toolbox or OWN_NAME in on_blocks, [toolbox[:200], on_blocks[:200]])
    check("kept as the starting program, it stays a Build it level", level["kind"] == "build" and level["program"] is not None)
    page.shot().save(os.path.join(SHOTS, "f-1-tried.png"))

    # --- D14: a recording ---------------------------------------------------------------------
    driven = make_level(page)
    page.click(T("maker-add-zone"))
    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.click(T("maker-tab-blocks"))
    page.click(T("maker-block-move"))
    page.click(T("maker-block-turn"))
    page.click(T("maker-block-forever"))
    page.click(T("maker-block-controller-drive"))
    page.wait(0.5)
    check("the controller blocks say a recording is needed",
          page.eval(f"!!{T('maker-controller-note')} && {T('maker-to-play')}?.textContent.includes('needs a recording')"))
    check("a level without its recording can still be tried", page.eval(f"!{T('maker-try')}.disabled"))
    forever = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
        "type": "mp_forever", "inputs": {"DO": {"block": {"type": "mp_ctrl_drive", "fields": {"STYLE": "ONE_STICK"}}}}}}}]}}
    two.set_progress(page, driven, forever)
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    # Try it opens its page without a new document: the pretend controller goes in now.
    page.eval(FAKE_PAD)
    check("Try it offers to record a drive", page.eval(f"!!{T('learn-record-start')}"))
    print("pads:", page.eval("JSON.stringify([...navigator.getGamepads()].map(p => p && [p.id, p.connected, p.axes]))"))
    page.click(T("learn-record-start"))
    page.eval("window.__padGo()")
    for k in range(40):
        page.wait(0.5)
        status = page.eval(f"{T('learn-record-status')}?.textContent")
        if k % 4 == 0:
            print("  record status:", status)
        if page.eval(f"!!{T('learn-record-forget')}"):
            break
    page.wait(0.5)
    check("the pretend controller's drive is recorded", page.eval(f"!!{T('learn-use-recording')}"))
    result = two.run_level(page)
    page.wait(1.2)
    check("the program driven by it passes", result == "pass", page.eval(f"{T('learn-result')}.textContent"))
    check("before it is the level's, the pass proves nothing",
          "no recording yet" in page.eval(f"{T('learn-try-note')}.textContent") and not two.level_of(page, driven).get("provedFor"),
          page.eval(f"{T('learn-try-note')}.textContent"))
    page.click(T("learn-use-recording"))
    page.wait(0.8)
    level = two.level_of(page, driven)
    check("kept for the level, the pass with it proves the level",
          level.get("controller") and level.get("provedFor") and "proves the level" in page.eval(f"{T('learn-try-note')}.textContent"),
          page.eval(f"{T('learn-try-note')}.textContent"))
    page.shot().save(os.path.join(SHOTS, "c-1-recorded.png"))
    # Save it, and load it into an empty browser: the proof is run again with the recording.
    page.click(T("learn-map-link"))
    page.until(f"!!{T('maker-save')}")
    page.wait(0.4)
    page.click(T("maker-save"))
    page.until(f"!!{T('file-save-dialog')}")
    page.click(T("file-save-computer"))
    page.wait(1.5)
    path = os.path.join(DOWNLOADS, "My level.matpilot-level.json")
    with open(path) as f:
        saved = json.load(f)
    check("its file is version 3, with the recording", saved["version"] == 3 and len(saved["level"]["controller"]) >= 3)
    page.go(f"{BASE}/learn")
    page.eval("localStorage.removeItem('matpilot.learn.own.v1')")
    note = two.load_file(page, path)
    check("loaded, its proof is run again with its recording, and holds", "run here and passed" in note, note)
    # Make your own version of a course controller level: its recording comes along.
    page.go(f"{BASE}/learn/controller-4")
    page.until(f"!!{T('learn-remix')} && !{T('learn-remix')}.disabled")
    page.click(T("learn-remix"))
    page.until(f"!!{T('maker-mat')}")
    page.wait(0.6)
    copy = page.eval("new URLSearchParams(location.search).get('level')")
    check("a course controller level made your own keeps its recording", bool(two.level_of(page, copy).get("controller")))
    page.go(f"{BASE}/learn/build-1")
    page.until(f"!!{T('learn-remix')}")
    check("a course guide can be made your own too", page.eval(f"!!{T('learn-remix')}"))


if __name__ == "__main__":
    base.run = run
    base.main()
