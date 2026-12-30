#!/usr/bin/env python3
"""End-to-end check of Projects in Learn (docs/adr/0033-projects-in-learn.md) and the link to a
project's video (docs/adr/0034-links-to-our-own-videos.md), on the built site, in headless
Chromium:

- the Learn map: the Projects part after unit 17 and before Your levels, its line saying projects
  do not count towards the course, project 1's row with "P1", "0 of 5", its five levels' bubbles
  with their pictures, Start and About this project; the course's count says 0 of 180 and its
  Start opens 1-1; the README's infographic still counts only the units' rows;
- /learn/projects lists the project; /learn/projects/lane-keeping has its four parts (The real
  thing, What you will program, What you need with unit 0's steps, For parents and teachers), the
  levels and Start;
- the video's link: greyed with "The video is coming" on the project's page and on a project level
  until the video is out, then a link in a new tab; no page asks YouTube for anything;
- a project level (P1-2): the place line "Project 1 · Staying in the lane", its number "P1-2", the
  top bar's link back to the project's page, no Make your own version; its solution passes in the
  page's simulation; then the project says "1 of 5" and Carry on goes to P1-3, while the course's
  count still says 0 of 180 and its button still says Start and opens 1-1; P1-5's Next leads back
  to the project's page;
- project 2, "Don't hit the car ahead" (ADR 0033, "As built: project 2's levels"): its row after
  project 1's with "P2", "0 of 5" and its five levels' pictures, its page with its four parts and
  Start, P2-2's place line and its solution passing in the page (it stops gently, close behind
  the parked car), and P2-3, two robots, robot A's solution following robot B in the page;
- project 3, "Where am I?" (ADR 0033, "As built: project 3's levels"): its row after project 2's
  with "P3", "0 of 5" and its five levels' pictures, its page with its four parts and Start, P3-1's
  solution passing in the page (it counts its way to the exit), and P3-3's on all three robots (a
  line whose place is known puts each one's count right);
- project 4, "Warehouse robots" (ADR 0033, "As built: project 4's levels"): its row after project
  3's with "P4", "0 of 5" and its five levels' pictures, its page with its four parts and Start,
  What you need saying one SPIKE Prime robot is enough, P4-1's solution passing in the page (it
  brings shelf B to the packer's tray by "drive to"), P4-3's on all three robots (the shelf's floor
  code puts each one's count right) and P4-4's on all six versions (the card says which aisle is
  booked);
- project 5, "Robots that talk" (ADR 0033, "As built: project 5's levels"): its row after project
  4's with "P5", "0 of 5" and its five levels' pictures, its page with its four parts and Start,
  What you need saying one SPIKE Prime robot is enough, and three of its two-robot levels passing in
  the page with robot B's own program: P5-1 on both versions (waiting for the bus's "clear"), P5-3
  on both (the rule at the stop line, within 8 s) and P5-4 on all three (a tie settled);
- project 6, "The robot vacuum" (ADR 0033, "As built: project 6's levels"): its row after project
  5's with "P6", "0 of 5" and its five levels' pictures, its page with its four parts and Start,
  What you need saying one SPIKE Prime robot is enough, P6-1's solution passing on all three mats
  (the touch sensor finds the cupboard), and P6-2's (by chance, its random numbers the same in
  every run): the floor's count starts at 0 of 81 and ends with the check's own number;
- project 7, "Two minutes" (ADR 0033, "As built: project 7's levels"): its row after project 6's
  with "P7", "0 of 5" and its five levels' pictures, its page with its four parts and Start, What
  you need saying one SPIKE Prime robot is enough, and its solutions passing in the page's
  simulation: P7-2 (three jobs in 26 s) after the program it starts with ran out of time, P7-3 on
  all three mats (the timer) and P7-4 (four jobs in 38 s, 100 points);
- the same pages in Thai, and at a phone's width nothing scrolls sideways; no page errors.

Usage: learn_projects.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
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
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-projects-shots-")
PROGRESS = "matpilot.learn.progress.v1"
LOCALE = "matpilot.locale.v1"
LEVELS = [f"lane-{n}" for n in range(1, 6)]
LEVELS_2 = [f"cruise-{n}" for n in range(1, 6)]
LEVELS_3 = [f"tunnel-{n}" for n in range(1, 6)]
LEVELS_4 = [f"shelf-{n}" for n in range(1, 6)]
LEVELS_5 = [f"crossing-{n}" for n in range(1, 6)]
LEVELS_6 = [f"vacuum-{n}" for n in range(1, 6)]
LEVELS_7 = [f"minutes-{n}" for n in range(1, 6)]
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def text(page, selector_js):
    return page.eval(f"({selector_js})?.textContent ?? null")


def num(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def solution_p1_2():
    """P1-2's solution: set gain to 0.5; repeat until D sees green: steer ((D reflection − 50) × gain)."""
    gain = {"id": "var-gain", "name": "gain"}
    reflection = {"type": "mp_sensor_reflection", "fields": {"PORT": "D"}}
    minus = {"type": "math_arithmetic", "fields": {"OP": "MINUS"},
             "inputs": {"A": {**num(0), "block": reflection}, "B": num(50)}}
    times = {"type": "math_arithmetic", "fields": {"OP": "MULTIPLY"},
             "inputs": {"A": {**num(0), "block": minus},
                        "B": {**num(0), "block": {"type": "variables_get", "fields": {"VAR": gain}}}}}
    steer = {"type": "mp_move_start_steering",
             "inputs": {"STEERING": {"shadow": {"type": "mp_steering", "fields": {"STEERING": 0}}, "block": times}}}
    loop = {"type": "controls_whileUntil", "fields": {"MODE": "UNTIL"},
            "inputs": {"BOOL": {"block": {"type": "mp_sensor_color_is", "fields": {"PORT": "D", "COLOR": "GREEN"}}},
                       "DO": {"block": steer}}}
    set_gain = {"type": "variables_set", "fields": {"VAR": gain}, "inputs": {"VALUE": num(0.5)}, "next": {"block": loop}}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": set_gain}}]},
        "variables": [{"name": "gain", "id": "var-gain"}]}


GAIN = {"id": "var-gain", "name": "gain"}


def gap_speed():
    """“set movement speed to ((distance sensor F distance (mm) − 60) × gain) %”."""
    minus = {"type": "math_arithmetic", "fields": {"OP": "MINUS"},
             "inputs": {"A": {**num(0), "block": {"type": "mp_sensor_distance", "fields": {"PORT": "F"}}}, "B": num(60)}}
    times = {"type": "math_arithmetic", "fields": {"OP": "MULTIPLY"},
             "inputs": {"A": {**num(0), "block": minus},
                        "B": {**num(0), "block": {"type": "variables_get", "fields": {"VAR": GAIN}}}}}
    return {"type": "mp_move_speed",
            "inputs": {"SPEED": {"shadow": {"type": "mp_percent", "fields": {"PERCENT": 50}}, "block": times}}}


def closer_60():
    return {"type": "mp_sensor_closer", "fields": {"PORT": "F"}, "inputs": {"DISTANCE": num(60)}}


def program_with_gain(first):
    """A program: set gain to 0.5, then `first`."""
    set_gain = {"type": "variables_set", "fields": {"VAR": GAIN}, "inputs": {"VALUE": num(0.5)}, "next": {"block": first}}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": set_gain}}]},
        "variables": [{"name": "gain", "id": "var-gain"}]}


def solution_p2_2():
    """P2-2's: repeat until closer than 60 mm: set the speed by the gap, start moving forward."""
    body = {**gap_speed(), "next": {"block": {"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}}}}
    return program_with_gain({"type": "controls_whileUntil", "fields": {"MODE": "UNTIL"},
                              "inputs": {"BOOL": {"block": closer_60()}, "DO": {"block": body}}})


def solution_p2_3():
    """P2-3's robot A: repeat forever: if closer than 60 mm, stop moving; else the speed by the gap, start moving."""
    go = {**gap_speed(), "next": {"block": {"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}}}}
    choose = {"type": "controls_if", "extraState": {"hasElse": True},
              "inputs": {"IF0": {"block": closer_60()}, "DO0": {"block": {"type": "mp_move_stop"}}, "ELSE": {"block": go}}}
    return program_with_gain({"type": "mp_forever", "inputs": {"DO": {"block": choose}}})


def count_to(x, lines=()):
    """Project 3's: keep track of where I am (x 150, y 300, facing 0), a line at x = … for each of
    `lines`, start moving forward, wait until where I am: x (mm) > `x`, stop moving."""
    where = {"type": "mp_nav_where", "fields": {"WHAT": "X"}}
    compare = {"type": "logic_compare", "fields": {"OP": "GT"},
               "inputs": {"A": {**num(0), "block": where}, "B": num(x)}}
    stop = {"type": "mp_move_stop"}
    wait = {"type": "mp_wait_until", "inputs": {"CONDITION": {"block": compare}}, "next": {"block": stop}}
    block = {"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}, "next": {"block": wait}}
    for at in reversed(lines):
        block = {"type": "mp_nav_line", "fields": {"AXIS": "X"}, "inputs": {"AT": num(at)}, "next": {"block": block}}
    start = {"type": "mp_nav_start", "inputs": {"X": num(150), "Y": num(300), "FACING": num(0)},
             "next": {"block": block}}
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": start}}]}}


def program_of(*blocks):
    """A program: "when the program starts", then `blocks` one under another; an "if … else"
    block is given as ("if", condition, then-blocks, else-blocks)."""
    def chain(items):
        first = None
        for item in reversed(items):
            if isinstance(item, tuple):
                _, condition, then, otherwise = item
                item = {"type": "controls_if", "extraState": {"hasElse": True},
                        "inputs": {"IF0": {"block": condition}, "DO0": {"block": chain(then)},
                                   "ELSE": {"block": chain(otherwise)}}}
            first = {**item, **({"next": {"block": first}} if first else {})}
        return first
    return {"blocks": {"languageVersion": 0, "blocks": [
        {"type": "mp_program", "x": 40, "y": 40, "next": {"block": chain(list(blocks))}}]}}


def keep_track():
    return {"type": "mp_nav_start", "inputs": {"X": num(1850), "Y": num(350), "FACING": num(90)}}


def drive_to(x, y):
    return {"type": "mp_nav_drive_to", "inputs": {"X": num(x), "Y": num(y)}}


def face(degrees):
    return {"type": "mp_nav_face", "inputs": {"FACING": num(degrees)}}


def nav_line(x):
    return {"type": "mp_nav_line", "fields": {"AXIS": "X"}, "inputs": {"AT": num(x)}}


UNTIL_LINE = {"type": "mp_move_until", "fields": {"DIRECTION": "FORWARD", "PORT": "D", "TARGET": "LINE"}}
CLOSE_CLAW = {"type": "mp_motor_run_until_stalled", "fields": {"PORT": "E", "DIRECTION": "COUNTERCLOCKWISE", "STRENGTH": 40}}
OPEN_CLAW = {"type": "mp_motor_run_for", "fields": {"PORT": "E", "DIRECTION": "CLOCKWISE", "UNIT": "DEGREES"},
             "inputs": {"AMOUNT": num(40)}}


def solution_p4_1():
    """P4-1's: keep track (x 1850, y 350, facing 90); drive to x 1850 y 550, x 988 y 550; close the
    claw; drive to x 300 y 550; open the claw."""
    return program_of(keep_track(), drive_to(1850, 550), drive_to(988, 550), CLOSE_CLAW, drive_to(300, 550), OPEN_CLAW)


def solution_p4_3():
    """P4-3's: a line at x = 960; drive to x 1850 y 550; turn to face 180°; move forward until D sees
    the line; close the claw; drive to x 300 y 550; open the claw."""
    return program_of(keep_track(), nav_line(960), drive_to(1850, 550), face(180), UNTIL_LINE, CLOSE_CLAW,
                      drive_to(300, 550), OPEN_CLAW)


def solution_p4_4():
    """P4-4's: both codes; over the card; if D sees red, the long way round, else aisle B; the
    pick-up, the tray, back away, and charger 2."""
    red = {"type": "mp_sensor_color_is", "fields": {"PORT": "D", "COLOR": "RED"}}
    back = {"type": "mp_move", "fields": {"DIRECTION": "BACKWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(100)}}
    return program_of(keep_track(), nav_line(960), nav_line(840), drive_to(1850, 450),
                      ("if", red, [drive_to(1850, 950), drive_to(600, 950), drive_to(600, 550), face(0)],
                       [drive_to(1850, 550), face(180)]),
                      UNTIL_LINE, CLOSE_CLAW, drive_to(300, 550), OPEN_CLAW, back, drive_to(250, 150))


def text_value(word):
    return {"shadow": {"type": "text", "fields": {"TEXT": word}}}


def send(word):
    return {"type": "mp_message_send", "inputs": {"MESSAGE": text_value(word)}}


def wait_message(word):
    return {"type": "mp_message_wait", "inputs": {"MESSAGE": text_value(word)}}


def forward(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(mm)}}


UNTIL_RED = {"type": "mp_move_until", "fields": {"DIRECTION": "FORWARD", "PORT": "D", "TARGET": "RED"}}


def if_crossing_wait():
    """"if last message = “crossing”: wait until message clear" (its else empty)."""
    crossing = {"type": "logic_compare", "fields": {"OP": "EQ"},
                "inputs": {"A": {"block": {"type": "mp_message_last"}},
                           "B": {"block": {"type": "text", "fields": {"TEXT": "crossing"}}}}}
    return {"type": "controls_if", "extraState": {"hasElse": True},
            "inputs": {"IF0": {"block": crossing}, "DO0": {"block": wait_message("clear")}}}


def solution_p5_1():
    """P5-1's robot A: wait until message clear; move forward 870 mm."""
    return program_of(wait_message("clear"), forward(870))


def solution_p5_3():
    """P5-3's robot A: to the stop line; if robot B is saying "crossing", wait until "clear"; say
    "crossing", across, "clear", on to the Green house."""
    return program_of(UNTIL_RED, if_crossing_wait(), send("crossing"), forward(420), send("clear"), forward(450))


def solution_p5_4():
    """P5-4's robot A: P5-3's, saying "crossing" first, then waiting 0.2 s and listening again."""
    pause = {"type": "mp_wait_seconds", "inputs": {"SECONDS": num(0.2)}}
    return program_of(UNTIL_RED, send("crossing"), pause, if_crossing_wait(), forward(420), send("clear"), forward(450))


def chained(blocks):
    """`blocks` one under another, as the first one's state."""
    first = None
    for block in reversed(blocks):
        first = {**block, **({"next": {"block": first}} if first else {})}
    return first


PRESSED = {"type": "mp_sensor_pressed", "fields": {"PORT": "F"}}


def bump_and_back(until):
    """start moving forward; wait until `until`; stop moving; move backward for 40 mm."""
    return [{"type": "mp_move_start", "fields": {"DIRECTION": "FORWARD"}},
            {"type": "mp_wait_until", "inputs": {"CONDITION": {"block": until}}},
            {"type": "mp_move_stop"},
            {"type": "mp_move", "fields": {"DIRECTION": "BACKWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(40)}}]


def solution_p6_1():
    """P6-1's: drive until the touch sensor is pressed, stop, and back off 40 mm."""
    return program_of(*bump_and_back(PRESSED))


def solution_p6_2():
    """P6-2's: forever, drive until pressed or stuck, back off, and turn a random 90 to 270 degrees."""
    either = {"type": "logic_operation", "fields": {"OP": "OR"},
              "inputs": {"A": {"block": PRESSED}, "B": {"block": {"type": "mp_move_stalled"}}}}
    somewhere = {"type": "mp_move_turn",
                 "inputs": {"ANGLE": {**num(90), "block": {"type": "math_random_int", "inputs": {"FROM": num(90), "TO": num(270)}}}}}
    return program_of({"type": "mp_forever", "inputs": {"DO": {"block": chained([*bump_and_back(either), somewhere])}}})


def always_90_p6_2():
    """P6-2 without chance: the same, but always 90 degrees, so the robot keeps to a few paths and falls short."""
    either = {"type": "logic_operation", "fields": {"OP": "OR"},
              "inputs": {"A": {"block": PRESSED}, "B": {"block": {"type": "mp_move_stalled"}}}}
    corner = {"type": "mp_move_turn", "inputs": {"ANGLE": num(90)}}
    return program_of({"type": "mp_forever", "inputs": {"DO": {"block": chained([*bump_and_back(either), corner])}}})


def track_from(facing):
    """Project 7's robot starts at (200, 200)."""
    return {"type": "mp_nav_start", "inputs": {"X": num(200), "Y": num(200), "FACING": num(facing)}}


def call(name):
    return {"type": "mp_func_call", "fields": {"FUNC": f"define-{name}"}, "extraState": {"name": name, "inputs": []}}


def with_jobs(program, **jobs):
    """`program` with each job's block of its own beside it, as src/lib/learn/blocks.ts makes them."""
    y = 400
    for name, blocks in jobs.items():
        program["blocks"]["blocks"].append({"type": "mp_func_define", "id": f"define-{name}", "x": 40, "y": y,
                                            "fields": {"NAME": name}, "inputs": {"DO": {"block": chained(blocks)}}})
        y += 80 + 48 * len(blocks)
    return program


def fetch(x, y, to_x, to_y):
    """Pick up from below at (x, y), carry, put down at (to_x, to_y), back off 100 mm."""
    back = {"type": "mp_move", "fields": {"DIRECTION": "BACKWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": num(100)}}
    return [drive_to(x, y - 112), drive_to(x, y), CLOSE_CLAW, drive_to(to_x, to_y), OPEN_CLAW, back]


JOBS_7 = {
    "plants": [drive_to(400, 500), drive_to(700, 500), drive_to(1000, 500)],
    "lamp": [drive_to(1800, 800)],
    "box": fetch(600, 762, 1234, 253),
    "cup": fetch(1400, 812, 385, 801),
}


def solution_p7(*order):
    """Keep track, then the jobs in this order, each a block of its own."""
    return with_jobs(program_of(track_from(90), *[call(name) for name in order]), **{name: JOBS_7[name] for name in sorted(order)})


def solution_p7_3():
    """P7-3's: find; if timer (ms) < 6000 do lamp; home."""
    early = {"type": "logic_compare", "fields": {"OP": "LT"},
             "inputs": {"A": {**num(0), "block": {"type": "mp_timer"}}, "B": num(6000)}}
    find = [face(0), {"type": "mp_move_until", "fields": {"DIRECTION": "FORWARD", "PORT": "D", "TARGET": "RED"}}]
    if_early = {"type": "controls_if", "inputs": {"IF0": {"block": early}, "DO0": {"block": call("lamp")}}}
    return with_jobs(program_of(track_from(0), call("find"), if_early, call("home")),
                     find=find, lamp=[drive_to(1000, 800)], home=[drive_to(200, 200)])


def fresh(page, locale="en", progress=None):
    # As the site keeps a program now: without this mark it is from before the colour sensors
    # changed ports, and the page changes its C and D (src/lib/learn/old-ports.ts).
    for kept in (progress or {}).get("levels", {}).values():
        if kept.get("program"):
            kept["program"] = {**kept["program"], "robotPorts": 2}
    page.go(f"{BASE}/learn")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    if progress is not None:
        page.eval(f"localStorage.setItem({json.dumps(PROGRESS)}, {json.dumps(json.dumps(progress))})")


def open_map(page):
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-projects')} && !!{T('learn-continue')} && !!{T('learn-project-continue-lane-keeping')}", timeout=30)
    page.wait(0.5)


def fetched_ahead(page):
    """The levels whose pages were fetched before anyone opened them: each has a file of its own."""
    return page.eval("""[...new Set(performance.getEntriesByType('resource')
      .map((e) => (/\\/learn\\/([a-z0-9-]+)\\/__next[.]!.*[.]txt/.exec(e.name) || [])[1]).filter(Boolean))]""")


def fetch_part(page):
    """Scrolling the map to its end fetches no level's page on the way; one that stays in view is fetched."""
    fresh(page)
    open_map(page)
    page.eval("performance.setResourceTimingBufferSize(3000)")
    page.eval("""(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((done) => setTimeout(done, 60));
      }
    })()""")
    page.wait(1.5)
    ahead = fetched_ahead(page)
    # What a Start button opens (the course's and each project's), and the window the scroll ends in.
    check("scrolling the map to its end fetches ahead only the Start buttons' levels and where it stops",
          0 < len(ahead) < 40 and "functions-3" not in ahead, f"{len(ahead)}: {ahead[:40]}")
    page.eval(f"{T('learn-bubble-functions-3')}.scrollIntoView({{ block: 'center' }})")
    try:
        page.until("performance.getEntriesByType('resource').some((e) => e.name.includes('/learn/functions-3/'))", timeout=8)
        rested = True
    except Exception:
        rested = False
    check("a level that stays in view is fetched ahead", rested, fetched_ahead(page))


def map_part(page):
    fresh(page)
    open_map(page)
    order = page.eval("""(() => {
      const rows = [...document.querySelectorAll('.learn-map-body > section')];
      const at = (el) => rows.indexOf(el.closest('.learn-map-body > section'));
      const rowsLikeUnits = [...document.querySelectorAll('section.learn-unit-row[aria-labelledby^="unit-"]')];
      const units = rowsLikeUnits.filter((el) => el.dataset.testid !== 'learn-own');
      return { units: units.length,
               projectsLikeUnits: rowsLikeUnits.filter((el) => el.closest('[data-testid=learn-projects]')).length,
               lastUnit: rows.indexOf(units[units.length - 1]),
               projects: at(document.querySelector('[data-testid=learn-projects]')),
               own: rows.indexOf(document.querySelector('[data-testid=learn-own]')) };
    })()""")
    check("the infographic's selector finds the 18 units' rows, and no project's",
          order["units"] == 18 and order["projectsLikeUnits"] == 0, order)
    check("Projects comes after unit 17 and before Your levels",
          order["lastUnit"] < order["projects"] < order["own"], order)
    intro = text(page, T("learn-grown-ups")) or ""
    check("the words for grown-ups say projects do not count towards the course", "do not count towards the course" in intro, intro)
    row = T("learn-project-lane-keeping")
    check("project 1's row: P1, its title, 0 of 5",
          text(page, f"{row}.querySelector('.learn-project-number')") == "P1"
          and "Staying in the lane" in text(page, f"{row}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row}.querySelector('.learn-unit-progress')"))
    bubbles = page.eval(f"[...{row}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("its five levels, in order", bubbles == LEVELS, bubbles)
    numbers = page.eval(f"[...{row}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P1-1 to P1-5", numbers == [f"P1-{n}" for n in range(1, 6)], numbers)
    # The pictures load lazily, as they come into view: ask for each file the page names.
    pictures = page.eval(f"""Promise.all([...{row}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each has its picture", len(pictures) == 5 and all(pictures), pictures)
    check("the project's own Start opens P1-1",
          text(page, T("learn-project-continue-lane-keeping")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-lane-keeping')}.getAttribute('href')") == "/learn/lane-1")
    check("About this project opens its page",
          page.eval(f"{T('learn-project-about-lane-keeping')}.getAttribute('href')") == "/learn/projects/lane-keeping")
    count = text(page, T("learn-count")) or ""
    check("the course's count says 0 of 180", count.startswith("0 of 180 levels passed"), count)
    check("the course's Start opens 1-1", page.eval(f"{T('learn-continue')}.getAttribute('href')") == "/learn/moves-1"
          and text(page, T("learn-continue-word")).strip() == "Start")
    row2 = T("learn-project-adaptive-cruise")
    check("project 2's row comes after project 1's",
          page.eval(f"!!({row}.compareDocumentPosition({row2}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 2's row: P2, its title, 0 of 5",
          text(page, f"{row2}.querySelector('.learn-project-number')") == "P2"
          and "Don’t hit the car ahead" in text(page, f"{row2}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row2}.querySelector('.learn-unit-progress')"))
    bubbles2 = page.eval(f"[...{row2}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 2's five levels, in order", bubbles2 == LEVELS_2, bubbles2)
    numbers2 = page.eval(f"[...{row2}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P2-1 to P2-5", numbers2 == [f"P2-{n}" for n in range(1, 6)], numbers2)
    pictures2 = page.eval(f"""Promise.all([...{row2}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 2's levels has its picture", len(pictures2) == 5 and all(pictures2), pictures2)
    check("project 2's own Start opens P2-1",
          text(page, T("learn-project-continue-adaptive-cruise")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-adaptive-cruise')}.getAttribute('href')") == "/learn/cruise-1")
    check("project 2's About this project opens its page",
          page.eval(f"{T('learn-project-about-adaptive-cruise')}.getAttribute('href')") == "/learn/projects/adaptive-cruise")
    row3 = T("learn-project-where-am-i")
    check("project 3's row comes after project 2's",
          page.eval(f"!!({row2}.compareDocumentPosition({row3}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 3's row: P3, its title, 0 of 5",
          text(page, f"{row3}.querySelector('.learn-project-number')") == "P3"
          and "Where am I?" in text(page, f"{row3}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row3}.querySelector('.learn-unit-progress')"))
    bubbles3 = page.eval(f"[...{row3}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 3's five levels, in order", bubbles3 == LEVELS_3, bubbles3)
    numbers3 = page.eval(f"[...{row3}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P3-1 to P3-5", numbers3 == [f"P3-{n}" for n in range(1, 6)], numbers3)
    pictures3 = page.eval(f"""Promise.all([...{row3}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 3's levels has its picture", len(pictures3) == 5 and all(pictures3), pictures3)
    check("project 3's own Start opens P3-1",
          text(page, T("learn-project-continue-where-am-i")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-where-am-i')}.getAttribute('href')") == "/learn/tunnel-1")
    check("project 3's About this project opens its page",
          page.eval(f"{T('learn-project-about-where-am-i')}.getAttribute('href')") == "/learn/projects/where-am-i")
    row4 = T("learn-project-warehouse-robots")
    check("project 4's row comes after project 3's",
          page.eval(f"!!({row3}.compareDocumentPosition({row4}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 4's row: P4, its title, 0 of 5",
          text(page, f"{row4}.querySelector('.learn-project-number')") == "P4"
          and "Warehouse robots" in text(page, f"{row4}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row4}.querySelector('.learn-unit-progress')"))
    bubbles4 = page.eval(f"[...{row4}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 4's five levels, in order", bubbles4 == LEVELS_4, bubbles4)
    numbers4 = page.eval(f"[...{row4}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P4-1 to P4-5", numbers4 == [f"P4-{n}" for n in range(1, 6)], numbers4)
    pictures4 = page.eval(f"""Promise.all([...{row4}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 4's levels has its picture", len(pictures4) == 5 and all(pictures4), pictures4)
    check("project 4's own Start opens P4-1",
          text(page, T("learn-project-continue-warehouse-robots")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-warehouse-robots')}.getAttribute('href')") == "/learn/shelf-1")
    check("project 4's About this project opens its page",
          page.eval(f"{T('learn-project-about-warehouse-robots')}.getAttribute('href')") == "/learn/projects/warehouse-robots")
    row5 = T("learn-project-robots-that-talk")
    check("project 5's row comes after project 4's",
          page.eval(f"!!({row4}.compareDocumentPosition({row5}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 5's row: P5, its title, 0 of 5",
          text(page, f"{row5}.querySelector('.learn-project-number')") == "P5"
          and "Robots that talk" in text(page, f"{row5}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row5}.querySelector('.learn-unit-progress')"))
    bubbles5 = page.eval(f"[...{row5}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 5's five levels, in order", bubbles5 == LEVELS_5, bubbles5)
    numbers5 = page.eval(f"[...{row5}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P5-1 to P5-5", numbers5 == [f"P5-{n}" for n in range(1, 6)], numbers5)
    pictures5 = page.eval(f"""Promise.all([...{row5}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 5's levels has its picture", len(pictures5) == 5 and all(pictures5), pictures5)
    check("project 5's own Start opens P5-1",
          text(page, T("learn-project-continue-robots-that-talk")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-robots-that-talk')}.getAttribute('href')") == "/learn/crossing-1")
    check("project 5's About this project opens its page",
          page.eval(f"{T('learn-project-about-robots-that-talk')}.getAttribute('href')") == "/learn/projects/robots-that-talk")
    row6 = T("learn-project-robot-vacuum")
    check("project 6's row comes after project 5's",
          page.eval(f"!!({row5}.compareDocumentPosition({row6}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 6's row: P6, its title, 0 of 5",
          text(page, f"{row6}.querySelector('.learn-project-number')") == "P6"
          and "The robot vacuum" in text(page, f"{row6}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row6}.querySelector('.learn-unit-progress')"))
    bubbles6 = page.eval(f"[...{row6}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 6's five levels, in order", bubbles6 == LEVELS_6, bubbles6)
    numbers6 = page.eval(f"[...{row6}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P6-1 to P6-5", numbers6 == [f"P6-{n}" for n in range(1, 6)], numbers6)
    pictures6 = page.eval(f"""Promise.all([...{row6}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 6's levels has its picture", len(pictures6) == 5 and all(pictures6), pictures6)
    check("project 6's own Start opens P6-1",
          text(page, T("learn-project-continue-robot-vacuum")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-robot-vacuum')}.getAttribute('href')") == "/learn/vacuum-1")
    check("project 6's About this project opens its page",
          page.eval(f"{T('learn-project-about-robot-vacuum')}.getAttribute('href')") == "/learn/projects/robot-vacuum")
    row7 = T("learn-project-two-minutes")
    check("project 7's row comes after project 6's",
          page.eval(f"!!({row6}.compareDocumentPosition({row7}) & Node.DOCUMENT_POSITION_FOLLOWING)"))
    check("project 7's row: P7, its title, 0 of 5",
          text(page, f"{row7}.querySelector('.learn-project-number')") == "P7"
          and "Two minutes" in text(page, f"{row7}.querySelector('h3')")
          and "0 of 5" in text(page, f"{row7}.querySelector('.learn-unit-progress')"))
    bubbles7 = page.eval(f"[...{row7}.querySelectorAll('[data-testid^=learn-bubble-]')].map((a) => a.dataset.testid.slice(13))")
    check("project 7's five levels, in order", bubbles7 == LEVELS_7, bubbles7)
    numbers7 = page.eval(f"[...{row7}.querySelectorAll('.learn-bubble-number')].map((n) => n.textContent)")
    check("numbered P7-1 to P7-5", numbers7 == [f"P7-{n}" for n in range(1, 6)], numbers7)
    pictures7 = page.eval(f"""Promise.all([...{row7}.querySelectorAll('img.learn-thumb-picture')].map((img) =>
      fetch(img.getAttribute('src')).then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('image/'))))""")
    check("each of project 7's levels has its picture", len(pictures7) == 5 and all(pictures7), pictures7)
    check("project 7's own Start opens P7-1",
          text(page, T("learn-project-continue-two-minutes")).strip() == "Start"
          and page.eval(f"{T('learn-project-continue-two-minutes')}.getAttribute('href')") == "/learn/minutes-1")
    check("project 7's About this project opens its page",
          page.eval(f"{T('learn-project-about-two-minutes')}.getAttribute('href')") == "/learn/projects/two-minutes")
    page.eval(f"{T('learn-projects')}.scrollIntoView({{ block: 'start' }})")
    page.wait(0.5)
    shot(page, "map-projects")


def project_pages(page):
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-lane-keeping')}", timeout=30)
    check("/learn/projects lists project 1", "Staying in the lane" in text(page, T("learn-project-lane-keeping")))
    page.go(f"{BASE}/learn/projects/lane-keeping")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("the project's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    check("What you need links to unit 0's steps",
          page.eval(f"{T('learn-project-build')}.getAttribute('href')") == "/learn/build-1")
    check("its Start opens P1-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/lane-1")
    check("its levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-lane-]').length") == 5)
    video_box(page, "the project's page")
    shot(page, "project-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-adaptive-cruise')}", timeout=30)
    check("/learn/projects lists project 2", "Don’t hit the car ahead" in text(page, T("learn-project-adaptive-cruise")))
    page.go(f"{BASE}/learn/projects/adaptive-cruise")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 2's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    check("project 2's Start opens P2-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/cruise-1")
    check("project 2's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-cruise-]').length") == 5)
    video_box(page, "project 2's page")
    shot(page, "project-2-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-where-am-i')}", timeout=30)
    check("/learn/projects lists project 3", "Where am I?" in text(page, T("learn-project-where-am-i")))
    page.go(f"{BASE}/learn/projects/where-am-i")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 3's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    need = text(page, "document.querySelectorAll('.learn-project-part')[2]") or ""
    check("project 3's What you need says one SPIKE Prime robot is enough", "one LEGO® SPIKE Prime robot is enough" in need, need)
    check("project 3's Start opens P3-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/tunnel-1")
    check("project 3's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-tunnel-]').length") == 5)
    video_box(page, "project 3's page")
    shot(page, "project-3-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-warehouse-robots')}", timeout=30)
    check("/learn/projects lists project 4", "Warehouse robots" in text(page, T("learn-project-warehouse-robots")))
    page.go(f"{BASE}/learn/projects/warehouse-robots")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 4's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    need = text(page, "document.querySelectorAll('.learn-project-part')[2]") or ""
    check("project 4's What you need says one SPIKE Prime robot is enough", "one LEGO® SPIKE Prime robot is enough" in need, need)
    check("project 4's Start opens P4-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/shelf-1")
    check("project 4's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-shelf-]').length") == 5)
    video_box(page, "project 4's page")
    shot(page, "project-4-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-robots-that-talk')}", timeout=30)
    check("/learn/projects lists project 5", "Robots that talk" in text(page, T("learn-project-robots-that-talk")))
    page.go(f"{BASE}/learn/projects/robots-that-talk")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 5's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    need = text(page, "document.querySelectorAll('.learn-project-part')[2]") or ""
    check("project 5's What you need says one SPIKE Prime robot is enough", "one LEGO® SPIKE Prime robot is enough" in need, need)
    check("project 5's Start opens P5-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/crossing-1")
    check("project 5's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-crossing-]').length") == 5)
    video_box(page, "project 5's page")
    shot(page, "project-5-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-robot-vacuum')}", timeout=30)
    check("/learn/projects lists project 6", "The robot vacuum" in text(page, T("learn-project-robot-vacuum")))
    page.go(f"{BASE}/learn/projects/robot-vacuum")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 6's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    need = text(page, "document.querySelectorAll('.learn-project-part')[2]") or ""
    check("project 6's What you need says one SPIKE Prime robot is enough", "one LEGO® SPIKE Prime robot is enough" in need, need)
    check("project 6's Start opens P6-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/vacuum-1")
    check("project 6's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-vacuum-]').length") == 5)
    video_box(page, "project 6's page")
    shot(page, "project-6-page")
    page.go(f"{BASE}/learn/projects")
    page.until(f"!!{T('learn-projects-page')} && !!{T('learn-project-two-minutes')}", timeout=30)
    check("/learn/projects lists project 7", "Two minutes" in text(page, T("learn-project-two-minutes")))
    page.go(f"{BASE}/learn/projects/two-minutes")
    page.until(f"!!{T('learn-project-page')} && !!{T('learn-project-continue')}", timeout=30)
    page.wait(0.5)
    headings = page.eval("[...document.querySelectorAll('.learn-project-part h2')].map((h) => h.textContent)")
    check("project 7's page has its four parts, then the levels",
          headings == ["The real thing", "What you will program", "What you need", "For parents and teachers", "The levels"],
          headings)
    need = text(page, "document.querySelectorAll('.learn-project-part')[2]") or ""
    check("project 7's What you need says one SPIKE Prime robot is enough", "one LEGO® SPIKE Prime robot is enough" in need, need)
    check("project 7's Start opens P7-1", page.eval(f"{T('learn-project-continue')}.getAttribute('href')") == "/learn/minutes-1")
    check("project 7's levels are there", page.eval("document.querySelectorAll('[data-testid^=learn-bubble-minutes-]').length") == 5)
    video_box(page, "project 7's page")
    shot(page, "project-7-page")


def video_link(page, where, coming="The video is coming"):
    """Greyed until the video is out, and a link from then on: which of the two changes by itself on
    its day (docs/adr/0051-films-on-their-day.md), so this check must pass on both sides of it."""
    link = T("video-link")
    state = page.eval(f"{link}?.dataset.state ?? null")
    if state == "ready":
        check(f"{where}: the video is out, and its link opens a new tab",
              page.eval(f"[{link}.tagName, {link}.target, {link}.rel]") == ["A", "_blank", "noopener noreferrer"])
        return
    check(f"{where}: the video's link is greyed, saying the video is coming",
          state == "coming" and page.eval(f"{link}.tagName") != "A"
          and page.eval(f"{link}.getAttribute('aria-disabled')") == "true"
          and coming in text(page, link), state)


def video_box(page, where):
    video_link(page, where)
    check(f"{where}: it says what following it does",
          "Opens YouTube in a new tab, outside MatPilot" in (text(page, "document.querySelector('.video-link-box')") or ""))
    youtube = page.eval("""[...document.querySelectorAll('a[href]:not([data-testid=video-link]), [src]')]
      .map((el) => el.getAttribute('href') || el.getAttribute('src'))
      .filter((url) => /youtube|youtu\\.be|ytimg/i.test(url))""")
    check(f"{where}: nothing else on the page links to YouTube, or loads from it", youtube == [], youtube)
    loaded = page.eval("performance.getEntriesByType('resource').map((r) => r.name).filter((url) => !url.startsWith(location.origin))")
    check(f"{where}: the page loaded nothing from another origin", loaded == [], loaded)


def a_level(page):
    fresh(page, progress={"levels": {"lane-2": {"passed": False, "stars": 0, "blocks": None, "program": solution_p1_2()}}})
    page.go(f"{BASE}/learn/lane-2")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P1-2's place line says Project 1 · Staying in the lane", line.startswith("Project 1 · Staying in the lane"), line)
    check("its number is P1-2", text(page, "document.querySelector('.learn-number')") == "P1-2")
    check("the top bar goes back to the project's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/lane-keeping")
    check("no Make your own version", page.eval(f"!{T('learn-remix')}"))
    video_box(page, "level P1-2")
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=180)
    page.wait(0.8)
    check("its solution passes in the page's simulation",
          page.eval(f"{T('learn-result')}.dataset.result") == "pass", text(page, T("learn-result")))
    check("Next goes to P1-3", page.eval(f"{T('learn-next')}.getAttribute('href')") == "/learn/lane-3")
    shot(page, "level-p1-2")
    open_map(page)
    row = T("learn-project-lane-keeping")
    check("the project now says 1 of 5", "1 of 5" in text(page, f"{row}.querySelector('.learn-unit-progress')"))
    check("its Carry on goes to P1-3",
          text(page, T("learn-project-continue-lane-keeping")).strip() == "Carry on"
          and page.eval(f"{T('learn-project-continue-lane-keeping')}.getAttribute('href')") == "/learn/lane-3")
    count = text(page, T("learn-count")) or ""
    check("the course's count still says 0 of 180", count.startswith("0 of 180 levels passed"), count)
    check("the course's button still says Start and opens 1-1",
          text(page, T("learn-continue-word")).strip() == "Start"
          and page.eval(f"{T('learn-continue')}.getAttribute('href')") == "/learn/moves-1")
    # The guide at the end leads back to the project.
    page.go(f"{BASE}/learn/lane-5")
    page.until(f"!!{T('learn-steps')}", timeout=60)
    steps = page.eval(f"{T('learn-steps')}.querySelectorAll('input[type=checkbox]').length")
    for index in range(steps):
        page.click(T(f"learn-step-{index}"))
    page.until(f"!!{T('learn-next')}", timeout=10)
    check("P1-5's Next leads back to the project's page",
          page.eval(f"{T('learn-next')}.getAttribute('href')") == "/learn/projects/lane-keeping")


def run_level(page, level, program, label, want="pass"):
    """Opens `level` with `program` kept as its program, presses Run and waits for the result."""
    fresh(page, progress={"levels": {level: {"passed": False, "stars": 0, "blocks": None, "program": program}}})
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    page.wait(0.8)
    result = text(page, T("learn-result")) or ""
    said = page.eval(f"{T('learn-result')}.dataset.result")
    check(f"{label}: " + ("its solution passes" if want == "pass" else "it does not pass") + " in the page's simulation",
          (said == "pass") == (want == "pass"), (said, result))
    return result


def project_2_levels(page):
    run_level(page, "cruise-2", solution_p2_2(), "P2-2")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P2-2's place line says Project 2 · Don’t hit the car ahead",
          line.startswith("Project 2 · Don’t hit the car ahead"), line)
    check("its number is P2-2", text(page, "document.querySelector('.learn-number')") == "P2-2")
    check("P2-2's top bar goes back to project 2's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/adaptive-cruise")
    shot(page, "level-p2-2")
    # Two robots: robot B's program is the level's; robot A's is the solution kept above.
    run_level(page, "cruise-3", solution_p2_3(), "P2-3 (robot A following robot B)")
    shot(page, "level-p2-3")


def project_3_levels(page):
    run_level(page, "tunnel-1", count_to(1380), "P3-1 (counting its way to the exit)")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P3-1's place line says Project 3 · Where am I?", line.startswith("Project 3 · Where am I?"), line)
    check("its number is P3-1", text(page, "document.querySelector('.learn-number')") == "P3-1")
    check("P3-1's top bar goes back to project 3's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/where-am-i")
    shot(page, "level-p3-1")
    # Three robots, each a little off: the line at x = 1800 puts each one's count right.
    run_level(page, "tunnel-3", count_to(2150, lines=(1800,)), "P3-3 (a landmark, on all three robots)")
    shot(page, "level-p3-3")


def project_4_levels(page):
    run_level(page, "shelf-1", solution_p4_1(), "P4-1 (shelf B to the packer's tray by drive to)")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P4-1's place line says Project 4 · Warehouse robots", line.startswith("Project 4 · Warehouse robots"), line)
    check("its number is P4-1", text(page, "document.querySelector('.learn-number')") == "P4-1")
    check("P4-1's top bar goes back to project 4's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/warehouse-robots")
    shot(page, "level-p4-1")
    # Three robots, each a little off: the shelf's floor code puts each one's count right.
    run_level(page, "shelf-3", solution_p4_3(), "P4-3 (the floor code, on all three robots)")
    shot(page, "level-p4-3")
    # A red or a green card, exact and robots 2 and 3: six versions.
    run_level(page, "shelf-4", solution_p4_4(), "P4-4 (the booked aisle, on all six versions)")
    shot(page, "level-p4-4")


def project_5_levels(page):
    # Two robots: robot B, the bus, runs the level's own program; robot A's is the solution kept.
    run_level(page, "crossing-1", solution_p5_1(), "P5-1 (waiting for the bus's clear, on both versions)")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P5-1's place line says Project 5 · Robots that talk", line.startswith("Project 5 · Robots that talk"), line)
    check("its number is P5-1", text(page, "document.querySelector('.learn-number')") == "P5-1")
    check("P5-1's top bar goes back to project 5's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/robots-that-talk")
    shot(page, "level-p5-1")
    run_level(page, "crossing-3", solution_p5_3(), "P5-3 (the rule at the stop line, within 8 s)")
    shot(page, "level-p5-3")
    run_level(page, "crossing-4", solution_p5_4(), "P5-4 (a tie settled, on all three versions)")
    shot(page, "level-p5-4")


def project_6_levels(page):
    # The touch sensor finds the cupboard, wherever it stands: three mats.
    run_level(page, "vacuum-1", solution_p6_1(), "P6-1 (the cupboard found by touch, on all three mats)")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P6-1's place line says Project 6 · The robot vacuum", line.startswith("Project 6 · The robot vacuum"), line)
    check("its number is P6-1", text(page, "document.querySelector('.learn-number')") == "P6-1")
    check("P6-1's top bar goes back to project 6's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/robot-vacuum")
    check("no floor to clean, no count of tiles", page.eval(f"!{T('learn-clean')}"))
    shot(page, "level-p6-1")
    # The dust: none cleaned before the run but the tile the robot stands on, or none at all.
    fresh(page)
    page.go(f"{BASE}/learn/vacuum-2")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready'", timeout=120)
    page.wait(1.0)
    before = text(page, T("learn-clean")) or ""
    check("P6-2 counts its floor's tiles before a run", before.startswith("Clean: ") and before.endswith(" of 81 tiles"), before)
    shot(page, "level-p6-2-dusty")
    result = run_level(page, "vacuum-2", solution_p6_2(), "P6-2 (by chance, the same dice in every run)")
    after = text(page, T("learn-clean")) or ""
    done = [int(word) for word in after.split() if word.isdigit()]
    check("P6-2's count ends at 60 tiles or more, as the level asks", len(done) == 2 and done[0] >= 60, (after, result))
    shot(page, "level-p6-2")
    # Only a run that falls short says its number in words: the count beside the mat must be that number.
    short = run_level(page, "vacuum-2", always_90_p6_2(), "P6-2 (always 90 degrees: round and round)", want="fail")
    after = text(page, T("learn-clean")) or ""
    done = [int(word) for word in after.split() if word.isdigit()]
    check("P6-2's count ends at the check's own number", len(done) == 2 and f"cleaned {done[0]} of the {done[1]} tiles" in short, (after, short))


def project_7_levels(page):
    # The program P7-2 starts with, the nearest job first, runs out of time.
    fresh(page)
    page.go(f"{BASE}/learn/minutes-2")
    page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
    page.wait(1.0)
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-result')}", timeout=240)
    check("P7-2: the nearest job first runs out of time", page.eval(f"{T('learn-result')}.dataset.result") != "pass",
          text(page, T("learn-result")))
    run_level(page, "minutes-2", solution_p7("plants", "lamp", "cup"), "P7-2 (three jobs in 26 s)")
    line = text(page, "document.querySelector('.learn-unit')") or ""
    check("P7-2's place line says Project 7 · Two minutes", line.startswith("Project 7 · Two minutes"), line)
    check("its number is P7-2", text(page, "document.querySelector('.learn-number')") == "P7-2")
    check("P7-2's top bar goes back to project 7's page",
          page.eval(f"{T('learn-map-link')}.getAttribute('href')") == "/learn/projects/two-minutes")
    shot(page, "level-p7-2")
    run_level(page, "minutes-3", solution_p7_3(), "P7-3 (the lamp only if there is time, on all three mats)")
    shot(page, "level-p7-3")
    run_level(page, "minutes-4", solution_p7("plants", "box", "lamp", "cup"), "P7-4 (four jobs in 38 s)")
    shot(page, "level-p7-4")


def thai_and_phone(page):
    for width, height in ((1280, 800), (390, 844)):
        page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 600})
        fresh(page, locale="th")
        for path, ready in (("/learn", T("learn-projects")), ("/learn/projects/lane-keeping", T("learn-project-page")),
                            ("/learn/lane-2", f"{T('mat-3d')}?.dataset.status === 'ready'")):
            page.go(f"{BASE}{path}")
            page.until(f"!!({ready})", timeout=120)
            page.wait(1.0)
            wide = page.eval("document.documentElement.scrollWidth - window.innerWidth")
            check(f"th {width}px {path}: nothing scrolls sideways", wide <= 0, wide)
            if path == "/learn":
                title = text(page, f"{T('learn-project-lane-keeping')}.querySelector('h3')") or ""
                check("th: the project's title is in Thai", "ขับให้อยู่ในเลน" in title, title)
                title2 = text(page, f"{T('learn-project-adaptive-cruise')}.querySelector('h3')") or ""
                check("th: project 2's title is in Thai", "อย่าชนรถคันหน้า" in title2, title2)
                title3 = text(page, f"{T('learn-project-where-am-i')}.querySelector('h3')") or ""
                check("th: project 3's title is in Thai", "ฉันอยู่ที่ไหน?" in title3, title3)
                title4 = text(page, f"{T('learn-project-warehouse-robots')}.querySelector('h3')") or ""
                check("th: project 4's title is in Thai", "หุ่นยนต์ในคลังสินค้า" in title4, title4)
                title5 = text(page, f"{T('learn-project-robots-that-talk')}.querySelector('h3')") or ""
                check("th: project 5's title is in Thai", "หุ่นยนต์คุยกัน" in title5, title5)
                title6 = text(page, f"{T('learn-project-robot-vacuum')}.querySelector('h3')") or ""
                check("th: project 6's title is in Thai", "หุ่นยนต์ดูดฝุ่น" in title6, title6)
                title7 = text(page, f"{T('learn-project-two-minutes')}.querySelector('h3')") or ""
                check("th: project 7's title is in Thai", "สองนาที" in title7, title7)
                check("th: the Projects part's heading is in Thai", text(page, "document.querySelector('#learn-projects-title')") == "โปรเจกต์")
                page.eval(f"{T('learn-projects')}.scrollIntoView({{ block: 'start' }})")
                page.wait(0.4)
            if path == "/learn/projects/lane-keeping":
                video_link(page, "th", "วิดีโอกำลังจะมา")
            if path == "/learn/lane-2":
                line = text(page, "document.querySelector('.learn-unit')") or ""
                check("th: the level's place line is in Thai", line.startswith("โปรเจกต์ 1 · ขับให้อยู่ในเลน"), line)
            shot(page, f"th-{width}-{path.strip('/').replace('/', '-')}")
    page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9374"))
    profile = tempfile.mkdtemp(prefix="learn-projects-e2e-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})
        fetch_part(page)
        map_part(page)
        project_pages(page)
        a_level(page)
        project_2_levels(page)
        project_3_levels(page)
        project_4_levels(page)
        project_5_levels(page)
        project_6_levels(page)
        project_7_levels(page)
        thai_and_phone(page)
        errors = page.errors()
        check("no page errors", not errors, "; ".join(errors[:5]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\nScreenshots in {SHOTS}")
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
