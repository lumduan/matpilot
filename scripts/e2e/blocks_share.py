#!/usr/bin/env python3
"""End-to-end check of Share (ADR 0042; src/lib/share/, src/components/blocks/ShareDialog.tsx), on
the built site, in headless Chromium. A teacher's browser makes the link, and a second browser with
a profile of its own opens it.

- Share is beside Save, off with its reason while there is only the first block; its dialog shows
  the QR code as big as the window allows, without scrolling, and Copy link puts exactly the link on
  the clipboard and says so; where the browser refuses, the link is selected and the page says so;
- the code's picture reads as the link (with the browser's BarcodeDetector or OpenCV, where there is
  one; otherwise it says that it was not read);
- the link in a fresh browser opens the same blocks, name and robot by itself, with Undo; the
  program is gone from the address, so a reload opens nothing again; nothing runs;
- over a child's own program it asks first: Dismiss keeps the child's, Open it opens the link's and
  Undo brings the child's back, and Start over while it asks opens nothing by itself; a link pasted
  into the address of the open page asks too;
- a link that was cut, one from a newer MatPilot, one that unpacks into something huge and one with
  a block that is no block of a program are refused in words, and the child's program stays;
- a program too big for a code still has its link; one too big for a link offers Save;
- with the keyboard: Enter opens it, Escape closes it, and the focus goes back to Share;
- the Docs' part on sharing, in both languages;
- in Thai and English, at 390 px and 1280 px, light and dark: nothing scrolls sideways, and what
  there is to press is 44 px high;
- with the internet gone it still makes the link and the code;
- no page errors, no request to another origin, and no request that carries the program.

Usage: blocks_share.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-share-")
T = dp.by_testid
LOCALE = "matpilot.locale.v1"
TABS = "matpilot.blocks.tabs.v2"
META = "matpilot.blocks.program.v1"
ROBOT = {
    "id": "r-share-test", "name": "Robot 1", "notes": "the left wheel is loose",
    "body": {"widthMm": 160, "lengthMm": 200, "heightMm": 120, "axleFromBackMm": 70},
    "wheels": {"diameterMm": 56, "widthMm": 14, "trackMm": 112},
    "drive": {"left": "B", "right": "A", "mirrored": "left", "motor": "spike-large"},
    "motors": [{"port": "E", "name": "claw"}],
    "sensors": [{"type": "color", "port": "D", "xMm": 24, "yMm": 16, "facing": "down"}],
    "speed": {"mode": "auto"}, "massG": None, "drift": {"perMetreMm": None, "per90Deg": None},
}
WS_BLOCKS = "document.querySelectorAll('.blocklyWorkspace .blocklyDraggable').length"
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn",
            "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


def program(*blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    first = {"type": "mp_program", "x": 40, "y": 40, **({"next": {"block": chained}} if chained else {})}
    return {"tabs": [{"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [first]}}}],
            "active": "main"}


SQUARE = program({"type": "controls_repeat_ext", "inputs": {"TIMES": num(4), "DO": {"block": {
    **move(300), "next": {"block": turn(90)}}}}}, {"type": "mp_sound_beep"})
MINE = program(move(777))


def plain(value):
    """A program without what says nothing about it: ids, places and fixed blocks."""
    if isinstance(value, list):
        return [plain(each) for each in value]
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items() if k not in ("id", "x", "y", "deletable")}
    return value


def kept(page, key):
    return json.loads(page.eval(f"localStorage.getItem({json.dumps(key)})") or "null")


def blocks_of(page):
    return plain(kept(page, TABS)["tabs"])


def text(page, testid):
    return page.eval(f"{T(testid)}?.innerText ?? ''")


def size(page, width, height, dark=False):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce"}]})


def ready(page):
    page.until(f"{dp.WS}?.dataset.status === 'ready'", timeout=90)
    page.wait(1)


def blocks_page(page, saved=None, name="Square dance", robot=None, locale="en", address="/blocks"):
    """The Blocks page with only this kept in the browser, opened at `address`."""
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    if saved:
        page.eval(f"localStorage.setItem({json.dumps(TABS)}, {json.dumps(json.dumps(saved))})")
        meta = {"name": name, "github": None, "robot": robot}
        page.eval(f"localStorage.setItem({json.dumps(META)}, {json.dumps(json.dumps(meta))})")
    page.go(address if address.startswith("http") else f"{BASE}{address}")
    ready(page)


def open_dialog(page):
    page.click(T("share"))
    page.until(f"!!{T('share-dialog')} && (!!{T('share-refused')} || !{T('share-copy')}.disabled)", timeout=30)
    page.wait(0.3)


def key(page, name, code):
    extra = {"text": "\r"} if name == "Enter" else {}
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": name, "code": name, "windowsVirtualKeyCode": code, **extra})
    page.send("Input.dispatchKeyEvent", {"type": "keyUp", "key": name, "code": name, "windowsVirtualKeyCode": code})


def close_dialog(page):
    key(page, "Escape", 27)
    page.until(f"!{T('share-dialog')}", timeout=10)


def link_of(page):
    return page.eval(f"{T('share-link')}.value")


def shot(page, name):
    picture = page.shot()
    picture.save(os.path.join(SHOTS, f"{name}.png"))
    return picture


def read_code(page, name):
    """What the code on the page says, read from its picture; None where nothing here can read one."""
    picture = page.shot(clip=page.rect(T("share-qr")))
    path = os.path.join(SHOTS, f"{name}.png")
    picture.save(path)
    if page.eval("'BarcodeDetector' in window"):
        found = page.eval(f"""(async () => {{
          const svg = new XMLSerializer().serializeToString({T('share-qr')});
          const image = new Image(1200, 1200);
          image.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
          await image.decode();
          const canvas = new OffscreenCanvas(1200, 1200);
          canvas.getContext('2d').drawImage(image, 0, 0, 1200, 1200);
          const codes = await new BarcodeDetector({{ formats: ['qr_code'] }}).detect(canvas);
          return codes[0]?.rawValue ?? '';
        }})()""")
        return found
    try:
        import cv2
    except ImportError:
        return None
    return cv2.QRCodeDetector().detectAndDecode(cv2.imread(path))[0]


def pack(page, value):
    """A link's part for any program file, packed as MatPilot packs one (without its words table)."""
    return page.eval(f"""(async () => {{
      const stream = new Blob([{json.dumps(value)}]).stream().pipeThrough(new CompressionStream('deflate'));
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return '1.' + btoa(binary).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '') + '.z';
    }})()""")


def teacher_shares(page):
    size(page, 1280, 720)
    blocks_page(page, program())
    check("with only the first block, Share is there but off, and says why",
          page.eval(f"{T('share')}.disabled") and "add a block" in page.eval(f"{T('share')}.title"),
          page.eval(f"{T('share')}.title"))
    blocks_page(page, SQUARE, robot=ROBOT)
    save, share = page.rect(T("save")), page.rect(T("share"))
    check("Share is on, beside Save",
          not page.eval(f"{T('share')}.disabled") and abs(save[1] - share[1]) < 2 and 0 < share[0] - save[0] - save[2] < 20,
          repr([save, share]))
    shot(page, "bar-1280")
    # With the keyboard: Enter opens it, Escape closes it.
    page.eval(f"{T('share')}.focus()")
    key(page, "Enter", 13)
    page.until(f"!!{T('share-qr')}", timeout=30)
    check("the focus goes into the dialog", page.eval(f"{T('share-dialog')}.contains(document.activeElement)"))
    close_dialog(page)
    check("Escape closes it and the focus goes back to Share", page.eval(f"document.activeElement === {T('share')}"))
    open_dialog(page)
    link = link_of(page)
    check("the link opens this site's Blocks page, and holds the program after its #",
          link.startswith(f"{BASE}/blocks#share=1.") and link.endswith(".z") and len(link) < 600, link)
    check("the dialog names the program", "Square dance" in text(page, "share-dialog"), text(page, "share-dialog"))
    code = page.rect(T("share-qr"))
    check("the code is as big as the window allows", code[3] >= 500 and abs(code[2] - code[3]) < 2, repr(code))
    check("nothing scrolls", page.eval(f"{T('share-dialog')}.scrollHeight <= {T('share-dialog')}.clientHeight + 1"))
    read = read_code(page, "code-1280")
    if read is None:
        print("NOTE the code's picture was not read: no BarcodeDetector and no OpenCV here", flush=True)
    else:
        check("the code's picture reads as the link", read == link, repr(read))
    page.click(T("share-copy"))
    page.wait(0.3)
    check("Copy link copies exactly the link, and says so",
          page.eval("navigator.clipboard.readText()") == link and "Copied" in text(page, "share-said"), text(page, "share-said"))
    shot(page, "dialog-en-1280-light")
    # A browser that refuses both ways of copying.
    page.eval("""(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
      document.execCommand = () => false; })()""")
    page.click(T("share-copy"))
    page.wait(0.3)
    check("where copying is refused, the link is selected and the page says so",
          page.eval(f"document.activeElement === {T('share-link')} && {T('share-link')}.selectionEnd === {T('share-link')}.value.length")
          and "copy it yourself" in text(page, "share-said"), text(page, "share-said"))
    close_dialog(page)
    page.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0})
    open_dialog(page)
    check("with the internet gone, the same link and a code", link_of(page) == link and page.rect(T("share-qr")) is not None)
    page.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
    close_dialog(page)
    return link


def friend_opens(page, link):
    """The first thing this browser ever opens on the site is the link."""
    size(page, 1280, 720)
    page.go(link)
    ready(page)
    page.until(f"!!{T('opened-notice')}", timeout=20)
    check("in a fresh browser the link opens the program by itself", blocks_of(page) == plain(SQUARE["tabs"]), repr(blocks_of(page)))
    meta = kept(page, META)
    check("with its name and its robot, and without the robot's notes",
          meta["name"] == "Square dance" and meta["robot"] == {**ROBOT, "notes": ""} and meta["github"] is None, repr(meta))
    check("the page says what it opened, with Undo", "Square dance" in text(page, "opened-notice") and page.rect(T("notice-undo")) is not None)
    check("the program is gone from the address", page.eval("location.href") == f"{BASE}/blocks", page.eval("location.href"))
    shot(page, "opened-1280")
    page.go(f"{BASE}/docs")
    page.go(f"{BASE}/blocks")
    ready(page)
    check("a later visit has the program, and opens nothing again",
          blocks_of(page) == plain(SQUARE["tabs"]) and page.rect(T("opened-notice")) is None and page.rect(T("share-offer")) is None)


def friend_with_work(page, link):
    blocks_page(page, MINE, name="Mine", address=link)
    page.until(f"!!{T('share-offer')}", timeout=20)
    check("over a child's own program it asks first",
          blocks_of(page) == plain(MINE["tabs"]) and "Square dance" in text(page, "share-offer"), text(page, "share-offer"))
    shot(page, "question-1280")
    words, answer = page.rect(f"{T('share-offer')}.firstElementChild"), page.rect(T("share-open"))
    check("on a wide screen the question is one line, its answers at the right", words[3] < 40 and answer[0] > 1000, repr([words, answer]))
    page.click(T("share-dismiss"))
    check("Dismiss keeps the child's program and cleans the address",
          blocks_of(page) == plain(MINE["tabs"]) and page.eval("location.hash") == "" and page.rect(T("share-offer")) is None)
    page.eval(f"location.hash = {json.dumps(link.split('#')[1])}")
    page.until(f"!!{T('share-offer')}", timeout=20)
    check("a link pasted into the open page asks too", blocks_of(page) == plain(MINE["tabs"]))
    page.click(T("share-open"))
    page.wait(1)
    check("Open it opens the link's program",
          blocks_of(page) == plain(SQUARE["tabs"]) and kept(page, META)["name"] == "Square dance" and page.eval("location.hash") == "")
    page.click(T("notice-undo"))
    page.wait(1)
    check("Undo brings the child's program back, with its name",
          blocks_of(page) == plain(MINE["tabs"]) and kept(page, META)["name"] == "Mine", repr(kept(page, META)))
    page.eval(f"location.hash = {json.dumps(link.split('#')[1])}")
    page.until(f"!!{T('share-offer')}", timeout=20)
    page.eval("window.confirm = () => true")
    page.click(T("start-over"))
    page.wait(1.5)
    check("Start over while it asks opens nothing by itself, and Undo has the child's program",
          blocks_of(page) != plain(SQUARE["tabs"]) and page.rect(T("share-offer")) is not None)
    page.click(T("notice-undo"))
    page.wait(1)
    check("and that Undo brings it back", blocks_of(page) == plain(MINE["tabs"]))


def bad_links(page, link):
    part = link.split("#share=")[1]
    tiny = {"format": "matpilot-blocks", "version": 2, "name": "Tiny", "tabs": [
        {"name": "main", "workspace": {"blocks": {"languageVersion": 0, "blocks": [{"type": "lists_create_with_item"}]}}}]}
    blocks_page(page, MINE, name="Mine")
    cases = [
        ("a link that was cut", part[:200], "part of it is missing"),
        ("a link from a newer MatPilot", "2.AAAA.z", "newer MatPilot"),
        ("a link that unpacks into something huge", pack(page, " " * 2_400_000), "more than a MatPilot program can"),
    ]
    for name, bad, words in cases:
        blocks_page(page, MINE, name="Mine", address=f"/blocks#share={bad}")
        page.until(f"!!{T('share-problem')}", timeout=20)
        said = text(page, "share-problem")
        check(f"{name} is refused in words, and the child's program stays",
              words in said and blocks_of(page) == plain(MINE["tabs"]) and page.eval("location.hash") == "", said)
    shot(page, "refused-1280")
    blocks_page(page, MINE, name="Mine", address=f"/blocks#share={pack(page, json.dumps(tiny))}")
    page.until(f"!!{T('share-offer')}", timeout=20)
    page.click(T("share-open"))
    page.wait(1)
    check("a block that is no block of a program is refused by a file's own checks",
          "could not be opened" in text(page, "share-problem") and blocks_of(page) == plain(MINE["tabs"]), text(page, "share-problem"))


def big_programs(page):
    # Every move another distance, so that packing cannot do much: 450 are too many for a code.
    distances = random.Random(1)
    blocks_page(page, program(*[move(distances.randint(1, 99_999)) for _ in range(450)]))
    check("the big program is on the page", page.eval(f"{WS_BLOCKS}") > 400)
    open_dialog(page)
    check("a program too big for a code says so, and still has its link",
          "too big for a QR code" in text(page, "share-no-code") and page.rect(T("share-qr")) is None and len(link_of(page)) > 1300,
          text(page, "share-dialog"))
    shot(page, "no-code-1280")
    close_dialog(page)
    huge = program(*[move(distances.randint(1, 99_999)) for _ in range(300)])
    tops = huge["tabs"][0]["workspace"]["blocks"]["blocks"]
    for column in range(1, 5):  # Loose stacks: one stack this long is more than Blockly loads.
        stack = program(*[move(distances.randint(1, 99_999)) for _ in range(300)])["tabs"][0]["workspace"]["blocks"]["blocks"][0]
        tops.append({**stack["next"]["block"], "x": 40 + column * 500, "y": 40})
    blocks_page(page, huge)
    open_dialog(page)
    check("one too big for a link says so", "too big for a link" in text(page, "share-refused"), text(page, "share-refused"))
    shot(page, "no-link-1280")
    page.click(T("share-save"))
    page.wait(0.5)
    check("and is one press from Save", page.rect(T("save-dialog")) is not None and page.rect(T("share-dialog")) is None)


def looks(page, link):
    """In both languages, both themes and both widths; the pictures are for a person to look at."""
    for locale, said in (("en", "Nothing is uploaded"), ("th", "ไม่มีการอัปโหลดอะไร")):
        for width, height in ((1280, 720), (390, 844)):
            for dark in (False, True):
                name = f"{locale}-{width}-{'dark' if dark else 'light'}"
                size(page, width, height, dark)
                blocks_page(page, SQUARE, robot=ROBOT, locale=locale)
                check(f"{name}: the page does not scroll sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth"))
                shot(page, f"bar-{name}")
                open_dialog(page)
                check(f"{name}: the dialog's words are in the language shown", said in text(page, "share-dialog"), text(page, "share-dialog"))
                small = page.eval(f"""[...{T('share-dialog')}.querySelectorAll('button, textarea')]
                  .map((e) => [e.textContent.trim(), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44)""")
                check(f"{name}: what there is to press is 44 px high", small == [], repr(small))
                wide = page.eval(f"{T('share-dialog')}.scrollWidth <= {T('share-dialog')}.clientWidth")
                code = page.rect(T("share-qr"))
                check(f"{name}: the code is whole and nothing scrolls sideways",
                      wide and code[0] >= 0 and code[0] + code[2] <= width and code[2] >= (300 if width < 600 else 500), repr(code))
                shot(page, f"dialog-{name}")
                close_dialog(page)
                if width < 600:
                    blocks_page(page, MINE, name="Mine", locale=locale, address=link)
                    page.until(f"!!{T('share-offer')}", timeout=20)
                    shot(page, f"question-{name}")
                    check(f"{name}: the question does not scroll sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth"))
                    open_it, dismiss = page.rect(T("share-open")), page.rect(T("share-dismiss"))
                    check(f"{name}: its two answers are side by side, 44 px high",
                          abs(open_it[1] - dismiss[1]) < 1 and min(open_it[3], dismiss[3]) >= 44, repr([open_it, dismiss]))


def docs(page):
    """The part of the Docs on sharing, in both languages; the pictures are for a person."""
    size(page, 1280, 900)
    for locale, title in (("en", "Share a program"), ("th", "แชร์โปรแกรม")):
        page.go(f"{BASE}/docs")
        page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
        page.go(f"{BASE}/docs/blocks")
        page.wait(1)
        page.eval("document.getElementById('share-title').scrollIntoView()")
        page.wait(0.5)
        check(f"the Docs say how to share, in {locale}", page.eval("document.getElementById('share-title').textContent") == title)
        shot(page, f"docs-{locale}")


def start(chrome, port, profile):
    return subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                             "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9362"))
    pages = []
    link = None
    for who, steps in (("the teacher's", [teacher_shares, big_programs]), ("the friend's", [friend_opens, friend_with_work, bad_links, looks, docs])):
        profile = tempfile.mkdtemp(prefix="matpilot-share-profile-")
        browser = start(chrome, port, profile)
        try:
            page = dp.open_page(port)
            page.send("Browser.grantPermissions", {"origin": BASE, "permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"]})
            for step in steps:
                if step in (teacher_shares, big_programs, docs):
                    link = step(page) or link
                else:
                    step(page, link)
            errors = page.errors()
            check(f"{who} page has no errors", not errors, "; ".join(errors))
            pages.append(page)
        finally:
            dp.stop_browser(browser)
            shutil.rmtree(profile, ignore_errors=True)
    requests = [event["params"]["request"] for page in pages for event in page.events
                if event.get("method") == "Network.requestWillBeSent"]
    others = sorted({r["url"] for r in requests if not r["url"].startswith((BASE, "blob:", "data:", "about:"))})
    check("no request to another origin", requests and not others, repr(others))
    packed = link.split("#share=")[1][:60]
    carries = [r["url"][:120] for r in requests if packed in r["url"] or packed in json.dumps(r.get("postData", "")) or packed in json.dumps(r.get("headers", {}))]
    check("no request carries the program", carries == [], repr(carries))
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
