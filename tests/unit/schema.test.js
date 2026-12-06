import { test } from "node:test";
import assert from "node:assert/strict";
import { ITEM_TYPES, itemErrors } from "../../src/pack/schema.js";

const IDS = new Set(["manual", "jp"]);
const SRC = { id: "manual", loc: "3쪽" };
const base = { concept: "c", explain: "해설", src: SRC };
const choice = { ...base, type: "choice", q: "q", options: ["a", "b", "c"], answer: 1 };
const has = (item, word) => itemErrors(item, IDS).some((e) => e.includes(word));

test("item types are exactly the seven", () => {
  assert.deepEqual(ITEM_TYPES, ["choice", "blank", "order", "truefalse", "match", "best", "speak"]);
});

test("valid items of every type pass", () => {
  const items = [
    choice,
    { ...base, type: "blank", q: "q", text: "값은 ___ 이다", chips: ["a", "b"], answer: 0 },
    { ...base, type: "order", q: "q", lines: ["1", "2", "3"] },
    { ...base, type: "truefalse", q: "q", answer: false },
    { ...base, type: "match", q: "q", pairs: [["a", "1"], ["b", "2"]] },
    { ...base, type: "best", customer: "문의", options: ["a", "b"], answer: 0 },
    { ...base, type: "speak", mode: "interview", q: "q", model: "답", keys: ["x", "y", "z"] },
    { ...base, type: "speak", mode: "customer", q: "q", model: ["1", "2", "3", "4"], keys: ["x", "y", "z"] },
  ];
  for (const it of items) assert.deepEqual(itemErrors(it, IDS), [], it.type);
});

test("unknown type", () => assert.ok(has({ ...choice, type: "write" }, "type")));
test("answer out of range", () => {
  assert.ok(has({ ...choice, answer: 3 }, "answer"));
  assert.ok(has({ ...choice, answer: -1 }, "answer"));
  assert.ok(has({ ...choice, answer: "1" }, "answer"));
});
test("src missing, unknown id, array form", () => {
  assert.ok(has({ ...choice, src: undefined }, "src"));
  assert.ok(has({ ...choice, src: { id: "nope", loc: "1쪽" } }, "src"));
  assert.ok(has({ ...choice, src: [SRC, { id: "nope", loc: "1쪽" }] }, "src"));
  assert.deepEqual(itemErrors({ ...choice, src: [SRC, { id: "jp", loc: "본문" }] }, IDS), []);
});
test("speak keys must be 3", () => {
  const s = { ...base, type: "speak", mode: "interview", q: "q", model: "답", keys: ["x", "y"] };
  assert.ok(has(s, "keys"));
});
test("speak mode must be interview or customer", () => {
  const s = { ...base, type: "speak", mode: "free", q: "q", model: "답", keys: ["x", "y", "z"] };
  assert.ok(has(s, "mode"));
});
test("customer model must be a 4-step array", () => {
  const s = { ...base, type: "speak", mode: "customer", q: "q", model: ["1", "2", "3"], keys: ["x", "y", "z"] };
  assert.ok(has(s, "model"));
  assert.ok(has({ ...s, model: "문장" }, "model"));
});
test("blank needs exactly one ___", () => {
  const b = { ...base, type: "blank", q: "q", chips: ["a", "b"], answer: 0 };
  assert.ok(has({ ...b, text: "빈칸 없음" }, "___"));
  assert.ok(has({ ...b, text: "___ 그리고 ___" }, "___"));
});
test("match pairs must be 2 to 5", () => {
  const m = { ...base, type: "match", q: "q" };
  assert.ok(has({ ...m, pairs: [["a", "1"]] }, "pairs"));
  const six = Array.from({ length: 6 }, (_, i) => [`a${i}`, `b${i}`]);
  assert.ok(has({ ...m, pairs: six }, "pairs"));
});
test("order needs 2 lines", () => {
  assert.ok(has({ ...base, type: "order", q: "q", lines: ["하나"] }, "lines"));
});
test("truefalse needs boolean answer", () => {
  assert.ok(has({ ...base, type: "truefalse", q: "q", answer: 1 }, "answer"));
});
test("non-object item", () => assert.equal(itemErrors(null, IDS).length, 1));

test("speak explain 모드(동료에게 설명해 보기): model 글 하나면 통과", () => {
  const s = { ...base, type: "speak", mode: "explain", q: "ISA가 뭐야?", model: "설명", keys: ["a", "b", "c"] };
  assert.deepEqual(itemErrors(s, IDS), []);
});

test("speak explain 모드: model이 배열이면 오류", () => {
  const s = { ...base, type: "speak", mode: "explain", q: "q", model: ["1", "2"], keys: ["a", "b", "c"] };
  assert.ok(has(s, "model"));
});

test("asOf(기준일): YYYY-MM이면 통과, 다른 모양이면 오류", () => {
  assert.deepEqual(itemErrors({ ...choice, asOf: "2026-12" }, IDS), []);
  assert.ok(has({ ...choice, asOf: "2026/12" }, "asOf"));
});
