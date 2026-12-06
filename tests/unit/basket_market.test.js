// 바구니 하루 움직임과 따라잡기
import { test } from "node:test";
import assert from "node:assert/strict";
import { BASKET_IDS, dayMove, advance, addDays, daysBetween } from "../../src/basket/market.js";
import markets from "../../src/basket/markets.json" with { type: "json" };

const empty = () => ({ putIn: 0, lastDay: null, firstDay: null, lastMoveDay: null, fees: 0, holdings: { stock: 0, bond: 0, cash: 0, hot: 0 }, history: [] });

test("basket ids", () => {
  assert.deepEqual(BASKET_IDS, ["stock", "bond", "cash", "hot"]);
});

test("dayMove is deterministic", () => {
  assert.equal(dayMove("2026-12-01", "stock"), dayMove("2026-12-01", "stock"));
  assert.notEqual(dayMove("2026-12-01", "stock"), dayMove("2026-12-02", "stock"));
  assert.notEqual(dayMove("2026-12-01", "stock"), dayMove("2026-12-01", "hot"));
});

test("dayMove cash is mean", () => {
  assert.equal(dayMove("2026-12-01", "cash"), markets.cash.mean);
});

test("dayMove clipped and finite", () => {
  let d = "2020-01-01";
  for (let i = 0; i < 2000; i++) {
    for (const id of BASKET_IDS) {
      const m = dayMove(d, id);
      assert.ok(Number.isFinite(m) && m >= -0.4, `${d} ${id} ${m}`);
    }
    d = addDays(d, 1);
  }
});

test("addDays and daysBetween", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-12-01", "2026-12-04"), 3);
});

test("advance applies days up to yesterday", () => {
  const b = { ...empty(), lastDay: "2026-12-01", holdings: { stock: 100, bond: 0, cash: 50, hot: 0 } };
  const n = advance(b, "2026-12-04");
  assert.equal(n.lastDay, "2026-12-03");
  assert.equal(n.history.length, 2); // 12-02, 12-03
  assert.equal(n.history[1][0], "2026-12-03");
  const want = 100 * (1 + dayMove("2026-12-02", "stock")) * (1 + dayMove("2026-12-03", "stock"));
  assert.ok(Math.abs(n.holdings.stock - want) < 1e-9);
  assert.equal(b.lastDay, "2026-12-01"); // 원본 그대로
});

test("advance caps and ignores past", () => {
  const b = { ...empty(), lastDay: addDays("2026-12-07", -401), holdings: { stock: 10, bond: 0, cash: 0, hot: 0 } };
  const n = advance(b, "2026-12-07");
  assert.equal(n.history.length, 365);
  assert.equal(n.lastDay, "2026-12-06");
  const past = advance(n, "2026-11-01");
  assert.deepEqual(past, n);
});

test("advance null lastDay sets yesterday without moving", () => {
  const n = advance(empty(), "2026-12-07");
  assert.equal(n.lastDay, "2026-12-06");
  assert.equal(n.history.length, 0);
});

test("advance keeps history at most 400", () => {
  const hist = Array.from({ length: 399 }, (_, i) => [addDays("2025-01-01", i), 1]);
  const b = { ...empty(), lastDay: "2026-12-01", history: hist };
  assert.equal(advance(b, "2026-12-07").history.length, 400);
});
