// 바구니 넣기·옮기기·요약
import { test } from "node:test";
import assert from "node:assert/strict";
import { newBasket, available, putIn, move, summary, FEE_RATE } from "../../src/basket/basket.js";

const saveWith = (xp, basket = newBasket()) => ({ xp, levels: { granted: 1 }, basket });

test("newBasket shape", () => {
  assert.deepEqual(newBasket(), { putIn: 0, lastDay: null, firstDay: null, lastMoveDay: null, fees: 0, holdings: { stock: 0, bond: 0, cash: 0, hot: 0 }, history: [] });
});

test("available subtracts putIn", () => {
  assert.equal(available(saveWith(95, { ...newBasket(), putIn: 40 })), 55);
  assert.equal(available(saveWith(10, { ...newBasket(), putIn: 40 })), 0);
  assert.equal(available({ xp: 30 }), 30);
});

test("putIn keeps xp and level", () => {
  const s = saveWith(100);
  const r = putIn(s, "stock", 50, "2026-12-07");
  assert.equal(r.ok, true);
  assert.equal(r.save.xp, 100);
  assert.deepEqual(r.save.levels, s.levels);
  assert.equal(r.save.basket.putIn, 50);
  assert.equal(r.save.basket.holdings.stock, 50);
  assert.equal(r.save.basket.firstDay, "2026-12-07");
  assert.equal(r.save.basket.lastDay, "2026-12-06");
  assert.equal(s.basket.putIn, 0); // 원본 그대로
});

test("putIn rejects bad amounts", () => {
  const s = saveWith(100);
  for (const [id, amt] of [["stock", 0], ["stock", -10], ["stock", 15], ["stock", 2.5], ["stock", 110], ["gold", 10], ["stock", "x"], ["stock", NaN]]) {
    const r = putIn(s, id, amt, "2026-12-07");
    assert.equal(r.ok, false, `${id} ${amt}`);
    assert.ok(typeof r.reason === "string");
  }
});

test("putIn all rounds down to 10", () => {
  const r = putIn(saveWith(97), "bond", "all", "2026-12-07");
  assert.equal(r.save.basket.holdings.bond, 90);
  assert.equal(putIn(saveWith(9), "bond", "all", "2026-12-07").ok, false);
});

test("putIn keeps firstDay once set", () => {
  const a = putIn(saveWith(100), "stock", 10, "2026-12-01").save;
  const b = putIn(a, "cash", 10, "2026-12-07").save;
  assert.equal(b.basket.firstDay, "2026-12-01");
  assert.equal(b.basket.lastMoveDay, null);
});

test("move charges 1% min 1", () => {
  const s = saveWith(500, { ...newBasket(), putIn: 300, holdings: { stock: 300, bond: 0, cash: 0, hot: 0 } });
  const r = move(s, "stock", "bond", 200, "2026-12-07");
  assert.equal(FEE_RATE, 0.01);
  assert.equal(r.ok, true);
  assert.equal(r.save.basket.holdings.stock, 100);
  assert.equal(r.save.basket.holdings.bond, 198);
  assert.equal(r.save.basket.fees, 2);
  assert.equal(r.save.basket.lastMoveDay, "2026-12-07");
  const small = move(s, "stock", "bond", 10, "2026-12-07").save;
  assert.equal(small.basket.holdings.bond, 9);
});

test("move rejects same or too much or bad id", () => {
  const s = saveWith(500, { ...newBasket(), putIn: 50, holdings: { stock: 50, bond: 0, cash: 0, hot: 0 } });
  assert.equal(move(s, "stock", "stock", 10, "2026-12-07").ok, false);
  assert.equal(move(s, "stock", "bond", 60, "2026-12-07").ok, false);
  assert.equal(move(s, "stock", "gold", 10, "2026-12-07").ok, false);
  assert.equal(move(s, "stock", "bond", 0, "2026-12-07").ok, false);
});

test("move from tiny holding", () => {
  const s = saveWith(500, { ...newBasket(), putIn: 50, holdings: { stock: 0, bond: 0, cash: 0, hot: 0.5 } });
  const r = move(s, "hot", "cash", 0.5, "2026-12-07");
  assert.equal(r.ok, true);
  for (const v of Object.values(r.save.basket.holdings)) assert.ok(Number.isFinite(v) && v >= 0);
  assert.equal(r.save.basket.holdings.cash, 0);
});

test("move all", () => {
  const s = saveWith(500, { ...newBasket(), putIn: 50, holdings: { stock: 37.5, bond: 0, cash: 0, hot: 0 } });
  const r = move(s, "stock", "cash", "all", "2026-12-07");
  assert.equal(r.save.basket.holdings.stock, 0);
  assert.ok(Math.abs(r.save.basket.holdings.cash - 36.5) < 1e-9);
});

test("summary rate and holdDays", () => {
  const b = { ...newBasket(), putIn: 100, firstDay: "2026-11-01", holdings: { stock: 80, bond: 30, cash: 0, hot: 0 }, history: [["2026-12-05", 105], ["2026-12-06", 110]] };
  const s = summary(b, "2026-12-07");
  assert.equal(s.total, 110);
  assert.equal(s.gain, 10);
  assert.ok(Math.abs(s.rate - 0.1) < 1e-12);
  assert.equal(s.yesterday, 5);
  assert.equal(s.holdDays, 36);
  assert.equal(summary({ ...b, lastMoveDay: "2026-12-01" }, "2026-12-07").holdDays, 6);
  const z = summary(newBasket(), "2026-12-07");
  assert.deepEqual([z.rate, z.holdDays, z.yesterday, z.total], [0, 0, 0, 0]);
});
