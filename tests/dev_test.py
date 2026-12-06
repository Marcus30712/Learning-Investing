"""개발 서버(tools/dev.py) 시험: --config 로 준 설정 파일을 화면에 넣는다."""
import json
import os
import sys
import threading
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import dev  # noqa: E402

PACKS = os.path.join(ROOT, "tests", "fixtures", "packs-example")


def test_config_path_is_used(tmp_path):
    cfg = tmp_path / "my.config.json"
    cfg.write_text(json.dumps({"id": "dev-check", "name": "시험 앱"}, ensure_ascii=False), encoding="utf-8")
    httpd = dev.make_server(0, PACKS, config_path=str(cfg))
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        base = "http://127.0.0.1:%d" % httpd.server_address[1]
        html = urllib.request.urlopen(base + "/").read().decode("utf-8")
        assert '"id": "dev-check"' in html and "시험 앱" in html
        assert json.loads(urllib.request.urlopen(base + "/packs/index.json").read()) == ["example-co"]
    finally:
        httpd.shutdown()
        httpd.server_close()
