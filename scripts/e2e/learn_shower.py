#!/usr/bin/env python3
"""End-to-end check of the project "Too hot! Too cold!" (on trial, docs/adr/0033-projects-in-learn.md;
src/lib/learn/projects/too-hot-too-cold.ts, the `stays` goal in src/lib/learn/check.ts), on the built
site, in headless Chromium, each level at 1280 px in English and at 390 px in Thai:

- the map: project 10 after project 9, called a trial, with its five pictures; the course still
  counts 180; its page has no video link;
- P10-1 to P10-4 as a child meets them: the program given (P10-3: the one from the level before) does
  not pass, and the page says the robot came to the green and did not stay, not that the run was
  stopped; the pipe's stack is there and locked: its numbers do not open and it cannot be deleted;
- the program is put right and passes with three stars: P10-1 with a "wait" dragged from the toolbox
  and made longer, as its 0.1 s is too short (at 390 px typed in the Python), P10-2 with its numbers
  changed on their blocks; P10-3, which starts empty, and P10-4 open with their program kept in the
  browser, as a child's own is after a reload;
- the pipe's blocks count the same edited as Python: the stars say the level's fewest, no fewer;
- a natural wrong idea on P10-4 (the big step on white too) does not pass;
- Watch how to pass opens and plays on P10-1 to P10-4;
- P10-5, where the AI is right: No is asked again, Yes passes it with the reason;
- nothing scrolls sideways, no page errors, and no request to another origin.

It uses learn_ai_answer.py's steps for the judge level, for a number on a block and for the Python.

Usage: learn_shower.py http://127.0.0.1:3399 [LEVEL ...]
CHROME names the browser; E2E_PORT, E2E_SHOTS.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import learn_ai_answer as steps  # noqa: E402

dp, T, BASE = steps.dp, steps.T, steps.BASE
check, text, attr, shot, run, kept = steps.check, steps.text, steps.attr, steps.shot, steps.run, steps.kept
PROJECT = "too-hot-too-cold"
BEST = {"shower-1": 14, "shower-2": 17, "shower-3": 18, "shower-4": 18}
SAYS = {
    "en": {"stay": "but it did not stay", "stopped": "was stopped after", "passed": "stayed there", "why": "Why:",
           "right": "You judged right!", "was": "The AI was right"},
    "th": {"stay": "แต่ไม่ได้อยู่ต่อ", "stopped": "ถูกหยุด", "passed": "อยู่ตรงนั้นจนจบ", "why": "เพราะอะไร:",
           "right": "คุณตัดสินถูก!", "was": "รอบนี้ AI ถูก"},
}


def the_map(page):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.go(f"{BASE}/learn")
    row, before = T(f"learn-project-{PROJECT}"), T("learn-project-two-plans")
    page.until(f"!!{row} && !!{T(f'learn-project-continue-{PROJECT}')}", timeout=30)
    said = text(page, row)
    check("the map: P10 comes after P9", page.eval(f"!!({before}.compareDocumentPosition({row}) & 4)") and "P10" in said, said)
    check("it is on trial, and from no video", "On trial" in said and "From the video" not in said, said)
    pictures = page.eval(f"""Promise.all([...{row}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("its five levels have their pictures", len(pictures) == 5 and all(pictures), pictures)
    check("the course still counts 180", text(page, T("learn-count")).startswith("0 of 180 levels passed"), text(page, T("learn-count")))
    page.eval(f"{row}.scrollIntoView({{ block: 'center' }})")
    page.wait(1)
    shot(page, "map")
    page.go(f"{BASE}/learn/projects/{PROJECT}")
    page.until(f"!!{T('learn-project-page')}", timeout=30)
    said = text(page, T("learn-project-page"))
    check("its page: on trial, and no video link", "On trial" in said and not page.eval(f"!!{T('video-link')}"), said[:200])
    shot(page, "project-page")


def fresh(page, level, locale):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(steps.LOCALE)}, {json.dumps(locale)})")
    page.go(f"{BASE}/learn/{level}")
    opened(page)


def opened(page):
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled"
               " && !!document.querySelector('.learn-workspace .blocklyDraggable')", timeout=180)
    page.wait(1)


def the_pipe(page, name):
    """The pipe's stack: in the program, and nothing in it opens."""
    drawn = page.eval("""[...document.querySelectorAll('.learn-workspace .blocklyBlockCanvas')]
      .find((canvas) => !canvas.closest('.blocklyFlyout')).textContent.replace(/\\u00a0/g, ' ')""")
    check(f"{name}: the pipe is beside the program", "water" in drawn and "≠" in drawn, drawn)
    bring(page, steps.number(page, 0))
    shot(page, f"{name.replace(' ', '-')}-pipe")
    check(f"{name}: and is locked: its 0 does not open", not steps.open_number(page, 0))


PROGRAM = "document.querySelector('.learn-workspace svg.blocklySvg .blocklyBlockCanvas')"


def bring(page, element):
    """Scrolls the blocks with the mouse wheel until `element`, in the program, is in their middle."""
    for _ in range(4):
        page.eval(f"{T('learn-workspace')}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.2)
        space, box = page.rect(T("learn-workspace")), page.rect(element)
        away = box[1] + box[3] / 2 - space[1] - space[3] / 2
        if abs(away) < 0.2 * space[3]:
            return
        # Over the blocks, not over the toolbox at their side (or, on a phone, above them).
        page.send("Input.dispatchMouseEvent", {"type": "mouseWheel", "x": space[0] + space[2] - 90, "y": space[1] + space[3] / 2,
                                               "deltaX": 0, "deltaY": away})
        page.wait(0.4)


def drag_wait(page):
    """P10-1: drags "wait" from the toolbox into the loop, under the "if"."""
    under = f"{PROGRAM}.querySelector('.controls_if > .blocklyPath')"
    bring(page, under)
    # By the word "wait": the number in it would open.
    wait = page.rect("[...document.querySelectorAll('.learn-workspace svg.blocklyFlyout .mp_wait_seconds .blocklyText')]"
                     ".find((t) => t.textContent.trim() === 'wait')")
    under = page.rect(under)
    if not wait or not under:
        return f"wait {wait}, if {under}"
    dp.drag(page, (wait[0] + wait[2] / 2, wait[1] + wait[3] / 2), (under[0] + wait[2] / 2 + 8, under[1] + under[3] + 14), steps=14)
    page.wait(0.8)
    return ""


def mend(page, old, new):
    """Changes a number on its block, brought into sight first."""
    bring(page, steps.number(page, old))
    return steps.mend(page, old, new)


def number(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def tap(colour, by):
    """"if colour sensor D sees …: change pipe by …"."""
    return {"type": "controls_if", "inputs": {
        "IF0": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "D", "COLOR": colour}}},
        "DO0": {"block": {"type": "math_change", "fields": {"VAR": {"id": "pipe"}}, "inputs": {"DELTA": number(by)}}}}}


def with_program(page, level, *blocks):
    """Puts a loop of these blocks in the level's program as the browser keeps it, beside the pipe
    the level gave, and opens the level again."""
    stored = f"JSON.parse(localStorage.getItem({json.dumps(steps.PROGRESS)}))"
    page.until(f"!!{stored}?.levels?.[{json.dumps(level)}]?.program", timeout=20)
    progress = page.eval(stored)
    program = progress["levels"][level]["program"]
    pipe = next(each["id"] for each in program["variables"] if each["name"] == "pipe")
    chain = None
    for block in reversed(json.loads(json.dumps(blocks).replace('{"id": "pipe"}', json.dumps({"id": pipe})))):
        chain = {**block, **({"next": {"block": chain}} if chain else {})}
    start = next(block for block in program["blocks"]["blocks"] if block["type"] == "mp_program")
    start["next"] = {"block": {"type": "mp_forever", "inputs": {"DO": {"block": chain}}}}
    page.eval(f"localStorage.setItem({json.dumps(steps.PROGRESS)}, {json.dumps(json.dumps(progress))})")
    page.go(f"{BASE}/learn/{level}")
    opened(page)


def fails(page, name, locale, level, width, called):
    out = run(page)
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
    shot(page, f"{level}-{locale}-{width}-{called}")
    said = SAYS[locale]
    check(f"{name}: {called}: no pass, and it says the robot did not stay", out["result"] == "fail" and said["stay"] in out["text"], out)
    check(f"{name}: {called}: the banner says so too, not that the run was stopped", said["stopped"] not in out["banner"], out["banner"])


def passes(page, name, locale, level, width):
    out = run(page)
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
    shot(page, f"{level}-{locale}-{width}-passed")
    progress = kept(page, level)
    check(f"{name}: put right, it passes with three stars", out["result"] == "pass" and progress.get("passed")
          and progress.get("stars") == 3, (out, progress.get("stars")))
    check(f"{name}: in the level's best number of blocks, {BEST[level]}", str(BEST[level]) in re.findall(r"\d+", out["text"]), out["text"])
    after = f"/learn/shower-{int(level[-1]) + 1}"
    check(f"{name}: Next goes on to {after}", attr(page, "learn-next", "href") == after, attr(page, "learn-next", "href"))
    check(f"{name}: nothing scrolls sideways at the end", steps.fits(page))


def play(page, level, locale, width):
    name = f"{level} {locale} {width}"
    steps.size(page, width)
    fresh(page, level, locale)
    shot(page, f"{level}-{locale}-{width}-open")
    the_pipe(page, name)
    # On a phone its button is below the blocks, and the panel draws only where it can be seen.
    page.eval(f"{T('learn-watch-open')}.scrollIntoView({{ block: 'center' }})")
    page.eval(f"{T('learn-watch-open')}.click()")
    panel = T("learn-watch")
    page.until(f"!!{panel}", timeout=20)
    page.eval(f"{panel}.scrollIntoView({{ block: 'center' }})")
    page.until(f"{panel}?.dataset.status === 'ready' && {panel}.querySelector('canvas')?.dataset.view === 'ready'", timeout=180)
    now, end = f"Number({panel}?.dataset.time ?? -1)", time.time() + 20
    first = page.eval(now)
    while page.eval(now) == first and time.time() < end:
        page.wait(0.3)
    check(f"{name}: Watch how to pass plays", page.eval(now) != first)
    page.wait(3)
    shot(page, f"{level}-{locale}-{width}-watch")
    page.eval(f"{T('learn-watch-close')}.click()")
    if level == "shower-1":
        fails(page, name, locale, level, width, "as-given")
        if width > 600:
            problem = drag_wait(page)
            # The toolbox's wait is 0.1 s: far too short, so the number is the child's to find.
            fails(page, name, locale, level, width, "short-wait")
            check(f"{name}: the wait is made longer on its block", mend(page, 0.1, 1))
        else:
            problem = steps.mend_python(page, ("pipe += 100", 1, ("pipe += 100", "await wait(1000)")))
        check(f"{name}: a wait is put into the loop", problem == "", problem)
    elif level == "shower-2":
        fails(page, name, locale, level, width, "as-given")
        check(f"{name}: both numbers are changed on their blocks", mend(page, 300, 100) and mend(page, -300, -100))
    elif level == "shower-3":
        out = run(page)
        check(f"{name}: with nothing built, no pass", out["result"] == "fail", out)
        with_program(page, level, tap("BLUE", 100), tap("RED", -100), {"type": "mp_wait_seconds", "inputs": {"SECONDS": number(2)}})
        the_pipe(page, name)
        fails(page, name, locale, level, width, "short-wait")
        check(f"{name}: the wait is made longer on its block", mend(page, 2, 4))
    elif level == "shower-4":
        out = run(page)
        page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
        shot(page, f"{level}-{locale}-{width}-as-given")
        check(f"{name}: as given, too slow, and the banner does not say the run was stopped",
              out["result"] == "fail" and SAYS[locale]["stopped"] not in out["banner"], out)
        wait = {"type": "mp_wait_seconds", "inputs": {"SECONDS": number(1.5)}}
        with_program(page, level, tap("BLUE", 300), tap("WHITE", 300), wait)
        fails(page, name, locale, level, width, "big-everywhere")
        with_program(page, level, tap("BLUE", 300), tap("WHITE", 100), wait)
    passes(page, name, locale, level, width)


def judged(page, locale, width):
    """P10-5: the AI is right. No is asked again; Yes passes it, with the reason."""
    level = "shower-5"
    name, said = f"{level} {locale} {width}", SAYS[locale]
    steps.size(page, width)
    steps.fresh(page, level, locale)
    shot(page, f"{level}-{locale}-{width}-open")
    check(f"{name}: Run waits for the answer", steps.off(page, "learn-run") is True)
    check(f"{name}: no Watch how to pass, which would tell", not page.eval(f"!!{T('learn-watch-open')} || !!{T('learn-watch')}"))
    steps.say(page, "no")
    out = run(page)
    shot(page, f"{level}-{locale}-{width}-doubted")
    if width > 600:
        seen = page.rect(T("mat-3d"))[3]
        check(f"{name}: after No, the 3D view keeps its room", seen >= 110, seen)
    check(f"{name}: after No, the AI was right, and it is asked again", out["judged"] == "doubted" and said["was"] in out["text"]
          and attr(page, "learn-judge", "data-asking") == "true", out)
    steps.say(page, "yes")
    out = run(page)
    page.eval(f"{T('learn-result')}.scrollIntoView({{ block: 'center' }})")
    shot(page, f"{level}-{locale}-{width}-passed")
    progress = kept(page, level)
    check(f"{name}: Yes passes it, three stars, with the reason", out["judged"] == "trusted" and progress.get("stars") == 3
          and said["right"] in out["text"] and said["why"] in out["text"], (out, progress.get("stars")))
    check(f"{name}: Next goes to the project's page", attr(page, "learn-next", "href") == f"/learn/projects/{PROJECT}", attr(page, "learn-next", "href"))
    check(f"{name}: nothing scrolls sideways", steps.fits(page))


def main():
    os.makedirs(steps.SHOTS, exist_ok=True)
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9379"))
    profile = tempfile.mkdtemp(prefix="learn-shower-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    started = time.time()
    try:
        page = dp.open_page(port)
        steps.size(page, 1280)
        only = sys.argv[2:]
        if not only:
            the_map(page)
        for locale, width in (("en", 1280), ("th", 390)):
            for level in ("shower-1", "shower-2", "shower-3", "shower-4"):
                if not only or level in only:
                    play(page, level, locale, width)
            if not only or "shower-5" in only:
                judged(page, locale, width)
        errors = page.errors()
        check("no page errors", not errors, "; ".join(errors[:5]))
        asked = {event["params"]["request"]["url"] for event in page.events if event.get("method") == "Network.requestWillBeSent"}
        others = sorted(url for url in asked if not url.startswith((f"{BASE}/", "data:", "blob:", "about:")))
        check(f"no request to another origin ({len(asked)} addresses asked for)", asked and not others, others[:5])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in steps.results if not r[1]]
    print(f"\nScreenshots in {steps.SHOTS} ({time.time() - started:.0f} s)")
    print(f"{len(steps.results) - len(failed)} of {len(steps.results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
