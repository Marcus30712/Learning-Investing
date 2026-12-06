// 저장: localStorage 한 칸에 JSON 하나(열쇠는 호출하는 쪽이 saveKey(cfg)로 넘김).
// 공통 칸(XP·레벨·연속 기록·퀘스트·배지·설정)과 회사별 진도(packs)로 나뉜다.
// saveVer는 1에서 시작한다. 형식이 바뀔 때를 위해 판 번호와 migrate 자리만 둔다.
import { newLevels, cleanLevels } from "../core/levels.js";
import { isDate, DAILY_GOALS } from "../core/rules.js";
import { normLang } from "../core/i18n.js";
import { newBasket } from "../basket/basket.js";
import { BASKET_IDS, HISTORY_MAX } from "../basket/market.js";

export const SAVE_VER = 1;
const BROKEN_SLOTS = 5; // .broken 다음 .broken.1 ~ .broken.5
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function newSave() {
  return {
    saveVer: SAVE_VER,
    xp: 0,
    levels: newLevels(),
    streak: { days: 0, best: 0, lastGoalDate: null, todayDate: null, todayXp: 0 },
    quests: { date: null, ids: [], progress: {}, done: [], chest: false },
    badges: [],
    stats: { lessons: 0, perfect: 0, speak_full: 0, review_items: 0 },
    settings: { sound: true, dailyGoal: 20, lang: "ko", langChosen: false, seenIntro: false }, // seenIntro: 처음 안내를 닫았는지. langChosen: 언어 단추를 직접 눌렀는지(아니면 열 때마다 휴대폰 언어)
    currentPack: null, // 지금 고른 회사 id
    packs: {},         // { 회사 id: PackProgress }
    basket: newBasket(), // 한여름의 바구니(features.basket). 넣은 XP는 돌아오지 않는다
  };
}

export function newPackProgress() {
  return {
    completed_lessons: [],
    current_lesson: null,
    review: [],        // [{ lessonId, index, due, step, streak }]
    weak_concepts: {},
    seen_updates: {},  // { 레슨 id: 끝까지 다시 본 날짜 }
  };
}

/** 회사 진도 칸. 없으면 만들어 넣고 돌려준다. 위험한 이름은 거절 */
export function packProgress(save, packId) {
  if (typeof packId !== "string" || BAD_KEYS.has(packId)) throw new Error(`회사 id가 잘못됨: ${String(packId)}`); // I18N_SKIP 개발자용 예외
  if (!isPlainObject(save.packs)) save.packs = {};
  if (!Object.hasOwn(save.packs, packId)) save.packs[packId] = newPackProgress();
  return save.packs[packId];
}

/** 화면에 보일 회사 고르기: 고른 회사가 목록에 있으면 그것, 없고 목록이 하나면 그것, 아니면 null(회사 고르기 화면) */
export function pickPack(save, availableIds) {
  const ids = Array.isArray(availableIds) ? availableIds : [];
  if (typeof save?.currentPack === "string" && ids.includes(save.currentPack)) return save.currentPack;
  return ids.length === 1 ? ids[0] : null;
}

const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

// 위험한 키를 빼고 얕게 복사한다.
function safeCopy(obj) {
  const out = {};
  for (const key of Object.keys(obj)) if (!BAD_KEYS.has(key)) out[key] = obj[key];
  return out;
}

// 기본값의 종류에 맞는 옛 값만 받아들이고, 아니면 기본값을 쓴다.
function coerce(d, v) {
  if (d === null) return v;                                   // null 기본: 무엇이든 받음
  if (Array.isArray(d)) return Array.isArray(v) ? v : d;
  if (typeof d === "number") {
    if (typeof v === "number") return Number.isFinite(v) ? v : d;
    if (typeof v === "string" && v.trim() !== "") {
      const n = Number(v);
      return Number.isFinite(n) ? n : d;
    }
    return d;
  }
  if (typeof d === "boolean") return typeof v === "boolean" ? v : d;
  if (typeof d === "string") return typeof v === "string" ? v : d;
  if (isPlainObject(d)) {
    if (!isPlainObject(v)) return d;
    return Object.keys(d).length > 0 ? fill(d, v) : safeCopy(v);
  }
  return v;
}

// 기본값 위에 옛 값을 덮는다. 기본값에 없는 칸은 그대로 남긴다.
function fill(defaults, raw) {
  const out = { ...defaults };
  for (const key of Object.keys(raw)) {
    if (BAD_KEYS.has(key)) continue;
    out[key] = Object.hasOwn(defaults, key) ? coerce(defaults[key], raw[key]) : raw[key];
  }
  return out;
}

const nonNegInt = (v) => Math.max(0, Math.floor(v));
const strs = (a) => a.filter((x) => typeof x === "string");
const dateOrNull = (v) => (isDate(v) ? v : null);
const okNum = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;

// 회사 하나의 진도를 정리한다(raw는 이미 복사본).
function cleanPack(raw) {
  const p = fill(newPackProgress(), raw);
  p.completed_lessons = [...new Set(strs(p.completed_lessons))];
  p.current_lesson = typeof p.current_lesson === "string" ? p.current_lesson : null;
  p.review = p.review
    .filter((e) => isPlainObject(e) && typeof e.lessonId === "string" && Number.isInteger(e.index) && e.index >= 0)
    .map(safeCopy);
  const wc = {};
  for (const [k, v] of Object.entries(p.weak_concepts)) if (okNum(v)) wc[k] = v;
  p.weak_concepts = wc;
  const su = {};
  for (const [k, v] of Object.entries(p.seen_updates)) if (typeof v === "string") su[k] = v;
  p.seen_updates = su;
  return p;
}

function cleanPacks(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [id, p] of Object.entries(raw)) {
    if (BAD_KEYS.has(id) || !isPlainObject(p)) continue;
    out[id] = cleanPack(p);
  }
  return out;
}

const finNonNeg = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** 바구니 칸 정리: 이상한 숫자는 0, 날짜 아닌 것은 null, 모르는 바구니는 버림 */
export function cleanBasket(raw) {
  const b = newBasket();
  if (!isPlainObject(raw)) return b;
  b.putIn = Math.floor(finNonNeg(raw.putIn));
  b.fees = finNonNeg(raw.fees);
  for (const k of ["lastDay", "firstDay", "lastMoveDay"]) b[k] = dateOrNull(raw[k]);
  const h = isPlainObject(raw.holdings) ? raw.holdings : {};
  for (const id of BASKET_IDS) b.holdings[id] = finNonNeg(h[id]);
  b.history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((e) => Array.isArray(e) && isDate(e[0]) && typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] >= 0)
    .map((e) => [e[0], e[1]]).slice(-HISTORY_MAX);
  return b;
}

// 값의 범위·종류를 맞춘다(타입은 fill에서 이미 맞춰져 있음).
function clean(s) {
  s.xp = nonNegInt(s.xp);
  s.streak.days = nonNegInt(s.streak.days);
  s.streak.best = nonNegInt(s.streak.best);
  s.streak.todayXp = nonNegInt(s.streak.todayXp);
  s.streak.lastGoalDate = dateOrNull(s.streak.lastGoalDate);
  s.streak.todayDate = dateOrNull(s.streak.todayDate);
  for (const k of Object.keys(s.stats)) {
    const v = s.stats[k];
    s.stats[k] = typeof v === "number" && Number.isFinite(v) ? nonNegInt(v) : 0;
  }
  s.badges = [...new Set(strs(s.badges))];
  const q = s.quests;
  q.date = dateOrNull(q.date);
  q.ids = strs(q.ids);
  q.done = strs(q.done);
  const prog = {};
  for (const [k, v] of Object.entries(q.progress)) if (okNum(v)) prog[k] = v;
  q.progress = prog;
  s.settings.lang = normLang(s.settings.lang);
  if (!DAILY_GOALS.includes(s.settings.dailyGoal)) s.settings.dailyGoal = 20;
  s.currentPack = typeof s.currentPack === "string" && !BAD_KEYS.has(s.currentPack) ? s.currentPack : null;
  s.packs = cleanPacks(s.packs);
  s.basket = cleanBasket(s.basket);
  return s;
}

export function migrate(raw) {
  if (!isPlainObject(raw)) return newSave();
  const oldVer = raw.saveVer;
  const ver = typeof oldVer === "number" && Number.isFinite(oldVer) ? oldVer : 1; // saveVer 없음 = 첫 판(1)
  // langChosen 칸이 없던 저장(쓰던 사람)은 「고른 것」으로 친다 — 열었을 때 갑자기 언어가 바뀌지 않게.
  // false로 저장된 것만 휴대폰 언어를 따른다(이상한 값도 「고른 것」).
  const rawSet = isPlainObject(raw.settings) ? raw.settings : {};
  const chosen = Object.hasOwn(rawSet, "langChosen") ? rawSet.langChosen !== false : true;
  const s = clean(fill(newSave(), structuredClone(raw)));
  s.settings.langChosen = chosen;
  s.levels = cleanLevels(raw.levels, s.xp);
  // 앞으로 판이 바뀌면 여기서 ver 보다 오래된 저장을 옮긴다. 지금은 옮길 것이 없다.
  s.saveVer = ver > SAVE_VER ? ver : SAVE_VER;
  return s;
}

// 깨진 원본을 남긴다. 이미 남긴 것은 덮지 않고 .broken.1 ~ .broken.5 중 빈 칸에 쓴다(모두 차면 .broken.5를 덮음).
function keepBroken(storage, text, key) {
  const keys = [key + ".broken"];
  for (let i = 1; i <= BROKEN_SLOTS; i++) keys.push(`${key}.broken.${i}`);
  try {
    const free = keys.find((k) => storage.getItem(k) === null);
    const at = free ?? keys[keys.length - 1];
    storage.setItem(at, text);
    return at;
  } catch { return null; /* 남기지 못해도 새 저장으로 시작 */ }
}

/** @returns {{ save, broken: string|null, readFailed: boolean, fresh: boolean }} broken = 깨진 원본을 남긴 칸 이름 */
export function loadEx(storage, key) {
  let text;
  try {
    text = storage.getItem(key);
  } catch {
    return { save: newSave(), broken: null, readFailed: true, fresh: false };
  }
  if (text === null || text === undefined) return { save: newSave(), broken: null, readFailed: false, fresh: true }; // 처음 여는 사람
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { save: newSave(), broken: keepBroken(storage, text, key), readFailed: false, fresh: false };
  }
  if (!isPlainObject(raw)) {
    return { save: newSave(), broken: keepBroken(storage, text, key), readFailed: false, fresh: false };
  }
  return { save: migrate(raw), broken: null, readFailed: false, fresh: false };
}

export function load(storage, key) {
  return loadEx(storage, key).save;
}

export function store(storage, save, key) {
  try {
    storage.setItem(key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
