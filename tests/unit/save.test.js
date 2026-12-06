// 회사별 진도 저장: 새 저장 모양, 이전(migrate), 망가진 저장 보관, 회사별 분리
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAVE_VER, newSave, newPackProgress, packProgress, pickPack, migrate, load, loadEx, store,
} from "../../src/save/save.js";
import { saveKey } from "../../src/config.js";

const KEY = saveKey({ id: "demo-app" });

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

test("constants and new save shape", () => {
  assert.equal(SAVE_VER, 1);
  const s = newSave();
  assert.deepEqual(Object.keys(s).sort(), [
    "badges", "basket", "currentPack", "levels", "packs", "quests", "saveVer", "settings", "stats", "streak", "xp",
  ]);
  assert.equal(s.saveVer, 1);
  assert.equal(s.xp, 0);
  assert.deepEqual(s.levels, { granted: 1 });
  assert.deepEqual(s.streak, { days: 0, best: 0, lastGoalDate: null, todayDate: null, todayXp: 0 });
  assert.deepEqual(s.stats, { lessons: 0, perfect: 0, speak_full: 0, review_items: 0 });
  assert.deepEqual(s.settings, { sound: true, dailyGoal: 20, lang: "ko", langChosen: false, seenIntro: false });
  assert.equal(s.currentPack, null);
  assert.deepEqual(s.packs, {});
  assert.deepEqual(newPackProgress(), {
    completed_lessons: [], current_lesson: null, review: [], weak_concepts: {}, seen_updates: {},
  });
});

test("new: returns independent objects", () => {
  const a = newSave();
  const b = newSave();
  a.badges.push("x"); a.streak.days = 5; a.packs.p = newPackProgress();
  assert.deepEqual(b.badges, []);
  assert.equal(b.streak.days, 0);
  assert.deepEqual(b.packs, {});
});

test("progress is separated per pack with same lesson ids", () => {
  const s = newSave();
  packProgress(s, "a").completed_lessons.push("1-1");
  assert.deepEqual(packProgress(s, "a").completed_lessons, ["1-1"]);
  assert.deepEqual(packProgress(s, "b").completed_lessons, []);
  assert.deepEqual(Object.keys(s.packs).sort(), ["a", "b"]);
  // 저장했다 불러와도 분리돼 있다
  const back = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.packs.a.completed_lessons, ["1-1"]);
  assert.deepEqual(back.packs.b.completed_lessons, []);
});

test("packProgress: unsafe pack ids are refused", () => {
  const s = newSave();
  for (const id of ["__proto__", "constructor", "prototype"]) assert.throws(() => packProgress(s, id), id);
});

test("pickPack: current if listed, else the only one, else null", () => {
  const s = newSave();
  assert.equal(pickPack(s, ["a", "b"]), null);
  assert.equal(pickPack(s, ["a"]), "a");
  assert.equal(pickPack(s, []), null);
  s.currentPack = "b";
  assert.equal(pickPack(s, ["a", "b"]), "b");
});

test("missing current pack falls back to first available, progress stays", () => {
  const s = newSave();
  s.currentPack = "gone";
  packProgress(s, "gone").completed_lessons.push("1-1");
  assert.equal(pickPack(s, ["a"]), "a");
  assert.equal(pickPack(s, ["a", "b"]), null);
  assert.deepEqual(s.packs.gone.completed_lessons, ["1-1"]);
  const back = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.packs.gone.completed_lessons, ["1-1"]);
});

test("migrate: non-object input gives new save", () => {
  for (const raw of [null, undefined, 3, "x", [1], true]) assert.deepEqual(migrate(raw), newSave());
});

test("migrate: fills missing nested fields, keeps existing values", () => {
  const s = migrate({ xp: 50, streak: { days: 3 }, settings: { sound: false }, packs: { a: { completed_lessons: ["1-1"] } } });
  assert.equal(s.xp, 50);
  assert.deepEqual(s.streak, { days: 3, best: 0, lastGoalDate: null, todayDate: null, todayXp: 0 });
  assert.deepEqual(s.settings, { sound: false, dailyGoal: 20, lang: "ko", langChosen: true, seenIntro: false });
  assert.deepEqual(s.packs.a, { completed_lessons: ["1-1"], current_lesson: null, review: [], weak_concepts: {}, seen_updates: {} });
  assert.equal(s.saveVer, 1);
});

test("migrate: full current save passes through unchanged", () => {
  const s = newSave();
  s.xp = 12; s.currentPack = "a"; s.badges = ["first"];
  packProgress(s, "a").completed_lessons.push("1-1");
  packProgress(s, "a").review.push({ lessonId: "1-1", index: 2, due: "2026-12-02", step: 1, streak: 0 });
  packProgress(s, "a").weak_concepts.refund = 2;
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))), s);
});

test("migrate: wrong-typed fields fall back to defaults", () => {
  const s = migrate({
    xp: "abc", streak: "x", settings: 5, badges: "no", stats: { lessons: "z", perfect: -4 },
    packs: [1, 2], currentPack: 7, quests: { ids: "no", progress: { a: "x", b: 2 } },
    levels: "bad",
  });
  assert.equal(s.xp, 0);
  assert.deepEqual(s.streak, newSave().streak);
  assert.deepEqual(s.settings, { sound: true, dailyGoal: 20, lang: "ko", langChosen: true, seenIntro: false });
  assert.deepEqual(s.badges, []);
  assert.deepEqual(s.stats, newSave().stats);
  assert.deepEqual(s.packs, {});
  assert.equal(s.currentPack, null);
  assert.deepEqual(s.quests.ids, []);
  assert.deepEqual(s.quests.progress, { b: 2 });
  assert.deepEqual(s.levels, { granted: 1 });
});

test("migrate: string numbers are accepted, bad ranges are clamped", () => {
  const s = migrate({
    xp: "42", streak: { days: -3, best: 2.7, lastGoalDate: "nope", todayDate: "2026-13-40", todayXp: -1 },
    settings: { dailyGoal: 15, lang: "fr" },
  });
  assert.equal(s.xp, 42);
  assert.equal(s.streak.days, 0);
  assert.equal(s.streak.best, 2);
  assert.equal(s.streak.lastGoalDate, null);
  assert.equal(s.streak.todayDate, null);
  assert.equal(s.streak.todayXp, 0);
  assert.equal(s.settings.dailyGoal, 20);
  assert.equal(s.settings.lang, "ko");
});

test("migrate: per-pack fields are cleaned", () => {
  const s = migrate({
    currentPack: "a",
    packs: {
      a: {
        completed_lessons: ["1-1", "1-1", 3, null, "1-2"],
        current_lesson: 9,
        review: [
          { lessonId: "1-1", index: 0, due: "2026-12-02", step: 1, streak: 0 },
          { lessonId: "1-1", index: 1.5 }, { lessonId: 4, index: 1 }, { lessonId: "1-2" }, "x", null, [1],
        ],
        weak_concepts: { a: 2, b: "x", c: -1, d: Infinity },
        seen_updates: { "1-1": "2026-12-01", "1-2": 5 },
      },
      b: "bad", c: null, d: [1],
    },
  });
  assert.deepEqual(s.packs.a.completed_lessons, ["1-1", "1-2"]);
  assert.equal(s.packs.a.current_lesson, null);
  assert.deepEqual(s.packs.a.review, [{ lessonId: "1-1", index: 0, due: "2026-12-02", step: 1, streak: 0 }]);
  assert.deepEqual(s.packs.a.weak_concepts, { a: 2 });
  assert.deepEqual(s.packs.a.seen_updates, { "1-1": "2026-12-01" });
  assert.deepEqual(Object.keys(s.packs), ["a"]);
});

test("migrate: __proto__ / constructor / prototype keys are dropped", () => {
  const raw = JSON.parse(
    '{"xp":1,"__proto__":{"polluted":true},"constructor":1,"prototype":2,' +
    '"streak":{"__proto__":{"p":1},"days":2},' +
    '"packs":{"__proto__":{"completed_lessons":["x"]},"constructor":{},"prototype":{},"ok":{"completed_lessons":["1-1"],"weak_concepts":{"__proto__":1,"k":1}}}}',
  );
  const s = migrate(raw);
  assert.equal(Object.getPrototypeOf(s), Object.prototype);
  assert.equal(Object.getPrototypeOf(s.packs), Object.prototype);
  assert.equal(s.polluted, undefined);
  assert.equal(s.streak.p, undefined);
  assert.equal(Object.hasOwn(s, "constructor"), false);
  assert.equal(Object.hasOwn(s, "prototype"), false);
  assert.deepEqual(Object.keys(s.packs), ["ok"]);
  assert.deepEqual(s.packs.ok.weak_concepts, { k: 1 });
  assert.equal(s.streak.days, 2);
  const l = load(fakeStorage({ [KEY]: '{"__proto__":{"polluted":true}}' }), KEY);
  assert.equal(Object.getPrototypeOf(l), Object.prototype);
  assert.equal({}.polluted, undefined);
});

test("migrate: newer saveVer is not downgraded", () => {
  assert.equal(migrate({ saveVer: 3, xp: 1 }).saveVer, 3);
  assert.equal(migrate({ saveVer: 0 }).saveVer, 1);
  assert.equal(migrate({ xp: 1 }).saveVer, 1);
});

test("migrate: result shares no references with input", () => {
  const raw = { packs: { a: { completed_lessons: ["1-1"], review: [{ lessonId: "1-1", index: 0 }] } }, badges: ["b"], quests: { ids: ["q"], progress: { q: 1 } }, extra: { a: 1 } };
  const s = migrate(raw);
  s.packs.a.completed_lessons.push("1-2");
  s.packs.a.review[0].index = 9;
  s.badges.push("c");
  s.quests.progress.q = 0;
  s.extra.a = 2;
  assert.deepEqual(raw.packs.a.completed_lessons, ["1-1"]);
  assert.equal(raw.packs.a.review[0].index, 0);
  assert.deepEqual(raw.badges, ["b"]);
  assert.equal(raw.quests.progress.q, 1);
  assert.equal(raw.extra.a, 1);
});

test("migrate: levels granted is cleaned from xp when broken", () => {
  assert.deepEqual(migrate({ xp: 0, levels: { granted: "x" } }).levels, { granted: 1 });
  assert.equal(migrate({ xp: 5000, levels: { granted: -2 } }).levels.granted > 1, true);
  assert.deepEqual(migrate({ xp: 0, levels: { granted: 4 } }).levels, { granted: 4 });
});

test("migrate: settings.langChosen — missing counts as chosen, false stays false", () => {
  assert.equal(migrate({ settings: {} }).settings.langChosen, true);
  assert.equal(migrate({ settings: { langChosen: false } }).settings.langChosen, false);
  assert.equal(newSave().settings.langChosen, false);
});

// ---- load / store ----

test("load: missing key gives new save, fresh", () => {
  const r = loadEx(fakeStorage(), KEY);
  assert.deepEqual(r.save, newSave());
  assert.equal(r.fresh, true);
  assert.equal(r.broken, null);
  assert.deepEqual(load(fakeStorage(), KEY), newSave());
});

test("load: key is a parameter, other keys are untouched", () => {
  const st = fakeStorage({ other: JSON.stringify({ xp: 99 }) });
  store(st, { ...newSave(), xp: 5 }, KEY);
  assert.equal(load(st, KEY).xp, 5);
  assert.equal(load(st, "other").xp, 99);
});

test("store: round trip", () => {
  const st = fakeStorage();
  const s = newSave();
  s.xp = 42; s.currentPack = "a";
  packProgress(s, "a").completed_lessons.push("1-1");
  assert.equal(store(st, s, KEY), true);
  assert.deepEqual(load(st, KEY), s);
});

test("store: returns false when setItem throws", () => {
  const full = { getItem: () => null, setItem() { throw new Error("QuotaExceededError"); } };
  assert.equal(store(full, newSave(), KEY), false);
});

test("loadEx: readFailed only when getItem throws", () => {
  const throwing = { getItem() { throw new Error("denied"); }, setItem() {} };
  const a = loadEx(throwing, KEY);
  assert.equal(a.readFailed, true);
  assert.deepEqual(a.save, newSave());
  const b = loadEx(fakeStorage({ [KEY]: "{깨짐" }), KEY);
  assert.equal(b.readFailed, false);
  assert.equal(b.broken, KEY + ".broken");
  const c = loadEx(fakeStorage({ [KEY]: JSON.stringify({ xp: 7 }) }), KEY);
  assert.equal(c.save.xp, 7);
  assert.equal(c.broken, null);
  assert.equal(c.fresh, false);
});

test("broken: unparsable text is kept in .broken and a new save starts", () => {
  const st = fakeStorage({ [KEY]: "{not json" });
  assert.deepEqual(load(st, KEY), newSave());
  assert.equal(st.data[KEY + ".broken"], "{not json");
});

test("broken: valid JSON that is not a plain object is kept too", () => {
  for (const text of ["null", "42", '"x"', "[1,2]"]) {
    const st = fakeStorage({ [KEY]: text });
    assert.deepEqual(load(st, KEY), newSave(), text);
    assert.equal(st.data[KEY + ".broken"], text, text);
  }
});

test("broken: successive corruptions keep every copy", () => {
  const st = fakeStorage({ [KEY]: "{one" });
  load(st, KEY);
  st.data[KEY] = "{two"; load(st, KEY);
  st.data[KEY] = "{three"; load(st, KEY);
  assert.equal(st.data[KEY + ".broken"], "{one");
  assert.equal(st.data[KEY + ".broken.1"], "{two");
  assert.equal(st.data[KEY + ".broken.2"], "{three");
});

test("broken: after .broken.5 is used, .broken.5 is overwritten", () => {
  const init = { [KEY + ".broken"]: "b0" };
  for (let i = 1; i <= 5; i++) init[`${KEY}.broken.${i}`] = "b" + i;
  init[KEY] = "{new";
  const st = fakeStorage(init);
  load(st, KEY);
  assert.equal(st.data[KEY + ".broken"], "b0");
  assert.equal(st.data[KEY + ".broken.4"], "b4");
  assert.equal(st.data[KEY + ".broken.5"], "{new");
  assert.equal(st.data[KEY + ".broken.6"], undefined);
});

test("broken: setItem failure while keeping does not throw", () => {
  const st = { getItem: (k) => (k === KEY ? "{x" : null), setItem() { throw new Error("full"); } };
  const r = loadEx(st, KEY);
  assert.deepEqual(r.save, newSave());
  assert.equal(r.broken, null);
});

test("quests.chest: 새 저장은 false, 옛 저장은 false로 채우고 이상한 값도 false", () => {
  assert.equal(newSave().quests.chest, false);
  assert.equal(migrate({ quests: { date: null, ids: [], progress: {}, done: [] } }).quests.chest, false);
  assert.equal(migrate({ quests: { chest: "yes" } }).quests.chest, false);
  assert.equal(migrate({ quests: { chest: true } }).quests.chest, true);
});

test("처음 안내: 새 저장은 seenIntro false, 칸이 없는 예전 저장도 false로 채움", () => {
  assert.equal(newSave().settings.seenIntro, false);
  assert.equal(migrate({ settings: {} }).settings.seenIntro, false);
  assert.equal(migrate({ xp: 5 }).settings.seenIntro, false);
  assert.equal(migrate({ settings: { seenIntro: true } }).settings.seenIntro, true);
});

test("migrate: seenIntro가 true가 아니면 false로 고친다", () => {
  assert.equal(migrate({ settings: { seenIntro: "no" } }).settings.seenIntro, false);
  assert.equal(migrate({ settings: { seenIntro: 1 } }).settings.seenIntro, false);
  assert.equal(migrate({ settings: { seenIntro: true } }).settings.seenIntro, true);
});

test("basket: new save has empty basket", () => {
  assert.deepEqual(newSave().basket, { putIn: 0, lastDay: null, firstDay: null, lastMoveDay: null, fees: 0, holdings: { stock: 0, bond: 0, cash: 0, hot: 0 }, history: [] });
});

test("basket: migrate fills and cleans basket", () => {
  assert.deepEqual(migrate({ saveVer: 1, xp: 5 }).basket, newSave().basket);
  const b = migrate({ saveVer: 1, xp: 5, basket: {
    putIn: -5, lastDay: "어제", firstDay: "2026-12-01", lastMoveDay: 3, fees: NaN,
    holdings: { stock: "x", bond: 12.5, cash: -1, hot: Infinity, gold: 9 },
    history: [["bad", 1], ["2026-12-01", 5], ["2026-12-02", "x"], "no"],
  } }).basket;
  assert.equal(b.putIn, 0);
  assert.equal(b.lastDay, null);
  assert.equal(b.firstDay, "2026-12-01");
  assert.equal(b.lastMoveDay, null);
  assert.equal(b.fees, 0);
  assert.deepEqual(b.holdings, { stock: 0, bond: 12.5, cash: 0, hot: 0 });
  assert.deepEqual(b.history, [["2026-12-01", 5]]);
  assert.deepEqual(migrate({ saveVer: 1, basket: "broken" }).basket, newSave().basket);
});
