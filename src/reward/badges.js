import { newBasket, summary } from "../basket/basket.js";
import { BASKET_IDS } from "../basket/market.js";

const basketOf = (s) => (s && s.basket) || newBasket();
const holdOK = (s, ctx, n) => typeof ctx.today === "string" && basketOf(s).putIn > 0 && summary(basketOf(s), ctx.today).holdDays >= n;

// 배지 판정. 새로 얻은 id만 돌려준다. 배지 id는 저장에 남으므로 바꾸지 않는다.
export const BADGES = [
  { id: "first_lesson", name: "첫 레슨", desc: "첫 레슨을 끝내요" },
  { id: "first_perfect", name: "첫 완벽", desc: "실수 없이 레슨을 끝내요" },
  { id: "chapter1_done", name: "1장 완료", desc: "1장의 모든 레슨을 끝내요" },
  { id: "first_speak_full", name: "다 말했어요", desc: "말해 보기를 \"다 말했어요\"로 끝내요" },
  { id: "review_10", name: "복습 10장", desc: "복습 카드를 10장 해요" },
  { id: "streak_7", name: "연속 7일", desc: "7일 연속으로 하루 목표를 채워요" },
  { id: "pack_complete", name: "과정 완주", desc: "모든 레슨을 끝내요" },
  { id: "second_pack", name: "두 번째 과정", desc: "두 번째 과정의 레슨을 끝내요" },
  { id: "basket_first", name: "첫 바구니", desc: "바구니에 처음 XP를 넣어요", basket: true },
  { id: "basket_spread", name: "나눠 담기", desc: "바구니 3개 이상에 각각 10% 넘게 담아요", basket: true },
  { id: "basket_hold_30", name: "30일 들고 가기", desc: "옮기지 않고 30일 들고 가요", basket: true },
  { id: "basket_hold_100", name: "100일 들고 가기", desc: "옮기지 않고 100일 들고 가요", basket: true },
];

/** 이 앱에서 보이는 배지(바구니가 꺼져 있으면 바구니 배지를 뺀다) */
export function visibleBadges(features) {
  const on = !!(features && features.basket === true);
  return BADGES.filter((b) => on || !b.basket);
}

const stat = (s, k) => (s.stats && Number(s.stats[k])) || 0;
const doneOf = (s, packId) => {
  const p = s.packs && typeof packId === "string" && Object.hasOwn(s.packs, packId) ? s.packs[packId] : null;
  return p && Array.isArray(p.completed_lessons) ? p.completed_lessons : [];
};

// ctx = 저장만으로는 알 수 없는 것(없어도 되고, 없으면 관련 배지만 건너뜀):
//   packId: 지금 끝낸 회사 id
//   lessonCountByPack: { [회사 id]: 그 회사의 레슨 수 }  → pack_complete
//   chapter1LessonIds: string[]  지금 회사 1장의 레슨 id 전부  → chapter1_done
export const RULES = {
  first_lesson: (s) => stat(s, "lessons") >= 1,
  first_perfect: (s) => stat(s, "perfect") >= 1,
  chapter1_done: (s, ctx) => {
    const ids = ctx.chapter1LessonIds;
    if (!Array.isArray(ids) || ids.length === 0) return false;
    const done = doneOf(s, ctx.packId);
    return ids.every((id) => done.includes(id));
  },
  first_speak_full: (s) => stat(s, "speak_full") >= 1,
  review_10: (s) => stat(s, "review_items") >= 10,
  streak_7: (s) => ((s.streak && s.streak.best) || 0) >= 7,
  pack_complete: (s, ctx) => {
    const counts = ctx.lessonCountByPack;
    const n = counts && typeof ctx.packId === "string" && Object.hasOwn(counts, ctx.packId) ? counts[ctx.packId] : 0;
    return Number.isInteger(n) && n > 0 && new Set(doneOf(s, ctx.packId)).size >= n;
  },
  basket_first: (s) => basketOf(s).putIn > 0,
  basket_spread: (s) => {
    const b = basketOf(s);
    const sum = summary(b).total;
    return sum > 0 && BASKET_IDS.filter((id) => (b.holdings[id] || 0) >= sum * 0.1).length >= 3;
  },
  basket_hold_30: (s, ctx) => holdOK(s, ctx, 30),
  basket_hold_100: (s, ctx) => holdOK(s, ctx, 100),
  second_pack: (s) =>
    Object.values(s.packs || {}).filter((p) => p && Array.isArray(p.completed_lessons) && p.completed_lessons.length > 0).length >= 2,
};

export function checkBadges(save, ctx = {}) {
  const have = new Set(save.badges || []);
  return BADGES.map((b) => b.id).filter((id) => !have.has(id) && RULES[id](save, ctx || {}));
}
