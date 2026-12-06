// 화면 파일의 순수 부분(DOM 없이 불러와 시험)과 화면 규칙 검사
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveTheme, cleanTheme } from "../../src/ui/theme.js";
import { installHintKind } from "../../src/ui/installsheet.js";
import { markContent } from "../../src/ui/appmark.js";

const SRC = new URL("../../src", import.meta.url).pathname;
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);

test("src/ 어디에도 HTML 글을 그대로 넣는 API가 없다", () => {
  const bad = walk(SRC).filter((p) => /\.(js|html)$/.test(p))
    .filter((p) => /innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(readFileSync(p, "utf8")));
  assert.deepEqual(bad.map((p) => p.slice(SRC.length + 1)), []);
});

test("sound.js는 window 없는 곳(node)에서도 불러오고 만들 수 있다", async () => {
  const { createSound } = await import("../../src/core/sound.js");
  const s = createSound(() => true);
  assert.equal(typeof s.play, "function");
  s.play("correct"); // 던지지 않음
});

test("theme: 저장 값 정리와 실제 색", () => {
  assert.equal(cleanTheme("dark"), "dark");
  assert.equal(cleanTheme("weird"), "system");
  assert.equal(cleanTheme(null), "system");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
});

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
test("installHintKind: 아이폰 사파리만 안내, 앱 안 브라우저는 inapp, 이미 봤거나 홈 화면 앱이면 없음", () => {
  assert.equal(installHintKind({ ua: IPHONE }), "safari");
  assert.equal(installHintKind({ ua: IPHONE + " KAKAOTALK 10" }), "inapp");
  assert.equal(installHintKind({ ua: IPHONE.replace("Version/17.0", "CriOS/120") }), null);
  assert.equal(installHintKind({ ua: IPHONE, shown: true }), null);
  assert.equal(installHintKind({ ua: IPHONE, standalone: true }), null);
  assert.equal(installHintKind({ ua: "Mozilla/5.0 (Linux; Android 14) Chrome/120" }), null);
  assert.equal(installHintKind({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605", maxTouchPoints: 5 }), "safari");
});

// t`…` 문구마다 영어가 있어야 한다(열쇠 = 고정 글자를 {}로 이은 것)
function tKeys(text) {
  const keys = [];
  const re = /(?<![\w$.])t`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(text))) keys.push(m[1].replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, "{}"));
  // tp("뜻", "한국어") → 열쇠 "뜻::한국어"
  const tp = /(?<![\w$.])tp\("([^"]+)", "([^"]+)"/g;
  while ((m = tp.exec(text))) keys.push(`${m[1]}::${m[2]}`);
  return keys;
}

test("검사식: t`` 열쇠 뽑기", () => {
  assert.deepEqual(tKeys("x = t`안녕 ${a.b(1)} 님`; y = it`no`; z = t`${n}개 ${f({a:1})}`; w = tp(\"step\", \"확인\")"), ["안녕 {} 님", "{}개 {}", "step::확인"]);
});

test("en.json: 화면 문구(t``) 열쇠마다 영어가 있고, 레벨 칭호·배지·퀘스트 이름도 있다", async () => {
  const en = JSON.parse(readFileSync(join(SRC, "i18n/en.json"), "utf8"));
  const missing = new Set();
  // i18n.js는 설명 주석에 예시 문구가 있어서 뺀다
  for (const p of walk(SRC).filter((f) => f.endsWith(".js") && !f.endsWith("core/i18n.js"))) {
    for (const k of tKeys(readFileSync(p, "utf8"))) if (typeof en.ui[k] !== "string") missing.add(`${p.slice(SRC.length + 1)}: ${k}`);
  }
  assert.deepEqual([...missing], []);
  for (let i = 1; i <= 6; i++) assert.equal(typeof en.data[`level.title.${i}`], "string");
  const { BADGES } = await import("../../src/reward/badges.js");
  const { QUESTS } = await import("../../src/reward/quests.js");
  for (const b of BADGES) {
    assert.equal(typeof en.data[`badge.${b.id}.name`], "string", b.id);
    assert.equal(typeof en.data[`badge.${b.id}.desc`], "string", b.id);
  }
  for (const q of QUESTS) assert.equal(typeof en.data[`quest.${q.id}.name`], "string", q.id);
  // 영어 문구에 한글이 섞이지 않는다
  const hangul = Object.entries({ ...en.ui, ...en.data }).filter(([, v]) => /[가-힣]/.test(v));
  assert.deepEqual(hangul, []);
});

test("출처 숨기기: setSourceView(false)면 출처 줄과 근거 단추가 없다", async () => {
  const sv = await import("../../src/ui/sourceview.js");
  const pack = { sources: [{ id: "a", title: "자료" }] };
  sv.setSourceView(false);
  assert.equal(sv.sourceViewOn(), false);
  assert.equal(sv.srcLine(pack, { id: "a" }), null);
  assert.equal(sv.sourceButton(pack, { id: "a" }), null);
  sv.setSourceView(true);
  assert.equal(sv.sourceViewOn(), true);
});

test("말해 보기 머리말: explain 모드는 동료에게 설명해 보기", async () => {
  const { speakLabels } = await import("../../src/ui/speak.js");
  assert.deepEqual(speakLabels("explain"), { cls: "explain", icon: "chat", head: "동료에게 설명해 보기", hint: "소리 내어 설명해 보세요", model: "모범 설명" });
  assert.equal(speakLabels("customer").head, "고객 문의");
  assert.equal(speakLabels("interview").head, "면접관 질문");
});

test("markContent: iconImage가 있으면 그림, 없으면 글자", () => {
  assert.deepEqual(markContent({ iconText: "여", iconImage: "art/hanyeoreum/confident.webp" }), { img: "art/hanyeoreum/confident.webp" });
  assert.deepEqual(markContent({ iconText: "여", iconImage: "" }), { text: "여" });
  assert.deepEqual(markContent({ iconText: "학" }), { text: "학" });
});

test("왼쪽 위 박스(app-mark)는 appMark 하나로만 그린다", () => {
  const bad = walk(SRC).filter((f) => f.endsWith(".js") && !f.endsWith("appmark.js"))
    .filter((f) => /class: "app-mark"/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
});
