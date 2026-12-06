import { test } from "node:test";
import assert from "node:assert/strict";
import { scrollTop } from "../../src/ui/nav.js";

const fakeWin = (reduce) => {
  const calls = [];
  return { calls, matchMedia: () => ({ matches: reduce }), scrollTo: (o) => calls.push(o) };
};

test("scrollTop: 보통은 부드럽게 맨 위로", () => {
  const w = fakeWin(false);
  scrollTop(w);
  assert.deepEqual(w.calls, [{ top: 0, behavior: "smooth" }]);
});

test("scrollTop: 움직임 줄이기를 켠 사람은 바로 맨 위로", () => {
  const w = fakeWin(true);
  scrollTop(w);
  assert.deepEqual(w.calls, [{ top: 0, behavior: "auto" }]);
});
