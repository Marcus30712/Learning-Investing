import { test } from "node:test";
import assert from "node:assert/strict";
import { compound, dca, lumpSum, leverage, recoveryNeeded, twoPaths, taxCompare, goalSaving, repayCompare } from "../../src/labs/math.js";
import { PRICE_PATHS } from "../../src/labs/paths.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const RATES = { generalRate: 0.154, isaRate: 0.099, isaFree: 2_000_000, isaFreeSeomin: 4_000_000 };
const finiteDeep = (o) => Object.values(o).every((v) =>
  v === null || (Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v)));

test("leverage: 3배 상품이 +10%, -10%를 지나면 0.91배, 지수는 0.99배", () => {
  const r = leverage({ dailyMove: 0.1, days: 2, multiple: 3, feeYearly: 0 });
  near(r.levered.at(-1), 0.91);
  near(r.index.at(-1), 0.99);
  assert.equal(r.index[0], 1);
  assert.equal(r.index.length, 3);
});

test("leverage: 수수료는 하루에 feeYearly/365씩 줄인다", () => {
  const r = leverage({ dailyMove: 0, days: 365, multiple: 1, feeYearly: 0.01 });
  assert.ok(r.levered.at(-1) < 1 && r.levered.at(-1) > 0.98);
});

test("recoveryNeeded: 50% 잃으면 100% 올라야 하고, 100% 잃으면 회복 불가(null)", () => {
  assert.equal(recoveryNeeded(0.5), 1);
  assert.equal(recoveryNeeded(1), null);
  assert.equal(recoveryNeeded(0), 0);
});

test("twoPaths: 평균은 같아도 끝 값은 121과 105", () => {
  assert.deepEqual(twoPaths(), { a: 121, b: 105 });
});

test("taxCompare: 일반 계좌는 이익에만, ISA는 손익을 합친 뒤 비과세 한도를 넘는 부분에만", () => {
  assert.deepEqual(taxCompare({ profit: 5_000_000, loss: 2_000_000, seomin: false, rates: RATES }), { general: 770000, isa: 99000 });
  assert.equal(taxCompare({ profit: 5_000_000, loss: 2_000_000, seomin: true, rates: RATES }).isa, 0);
});

test("compound: 수익률 0%면 넣은 돈 그대로, 두 배 되는 해는 없음", () => {
  const r = compound({ monthly: 100000, annualRate: 0, years: 10 });
  assert.equal(r.principal, 12_000_000);
  assert.equal(r.total, 12_000_000);
  assert.equal(r.gain, 0);
  assert.equal(r.doubleYears, null);
});

test("compound: 수익률 7%면 원금보다 많고, 72의 법칙으로 약 10.3년", () => {
  const r = compound({ monthly: 100000, annualRate: 0.07, years: 10 });
  assert.ok(r.total > r.principal);
  near(r.doubleYears, 72 / 7);
});

test("dca: 10000→5000→7000원에 50만 원씩이면 평균 단가 약 6775원", () => {
  const r = dca({ prices: [10000, 5000, 7000], monthly: 500000 });
  assert.ok(Math.abs(r.avgPrice - 6775) <= 1, String(r.avgPrice));
  assert.equal(r.invested, 1_500_000);
});

test("lumpSum: 첫 가격에 전부 산다", () => {
  const r = lumpSum({ prices: [10000, 5000, 7000], amount: 1_500_000 });
  assert.equal(r.avgPrice, 10000);
  assert.equal(r.value, 1_050_000);
});

test("극단 값: 0년, 음수 수익률, 0일, 빈 가격 목록에서도 NaN·Infinity가 없다", () => {
  assert.ok(finiteDeep(compound({ monthly: 100000, annualRate: 0.07, years: 0 })));
  assert.ok(finiteDeep(compound({ monthly: 100000, annualRate: -0.05, years: 10 })));
  assert.ok(finiteDeep(leverage({ dailyMove: 0.1, days: 0, multiple: 3, feeYearly: 0.01 })));
  assert.ok(finiteDeep(dca({ prices: [], monthly: 500000 })));
  assert.ok(finiteDeep(lumpSum({ prices: [], amount: 1_000_000 })));
  assert.ok(finiteDeep(taxCompare({ profit: 0, loss: 9_000_000, seomin: false, rates: RATES })));
  const big = leverage({ dailyMove: 0.5, days: 250, multiple: 3, feeYearly: 0.01 });
  assert.ok(finiteDeep(big) && big.levered.every((v) => v >= 0));
});

test("PRICE_PATHS: 세 가지 흐름, 각각 12개 가격과 이름", () => {
  assert.deepEqual(Object.keys(PRICE_PATHS), ["rising", "crashRecover", "sideways"]);
  for (const p of Object.values(PRICE_PATHS)) {
    assert.equal(p.prices.length, 12);
    assert.ok(p.prices.every((x) => x > 0));
    assert.equal(typeof p.label, "string");
  }
});

test("rates.json: 확인된 2026년 12월 기준 값과 출처", async () => {
  const { readFileSync } = await import("node:fs");
  const r = JSON.parse(readFileSync(new URL("../../src/labs/rates.json", import.meta.url), "utf8"));
  assert.equal(r.checked, true);
  assert.equal(r.asOf, "2026-12");
  for (const k of ["generalRate", "isaRate", "isaFree", "isaFreeSeomin"]) assert.ok(r[k] > 0, k);
  assert.ok(Array.isArray(r.sources) && r.sources.length >= 1);
  for (const s of r.sources) assert.ok(s.title && /^https:\/\//.test(s.url));
});

test("pensionCredit: 연금저축 600만 원, 합계 900만 원, 5,500만 원 이하 16.5% / 넘으면 13.2%", async () => {
  const { pensionCredit } = await import("../../src/labs/math.js");
  const R = { pensionCap: 6_000_000, pensionTotalCap: 9_000_000, pensionRateLow: 0.165, pensionRateHigh: 0.132, pensionSalaryLine: 55_000_000 };
  assert.deepEqual(pensionCredit({ salary: 40_000_000, pension: 6_000_000, irp: 3_000_000, rates: R }), { eligible: 9_000_000, rate: 0.165, refund: 1_485_000, excess: 0 });
  assert.deepEqual(pensionCredit({ salary: 60_000_000, pension: 8_000_000, irp: 0, rates: R }), { eligible: 6_000_000, rate: 0.132, refund: 792_000, excess: 2_000_000 });
  const line = pensionCredit({ salary: 55_000_000, pension: 0, irp: 9_000_000, rates: R });
  assert.equal(line.rate, 0.165);
  assert.equal(line.eligible, 9_000_000);
  assert.deepEqual(pensionCredit({ salary: 30_000_000, pension: 0, irp: 0, rates: R }), { eligible: 0, rate: 0.165, refund: 0, excess: 0 });
  const bad = pensionCredit({ salary: NaN, pension: -5, irp: Infinity, rates: R });
  assert.ok(Object.values(bad).every((v) => Number.isFinite(v) && v >= 0));
});

test("goalSaving: 수익률 0이면 목표를 개월 수로 나눈다", () => {
  const r = goalSaving({ target: 1_200_000, months: 12, annualRate: 0 });
  near(r.monthly, 100_000);
  near(r.principal, 1_200_000);
  near(r.gain, 0);
});

test("goalSaving: 연 6%·24개월·1천만 원이면 매달 = 목표×r/((1+r)^n−1), 불어난 돈 > 0", () => {
  const r = goalSaving({ target: 10_000_000, months: 24, annualRate: 0.06 });
  const want = 10_000_000 * 0.005 / (1.005 ** 24 - 1);
  near(r.monthly, want, 1);
  near(r.principal, r.monthly * 24, 1e-6);
  near(r.gain, 10_000_000 - r.principal, 1e-6);
  assert.ok(r.gain > 0 && r.monthly < 10_000_000 / 24);
});

test("repayCompare: 1,200만 원·연 6%·1년 → 만기일시 72만, 원금균등 39만, 원리금균등은 그 사이", () => {
  const r = repayCompare({ principal: 12_000_000, annualRate: 0.06, years: 1 });
  near(r.bullet.interest, 720_000, 1e-6);
  near(r.principalEven.interest, 390_000, 1e-6);
  near(r.equal.interest, 393_566, 1); // 1,032,797.16원 × 12 − 1,200만
  assert.ok(r.principalEven.interest < r.equal.interest && r.equal.interest < r.bullet.interest);
  near(r.bullet.first, 60_000, 1e-6);            // 첫 달엔 이자만
  near(r.principalEven.first, 1_000_000 + 60_000, 1e-6);
  near(r.equal.first, 12_000_000 * 0.005 / (1 - 1.005 ** -12), 1e-6);
});

test("repayCompare: 금리 0이면 이자 0, 원리금균등 첫 달 = 원금/개월", () => {
  const r = repayCompare({ principal: 3_600_000, annualRate: 0, years: 3 });
  for (const k of ["equal", "principalEven", "bullet"]) near(r[k].interest, 0);
  near(r.equal.first, 100_000);
  assert.ok(finiteDeep(r.equal) && finiteDeep(r.bullet));
});
