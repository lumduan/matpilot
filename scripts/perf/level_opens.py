#!/usr/bin/env python3
"""How a Learn level's 3D view opens: the requests, the bytes on the wire, and the time until the
robot's last file is here and until the robot is drawn, on a first visit (a fresh profile, nothing
cached) and on a second one (the same profile, its HTTP cache kept). A maintainer's measurement,
not a pass/fail test.

Usage: level_opens.py https://dev.matpilot.org [--slow | --slow-network] [--level claw-1] [--runs 3] [--json FILE]

--slow-network is Lighthouse's phone: 1.6 Mbit/s down, 750 kbit/s up, 150 ms a round trip; --slow
slows the CPU 4 times too. Headless Chromium draws WebGL on the CPU, so the times are longer than a
real computer's and grow with whatever else the machine does: compare two sites by runs taken in
turns. CHROME names the browser.
"""
import argparse
import json
import os
import shutil
import statistics
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
sys.path.insert(0, HERE)
import docs_pictures as dp  # noqa: E402
from slow_laptop import browser  # noqa: E402

SLOW = {"offline": False, "latency": 150, "downloadThroughput": 1.6e6 / 8, "uploadThroughput": 750e3 / 8}
# Watches for the 3D view, and notes when it says the robot is drawn, after two more frames.
WATCH = """(() => {
  const look = () => {
    const view = document.querySelector('[data-testid=mat-3d]');
    if (view?.dataset.status === 'error') window.__drawn = -1;
    if (view?.dataset.status !== 'ready') return setTimeout(look, 20);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.__box = !!document.querySelector('[data-testid=mat-3d-box]');
      window.__drawn = performance.now();
    }));
  };
  look();
})();"""


def visit(page, url, seconds=170):
    """Opens `url` and waits for the robot: what it asked for until then, and how long it took."""
    page.events.clear()
    page.send("Page.navigate", {"url": url})
    deadline = time.time() + seconds
    drawn = None
    while time.time() < deadline and not drawn:
        page.wait(0.25)
        try:
            drawn = page.eval("location.href !== 'about:blank' && window.__drawn")
        except RuntimeError:
            drawn = None
    if not drawn or drawn < 0:
        raise RuntimeError(f"{url}: the robot was not drawn in {seconds} s ({drawn})")
    if page.eval("window.__box"):
        raise RuntimeError(f"{url}: the robot was drawn as a box")
    started = {}
    size = {}
    begun = None
    ended = {}
    for event in page.events:
        params = event.get("params", {})
        if event.get("method") == "Network.requestWillBeSent" and params["request"]["url"].startswith("http"):
            started[params["requestId"]] = params["request"]["url"]
            begun = begun or params["timestamp"]
        elif event.get("method") == "Network.loadingFinished":
            size[params["requestId"]] = params["encodedDataLength"]
            ended[params["requestId"]] = params["timestamp"]
    robot = [i for i, u in started.items() if "/vendor/ldraw/" in u or "/vendor/learn/" in u]
    return {
        "s": drawn / 1000,
        "robot here s": max(ended.get(i, 0) for i in robot) - begun,
        "requests": len(started),
        "kB": sum(size.get(i, 0) for i in started) / 1000,
        "robot requests": len(robot),
        "robot kB": sum(size.get(i, 0) for i in robot) / 1000,
    }


def run(base, level, slow, network):
    port = int(os.environ.get("E2E_PORT", "9367"))
    profile = tempfile.mkdtemp(prefix="opens-")
    process, page = browser(port, profile)
    try:
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": WATCH})
        if slow or network:
            page.send("Network.emulateNetworkConditions", SLOW)
        if slow:
            page.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        url = f"{base}/learn/{level}"
        first = visit(page, url)
        page.wait(2)
        page.send("Page.navigate", {"url": "about:blank"})
        page.wait(1)
        return {"first": first, "second": visit(page, url)}
    finally:
        dp.stop_browser(process)
        shutil.rmtree(profile, ignore_errors=True)


def show(name, runs):
    print(name)
    print(f"  {'visit':7} {'files s':>8} {'(low':>7} {'high)':>7} {'drawn s':>8} {'(low':>7} {'high)':>7} {'requests':>9} {'kB':>8} {'robot requests':>15} {'robot kB':>9}")
    for which in ("first", "second"):
        got = {key: [one[which][key] for one in runs] for key in runs[0][which]}
        middle = {key: statistics.median(values) for key, values in got.items()}
        here = got["robot here s"]
        print(f"  {which:7} {statistics.median(here):8.1f} {min(here):7.1f} {max(here):7.1f} {middle['s']:8.1f} {min(got['s']):7.1f} {max(got['s']):7.1f} {middle['requests']:9.0f} "
              f"{middle['kB']:8.0f} {middle['robot requests']:15.0f} {middle['robot kB']:9.0f}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("base")
    parser.add_argument("--slow", action="store_true")
    parser.add_argument("--slow-network", action="store_true")
    parser.add_argument("--level", default="claw-1")
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--json", help="add each run to this file, a line of JSON each")
    args = parser.parse_args()
    runs = []
    for _ in range(args.runs):
        runs.append(run(args.base.rstrip("/"), args.level, args.slow, args.slow_network))
        if args.json:
            with open(args.json, "a") as out:
                out.write(json.dumps({"base": args.base, "level": args.level, "slow": args.slow, "slow_network": args.slow_network, **runs[-1]}) + "\n")
    show(f"{args.base}/learn/{args.level}{' (slow)' if args.slow else ' (slow network)' if args.slow_network else ''}, {len(runs)} runs", runs)


if __name__ == "__main__":
    main()
