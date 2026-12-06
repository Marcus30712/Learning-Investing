import { test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "../../src/lesson/judge.js";

test("choice·best: 고른 원래 번호가 answer면 정답", () => {
  const it = { type: "choice", options: ["a", "b", "c"], answer: 2 };
  assert.equal(judge(it, 2), true);
  assert.equal(judge(it, 0), false);
  assert.equal(judge({ ...it, type: "best" }, 2), true);
  assert.equal(judge(it, null), false);
});

test("blank: 칩 번호", () => {
  const it = { type: "blank", chips: ["x", "y"], answer: 1 };
  assert.equal(judge(it, 1), true);
  assert.equal(judge(it, 0), false);
});

test("truefalse: 참·거짓 값이 같아야", () => {
  assert.equal(judge({ type: "truefalse", answer: false }, false), true);
  assert.equal(judge({ type: "truefalse", answer: false }, true), false);
  assert.equal(judge({ type: "truefalse", answer: true }, "true"), false);
});

test("order: 고른 줄 글자가 정답 순서와 같으면 정답(같은 글자 줄은 바꿔도 정답)", () => {
  const it = { type: "order", lines: ["a", "b", "a"] };
  assert.equal(judge(it, [0, 1, 2]), true);
  assert.equal(judge(it, [2, 1, 0]), true);
  assert.equal(judge(it, [1, 0, 2]), false);
  assert.equal(judge(it, [0, 1]), false);
});

test("match: 왼쪽 i에 붙인 오른쪽 글이 짝과 같으면 정답", () => {
  const it = { type: "match", pairs: [["가", "1"], ["나", "2"], ["다", "3"]] };
  assert.equal(judge(it, [0, 1, 2]), true);
  assert.equal(judge(it, [1, 0, 2]), false);
  assert.equal(judge(it, [0, 1]), false);
  assert.equal(judge(it, [0, 1, null]), false);
});

test("speak·모르는 종류는 늘 false", () => {
  assert.equal(judge({ type: "speak" }, "full"), false);
  assert.equal(judge(null, 1), false);
});
