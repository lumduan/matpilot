#!/usr/bin/env python3
"""A copy for a school (ADR 0057), made of the built site, unpacked and given away as a teacher does:

1. scripts/school/test_serve.py passes: what the copy's server hands out, and what it does not;
2. the zip holds the site, serve.py, README.txt and the licences, and unpacks to a whole site;
3. serve.py starts, says what it gives to whom, and prints the address for the other devices, and before
   it the page for the big screen, which shows that address and its QR code;
4. at that address, which starts with http:// and is no secure context: a Learn level passes in 3D,
   a program is shared and its Python copied, a lesson clip that is not in the copy says so, and what
   browsers do not allow there (a hub, installing, a key) is said to be the address's doing, never the
   browser's, in English and in Thai; an unknown address shows the site's own 404 page; no page asks
   for a file that is not there;
5. at http://localhost on the computer that gives it away, a hub may be connected and the copy kept.

It opens a port to this machine's network for as long as it runs, as the copy does.

Usage: school_copy.py out   (the built site's folder; CHROME names the browser)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCHOOL = os.path.join(HERE, "..", "school")
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"
DEBUG_PORT = int(os.environ.get("E2E_PORT", "9396"))
SITE_PORT = int(os.environ.get("E2E_SITE_PORT", "3396"))
SHOTS = os.environ.get("E2E_SHOTS")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def picture(page, name):
    if SHOTS:
        page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def make_and_unpack(folder):
    """The zip, made of `OUT` and unpacked in `folder`: the unpacked copy's folder."""
    made = os.path.join(folder, "matpilot-school.zip")
    done = subprocess.run([sys.executable, os.path.join(SCHOOL, "make_copy.py"), OUT, made], capture_output=True, text=True)
    check("the zip is made: every file on the build's list, no name a computer could not unpack", done.returncode == 0, done.stderr[-400:])
    print("    " + done.stdout.strip())
    with zipfile.ZipFile(made) as archive:
        names = [name.split("/", 1)[1] for name in archive.namelist()]
        archive.extractall(folder)
    wanted = ["serve.py", "README.txt", "LICENSE", "NOTICE.txt", "site/index.html", "site/404.html",
              "site/vendor/ldraw/CAlicense4.txt", "site/vendor/micropython/LICENSE", "site/vendor/rapier/LICENSE"]
    check("it holds the server, the readme, the licences and the site", all(name in names for name in wanted),
          ", ".join(name for name in wanted if name not in names))
    check("and neither the host's own file nor a lesson clip", not any(
        name == "site/_headers" or name.startswith("site/lessons/") for name in names))
    return os.path.join(folder, "matpilot-school")


class Giving:
    """serve.py of the unpacked copy, and what it printed."""

    def __init__(self, copy):
        self.said = ""
        self.process = subprocess.Popen([sys.executable, "-u", os.path.join(copy, "serve.py"), "--yes", "--port", str(SITE_PORT)],
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8",
                                        env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        threading.Thread(target=self.listen, daemon=True).start()
        deadline = time.time() + dp.BROWSER_WAIT_S
        while f"http://localhost:{SITE_PORT}" not in self.said:
            if time.time() > deadline or self.process.poll() is not None:
                raise RuntimeError("serve.py did not start: " + self.said)
            time.sleep(0.1)

    def listen(self):
        for line in self.process.stdout:
            self.said += line

    def stop(self):
        self.process.terminate()
        self.process.wait(timeout=10)


def go(page, address):
    page.go(address)
    page.until("!document.documentElement.hasAttribute('data-words-wait')", timeout=30)


def words(page, selector):
    return (page.eval(f"{selector}?.innerText ?? ''") or "").replace("\u00a0", " ").replace("\n", " ")


def went_wrong(page):
    """The files that were not there since the last look, and what broke on the pages."""
    found = []
    for event in page.events:
        method, params = event.get("method"), event.get("params", {})
        if method == "Network.responseReceived" and params["response"]["status"] >= 400:
            found.append(f"{params['response']['status']} {params['response']['url']}")
        if method == "Runtime.exceptionThrown":
            found.append("broke: " + str(params["exceptionDetails"].get("exception", {}).get("description", ""))[:200])
    page.events.clear()
    return found


def passes_a_level(page, base):
    program = {"type": "mp_program", "x": 40, "y": 40, "next": {"block": {
        "type": "mp_move_start", "fields": {"DIRECTION": "BACKWARD"}, "next": {"block": {
            "type": "mp_wait_until", "inputs": {"CONDITION": {"block": {
                "type": "mp_sensor_closer", "fields": {"PORT": "F"},
                "inputs": {"DISTANCE": {"shadow": {"type": "math_number", "fields": {"NUM": 100}}}}}}},
            "next": {"block": {"type": "mp_move_stop"}}}}}}}
    progress = {"levels": {"parking-1": {"passed": False, "stars": 0, "blocks": None,
                                         "program": {"blocks": {"languageVersion": 0, "blocks": [program]}}}}}
    go(page, base + "/learn")
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps(progress))})")
    go(page, base + "/learn/parking-1")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && {T('learn-run')}?.disabled === false", timeout=120)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    return page.eval(f"{T('learn-result')}.dataset.result")


def share(page):
    page.click("[...document.querySelectorAll('button')].find(e => ['Share', 'แชร์'].includes(e.innerText.trim()))")
    page.until(f"!!{T('share-link')}", timeout=30)
    page.wait(0.5)
    return page.eval(f"{T('share-link')}.value ?? {T('share-link')}.innerText")


def open_blocks(page, base):
    go(page, base + "/blocks")
    page.until(f"{dp.WS}?.dataset.status === 'ready'", timeout=90)
    page.wait(1)


def connect_says(page):
    page.click("document.querySelector('.button-connect')")
    page.wait(1)
    return page.eval("[...document.querySelectorAll('[role=alert]')].map((e) => e.innerText).join(' ')").replace("\n", " ")


def on_the_big_screen(page, base):
    """The page that serve.py opens for the teacher (room_page.py looks at it closely)."""
    go(page, base + "/room")
    page.until(f"!!{T('room-qr')}", timeout=30)
    said, code = words(page, T("room-address")), dp.qr_text(page.shot(clip=page.rect(T("room-qr"))))
    check("the page for the big screen shows the address it printed, and a code that says it", said == base and code == base + "/", f"{said} {code}")
    picture(page, "big-screen")


def on_the_others(page, base):
    go(page, base + "/")
    check("the address is not a secure context: what browsers take away is away",
          page.eval("!isSecureContext && !navigator.serviceWorker && !crypto.subtle && !navigator.clipboard"))
    page.click(T("offline-button"))
    page.until(f"!!{T('offline-dialog')}", timeout=10)
    page.wait(0.5)
    said = words(page, T("offline-dialog"))
    link = page.eval(f"[...{T('offline-dialog')}.querySelectorAll('a')].map((a) => a.href).find((a) => a.startsWith('https://matpilot.org')) ?? ''")
    check("this device: it works while the room's computer is on, and matpilot.org is where to install it",
          "the computer that gives it to this room is on" in said and link, said[:300])
    picture(page, "device")
    result = passes_a_level(page, base)
    check("a Learn level runs in 3D and passes", result == "pass", str(result))
    picture(page, "level")

    page.eval(f"localStorage.setItem('matpilot.blocks.tabs.v2', {json.dumps(json.dumps(dp.program({'type': 'mp_move_stop'})))})")
    open_blocks(page, base)
    said = connect_says(page)
    check("Connect says that it is the address, not the browser",
          "starts with http://" in said and "Web Bluetooth is not available" not in said, said[:300])
    picture(page, "connect")
    link = share(page)
    check("a program's link starts with the room's address, and says who can open it",
          link.startswith(base + "/") and page.eval(f"{T('share-reach')}?.dataset.reach") == "room"
          and page.eval(f"!!{T('share-qr')}"), f"{link[:80]} {words(page, T('share-reach'))}")
    page.click(T("share-copy"))
    page.wait(0.5)
    check("Copy works there, the older way", "Copied" in words(page, T("share-said")), words(page, T("share-said")))
    picture(page, "share")
    check("so far every file was there and nothing broke", not (wrong := went_wrong(page)), "; ".join(wrong[:4]))

    go(page, base + "/learn")
    page.eval(f"{T('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.5)
    page.click(T("learn-lesson-moves"))
    page.until(f"!!{T('lesson-clip-failed')}", timeout=30)
    said = words(page, T("lesson-clip-failed"))
    check("a lesson clip that is not in the copy says so", "not in this copy" in said, said)
    picture(page, "clip")

    page.go(base + "/nothing-here")
    page.wait(0.5)
    wrong = went_wrong(page)
    check("an unknown address shows the site's own page, and is a 404",
          page.eval("!!document.querySelector('main.not-found a')")
          and any(each.startswith("404 ") and each.endswith("/nothing-here") for each in wrong), "; ".join(wrong[:4]))
    broke = [each for each in wrong if "/nothing-here" not in each and "/lessons/" not in each]
    check("beside those two, every file was there", not broke, "; ".join(broke[:4]))

    go(page, base + "/th")
    page.click(T("offline-button"))
    page.until(f"!!{T('offline-dialog')}", timeout=10)
    said = words(page, T("offline-dialog"))
    check("in Thai too: this device", "ห้องนี้" in said and "matpilot.org" in said, said[:300])
    page.eval(f"{T('offline-dialog')}.close()")
    page.eval("localStorage.setItem('matpilot.locale.v1', 'th')")
    open_blocks(page, base)
    said = connect_says(page)
    check("in Thai too: Connect", "http://" in said and "ที่อยู่นี้" in said, said[:300])
    picture(page, "connect-th")
    page.eval("localStorage.clear()")
    check("nothing went wrong on those pages either", not (wrong := went_wrong(page)), "; ".join(wrong[:4]))


def on_the_computer_that_gives(page, base):
    go(page, base + "/")
    check("localhost is a secure context", page.eval("isSecureContext && !!navigator.serviceWorker && !!crypto.subtle"))
    page.until(f"!!{T('offline-button')}", timeout=30)
    page.click(T("offline-button"))
    page.until(f"!!{T('offline-keep')}", timeout=30)
    check("the copy can be kept on that computer", True)
    page.eval(f"{T('offline-dialog')}.close()")
    open_blocks(page, base)
    share(page)
    check("a link made there says that only this computer can open it",
          page.eval(f"{T('share-reach')}?.dataset.reach") == "computer", words(page, T("share-reach")))
    picture(page, "share-localhost")


def main():
    tests = subprocess.run([sys.executable, "-B", os.path.join(SCHOOL, "test_serve.py")], capture_output=True, text=True)
    check("the server's own tests pass (scripts/school/test_serve.py)", tests.returncode == 0, tests.stderr[-1500:])
    folder = tempfile.mkdtemp(prefix="school-copy-")
    giving = browser = None
    try:
        giving = Giving(make_and_unpack(folder))
        check("it says what it gives to whom, and finds the whole site",
              "every device on this computer's network" in giving.said and "missing" not in giving.said, giving.said[:600])
        found = re.search(rf"^    (http://[\d.]+:{SITE_PORT})$", giving.said, re.M)
        check("it prints the address for the other devices", found, giving.said)
        room = found.group(1)
        check("and before it the page for the big screen", 0 <= giving.said.find(f"\n    {room}/room\n") < found.start(), giving.said)
        browser = subprocess.Popen(
            [os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome"), "--headless=new",
             f"--remote-debugging-port={DEBUG_PORT}", f"--user-data-dir={os.path.join(folder, 'profile')}", "--no-first-run",
             "--no-sandbox", "--hide-scrollbars", "--window-size=1280,900", "--use-angle=swiftshader-webgl",
             "--enable-unsafe-swiftshader", dp.stay_here(room), "about:blank"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        page = dp.open_page(DEBUG_PORT)
        on_the_big_screen(page, room)
        on_the_others(page, room)
        on_the_computer_that_gives(page, f"http://localhost:{SITE_PORT}")
        check("nothing went wrong there", not (wrong := went_wrong(page)), "; ".join(wrong[:4]))
    finally:
        if browser:
            dp.stop_browser(browser)
        if giving:
            giving.stop()
        shutil.rmtree(folder, ignore_errors=True)
    failed = [each for each in results if not each[1]]
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
