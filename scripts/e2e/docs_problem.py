"""Something does not work (Docs, For grown-ups), on a built site: the footer's link goes there, the
box holds the three questions and this browser's details, what is typed there goes into the address
of GitHub's own page, and Copy says so. Nothing is sent to GitHub: the link is read, never pressed.

    python3 scripts/docs-pictures/serve.py out 3399 &
    uv run --with playwright python scripts/e2e/docs_problem.py http://127.0.0.1:3399

Prints PASS/FAIL lines and exits 1 when any fail. Pictures in $E2E_SHOTS.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="docs-problem-shots-")
T = dp.by_testid
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def look(page, width, height, language, question):
    tag = f"{width} {language}"
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 900})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    page.go(f"{BASE}/")
    link, box, github = T("footer-problem"), T("problem-text"), T("problem-github")
    page.until(f"!!{link} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)
    page.eval(f"{link}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    page.click(link)
    page.until(f"!!{box} && {box}.value.includes('Browser: ')", timeout=60)
    page.until("Math.abs(document.getElementById('problem-title').getBoundingClientRect().top) < innerHeight / 2")
    page.shot().save(os.path.join(SHOTS, f"{tag.replace(' ', '-')}.png"))
    text = page.eval(f"{box}.value")
    check(f"{tag}: the box asks, and says the browser and no copy kept offline",
          text.startswith(question) and "Offline copy: no" in text, text)
    page.eval(f"{box}.scrollIntoView({{ block: 'center' }})")
    page.click(box)
    page.eval(f"{box}.setSelectionRange({len(question)}, {len(question)})")
    page.send("Input.insertText", {"text": " กด Run & 100%"})
    address = urllib.parse.urlparse(page.eval(f"{github}.href"))
    body = urllib.parse.parse_qs(address.query).get("body", [""])[0]
    check(f"{tag}: GitHub's address has what was typed",
          address.netloc == "github.com" and address.path.endswith("/issues/new")
          and body.startswith(question + " กด Run & 100%"), body[:80])
    copy = T("problem-copy")
    page.eval(f"{copy}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.3)
    page.click(copy)
    page.until("document.querySelector('.problem-report-said').textContent !== ''")
    check(f"{tag}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="docs-problem-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        look(page, 1280, 900, "en", "What I did:")
        look(page, 390, 844, "th", "สิ่งที่ทำ:")
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
