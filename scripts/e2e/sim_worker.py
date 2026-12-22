#!/usr/bin/env python3
"""End-to-end check of the simulation's Web Worker, closed off before a program runs
(src/lib/sim/lockdown.ts), and of what a run keeps (src/lib/sim/output.ts), on the built site in
headless Chromium:

- a Learn level's run reaches none of the worker's ways out from its Python (lockdown.ts's
  WAYS_OUT: this site's storage, the network, other workers), one robot's run and a team's, with
  and without the physics engine; the script says how many of those names this browser's workers
  have to begin with, so a check that looks for nothing does not pass;
- the same run goes on as before, and the robot drives;
- a program that prints far more than a run keeps ends as it should, its result is cut, and the
  page says so in English and in Thai; a program that prints a little says nothing of it.

The Python that looks is put in place of the level's own as the page hands the run to its worker:
the page itself never runs Python that is not made from blocks.

Usage: sim_worker.py http://127.0.0.1:3399   (CHROME names the browser)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
results = []

with open(os.path.join(HERE, "..", "..", "src", "lib", "sim", "lockdown.ts"), encoding="utf-8") as source:
    WAYS_OUT = re.search(r"WAYS_OUT: readonly string\[\] = names\(`([^`]*)`\)", source.read()).group(1).split()

# Whether each name is on the scope or on anything it inherits from, and what the scope gives for it.
# Looks only, and uses nothing.
LOOK = f"""import js
found = []
at = js.globalThis
while at is not None and at is not js.Object.prototype:
    for name in {json.dumps(WAYS_OUT)}:
        if js.Object.prototype.hasOwnProperty.call(at, name) and getattr(js.globalThis, name) is not None:
            found.append(name)
    at = js.Object.getPrototypeOf(at)
print('ways out', len(found), ' '.join(found))
print('reaches the language', js.Math.max(3, 4))
"""

# Keeps every run handed to a worker and its answer, and puts `window.__look` in front of the
# program's Python when it is set.
HOOK = """(() => {
  window.__runs = [];
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, ...rest) {
    if (!message || !(message.input || message.team)) return post.call(this, message, ...rest);
    const look = (input) => window.__look
      ? { ...input, files: input.files.map((f) => f.name === 'main.py' ? { ...f, code: window.__look + f.code } : f) }
      : input;
    const sent = message.team
      ? { ...message, team: message.team.map((each) => ({ ...each, input: look(each.input) })) }
      : { ...message, input: look(message.input) };
    const run = {};
    window.__runs.push(run);
    this.addEventListener('message', (event) => { run.answer = event.data; });
    return post.call(this, sent, ...rest);
  };
})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def workspace(*blocks):
    chained = None
    for block in reversed(blocks):
        chained = {**block, **({"next": {"block": chained}} if chained else {})}
    return {"blocks": {"languageVersion": 0, "blocks": [{"type": "mp_program", "x": 40, "y": 40, "next": {"block": chained}}]}}


def printing(times):
    return workspace({"type": "controls_repeat_ext", "inputs": {"TIMES": num(times), "DO": {"block": {
        "type": "mp_print", "inputs": {"VALUE": {"shadow": {"type": "text", "fields": {"TEXT": "hello"}}}}}}}})


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


def run_level(page, level, program, look=False, locale="en"):
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{locale}')")
    levels = {level: {"passed": False, "stars": 0, "blocks": None, "program": program}} if program else {}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps({'levels': levels}))})")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.eval(f"window.__runs = []; window.__look = {json.dumps(LOOK if look else '')}")
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(0.5)
    return page.eval("""window.__runs.map(({ answer }) => ({ ok: answer?.ok, message: answer?.message,
      robots: (answer?.result?.robots?.map((each) => each.result) ?? [answer?.result]).map((r) => r && ({
        end: r.end, cut: !!r.outputCut, events: r.events.length, first: r.events.slice(0, 2).map((e) => e.text),
        moved: Math.hypot(r.frames.at(-1).pose.xMm - r.frames[0].pose.xMm, r.frames.at(-1).pose.yMm - r.frames[0].pose.yMm) })) }))""")


def looks(name, runs, robots):
    """A run whose Python looked for the ways out, and then drove as its blocks say."""
    first = runs[0] if runs else {}
    found = [each["first"] for each in first.get("robots", []) if each]
    check(f"{name}: no way out of the worker from its Python",
          len(found) == robots and all(each == ["ways out 0 ", "reaches the language 4"] for each in found),
          json.dumps(first))
    check(f"{name}: and the run goes on, the robot driving",
          first.get("ok") and all(each["end"]["reason"] == "finished" for each in first["robots"])
          and any(each["moved"] > 50 for each in first["robots"]), json.dumps(first))


def run(page):
    # A worker of the script's own, to see what this browser gives one: from a page with no meta CSP.
    page.go(f"{BASE}/robots.txt")
    there = page.eval(f"""new Promise((done) => {{
      const worker = new Worker(URL.createObjectURL(new Blob([
        `postMessage(${{JSON.stringify({json.dumps(WAYS_OUT)})}}.filter((name) => globalThis[name] !== undefined))`])));
      worker.onmessage = (event) => done(event.data);
      worker.onerror = () => done(null);
      setTimeout(() => done(null), 8000);
    }})""")
    if there is None:
        print("SKIP which ways out this browser's workers have: this host's CSP header allows no such worker")
    else:
        print(f"This browser's workers have {len(there)} of the {len(WAYS_OUT)} names: {' '.join(there)}")
        check("a worker of this browser has ways out to close", {"caches", "indexedDB", "fetch", "WebSocket", "Worker"} <= set(there))
    page.send("Page.addScriptToEvaluateOnNewDocument", {"source": HOOK})

    looks("a level with nothing to push", run_level(page, "moves-3", workspace(move(200)), look=True), 1)
    looks("a level with the physics engine", run_level(page, "claw-2", workspace(move(100)), look=True), 1)
    looks("two robots on one mat", run_level(page, "team-1", workspace(move(200)), look=True), 2)

    runs = run_level(page, "moves-3", printing(30000))
    first = runs[0]["robots"][0] if runs and runs[0].get("ok") else {}
    check("a program that prints 30,000 lines runs to its end, and 20,000 are kept",
          first.get("end") == {"reason": "finished"} and first.get("cut") and first.get("events") == 20000, json.dumps(runs)[:400])
    english = page.eval(f"{T('run-output-cut')}?.textContent ?? ''")
    check("the page says that only the first part is kept", "only the first part of it is kept" in english, english)
    run_level(page, "moves-3", printing(30000), locale="th")
    thai = page.eval(f"{T('run-output-cut')}?.textContent ?? ''")
    check("…and in Thai", "จึงเก็บไว้แค่ส่วนแรก" in thai, thai)
    runs = run_level(page, "moves-3", printing(30))
    check("a program that prints 30 lines keeps them all, and the page says nothing of it",
          runs[0]["robots"][0]["events"] == 30 and not page.eval(f"!!{T('run-output-cut')}"), json.dumps(runs)[:300])


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9381"))
    profile = tempfile.mkdtemp(prefix="sim-worker-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run(page)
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
