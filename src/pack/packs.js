// 팩 불러오기.
// - 레슨 목록(index): 회사마다 장·레슨 stub(카드·문제 없음). 학습 길·진도는 이것만 쓴다.
//   배포판은 build가 window.APP_PACK_INDEX로 넣고, 개발 서버도 같은 모양을 준다.
//   목록의 모양은 makePackIndex 한 곳에서만 만든다.
// - 장 파일(chN.json): 레슨을 열 때 loadChapter로 따로 받는다. 망가진 문제는 걸러 뺀다.
import { itemErrors } from "./schema.js";
import { lessonUpdated } from "./newcontent.js";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";
const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
const strOr = (v, d = "") => (typeof v === "string" ? v : d);

function normSources(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((s) => isObj(s) && isStr(s.id) && isStr(s.title)).map((s) => ({ ...s }));
}

function normLesson(l) {
  if (!isObj(l) || !isStr(l.id) || !isStr(l.title)) return null;
  return {
    id: l.id,
    title: l.title,
    goal: strOr(l.goal),
    summary: Array.isArray(l.summary) ? l.summary.filter(isStr) : [],
    updated: lessonUpdated(l),
    itemCount: count(l.itemCount),
    speakCount: count(l.speakCount),
  };
}

function normChapter(c) {
  if (!isObj(c) || !(isStr(c.id) || Number.isInteger(c.id)) || !isStr(c.title) || !isStr(c.file)) return null;
  const lessons = (Array.isArray(c.lessons) ? c.lessons : []).map(normLesson).filter(Boolean);
  return { id: c.id, title: c.title, file: c.file, lessons };
}

function normPack(p) {
  if (!isObj(p) || !isStr(p.id) || !isStr(p.name)) return null;
  return {
    id: p.id,
    name: p.name,
    role: strOr(p.role),
    summary: strOr(p.summary),
    example: p.example === true,
    version: strOr(p.version),
    sources: normSources(p.sources),
    chapters: (Array.isArray(p.chapters) ? p.chapters : []).map(normChapter).filter(Boolean),
  };
}

/** 팩 목록(예: window.APP_PACK_INDEX)을 같은 모양으로 다듬는다. 망가진 팩·장·레슨은 던지지 않고 뺀다 */
export function packIndex(raw) {
  return (Array.isArray(raw) ? raw : []).map(normPack).filter(Boolean);
}

function stubOf(l) {
  const items = Array.isArray(l.items) ? l.items : [];
  const speakCount = items.filter((i) => isObj(i) && i.type === "speak").length;
  return {
    id: l.id, title: l.title, goal: l.goal, summary: l.summary, updated: l.updated,
    itemCount: items.length - speakCount, speakCount,
  };
}

/** 팩 원본들 [{ pack: pack.json 내용, chapters: [chN.json 내용…] }]로 레슨 목록을 만든다(빌드·개발 서버가 부른다) */
export function makePackIndex(rawPacks) {
  const built = (Array.isArray(rawPacks) ? rawPacks : []).map((r) => {
    const pack = isObj(r && r.pack) ? r.pack : {};
    const files = Array.isArray(r && r.chapters) ? r.chapters : [];
    const chapters = (Array.isArray(pack.chapters) ? pack.chapters : []).map((c) => {
      const data = files.find((f) => isObj(f) && isObj(c) && f.id === c.id);
      const lessons = isObj(data) && Array.isArray(data.lessons) ? data.lessons.filter(isObj).map(stubOf) : [];
      return { ...c, lessons };
    });
    return { ...pack, chapters };
  });
  return packIndex(built);
}

/**
 * 장 하나 불러오기. fetchJson(path)은 부르는 쪽이 주는 async 함수(장의 file 값을 받는다).
 * @returns {Promise<{ok:true, chapter, skipped:number} | {ok:false, error:string}>} 던지지 않는다
 */
// opts.explain === false 이면 「동료에게 설명해 보기」(mode explain) 카드를 뺀다(features.explain).
export async function loadChapter(fetchJson, pack, chapterId, opts = {}) {
  const keepExplain = !(opts && opts.explain === false);
  try {
    const entry = ((pack && pack.chapters) || []).find((c) => String(c.id) === String(chapterId));
    if (!entry) return { ok: false, error: `없는 장이에요: ${String(chapterId)}` };
    const data = await fetchJson(entry.file);
    if (!isObj(data) || !Array.isArray(data.lessons)) return { ok: false, error: `${entry.file} 모양이 맞지 않아요` };
    const sourceIds = new Set(((pack && pack.sources) || []).map((s) => s.id));
    let skipped = 0;
    const lessons = [];
    for (const l of data.lessons) {
      if (!isObj(l) || !isStr(l.id)) continue;
      const items = [];
      for (const it of Array.isArray(l.items) ? l.items : []) {
        if (!keepExplain && isObj(it) && it.type === "speak" && it.mode === "explain") continue;
        if (itemErrors(it, sourceIds).length) skipped += 1;
        else items.push(it);
      }
      lessons.push({ ...l, cards: Array.isArray(l.cards) ? l.cards : [], items });
    }
    return { ok: true, chapter: { ...data, lessons }, skipped };
  } catch (e) {
    return { ok: false, error: e && e.message ? String(e.message) : String(e) };
  }
}
