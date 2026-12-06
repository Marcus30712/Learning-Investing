// 실험실 8개의 입력(슬라이더·고르기) 정의와 결과 글. DOM 없이 쓰는 순수 부분.
import { compound, dca, lumpSum, leverage, recoveryNeeded, twoPaths, taxCompare, pensionCredit, goalSaving, repayCompare } from "./math.js";
import { PRICE_PATHS } from "./paths.js";
import { asOfLine } from "../core/asof.js";

export const LAB_IDS = ["compound", "dca", "leverage", "recovery", "isa", "pension", "goal", "repay"];

const EXAMPLE = "시작 값은 예시 값이에요";
const range = (key, label, min, max, step, value, unit) => ({ kind: "range", key, label, min, max, step, value, unit });
const choice = (key, label, options, value) => ({ kind: "choice", key, label, options, value });

export const LAB_DEFS = {
  compound: {
    title: "복리 실험실",
    desc: "매달 넣는 돈과 수익률, 기간을 바꿔 보며 시간이 돈을 얼마나 키우는지 봐요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("monthly", "매달 넣는 돈", 100000, 2000000, 100000, 300000, "won"),
      range("rate", "연 수익률", 0, 15, 0.5, 7, "%"),
      range("years", "기간", 0, 40, 1, 20, "년"),
    ],
  },
  dca: {
    title: "적립식 vs 한 번에",
    desc: "같은 1년 동안 매달 나눠 사는 것과 처음에 한 번에 사는 것을 비교해요. 가격 흐름은 지어낸 예시예요.",
    exampleNote: EXAMPLE,
    inputs: [
      choice("path", "가격 흐름", Object.entries(PRICE_PATHS).map(([k, p]) => [k, p.label]), "crashRecover"),
      range("monthly", "매달 넣는 돈", 100000, 1000000, 50000, 500000, "won"),
    ],
  },
  leverage: {
    title: "레버리지가 녹는 모습",
    desc: "지수가 하루 오르고 하루 내리기를 반복할 때, 여러 배로 움직이는 상품은 어떻게 되는지 봐요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("move", "하루 오르내림", 0, 10, 0.5, 3, "%"),
      range("days", "날 수", 0, 250, 10, 100, "일"),
      choice("multiple", "배수", [[1, "1배"], [2, "2배"], [3, "3배"]], 3),
    ],
  },
  recovery: {
    title: "손실 회복",
    desc: "잃은 만큼 다시 오르면 될 것 같지만, 실제로는 훨씬 더 올라야 해요.",
    exampleNote: EXAMPLE,
    inputs: [range("loss", "잃은 비율", 0, 100, 5, 50, "%")],
  },
  isa: {
    title: "ISA vs 일반 계좌 세금",
    desc: "이익과 손실이 함께 났을 때 두 계좌의 세금을 비교해요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("profit", "이익 난 금액", 0, 20000000, 500000, 5000000, "won"),
      range("loss", "손실 난 금액", 0, 10000000, 500000, 2000000, "won"),
      choice("seomin", "ISA 종류", [[false, "일반형"], [true, "서민형"]], false),
    ],
  },
  pension: {
    title: "연금 세액공제",
    desc: "총급여와 연금저축·IRP에 넣을 돈을 바꿔 보며 연말정산 때 돌려받는 세금을 계산해요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("salary", "총급여(1년)", 20000000, 150000000, 5000000, 45000000, "won"),
      range("pension", "연금저축에 넣을 돈", 0, 9000000, 500000, 4000000, "won"),
      range("irp", "IRP에 넣을 돈", 0, 9000000, 500000, 2000000, "won"),
    ],
  },
  goal: {
    title: "목표 금액 모으기",
    desc: "모으고 싶은 금액과 기간을 정하면 매달 얼마씩 넣어야 하는지 알려 줘요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("target", "목표 금액", 1000000, 100000000, 1000000, 10000000, "won"),
      range("months", "기간", 6, 120, 6, 24, "개월"),
      range("rate", "연 수익률", 0, 10, 0.5, 3, "%"),
    ],
  },
  repay: {
    title: "상환 방식 비교",
    desc: "같은 돈을 빌려도 갚는 방식에 따라 첫 달 낼 돈과 총이자가 달라져요.",
    exampleNote: EXAMPLE,
    inputs: [
      range("principal", "빌린 돈", 1000000, 100000000, 1000000, 30000000, "won"),
      range("rate", "연 금리", 1, 15, 0.5, 5, "%"),
      range("years", "기간", 1, 10, 1, 3, "년"),
    ],
  },
};

/** 시작 값 */
export function defaults(id) {
  return Object.fromEntries(LAB_DEFS[id].inputs.map((i) => [i.key, i.value]));
}

const comma = (n) => String(Math.round(Math.max(0, n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const won = (n) => `${comma(n)}원`;
const pct = (x) => `${comma(x * 100)}%`;
const one = (n) => (Math.round(Math.max(0, n) * 10) / 10).toFixed(1);

/** 입력 하나의 화면 글 */
export function inputText(inp, v) {
  if (inp.kind === "choice") return (inp.options.find((o) => o[0] === v) || inp.options[0])[1];
  if (inp.unit === "won") return won(v);
  return `${v}${inp.unit}`;
}

/** 결과: lines(이름·값), series(그림용 숫자), note, asOf */
export function labResult(id, v, rates) {
  if (id === "compound") {
    const r = compound({ monthly: v.monthly, annualRate: v.rate / 100, years: v.years });
    return {
      lines: [
        { label: "넣은 돈", value: won(r.principal) },
        { label: "모인 돈", value: won(r.total) },
        { label: "불어난 돈", value: won(r.gain) },
        { label: "두 배까지 (72의 법칙)", value: r.doubleYears === null ? "수익률이 0%면 두 배가 되지 않아요" : `약 ${one(r.doubleYears)}년` },
      ],
      series: [{ label: "넣은 돈", values: [r.principal] }, { label: "모인 돈", values: [r.total] }],
      chart: "bars", note: null, asOf: null,
    };
  }
  if (id === "dca") {
    const path = PRICE_PATHS[v.path] || PRICE_PATHS.crashRecover;
    const a = dca({ prices: path.prices, monthly: v.monthly });
    const b = lumpSum({ prices: path.prices, amount: v.monthly * path.prices.length });
    return {
      lines: [
        { label: "넣은 돈 (둘 다 같음)", value: won(a.invested) },
        { label: "적립식 평균 단가", value: won(a.avgPrice) },
        { label: "적립식 끝 금액", value: won(a.value) },
        { label: "한 번에 평균 단가", value: won(b.avgPrice) },
        { label: "한 번에 끝 금액", value: won(b.value) },
      ],
      series: [{ label: "가격", values: path.prices }],
      chart: "line", note: null, asOf: null,
    };
  }
  if (id === "leverage") {
    const r = leverage({ dailyMove: v.move / 100, days: v.days, multiple: v.multiple, feeYearly: 0 });
    const idx = r.index.map((x) => x * 100);
    const lev = r.levered.map((x) => x * 100);
    return {
      lines: [
        { label: "지수 (시작 100)", value: one(idx[idx.length - 1]) },
        { label: `${v.multiple}배 상품 (시작 100)`, value: one(lev[lev.length - 1]) },
      ],
      series: [{ label: "지수", values: idx }, { label: `${v.multiple}배 상품`, values: lev }],
      chart: "line", note: "수수료는 빼고 계산했어요. 실제로는 수수료만큼 더 줄어요.", asOf: null,
    };
  }
  if (id === "recovery") {
    const need = recoveryNeeded(v.loss / 100);
    const two = twoPaths();
    return {
      lines: [
        { label: "원금 회복에 필요한 수익률", value: need === null ? "회복할 수 없어요" : pct(need) },
        { label: "흐름 A: 10% 오르고 또 10% 오름", value: `100 → ${two.a}` },
        { label: "흐름 B: 50% 오르고 30% 내림", value: `100 → ${two.b}` },
      ],
      series: [{ label: "흐름 A", values: [two.a] }, { label: "흐름 B", values: [two.b] }],
      chart: "bars", note: "두 흐름의 평균 수익률은 똑같이 10%예요.", asOf: null,
    };
  }
  if (id === "isa") {
    const r = taxCompare({ profit: v.profit, loss: v.loss, seomin: v.seomin, rates });
    return {
      lines: [
        { label: "일반 계좌 세금", value: won(r.general) },
        { label: "ISA 세금", value: won(r.isa) },
        { label: "ISA로 아낀 세금", value: won(Math.max(0, r.general - r.isa)) },
      ],
      series: [{ label: "일반 계좌", values: [r.general] }, { label: "ISA", values: [r.isa] }],
      chart: "bars",
      note: rates && rates.checked ? "국내 상장 해외 지수 ETF처럼 매매 차익에 세금이 붙는 상품을 가정했어요." : "세율은 확인 중이에요.",
      asOf: asOfLine(rates && rates.asOf),
    };
  }
  if (id === "pension") {
    const r = pensionCredit({ salary: v.salary, pension: v.pension, irp: v.irp, rates });
    return {
      lines: [
        { label: "공제 대상 금액", value: won(r.eligible) },
        { label: "공제율", value: `${(Math.max(0, r.rate) * 100).toFixed(1)}%` },
        { label: "돌려받는 세금(최대)", value: won(r.refund) },
        { label: "공제받지 못하는 금액", value: won(r.excess) },
      ],
      series: [{ label: "넣은 돈", values: [r.eligible + r.excess] }, { label: "돌려받는 세금", values: [r.refund] }],
      chart: "bars",
      note: "실제 환급액은 내야 할 세금(결정세액)보다 클 수 없고, 다른 공제에 따라 달라져요.",
      asOf: asOfLine(rates && rates.asOf),
    };
  }
  if (id === "goal") {
    const r = goalSaving({ target: v.target, months: v.months, annualRate: v.rate / 100 });
    return {
      lines: [
        { label: "매달 모을 돈", value: won(r.monthly) },
        { label: "내가 넣는 돈(합계)", value: won(r.principal) },
        { label: "불어난 돈", value: won(Math.max(0, r.gain)) },
      ],
      series: [{ label: "내가 넣는 돈", values: [r.principal] }, { label: "목표 금액", values: [v.target] }],
      chart: "bars",
      note: "수익률은 해마다 같다고 가정한 예시예요. 실제 수익률은 오르내려요.",
      asOf: null,
    };
  }
  if (id === "repay") {
    const r = repayCompare({ principal: v.principal, annualRate: v.rate / 100, years: v.years });
    return {
      lines: [
        { label: "원리금균등 첫 달", value: won(r.equal.first) },
        { label: "원리금균등 총이자", value: won(r.equal.interest) },
        { label: "원금균등 첫 달", value: won(r.principalEven.first) },
        { label: "원금균등 총이자", value: won(r.principalEven.interest) },
        { label: "만기일시 첫 달(이자만)", value: won(r.bullet.first) },
        { label: "만기일시 총이자", value: won(r.bullet.interest) },
      ],
      series: [
        { label: "원리금균등", values: [r.equal.interest] },
        { label: "원금균등", values: [r.principalEven.interest] },
        { label: "만기일시", values: [r.bullet.interest] },
      ],
      chart: "bars",
      note: "금리가 끝까지 같다고 가정한 예시예요. 실제 대출은 금리 방식과 수수료에 따라 달라요.",
      asOf: null,
    };
  }
  return { lines: [], series: [], chart: "bars", note: null, asOf: null };
}
