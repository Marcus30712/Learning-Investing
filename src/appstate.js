// 앱이 쓰는 작은 순수 함수 모음: 하루 시작 정리, 보일 회사, 배지 판정 재료, 복습 목록 정리, 장 파일 주소, 개발판 색인, 하루 목표.
import { makePackIndex } from "./pack/packs.js";
import { pruneReview } from "./lesson/review.js";
import { DAILY_GOALS, nextDay, rollDay } from "./core/rules.js";
import { ensureQuests } from "./reward/quests.js";
import { advance } from "./basket/market.js";
import { newBasket } from "./basket/basket.js";

const arr = (v) => (Array.isArray(v) ? v : []);
const lessonsOf = (c) => arr(c && c.lessons);

/** 하루 시작 정리: 날이 바뀌었으면 연속 기록을 확인하고 오늘 퀘스트를 고른다(앱을 열 때, 날이 바뀔 때, 저장을 가져온 뒤) */
export function startDay(save, today) {
  const s = ensureQuests(rollDay(save, today).save, today);
  return { ...s, basket: advance(s.basket || newBasket(), today) }; // 바구니는 어제까지 따라잡기(비어 있으면 날짜만)
}

/** 예시가 아닌 회사가 하나라도 있으면 예시 회사를 뺀다(keepExample이면 둔다) */
export function visiblePacks(index, keepExample) {
  const list = arr(index);
  if (keepExample || !list.some((p) => !p.example)) return list.slice();
  return list.filter((p) => !p.example);
}

/** 배지 판정에 필요한 것: 회사별 레슨 수, 지금 회사 1장(맨 앞 장)의 레슨 id */
export function badgeCtx(index, packId) {
  const lessonCountByPack = {};
  for (const p of arr(index)) lessonCountByPack[p.id] = arr(p.chapters).reduce((n, c) => n + lessonsOf(c).length, 0);
  const cur = arr(index).find((p) => p.id === packId);
  const first = cur ? arr(cur.chapters)[0] : null;
  return { lessonCountByPack, chapter1LessonIds: lessonsOf(first).map((l) => l.id) };
}

/** 레슨이 든 장 항목(없으면 null) */
export function lessonChapter(pack, lessonId) {
  for (const c of arr(pack && pack.chapters)) if (lessonsOf(c).some((l) => l.id === lessonId)) return c;
  return null;
}

/** 복습 목록이 가리키는 장 id(겹침 없이, 색인에 없는 레슨은 뺌) */
export function reviewChapterIds(pack, queue) {
  const out = [];
  for (const e of arr(queue)) {
    const c = lessonChapter(pack, e && e.lessonId);
    if (c && !out.includes(c.id)) out.push(c.id);
  }
  return out;
}

/**
 * 복습 목록 정리. 색인에 없는 레슨은 버리고, 불러온 장의 항목은 pruneReview로 거른다.
 * 불러오지 못한 장(failedChapterIds)의 항목은 지우지 않고 남긴다(파일이 잠깐 안 와도 기록을 잃지 않게).
 */
export function pruneQueue(queue, pack, lessonsById, failedChapterIds = []) {
  const failed = arr(failedChapterIds).map(String);
  const kept = pruneReview(queue, lessonsById);
  return arr(queue).filter((e) => {
    const c = lessonChapter(pack, e && e.lessonId);
    if (!c) return false;
    if (failed.includes(String(c.id))) return true;
    return kept.includes(e);
  });
}

/** 장 파일 주소. 배포판은 build가 넣은 표(window.APP_CHAPTER_FILES)의 이름을 쓴다 */
export function chapterUrl(packId, file, builtFiles) {
  const name = builtFiles && builtFiles[packId] && builtFiles[packId][file];
  return typeof name === "string" && name ? name : `packs/${packId}/${file}`;
}

/** 개발판 색인: packs/index.json(폴더 이름 목록) → 각 pack.json과 장 파일 → makePackIndex. 못 받은 팩·장은 건너뜀 */
export async function buildDevIndex(fetchJson) {
  let slugs;
  try { slugs = arr(await fetchJson("packs/index.json")); } catch { return []; }
  const raws = [];
  for (const slug of slugs) {
    if (typeof slug !== "string") continue;
    let pack;
    try { pack = await fetchJson(`packs/${slug}/pack.json`); } catch { continue; }
    const chapters = [];
    for (const c of arr(pack && pack.chapters)) {
      try { chapters.push(await fetchJson(`packs/${slug}/${c.file}`)); } catch { /* 이 장만 비움 */ }
    }
    raws.push({ pack, chapters });
  }
  return makePackIndex(raws);
}

/** 하루 목표 바꾸기: 오늘 XP가 아직 없으면 바로, 있으면 내일부터(goal_pending). 같은 값이면 예약만 지운다 */
export function setDailyGoal(save, value, today) {
  if (!DAILY_GOALS.includes(value)) return save;
  const st = save.streak || {};
  const todayXp = st.todayDate === today ? st.todayXp || 0 : 0;
  if (value === save.settings.dailyGoal) return { ...save, goal_pending: null };
  if (todayXp === 0) return { ...save, settings: { ...save.settings, dailyGoal: value }, goal_pending: null };
  return { ...save, goal_pending: { value, from: nextDay(today) } };
}
