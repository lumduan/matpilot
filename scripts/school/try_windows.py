#!/usr/bin/env python3
"""The copy for a school with Windows (ADR 0057), on a Windows computer: unpacks the zip into a folder with
spaces and Thai letters in its name, and starts Start-MatPilot.bat as a double-click does, in a window of its
own. In CI it runs on GitHub's Windows; anybody with a Windows and a Python can run it too:

    python try_windows.py matpilot-school-windows.zip

It asks: does it start with the Python in the folder, wait for Enter, give the site to this computer's own
address, open the page for the big screen, say that it runs already, and say that the zip must be unpacked?
It cannot ask what only a person sees: the two warnings of Windows, the firewall's question, another device
that opens the address (docs/adr/0057-a-copy-for-a-school.md).
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile

START = "Start-MatPilot.bat"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else " - %r" % (detail,)), flush=True)


def free_port():
    with socket.socket() as probe:
        probe.bind(("", 0))
        return probe.getsockname()[1]


def ask(address):
    """(status, type, body) of one page, or None while nobody answers."""
    try:
        with urllib.request.urlopen(address, timeout=10) as answer:
            return answer.status, answer.headers.get_content_type(), answer.read()
    except urllib.error.HTTPError as refused:
        return refused.code, refused.headers.get_content_type(), refused.read()
    except OSError:
        return None


def until(what, seconds=60):
    """What `what()` gives as soon as it gives anything, or None."""
    end = time.time() + seconds
    while time.time() < end:
        found = what()
        if found:
            return found
        time.sleep(0.2)
    return None


def stop(run):
    """The window and the server in it: this one and what it started, nothing else."""
    subprocess.run(["taskkill", "/T", "/F", "/PID", str(run.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    run.wait(timeout=30)
    if run.stdin:
        run.stdin.close()


def read(path):
    try:
        with open(path, encoding="utf-8") as file:
            return file.read().strip()
    except OSError:
        return ""


def main():
    if os.name != "nt":
        sys.exit("This is for a Windows computer.")
    folder = tempfile.mkdtemp(prefix="matpilot-")
    home = os.path.join(folder, "MatPilot ห้อง 1")
    with zipfile.ZipFile(os.path.abspath(sys.argv[1])) as archive:
        archive.extractall(home)
    home = os.path.join(home, "matpilot-school")
    start = os.path.join(home, START)
    port = str(free_port())
    nowhere = {name: value for name, value in os.environ.items() if name != "BROWSER"}

    # Enter first: until then it listens to nobody.
    run = subprocess.Popen([start, "--port", port], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, cwd=folder, env=nowhere)
    time.sleep(5)
    check("it waits for Enter before it gives anything", run.poll() is None and ask("http://localhost:%s/" % port) is None, run.poll())
    run.stdin.write(b"\r\n")
    run.stdin.flush()
    page = until(lambda: ask("http://localhost:%s/room" % port))
    check("then it gives the page for the big screen", page and page[0] == 200 and page[1] == "text/html", page and page[:2])
    with open(os.path.join(home, "site", "offline-files.json"), encoding="utf-8") as file:
        listed = [each[0] for each in json.load(file)["files"]]
    for ending, kind in ((".js", "text/javascript"), (".css", "text/css"), (".svg", "image/svg+xml"), (".wasm", "application/wasm")):
        name = next((each for each in listed if each.endswith(ending)), None)
        if name:
            page = ask("http://localhost:%s%s" % (port, name))
            check("a %s file is %s, whatever this computer's registry says" % (ending, kind), page and page[:2] == (200, kind), page and page[:2])
    missing = ask("http://localhost:%s/serve.py" % port)
    check("serve.py itself is not given away", missing and missing[0] == 404, missing and missing[:2])
    address = until(lambda: read(os.path.join(home, "last-address.txt")), 10)
    page = address and ask(address + "/room")
    check("the address it gives to the others answers", page and page[0] == 200, address)

    # The second double-click. Without a window there is no Enter to wait for: the file asks for a key itself.
    again = subprocess.run([start, "--yes", "--port", port], input=b"\r\n", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, cwd=folder, env=nowhere, timeout=120)
    check("a second one says that it runs already, and ends", again.returncode == 1 and b"already running" in again.stdout, again.stdout[-400:])
    stop(run)
    check("closing it ends the server", ask("http://localhost:%s/" % port) is None)

    # In a window of its own, as with a double-click. This computer's browser is a file that notes what it is given.
    asked = os.path.join(folder, "asked.txt")
    browser = os.path.join(folder, "browser.bat")
    with open(browser, "w") as file:
        file.write('@>"%~dp0asked.txt" echo %1\n')
    run = subprocess.Popen([start, "--yes", "--port", port], cwd=folder, env=dict(nowhere, BROWSER=browser), creationflags=subprocess.CREATE_NEW_CONSOLE)
    opened = until(lambda: read(asked))
    check("in a window it opens the page for the big screen in this computer's browser", address and opened == address + "/room", opened)
    stop(run)

    # The file alone, as when it is opened inside the zip: Windows unpacks only the one that was pressed.
    alone = os.path.join(folder, "alone")
    os.mkdir(alone)
    shutil.copy(start, alone)
    lone = subprocess.run([os.path.join(alone, START)], input=b"\r\n", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, cwd=alone, timeout=60)
    check("opened inside the zip it says to unpack it", lone.returncode == 1 and b"Unpack the whole zip first" in lone.stdout, lone.stdout)

    shutil.rmtree(folder, ignore_errors=True)
    print("%d of %d passed" % (sum(results), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
