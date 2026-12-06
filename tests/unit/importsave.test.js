// 저장 가져오기 검사와 확인 창 요약
import { test } from "node:test";
import assert from "node:assert/strict";
import { newSave, packProgress } from "../../src/save/save.js";
import { checkImport, importCompare, NOT_SAVE_TEXT, notSaveText } from "../../src/save/importsave.js";
import { DAILY_GOALS } from "../../src/core/rules.js";

test("import: arbitrary JSON is not a save file", () => {
  for (const raw of [{ hello: "world", xp: "lots" }, { xp: 5 }, { foo: 1 }, [1, 2], 3, "x", null, {}]) {
    const r = checkImport(raw);
    assert.equal(r.ok, false, JSON.stringify(raw));
    assert.equal(typeof r.reason, "string");
  }
});

test("import: error copy is generic and does not name the source app", () => {
  assert.equal(NOT_SAVE_TEXT.startsWith("저장 파일이 아니에요"), true);
  assert.equal(notSaveText(), NOT_SAVE_TEXT);
  assert.doesNotMatch(NOT_SAVE_TEXT, /리아|파이썬|python/i);
});

test("import: saveVer number or packs object plus a known key is accepted", () => {
  assert.equal(checkImport({ saveVer: 1, xp: 10 }).ok, true);
  assert.equal(checkImport({ packs: {}, xp: 10 }).ok, true);
  assert.equal(checkImport({ packs: {} }).ok, true);
  assert.equal(checkImport(newSave()).ok, true);
  assert.equal(checkImport({ saveVer: "1", xp: 10 }).ok, false);
  assert.equal(checkImport({ saveVer: 1 }).ok, false);
  assert.equal(checkImport({ packs: [], xp: 3 }).ok, false);
  assert.equal(checkImport({ packs: "a", xp: 3 }).ok, false);
});

test("import: ok result carries a migrated save", () => {
  const r = checkImport({ saveVer: 1, xp: "30", packs: { a: { completed_lessons: ["1-1", 4] } } });
  assert.equal(r.ok, true);
  assert.equal(r.save.xp, 30);
  assert.deepEqual(r.save.packs.a.completed_lessons, ["1-1"]);
  assert.deepEqual(r.save.settings.dailyGoal, 20);
  assert.equal(DAILY_GOALS.includes(r.save.settings.dailyGoal), true);
});

test("importCompare: warns when fewer lessons are done than now", () => {
  const cur = newSave(); cur.xp = 90;
  packProgress(cur, "a").completed_lessons.push("1-1", "1-2");
  packProgress(cur, "b").completed_lessons.push("1-1");
  const next = newSave(); next.xp = 20;
  packProgress(next, "a").completed_lessons.push("1-1");
  const c = importCompare(cur, next);
  assert.equal(c.fewerLessons, 2);
  assert.equal(c.warn, "지금보다 끝낸 레슨이 2개 적어요");
  assert.match(c.summary, /끝낸 레슨 1개, XP 20/);
  assert.doesNotMatch(c.summary, /바이트/);
  const same = importCompare(cur, { ...cur, xp: 100 });
  assert.equal(same.fewerLessons, 0);
  assert.equal(same.warn, null);
});

test("importCompare: tolerates odd input", () => {
  const c = importCompare(null, { xp: "x", packs: [] });
  assert.equal(c.fewerLessons, 0);
  assert.match(c.summary, /끝낸 레슨 0개, XP 0/);
});

test("import: seenIntro 칸이 없는 예전 저장도 받아들이고 false로 채운다", () => {
  const old = newSave();
  delete old.settings.seenIntro;
  const r = checkImport(old);
  assert.equal(r.ok, true);
  assert.equal(r.save.settings.seenIntro, false);
});
