// 학습 길 계산 (순수 함수). 장 단위 잠금:
// - 1장(맨 앞 장)은 레슨을 순서대로 한다.
// - 1장의 모든 레슨을 끝내면 2장 이후 각 장의 첫 레슨이 열린다.
// - 각 장 안에서는 앞 레슨을 끝내야 다음 레슨이 열린다.
import { hasNewContent } from "./newcontent.js";

const lessonsOf = (c) => (c && Array.isArray(c.lessons) ? c.lessons : []);

/** 레슨 id마다 "done" | "open" | "locked" (current는 curriculum이 얹는다) */
function openMap(chapters, doneSet) {
  const list = Array.isArray(chapters) ? chapters : [];
  // 1장(id 1)이 있고, 레슨이 하나 이상이며, 모두 끝나야 다른 장이 열린다. 빈 장·없는 장이 문을 열어 주지 않는다
  const gate = list.find((c) => c && String(c.id) === "1");
  const gateLessons = lessonsOf(gate);
  const firstDone = gateLessons.length > 0 && gateLessons.every((l) => doneSet.has(l.id));
  const state = new Map();
  list.forEach((c, ci) => {
    lessonsOf(c).forEach((l, i) => {
      if (doneSet.has(l.id)) return state.set(l.id, "done");
      const chapterOpen = ci === 0 || firstDone;
      const prevDone = i === 0 || doneSet.has(lessonsOf(c)[i - 1].id);
      state.set(l.id, chapterOpen && prevDone ? "open" : "locked");
    });
  });
  return state;
}

/**
 * @param {{ chapters: {id,title,lessons}[], completed?: string[], currentId?: string|null, seenUpdates?: object }} o
 * @returns 장 배열. 레슨마다 status(done|current|open|locked)와 isNew(새 내용 점)
 */
export function curriculum({ chapters, completed, currentId = null, seenUpdates = {} } = {}) {
  const doneList = Array.isArray(completed) ? completed : [];
  const doneSet = new Set(doneList);
  const state = openMap(chapters, doneSet);
  const progress = { completed_lessons: doneList, seen_updates: seenUpdates };
  return (Array.isArray(chapters) ? chapters : []).map((c) => {
    const lessons = lessonsOf(c).map((l) => {
      let status = state.get(l.id);
      if (status === "open" && l.id === currentId) status = "current";
      return { id: l.id, title: l.title, goal: l.goal || "", status, isNew: hasNewContent(l, progress) };
    });
    return { id: c.id, title: c.title, done: lessons.filter((l) => l.status === "done").length, total: lessons.length, lessons };
  });
}

/** 홈 「지금 할 레슨」: 열린 장 중 가장 앞 장의 첫 미완료 레슨. 없으면 null */
export function nextLesson(chapters, completed) {
  const doneSet = new Set(Array.isArray(completed) ? completed : []);
  const state = openMap(chapters, doneSet);
  for (const c of Array.isArray(chapters) ? chapters : []) {
    for (const l of lessonsOf(c)) if (state.get(l.id) === "open") return l.id;
  }
  return null;
}
