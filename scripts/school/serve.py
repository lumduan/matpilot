#!/usr/bin/env python3
"""Gives MatPilot to the devices in this room (docs/adr/0057-a-copy-for-a-school.md).

It hands out the files of the folder "site" beside it, over this computer's own network: nothing else
of this computer, nothing from the internet, and nobody can write anything through it. It needs
Python 3.7 or newer and nothing more.

    python3 serve.py                 asks first, then gives MatPilot to the room
    python3 serve.py --only-here     for this computer alone
    python3 serve.py --port 8080     at another number than 8000
    python3 serve.py --no-browser    without opening this computer's browser

It opens the page for the big screen, /room, in this computer's browser: the address and its QR code.

The children's work is kept in each browser under the address it was made at. So keep the address:
this computer, this number (8000) and the network address the router gives it.
"""
import argparse
import gzip
import http.client
import http.server
import json
import os
import queue
import socket
import sys
import threading
import traceback
import urllib.parse
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "site")
# The address of the last time, beside this file, to say so when it has changed. Never handed out.
LAST = os.path.join(HERE, "last-address.txt")
PORT = 8000
# How to start it again, in its own words: the copy for Windows has a Python of its own beside this
# file, and Start-MatPilot.bat, which runs it (make_copy.py --windows).
OWN_PYTHON = os.path.normcase(os.path.dirname(sys.executable or "")) == os.path.normcase(os.path.join(HERE, "python"))
AGAIN = ".\\Start-MatPilot.bat" if OWN_PYTHON else "python3 serve.py"
# So many bytes are sent at a time, and each time has Handler.patience of its own: a slow device gets a
# large file in the end.
PIECE = 64 * 1024
# Open files and connections together, where the system gives a program fewer: 256 on a Mac.
OPEN_FILES = 4096

# A file's type, by its name: never by this computer's own settings, which on Windows may call a
# script plain text, and browsers then do not run it. src/lib/offline/school.test.ts keeps these
# equal to the site's own (src/lib/offline/files.ts), with the lesson clips' two.
TYPES = {
    "html": "text/html; charset=utf-8",
    "js": "text/javascript; charset=utf-8",
    "mjs": "text/javascript; charset=utf-8",
    "css": "text/css; charset=utf-8",
    "json": "application/json",
    "webmanifest": "application/manifest+json",
    "txt": "text/plain; charset=utf-8",
    "xml": "application/xml",
    "svg": "image/svg+xml",
    "png": "image/png",
    "webp": "image/webp",
    "gif": "image/gif",
    "jpg": "image/jpeg",
    "ico": "image/x-icon",
    "cur": "image/x-icon",
    "woff2": "font/woff2",
    "wasm": "application/wasm",
    "pdf": "application/pdf",
    "mp4": "video/mp4",
    "vtt": "text/vtt; charset=utf-8",
}
# Sent packed (gzip) to a browser that takes it: about a quarter of the size, on a cheap Wi-Fi.
PACKED = {"html", "js", "mjs", "css", "json", "webmanifest", "txt", "xml", "svg", "wasm", "dat", "ldr"}

# The address in digits a class can read from its seats: five rows of each.
FONT = {
    "0": "###|# #|# #|# #|###", "1": " # |## | # | # |###", "2": "###|  #|###|#  |###",
    "3": "###|  #|###|  #|###", "4": "# #|# #|###|  #|  #", "5": "###|#  |###|  #|###",
    "6": "###|#  |###|# #|###", "7": "###|  #|  #|  #|  #", "8": "###|# #|###|# #|###",
    "9": "###|# #|###|  #|###", ".": " | | | |#", ":": " |#| |#| ",
}
# To learn which of this computer's own addresses leads to a router, or to a network without one.
# 192.0.2.1 is nobody's (RFC 5737); the others are what small routers call themselves.
TOWARDS = ("192.0.2.1", "192.168.0.1", "192.168.1.1", "192.168.4.1", "192.168.8.1", "10.0.0.1", "172.16.0.1")


def ending(name):
    """The letters after a name's last dot, small; none for a file such as LICENSE."""
    last = name.rsplit("/", 1)[-1]
    return last.rsplit(".", 1)[-1].lower() if "." in last else ""


def type_of(name):
    end = ending(name)
    return TYPES["txt"] if end == "" else TYPES.get(end, "application/octet-stream")


class Site:
    """The files of the site, each by the path a browser asks for. A request is only ever looked up
    in this list, never made into a path on the disk, so nothing outside the folder can be had."""

    def __init__(self, folder):
        self.files = {}
        for place, folders, names in os.walk(folder):  # links to other folders are not followed
            folders[:] = [each for each in folders if not each.startswith(".")]
            for name in names:
                full = os.path.join(place, name)
                path = "/" + os.path.relpath(full, folder).replace(os.sep, "/")
                if not name.startswith(".") and path != "/_headers" and not os.path.islink(full):
                    self.files[path] = full
        with open(self.files["/offline-files.json"], encoding="utf-8") as file:
            listed = json.load(file)
        self.headers = [(name, value) for name, value in listed["headers"]]
        self.built = listed["built"]
        self.marks = {path: mark for path, mark, _ in listed["files"]}
        # What is not here, or not whole: a folder copied by hand, a stick pulled out too soon.
        self.wrong = [path for path, _, size in listed["files"]
                      if path not in self.files or os.path.getsize(self.files[path]) != size]
        self.packed = {}

    def find(self, asked):
        """The file for an address, as the site's own host finds it (fileFor in files.ts), or None."""
        try:
            path = urllib.parse.unquote(asked.split("?", 1)[0].split("#", 1)[0], errors="strict")
        except UnicodeDecodeError:
            return None
        bare = path.rstrip("/")
        for each in (path, bare + ".html", bare + "/index.html"):
            if each in self.files:
                return each
        return None

    def mark(self, path):
        """A name for exactly these bytes (an ETag): the browser asks whether its own are the same."""
        known = self.marks.get(path)
        if known is None:
            about = os.stat(self.files[path])
            known = "%x-%x" % (about.st_size, int(about.st_mtime))
        return '"%s"' % known

    def pack(self, path):
        """The file packed, kept in memory for the next computer."""
        if path not in self.packed:
            with open(self.files[path], "rb") as file:
                self.packed[path] = gzip.compress(file.read(), 6)
        return self.packed[path]


def part_wanted(header, size):
    """(first, last) byte of "bytes=a-b", for a video that is played from its middle: None for a
    request of the whole file, False for a part the file has not."""
    if not header.startswith("bytes=") or "," in header:
        return None
    first, dash, last = header[len("bytes="):].strip().partition("-")
    if not dash or not (first + last).isdigit() or not (first + last).isascii():
        return None
    if max(len(first), len(last)) > 18:
        return None  # no file is that long, and Python refuses to read a number of thousands of digits
    if first == "":
        start, end = max(0, size - int(last)), size - 1
    else:
        start, end = int(first), min(size - 1, int(last)) if last else size - 1
    return (start, end) if start <= end else False


class Window:
    """What the server says while it runs, printed by a thread of its own. An old Windows console
    holds a program's print for as long as something in it is selected, as when a teacher copies the
    address: no device may wait for that."""

    def __init__(self):
        self.lines = queue.Queue()
        self.seen = set()
        self.one_by_one = threading.Lock()
        threading.Thread(target=self.print_all, daemon=True).start()

    def print_all(self):
        while True:
            print(self.lines.get(), flush=True)

    def device(self, who):
        """A line for each new device, so a teacher sees that the others reach this computer."""
        with self.one_by_one:
            if who in self.seen or who == "127.0.0.1":
                return
            self.seen.add(who)
            self.lines.put("  + %s   (%d so far)" % (who, len(self.seen)))


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # one connection for many files
    server_version, sys_version = "MatPilot", ""
    timeout = 5  # seconds without a request, and the connection is closed: each one holds an open file
    patience = 60  # seconds for a device to take the next PIECE
    site = None
    window = None

    def do_GET(self):
        self.take_time(with_body=True)

    def do_HEAD(self):
        self.take_time(with_body=False)

    def take_time(self, with_body):
        """The answer may take long to a slow device. Only the wait for the next request is short."""
        self.connection.settimeout(self.patience)
        self.answer(with_body)
        self.connection.settimeout(self.timeout)

    def answer(self, with_body):
        self.window.device(self.client_address[0])
        path, status = self.site.find(self.path), 200
        if path is None:
            path, status = "/404.html", 404
        full, mark = self.site.files[path], self.site.mark(path)
        size = os.path.getsize(full)
        headers = [("Content-Type", type_of(path)), ("ETag", mark), ("Accept-Ranges", "bytes"), ("Vary", "Accept-Encoding")]
        # Next's files have their content in their names; every other is asked about each time.
        lasting = path.startswith("/_next/static/") and status == 200
        headers.append(("Cache-Control", "public, max-age=31536000, immutable" if lasting else "no-cache"))
        if status == 200 and mark in self.headers.get("If-None-Match", ""):
            return self.send(304, headers, None)
        wanted = None
        if status == 200 and self.headers.get("If-Range", mark) == mark:
            wanted = part_wanted(self.headers.get("Range", ""), size)
        if wanted is False:
            return self.send(416, headers + [("Content-Range", "bytes */%d" % size)], b"")
        packed = wanted is None and ending(path) in PACKED and "gzip" in self.headers.get("Accept-Encoding", "")
        start, end = wanted or (0, size - 1)
        # All that can fail comes before the head, which promises a whole file.
        try:
            body = self.site.pack(path) if packed else None
            file = open(full, "rb") if with_body and not packed else None
        except OSError:  # too many open files: in a moment there may be room again
            return self.send(503, [("Connection", "close"), ("Cache-Control", "no-store")], b"")
        if packed:
            return self.send(status, headers + [("Content-Encoding", "gzip")], body, with_body)
        if wanted:
            status = 206
            headers.append(("Content-Range", "bytes %d-%d/%d" % (start, end, size)))
        headers.append(("Content-Length", str(end - start + 1)))
        if file is None:
            return self.send(status, headers, None)
        with file:
            self.send(status, headers, None)
            file.seek(start)
            left = end - start + 1
            while left > 0:
                some = file.read(min(PIECE, left))
                if not some:
                    # The file grew shorter while it was sent: better a cut answer than a wrong one.
                    self.close_connection = True
                    return
                self.wfile.write(some)
                left -= len(some)

    def send(self, status, headers, body, with_body=True):
        """The answer's head, with the site's own security headers, and `body` if there is one."""
        self.send_response(status)
        for name, value in headers + self.site.headers:
            self.send_header(name, value)
        if body is not None:
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body and with_body:
            for start in range(0, len(body), PIECE):
                self.wfile.write(body[start:start + PIECE])

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128  # a whole class pressing at once
    # On Windows this setting would let two programs have one number, each getting some of the class.
    allow_reuse_address = os.name != "nt"

    def handle_error(self, request, client_address):
        """A browser that goes away in the middle is no news; anything else is told."""
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError, socket.timeout)):
            self.RequestHandlerClass.window.lines.put(traceback.format_exc())


def more_open_files():
    """A class with its many connections needs more than some systems give a program. Windows has no such number."""
    try:
        import resource
    except ImportError:
        return
    now, most = resource.getrlimit(resource.RLIMIT_NOFILE)
    wanted = OPEN_FILES if most == resource.RLIM_INFINITY else min(OPEN_FILES, most)
    if now != resource.RLIM_INFINITY and now < wanted:
        try:
            resource.setrlimit(resource.RLIMIT_NOFILE, (wanted, most))
        except (OSError, ValueError):
            pass  # then with what there is


def start(site, port, only_here=False):
    """The server, listening at `port`. OSError when the number is in use."""
    handler = type("SiteHandler", (Handler,), {"site": site, "window": Window()})
    return Server(("127.0.0.1" if only_here else "", port), handler)


def matpilot_at(host, port):
    """Whether it is MatPilot that answers there already, started in another window."""
    line = http.client.HTTPConnection(host, port, timeout=3)
    try:
        line.request("HEAD", "/")
        return line.getresponse().getheader("Server", "").startswith(Handler.server_version)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        line.close()


def in_use(port, why):
    """What to say when the number cannot be had. Never another number by itself: the children's work
    is kept under the address, so they would all start empty, that day and every day after it."""
    for host in own_addresses() + ["localhost"]:
        if matpilot_at(host, port):
            return ("MatPilot is already running in another window of this computer. Its address:"
                    "\nMatPilot เปิดอยู่แล้วในอีกหน้าต่างหนึ่งของเครื่องนี้ ที่อยู่คือ"
                    "\n\n    http://%s:%d\n\nUse that window, or close it and start again."
                    "\nใช้หน้าต่างนั้น หรือปิดหน้าต่างนั้นแล้วเริ่มใหม่" % (host, port))
    return ("The number %d cannot be used (%s). Another program may have it:"
            "\nclose that program, or start this computer again, then start MatPilot again."
            "\nหมายเลข %d ใช้ไม่ได้ อาจมีโปรแกรมอื่นใช้อยู่ ปิดโปรแกรมนั้นหรือเปิดเครื่องใหม่ แล้วเริ่ม MatPilot อีกครั้ง"
            "\n\nOnly if that does not help, take another number, and then the same one every time."
            "\nWhat the children made is kept under the address, so at a new one they start empty."
            "\n\n    %s --port %d" % (port, why.strerror, port, AGAIN, 8000 if port == 8080 else 8080))


def own_addresses():
    """This computer's addresses on its networks, the one towards the router first. Nothing is sent:
    connecting such a socket only chooses the way."""
    found = []
    for towards in TOWARDS:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            try:
                probe.connect((towards, 9))
                found.append(probe.getsockname()[0])
            except OSError:
                pass
    try:
        found += [each[4][0] for each in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)]
    except OSError:
        pass
    known = [each for each in dict.fromkeys(found) if not each.startswith(("127.", "0."))]
    # 169.254.… is what a computer calls itself when no router gave it an address: last.
    return sorted(known, key=lambda each: each.startswith("169.254."))


def big(text):
    return "\n".join("    " + " ".join(FONT[each].split("|")[row] for each in text).rstrip() for row in range(5))


def last_time():
    """The address of the last time, as (http://…, its host, its number), or None."""
    try:
        with open(LAST, encoding="ascii") as file:
            address = file.read().strip()
        about = urllib.parse.urlsplit(address)
        return (address, about.hostname, about.port) if about.hostname and about.port else None
    except (OSError, ValueError):
        return None


def remember(address):
    try:
        with open(LAST, "w", encoding="ascii") as file:
            file.write(address + "\n")
    except OSError:
        pass  # a stick that cannot be written to


def has_screen():
    """Whether somebody sits at this computer's own screen. Not where the words go to a file or to
    another program, over a line to another computer (ssh), or on a Linux without a desktop, where
    webbrowser would start a browser of letters in this very window."""
    if not (sys.stdin and sys.stdin.isatty() and sys.stdout and sys.stdout.isatty()) or "SSH_CONNECTION" in os.environ:
        return False
    return os.name == "nt" or sys.platform == "darwin" or bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"))


def show(page):
    """Opens a page in this computer's browser. In a thread of its own: some browsers hold whoever
    opens them until they are closed, and no class waits for that."""
    threading.Thread(target=webbrowser.open, args=(page,), daemon=True).start()


def main():
    options = argparse.ArgumentParser(description="Gives MatPilot to the devices in this room.")
    options.add_argument("--port", type=int, help="the number after the address (8000)")
    options.add_argument("--only-here", action="store_true", help="for this computer alone")
    options.add_argument("--yes", action="store_true", help="starts without asking")
    options.add_argument("--no-browser", action="store_true", help="does not open this computer's browser")
    chosen = options.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")  # an old console without Thai letters

    if not os.path.isfile(os.path.join(SITE, "offline-files.json")):
        raise SystemExit('The folder "site" is not beside this file. Unpack the whole zip first.')
    site = Site(SITE)
    print("\nMatPilot, made %s" % site.built[:10])
    if site.wrong:
        print("\n%d files are missing or not whole, such as %s.\nUnpack the zip again, all of it." % (len(site.wrong), site.wrong[0]))
    if not chosen.only_here:
        print("\nThis gives MatPilot to every device on this computer's network,"
              "\nand nothing else of this computer. To stop: close this window."
              "\nแจก MatPilot ให้ทุกเครื่องในเครือข่ายนี้ โดยไม่แจกอย่างอื่นในคอมพิวเตอร์เครื่องนี้ ปิดหน้าต่างนี้เพื่อหยุด"
              "\nEsto da MatPilot a todos los dispositivos de la red de esta computadora, y nada más"
              "\nde esta computadora. Para detenerlo, cierra esta ventana.")
        if not chosen.yes:
            input("\nPress Enter to start.  กด Enter เพื่อเริ่ม  Presiona Enter para empezar.  ")

    # The address of the last time again, as far as this computer still has it.
    before = last_time()
    port = chosen.port or (before[2] if before else PORT)
    more_open_files()
    try:
        server = start(site, port, chosen.only_here)
    except OSError as error:
        raise SystemExit(in_use(port, error))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page = "http://localhost:%d/" % port if chosen.only_here else None
    if not chosen.only_here:
        addresses = sorted(own_addresses(), key=lambda each: not before or each != before[1])
        if addresses:
            address = "http://%s:%d" % (addresses[0], port)
            remember(address)
            page = address + "/room"  # src/app/room/page.tsx
            print("\nFor the big screen, the address and its QR code:\nสำหรับจอใหญ่ มีที่อยู่และ QR code"
                  "\nPara la pantalla grande, la dirección y su código QR:\n\n    %s" % page)
            print("\nOn the other devices, type this in the browser:\nที่เครื่องอื่น พิมพ์ในเบราว์เซอร์ว่า"
                  "\nEn los demás dispositivos, escribe esto en el navegador:\n\n    %s\n" % address)
            print(big("%s:%d" % (addresses[0], port)))
            for other in addresses[1:]:
                print("\n    or, on another network: http://%s:%d" % (other, port))
            if before and before[0] != address:
                print("\nLAST TIME IT WAS %s. What the children made is kept under that address,"
                      "\nand at another one they start empty. To have it again:"
                      "\nครั้งก่อนคือ %s งานของเด็กเก็บไว้กับที่อยู่นั้น ถ้าจะใช้ที่อยู่เดิม" % (before[0], before[0]))
                if before[1] != addresses[0]:
                    print("  - give this computer its old address %s in the Wi-Fi box's settings (README.txt)" % before[1])
                if before[2] != port:
                    print("  - close this window and start with:  %s --port %d" % (AGAIN, before[2]))
        else:
            print("\nThis computer is on no network. Connect it to the Wi-Fi or the cable, then start again.")
    print("\nOn this computer (Chrome or Edge), where a robot can be connected too:\n\n    http://localhost:%d\n" % port)
    if page and not chosen.no_browser and has_screen():
        show(page)
    threading.Event().wait()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
    except SystemExit as stop:
        # Opened with a double click, the window would close before the reason is read.
        if isinstance(stop.code, str) and sys.stdin and sys.stdin.isatty():
            input("\n%s\n\nPress Enter to close.  " % stop.code)
            sys.exit(3)  # said and read: Start-MatPilot.bat asks for no second key
        raise
