import { test } from "node:test";
import assert from "node:assert/strict";
import { newSession, mark, touchResult, finishInfo } from "../../src/lesson/session.js";
import { answer, rateSpeak, nextCard, current } from "../../src/lesson/lessonflow.js";

const lesson = {
  id: "2-1",
  cards: [{ say: "c" }],
  items: [
    { type: "choice", concept: "refund", explain: "e", src: "s" },
    { type: "truefalse", concept: "cancel", explain: "e", src: "s" },
    { type: "speak", concept: "refund", mode: "interview", q: "q", model: "m", keys: ["a", "b", "c"] },
    { type: "speak", concept: "cancel", mode: "customer", q: "q", model: "m", keys: ["a", "b", "c"] },
  ],
};

test("session_new: 빈 누적 결과로 시작", () => {
  const S = newSession(lesson);
  assert.equal(S.flow.phase, "cards");
  assert.deepEqual(S.marks, []);
  assert.equal(S.combo, 0);
  assert.equal(S.itemsSolved, 0);
});

test("session_mark_once: 같은 문제·같은 결과는 한 번만", () => {
  const S = newSession(lesson);
  mark(S, 0, "refund", "wrong");
  mark(S, 0, "refund", "wrong");
  mark(S, 0, "refund", "right");
  assert.deepEqual(S.marks, [["refund", "wrong"], ["refund", "right"]]);
});

test("session_mark_no_concept: 개념이 없으면 무시", () => {
  const S = newSession(lesson);
  mark(S, 0, "", "wrong");
  mark(S, 0, undefined, "right");
  assert.deepEqual(S.marks, []);
});

test("session_touch: 첫 시도 정답만 right, 오답은 wrong, 3연속 콤보", () => {
  const S = newSession(lesson);
  const it = (concept) => ({ index: 0, item: { concept }, attempt: 1 });
  assert.equal(touchResult(S, it("a"), true, false).combo, false);
  assert.equal(touchResult(S, { index: 1, item: { concept: "b" }, attempt: 1 }, true, false).combo, false);
  assert.equal(touchResult(S, { index: 2, item: { concept: "c" }, attempt: 1 }, true, false).combo, true);
  assert.equal(S.itemsSolved, 3);
  touchResult(S, { index: 3, item: { concept: "d" }, attempt: 1 }, false, false);
  assert.equal(S.combo, 0);
  touchResult(S, { index: 3, item: { concept: "d" }, attempt: 2 }, true, false);
  assert.deepEqual(S.marks, [["a", "right"], ["b", "right"], ["c", "right"], ["d", "wrong"]]);
});

test("session_finish_info: 레슨 id, perfect, 약한 개념, 말해 보기 평가(원래 번호)", () => {
  const S = newSession(lesson);
  S.flow = nextCard(S.flow);
  // 0번 오답 → 재도전 정답, 1번 정답
  mark(S, 0, "refund", "wrong");
  S.flow = answer(S.flow, false);
  mark(S, 1, "cancel", "right");
  S.flow = answer(S.flow, true);
  S.flow = answer(S.flow, true); // 0번 재도전
  assert.equal(current(S.flow).phase, "speak");
  S.flow = rateSpeak(S.flow, "partial");
  S.flow = rateSpeak(S.flow, "none");
  const info = finishInfo(S, lesson);
  assert.deepEqual(info, { lessonId: "2-1", perfect: false, weak: ["refund"], speakRatings: { 2: "partial", 3: "none" } });
});

test("session_finish_speak_only: 말해 보기 평가는 약한 개념·perfect에 영향 없음", () => {
  const S = newSession({ id: "m", cards: [], items: lesson.items.slice(2) });
  S.flow = rateSpeak(S.flow, "none");
  S.flow = rateSpeak(S.flow, "none");
  const info = finishInfo(S, { id: "m", cards: [], items: lesson.items.slice(2) });
  assert.equal(info.perfect, true);
  assert.deepEqual(info.weak, []);
  assert.deepEqual(info.speakRatings, { 0: "none", 1: "none" });
});

test("session_finish_empty: 빈 레슨도 끝낼 수 있음", () => {
  const l = { id: "e", cards: [], items: [] };
  assert.deepEqual(finishInfo(newSession(l), l), { lessonId: "e", perfect: true, weak: [], speakRatings: {} });
});
