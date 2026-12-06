// 배지 판정. 새로 얻은 id만 돌려준다. 배지 id는 저장에 남으므로 바꾸지 않는다.
export const BADGES = [
  { id: "first_lesson", name: "첫 레슨", desc: "첫 레슨을 끝내요" },
  { id: "first_perfect", name: "첫 완벽", desc: "실수 없이 레슨을 끝내요" },
  { id: "chapter1_done", name: "1장 완료", desc: "1장의 모든 레슨을 끝내요" },
  { id: "first_speak_full", name: "다 말했어요", desc: "말해 보기를 \"다 말했어요\"로 끝내요" },
  { id: "review_10", name: "복습 10장", desc: "복습 카드를 10장 해요" },
  { id: "streak_7", name: "연속 7일", desc: "7일 연속으로 하루 목표를 채워요" },
  { id: "pack_complete", name: "회사 정복", desc: "한 회사의 모든 레슨을 끝내요" },
  { id: "second_pack", name: "두 번째 회사", desc: "두 번째 회사의 레슨을 끝내요" },
];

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
  second_pack: (s) =>
    Object.values(s.packs || {}).filter((p) => p && Array.isArray(p.completed_lessons) && p.completed_lessons.length > 0).length >= 2,
};

export function checkBadges(save, ctx = {}) {
  const have = new Set(save.badges || []);
  return BADGES.map((b) => b.id).filter((id) => !have.has(id) && RULES[id](save, ctx || {}));
}
