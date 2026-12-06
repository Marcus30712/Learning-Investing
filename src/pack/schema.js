// 팩 문제(item) 형식 점검. 앱이 불러올 때 망가진 문제를 건너뛰고,
// tools/check_pack.py 와 같은 규칙을 쓴다.

export const ITEM_TYPES = ["choice", "blank", "order", "truefalse", "match", "best", "speak"];
export const SPEAK_MODES = ["interview", "customer", "explain"];

const isStr = (v) => typeof v === "string" && v.trim() !== "";
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const strList = (v, min) => Array.isArray(v) && v.length >= min && v.every(isStr);

function srcErrors(src, sourceIds) {
  const list = Array.isArray(src) ? src : src === undefined || src === null ? [] : [src];
  if (list.length === 0) return ["src(출처)가 없어요"];
  const errs = [];
  for (const s of list) {
    if (!isObj(s) || !isStr(s.id) || !isStr(s.loc)) {
      errs.push("src는 {id, loc} 모양이어야 해요");
    } else if (!sourceIds.has(s.id)) {
      errs.push(`src의 출처 id「${s.id}」가 pack.json sources에 없어요`);
    }
  }
  return errs;
}

function answerIndex(item, count, errs) {
  if (!Number.isInteger(item.answer) || item.answer < 0 || item.answer >= count) {
    errs.push(`answer 번호가 범위 밖이에요 (0~${count - 1})`);
  }
}

import { ASOF_RE } from "../core/asof.js";

export function itemErrors(item, sourceIds) {
  if (!isObj(item)) return ["문제가 객체가 아니에요"];
  if (!ITEM_TYPES.includes(item.type)) return [`모르는 type: ${String(item.type)}`];
  const errs = [];
  const t = item.type;
  if (!isStr(item.concept)) errs.push("concept(주제 열쇠)가 없어요");
  if (!isStr(item.explain)) errs.push("explain(해설)이 없어요");
  errs.push(...srcErrors(item.src, sourceIds));

  if (t === "best") {
    if (!isStr(item.customer)) errs.push("customer(고객 말)가 없어요");
  } else if (!isStr(item.q)) {
    errs.push("q(문제 글)가 없어요");
  }

  if (t === "choice" || t === "best") {
    if (!strList(item.options, 2)) errs.push("options는 글 2개 이상의 배열이어야 해요");
    else answerIndex(item, item.options.length, errs);
  } else if (t === "blank") {
    if (!isStr(item.text) || item.text.split("___").length !== 2) {
      errs.push("text에 ___가 정확히 1개 있어야 해요");
    }
    if (!strList(item.chips, 2)) errs.push("chips는 글 2개 이상의 배열이어야 해요");
    else answerIndex(item, item.chips.length, errs);
  } else if (t === "order") {
    if (!strList(item.lines, 2)) errs.push("lines는 2줄 이상이어야 해요");
  } else if (t === "truefalse") {
    if (typeof item.answer !== "boolean") errs.push("answer는 true/false여야 해요");
  } else if (t === "match") {
    const p = item.pairs;
    if (!Array.isArray(p) || p.length < 2 || p.length > 5) {
      errs.push("pairs는 2~5쌍이어야 해요");
    } else if (!p.every((x) => Array.isArray(x) && x.length === 2 && isStr(x[0]) && isStr(x[1]))) {
      errs.push("pairs의 각 쌍은 [왼쪽, 오른쪽] 글이어야 해요");
    }
  } else if (t === "speak") {
    if (!SPEAK_MODES.includes(item.mode)) {
      errs.push('mode는 "interview", "customer", "explain" 중 하나여야 해요');
    } else if (item.mode === "customer") {
      if (!strList(item.model, 4) || item.model.length !== 4) {
        errs.push("customer 모드의 model은 4단계(공감·확인·안내·마무리) 배열이어야 해요");
      }
    } else if (!isStr(item.model)) {
      errs.push("model(모범 답안)이 없어요");
    }
    if (!strList(item.keys, 3) || item.keys.length !== 3) errs.push("keys는 핵심 3개여야 해요");
  }
  if (item.asOf !== undefined && !(typeof item.asOf === "string" && ASOF_RE.test(item.asOf))) {
    errs.push('asOf(기준일)는 "2026-12"처럼 써야 해요');
  }
  return errs;
}
