import { test } from "node:test";
import assert from "node:assert/strict";
import { finishLesson, finishReview } from "../../src/reward/finish.js";
import { lessonReward, reviewReward } from "../../src/core/rules.js";
import { newSave, packProgress } from "../../src/save/save.js";

const NOW = new Date(2026, 11, 1, 10, 0);
const T = "2026-12-01";
const ctx = { packId: "a", lessonCountByPack: { a: 2 }, chapter1LessonIds: ["1-1", "1-2"] };
const info = (o = {}) => ({ lessonId: "1-1", perfect: true, weak: [], speakRatings: {}, updated: null, ...o });
const frozen = (s) => JSON.stringify(s);

test("finishLesson: 첫 완료 → 진도·XP·통계·배지, 입력은 그대로", () => {
  const s0 = newSave();
  const snap = frozen(s0);
  const { save, gained } = finishLesson(s0, "a", info(), NOW, ctx);
  assert.equal(frozen(s0), snap);
  const r = lessonReward({ firstTime: true, perfect: true, hintFreeWrite: false, isExam: false });
  assert.deepEqual(save.packs.a.completed_lessons, ["1-1"]);
  assert.equal(save.stats.lessons, 1);
  assert.equal(save.stats.perfect, 1);
  assert.ok(save.xp >= r.xp);
  assert.ok(gained.xp >= r.xp);
  assert.equal(gained.xp, save.xp);
  assert.ok(save.badges.includes("first_lesson") && save.badges.includes("first_perfect"));
  assert.deepEqual(gained.badges.sort(), ["first_lesson", "first_perfect"]);
  assert.equal(save.streak.todayDate, T);
  assert.equal(save.quests.date, T);
});

test("finishLesson: 해당 회사 진도만 바뀐다", () => {
  const s0 = newSave();
  packProgress(s0, "b").completed_lessons.push("9-9");
  const { save } = finishLesson(s0, "a", info(), NOW, ctx);
  assert.deepEqual(save.packs.b, s0.packs.b);
  assert.deepEqual(save.packs.a.completed_lessons, ["1-1"]);
});

test("finishLesson: 다시 하기는 고정 XP, 완료 목록 중복 없음", () => {
  const first = finishLesson(newSave(), "a", info(), NOW, ctx).save;
  const { save } = finishLesson(first, "a", info(), NOW, ctx);
  assert.deepEqual(save.packs.a.completed_lessons, ["1-1"]);
  assert.equal(save.stats.lessons, 2);
  const again = lessonReward({ firstTime: false, perfect: true, hintFreeWrite: false, isExam: false });
  assert.ok(save.xp - first.xp >= again.xp);
});

test("finishLesson: 완벽하지 않으면 보너스 없음, 약한 개념 기록", () => {
  const { save } = finishLesson(newSave(), "a", info({ perfect: false, weak: ["환불"] }), NOW, ctx);
  assert.equal(save.stats.perfect, 0);
  assert.equal(save.packs.a.weak_concepts["환불"], 3);
  assert.ok(!save.badges.includes("first_perfect"));
});

test("finishLesson: 말해 보기 평가가 복습 목록에 반영 (none 포함), full은 통계", () => {
  const { save } = finishLesson(newSave(), "a", info({ speakRatings: { 2: "none", 4: "partial", 5: "full" } }), NOW, ctx);
  const q = save.packs.a.review;
  assert.deepEqual(q.map((e) => [e.lessonId, e.index, e.step, e.due]).sort((x, y) => x[1] - y[1]), [
    ["1-1", 2, 2, "2026-12-02"],
    ["1-1", 4, 1, "2026-12-02"],
    ["1-1", 5, 1, "2026-12-04"],
  ]);
  assert.equal(save.stats.speak_full, 1);
  assert.ok(save.badges.includes("first_speak_full"));
});

test("finishLesson: 다 말하면 복습 목록에서 빠지는 쪽으로 진행 (full 두 번)", () => {
  let s = finishLesson(newSave(), "a", info({ speakRatings: { 1: "none" } }), NOW, ctx).save;
  s = finishLesson(s, "a", info({ speakRatings: { 1: "full" } }), NOW, ctx).save;
  s = finishLesson(s, "a", info({ speakRatings: { 1: "full" } }), NOW, ctx).save;
  assert.deepEqual(s.packs.a.review, []);
  assert.equal(s.stats.speak_full, 2);
});

test("finishLesson: updated가 있으면 새 내용 점을 지운다(seen_updates 기록)", () => {
  const { save } = finishLesson(newSave(), "a", info({ updated: "2026-11-20" }), NOW, ctx);
  assert.equal(save.packs.a.seen_updates["1-1"], "2026-11-20");
  const none = finishLesson(newSave(), "a", info({ updated: null }), NOW, ctx).save;
  assert.deepEqual(none.packs.a.seen_updates, {});
});

test("finishLesson: 퀘스트가 집계되고 보상 XP가 더해진다", () => {
  const s0 = { ...newSave(), quests: { date: T, ids: ["q_perfect", "q_xp20", "q_lessons2"], progress: {}, done: [], chest: false } };
  const { save, gained } = finishLesson(s0, "a", info(), NOW, ctx);
  assert.ok(save.quests.done.includes("q_perfect"));
  assert.ok(gained.quests.includes("q_perfect"));
  const lesson = lessonReward({ firstTime: true, perfect: true, hintFreeWrite: false, isExam: false }).xp;
  assert.ok(save.xp >= lesson + 8);
  assert.equal(gained.xp, save.xp);
});

test("finishLesson: 날짜가 바뀌면 퀘스트를 새로 뽑는다", () => {
  const s0 = { ...newSave(), quests: { date: "2026-11-30", ids: ["q_xp20"], progress: { q_xp20: 20 }, done: ["q_xp20"], chest: true } };
  const { save } = finishLesson(s0, "a", info(), NOW, ctx);
  assert.equal(save.quests.date, T);
  assert.equal(save.quests.ids.length, 3);
});

test("finishLesson: 레벨업이면 gained.level, 아니면 없음", () => {
  const up = finishLesson({ ...newSave(), xp: 25 }, "a", info(), NOW, ctx);
  assert.equal(up.gained.level.from, 1);
  assert.ok(up.gained.level.to >= 2);
  assert.equal(up.save.levels.granted, up.gained.level.to);
  assert.equal(finishLesson(newSave(), "a", info(), NOW, ctx).gained.level, undefined);
});

test("finishLesson: 1장 완료·회사 완료 배지", () => {
  const s0 = newSave();
  packProgress(s0, "a").completed_lessons = ["1-1"];
  const { gained } = finishLesson(s0, "a", info({ lessonId: "1-2" }), NOW, ctx);
  assert.ok(gained.badges.includes("chapter1_done"));
  assert.ok(gained.badges.includes("pack_complete"));  // 레슨 수 2, 둘 다 끝남
});

test("finishLesson: ctx 없이도 동작(회사·1장 배지만 건너뜀)", () => {
  const { save } = finishLesson(newSave(), "a", info(), NOW);
  assert.deepEqual(save.packs.a.completed_lessons, ["1-1"]);
});

test("finishLesson: 위험한 회사 id는 거절", () => {
  assert.throws(() => finishLesson(newSave(), "__proto__", info(), NOW, ctx));
});

test("finishReview: 복습 XP, 평가 반영, review_items 통계", () => {
  const s0 = newSave();
  packProgress(s0, "a").review = [
    { lessonId: "1-1", index: 1, due: T, step: 2, streak: 0 },
    { lessonId: "1-1", index: 2, due: T, step: 1, streak: 1 },
  ];
  const snap = frozen(s0);
  const { save, gained } = finishReview(s0, "a", [
    { lessonId: "1-1", index: 1, rating: "partial" },
    { lessonId: "1-1", index: 2, rating: "full" },
  ], NOW);
  assert.equal(frozen(s0), snap);
  assert.equal(save.stats.review_items, 2);
  assert.equal(save.stats.speak_full, 1);
  assert.deepEqual(save.packs.a.review.map((e) => [e.index, e.step, e.due]), [[1, 1, "2026-12-02"]]);
  assert.ok(save.xp >= reviewReward().xp);
  assert.equal(gained.xp, save.xp);
  assert.equal(save.stats.lessons, 0);
});

test("finishReview: 복습 퀘스트가 집계됨", () => {
  const s0 = { ...newSave(), quests: { date: T, ids: ["q_review3", "q_xp20", "q_perfect"], progress: {}, done: [], chest: false } };
  const ratings = [1, 2, 3].map((i) => ({ lessonId: "1-1", index: i, rating: "none" }));
  const { save } = finishReview(s0, "a", ratings, NOW);
  assert.ok(save.quests.done.includes("q_review3"));
});

test("finishReview: 빈 평가 목록도 안전", () => {
  const { save } = finishReview(newSave(), "a", [], NOW);
  assert.equal(save.stats.review_items, 0);
});
