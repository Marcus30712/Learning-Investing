import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTS, CHEST_XP, pickQuests, ensureQuests, tick } from "../../src/reward/quests.js";
import { newSave, packProgress } from "../../src/save/save.js";

const T = "2026-12-01";
const withReview = () => {
  const s = newSave();
  packProgress(s, "a").review.push({ lessonId: "1-1", index: 0, due: T, step: 1, streak: 0 });
  return s;
};
const dates = (n, start = "2026-01-01") => {
  const d = new Date(start + "T00:00:00Z");
  return Array.from({ length: n }, () => { const o = d.toISOString().slice(0, 10); d.setUTCDate(d.getUTCDate() + 1); return o; });
};

test("QUESTS 표: id·사건·목표·XP 보상", () => {
  assert.deepEqual(QUESTS.map((q) => [q.id, q.key, q.goal, q.reward]), [
    ["q_lessons2", "lesson", 2, 5],
    ["q_xp20", "xp", 20, 5],
    ["q_speak3", "speak_full", 3, 8],
    ["q_review3", "review", 3, 5],
    ["q_perfect", "perfect", 1, 8],
  ]);
  for (const q of QUESTS) assert.match(q.name, /[가-힣]/);
  assert.equal(CHEST_XP, 10);
});

test("pickQuests: 같은 날짜는 같은 3개, 서로 다름", () => {
  const s = withReview();
  const a = pickQuests(T, s);
  assert.deepEqual(a, pickQuests(T, s));
  assert.equal(new Set(a).size, 3);
  assert.ok(new Set(dates(30).map((d) => pickQuests(d, s).join(","))).size > 3);
});

test("pickQuests: 어느 회사에도 복습할 것이 없으면 q_review3 안 뽑음, 있으면 뽑힐 수 있음", () => {
  for (const d of dates(365)) assert.ok(!pickQuests(d, newSave()).includes("q_review3"));
  assert.ok(dates(365).some((d) => pickQuests(d, withReview()).includes("q_review3")));
});

test("ensureQuests: 오늘 것은 그대로, 날짜가 바뀌면 새로 뽑고 진행·상자 초기화", () => {
  const s0 = newSave();
  const s1 = ensureQuests(s0, T);
  assert.equal(s1.quests.date, T);
  assert.equal(s1.quests.ids.length, 3);
  assert.equal(s1.quests.chest, false);
  assert.equal(ensureQuests(s1, T), s1);
  const old = { ...s1, quests: { date: "2026-11-30", ids: ["q_xp20"], progress: { q_xp20: 20 }, done: ["q_xp20"], chest: true } };
  const s2 = ensureQuests(old, T);
  assert.equal(s2.quests.date, T);
  assert.deepEqual(s2.quests.ids, pickQuests(T, old));
  assert.deepEqual(s2.quests.done, []);
  assert.deepEqual(s2.quests.progress, {});
  assert.equal(s2.quests.chest, false);
});

test("tick: 입력을 안 바꾸고, 첫 사건에 오늘 퀘스트를 만든다", () => {
  const s0 = newSave();
  const snap = JSON.stringify(s0);
  const r = tick(s0, "xp", T, 3);
  assert.equal(JSON.stringify(s0), snap);
  assert.equal(r.save.quests.date, T);
  assert.equal(r.xp, 0);
});

const fixed = (ids = ["q_xp20", "q_lessons2", "q_perfect"]) => ({ ...newSave(), quests: { date: T, ids, progress: {}, done: [], chest: false } });

test("tick: 진행 → 끝나면 한 번만 보상 XP, 저장의 xp는 건드리지 않음", () => {
  let r = tick(fixed(), "xp", T, 15);
  assert.deepEqual(r.finished, []);
  assert.equal(r.save.quests.progress.q_xp20, 15);
  r = tick(r.save, "xp", T, 10);
  assert.deepEqual(r.finished, ["q_xp20"]);
  assert.equal(r.xp, 5);
  assert.equal(r.save.xp, 0);
  r = tick(r.save, "xp", T, 10);
  assert.deepEqual(r.finished, []);
  assert.equal(r.xp, 0);
  assert.equal(tick(r.save, "review", T).xp, 0);
});

test("tick: 세 개를 다 끝내면 상자 XP 10이 한 번만", () => {
  let s = fixed();
  let chests = 0, xp = 0;
  for (const [key, n] of [["xp", 20], ["lesson", 2], ["perfect", 1]]) {
    const r = tick(s, key, T, n);
    s = r.save; xp += r.xp; if (r.chest) chests++;
  }
  assert.equal(chests, 1);
  assert.equal(s.quests.chest, true);
  assert.equal(xp, 5 + 5 + 8 + CHEST_XP);
  const r = tick(s, "xp", T, 50);
  assert.equal(r.chest, false);
  assert.equal(r.xp, 0);
});

test("tick: 날짜가 바뀌면 새로 뽑고, 하루 앞선 저장(시계 되돌림)은 집계하지 않음", () => {
  const old = { ...newSave(), quests: { date: "2026-11-30", ids: ["q_xp20", "q_lessons2", "q_perfect"], progress: { q_xp20: 20 }, done: ["q_xp20"], chest: true } };
  const r = tick(old, "lesson", T);
  assert.equal(r.save.quests.date, T);
  assert.equal(r.save.quests.chest, false);
  const ahead = { ...newSave(), quests: { date: "2026-12-02", ids: ["q_xp20", "q_lessons2", "q_perfect"], progress: {}, done: [], chest: false } };
  const r2 = tick(ahead, "xp", T, 99);
  assert.equal(r2.save.quests.date, "2026-12-02");
  assert.deepEqual(r2.save.quests.progress, {});
  assert.equal(r2.xp, 0);
});

test("tick: 양이 이상하면(0·음수·NaN) 집계하지 않음", () => {
  for (const n of [0, -1, NaN, "3"]) assert.deepEqual(tick(fixed(), "xp", T, n).save.quests.progress, {});
});
