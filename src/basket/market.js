// 바구니 하루 움직임(순수 함수). 지어낸 흐름: 날짜와 바구니 id로 정해져서 같은 날은 늘 같다.
import markets from "./markets.json" with { type: "json" };

export const BASKET_IDS = ["stock", "bond", "cash", "hot"];
export const MAX_CATCHUP = 365;
export const HISTORY_MAX = 400;
const FLOOR = -0.4;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dayNo = (d) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
const fromNo = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

/** "YYYY-MM-DD"에 n일을 더한 날 */
export function addDays(d, n) { return fromNo(dayNo(d) + n); }
/** a에서 b까지 날 수(b가 앞이면 음수) */
export function daysBetween(a, b) { return dayNo(b) - dayNo(a); }

// FNV-1a 해시 → mulberry32
function seed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 그날 그 바구니의 수익률(예: 0.004 = +0.4%) */
export function dayMove(date, id) {
  const m = markets[id];
  if (!m) return 0;
  if (!(m.vol > 0)) return m.mean;
  const r = rng(seed(`${date}|${id}`));
  const u1 = Math.max(r(), 1e-12), u2 = r();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(FLOOR, m.mean + m.vol * z);
}

const total = (h) => BASKET_IDS.reduce((s, id) => s + (h[id] || 0), 0);

/** lastDay 다음 날부터 어제까지 하루씩 움직인다(최대 365일). 새 바구니를 돌려준다 */
export function advance(basket, today) {
  if (!DATE.test(String(today))) return basket;
  const yesterday = addDays(today, -1);
  if (!basket.lastDay || !DATE.test(basket.lastDay)) return { ...basket, lastDay: yesterday };
  let n = daysBetween(basket.lastDay, yesterday);
  if (n <= 0) return basket;
  if (n > MAX_CATCHUP) n = MAX_CATCHUP;
  const holdings = { ...basket.holdings };
  const history = [...basket.history];
  let d = addDays(yesterday, -n);
  for (let i = 0; i < n; i++) {
    d = addDays(d, 1);
    for (const id of BASKET_IDS) holdings[id] = (holdings[id] || 0) * (1 + dayMove(d, id));
    history.push([d, total(holdings)]);
  }
  return { ...basket, holdings, history: history.slice(-HISTORY_MAX), lastDay: yesterday };
}
