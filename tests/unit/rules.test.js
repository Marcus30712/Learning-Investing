// 진도 규칙 시험: 보상(XP만)·하루 XP·연속 기록·날 넘김·이정표·하루 목표 예약
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_GOALS, MILESTONES, isDate, nextDay, goalFor, settleGoal, rollDay, addDailyXp,
  applyMilestones, earnXp, lessonReward, reviewReward,
} from "../../src/core/rules.js";
import { xpForLevel } from "../../src/core/levels.js";

function fixture(over = {}) {
  return {
    xp: 0,
    streak: { days: 0, best: 0, lastGoalDate: null, todayDate: null, todayXp: 0 },
    settings: { dailyGoal: 20 },
    levels: { granted: 1 },
    ...over,
  };
}

test("상수", () => {
  assert.deepEqual(DAILY_GOALS, [10, 20, 30]);
  assert.deepEqual(MILESTONES, [7, 30, 100]);
});

test("reward: 첫 완료·실수 없음·힌트 없이 → xp 20, 재화 칸 없음", () => {
  assert.deepEqual(lessonReward({ firstTime: true, perfect: true, hintFreeWrite: true, isExam: false }), { xp: 20 });
});
test("reward: 평가 첫 완료 → xp 30", () => {
  assert.deepEqual(lessonReward({ firstTime: true, perfect: false, hintFreeWrite: false, isExam: true }), { xp: 30 });
});
test("reward: 첫 완료 기본 → xp 10", () => {
  assert.deepEqual(lessonReward({ firstTime: true, perfect: false, hintFreeWrite: false, isExam: false }), { xp: 10 });
});
test("reward: 다시 하기는 보너스 없음(평가 15, 보통 10)", () => {
  assert.deepEqual(lessonReward({ firstTime: false, perfect: true, hintFreeWrite: true, isExam: false }), { xp: 10 });
  assert.deepEqual(lessonReward({ firstTime: false, perfect: true, hintFreeWrite: true, isExam: true }), { xp: 15 });
});
test("reward: 복습 한 판 → xp 10", () => {
  assert.deepEqual(reviewReward(), { xp: 10 });
});

test("isDate·nextDay", () => {
  assert.equal(isDate("2026-02-28"), true);
  assert.equal(isDate("2026-02-30"), false);
  assert.equal(isDate("2026-2-3"), false);
  assert.equal(isDate(null), false);
  assert.equal(nextDay("2026-12-31"), "2027-01-01");
  assert.equal(nextDay("2028-02-28"), "2028-02-29");
  assert.throws(() => nextDay("엉터리"), Error);
});

test("addDailyXp: 목표(20)를 채우면 그날 인정, 같은 날 또 채워도 한 번만", () => {
  const s0 = fixture();
  const s1 = addDailyXp(s0, 10, "2026-10-29");
  assert.equal(s1.streak.days, 0);
  assert.equal(s1.xp, 10);
  const s2 = addDailyXp(s1, 10, "2026-10-29");
  assert.equal(s2.streak.days, 1);
  assert.equal(s2.streak.lastGoalDate, "2026-10-29");
  const s3 = addDailyXp(s2, 10, "2026-10-29");
  assert.equal(s3.streak.days, 1);
  assert.equal(s3.streak.todayXp, 30);
  assert.equal(s0.xp, 0); // 원본은 그대로
});

test("addDailyXp: 다음 날 이어서 채우면 연속 +1, 하루 건너뛰면 1부터", () => {
  let s = addDailyXp(fixture(), 20, "2026-10-29");
  s = addDailyXp(s, 20, "2026-10-30");
  assert.equal(s.streak.days, 2);
  assert.equal(s.streak.best, 2);
  s = addDailyXp(s, 20, "2026-11-02");
  assert.equal(s.streak.days, 1);
  assert.equal(s.streak.best, 2);
});

test("addDailyXp: 이상한 XP는 0으로, 이상한 날짜는 오류", () => {
  assert.equal(addDailyXp(fixture(), -5, "2026-10-29").xp, 0);
  assert.equal(addDailyXp(fixture(), NaN, "2026-10-29").xp, 0);
  assert.throws(() => addDailyXp(fixture(), 5, "x"), Error);
});

test("rollDay: 하루 빠지면 연속 기록이 0으로(보호권 없음), 어제까지 했으면 그대로", () => {
  const s0 = fixture({ streak: { days: 5, best: 5, lastGoalDate: "2026-10-28", todayDate: "2026-10-28", todayXp: 20 } });
  const kept = rollDay(s0, "2026-10-29");
  assert.equal(kept.broke, false);
  assert.equal(kept.save.streak.days, 5);
  const lost = rollDay(s0, "2026-10-30");
  assert.equal(lost.broke, true);
  assert.equal(lost.save.streak.days, 0);
  assert.equal(lost.save.streak.lastGoalDate, null);
  assert.equal(lost.save.streak.best, 5);
  assert.equal(s0.streak.days, 5);
  assert.notEqual(lost.save, s0);
});

test("rollDay: 달성일이 없거나 미래(시계 되돌림)면 건드리지 않음", () => {
  assert.equal(rollDay(fixture(), "2026-10-30").broke, false);
  const fut = fixture({ streak: { days: 3, best: 3, lastGoalDate: "2026-10-31", todayDate: null, todayXp: 0 } });
  const r = rollDay(fut, "2026-10-30");
  assert.equal(r.broke, false);
  assert.equal(r.save.streak.days, 3);
});

test("goalFor: 설정 값, 이상하면 20, 예약한 날이 되면 새 목표", () => {
  assert.equal(goalFor(fixture({ settings: { dailyGoal: 30 } }), "2026-10-29"), 30);
  assert.equal(goalFor(fixture({ settings: { dailyGoal: 7 } }), "2026-10-29"), 20);
  const s = fixture({ goal_pending: { value: 10, from: "2026-10-30" } });
  assert.equal(goalFor(s, "2026-10-29"), 20);
  assert.equal(goalFor(s, "2026-10-30"), 10);
});

test("settleGoal: 예약한 날이 되면 설정으로 옮기고 예약을 지움", () => {
  const s = fixture({ goal_pending: { value: 10, from: "2026-10-30" } });
  assert.equal(settleGoal(s, "2026-10-29"), s);
  const r = settleGoal(s, "2026-10-30");
  assert.equal(r.settings.dailyGoal, 10);
  assert.equal(r.goal_pending, null);
});

test("applyMilestones: 처음 7일에 닿을 때만 알림, 새 객체", () => {
  const prev = fixture({ streak: { days: 6, best: 6, lastGoalDate: null, todayDate: null, todayXp: 0 } });
  const next = fixture({ streak: { days: 7, best: 7, lastGoalDate: null, todayDate: null, todayXp: 0 } });
  const r = applyMilestones(prev, next);
  assert.equal(r.milestone, 7);
  assert.notEqual(r.save, next);
  assert.equal(applyMilestones(next, next).milestone, null);
});

test("earnXp: 레벨이 오르면 levelUp(재화 없음), 안 오르면 null", () => {
  const s0 = fixture({ xp: xpForLevel(2) - 5 });
  const r = earnXp(s0, 10, "2026-10-29");
  assert.deepEqual(r.levelUp, { from: 1, to: 2 });
  assert.equal(r.save.levels.granted, 2);
  assert.equal(r.milestone, null);
  assert.equal("bytes" in r.save, false);
  assert.equal(s0.xp, xpForLevel(2) - 5);
  assert.equal(earnXp(fixture(), 10, "2026-10-29").levelUp, null);
});
