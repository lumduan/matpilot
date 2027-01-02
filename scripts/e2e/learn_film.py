#!/usr/bin/env python3
"""End-to-end check of a run as a film (ADR 0062), on the built site, in headless Chromium:
- Draw with the robot: once a drawing is there, Video makes a film of the run, which shows how far
  it is; the film plays in the page, is as long and as big as planned, begins with the robot on a
  mat without a line and ends with the finished drawing; Save saves that file, an MP4 whose index
  comes before its pictures;
- a long run plays faster and is still a short film, under 8 MB;
- the page answers while a film is made; Stop ends it, and the next press makes another;
- the same on a device that cannot draw 3D;
- a level that was passed has the button beside Next, and its film ends with the Success sign; one
  that was not has none;
- where no film can be made the button is there, grey, and a press says why: the browser, or the
  page's address;
- Thai and Spanish, a phone's width, and no error on the page.

Usage: learn_film.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS keeps pictures)
Names of checks after the address run only those.
"""
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time

from PIL import ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-film-")
PORT = int(os.environ.get("E2E_PORT", "9467"))
PROGRESS = "matpilot.learn.progress.v1"
VIEW = T("mat-3d")
# The graphics of every canvas that got some, held weakly (as in views_let_go.py).
COUNT = """(() => {
  window.views = [];
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const graphics = real.call(this, kind, ...rest);
    if (graphics && /webgl/.test(kind) && !this.counted) { this.counted = true; window.views.push(new WeakRef(graphics)); }
    return graphics;
  };
})()"""
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def number(value):
    return {"shadow": {"type": "math_number", "fields": {"NUM": value}}}


def move(mm):
    return {"type": "mp_move", "fields": {"DIRECTION": "FORWARD", "UNIT": "MM"}, "inputs": {"AMOUNT": number(mm)}}


def turn(degrees):
    return {"type": "mp_move_turn",
            "inputs": {"ANGLE": {"shadow": {"type": "mp_turn_angle", "fields": {"ANGLE": degrees}}}}}


def repeat(times, *body):
    return {"type": "controls_repeat_ext", "inputs": {"TIMES": number(times), "DO": {"block": chain(*body)}}}


def chain(first, *rest):
    return {**first, "next": {"block": chain(*rest)}} if rest else first


def program(*blocks):
    return {"blocks": {"languageVersion": 0, "blocks": [{**chain({"type": "mp_program"}, *blocks), "x": 40, "y": 40}]}}


SQUARE = program(repeat(4, move(120), turn(90)))
FLOWER = program(repeat(8, repeat(4, move(150), turn(90)), turn(45)))


def size(page, width, height, mobile=False, ratio=1):
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": ratio, "mobile": mobile})


def shot(page, name):
    page.shot().save(os.path.join(SHOTS, f"{name}.png"))


def opened(page, level, blocks, locale="en", ink="blue"):
    """A level's page with this program kept, and run to its end."""
    page.go(f"{BASE}/docs")
    levels = {level: {"passed": False, "stars": 0, "blocks": None, "program": blocks}}
    kept = {"matpilot.locale.v1": locale, "matpilot.draw.ink.v1": ink,
            PROGRESS: json.dumps({"robotPorts": 2, "levels": levels})}
    page.eval(f"localStorage.clear(); for (const [key, value] of Object.entries({json.dumps(kept)})) localStorage.setItem(key, value)")
    page.go(f"{BASE}/learn/{level}")
    page.until(f"{VIEW}?.dataset.status === 'ready' && !!{T('learn-run')} && !{T('learn-run')}.disabled", timeout=150)
    page.wait(0.5)
    over = f"(!!{T('draw-done')} || !!{T('learn-result')})"
    page.click(T("learn-run"))
    page.until(f"!!{T('learn-skip')} || {over}", timeout=90)
    page.eval(f"{T('learn-skip')}?.click()")
    page.until(over, timeout=30)
    page.wait(0.7)


def press_video(page):
    page.eval(f"{T('film-open')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T("film-open"))


def made(page, timeout=400):
    """Waits for the film, and says what the browser says of it."""
    begun = time.time()
    page.until(f"!!{T('film-video')} || !!{T('film-failed')}", timeout=timeout)
    took = time.time() - begun
    if page.eval(f"!!{T('film-failed')}"):
        return None
    page.until(f"{T('film-video')}.readyState >= 2", timeout=30)
    says = page.eval(f"(() => {{ const v = {T('film-video')}; return {{ seconds: v.duration, width: v.videoWidth, height: v.videoHeight, bytes: Number(v.dataset.bytes) }}; }})()")
    print(f"     made in {took:.0f} s: {says['seconds']:.1f} s, {says['bytes'] / 1e6:.2f} MB", flush=True)
    return says


# A picture of the film at `at` seconds (from its end when below 0), as rows of the colours seen at
# some places of it, each from 0 to 1 across and down.
def looks(page, at, places, name=None):
    told = page.eval(f"""(async () => {{
      const v = {T('film-video')}; v.pause();
      const at = {at} < 0 ? v.duration + {at} : {at};
      await new Promise((done) => {{ v.onseeked = done; v.currentTime = at; }});
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
      const pen = c.getContext('2d'); pen.drawImage(v, 0, 0);
      const all = pen.getImageData(0, 0, c.width, c.height).data;
      let blue = 0; for (let k = 0; k < all.length; k += 4) if (all[k + 2] > all[k] + 90 && all[k + 2] > all[k + 1] + 60) blue += 1;
      return {{ blue, seen: {json.dumps(places)}.map(([x, y]) => [...pen.getImageData(Math.round(x * (c.width - 1)), Math.round(y * (c.height - 1)), 1, 1).data.slice(0, 3)]), url: {json.dumps(bool(name))} ? c.toDataURL('image/png') : null }};
    }})()""")
    if name:
        import base64
        with open(os.path.join(SHOTS, f"{name}.png"), "wb") as out:
            out.write(base64.b64decode(told["url"].split(",", 1)[1]))
    return told


def white(colour):
    return min(colour) > 246


def saved(page, folder):
    """The file Save gives."""
    page.click(T("film-save"))
    path = os.path.join(folder, "matpilot-video.mp4")
    until = time.time() + 20
    while time.time() < until and not os.path.exists(path):
        page.wait(0.3)
    page.wait(0.7)
    if not os.path.exists(path):
        return b""
    shutil.copy(path, os.path.join(SHOTS, "saved.mp4"))
    with open(path, "rb") as file:
        return file.read()


def boxes(file):
    """The names of a file's outermost boxes."""
    at, found = 0, []
    while at + 8 <= len(file):
        long, name = struct.unpack(">I4s", file[at:at + 8])
        found.append(name.decode("latin-1"))
        at += max(8, long)
    return found if at == len(file) else [*found, "?"]


def the_drawing(page):
    size(page, 1280, 720)
    folder = tempfile.mkdtemp(prefix="matpilot-film-saved-")
    page.send("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": folder})
    opened(page, "draw", SQUARE)
    at_rest = page.shot(page.rect(VIEW)).convert("RGB")
    shot(page, "draw-button")
    check("Video is beside Save the picture", page.eval(f"{T('film-open')}.parentElement === {T('draw-save')}.parentElement && {T('film-open')}.ariaDisabled !== 'true'"))
    press_video(page)
    page.until(f"({T('film-share')}?.value ?? 0) > 8", timeout=120)
    shot(page, "draw-making")
    says = made(page)
    check("a film is made of a drawing", says is not None)
    if not says:
        return
    check("it is 960 × 720, and as long as the run and its end", (says["width"], says["height"]) == (960, 720) and 6 < says["seconds"] < 13, str(says))
    first = looks(page, 0.05, [[0.5, 0.97]], "film-draw-first")
    half = looks(page, says["seconds"] * 0.45, [], "film-draw-half")
    last = looks(page, -0.1, [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.5, 0.4]], "film-draw-last")
    check("it begins with a mat that has no line yet, and the line grows", half["blue"] > first["blue"] + 200, f"{first['blue']} → {half['blue']}")
    check("it ends with the finished drawing, on white", last["blue"] > 8000 and all(white(each) for each in last["seen"]), f"{last['blue']} {last['seen']}")
    shot(page, "draw-film")
    file = saved(page, folder)
    check("Save saves that film, an MP4 that starts while it loads",
          len(file) == says["bytes"] and boxes(file) == ["ftyp", "moov", "mdat"], f"{len(file)} {boxes(file)[:6]}")
    check("the page says it is saved", "aved" in page.eval(f"{T('film-said')}.innerText"))
    shutil.rmtree(folder, ignore_errors=True)
    check("Save has the focus", page.eval(f"document.activeElement === {T('film-save')}"))
    page.eval(f"{T('film-dialog')}.querySelector('.dialog-header button').click()")
    page.wait(0.5)
    page.eval("window.scrollTo(0, 0); for (const each of document.querySelectorAll('*')) if (each.scrollTop && !each.closest('.injectionDiv')) each.scrollTop = 0")
    page.wait(0.5)
    now = page.shot(page.rect(VIEW)).convert("RGB")
    changed = sum(count for count, colour in ImageChops.difference(at_rest, now).getcolors(1 << 24) if max(colour) > 24)
    check("the page's own view is as it was", at_rest.size == now.size and changed < at_rest.width * at_rest.height / 500, f"{changed} points")


def stopping(page):
    size(page, 1280, 720)
    early = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": COUNT})
    opened(page, "draw", FLOWER)
    press_video(page)
    page.until(f"({T('film-share')}?.value ?? 0) > 1", timeout=120)
    gap = page.eval("""(async () => {
      let most = 0, last = performance.now(); const until = last + 4000;
      while (performance.now() < until) {
        await new Promise((done) => setTimeout(done, 0));
        const now = performance.now(); most = Math.max(most, now - last); last = now;
      }
      return Math.round(most);
    })()""")
    picture = page.eval(f"{T('film-share')}.value")
    print(f"     the page answered every {gap} ms at the longest, at {picture}%", flush=True)
    check("the page answers while a film is made", gap < 1500, f"{gap} ms")
    page.click(T("film-stop"))
    check("Stop ends it", not page.eval(f"!!{T('film-dialog')}"))
    press_video(page)
    page.until(f"({T('film-share')}?.value ?? 0) > 0", timeout=120)
    check("the next press makes another", True)
    page.click(T("film-stop"))
    page.wait(0.5)
    made_, drawing = page.eval("[window.views.length, window.views.filter((view) => view.deref() && !view.deref().isContextLost()).length]")
    check("only the page's own view keeps its graphics", made_ >= 3 and drawing == 1, f"{drawing} of {made_}")
    page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": early["identifier"]})


def long_and_flat(page):
    """A browser without WebGL: the run is drawn from above, and so is its film. A flower of a minute."""
    size(page, 1280, 720)
    opened(page, "draw", FLOWER, ink="blue")
    check("no 3D: the page is drawn from above", page.eval(f"{VIEW}.dataset.flat ?? null") == "no-webgl")
    press_video(page)
    says = made(page)
    check("a film is made there too", says is not None)
    if not says:
        return
    check("a minute's run is a film of about 20 seconds, under 8 MB", 15 < says["seconds"] < 24 and says["bytes"] < 8_000_000, str(says))
    first = looks(page, 0.05, [[0.3, 0.5]], "film-flat-first")
    looks(page, says["seconds"] * 0.6, [], "film-flat-later")
    last = looks(page, -0.1, [[0.02, 0.02], [0.98, 0.98]], "film-flat-last")
    check("the robot is on its mat from the first picture", min(first["seen"][0]) > 225, str(first["seen"]))
    check("it ends with the flower", last["blue"] > 8000 and all(white(each) for each in last["seen"]), f"{last['blue']} {last['seen']}")


def a_level(page):
    size(page, 1280, 720)
    opened(page, "moves-1", program(move(100)))
    check("a level that was not passed has no film", page.eval(f"{T('learn-result')}.dataset.result") == "fail" and not page.eval(f"!!{T('film-open')}"))
    opened(page, "moves-1", program(move(450)))
    check("a level that was passed has Video beside Next", page.eval(f"{T('film-open')}?.parentElement === {T('learn-next')}.parentElement"))
    shot(page, "level-passed")
    press_video(page)
    says = made(page)
    check("its film is made", says is not None)
    if not says:
        return
    looks(page, 0.05, [], "film-level-first")
    before = looks(page, says["seconds"] - 3.2, [[0.3, 0.07]])
    last = looks(page, -0.1, [[0.3, 0.07]], "film-level-last")
    red, green, blue = last["seen"][0]
    check("it ends with the Success sign", green > red + 50 and green > blue + 30 and before["seen"][0] != last["seen"][0], f"{before['seen']} → {last['seen']}")
    shot(page, "level-film")


def no_film(page):
    size(page, 390, 844, mobile=True)
    for name, source, said in (("the browser", "delete window.VideoEncoder;", "browser cannot"),
                               ("the address", "delete window.VideoEncoder; Object.defineProperty(window, 'isSecureContext', { value: false });", "matpilot.org")):
        early = page.send("Page.addScriptToEvaluateOnNewDocument", {"source": source})
        opened(page, "draw", SQUARE)
        page.until(f"{T('film-open')}.ariaDisabled === 'true'", timeout=20)
        check(f"no film because of {name}: the button is there, and grey", page.eval(f"{T('film-open')}.checkVisibility()"))
        press_video(page)
        check("a press says why", said in (page.eval(f"{T('film-why')}?.innerText") or "") and not page.eval(f"!!{T('film-dialog')}"), str(page.eval(f"{T('film-why')}?.innerText")))
        shot(page, f"no-film-{name.split()[-1]}")
        page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": early["identifier"]})


def in_their_words(page):
    """Thai and Spanish, on a phone and on a computer: the button, the making and the film."""
    for locale, word in (("th", "วิดีโอ"), ("es", "Video")):
        for width, height in ((390, 844), (1280, 720)):
            size(page, width, height, mobile=width < 600, ratio=2 if width < 600 else 1)
            opened(page, "draw", program(move(100), turn(90)), locale=locale, ink="rainbow")
            at = f"{locale}-{width}"
            check(f"{at}: the button has its word", word in page.eval(f"{T('film-open')}.innerText"))
            page.eval(f"{T('film-open')}.scrollIntoView({{ block: 'center' }})")
            shot(page, f"{at}-button")
            press_video(page)
            page.until(f"({T('film-share')}?.value ?? 0) > 20 || !!{T('film-video')}", timeout=120)
            shot(page, f"{at}-making")
            check(f"{at}: a film is made", made(page) is not None)
            page.wait(0.5)
            shot(page, f"{at}-film")
            out = page.eval(f"(() => {{ const d = {T('film-dialog')}; const b = {T('film-save')}.getBoundingClientRect(); return [document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth, Math.round(b.bottom) - innerHeight]; }})()")
            check(f"{at}: nothing sideways, and Save is in the window", out[0] <= 0 and out[1] <= 0 and out[2] <= 0, str(out))


CHECKS = [the_drawing, stopping, a_level, no_film, in_their_words]


def browser_with(flags, checks):
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    profile = tempfile.mkdtemp(prefix="matpilot-film-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", *flags, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(PORT)
        for each in checks:
            each(page)
        errors = [error for error in page.errors() if "WebGL" not in error]
        check("no errors on the page", not errors, "; ".join(errors)[:300])
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    only = sys.argv[2:]
    wanted = [each for each in CHECKS if not only or each.__name__ in only]
    if wanted:
        # Only the 3D on the graphics chip Chromium pretends to have, as in learn_watch.py; on a
        # machine with a chip, GPU=1 takes that.
        browser_with(["--use-gl=angle", "--use-angle=gl-egl" if os.environ.get("GPU") else "--use-angle=swiftshader-webgl",
                      "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], wanted)
    if not only or "long_and_flat" in only:
        browser_with(["--disable-gpu", "--disable-software-rasterizer"], [long_and_flat])
    print(f"{sum(results)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
