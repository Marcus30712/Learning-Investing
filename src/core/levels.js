// 레벨(순수 함수). 레벨은 늘 save.xp에서 계산한다(따로 저장하지 않음).
// save.levels.granted에는 이미 알려 준 최고 레벨만 적는다. 선물·재화는 없다.

export const LEVEL_MAX = 30;
export const LEVEL_BASE = 30;   // 1→2에 필요한 XP
export const LEVEL_STEP = 10;   // 레벨마다 더 필요한 XP

const TITLES = ["새내기 투자자", "적립 견습생", "분산 연습생", "절세 탐구생", "장기 투자자", "복리 장인"]; // I18N_SKIP: 한국어 이름표, 영어는 key로
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const okXp = (xp) => (typeof xp === "number" && Number.isFinite(xp) && xp > 0 ? xp : 0);
const clampLevel = (L) => Math.min(LEVEL_MAX, Math.max(1, Number.isFinite(L) ? Math.floor(L) : 1));

/** 레벨 L에 닿는 누적 XP. 1이면 0 */
export function xpForLevel(L) {
  const n = clampLevel(L) - 1;
  return LEVEL_BASE * n + (LEVEL_STEP / 2) * n * (n - 1);
}

/** 누적 XP의 레벨(1~30). 음수·NaN·숫자가 아니면 1 */
export function levelOf(xp) {
  const x = okXp(xp);
  let L = 1;
  while (L < LEVEL_MAX && x >= xpForLevel(L + 1)) L++;
  return L;
}

/** 다음 레벨까지의 막대용. 최고 레벨이면 need 0 */
export function levelProgress(xp) {
  const level = levelOf(xp);
  if (level >= LEVEL_MAX) return { level, into: 0, need: 0 };
  const base = xpForLevel(level);
  return { level, into: okXp(xp) - base, need: xpForLevel(level + 1) - base };
}

/** 이름표: 5레벨마다 바뀐다. key는 영어판 열쇠(level.title.1~6) */
export function levelTitle(L) {
  const tier = Math.floor((clampLevel(L) - 1) / 5);
  return { ko: TITLES[tier], key: `level.title.${tier + 1}` };
}

export const newLevels = () => ({ granted: 1 });

/** 저장의 levels 칸 정리. 망가진 granted의 기본값은 levelOf(xp) — 지나간 레벨업을 다시 알리지 않게 */
export function cleanLevels(raw, xp) {
  const g = isObj(raw) ? raw.granted : undefined;
  const granted = Number.isInteger(g) && g >= 1 ? Math.min(LEVEL_MAX, g) : levelOf(xp);
  return { granted };
}

/**
 * XP가 바뀐 뒤 레벨업 알림. 이미 알린 레벨(granted)과 이전 XP의 레벨까지는 알리지 않는다.
 * @returns {{ save, levelUp: { from, to } | null }}
 */
export function applyLevels(prevSave, nextSave) {
  const prevLv = isObj(prevSave?.levels) ? prevSave.levels : null;
  const granted = Number.isInteger(prevLv?.granted) ? prevLv.granted : 1;
  const from = Math.max(granted, levelOf(prevSave?.xp));
  const to = levelOf(nextSave.xp);
  if (to <= from) return { save: nextSave, levelUp: null };
  const levels = { ...newLevels(), ...(isObj(nextSave.levels) ? nextSave.levels : {}), granted: to };
  return { save: { ...nextSave, levels }, levelUp: { from, to } };
}
