"""화면 시험(Playwright, Chromium). 개발 서버(tools/dev.py)를 띄우고 실제 화면을 눌러 본다.

실행: python3 -m pytest tests/browser_test.py -q
- 기본 화면 크기 360×780(가장 좁은 휴대폰). 캡처 시험만 iPhone 기기 설정.
- 시험용 회사 자료: tests/fixtures/packs-example(예시 회사 사본), packs-two(가상 회사 둘), packs-html(HTML 기호가 든 팩)
- 설정: tests/fixtures/app.config.json (사용자가 app.config.json을 고쳐도 시험은 그대로)
- 캡처: docs/img/home.png, lesson.png, speak-front.png, speak-back.png, settings.png
"""
import contextlib
import datetime as dt
import json
import os
import re
import socket
import subprocess
import sys

import pytest
from playwright.sync_api import expect, sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
# 시험은 사용자가 고치는 data/packs·app.config.json 대신 고정된 시험용 사본을 쓴다
EXAMPLE = os.path.join(ROOT, "tests", "fixtures", "packs-example")
CONFIG = os.path.join(ROOT, "tests", "fixtures", "app.config.json")
TWO = os.path.join(ROOT, "tests", "fixtures", "packs-two")
HTML = os.path.join(ROOT, "tests", "fixtures", "packs-html")
IMG = os.path.join(ROOT, "docs", "img")
with open(CONFIG, encoding="utf-8") as _f:
    SAVE_KEY = json.load(_f)["id"] + ".save"
KST = dt.timezone(dt.timedelta(hours=9))
DAY1 = dt.datetime(2026, 12, 1, 10, 0, tzinfo=KST)
DAY2 = dt.datetime(2026, 12, 2, 10, 0, tzinfo=KST)


def load_lesson(packs_dir, slug, lesson_id):
    pack = json.load(open(os.path.join(packs_dir, slug, "pack.json"), encoding="utf-8"))
    for c in pack["chapters"]:
        ch = json.load(open(os.path.join(packs_dir, slug, c["file"]), encoding="utf-8"))
        for lesson in ch["lessons"]:
            if lesson["id"] == lesson_id:
                return lesson
    raise KeyError(lesson_id)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.contextmanager
def dev_server(packs_dir, config=CONFIG):
    port = free_port()
    proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "tools", "dev.py"), "--port", str(port), "--packs-dir", packs_dir, "--config", config],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        line = proc.stdout.readline().strip()
        assert line.startswith("http://"), line
        yield line
    finally:
        proc.terminate()
        proc.wait(5)


@pytest.fixture(scope="module")
def pw():
    with sync_playwright() as p:
        yield p


@pytest.fixture(scope="module")
def browser(pw):
    b = pw.chromium.launch()
    yield b
    b.close()


@pytest.fixture(scope="module")
def example_url():
    with dev_server(EXAMPLE) as u:
        yield u


@pytest.fixture(scope="module")
def two_url():
    with dev_server(TWO) as u:
        yield u


@pytest.fixture(scope="module")
def html_url():
    with dev_server(HTML) as u:
        yield u


class Page:
    """페이지 + 콘솔 오류 모음"""

    def __init__(self, browser, url, device=None, clock=None):
        opts = dict(device) if device else {"viewport": {"width": 360, "height": 780}}
        self.ctx = browser.new_context(timezone_id="Asia/Seoul", locale="ko-KR", **opts)
        self.page = self.ctx.new_page()
        self.page.set_default_timeout(8000)
        self.errors = []
        self.page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        if clock:
            self.page.clock.set_fixed_time(clock)
        self.page.goto(url)
        self.page.wait_for_selector("#app[aria-busy=false]")

    def close(self):
        self.ctx.close()


@pytest.fixture
def open_page(browser):
    pages = []

    def make(url, **kw):
        p = Page(browser, url, **kw)
        pages.append(p)
        return p
    yield make
    for p in pages:
        p.close()


def fits(page, where):
    w = page.evaluate("document.documentElement.scrollWidth")
    vw = page.evaluate("window.innerWidth")
    assert w <= vw, f"{where}: 가로 넘침 {w} > {vw}"


def save_of(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem({SAVE_KEY!r}) || 'null')")


def answer(page, item, correct=True):
    """고르기 계열 문제 하나: 데이터에서 정답(또는 오답)을 읽어 누르고 「확인」"""
    t = item["type"]
    if t in ("choice", "best", "blank"):
        opts = item["chips"] if t == "blank" else item["options"]
        k = item["answer"] if correct else (item["answer"] + 1) % len(opts)
        page.get_by_role("radio", name=opts[k], exact=True).click()
    elif t == "truefalse":
        v = item["answer"] if correct else not item["answer"]
        page.locator(f'.opt.tf[data-value="{"true" if v else "false"}"]').click()
    elif t == "order":
        lines = item["lines"] if correct else list(reversed(item["lines"]))
        for ln in lines:
            page.locator(".order-pool .line:visible", has_text=ln).first.click()
    elif t == "match":
        rights = [p[1] for p in item["pairs"]]
        if not correct:
            rights = rights[1:] + rights[:1]
        for (left, _), right in zip(item["pairs"], rights):
            page.locator(".match-left .m-btn", has_text=left).first.click()
            page.locator(".match-right .m-btn", has_text=right).first.click()
    page.locator("#check").click()


def play(page, lesson, rating="full", stop_at_speak=False, shots=None):
    """레슨 하나를 끝까지(모두 정답). 말해 보기는 「답 보기」 뒤 rating 단추"""
    while True:
        page.wait_for_selector(".card-view, .item-view, .speak-card, .done-screen")
        fits(page, "레슨")
        if page.locator(".done-screen").count():
            return
        if page.locator(".card-view").count():
            if shots and "lesson" in shots:
                page.screenshot(path=shots.pop("lesson"))
            page.locator("#next").click()
            continue
        if page.locator(".speak-card").count():
            if stop_at_speak:
                return
            page.locator("#flip").click()
            page.locator(f'.rate [data-rate="{rating}"]').click()
            continue
        idx = int(page.locator(".item-view").get_attribute("data-index"))
        answer(page, lesson["items"][idx])
        page.wait_for_selector(".result:not([hidden])")
        fits(page, "결과")
        page.locator("#next").click()


def home_ready(page):
    page.wait_for_selector(".home-screen")
    fits(page, "홈")


# ---------------------------------------------------------------- 시험

def test_full_path(open_page, example_url):
    p = open_page(example_url)
    page = p.page
    home_ready(page)  # 회사가 하나면 회사 고르기 없이 바로 학습 길
    expect(page.locator('[data-lesson="1-1"]')).to_contain_text("지금")
    page.locator("#now-start").click()
    play(page, load_lesson(EXAMPLE, "example-co", "1-1"))
    expect(page.locator(".done-screen h1")).to_contain_text("1-1")
    expect(page.locator(".tile.xp b")).to_have_text(re.compile(r"^\+\d+$"))
    assert int(page.locator(".tile.xp b").inner_text()[1:]) >= 15
    fits(page, "레슨 끝")
    page.locator("#done-next").click()
    home_ready(page)
    expect(page.locator('[data-lesson="1-2"]')).to_contain_text("지금")
    expect(page.locator('[data-lesson="1-1"]')).to_have_attribute("data-status", "done")
    s = save_of(page)
    assert s["packs"]["example-co"]["completed_lessons"] == ["1-1"]
    assert s["xp"] >= 15
    assert p.errors == []


def test_speak_flow(open_page, example_url):
    p = open_page(example_url, clock=DAY1)
    page = p.page
    home_ready(page)
    page.locator("#now-start").click()
    lesson = load_lesson(EXAMPLE, "example-co", "1-1")
    play(page, lesson, stop_at_speak=True)
    fits(page, "말해 보기 앞면")
    expect(page.locator(".speak-card")).to_contain_text(lesson["items"][5]["q"])
    page.locator("#flip").click()
    keys = page.locator(".key-list li")
    expect(keys).to_have_count(3)
    for k in lesson["items"][5]["keys"]:
        expect(page.locator(".key-list")).to_contain_text(k)
    expect(page.locator(".speak-card .model")).to_contain_text(lesson["items"][5]["model"][:20])
    expect(page.locator(".speak-card .src-line")).to_contain_text("예시플로우 제품 매뉴얼 v3 (가상)")
    fits(page, "말해 보기 뒷면")
    page.locator('.rate [data-rate="none"]').click()
    page.wait_for_selector(".done-screen")
    page.locator("#done-next").click()
    home_ready(page)
    expect(page.locator(".review-panel")).not_to_contain_text("오늘 복습 1장")
    # 다음 날
    page.clock.set_fixed_time(DAY2)
    page.reload()
    home_ready(page)
    expect(page.locator(".review-panel")).to_contain_text("오늘 복습 1장")
    page.locator("#review-start").click()
    page.wait_for_selector(".speak-card")
    fits(page, "복습")
    page.locator("#flip").click()
    page.locator('.rate [data-rate="full"]').click()
    page.wait_for_selector(".done-screen")
    expect(page.locator(".done-screen h1")).to_contain_text("복습 완료")
    page.locator("#done-next").click()
    home_ready(page)
    expect(page.locator(".review-panel")).not_to_contain_text("오늘 복습 1장")
    assert save_of(page)["stats"]["review_items"] == 1
    assert p.errors == []


def test_customer_speak_has_four_step_labels(open_page, example_url, browser):
    # 3-1의 고객 문의 카드를 오늘 복습할 것으로 넣은 저장
    p = open_page(example_url, clock=DAY1)
    page = p.page
    home_ready(page)
    save = save_of(page)
    save["packs"]["example-co"] = {"completed_lessons": ["1-1", "1-2", "3-1"], "current_lesson": None,
                                   "review": [{"lessonId": "3-1", "index": 5, "due": "2026-12-01", "step": 2, "streak": 0},
                                              {"lessonId": "3-1", "index": 0, "due": "2026-12-01", "step": 2, "streak": 0},
                                              {"lessonId": "9-9", "index": 0, "due": "2026-12-01", "step": 2, "streak": 0}],
                                   "weak_concepts": {}, "seen_updates": {}}
    page.evaluate(f"s => localStorage.setItem({SAVE_KEY!r}, JSON.stringify(s))", save)
    page.reload()
    home_ready(page)
    page.locator("#review-start").click()
    page.wait_for_selector(".speak-card")
    # 말해 보기가 아닌 자리·없는 레슨은 버려지고 1장만 남는다
    assert [e["index"] for e in save_of(page)["packs"]["example-co"]["review"]] == [5]
    page.locator("#flip").click()
    tags = page.locator(".steps .step-tag")
    expect(tags).to_have_text(["공감", "확인", "안내", "마무리"])
    fits(page, "고객 문의 뒷면")
    assert p.errors == []


def test_two_packs_chooser(open_page, two_url):
    p = open_page(two_url)
    page = p.page
    page.wait_for_selector(".chooser-screen")
    fits(page, "회사 고르기")
    cards = page.locator(".pack-card")
    expect(cards).to_have_count(2)
    expect(page.locator(".chooser-screen")).not_to_contain_text("예시")
    page.locator('.pack-card[data-pack="alpha-co"]').click()
    home_ready(page)
    page.locator("#now-start").click()
    play(page, load_lesson(TWO, "alpha-co", "1-1"))
    page.locator("#done-next").click()
    home_ready(page)
    expect(page.locator('[data-lesson="1-1"]')).to_have_attribute("data-status", "done")
    page.locator("#pack-chip").click()
    page.wait_for_selector(".chooser-screen")
    page.locator('.pack-card[data-pack="beta-co"]').click()
    home_ready(page)
    expect(page.locator(".home-screen")).to_contain_text("베타여행")
    expect(page.locator('[data-lesson="1-1"]')).to_have_attribute("data-status", "current")
    expect(page.locator('[data-lesson="1-2"]')).to_have_attribute("data-status", "locked")
    assert p.errors == []


def test_wrong_answer_shows_explain_and_source(open_page, two_url):
    p = open_page(two_url)
    page = p.page
    page.locator('.pack-card[data-pack="beta-co"]').click()
    home_ready(page)
    page.locator("#now-start").click()
    lesson = load_lesson(TWO, "beta-co", "1-1")
    expect(page.locator(".card-view .asof-line")).to_have_text("2026년 12월 기준")
    page.locator("#next").click()   # 설명 카드 1장
    for _ in range(2):
        idx = int(page.locator(".item-view").get_attribute("data-index"))
        item = lesson["items"][idx]
        answer(page, item, correct=False)
        res = page.locator(".result")
        expect(res).to_contain_text(item["explain"])
        expect(res.locator(".asof-line")).to_have_text("2026년 12월 기준")
        res.locator(".src-btn").click()
        dlg = page.locator(".modal.source")
        expect(dlg).to_contain_text("베타여행")
        if item["src"]["id"] == "help":
            link = dlg.locator("a.src-url")
            expect(link).to_have_attribute("href", "https://example.com/beta-co/help")
            expect(link).to_have_attribute("target", "_blank")
            expect(link).to_have_attribute("rel", re.compile("noopener"))
        fits(page, "근거 창")
        dlg.get_by_role("button").click()
        page.locator("#next").click()
    # 틀린 문제는 다시 나온다
    page.wait_for_selector(".item-view .tag.retry")
    assert p.errors == []


def test_double_tap_check_keeps_result(open_page, two_url):
    # 「확인」을 빠르게 두 번 누르면 두 번째 누름이 같은 자리에 뜬 「계속」에 닿는다.
    # 그래도 결과(정답·해설)는 그대로 보여야 한다
    p = open_page(two_url)
    page = p.page
    page.locator('.pack-card[data-pack="beta-co"]').click()
    home_ready(page)
    page.locator("#now-start").click()
    lesson = load_lesson(TWO, "beta-co", "1-1")
    page.locator("#next").click()   # 설명 카드 1장
    idx = int(page.locator(".item-view").get_attribute("data-index"))
    item = lesson["items"][idx]
    assert item["type"] in ("choice", "best", "blank", "truefalse")
    if item["type"] == "truefalse":
        page.locator(f'.opt.tf[data-value="{"false" if item["answer"] else "true"}"]').click()
    else:
        opts = item["chips"] if item["type"] == "blank" else item["options"]
        page.get_by_role("radio", name=opts[(item["answer"] + 1) % len(opts)], exact=True).click()
    box = page.locator("#check").bounding_box()
    x, y = box["x"] + box["width"] - 30, box["y"] + box["height"] / 2
    page.mouse.dblclick(x, y)
    res = page.locator(".result")
    expect(res).to_be_visible()
    expect(res).to_contain_text(item["explain"])
    nxt = page.locator("#next").bounding_box()
    # 두 번째 누름이 정말 「계속」 자리에 닿았는지(시험이 헛돌지 않게)
    assert nxt["x"] <= x <= nxt["x"] + nxt["width"] and nxt["y"] <= y <= nxt["y"] + nxt["height"], (nxt, x, y)
    page.wait_for_timeout(500)
    expect(res).to_be_visible()
    # 잠시 뒤에는 「계속」을 누를 수 있고, 초점도 「계속」에 있다
    expect(page.locator("#next")).to_be_enabled()
    expect(page.locator("#next")).to_be_focused()
    page.locator("#next").click()
    expect(res).to_be_hidden()
    assert p.errors == []


def test_pack_text_with_html_is_shown_as_text(open_page, html_url):
    p = open_page(html_url)
    page = p.page
    home_ready(page)
    expect(page.locator(".home-screen")).to_contain_text("<b>굵은회사</b>")
    expect(page.locator('[data-lesson="1-1"]')).to_contain_text("<i>기울임</i> 레슨")
    page.locator("#now-start").click()
    expect(page.locator(".card-view")).to_contain_text("<script>window.__x=2</script>카드 글")
    page.locator("#next").click()
    expect(page.locator(".item-view h1")).to_have_text("<img src=x onerror=window.__x=1>")
    page.get_by_role("radio", name="<b>굵게</b>", exact=True).click()
    page.locator("#check").click()
    expect(page.locator(".result")).to_contain_text("<img src=y onerror=window.__x=4>")
    page.locator("#next").click()
    # 웹 주소가 javascript: 이면 고리를 만들지 않는다
    page.locator('.opt.tf[data-value="false"]').click()
    page.locator("#check").click()
    page.locator(".result .src-btn").click()
    expect(page.locator(".modal.source")).to_contain_text("javascript:window.__x=5")
    assert page.locator(".modal.source a").count() == 0
    assert page.evaluate("window.__x") is None
    assert page.locator("#app img, #app i, #app u, #app script, #app a").count() == 0
    # 화면이 쓰는 <b>는 있지만, 팩 글의 <b>굵게</b>가 요소로 바뀌지는 않았다
    assert page.evaluate("[...document.querySelectorAll('b')].some((b) => ['굵게', '굵은회사'].includes(b.textContent))") is False
    assert p.errors == []


def test_no_horizontal_overflow(open_page, example_url, two_url):
    p = open_page(two_url)
    page = p.page
    page.wait_for_selector(".chooser-screen")
    fits(page, "회사 고르기")
    page.locator('.pack-card[data-pack="alpha-co"]').click()
    home_ready(page)
    page.locator('[data-go="settings"]').click()
    page.wait_for_selector(".settings-screen")
    fits(page, "설정")
    page.close()
    q = open_page(example_url)
    page = q.page
    home_ready(page)
    # 모의 면접 장까지 열린 저장 → 긴 글이 많은 레슨과 고객 문의 카드
    save = save_of(page)
    save["packs"]["example-co"] = {"completed_lessons": ["1-1", "1-2"], "current_lesson": None, "review": [],
                                   "weak_concepts": {}, "seen_updates": {}}
    page.evaluate(f"s => localStorage.setItem({SAVE_KEY!r}, JSON.stringify(s))", save)
    page.reload()
    home_ready(page)
    page.locator('[data-lesson="3-1"]').click()
    play(page, load_lesson(EXAMPLE, "example-co", "3-1"), stop_at_speak=True)
    fits(page, "고객 문의 앞면")
    page.locator("#flip").click()
    fits(page, "고객 문의 뒷면")
    page.locator('.rate [data-rate="partial"]').click()
    page.wait_for_selector(".done-screen")
    fits(page, "레슨 끝")
    page.locator("#done-next").click()
    for name in ("en", "ko"):
        home_ready(page)
        page.locator('[data-go="settings"]').click()
        page.locator(f'[data-lang="{name}"]').click()
        page.wait_for_selector(".settings-screen")
        fits(page, f"설정 {name}")
        page.locator('[data-go="home"]').click()
        home_ready(page)
    assert p.errors == [] and q.errors == []


def test_english_ui(open_page, example_url):
    p = open_page(example_url)
    page = p.page
    home_ready(page)
    page.locator('[data-go="settings"]').click()
    page.locator('[data-lang="en"]').click()
    expect(page.locator(".settings-screen h1")).to_have_text("Settings")
    page.locator('[data-go="home"]').click()
    home_ready(page)
    expect(page.locator(".now-panel h2")).to_have_text("Up next")
    expect(page.locator(".tabbar")).to_contain_text("Learn")
    # 레슨 내용(장 제목)은 번역하지 않는다
    expect(page.locator(".home-screen")).to_contain_text("회사·서비스 한눈에 보기")
    assert page.evaluate("document.documentElement.lang") == "en"
    # 다시 열어도 영어
    page.reload()
    home_ready(page)
    expect(page.locator(".now-panel h2")).to_have_text("Up next")
    assert p.errors == []


def test_screenshots(open_page, example_url, pw):
    os.makedirs(IMG, exist_ok=True)
    dev = pw.devices.get("iPhone 15") or pw.devices["iPhone 14"]
    p = open_page(example_url, device=dev)
    page = p.page
    home_ready(page)
    page.screenshot(path=os.path.join(IMG, "home.png"))
    page.locator("#now-start").click()
    play(page, load_lesson(EXAMPLE, "example-co", "1-1"), stop_at_speak=True, shots={"lesson": os.path.join(IMG, "lesson.png")})
    page.screenshot(path=os.path.join(IMG, "speak-front.png"))
    page.locator("#flip").click()
    page.screenshot(path=os.path.join(IMG, "speak-back.png"), full_page=True)
    page.locator('.rate [data-rate="full"]').click()
    page.wait_for_selector(".done-screen")
    # 아이폰 사파리면 첫 레슨 뒤 「홈 화면에 추가」 안내가 뜬다
    page.locator("#done-next").click()
    sheet = page.locator(".modal.install")
    expect(sheet).to_be_visible()
    fits(page, "설치 안내")
    sheet.locator("#ins-ok").click()
    home_ready(page)
    page.locator('[data-go="settings"]').click()
    page.wait_for_selector(".settings-screen")
    page.screenshot(path=os.path.join(IMG, "settings.png"))
    for f in ("home", "lesson", "speak-front", "speak-back", "settings"):
        assert os.path.getsize(os.path.join(IMG, f + ".png")) > 5000
    assert p.errors == []


def test_settings_no_update_button_by_default(open_page, example_url):
    """템플릿 기본(features.update 꺼짐)에서는 「새 업데이트 받기」가 없다"""
    p = open_page(example_url)
    home_ready(p.page)
    p.page.locator('[data-go="settings"]').click()
    p.page.wait_for_selector(".settings-screen")
    expect(p.page.locator("#update-check")).to_have_count(0)


def test_home_no_language_dropdown_by_default(open_page, example_url):
    """템플릿 기본(features.homeLang 꺼짐)에서는 홈 머리글에 언어 상자가 없다"""
    p = open_page(example_url)
    home_ready(p.page)
    expect(p.page.locator("#home-lang")).to_have_count(0)
