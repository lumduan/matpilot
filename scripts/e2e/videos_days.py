#!/usr/bin/env python3
"""End-to-end check of the videos' days (docs/adr/0051-films-on-their-day.md) on the built site, in
headless Chromium with a pretended clock:

- the whole calendar by `/videos?day=…`: before the first episode its picture and its day; a minute
  before each one's time nothing, some minutes after it its card, and the day of the next; the week
  off between two seasons; after the last, every card and no day;
- the day is the visitor's: in Thailand, in Hawaii (Sunday morning) and on Kiritimati (Monday),
  in English and in Thai, and no year;
- a page left open over an episode's time shows it by itself;
- the real page, with nothing asked, at four moments of the device's clock: before the first
  episode, just after it, in a week off and after the last. What it shows is what the build has:
  only episodes whose video is on the list (src/lib/videos.ts), and the link in the top bar and on
  the home page with them. With an empty list nothing appears, whatever the clock says. The next day
  is there only if the build tells it (SHOW_NEXT_DAY);
- a link to YouTube is only ever to an episode whose time has come;
- the top bar of every page on the first film's evening, when Videos comes into it by itself with
  nobody watching: no row more, no other name moved, nothing cut off, at eleven widths in both
  languages (once a video is on the list);
- at 360 px and 1280 px, light and dark, in both languages: nothing scrolls sideways, no word is cut
  off; the pages are photographed; no page errors, so none from React about the built page.

Usage: videos_days.py http://127.0.0.1:3399   (CHROME names the browser; E2E_PORT, E2E_SHOTS)
"""
import glob
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="videos-days-shots-")
LOCALE = "matpilot.locale.v1"
# Long enough after an episode's time for the site (GRACE_MINUTES in the calendar is less).
AFTER = timedelta(minutes=30)
MINUTE = timedelta(minutes=1)
# Zones without a summer time: Thailand, Hawaii, and the first place where a day begins.
ZONES = {"Asia/Bangkok": 7, "Pacific/Honolulu": -10, "Pacific/Kiritimati": 14}
THAI_DAYS = ["วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์", "วันอาทิตย์"]
THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
               "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"]
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def device(page, zone="UTC", width=1280, height=900, dark=False):
    mobile = width < 600
    page.send("Emulation.setTimezoneOverride", {"timezoneId": zone})
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 2 if mobile else 1, "mobile": mobile})
    page.send("Emulation.setEmulatedMedia", {"features": [
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
        {"name": "prefers-reduced-motion", "value": "reduce"}]})


def speak(page, locale):
    page.go(f"{BASE}/robots.txt")
    page.eval(f"localStorage.setItem('{LOCALE}', '{locale}')")


def iso(moment):
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class Clock:
    """The device's clock, for every page opened from now on: `at` when a page starts, running on."""

    def __init__(self, page):
        self.page, self.script = page, None

    def set(self, at=None):
        if self.script:
            self.page.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": self.script})
            self.script = None
        if at is None:
            return
        self.script = self.page.send("Page.addScriptToEvaluateOnNewDocument", {"source": f"""(() => {{
          const Real = Date, ahead = Real.parse('{iso(at)}') - Real.now();
          window.Date = class extends Real {{
            constructor(...of) {{ if (of.length) super(...of); else super(Real.now() + ahead); }}
            static now() {{ return Real.now() + ahead; }}
          }};
        }})()"""})["identifier"]


def videos(page, query=""):
    page.go(f"{BASE}/videos{query}")
    page.until(f"!!{T('videos-page')} && !document.querySelector('[data-waiting]')")
    page.wait(0.3)


SEEN = """(() => {
  const next = document.querySelector('[data-testid=videos-next]');
  return {
    cards: [...document.querySelectorAll('.videos-episode')].map(el => el.id),
    marked: document.querySelectorAll('.videos-not-out').length,
    next: next && next.dataset.episode,
    day: next?.querySelector('time')?.dateTime ?? null,
    words: next?.innerText ?? '',
    picture: (() => { const img = next?.querySelector('img'); return !img || (img.complete && img.naturalWidth > 0); })(),
    none: !!document.querySelector('[data-testid=videos-none]'),
    noneSays: document.querySelector('[data-testid=videos-none]')?.innerText ?? '',
    links: [...document.querySelectorAll('.videos-page a[data-testid^=watch-]')].map(el => el.dataset.testid.slice(6)),
  }; })()"""


def moment_of(seen):
    return seen["day"] and datetime.fromisoformat(seen["day"].replace("Z", "+00:00"))


def calendar(page):
    """Walks the calendar by the page's own word: [(episode, its time)]."""
    videos(page, "?day=2026-06-01")
    seen = page.eval(SEEN)
    first = moment_of(seen)
    check("before the first episode there is its picture and its day, and no card",
          seen["cards"] == [] and seen["next"] == "s1-e1" and first and seen["picture"], repr(seen))
    check("and Learn's projects to play now", seen["none"] and "Play a project" in seen["noneSays"], seen["noneSays"])
    walked, wrong = [], []
    while seen["next"] and len(walked) < 100:
        at = moment_of(seen)
        if at is None:
            wrong.append(f"{seen['next']} has no day")
            break
        before = [episode for episode, _ in walked]
        walked.append((seen["next"], at))
        videos(page, f"?day={iso(at - MINUTE)}")
        early = page.eval(SEEN)
        if early["cards"] != before or early["next"] != walked[-1][0]:
            wrong.append(f"a minute before {walked[-1]}: {early['cards'][-2:]}, next {early['next']}")
        videos(page, f"?day={iso(at + AFTER)}")
        seen = page.eval(SEEN)
        if seen["cards"] != before + [walked[-1][0]] or seen["marked"]:
            wrong.append(f"after {walked[-1]}: {seen['cards'][-2:]}")
        if seen["next"] and moment_of(seen) and moment_of(seen) <= at:
            wrong.append(f"{seen['next']} comes before {walked[-1][0]}")
    check(f"each of the {len(walked)} episodes shows after its time and not before", not wrong and len(walked) >= 36, repr(wrong[:3]))
    check("after the last there are all of them and no next one", seen["next"] is None and len(seen["cards"]) == len(walked), repr(seen["next"]))
    return walked


def pause(walked):
    """The longest time between two episodes: a week off. (the last before it, the first after it)"""
    return max(zip(walked, walked[1:]), key=lambda pair: pair[1][1] - pair[0][1])


def whose_day(page, walked):
    (_, at), = walked[1:2]
    for zone, hours in ZONES.items():
        there = at.astimezone(timezone(timedelta(hours=hours)))
        device(page, zone)
        for locale in ("en", "th"):
            speak(page, locale)
            videos(page, f"?day={iso(at - timedelta(days=2))}")
            words = page.eval(SEEN)["words"]
            weekday, month = ((there.strftime("%A"), there.strftime("%B")) if locale == "en"
                              else (THAI_DAYS[there.weekday()], THAI_MONTHS[there.month - 1]))
            wanted = [weekday, str(there.day), month, there.strftime("%H:%M")]
            years = [str(there.year), str(there.year + 543)]
            check(f"{zone}, {locale}: the visitor's day and hour, and no year",
                  all(word in words for word in wanted) and not any(year in words for year in years),
                  f"{wanted} in {words!r}")
    device(page)
    speak(page, "en")


def left_open(page, walked):
    """The clock of `?day=` runs on: opened some seconds before the site shows an episode."""
    episode, at = walked[0]
    # By the page itself, to the minute: when after its time the site shows it.
    grace = None
    for minutes in range(0, 31):
        videos(page, f"?day={iso(at + minutes * MINUTE)}")
        if page.eval(SEEN)["cards"]:
            grace = minutes
            break
    check("an episode shows some minutes after its time on YouTube", grace and grace > 0, repr(grace))
    if not grace:
        return
    page.go(f"{BASE}/videos?day={iso(at + grace * MINUTE - timedelta(seconds=6))}")
    page.until(f"!!{T('videos-next')}")
    before = page.eval(SEEN)
    page.wait(8)
    after = page.eval(SEEN)
    check("a page left open over an episode's time shows it by itself",
          before["cards"] == [] and after["cards"] == [episode] and after["next"] == walked[1][0],
          f"{before['cards']}, then {after['cards']}, next {after['next']}")


# Where the bar's first five names are, its height, how far the page goes over its window, and the names
# cut off or in two rows.
BAR = """(() => {
  const bar = document.querySelector('.studio-bar');
  const names = [...bar.querySelectorAll('.studio-nav-link, .studio-nav-menu > summary')].filter(el => el.offsetParent);
  return { places: names.slice(0, 5).map(el => Math.round(el.getBoundingClientRect().left)), height: Math.round(bar.getBoundingClientRect().height),
    over: document.documentElement.scrollWidth - innerWidth,
    wrong: names.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().height > 40).map(el => el.textContent) };
})()"""
WIDTHS = (1920, 1440, 1366, 1280, 1264, 1201, 1100, 1024, 834, 768, 360)


def bars(page, clock, walked):
    first = walked[0][1]
    for locale in ("en", "th"):
        speak(page, locale)
        for path in ("/", "/blocks", "/robot", "/mats", "/learn", "/learn/lane-2", "/learn/make", "/docs"):
            seen = []
            for at in (first - MINUTE, first + AFTER):
                clock.set(at)
                device(page)
                page.go(f"{BASE}{path}")
                page.until("!document.documentElement.hasAttribute('data-words-wait') && !!document.querySelector('.studio-bar .studio-nav-link')")
                page.wait(0.6)
                each = {}
                for width in WIDTHS:
                    device(page, width=width, height=800)
                    page.wait(0.1)
                    each[width] = page.eval(BAR)
                seen.append(each)
            before, after = seen
            # One more row is 36 px or more; a few are only a taller button on the bar's other row.
            wrong = {width: (before[width], after[width]) for width in WIDTHS
                     if after[width]["places"] != before[width]["places"] or after[width]["wrong"]
                     or after[width]["height"] > before[width]["height"] + 12
                     or after[width]["over"] > max(0, before[width]["over"])}
            check(f"{locale} {path}: on the first film's evening the top bar has no row more, and no name in it moves", not wrong, repr(wrong))
    device(page)
    speak(page, "en")


def real_page(page, clock, walked):
    """Nothing asked in the address: the device's clock, and the list the site was built with."""
    clock.set(walked[-1][1] + timedelta(days=30))
    videos(page, "?show=all")
    listed = page.eval(SEEN)["links"]
    (last, off), (first_after, back) = pause(walked)
    if listed:
        bars(page, clock, walked)
    told = None
    for name, at in (("before the first episode", walked[0][1] - timedelta(days=3)),
                     ("just after the first episode", walked[0][1] + AFTER),
                     ("in a week off", off + (back - off) / 2),
                     ("after the last episode", walked[-1][1] + timedelta(days=30))):
        clock.set(at)
        due = [episode for episode, moment in walked if moment < at]
        out = [episode for episode in due if episode in listed]
        videos(page, "?show=all")
        links = page.eval(SEEN)["links"]
        videos(page)
        seen = page.eval(SEEN)
        nav = []
        for path in ("/", "/blocks", "/learn"):
            page.go(f"{BASE}{path}")
            page.wait(0.3)
            nav.append(page.eval("document.querySelectorAll('.studio-nav-menu a[href=\"/videos\"]').length"))
        page.go(f"{BASE}/")
        home = page.eval(f"!!{T('home-videos')}")
        check(f"{name}: the cards are the episodes that are out ({len(out)} of {len(due)} due are on the list)",
              seen["cards"] == out and seen["none"] == (not out), f"{seen['cards']} for {out}")
        check(f"{name}: no video is linked before it is out", links == out, f"{links} for {out}")
        check(f"{name}: Videos is among the pages and on the home page only with a card",
              nav == [int(bool(out))] * 3 and home == bool(out), f"{nav}, {home}")
        told = bool(seen["next"]) if told is None else told
        coming = next((episode for episode, _ in walked if episode not in out), None)
        check(f"{name}: the next day is " + ("told" if told else "not told"),
              seen["next"] == (coming if told else None) and (told or not seen["day"])
              and (coming not in due or seen["day"] is None), f"{seen['next']} {seen['day']}")
    clock.set()


CUT = """[...document.querySelectorAll(['h1', 'h2', 'p', 'a', 'time', 'time span', 'time b'].map(tag => '.videos-page ' + tag).join())]
  .filter(el => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && el.clientWidth > 1
    && !el.closest('.studio-bar')).map(el => el.textContent.slice(0, 40))"""


def looks(page, walked):
    (_, off), (_, back) = pause(walked)
    moments = {"first": walked[0][1] - timedelta(days=3), "second": walked[1][1] - timedelta(days=3), "off": back - timedelta(days=3)}
    for locale, zone in (("en", "UTC"), ("th", "Asia/Bangkok")):
        for width, height in ((360, 740), (1280, 720)):
            for dark in (False, True):
                device(page, zone, width, height, dark)
                speak(page, locale)
                for name, at in moments.items():
                    label = f"{name}-{locale}-{width}-{'dark' if dark else 'light'}"
                    videos(page, f"?day={iso(at)}")
                    page.until("[...document.querySelectorAll('.videos-next img')].every(img => img.complete && img.naturalWidth > 0)")
                    wide = page.eval("document.documentElement.scrollWidth - window.innerWidth")
                    cut = page.eval(CUT)
                    check(f"{label}: nothing scrolls sideways, no word is cut off", wide <= 0 and not cut, f"{wide} px, {cut[:3]}")
                    page.shot().save(os.path.join(SHOTS, f"{label}.png"))
    device(page)
    speak(page, "en")


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    os.makedirs(SHOTS, exist_ok=True)
    for old in glob.glob(os.path.join(SHOTS, "*.png")):
        os.remove(old)
    port = int(os.environ.get("E2E_PORT", "9361"))
    profile = tempfile.mkdtemp(prefix="matpilot-videos-days-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                # A level's page has a 3D view, and its bar is measured too.
                                "--enable-unsafe-swiftshader", dp.stay_here(BASE), "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        device(page)
        speak(page, "en")
        walked = calendar(page)
        whose_day(page, walked)
        left_open(page, walked)
        real_page(page, Clock(page), walked)
        looks(page, walked)
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed (pictures in {SHOTS})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
