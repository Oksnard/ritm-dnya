"""Run with python server.py. Only public/ and /api/news are served."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from urllib.parse import urlsplit

from news import NewsFeed, ROOT


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, feed, **kwargs):
        self.feed = feed
        super().__init__(*args, directory=str(ROOT / "public"), **kwargs)

    def list_directory(self, path):
        self.send_error(404)
        return None

    def do_GET(self):
        if urlsplit(self.path).path != "/api/news":
            return super().do_GET()
        body = json.dumps(self.feed.load(), ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ритм дня")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--offline", action="store_true", help="use the bundled RSS snapshot")
    args = parser.parse_args()
    handler = partial(Handler, feed=NewsFeed(offline=args.offline))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Ритм дня — http://127.0.0.1:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
