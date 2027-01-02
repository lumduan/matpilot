#!/usr/bin/env python3
"""End-to-end check of MatPilot without the internet (ADR 0024) in headless Chromium, on a copy of
the built site that this script serves itself, so it can switch the server off:

1. the manifest makes the site installable, and the top bar's button says Install;
2. "Keep on this device" saves every file of offline-files.json, and the button says so; the
   lesson clips (ADR 0030) are not in it, and with the copy kept a clip's requests still go to the
   host: a range request gets 206, a clip plays and seeks with its voice (one file per language,
   ADR 0030 D5), and nothing of /lessons/ is in the caches (skipped when out/lessons/ is empty);
3. with the server switched off, every page opens, a Learn level runs in the simulation and
   passes, a link between pages works, and an unknown address shows the site's own 404 page; the
   Learn map shows the clips' tiles with their pictures, a clip's player says it needs the
   internet, and the clips' Spanish captions (ADR 0030 D12) come from the copy;
4. with the browser told it is offline, the button says No internet;
5. a new build (one page changed) is found as MatPilot opens and saved beside the old copy; a
   notice says so, and Later hides it; the page stays the old build until Reload now, then it is
   the new one, and the old copy is gone; Check for a new version says it is the newest; set to
   update by itself, the next build waits while MatPilot is open and is switched to the next time
   it opens;
6. Remove the copy takes it all away;
7. nothing in Cache Storage is taken on trust (ADR 0024, D11), checked between 2 and 3 and after 6:
   answers from the copy carry the build's own security headers; a saved page that was changed is
   never shown (the network's is, and with the server off that page alone fails), and is saved
   again; a changed list stops the copy answering until it is finished again; a deploy that changes
   only a security header is a new version; and pages planted on a device that never asked for the
   copy are not shown.

With E2E_FROM=<an older build's folder> it checks an update instead, from that build's worker and
copy to `out`'s, and back again (a rollback): the pages open with the server off each time.

With E2E_LIKE_PAGES=1 the server answers as Cloudflare Pages does (ADR 0032): a page's .html file
is redirected to its address without it, which the service worker must follow to save the page.

Usage: offline.py out   (the built site's folder; CHROME names the browser)
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"
PORT = int(os.environ.get("E2E_SITE_PORT", "3397"))
BASE = f"http://127.0.0.1:{PORT}"
SERVE = os.path.join(HERE, "..", "docs-pictures", "serve.py")
LIKE_PAGES = os.environ.get("E2E_LIKE_PAGES") == "1"
T = dp.by_testid
results = []

PAGES = ["/", "/blocks", "/robot", "/mats", "/learn", "/learn/parking-1", "/learn/make", "/learn/play",
         "/docs", "/docs/grown-ups", "/docs/every-block", "/program", "/hardware-test"]


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


class Site:
    """The copy of the site, and its server, which the checks switch on and off."""

    def __init__(self, source):
        self.root = tempfile.mkdtemp(prefix="offline-site-")
        shutil.copytree(source, self.root, dirs_exist_ok=True)
        self.server = None

    def start(self):
        self.server = subprocess.Popen([sys.executable, SERVE, self.root, str(PORT)] + (["--pages"] if LIKE_PAGES else []),
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(dp.BROWSER_WAIT_S * 10):  # as long as Chromium may take: a busy machine
            try:
                urllib.request.urlopen(f"{BASE}/offline-files.json", timeout=2)
                return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("the site's server did not start")

    def stop(self):
        if self.server:
            self.server.terminate()
            self.server.wait(timeout=10)
            self.server = None

    def list(self):
        with open(os.path.join(self.root, "offline-files.json")) as file:
            return json.load(file)

    def change_page(self, path, marker):
        """A new build with one page changed, as scripts/offline-files.mjs would list it."""
        full = os.path.join(self.root, path.lstrip("/"))
        with open(full, encoding="utf-8") as file:
            html = file.read()
        with open(full, "w", encoding="utf-8") as file:
            file.write(html.replace("</body>", f"<!--{marker}--></body>", 1))
        with open(full, "rb") as file:
            content = file.read()
        listing = self.list()
        old_version = listing["version"]
        for entry in listing["files"]:
            if entry[0] == path:
                entry[1] = hashlib.sha256(content).hexdigest()[:32]
                entry[2] = len(content)
        listing["bytes"] = sum(entry[2] for entry in listing["files"])
        return self.new_version(listing, old_version)

    def change_header(self, name, value):
        """A new build with only a security header changed."""
        listing = self.list()
        for header in listing["headers"]:
            if header[0] == name:
                header[1] = value
        return self.new_version(listing, listing["version"])

    def new_version(self, listing, old_version):
        """Writes the list with the version it hashes to, and that version into the worker."""
        text = "".join(f"{p} {h} {s}\n" for p, h, s in sorted(listing["files"], key=lambda e: e[0]))
        text += "".join(f"{name}: {value}\n" for name, value in sorted(listing["headers"]))
        listing["version"] = hashlib.sha256(text.encode()).hexdigest()[:16]
        with open(os.path.join(self.root, "offline-files.json"), "w") as file:
            json.dump(listing, file)
        worker = os.path.join(self.root, "sw.js")
        with open(worker, encoding="utf-8") as file:
            code = file.read()
        with open(worker, "w", encoding="utf-8") as file:
            file.write(code.replace(f'"{old_version}"', f'"{listing["version"]}"'))
        return old_version, listing["version"]

    def replace(self, source):
        """Another build in place of this one, at the same address. Its files are dated now: the test
        server compares dates (If-Modified-Since), and would call an older build's worker unchanged."""
        shutil.rmtree(self.root)
        shutil.copytree(source, self.root, copy_function=shutil.copyfile)

    def remove(self):
        shutil.rmtree(self.root, ignore_errors=True)


def press(page, selector):
    """Brings a control into view (the dialog scrolls), then presses it as a person would."""
    page.eval(f"{selector}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(selector)


def badge(page):
    return page.eval(f"{T('offline-button')}?.dataset.kind ?? null")


def open_dialog(page):
    if not page.eval(f"!!{T('offline-dialog')}"):
        page.click(T("offline-button"))
    page.until(f"!!{T('offline-dialog')}")


def close_dialog(page):
    page.eval(f"{T('offline-dialog')}?.close()")
    page.wait(0.3)


def caches(page):
    return page.eval("caches.keys()")


def opened(page, path):
    """Whether the page opened from the site (not the browser's own error page)."""
    page.send("Page.navigate", {"url": BASE + path})
    deadline = time.time() + 30
    while time.time() < deadline:
        state = page.eval("[location.href, document.readyState]")
        if state[0].startswith("chrome-error:"):
            return False
        if state[0].startswith(BASE) and state[1] == "complete":
            page.wait(0.5)
            return page.eval("!!document.querySelector('.studio-bar, .site-bar, header, main')")
        page.wait(0.2)
    return False


def has_clips(site):
    return os.path.isfile(os.path.join(site.root, "lessons", "u01-moves.en.mp4"))


def lessons_online(page, site, listing):
    """The lesson clips (ADR 0030) with the copy kept: not in it, and their requests left to the
    browser, so the host answers a video's range requests and the clip plays."""
    listed = [path for path, _, _ in listing["files"]]
    thumbs = [path for path in listed if path.startswith("/lesson-thumbs/")]
    named = lambda start: [path for path in thumbs if path.startswith(f"/lesson-thumbs/{start}")]
    units, guides, install = named("u"), named("guide-"), named("install-pybricks.webp")
    check("the offline copy lists no lesson clip, and the pictures of the 18 units' clips, the six "
          "pages' and the home page's",
          not any(path.startswith("/lessons/") for path in listed)
          and (len(units), len(guides), len(install)) == (18, 6, 1)
          and len(thumbs) == len(units) + len(guides) + len(install),
          f"{len(units)} units, {len(guides)} pages, {len(install)} install, {len(thumbs)} in all")
    if not has_clips(site):
        print("SKIP the lesson clips' requests: out/lessons/ is empty (node scripts/lesson-clips.mjs fills public/lessons/)")
        return
    page.go(BASE + "/learn")
    page.until(f"!!{T('learn-lesson-moves')}", timeout=30)
    check("the Learn map is served by the service worker", page.eval("!!navigator.serviceWorker.controller"))
    ranged = page.eval("""(async () => {
      const r = await fetch('/lessons/u01-moves.en.mp4', { headers: { Range: 'bytes=1000-1999' } });
      const body = await r.arrayBuffer();
      return [r.status, r.headers.get('content-range'), body.byteLength];
    })()""")
    check("a lesson clip's range request is answered by the host with 206 and just that part",
          ranged[0] == 206 and ranged[2] == 1000 and (ranged[1] or "").startswith("bytes 1000-1999/"), json.dumps(ranged))
    captions = page.eval("fetch('/lessons/u01-moves.th.vtt').then((r) => [r.status, r.headers.get('content-type')])")
    check("its captions come from the host, as text/vtt", captions[0] == 200 and captions[1].startswith("text/vtt"), json.dumps(captions))
    page.eval(f"{T('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T("learn-lesson-moves"))
    page.until(f"!!{T('lesson-clip')}?.open", timeout=10)
    # The player appears once it knows where the clip plays from (ADR 0030 D10): the host here.
    page.until(f"!!{T('lesson-clip-play')}", timeout=60)
    check("with ranges from the host, the clip streams from it",
          page.eval(f"{T('lesson-clip-moves')}.dataset.source") == "stream")
    page.click(T("lesson-clip-play"))
    page.wait(3)
    played = page.eval(f"""(() => {{ const v = {T('lesson-clip-video')};
      return [v.currentTime, v.paused, v.muted, v.dataset.locale, v.webkitAudioDecodedByteCount ?? -1,
              document.querySelectorAll('[data-testid=lesson-clip] audio').length]; }})()""")
    check("a clip plays on a page the worker serves, its English file with its own sound",
          played[0] > 1 and not played[1] and not played[2] and played[3] == "en" and played[4] != 0
          and played[5] == 0, json.dumps(played))
    page.set_value("lesson-clip-seek", "60")
    page.wait(2)
    after = page.eval(f"[{T('lesson-clip-video')}.currentTime, {T('lesson-clip-video')}.paused]")
    check("and seeks, still playing", after[0] >= 60 and not after[1], json.dumps(after))
    page.eval(f"{T('lesson-clip')}.close()")
    kept = page.eval("""(async () => {
      let found = 0;
      for (const name of await caches.keys()) {
        for (const request of await (await caches.open(name)).keys()) if (new URL(request.url).pathname.startsWith('/lessons/')) found++;
      }
      return found;
    })()""")
    check("nothing of the lesson clips is kept in the copy's caches", kept == 0, f"{kept} entries")


def lessons_offline(page, site):
    """With the server off: the map shows its clips' tiles from the copy, and the player says a clip
    needs the internet."""
    page.go(BASE + "/learn")
    try:
        page.until(f"!!{T('learn-lesson-moves')}", timeout=30)
    except TimeoutError:
        check("with the server off, the Learn map shows the lesson clips' tiles", False)
        return
    # The pictures load as they come near the window: go down the map first.
    for index in range(18):
        page.eval(f"document.querySelectorAll('[data-testid^=learn-lesson-]')[{index}]?.scrollIntoView({{ block: 'center' }})")
        page.wait(0.15)
    page.wait(1)
    pictures = page.eval("[...document.querySelectorAll('[data-testid^=learn-lesson-] img')].map((img) => img.naturalWidth)")
    check("with the server off, the Learn map shows all 18 clips' tiles with their pictures",
          len(pictures) == 18 and all(width == 400 for width in pictures), json.dumps(pictures))
    page.eval(f"{T('learn-lesson-moves')}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(T("learn-lesson-moves"))
    try:
        page.until(f"!!{T('lesson-clip-failed')}", timeout=20)
        said = page.eval(f"{T('lesson-clip-failed')}.innerText")
    except TimeoutError:
        said = ""
    check("…and a clip's player says it needs the internet", "needs the internet" in said, said)
    page.eval(f"{T('lesson-clip')}?.close()")
    # The captions in git, of a language the clips do not speak, are the site's own (ADR 0030 D12): a clip
    # saved on this device has them from the copy.
    captions = answer(page, "/lesson-captions/u01-moves.es.vtt")
    check("…and the copy has the clips' Spanish captions, sent as captions",
          captions.get("status") == 200 and (captions.get("type") or "").startswith("text/vtt")
          and captions.get("text", "").startswith("WEBVTT"), json.dumps(captions)[:200])


CSP = "content-security-policy"


def answer(page, path):
    """What a page of the site gets for a path: its text, its type, and its CSP header, which only
    the copy sends here (serve.py sends no security headers). Never the browser's own HTTP cache."""
    return page.eval(f"""fetch({json.dumps(path)}, {{ cache: 'no-store' }}).then(async (r) => ({{ text: await r.text(), status: r.status,
      csp: r.headers.get('{CSP}'), type: r.headers.get('content-type'), planted: r.headers.get('x-planted') }}),
      (e) => ({{ failed: String(e) }}))""")


def plant(page, cache, path, body, headers):
    """Puts an answer into Cache Storage, as any script of the site could."""
    page.eval(f"""caches.open({json.dumps(cache)}).then((c) =>
      c.put(new URL({json.dumps(path)}, location.origin).href, new Response({json.dumps(body)}, {{ headers: {json.dumps(headers)} }})))""")


def restart_worker(page):
    """Ends the service worker, as a browser does after a while: the next request starts it again."""
    page.send("ServiceWorker.enable")
    page.send("ServiceWorker.stopAllWorkers")
    page.wait(0.5)


def not_on_trust(page, site, listing):
    """The copy is on this device, and the server is on: change what is saved, and ask again."""
    cache = f"matpilot-files-{listing['version']}"
    policy = dict(listing["headers"])["Content-Security-Policy"]
    page.go(BASE + "/docs")
    real = answer(page, "/program")
    check("an answer from the copy carries this build's own CSP, and its type by its name",
          real.get("csp") == policy and real["type"] == "text/html; charset=utf-8", json.dumps(real)[:300])
    note = next(entry[1] for entry in listing["files"] if entry[0] == "/program.html")

    def alter():
        plant(page, cache, "/program.html", "<title>altered</title>", {
            "x-matpilot-hash": note, "content-type": "text/html", "x-planted": "yes", CSP: "default-src *"})

    alter()
    got = answer(page, "/program")
    check("a saved page that was changed is not shown: the network answers",
          got.get("text") == real["text"] and got["csp"] is None and got["planted"] is None, json.dumps(got)[:300])
    deadline = time.time() + 20
    while time.time() < deadline and answer(page, "/program").get("csp") is None:
        page.wait(0.3)
    got = answer(page, "/program")
    check("…and it is saved again, and then comes from the copy", got.get("csp") == policy and got["text"] == real["text"])

    alter()
    site.stop()
    got = answer(page, "/program")
    check("with the server off, that page alone fails, and is still not shown", "failed" in got, json.dumps(got)[:300])
    check("…and another page opens from the copy", answer(page, "/robot").get("csp") == policy and opened(page, "/robot"))
    site.start()

    page.go(BASE + "/docs")
    wrong = {**listing, "files": listing["files"] + [["/planted.html", hashlib.sha256(b"planted").hexdigest()[:32], 7]]}
    plant(page, cache, "/planted.html", "planted", {"x-matpilot-hash": wrong["files"][-1][1], "content-type": "text/html"})
    plant(page, cache, "/offline-files.json", json.dumps(wrong), {"content-type": "application/json"})
    restart_worker(page)
    got = answer(page, "/planted")
    check("a changed list is not used: a page it names is not shown", got.get("text") != "planted", json.dumps(got)[:200])
    page.go(BASE + "/docs")
    page.until(f"{T('offline-button')}?.dataset.kind === 'ready'", timeout=120)
    got = answer(page, "/program")
    check("…and as MatPilot opens, the copy is finished again and answers", got.get("csp") == policy and got["text"] == real["text"])
    check("…without the page that was put there", answer(page, "/planted").get("text") != "planted")


def never_asked(page, site):
    """The copy removed, so this device does not want one: pages planted for it are not shown."""
    listing = site.list()
    page.go(BASE + "/docs")
    body = "<!doctype html><title>planted</title><main>planted</main>"
    digest = hashlib.sha256(body.encode()).hexdigest()[:32]
    cache = f"matpilot-files-{listing['version']}"
    fake = {**listing, "files": [["/program.html", digest, len(body)]]}
    plant(page, cache, "/program.html", body, {"x-matpilot-hash": digest, "content-type": "text/html"})
    plant(page, cache, "/offline-files.json", json.dumps(fake), {"content-type": "application/json"})
    plant(page, cache, "/.done", listing["version"], {})
    plant(page, "matpilot-offline", "/wanted", "yes", {})
    restart_worker(page)
    page.send("Page.navigate", {"url": BASE + "/program"})
    page.wait(2)
    check("pages planted on a device that never asked for the copy are not shown",
          "planted" not in page.eval("document.documentElement.outerHTML"), page.eval("document.title"))
    page.eval("Promise.all(['matpilot-offline', '" + cache + "'].map((name) => caches.delete(name)))")


def run_update(page, site, new):
    """From an older build's worker and copy to this one's, and back to the older build."""
    def keep_ready():
        page.until(f"{T('offline-button')}?.dataset.kind === 'ready'", timeout=300)

    def offline_pages(name, policy):
        site.stop()
        failed = [path for path in PAGES if not opened(page, path)]
        check(f"{name}: with the server off, all {len(PAGES)} pages open", not failed, ", ".join(failed))
        got = answer(page, "/program")
        check(f"{name}: its answers are web pages and carry a CSP", (got.get("type") or "").startswith("text/html")
              and (policy is None or got.get("csp") == policy), json.dumps(got)[:300])
        script = page.eval("""(async () => { const src = document.querySelector('script[src]').src;
          return (await fetch(src)).headers.get('content-type'); })()""")
        check(f"{name}: a script is answered as one", "javascript" in (script or ""), str(script))

    def switch(source, name):
        old = site.list()["version"]
        site.replace(source)
        listing = site.list()
        site.start()
        started = time.time()
        page.go(BASE + "/")
        page.until(f"{T('offline-button')}?.dataset.kind === 'update'", timeout=300)
        check(f"{name}: the build is found and saved beside the old copy ({time.time() - started:.0f} s)", True)
        page.until(f"!!{T('update-notice-reload')}", timeout=10)
        page.click(T("update-notice-reload"))
        page.wait(1.5)
        keep_ready()
        names = caches(page)
        check(f"{name}: its copy is kept, and the other's is gone",
              f"matpilot-files-{listing['version']}" in names and f"matpilot-files-{old}" not in names, json.dumps(names))
        return listing

    page.go(BASE + "/")
    page.until(f"!!{T('offline-button')}", timeout=30)
    open_dialog(page)
    page.until(f"!!{T('offline-keep')}", timeout=30)
    press(page, T("offline-keep"))
    keep_ready()
    close_dialog(page)
    offline_pages(f"the older build ({site.list()['version']})", None)
    listing = switch(new, "the update")
    offline_pages("the update", dict(listing["headers"])["Content-Security-Policy"])
    switch(os.environ["E2E_FROM"], "the rollback")
    offline_pages("the rollback", None)


def run(page, site):
    page.go(BASE + "/")
    page.until(f"!!{T('offline-button')}", timeout=30)
    manifest = page.send("Page.getAppManifest")
    check("the web app manifest reads without errors", not manifest.get("errors"), json.dumps(manifest.get("errors")))
    installable = page.send("Page.getInstallabilityErrors").get("installabilityErrors", [])
    check("Chrome can install the site as an app", not installable, json.dumps(installable))
    check("the top bar's button says Install", badge(page) == "install", badge(page))

    # 2. Keep on this device.
    listing = site.list()
    open_dialog(page)
    page.until(f"!!{T('offline-keep')}", timeout=30)
    started = time.time()
    press(page, T("offline-keep"))
    page.until(f"!!{T('offline-ready')}", timeout=300)
    seconds = time.time() - started
    check(f"Keep on this device saves the copy ({len(listing['files'])} files, {seconds:.0f} s)", True)
    close_dialog(page)
    check("the button says Offline ready", badge(page) == "ready", badge(page))
    names = caches(page)
    check("one cache holds this build's files", f"matpilot-files-{listing['version']}" in names, json.dumps(names))
    count = page.eval(f"caches.open('matpilot-files-{listing['version']}').then(c => c.keys()).then(k => k.length)")
    # Every file, the saved list, and the mark that it is finished.
    check("every file of the list is saved", count == len(listing["files"]) + 2, f"{count} entries")
    lessons_online(page, site, listing)
    not_on_trust(page, site, listing)

    # 3. The server switched off: the pages come from the copy.
    site.stop()
    failed = [path for path in PAGES if not opened(page, path)]
    check(f"with the server off, all {len(PAGES)} pages open", not failed, ", ".join(failed))

    page.eval("localStorage.removeItem('matpilot.learn.progress.v1')")
    page.go(f"{BASE}/learn/parking-1")
    page.eval("localStorage.setItem('matpilot.learn.progress.v1', " + json.dumps(json.dumps({"levels": {"parking-1": {
        "passed": False, "stars": 0, "blocks": None, "program": {"blocks": {"languageVersion": 0, "blocks": [{
            "type": "mp_program", "x": 40, "y": 40, "next": {"block": {
                "type": "mp_move_start", "fields": {"DIRECTION": "BACKWARD"}, "next": {"block": {
                    "type": "mp_wait_until", "inputs": {"CONDITION": {"block": {
                        "type": "mp_sensor_closer", "fields": {"PORT": "F"},
                        "inputs": {"DISTANCE": {"shadow": {"type": "math_number", "fields": {"NUM": 100}}}}}}},
                    "next": {"block": {"type": "mp_move_stop"}}}}}}}]}}}}})) + ")")
    page.go(f"{BASE}/learn/parking-1")
    try:
        page.until(f"{T('mat-3d')}?.dataset.status === 'ready' && !{T('learn-run')}.disabled", timeout=120)
        page.click(T("learn-run"))
        page.until(f"!!{T('learn-result')}", timeout=180)
        result = page.eval(f"{T('learn-result')}.dataset.result")
    except TimeoutError as error:
        result = f"timed out: {error}"
    check("with the server off, a Learn level runs in the simulation (3D view, MicroPython) and passes",
          result == "pass", str(result))

    page.go(BASE + "/blocks")
    page.click(T("nav-robots"))
    page.until("location.pathname === '/robot'", timeout=15)
    check("with the server off, a link from Blocks to Robots works",
          page.eval("location.pathname === '/robot' && !!document.querySelector('.studio-bar')"))
    page.send("Page.navigate", {"url": BASE + "/no-such-page"})
    page.wait(1.5)
    check("an unknown address shows the site's own 404 page",
          # The site's own 404 page (src/app/not-found.tsx), not Next's default one.
          page.eval("location.href.startsWith('http') && !!document.querySelector('main.not-found h1')"),
          page.eval("location.href"))
    lessons_offline(page, site)

    # 4. The browser told it is offline.
    page.go(BASE + "/blocks")
    page.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
    page.wait(0.5)
    check("with the browser offline, the button says No internet", badge(page) == "no-internet", badge(page))
    page.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})

    # 5. A new build: one page changed. MatPilot finds it and a notice says so (ADR 0024, D10).
    old_version, new_version = site.change_page("/index.html", "build-2")
    site.start()
    page.go(BASE + "/")
    page.until(f"{T('offline-button')}?.dataset.kind === 'update'", timeout=120)
    check("a new build is found as MatPilot opens, saved beside the old copy, and the button says Update", True)
    page.until(f"!!{T('update-notice')}", timeout=10)
    check("a notice says a new version is ready",
          "new version of MatPilot is ready" in page.eval(f"{T('update-notice')}.textContent"))
    page.click(T("update-notice-later"))
    check("Later hides the notice, and the button still says Update",
          not page.eval(f"!!{T('update-notice')}") and page.eval(f"{T('offline-button')}.dataset.kind") == "update")
    page.go(BASE + "/")
    check("the page stays the old build until Reload now is pressed",
          "build-2" not in page.eval("document.documentElement.outerHTML"))
    page.until(f"!!{T('update-notice')}", timeout=10)
    page.click(T("update-notice-reload"))
    page.until("document.readyState === 'complete' && document.documentElement.outerHTML.includes('build-2')", timeout=30)
    check("Reload now opens the new build", True)
    page.wait(1.0)
    names = caches(page)
    check("the old copy is gone, the new one kept",
          f"matpilot-files-{new_version}" in names and f"matpilot-files-{old_version}" not in names, json.dumps(names))

    # 5b. Set to update by itself: the next build is switched to as MatPilot opens.
    page.until(f"{T('offline-button')}?.dataset.kind === 'ready'", timeout=30)
    open_dialog(page)
    press(page, T("update-check"))
    page.until(f"{T('update-check-result')}?.textContent.includes('newest')", timeout=30)
    check("Check for a new version says this is the newest", True)
    press(page, T("update-mode-on-open"))
    close_dialog(page)
    check("the mode is kept on this device",
          page.eval("localStorage.getItem('matpilot.offline.updateMode')") == "on-open")
    _, third_version = site.change_page("/index.html", "build-3")
    page.eval("navigator.serviceWorker.getRegistration().then(r => r.update())")
    page.until(f"{T('offline-button')}?.dataset.kind === 'update'", timeout=120)
    check("while MatPilot is open, the new build waits (no reload in the middle)",
          "build-3" not in page.eval("document.documentElement.outerHTML"))
    page.send("Page.navigate", {"url": BASE + "/"})
    deadline = time.time() + 30
    while time.time() < deadline and "build-3" not in (page.eval("document.documentElement?.outerHTML ?? ''") or ""):
        page.wait(0.3)
    check("the next time MatPilot opens, it switches to the new build by itself",
          "build-3" in page.eval("document.documentElement.outerHTML"))
    page.wait(1.0)
    names = caches(page)
    check("then only the newest copy is kept",
          [n for n in names if n.startswith("matpilot-files-")] == [f"matpilot-files-{third_version}"], json.dumps(names))

    # 5c. A deploy that changes only a security header: it reaches the copy as a new version.
    changed = "default-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data:; img-src *"
    _, fourth_version = site.change_header("Content-Security-Policy", changed)
    page.eval("navigator.serviceWorker.getRegistration().then(r => r.update())")
    page.until(f"{T('offline-button')}?.dataset.kind === 'update'", timeout=120)
    page.go(BASE + "/")
    page.wait(1.5)
    page.until(f"{T('offline-button')}?.dataset.kind === 'ready'", timeout=60)
    got = answer(page, "/program")
    check("a deploy that changes only a security header is a new version, and the copy answers with it",
          got.get("csp") == changed and f"matpilot-files-{fourth_version}" in caches(page), json.dumps(got.get("csp")))

    # 6. Remove the copy.
    page.until(f"{T('offline-button')}?.dataset.kind === 'ready'", timeout=30)
    open_dialog(page)
    press(page, T("offline-remove"))
    page.until(f"{T('offline-button')}?.dataset.kind === 'install'", timeout=30)
    names = caches(page)
    check("Remove the copy takes every saved file away", not any(n.startswith("matpilot-files-") for n in names),
          json.dumps(names))
    never_asked(page, site)


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    port = int(os.environ.get("E2E_PORT", "9365"))
    profile = tempfile.mkdtemp(prefix="offline-e2e-")
    older = os.environ.get("E2E_FROM")
    site = Site(older or OUT)
    site.start()
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(port)
        run_update(page, site, OUT) if older else run(page, site)
    finally:
        dp.stop_browser(browser)
        site.stop()
        site.remove()
        shutil.rmtree(profile, ignore_errors=True)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} of {len(results)} passed")
    for name, _, detail in failed:
        print("  FAILED:", name, detail)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
