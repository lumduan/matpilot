#!/usr/bin/env python3
"""End-to-end check of the lesson clips on the Learn map (docs/adr/0030-lesson-videos.md, the
maintainer's ask of 2026-12-18), on the built site with its clips, in headless Chrome:

- in every unit's row the clip's tile is first, before the first level, the same size as a
  level's picture, with its still, its length and "Watch the lesson"; it is not a level: the
  levels' test ids, the map's count, each unit's "0 of N" and Start are as before;
- every clip's files are served by the site with their types (video/mp4, audio/mp4, text/vtt,
  image/jpeg), and a range request gets 206 and just that part (a video's seeking needs it). On a
  *.pages.dev address, which answers ranges with the whole file (ADR 0030, "Found on the first
  preview"), that is printed as a NOTE, and the clip must still play and seek;
- every unit's clip opens in the dialog and its video and both voices load, as long as the list
  says;
- pressed, the clip plays as it opens, with the English voice (an English site) in step with the
  picture and English captions showing; Pause and Play; the slider jumps and the voice follows;
  Sound off; captions off;
- the language buttons in the player switch to Thai while it plays: the Thai voice goes on from
  the same moment, in step, with Thai captions and the page's words in Thai; back to English the
  same; a Thai site opens a clip in Thai;
- the focus starts on Play, Space pauses, and Escape closes the dialog, stopping the sound, with
  the focus back on the tile;
- at a phone's width (360 × 740) the tile is first and nothing scrolls sideways, on the map or in
  the player, whose controls stay inside it;
- when the device asks for less motion, the clip waits on its still with Play, then plays;
- no page errors.

Usage: learn_lessons.py https://<branch>.matpilot.pages.dev   (CHROME names the browser; E2E_PORT,
E2E_SHOTS: where the screenshots go)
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
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399").rstrip("/")
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="matpilot-lessons-")
LOCALE = "matpilot.locale.v1"
DIALOG = T("lesson-clip")
VIDEO = T("lesson-clip-video")
SOUNDS = "[data-testid^=lesson-clip-sound-]"
THAI = re.compile(r"[฀-๿]")
results = []
# Whether the host answers range requests (files_served finds out): the player streams there, and
# fetches the clips whole where it does not (ADR 0030 D10).
RANGES = None
# A local server started with serve.py --no-ranges, to check that path away from *.pages.dev.
NO_RANGES = os.environ.get("E2E_NO_RANGES") == "1"

with open(os.path.join(ROOT, "src", "lib", "learn", "lessons", "clips.json"), encoding="utf-8") as handle:
    CLIPS = json.load(handle)
with open(os.path.join(ROOT, "src", "lib", "learn", "lessons", "lessons.ts"), encoding="utf-8") as handle:
    LESSONS = [(unit, key, float(seconds)) for unit, key, seconds in re.findall(
        r"\{ unit: '([a-z]+)', key: '(u\d\d-[a-z]+)', seconds: ([\d.]+) \}", handle.read())]

# What the player says, as the page's state. Every language's voice plays; the one heard is the
# one not muted (src/lib/learn/lessons/follow.ts).
STATE = f"""(() => {{
  const video = {VIDEO}, sounds = [...document.querySelectorAll('{SOUNDS}')];
  if (!video || sounds.length === 0) return null;
  const sound = sounds.find((a) => !a.muted) ?? null;
  const tracks = [...video.textTracks].map((t) => ({{ language: t.language, mode: t.mode,
    cues: t.activeCues ? [...t.activeCues].map((c) => c.text).join(' ') : '' }}));
  return {{ open: !!{DIALOG}?.open, videoTime: video.currentTime, videoPaused: video.paused,
    heard: sound?.dataset.locale ?? null, soundTime: sound ? sound.currentTime : -1,
    soundPaused: sound ? sound.paused : true, soundSrc: sound ? sound.currentSrc || sound.src : '',
    voices: sounds.map((a) => [a.dataset.locale, a.muted, a.paused, Math.round(a.currentTime * 100) / 100]),
    muted: sounds.every((a) => a.muted), movable: !{T('lesson-clip-seek')}.disabled,
    duration: video.duration, readyState: video.readyState, tracks,
    lang: document.documentElement.lang, focus: document.activeElement?.dataset?.testid ?? null }};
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


def in_step(page, seconds=0.35):
    now = state(page)
    return now and abs(now["soundTime"] - now["videoTime"]) <= seconds, now


def playing(page, timeout=30):
    """Waits until the picture and the voice both play, the voice in step."""
    deadline = time.time() + timeout
    now = None
    while time.time() < deadline:
        now = state(page)
        if now and not now["videoPaused"] and not now["soundPaused"] and now["videoTime"] > 0.3 \
                and abs(now["soundTime"] - now["videoTime"]) <= 0.35:
            return True, now
        page.wait(0.25)
    return False, now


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
    check(f"the map's count is the course's {total} levels", count.startswith(f"0 of {total} levels passed."), count)
    check("Start still opens level 1-1",
          (page.eval(f"{T('learn-continue')}.getAttribute('href')") or "").endswith("/learn/moves-1"))
    check("the tiles are not levels: none has a level's test id or stars",
          page.eval("document.querySelectorAll('[data-testid^=learn-lesson-] .learn-stars, [data-testid^=learn-bubble-][data-testid*=lesson]').length") == 0)
    page.eval(f"{T('learn-lesson-moves')}.closest('section').scrollIntoView({{ block: 'start' }})")
    page.wait(0.6)
    shot(page, "map-desktop-en")


def files_served(page):
    """Every clip's files on the site, with their types, and a range request answered with 206."""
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
    bad = [a for a in answers if a[1] != 200]
    check(f"all {len(answers)} files of the release are on the site", not bad, json.dumps(bad[:5]))

    def kind(name):
        return {"mp4": "video/mp4", "m4a": "audio/", "vtt": "text/vtt", "jpg": "image/jpeg"}[name.rsplit(".", 1)[1]]
    wrong = [a for a in answers if not a[2].startswith(kind(a[0]))]
    check("each is sent with its type (video/mp4, audio/mp4, text/vtt, image/jpeg)", not wrong, json.dumps(wrong[:5]))
    types = sorted({(a[0].split(".", 1)[1], a[2]) for a in answers})
    print("     types:", types)
    sized = [a for a in answers if a[3] not in (-1, sizes[a[0]])]
    check("each is its listed size", not sized, json.dumps(sized[:5]))
    ranged = page.eval("""(async () => {
      const r = await fetch('/lessons/u01-moves.mp4', { headers: { Range: 'bytes=1000-1999' }, cache: 'no-store' });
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
            page.until(f"{VIDEO}?.readyState >= 1 && [...document.querySelectorAll('{SOUNDS}')]"
                       ".every((a) => a.readyState >= 1)", timeout=60)
        except TimeoutError:
            problems.append(f"{unit}: did not load")
            close_clip(page)
            continue
        now = state(page)
        if abs(now["duration"] - seconds) > 0.6:
            problems.append(f"{unit}: {now['duration']:.1f} s, list {seconds}")
        if now["heard"] != "en":
            problems.append(f"{unit}: voice {now['voices']}")
        thai = page.eval(f"""(async () => {{ const r = await fetch('/lessons/{lesson_key}.th.m4a', {{ headers: {{ Range: 'bytes=0-99' }} }});
          return r.status; }})()""")
        if thai not in (200, 206):
            problems.append(f"{unit}: Thai voice {thai}")
        close_clip(page)
    check(f"every unit's clip ({len(LESSONS)}) opens, and its video and voices load, as long as listed",
          not problems, "; ".join(problems))


def plays_and_switches(page):
    size(page, 1280, 800)
    open_map(page)
    open_clip(page, "moves")
    now = state(page)
    check("pressed, the clip opens with the focus on Play", now and now["focus"] == "lesson-clip-play", json.dumps(now and now["focus"]))
    ok, now = playing(page)
    check("it plays as it opens, the voice in step with the picture", ok, json.dumps(now))
    check("an English site gives the English voice", now and now["heard"] == "en", json.dumps(now and now["voices"]))
    ok, now = caption_shows(page, "en")
    check("the English captions show, and only they", showing(now) == ["en"], json.dumps(now and now["tracks"]))
    check("an English caption is on screen", ok, json.dumps(now and now["tracks"]))
    shot(page, "player-desktop-en")
    # Thai while it plays.
    before = state(page)["videoTime"]
    page.click(T("lesson-clip-lang-th"))
    ok, now = playing(page, timeout=20)
    check("switched to Thai while it plays, the Thai voice goes on in step", ok and now["heard"] == "th", json.dumps(now))
    check("…from the same moment, not from the start", now and now["videoTime"] >= before and now["soundTime"] >= before - 0.5,
          json.dumps([before, now and now["videoTime"], now and now["soundTime"]]))
    check("one voice at a time: the English voice paused and muted (iOS, ADR 0030 D5)",
          now and ["en", True, True] == (next((v for v in now["voices"] if v[0] == "en"), [None] * 4))[:3],
          json.dumps(now and now["voices"]))
    ok, now = caption_shows(page, "th")
    check("the Thai captions show, and only they", showing(now) == ["th"], json.dumps(now["tracks"]))
    check("a Thai caption is on screen", ok, json.dumps(now["tracks"]))
    title = page.eval(f"{DIALOG}.querySelector('h2').innerText")
    check("the page's words are Thai too (one language)", now["lang"] == "th" and title.startswith("คลิปบทเรียน"), f"{now['lang']} {title}")
    check("the Thai button is pressed", page.eval(f"{T('lesson-clip-lang-th')}.getAttribute('aria-pressed')") == "true")
    shot(page, "player-desktop-th")
    # Back to English.
    page.click(T("lesson-clip-lang-en"))
    ok, now = playing(page, timeout=20)
    check("back to English while it plays, in step", ok and now["heard"] == "en", json.dumps(now))
    # Pause and Play.
    page.click(T("lesson-clip-play"))
    page.wait(0.5)
    now = state(page)
    check("Pause pauses the picture and the voice", now["videoPaused"] and now["soundPaused"], json.dumps(now))
    page.click(T("lesson-clip-play"))
    ok, now = playing(page)
    check("Play plays both again, in step", ok, json.dumps(now))
    # The slider: where the host answers ranges it jumps; on *.pages.dev, which does not, it is greyed
    # with a title saying why (ADR 0030, "Found on the first preview").
    if state(page)["movable"]:
        page.set_value("lesson-clip-seek", "60")
        page.wait(1.5)
        ok, now = in_step(page)
        check("the slider jumps, and the voice follows", ok and 60 <= now["videoTime"] < 64, json.dumps(now))
    else:
        title = page.eval(f"{T('lesson-clip-seek')}.title")
        print(f"NOTE the host answers no ranges: the slider is greyed ({title})", flush=True)
        check("where the clip cannot jump, the slider is greyed and says why",
              BASE.endswith(".pages.dev") and "from its start" in title, title)
    # The voices stay in step the whole time, also without jumps.
    page.wait(3)
    ok, now = in_step(page)
    check("after a while the voice heard is still in step with the picture", ok, json.dumps(now))
    # Sound off and on.
    page.click(T("lesson-clip-mute"))
    check("Sound off mutes the voice", state(page)["muted"])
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
    check("Space on Play pauses it", now["videoPaused"] and now["soundPaused"], json.dumps(now))
    key(page, " ", "Space", 32, " ")
    ok, _ = playing(page)
    check("Space again plays it", ok)
    key(page, "Escape", "Escape", 27)
    page.wait(0.5)
    check("Escape closes the dialog and the sound with it",
          page.eval(f"!{DIALOG} && ![...document.querySelectorAll('audio')].some((a) => !a.paused)"))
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
    ok, now = playing(page)
    check("a Thai site opens a clip with the Thai voice and Thai captions",
          ok and now["heard"] == "th" and showing(now) == ["th"], json.dumps(now))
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
    ok, now = playing(page)
    check("at a phone's width the clip plays, in step", ok, json.dumps(now))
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
    page.click(T("lesson-clip-lang-th"))
    ok, now = playing(page, timeout=20)
    check("at a phone's width the Thai voice goes on in step", ok and now["heard"] == "th", json.dumps(now))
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
          now["videoPaused"] and now["soundPaused"] and now["videoTime"] == 0
          and page.eval(f"{T('lesson-clip-play')}.getAttribute('aria-label')") == "Play", json.dumps(now))
    page.click(T("lesson-clip-play"))
    ok, now = playing(page)
    check("…and Play plays it, in step", ok, json.dumps(now))
    close_clip(page)


def source_of(page, unit):
    return page.eval(f"{T('lesson-clip-' + unit)}?.dataset.source ?? null")


def wait_source(page, unit, timeout=120):
    clip = T("lesson-clip-" + unit)
    page.until(f"!!{clip}?.dataset.source || {clip}?.dataset.stage === 'failed'", timeout=timeout)
    return source_of(page, unit)


def where_it_plays(page):
    """The host's ranges decide: streamed from the host where it answers them, else fetched whole,
    checked, and played from blob: addresses, which play and jump on any host (ADR 0030 D10)."""
    size(page, 1280, 800)
    open_map(page)
    open_clip(page, "variables")
    source = wait_source(page, "variables")
    expected = "stream" if RANGES else "whole"
    check(f"where the host {'answers' if RANGES else 'does not answer'} ranges, the clip plays {expected}",
          source == expected, f"{source}, ranges {RANGES}")
    ok, now = playing(page)
    blob = page.eval(f"{VIDEO}.currentSrc.startsWith('blob:')")
    check("…its picture and voice in step" + (" from blob: addresses" if expected == "whole" else ""),
          ok and blob == (expected == "whole"), json.dumps(now))
    page.set_value("lesson-clip-seek", "60")
    page.wait(1.5)
    ok, now = in_step(page)
    check("…and the slider jumps, the voice following",
          ok and 60 <= now["videoTime"] < 64 and now["movable"], json.dumps(now))
    close_clip(page)


def garbage_video(page):
    """A picture that cannot play: no voice is heard without it, the player says it could not be
    played on this device (not "needs the internet"), and Try again plays it once the file is right."""
    size(page, 1280, 800)
    open_map(page)
    page.send("Fetch.enable", {"patterns": [{"urlPattern": "*u05-functions.mp4*", "requestStage": "Request"}]})
    seen = len(page.events)
    open_clip(page, "functions")
    loudest = 0.0
    deadline = time.time() + 90
    while time.time() < deadline:
        page.wait(0.2)
        for event in page.events[seen:]:
            if event.get("method") == "Fetch.requestPaused":
                page.send("Fetch.fulfillRequest", {
                    "requestId": event["params"]["requestId"], "responseCode": 200,
                    "responseHeaders": [{"name": "Content-Type", "value": "video/mp4"}],
                    "body": base64.b64encode(b"this is not a video " * 400).decode()})
        seen = len(page.events)
        voices = page.eval(f"[...document.querySelectorAll('{SOUNDS}')].map((a) => a.paused ? 0 : a.currentTime)") or []
        loudest = max([loudest, *voices])
        if page.eval(f"!!{T('lesson-clip-failed')}"):
            break
    page.send("Fetch.disable")
    failed = page.eval(f"[{T('lesson-clip-failed')}?.dataset.failure ?? null, {T('lesson-clip-failed')}?.innerText ?? '']")
    check("a picture that cannot play: no voice plays without it", loudest < 0.5, f"a voice reached {loudest:.2f} s")
    check("…and the player says it could not be played on this device, not that it needs the internet",
          failed[0] == "device" and "could not be played on this device" in failed[1], json.dumps(failed))
    line = page.eval(f"{T('lesson-clip-diagnosis')}?.innerText ?? ''")
    print(f"     diagnosis: {line}")
    check("…with one technical line saying what failed and where (ADR 0030 D11)",
          ("picture | MediaError" in line or "source | ClipError" in line) and "| Chrome " in line, line)
    shot(page, "player-failed-en")
    page.click(T("lesson-clip-retry"))
    ok, now = playing(page, timeout=90)
    check("Try again plays it once the file is right", ok, json.dumps(now))
    close_clip(page)
    voice_fails(page)


def voice_fails(page):
    """A voice that cannot play does not stop the picture: it plays on with captions, and a line
    says which voice failed and why. (Only where the clip streams: a clip fetched whole checks
    every file first and does not start with a damaged one.)"""
    if not RANGES:
        print("NOTE a voice failing alone is checked where the clip streams (a host with ranges)")
        return
    open_map(page)
    page.send("Fetch.enable", {"patterns": [{"urlPattern": "*u02-loops.en.m4a*", "requestStage": "Request"}]})
    seen = len(page.events)
    open_clip(page, "loops")
    deadline = time.time() + 60
    while time.time() < deadline:
        page.wait(0.2)
        for event in page.events[seen:]:
            if event.get("method") == "Fetch.requestPaused":
                page.send("Fetch.fulfillRequest", {
                    "requestId": event["params"]["requestId"], "responseCode": 200,
                    "responseHeaders": [{"name": "Content-Type", "value": "audio/mp4"}],
                    "body": base64.b64encode(b"this is not a voice " * 400).decode()})
        seen = len(page.events)
        if page.eval(f"!!{T('lesson-clip-problem')}"):
            break
    page.send("Fetch.disable")
    page.wait(2)
    video = page.eval(f"[{VIDEO}?.currentTime ?? -1, {VIDEO}?.paused ?? true, !!{T('lesson-clip-failed')}]")
    line = page.eval(f"{T('lesson-clip-problem-diagnosis')}?.innerText ?? ''")
    print(f"     voice diagnosis: {line}")
    check("a voice that cannot play leaves the picture playing, and says which voice and why",
          video[0] > 0.5 and not video[1] and not video[2] and line.startswith("voice en | MediaError"),
          json.dumps([video, line]))
    shot(page, "player-voice-failed-en")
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


def save_from_player(page, unit):
    open_clip(page, unit)
    wait_source(page, unit)
    # Already saved when Save all finished before Stop could be pressed.
    page.until(f"!!{T('lesson-clip-save')} || !!{T('lesson-clip-saved')}", timeout=20)
    if page.eval(f"!!{T('lesson-clip-save')}"):
        press(page, T("lesson-clip-save"))
    page.until(f"!!{T('lesson-clip-saved')}", timeout=180)


def saved_on_device(page, thai=False):
    """Save for offline, the tile's mark, the count in the dialog for MatPilot on this device; with
    the network off a saved clip plays (both languages) and an unsaved one needs the internet;
    Remove; Save all (its size first) and Stop; Remove all. In Thai: the words and the pictures."""
    size(page, 1280, 800, less_motion=True)
    open_map(page, "th" if thai else "en")
    open_clip(page, "moves")
    wait_source(page, "moves")
    save = page.eval(f"{T('lesson-clip-save')}?.innerText ?? ''")
    check(f"the player offers Save for offline, with its size{' (Thai)' if thai else ''}",
          ("เก็บคลิปไว้ในเครื่อง" if thai else "Save for offline") in save and "MB" in save, save)
    shot(page, "player-save-th" if thai else "player-save-en")
    press(page, T("lesson-clip-save"))
    page.until(f"!!{T('lesson-clip-saved')}", timeout=180)
    check("…then says Saved, with Remove", page.eval(f"!!{T('lesson-clip-remove')}"))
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
    # Without the internet.
    offline(page, True)
    try:
        check("offline, the browser says so", page.eval("navigator.onLine") is False)
        open_clip(page, "moves")
        check("offline, a saved clip plays from its saved copy", wait_source(page, "moves") == "saved")
        page.click(T("lesson-clip-play"))
        ok, now = playing(page)
        check("…its picture and voice in step, from blob: addresses",
              ok and page.eval(f"{VIDEO}.currentSrc.startsWith('blob:')"), json.dumps(now))
        page.click(T("lesson-clip-lang-th"))
        ok, now = playing(page, timeout=20)
        thai_shown, _ = caption_shows(page, "th")
        check("…and in Thai too, with Thai captions, still offline",
              ok and now["heard"] == "th" and thai_shown, json.dumps(now))
        page.click(T("lesson-clip-lang-en"))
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
    # Remove, from the player.
    open_clip(page, "moves")
    wait_source(page, "moves")
    press(page, T("lesson-clip-remove"))
    page.until(f"!!{T('lesson-clip-save')}", timeout=20)
    close_clip(page)
    check("Remove frees it: the tile's mark goes", page.eval(f"!{T('learn-lesson-saved-moves')}"))
    open_offline_dialog(page)
    check("…and the dialog counts none", page.eval(f"{T('offline-clips')}.dataset.count") == "0")
    # Save all says its size first; Stop stops it.
    save_all = page.eval(f"{T('offline-clips-save-all')}.innerText")
    check("Save all says how much it takes first", "18" in save_all and "MB" in save_all, save_all)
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
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/json/version", timeout=2)
                break
            except OSError:
                time.sleep(0.1)
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        page = dp.Page(json.loads(urllib.request.urlopen(request, timeout=10).read())["webSocketDebuggerUrl"])
        check(f"the clips' list and lessons.ts agree ({len(LESSONS)} clips)", len(LESSONS) == 18)
        the_map(page)
        files_served(page)
        plays_and_switches(page)
        thai_site(page)
        phone(page)
        less_motion(page)
        where_it_plays(page)
        garbage_video(page)
        saved_on_device(page)
        saved_on_device(page, thai=True)
        every_clip_loads(page)
        errors = page_errors(page)
        check("no errors on the page (but the diagnostics provoked on purpose, and the network off)",
              not errors, "; ".join(errors))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
