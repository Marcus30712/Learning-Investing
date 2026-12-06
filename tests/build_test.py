"""빌드 시험: python3 build.py 결과물(dist/)이 한 장짜리이고, 장 파일 이름이 내용 지문이며,
예시 회사를 규칙대로 빼고, 점검기 오류가 있으면 멈추고, 오프라인에서도 레슨이 열리는지 본다.

실행: python3 -m pytest tests/build_test.py -q
"""
import contextlib
import functools
import hashlib
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import threading

import pytest
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BUILD = os.path.join(ROOT, "build.py")
# 시험은 사용자가 고치는 data/packs·app.config.json 대신 고정된 시험용 사본을 쓴다
EXAMPLE = os.path.join(ROOT, "tests", "fixtures", "packs-example")
TWO = os.path.join(ROOT, "tests", "fixtures", "packs-two")
CONFIG = os.path.join(ROOT, "tests", "fixtures", "app.config.json")
with open(CONFIG, encoding="utf-8") as _f:
    SAVE_KEY = json.load(_f)["id"] + ".save"


def run_build(out, packs_dir=EXAMPLE, config=CONFIG):
    cmd = [sys.executable, BUILD, "--out", str(out), "--packs-dir", str(packs_dir), "--config", str(config)]
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)


def built(out, **kw):
    r = run_build(out, **kw)
    assert r.returncode == 0, r.stdout + r.stderr
    return out


def html_of(out):
    with open(os.path.join(out, "index.html"), encoding="utf-8") as f:
        return f.read()


def window_value(html, name):
    m = re.search(r"window\.%s = (.*?);\n" % name, html)
    assert m, name + " not found"
    return json.loads(m.group(1))


def pack_ids(out):
    return [p["id"] for p in window_value(html_of(out), "APP_PACK_INDEX")]


def mixed_packs(tmp_path):
    """예시 회사 + 실제 회사 하나"""
    d = tmp_path / "packs-mixed"
    shutil.copytree(os.path.join(EXAMPLE, "example-co"), d / "example-co")
    shutil.copytree(os.path.join(TWO, "alpha-co"), d / "alpha-co")
    return d


def config_with(tmp_path, **changes):
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    cfg.update(changes)
    p = tmp_path / "app.config.json"
    p.write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
    return p


@pytest.fixture(scope="module")
def dist(tmp_path_factory):
    return built(tmp_path_factory.mktemp("dist"))


# ---------------------------------------------------------------- 결과물 모양

def test_single_file_without_external_scripts(dist):
    html = html_of(dist)
    assert not re.search(r"<script\b[^>]*\ssrc\s*=", html, re.I)
    assert not re.search(r"<link\b[^>]*rel\s*=\s*[\"']?stylesheet", html, re.I)
    assert "<style>" in html
    assert "APP:" not in html  # 표시가 모두 채워졌다
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    assert window_value(html, "APP_CONFIG") == cfg
    with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as f:
        assert window_value(html, "APP_VERSION") == json.load(f)["version"]
    with open(os.path.join(ROOT, "src", "i18n", "en.json"), encoding="utf-8") as f:
        assert window_value(html, "APP_I18N_EN") == json.load(f)
    index = window_value(html, "APP_PACK_INDEX")
    assert [p["id"] for p in index] == ["example-co"]
    # 레슨 목록에는 stub만(카드·문제 본문 없음)
    lesson = index[0]["chapters"][0]["lessons"][0]
    assert "items" not in lesson and "cards" not in lesson and lesson["itemCount"] > 0
    assert "<title>%s</title>" % cfg["name"] in html
    assert 'rel="manifest"' in html


def test_chapter_files_are_named_by_content_hash(dist):
    files = window_value(html_of(dist), "APP_CHAPTER_FILES")
    with open(os.path.join(EXAMPLE, "example-co", "pack.json"), encoding="utf-8") as f:
        pack = json.load(f)
    assert sorted(files["example-co"]) == sorted(c["file"] for c in pack["chapters"])
    for src_name, name in files["example-co"].items():
        n = src_name[:-len(".json")]
        m = re.fullmatch(r"packs/example-co/%s-([0-9a-f]{8})\.json" % n, name)
        assert m, name
        with open(os.path.join(dist, name), "rb") as f:
            body = f.read()
        assert hashlib.sha256(body).hexdigest()[:8] == m.group(1)
        with open(os.path.join(EXAMPLE, "example-co", src_name), encoding="utf-8") as f:
            assert json.loads(body) == json.load(f)


def test_same_content_same_name(tmp_path, dist):
    again = built(tmp_path / "again")
    first = window_value(html_of(dist), "APP_CHAPTER_FILES")
    assert window_value(html_of(again), "APP_CHAPTER_FILES") == first
    # 2장만 바꾸면 2장 이름만 바뀐다
    packs = tmp_path / "packs"
    shutil.copytree(os.path.join(EXAMPLE, "example-co"), packs / "example-co")
    ch2 = packs / "example-co" / "ch2.json"
    data = json.loads(ch2.read_text(encoding="utf-8"))
    data["lessons"][0]["title"] += " (고침)"
    ch2.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    changed = window_value(html_of(built(tmp_path / "changed", packs_dir=packs)), "APP_CHAPTER_FILES")
    assert changed["example-co"]["ch2.json"] != first["example-co"]["ch2.json"]
    for k in ("ch1.json", "ch3.json", "ch4.json", "ch5.json"):
        assert changed["example-co"][k] == first["example-co"][k]


def test_manifest_icons_and_sw(dist):
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    with open(os.path.join(dist, "manifest.webmanifest"), encoding="utf-8") as f:
        man = json.load(f)
    assert man["name"] == cfg["name"]
    assert man["theme_color"].lower() == cfg["color"].lower()
    for icon in man["icons"]:
        w, h = (int(x) for x in icon["sizes"].split("x"))
        with Image.open(os.path.join(dist, icon["src"])) as im:
            assert im.size == (w, h)
            # 가운데는 글자, 모서리 안쪽은 강조색
            px = im.convert("RGB").getpixel((w // 10, h // 2))
            assert "#%02x%02x%02x" % px == cfg["color"].lower()
    assert any(i.get("purpose") == "maskable" for i in man["icons"])
    assert {"192x192", "512x512"} <= {i["sizes"] for i in man["icons"]}
    with open(os.path.join(dist, "sw.js"), encoding="utf-8") as f:
        sw = f.read()
    assert "__APP_" not in sw
    files = window_value(html_of(dist), "APP_CHAPTER_FILES")
    for name in files["example-co"].values():
        assert json.dumps(name) in sw
    for name in ["index.html", "manifest.webmanifest"] + [i["src"] for i in man["icons"]]:
        assert json.dumps(name) in sw


def test_sw_cache_name_changes_with_content(tmp_path, dist):
    def cache_name(out):
        with open(os.path.join(out, "sw.js"), encoding="utf-8") as f:
            return re.search(r'const HASH = "([0-9a-f]+)"', f.read()).group(1)
    packs = tmp_path / "packs"
    shutil.copytree(os.path.join(EXAMPLE, "example-co"), packs / "example-co")
    ch5 = packs / "example-co" / "ch5.json"
    data = json.loads(ch5.read_text(encoding="utf-8"))
    data["lessons"][0]["goal"] += "!"
    ch5.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    assert cache_name(built(tmp_path / "a", packs_dir=packs)) != cache_name(dist)


# ---------------------------------------------------------------- 예시 회사 빼기

def test_example_only_is_kept(dist):
    assert pack_ids(dist) == ["example-co"]


def test_example_dropped_when_real_pack_exists(tmp_path):
    out = built(tmp_path / "out", packs_dir=mixed_packs(tmp_path))
    assert pack_ids(out) == ["alpha-co"]
    assert not os.path.exists(os.path.join(out, "packs", "example-co"))
    files = window_value(html_of(out), "APP_CHAPTER_FILES")
    assert list(files) == ["alpha-co"]
    with open(os.path.join(out, "sw.js"), encoding="utf-8") as f:
        assert "example-co" not in f.read()


def test_keep_example_keeps_it(tmp_path):
    out = built(tmp_path / "out", packs_dir=mixed_packs(tmp_path), config=config_with(tmp_path, keepExample=True))
    assert sorted(pack_ids(out)) == ["alpha-co", "example-co"]
    assert os.path.isdir(os.path.join(out, "packs", "example-co"))


# ---------------------------------------------------------------- 점검기

def test_pack_with_checker_errors_stops_build(tmp_path):
    packs = tmp_path / "packs"
    shutil.copytree(os.path.join(TWO, "alpha-co"), packs / "alpha-co")
    ch1 = packs / "alpha-co" / "ch1.json"
    data = json.loads(ch1.read_text(encoding="utf-8"))
    del data["lessons"][0]["items"][0]["src"]
    ch1.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    out = tmp_path / "out"
    r = run_build(out, packs_dir=packs)
    assert r.returncode == 1, r.stdout + r.stderr
    text = r.stdout + r.stderr
    assert "alpha-co" in text and "src(출처)가 없어요" in text
    assert not os.path.exists(out / "index.html")


# ---------------------------------------------------------------- 브라우저: 오프라인

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@contextlib.contextmanager
def static_server(directory):
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(directory)))
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        yield httpd, "http://127.0.0.1:%d/" % httpd.server_address[1]
    finally:
        httpd.shutdown()
        httpd.server_close()


def test_offline_reload_then_open_lesson(dist):
    index = window_value(html_of(dist), "APP_PACK_INDEX")[0]
    first_ids = [l["id"] for l in index["chapters"][0]["lessons"]]
    target = index["chapters"][2]["lessons"][0]["id"]  # 처음 화면에서 받지 않은 3장
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": 360, "height": 780}, locale="ko-KR", timezone_id="Asia/Seoul")
        page = ctx.new_page()
        page.set_default_timeout(10000)
        page_errors = []
        page.on("pageerror", lambda e: page_errors.append(str(e)))
        try:
            with static_server(dist) as (httpd, url):
                page.goto(url)
                page.wait_for_selector(".home-screen")
                page.evaluate("navigator.serviceWorker.ready")
                page.wait_for_function("!!navigator.serviceWorker.controller")
                save = page.evaluate(f"JSON.parse(localStorage.getItem({SAVE_KEY!r}))")
                save["packs"]["example-co"] = {"completed_lessons": first_ids, "current_lesson": None, "review": [],
                                               "weak_concepts": {}, "seen_updates": {}}
                page.evaluate(f"s => localStorage.setItem({SAVE_KEY!r}, JSON.stringify(s))", save)
            # 서버를 끄고, 브라우저도 오프라인으로
            ctx.set_offline(True)
            page.reload()
            page.wait_for_selector(".home-screen")
            page.locator('[data-lesson="%s"]' % target).click()
            page.wait_for_selector(".card-view")
            assert page.locator(".card-view").count() == 1
            assert page_errors == []
        finally:
            ctx.close()
            browser.close()


class CachingHandler(QuietHandler):
    """GitHub Pages처럼 모든 파일에 max-age=600"""

    def end_headers(self):
        self.send_header("Cache-Control", "max-age=600")
        super().end_headers()


def test_redeploy_keeps_old_chapters_and_reloads(tmp_path):
    # 하위 주소(/Repo/)에 올린 것처럼, 모든 파일에 HTTP 캐시 10분
    site = tmp_path / "site"
    out = site / "Repo"
    built(out)
    v1_files = window_value(html_of(out), "APP_CHAPTER_FILES")["example-co"]
    v1_ch2 = json.loads((out / v1_files["ch2.json"]).read_text(encoding="utf-8"))
    packs = tmp_path / "packs"
    shutil.copytree(os.path.join(EXAMPLE, "example-co"), packs / "example-co")
    ch2 = packs / "example-co" / "ch2.json"
    data = json.loads(ch2.read_text(encoding="utf-8"))
    data["lessons"][0]["title"] += " (새 판)"
    ch2.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    index = window_value(html_of(out), "APP_PACK_INDEX")[0]
    first_ids = [l["id"] for l in index["chapters"][0]["lessons"]]

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(CachingHandler, directory=str(site)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:%d/Repo/" % httpd.server_address[1]
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": 360, "height": 780}, locale="ko-KR", timezone_id="Asia/Seoul")
        page = ctx.new_page()
        page.set_default_timeout(10000)
        page_errors, navs = [], []
        page.on("pageerror", lambda e: page_errors.append(str(e)))
        page.on("framenavigated", lambda f: navs.append(f.url) if f == page.main_frame else None)
        try:
            page.goto(url)
            page.wait_for_selector(".home-screen")
            page.wait_for_function("!!navigator.serviceWorker.controller")
            page.wait_for_timeout(500)
            assert len(navs) == 1  # 처음 설치 때는 다시 읽지 않는다
            save = page.evaluate(f"JSON.parse(localStorage.getItem({SAVE_KEY!r}))")
            save["packs"]["example-co"] = {"completed_lessons": first_ids, "current_lesson": None, "review": [],
                                           "weak_concepts": {}, "seen_updates": {}}
            page.evaluate(f"s => localStorage.setItem({SAVE_KEY!r}, JSON.stringify(s))", save)

            built(out, packs_dir=packs)  # 새 판을 같은 자리에
            v2_files = window_value(html_of(out), "APP_CHAPTER_FILES")["example-co"]
            assert v2_files["ch2.json"] != v1_files["ch2.json"]
            # 새로 여는 페이지(보통 이동)는 HTTP 캐시의 옛 index.html이 아니라 새 판을 받는다
            other = ctx.new_page()
            res = other.goto(url)
            assert v2_files["ch2.json"] in res.text()
            other.close()
            # 열려 있던 페이지는 새 작업자가 켜지면 한 번 다시 읽혀 새 판이 된다
            with contextlib.suppress(Exception):  # 이미 다시 읽는 중이면 실행 문맥이 사라진다
                page.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update())")
            page.wait_for_function("window.APP_CHAPTER_FILES['example-co']['ch2.json'] === %s"
                                   % json.dumps(v2_files["ch2.json"]))
            page.wait_for_selector(".home-screen")
            page.wait_for_timeout(500)
            assert len(navs) == 2  # 한 번만
            # 옛 판의 장 파일(이제 서버에 없음)도 저장본에 남아 있다
            old = page.evaluate("(u) => fetch(u, { cache: 'no-store' }).then((r) => r.ok ? r.json() : null)",
                                v1_files["ch2.json"])
            assert old == v1_ch2
            # 오프라인에서 바뀐 장(2장)과 그대로인 장(3장) 레슨 열기
            ctx.set_offline(True)
            for lid in (index["chapters"][1]["lessons"][0]["id"], index["chapters"][2]["lessons"][0]["id"]):
                page.reload()
                page.wait_for_selector(".home-screen")
                page.locator('[data-lesson="%s"]' % lid).click()
                page.wait_for_selector(".card-view")
            assert page_errors == []
        finally:
            ctx.close()
            browser.close()
            httpd.shutdown()
            httpd.server_close()


def test_guide_faces_copied_and_precached(tmp_path):
    """안내 캐릭터(features.guide)를 켜면 표정 그림이 dist/art/hanyeoreum/에 복사되고 오프라인용 미리 받기 목록에 들어간다(원본 시트는 빼고)"""
    dist = built(tmp_path / "out", config=config_with(tmp_path, features={"guide": True}))
    assert os.path.isfile(os.path.join(dist, "art", "hanyeoreum", "joy.webp"))
    assert not os.path.exists(os.path.join(dist, "art", "hanyeoreum", "source-sheet.png"))
    with open(os.path.join(dist, "sw.js"), encoding="utf-8") as f:
        sw = f.read()
    assert json.dumps("art/hanyeoreum/joy.webp") in sw


def test_guide_faces_skipped_when_guide_off(dist):
    """안내 캐릭터가 꺼진 앱(템플릿 기본)은 표정 그림을 싣지도, 미리 받지도 않는다"""
    assert not os.path.exists(os.path.join(dist, "art"))
    with open(os.path.join(dist, "sw.js"), encoding="utf-8") as f:
        assert "art/" not in f.read()


def test_guide_faces_small():
    art = os.path.join(ROOT, "art", "hanyeoreum")
    faces = [f for f in os.listdir(art) if f.endswith(".webp")]
    assert len(faces) == 9
    for f in faces:
        assert os.path.getsize(os.path.join(art, f)) <= 30 * 1024, f


# ---------------------------------------------------------------- 앱 표시 그림(iconImage)

FACE = "art/hanyeoreum/confident.webp"


def test_icon_image_makes_picture_icons(tmp_path):
    """iconImage를 쓰면 홈 화면 아이콘이 그 그림으로 만들어진다(글자 아이콘이 아님)"""
    from PIL import Image
    dist = built(tmp_path / "out", config=config_with(tmp_path, iconImage=FACE, iconText="여", color="#e8833a"))
    with Image.open(os.path.join(ROOT, FACE)) as src:
        want = src.convert("RGB").resize((512, 512)).getpixel((256, 200))
    with Image.open(os.path.join(dist, "icons", "icon-512.png")) as im:
        im = im.convert("RGBA")
        assert im.size == (512, 512)
        got = im.getpixel((256, 200))
        assert max(abs(got[i] - want[i]) for i in range(3)) <= 24, (got, want)  # 얼굴 그림이지 주황 바탕이 아니다
        assert im.getpixel((0, 0))[3] == 0  # 보통 아이콘은 모서리가 둥글다
    for name, size in (("apple-touch-icon.png", 180), ("icon-maskable-512.png", 512), ("icon-192.png", 192)):
        with Image.open(os.path.join(dist, "icons", name)) as im:
            assert im.size == (size, size)
            if name != "icon-192.png":
                assert im.convert("RGBA").getpixel((0, 0))[3] == 255, name  # 꽉 찬 사각형


def test_icon_image_copied_and_precached_without_guide(tmp_path):
    """안내 캐릭터가 꺼져 있어도 iconImage 그림은 배포판에 실리고 미리 받는다"""
    dist = built(tmp_path / "out", config=config_with(tmp_path, iconImage=FACE))
    assert os.path.isfile(os.path.join(dist, FACE))
    assert not os.path.exists(os.path.join(dist, "art", "hanyeoreum", "joy.webp"))  # 다른 표정은 안 싣는다
    with open(os.path.join(dist, "sw.js"), encoding="utf-8") as f:
        assert json.dumps(FACE) in f.read()


def test_icon_image_missing_file_stops_build(tmp_path):
    """모양은 맞는데 파일이 없으면 알기 쉬운 말로 멈춘다"""
    r = run_build(tmp_path / "out", config=config_with(tmp_path, iconImage="art/hanyeoreum/nope.webp"))
    assert r.returncode == 1
    assert "iconImage" in r.stdout + r.stderr
