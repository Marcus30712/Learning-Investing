// 실험실 계산. 모두 순수 함수. 돈은 원 단위 정수로 반올림하고, 결과에 NaN·Infinity를 내지 않는다.
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const won = (v) => Math.round(num(v));

/** 매달 말에 넣고 월 복리로 불린다. doubleYears는 72의 법칙(수익률이 0 이하면 null) */
export function compound({ monthly, annualRate, years }) {
  const m = Math.max(0, num(monthly));
  const n = Math.max(0, Math.round(num(years) * 12));
  const r = Math.max(-0.99, num(annualRate)) / 12;
  let total = 0;
  for (let i = 0; i < n; i++) total = total * (1 + r) + m;
  const principal = m * n;
  const rate = num(annualRate);
  return { principal: won(principal), total: won(total), gain: won(total - principal), doubleYears: rate > 0 ? 72 / (rate * 100) : null };
}

function summary(invested, units, prices) {
  const last = prices.length ? prices[prices.length - 1] : 0;
  return { invested: won(invested), units, avgPrice: units > 0 ? won(invested / units) : 0, value: won(units * last) };
}

const cleanPrices = (prices) => (Array.isArray(prices) ? prices.filter((p) => Number.isFinite(p) && p > 0) : []);

/** 매달 같은 돈으로 산다 */
export function dca({ prices, monthly }) {
  const ps = cleanPrices(prices);
  const m = Math.max(0, num(monthly));
  let units = 0;
  for (const p of ps) units += m / p;
  return summary(m * ps.length, units, ps);
}

/** 첫 가격에 전부 산다 */
export function lumpSum({ prices, amount }) {
  const ps = cleanPrices(prices);
  const a = ps.length ? Math.max(0, num(amount)) : 0;
  const units = ps.length ? a / ps[0] : 0;
  return summary(a, units, ps);
}

/** 하루 오르고 하루 내리기를 반복. 시작 값 1. 수수료는 하루에 feeYearly/365 */
export function leverage({ dailyMove, days, multiple, feeYearly }) {
  const mv = Math.abs(num(dailyMove));
  const d = Math.max(0, Math.round(num(days)));
  const k = num(multiple, 1);
  const fee = Math.max(0, num(feeYearly)) / 365;
  const index = [1];
  const levered = [1];
  for (let i = 0; i < d; i++) {
    const move = i % 2 === 0 ? mv : -mv;
    index.push(Math.max(0, index[i] * (1 + move)));
    levered.push(Math.max(0, levered[i] * (1 + k * move) * (1 - fee)));
  }
  return { index, levered };
}

/** 잃은 비율에서 원금으로 돌아오려면 필요한 수익률. 100% 이상 잃으면 null */
export function recoveryNeeded(lossRate) {
  const l = num(lossRate);
  if (l >= 1) return null;
  return l / (1 - l);
}

/** 평균 수익률이 같은 두 흐름: a(+10%, +10%), b(+50%, -30%) */
export function twoPaths() {
  return { a: Math.round(100 * 1.1 * 1.1), b: Math.round(100 * 1.5 * 0.7) };
}

/** 일반 계좌(이익에만 과세) vs ISA(손익을 합친 뒤 비과세 한도를 넘는 부분만 분리과세) */
export function taxCompare({ profit, loss, seomin, rates }) {
  const p = Math.max(0, num(profit));
  const l = Math.max(0, num(loss));
  const free = seomin ? num(rates.isaFreeSeomin) : num(rates.isaFree);
  return {
    general: won(p * num(rates.generalRate)),
    isa: won(Math.max(0, p - l - free) * num(rates.isaRate)),
  };
}

/** 연금저축·IRP 세액공제: 연금저축은 pensionCap까지, 둘을 합쳐 pensionTotalCap까지. 총급여가 pensionSalaryLine 이하면 pensionRateLow(16.5%), 넘으면 pensionRateHigh(13.2%) */
export function pensionCredit({ salary, pension, irp, rates }) {
  const s = Math.max(0, num(salary));
  const p = Math.max(0, num(pension));
  const i = Math.max(0, num(irp));
  const eligible = Math.min(Math.min(p, num(rates.pensionCap)) + i, num(rates.pensionTotalCap));
  const rate = s <= num(rates.pensionSalaryLine) ? num(rates.pensionRateLow) : num(rates.pensionRateHigh);
  return { eligible: won(eligible), rate, refund: won(eligible * rate), excess: won(p + i - eligible) };
}

/** 목표 금액 모으기: 매달 같은 돈을 넣고 달마다 복리(연 수익률/12)로 불어날 때 매달 넣을 돈 */
export function goalSaving({ target, months, annualRate }) {
  const n = Math.max(1, Math.round(months));
  const r = annualRate / 12;
  const monthly = r === 0 ? target / n : (target * r) / ((1 + r) ** n - 1);
  const principal = monthly * n;
  return { monthly, principal, gain: target - principal };
}

/** 상환 방식 비교(달마다 갚음): 원리금균등, 원금균등, 만기일시. first는 첫 달 낼 돈, interest는 총이자 */
export function repayCompare({ principal, annualRate, years }) {
  const n = Math.max(1, Math.round(years * 12));
  const r = annualRate / 12;
  const equalPay = r === 0 ? principal / n : (principal * r) / (1 - (1 + r) ** -n);
  return {
    equal: { first: equalPay, interest: equalPay * n - principal },
    principalEven: { first: principal / n + principal * r, interest: (principal * r * (n + 1)) / 2 },
    bullet: { first: principal * r, interest: principal * r * n },
  };
}
