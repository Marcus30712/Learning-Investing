import { test } from "node:test";
import assert from "node:assert/strict";
import { startFlow, current, nextCard, answer, rateSpeak, summary, MAX_ATTEMPTS } from "../../src/lesson/lessonflow.js";

const choice = (n) => ({ type: "choice", id: n, concept: "c" + n, explain: "e", src: "s" });
const speak = (n) => ({ type: "speak", id: n, concept: "s" + n, mode: "interview", q: "q", model: "m", keys: ["a", "b", "c"] });

// 카드 1장, 고르기 3개(번호 0~2), 말해 보기 2개(번호 3, 4)
function lesson() {
  return { id: "1-1", cards: [{ say: "c" }], items: [choice(0), choice(1), choice(2), speak(3), speak(4)] };
}

function label(cur) {
  if (cur.phase === "done") return "done";
  if (cur.phase === "cards") return "card";
  return cur.phase + ":" + cur.item.id;
}

// wrongs: { 문제 id: 틀릴 횟수 }, ratings: { 문제 id: 평가 }
function play(l, wrongs = {}, ratings = {}) {
  let s = startFlow(l);
  const seq = [];
  const left = { ...wrongs };
  for (let guard = 0; guard < 60; guard++) {
    const cur = current(s);
    seq.push(label(cur));
    if (cur.phase === "done") break;
    if (cur.phase === "cards") { s = nextCard(s); continue; }
    const id = cur.item.id;
    if (cur.phase === "speak") { s = rateSpeak(s, ratings[id] || "full"); continue; }
    const wrong = (left[id] || 0) > 0;
    if (wrong) left[id]--;
    s = answer(s, !wrong);
  }
  return { s, seq };
}

test("flow_order: cards → items → speak → done", () => {
  const { s, seq } = play(lesson());
  assert.deepEqual(seq, ["card", "items:0", "items:1", "items:2", "speak:3", "speak:4", "done"]);
  assert.equal(s.phase, "done");
});

test("flow_phase_names: 단계 이름은 cards/items/retry/speak/done", () => {
  const { seq } = play(lesson(), { 1: 1 });
  assert.deepEqual(seq, ["card", "items:0", "items:1", "items:2", "retry:1", "speak:3", "speak:4", "done"]);
});

test("flow_retry_max: 같은 문제는 최대 3번, 그 뒤 포기 목록", () => {
  assert.equal(MAX_ATTEMPTS, 3);
  const { s, seq } = play(lesson(), { 1: 10 });
  assert.deepEqual(seq.filter((x) => x.endsWith(":1")), ["items:1", "retry:1", "retry:1"]);
  const sum = summary(s);
  assert.deepEqual(sum.gaveUp, [1]);
  assert.equal(sum.perfect, false);
});

test("flow_retry_before_speak: 틀린 문제 재도전이 끝나야 말해 보기", () => {
  const { seq } = play(lesson(), { 0: 2 });
  assert.deepEqual(seq, ["card", "items:0", "items:1", "items:2", "retry:0", "retry:0", "speak:3", "speak:4", "done"]);
});

test("flow_speak_only: 말해 보기만 있는 레슨은 cards → speak → done", () => {
  const l = { id: "m", cards: [{ say: "c" }], items: [speak(0), speak(1)] };
  const { seq } = play(l);
  assert.deepEqual(seq, ["card", "speak:0", "speak:1", "done"]);
});

test("flow_no_cards: 카드 없는 레슨은 items부터", () => {
  const l = { id: "n", cards: [], items: [choice(0)] };
  const s = startFlow(l);
  assert.equal(s.phase, "items");
  assert.equal(current(s).phase, "items");
});

test("flow_empty: 카드도 문제도 없으면 바로 done", () => {
  const s = startFlow({ id: "e", cards: [], items: [] });
  assert.equal(s.phase, "done");
  assert.equal(current(s).phase, "done");
  assert.equal(summary(s).perfect, true);
  const s2 = startFlow({ id: "e2" });
  assert.equal(s2.phase, "done");
});

test("flow_rate_outside_speak: speak 단계 밖의 rateSpeak는 상태 그대로", () => {
  const s0 = startFlow(lesson());
  assert.equal(s0.phase, "cards");
  assert.deepEqual(rateSpeak(s0, "full"), s0);
  const s1 = nextCard(s0);
  assert.deepEqual(rateSpeak(s1, "none"), s1);
  const done = startFlow({ id: "e", cards: [], items: [] });
  assert.deepEqual(rateSpeak(done, "full"), done);
});

test("flow_rate_invalid: 모르는 평가는 무시", () => {
  let s = startFlow({ id: "m", cards: [], items: [speak(0)] });
  const after = rateSpeak(s, "great");
  assert.deepEqual(after, s);
});

test("flow_answer_outside_items: speak·cards 단계의 answer는 상태 그대로", () => {
  const s = startFlow({ id: "m", cards: [], items: [speak(0)] });
  assert.deepEqual(answer(s, false), s);
  assert.equal(summary(answer(s, false)).perfect, true);
});

test("flow_speak_ratings: 평가가 원래 문제 번호로 모임", () => {
  const { s } = play(lesson(), {}, { 3: "partial", 4: "none" });
  assert.deepEqual(summary(s).speakRatings, { 3: "partial", 4: "none" });
});

test("flow_speak_not_perfect: 말해 보기 평가는 perfect에 영향 없음", () => {
  const { s } = play(lesson(), {}, { 3: "none", 4: "none" });
  const sum = summary(s);
  assert.equal(sum.perfect, true);
  assert.equal(sum.firstTryCount, 3);
});

test("flow_perfect: 한 번 틀리면 perfect false, 첫 시도 정답 수 집계", () => {
  const { s } = play(lesson(), { 1: 1 });
  const sum = summary(s);
  assert.equal(sum.perfect, false);
  assert.equal(sum.firstTryCount, 2);
  assert.deepEqual(sum.gaveUp, []);
});

test("flow_current_item: 재도전 시 시도 번호와 레슨 안 원래 번호", () => {
  let s = startFlow({ id: "x", cards: [], items: [speak(0), choice(1)] });
  const c = current(s);
  assert.equal(c.phase, "items");
  assert.equal(c.index, 1);
  assert.equal(c.item.id, 1);
  s = answer(s, false);
  const r = current(s);
  assert.equal(r.phase, "retry");
  assert.equal(r.attempt, 2);
  s = answer(s, true);
  const sp = current(s);
  assert.equal(sp.phase, "speak");
  assert.equal(sp.index, 0);
});

test("flow_current_card: 카드 내용을 돌려줌", () => {
  const s = startFlow(lesson());
  const c = current(s);
  assert.equal(c.phase, "cards");
  assert.equal(c.index, 0);
  assert.deepEqual(c.card, { say: "c" });
});

test("flow_pure: answer·rateSpeak·nextCard는 받은 상태를 바꾸지 않음", () => {
  const s0 = nextCard(startFlow(lesson()));
  const snap = JSON.stringify(s0);
  answer(s0, false);
  assert.equal(JSON.stringify(s0), snap);
  const sp = startFlow({ id: "m", cards: [], items: [speak(0)] });
  const snap2 = JSON.stringify(sp);
  rateSpeak(sp, "full");
  assert.equal(JSON.stringify(sp), snap2);
});

test("flow_progress: 진행률은 0에서 1로", () => {
  let s = startFlow(lesson());
  assert.equal(summary(s).progress, 0);
  const { s: end } = play(lesson());
  assert.equal(summary(end).progress, 1);
});
