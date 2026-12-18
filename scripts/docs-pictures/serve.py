"""Serves the built site (out/) the way a static host does: /blocks answers with blocks.html.
With --pages, also as Cloudflare Pages does (docs/adr/0032-cloudflare-pages.md): a request for a
page's own .html file is redirected (308) to its address without it, /learn.html to /learn (seen on
matpilot.pages.dev, 2026-12-15; /index.html is answered as it is).

Like a static host it also answers a range request (`Range: bytes=…`, one range) with 206 and that
part of the file, which a browser's video player asks for to seek, and gives the lesson clips'
files their types (docs/adr/0030-lesson-videos.md): .vtt captions are dropped by a browser when
sent as anything but text/vtt.

With --no-ranges it answers a range request with the whole file, as Cloudflare Pages' own
*.pages.dev addresses do (seen 2026-12-18, ADR 0030), to check the lesson clips' player there.

Usage: python3 scripts/docs-pictures/serve.py out 3399 [--pages] [--no-ranges]
"""
import http.server, os, re, sys
from functools import partial

RANGE = re.compile(r"^bytes=(\d*)-(\d*)$")


class Handler(http.server.SimpleHTTPRequestHandler):
    pages = False
    ranges = True
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".vtt": "text/vtt",
        ".m4a": "audio/mp4",
        ".mp4": "video/mp4",
        ".webmanifest": "application/manifest+json",
    }

    def send_head(self):
        self.remaining = None
        path, _, query = self.path.partition("?")
        if self.pages and path.endswith(".html") and path != "/index.html":
            self.send_response(308)
            self.send_header("Location", path[: -len(".html")] + (f"?{query}" if query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        wanted = self.ranges and RANGE.match(self.headers.get("Range", "").strip())
        full = self.translate_path(self.path)
        if wanted and os.path.isfile(full):
            return self.send_range(full, wanted)
        return super().send_head()

    def send_range(self, full, wanted):
        size = os.path.getsize(full)
        first, last = wanted.groups()
        if first == "":
            start, end = max(0, size - int(last or 0)), size - 1
        else:
            start, end = int(first), min(size - 1, int(last) if last else size - 1)
        if start >= size or start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        handle = open(full, "rb")
        handle.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(full))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self.remaining = end - start + 1
        return handle

    def copyfile(self, source, outputfile):
        remaining = getattr(self, "remaining", None)
        if remaining is None:
            return super().copyfile(source, outputfile)
        self.remaining = None
        while remaining > 0:
            chunk = source.read(min(64 * 1024, remaining))
            if not chunk:
                break
            outputfile.write(chunk)
            remaining -= len(chunk)

    def end_headers(self):
        if self.ranges:
            self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def translate_path(self, path):
        full = super().translate_path(path).rstrip("/")
        if os.path.isfile(full + ".html"):
            return full + ".html"
        return super().translate_path(path)

    def log_message(self, *args):
        pass


root, port = sys.argv[1], int(sys.argv[2])
Handler.pages = "--pages" in sys.argv[3:]
Handler.ranges = "--no-ranges" not in sys.argv[3:]
http.server.ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=root)).serve_forever()
