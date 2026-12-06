#!/usr/bin/env python3
"""End-to-end check of the Blocks page's Undo and Redo buttons at several widths, in headless
Chromium: nothing covers them, they cover none of Blockly's own buttons (re-centre, zoom, the bin),
they sit inside the workspace, and Undo takes back a change. Under 600 px the categories go along
the top, and once hid them (accessibility review 2026-12, fixed 2026-12-06).

Usage: blocks_history.py http://127.0.0.1:3399   (CHROME names the browser)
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
WIDTHS = [(360, 740), (390, 844), (600, 900), (768, 1024), (899, 900), (1280, 800)]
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
  // Every button's middle and corners (4 px in): the topmost element there is the button itself.
  const covered = [...group.querySelectorAll('button')].flatMap(button => {
    const b = box(button);
    return [[(b.l + b.r) / 2, (b.t + b.b) / 2], [b.l + 8, b.t + 22], [b.r - 8, b.t + 22]]
      .filter(([x, y]) => !document.elementFromPoint(x, y)?.closest('.history-button'))
      .map(([x, y]) => `${button.dataset.testid} at ${Math.round(x)},${Math.round(y)}`);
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
    for width, height in WIDTHS:
        page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 700})
        page.send("Emulation.setTouchEmulationEnabled", {"enabled": width < 1000})
        dp.open_blocks(page, BASE, python=False)
        page.until("!!document.querySelector('.history-buttons')")
        m = page.eval(MEASURE)
        where = f"{width} px"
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


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9364"))
    profile = tempfile.mkdtemp(prefix="history-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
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
        run(page)
        errors = page.errors()
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
