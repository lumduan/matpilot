#!/usr/bin/env python3
"""End-to-end check of where a child starts on the Learn map, learners, the backup of everything
and the notice for work the browser did not keep (ADR 0031), on the built site, in headless
Chromium:

- Start opens level 1-1 with nothing played, and unit 0 is marked optional, with the claw robot's
  building guide one press away, in English and Thai;
  after a run on level 1-2, Carry on goes back to it; with unit 1 passed, Carry on goes to 2-1;
- who is learning: the progress kept before is the first learner's, with the certificate's name;
  + adds a learner, a drawn face and a name (the name may stay empty); switching; the menu of the
  one learning: another face or name, their stars as a file, Remove (asked first, greyed with one
  learner left); each learner's stars are their own, and the certificate names the learner;
- a face: twelve ready ones, or one's own from five rows of parts, kept after a reload and in a
  backup; with more than eight learners the rest are behind "+N";
- the top of the map is two pictures to press, the next level and Make a level, with few words;
  the words for grown-ups are at its end;
- the progress file is named for the learner and names them;
- Back up (Only one / Every learner), then Restore into a cleared browser: the summary,
  then the learners, their stars, a robot and the example mat with its path come back;
- the Blocks page's program (three tabs and its robot) and the Python of the Program & Monitor page
  go in the backup, no token or key does, and both come back in a cleared browser; where a page
  has a program of its own, nothing is replaced: the choice is to open the backup's on the Blocks
  page, which asks, or to save it as a file; the choice in both languages, on a phone and wide;
- a browser that will not keep anything: the notice names the work, says what to do, and goes
  with OK, on the Learn, Robots and Program & Monitor pages; the browser is asked to keep the storage once, at the first save after a press;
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
TABS = "matpilot.blocks.tabs.v2"
META = "matpilot.blocks.program.v1"
MADE = "matpilot.blocks.python.v1"  # the Python the Blocks page last made
PYTHON = "matpilot.program.source.v1"
OWN_PYTHON = 'print("my own Python")\n'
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


def start_word(page):
    return page.eval(f"{T('learn-continue-word')}.textContent.trim()")


def menu(page, item):
    """Presses `item` in the menu of the one learning, which opens at a press on their face."""
    if not page.eval(f"!!{T('learner-menu')}"):
        click(page, "document.querySelector('.learner-chip[aria-pressed=true]')")
        page.until(f"!!{T('learner-menu')}", timeout=5)
    click(page, T(item))


def add(page, name):
    click(page, T("learners-add"))
    page.until(f"!!{T('learners-name')}", timeout=5)
    if name:
        type_name(page, name)
    click(page, T("learners-ok"))
    page.until("!document.querySelector('dialog[open]')", timeout=5)
    page.wait(0.3)


def rename(page, name):
    menu(page, "learners-change")
    page.until(f"!!{T('learners-name')}", timeout=5)
    type_name(page, name)
    click(page, T("learners-ok"))
    page.until("!document.querySelector('dialog[open]')", timeout=5)
    page.wait(0.3)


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
    check("Start, with nothing played", start_word(page) == "Start", start_word(page))
    check("Start opens level 1-1, not unit 0", continue_to(page) == "/learn/moves-1", continue_to(page))
    check("level 1-1 is the one marked next", page.eval(f"{T('learn-bubble-moves-1')}.dataset.state") == "current")
    top = json.loads(page.eval("""JSON.stringify((() => {
      const seen = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 1;
      const intro = document.querySelector('.learn-intro');
      const cards = [...intro.querySelectorAll('.learn-card:not(.today-card)')].map((el) => el.getBoundingClientRect());
      const walk = document.createTreeWalker(intro, NodeFilter.SHOW_TEXT);
      let words = '';
      while (walk.nextNode()) if (seen(walk.currentNode.parentElement)) words += ' ' + walk.currentNode.data;
      return { cards: cards.map((r) => [r.top, r.height]), next: intro.querySelector('.learn-card-next img').getAttribute('src'),
        words: words.trim().split(/\\s+/).length }; })())"""))
    check("the map opens with two pictures side by side: level 1-1's own, and Make a level",
          len(top["cards"]) == 2 and top["cards"][0] == top["cards"][1] and "moves-1" in top["next"], top)
    check("and with few words: fewer than 35 above the units", top["words"] < 35, top)
    check("the words for grown-ups come after every unit, project and level of one's own", page.eval(f"""(() => {{
      const g = {T('learn-grown-ups')}.getBoundingClientRect().top;
      return [...document.querySelectorAll('.learn-unit-row')].every((el) => el.getBoundingClientRect().bottom <= g); }})()"""))
    check("each unit says one short line", page.eval("""[...document.querySelectorAll('.learn-unit-row:not(.learn-own) .learn-unit-about')]
      .every((el) => el.textContent.trim().length > 0 && el.textContent.trim().length <= 60)"""))
    check("unit 0 is marked: no robot, skip it", page.eval(f"{T('learn-optional-build')}?.textContent") == "No robot? Skip it")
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
    check("the button says Carry on", start_word(page) == "Carry on", start_word(page))

    # Unit 1 passed, the review's case: Carry on goes to 2-1, not to unit 0.
    store(page, PROGRESS, passed(*UNIT_1, last="moves-11"))
    open_map(page)
    check("with unit 1 passed, Carry on goes to level 2-1", continue_to(page) == "/learn/loops-1", continue_to(page))
    # Progress from before this change (no level last played): the first not passed, unit 0 skipped.
    store(page, PROGRESS, passed("moves-1", "moves-2"))
    open_map(page)
    check("old progress carries on at the first level not passed, unit 0 skipped",
          continue_to(page) == "/learn/moves-3", continue_to(page))


def face(page, k):
    """Learner `k`'s face as drawn, without the ids React gives its colours."""
    return page.eval(f"{T(f'learner-{k}')}.querySelector('.learner-face').innerHTML.replace(/url\\(#[^)]*\\)|id=\"[^\"]*\"/g, '')")


def many_learners(page):
    """A class on one computer: eight faces, the one learning among them, and the rest a press away."""
    page.eval("localStorage.clear()")
    store(page, LEARNERS, {"list": [{"id": f"k{n}", "name": f"Child {n}"} for n in range(1, 13)], "current": "k11"})
    open_map(page)
    names = "[...document.querySelectorAll('.learner-name')].map((el) => el.textContent)"
    seen = page.eval(names)
    check("twelve learners: eight are shown, the one learning among them, and + 4",
          len(seen) == 8 and "Child 11" in seen and page.eval(f"{T('learners-more')}.textContent") == "+4", seen)
    click(page, T("learners-more"))
    page.wait(0.2)
    check("+4 shows them all", len(page.eval(names)) == 12 and page.eval(f"!{T('learners-more')}"))
    add(page, "")
    check("a learner without a name is Learner 13", page.eval(names)[-1] == "Learner 13", page.eval(names)[-1:])
    page.eval("localStorage.clear()")


def learners(page):
    page.eval("localStorage.clear()")
    # Before learners: one browser's progress and the certificate's name.
    store(page, PROGRESS, passed(*UNIT_1, last="moves-11"))
    page.eval("localStorage.setItem('matpilot.learn.name.v1', 'Ann')")
    open_map(page)
    check("the progress kept before is the first learner's, named as the certificate was",
          page.eval(f"{T('learner-0')}.textContent").endswith("Ann") and "11 of" in count_text(page), count_text(page))
    click(page, T("learner-0"))
    page.until(f"!!{T('learner-menu')}", timeout=5)
    check("Remove is greyed with one learner, and says why",
          page.eval(f"{T('learners-remove')}.disabled && {T('learners-remove')}.title.length > 0"))
    page.send("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
    page.wait(0.2)
    check("Escape closes the learner's menu", page.eval(f"!{T('learner-menu')}"))
    click(page, T("learner-0"))
    page.until(f"!!{T('learner-menu')}", timeout=5)
    page.click("document.querySelector('#unit-moves')")
    page.wait(0.2)
    check("so does a press outside it", page.eval(f"!{T('learner-menu')}"))
    click(page, T("learn-certificate-moves"))
    page.until(f"!!{T('learn-certificate')}")
    check("the certificate names the learner", page.eval(f"{T('learn-certificate-name')}.value") == "Ann")
    click(page, dp.by_text("button", "Close"))

    # The progress file names the learner.
    menu(page, "learn-save-progress")
    path = downloaded("matpilot-learn-progress")
    check("the progress file is named for the learner", path and os.path.basename(path) == "matpilot-learn-progress-Ann.json", path)
    if path:
        with open(path, encoding="utf-8") as handle:
            check("the progress file names the learner", json.load(handle).get("learner") == "Ann")

    # Add a learner: theirs is a fresh start.
    ann = face(page, 0)
    click(page, T("learners-add"))
    page.until(f"!!{T('face-ready')}", timeout=5)
    check("a new learner is offered twelve faces, one chosen that nobody here has, and a name",
          page.eval(f"{T('face-ready')}.querySelectorAll('button').length") == 12
          and page.eval(f"{T('face-ready')}.querySelectorAll('[aria-pressed=true]').length") == 1
          and page.eval(f"{T('face-big')}.innerHTML.replace(/url\\(#[^)]*\\)|id=\"[^\"]*\"/g, '')") != ann)
    click(page, T("face-ready-4"))
    type_name(page, "Ben")
    shot(page, "faces-ready")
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
    was = face(page, 1)
    menu(page, "learners-change")
    page.until(f"!!{T('learners-name')}", timeout=5)
    type_name(page, "Benny")
    click(page, T("face-mode"))
    page.until(f"!!{T('face-rows')}", timeout=5)
    rows = page.eval(f"[...{T('face-rows')}.children].map((row) => row.querySelectorAll('button').length)")
    check("a face of one's own is made from five rows: hair, extras, skin, hair colour, background", rows == [10, 5, 5, 6, 6], rows)
    for part, k in (("hair", 7), ("extra", 1), ("ground", 3)):
        click(page, T(f"face-{part}-{k}"))
    shot(page, "faces-own")
    click(page, T("learners-ok"))
    page.wait(0.3)
    curly = face(page, 1)
    check("the menu changes the name and the face", page.eval(f"{T('learner-1')}.textContent").endswith("Benny") and curly != was)
    kept = stored(page, LEARNERS)["list"][1].get("face")
    check("the face is kept as its parts, never a picture",
          kept == {"hair": "curly", "extra": "glasses", "skin": 2, "hairColour": 1, "ground": 3}, kept)
    open_map(page)
    check("the learners and the one pressed are kept after a reload",
          page.eval(f"{T('learner-1')}.getAttribute('aria-pressed')") == "true" and count_text(page).startswith("1 of"))
    check("the face too", face(page, 1) == curly)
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
    check("Benny's face is back with them", (stored(page, LEARNERS)["list"][1].get("face") or {}).get("hair") == "curly")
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
    menu(page, "learners-remove")
    check("Remove asks first, naming the learner", "Benny" in (page.eval("window.__questions[0]") or ""), page.eval("window.__questions"))
    check("No keeps the learner", page.eval(f"!!{T('learner-1')}"))
    menu(page, "learners-remove")
    page.wait(0.5)
    check("after Remove, one learner, and their stars are gone from this browser",
          page.eval(f"!{T('learner-1')}") and page.eval(
              f"Object.keys(localStorage).filter((k) => k.startsWith('{PROGRESS}.')).length") == 0)


def number(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def program_file(name, forward_mm):
    """A program with a function in a tab of its own, one tab empty, and its robot."""
    def tab(tab_name, *blocks):
        return {"name": tab_name, "workspace": {"blocks": {"languageVersion": 0, "blocks": list(blocks)}}}
    drive = {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": number(forward_mm)}}
    call = {"type": "mp_func_call", "fields": {"FUNC": "e2e-wave"}, "extraState": {"name": "wave", "inputs": []}}
    file = {"format": "matpilot-blocks", "version": 3, "name": name, "savedBy": "", "savedAt": "2026-12-27T00:00:00.000Z",
            "robot": dp.ROBOT, "python": [], "tabs": [
                tab("main", {"type": "mp_program", "x": 24, "y": 24, "next": dp.statements(drive, call)}),
                tab("arm", {"type": "mp_func_define", "id": "e2e-wave", "x": 24, "y": 24, "fields": {"NAME": "wave"},
                            "inputs": {"DO": dp.statements({"type": "mp_wait_seconds", "inputs": {"SECONDS": number(2)}})}}),
                tab("ideas")]}
    path = os.path.join(DOWNLOADS, f"e2e-{forward_mm}.matpilot.json")
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(file, handle)
    return path


def open_blocks(page):
    page.go(f"{BASE}/blocks")
    page.until(f"!!{T('load')} && !{T('load')}.disabled && !!localStorage.getItem('{MADE}')", timeout=60)
    page.wait(0.5)


def load_program(page, path):
    page.click(T("load"))
    page.until("!!document.querySelector('dialog[open]')")
    page.set_file("load-file-input", path)
    page.until("!document.querySelector('dialog[open]')", timeout=20)
    page.wait(0.8)


def blocks_program(page):
    """What the Blocks page has: its tabs, its name and robot, and the Python it makes."""
    meta = stored(page, META) or {}
    return {"tabs": (stored(page, TABS) or {}).get("tabs"), "name": meta.get("name"), "robot": meta.get("robot"),
            "python": (stored(page, MADE) or {}).get("files")}


def restore_file(page, file):
    """Restores on the Learn map; gives the summary shown first, and the note after."""
    open_map(page)
    page.set_file("backup-input", file)
    page.until(f"!!{T('backup-summary')}", timeout=60)
    summary = page.eval(f"{T('backup-summary')}.textContent")
    click(page, T("backup-restore-now"))
    page.until(f"!!{T('backup-note')}", timeout=60)
    return summary, page.eval(f"{T('backup-note')}.textContent")


def programs_in_the_backup(page):
    for old in glob.glob(os.path.join(DOWNLOADS, "matpilot-backup-*")):
        os.remove(old)
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    open_blocks(page)
    load_program(page, program_file("Harbour run", 300))
    mine = blocks_program(page)
    check("a program with three tabs and a robot is on the Blocks page",
          [tab["name"] for tab in mine["tabs"] or []] == ["main", "arm", "ideas"] and mine["name"] == "Harbour run"
          and (mine["robot"] or {}).get("id") == "r-docs" and len(mine["python"] or []) >= 2, mine)
    page.go(f"{BASE}/program")
    page.until(f"!!{T('code')}", timeout=30)
    page.click(T("code"))
    page.eval(f"{T('code')}.select()")
    page.send("Input.insertText", {"text": OWN_PYTHON})
    page.until(f"localStorage.getItem('{PYTHON}') === {json.dumps(OWN_PYTHON)}", timeout=10)
    # Made-up secrets where the real ones are kept: none may be in the file.
    for area in ("localStorage", "sessionStorage"):
        for key in ("matpilot.github.token.v1", "matpilot.ai.keys.v1", "matpilot.github.v1"):
            page.eval(f"{area}.setItem('{key}', JSON.stringify({{ repository: 'SECRET/robots', anthropic: 'SECRET', openai: 'SECRET' }}))")
    open_map(page)
    click(page, T("backup-save"))
    made = downloaded("matpilot-backup-", timeout=60)
    file = os.path.join(DOWNLOADS, "with-programs.json")
    os.rename(made, file)
    with open(file, encoding="utf-8") as handle:
        text = handle.read()
    data = json.loads(text)
    check("the backup holds the Blocks page's program, tab by tab, with its name and robot",
          data["version"] == 3 and data["program"]["tabs"] == mine["tabs"] and data["program"]["name"] == "Harbour run"
          and data["program"]["robot"]["id"] == "r-docs", data.get("program"))
    check("and the Python of the Program & Monitor page", data.get("python") == OWN_PYTHON, data.get("python"))
    check("no token, key or repository is in the backup", "SECRET" not in text)

    # Another browser, whose Blocks page was opened: only the starter program is there.
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear(); sessionStorage.clear()")
    open_blocks(page)
    fresh = blocks_program(page)  # its name is kept only once it is changed
    check("a cleared browser opens the Blocks page with the starter program",
          len(fresh["tabs"] or []) == 1 and "mp_plot" in json.dumps(fresh["tabs"]) and fresh["name"] in (None, "My program"), fresh)
    open_map(page)
    click(page, T("backup-save"))
    empty = downloaded("matpilot-backup-", timeout=60)
    with open(empty, encoding="utf-8") as handle:
        starter = json.load(handle)
    check("the starter program, nobody's work, is not in a backup, which an older MatPilot can still open",
          "program" not in starter and "python" not in starter and starter["version"] == 2, sorted(starter))
    os.remove(empty)
    summary, note = restore_file(page, file)
    check("the summary names the program, and the Python",
          "The program on the Blocks page: “Harbour run”" in summary and "Python on the Program & Monitor page" in summary, summary)
    check("Restore puts both on their pages, and says so",
          "“Harbour run” is on the Blocks page" in note and "The Python is on the Program & Monitor page" in note
          and page.eval(f"!{T('backup-program')} && !{T('backup-python')}"), note)
    shot(page, "restore-programs-put")
    open_blocks(page)
    check("the program is on the Blocks page: the same tabs, name, robot and Python", blocks_program(page) == mine,
          blocks_program(page))
    check("its tabs are shown", page.eval("[...document.querySelectorAll('.block-tab-name')].map((t) => t.textContent.trim()).join()") == "main,arm,ideas",
          page.eval("[...document.querySelectorAll('.block-tab-name')].map((t) => t.textContent.trim()).join()"))
    shot(page, "restored-blocks-page")
    page.go(f"{BASE}/program")
    page.until(f"{T('code')}?.value === {json.dumps(OWN_PYTHON)}", timeout=30)
    check("the Python is on the Program & Monitor page", True)
    _, note = restore_file(page, file)
    check("restoring it again asks nothing", page.eval(f"!{T('backup-program')} && !{T('backup-python')}") and "Other things added: 0." in note, note)

    # Programs of their own on both pages: nothing is replaced.
    open_blocks(page)
    load_program(page, program_file("Other", 111))
    theirs = blocks_program(page)
    page.eval(f"localStorage.setItem('{PYTHON}', 'print(\"theirs\")')")
    restore_file(page, file)
    page.until(f"!!{T('backup-program')} && !!{T('backup-python')}", timeout=10)
    text = page.eval(f"{T('backup-program')}.textContent")
    check("a program that is there is not replaced: the backup's is named, with a choice",
          "“Harbour run”" in text and blocks_program(page)["tabs"] == theirs["tabs"] and blocks_program(page)["name"] == "Other"
          and page.eval(f"localStorage.getItem('{PYTHON}')") == 'print("theirs")', text)
    for name, test_id, wanted in (("program", "backup-program", "Harbour run.matpilot.json"), ("Python", "backup-python", "matpilot-program.py")):
        click(page, T(f"{test_id}-save"))
        page.until(f"!!{T(f'{test_id}-note')}", timeout=20)
        saved = downloaded(wanted)
        content = open(saved, encoding="utf-8").read() if saved else ""
        good = content == OWN_PYTHON if test_id == "backup-python" else content and json.loads(content)["tabs"] == mine["tabs"]
        check(f"Save it as a file saves the {name}", good and wanted in page.eval(f"{T(f'{test_id}-note')}.textContent"), saved)
    for locale in ("en", "th"):
        page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
        for scheme, width, height in (("light", 1280, 800), ("dark", 1280, 800), ("light", 390, 844)):
            page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": scheme}]})
            page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
            open_map(page)
            page.set_file("backup-input", file)
            page.until(f"!!{T('backup-summary')}", timeout=60)
            page.eval(f"{T('backup-save')}.scrollIntoView({{ block: 'start' }})")
            shot(page, f"backup-holds-{locale}-{scheme}-{width}")
            click(page, T("backup-restore-now"))
            page.until(f"!!{T('backup-program')} && !!{T('backup-python')}", timeout=60)
            wide = page.eval("document.documentElement.scrollWidth - window.innerWidth")
            check(f"{locale} {scheme} {width}: the choice fits, nothing scrolls sideways", wide <= 0, wide)
            page.eval(f"{T('backup-note')}.scrollIntoView({{ block: 'start' }})")
            page.wait(0.3)
            shot(page, f"backup-choice-{locale}-{scheme}-{width}")
        if locale == "th":
            check("Thai: the choice is in Thai", "เปิดในหน้าบล็อก" in page.eval(f"{T('backup-program')}.textContent"))
    page.eval("localStorage.setItem('matpilot.locale.v1', 'en')")
    page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    page.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})
    restore_file(page, file)
    page.until(f"!!{T('backup-program-open')}", timeout=10)
    click(page, T("backup-program-open"))
    page.until(f"!!{T('from-learn')}", timeout=60)
    text = page.eval(f"{T('from-learn')}.textContent")
    check("Open it on the Blocks page: that page asks, with the old program still open",
          "From your backup" in text and "“Harbour run”" in text and blocks_program(page)["name"] == "Other", text)
    shot(page, "from-backup-asks")
    page.click(T("from-learn-open"))
    page.until(f"!!{T('opened-notice')}", timeout=20)
    page.wait(0.6)
    check("Open it opens the backup's program", blocks_program(page) == mine and "from your backup" in page.eval(f"{T('opened-notice')}.textContent"),
          blocks_program(page))
    page.click(T("notice-undo"))
    page.wait(0.8)
    check("Undo brings the old program back", blocks_program(page) == theirs, blocks_program(page))
    page.eval("localStorage.clear(); sessionStorage.clear()")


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
    add(page, "Cam")
    rename(page, "Camille")
    # navigator.storage exists only in a secure context: https, or this computer's own address
    # (127.0.0.1). Against another computer's http address there is nothing to ask.
    check("the first save after a press asks the browser once", page.eval("window.__asked") == 1,
          page.eval("window.__asked") if page.eval("isSecureContext")
          else "not a secure context (no navigator.storage): serve on 127.0.0.1 or https")

    # A browser that keeps nothing (storage full, or turned off).
    page.eval("Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }")
    check("no notice while everything is kept", page.eval(f"!{T('keep-notice')}"))
    add(page, "Dee")
    page.until(f"!!{T('keep-notice')}", timeout=10)
    text = page.eval(f"{T('keep-notice')}.textContent")
    check("the notice names the Learn progress and says what to do",
          "did not keep your Learn progress" in text and "private window" in text, text)
    check("the learner added still shows while the page is open", page.eval(f"{T('learner-2')}?.textContent.endsWith('Dee')"))
    shot(page, "keep-notice-learn")
    click(page, T("keep-notice-ok"))
    page.wait(0.3)
    check("OK puts the notice away", page.eval(f"!{T('keep-notice')}"))
    rename(page, "Deedee")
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
    # The Program & Monitor page, which has no Save: the notice says to copy the Python.
    page.go(f"{BASE}/program")
    page.until(f"!!{T('code')}", timeout=30)
    page.click(T("code"))
    page.send("Input.insertText", {"text": "# kept\n"})
    page.wait(0.4)
    check("no notice on the Program & Monitor page while the Python is kept",
          page.eval(f"!{T('keep-notice')} && localStorage.getItem('{PYTHON}').includes('# kept')"))
    page.eval("Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }")
    page.send("Input.insertText", {"text": "# lost\n"})
    page.until(f"!!{T('keep-notice')}", timeout=20)
    text = page.eval(f"{T('keep-notice')}.textContent")
    check("on the Program & Monitor page the notice names the Python and says to copy it",
          "did not keep your Python program" in text and "Copy the Python" in text and "Press Save" not in text, text)
    check("the Python typed is still on the page", page.eval(f"{T('code')}.value.includes('# lost')"))
    shot(page, "keep-notice-program")
    page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
    page.wait(0.5)
    box = page.rect(T("keep-notice"))
    check("on a phone the notice is wholly on the screen", page.eval(
        f"(() => {{ const r = {T('keep-notice')}.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }})()"), box)
    shot(page, "keep-notice-program-390")
    page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})
    click(page, T("keep-notice-ok"))
    page.wait(0.3)
    check("OK puts it away there too", page.eval(f"!{T('keep-notice')}"))
    page.eval("localStorage.clear()")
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
                shot(page, f"map-{locale}-{scheme}-{width}x{height}")
                click(page, T("learner-0"))
                page.until(f"!!{T('learner-menu')}", timeout=5)
                box = json.loads(page.eval(f"JSON.stringify((() => {{ const r = {T('learner-menu')}.getBoundingClientRect(); return [r.left, r.right, innerWidth]; }})())"))
                check(f"{locale} {scheme} {width}: the learner's menu is wholly in the window", box[0] >= 0 and box[1] <= box[2], box)
                shot(page, f"menu-{locale}-{scheme}-{width}")
                menu(page, "learners-change")
                page.until(f"!!{T('learner-dialog')}", timeout=5)
                shot(page, f"dialog-{locale}-{scheme}-{width}")
                page.click(dp.by_text("button", {"en": "Cancel", "th": "ยกเลิก"}[locale]))
                page.wait(0.2)
        if locale == "th":
            check("Thai: the picker's name and unit 0's word are in Thai",
                  "ใครกำลังเรียนอยู่" in page.eval(f"{T('learners')}.getAttribute('aria-label')")
                  and page.eval(f"{T('learn-optional-build')}.textContent") == "ไม่มีหุ่น ข้ามได้เลย")
            check("Thai: the building guide is named in Thai",
                  "คู่มือการต่อหุ่น" in page.eval(f"{T('learn-building-guide')}.textContent"))
            check("Thai: the button says เล่นต่อ", start_word(page) == "เล่นต่อ", start_word(page))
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
        programs_in_the_backup(page)
        many_learners(page)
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
