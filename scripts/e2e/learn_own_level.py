#!/usr/bin/env python3
"""End-to-end check of ADR 0023 (make your own level) on the built site, in headless Chromium.

A fake GitHub answers inside the browser (DevTools Fetch interception), so nothing leaves the
machine. Usage: learn_own_level.py http://127.0.0.1:3399 (scripts/e2e/README.md)
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else ""
# Screenshots go outside the repository: E2E_SHOTS, or a new temporary folder.
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="e2e-shots-")
os.makedirs(SHOTS, exist_ok=True)
DOWNLOADS = tempfile.mkdtemp(prefix="own-dl-")

# The fake repository: path -> (sha, text).
REPO = {}
CALLS = []


class Page(dp.Page):
    """A page whose GitHub requests the fake answers."""

    def __init__(self, ws_url):
        super().__init__(ws_url)
        self.send("Fetch.enable", {"patterns": [{"urlPattern": "https://api.github.com/*"}]})

    def handle(self, message):
        if message.get("method") != "Fetch.requestPaused":
            return False
        params = message["params"]
        request = params["request"]
        method, url = request["method"], request["url"]
        CALLS.append((method, url))
        prefix = "https://api.github.com/repos/test-owner/levels"
        status, body = 404, {"message": "Not Found"}
        if method == "OPTIONS":
            status, body = 204, None
        elif url.split("?")[0] == prefix:
            status, body = 200, {"full_name": "test-owner/levels", "private": True, "permissions": {"push": True}}
        elif url.startswith(prefix + "/contents/"):
            path = urllib.request.unquote(url[len(prefix + "/contents/"):].split("?")[0])
            if method == "GET":
                files = [p for p in REPO if p.startswith(path + "/")]
                if path in REPO:
                    sha, text = REPO[path]
                    status, body = 200, {"type": "file", "path": path, "sha": sha, "encoding": "base64",
                                         "content": base64.b64encode(text.encode()).decode()}
                elif files:
                    status, body = 200, [{"type": "file", "name": p.split("/")[-1], "path": p, "sha": REPO[p][0],
                                          "size": len(REPO[p][1])} for p in files]
            elif method == "PUT":
                data = json.loads(request.get("postData") or "{}")
                if path in REPO and data.get("sha") != REPO[path][0]:
                    status, body = 409, {"message": "sha mismatch"}
                else:
                    sha = f"sha{len(CALLS)}"
                    REPO[path] = (sha, base64.b64decode(data["content"]).decode())
                    status, body = 201, {"content": {"sha": sha, "path": path},
                                         "commit": {"html_url": f"https://github.com/test-owner/levels/commit/{sha}"}}
        payload = base64.b64encode(json.dumps(body).encode()).decode() if body is not None else ""
        self.next_id += 1
        self.ws.send(json.dumps({"id": self.next_id, "method": "Fetch.fulfillRequest", "params": {
            "requestId": params["requestId"], "responseCode": status,
            "responseHeaders": [{"name": "Content-Type", "value": "application/json"},
                                {"name": "Access-Control-Allow-Origin", "value": "*"},
                                {"name": "Access-Control-Allow-Headers", "value": "Authorization, Content-Type, X-GitHub-Api-Version, Accept"},
                                {"name": "Access-Control-Allow-Methods", "value": "GET, PUT, OPTIONS"}],
            "body": payload}}))
        return True

    def click(self, selector_js):
        self.eval(f"(() => {{ const el = {selector_js}; el?.scrollIntoView({{block: 'center'}}); }})()")
        self.wait(0.2)
        super().click(selector_js)

    def send(self, method, params=None):
        self.next_id += 1
        ident = self.next_id
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        while True:
            message = json.loads(self.ws.recv())
            if message.get("id") == ident:
                if "error" in message:
                    raise RuntimeError(f"{method}: {message['error']}")
                return message.get("result", {})
            if not self.handle(message):
                self.events.append(message)

    def wait(self, seconds):
        self.ws.settimeout(seconds)
        try:
            while True:
                message = json.loads(self.ws.recv())
                if not self.handle(message):
                    self.events.append(message)
        except dp.websocket.WebSocketTimeoutException:
            pass
        finally:
            self.ws.settimeout(60)


T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def store(page):
    return page.eval("JSON.parse(localStorage.getItem('matpilot.learn.own.v1') || '{\"levels\":[]}').levels")


def drag_svg(page, selector_js, to_mm, height):
    """Drags the element to a mat point (mm) on the maker's drawing."""
    box = page.rect(selector_js)
    x0, y0 = box[0] + box[2] / 2, box[1] + box[3] / 2
    svg = page.rect("document.querySelector('.maker-mat-drawing')")
    W = page.eval("document.querySelector('.maker-mat-drawing').viewBox.baseVal.width")
    sx = svg[2] / W
    x1 = svg[0] + to_mm[0] * sx
    y1 = svg[1] + (height - to_mm[1]) * sx
    page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x0, "y": y0})
    page.send("Input.dispatchMouseEvent", {"type": "mousePressed", "x": x0, "y": y0, "button": "left", "buttons": 1, "clickCount": 1})
    for k in range(1, 9):
        page.send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x0 + (x1 - x0) * k / 8, "y": y0 + (y1 - y0) * k / 8, "button": "left", "buttons": 1})
    page.send("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": x1, "y": y1, "button": "left", "buttons": 0, "clickCount": 1})
    page.wait(0.4)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9361"))
    profile = tempfile.mkdtemp(prefix="own-e2e-")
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
        page = Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        page.send("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": DOWNLOADS})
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


def run(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-own')}")
    check("map shows Your levels", page.eval(f"{T('learn-own')}.textContent.includes('None yet')"))
    page.click(T("learn-own-make"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    level_id = page.eval("new URLSearchParams(location.search).get('level')")
    check("make a level opens the maker", level_id and level_id.startswith("own-"), level_id)
    page.wait(1.0)
    check("a new level asks for a goal", page.eval(f"{T('maker-problems')}?.textContent.includes('Add at least one goal')"))
    check("Try it waits for the goal", page.eval(f"{T('maker-try')}.disabled"))
    page.shot().save(os.path.join(SHOTS, "1-new.png"))

    page.click(T("maker-add-zone"))
    check("a zone is added and chosen", page.eval(f"!!{T('piece-zone-1')} && !!{T('maker-fields')}"))
    drag_svg(page, T("piece-zone-1"), (1000, 450), 900)
    page.wait(0.5)
    zone = store(page)[0]["scene"]["zones"][0]
    check("dragging moves the zone in 10 mm steps", zone["xMm"] % 10 == 0 and 850 <= zone["xMm"] <= 960 and 300 <= zone["yMm"] <= 400, json.dumps(zone))
    page.set_value("maker-piece-name", "Green house")
    # Its corner handle sizes it.
    drag_svg(page, T("handle-zone-corner"), (zone["xMm"] + 180, zone["yMm"] + 180), 900)
    zone = store(page)[0]["scene"]["zones"][0]
    check("the corner sizes the zone", zone["widthMm"] == 180 and zone["heightMm"] == 180, json.dumps(zone))

    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.wait(0.5)
    level = store(page)[0]
    check("a goal is added for the zone", level["goals"] == [{"kind": "robot-in", "zone": "zone-1"}], json.dumps(level["goals"]))
    check("Try it is ready", page.eval(f"!{T('maker-try')}.disabled"))
    page.click(T("maker-tab-words"))
    page.set_value("maker-title", "Go green")
    page.set_value("maker-story", "The Green house is waiting.", kind="HTMLTextAreaElement")
    page.set_value("maker-hint-0", "Measure it.")
    page.wait(0.5)
    page.shot().save(os.path.join(SHOTS, "2-maker.png"))

    # The distance to drive: the middle of the zone.
    level = store(page)[0]
    zone = level["scene"]["zones"][0]
    drive = zone["xMm"] + zone["widthMm"] / 2 - level["start"]["xMm"]
    move = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"},
            "inputs": {"AMOUNT": {"shadow": {"type": "math_number", "fields": {"NUM": drive}}}}}
    program = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": move}}]}}
    progress = {"levels": {level_id: {"passed": False, "stars": 0, "blocks": None, "program": program}}}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")
    page.click(T("maker-try"))
    page.until("location.pathname.startsWith('/learn/play')")
    page.until(f"!!{T('learn-try-note')}")
    check("Try it shows its note", page.eval(f"{T('learn-try-proof')}.textContent.includes('Not solved yet')"))
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=120)
    page.wait(0.5)
    passed = page.eval(f"{T('learn-result')}.dataset.result")
    check("the level passes with the program", passed == "pass", page.eval(f"{T('learn-result')}.textContent"))
    page.wait(1.0)
    check("passing proves the level", page.eval(f"{T('learn-try-proof')}.textContent.includes('Solved in one block')"),
          page.eval(f"{T('learn-try-proof')}.textContent"))
    level = store(page)[0]
    check("the solution is kept", level.get("solution") is not None and level.get("provedFor"))
    page.shot().save(os.path.join(SHOTS, "3-tried.png"))
    page.click(T("learn-use-as-start"))
    page.wait(0.5)
    level = store(page)[0]
    check("its blocks become the starting program, a Fix the bug level", level["program"] is not None and level["kind"] == "fix")

    page.click(T("learn-map-link"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-proof')}")
    page.wait(0.8)
    check("the maker shows the proof", page.eval(f"{T('maker-proof')}.textContent.includes('Solved by its maker in one block')"))

    # Save to this computer.
    page.click(T("maker-save"))
    page.until(f"!!{T('file-save-dialog')}")
    page.click(T("file-save-computer"))
    page.wait(1.5)
    files = os.listdir(DOWNLOADS)
    check("Save to this computer downloads the level", "Go green.matpilot-level.json" in files, str(files))
    page.eval("document.querySelector('[data-testid=file-save-dialog] .dialog-close, [data-testid=file-save-dialog] button[aria-label=Close]')?.click()")
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.3)

    # Save to (the fake) GitHub.
    page.eval("""localStorage.setItem('matpilot.github.v1', JSON.stringify({repository: 'test-owner/levels', folder: 'matpilot', author: '', rememberToken: true}));
                 localStorage.setItem('matpilot.github.token.v1', 'fake-token-for-test');""")
    page.go(page.eval("location.href"))
    page.until(f"!!{T('maker-save')}")
    page.wait(0.5)
    page.click(T("maker-save"))
    page.until(f"!!{T('file-save-github')}")
    page.wait(0.5)
    page.click(T("file-save-github"))
    page.until(f"!!{T('file-save-result')}", timeout=20)
    check("Save to GitHub saves the level file", "matpilot/Go green.matpilot-level.json" in REPO,
          page.eval(f"{T('file-save-result')}.textContent") + " " + str(list(REPO)) + " " + str(CALLS))
    if "matpilot/Go green.matpilot-level.json" in REPO:
        saved = json.loads(REPO["matpilot/Go green.matpilot-level.json"][1])
        check("the GitHub file is a level file", saved["format"] == "matpilot-level" and saved["level"]["id"] == level_id)

    # Load from GitHub, after this browser forgot its levels; then load the downloaded file.
    page.go(f"{BASE}/learn")
    page.eval("localStorage.removeItem('matpilot.learn.own.v1')")
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-load')}")
    page.wait(0.5)
    page.click(T("learn-own-load"))
    page.until(f"!!{T('file-github-list')}", timeout=20)
    page.click("[...document.querySelectorAll('[data-testid=file-github-list] button')].find(b => b.textContent.includes('Go green'))")
    page.until(f"!!{T('learn-own-note')}", timeout=20)
    check("Load from GitHub opens the level", page.eval(f"{T('learn-own-note')}.textContent.includes('Opened “Go green”')"),
          page.eval(f"{T('learn-own-note')}.textContent"))
    check("the loaded level is on the map", page.eval(f"!!{T('learn-own-' + level_id)}"))
    loaded = store(page)
    check("the loaded level kept its proof", len(loaded) == 1 and loaded[0].get("provedFor"))

    page.click(T("learn-own-load"))
    page.until(f"!!{T('file-load-input')}")
    page.set_file("file-load-input", os.path.join(DOWNLOADS, "Go green.matpilot-level.json"))
    page.wait(1.0)
    note = page.eval(f"{T('learn-own-note')}.textContent")
    # The file was saved before "Use these blocks as the starting program"? No: after; but its
    # title differs? Either way it is the same level or kept beside it.
    check("loading the file again does not lose a level", len(store(page)) in (1, 2), note)
    page.shot().save(os.path.join(SHOTS, "4-map.png"))

    # A bad file is refused, with the reason.
    bad = os.path.join(DOWNLOADS, "bad.matpilot-level.json")
    with open(bad, "w") as f:
        f.write(json.dumps({"format": "matpilot-level", "version": 1, "level": {"id": "own-badbad00"}}))
    page.click(T("learn-own-load"))
    page.until(f"!!{T('file-load-input')}")
    page.set_file("file-load-input", bad)
    page.wait(0.8)
    check("a bad file is refused with its reason", page.eval(f"{T('file-load-error')}?.textContent.includes('cannot be opened')"),
          str(page.eval(f"{T('file-load-error')}?.textContent")))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})

    # Play the loaded level (not trying): the unproved note is absent, the line says Your levels.
    page.go(f"{BASE}/learn/play?level={level_id}")
    page.until(f"!!{T('learn-goal')}", timeout=30)
    check("the play page shows the level", page.eval("document.querySelector('.learn-unit').textContent.startsWith('Your levels')"))
    check("a proved level does not say unproved", page.eval(f"!{T('learn-unproved')}"))
    page.go(f"{BASE}/learn/play?level=own-zzzzzzzz")
    page.until(f"!!{T('learn-level-missing')}")
    page.wait(0.5)
    check("a level not here says so", page.eval(f"{T('learn-level-missing')}.textContent.includes('not in this browser')"))
    # The course's levels still play as before.
    page.go(f"{BASE}/learn/moves-1")
    page.until(f"!!{T('learn-goal')}")
    check("course level header unchanged", page.eval("document.querySelector('.learn-unit').textContent.startsWith('Unit 1 · First moves')")
          and page.eval("document.querySelector('.learn-number').textContent === '1-1'"))
    # Make your own version of a course level (D10): 1-6, a Fix the bug level.
    page.go(f"{BASE}/learn/moves-6")
    page.until(f"!!{T('learn-remix')} && !{T('learn-remix')}.disabled")
    page.click(T("learn-remix"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    page.wait(1.0)
    remix_id = page.eval("new URLSearchParams(location.search).get('level')")
    remix = next(level for level in store(page) if level["id"] == remix_id)
    check("make your own version copies the level", remix["title"] == "Wrong turn (my version)" and remix["kind"] == "fix"
          and remix["program"] is not None and remix["goals"] == [{"kind": "robot-in", "zone": "red"}], json.dumps(remix)[:300])
    check("the copy can be tried at once", page.eval(f"!{T('maker-try')}.disabled"))
    # A hidden zone: ticked, it is dashed in the maker and still checked by its goal.
    page.click(T("piece-red"))
    page.click(T("maker-zone-hidden"))
    page.wait(0.6)
    remix = next(level for level in store(page) if level["id"] == remix_id)
    zone = next(z for z in remix["scene"]["zones"] if z["id"] == "red")
    check("a zone can be hidden", zone.get("hidden") is True)
    check("a hidden zone is drawn dashed in the maker", page.eval(f"{T('piece-red')}.textContent.includes('(not drawn)')"))
    page.go(f"{BASE}/learn/build-1")
    page.until(f"!!{T('learn-goal')}")
    page.wait(0.5)
    check("guides can be made your own too (D16)", page.eval(f"!!{T('learn-remix')}"))
    # Review finding 1: a goal added before any zone keeps the level (it is only not finished).
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-make')} && !{T('learn-own-make')}.disabled")
    page.click(T("learn-own-make"))
    page.until("location.pathname.startsWith('/learn/make')")
    page.until(f"!!{T('maker-mat')}")
    draft_id = page.eval("new URLSearchParams(location.search).get('level')")
    page.click(T("maker-tab-goals"))
    page.click(T("maker-add-goal"))
    page.wait(1.0)
    check("a goal before any zone keeps the level", page.eval(f"!!{T('maker-mat')}") and any(l["id"] == draft_id for l in store(page)))
    page.go(f"{BASE}/learn/play?level={draft_id}")
    page.until(f"!!{T('learn-level-unfinished')} || !!{T('learn-goal')}", timeout=30)
    check("an unfinished level is not played", page.eval(f"!!{T('learn-level-unfinished')}") and
          page.eval(f"{T('learn-level-unfinished')}.textContent.includes('Goal 1: choose a zone')"))

    # Review finding 2: a crafted "if" with 100,000,000 "else if" parts does not hang the page.
    crafted = os.path.join(DOWNLOADS, "crafted.matpilot-level.json")
    with open(os.path.join(DOWNLOADS, "Go green.matpilot-level.json")) as f:
        data = json.load(f)
    data["level"]["id"] = "own-crafted1"
    data["level"]["title"] = "Crafted"
    data["level"]["kind"] = "build"
    data["level"]["blocks"] = ["move", "if-else"]
    data["level"]["program"] = {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40,
        "next": {"block": {"type": "controls_if", "extraState": {"elseIfCount": 100000000}, "deletable": False}}}]}}
    data["level"]["solution"] = None
    with open(crafted, "w") as f:
        json.dump(data, f)
    page.go(f"{BASE}/learn#your-levels")
    page.until(f"!!{T('learn-own-load')} && !{T('learn-own-load')}.disabled")
    page.click(T("learn-own-load"))
    page.until(f"!!{T('file-load-input')}")
    page.set_file("file-load-input", crafted)
    page.wait(1.0)
    page.eval("localStorage.removeItem('matpilot.learn.progress.v1')")
    page.go(f"{BASE}/learn/play?level=own-crafted1")
    page.until(f"!!document.querySelector('[data-testid=learn-workspace] .blocklyBlockCanvas')", timeout=40)
    page.wait(1.5)
    inputs = page.eval("document.querySelectorAll('[data-testid=learn-workspace] .blocklyBlockCanvas .blocklyPath').length")
    check("a crafted else-if count is cut to 20, and the page plays", isinstance(inputs, int) and inputs < 200, str(inputs))
    stored = next(l for l in store(page) if l["id"] == "own-crafted1")
    check("the stored program keeps at most 20 else-ifs and no lock",
          stored["program"]["blocks"]["blocks"][0]["next"]["block"] == {"type": "controls_if", "extraState": {"elseIfCount": 20}})
    print("GitHub calls:", len(CALLS))


if __name__ == "__main__":
    main()
