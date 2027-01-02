#!/usr/bin/env python3
"""End-to-end check of the lesson clips on the Learn map (docs/adr/0030-lesson-videos.md, the
maintainer's ask of 2026-12-18), on the built site with its clips, in headless Chrome:

- in every unit's row the clip's tile is first, before the first level, the same size as a
  level's picture, with its still, its length and "Watch the lesson"; it is not a level: the
  levels' test ids, the map's count, each unit's "0 of N" and Start are as before;
- every clip's files are served by the site with their types (video/mp4, text/vtt, image/jpeg),
  and a range request gets 206 and just that part (a video's seeking needs it). On a *.pages.dev
  address, which answers ranges with the whole file (ADR 0030, "Found on the first preview"),
  that is printed as a NOTE, and the clip must still play and seek;
- every unit's clip opens in the dialog and loads, as long as the list says;
- ONE video element plays the clip, its voice in its own file (D5, the maintainer's decision of
  2026-12-18 ~19:00): no audio elements, its sound decoded; pressed, it plays as it opens, in
  English on an English site, with English captions; Pause and Play; the slider; Sound off;
  captions off;
- the language buttons switch to Thai while it plays: the Thai file goes on from the same moment
  (within 0.3 s), playing, with Thai captions and the page's words in Thai; back to English the
  same; a Thai site opens a clip in Thai;
- the focus starts on Play, Space pauses, and Escape closes the dialog, stopping the sound, with
  the focus back on the tile;
- on a Spanish site (D12), whose language the clips have in captions only: a clip speaks English with
  Spanish captions, of two short rows, and says so; the language buttons change the voice and
  nothing else, never the page's language nor the captions'; the Thai site afterwards is as ever;
  at a phone's width (390 × 844) too; saved, it plays with the network off, with its captions; the
  clips whose words are drawn in the picture still say they are not in the page's language;
- at a phone's width (360 × 740) the tile is first and nothing scrolls sideways, on the map or in
  the player, whose controls stay inside it;
- when the device asks for less motion, the clip waits on its still with Play, then plays;
- where the host answers no ranges the clip is fetched whole and plays from a blob: address;
- a clip whose file cannot play says so, with one technical line; captions that fail do not stop
  the clip;
- saved on this device one language at a time (D8): Save for offline, Also save the other
  language, the tile's mark, the dialog's count; with the network off a saved language plays and
  the other says it is not saved; a saved file with one byte changed is not played, is no longer
  called saved, and can be saved again; Remove; Save all in the site's language and Stop; Remove all;
- no page errors.

Usage: learn_lessons.py https://<branch>.matpilot.pages.dev [PART …]   (a part is the name of one of
PARTS below, e.g. spanish_site; all of them without one. where_it_plays needs files_served before it. CHROME names the browser; E2E_PORT,
E2E_SHOTS: where the screenshots go; E2E_NO_RANGES=1 for serve.py --no-ranges)
"""
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

# The site's address (the last one given), and the names of the parts to run.
BASE = ([each for each in sys.argv[1:] if "://" in each] or ["http://127.0.0.1:3399"])[-1].rstrip("/")
ONLY = [each for each in sys.argv[1:] if "://" not in each]
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-lessons-")
LOCALE = "matpilot.locale.v1"
DIALOG = T("lesson-clip")
VIDEO = T("lesson-clip-video")
THAI = re.compile(r"[฀-๿]")
results = []
# Whether the host answers range requests (files_served finds out): the player streams there, and
# fetches the clips whole where it does not (ADR 0030 D10).
RANGES = None
# A local server started with serve.py --no-ranges, to check that path away from *.pages.dev.
NO_RANGES = os.environ.get("E2E_NO_RANGES") == "1"
# How far from the moment of the press a change of language may go on (the maintainer's ~0.3 s).
SAME_MOMENT = 0.3

with open(os.path.join(ROOT, "src", "lib", "learn", "lessons", "clips.json"), encoding="utf-8") as handle:
    CLIPS = json.load(handle)
with open(os.path.join(ROOT, "src", "lib", "learn", "lessons", "lessons.ts"), encoding="utf-8") as handle:
    LESSONS = [(unit, key, float(seconds)) for unit, key, seconds in re.findall(
        r"\{ unit: '([a-z]+)', key: '(u\d\d-[a-z]+)', seconds: ([\d.]+) \}", handle.read())]

# What the player says, as the page's state: the one video element, the language and source of
# the file in it (its data-locale and data-source), and its sound.
STATE = f"""(() => {{
  const video = {VIDEO};
  if (!video) return null;
  const tracks = [...video.textTracks].map((t) => ({{ language: t.language, mode: t.mode,
    cues: t.activeCues ? [...t.activeCues].map((c) => c.text).join(' ') : '' }}));
  const box = {DIALOG};
  return {{ open: !!box?.open, time: video.currentTime, paused: video.paused,
    locale: video.dataset.locale ?? null, captionsIn: box?.querySelector('[data-captions]')?.dataset.captions ?? null, source: video.dataset.source ?? null,
    src: (video.currentSrc || video.src).replace(/^.*\\/lessons\\//, ''),
    blob: (video.currentSrc || video.src).startsWith('blob:'), muted: video.muted,
    sound: video.webkitAudioDecodedByteCount ?? -1,
    videos: box ? box.querySelectorAll('video').length : 0,
    audios: box ? box.querySelectorAll('audio').length : 0,
    movable: !{T('lesson-clip-seek')}.disabled, duration: video.duration,
    readyState: video.readyState, tracks, lang: document.documentElement.lang,
    focus: document.activeElement?.dataset?.testid ?? null }};
}})()"""

# Notes, in the page, the moment of a press on a language button (before the page changes the
# clip) and every moment the video was moved to, with its language.
WATCH_SWITCH = f"""(() => {{
  const video = {VIDEO};
  window.__switch = {{ pressed: [], seeked: [] }};
  if (video.__watched) return true;
  video.__watched = true;
  for (const locale of ['en', 'th']) {{
    const button = document.querySelector('[data-testid=lesson-clip-lang-' + locale + ']');
    button.addEventListener('click', () => window.__switch.pressed.push([locale, video.currentTime, video.paused]));
  }}
  video.addEventListener('seeked', () => window.__switch.seeked.push([video.dataset.locale, video.currentTime]));
  return true;
}})()"""


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def size(page, width, height, less_motion=False, mobile=False):
    page.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "light"},
        {"name": "prefers-reduced-motion", "value": "reduce" if less_motion else "no-preference"}]})


def key(page, name, code, vk, text=None):
    for kind in ("keyDown", "keyUp"):
        params = {"type": kind, "key": name, "code": code, "windowsVirtualKeyCode": vk}
        if text and kind == "keyDown":
            params["text"] = text
        page.send("Input.dispatchKeyEvent", params)
    page.wait(0.4)


def open_map(page, locale="en"):
    page.go(f"{BASE}/docs")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem({json.dumps(LOCALE)}, {json.dumps(locale)})")
    page.go(f"{BASE}/learn")
    page.until(f"!!{T('learn-continue')} && !!{T('learn-lesson-moves')}", timeout=60)
    page.wait(0.8)


def state(page):
    return page.eval(STATE)


def shot(page, name):
    path = os.path.join(SHOTS, f"{name}.png")
    page.shot().save(path)
    return path


def playing(page, locale=None, timeout=30):
    """Waits until the clip plays (its time moving), in this language's file when one is named."""
    deadline = time.time() + timeout
    now = None
    while time.time() < deadline:
        now = state(page)
        if now and not now["paused"] and now["time"] > 0.3 and now["readyState"] >= 2 \
                and (locale is None or now["locale"] == locale):
            page.wait(0.4)
            later = state(page)
            if later and not later["paused"] and later["time"] > now["time"]:
                return True, later
        page.wait(0.25)
    return False, now


def one_element(now):
    """One video element and no audio element: the voice is in the clip's file (D5)."""
    return bool(now) and now["videos"] == 1 and now["audios"] == 0


def file_of(now, lesson_key, locale):
    """Whether the element holds this language's file: the host's address, or a blob: one."""
    return bool(now) and now["locale"] == locale and (now["blob"] or now["src"] == f"{lesson_key}.{locale}.mp4")


def showing(now):
    return [t["language"] for t in (now or {}).get("tracks", []) if t["mode"] == "showing"]


def open_clip(page, unit):
    page.eval(f"{T('learn-lesson-' + unit)}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T(f"learn-lesson-{unit}"))
    page.until(f"!!{DIALOG}?.open", timeout=15)


def close_clip(page):
    key(page, "Escape", "Escape", 27)
    page.until(f"!{DIALOG}", timeout=10)


def caption_shows(page, language, timeout=15):
    """Waits until a caption in this language is on screen (between two lines there is none)."""
    deadline = time.time() + timeout
    now = None
    while time.time() < deadline:
        now = state(page)
        for track in (now or {}).get("tracks", []):
            if track["language"] == language and track["mode"] == "showing" and track["cues"] \
                    and bool(THAI.search(track["cues"])) == (language == "th"):
                return True, now
        page.wait(0.25)
    return False, now


def switch(page, locale, timeout=90):
    """Presses a language's button while the clip plays, and waits until that language's file
    plays. Returns whether it plays, the moment of the press, the moment it went on from, and the
    player's state."""
    page.eval(WATCH_SWITCH)
    page.click(T(f"lesson-clip-lang-{locale}"))
    ok, now = playing(page, locale, timeout)
    marks = page.eval("window.__switch") or {"pressed": [], "seeked": []}
    pressed = next((mark for mark in marks["pressed"] if mark[0] == locale), None)
    went_on = next((mark for mark in marks["seeked"] if mark[0] == locale), None)
    if pressed and went_on:
        print(f"     to {locale}: pressed at {pressed[1]:.3f} s, went on at {went_on[1]:.3f} s "
              f"(off by {abs(went_on[1] - pressed[1]):.3f} s; source {now and now['source']})", flush=True)
    return ok, pressed, went_on, now


def same_moment(pressed, went_on):
    return bool(pressed) and bool(went_on) and abs(went_on[1] - pressed[1]) <= SAME_MOMENT


def the_map(page):
    size(page, 1280, 800)
    open_map(page)
    # The tiles' pictures load as they come near the window, as the levels' do: go down the map.
    for unit, _, _ in LESSONS:
        page.eval(f"{T('learn-lesson-' + unit)}.scrollIntoView({{ block: 'center' }})")
        page.wait(0.15)
    page.until("[...document.querySelectorAll('[data-testid^=learn-lesson-] img')].every((img) => img.complete)", timeout=30)
    # The course's units; Projects and Your levels are rows of the same kind (ADR 0033, 0023).
    units = page.eval("[...document.querySelectorAll('section.learn-unit-row[aria-labelledby^=unit-]')]"
                      ".map((row) => row.getAttribute('aria-labelledby').slice(5))")
    check("the map's units are the course's, with a clip each",
          [u for u in units if u != "own"] == [unit for unit, _, _ in LESSONS], json.dumps(units))
    rows = page.eval("""[...document.querySelectorAll(
      'section.learn-unit-row[aria-labelledby^=unit-]:not([aria-labelledby=unit-own])')].map((row) => {
      const items = [...row.querySelectorAll('ol.learn-bubbles > li')];
      const first = items[0]?.querySelector('[data-testid]')?.dataset.testid ?? null;
      const tile = row.querySelector('[data-testid^=learn-lesson-] .learn-thumb')?.getBoundingClientRect();
      const level = row.querySelector('[data-testid^=learn-bubble-] .learn-thumb')?.getBoundingClientRect();
      const picture = row.querySelector('[data-testid^=learn-lesson-] img');
      return { unit: row.getAttribute('aria-labelledby').slice(5), first,
        bubbles: row.querySelectorAll('[data-testid^=learn-bubble-]').length,
        progress: row.querySelector('.learn-unit-progress:not([data-testid])')?.textContent ?? '',
        tileSize: tile ? [Math.round(tile.width), Math.round(tile.height)] : null,
        levelSize: level ? [Math.round(level.width), Math.round(level.height)] : null,
        picture: picture ? picture.naturalWidth : 0,
        words: row.querySelector('[data-testid^=learn-lesson-]')?.innerText ?? '' };
    })""")
    check("the map has 18 units", len(rows) == 18, str(len(rows)))
    check("in every unit's row the clip's tile is first, before the first level",
          all(row["first"] == f"learn-lesson-{row['unit']}" for row in rows),
          json.dumps([(r["unit"], r["first"]) for r in rows if r["first"] != f"learn-lesson-{r['unit']}"]))
    check("every tile is the size of a level's picture",
          all(row["tileSize"] == row["levelSize"] for row in rows),
          json.dumps([(r["unit"], r["tileSize"], r["levelSize"]) for r in rows if r["tileSize"] != r["levelSize"]]))
    check("every tile shows its still", all(row["picture"] == 400 for row in rows),
          json.dumps([(r["unit"], r["picture"]) for r in rows if r["picture"] != 400]))
    lengths = {unit: seconds for unit, _, seconds in LESSONS}
    check("every tile says Watch the lesson and the clip's length",
          all("Watch the lesson" in row["words"]
              and f"{int(lengths[row['unit']] // 60)}:{int(lengths[row['unit']] % 60):02d}" in row["words"]
              for row in rows), json.dumps([(r["unit"], r["words"]) for r in rows]))
    check("each unit's '0 of N' counts its levels only",
          all(row["progress"].endswith(f"0 of {row['bubbles']}") for row in rows),
          json.dumps([(r["unit"], r["progress"], r["bubbles"]) for r in rows if not r["progress"].endswith(f"0 of {r['bubbles']}")]))
    total = sum(row["bubbles"] for row in rows)
    count = page.eval(f"{T('learn-count')}.innerText")
    check(f"the map's count is the course's {total} levels", count.startswith(f"0 of {total} levels passed"), count)
    check("Start still opens level 1-1",
          (page.eval(f"{T('learn-continue')}.getAttribute('href')") or "").endswith("/learn/moves-1"))
    check("the tiles are not levels: none has a level's test id or stars",
          page.eval("document.querySelectorAll('[data-testid^=learn-lesson-] .learn-stars, [data-testid^=learn-bubble-][data-testid*=lesson]').length") == 0)
    page.eval(f"{T('learn-lesson-moves')}.closest('section').scrollIntoView({{ block: 'start' }})")
    page.wait(0.6)
    shot(page, "map-desktop-en")


def files_served(page):
    """Every clip's files on the site, with their types, and a range request answered with 206."""
    open_map(page)
    script = f"""(async () => {{
      const out = [];
      for (const file of {json.dumps([f["name"] for f in CLIPS["files"]])}) {{
        const response = await fetch('/lessons/' + file, {{ method: 'HEAD', cache: 'no-store' }});
        out.push([file, response.status, response.headers.get('content-type') ?? '',
                  Number(response.headers.get('content-length') ?? -1)]);
      }}
      return out;
    }})()"""
    answers = page.eval(script)
    sizes = {f["name"]: f["bytes"] for f in CLIPS["files"]}
    # Clips of no unit are on the list too, from releases of their own; the map does not show them.
    units = [f["name"] for f in CLIPS["files"] if f["name"].endswith(".mp4") and "release" not in f]
    others = sorted(f["name"] for f in CLIPS["files"] if f["name"].endswith(".mp4") and "release" in f)
    check(f"the list is the one-file-per-language release ({CLIPS['release']}): a clip per language, no voice file",
          # Any release since lessons-2026-12-18b (D5); the first, lessons-2026-12-18, had a voice file.
          CLIPS["release"] != "lessons-2026-12-18" and not any(n.endswith(".m4a") for n in sizes)
          and len(units) == 2 * len(LESSONS)
          # No unit's clips: installing Pybricks, and the ones about using a page (since 2026-12-29).
          and all(re.fullmatch(r"(install-pybricks|guide-[a-z-]+)\.(en|th)\.mp4", name) for name in others)
          and len(others) % 2 == 0, f"{CLIPS['release']}, {others}")
    bad = [a for a in answers if a[1] != 200]
    check(f"all {len(answers)} files of the release are on the site", not bad, json.dumps(bad[:5]))

    def kind(name):
        return {"mp4": "video/mp4", "vtt": "text/vtt", "jpg": "image/jpeg"}[name.rsplit(".", 1)[1]]
    wrong = [a for a in answers if not a[2].startswith(kind(a[0]))]
    check("each is sent with its type (video/mp4, text/vtt, image/jpeg)", not wrong, json.dumps(wrong[:5]))
    types = sorted({(a[0].split(".", 1)[1], a[2]) for a in answers})
    print("     types:", types)
    sized = [a for a in answers if a[3] not in (-1, sizes[a[0]])]
    check("each is its listed size", not sized, json.dumps(sized[:5]))
    ranged = page.eval("""(async () => {
      const r = await fetch('/lessons/u01-moves.en.mp4', { headers: { Range: 'bytes=1000-1999' }, cache: 'no-store' });
      const body = await r.arrayBuffer();
      return [r.status, r.headers.get('content-range'), body.byteLength];
    })()""")
    partial = ranged[0] == 206 and ranged[2] == 1000 and (ranged[1] or "").startswith("bytes 1000-1999/")
    global RANGES
    RANGES = partial
    if not partial and ranged[0] == 200 and (BASE.endswith(".pages.dev") or NO_RANGES):
        # Seen 2026-12-18 (ADR 0030): Cloudflare Pages' own *.pages.dev addresses answer a range
        # request with the whole file, while matpilot.org, through Cloudflare's zone, answers 206.
        # Not this site's doing; the clip must still play and seek there (checked below).
        print(f"NOTE a range request on {BASE} gets the whole file ({json.dumps(ranged)}): *.pages.dev does "
              "not answer ranges; matpilot.org does", flush=True)
    else:
        check("a range request gets 206 and just that part", partial, json.dumps(ranged))


def every_clip_loads(page):
    size(page, 1280, 800, less_motion=True)
    open_map(page)
    problems = []
    for unit, lesson_key, seconds in LESSONS:
        open_clip(page, unit)
        try:
            page.until(f"{VIDEO}?.readyState >= 1", timeout=90)
        except TimeoutError:
            problems.append(f"{unit}: did not load")
            close_clip(page)
            continue
        now = state(page)
        if abs(now["duration"] - seconds) > 0.6:
            problems.append(f"{unit}: {now['duration']:.1f} s, list {seconds}")
        if not file_of(now, lesson_key, "en"):
            problems.append(f"{unit}: holds {now['locale']} {now['src']}")
        thai = page.eval(f"fetch('/lessons/{lesson_key}.th.mp4', {{ method: 'HEAD' }}).then((r) => r.status)")
        if thai != 200:
            problems.append(f"{unit}: Thai clip {thai}")
        close_clip(page)
    check(f"every unit's clip ({len(LESSONS)}) opens and loads its English file, as long as listed; its Thai file is there",
          not problems, "; ".join(problems))


def plays_and_switches(page):
    size(page, 1280, 800)
    open_map(page)
    open_clip(page, "moves")
    now = state(page)
    check("pressed, the clip opens with the focus on Play", now and now["focus"] == "lesson-clip-play", json.dumps(now and now["focus"]))
    ok, now = playing(page, "en")
    check("it plays as it opens, in English on an English site", ok and file_of(now, "u01-moves", "en"), json.dumps(now))
    check("one video element and no audio element: the voice is in the clip's file (ADR 0030 D5)",
          one_element(now), json.dumps(now and [now["videos"], now["audios"]]))
    page.wait(1)
    now = state(page)
    check("its own sound plays: not muted, and its sound decoded", not now["muted"] and now["sound"] > 0,
          json.dumps([now["muted"], now["sound"]]))
    ok, now = caption_shows(page, "en")
    check("the English captions show, and only they", showing(now) == ["en"], json.dumps(now and now["tracks"]))
    check("an English caption is on screen", ok, json.dumps(now and now["tracks"]))
    shot(page, "player-desktop-en")
    # Thai while it plays.
    ok, pressed, went_on, now = switch(page, "th")
    check("switched to Thai while it plays, the Thai file plays", ok and file_of(now, "u01-moves", "th"), json.dumps(now))
    check(f"…from the moment of the press (within {SAME_MOMENT} s), not from the start",
          same_moment(pressed, went_on), json.dumps([pressed, went_on]))
    check("…still one element, with its sound", one_element(now) and not now["muted"], json.dumps(now))
    if RANGES:
        check("…put in inside the press where it streams", now["source"] == "stream", json.dumps(now["source"]))
    ok, now = caption_shows(page, "th")
    check("the Thai captions show, and only they", showing(now) == ["th"], json.dumps(now["tracks"]))
    check("a Thai caption is on screen", ok, json.dumps(now["tracks"]))
    title = page.eval(f"{DIALOG}.querySelector('h2').innerText")
    check("the page's words are Thai too (one language)", now["lang"] == "th" and title.startswith("คลิปบทเรียน"), f"{now['lang']} {title}")
    check("the Thai button is pressed", page.eval(f"{T('lesson-clip-lang-th')}.getAttribute('aria-pressed')") == "true")
    shot(page, "player-desktop-th")
    # Back to English.
    page.wait(2)
    ok, pressed, went_on, now = switch(page, "en")
    check("back to English while it plays, from the same moment",
          ok and file_of(now, "u01-moves", "en") and same_moment(pressed, went_on), json.dumps([pressed, went_on, now]))
    # Pause and Play.
    page.click(T("lesson-clip-play"))
    page.wait(0.5)
    now = state(page)
    check("Pause pauses it", now["paused"], json.dumps(now))
    page.click(T("lesson-clip-play"))
    ok, now = playing(page, "en")
    check("Play plays it again", ok, json.dumps(now))
    # The slider: it jumps wherever the clip streams from a host with ranges or plays from memory.
    if state(page)["movable"]:
        page.set_value("lesson-clip-seek", "60")
        page.wait(1.5)
        now = state(page)
        check("the slider jumps, and it plays on", 60 <= now["time"] < 64 and not now["paused"], json.dumps(now))
    else:
        title = page.eval(f"{T('lesson-clip-seek')}.title")
        check("where the clip cannot jump, the slider is greyed and says why", "from its start" in title, title)
    # Sound off and on.
    page.click(T("lesson-clip-mute"))
    check("Sound off mutes it", state(page)["muted"])
    page.click(T("lesson-clip-mute"))
    check("Sound on brings it back", not state(page)["muted"])
    # Captions off.
    page.click(T("lesson-clip-captions"))
    now = state(page)
    check("captions off hides them", showing(now) == [] and page.eval(f"{T('lesson-clip-captions')}.getAttribute('aria-pressed')") == "false",
          json.dumps(now["tracks"]))
    page.click(T("lesson-clip-captions"))
    # The keyboard: Space on Play, then Escape.
    page.eval(f"{T('lesson-clip-play')}.focus()")
    key(page, " ", "Space", 32, " ")
    now = state(page)
    check("Space on Play pauses it", now["paused"], json.dumps(now))
    key(page, " ", "Space", 32, " ")
    ok, _ = playing(page)
    check("Space again plays it", ok)
    key(page, "Escape", "Escape", 27)
    page.wait(0.5)
    check("Escape closes the dialog and the sound with it",
          page.eval(f"!{DIALOG} && ![...document.querySelectorAll('video, audio')].some((m) => !m.paused)"))
    check("the focus is back on the tile", page.eval("document.activeElement?.dataset?.testid") == "learn-lesson-moves",
          page.eval("document.activeElement?.dataset?.testid ?? document.activeElement?.tagName"))
    # The × closes it too.
    open_clip(page, "loops")
    page.click(f"{DIALOG}.querySelector('.dialog-header button')")
    check("the × closes it", page.eval(f"!{DIALOG}"))


def thai_site(page):
    size(page, 1280, 800)
    open_map(page, "th")
    words = page.eval(f"{T('learn-lesson-moves')}.innerText")
    check("on a Thai site the tile says ดูคลิปบทเรียน", "ดูคลิปบทเรียน" in words, words)
    page.eval(f"{T('learn-lesson-moves')}.closest('section').scrollIntoView({{ block: 'start' }})")
    page.wait(0.5)
    shot(page, "map-desktop-th")
    open_clip(page, "sensors")
    ok, now = playing(page, "th")
    check("a Thai site opens a clip in its Thai file, with Thai captions",
          ok and file_of(now, "u03-sensors", "th") and showing(now) == ["th"], json.dumps(now))
    close_clip(page)


# What tells Spanish captions from English ones, and the words beside the language buttons.
SPANISH = re.compile(r"[áéíóúñ¿¡]|\b(el|la|los|las|una|del|con|para|que|nivel)\b", re.I)
VOICE_WORDS = f"{T('lesson-clip')}.querySelector('.lesson-clip-language')?.innerText ?? ''"


def spanish_site(page):
    """D12: on a page in Spanish a unit's clip speaks English, or Thai, and is read in Spanish."""
    keys = [key for _, key, _ in LESSONS]
    for width, height, mobile in ((1280, 800, False), (390, 844, True)):
        at = f"at {width} px"
        size(page, width, height, mobile=mobile)
        open_map(page, "es")
        if not mobile:
            served = page.eval(f"""(async () => {{
              const out = [];
              for (const key of {json.dumps(keys)}) {{
                const r = await fetch('/lesson-captions/' + key + '.es.vtt', {{ cache: 'no-store' }});
                out.push([key, r.status, r.headers.get('content-type') ?? '', (await r.text()).startsWith('WEBVTT')]);
              }}
              return out;
            }})()""")
            wrong = [s for s in served if s[1] != 200 or not s[2].startswith("text/vtt") or not s[3]]
            check(f"the site has the Spanish captions of all {len(keys)} units, sent as captions",
                  len(served) == 18 and not wrong, json.dumps(wrong[:4]))
        open_clip(page, "sensors")
        ok, now = playing(page, "en")
        check(f"{at} a Spanish site plays the clip's English voice, and asks for Spanish captions",
              ok and file_of(now, "u03-sensors", "en") and now["captionsIn"] == "es" and now["lang"] == "es", json.dumps(now))
        shown = False
        deadline = time.time() + 20
        while time.time() < deadline and not shown:
            now = state(page)
            track = next((t for t in now["tracks"] if t["mode"] == "showing" and t["cues"]), None)
            shown = bool(track) and track["language"] == "es" and bool(SPANISH.search(track["cues"]))
            page.wait(0.25)
        check(f"{at} the captions on screen are the Spanish ones, and no others", shown and showing(now) == ["es"],
              json.dumps(now["tracks"]))
        check(f"{at} the dialog says it in a few words, and no longer that there is no Spanish",
              "Subtítulos en español" in page.eval(VOICE_WORDS) and "no está en español" not in page.eval(f"{DIALOG}.innerText"),
              page.eval(VOICE_WORDS))
        fits = page.eval(f"[{DIALOG}.scrollWidth <= {DIALOG}.clientWidth + 1, document.documentElement.scrollWidth <= window.innerWidth + 1]")
        check(f"{at} nothing in the dialog scrolls sideways", fits == [True, True], json.dumps(fits))
        # A cue of two rows, as the picture shows it.
        page.eval(f"{VIDEO}.currentTime = 27")
        page.wait(1.2)
        shot(page, f"player-{width}-es")
        ok, pressed, went_on, now = switch(page, "th")
        check(f"{at} ไทย gives the Thai voice from the same moment",
              ok and file_of(now, "u03-sensors", "th") and same_moment(pressed, went_on), json.dumps([pressed, went_on, now]))
        check(f"{at} …and changes nothing else: the page and the captions stay in Spanish",
              now["lang"] == "es" and now["captionsIn"] == "es" and showing(now) == ["es"]
              and page.eval(f"localStorage.getItem({json.dumps(LOCALE)})") == "es", json.dumps(now))
        shot(page, f"player-{width}-es-thai-voice")
        ok, _, _, now = switch(page, "en")
        check(f"{at} …and English again the same", ok and now["lang"] == "es" and showing(now) == ["es"], json.dumps(now))
        page.click(T("lesson-clip-captions"))
        page.wait(0.5)
        check(f"{at} the captions button puts them away", showing(state(page)) == [], json.dumps(state(page)["tracks"]))
        page.click(T("lesson-clip-captions"))
        page.wait(0.5)
        check(f"{at} …and back, in Spanish", showing(state(page)) == ["es"], json.dumps(state(page)["tracks"]))
        close_clip(page)

    # Kept on this device: the clip's files as ever; its Spanish captions are the site's own.
    size(page, 1280, 800)
    open_map(page, "es")
    open_clip(page, "moves")
    wait_source(page, "moves")
    save = page.eval(f"{T('lesson-clip-save')}?.title ?? ''")
    check("Save says what it keeps: the English voice and Spanish captions",
          "English" in save and "subtítulos en español" in save and "{" not in save, save)
    press(page, T("lesson-clip-save"))
    page.until(f"!!{T('lesson-clip-saved')}", timeout=180)
    kept = page.eval("""(async () => (await (await caches.open('matpilot-lessons')).keys())
      .map((r) => new URL(r.url).pathname).filter((p) => p.includes('u01-')).sort())()""")
    check("…and keeps the clip's own files, its Spanish captions staying with the site's copy",
          "/lessons/u01-moves.en.mp4" in kept and not any("lesson-captions" in path for path in kept), json.dumps(kept))
    close_clip(page)
    offline(page, True)
    try:
        open_clip(page, "moves")
        ok, now = playing(page, "en")
        page.wait(1)
        now = state(page)
        check("with the network off a saved clip plays, with its Spanish captions",
              ok and now["source"] == "saved" and showing(now) == ["es"], json.dumps(now))
        shot(page, "player-offline-es")
        close_clip(page)
    finally:
        offline(page, False)
    # Put away again, so that the parts after this one find nothing saved.
    open_clip(page, "moves")
    wait_source(page, "moves")
    press(page, T("lesson-clip-remove"))
    page.until(f"!!{T('lesson-clip-save')}", timeout=30)
    check("…and Quitar takes the clip off the device", saved_languages(page) == "", saved_languages(page))
    close_clip(page)

    # The clips about using a page have their words in the picture: as before.
    page.eval("window.scrollTo(0, 0)")
    page.wait(0.5)
    page.click(T("page-guide-learn"))
    page.until(f"!!{DIALOG}?.open", timeout=15)
    page.wait(1)
    check("a clip with its words in the picture still says that it is not in Spanish",
          "no está en español" in page.eval(f"{DIALOG}.innerText"), page.eval(VOICE_WORDS))
    close_clip(page)


def phone(page):
    size(page, 360, 740, mobile=True)
    open_map(page)
    check("at a phone's width the tile is still first in its row",
          page.eval("document.querySelector('[aria-labelledby=unit-moves] ol.learn-bubbles > li [data-testid]').dataset.testid") == "learn-lesson-moves")
    tile = page.rect(f"{T('learn-lesson-moves')}.querySelector('.learn-thumb')")
    level = page.rect(f"{T('learn-bubble-moves-1')}.querySelector('.learn-thumb')")
    check("…and the size of a level's picture", tile and level and [round(v) for v in tile[2:]] == [round(v) for v in level[2:]],
          json.dumps([tile, level]))
    check("nothing on the map scrolls sideways", page.eval("document.documentElement.scrollWidth <= window.innerWidth + 1"),
          json.dumps(page.eval("[document.documentElement.scrollWidth, window.innerWidth]")))
    page.eval(f"{T('learn-lesson-moves')}.closest('section').scrollIntoView({{ block: 'start' }})")
    page.wait(0.5)
    shot(page, "map-phone-en")
    open_clip(page, "moves")
    ok, now = playing(page, "en")
    check("at a phone's width the clip plays", ok, json.dumps(now))
    fits = page.eval(f"""(() => {{
      const d = {DIALOG}, r = d.getBoundingClientRect();
      const inside = [...d.querySelectorAll('button, input, video')].every((el) => {{
        const b = el.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; }});
      return {{ left: r.left, right: r.right, width: window.innerWidth, scroll: d.scrollWidth <= d.clientWidth + 1,
               page: document.documentElement.scrollWidth <= window.innerWidth + 1, inside }};
    }})()""")
    check("the player fits the phone: nothing sideways, every control inside it",
          fits["left"] >= 0 and fits["right"] <= fits["width"] and fits["scroll"] and fits["page"] and fits["inside"], json.dumps(fits))
    caption_shows(page, "en")
    shot(page, "player-phone-en")
    page.wait(1)
    ok, pressed, went_on, now = switch(page, "th")
    check("at a phone's width Thai goes on from the same moment",
          ok and file_of(now, "u01-moves", "th") and same_moment(pressed, went_on), json.dumps([pressed, went_on, now]))
    shown, _ = caption_shows(page, "th")
    check("…with Thai captions on screen", shown)
    shot(page, "player-phone-th")
    close_clip(page)


def less_motion(page):
    size(page, 1280, 800, less_motion=True)
    open_map(page)
    open_clip(page, "lines")
    page.until(f"{VIDEO}?.readyState >= 1", timeout=90)
    page.wait(2)
    now = state(page)
    check("with less motion, the clip waits on its still with Play",
          now["paused"] and now["time"] == 0
          and page.eval(f"{T('lesson-clip-play')}.getAttribute('aria-label')") == "Play", json.dumps(now))
    page.click(T("lesson-clip-play"))
    ok, now = playing(page, "en")
    check("…and Play plays it", ok, json.dumps(now))
    close_clip(page)


def source_of(page, unit):
    return page.eval(f"{T('lesson-clip-' + unit)}?.dataset.source ?? null")


def wait_source(page, unit, timeout=120):
    clip = T("lesson-clip-" + unit)
    page.until(f"!!{clip}?.dataset.source || {clip}?.dataset.stage === 'failed'", timeout=timeout)
    return source_of(page, unit)


def where_it_plays(page):
    """The host's ranges decide: streamed from the host where it answers them, else the language's
    file fetched whole, checked, and played from a blob: address, which plays and jumps on any host
    (ADR 0030 D10)."""
    size(page, 1280, 800)
    open_map(page)
    open_clip(page, "variables")
    source = wait_source(page, "variables")
    expected = "stream" if RANGES else "whole"
    check(f"where the host {'answers' if RANGES else 'does not answer'} ranges, the clip plays {expected}",
          source == expected, f"{source}, ranges {RANGES}")
    ok, now = playing(page, "en")
    check("…its English file" + (" from a blob: address" if expected == "whole" else " from the host"),
          ok and now["blob"] == (expected == "whole") and now["source"] == expected, json.dumps(now))
    page.set_value("lesson-clip-seek", "60")
    page.wait(1.5)
    now = state(page)
    check("…and the slider jumps", 60 <= now["time"] < 64 and now["movable"], json.dumps(now))
    if not RANGES:
        # The other language is fetched whole too, its progress over the clip, then goes on.
        ok, pressed, went_on, now = switch(page, "th")
        check("where it is fetched whole, Thai is fetched and goes on from the same moment",
              ok and now["blob"] and now["locale"] == "th" and same_moment(pressed, went_on),
              json.dumps([pressed, went_on, now]))
        page.wait(1)
        ok, pressed, went_on, now = switch(page, "en")
        check("…and English again, kept from before, from the same moment",
              ok and now["locale"] == "en" and same_moment(pressed, went_on), json.dumps([pressed, went_on, now]))
    close_clip(page)


def intercept(page, pattern, until, answer, then, timeout=90):
    """Answers the requests for one file with `answer` (DevTools' Fetch), from before `then()` (which
    opens the clip) until `until` is true."""
    page.send("Fetch.enable", {"patterns": [{"urlPattern": pattern, "requestStage": "Request"}]})
    seen = len(page.events)
    deadline = time.time() + timeout
    try:
        then()
        while time.time() < deadline:
            page.wait(0.2)
            for event in page.events[seen:]:
                if event.get("method") == "Fetch.requestPaused":
                    page.send("Fetch.fulfillRequest", {"requestId": event["params"]["requestId"], **answer})
            seen = len(page.events)
            if page.eval(until):
                return True
        return False
    finally:
        page.send("Fetch.disable")


def garbage_video(page):
    """A clip whose file cannot play says it could not be played on this device (not "needs the
    internet"), with one technical line; Try again plays it once the file is right."""
    size(page, 1280, 800)
    open_map(page)
    junk = {"responseCode": 200, "responseHeaders": [{"name": "Content-Type", "value": "video/mp4"}],
            "body": base64.b64encode(b"this is not a video " * 400).decode()}
    intercept(page, "*u05-functions.en.mp4*", f"!!{T('lesson-clip-failed')}", junk,
              lambda: open_clip(page, "functions"))
    failed = page.eval(f"[{T('lesson-clip-failed')}?.dataset.failure ?? null, {T('lesson-clip-failed')}?.innerText ?? '']")
    check("a clip whose file cannot play says it could not be played on this device, not that it needs the internet",
          failed[0] == "device" and "could not be played on this device" in failed[1], json.dumps(failed))
    line = page.eval(f"{T('lesson-clip-diagnosis')}?.innerText ?? ''")
    print(f"     diagnosis: {line}")
    check("…with one technical line saying what failed and where (ADR 0030 D11)",
          ("clip en | MediaError" in line or "source | ClipError" in line) and "| Chrome " in line, line)
    shot(page, "player-failed-en")
    page.click(T("lesson-clip-retry"))
    ok, now = playing(page, "en", timeout=90)
    check("Try again plays it once the file is right", ok, json.dumps(now))
    close_clip(page)
    captions_fail(page)


def captions_fail(page):
    """Captions that cannot be had do not stop the clip: it plays on, and a line says which captions
    failed and why. (Only where the clip streams: a clip fetched whole checks every file first.)"""
    if not RANGES:
        print("NOTE captions failing alone are checked where the clip streams (a host with ranges)")
        return
    open_map(page)
    gone = {"responseCode": 404, "responseHeaders": [{"name": "Content-Type", "value": "text/plain"}],
            "body": base64.b64encode(b"not here").decode()}
    intercept(page, "*u02-loops.en.vtt*", f"!!{T('lesson-clip-problem')}", gone,
              lambda: open_clip(page, "loops"), timeout=60)
    ok, now = playing(page, "en")
    line = page.eval(f"{T('lesson-clip-problem-diagnosis')}?.innerText ?? ''")
    print(f"     captions diagnosis: {line}")
    check("captions that cannot be had leave the clip playing, and say which and why",
          ok and line.startswith("captions en | ") and "404" in line and not page.eval(f"!!{T('lesson-clip-failed')}"),
          json.dumps([now, line]))
    shot(page, "player-captions-failed-en")
    close_clip(page)


def press(page, selector):
    """Brings a control into view (a dialog may scroll), then presses it as a person would."""
    page.eval(f"{selector}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(selector)


def open_offline_dialog(page):
    page.eval("window.scrollTo(0, 0)")
    page.wait(0.3)
    page.click(T("offline-button"))
    page.until(f"!!{T('offline-dialog')}?.open && !!{T('offline-clips')}", timeout=15)


def close_offline_dialog(page):
    page.eval(f"{T('offline-dialog')}.close()")
    page.wait(0.4)


# Where in the page's events the network was off: what the page logs then (a route's code it
# could not fetch, a clip it could not load) is expected, and not a page error.
OFFLINE_WINDOWS = []


def offline(page, off):
    page.send("Network.emulateNetworkConditions",
              {"offline": off, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
    if off:
        OFFLINE_WINDOWS.append([len(page.events), None])
    elif OFFLINE_WINDOWS and OFFLINE_WINDOWS[-1][1] is None:
        page.wait(1)
        OFFLINE_WINDOWS[-1][1] = len(page.events)


def page_errors(page):
    """The page's errors, but the diagnostics this check provokes on purpose (they begin
    "Lesson clip ") and what was logged while the network was off."""
    found = []
    for index, event in enumerate(page.events):
        if any(start <= index < (end if end is not None else len(page.events)) for start, end in OFFLINE_WINDOWS):
            continue
        method, params = event.get("method"), event.get("params", {})
        if method == "Runtime.exceptionThrown":
            details = params["exceptionDetails"]
            found.append(f"{details.get('text', '')} {details.get('exception', {}).get('description', '')}".strip())
        elif method == "Runtime.consoleAPICalled" and params.get("type") == "error":
            text = " ".join(str(a.get("value", a.get("description", ""))) for a in params["args"])
            if not text.startswith("Lesson clip "):
                found.append(text)
    return found


def saved_languages(page):
    return page.eval(f"{T('lesson-clip-saved')}?.dataset.languages ?? ''")


def alter_saved(page, name):
    """Changes one byte in the middle of a saved clip's file, keeping its size and its headers (the
    hash kept beside it too), and says what differs."""
    return page.eval(f"""(async () => {{
      const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
        .map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const cache = await caches.open('matpilot-lessons');
      const before = await cache.match('/lessons/{name}');
      const headers = new Headers(before.headers);
      const bytes = await before.arrayBuffer();
      const [size, hash] = [bytes.byteLength, await hex(bytes)];
      new Uint8Array(bytes)[Math.floor(size / 2)] ^= 1;
      await cache.put('/lessons/{name}', new Response(bytes, {{ headers }}));
      const after = await cache.match('/lessons/{name}');
      const read = await after.arrayBuffer();
      return {{
        changed: (await hex(read)) !== hash,
        sameSize: read.byteLength === size,
        sameHash: after.headers.get('x-matpilot-sha256') === hash,
      }};
    }})()""")


def save_from_player(page, unit):
    open_clip(page, unit)
    wait_source(page, unit)
    # Already saved when Save all finished before Stop could be pressed.
    page.until(f"!!{T('lesson-clip-save')} || !!{T('lesson-clip-saved')}", timeout=20)
    if page.eval(f"!!{T('lesson-clip-save')}"):
        press(page, T("lesson-clip-save"))
    page.until(f"!!{T('lesson-clip-saved')}", timeout=180)


def saved_on_device(page, thai=False):
    """Save for offline, one language at a time (D8 as of 2026-12-18 ~19:00): the language in use
    first, its size said; Also save the other; the tile's mark; the count in the dialog for MatPilot
    on this device; with the network off a saved language plays and the other says it is not saved,
    and an unsaved clip needs the internet; Remove; Save all in the site's language (its size
    first) and Stop; Remove all. In Thai: the words and the pictures."""
    size(page, 1280, 800, less_motion=True)
    open_map(page, "th" if thai else "en")
    here, other = ("th", "en") if thai else ("en", "th")
    open_clip(page, "moves")
    wait_source(page, "moves")
    save = page.eval(f"[{T('lesson-clip-save')}?.innerText ?? '', {T('lesson-clip-save')}?.dataset.locale ?? '']")
    check(f"the player offers Save for offline in the language in use, with its size{' (Thai)' if thai else ''}",
          ("เก็บคลิปไว้ในเครื่อง: ไทย" if thai else "Save for offline: English") in save[0] and "MB" in save[0]
          and save[1] == here, json.dumps(save))
    shot(page, "player-save-th" if thai else "player-save-en")
    press(page, T("lesson-clip-save"))
    page.until(f"!!{T('lesson-clip-saved')} && !{T('lesson-clip-saving')}", timeout=180)
    check(f"…then says Saved, in {'Thai' if thai else 'English'} only, with Remove",
          saved_languages(page) == here and page.eval(f"!!{T('lesson-clip-remove')}"), saved_languages(page))
    also = page.eval(f"[{T('lesson-clip-save-other')}?.innerText ?? '', {T('lesson-clip-save-other')}?.dataset.locale ?? '']")
    check("…and offers to save the other language too, with its size",
          ("เก็บเสียง English ด้วย" if thai else "Also save ไทย") in also[0] and "MB" in also[0] and also[1] == other,
          json.dumps(also))
    shot(page, "player-saved-th" if thai else "player-saved-en")
    close_clip(page)
    check("the map's tile shows it is saved", page.eval(f"!!{T('learn-lesson-saved-moves')}"))
    page.eval(f"{T('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    shot(page, "map-saved-th" if thai else "map-saved-en")
    open_offline_dialog(page)
    summary = page.eval(f"{T('offline-clips-summary')}.innerText")
    check("the dialog for MatPilot on this device counts it, with its size",
          ("1 จาก 18" if thai else "1 of 18") in summary and "MB" in summary, summary)
    page.eval(f"{T('offline-clips')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    shot(page, "clips-dialog-th" if thai else "clips-dialog-en")
    if thai:
        press(page, T("offline-clips-remove-all"))
        page.until(f"{T('offline-clips')}.dataset.count === '0'", timeout=20)
        close_offline_dialog(page)
        return
    close_offline_dialog(page)
    # Thai shown once while there is internet: its words are a file of their own (src/lib/i18n/tables.ts),
    # and the button below cannot show Thai without them.
    open_clip(page, "moves")
    for locale in ("th", "en"):
        page.click(T(f"lesson-clip-lang-{locale}"))
        page.until(f"document.documentElement.lang === '{locale}'", timeout=30)
        page.wait(0.5)
    close_clip(page)
    # Without the internet: the saved language plays, the other says it is not saved.
    offline(page, True)
    try:
        check("offline, the browser says so", page.eval("navigator.onLine") is False)
        open_clip(page, "moves")
        check("offline, a saved clip plays from its saved copy", wait_source(page, "moves") == "saved")
        page.click(T("lesson-clip-play"))
        ok, now = playing(page, "en")
        check("…in English, from a blob: address", ok and now["blob"] and now["source"] == "saved", json.dumps(now))
        page.click(T("lesson-clip-lang-th"))
        page.until(f"!!{T('lesson-clip-failed')}", timeout=30)
        failed = page.eval(f"[{T('lesson-clip-failed')}.dataset.failure, {T('lesson-clip-failed')}.innerText]")
        # The language button made the site Thai, so the message is in Thai: saved in English
        # only (เฉพาะเสียง English), its Thai needs the internet (ต้องใช้อินเทอร์เน็ต).
        check("offline, its Thai, not saved, says (in Thai) it is saved in English only and needs the internet",
              failed[0] == "notSaved" and "เฉพาะเสียง English" in failed[1] and "ต้องใช้อินเทอร์เน็ต" in failed[1],
              json.dumps(failed, ensure_ascii=False))
        shot(page, "player-offline-not-saved-th")
        page.click(T("lesson-clip-lang-en"))
        page.until(f"!!{T('lesson-clip-play')}", timeout=30)
        page.click(T("lesson-clip-play"))
        ok, now = playing(page, "en")
        check("…and the English button plays the saved English again", ok and now["source"] == "saved", json.dumps(now))
        close_clip(page)
        open_clip(page, "loops")
        page.until(f"!!{T('lesson-clip-failed')}", timeout=60)
        failed = page.eval(f"[{T('lesson-clip-failed')}.dataset.failure, {T('lesson-clip-failed')}.innerText]")
        check("offline, a clip not saved says it needs the internet",
              failed[0] == "offline" and "needs the internet" in failed[1], json.dumps(failed))
        shot(page, "player-offline-en")
        close_clip(page)
    finally:
        offline(page, False)
    # Also save Thai, then offline both play, Thai from the same moment.
    open_clip(page, "moves")
    wait_source(page, "moves")
    press(page, T("lesson-clip-save-other"))
    page.until(f"{T('lesson-clip-saved')}?.dataset.languages === 'en th' && !{T('lesson-clip-saving')}", timeout=180)
    words = page.eval(f"{T('lesson-clip-saved')}.innerText")
    check("Also save ไทย keeps the Thai too: Saved, English + ไทย, the size of both",
          "English + ไทย" in words and "MB" in words and not page.eval(f"!!{T('lesson-clip-save-other')}"), words)
    close_clip(page)
    offline(page, True)
    try:
        open_clip(page, "moves")
        wait_source(page, "moves")
        page.click(T("lesson-clip-play"))
        ok, now = playing(page, "en")
        page.wait(2)
        ok, pressed, went_on, now = switch(page, "th", timeout=30)
        thai_shown, _ = caption_shows(page, "th")
        check("offline, both saved: Thai plays from its copy, from the same moment, with Thai captions",
              ok and now["source"] == "saved" and now["blob"] and same_moment(pressed, went_on) and thai_shown,
              json.dumps([pressed, went_on, now]))
        page.click(T("lesson-clip-lang-en"))
        close_clip(page)
        # A saved file whose bytes are no longer the list's is not played, and not called saved.
        altered = alter_saved(page, "u01-moves.th.mp4")
        check("one byte of the saved Thai clip is changed, its size and the hash kept beside it are not",
              altered["changed"] and altered["sameSize"] and altered["sameHash"], json.dumps(altered))
        open_clip(page, "moves")
        check("offline, the English beside it still plays from its copy", wait_source(page, "moves") == "saved")
        page.click(T("lesson-clip-lang-th"))
        page.until(f"!!{T('lesson-clip-failed')}", timeout=30)
        failed = page.eval(f"[{T('lesson-clip-failed')}.dataset.failure, {T('lesson-clip-failed')}.innerText]")
        check("offline, the changed Thai is not played: it says it is saved in English only",
              failed[0] == "notSaved" and "เฉพาะเสียง English" in failed[1], json.dumps(failed, ensure_ascii=False))
        page.click(T("lesson-clip-lang-en"))
        close_clip(page)
    finally:
        offline(page, False)
    open_clip(page, "moves")
    wait_source(page, "moves")
    page.until(f"!!{T('lesson-clip-save-other')}", timeout=20)
    check("the changed file is gone: only English is called saved, and Thai is offered again",
          saved_languages(page) == "en", saved_languages(page))
    press(page, T("lesson-clip-save-other"))
    page.until(f"{T('lesson-clip-saved')}?.dataset.languages === 'en th' && !{T('lesson-clip-saving')}", timeout=180)
    check("…and saved again", saved_languages(page) == "en th", saved_languages(page))
    close_clip(page)
    # Remove, from the player: every language goes.
    open_clip(page, "moves")
    wait_source(page, "moves")
    press(page, T("lesson-clip-remove"))
    page.until(f"!!{T('lesson-clip-save')} && !{T('lesson-clip-saved')}", timeout=20)
    close_clip(page)
    check("Remove frees it in both languages: the tile's mark goes", page.eval(f"!{T('learn-lesson-saved-moves')}"))
    open_offline_dialog(page)
    check("…and the dialog counts none", page.eval(f"{T('offline-clips')}.dataset.count") == "0")
    # Save all says its language and size first; Stop stops it.
    save_all = page.eval(f"{T('offline-clips-save-all')}.innerText")
    check("Save all says the language and how much it takes first",
          "18" in save_all and "English" in save_all and "MB" in save_all, save_all)
    press(page, T("offline-clips-save-all"))
    page.until(f"!!{T('offline-clips-saving')} || {T('offline-clips')}.dataset.count === '18'", timeout=60)
    if page.eval(f"!!{T('offline-clips-saving')}"):
        page.eval(f"{T('offline-clips-saving')}.querySelector('button').click()")
        page.until(f"!{T('offline-clips-saving')}", timeout=60)
        check("Stop stops saving them all", int(page.eval(f"{T('offline-clips')}.dataset.count")) < 18)
    else:
        # A server on this computer is quicker than a press.
        check("Save all saved every clip (too quick to stop)", page.eval(f"{T('offline-clips')}.dataset.count") == "18")
    close_offline_dialog(page)
    # Two saved from their players, then Remove all.
    for unit in ("sensors", "lines"):
        save_from_player(page, unit)
        close_clip(page)
    open_offline_dialog(page)
    count = int(page.eval(f"{T('offline-clips')}.dataset.count"))
    check("two more saved, counted", count >= 2, str(count))
    press(page, T("offline-clips-remove-all"))
    page.until(f"{T('offline-clips')}.dataset.count === '0'", timeout=20)
    kept = page.eval("caches.keys().then((names) => names.filter((n) => n === 'matpilot-lessons'))")
    check("Remove all removes every saved clip and its cache", kept == [], json.dumps(kept))
    close_offline_dialog(page)
    check("…and every tile's mark", page.eval("document.querySelectorAll('[data-testid^=learn-lesson-saved-]').length") == 0)


PARTS = {
    "the_map": the_map,
    "files_served": files_served,
    "plays_and_switches": plays_and_switches,
    "thai_site": thai_site,
    "spanish_site": spanish_site,
    "phone": phone,
    "less_motion": less_motion,
    "where_it_plays": where_it_plays,
    "garbage_video": garbage_video,
    "saved_on_device": saved_on_device,
    "saved_on_device_th": lambda page: saved_on_device(page, thai=True),
    "every_clip_loads": every_clip_loads,
}


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    port = int(os.environ.get("E2E_PORT", "9378"))
    profile = tempfile.mkdtemp(prefix="matpilot-lessons-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        check(f"the clips' list and lessons.ts agree ({len(LESSONS)} clips)", len(LESSONS) == 18)
        for name in ONLY or PARTS:
            PARTS[name](page)
        errors = page_errors(page)
        check("no errors on the page (but the diagnostics provoked on purpose, and the network off)",
              not errors, "; ".join(errors))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
