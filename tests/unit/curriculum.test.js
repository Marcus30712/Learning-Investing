import { test } from "node:test";
import assert from "node:assert/strict";
import { curriculum, nextLesson } from "../../src/pack/curriculum.js";

const L = (id) => ({ id, title: "t" + id, goal: "g" });
const chapters = [
  { id: 1, title: "하나", lessons: [L("1-1"), L("1-2")] },
  { id: 2, title: "둘", lessons: [L("2-1"), L("2-2")] },
  { id: 3, title: "셋", lessons: [L("3-1"), L("3-2")] },
  { id: 4, title: "넷", lessons: [L("4-1")] },
  { id: 5, title: "다섯", lessons: [L("5-1")] },
];
const status = (out) => Object.fromEntries(out.flatMap((c) => c.lessons.map((l) => [l.id, l.status])));

test("1장 미완료면 2장 이후는 모두 잠김, 1장은 순서대로", () => {
  const s = status(curriculum({ chapters, completed: ["1-1"], currentId: null }));
  assert.equal(s["1-1"], "done");
  assert.equal(s["1-2"], "open");
  for (const id of ["2-1", "2-2", "3-1", "3-2", "4-1", "5-1"]) assert.equal(s[id], "locked", id);
});

test("아무것도 안 했으면 1-1만 열림", () => {
  const s = status(curriculum({ chapters, completed: [], currentId: null }));
  assert.equal(s["1-1"], "open");
  assert.equal(s["1-2"], "locked");
});

test("1장을 모두 끝내면 2~5장의 첫 레슨이 열리고 장 안 둘째는 잠김", () => {
  const s = status(curriculum({ chapters, completed: ["1-1", "1-2"], currentId: null }));
  for (const id of ["2-1", "3-1", "4-1", "5-1"]) assert.equal(s[id], "open", id);
  assert.equal(s["2-2"], "locked");
  assert.equal(s["3-2"], "locked");
});

test("3장 1레슨을 끝내야 3장 2레슨이 열린다", () => {
  const s = status(curriculum({ chapters, completed: ["1-1", "1-2", "3-1"], currentId: null }));
  assert.equal(s["3-1"], "done");
  assert.equal(s["3-2"], "open");
  assert.equal(s["2-2"], "locked");
});

test("currentId인 열린 레슨은 current, 잠긴 레슨은 current가 되지 않는다", () => {
  let s = status(curriculum({ chapters, completed: [], currentId: "1-1" }));
  assert.equal(s["1-1"], "current");
  s = status(curriculum({ chapters, completed: [], currentId: "2-1" }));
  assert.equal(s["2-1"], "locked");
});

test("장마다 done/total과 새 내용 점(isNew)", () => {
  const ch = [{ id: 1, title: "하나", lessons: [{ ...L("1-1"), updated: "2026-12-01" }, L("1-2")] }];
  const out = curriculum({ chapters: ch, completed: ["1-1"], currentId: null, seenUpdates: { "1-1": "2026-11-01" } });
  assert.equal(out[0].done, 1);
  assert.equal(out[0].total, 2);
  assert.equal(out[0].lessons[0].isNew, true);
  assert.equal(out[0].lessons[1].isNew, false);
});

test("빈 입력에도 던지지 않는다", () => {
  assert.deepEqual(curriculum({ chapters: [], completed: [], currentId: null }), []);
  assert.deepEqual(curriculum({}), []);
});

test("nextLesson: 처음엔 1-1, 1장 끝나면 2장 첫 레슨", () => {
  assert.equal(nextLesson(chapters, []), "1-1");
  assert.equal(nextLesson(chapters, ["1-1"]), "1-2");
  assert.equal(nextLesson(chapters, ["1-1", "1-2"]), "2-1");
});

test("nextLesson: 앞 장의 다음 레슨이 먼저, 모두 끝나면 null", () => {
  assert.equal(nextLesson(chapters, ["1-1", "1-2", "2-1"]), "2-2");
  assert.equal(nextLesson(chapters, ["1-1", "1-2", "3-1", "2-1", "2-2"]), "3-2");
  const all = chapters.flatMap((c) => c.lessons.map((l) => l.id));
  assert.equal(nextLesson(chapters, all), null);
  assert.equal(nextLesson([], []), null);
});

test("1장이 레슨 없는 빈 장이면 다른 장을 열지 않는다", () => {
  const ch = [{ id: 1, title: "빈", lessons: [] }, { id: 2, title: "둘", lessons: [L("2-1")] }];
  assert.equal(status(curriculum({ chapters: ch, completed: [], currentId: null }))["2-1"], "locked");
  assert.equal(nextLesson(ch, []), null);
});

test("1장(id 1)이 없으면 첫 장만 순서대로, 나머지는 잠김", () => {
  const ch = [{ id: 2, title: "둘", lessons: [L("2-1"), L("2-2")] }, { id: 3, title: "셋", lessons: [L("3-1")] }];
  let s = status(curriculum({ chapters: ch, completed: [], currentId: null }));
  assert.deepEqual([s["2-1"], s["2-2"], s["3-1"]], ["open", "locked", "locked"]);
  s = status(curriculum({ chapters: ch, completed: ["2-1", "2-2"], currentId: null }));
  assert.equal(s["3-1"], "locked");
  assert.equal(nextLesson(ch, []), "2-1");
});

test("끝내지 않은 레슨은 updated가 있어도 isNew가 아니다", () => {
  const ch = [{ id: 1, title: "하나", lessons: [{ ...L("1-1"), updated: "2026-12-01" }] }];
  assert.equal(curriculum({ chapters: ch, completed: [], currentId: null })[0].lessons[0].isNew, false);
});
