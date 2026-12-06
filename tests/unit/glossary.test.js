import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { searchTerms } from "../../src/glossary/search.js";
import { BANNED } from "../../src/guide/banned.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const TERMS = read("../../src/glossary/terms.json");
const PACK = read("../../data/packs/invest/pack.json");
const LESSONS = new Set(PACK.chapters.flatMap((c) => read(`../../data/packs/invest/${c.file}`).lessons.map((l) => l.id)));

test("검색: 빈 검색어면 전체", () => {
  assert.equal(searchTerms(TERMS, "").length, TERMS.length);
  assert.equal(searchTerms(TERMS, "   ").length, TERMS.length);
});

test("검색: 대소문자 무시, 낱말이 맞는 것이 먼저", () => {
  assert.equal(searchTerms(TERMS, "etf")[0].term, "ETF");
});

test("검색: 띄어쓰기 무시하고 다른 이름(aka)으로도 찾는다", () => {
  assert.ok(searchTerms(TERMS, "주당 순이익").some((t) => t.term === "EPS"));
});

test("검색: 없는 말이면 빈 목록", () => {
  assert.deepEqual(searchTerms(TERMS, "zzzz없는말"), []);
});

test("사전 데이터: 30개 이상, 낱말 중복 없음, 관련 레슨은 실제 레슨", () => {
  assert.ok(TERMS.length >= 30, String(TERMS.length));
  assert.equal(new Set(TERMS.map((t) => t.term)).size, TERMS.length);
  for (const t of TERMS) {
    assert.ok(t.term && t.def && Array.isArray(t.aka), t.term);
    assert.ok(LESSONS.has(t.lesson), `${t.term}: ${t.lesson}`);
  }
});

test("사전 데이터: 쓰지 않는 말이 없고, 세금·한도 숫자에는 기준일이 있다", () => {
  for (const t of TERMS) {
    const text = `${t.term} ${t.aka.join(" ")} ${t.def}`;
    for (const w of PACK.lint.banned) assert.ok(!text.includes(w), `${t.term}: ${w}`);
    for (const w of BANNED) assert.ok(!text.includes(w), `${t.term}: ${w}`);
    if (/\d/.test(text) && [...PACK.lint.dateWords, "세금", "과세"].some((w) => text.includes(w))) assert.equal(t.asOf, "2026-12", t.term);
  }
});

test("사전 데이터: 6~9장(돈 관리·신용·월급과 세금·금융사기)마다 관련 낱말이 3개 이상 있다", () => {
  for (const ch of ["6", "7", "8", "9"]) {
    const n = TERMS.filter((t) => t.lesson.startsWith(`${ch}-`)).length;
    assert.ok(n >= 3, `${ch}장 낱말 ${n}개`);
  }
});
