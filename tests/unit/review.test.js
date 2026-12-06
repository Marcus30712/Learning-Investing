// 말해 보기 복습 목록 시험
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRating, dueToday, pruneReview } from "../../src/lesson/review.js";

const T = "2026-12-01";
const card = { lessonId: "a", index: 2 };

test("partial: 다음 날, streak 0, step 1", () => {
  const q = applyRating([], card, "partial", T);
  assert.deepEqual(q, [{ lessonId: "a", index: 2, due: "2026-12-02", step: 1, streak: 0 }]);
});

test("none: 다음 날, streak 0, step 2", () => {
  const q = applyRating([], card, "none", T);
  assert.deepEqual(q, [{ lessonId: "a", index: 2, due: "2026-12-02", step: 2, streak: 0 }]);
});

test("full on a new card: 3일 뒤, streak 1", () => {
  const q = applyRating([], card, "full", T);
  assert.equal(q.length, 1);
  assert.equal(q[0].due, "2026-12-04");
  assert.equal(q[0].streak, 1);
});

test("none 다음 날 full: 그다음 3일 뒤", () => {
  const q1 = applyRating([], card, "none", T);
  const q2 = applyRating(q1, card, "full", "2026-12-02");
  assert.equal(q2.length, 1);
  assert.equal(q2[0].due, "2026-12-05");
  assert.equal(q2[0].streak, 1);
});

test("full 두 번이면 목록에서 빠짐", () => {
  const q1 = applyRating([], card, "full", T);
  const q2 = applyRating(q1, card, "full", "2026-12-04");
  assert.deepEqual(q2, []);
});

test("full 뒤 partial이면 streak 0으로 돌아감", () => {
  const q1 = applyRating([], card, "full", T);
  const q2 = applyRating(q1, card, "partial", "2026-12-04");
  assert.equal(q2[0].streak, 0);
  assert.equal(q2[0].due, "2026-12-05");
});

test("같은 카드를 두 번 넣으면 하나로 합쳐짐", () => {
  let q = applyRating([], card, "none", T);
  q = applyRating(q, card, "partial", T);
  assert.equal(q.length, 1);
  assert.equal(q[0].step, 1);
});

test("다른 카드는 따로 둠", () => {
  let q = applyRating([], card, "none", T);
  q = applyRating(q, { lessonId: "a", index: 3 }, "none", T);
  q = applyRating(q, { lessonId: "b", index: 2 }, "none", T);
  assert.equal(q.length, 3);
});

test("받은 목록을 고치지 않음", () => {
  const q = [{ lessonId: "a", index: 2, due: T, step: 1, streak: 1 }];
  const snap = JSON.parse(JSON.stringify(q));
  const out = applyRating(q, card, "full", T);
  assert.deepEqual(q, snap);
  assert.notEqual(out, q);
  const out2 = applyRating(q, { lessonId: "z", index: 0 }, "none", T);
  assert.notEqual(out2, q);
  assert.deepEqual(q, snap);
});

test("dueToday: due <= today만, 값이 빠진 항목은 오늘 할 것으로 봄", () => {
  const q = [
    { lessonId: "a", index: 0, due: "2026-11-30", step: 1, streak: 0 },
    { lessonId: "a", index: 1, due: T, step: 1, streak: 0 },
    { lessonId: "a", index: 2, due: "2026-12-02", step: 1, streak: 0 },
    { lessonId: "a", index: 3 },
    { lessonId: "a", index: 4, due: "엉터리" },
  ];
  assert.deepEqual(dueToday(q, T).map((e) => e.index), [0, 1, 3, 4]);
});

test("applyRating: due·streak이 빠진 옛 항목도 받아 줌", () => {
  const q = applyRating([{ lessonId: "a", index: 2 }], card, "full", T);
  assert.equal(q.length, 1);
  assert.equal(q[0].streak, 1);
  assert.equal(q[0].due, "2026-12-04");
});

test("stale review entries are dropped", () => {
  const lessons = new Map([
    ["a", { items: [{ type: "choice" }, { type: "speak" }, { type: "speak" }, { type: "choice" }] }],
    ["c", { items: [{ type: "speak" }] }],
  ]);
  const q = [
    { lessonId: "a", index: 1 },            // 남김
    { lessonId: "gone", index: 0 },         // 레슨이 사라짐
    { lessonId: "c", index: 1 },            // 범위 밖
    { lessonId: "a", index: 3 },            // choice로 바뀜
    { lessonId: "a", index: 2, due: T, extra: "x" }, // 남김, 다른 필드 유지
  ];
  const out = pruneReview(q, lessons);
  assert.deepEqual(out.map((e) => e.index), [1, 2]);
  assert.equal(out[1].extra, "x");
  assert.equal(q.length, 5);
});
