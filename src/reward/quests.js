// 일일 퀘스트: 날짜로 3개 뽑기, 사건 집계, 상자. 순수 함수만.
// 보상은 전부 XP다(재화 없음). tick은 저장의 xp를 바꾸지 않고, 이번에 생긴 보상 XP 합(xp)만 알려 준다.
// 그 XP는 부르는 쪽(finish.js)이 earnXp로 넣는다 — 퀘스트 보상 XP는 "xp" 퀘스트에 다시 세지 않는다.
import { isDate } from "../core/rules.js";

export const CHEST_XP = 10;

// key = tick()에 들어오는 사건 이름: "lesson" | "perfect" | "speak_full" | "review" | "xp"
export const QUESTS = [
  { id: "q_lessons2", name: "레슨 2개 끝내기", key: "lesson", goal: 2, reward: 5 },
  { id: "q_xp20", name: "XP 20 얻기", key: "xp", goal: 20, reward: 5 },
  { id: "q_speak3", name: "말해 보기 3개 다 말하기", key: "speak_full", goal: 3, reward: 8 },
  { id: "q_review3", name: "복습 3개 하기", key: "review", goal: 3, reward: 5 },
  { id: "q_perfect", name: "실수 없이 레슨 끝내기", key: "perfect", goal: 1, reward: 8 },
];

function hashStr(str) {
  // FNV-1a 32비트
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 어느 회사든 복습할 항목이 하나라도 있나 */
function hasReview(save) {
  const packs = save && save.packs && typeof save.packs === "object" ? Object.values(save.packs) : [];
  return packs.some((p) => p && Array.isArray(p.review) && p.review.length > 0);
}

/** 같은 날짜 → 같은 3개. 퀘스트를 날짜 씨앗으로 섞은 뒤, 복습할 것이 없으면 q_review3을 빼고 앞의 3개 */
export function pickQuests(today, save) {
  const rng = mulberry32(hashStr(String(today)));
  const order = QUESTS.map((q) => q.id);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const noReview = !hasReview(save);
  return order.filter((id) => !(noReview && id === "q_review3")).slice(0, 3);
}

const KNOWN = new Set(QUESTS.map((q) => q.id));
const DAY_MS = 86400000;
const dayMs = (s) => (isDate(s) ? Date.parse(s + "T00:00:00Z") : NaN);

function wellFormed(q) {
  return !!q && typeof q === "object" && typeof q.date === "string" &&
    Array.isArray(q.ids) && q.ids.length === 3 && new Set(q.ids).size === 3 &&
    q.ids.every((id) => KNOWN.has(id)) &&
    Array.isArray(q.done) &&
    !!q.progress && typeof q.progress === "object" && !Array.isArray(q.progress);
}

/** 저장된 목록을 그대로 쓸지: 오늘 것이거나, 시계가 뒤로 간 경우 하루 앞 날짜까지만 */
function keepStored(q, today) {
  if (!wellFormed(q)) return false;
  const stored = dayMs(q.date), now = dayMs(today);
  if (!Number.isFinite(stored)) return false;
  if (q.date === today) return true;
  return Number.isFinite(now) && stored > now && stored - now <= DAY_MS;
}

/** 오늘의 퀘스트 목록을 저장에 고정. 이미 오늘 것이면 같은 저장을, 아니면 새 퀘스트를 넣은 새 저장을 돌려줌 */
export function ensureQuests(save, today) {
  if (keepStored(save.quests, today)) return save;
  return { ...save, quests: { date: today, ids: pickQuests(today, save), progress: {}, done: [], chest: false } };
}

/**
 * 사건 하나를 집계한다. 입력을 바꾸지 않는다.
 * @returns {{ save, finished: string[], chest: boolean, xp: number }} xp = 이번에 생긴 보상 XP(퀘스트 + 상자). 저장의 xp에는 아직 안 들어감
 */
export function tick(save, event, today, amount = 1) {
  const base = ensureQuests(save, today);
  // 시계가 뒤로 간 경우(저장된 날짜가 today보다 하루 뒤): 저장된 퀘스트를 그대로 두고 집계하지 않음
  if (base.quests.date !== today) return { save: base, finished: [], chest: false, xp: 0 };
  const n = typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? amount : 0;
  const quests = {
    ...base.quests,
    ids: [...base.quests.ids],
    progress: { ...base.quests.progress },
    done: [...base.quests.done],
  };
  let xp = 0;
  const finished = [];
  if (n > 0) {
    for (const id of quests.ids) {
      const q = QUESTS.find((x) => x.id === id);
      if (!q || q.key !== event || quests.done.includes(id)) continue;
      const cur = quests.progress[id];
      const prev = typeof cur === "number" && Number.isFinite(cur) && cur > 0 ? cur : 0;
      const p = Math.min(q.goal, prev + n);
      quests.progress[id] = p;
      if (p >= q.goal) {
        quests.done.push(id);
        finished.push(id);
        xp += q.reward;
      }
    }
  }
  let chest = false;
  if (!quests.chest && quests.ids.length > 0 && quests.ids.every((id) => quests.done.includes(id))) {
    quests.chest = true;
    chest = true;
    xp += CHEST_XP;
  }
  return { save: { ...base, quests }, finished, chest, xp };
}
