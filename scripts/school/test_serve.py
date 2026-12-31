#!/usr/bin/env python3
"""What serve.py hands out, and that it hands out nothing else: over real requests, on a made-up site.

    python3 scripts/school/test_serve.py

Needs only Python. scripts/e2e/school_copy.py runs it too, so CI does.
"""
import gzip
import http.client
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_copy  # noqa: E402
import serve  # noqa: E402

PAGE = b"<!doctype html><title>Learn</title>" + b"<p>a robot</p>" * 200
FILES = {
    "index.html": b"<title>Home</title>",
    "learn.html": PAGE,
    "learn/moves-1.html": b"<title>1-1</title>",
    "docs/index.html": b"<title>Docs</title>",
    "404.html": b"<title>Not here</title>",
    "_next/static/chunks/a b.js": b"let a = 1;",
    "vendor/engine.wasm": b"\0asm" + b"\0" * 400,
    "vendor/LICENSE": b"MIT",
    "vendor/part.dat": b"0 a part\n" * 40,
    "manifest.webmanifest": b"{}",
    "learn/ถนน.txt": "ถนน".encode(),
    "empty.txt": b"",
}
UNLISTED = {
    "_headers": b"/*\n  X-Host-Only: yes",
    ".secret": b"hidden",
    ".git/config": b"hidden",
    "lessons/u01.en.mp4": bytes(range(256)) * 8,
    "lessons/u01.en.vtt": b"WEBVTT",
}


class Serving(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.home = tempfile.TemporaryDirectory()
        folder = os.path.join(cls.home.name, "site")
        for name, content in {**FILES, **UNLISTED}.items():
            full = os.path.join(folder, *name.split("/"))
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "wb") as file:
                file.write(content)
        with open(os.path.join(cls.home.name, "serve.py"), "w") as file:
            file.write("beside the site")
        listed = {
            "built": "2026-12-31T00:00:00.000Z",
            "headers": [["Content-Security-Policy", "default-src 'self'"], ["X-Content-Type-Options", "nosniff"]],
            "files": [["/" + name, "%032x" % number, len(content)] for number, (name, content) in enumerate(FILES.items())],
        }
        with open(os.path.join(folder, "offline-files.json"), "w") as file:
            json.dump(listed, file)
        try:
            os.symlink(os.path.join(cls.home.name, "serve.py"), os.path.join(folder, "link.txt"))
        except OSError:
            pass  # Windows asks for a right to make one
        cls.site = serve.Site(folder)
        cls.server = serve.start(cls.site, 0, only_here=True)
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.home.cleanup()

    def ask(self, path, method="GET", body=None, **headers):
        """(status, headers, body) of one request, its path sent letter for letter."""
        line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        line.putrequest(method, path, skip_accept_encoding=True)
        for name, value in headers.items():
            line.putheader(name.replace("_", "-"), value)
        line.endheaders(body)
        answer = line.getresponse()
        content = answer.read()
        line.close()
        return answer.status, answer.headers, content

    def test_the_addresses_of_the_site(self):
        for path, name in {
            "/": "index.html",
            "/index.html": "index.html",
            "/learn": "learn.html",
            "/learn?from=map": "learn.html",
            "/learn/": "learn.html",
            "/learn.html": "learn.html",
            "/learn/moves-1": "learn/moves-1.html",
            "/docs": "docs/index.html",
            "/_next/static/chunks/a%20b.js": "_next/static/chunks/a b.js",
            "/learn/%E0%B8%96%E0%B8%99%E0%B8%99.txt": "learn/ถนน.txt",
            "/empty.txt": "empty.txt",
        }.items():
            with self.subTest(path):
                status, _, content = self.ask(path)
                self.assertEqual((status, content), (200, FILES[name]))

    def test_nothing_but_the_site(self):
        for path in (
            "/nothing-here", "/learn/nothing", "/_headers", "/.secret", "/.git/config", "/%2egit/config", "/link.txt",
            "/../serve.py", "/..%2fserve.py", "/%2e%2e/serve.py", "/%2e%2e%2fserve.py", "/..%5cserve.py", "/..\\serve.py",
            "/learn/../../serve.py", "//serve.py", "/site/../serve.py", "../serve.py", "serve.py", "/etc/passwd",
            "//etc/passwd", "/C:/Windows/win.ini", "/index.html%00.txt", "/%ff%fe", "http://elsewhere.example/serve.py", "*",
        ):
            with self.subTest(path):
                status, _, content = self.ask(path)
                self.assertEqual((status, content), (404, FILES["404.html"]))

    def test_nobody_can_write(self):
        for method in ("POST", "PUT", "DELETE", "PATCH", "OPTIONS", "CONNECT"):
            with self.subTest(method):
                self.assertEqual(self.ask("/learn", method)[0], 501)
        self.assertEqual(self.ask("/learn")[2], PAGE)

    def test_types_come_from_the_names(self):
        for path, kind in {
            "/learn": "text/html; charset=utf-8",
            "/_next/static/chunks/a%20b.js": "text/javascript; charset=utf-8",
            "/vendor/engine.wasm": "application/wasm",
            "/vendor/LICENSE": "text/plain; charset=utf-8",
            "/vendor/part.dat": "application/octet-stream",
            "/manifest.webmanifest": "application/manifest+json",
            "/lessons/u01.en.mp4": "video/mp4",
            "/lessons/u01.en.vtt": "text/vtt; charset=utf-8",
        }.items():
            with self.subTest(path):
                self.assertEqual(self.ask(path)[1]["Content-Type"], kind)

    def test_the_site_s_own_headers_and_how_long_a_file_lasts(self):
        for path in ("/learn", "/nothing-here", "/_next/static/chunks/a%20b.js"):
            _, headers, _ = self.ask(path)
            self.assertEqual(headers["Content-Security-Policy"], "default-src 'self'")
            self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(self.ask("/learn")[1]["Cache-Control"], "no-cache")
        self.assertEqual(self.ask("/_next/static/nothing.js")[1]["Cache-Control"], "no-cache")
        self.assertIn("immutable", self.ask("/_next/static/chunks/a%20b.js")[1]["Cache-Control"])

    def test_a_file_the_browser_has_is_not_sent_again(self):
        for path in ("/learn", "/lessons/u01.en.mp4"):
            mark = self.ask(path)[1]["ETag"]
            status, headers, content = self.ask(path, If_None_Match=mark)
            self.assertEqual((status, content, headers["ETag"]), (304, b"", mark))
            self.assertEqual(self.ask(path, If_None_Match='"another"')[0], 200)

    def test_packed_only_for_a_browser_that_takes_it(self):
        _, headers, content = self.ask("/learn", Accept_Encoding="gzip, deflate")
        self.assertEqual(headers["Content-Encoding"], "gzip")
        self.assertLess(len(content), len(PAGE) / 4)
        self.assertEqual(gzip.decompress(content), PAGE)
        self.assertIsNone(self.ask("/learn", Accept_Encoding="br")[1]["Content-Encoding"])
        self.assertIsNone(self.ask("/lessons/u01.en.mp4", Accept_Encoding="gzip")[1]["Content-Encoding"])

    def test_head_has_the_size_and_no_body(self):
        status, headers, content = self.ask("/learn", "HEAD")
        self.assertEqual((status, headers["Content-Length"], content), (200, str(len(PAGE)), b""))

    def test_a_part_of_a_video(self):
        clip = UNLISTED["lessons/u01.en.mp4"]
        size = len(clip)
        for asked, part in {
            "bytes=0-1": (0, 2), "bytes=100-": (100, size), "bytes=-10": (size - 10, size), "bytes=2000-9999": (2000, size),
        }.items():
            with self.subTest(asked):
                status, headers, content = self.ask("/lessons/u01.en.mp4", Range=asked)
                self.assertEqual((status, content), (206, clip[part[0]:part[1]]))
                self.assertEqual(headers["Content-Range"], "bytes %d-%d/%d" % (part[0], part[1] - 1, size))
        self.assertEqual(self.ask("/lessons/u01.en.mp4", Range="bytes=%d-" % size)[0], 416)
        self.assertEqual(self.ask("/lessons/u01.en.mp4", Range="bytes=5-2")[0], 416)
        for odd in ("bytes=a-b", "bytes=-", "lines=1-2", "bytes=0-1,5-6", "bytes=--5"):
            with self.subTest(odd):
                self.assertEqual(self.ask("/lessons/u01.en.mp4", Range=odd)[::2], (200, clip))
        self.assertEqual(self.ask("/lessons/u01.en.mp4", Range="bytes=0-1", If_Range='"older"')[0], 200)

    def test_many_files_on_one_connection(self):
        line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        for path in ("/", "/learn", "/nothing-here", "/learn"):
            line.request("GET", path)
            answer = line.getresponse()
            answer.read()
            self.assertFalse(answer.will_close, path)
        line.close()

    def test_a_file_that_is_missing_or_cut_is_found_at_the_start(self):
        self.assertEqual(self.site.wrong, [])
        with tempfile.TemporaryDirectory() as folder:
            with open(os.path.join(folder, "a.html"), "w") as file:
                file.write("cut")
            with open(os.path.join(folder, "offline-files.json"), "w") as file:
                json.dump({"built": "", "headers": [], "files": [["/a.html", "0", 9], ["/b.html", "0", 1]]}, file)
            self.assertEqual(serve.Site(folder).wrong, ["/a.html", "/b.html"])

    def test_a_number_in_use_is_never_changed_for_another(self):
        with self.assertRaises(OSError) as busy:
            serve.start(self.site, self.port, only_here=True)
        said = serve.in_use(self.port, busy.exception)
        self.assertIn("already running", said)
        self.assertIn("http://localhost:%d" % self.port, said)
        with socket.socket() as other:
            other.bind(("127.0.0.1", 0))
            port = other.getsockname()[1]
            said = serve.in_use(port, busy.exception)
        self.assertNotIn("already running", said)
        self.assertIn("The number %d cannot be used" % port, said)

    def test_no_device_waits_for_the_window(self):
        """An old Windows console holds whoever prints while something in it is selected."""
        class Held:
            def __init__(self):
                self.free, self.said = threading.Event(), ""

            def write(self, text):
                self.free.wait(30)
                self.said += text

            def flush(self):
                pass

        with socket.socket() as probe:
            try:
                probe.bind(("127.0.0.2", 0))
            except OSError:
                self.skipTest("this computer has no second address of its own")
        held, before = Held(), sys.stdout
        server = serve.start(self.site, 0, only_here=True)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        sys.stdout = held
        try:
            for path in ("/learn", "/"):
                line = http.client.HTTPConnection("127.0.0.1", server.server_address[1], timeout=5, source_address=("127.0.0.2", 0))
                line.request("GET", path)
                self.assertEqual(line.getresponse().status, 200)
                line.close()
            self.assertEqual(held.said, "")
            held.free.set()
            for _ in range(100):
                if held.said.endswith("\n"):
                    break
                threading.Event().wait(0.05)
            self.assertEqual(held.said, "  + 127.0.0.2   (1 so far)\n")
        finally:
            held.free.set()
            sys.stdout = before
            server.shutdown()
            server.server_close()

    def test_a_slow_device_gets_a_large_packed_file(self):
        """The time allowed is for each piece, not for the whole file: here 2 s, and it takes 4."""
        path = "/_next/static/chunks/a b.js"
        content = os.urandom(10 * serve.PIECE)
        server = serve.start(self.site, 0, only_here=True)
        server.RequestHandlerClass.timeout = 2
        # Small buffers, or the system takes the whole file from the server at once.
        server.socket.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 16 * 1024)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.site.packed[path] = content
        try:
            with socket.socket() as line:
                line.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 16 * 1024)
                line.settimeout(10)
                line.connect(server.server_address)
                line.sendall(b"GET /_next/static/chunks/a%20b.js HTTP/1.1\r\nAccept-Encoding: gzip\r\nConnection: close\r\n\r\n")
                got, rest = b"", b"more"
                while rest:
                    rest = line.recv(serve.PIECE)
                    got += rest
                    threading.Event().wait(4 * len(rest) / len(content))
            self.assertEqual(len(got.split(b"\r\n\r\n", 1)[1]), len(content))
        finally:
            del self.site.packed[path]
            server.shutdown()
            server.server_close()


class Address(unittest.TestCase):
    def test_only_real_addresses(self):
        for each in serve.own_addresses():
            socket.inet_aton(each)
            self.assertFalse(each.startswith("127."))

    def test_the_digits_fit_an_old_console(self):
        rows = serve.big("192.168.100.200:8000").split("\n")
        self.assertEqual(len(rows), 5)
        self.assertLess(max(map(len, rows)), 80)

    def test_it_remembers_the_address(self):
        with tempfile.TemporaryDirectory() as folder:
            kept, serve.LAST = serve.LAST, os.path.join(folder, "last-address.txt")
            try:
                self.assertIsNone(serve.last_time())
                serve.remember("http://192.168.1.20:8080")
                self.assertEqual(serve.last_time(), ("http://192.168.1.20:8080", "192.168.1.20", 8080))
                for odd in ("", "hello", "http://", "http://a:b", "http://192.168.1.20", "\xe9"):
                    with open(serve.LAST, "w", encoding="latin-1") as file:
                        file.write(odd)
                    self.assertIsNone(serve.last_time(), odd)
                serve.LAST = os.path.join(folder, "no", "such", "folder")
                serve.remember("http://192.168.1.31:8000")
                self.assertIsNone(serve.last_time())
            finally:
                serve.LAST = kept


class Started(unittest.TestCase):
    """serve.py as a teacher starts it: a window of its own, and the note of the last time."""

    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.folder = home.name
        shutil.copy(serve.__file__, self.folder)
        os.mkdir(os.path.join(self.folder, "site"))
        for name, content in {"404.html": "no", "offline-files.json": json.dumps({"built": "2026-12-31", "headers": [], "files": []})}.items():
            with open(os.path.join(self.folder, "site", name), "w") as file:
                file.write(content)
        with socket.socket() as probe:
            probe.bind(("", 0))
            self.port = probe.getsockname()[1]

    def note(self, address=None):
        with open(os.path.join(self.folder, "last-address.txt"), "w" if address else "r") as file:
            return file.write(address) if address else file.read().strip()

    def window(self, *options):
        """A window of serve.py, and what it says until it waits for Enter."""
        run = subprocess.Popen([sys.executable, "-u", os.path.join(self.folder, "serve.py"), *options], stdin=subprocess.PIPE,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        self.addCleanup(self.close, run)
        # Whatever it does, it ends, so that a test waiting for a word fails instead of standing still.
        late = threading.Timer(30, run.kill)
        self.addCleanup(late.cancel)
        late.start()
        return run, self.until(run, b"Press Enter")

    def close(self, run):
        run.kill()
        run.communicate()

    def until(self, run, words):
        """What it says up to these words, or all of it if it ends before."""
        said = b""
        while words not in said:
            more = run.stdout.read(1)
            if not more:
                break
            said += more
        return said

    def enter(self, run):
        run.stdin.write(b"\n")
        run.stdin.flush()
        return self.until(run, b"localhost:%d\n" % self.port)

    def test_the_whole_start(self):
        """With a note of another network's address, at a number of its own."""
        self.note("http://203.0.113.9:%d" % self.port)
        run, _ = self.window()
        with socket.socket() as probe:
            self.assertNotEqual(probe.connect_ex(("127.0.0.1", self.port)), 0, "it listens before Enter")
        said = self.enter(run)
        self.assertIn(b"http://localhost:%d" % self.port, said)
        if serve.own_addresses():
            self.assertIn(b"LAST TIME IT WAS http://203.0.113.9:%d" % self.port, said)
            self.assertIn(b"its old address 203.0.113.9 ", said)
            self.assertNotIn(b"--port", said, "the number is the same")

    def test_started_twice_the_class_keeps_its_address(self):
        address = "http://%s:%d" % ((serve.own_addresses() or ["localhost"])[0], self.port)
        self.note(address)
        first, _ = self.window()
        self.assertIn(b"localhost:%d" % self.port, self.enter(first))
        second, _ = self.window()
        said = self.enter(second) + second.stdout.read()
        self.assertIn(b"already running", said)
        self.assertIn(address.encode(), said)
        self.assertNotEqual(second.wait(10), 0)
        self.assertEqual(self.note(), address)
        self.close(first)
        third, _ = self.window()
        said = self.enter(third)
        self.assertIn(address.encode(), said)
        self.assertNotIn(b"LAST TIME", said)
        self.assertEqual(self.note(), address)

    def test_another_number_says_how_to_come_back(self):
        addresses = serve.own_addresses()
        if not addresses:
            self.skipTest("this computer is on no network")
        self.note("http://%s:%d" % (addresses[0], 1 + self.port % 65535))
        run, _ = self.window("--port", str(self.port))
        said = self.enter(run)
        self.assertIn(b"python3 serve.py --port %d" % (1 + self.port % 65535), said)
        self.assertNotIn(b"its old address", said, "only the number differs")


class Names(unittest.TestCase):
    def test_names_some_computer_could_not_unpack(self):
        fine = ["matpilot-school/site/learn/moves-1.html", "matpilot-school/site/_next/static/a.[b].js"]
        self.assertEqual(make_copy.name_trouble(fine), [])
        for bad in ("a/b:c.js", "a/what?.txt", "a/con.txt", "a/nul", "a/end.", "a/" + "x" * 200):
            with self.subTest(bad):
                self.assertEqual(len(make_copy.name_trouble([bad])), 1)
        self.assertEqual(len(make_copy.name_trouble(["a/B.js", "a/b.js"])), 1)


if __name__ == "__main__":
    unittest.main()
