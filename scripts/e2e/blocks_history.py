#!/usr/bin/env python3
"""End-to-end check of the Blocks page's Undo and Redo buttons at several widths, in headless
Chromium: nothing covers them, they cover none of Blockly's own buttons (re-centre, zoom, the bin),
they sit inside the workspace, and Undo takes back a change. Under 600 px the categories go along
the top, and once hid them (accessibility review 2026-12, fixed 2026-12-06). From 900 px up the
workspace's scrollbar runs down its right edge beside them, 25 px wide on a touch screen, and
covered Redo's right side (fixed 2026-12-21): a tablet's widths are checked by touch. On a phone an open
Monitor leaves the blocks a few pixels: its title and buttons lay under the tabs, and Undo and Redo over
them; on a laptop Blockly's re-centre stood between the two (all fixed 2027-01-01).

Usage: blocks_history.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder for
the pictures)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-history-shots-")
# Width, height, and whether by touch: Blockly draws its scrollbars 25 px wide on a touch screen
# and 15 px otherwise, as it decides when it loads.
WIDTHS = [(360, 740, True), (390, 844, True), (600, 900, True), (768, 1024, True), (899, 900, True),
          (1024, 768, True), (1180, 820, True), (1280, 800, False), (1366, 768, False)]
# The block help's one-time tip on a touch screen (src/lib/blocks/help/sheet.ts): seen, so it does
# not lie over the buttons 1.5 s after the page opens, for as long as it shows.
SEEN_TIP = {"matpilot.blockHelp.touchHint.v1": "1"}
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


MEASURE = """(() => {
  const box = e => { const b = e.getBoundingClientRect(); return {l: b.left, t: b.top, r: b.right, b: b.bottom}; };
  const group = document.querySelector('.history-buttons');
  const ws = document.querySelector('[data-testid=blocks-workspace]');
  if (!group || !ws) return null;
  const g = box(group), w = box(ws);
  // Each round button's middle and eight points around it, 0.7 of the way out: the topmost
  // element at every one is the button itself.
  const covered = [...group.querySelectorAll('button')].flatMap(button => {
    const b = box(button), cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, r = (b.r - b.l) / 2 * 0.7;
    return [[cx, cy], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [cx + r * Math.cos(k * Math.PI / 4), cy + r * Math.sin(k * Math.PI / 4)])]
      .map(([x, y]) => [x, y, document.elementFromPoint(x, y)])
      .filter(([x, y, top]) => !top?.closest('.history-button'))
      .map(([x, y, top]) => `${button.dataset.testid} at ${Math.round(x)},${Math.round(y)} (${top?.getAttribute('class') || top?.tagName})`);
  });
  // Blockly's own buttons, by the pictures they are drawn with.
  const controls = [...document.querySelectorAll('.blocklyZoom image, .blocklyZoom > g, .blocklyTrash image')]
    .map(box).filter(c => c.r > c.l && c.b > c.t);
  const hit = controls.filter(c => c.l < g.r && c.r > g.l && c.t < g.b && c.b > g.t).length;
  const toolbox = document.querySelector('.blocklyToolbox, .blocklyToolboxDiv');
  const t = toolbox ? box(toolbox) : null;
  const overToolbox = t && t.l < g.r && t.r > g.l && t.t < g.b && t.b > g.t;
  return {covered, controls: controls.length, hit, inside: g.l >= w.l && g.r <= w.r && g.t >= w.t && g.b <= w.b,
          overToolbox: !!overToolbox, group: [g.l, g.t, g.r, g.b].map(Math.round)};
})()"""


def run(page):
    for width, height, touch in WIDTHS:
        page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
        page.send("Emulation.setTouchEmulationEnabled", {"enabled": touch})
        dp.open_blocks(page, BASE, python=False, keep=SEEN_TIP)
        page.until("!!document.querySelector('.history-buttons')")
        m = page.eval(MEASURE)
        where = f"{width} px{' by touch' if touch and width >= 900 else ''}"
        check(f"{where}: undo and redo are on the page", m is not None)
        if m is None:
            continue
        check(f"{where}: nothing covers them", not m["covered"], "; ".join(m["covered"]))
        check(f"{where}: they are inside the workspace", m["inside"], json.dumps(m))
        check(f"{where}: they are not over the categories", not m["overToolbox"], json.dumps(m))
        check(f"{where}: they cover none of Blockly's buttons", m["controls"] > 0 and m["hit"] == 0, json.dumps(m))

    # Undo takes back a change, pressed as a finger would on a phone.
    page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
    dp.open_blocks(page, BASE, python=False)
    count = "document.querySelectorAll('.blocks-workspace .blocklyBlockCanvas .blocklyDraggable').length"
    before = page.eval(count)
    # Take away the starter's last block: tap "print", then Delete, as on a keyboard.
    page.click("[...document.querySelectorAll('.blocks-workspace .blocklyText')].find(t => t.textContent.trim() === 'print')")
    for kind in ("keyDown", "keyUp"):
        page.send("Input.dispatchKeyEvent", {"type": kind, "key": "Delete", "code": "Delete", "windowsVirtualKeyCode": 46})
    page.until(f"!{dp.by_testid('undo')}.disabled", timeout=10)
    after = page.eval(count)
    page.click(dp.by_testid("undo"))
    page.until(f"{count} === {before}", timeout=10)
    check("390 px: Undo brings back a block taken away", after < before and page.eval(count) == before, f"{before} -> {after}")


# Every button and field of the Monitor, and its title, topmost at its own middle; and whether Undo or Redo
# is topmost anywhere on its circle outside the blocks' area.
MONITOR = """(() => {
  const drawer = document.querySelector('.studio-drawer');
  const parts = [...drawer.querySelectorAll('h2, h3, button, input, .monitor-output, [data-testid=monitor]')].filter((e) => e.getClientRects().length);
  const top = (x, y) => document.elementFromPoint(x, y);
  const under = parts.filter((e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); const seen = top(b.left + b.width / 2, b.top + b.height / 2); return !drawer.contains(seen); }).map((e) => (e.textContent || e.tagName).trim().slice(0, 20));
  scrollTo(0, 0);
  const area = document.querySelector('.blocks-area').getBoundingClientRect();
  const out = [...document.querySelectorAll('.history-button')].filter((e) => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2; return [b.top + 6, b.top + b.height / 2, b.bottom - 6].some((y) => (y < area.top || y > area.bottom) && top(x, y)?.closest('.history-button')); }).length;
  return { parts: parts.length, under, out, height: Math.round(area.height) }; })()"""


# How far each of Blockly's own buttons is to the right of Redo, or over or under both, in pixels: less than
# nothing where they meet. Each is a part of one picture, cut out by its clipPath: the picture's box is larger.
BESIDE = """(() => {
  const g = document.querySelector('.history-buttons').getBoundingClientRect();
  return [...document.querySelectorAll('.blocks-tab[data-active=true] :is(.blocklyZoom, .blocklyTrash) clipPath rect')].map((e) => {
    const m = e.closest('g').getScreenCTM(), n = (k) => e[k].baseVal.value;
    const l = m.e + m.a * n('x'), t = m.f + m.d * n('y'), r = l + m.a * n('width'), b = t + m.d * n('height');
    return Math.round(Math.max(l - g.right, g.left - r, t - g.bottom, g.top - b)); }); })()"""


def monitor_open(page):
    """The Monitor on a phone is over what has no room beside it, and Undo and Redo keep to the blocks."""
    for width, height in ((360, 640), (390, 844), (844, 390), (1024, 768), (1280, 720), (1366, 768)):
        page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 900})
        page.go(BASE + "/blocks")
        page.until("document.querySelector('[data-testid=blocks-workspace]')?.dataset.status === 'ready'", timeout=60)
        page.eval("document.querySelector('[data-testid=toggle-monitor]').click()")
        page.until("!!document.querySelector('.studio-drawer')", timeout=10)
        page.wait(0.5)
        page.shot().save(os.path.join(SHOTS, f"monitor-{width}x{height}.png"))
        seen = page.eval(MONITOR)
        check(f"{width} x {height}, the Monitor open: its title and buttons lie under nothing", seen["parts"] >= 5 and not seen["under"], seen)
        check(f"{width} x {height}, the Monitor open: Undo and Redo are not outside the blocks", seen["out"] == 0, seen)
        if width >= 900:
            beside = page.eval(BESIDE)
            check(f"{width} x {height}, the Monitor open: they are beside Blockly's buttons, not among them", len(beside) >= 4 and min(beside) >= 0, beside)
        page.eval("document.querySelector('[data-testid=toggle-monitor]').click()")
        page.until("!document.querySelector('.studio-drawer')", timeout=10)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9364"))
    profile = tempfile.mkdtemp(prefix="history-e2e-")
    os.makedirs(SHOTS, exist_ok=True)
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run(page)
        monitor_open(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
