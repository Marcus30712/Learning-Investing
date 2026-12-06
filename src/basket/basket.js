// 바구니 넣기·옮기기·요약(순수 함수). 넣은 XP는 돌아오지 않고, save.xp·레벨은 그대로 둔다.
import { BASKET_IDS, addDays, daysBetween } from "./market.js";

export const PUT_STEP = 10;
export const FEE_RATE = 0.01;
export const FEE_MIN = 1;

export function newBasket() {
  return { putIn: 0, lastDay: null, firstDay: null, lastMoveDay: null, fees: 0, holdings: { stock: 0, bond: 0, cash: 0, hot: 0 }, history: [] };
}

const basketOf = (save) => (save && save.basket) || newBasket();
const xpOf = (save) => (save && Number.isFinite(save.xp) && save.xp > 0 ? Math.floor(save.xp) : 0);
const fail = (reason) => ({ ok: false, reason });

/** 바구니에 더 넣을 수 있는 XP */
export function available(save) {
  return Math.max(0, xpOf(save) - basketOf(save).putIn);
}

/** XP 넣기. amount = 10의 배수 또는 "all" */
export function putIn(save, id, amount, today) {
  if (!BASKET_IDS.includes(id)) return fail("bad-id");
  const left = available(save);
  const amt = amount === "all" ? Math.floor(left / PUT_STEP) * PUT_STEP : amount;
  if (typeof amt !== "number" || !Number.isInteger(amt) || amt <= 0 || amt % PUT_STEP !== 0) return fail("bad-amount");
  if (amt > left) return fail("not-enough");
  const b = basketOf(save);
  const basket = {
    ...b,
    putIn: b.putIn + amt,
    holdings: { ...b.holdings, [id]: (b.holdings[id] || 0) + amt },
    firstDay: b.firstDay || today,
    lastDay: b.lastDay || addDays(today, -1),
  };
  return { ok: true, save: { ...save, basket } };
}

/** 바구니 사이 옮기기. 수수료 1%(최소 1, 옮기는 양보다 크지 않게) */
export function move(save, from, to, amount, today) {
  if (!BASKET_IDS.includes(from) || !BASKET_IDS.includes(to) || from === to) return fail("bad-id");
  const b = basketOf(save);
  const have = b.holdings[from] || 0;
  const amt = amount === "all" ? have : amount;
  if (typeof amt !== "number" || !Number.isFinite(amt) || amt <= 0) return fail("bad-amount");
  if (amt > have + 1e-9) return fail("not-enough");
  const fee = Math.min(amt, Math.max(FEE_MIN, amt * FEE_RATE));
  const holdings = { ...b.holdings, [from]: Math.max(0, have - amt), [to]: (b.holdings[to] || 0) + (amt - fee) };
  return { ok: true, save: { ...save, basket: { ...b, holdings, fees: b.fees + fee, lastMoveDay: today } } };
}

/** 화면용 요약 */
export function summary(basket, today) {
  const b = basket || newBasket();
  const total = BASKET_IDS.reduce((s, id) => s + (b.holdings[id] || 0), 0);
  const gain = total - b.putIn;
  const h = b.history;
  const yesterday = h.length >= 2 ? h[h.length - 1][1] - h[h.length - 2][1] : 0;
  const since = b.lastMoveDay || b.firstDay;
  const holdDays = since && today ? Math.max(0, daysBetween(since, today)) : 0;
  return { total, putIn: b.putIn, gain, rate: b.putIn > 0 ? gain / b.putIn : 0, yesterday, holdDays };
}
