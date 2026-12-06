import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  visiblePacks, badgeCtx, lessonChapter, reviewChapterIds, pruneQueue, chapterUrl, buildDevIndex, setDailyGoal, startDay,
} from "../../src/appstate.js";
import { newSave } from "../../src/save/save.js";

// 사용자가 고치는 data/packs 대신 고정된 시험용 사본
const dir = new URL("../fixtures/packs-example/example-co/", import.meta.url);
const readJson = (f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));

const pack = (id, example = false, chapters = null) => ({
  id, name: id, example, sources: [],
  chapters: chapters || [
    { id: 1, title: "1장", file: "ch1.json", lessons: [{ id: "1-1" }, { id: "1-2" }] },
    { id: 2, title: "2장", file: "ch2.json", lessons: [{ id: "2-1" }] },
  ],
});

test("visiblePacks: 예시가 아닌 팩이 있으면 예시를 뺀다, keepExample이면 둔다", () => {
  const ex = pack("example-co", true), a = pack("a-co");
  assert.deepEqual(visiblePacks([ex], false).map((p) => p.id), ["example-co"]);
  assert.deepEqual(visiblePacks([ex, a], false).map((p) => p.id), ["a-co"]);
  assert.deepEqual(visiblePacks([ex, a], true).map((p) => p.id), ["example-co", "a-co"]);
  assert.deepEqual(visiblePacks(null, false), []);
});

test("badgeCtx: 회사별 레슨 수와 지금 회사 1장 레슨 id", () => {
  const ctx = badgeCtx([pack("a-co"), pack("b-co", false, [{ id: 1, file: "c.json", lessons: [{ id: "x" }] }])], "a-co");
  assert.deepEqual(ctx.lessonCountByPack, { "a-co": 3, "b-co": 1 });
  assert.deepEqual(ctx.chapter1LessonIds, ["1-1", "1-2"]);
  assert.deepEqual(badgeCtx([pack("a-co")], "none").chapter1LessonIds, []);
});

test("lessonChapter: 레슨이 든 장 항목, 없으면 null", () => {
  const p = pack("a-co");
  assert.equal(lessonChapter(p, "2-1").id, 2);
  assert.equal(lessonChapter(p, "9-9"), null);
  assert.equal(lessonChapter(null, "1-1"), null);
});

test("reviewChapterIds: 복습 목록이 가리키는 장(겹침 없이, 없는 레슨은 빼고)", () => {
  const q = [{ lessonId: "1-1", index: 1 }, { lessonId: "1-2", index: 0 }, { lessonId: "2-1", index: 3 }, { lessonId: "gone", index: 0 }];
  assert.deepEqual(reviewChapterIds(pack("a-co"), q), [1, 2]);
});

test("pruneQueue: 불러온 장은 pruneReview로, 없는 레슨은 버리고, 못 불러온 장의 항목은 남긴다", () => {
  const p = pack("a-co");
  const q = [
    { lessonId: "1-1", index: 1, due: "2026-12-02" },   // 말해 보기 자리 → 남음
    { lessonId: "1-1", index: 0, due: "2026-12-02" },   // 고르기 문제 자리 → 버림
    { lessonId: "1-2", index: 9, due: "2026-12-02" },   // 범위 밖 → 버림
    { lessonId: "2-1", index: 0, due: "2026-12-02" },   // 2장은 못 불러옴 → 남김
    { lessonId: "gone", index: 0, due: "2026-12-02" },  // 색인에 없는 레슨 → 버림
  ];
  const lessons = new Map([
    ["1-1", { id: "1-1", items: [{ type: "choice" }, { type: "speak" }] }],
    ["1-2", { id: "1-2", items: [{ type: "speak" }] }],
  ]);
  const out = pruneQueue(q, p, lessons, [2]);
  assert.deepEqual(out.map((e) => `${e.lessonId}:${e.index}`), ["1-1:1", "2-1:0"]);
});

test("chapterUrl: 배포판 파일 표가 있으면 그 이름, 없으면 packs/<id>/<file>", () => {
  assert.equal(chapterUrl("a-co", "ch1.json", null), "packs/a-co/ch1.json");
  assert.equal(chapterUrl("a-co", "ch1.json", { "a-co": { "ch1.json": "packs/a-co/ch1-abcd1234.json" } }), "packs/a-co/ch1-abcd1234.json");
  assert.equal(chapterUrl("a-co", "ch2.json", { "a-co": {} }), "packs/a-co/ch2.json");
});

test("buildDevIndex: 폴더 목록 → pack.json·장 파일 → makePackIndex 모양. 망가진 팩·장 파일은 건너뜀", async () => {
  const files = {
    "packs/index.json": ["example-co", "broken-co"],
    "packs/example-co/pack.json": readJson("pack.json"),
  };
  for (const c of readJson("pack.json").chapters) files[`packs/example-co/${c.file}`] = readJson(c.file);
  delete files["packs/example-co/ch5.json"];
  const fetchJson = async (u) => { if (!(u in files)) throw new Error("404 " + u); return files[u]; };
  const idx = await buildDevIndex(fetchJson);
  assert.deepEqual(idx.map((p) => p.id), ["example-co"]);
  assert.equal(idx[0].chapters.length, 5);
  assert.equal(idx[0].chapters[0].lessons[0].id, "1-1");
  assert.deepEqual(idx[0].chapters[4].lessons, []);
});

test("setDailyGoal: 오늘 XP가 없으면 바로, 있으면 내일부터(예약)", () => {
  const s = newSave();
  const a = setDailyGoal(s, 30, "2026-12-01");
  assert.equal(a.settings.dailyGoal, 30);
  assert.equal(s.settings.dailyGoal, 20);
  const busy = { ...s, streak: { ...s.streak, todayDate: "2026-12-01", todayXp: 5 } };
  const b = setDailyGoal(busy, 10, "2026-12-01");
  assert.equal(b.settings.dailyGoal, 20);
  assert.deepEqual(b.goal_pending, { value: 10, from: "2026-12-02" });
  assert.equal(setDailyGoal(s, 15, "2026-12-01").settings.dailyGoal, 20);
  // 같은 값으로 되돌리면 예약을 지운다
  assert.equal(setDailyGoal(b, 20, "2026-12-01").goal_pending, null);
});

test("startDay: 하루 시작 정리(연속 기록 끊김 확인 + 오늘 퀘스트). 저장을 가져온 뒤에도 같은 정리를 한다", () => {
  const old = newSave();
  old.streak.days = 5;
  old.streak.lastGoalDate = "2026-11-20";
  old.quests = { date: "2026-11-20", ids: ["q_xp20"], progress: { q_xp20: 3 }, done: [], chest: false };
  const out = startDay(old, "2026-12-01");
  assert.equal(out.quests.date, "2026-12-01");
  assert.equal(out.quests.ids.length, 3);
  assert.equal(out.streak.days, 0);
  assert.equal(old.quests.date, "2026-11-20"); // 입력은 그대로
  // 오늘 이미 정리된 저장은 퀘스트를 그대로 둔다
  assert.deepEqual(startDay(out, "2026-12-01").quests, out.quests);
});

test("startDay advances basket to yesterday", async () => {
  const { newSave } = await import("../../src/save/save.js");
  const s = newSave();
  s.basket = { ...s.basket, putIn: 10, lastDay: "2026-12-01", firstDay: "2026-12-01", holdings: { ...s.basket.holdings, stock: 10 } };
  const out = startDay(s, "2026-12-04");
  assert.equal(out.basket.lastDay, "2026-12-03");
  assert.equal(out.basket.history.length, 2);
  assert.equal(out.xp, s.xp);
});
