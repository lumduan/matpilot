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
import zipfile
from unittest import mock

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

    def test_a_connection_without_a_request_is_closed(self):
        self.assertLessEqual(serve.Handler.timeout, 5)
        with mock.patch.object(self.server.RequestHandlerClass, "timeout", 0.3):
            line = socket.create_connection(("127.0.0.1", self.port), timeout=10)
            self.assertEqual(line.recv(10), b"", "nothing was asked")
            line.close()
            line = socket.create_connection(("127.0.0.1", self.port), timeout=10)
            line.sendall(b"GET /404.html HTTP/1.1\r\nHost: x\r\n\r\n")
            threading.Event().wait(0.1)
            line.sendall(b"GET /404.html HTTP/1.1\r\nHost: x\r\n\r\n")
            said = b""
            while True:
                some = line.recv(65536)
                if not some:
                    break
                said += some
            line.close()
            self.assertEqual(said.count(b"HTTP/1.1 200"), 2, "asked again in time, it stays open")

    def test_a_slow_device_gets_a_large_file_whole(self):
        """It stops taking it for longer than an idle connection is kept, more than once."""
        size = 24 * 1024 * 1024  # more than what waits in the system on its way
        full = os.path.join(self.home.name, "large.webp")
        with open(full, "wb") as file:
            file.truncate(size)
        with mock.patch.dict(self.site.files, {"/large.webp": full}), mock.patch.object(self.server.RequestHandlerClass, "timeout", 0.3):
            line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
            line.request("GET", "/large.webp")
            answer = line.getresponse()
            got = 0
            for _ in range(3):
                threading.Event().wait(0.8)
                got += len(answer.read(1024 * 1024))
            got += len(answer.read())
            line.close()
        self.assertEqual(got, size)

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
        for endless in ("bytes=%s-", "bytes=0-%s", "bytes=-%s"):
            self.assertEqual(self.ask("/lessons/u01.en.mp4", Range=endless % ("9" * 6000))[::2], (200, clip), "no number at all")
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


@unittest.skipUnless(os.name == "posix", "only there a program can be given few open files")
class Crowd(unittest.TestCase):
    """More connections than the computer has open files for."""

    FILES = 64

    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.content = b"x" * 300_000
        for name, content in {"site/404.html": b"no", "site/big.png": self.content, "site/offline-files.json": json.dumps(
                {"built": "2026-12-31", "headers": [], "files": [["/big.png", "0", len(self.content)]]}).encode()}.items():
            full = os.path.join(home.name, name)
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "wb") as file:
                file.write(content)
        shutil.copy(serve.__file__, home.name)
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            self.port = probe.getsockname()[1]
        self.start = [sys.executable, "-u", os.path.join(home.name, "serve.py"), "--only-here", "--port", str(self.port)]

    def serving(self, soft, hard):
        import resource
        run = subprocess.Popen(self.start, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               preexec_fn=lambda: resource.setrlimit(resource.RLIMIT_NOFILE, (soft, hard)))
        self.addCleanup(run.stdout.close)
        self.addCleanup(run.wait)
        self.addCleanup(run.kill)
        said = b""
        while b"localhost:%d\n" % self.port not in said:
            said += os.read(run.stdout.fileno(), 4096)
        return run

    def crowd(self, many):
        """What each of `many` is answered, none of them letting go of its connection: (status, whole body or not)."""
        lines, answers = [], []
        for _ in range(many):
            line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=1)
            lines.append(line)
            try:
                line.request("GET", "/big.png")
                answer = line.getresponse()
            except (OSError, http.client.HTTPException) as error:
                answers.append((None, type(error).__name__, False))
                continue
            try:
                whole = answer.read() == self.content
            except (OSError, http.client.HTTPException):
                whole = False
            answers.append((answer.status, answer.getheader("Connection"), whole))
        return lines, answers

    def test_every_200_has_its_whole_body(self):
        run = self.serving(self.FILES, self.FILES)
        lines, answers = self.crowd(self.FILES + 10)
        self.assertEqual({whole for status, _, whole in answers if status == 200}, {True}, answers)
        self.assertGreater(len([each for each in answers if each[0] == 200]), self.FILES // 2)
        refused = [each for each in answers if each[0] not in (200, None)]
        self.assertTrue(refused, "the limit was reached: %r" % answers)
        self.assertEqual({each[:2] for each in refused}, {(503, "close")})
        # They only stay connected: the next device has its turn as soon as they have been idle for a while.
        threading.Event().wait(serve.Handler.timeout + 1)
        others, answers = self.crowd(3)
        self.assertEqual(answers, [(200, None, True)] * 3)
        for line in lines + others:
            line.close()
        run.kill()
        self.assertNotIn(b"Traceback", run.stdout.read())

    def test_it_takes_more_where_it_may(self):
        self.serving(self.FILES, 1024)
        lines, answers = self.crowd(self.FILES + 10)
        self.assertEqual(answers, [(200, None, True)] * len(answers))
        for line in lines:
            line.close()


class Screen(unittest.TestCase):
    """When this computer's browser is opened: only where somebody sits at its own screen."""

    def asked(self, platform="linux", system="posix", reads=True, prints=True, **around):
        with mock.patch.object(serve.sys, "stdin", mock.Mock(isatty=lambda: reads)), \
                mock.patch.object(serve.sys, "stdout", mock.Mock(isatty=lambda: prints)), \
                mock.patch.object(serve.sys, "platform", platform), mock.patch.object(serve.os, "name", system), \
                mock.patch.object(serve.os, "environ", around):
            return serve.has_screen()

    def test_a_window_on_a_screen(self):
        self.assertTrue(self.asked("win32", "nt"))
        self.assertTrue(self.asked("darwin"))
        self.assertTrue(self.asked(DISPLAY=":0"))
        self.assertTrue(self.asked(WAYLAND_DISPLAY="wayland-0"))

    def test_no_screen_here(self):
        self.assertFalse(self.asked())
        self.assertFalse(self.asked(DISPLAY=""))
        for platform, system in (("win32", "nt"), ("darwin", "posix"), ("linux", "posix")):
            self.assertFalse(self.asked(platform, system, DISPLAY=":0", SSH_CONNECTION="a b c d"))
            self.assertFalse(self.asked(platform, system, DISPLAY=":0", prints=False))
            self.assertFalse(self.asked(platform, system, DISPLAY=":0", reads=False))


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
            said += more if more != b"\r" else b""  # Windows ends its lines with two letters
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
            address = b"http://%s:%d" % (serve.own_addresses()[0].encode(), self.port)
            self.assertIn(b"\n    %s/room\n" % address, said, "the page for the big screen")
            self.assertLess(said.index(b"    %s/room\n" % address), said.index(b"    %s\n" % address), "and it comes first")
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


    @unittest.skipUnless(os.name == "posix", "it needs a window of its own (pty)")
    def test_it_opens_the_page_for_the_big_screen(self):
        """In a window on a screen: this computer's browser here is a program that writes down what it is given."""
        import pty
        asked = os.path.join(self.folder, "asked.txt")
        browser = os.path.join(self.folder, "browser")
        with open(browser, "w") as file:
            file.write('#!/bin/sh\necho "$1" >> "%s"\n' % asked)
        os.chmod(browser, 0o755)
        around = {name: value for name, value in os.environ.items() if name != "SSH_CONNECTION"}
        around.update(DISPLAY=":0", BROWSER=browser + " %s", PYTHONIOENCODING="utf-8")

        def opened(*options):
            open(asked, "w").close()
            ours, its = pty.openpty()
            run = subprocess.Popen([sys.executable, "-u", os.path.join(self.folder, "serve.py"), "--yes", "--port", str(self.port), *options],
                                   stdin=its, stdout=its, stderr=its, env=around, close_fds=True)
            os.close(its)
            try:
                said = b""
                while b"localhost:%d\r\n" % self.port not in said:
                    said += os.read(ours, 4096)
                for _ in range(40):  # a thread of its own opens it
                    with open(asked) as file:
                        found = file.read()
                    if found.endswith("\n"):
                        return found
                    threading.Event().wait(0.05)
                return None
            finally:
                run.kill()
                run.wait()
                os.close(ours)

        if serve.own_addresses():
            self.assertEqual(opened(), "http://%s:%d/room\n" % (serve.own_addresses()[0], self.port))
        self.assertEqual(opened("--only-here"), "http://localhost:%d/\n" % self.port)
        self.assertIsNone(opened("--no-browser"))

    @unittest.skipUnless(os.name == "posix", "try_windows.py asks the real one")
    def test_the_copy_for_windows_names_its_own_start(self):
        """Nobody there has a python3 to type: what it says to do again is its own file."""
        os.mkdir(os.path.join(self.folder, "python"))
        own = os.path.join(self.folder, "python", "python")
        os.symlink(sys.executable, own)
        asking = "import sys; sys.path.insert(0, sys.argv[1]); import serve; print(serve.AGAIN)"
        for python, start in ((own, ".\\Start-MatPilot.bat"), (sys.executable, "python3 serve.py")):
            said = subprocess.run([python, "-B", "-c", asking, self.folder], capture_output=True, text=True)
            self.assertEqual(said.stdout.strip(), start, said.stderr)


class Copies(unittest.TestCase):
    """The two zips of make_copy.py, made of a small site and of a stand-in for Python's package."""

    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.folder = home.name
        self.out = os.path.join(self.folder, "out")
        listed = {"built": "2026-12-31T00:00:00.000Z", "headers": [], "files": [["/index.html", "0", 2]]}
        for name, content in {"index.html": "hi", "offline-files.json": json.dumps(listed), **dict.fromkeys(make_copy.LICENCES, "words")}.items():
            full = os.path.join(self.out, *name.split("/"))
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "w") as file:
                file.write(content)
        self.zip = os.path.join(self.folder, "copy.zip")
        self.kept = os.path.join(self.folder, "python.zip")

    def package(self, without=()):
        """A stand-in for python.org's file: its names, and a library with what serve.py imports."""
        with open(serve.__file__, encoding="utf-8") as file:
            needed = [line.split()[1] for line in file if line.startswith("import ")]
        library = os.path.join(self.folder, "library.zip")
        with zipfile.ZipFile(library, "w") as archive:
            for name in needed:
                if name not in without:
                    archive.writestr(name.replace(".", "/") + (".pyc" if name != "json" else "/__init__.pyc"), b"code")
        with zipfile.ZipFile(self.kept, "w") as archive:
            archive.write(library, "python399.zip")
            for name in ("python.exe", "python399.dll", "python399._pth", "LICENSE.txt"):
                archive.writestr(name, b"bytes of " + name.encode())
        with open(self.kept, "rb") as file:
            content = file.read()
        return mock.patch.object(make_copy, "PYTHON_SHA256", make_copy.hashlib.sha256(content).hexdigest())

    def make(self, *options):
        with mock.patch.object(sys, "argv", ["make_copy.py", self.out, self.zip, *options]), \
                mock.patch.object(make_copy, "print", create=True):
            make_copy.main()
        with zipfile.ZipFile(self.zip) as archive:
            return {name.split("/", 1)[1]: archive.read(name) for name in archive.namelist()}

    def test_the_one_for_any_computer(self):
        files = self.make()
        self.assertNotIn("Start-MatPilot.bat", files)
        self.assertFalse([name for name in files if name.startswith("python/")])
        said = files["README.txt"].decode("utf-8-sig")
        self.assertEqual(said.count("python3 serve.py"), 3, "once in each language")
        self.assertNotIn("Start-MatPilot", said)

    def test_the_one_for_windows(self):
        with self.package(), mock.patch.object(make_copy.urllib.request, "urlopen", side_effect=AssertionError("asked python.org")):
            files = self.make("--windows", self.kept)
        self.assertEqual(files["python/python.exe"], b"bytes of python.exe")
        self.assertEqual(files["python/LICENSE.txt"], b"bytes of LICENSE.txt", "its licence goes along")
        self.assertIn("python/python399._pth", files)
        with open(serve.__file__, "rb") as file:
            self.assertEqual(files["serve.py"], file.read())
        said = files["README.txt"].decode("utf-8-sig")
        self.assertEqual(said.count("Start-MatPilot"), 3, "once in each language")
        self.assertEqual(said.count("Python %s" % make_copy.PYTHON), 3)
        self.assertNotIn("python3", said)
        for words in (said, files["Start-MatPilot.bat"].decode("ascii")):
            self.assertEqual(words.count("\n"), words.count("\r\n"), "every line ends as on Windows")

    def test_no_line_of_the_readme_keeps_its_mark(self):
        for windows in (True, False):
            said = make_copy.readme(windows)
            self.assertNotIn("|", said)
            self.assertNotIn("{", said)
            for title in ("MATPILOT FOR A ROOM", "MATPILOT สำหรับห้อง", "MATPILOT PARA UN SALÓN"):
                self.assertIn(title, said)

    def test_another_file_than_python_s_is_never_put_in(self):
        with open(self.kept, "wb") as file:
            file.write(b"cut short")
        answer = mock.MagicMock()
        answer.__enter__.return_value.read.return_value = b"something else"
        with mock.patch.object(make_copy.urllib.request, "urlopen", return_value=answer) as asked, self.assertRaises(SystemExit) as stop:
            self.make("--windows", self.kept)
        asked.assert_called_once()
        self.assertIn("is not the file it should be", str(stop.exception.code))
        self.assertIn(make_copy.PYTHON_SHA256, str(stop.exception.code))
        self.assertFalse(os.path.exists(self.zip))

    def test_python_org_not_there(self):
        with mock.patch.object(make_copy.urllib.request, "urlopen", side_effect=OSError("no answer")) as asked, \
                mock.patch.object(make_copy.time, "sleep"), self.assertRaises(SystemExit) as stop:
            self.make("--windows")
        self.assertEqual(asked.call_count, 3)
        self.assertIn("could not be got from https://www.python.org/", str(stop.exception.code))

    def test_what_is_got_is_kept_for_the_next_time(self):
        with self.package():
            with open(self.kept, "rb") as file:
                content = file.read()
            os.remove(self.kept)
            answer = mock.MagicMock()
            answer.__enter__.return_value.read.return_value = content
            with mock.patch.object(make_copy.urllib.request, "urlopen", return_value=answer) as asked:
                self.make("--windows", self.kept)
                self.make("--windows", self.kept)
            asked.assert_called_once()

    def test_a_python_without_what_the_server_needs(self):
        with self.package(without=("webbrowser",)), self.assertRaises(SystemExit) as stop:
            self.make("--windows", self.kept)
        self.assertIn("has no webbrowser", str(stop.exception.code))

    def test_what_a_double_click_starts(self):
        """Nobody here has a Windows: the words of the file, as its command window reads them."""
        with open(os.path.join(os.path.dirname(make_copy.__file__), make_copy.START), encoding="ascii") as file:
            lines = file.read().split("\n")
        self.assertEqual(lines[0], "@echo off")
        self.assertIn('"%~dp0python\\python.exe" "%~dp0serve.py" %*', lines)
        for wanted in [line.split()[-1] for line in lines if " goto " in line]:
            self.assertIn(":" + wanted, lines)
        # Each way out but the two that were read already waits for a key.
        ends = [at for at, line in enumerate(lines) if line == "exit /b 1"]
        self.assertEqual([lines[at - 1] for at in ends], ["pause", "pause"])
        with open(serve.__file__, encoding="utf-8") as file:
            self.assertIn("sys.exit(3)", file.read(), "what the file takes for read already")
        for line in lines:
            if line.startswith("echo "):
                self.assertNotRegex(line, r"[()<>|&^%!]", "a letter that its command window takes for an order")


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
