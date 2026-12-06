#!/usr/bin/env python3
"""Tiny dev server for the standalone GodUpload prototype.

Serves the bind-mounted repo root on port 3000, maps "/" (and any missing path)
to the conversation prototype so the preview always opens the deliverable.
Appending ?download=1 to the prototype URL sends it as a file attachment.
No build step: edits to the HTML are served on the next request.
"""
import http.server
import os
from urllib.parse import parse_qs, urlparse

ROOT = os.environ.get("BASE44_SERVE_ROOT", "/srv")
ENTRY = "GodUpload-Ticket-Conversation.html"
PORT = int(os.environ.get("PORT", "3000"))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _resolve(self):
        target = self.translate_path(self.path)
        if not os.path.isfile(target):
            self.path = "/" + ENTRY

    def do_GET(self):
        self._download = parse_qs(urlparse(self.path).query).get("download") == ["1"]
        self._resolve()
        super().do_GET()

    def do_HEAD(self):
        self._download = parse_qs(urlparse(self.path).query).get("download") == ["1"]
        self._resolve()
        super().do_HEAD()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        if getattr(self, "_download", False) and self.path.split("?")[0].endswith(".html"):
            self.send_header(
                "Content-Disposition",
                'attachment; filename="GodUpload-Ticket-Conversation.html"',
            )
        super().end_headers()


if __name__ == "__main__":
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as httpd:
        httpd.serve_forever()
