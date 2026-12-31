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
        cls.server = serve.start(cls.site, (0,), only_here=True)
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

    def test_a_number_in_use_says_so_and_the_next_is_taken(self):
        with self.assertRaises(SystemExit) as stop:
            serve.start(self.site, (self.port,), only_here=True)
        self.assertIn("cannot be used", str(stop.exception.code))
        other = serve.start(self.site, (self.port, 0), only_here=True)
        self.assertNotEqual(other.server_address[1], self.port)
        other.server_close()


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

    def test_the_whole_start(self):
        """serve.py as a teacher starts it, with a note of the last time: an address of another
        network, at a number of its own."""
        with tempfile.TemporaryDirectory() as folder:
            shutil.copy(serve.__file__, folder)
            os.mkdir(os.path.join(folder, "site"))
            for name, content in {"404.html": "no", "offline-files.json": json.dumps({"built": "2026-12-31", "headers": [], "files": []})}.items():
                with open(os.path.join(folder, "site", name), "w") as file:
                    file.write(content)
            with socket.socket() as probe:
                probe.bind(("", 0))
                port = probe.getsockname()[1]
            with open(os.path.join(folder, "last-address.txt"), "w") as file:
                file.write("http://203.0.113.9:%d" % port)
            run = subprocess.Popen([sys.executable, "-u", os.path.join(folder, "serve.py")], stdin=subprocess.PIPE,
                                   stdout=subprocess.PIPE, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
            try:
                said = b""
                while b"Press Enter" not in said:
                    said += run.stdout.read(1)
                with socket.socket() as probe:
                    self.assertNotEqual(probe.connect_ex(("127.0.0.1", port)), 0, "it listens before Enter")
                run.stdin.write(b"\n")
                run.stdin.flush()
                while b"localhost:%d" % port not in said:
                    more = run.stdout.read(1)
                    self.assertTrue(more, said)
                    said += more
                if serve.own_addresses():
                    self.assertIn(b"LAST TIME IT WAS http://203.0.113.9:%d" % port, said)
            finally:
                run.kill()
                run.communicate()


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
