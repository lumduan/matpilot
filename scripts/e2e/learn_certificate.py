"""A certificate saved as a picture (Learn), on a built site: the button makes a PNG in this browser,
as wide as it says, with the learner's face on it, and says where it went; nothing scrolls sideways.

    python3 scripts/docs-pictures/serve.py out 3399 &
    uv run --with playwright --with pillow python scripts/e2e/learn_certificate.py http://127.0.0.1:3399

Prints PASS/FAIL lines and exits 1 when any fail. The pictures are kept in $E2E_SHOTS.
"""
import base64
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "docs-pictures"))
import docs_pictures as dp  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3399"
SHOTS = os.environ.get("E2E_SHOTS") or tempfile.mkdtemp(prefix="learn-certificate-shots-")
T = dp.by_testid
# What the page hands over to be saved, kept here as well.
KEEP = """window.__pictures = [];
const make = URL.createObjectURL;
URL.createObjectURL = (blob) => {
  if (blob.type === 'image/png') {
    const reader = new FileReader();
    reader.onload = () => window.__pictures.push(reader.result);
    reader.readAsDataURL(blob);
  }
  return make.call(URL, blob);
};"""
# The third background a face can have (src/lib/learn/faces.ts) is a pink no level's picture has.
FACE = {"hair": "tails", "extra": "glasses", "skin": 1, "hairColour": 1, "ground": 2}
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""), flush=True)


def a_certificate(page, width, language, unit, name):
    tag = f"{width} {language} {unit}"
    page.send("Emulation.setDeviceMetricsOverride",
              {"width": width, "height": 844, "deviceScaleFactor": 1, "mobile": width < 900})
    page.go(f"{BASE}/404")
    page.eval("localStorage.clear()")
    page.eval(f"localStorage.setItem('matpilot.locale.v1', '{language}')")
    levels = {f"{unit}-{at}": {"passed": True, "stars": 3 if at % 3 else 2, "blocks": 1} for at in range(1, 15)}
    learners = {"list": [{"id": "first", "name": name, "face": FACE}], "current": "first"}
    page.eval(f"localStorage.setItem('matpilot.learn.progress.v1', {json.dumps(json.dumps({'levels': levels}))})")
    page.eval(f"localStorage.setItem('matpilot.learn.learners.v1', {json.dumps(json.dumps(learners))})")
    page.go(f"{BASE}/learn")
    shown, save = T(f"learn-certificate-{unit}"), T("learn-certificate-picture")
    page.until(f"!!{shown} && !document.documentElement.hasAttribute('data-words-wait')", timeout=60)
    page.eval(f"{shown}.click()")
    page.until(f"!!{save}")
    page.eval(f"{save}.scrollIntoView({{ block: 'center' }})")
    page.wait(0.4)
    page.click(save)
    page.until("window.__pictures.length > 0", timeout=30)
    page.until("document.querySelector('.learn-certificate-said').textContent !== ''")
    raw = base64.b64decode(page.eval("window.__pictures[0]").split(",")[1])
    with open(os.path.join(SHOTS, f"{tag.replace(' ', '-')}.png"), "wb") as file:
        file.write(raw)
    picture = Image.open(io.BytesIO(raw)).convert("RGB")
    check(f"{tag}: a picture 1200 wide, taller than wide", picture.width == 1200 and picture.height > 1200, picture.size)
    top = picture.crop((400, 200, 800, 700))
    pinks = sum(n for n, (r, g, b) in top.getcolors(maxcolors=1 << 20) if r > 230 and 150 < g < 200 and 170 < b < 220)
    check(f"{tag}: the learner's face is on it", pinks > 5000, pinks)
    lower = picture.crop((60, picture.height // 2, 1140, picture.height - 200))
    check(f"{tag}: the levels' pictures are on it", len(lower.getcolors(maxcolors=1 << 21)) > 1000)
    check(f"{tag}: nothing scrolls sideways", page.eval("document.documentElement.scrollWidth <= innerWidth"))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    profile = tempfile.mkdtemp(prefix="learn-certificate-")
    browser = subprocess.Popen(
        [os.environ.get("CHROME", "google-chrome"), "--headless=new", "--remote-debugging-port=9399",
         f"--user-data-dir={profile}", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = dp.open_page(9399)
        page.send("Page.addScriptToEvaluateOnNewDocument", {"source": KEEP})
        a_certificate(page, 1280, "en", "moves", "Mali")
        a_certificate(page, 390, "th", "loops", "")
        errors = page.errors()
        check("no errors in the console", not errors, str(errors[:3]))
    finally:
        dp.stop_browser(browser)
        shutil.rmtree(profile, ignore_errors=True)
    print(f"{sum(results)} of {len(results)} passed; screenshots in {SHOTS}")
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
