"""콘텐츠 점검기 시험. 규칙마다 최소 팩을 tmp에 만들어 오류·경고 문구를 확인한다."""
import copy
import json
import os
import subprocess
import sys

import pytest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import check_pack as cp  # noqa: E402

SRC = {"id": "manual", "loc": "3쪽"}


def mk(type_, **kw):
    d = {"type": type_, "concept": "c", "explain": "해설", "src": SRC}
    d.update(kw)
    return d


def choice(answer):
    return mk("choice", q="q", options=["a", "b", "c"], answer=answer)


def speak():
    return mk("speak", mode="interview", q="q", model="답", keys=["x", "y", "z"])


def good_items():
    return [
        choice(0), choice(1), choice(2),
        mk("truefalse", q="q", answer=True),
        mk("order", q="q", lines=["1", "2"]),
        speak(), speak(),
    ]


def good_lesson(lid="1-1", items=None):
    return {"id": lid, "title": "t", "goal": "g", "summary": ["a", "b"],
            "cards": [{"say": "설명", "src": SRC}],
            "items": items if items is not None else good_items()}


def write_pack(tmp_path, lessons=None, name="demo", pack_over=None, extra_files=None):
    d = tmp_path / name
    d.mkdir()
    pack = {"id": name, "name": "데모", "role": "역할", "summary": "요약", "lang": "ko",
            "version": "2026-12-01", "focus": ["a"],
            "sources": [{"id": "manual", "title": "매뉴얼", "kind": "pdf"}],
            "chapters": [{"id": 1, "title": "1장", "file": "ch1.json"}]}
    pack.update(pack_over or {})
    (d / "pack.json").write_text(json.dumps(pack, ensure_ascii=False), encoding="utf-8")
    ch = {"id": 1, "title": "1장", "lessons": lessons if lessons is not None else [good_lesson()]}
    (d / "ch1.json").write_text(json.dumps(ch, ensure_ascii=False), encoding="utf-8")
    for fname, txt in (extra_files or {}).items():
        (d / fname).write_text(txt, encoding="utf-8")
    return str(d)


def errs(path):
    return "\n".join(cp.check_pack(path).errors)


def warns(path):
    return "\n".join(cp.check_pack(path).warnings)


def lesson_with(item):
    return [good_lesson(items=good_items() + [item])]


def test_valid_pack_has_no_errors(tmp_path):
    r = cp.check_pack(write_pack(tmp_path))
    assert r.errors == [] and r.warnings == []


def test_bad_json(tmp_path):
    p = write_pack(tmp_path)
    open(os.path.join(p, "ch1.json"), "w").write("{oops")
    assert "JSON" in errs(p)


def test_missing_required_pack_field(tmp_path):
    p = write_pack(tmp_path)
    d = json.load(open(os.path.join(p, "pack.json"), encoding="utf-8"))
    del d["role"]
    json.dump(d, open(os.path.join(p, "pack.json"), "w", encoding="utf-8"), ensure_ascii=False)
    assert "role" in errs(p)


def test_unknown_type(tmp_path):
    assert "type" in errs(write_pack(tmp_path, lesson_with(mk("write", q="q"))))


def test_answer_out_of_range(tmp_path):
    assert "answer" in errs(write_pack(tmp_path, lesson_with(choice(5))))


def test_src_missing_and_unknown_id(tmp_path):
    bad = choice(0)
    del bad["src"]
    assert "src" in errs(write_pack(tmp_path, lesson_with(bad)))
    tmp2 = tmp_path / "x"
    tmp2.mkdir()
    bad2 = choice(0)
    bad2["src"] = {"id": "ghost", "loc": "1쪽"}
    assert "src" in errs(write_pack(tmp2, lesson_with(bad2)))


def test_src_array_ok(tmp_path):
    it = choice(1)
    it["src"] = [SRC, {"id": "manual", "loc": "5쪽"}]
    assert errs(write_pack(tmp_path, lesson_with(it))) == ""


def test_card_src_required(tmp_path):
    l = good_lesson()
    del l["cards"][0]["src"]
    assert "src" in errs(write_pack(tmp_path, [l]))


def test_speak_keys_mode_model(tmp_path):
    a = speak(); a["keys"] = ["x"]
    assert "keys" in errs(write_pack(tmp_path, lesson_with(a)))
    t2 = tmp_path / "b"; t2.mkdir()
    b = speak(); b["mode"] = "free"
    assert "mode" in errs(write_pack(t2, lesson_with(b)))
    t3 = tmp_path / "c"; t3.mkdir()
    c = speak(); c["mode"] = "customer"; c["model"] = ["1", "2", "3"]
    assert "model" in errs(write_pack(t3, lesson_with(c)))


def test_blank_needs_one_slot(tmp_path):
    b = mk("blank", q="q", text="빈칸 없음", chips=["a", "b"], answer=0)
    assert "___" in errs(write_pack(tmp_path, lesson_with(b)))


def test_match_pairs_range(tmp_path):
    m = mk("match", q="q", pairs=[["a", "1"]])
    assert "pairs" in errs(write_pack(tmp_path, lesson_with(m)))


def test_order_min_lines(tmp_path):
    o = mk("order", q="q", lines=["하나"])
    assert "lines" in errs(write_pack(tmp_path, lesson_with(o)))


def test_duplicate_lesson_id(tmp_path):
    assert "중복" in errs(write_pack(tmp_path, [good_lesson("1-1"), good_lesson("1-1")]))


def test_chapter_file_mismatch(tmp_path):
    p = write_pack(tmp_path, extra_files={"ch2.json": "{}"})
    assert "장 파일" in errs(p)
    t2 = tmp_path / "m"; t2.mkdir()
    p2 = write_pack(t2)
    os.remove(os.path.join(p2, "ch1.json"))
    assert "장 파일" in errs(p2)


def _two_chapter_pack(tmp_path, chapters, files):
    """장 두 개짜리 팩. chapters는 pack.json 목록, files는 {파일 이름: 장 내용}."""
    p = write_pack(tmp_path, pack_over={"chapters": chapters})
    os.remove(os.path.join(p, "ch1.json"))
    for fname, ch in files.items():
        with open(os.path.join(p, fname), "w", encoding="utf-8") as f:
            json.dump(ch, f, ensure_ascii=False)
    return p


def _ch(cid, title="장", lid=None):
    return {"id": cid, "title": title, "lessons": [good_lesson(lid or f"{cid}-1")]}


def test_two_good_chapters_pass(tmp_path):
    p = _two_chapter_pack(
        tmp_path,
        [{"id": 1, "title": "1장", "file": "ch1.json"}, {"id": 2, "title": "2장", "file": "ch2.json"}],
        {"ch1.json": _ch(1), "ch2.json": _ch(2)})
    assert errs(p) == ""


def test_chapter_title_required_in_pack_json(tmp_path):
    # 앱은 제목 없는 장을 조용히 빼므로 점검기가 막아야 한다
    p = write_pack(tmp_path, pack_over={"chapters": [{"id": 1, "file": "ch1.json"}]})
    assert "장 제목" in errs(p)
    t2 = tmp_path / "b"; t2.mkdir()
    p2 = write_pack(t2, pack_over={"chapters": [{"id": 1, "title": " ", "file": "ch1.json"}]})
    assert "장 제목" in errs(p2)


def test_chapter_title_required_in_chapter_file(tmp_path):
    p = write_pack(tmp_path)
    with open(os.path.join(p, "ch1.json"), "w", encoding="utf-8") as f:
        json.dump({"id": 1, "lessons": [good_lesson()]}, f, ensure_ascii=False)
    assert "[ch1.json] 장 제목" in errs(p)


def test_chapter_ids_must_be_1_to_n_in_order(tmp_path):
    # 1장이 없으면(또는 번호가 비면) 뒤의 장이 영영 잠긴다
    cases = [
        [2, 3],          # 1부터 시작하지 않음
        [1, 3],          # 빈 번호
        [2, 1],          # 순서가 뒤바뀜
        ["1", "2"],      # 글자 번호
        [None, None],    # 번호 없음
        [1, 1],          # 중복
    ]
    for n, ids in enumerate(cases):
        d = tmp_path / f"c{n}"; d.mkdir()
        p = _two_chapter_pack(
            d,
            [{"id": ids[0], "title": "가", "file": "ch1.json"}, {"id": ids[1], "title": "나", "file": "ch2.json"}],
            {"ch1.json": _ch(ids[0], lid="a-1"), "ch2.json": _ch(ids[1], lid="b-1")})
        assert "장 번호" in errs(p), ids


def test_load_os_error_is_reported(tmp_path):
    # 장 파일 자리에 폴더가 있으면(읽을 수 없는 파일) 오류 줄로 알린다
    p = write_pack(tmp_path)
    os.remove(os.path.join(p, "ch1.json"))
    os.mkdir(os.path.join(p, "ch1.json"))
    e = errs(p)
    assert "[ch1.json]" in e and "읽을 수 없어요" in e


def test_pack_id_must_match_folder(tmp_path):
    assert "id" in errs(write_pack(tmp_path, pack_over={"id": "other"}))


def test_example_flag_only_for_example_co(tmp_path):
    assert "example" in errs(write_pack(tmp_path, pack_over={"example": True}))


def test_all_answers_same_is_error(tmp_path):
    items = [choice(0), choice(0), choice(0), mk("truefalse", q="q", answer=True),
             mk("order", q="q", lines=["1", "2"]), speak()]
    assert "정답 번호가 모두 같음" in errs(write_pack(tmp_path, [good_lesson(items=items)]))


def test_five_items_is_warning_only(tmp_path):
    items = [choice(0), choice(1), mk("truefalse", q="q", answer=True), speak(), speak()]
    p = write_pack(tmp_path, [good_lesson(items=items)])
    assert errs(p) == "" and "문제 수" in warns(p)


def test_eleven_items_warns(tmp_path):
    items = good_items() + [choice(1)] * 4
    assert "문제 수" in warns(write_pack(tmp_path, [good_lesson(items=items)]))


def test_chapter_needs_two_speak(tmp_path):
    items = good_items()[:6]
    items[5] = mk("truefalse", q="q", answer=False)
    p = write_pack(tmp_path, [good_lesson(items=items)])
    assert errs(p) == "" and "speak" in warns(p)


def test_cli_exit_codes_and_output(tmp_path):
    ok = write_pack(tmp_path)
    r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check_pack.py"), ok],
                       capture_output=True, text=True)
    assert r.returncode == 0 and "오류 0 · 경고 0" in r.stdout
    t2 = tmp_path / "bad"; t2.mkdir()
    bad = write_pack(t2, lesson_with(choice(9)))
    r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check_pack.py"), bad],
                       capture_output=True, text=True)
    assert r.returncode == 1 and "오류 1" in r.stdout and "1-1" in r.stdout


def test_example_company_passes():
    # 고정된 시험용 사본(사용자가 data/packs/example-co를 지워도 그대로)
    r = cp.check_pack(os.path.join(ROOT, "tests", "fixtures", "packs-example", "example-co"))
    assert r.errors == [] and r.warnings == []


def _real_packs():
    d = os.path.join(ROOT, "data", "packs")
    if not os.path.isdir(d):
        return []
    return sorted(x for x in os.listdir(d) if os.path.isfile(os.path.join(d, x, "pack.json")))


# 엔진 시험이 아니라 내용 점검: data/packs의 회사 팩은 모두 오류가 없어야 한다(경고는 괜찮음)
@pytest.mark.parametrize("slug", _real_packs())
def test_real_packs_have_no_errors(slug):
    r = cp.check_pack(os.path.join(ROOT, "data", "packs", slug))
    assert r.errors == [], "\n".join(r.errors)


def test_speak_explain_mode(tmp_path):
    a = speak(); a["mode"] = "explain"
    assert not errs(write_pack(tmp_path, lesson_with(a)))
    t2 = tmp_path / "b"; t2.mkdir()
    b = speak(); b["mode"] = "explain"; b["model"] = ["1", "2"]
    assert "model" in errs(write_pack(t2, lesson_with(b)))


LINT = {"lint": {"banned": ["무조건"], "dateWords": ["비과세"]}}


def test_asof_format(tmp_path):
    a = choice(0); a["asOf"] = "2026/12"
    assert "asOf" in errs(write_pack(tmp_path, lesson_with(a)))


def test_lint_banned_word(tmp_path):
    lesson = good_lesson(lid="1-7")
    lesson["cards"] = [{"say": "무조건 사요", "src": SRC}]
    e = errs(write_pack(tmp_path, [lesson], pack_over=LINT))
    assert "무조건" in e and "1-7" in e


def test_lint_banned_word_in_item(tmp_path):
    a = choice(0); a["explain"] = "이건 무조건이에요"
    assert "무조건" in errs(write_pack(tmp_path, lesson_with(a), pack_over=LINT))


def test_lint_date_word_needs_asof(tmp_path):
    lesson = good_lesson()
    lesson["cards"] = [{"say": "비과세 한도는 200만 원", "src": SRC}]
    assert "asOf" in errs(write_pack(tmp_path, [lesson], pack_over=LINT))
    t2 = tmp_path / "b"; t2.mkdir()
    lesson["cards"] = [{"say": "비과세 한도는 200만 원", "src": SRC, "asOf": "2026-12"}]
    assert not errs(write_pack(t2, [lesson], pack_over=LINT))


def test_lint_date_word_without_number_is_fine(tmp_path):
    lesson = good_lesson()
    lesson["cards"] = [{"say": "비과세라는 말을 알아봐요", "src": SRC}]
    assert not errs(write_pack(tmp_path, [lesson], pack_over=LINT))


def test_no_lint_example_pack_still_clean():
    assert cp.check_pack(os.path.join(ROOT, "tests", "fixtures", "packs-example", "example-co")).errors == []


def test_lesson_lab_must_be_known(tmp_path):
    ok = good_lesson(); ok["lab"] = "compound"
    assert not errs(write_pack(tmp_path, [ok]))
    t2 = tmp_path / "b"; t2.mkdir()
    bad = good_lesson(); bad["lab"] = "x"
    assert "lab" in errs(write_pack(t2, [bad]))


def test_lab_ids_match_app():
    src = open(os.path.join(ROOT, "src", "labs", "view.js"), encoding="utf-8").read()
    import re as _re
    js = _re.search(r"LAB_IDS = \[([^\]]*)\]", src).group(1)
    assert cp.LAB_IDS == _re.findall(r'"([a-z]+)"', js)


def test_invest_pack_bans_every_guide_word():
    """한여름 대사에서 막는 말(src/guide/banned.js)은 투자 팩 lint.banned에도 모두 있다"""
    import re as _re
    src = open(os.path.join(ROOT, "src", "guide", "banned.js"), encoding="utf-8").read()
    words = _re.findall(r'"([^"]+)"', src.split("BANNED = [")[1].split("];")[0])
    pack = json.load(open(os.path.join(ROOT, "data", "packs", "invest", "pack.json"), encoding="utf-8"))
    assert words and set(words) <= set(pack["lint"]["banned"])


def test_lint_checks_summary_and_lesson_asof(tmp_path):
    """요약(summary)·짝(pairs)·핵심(keys)도 점검하고, 레슨의 asOf가 요약의 기준일이 된다"""
    lesson = good_lesson(lid="1-3")
    lesson["summary"] = ["비과세 한도는 200만 원이에요"]
    e = errs(write_pack(tmp_path, [lesson], pack_over=LINT))
    assert "asOf" in e and "요약" in e
    t2 = tmp_path / "b"; t2.mkdir()
    lesson["asOf"] = "2026-12"
    assert not errs(write_pack(t2, [lesson], pack_over=LINT))
    t3 = tmp_path / "c"; t3.mkdir()
    m = mk("match", q="q", pairs=[["무조건", "a"], ["b", "c"]])
    assert "무조건" in errs(write_pack(t3, lesson_with(m), pack_over=LINT))


def test_invest_pack_dates_rule_words():
    """투자 팩의 기준일 낱말에 법인세·감면·위험자산이 들어 있다"""
    pack = json.load(open(os.path.join(ROOT, "data", "packs", "invest", "pack.json"), encoding="utf-8"))
    assert {"법인세", "감면", "위험자산"} <= set(pack["lint"]["dateWords"])


def test_new_labs_goal_and_repay_allowed(tmp_path):
    for lab in ("goal", "repay"):
        ok = good_lesson(); ok["lab"] = lab
        assert "lab" not in errs(write_pack(tmp_path, [ok], name=lab)), lab


def test_invest_pack_dates_money_basics_words():
    """6~9장의 보험료율·최고금리·소득공제·요율 숫자도 기준일을 붙이게 한다"""
    pack = json.load(open(os.path.join(ROOT, "data", "packs", "invest", "pack.json"), encoding="utf-8"))
    assert {"보험료율", "최고금리", "소득공제", "요율"} <= set(pack["lint"]["dateWords"])
