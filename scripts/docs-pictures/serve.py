"""Serves the built site (out/) the way a static host does: /blocks answers with blocks.html.
With --pages, also as Cloudflare Pages does (docs/adr/0032-cloudflare-pages.md): a request for a
page's own .html file is redirected (308) to its address without it, /learn.html to /learn (seen on
matpilot.pages.dev, 2026-12-15; /index.html is answered as it is).

Usage: python3 scripts/docs-pictures/serve.py out 3399 [--pages]
"""
import http.server, os, sys
from functools import partial

class Handler(http.server.SimpleHTTPRequestHandler):
    pages = False

    def send_head(self):
        path, _, query = self.path.partition("?")
        if self.pages and path.endswith(".html") and path != "/index.html":
            self.send_response(308)
            self.send_header("Location", path[: -len(".html")] + (f"?{query}" if query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        return super().send_head()

    def translate_path(self, path):
        full = super().translate_path(path).rstrip("/")
        if os.path.isfile(full + ".html"):
            return full + ".html"
        return super().translate_path(path)
    def log_message(self, *args):
        pass

root, port = sys.argv[1], int(sys.argv[2])
Handler.pages = "--pages" in sys.argv[3:]
http.server.ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=root)).serve_forever()
