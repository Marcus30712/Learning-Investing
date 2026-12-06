#!/usr/bin/env python3
"""개발용 미리보기 서버(빌드 없이). src/를 그대로(ES 모듈로) 열고, 회사 자료 폴더를 /packs/ 아래에 연다.

    python3 tools/dev.py                          # http://127.0.0.1:8765/
    python3 tools/dev.py --port 9000
    python3 tools/dev.py --packs-dir tests/fixtures/packs-two
    python3 tools/dev.py --config tests/fixtures/app.config.json   # 다른 설정 파일로(시험용)

- /                  src/index.html (app.config.json 내용을 window.APP_CONFIG로 넣어 줌)
- /packs/index.json  회사 폴더 이름 목록(pack.json이 있는 폴더만)
- /packs/<회사>/...   회사 자료 폴더의 파일
- 그 밖             src/ 안 파일
"""
import argparse
import functools
import http.server
import json
import os
import socketserver
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
DEFAULT_PACKS = os.path.join(ROOT, "data", "packs")
DEFAULT_CONFIG = os.path.join(ROOT, "app.config.json")
CONFIG_MARK = "<!-- APP:CONFIG -->"


def pack_slugs(packs_dir):
    if not os.path.isdir(packs_dir):
        return []
    return sorted(d for d in os.listdir(packs_dir)
                  if os.path.isfile(os.path.join(packs_dir, d, "pack.json")))


def config_script(config_path=DEFAULT_CONFIG):
    try:
        with open(config_path, encoding="utf-8") as f:
            cfg = json.load(f)
    except (OSError, ValueError):
        cfg = {}
    # </script> 가 글 안에 있어도 태그가 닫히지 않게 < 를 < 로
    text = json.dumps(cfg, ensure_ascii=False).replace("<", "\\u003c")
    return "<script>window.APP_CONFIG = %s;</script>" % text


class Handler(http.server.SimpleHTTPRequestHandler):
    packs_dir = DEFAULT_PACKS
    config_path = DEFAULT_CONFIG
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css",
    }

    def __init__(self, *a, packs_dir=DEFAULT_PACKS, config_path=DEFAULT_CONFIG, **kw):
        self.packs_dir = packs_dir
        self.config_path = config_path
        super().__init__(*a, directory=SRC, **kw)

    def _send(self, body, ctype):
        data = body.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path in ("/", "/index.html"):
            with open(os.path.join(SRC, "index.html"), encoding="utf-8") as f:
                html = f.read()
            return self._send(html.replace(CONFIG_MARK, config_script(self.config_path)), "text/html; charset=utf-8")
        if path == "/packs/index.json":
            return self._send(json.dumps(pack_slugs(self.packs_dir)), "application/json")
        return super().do_GET()

    def translate_path(self, path):
        p = urllib.parse.urlsplit(path).path
        if p.startswith("/art/"):
            self.directory = os.path.join(ROOT, "art")
            return super().translate_path(p[len("/art"):])
        if p.startswith("/packs/"):
            self.directory = self.packs_dir
            return super().translate_path(p[len("/packs"):])
        self.directory = SRC
        return super().translate_path(p)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def make_server(port=8765, packs_dir=DEFAULT_PACKS, host="127.0.0.1", config_path=DEFAULT_CONFIG):
    return Server((host, port), functools.partial(Handler, packs_dir=os.path.abspath(packs_dir),
                                                  config_path=os.path.abspath(config_path)))


def main():
    ap = argparse.ArgumentParser(description="개발용 미리보기 서버")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--packs-dir", default=DEFAULT_PACKS, help="회사 자료 폴더(기본 data/packs)")
    ap.add_argument("--config", default=DEFAULT_CONFIG, help="설정 파일(기본 app.config.json)")
    a = ap.parse_args()
    httpd = make_server(a.port, a.packs_dir, config_path=a.config)
    print("http://127.0.0.1:%d/" % httpd.server_address[1], flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    sys.exit(main())
