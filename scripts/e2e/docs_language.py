#!/usr/bin/env python3
"""End-to-end check of the Docs in Thai (ADR 0029, step 4), in headless Chromium:

- on a device that keeps UTC the Docs are English, as built; on one that keeps Thailand's time
  every Docs page turns Thai, with the same pictures and numbered marks as its English, its menu
  and its "Next" link in Thai, and `<html lang>` th;
- an address with a heading (`#…`) lands on that heading once the Thai has replaced the English;
- the Docs search finds Thai words in Thai, with Thai page names, and a block's English name too;
- the home page's install steps and Pybricks credit, which the Docs share, are Thai too;
- the language button turns a Docs page back to English;
- no errors on the pages (a mismatch between the built page and the first render would be one).

Usage: docs_language.py http://127.0.0.1:3399   (CHROME names the browser)
"""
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

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
T = dp.by_testid
results = []

# The Docs pages, in their order (src/components/docs/pages.ts), with their Thai titles.
PAGES = [
    ("/docs", "คู่มือ MatPilot"),
    ("/docs/get-started", "เริ่มต้นใช้งาน"),
    ("/docs/learn", "เรียน"),
    ("/docs/blocks", "บล็อก"),
    ("/docs/every-block", "บล็อกทุกตัว"),
    ("/docs/robots", "หุ่นยนต์"),
    ("/docs/mats", "สนาม"),
    ("/docs/lines-and-walls", "เส้นและกำแพง"),
    ("/docs/grown-ups", "สำหรับผู้ใหญ่"),
    ("/docs/credits", "เครดิต"),
]


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def THAI(value):
    """True when a text has a Thai letter in it."""
    return any("฀" <= ch <= "๿" for ch in value or "")


def text(page, js):
    return page.eval(f"(() => {{ const e = {js}; return e ? e.textContent.trim() : null; }})()")


H1 = "document.querySelector('.docs-main h1')"


def visit(page, path, time_zone):
    page.send("Emulation.setTimezoneOverride", {"timezoneId": time_zone})
    page.go(f"{BASE}{path}")
    page.until(f"!!{T('language-button')}")


def shape(page):
    """What must be the same in both languages: the pictures, their marks, the headings' ids."""
    return page.eval(
        "JSON.stringify({"
        " pictures: [...document.querySelectorAll('.docs-main .doc-shot')].map((f) => f.dataset.picture),"
        " marks: document.querySelectorAll('.docs-main .doc-mark').length,"
        # The measuring help's arrowheads are numbered by React (useId), differently in each.
        " ids: [...document.querySelectorAll('.docs-main [id]')].map((e) => e.id)"
        "   .filter((id) => !id.startsWith('measure-arrow-')).sort() })"
    )


def search(page, words):
    page.eval(f"{T('docs-search')}.focus()")
    page.set_value("docs-search", words)
    # Done when it lists results, or says there are none; not while it reads the Docs.
    page.until(
        f"(() => {{ const r = {T('docs-search-results')}; return !!r && (!!r.querySelector('li')"
        " || !/กำลังอ่าน|Reading/.test(r.textContent)); })()",
        timeout=60,
    )
    page.wait(0.3)
    return json.loads(page.eval(
        f"JSON.stringify([...({T('docs-search-results')}?.querySelectorAll('a') ?? [])].map((a) => ({{"
        " href: a.getAttribute('href'), page: a.querySelector('.docs-hit-page')?.textContent,"
        " title: a.querySelector('.docs-hit-title')?.textContent })))"
    ))


def main():
    chrome = os.environ.get("CHROME") or shutil.which("chromium") or shutil.which("google-chrome")
    if not chrome:
        sys.exit("Chromium or Chrome is needed: set CHROME.")
    port = int(os.environ.get("E2E_PORT", "9371"))
    profile = tempfile.mkdtemp(prefix="matpilot-docs-language-profile-")
    browser = subprocess.Popen([chrome, "--headless=new", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--lang=en-US", "about:blank"],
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
        page.go(f"{BASE}/docs")
        page.eval("localStorage.clear()")

        # --- English, as built, on a device that keeps UTC -------------------------------------
        english = {}
        for path, _ in PAGES:
            visit(page, path, "UTC")
            page.wait(0.4)
            english[path] = shape(page)
        visit(page, "/docs", "UTC")
        check("UTC: the Docs are in English",
              text(page, H1) == "MatPilot Docs" and text(page, T("docs-nav-blocks")) == "Blocks"
              and page.eval(f"{T('docs-search')}.placeholder") == "Search the Docs",
              f"{text(page, H1)} / {text(page, T('docs-nav-blocks'))}")

        # --- Thai, on a device that keeps Thailand's time --------------------------------------
        for path, title in PAGES:
            visit(page, path, "Asia/Bangkok")
            page.until(f"{H1}?.textContent.trim() === {json.dumps(title)}", timeout=30)
            page.wait(0.4)
            main_text = text(page, "document.querySelector('.docs-main')") or ""
            nxt = text(page, "document.querySelector('.docs-main .docs-next')")
            check(f"Bangkok {path}: Thai, with the English's pictures, marks and heading ids",
                  shape(page) == english[path] and THAI(main_text) and (nxt is None or nxt.startswith("ถัดไป:")),
                  f"{shape(page)} vs {english[path]}; next {nxt}")
        placeholder = page.eval(f"{T('docs-search')}.placeholder")
        check("Bangkok: the Docs' menu, search box and <html lang> are Thai",
              text(page, T("docs-nav-blocks")) == "บล็อก" and text(page, T("docs-nav-docs")) == "เริ่มที่นี่"
              and placeholder == "ค้นหาในคู่มือ" and page.eval("document.documentElement.lang") == "th",
              f"{text(page, T('docs-nav-blocks'))} / {placeholder}")

        # --- An address with a heading lands on it, in Thai ------------------------------------
        visit(page, "/docs/lines-and-walls#wall-title", "Asia/Bangkok")
        page.until(f"{H1}?.textContent.trim() === 'เส้นและกำแพง'", timeout=30)
        page.wait(0.8)
        top = page.eval("document.getElementById('wall-title').getBoundingClientRect().top")
        heading = text(page, "document.getElementById('wall-title')")
        check("Bangkok: /docs/lines-and-walls#wall-title shows its heading, in Thai",
              -20 <= top <= 300 and THAI(heading), f"top {top}, {heading}")

        # --- The search, in Thai ---------------------------------------------------------------
        visit(page, "/docs", "Asia/Bangkok")
        page.until(f"{H1}?.textContent.trim() === 'คู่มือ MatPilot'", timeout=30)
        hits = search(page, "เซนเซอร์สี")
        check("Bangkok: searching เซนเซอร์สี finds Thai sections, named in Thai",
              len(hits) >= 3 and all(THAI(hit["page"]) for hit in hits) and sum(THAI(hit["title"]) for hit in hits) >= 2,
              json.dumps(hits[:3], ensure_ascii=False))
        hits = search(page, "print")
        check("Bangkok: searching print finds the block on Every block",
              any(hit["href"] == "/docs/every-block#block-mp_print" for hit in hits),
              json.dumps(hits[:3], ensure_ascii=False))
        hits = search(page, "ชิดกำแพง")
        check("Bangkok: searching ชิดกำแพง finds Lines and walls",
              any((hit["href"] or "").startswith("/docs/lines-and-walls") for hit in hits),
              json.dumps(hits[:3], ensure_ascii=False))

        # --- The home page's shared parts ------------------------------------------------------
        visit(page, "/", "Asia/Bangkok")
        page.until("document.getElementById('install-pybricks-title')?.textContent.trim() === 'ลง Pybricks ให้ฮับ'", timeout=30)
        check("Bangkok: the home page's install steps and Pybricks credit are Thai",
              text(page, "document.getElementById('pybricks-title')") == "สร้างบน Pybricks",
              text(page, "document.getElementById('pybricks-title')"))

        # --- A phone: Thai lines wrap, and nothing scrolls sideways ----------------------------
        page.send("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
        for path, title in PAGES:
            visit(page, path, "Asia/Bangkok")
            page.until(f"{H1}?.textContent.trim() === {json.dumps(title)}", timeout=30)
            page.wait(0.3)
            wide = page.eval("document.documentElement.scrollWidth > innerWidth + 1")
            check(f"phone {path}: nothing scrolls sideways in Thai", not wide,
                  str(page.eval("document.documentElement.scrollWidth")))
        page.send("Emulation.setDeviceMetricsOverride", {"width": dp.WIDTH, "height": dp.HEIGHT, "deviceScaleFactor": 1, "mobile": False})

        # --- The button turns it back ----------------------------------------------------------
        visit(page, "/docs/blocks", "Asia/Bangkok")
        page.until(f"{H1}?.textContent.trim() === 'บล็อก'", timeout=30)
        page.click(T("language-button"))
        page.wait(0.3)
        page.click(T("language-en"))
        page.wait(0.6)
        check("the language button turns a Thai Docs page to English",
              text(page, H1) == "Blocks" and text(page, T("docs-nav-blocks")) == "Blocks", text(page, H1))
        page.eval("localStorage.clear()")
        errors = page.errors()
        check("no errors on the pages", not errors, "; ".join(errors[:3]))
    finally:
        browser.terminate()
        browser.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)
    failed = [name for name, ok, _ in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
