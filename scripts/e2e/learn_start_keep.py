#!/usr/bin/env python3
"""End-to-end check of where a child starts on the Learn map, learners, the backup of everything
and the notice for work the browser did not keep (ADR 0031), on the built site, in headless
Chromium:

- Start opens level 1-1 with nothing played, and unit 0 is marked optional, with the claw robot's
  building guide one press away, in English and Thai;
  after a run on level 1-2, Carry on goes back to it; with unit 1 passed, Carry on goes to 2-1;
- "Who is learning?": the progress kept before is the first learner's, with the certificate's
  name; Add a learner, switching, Rename, Remove (asked first, greyed with one learner left);
  each learner's stars are their own, and the certificate names the learner;
- the progress file is named for the learner and names them;
- Back up everything (Only one / Every learner), then Restore into a cleared browser: the summary,
  then the learners, their stars, a robot and the example mat with its path come back;
- a browser that will not keep anything: the notice names the work, says what to do, and goes
  with OK; the browser is asked to keep the storage once, at the first save after a press;
- the map at 1366x768, 1280x800 and 390x844, light and dark, English and Thai, with no sideways
  scroll; screenshots in E2E_SHOTS.

Usage: learn_start_keep.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="start-and-keep-shots-")
DOWNLOADS = tempfile.mkdtemp(prefix="start-and-keep-downloads-")
PROGRESS = "matpilot.learn.progress.v1"
LEARNERS = "matpilot.learn.learners.v1"
results = []

UNIT_1 = [f"moves-{n}" for n in range(1, 12)]  # unit 1: 11 levels, its two bonus levels last


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def passed(*ids, last=None):
    levels = {each: {"passed": True, "stars": 3, "blocks": 2, "program": None} for each in ids}
    return {"levels": levels, **({"last": last} if last else {})}


def click(page, selector_js):
    """Clicks a control where a person would: brought into view first (the map is long)."""
    page.eval(f"{selector_js}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.2)
    page.click(selector_js)


def store(page, key, value):
    page.eval(f"localStorage.setItem({json.dumps(key)}, {json.dumps(json.dumps(value))})")


def stored(page, key):
    return page.eval(f"JSON.parse(localStorage.getItem({json.dumps(key)}) ?? 'null')")


def open_map(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-continue')} && !!{T('learner-0')} && !{T('learner-0')}.disabled", timeout=30)
    page.wait(0.3)


def continue_to(page):
    return page.eval(f"{T('learn-continue')}.getAttribute('href')")


def type_name(page, name):
    click(page, T("learners-name"))
    page.eval(f"{T('learners-name')}.select()")
    page.send("Input.insertText", {"text": name})
    page.wait(0.2)


def count_text(page):
    return page.eval(f"{T('learn-count')}.textContent")


def downloaded(prefix, timeout=20):
    deadline = time.time() + timeout
    while time.time() < deadline:
        found = [f for f in glob.glob(os.path.join(DOWNLOADS, prefix + "*")) if not f.endswith(".crdownload")]
        if found:
            time.sleep(0.3)
            return max(found, key=os.path.getmtime)
        time.sleep(0.2)
    return None


def shot(page, name):
    page.shot().convert("RGB").save(os.path.join(SHOTS, f"{name}.png"))


def start_and_carry_on(page):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    open_map(page)
    check("Start, with nothing played", page.eval(f"{T('learn-continue')}.textContent.trim()") == "Start")
    check("Start opens level 1-1, not unit 0", continue_to(page) == "/learn/moves-1", continue_to(page))
    check("level 1-1 is the one marked next", page.eval(f"{T('learn-bubble-moves-1')}.dataset.state") == "current")
    check("unit 0 is marked optional, with its note",
          page.eval(f"!!{T('learn-optional-build')} && {T('learn-optional-note-build')}.textContent.includes('Got the robot?')"))
    guide = json.loads(page.eval(f"JSON.stringify((() => {{ const a = {T('learn-building-guide')}; return [a.getAttribute('href'), a.target, a.innerText.replace(/\\s+/g, ' '), a.querySelector('img').naturalWidth]; }})())"))
    check("unit 0 has the building guide, with its picture, in a tab of its own",
          guide == ["/vendor/learn/claw-bot-build-guide.pdf", "_blank", "Building guide PDF, 49 pages", 288], guide)
    check("unit 0's levels can still be opened", page.eval(f"{T('learn-bubble-build-1')}.getAttribute('href')") == "/learn/build-1")

    # A run on level 1-2, not passed: Carry on goes back to it.
    store(page, PROGRESS, passed("moves-1"))
    page.go(f"{BASE}/learn/moves-2")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    click(page, T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    check("Run records the level played", (stored(page, PROGRESS) or {}).get("last") == "moves-2", stored(page, PROGRESS))
    open_map(page)
    check("Carry on goes back to the level last played while it is not passed",
          continue_to(page) == "/learn/moves-2", continue_to(page))
    check("the button says Carry on", page.eval(f"{T('learn-continue')}.textContent.trim()") == "Carry on")

    # Unit 1 passed, the review's case: Carry on goes to 2-1, not to unit 0.
    store(page, PROGRESS, passed(*UNIT_1, last="moves-11"))
    open_map(page)
    check("with unit 1 passed, Carry on goes to level 2-1", continue_to(page) == "/learn/loops-1", continue_to(page))
    # Progress from before this change (no level last played): the first not passed, unit 0 skipped.
    store(page, PROGRESS, passed("moves-1", "moves-2"))
    open_map(page)
    check("old progress carries on at the first level not passed, unit 0 skipped",
          continue_to(page) == "/learn/moves-3", continue_to(page))


def learners(page):
    page.eval("localStorage.clear()")
    # Before learners: one browser's progress and the certificate's name.
    store(page, PROGRESS, passed(*UNIT_1, last="moves-11"))
    page.eval("localStorage.setItem('matpilot.learn.name.v1', 'Ann')")
    open_map(page)
    check("the progress kept before is the first learner's, named as the certificate was",
          page.eval(f"{T('learner-0')}.textContent").endswith("Ann") and "11 of" in count_text(page), count_text(page))
    check("Remove is greyed with one learner, and says why",
          page.eval(f"{T('learners-remove')}.disabled && {T('learners-remove')}.title.length > 0"))
    click(page, T("learn-certificate-moves"))
    page.until(f"!!{T('learn-certificate')}")
    check("the certificate names the learner", page.eval(f"{T('learn-certificate-name')}.value") == "Ann")
    click(page, dp.by_text("button", "Close"))

    # The progress file names the learner.
    click(page, T("learn-save-progress"))
    path = downloaded("matpilot-learn-progress")
    check("the progress file is named for the learner", path and os.path.basename(path) == "matpilot-learn-progress-Ann.json", path)
    if path:
        with open(path, encoding="utf-8") as handle:
            check("the progress file names the learner", json.load(handle).get("learner") == "Ann")

    # Add a learner: theirs is a fresh start.
    click(page, T("learners-add"))
    type_name(page, "Ben")
    click(page, T("learners-ok"))
    page.wait(0.5)
    check("a new learner is added and pressed",
          page.eval(f"{T('learner-1')}.textContent.endsWith('Ben') && {T('learner-1')}.getAttribute('aria-pressed') === 'true'"))
    check("the new learner starts with nothing passed, at level 1-1",
          count_text(page).startswith("0 of") and continue_to(page) == "/learn/moves-1", count_text(page))
    check("the first learner's progress is where it was", len((stored(page, PROGRESS) or {}).get("levels", {})) == 11)
    ben = page.eval(f"{T('learner-1')}.dataset.learner")
    store(page, f"{PROGRESS}.{ben}", passed("moves-1", last="moves-1"))
    page.eval(f"window.dispatchEvent(new StorageEvent('storage', {{ key: '{PROGRESS}.{ben}' }}))")
    page.wait(0.3)
    check("Ben's stars are his own", count_text(page).startswith("1 of") and continue_to(page) == "/learn/moves-2", count_text(page))
    click(page, T("learner-0"))
    page.wait(0.4)
    check("switching back shows Ann's", count_text(page).startswith("11 of"), count_text(page))
    click(page, T("learner-1"))
    page.wait(0.3)
    click(page, T("learners-rename"))
    type_name(page, "Benny")
    click(page, T("learners-ok"))
    page.wait(0.3)
    check("Rename changes the name", page.eval(f"{T('learner-1')}.textContent").endswith("Benny"))
    open_map(page)
    check("the learners and the one pressed are kept after a reload",
          page.eval(f"{T('learner-1')}.getAttribute('aria-pressed')") == "true" and count_text(page).startswith("1 of"))
    shot(page, "learners-1280")


def backup_and_restore(page):
    # A robot and the example mat, with a path on it.
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=30)
    click(page, T("robot-example"))
    page.until("(JSON.parse(localStorage.getItem('matpilot.robots.v1') ?? '{}').robots ?? []).length === 1", timeout=120)
    page.go(f"{BASE}/mats")
    page.until(f"!!{T('mat-example')}", timeout=30)
    click(page, T("mat-example"))
    page.until("!!localStorage.getItem('matpilot.mats.open.v1')", timeout=120)
    mat_id = page.eval("localStorage.getItem('matpilot.mats.open.v1')")
    path = [{"kind": "straight", "mm": 300}, {"kind": "turn", "degrees": -90}]
    store(page, "matpilot.mats.paths.v1", {mat_id: path})
    open_map(page)

    click(page, T("backup-save"))
    page.until(f"!!{T('backup-whose')}")
    check("with two learners, Back up asks whose", True)
    click(page, T("backup-all"))
    file = downloaded("matpilot-backup-", timeout=60)
    check("Back up everything downloads one file", file is not None)
    if not file:
        return
    with open(file, encoding="utf-8") as handle:
        data = json.load(handle)
    check("the backup holds both learners, the robot and the mat with its path",
          [each["name"] for each in data["learners"]] == ["Ann", "Benny"] and len(data["robots"]) == 1
          and len(data["mats"]) == 1 and data["mats"][0]["path"] == path,
          {k: len(v) if isinstance(v, list) else v for k, v in data.items()})
    click(page, T("backup-save"))
    page.until(f"!!{T('backup-whose')}")
    click(page, T("backup-current"))
    one = downloaded("matpilot-backup-Benny", timeout=60)
    check("Only one learner: the file is named for them", one is not None, sorted(os.listdir(DOWNLOADS)))

    # A cleared browser: nothing left but the backup file. The database is deleted from a page
    # that has not opened it (the backup above did), so nothing holds it open.
    page.go(f"{BASE}/")
    page.eval("localStorage.clear()")
    page.eval("new Promise((done) => { const r = indexedDB.deleteDatabase('matpilot'); r.onsuccess = r.onerror = r.onblocked = () => done(true); })")
    open_map(page)
    check("a cleared browser has one learner and nothing passed", page.eval(f"!{T('learner-1')}") and count_text(page).startswith("0 of"))
    page.set_file("backup-input", file)
    page.until(f"!!{T('backup-summary')} || !!{T('backup-note')}", timeout=60)
    summary = page.eval(f"{T('backup-summary')}?.textContent ?? {T('backup-note')}?.textContent")
    check("the backup is summed up before anything changes",
          "Ann: 11 levels passed" in summary and "Benny: one level passed" in summary and "Robots: 1" in summary
          and "Mats: 1, 1 of them with a path" in summary, summary)
    shot(page, "restore-summary")
    check("nothing has changed yet", page.eval(f"!{T('learner-1')}"))
    click(page, T("backup-restore-now"))
    page.until(f"!!{T('backup-note')}", timeout=180)
    note = page.eval(f"{T('backup-note')}.textContent")
    check("Restore says what it did", "Restored" in note, note)
    check("both learners are back, Ann in the empty learner's place",
          page.eval(f"{T('learner-0')}.textContent.endsWith('Ann') && {T('learner-1')}.textContent.endsWith('Benny')"))
    check("Ann's stars are back", count_text(page).startswith("11 of"), count_text(page))
    robots = (stored(page, "matpilot.robots.v1") or {}).get("robots", [])
    check("the robot is back", len(robots) == 1)
    mats = page.eval("""new Promise((done) => { const r = indexedDB.open('matpilot');
      r.onsuccess = () => { try { const q = r.result.transaction('mats').objectStore('mats').getAll();
        q.onsuccess = () => done(q.result.map((m) => m.id)); q.onerror = () => done([]); } catch { done([]); } };
      r.onerror = () => done([]); })""")
    check("the mat is back, with its path", mats == [mat_id] and (stored(page, "matpilot.mats.paths.v1") or {}).get(mat_id) == path, mats)
    # Restoring the same file again adds nothing.
    page.set_file("backup-input", file)
    page.until(f"!!{T('backup-summary')}", timeout=60)
    click(page, T("backup-restore-now"))
    page.until(f"!!{T('backup-note')} && {T('backup-note')}.textContent.includes('Restored')", timeout=180)
    check("restoring it twice adds nothing", page.eval(f"!{T('learner-2')}") and len((stored(page, "matpilot.robots.v1") or {}).get("robots", [])) == 1,
          page.eval(f"{T('backup-note')}.textContent"))
    # A file that is not a backup is refused.
    junk = os.path.join(DOWNLOADS, "not-a-backup.json")
    with open(junk, "w", encoding="utf-8") as handle:
        json.dump({"format": "matpilot-learn-progress", "version": 1, "levels": {}}, handle)
    page.set_file("backup-input", junk)
    page.until(f"!!{T('backup-note')} && {T('backup-note')}.textContent.includes('not a MatPilot backup')", timeout=30)
    check("a progress file is refused as a backup, and the note says where it goes", True)

    # Remove a learner: asked first. The browser's own dialog would hold the click, so the
    # question is answered here, first No, then Yes.
    click(page, T("learner-1"))
    page.wait(0.3)
    page.eval("window.__questions = []; window.confirm = (text) => { window.__questions.push(text); return window.__questions.length > 1; }")
    click(page, T("learners-remove"))
    check("Remove asks first, naming the learner", "Benny" in (page.eval("window.__questions[0]") or ""), page.eval("window.__questions"))
    check("No keeps the learner", page.eval(f"!!{T('learner-1')}"))
    click(page, T("learners-remove"))
    page.wait(0.5)
    check("after Remove, one learner, and their stars are gone from this browser",
          page.eval(f"!{T('learner-1')}") and page.eval(
              f"Object.keys(localStorage).filter((k) => k.startsWith('{PROGRESS}.')).length") == 0)


def not_kept(page):
    # Count the browser's asking to keep the storage, before the page's own code runs.
    counter = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": """
      window.__asked = 0;
      if (navigator.storage) {
        const ask = navigator.storage.persist.bind(navigator.storage);
        Object.defineProperty(navigator.storage, 'persist', { value: () => { window.__asked += 1; return ask(); } });
        // Not kept for good yet, as on a first visit (a local test site may already be).
        Object.defineProperty(navigator.storage, 'persisted', { value: async () => false });
      }"""})
    page.eval("localStorage.clear()")
    open_map(page)
    check("nothing asks the browser to keep the storage as the page opens", page.eval("window.__asked") == 0)
    click(page, T("learners-add"))
    type_name(page, "Cam")
    click(page, T("learners-ok"))
    page.wait(0.5)
    click(page, T("learners-rename"))
    type_name(page, "Camille")
    click(page, T("learners-ok"))
    page.wait(0.5)
    # navigator.storage exists only in a secure context: https, or this computer's own address
    # (127.0.0.1). Against another computer's http address there is nothing to ask.
    check("the first save after a press asks the browser once", page.eval("window.__asked") == 1,
          page.eval("window.__asked") if page.eval("isSecureContext")
          else "not a secure context (no navigator.storage): serve on 127.0.0.1 or https")

    # A browser that keeps nothing (storage full, or turned off).
    page.eval("Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }")
    check("no notice while everything is kept", page.eval(f"!{T('keep-notice')}"))
    click(page, T("learners-add"))
    type_name(page, "Dee")
    click(page, T("learners-ok"))
    page.until(f"!!{T('keep-notice')}", timeout=10)
    text = page.eval(f"{T('keep-notice')}.textContent")
    check("the notice names the Learn progress and says what to do",
          "did not keep your Learn progress" in text and "private window" in text, text)
    check("the learner added still shows while the page is open", page.eval(f"{T('learner-2')}?.textContent.endsWith('Dee')"))
    shot(page, "keep-notice-learn")
    click(page, T("keep-notice-ok"))
    page.wait(0.3)
    check("OK puts the notice away", page.eval(f"!{T('keep-notice')}"))
    click(page, T("learners-rename"))
    type_name(page, "Deedee")
    click(page, T("learners-ok"))
    page.wait(0.4)
    check("the same kind of work is not said again on the page", page.eval(f"!{T('keep-notice')}"))
    # The Robots page: the notice says to save a file.
    page.go(f"{BASE}/robot")
    page.until(f"!!{T('robot-example')}", timeout=30)
    page.eval("Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }")
    click(page, T("robot-example"))
    page.until(f"!!{T('keep-notice')}", timeout=120)
    text = page.eval(f"{T('keep-notice')}.textContent")
    check("on the Robots page the notice says Save, then Save to this computer",
          "your robots" in text and "Save to this computer" in text, text)
    shot(page, "keep-notice-robots")
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": counter["identifier"]})


def looks(page):
    """The map's top in each size, theme and language, with nothing scrolling sideways."""
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    store(page, LEARNERS, {"list": [{"id": "first", "name": "Ann"}, {"id": "b2n", "name": "Ben"}], "current": "first"})
    store(page, PROGRESS, passed("moves-1", "moves-2", last="moves-2"))
    for locale in ("en", "th"):
        page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
        for scheme in ("light", "dark"):
            page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
            for width, height in ((1366, 768), (1280, 800), (390, 844)):
                page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
                open_map(page)
                wide = page.eval("document.documentElement.scrollWidth - window.innerWidth")
                check(f"{locale} {scheme} {width}x{height}: nothing scrolls sideways", wide <= 0, wide)
                page.eval(f"{T('learners')}.scrollIntoView({{ block: 'start' }})")
                page.wait(0.3)
                shot(page, f"map-{locale}-{scheme}-{width}x{height}")
        if locale == "th":
            check("Thai: the picker and unit 0's note are in Thai",
                  "ใครกำลังเรียนอยู่" in page.eval(f"{T('learners')}.textContent")
                  and "มีหุ่นยนต์แล้วใช่ไหม" in page.eval(f"{T('learn-optional-note-build')}.textContent"))
            check("Thai: the building guide is named in Thai",
                  "คู่มือการต่อหุ่น" in page.eval(f"{T('learn-building-guide')}.textContent"))
            check("Thai: the button says เล่นต่อ", page.eval(f"{T('learn-continue')}.textContent.trim()") == "เล่นต่อ")
    page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9372"))
    profile = tempfile.mkdtemp(prefix="start-and-keep-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Page.setDownloadBehavior", {"behavior": "allow", "downloadPath": DOWNLOADS})
        start_and_carry_on(page)
        learners(page)
        backup_and_restore(page)
        not_kept(page)
        looks(page)
        errors = [e for e in page.errors() if "QuotaExceededError" not in e]
        check("no console errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
        shutil.rmtree(DOWNLOADS, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS}")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
