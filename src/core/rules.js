// 진도 규칙 — 순수 함수만. 실제 시계는 읽지 않고 "YYYY-MM-DD" 문자열을 받는다.
// 모든 함수는 받은 저장을 고치지 않고, 변화가 없어도 언제나 새 객체를 돌려준다.
import { applyLevels } from "./levels.js";

export const MILESTONES = [7, 30, 100];

// ---- 날짜 계산 (UTC로 해서 서머타임 영향 없음) ----
const DAY_MS = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function dayNum(d) {
  const [y, m, dd] = d.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, dd) / DAY_MS);
}
function fromDayNum(n) {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}
function prevDay(d) {
  return fromDayNum(dayNum(d) - 1);
}

// "YYYY-MM-DD" 모양이고 실제로 있는 날짜인지 (UTC로 되돌려 같은지 확인)
export function isDate(s) {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  return fromDayNum(dayNum(s)) === s;
}
function requireDate(today) {
  if (!isDate(today)) throw new Error(`날짜 형식이 잘못됨: ${String(today)}`);   // I18N_SKIP 개발자용 예외(화면에 안 나옴)
}
function cleanXp(xp) {
  return typeof xp === "number" && Number.isFinite(xp) && xp > 0 ? xp : 0;
}
// 저장된 마지막 달성일: 잘못된 형식이거나 오늘보다 2일 이상 뒤(시계 되돌림이 큼)면 없는 것으로 본다.
// 하루 뒤까지는 그대로 둔다(이미 센 날로 취급).
function usableLast(last, today) {
  if (!isDate(last)) return null;
  return dayNum(last) - dayNum(today) <= 1 ? last : null;
}
export const DAILY_GOALS = [10, 20, 30];
function dailyGoal(save) {
  const g = save.settings && save.settings.dailyGoal;
  return DAILY_GOALS.includes(g) ? g : 20;
}
export function nextDay(d) {
  requireDate(d);
  return fromDayNum(dayNum(d) + 1);
}
// 하루 목표 예약: 설정에서 바꾼 목표는 다음 날부터. goal_pending = { value, from }
function duePending(save, today) {
  const p = save && save.goal_pending;
  if (!p || !DAILY_GOALS.includes(p.value) || !isDate(p.from) || !isDate(today)) return null;
  return dayNum(today) >= dayNum(p.from) ? p.value : null;
}
/** 그날 쓰는 하루 목표: 예약한 날이 됐으면 새 목표, 아니면 지금 목표(10·20·30이 아니면 20) */
export function goalFor(save, today) {
  return duePending(save, today) ?? dailyGoal(save);
}
/** 예약한 날이 됐으면 새 목표를 설정으로 옮기고 예약을 지운다(아니면 같은 저장) */
export function settleGoal(save, today) {
  const v = duePending(save, today);
  if (v === null) return save;
  return { ...save, settings: { ...save.settings, dailyGoal: v }, goal_pending: null };
}
function copy(save) {
  return { ...save, streak: { ...save.streak } };
}

// ---- 보상 (XP만) ----
// 처음 끝내면 XP 10(평가 30) + 실수 없음 +5 + 힌트 없음 +5. 다시 하기는 고정 XP 10(평가 15), 보너스 없음.
export function lessonReward({ firstTime, perfect, hintFreeWrite, isExam }) {
  if (!firstTime) return { xp: isExam ? 15 : 10 };
  return { xp: (isExam ? 30 : 10) + (perfect ? 5 : 0) + (hintFreeWrite ? 5 : 0) };
}

// 복습 한 판: XP 10
export function reviewReward() {
  return { xp: 10 };
}

// ---- 날 넘김 ----
// 앱을 열 때 호출. 마지막 달성일과 오늘 사이(양 끝 제외)에 빠진 날이 있으면 연속 기록을 0으로 돌린다.
// - 저장된 lastGoalDate가 없거나 잘못됐으면: 아무것도 바꾸지 않음
// - lastGoalDate가 오늘 이후(시계를 뒤로 돌림)면: 아무것도 바꾸지 않음
//   (2일 이상 뒤면 없는 것으로 보고, 다음 목표 달성 때 1부터 다시 셈)
export function rollDay(save, today) {
  requireDate(today);
  const out = copy(settleGoal(save, today));
  const last = usableLast(save.streak.lastGoalDate, today);
  if (last === null) return { save: out, broke: false };
  const missed = dayNum(today) - dayNum(last) - 1;
  if (missed <= 0) return { save: out, broke: false };
  out.streak.days = 0;
  out.streak.lastGoalDate = null;
  return { save: out, broke: true };
}

// ---- 하루 XP와 연속 기록 ----
// 날이 바뀌었으면 rollDay를 먼저 적용(앱이 rollDay를 건너뛰고 이어서 실행된 경우 대비).
// 하루 목표가 10·20·30이 아니면 20으로 본다.
// 오늘 합계가 목표 이상이고 오늘이 아직 인정되지 않았으면 그날을 인정한다.
export function addDailyXp(save, xp, today) {
  requireDate(today);
  const add = cleanXp(xp);
  let s = copy(save);
  if (s.streak.todayDate !== today) {
    s = rollDay(s, today).save;
    s.streak.todayDate = today;
    s.streak.todayXp = 0;
  }
  const st = s.streak;
  st.todayXp += add;
  s.xp = save.xp + add;

  const last = usableLast(st.lastGoalDate, today);
  const alreadyCounted = last !== null && dayNum(last) >= dayNum(today); // 오늘 또는 미래(시계 되돌림)
  if (!alreadyCounted && st.todayXp >= goalFor(save, today)) {
    st.days = last === prevDay(today) ? st.days + 1 : 1;
    st.lastGoalDate = today;
    st.best = Math.max(st.best || 0, st.days);
  }
  return s;
}

// ---- 연속 기록 이정표: 7일·30일·100일 ----
// 각 이정표는 평생 한 번 — 이전 저장의 best가 그 숫자보다 작을 때만 알린다. 저장 값은 바꾸지 않고 새 객체만 돌려준다.
export function applyMilestones(prevSave, nextSave) {
  const prevBest = prevSave.streak.best || 0;
  const days = nextSave.streak.days;
  let milestone = null;
  for (const n of MILESTONES) {
    if (days >= n && prevBest < n) milestone = n;
  }
  return { save: { ...nextSave, streak: { ...nextSave.streak } }, milestone };
}

// 앱이 쓰는 XP 적립 입구: 하루 XP·연속 기록 + 이정표 + 레벨업 알림
export function earnXp(save, xp, today) {
  const next = addDailyXp(save, xp, today);
  const m = applyMilestones(save, next);
  const lv = applyLevels(save, m.save);
  return { save: lv.save, milestone: m.milestone, levelUp: lv.levelUp };
}
