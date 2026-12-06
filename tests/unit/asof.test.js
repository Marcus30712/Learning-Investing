import { test } from "node:test";
import assert from "node:assert/strict";
import { asOfLine } from "../../src/core/asof.js";

test("asOfLine: 2026-12 → 2026년 12월 기준", () => {
  assert.equal(asOfLine("2026-12"), "2026년 12월 기준");
  assert.equal(asOfLine("2026-03"), "2026년 3월 기준");
  assert.equal(asOfLine("bad"), null);
  assert.equal(asOfLine(undefined), null);
});
