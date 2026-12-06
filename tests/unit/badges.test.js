import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGES, RULES, checkBadges, visibleBadges } from "../../src/reward/badges.js";
import { newSave, packProgress } from "../../src/save/save.js";

const IDS = ["first_lesson", "first_perfect", "chapter1_done", "first_speak_full", "review_10", "streak_7", "pack_complete", "second_pack", "basket_first", "basket_spread", "basket_hold_30", "basket_hold_100"];
const ctx = (o = {}) => ({ packId: "a", lessonCountByPack: { a: 3, b: 2 }, chapter1LessonIds: ["1-1", "1-2"], ...o });
const save = (fn) => { const s = newSave(); fn?.(s); return s; };

test("배지 12개, 한국어 이름·설명, RULES와 같은 id", () => {
  assert.deepEqual(BADGES.map((b) => b.id), IDS);
  assert.deepEqual(Object.keys(RULES).sort(), [...IDS].sort());
  for (const b of BADGES) { assert.match(b.name, /[가-힣]/); assert.match(b.desc, /[가-힣]/); }
});

test("빈 저장 → 배지 없음 (ctx가 없어도)", () => {
  assert.deepEqual(checkBadges(newSave(), ctx()), []);
  assert.deepEqual(checkBadges(newSave()), []);
});

test("first_lesson / first_perfect / first_speak_full / review_10 / streak_7", () => {
  assert.deepEqual(checkBadges(save((s) => { s.stats.lessons = 1; }), ctx()), ["first_lesson"]);
  assert.deepEqual(checkBadges(save((s) => { s.stats.perfect = 1; }), ctx()), ["first_perfect"]);
  assert.deepEqual(checkBadges(save((s) => { s.stats.speak_full = 1; }), ctx()), ["first_speak_full"]);
  assert.deepEqual(checkBadges(save((s) => { s.stats.review_items = 9; }), ctx()), []);
  assert.deepEqual(checkBadges(save((s) => { s.stats.review_items = 10; }), ctx()), ["review_10"]);
  assert.deepEqual(checkBadges(save((s) => { s.streak.best = 6; }), ctx()), []);
  assert.deepEqual(checkBadges(save((s) => { s.streak.best = 7; }), ctx()), ["streak_7"]);
});

test("chapter1_done: 이 회사의 1장 레슨을 모두 끝냈을 때만", () => {
  const some = save((s) => { packProgress(s, "a").completed_lessons = ["1-1"]; });
  assert.ok(!checkBadges(some, ctx()).includes("chapter1_done"));
  const all = save((s) => { packProgress(s, "a").completed_lessons = ["1-2", "1-1", "2-1"]; });
  assert.ok(checkBadges(all, ctx()).includes("chapter1_done"));
  // 다른 회사의 진도는 세지 않음
  const other = save((s) => { packProgress(s, "b").completed_lessons = ["1-1", "1-2"]; });
  assert.ok(!checkBadges(other, ctx()).includes("chapter1_done"));
  // 1장이 비어 있으면 받지 않음
  assert.ok(!checkBadges(all, ctx({ chapter1LessonIds: [] })).includes("chapter1_done"));
});

test("pack_complete: 한 회사의 모든 레슨을 끝냈을 때만 (레슨 수 0이면 아님)", () => {
  const s = save((x) => { packProgress(x, "a").completed_lessons = ["1-1", "1-2"]; });
  assert.ok(!checkBadges(s, ctx()).includes("pack_complete"));
  const full = save((x) => { packProgress(x, "a").completed_lessons = ["1-1", "1-2", "2-1"]; });
  assert.ok(checkBadges(full, ctx()).includes("pack_complete"));
  assert.ok(!checkBadges(full, ctx({ lessonCountByPack: { a: 0 } })).includes("pack_complete"));
  assert.ok(!checkBadges(full, ctx({ lessonCountByPack: {} })).includes("pack_complete"));
});

test("second_pack: 두 회사 이상에서 레슨을 끝냈을 때", () => {
  const one = save((s) => { packProgress(s, "a").completed_lessons = ["1-1"]; packProgress(s, "b"); });
  assert.ok(!checkBadges(one, ctx()).includes("second_pack"));
  const two = save((s) => { packProgress(s, "a").completed_lessons = ["1-1"]; packProgress(s, "b").completed_lessons = ["1-1"]; });
  assert.ok(checkBadges(two, ctx()).includes("second_pack"));
});

test("이미 가진 배지는 다시 돌려주지 않음", () => {
  const s = save((x) => { x.stats.lessons = 1; x.badges = ["first_lesson"]; });
  assert.deepEqual(checkBadges(s, ctx()), []);
});

test("배지 이름에 면접 준비용 낱말(회사)이 없다", async () => {
  const { BADGES } = await import("../../src/reward/badges.js");
  for (const b of BADGES) assert.doesNotMatch(`${b.name} ${b.desc}`, /회사|면접|지원자/, b.id);
});

const withBasket = (b) => save((s) => { s.basket = { ...s.basket, ...b, holdings: { ...s.basket.holdings, ...(b.holdings || {}) } }; });
const T = "2026-12-07";

test("basket_first: 처음 XP를 넣으면", () => {
  assert.equal(RULES.basket_first(newSave(), {}), false);
  assert.equal(RULES.basket_first(withBasket({ putIn: 10, holdings: { stock: 10 } }), {}), true);
});

test("basket_spread: 3개 이상이 각각 10% 이상", () => {
  assert.equal(RULES.basket_spread(withBasket({ putIn: 100, holdings: { stock: 40, bond: 30, cash: 30 } }), {}), true);
  assert.equal(RULES.basket_spread(withBasket({ putIn: 100, holdings: { stock: 85, bond: 10, cash: 5 } }), {}), false);
  assert.equal(RULES.basket_spread(newSave(), {}), false);
});

test("basket_hold: 날 수와 옮기기", () => {
  const b = withBasket({ putIn: 10, firstDay: "2026-11-01", holdings: { stock: 10 } });
  assert.equal(RULES.basket_hold_30(b, { today: T }), true);
  assert.equal(RULES.basket_hold_100(b, { today: T }), false);
  assert.equal(RULES.basket_hold_30(b, {}), false);
  const moved = withBasket({ putIn: 10, firstDay: "2026-01-01", lastMoveDay: "2026-12-01", holdings: { stock: 10 } });
  assert.equal(RULES.basket_hold_30(moved, { today: T }), false);
  assert.equal(RULES.basket_hold_100(withBasket({ putIn: 10, firstDay: "2026-01-01", holdings: { stock: 10 } }), { today: T }), true);
});

test("visibleBadges: 바구니가 꺼지면 바구니 배지를 숨긴다", () => {
  assert.equal(visibleBadges({ basket: true }).length, 12);
  assert.deepEqual(visibleBadges({}).map((b) => b.id), IDS.slice(0, 8));
});
