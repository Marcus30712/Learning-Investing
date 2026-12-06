#!/usr/bin/env python3
"""회사 팩 점검기 (설계 6-6).

실행: python3 tools/check_pack.py <slug>        data/packs/<slug>/ 를 점검
      python3 tools/check_pack.py <폴더 경로>     폴더를 직접 점검
오류가 하나라도 있으면 종료 코드 1, 경고만 있으면 0.
문제(item) 규칙은 src/pack/schema.js 의 itemErrors 와 같다. 표준 라이브러리만 쓴다.
"""

import json
import os
import re
import sys
from dataclasses import dataclass, field

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PACKS_DIR = os.path.join(ROOT, "data", "packs")

ITEM_TYPES = ["choice", "blank", "order", "truefalse", "match", "best", "speak"]
SPEAK_MODES = ["interview", "customer", "explain"]
ASOF_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
LAB_IDS = ["compound", "dca", "leverage", "recovery", "isa", "pension", "goal", "repay"]
TEXT_KEYS = ("say", "q", "text", "customer", "explain", "options", "model", "chips", "lines", "pairs", "keys")
PACK_REQUIRED = ["id", "name", "role", "summary", "lang", "version", "focus", "sources", "chapters"]
MIN_ITEMS, MAX_ITEMS = 6, 10
MIN_SPEAK_PER_CHAPTER = 2


@dataclass
class Report:
    errors: list = field(default_factory=list)
    warnings: list = field(default_factory=list)


def _str(v):
    return isinstance(v, str) and v.strip() != ""


def _strs(v, minimum):
    return isinstance(v, list) and len(v) >= minimum and all(_str(x) for x in v)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def src_errors(src, source_ids):
    if src is None:
        lst = []
    else:
        lst = src if isinstance(src, list) else [src]
    if not lst:
        return ["src(출처)가 없어요"]
    errs = []
    for s in lst:
        if not isinstance(s, dict) or not _str(s.get("id")) or not _str(s.get("loc")):
            errs.append("src는 {id, loc} 모양이어야 해요")
        elif s["id"] not in source_ids:
            errs.append(f"src의 출처 id「{s['id']}」가 pack.json sources에 없어요")
    return errs


def _answer_index(item, count, errs):
    a = item.get("answer")
    if not _is_int(a) or a < 0 or a >= count:
        errs.append(f"answer 번호가 범위 밖이에요 (0~{count - 1})")


def item_errors(item, source_ids):
    if not isinstance(item, dict):
        return ["문제가 객체가 아니에요"]
    t = item.get("type")
    if t not in ITEM_TYPES:
        return [f"모르는 type: {t}"]
    errs = []
    if not _str(item.get("concept")):
        errs.append("concept(주제 열쇠)가 없어요")
    if not _str(item.get("explain")):
        errs.append("explain(해설)이 없어요")
    errs += src_errors(item.get("src"), source_ids)

    if t == "best":
        if not _str(item.get("customer")):
            errs.append("customer(고객 말)가 없어요")
    elif not _str(item.get("q")):
        errs.append("q(문제 글)가 없어요")

    if t in ("choice", "best"):
        if not _strs(item.get("options"), 2):
            errs.append("options는 글 2개 이상의 배열이어야 해요")
        else:
            _answer_index(item, len(item["options"]), errs)
    elif t == "blank":
        text = item.get("text")
        if not _str(text) or text.count("___") != 1:
            errs.append("text에 ___가 정확히 1개 있어야 해요")
        if not _strs(item.get("chips"), 2):
            errs.append("chips는 글 2개 이상의 배열이어야 해요")
        else:
            _answer_index(item, len(item["chips"]), errs)
    elif t == "order":
        if not _strs(item.get("lines"), 2):
            errs.append("lines는 2줄 이상이어야 해요")
    elif t == "truefalse":
        if not isinstance(item.get("answer"), bool):
            errs.append("answer는 true/false여야 해요")
    elif t == "match":
        p = item.get("pairs")
        if not isinstance(p, list) or len(p) < 2 or len(p) > 5:
            errs.append("pairs는 2~5쌍이어야 해요")
        elif not all(isinstance(x, list) and len(x) == 2 and _str(x[0]) and _str(x[1]) for x in p):
            errs.append("pairs의 각 쌍은 [왼쪽, 오른쪽] 글이어야 해요")
    elif t == "speak":
        mode = item.get("mode")
        if mode not in SPEAK_MODES:
            errs.append('mode는 "interview", "customer", "explain" 중 하나여야 해요')
        elif mode == "customer":
            m = item.get("model")
            if not _strs(m, 4) or len(m) != 4:
                errs.append("customer 모드의 model은 4단계(공감·확인·안내·마무리) 배열이어야 해요")
        elif not _str(item.get("model")):
            errs.append("model(모범 답안)이 없어요")
        k = item.get("keys")
        if not _strs(k, 3) or len(k) != 3:
            errs.append("keys는 핵심 3개여야 해요")
    return errs


def _load(path, errors, label):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return None
    except (json.JSONDecodeError, UnicodeDecodeError) as e:
        errors.append(f"[{label}] JSON 형식 오류: {e}")
        return None
    except OSError as e:
        errors.append(f"[{label}] 파일을 읽을 수 없어요: {e.strerror or e}")
        return None


def _texts(obj):
    """카드·문제에서 사람이 읽는 글을 모두 모은다."""
    out = []
    for k in TEXT_KEYS:
        v = obj.get(k)
        if isinstance(v, str):
            out.append(v)
        elif isinstance(v, list):
            for x in v:
                if isinstance(x, str):
                    out.append(x)
                elif isinstance(x, list):
                    out += [y for y in x if isinstance(y, str)]
    return " ".join(out)


def asof_errors(obj):
    v = obj.get("asOf")
    if v is not None and not (isinstance(v, str) and ASOF_RE.match(v)):
        return ['asOf(기준일)는 "2026-12"처럼 써야 해요']
    return []


def lint_errors(obj, lint):
    """pack.json의 lint 규칙: 금지어, 기준일이 필요한 낱말."""
    if not isinstance(lint, dict):
        return []
    errs = []
    text = _texts(obj)
    for w in lint.get("banned") or []:
        if isinstance(w, str) and w and w in text:
            errs.append(f"쓰지 않는 말「{w}」이 있어요")
    words = [w for w in lint.get("dateWords") or [] if isinstance(w, str) and w]
    if "asOf" not in obj and re.search(r"\d", text):
        hit = next((w for w in words if w in text), None)
        if hit:
            errs.append(f"「{hit}」 숫자가 있어서 기준일(asOf)이 필요해요")
    return errs


def _lesson_errors(lesson, source_ids, lint=None):
    """레슨 하나의 (오류, 경고)를 돌려준다."""
    errs, warns = [], []
    for key in ("id", "title", "goal"):
        if not _str(lesson.get(key)):
            errs.append(f"{key} 칸이 없어요")
    errs += asof_errors(lesson)
    head = {"asOf": lesson["asOf"]} if "asOf" in lesson else {}
    head["say"] = " ".join(x for x in [lesson.get("title"), lesson.get("goal")] + list(lesson.get("summary") or [])
                           if isinstance(x, str))
    errs += [f"제목·목표·요약: {e}" for e in lint_errors(head, lint)]
    if "lab" in lesson and lesson["lab"] not in LAB_IDS:
        errs.append(f"lab은 {', '.join(LAB_IDS)} 중 하나여야 해요")
    if not _strs(lesson.get("summary"), 1):
        errs.append("summary는 글 1줄 이상의 배열이어야 해요")
    cards = lesson.get("cards")
    if not isinstance(cards, list) or not cards:
        errs.append("cards가 비어 있어요")
    else:
        for i, c in enumerate(cards, 1):
            if not isinstance(c, dict) or not _str(c.get("say")):
                errs.append(f"카드 {i}: say가 없어요")
                continue
            errs += [f"카드 {i}: {e}" for e in src_errors(c.get("src"), source_ids)]
            errs += [f"카드 {i}: {e}" for e in asof_errors(c) + lint_errors(c, lint)]
    items = lesson.get("items")
    if not isinstance(items, list):
        errs.append("items가 배열이 아니에요")
        return errs, warns
    for i, it in enumerate(items, 1):
        errs += [f"문제 {i}: {e}" for e in item_errors(it, source_ids)]
        if isinstance(it, dict):
            errs += [f"문제 {i}: {e}" for e in asof_errors(it) + lint_errors(it, lint)]
    if len(items) < MIN_ITEMS or len(items) > MAX_ITEMS:
        warns.append(f"문제 수 {len(items)}개 (권장 {MIN_ITEMS}~{MAX_ITEMS}개)")
    nums = [it["answer"] for it in items
            if isinstance(it, dict) and it.get("type") in ("choice", "blank", "best") and _is_int(it.get("answer"))]
    if len(nums) >= 3 and len(set(nums)) == 1:
        errs.append(f"정답 번호가 모두 같음 (전부 {nums[0]})")
    return errs, warns


def check_pack(path):
    """path는 팩 폴더이거나 data/packs 아래 slug."""
    rep = Report()
    if not os.path.isdir(path):
        alt = os.path.join(PACKS_DIR, path)
        if os.path.isdir(alt):
            path = alt
        else:
            rep.errors.append(f"[팩] 폴더를 찾을 수 없어요: {path}")
            return rep
    path = os.path.abspath(path)
    slug = os.path.basename(path)

    pack = _load(os.path.join(path, "pack.json"), rep.errors, "pack.json")
    if pack is None:
        if not any("pack.json" in e for e in rep.errors):
            rep.errors.append("[pack.json] 파일이 없어요")
        return rep
    if not isinstance(pack, dict):
        rep.errors.append("[pack.json] 최상위가 객체가 아니에요")
        return rep

    for key in PACK_REQUIRED:
        if key not in pack or pack[key] in (None, "", []):
            rep.errors.append(f"[pack.json] {key} 칸이 없어요")
    if pack.get("id") and pack["id"] != slug:
        rep.errors.append(f"[pack.json] id「{pack['id']}」가 폴더 이름「{slug}」과 달라요")
    if pack.get("example") is True and slug != "example-co":
        rep.errors.append("[pack.json] example: true 는 example-co 팩에만 쓸 수 있어요")

    source_ids = set()
    sources = pack.get("sources")
    for s in sources if isinstance(sources, list) else []:
        if not isinstance(s, dict) or not _str(s.get("id")) or not _str(s.get("title")):
            rep.errors.append("[pack.json] sources의 각 항목에는 id와 title이 있어야 해요")
        elif s["id"] in source_ids:
            rep.errors.append(f"[pack.json] 출처 id「{s['id']}」가 중복이에요")
        else:
            source_ids.add(s["id"])

    chapters = pack.get("chapters")
    listed = set()
    seen_lessons = {}
    # 앱은 1장을 끝내야 다른 장을 연다. 번호가 1..N이 아니면 뒤 장이 영영 잠긴다
    chapter_list = chapters if isinstance(chapters, list) else []
    ids = [ch.get("id") if isinstance(ch, dict) else None for ch in chapter_list]
    if chapter_list and not (all(_is_int(i) for i in ids) and ids == list(range(1, len(ids) + 1))):
        shown = ", ".join(json.dumps(i, ensure_ascii=False) for i in ids)
        rep.errors.append(f"[pack.json] 장 번호(id)는 1부터 빈틈없이 차례로 된 정수여야 해요 (지금: {shown})")
    for n, ch in enumerate(chapter_list, 1):
        if isinstance(ch, dict) and not _str(ch.get("title")):
            rep.errors.append(f"[pack.json] chapters {n}번째 항목에 장 제목(title)이 없어요")
    for ch in chapter_list:
        if not isinstance(ch, dict) or not _str(ch.get("file")):
            rep.errors.append("[pack.json] chapters의 각 항목에는 file이 있어야 해요")
            continue
        fname = ch["file"]
        listed.add(fname)
        data = _load(os.path.join(path, fname), rep.errors, fname)
        if data is None:
            if not any(f"[{fname}]" in e for e in rep.errors):
                rep.errors.append(f"[{fname}] 장 파일이 없어요 (pack.json 목록에는 있음)")
            continue
        if not isinstance(data, dict) or not isinstance(data.get("lessons"), list):
            rep.errors.append(f"[{fname}] lessons 배열이 없어요")
            continue
        if data.get("id") != ch.get("id"):
            rep.errors.append(f"[{fname}] 장 id가 pack.json과 달라요")
        if not _str(data.get("title")):
            rep.errors.append(f"[{fname}] 장 제목(title)이 없어요")
        speak_count = 0
        for n, lesson in enumerate(data["lessons"], 1):
            if not isinstance(lesson, dict):
                rep.errors.append(f"[{fname} 레슨 {n}] 객체가 아니에요")
                continue
            lid = lesson.get("id", f"#{n}")
            label = f"{fname} 레슨 {lid}"
            e, w = _lesson_errors(lesson, source_ids, pack.get("lint"))
            rep.errors += [f"[{label}] {x}" for x in e]
            rep.warnings += [f"[{label}] {x}" for x in w]
            if _str(lesson.get("id")):
                if lesson["id"] in seen_lessons:
                    rep.errors.append(f"[{label}] 레슨 id 중복 (이미 {seen_lessons[lesson['id']]}에 있음)")
                else:
                    seen_lessons[lesson["id"]] = fname
            speak_count += sum(1 for it in lesson.get("items") or []
                               if isinstance(it, dict) and it.get("type") == "speak")
        if speak_count < MIN_SPEAK_PER_CHAPTER:
            rep.warnings.append(f"[{fname}] speak 문제가 {speak_count}개예요 (장마다 {MIN_SPEAK_PER_CHAPTER}개 이상 권장)")

    for fname in sorted(os.listdir(path)):
        if fname.startswith("ch") and fname.endswith(".json") and fname not in listed:
            rep.errors.append(f"[{fname}] 장 파일이 pack.json 목록에 없어요")
    return rep


def main(argv):
    if len(argv) != 2:
        print("사용법: python3 tools/check_pack.py <slug 또는 폴더>")
        return 2
    rep = check_pack(argv[1])
    print(f"오류 {len(rep.errors)} · 경고 {len(rep.warnings)}")
    for e in rep.errors:
        print(f"  오류 {e}")
    for w in rep.warnings:
        print(f"  경고 {w}")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
