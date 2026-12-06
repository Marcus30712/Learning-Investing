// 레벨 셈·레벨업 선물
// 기대값은 되도록 내보낸 상수·함수로 계산한다(60·10·20·2 같은 숫자를 바꿔도 몇 줄만 고치게).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LEVEL_MAX, LEVEL_BASE, LEVEL_STEP,
  xpForLevel, levelOf, levelProgress, levelTitle, applyLevels, newLevels, cleanLevels,
} from "../../src/core/levels.js";

const withXp = (xp, granted) => ({ xp, levels: { granted } });

test("levels: 상수", () => {
  assert.equal(LEVEL_MAX, 30);
  for (const c of [LEVEL_BASE, LEVEL_STEP]) assert.ok(Number.isInteger(c) && c > 0);
});

test("levels: xpForLevel 닻 값", () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 30);
  assert.equal(xpForLevel(3), 70);
  assert.equal(xpForLevel(10), 630);
  assert.equal(xpForLevel(13), 1020);
  assert.equal(xpForLevel(30), 4930);
});

test("levels: n→n+1 필요 XP = BASE + STEP × (n − 1)", () => {
  for (let n = 1; n < LEVEL_MAX; n++) {
    assert.equal(xpForLevel(n + 1) - xpForLevel(n), LEVEL_BASE + LEVEL_STEP * (n - 1));
  }
});

test("levels: levelOf 경계", () => {
  assert.equal(levelOf(29), 1);
  assert.equal(levelOf(30), 2);
  assert.equal(levelOf(69), 2);
  assert.equal(levelOf(70), 3);
  assert.equal(levelOf(4929), 29);
  assert.equal(levelOf(4930), 30);
  assert.equal(levelOf(99999), 30);
  assert.equal(levelOf(-5), 1);
  assert.equal(levelOf(NaN), 1);
  assert.equal(levelOf(undefined), 1);
  assert.equal(levelOf("30"), 1);
  for (let L = 1; L <= LEVEL_MAX; L++) {
    assert.equal(levelOf(xpForLevel(L)), L);
    if (L > 1) assert.equal(levelOf(xpForLevel(L) - 1), L - 1);
  }
});

test("levels: levelProgress", () => {
  assert.deepEqual(levelProgress(0), { level: 1, into: 0, need: xpForLevel(2) });
  assert.deepEqual(levelProgress(xpForLevel(2) + 5), { level: 2, into: 5, need: xpForLevel(3) - xpForLevel(2) });
  assert.deepEqual(levelProgress(xpForLevel(LEVEL_MAX)), { level: LEVEL_MAX, into: 0, need: 0 });
  assert.deepEqual(levelProgress(99999), { level: LEVEL_MAX, into: 0, need: 0 });
  assert.deepEqual(levelProgress(NaN), { level: 1, into: 0, need: xpForLevel(2) });
});

test("levels: levelTitle 5레벨마다", () => {
  const want = ["새내기 투자자", "적립 견습생", "분산 연습생", "절세 탐구생", "장기 투자자", "복리 장인"];
  for (let L = 1; L <= LEVEL_MAX; L++) {
    const tier = Math.floor((L - 1) / 5);
    assert.deepEqual(levelTitle(L), { ko: want[tier], key: `level.title.${tier + 1}` });
  }
  assert.equal(levelTitle(0).ko, "새내기 투자자");
  assert.equal(levelTitle(99).ko, "복리 장인");
});

test("levels: 한 레벨 오름 → levelUp, granted 갱신, 원본 그대로", () => {
  const prev = withXp(xpForLevel(2) - 1, 1);
  const next = { ...prev, xp: xpForLevel(2) };
  const r = applyLevels(prev, next);
  assert.deepEqual(r.levelUp, { from: 1, to: 2 });
  assert.equal(r.save.levels.granted, 2);
  assert.equal(next.levels.granted, 1);
});

test("levels: 두 레벨을 한 번에", () => {
  const r = applyLevels(withXp(20, 1), withXp(80, 1));
  assert.deepEqual(r.levelUp, { from: 1, to: 3 });
  assert.equal(r.save.levels.granted, 3);
});

test("levels: 같은 레벨업을 두 번 알리지 않음", () => {
  const r = applyLevels(withXp(xpForLevel(3), 3), withXp(xpForLevel(3) + 30, 3));
  assert.equal(r.levelUp, null);
  const r2 = applyLevels(withXp(xpForLevel(2), 5), withXp(xpForLevel(5), 5));
  assert.equal(r2.levelUp, null);
});

test("levels: 최고 레벨 뒤", () => {
  const r = applyLevels(withXp(xpForLevel(30), 30), withXp(xpForLevel(30) + 500, 30));
  assert.equal(r.levelUp, null);
});

test("levels: levels 칸이 없는 저장도 지나간 레벨은 알리지 않음", () => {
  const r = applyLevels({ xp: xpForLevel(5) }, { xp: xpForLevel(6) });
  assert.deepEqual(r.levelUp, { from: 5, to: 6 });
  assert.equal(r.save.levels.granted, 6);
});

test("levels: newLevels·cleanLevels", () => {
  assert.deepEqual(newLevels(), { granted: 1 });
  const L13 = xpForLevel(13);
  assert.deepEqual(cleanLevels("x", L13), { granted: 13 });
  assert.deepEqual(cleanLevels(null, L13), { granted: 13 });
  assert.deepEqual(cleanLevels({ granted: -1 }, L13), { granted: 13 });
  assert.deepEqual(cleanLevels({ granted: 2.5 }, L13), { granted: 13 });
  assert.deepEqual(cleanLevels("x", 0), { granted: 1 });
  assert.equal(cleanLevels({ granted: 99 }, L13).granted, LEVEL_MAX);
  assert.equal(cleanLevels({ granted: 3 }, L13).granted, 3);
});
