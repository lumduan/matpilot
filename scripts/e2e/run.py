#!/usr/bin/env python3
"""Runs the browser checks of this folder, all of them or a share, on a built site it serves itself.

    python3 scripts/e2e/run.py out                  every check, one after the other
    python3 scripts/e2e/run.py out --group 2/10     the second of ten shares, as CI does
    python3 scripts/e2e/run.py out --only keyboard language
    python3 scripts/e2e/run.py --list               what there is, and how long each took

A check that fails, or takes longer than it may, runs once more: a busy machine can be too slow for
a wait inside it. It passes if the second run does, and the table says "at the second try", so one
that needs it often is seen. What each printed and its pictures go to --results, one folder for a
check. The exit status is 1 when a check failed twice.

Every other `*.py` here is in CHECKS, or in LEFT_OUT with the reason: a new one that is in neither
stops the run at once.

The browser they get finds no site but the one served here, so no check can reach another one.

It needs what the checks need (README.md): Python 3.10+, websocket-client, Pillow, and Chromium or
Chrome (the CHROME environment variable, or on the PATH). It imports nothing but Python's own.
"""
import argparse
import os
import re
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SERVE = os.path.join(os.path.dirname(HERE), "docs-pictures", "serve.py")

# Each check, and about how many seconds it takes in CI: only to share them out evenly and to know
# when one is stuck. Being wrong by half does no harm.
CHECKS = {
    "block_bubble_lines": 33,
    "block_help_place": 52,
    "block_help_touch": 55,
    "block_picker_place": 45,
    "block_python": 86,
    "blocks_debug": 59,
    "blocks_from_mats": 23,
    "blocks_history": 42,
    "blocks_last_programs": 45,
    "blocks_lists": 120,
    "blocks_phone_columns": 54,
    "blocks_picture": 50,
    "blocks_robot": 171,
    "blocks_share": 96,
    "blocks_upload": 27,
    "colour_names": 190,
    "display_letters": 51,
    "docs_language": 90,
    "docs_problem": 9,
    "file_windows": 98,
    "home_cards": 100,
    "hub_leave_page": 23,
    "hub_stop_twice": 48,
    "in_app_browser": 198,
    "kept_on_leaving": 10,
    "keyboard": 20,
    "language": 143,
    "learn_ai_answer": 679,
    "learn_ask_ai": 148,
    "learn_camera": 260,
    "learn_certificate": 6,
    "learn_coach": 307,
    "learn_colour_sensors": 80,
    "learn_draw": 145,
    "learn_find_unit": 22,
    "learn_level_tools": 34,
    "learn_low_window": 95,
    "learn_near_miss": 86,
    "learn_own_level": 70,
    "learn_share_level": 123,
    "learn_own_more": 75,
    "learn_own_versions": 105,
    "learn_parking": 65,
    "learn_phone": 193,
    "learn_projects": 632,
    "learn_races": 253,
    "learn_read_aloud": 188,
    "learn_result_first": 242,
    "learn_robot_file": 11,
    "learn_run_controls": 200,
    "learn_shower": 267,
    "learn_slow_line": 60,
    "learn_start_keep": 180,
    "learn_step_through": 123,
    "learn_tables": 73,
    "learn_take_stars": 90,
    "learn_today": 60,
    "learn_two": 114,
    "learn_visited_flags": 415,
    "learn_watch": 228,
    "learn_without_3d": 125,
    "light_any_pixel": 93,
    "mats_areas_3d": 60,
    "mats_first": 67,
    "mats_panel": 217,
    "mats_stop": 58,
    "names_say_why": 153,
    "offline": 77,
    "page_guides": 50,
    "page_stopped": 45,
    "robots_camera": 148,
    "robots_hub_ports": 183,
    "robots_measure": 92,
    "robots_pictures": 114,
    "robots_wrong_way": 53,
    "run_hub_lights": 170,
    "run_wheels": 208,
    "school_copy": 90,
    "sim_worker": 40,
    "sounds_and_history": 94,
    "spanish": 150,
    "spanish_addresses": 120,
    "start_cards": 27,
    "thai_addresses": 120,
    "thai_sentences": 52,
    "together": 56,
    "try_on_screen": 56,
    "two_windows": 110,
    "unit_sheets": 150,
    "videos": 403,
    "views_let_go": 60,
    "why_it_stopped": 123,
}

# Not run here, each with the reason.
LEFT_OUT = {
    "learn_lessons": "it needs the lesson clips, which are not in git (175 MB): run it by hand, see README.md",
}

# A check may take three times its usual time, and never less than this, seconds.
SHORTEST_LIMIT = 240


def scripts():
    """The checks there are: every other script of this folder."""
    return sorted(name[:-3] for name in os.listdir(HERE) if name.endswith(".py") and name != os.path.basename(__file__))


def shares(names, count):
    """The names in `count` shares of about the same time: the longest first, each to the shortest
    share so far. The same names always give the same shares."""
    groups = [[] for _ in range(count)]
    for name in sorted(names, key=lambda each: (-CHECKS[each], each)):
        min(groups, key=lambda group: sum(CHECKS[each] for each in group)).append(name)
    return groups


def free_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def serve(out):
    """The built site on a free port of this machine only: (its process, its address)."""
    port = free_port()
    server = subprocess.Popen([sys.executable, SERVE, out, str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f"http://127.0.0.1:{port}"
    for _ in range(100):
        try:
            urllib.request.urlopen(base, timeout=2).close()
            return server, base
        except OSError:
            time.sleep(0.1)
    server.kill()
    raise SystemExit(f"The site in {out} was not served on port {port}.")


def browser_that_stays_here(folder):
    """A command that starts the browser with every name unknown to it, so that no check can reach
    another site, whatever it presses. A check may give the rule itself, for the address it serves
    (docs_pictures.stay_here): the browser takes the last one."""
    browser = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not browser:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    path = os.path.join(folder, "browser")
    with open(path, "w", encoding="utf-8") as handle:
        handle.write("#!/bin/sh\n"
                     f"exec {shlex.quote(browser)} --host-resolver-rules='MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost' \"$@\"\n")
    os.chmod(path, 0o755)
    return path


def once(name, out, base, browser, folder):
    """One run of a check: (passed, seconds, its count of checks), its words in folder/output.txt."""
    os.makedirs(folder, exist_ok=True)
    limit = max(SHORTEST_LIMIT, 3 * CHECKS.get(name, 0))
    env = {
        **os.environ,
        "CHROME": browser,
        "E2E_PORT": str(free_port()),
        "E2E_SITE_PORT": str(free_port()),
        "E2E_SHOTS": folder,
        "PYTHONUNBUFFERED": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    # These serve a copy of their own: offline.py to switch its server off, school_copy.py with
    # the copy's own server.
    argument = out if name in ("offline", "school_copy") else base
    started = time.monotonic()
    log = os.path.join(folder, "output.txt")
    with open(log, "w", encoding="utf-8") as handle:
        # A group of its own: a check that is stopped takes its browser with it.
        check = subprocess.Popen([sys.executable, os.path.join(HERE, f"{name}.py"), argument],
                                 stdout=handle, stderr=subprocess.STDOUT, env=env, start_new_session=True)
        try:
            status = check.wait(timeout=limit)
        except subprocess.TimeoutExpired:
            status = None
            handle.write(f"\nStopped: not finished after {limit} s.\n")
        finally:
            try:
                os.killpg(check.pid, 9)
            except ProcessLookupError:
                pass
            check.wait()
    with open(log, encoding="utf-8", errors="replace") as handle:
        counts = re.findall(r"^(\d+) of (\d+) passed", handle.read(), re.M)
    return status == 0, time.monotonic() - started, "/".join(counts[-1]) if counts else "-"


def tail(folder, lines=40):
    """What a failed check said: its FAIL lines, and its last words."""
    with open(os.path.join(folder, "output.txt"), encoding="utf-8", errors="replace") as handle:
        said = handle.read().rstrip().split("\n")
    failed = [line for line in said[:-lines] if line.startswith("FAIL")]
    return "\n".join(line[:400] for line in failed + said[-lines:])


def table(rows):
    """The results as a Markdown table, which GitHub shows on the run's page."""
    lines = ["| Check | Result | Its checks | Seconds |", "| --- | --- | --- | --- |"]
    lines += [f"| {name} | {result} | {count} | {seconds:.0f} |" for name, result, count, seconds in rows]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Runs the browser checks on a built site.")
    parser.add_argument("out", nargs="?", default="out", help="the built site's folder")
    parser.add_argument("--group", default="1/1", metavar="N/M", help="the Nth of M shares")
    parser.add_argument("--only", nargs="+", metavar="NAME", help="these checks, also one that is left out")
    parser.add_argument("--results", help="where the words and pictures go (default: a new temporary folder)")
    parser.add_argument("--list", action="store_true", help="say what there is and stop")
    options = parser.parse_args()

    there = scripts()
    unknown = [name for name in there if name not in CHECKS and name not in LEFT_OUT]
    gone = [name for name in [*CHECKS, *LEFT_OUT] if name not in there]
    if unknown or gone:
        sys.exit("scripts/e2e/run.py: " + " ".join(
            [f"add {name} to CHECKS or LEFT_OUT." for name in unknown] + [f"{name}.py is gone: take it out." for name in gone]))
    if options.list:
        for name in there:
            print(f"{name:24} {CHECKS[name]:4} s" if name in CHECKS else f"{name:24} left out: {LEFT_OUT[name]}")
        return

    number, _, count = options.group.partition("/")
    if options.only:
        missing = [name for name in options.only if name not in there]
        if missing:
            sys.exit(f"No such check: {', '.join(missing)} (--list says what there is).")
        names = options.only
    else:
        names = shares(CHECKS, int(count))[int(number) - 1]

    out = os.path.abspath(options.out)
    if not os.path.isfile(os.path.join(out, "index.html")):
        sys.exit(f"{out} is not a built site: run `docker compose run --rm dev pnpm build` first.")
    results = os.path.abspath(options.results or tempfile.mkdtemp(prefix="matpilot-e2e-"))
    os.makedirs(results, exist_ok=True)
    browser = browser_that_stays_here(results)
    print(f"{len(names)} checks; what they say and their pictures: {results}", flush=True)

    server, base = serve(out)
    rows = []
    try:
        for name in names:
            passed, seconds, checks = once(name, out, base, browser, os.path.join(results, name))
            result = "passed"
            if not passed:
                print(f"\n{name}: not passed, once more. It said:\n{tail(os.path.join(results, name))}\n", flush=True)
                passed, seconds, checks = once(name, out, base, browser, os.path.join(results, f"{name}-again"))
                result = "passed at the second try" if passed else "FAILED twice"
                if not passed:
                    print(f"\n{name} failed again:\n{tail(os.path.join(results, name + '-again'))}\n", flush=True)
            rows.append((name, result, checks, seconds))
            print(f"{name:24} {result:26} {checks:>9} {seconds:5.0f} s", flush=True)
    finally:
        server.kill()
        server.wait()

    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(table(rows) + "\n")
    failed = [name for name, result, _, _ in rows if result.startswith("FAILED")]
    print(f"\n{len(rows) - len(failed)} of {len(rows)} checks passed" + (f"; failed: {', '.join(failed)}" if failed else ""))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
