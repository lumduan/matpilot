#!/usr/bin/env python3
"""Makes a copy of MatPilot for a school as one zip (docs/adr/0057-a-copy-for-a-school.md): the built
site, serve.py, which gives it to a room, README.txt (copy-readme.txt here) and the licences.

    python3 scripts/school/make_copy.py out matpilot-school.zip
    python3 scripts/school/make_copy.py out matpilot-school-th.zip --clips public/lessons --language th

Without --clips the copy has no lesson clips, and the page says so where one is opened. With them it
has the clips and their captions in one language, or in both without --language: a folder that
scripts/lesson-clips.mjs filled, each file checked against the list (clips.json).

It stops on a file name that some computer cannot keep: Windows knows neither ":" nor "?", takes
"Con" for a device, and like macOS holds "A" and "a" for one name.
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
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


def main():
    options = argparse.ArgumentParser(description="Makes a copy of MatPilot for a school.")
    options.add_argument("out", help="the built site")
    options.add_argument("zip", help="the file to make")
    options.add_argument("--clips", help="a folder with the lesson clips, to put them in")
    options.add_argument("--language", choices=("en", "th"), help="the clips in this language only")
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
    trouble = name_trouble(["%s/%s" % (FOLDER, name) for name in files] + [FOLDER + "/README.txt"])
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
        # Notepad on an old Windows knows Thai letters by the mark at the start, and lines by \r\n.
        with open(os.path.join(HERE, "copy-readme.txt"), encoding="utf-8") as file:
            put(archive, "README.txt", b"\xef\xbb\xbf" + file.read().replace("\n", "\r\n").encode("utf-8"))
        for name in sorted(files):
            with open(files[name], "rb") as file:
                put(archive, name, file.read(), runs=name == "serve.py")
    size, whole = os.path.getsize(chosen.zip), sum(os.path.getsize(full) for full in files.values())
    print("%s: %d files, %.1f MB, %.1f MB unpacked, built %s" % (chosen.zip, len(files) + 1, size / 1e6, whole / 1e6, listed["built"]))


if __name__ == "__main__":
    sys.exit(main())
