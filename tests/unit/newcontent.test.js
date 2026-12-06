import { test } from "node:test";
import assert from "node:assert/strict";
import { UPDATED_RE, lessonUpdated, hasNewContent, markSeen } from "../../src/pack/newcontent.js";

const stub = { id: "1-2", updated: "2026-12-01" };
const prog = (over = {}) => ({ completed_lessons: [], current_lesson: null, review: [], weak_concepts: {}, seen_updates: {}, ...over });

test("UPDATED_RE는 YYYY-MM-DD만", () => {
  assert.ok(UPDATED_RE.test("2026-12-01"));
  for (const bad of ["v0.7", "2026-1-1", "2026-12-01 ", ""]) assert.ok(!UPDATED_RE.test(bad), bad);
});

test("lessonUpdated: 날짜 모양이 아니면 null", () => {
  assert.equal(lessonUpdated(stub), "2026-12-01");
  for (const bad of [undefined, null, 5, "x", "2026-12-01x"]) assert.equal(lessonUpdated({ updated: bad }), null);
  assert.equal(lessonUpdated(null), null);
});

test("끝낸 레슨의 updated가 본 날짜보다 새로우면 점", () => {
  const p = prog({ completed_lessons: ["1-2"], seen_updates: { "1-2": "2026-11-01" } });
  assert.equal(hasNewContent(stub, p), true);
});

test("처음 보는(끝내지 않은) 레슨에는 점이 없다", () => {
  assert.equal(hasNewContent(stub, prog()), false);
});

test("끝냈지만 본 기록이 없으면 점", () => {
  assert.equal(hasNewContent(stub, prog({ completed_lessons: ["1-2"] })), true);
});

test("같은 날짜 이상으로 봤으면 점 없음", () => {
  const done = { completed_lessons: ["1-2"] };
  assert.equal(hasNewContent(stub, prog({ ...done, seen_updates: { "1-2": "2026-12-01" } })), false);
  assert.equal(hasNewContent(stub, prog({ ...done, seen_updates: { "1-2": "2027-01-01" } })), false);
});

test("updated가 없거나 틀리면, 진도가 이상해도 던지지 않고 거짓", () => {
  const p = prog({ completed_lessons: ["1-2"] });
  assert.equal(hasNewContent({ id: "1-2" }, p), false);
  assert.equal(hasNewContent({ id: "1-2", updated: "bad" }, p), false);
  assert.equal(hasNewContent(stub, null), false);
  assert.equal(hasNewContent(null, p), false);
  assert.equal(hasNewContent(stub, { completed_lessons: ["1-2"], seen_updates: null }), true);
});

test("markSeen: 새 진도를 돌려주고 원본은 바꾸지 않는다", () => {
  const p = prog({ completed_lessons: ["1-2"] });
  const q = markSeen(p, stub);
  assert.notEqual(q, p);
  assert.deepEqual(p.seen_updates, {});
  assert.equal(q.seen_updates["1-2"], "2026-12-01");
  assert.equal(hasNewContent(stub, q), false);
});

test("markSeen: updated가 없으면 같은 진도", () => {
  const p = prog();
  assert.equal(markSeen(p, { id: "1-1" }), p);
});
