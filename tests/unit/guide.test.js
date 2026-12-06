import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FACES, SITUATIONS, pickLine, timeSituation } from "../../src/guide/guide.js";
import { BANNED } from "../../src/guide/banned.js";

const LINES = JSON.parse(readFileSync(new URL("../../src/guide/lines.json", import.meta.url), "utf8"));

test("pickLine: rand를 고정하면 같은 대사, 없는 상황이면 null", () => {
  const lines = { correct: [{ face: "joy", text: "가" }, { face: "confident", text: "나" }] };
  assert.deepEqual(pickLine(lines, "correct", () => 0), { face: "joy", text: "가" });
  assert.deepEqual(pickLine(lines, "correct", () => 0.99), { face: "confident", text: "나" });
  assert.equal(pickLine(lines, "wrong", () => 0), null);
  assert.equal(pickLine(null, "correct", () => 0), null);
});

test("timeSituation: 12시 전 아침, 18시 전 오후, 그 뒤 저녁", () => {
  assert.equal(timeSituation(7), "morning");
  assert.equal(timeSituation(13), "afternoon");
  assert.equal(timeSituation(21), "evening");
});

test("lines.json: 모든 상황에 대사 3~6개, 표정은 FACES 안", () => {
  for (const s of SITUATIONS) {
    const list = LINES[s];
    assert.ok(Array.isArray(list) && list.length >= 3 && list.length <= 6, s);
    for (const l of list) {
      assert.ok(FACES.includes(l.face), `${s}: ${l.face}`);
      assert.ok(typeof l.text === "string" && l.text.length > 0 && l.text.length <= 60, `${s}: ${l.text}`);
    }
  }
});

test("lines.json: 쓰지 않는 말이 없다", () => {
  const all = JSON.stringify(LINES);
  for (const w of BANNED) assert.ok(!all.includes(w), w);
});

test("homeSituation: 기록이 한 번도 없던 사람에게는 '끊겼어요' 인사를 하지 않는다", async () => {
  const { homeSituation } = await import("../../src/guide/guide.js");
  assert.equal(homeSituation({ xp: 15, streak: { days: 0, best: 0 } }, 9), "morning");
  assert.equal(homeSituation({ xp: 80, streak: { days: 0, best: 3 } }, 9), "streakBroken");
  assert.equal(homeSituation({ xp: 80, streak: { days: 2, best: 3 } }, 20), "evening");
});
