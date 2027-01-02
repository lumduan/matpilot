#!/usr/bin/env python3
"""Makes a copy of MatPilot for a school as one zip (docs/adr/0057-a-copy-for-a-school.md): the built
site, serve.py, which gives it to a room, README.txt (copy-readme.txt here) and the licences.

    python3 scripts/school/make_copy.py out matpilot-school.zip
    python3 scripts/school/make_copy.py out matpilot-school-windows.zip --windows
    python3 scripts/school/make_copy.py out matpilot-school-th.zip --clips public/lessons --language th

Without --clips the copy has no lesson clips, and the page says so where one is opened. With them it
has the clips and their captions in one language, or in both without --language: a folder that
scripts/lesson-clips.mjs filled, each file checked against the list (clips.json).

With --windows it has a Python of its own too, so that nothing has to be installed on a Windows
computer, and Start-MatPilot.bat to double-click. It is python.org's own "Windows embeddable package"
(PYTHON_PACKAGE below), got from there, or from a FILE that an earlier --windows FILE kept: only the
very file named below goes in, whole and unchanged, with its licence.

It stops on a file name that some computer cannot keep: Windows knows neither ":" nor "?", takes
"Con" for a device, and like macOS holds "A" and "a" for one name.
"""
import argparse
import ast
import hashlib
import http.client
import io
import json
import os
import re
import sys
import time
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
FOLDER = "matpilot-school"
CLIPS = os.path.join(REPO, "src", "lib", "learn", "lessons", "clips.json")
# What the site carries for others, whose licences ask for their words to go along (NOTICE).
LICENCES = (
    "NOTICE.txt",
    "vendor/ldraw/CAlicense.txt",
    "vendor/ldraw/CAlicense4.txt",
    "vendor/ldraw/CAreadme.txt",
)
# Python for Windows, https://docs.python.org/3/using/windows.html#the-embeddable-package: the 32-bit one, which
# runs on a 32-bit Windows, as some old computers have, and on a 64-bit one alike. This Python needs Windows 10 or newer.
# The file's own page gives its size and SHA-256: https://www.python.org/downloads/release/python-3153/.
# To move to a newer one, change the version and the SHA-256.
PYTHON = "3.15.3"
PYTHON_PACKAGE = "https://www.python.org/ftp/python/%s/python-%s-embed-win32.zip" % (PYTHON, PYTHON)
PYTHON_SHA256 = "182d117abedca7bc2741039fef538c4048c144262ea421cff82bf3252b6db55c"
START = "Start-MatPilot.bat"
STORED = (".png", ".jpg", ".webp", ".mp4", ".woff2", ".pdf", ".gz")  # packed already
FORBIDDEN = re.compile(r'[<>:"\\|?*\x00-\x1f]|[. ]$')
DEVICES = re.compile(r"^(con|prn|aux|nul|com\d|lpt\d)(\.|$)", re.IGNORECASE)
# Windows' old limit for a whole path is 260 (MAX_PATH): room for "C:\Users\…\Desktop\" and the rest.
LONGEST = 180


def name_trouble(names):
    """What some computer could not unpack, of the paths in the zip."""
    trouble, seen = [], {}
    for name in names:
        for part in name.split("/"):
            if FORBIDDEN.search(part) or DEVICES.match(part):
                trouble.append("%s: Windows cannot keep this name" % name)
        if len(name) > LONGEST:
            trouble.append("%s: %d letters long, more than %d" % (name, len(name), LONGEST))
        if seen.setdefault(name.lower(), name) != name:
            trouble.append("%s and %s are one name on Windows and macOS" % (seen[name.lower()], name))
    return trouble


def site_files(out):
    """The build's files but the one only its host reads, by their paths from the site's root."""
    found = {}
    for place, _, names in os.walk(out):
        for name in names:
            full = os.path.join(place, name)
            path = os.path.relpath(full, out).replace(os.sep, "/")
            if path != "_headers" and not path.startswith("lessons/"):
                found[path] = full
    return found


def clip_files(folder, language):
    """The lesson clips' files on the list, checked: each clip in `language` (or in every one)."""
    with open(CLIPS, encoding="utf-8") as file:
        listed = json.load(file)["files"]
    found = {}
    for each in listed:
        spoken = re.search(r"\.(en|th)\.mp4$", each["name"])
        if language and spoken and spoken.group(1) != language:
            continue
        full = os.path.join(folder, each["name"])
        with open(full, "rb") as file:
            if hashlib.sha256(file.read()).hexdigest() != each["sha256"]:
                raise SystemExit("%s is not the file on the list" % full)
        found["lessons/" + each["name"]] = full
    return found


def is_python(content):
    return hashlib.sha256(content).hexdigest() == PYTHON_SHA256


def python_package(kept=""):
    """The bytes of Python's package for Windows, and never of another file: those in `kept`, if it is
    there and right, or else python.org's, which are then kept there."""
    if kept and os.path.isfile(kept):
        with open(kept, "rb") as file:
            content = file.read()
        if is_python(content):
            return content
    for again in (5, 15, None):
        try:
            with urllib.request.urlopen(PYTHON_PACKAGE, timeout=60) as answer:
                content = answer.read()
            break
        except (OSError, http.client.HTTPException) as error:  # no answer, a refusal, a line cut short
            if again is None:
                raise SystemExit("Python for Windows could not be got from %s: %s" % (PYTHON_PACKAGE, error))
            time.sleep(again)
    if not is_python(content):
        raise SystemExit("%s is not the file it should be, so nothing was made.\n  its SHA-256:    %s\n  it should have: %s"
                         % (PYTHON_PACKAGE, hashlib.sha256(content).hexdigest(), PYTHON_SHA256))
    if kept:
        with open(kept, "wb") as file:
            file.write(content)
    return content


def not_in_python(package, source):
    """What the program `source` imports as it starts and this Python has not (its library is a zip of its
    own). An import inside a function is one the program can do without."""
    library = next(name for name in package.namelist() if re.fullmatch(r"python\d+\.zip", name))
    with zipfile.ZipFile(io.BytesIO(package.read(library))) as archive:
        there = set(archive.namelist())
    first = ast.parse(source).body
    wanted = [each.name for line in first if isinstance(line, ast.Import) for each in line.names]
    wanted += [line.module for line in first if isinstance(line, ast.ImportFrom)]
    return [name for name in wanted if name != "sys" and not {"%s.pyc" % name.replace(".", "/"), "%s/__init__.pyc" % name.replace(".", "/")} & there]


def readme(windows):
    """README.txt for one of the two copies: a line that begins with "W|" is in the one for Windows
    only, one with "P|" in the one for any computer with Python only. "{python}" is the version."""
    with open(os.path.join(HERE, "copy-readme.txt"), encoding="utf-8") as file:
        lines = file.read().split("\n")
    other = "P|" if windows else "W|"
    return "\n".join(line[2:] if line[:2] in ("W|", "P|") else line for line in lines if not line.startswith(other)).replace("{python}", PYTHON)


def for_windows(text):
    """Lines end as on Windows: an old Notepad shows one long line otherwise, and its command window
    misses a place to go to in a .bat file."""
    return text.replace("\n", "\r\n")


def main():
    options = argparse.ArgumentParser(description="Makes a copy of MatPilot for a school.")
    options.add_argument("out", help="the built site")
    options.add_argument("zip", help="the file to make")
    options.add_argument("--clips", help="a folder with the lesson clips, to put them in")
    options.add_argument("--language", choices=("en", "th"), help="the clips in this language only")
    options.add_argument("--windows", nargs="?", const="", metavar="FILE",
                         help="with Python for Windows in it, from python.org; FILE keeps what was got for the next time")
    chosen = options.parse_args()
    with open(os.path.join(chosen.out, "offline-files.json"), encoding="utf-8") as file:
        listed = json.load(file)

    files = {"site/" + path: full for path, full in site_files(chosen.out).items()}
    missing = [each for each in LICENCES if "site/" + each not in files]
    missing += [path for path, _, _ in listed["files"] if "site" + path not in files]
    if missing:
        raise SystemExit("Not in %s: %s" % (chosen.out, ", ".join(missing[:5])))
    if chosen.clips:
        files.update({"site/" + path: full for path, full in clip_files(chosen.clips, chosen.language).items()})
    files["serve.py"] = os.path.join(HERE, "serve.py")
    files["LICENSE"] = os.path.join(REPO, "LICENSE")
    files["NOTICE.txt"] = files["site/NOTICE.txt"]
    # Notepad on an old Windows knows Thai letters by the mark at the start.
    made_here = {"README.txt": b"\xef\xbb\xbf" + for_windows(readme(chosen.windows is not None)).encode("utf-8")}
    if chosen.windows is not None:
        package = zipfile.ZipFile(io.BytesIO(python_package(chosen.windows)))
        with open(files["serve.py"], encoding="utf-8") as file:
            lacking = not_in_python(package, file.read())
        if lacking:
            raise SystemExit("Python's package for Windows has no %s, which serve.py needs." % ", ".join(lacking))
        made_here.update({"python/" + name: package.read(name) for name in package.namelist() if not name.endswith("/")})
        with open(os.path.join(HERE, START), encoding="ascii") as file:
            made_here[START] = for_windows(file.read()).encode("ascii")
    trouble = name_trouble(["%s/%s" % (FOLDER, name) for name in [*files, *made_here]])
    if trouble:
        raise SystemExit("\n".join(trouble))

    # The same build gives the same zip: every file is dated as the build is.
    made = time.strptime(listed["built"][:19], "%Y-%m-%dT%H:%M:%S")[:6]

    def put(archive, name, content, runs=False):
        about = zipfile.ZipInfo("%s/%s" % (FOLDER, name), made)
        about.external_attr = (0o100755 if runs else 0o100644) << 16
        about.compress_type = zipfile.ZIP_STORED if name.endswith(STORED) else zipfile.ZIP_DEFLATED
        archive.writestr(about, content)

    with zipfile.ZipFile(chosen.zip, "w", compresslevel=9) as archive:
        for name in sorted(made_here):
            put(archive, name, made_here[name])
        for name in sorted(files):
            with open(files[name], "rb") as file:
                put(archive, name, file.read(), runs=name == "serve.py")
    size = os.path.getsize(chosen.zip)
    whole = sum(os.path.getsize(full) for full in files.values()) + sum(map(len, made_here.values()))
    print("%s: %d files, %.1f MB, %.1f MB unpacked, built %s" % (chosen.zip, len(files) + len(made_here), size / 1e6, whole / 1e6, listed["built"]))


if __name__ == "__main__":
    sys.exit(main())
