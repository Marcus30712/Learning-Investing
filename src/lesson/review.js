// 말해 보기 복습 목록 — 순수 함수만. 받은 목록은 고치지 않고 언제나 새 배열을 돌려준다.
// 항목 모양: { lessonId, index, due: "YYYY-MM-DD", step, streak }
//  - step: 1 = 부분적으로 했어요, 2 = 못 했어요 (얼마나 어려웠는지 기록용)
//  - streak: 연달아 "잘 했어요"를 받은 횟수. 2가 되면 목록에서 뺀다.
import { localDate } from "../core/today.js";
import { isDate, nextDay } from "../core/rules.js";

const GRADUATE_STREAK = 2;

function plusDays(d, n) {
  let out = d;
  for (let i = 0; i < n; i++) out = nextDay(out);
  return out;
}
function cleanStreak(v) {
  return Number.isInteger(v) && v > 0 ? v : 0;
}
function same(e, c) {
  return e && e.lessonId === c.lessonId && e.index === c.index;
}

/** 말해 보기 평가를 반영한 새 복습 목록 */
export function applyRating(queue, card, rating, today = localDate()) {
  const list = Array.isArray(queue) ? queue : [];
  const found = list.find((e) => same(e, card));
  const base = found ? { ...found } : { lessonId: card.lessonId, index: card.index };
  const rest = list.filter((e) => !same(e, card));

  if (rating === "full") {
    const streak = cleanStreak(base.streak) + 1;
    if (streak >= GRADUATE_STREAK) return rest;
    const entry = { ...base, due: plusDays(today, 3), step: base.step ?? 1, streak };
    return found ? list.map((e) => (same(e, card) ? entry : e)) : [...rest, entry];
  }
  if (rating !== "partial" && rating !== "none") return list.slice();
  const entry = { ...base, due: nextDay(today), step: rating === "none" ? 2 : 1, streak: 0 };
  return found ? list.map((e) => (same(e, card) ? entry : e)) : [...rest, entry];
}

/** 오늘 복습할 항목(due <= today). due가 없거나 잘못됐으면 오늘 할 것으로 본다 */
export function dueToday(queue, today = localDate()) {
  return (Array.isArray(queue) ? queue : []).filter((e) => !isDate(e && e.due) || e.due <= today);
}

/** 없는 레슨, 범위 밖 번호, 말해 보기가 아닌 자리의 항목을 버린다 */
export function pruneReview(queue, lessonsById) {
  return (Array.isArray(queue) ? queue : []).filter((e) => {
    const lesson = e && lessonsById.get(e.lessonId);
    const item = lesson && Array.isArray(lesson.items) ? lesson.items[e.index] : null;
    return !!item && item.type === "speak";
  });
}
