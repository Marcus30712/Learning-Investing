// 「새 내용」 점. 순수 함수만.
// - 내용을 고친 레슨에는 데이터에 updated: "YYYY-MM-DD"가 있고, 레슨 목록 stub에도 옮겨진다.
// - 진도의 seen_updates = { 레슨 id: 끝까지 다시 본 날짜 }.
// - 점: 끝낸 레슨 + updated 있음 + (본 기록이 없거나 updated가 본 날짜보다 새로움).
//   처음 보는(끝내지 않은) 레슨에는 점을 띄우지 않는다.

export const UPDATED_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 레슨(또는 stub)의 고친 날짜. 형식이 맞지 않으면 null */
export function lessonUpdated(l) {
  const u = l && l.updated;
  return typeof u === "string" && UPDATED_RE.test(u) ? u : null;
}

/** 이 레슨에 「새 내용」 점을 띄우나. progress = 회사 진도 칸 */
export function hasNewContent(stub, progress) {
  const u = lessonUpdated(stub);
  if (!u || !progress || !Array.isArray(progress.completed_lessons)) return false;
  if (!progress.completed_lessons.includes(stub.id)) return false;
  const seen = progress.seen_updates && typeof progress.seen_updates === "object" ? progress.seen_updates : {};
  const s = Object.hasOwn(seen, stub.id) ? seen[stub.id] : null;
  return typeof s !== "string" || !UPDATED_RE.test(s) || u > s; // 같은 형식의 날짜 글자는 글자 순서가 곧 날짜 순서
}

/** 레슨을 끝까지 본 뒤: updated가 있으면 그 날짜를 기록한 새 진도, 없으면 같은 진도. 원본은 바꾸지 않는다 */
export function markSeen(progress, lesson) {
  const u = lessonUpdated(lesson);
  if (!u || !lesson.id) return progress;
  return { ...progress, seen_updates: { ...(progress && progress.seen_updates), [lesson.id]: u } };
}
