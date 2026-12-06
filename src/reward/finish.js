// 레슨·복습이 끝났을 때 저장에 반영하는 순수 함수. 받은 저장은 바꾸지 않고 새 저장을 돌려준다.
// 순서: 진도·복습 목록 → 보상 XP(하루 XP·연속 기록) → 퀘스트 집계(보상 XP는 한 번 더 넣음) → 배지
import { lessonReward, reviewReward, earnXp } from "../core/rules.js";
import { localDate } from "../core/today.js";
import { packProgress } from "../save/save.js";
import { applyRating } from "../lesson/review.js";
import { markSeen } from "../pack/newcontent.js";
import { tick, ensureQuests } from "./quests.js";
import { checkBadges } from "./badges.js";

const WEAK_SCORE = 3;   // 틀린 개념의 약한 정도 점수

// XP를 넣고 레벨업 구간을 이어 붙인다(레벨업이 두 번 나와도 처음 from ~ 마지막 to 하나로)
function addXp(st, xp) {
  if (!(xp > 0)) return;
  const r = earnXp(st.s, xp, st.today);
  st.s = r.save;
  if (r.milestone) st.milestone = r.milestone;
  if (r.levelUp) st.level = st.level ? { from: st.level.from, to: r.levelUp.to } : { ...r.levelUp };
}

// 사건을 집계하고, 퀘스트 보상 XP를 저장에 넣는다
function runQuests(st, events) {
  st.s = ensureQuests(st.s, st.today);
  let bonus = 0;
  let chest = false;
  const finished = [];
  for (const [name, amount] of events) {
    if (!(amount > 0)) continue;
    const r = tick(st.s, name, st.today, amount);
    st.s = r.save;
    finished.push(...r.finished);
    chest = chest || r.chest;
    bonus += r.xp;
  }
  addXp(st, bonus);
  return { finished, chest };
}

function finalize(st, before, ctx, extra) {
  const c = { ...(ctx || {}), packId: st.packId };
  const got = checkBadges(st.s, c);
  st.s = { ...st.s, badges: [...st.s.badges, ...got] };
  const gained = { xp: st.s.xp - before.xp, badges: got, ...extra };
  if (st.level) gained.level = st.level;
  return { save: st.s, gained };
}

/**
 * 레슨 끝 처리.
 * @param save    현재 저장(바꾸지 않음)
 * @param packId  회사 id
 * @param info    { lessonId, perfect, weak: string[], speakRatings: {[번호]: "full"|"partial"|"none"},
 *                  updated?: string|null (레슨의 고친 날짜, 새 내용 점을 지우는 데 씀), isExam?: boolean }
 * @param now     Date
 * @param ctx     배지 판정용: { lessonCountByPack: {[회사 id]: 레슨 수}, chapter1LessonIds: string[] } (packId는 위 인자로 채움)
 * @returns {{ save, gained: { xp, level?: {from,to}, badges: string[], quests: string[], chest: boolean, milestone: number|null } }}
 */
export function finishLesson(save, packId, info, now = new Date(), ctx = {}) {
  const today = localDate(now);
  const st = { s: structuredClone(save), today, packId, level: null, milestone: null };
  const prog = packProgress(st.s, packId);          // 위험한 id면 여기서 예외
  const lessonId = info.lessonId;
  const firstTime = !prog.completed_lessons.includes(lessonId);
  const perfect = !!info.perfect;

  // 진도
  let review = prog.review;
  let fulls = 0;
  for (const [key, rating] of Object.entries(info.speakRatings || {})) {
    const index = Number(key);
    if (!Number.isInteger(index) || index < 0) continue;
    if (rating === "full") fulls++;
    review = applyRating(review, { lessonId, index }, rating, today);
  }
  const weak = { ...prog.weak_concepts };
  for (const c of info.weak || []) if (typeof c === "string") weak[c] = WEAK_SCORE;
  let next = {
    ...prog,
    completed_lessons: firstTime ? [...prog.completed_lessons, lessonId] : prog.completed_lessons,
    review,
    weak_concepts: weak,
  };
  next = markSeen(next, { id: lessonId, updated: info.updated });
  st.s.packs[packId] = next;
  st.s.stats = {
    ...st.s.stats,
    lessons: st.s.stats.lessons + 1,
    perfect: st.s.stats.perfect + (perfect ? 1 : 0),
    speak_full: st.s.stats.speak_full + fulls,
  };

  // 보상
  const reward = lessonReward({ firstTime, perfect, hintFreeWrite: false, isExam: !!info.isExam });
  const before = { xp: save.xp };
  addXp(st, reward.xp);
  const q = runQuests(st, [["lesson", 1], ["xp", reward.xp], ["perfect", perfect ? 1 : 0], ["speak_full", fulls]]);

  return finalize(st, before, ctx, { quests: q.finished, chest: q.chest, milestone: st.milestone });
}

/**
 * 복습 화면 끝 처리. ratings = [{ lessonId, index, rating }] — 복습한 카드마다 하나.
 * 복습한 카드 수만큼 stats.review_items가 늘고, 카드가 하나라도 있으면 reviewReward() XP를 준다.
 * @returns {{ save, gained }} finishLesson과 같은 모양
 */
export function finishReview(save, packId, ratings, now = new Date(), ctx = {}) {
  const today = localDate(now);
  const st = { s: structuredClone(save), today, packId, level: null, milestone: null };
  const prog = packProgress(st.s, packId);
  const list = Array.isArray(ratings) ? ratings.filter((r) => r && typeof r.lessonId === "string" && Number.isInteger(r.index)) : [];
  let review = prog.review;
  let fulls = 0;
  for (const r of list) {
    if (r.rating === "full") fulls++;
    review = applyRating(review, { lessonId: r.lessonId, index: r.index }, r.rating, today);
  }
  st.s.packs[packId] = { ...prog, review };
  st.s.stats = {
    ...st.s.stats,
    speak_full: st.s.stats.speak_full + fulls,
    review_items: st.s.stats.review_items + list.length,
  };

  const before = { xp: save.xp };
  if (list.length > 0) addXp(st, reviewReward().xp);
  const q = runQuests(st, [["review", list.length], ["xp", list.length > 0 ? reviewReward().xp : 0], ["speak_full", fulls]]);

  return finalize(st, before, ctx, { quests: q.finished, chest: q.chest, milestone: st.milestone });
}
