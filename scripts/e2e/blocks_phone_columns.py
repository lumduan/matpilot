"""The blocks a category opens on a phone (Blocks page), on a built site: the categories are above the
program there. Every category that has blocks begins with one at the left edge, whole unless it is
wider than the window, before any scrolling; nothing lies over anything else; Advanced opens in the
row of the others; and a block dragged down from the second row is added to the program.

    python3 scripts/docs-pictures/serve.py out 3399 &
    uv run --with playwright python scripts/e2e/blocks_phone_columns.py http://127.0.0.1:3399

Prints PASS/FAIL lines and exits 1 when any fail. Pictures in $E2E_SHOTS.
"""
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="blocks-phone-shots-")
ROWS = "[...document.querySelectorAll('.blocklyToolboxCategory')].filter((e) => e.getBoundingClientRect().width > 0)"
results = []

# What the open category shows: its blocks and hints as rectangles in the window.
OPEN = """(() => {
  const flyout = [...document.querySelectorAll('.blocklyToolboxFlyout, .blocklyFlyout')].find((each) =>
    getComputedStyle(each).display !== 'none' && each.getBoundingClientRect().width > 0);
  if (!flyout) return null;
  const box = (each) => { const r = each.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  return {
    flyout: box(flyout),
    blocks: [...flyout.querySelectorAll('.blocklyBlockCanvas > .blocklyDraggable')].map((each) =>
      box(each.querySelector(':scope > .blocklyPath'))),
    // A hint's words: 18 px of the taller box Blockly keeps for them (their line at this size).
    hints: [...flyout.querySelectorAll('.blocklyFlyoutLabel')].map(box).map(([l, t, r]) => [l, t, r, t + 18]),
  };
})()"""


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def apart(a, b):
    """Whether two rectangles do not lie over each other (a pixel's rounding is let be)."""
    return a[2] <= b[0] + 1 or b[2] <= a[0] + 1 or a[3] <= b[1] + 1 or b[3] <= a[1] + 1


def the_categories(page, width, height, language):
    tag = f"{width}x{height} {language}"
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": True})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    if language == "th":
        page.eval("localStorage.setItem('matpilot.blockWords.v1', 'translated')")
    page.go(f"{BASE}/blocks")
    page.until(f"{ROWS}.length > 10", timeout=60)
    page.wait(0.5)
    empty, over, tall, seen = [], [], [], 0
    at = 0
    while at < page.eval(f"{ROWS}.length"):
        name = page.eval(f"{ROWS}[{at}].textContent")
        page.eval(f"{ROWS}[{at}].scrollIntoView({{ inline: 'center', block: 'nearest' }})")
        page.wait(0.15)
        page.click(f"{ROWS}[{at}]")
        page.wait(0.4)
        shown = page.eval(OPEN)
        at += 1
        if not shown or not shown["blocks"]:
            continue
        seen += 1
        blocks, parts = shown["blocks"], shown["blocks"] + shown["hints"]
        first = blocks[0]
        if first[0] > 40 or (first[2] - first[0] < width - 40 and first[2] > width):
            empty.append((name, first))
        over += [name for i, a in enumerate(parts) for b in parts[i + 1:] if not apart(a, b)]
        if any(p[3] > shown["flyout"][3] for p in parts):
            tall.append((name, shown["flyout"]))
        if seen in (1, 2, 6):
            page.shot().save(os.path.join(SHOTS, f"{tag.replace(' ', '-')}-{seen}.png"))
    check(f"{tag}: the categories were opened", seen > 12, seen)
    check(f"{tag}: each begins with a block at the left edge", not empty, empty)
    check(f"{tag}: nothing lies over anything else", not over, sorted(set(over)))
    check(f"{tag}: no block is cut at the bottom of its category", not tall, tall)
    toolbox = page.eval("document.querySelector('.blocklyToolbox').getBoundingClientRect().height")
    check(f"{tag}: with Advanced open the categories are still one row", toolbox < 70, toolbox)


def a_drag(page):
    """The second block of the first column, dragged down into the program, past the ones under it."""
    page.eval(f"{ROWS}[1].scrollIntoView({{ inline: 'center' }})")
    page.wait(0.2)
    count = "document.querySelectorAll('.blocks-tab > .injectionDiv > .blocklySvg > g.blocklyWorkspace > .blocklyBlockCanvas .blocklyDraggable').length"
    for _ in range(2):
        shown = page.eval(OPEN)
        if shown:
            break
        page.click(f"{ROWS}[2]")
        page.wait(0.5)
    before = page.eval(count)
    block = shown["blocks"][1]
    x, y = block[0] + 12, (block[1] + block[3]) / 2
    mouse = lambda kind, at_x, at_y: page.send("Input.dispatchMouseEvent", {  # noqa: E731
        "type": kind, "x": at_x, "y": at_y, "button": "left", "buttons": 1, "clickCount": 1})
    mouse("mousePressed", x, y)
    for step in range(1, 13):
        mouse("mouseMoved", x + step, y + step * (shown["flyout"][3] + 90 - y) / 12)
        page.wait(0.02)
    mouse("mouseReleased", x + 12, shown["flyout"][3] + 90)
    page.wait(0.5)
    check("a block from the second row is dragged into the program", page.eval(count) > before, (before, page.eval(count)))
    page.shot().save(os.path.join(SHOTS, "dragged.png"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="blocks-phone-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        the_categories(page, 360, 640, "th")
        the_categories(page, 390, 844, "en")
        a_drag(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
