// 실험실 화면의 순수 부분: 슬라이더 정의와 결과 글
import { test } from "node:test";
import assert from "node:assert/strict";
import { LAB_IDS, LAB_DEFS, defaults, labResult } from "../../src/labs/view.js";
import { tabList } from "../../src/ui/nav.js";

const RATES = { asOf: "2026-12", checked: true, generalRate: 0.154, isaRate: 0.099, isaFree: 2_000_000, isaFreeSeomin: 4_000_000,
  pensionCap: 6_000_000, pensionTotalCap: 9_000_000, pensionRateLow: 0.165, pensionRateHigh: 0.132, pensionSalaryLine: 55_000_000, sources: [] };
const BAD = /NaN|Infinity|undefined|-\d|-₩/;

test("탭: 실험실이 켜지면 학습·실험실·설정, 꺼지면 학습·설정", () => {
  assert.deepEqual(tabList({ labs: true }), ["home", "labs", "settings"]);
  assert.deepEqual(tabList({ labs: false }), ["home", "settings"]);
  assert.deepEqual(tabList(undefined), ["home", "settings"]);
  assert.deepEqual(tabList({ labs: true, glossary: true }), ["home", "labs", "glossary", "settings"]);
  assert.deepEqual(tabList({ labs: false, glossary: true }), ["home", "glossary", "settings"]);
  assert.deepEqual(tabList({ labs: true, basket: true, glossary: true }), ["home", "labs", "basket", "glossary", "settings"]);
  assert.deepEqual(tabList({ basket: true }), ["home", "basket", "settings"]);
});

test("실험실은 정확히 8개", () => {
  assert.deepEqual(LAB_IDS, ["compound", "dca", "leverage", "recovery", "isa", "pension", "goal", "repay"]);
  for (const id of LAB_IDS) {
    const d = LAB_DEFS[id];
    assert.ok(d.title && d.desc, id);
    assert.ok(d.inputs.length >= 1, id);
  }
});

// 모든 입력을 최솟값·최댓값(고르기는 모든 값)으로 바꿔 가며 결과 글을 검사
function corners(id) {
  let combos = [{}];
  for (const inp of LAB_DEFS[id].inputs) {
    const vals = inp.kind === "range" ? [inp.min, inp.max, inp.value] : inp.options.map((o) => o[0]);
    combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [inp.key]: v })));
  }
  return combos;
}

test("극단 값: 어떤 실험실에서도 결과 글에 NaN·Infinity·음수 돈이 없다", () => {
  for (const id of LAB_IDS) {
    for (const vals of corners(id)) {
      const r = labResult(id, { ...defaults(id), ...vals }, RATES);
      for (const line of r.lines) assert.doesNotMatch(`${line.label} ${line.value}`, BAD, `${id} ${JSON.stringify(vals)}`);
      for (const s of r.series) assert.ok(s.values.every((v) => Number.isFinite(v) && v >= 0), `${id} ${s.label}`);
    }
  }
});

test("손실 회복: 100% 잃으면 「회복할 수 없어요」, 50%면 100%", () => {
  const all = labResult("recovery", { loss: 100 }, RATES).lines.map((l) => l.value).join(" ");
  assert.match(all, /회복할 수 없어요/);
  const half = labResult("recovery", { loss: 50 }, RATES).lines[0];
  assert.equal(half.value, "100%");
});

test("세금 실험실: 5백만 원 이익·2백만 원 손실이면 일반 770,000원, ISA 99,000원, 기준일 표시", () => {
  const r = labResult("isa", { profit: 5_000_000, loss: 2_000_000, seomin: false }, RATES);
  const v = Object.fromEntries(r.lines.map((l) => [l.label, l.value]));
  assert.equal(v["일반 계좌 세금"], "770,000원");
  assert.equal(v["ISA 세금"], "99,000원");
  assert.equal(r.asOf, "2026년 12월 기준");
});

test("시작 값은 예시 값 표시가 있다", () => {
  for (const id of LAB_IDS) assert.equal(LAB_DEFS[id].exampleNote, "시작 값은 예시 값이에요", id);
});

test("연금 실험실: 기본값(총급여 4,500만, 연금저축 400만, IRP 200만)이면 최대 990,000원, 기준일", () => {
  const r = labResult("pension", defaults("pension"), RATES);
  const v = Object.fromEntries(r.lines.map((l) => [l.label, l.value]));
  assert.equal(v["돌려받는 세금(최대)"], "990,000원");
  assert.equal(v["공제 대상 금액"], "6,000,000원");
  assert.equal(v["공제율"], "16.5%");
  assert.equal(v["공제받지 못하는 금액"], "0원");
  assert.equal(r.asOf, "2026년 12월 기준");
  assert.match(r.note, /결정세액/);
});

test("연금 실험실: 두 슬라이더를 끝까지 올려도 연금계좌 연 납입 한도(합계 1,800만 원)를 넘지 않는다", () => {
  const max = Object.fromEntries(LAB_DEFS.pension.inputs.map((i) => [i.key, i.max]));
  assert.ok(max.pension + max.irp <= 18_000_000, String(max.pension + max.irp));
});

test("목표 금액 실험실: 1,200만 원·12개월·수익률 0%면 매달 1,000,000원", () => {
  const r = labResult("goal", { target: 12_000_000, months: 12, rate: 0 }, RATES);
  const v = Object.fromEntries(r.lines.map((l) => [l.label, l.value]));
  assert.equal(v["매달 모을 돈"], "1,000,000원");
  assert.equal(v["불어난 돈"], "0원");
  assert.ok(r.note);
});

test("상환 방식 실험실: 세 방식의 총이자가 나오고 원금균등 < 원리금균등 < 만기일시", () => {
  const r = labResult("repay", { principal: 12_000_000, rate: 6, years: 1 }, RATES);
  const v = Object.fromEntries(r.lines.map((l) => [l.label, l.value]));
  assert.equal(v["만기일시 총이자"], "720,000원");
  assert.equal(v["원금균등 총이자"], "390,000원");
  assert.equal(v["원리금균등 총이자"], "393,566원");
  assert.deepEqual(r.series.map((x) => x.label), ["원리금균등", "원금균등", "만기일시"]);
  assert.match(r.note, /예시/);
});
