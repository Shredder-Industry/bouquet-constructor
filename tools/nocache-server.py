"""Static server for local checks that forbids caching, so a browser always loads the latest scripts.

python3 -m http.server sends no Cache-Control, and browsers then keep the scripts and reuse them without asking: the
Browser pane showed a stale page after a change. Run: python3 tools/nocache-server.py [port] (default 8001).
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8001
    ThreadingHTTPServer(("127.0.0.1", port), NoCacheHandler).serve_forever()
