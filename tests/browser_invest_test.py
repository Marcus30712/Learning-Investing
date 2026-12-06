"""한여름과 투자 기능(실험실, 한여름, 처음 안내) 브라우저 시험.

시험용 설정 tests/fixtures/app.features.json(기능 켬)과 시험용 팩 tests/fixtures/packs-invest를 쓴다.
"""
import os
import re

import pytest
from playwright.sync_api import expect

from browser_test import DAY1, DAY2, ROOT, dev_server, fits, home_ready, load_lesson, play, pw, browser, open_page  # noqa: F401

INVEST = os.path.join(ROOT, "tests", "fixtures", "packs-invest")
FEAT = os.path.join(ROOT, "tests", "fixtures", "app.features.json")
LABS = ["compound", "dca", "leverage", "recovery", "isa", "pension", "goal", "repay"]
BAD = re.compile(r"NaN|Infinity|undefined|null|-\d")


@pytest.fixture(scope="module")
def invest_url():
    with dev_server(INVEST, FEAT) as u:
        yield u


DISCLAIMER = "이 앱은 공부용이에요. 투자 권유가 아니고, 투자 결과의 책임은 본인에게 있어요."


def close_intro(page):
    page.wait_for_selector(".modal.intro")
    page.get_by_role("button", name="알겠어요").click()


def open_home(open_page, url):
    p = open_page(url)
    close_intro(p.page)
    home_ready(p.page)
    return p


def clear_of_tabbar(page, sel, label):
    """맨 아래까지 내렸을 때 마지막 요소가 아래 탭에 가리지 않는다"""
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    last = page.locator(sel).last.bounding_box()
    bar = page.locator(".tabbar").bounding_box()
    assert last["y"] + last["height"] <= bar["y"] + 1, f"{label}: 마지막 항목이 아래 탭에 가려요"


def set_range(page, key, value):
    page.evaluate("""([k, v]) => { const r = document.querySelector(`input[data-key="${k}"]`);
        r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); }""", [key, value])


def test_labs_tab_lists_five(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator('[data-go="labs"]').click()
    page.wait_for_selector(".labs-screen")
    expect(page.locator(".lab-card")).to_have_count(8)
    fits(page, "실험실 목록")
    page.set_viewport_size({"width": 360, "height": 640})
    clear_of_tabbar(page, ".lab-card", "실험실 목록")
    assert p.errors == []


def test_labs_extremes(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator('[data-go="labs"]').click()
    for lab in LABS:
        page.locator(f'.lab-card[data-lab="{lab}"]').click()
        page.wait_for_selector(f'.lab-screen[data-lab="{lab}"]')
        expect(page.locator(".example-note")).to_have_text("시작 값은 예시 값이에요")
        ranges = page.locator('input[type="range"]')
        for i in range(ranges.count()):
            r = ranges.nth(i)
            key = r.get_attribute("data-key")
            for v in (r.get_attribute("min"), r.get_attribute("max")):
                set_range(page, key, v)
                assert not BAD.search(page.locator(".lab-out").inner_text()), f"{lab} {key}={v}"
                fits(page, f"실험실 {lab}")
        chips = page.locator(".lab-seg .chip")
        for i in range(chips.count()):
            chips.nth(i).click()
            assert not BAD.search(page.locator(".lab-out").inner_text()), f"{lab} chip {i}"
        if lab == "recovery":
            set_range(page, "loss", 100)
            expect(page.locator(".lab-out")).to_contain_text("회복할 수 없어요")
        page.locator("#lab-back").click()
        page.wait_for_selector(".labs-screen")
    assert p.errors == []


def test_lesson_end_opens_its_lab(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator("#now-start").click()
    play(page, load_lesson(INVEST, "mini-co", "1-1"))
    expect(page.locator(".done-screen .asof-line")).to_have_text("2026년 12월 기준")
    page.locator("#try-lab").click()
    page.wait_for_selector('.lab-screen[data-lab="recovery"]')
    assert p.errors == []


def test_guide_bubbles_show(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    expect(page.locator(".home-screen .guide")).to_have_count(1)
    expect(page.locator(".home-screen .guide-name")).to_have_text("한여름")
    fits(page, "홈 말풍선")
    page.locator('[data-go="labs"]').click()
    expect(page.locator(".labs-screen .guide")).to_have_count(1)
    page.locator('[data-go="home"]').click()
    home_ready(page)
    page.locator("#now-start").click()
    page.wait_for_selector(".card-view")
    expect(page.locator(".card-view .guide")).to_have_count(1)
    lesson = load_lesson(INVEST, "mini-co", "1-1")
    page.locator("#next").click()
    from browser_test import answer
    idx = int(page.locator(".item-view").get_attribute("data-index"))
    answer(page, lesson["items"][idx])
    expect(page.locator(".result .guide")).to_have_count(1)
    fits(page, "결과 말풍선")
    page.locator("#next").click()
    play(page, lesson)
    expect(page.locator(".done-screen .guide")).to_have_count(1)
    fits(page, "끝 말풍선")
    assert p.errors == []


def test_intro_once_and_in_settings(open_page, invest_url):
    p = open_page(invest_url)
    page = p.page
    dlg = page.locator(".modal.intro")
    expect(dlg).to_contain_text(DISCLAIMER)
    fits(page, "처음 안내")
    page.get_by_role("button", name="알겠어요").click()
    home_ready(page)
    page.reload()
    page.wait_for_selector("#app[aria-busy=false]")
    home_ready(page)
    expect(page.locator(".modal.intro")).to_have_count(0)
    page.locator('[data-go="settings"]').click()
    page.wait_for_selector(".settings-screen")
    expect(page.locator(".settings-screen")).to_contain_text(DISCLAIMER)
    assert p.errors == []


def test_glossary_tab_search(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator('[data-go="glossary"]').click()
    page.wait_for_selector(".glossary-screen")
    fits(page, "사전")
    clear_of_tabbar(page, ".gl-item", "사전 목록")
    page.locator("#gl-q").fill("etf")
    first = page.locator(".gl-item").first
    expect(first.locator(".gl-term")).to_have_text("ETF")
    first.locator("button").click()
    expect(first.locator(".gl-def")).to_contain_text("거래소")
    expect(first.locator(".gl-def")).to_contain_text("관련 레슨: 2-3 ETF와 분산 투자")
    btn = first.locator("button")
    assert btn.get_attribute("aria-expanded") == "true"
    def_id = btn.get_attribute("aria-controls")
    assert def_id and first.locator(f"#{def_id}").count() == 1, "단추와 뜻 칸이 aria-controls로 이어져야 해요"
    fits(page, "사전 펼친 낱말")
    page.locator("#gl-q").fill("")
    page.locator(".gl-item").last.locator("button").click()
    expect(page.locator(".gl-item").last.locator(".gl-def")).to_be_visible()
    fits(page, "사전 마지막 낱말 펼침")
    clear_of_tabbar(page, ".gl-item", "사전 마지막 낱말 펼침")
    page.locator("#gl-q").fill("zzzz없는말")
    expect(page.locator(".glossary-screen")).to_contain_text("찾는 낱말이 없어요")
    fits(page, "사전 결과 없음")
    assert p.errors == []


def test_app_mark_shows_face(open_page, invest_url):
    """iconImage를 쓰면 홈·설정 왼쪽 위 박스가 글자 대신 한여름 얼굴이고, 그림이 실제로 불러와진다"""
    p = open_home(open_page, invest_url)
    page = p.page
    for where in ("home", "settings"):
        if where == "settings":
            page.locator('[data-go="settings"]').click()
            page.wait_for_selector(".settings-screen")
        img = page.locator("header.top .app-mark img")
        expect(img).to_have_attribute("src", "art/hanyeoreum/confident.webp")
        page.wait_for_function("() => { const i = document.querySelector('header.top .app-mark img'); return i && i.complete && i.naturalWidth > 0; }")
        box = page.locator("header.top .app-mark").bounding_box()
        assert round(box["width"]) == 36 and round(box["height"]) == 36, where
    assert p.errors == []


def test_settings_update_button(open_page, invest_url):
    """설정의 「새 업데이트 받기」: 누르면 결과를 알려 준다(개발 서버는 서비스 작업자가 없어 확인할 수 없다고 말함)"""
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator('[data-go="settings"]').click()
    page.wait_for_selector(".settings-screen")
    btn = page.locator("#update-check")
    expect(btn).to_have_text("새 업데이트 받기")
    btn.click()
    expect(page.locator("#toasts .toast").last).to_contain_text("확인할 수 없어요")
    assert p.errors == []


def test_home_language_dropdown(open_page, invest_url):
    """홈 오른쪽 위 언어 내림 상자: 영어로 바꾸면 화면 문구가 바뀌고 저장되며, 좁은 화면에서도 넘치지 않는다"""
    p = open_home(open_page, invest_url)
    page = p.page
    sel = page.locator("header.top #home-lang")
    expect(sel).to_be_visible()
    expect(sel).to_have_value("ko")
    sel.select_option("en")
    page.wait_for_selector(".home-screen")
    expect(page.locator("header.top #home-lang")).to_have_value("en")
    expect(page.locator(".tabbar")).to_contain_text("Settings")
    assert page.evaluate("document.documentElement.lang") == "en"
    page.set_viewport_size({"width": 360, "height": 740})
    box = page.locator("header.top #home-lang").bounding_box()
    assert box["x"] + box["width"] <= 360
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    page.reload()
    page.wait_for_selector(".home-screen")
    expect(page.locator("header.top #home-lang")).to_have_value("en")
    assert p.errors == []


def _scroll_down(page):
    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    page.wait_for_function("window.scrollY > 100")


def _give_xp(page, xp):
    """저장에 XP를 넣고 다시 연다(바구니 시험용)"""
    page.evaluate("""(xp) => { const k = 'invest-test.save'; const s = JSON.parse(localStorage.getItem(k));
        s.xp = xp; localStorage.setItem(k, JSON.stringify(s)); }""", xp)
    page.reload()
    page.wait_for_selector("#app[aria-busy=false]")


def _open_basket(page):
    page.locator('.tabbar [data-go="basket"]').click()
    page.wait_for_selector(".basket-screen")
    if page.locator(".basket-intro").count():
        page.locator(".basket-intro button").first.click()


def test_basket_tab_visible(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    expect(page.locator(".tabbar [data-go]")).to_have_count(5)
    _open_basket(page)
    expect(page.locator(".basket-row")).to_have_count(4)
    expect(page.locator(".basket-note")).to_contain_text("실제 시세가 아니에요")
    expect(page.locator(".basket-screen .guide")).to_have_count(1)
    assert not BAD.search(page.locator(".basket-screen").inner_text())
    assert p.errors == []


def test_basket_put_then_next_day_moves(open_page, invest_url):
    p = open_page(invest_url, clock=DAY1)
    page = p.page
    close_intro(page)
    home_ready(page)
    _give_xp(page, 120)
    _open_basket(page)
    page.locator('.basket-row[data-basket="hot"] .basket-put').click()
    page.locator('.modal button', has_text="100").click()
    expect(page.locator("#basket-total")).to_have_text("100.0")
    expect(page.locator(".statusbar .stat.xp b, .stat.xp b").first).to_have_text("120")
    page.clock.set_fixed_time(DAY2 + (DAY2 - DAY1))  # 이틀 뒤: 하루치(12-02)가 움직인다
    page.reload()
    page.wait_for_selector("#app[aria-busy=false]")
    _open_basket(page)
    assert page.locator("#basket-total").inner_text().strip() != "100.0"
    expect(page.locator(".basket-chart")).to_have_count(1)
    assert p.errors == []


def test_basket_tab_fits_320(open_page, invest_url):
    p = open_home(open_page, invest_url)
    page = p.page
    page.set_viewport_size({"width": 320, "height": 640})
    _open_basket(page)
    over = page.evaluate("(() => { const b = document.querySelector('.tabbar'); return b.scrollWidth - b.clientWidth; })()")
    assert over <= 1
    fits(page, "바구니 320")
    clear_of_tabbar(page, ".basket-row", "바구니")
    assert p.errors == []


def test_tab_again_scrolls_to_top(open_page, invest_url):
    """보고 있는 탭을 다시 누르면 맨 위로 올라간다(학습·실험실·사전·설정 모두)"""
    p = open_home(open_page, invest_url)
    page = p.page
    page.set_viewport_size({"width": 390, "height": 500})  # 짧은 화면이라 어느 탭이든 스크롤이 생긴다
    for tab, screen in (("home", ".home-screen"), ("labs", ".labs-screen"), ("basket", ".basket-screen"), ("glossary", ".glossary-screen"), ("settings", ".settings-screen")):
        page.locator(f'.tabbar [data-go="{tab}"]').click()
        page.wait_for_selector(screen)
        _scroll_down(page)
        page.locator(f'.tabbar [data-go="{tab}"]').click()
        page.wait_for_function("window.scrollY === 0", timeout=3000)
        expect(page.locator(screen)).to_be_visible()  # 다른 화면으로 가지 않는다
    assert p.errors == []


def test_labs_tab_inside_lab_returns_to_list(open_page, invest_url):
    """실험실 하나를 연 채 실험실 탭을 누르면 실험실 목록 맨 위로 돌아간다"""
    p = open_home(open_page, invest_url)
    page = p.page
    page.locator('.tabbar [data-go="labs"]').click()
    page.locator('.lab-card[data-lab="repay"]').click()
    page.wait_for_selector('.lab-screen[data-lab="repay"]')
    page.locator('.tabbar [data-go="labs"]').click()
    page.wait_for_selector(".labs-screen")
    assert page.evaluate("window.scrollY") == 0
    assert p.errors == []
