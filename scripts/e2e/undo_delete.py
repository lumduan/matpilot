#!/usr/bin/env python3
"""End-to-end check of Undo after Delete (ADR 0031, src/components/GoneNotice.tsx), on the built site, in
headless Chromium: a robot, a mat, a level somebody made and a learner each come back as they were.

- each is deleted the way a child does it, then put back with Undo: its storage is the same as before, in
  the same place of its list, and it is the one that is open;
- a mat comes back with its picture and the moves of its path, and is still there after the page is opened again;
- a learner comes back with their stars;
- the notice fits a phone, in the longest of the languages, with Undo inside the window.

Usage: undo_delete.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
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
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="undo-delete-shots-")
T = dp.by_testid
ROBOTS, LEVELS = "matpilot.robots.v1", "matpilot.learn.own.v1"
LEARNERS, PROGRESS = "matpilot.learn.learners.v1", "matpilot.learn.progress.v1"
PATHS = "matpilot.mats.paths.v1"
# Every mat and how many bytes of files are kept with it.
MATS = """(async () => {
  const db = await new Promise((done) => { const r = indexedDB.open('matpilot'); r.onsuccess = () => done(r.result); });
  const all = (name) => new Promise((done) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => done(r.result); });
  const size = (each) => each.size ?? each.byteLength ?? 0;
  const mats = await all('mats'), files = await all('mat-files');
  db.close();
  return JSON.stringify({ mats, files: files.map((each) => [size(each.source), size(each.picture)]) });
})()"""
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})


def press(page, test_id):
    page.until(f"!!{T(test_id)} && !{T(test_id)}.disabled", timeout=60)
    page.eval(f"{T(test_id)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T(test_id))


def kept(page, key):
    return page.eval(f"localStorage.getItem('{key}')")


def notice(page, test_id, name):
    """The notice says what went, and Undo is in the window."""
    page.until(f"!!{T(test_id)}", timeout=20)
    page.eval(f"{T(test_id)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    for width, height in ((360, 740), (1280, 720)):
        size(page, width, height)
        page.wait(0.5)
        page.eval(f"{T(test_id)}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.3)
        box = page.eval(f"(() => {{ const b = {T(test_id + '-undo')}.getBoundingClientRect(); return [b.left, b.right, innerWidth, b.height]; }})()")
        check(f"{test_id} at {width}: nothing lies over Undo", page.eval(
            f"(() => {{ const u = {T(test_id + '-undo')}, b = u.getBoundingClientRect(); return u.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }})()"))
        check(f"{test_id} at {width}: it names {name}, and Undo is in the window",
              page.eval(f"{T(test_id)}.textContent.includes({json.dumps(name)})") and box[0] >= 0 and box[1] <= box[2], box)
        page.shot().save(os.path.join(SHOTS, f"{test_id}-{width}.png"))


def robots(page):
    page.go(f"{BASE}/robot")
    press(page, "robot-make")
    press(page, "robot-new")
    press(page, "robot-new")
    page.wait(0.5)
    first = json.loads(kept(page, ROBOTS))
    middle = first["robots"][1]
    page.eval(f"(() => {{ const s = {T('robot-choice')}; s.value = '{middle['id']}'; s.dispatchEvent(new Event('change', {{ bubbles: true }})); }})()")
    page.wait(0.5)
    before = json.loads(kept(page, ROBOTS))
    press(page, "robot-delete")
    press(page, "robot-delete-yes")
    page.wait(0.5)
    check("the robot is deleted", len(json.loads(kept(page, ROBOTS))["robots"]) == 2)
    notice(page, "robot-gone", middle["name"])
    press(page, "robot-gone-undo")
    page.wait(0.5)
    check("Undo brings the robot back, where it was, and open", json.loads(kept(page, ROBOTS)) == before)
    check("the page says that it is back", page.eval(f"{T('robot-notice')}?.textContent.includes({json.dumps(middle['name'])})"))


def mats(page):
    page.go(f"{BASE}/mats")
    press(page, "mat-example")
    page.until(f"!{T('mats-empty')} && !{T('mats-busy')}", timeout=60)
    mat = json.loads(page.eval(MATS))["mats"][0]
    press(page, "mats-tab-path")
    press(page, "path-add-forward")
    page.wait(1.0)
    path = kept(page, PATHS)
    check("the mat has a path", bool(path) and mat["id"] in path, path)
    press(page, "mats-tab-mat")
    page.wait(0.8)
    before = json.loads(page.eval(MATS))
    press(page, "mat-delete")
    press(page, "mat-delete-yes")
    page.until(f"!!{T('mats-empty')}", timeout=20)
    gone = json.loads(page.eval(MATS))
    check("the mat, its files and its path are deleted",
          gone == {"mats": [], "files": []} and mat["id"] not in (kept(page, PATHS) or ""), str(gone)[:200])
    notice(page, "mat-gone", mat["name"])
    press(page, "mat-gone-undo")
    page.until(f"!{T('mats-empty')}", timeout=20)
    page.wait(1.0)
    check("Undo brings the mat back with its picture and its file", json.loads(page.eval(MATS)) == before)
    check("and its path", kept(page, PATHS) == path, kept(page, PATHS))
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mats-tab-path')}", timeout=60)
    page.click(T("mats-tab-path"))
    page.until(f"{T('path-items')}?.children.length === 1", timeout=20)
    check("opened again, the mat is there with its move", True)


def levels(page):
    for _ in range(3):
        page.go(f"{BASE}/learn")
        press(page, "learn-make-level")
        page.until(f"location.pathname.startsWith('/learn/make') && !!{T('maker-mat')}", timeout=60)
        page.wait(0.5)
    made = json.loads(kept(page, LEVELS))["levels"]
    middle = made[1]
    titles = [each["title"] for each in made]
    page.go(f"{BASE}/learn/make?level={middle['id']}")
    page.until(f"!!{T('maker-mat')}", timeout=60)
    page.wait(0.5)
    before = json.loads(kept(page, LEVELS))
    press(page, "maker-delete")
    press(page, "maker-delete-yes")
    page.until(f"location.pathname === '/learn' && !!{T('learn-own-gone')}", timeout=60)
    check("the level is deleted", len(json.loads(kept(page, LEVELS))["levels"]) == 2, titles)
    notice(page, "learn-own-gone", middle["title"])
    press(page, "learn-own-gone-undo")
    page.wait(0.5)
    check("Undo brings the level back, where it was", json.loads(kept(page, LEVELS)) == before)
    check("the map shows it again", page.eval(f"!!{T('learn-own-' + middle['id'])} && !{T('learn-own-gone')}"))
    # Deleted again and the map left: nothing is offered when somebody comes back to it.
    page.go(f"{BASE}/learn/make?level={middle['id']}")
    press(page, "maker-delete")
    press(page, "maker-delete-yes")
    page.until(f"location.pathname === '/learn' && !!{T('learn-own-gone')}", timeout=60)
    press(page, "nav-docs")
    page.until("location.pathname === '/docs'", timeout=60)
    page.wait(0.5)
    page.click(T("nav-learn"))
    page.until(f"location.pathname === '/learn' && !!{T('learn-own')}", timeout=60)
    page.wait(0.5)
    check("the map left, the notice is gone with it", page.eval(f"!{T('learn-own-gone')}"))


def learners(page):
    stars = {"levels": {"moves-1": {"passed": True, "blocks": 2, "stars": 3}}, "robotPorts": 2}
    people = {"list": [{"id": "l1", "name": "Ann"}, {"id": "l2", "name": "Benny"}, {"id": "l3", "name": "Cara"}], "current": "l2"}
    page.go(f"{BASE}/404")
    page.eval(f"localStorage.setItem('{LEARNERS}', {json.dumps(json.dumps(people))})")
    page.eval(f"localStorage.setItem('{PROGRESS}.l2', {json.dumps(json.dumps(stars))})")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learner-1')} && !{T('learner-1')}.disabled", timeout=60)
    page.wait(0.5)
    before, progress = json.loads(kept(page, LEARNERS)), kept(page, f"{PROGRESS}.l2")
    page.eval("window.confirm = () => true")
    press(page, "learner-1")
    press(page, "learners-remove")
    page.wait(0.5)
    check("the learner and their stars are gone",
          len(json.loads(kept(page, LEARNERS))["list"]) == 2 and kept(page, f"{PROGRESS}.l2") is None)
    notice(page, "learner-gone", "Benny")
    press(page, "learner-gone-undo")
    page.wait(0.5)
    now = json.loads(kept(page, LEARNERS))
    check("Undo brings the learner back, where they were, and learning",
          [each["id"] for each in now["list"]] == ["l1", "l2", "l3"] and now["current"] == before["current"] == "l2", now)
    check("and their stars", kept(page, f"{PROGRESS}.l2") == progress and bool(progress), progress)
    check("the notice has gone", page.eval(f"!{T('learner-gone')}"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="undo-delete-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars",
         "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        size(page, 1280, 720)
        for language, parts in (("es", (robots, mats)), ("th", (levels, learners))):
            page.go(f"{BASE}/404")
            page.eval("localStorage.clear()")
            page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
            for part in parts:
                part(page)
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
