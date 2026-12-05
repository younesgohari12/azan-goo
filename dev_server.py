"""Minimal static server for the standalone wallet preview.

Serves the repo root and maps "/" to the single-file deliverable so the
Base44 preview opens the wallet directly (no build step, no framework).
"""
import io
import os
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))

# Source files bundled by /download.zip (no .git, no preview metadata).
ZIP_NAME = "GodUpload-Wallet.zip"
ZIP_FILES = (
    "GodUpload-Wallet.html",
    "dev_server.py",
    "docker-compose.base44.yml",
    "README.md",
    "AGENTS.md",
)


def build_zip():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in ZIP_FILES:
            path = os.path.join(ROOT, name)
            if os.path.isfile(path):
                zf.write(path, arcname=name)
    return buf.getvalue()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_zip(self, body=True):
        data = build_zip()
        self.send_response(200)
        self.send_header("Content-Type", "application/zip")
        self.send_header("Content-Disposition", 'attachment; filename="%s"' % ZIP_NAME)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if body:
            self.wfile.write(data)

    def do_GET(self):
        parts = urlsplit(self.path)
        if parts.path == "/download.zip":
            return self.send_zip()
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
        if urlsplit(self.path).path == "/download.zip":
            return self.send_zip(body=False)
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
