// 실험실 세율·한도(src/labs/rates.json)와 레슨 글(data/packs/invest)이 같은 숫자를 말하는지 본다.
// rates.json만 고치고 레슨을 잊으면(또는 그 반대) 여기서 걸린다.
// 한계: 글자가 들어 있는지만 보므로, 새 숫자가 레슨의 다른 예시 금액과 우연히 같으면 놓친다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const rates = JSON.parse(read("src/labs/rates.json"));
const ch = (n) => read(`data/packs/invest/ch${n}.json`);

// 0.099 → "9.9%", 2000000 → "200만 원", 55000000 → "5,500만"
const pct = (r) => `${Math.round(r * 1000) / 10}%`;
const man = (won) => `${(won / 10000).toLocaleString("en-US")}만`;

test("rates.json 숫자가 4장 레슨 글에 그대로 있다", () => {
  const text = ch(4);
  const want = {
    generalRate: pct(rates.generalRate),
    isaRate: pct(rates.isaRate),
    isaFree: `${man(rates.isaFree)} 원`,
    isaFreeSeomin: `${man(rates.isaFreeSeomin)} 원`,
    pensionCap: `${man(rates.pensionCap)} 원`,
    pensionTotalCap: `${man(rates.pensionTotalCap)} 원`,
    pensionRateLow: pct(rates.pensionRateLow),
    pensionRateHigh: pct(rates.pensionRateHigh),
    pensionSalaryLine: man(rates.pensionSalaryLine),
  };
  const missing = Object.entries(want).filter(([, s]) => !text.includes(s)).map(([k, s]) => `${k} → "${s}"`);
  assert.deepEqual(missing, [], "4장에 없는 숫자(rates.json과 레슨 중 하나가 바뀌었어요)");
});

test("일반 세율은 2장 레슨 글에도 같다", () => {
  assert.ok(ch(2).includes(pct(rates.generalRate)));
});
