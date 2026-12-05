"""Minimal static server for the standalone wallet preview.

Serves the repo root and maps "/" to the single-file deliverable so the
Base44 preview opens the wallet directly (no build step, no framework).
"""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        parts = urlsplit(self.path)
        if parts.path == "/download":
            target = os.path.join(ROOT, "GodUpload-Wallet.html")
            with open(target, "rb") as fh:
                data = fh.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="GodUpload-Wallet.html"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if parts.path in ("/", "/index.html"):
            self.path = "/GodUpload-Wallet.html" + (("?" + parts.query) if parts.query else "")
        return super().do_GET()

    def do_HEAD(self):
        if urlsplit(self.path).path == "/download":
            target = os.path.join(ROOT, "GodUpload-Wallet.html")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="GodUpload-Wallet.html"')
            self.send_header("Content-Length", str(os.path.getsize(target)))
            self.end_headers()
            return
        return super().do_HEAD()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 3000), Handler).serve_forever()
