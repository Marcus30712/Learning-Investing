import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadConfig, saveKey, themeKey } from "../../src/config.js";

test("loadConfig({}): 기본값", () => {
  const c = loadConfig({});
  assert.equal(c.id, "learning-app");
  assert.equal(c.lang, "ko");
  assert.equal(c.keepExample, false);
  assert.deepEqual(Object.keys(c).sort(), ["color", "features", "iconImage", "iconText", "id", "keepExample", "lang", "name", "tagline"]);
});

test("loadConfig: 이상한 입력도 기본값", () => {
  for (const bad of [null, undefined, "x", 3, []]) assert.equal(loadConfig(bad).id, "learning-app");
  assert.equal(loadConfig({ lang: "fr" }).lang, "ko");
  assert.equal(loadConfig({ lang: "en" }).lang, "en");
  assert.equal(loadConfig({ color: "red" }).color, "#3b6ef5");
  assert.equal(loadConfig({ keepExample: "yes" }).keepExample, false);
  assert.equal(loadConfig({ keepExample: true }).keepExample, true);
});

test("id: /^[a-z0-9-]{2,40}$/ 아니면 learning-app", () => {
  assert.equal(loadConfig({ id: "Bad Id!" }).id, "learning-app");
  assert.equal(loadConfig({ id: "a" }).id, "learning-app");
  assert.equal(loadConfig({ id: "a".repeat(41) }).id, "learning-app");
  assert.equal(loadConfig({ id: "prep-2" }).id, "prep-2");
});

test("saveKey·themeKey", () => {
  assert.equal(saveKey(loadConfig({ id: "prep" })), "prep.save");
  assert.equal(themeKey(loadConfig({ id: "prep" })), "prep.theme");
});

test("loadConfig: 칸을 그대로 옮긴다", () => {
  const c = loadConfig({ id: "my-app", name: " 내 앱 ", tagline: "소개", color: "#E8590C", iconText: "내", lang: "en", keepExample: true });
  assert.equal(c.id, "my-app");
  assert.equal(c.name, "내 앱");
  assert.equal(c.tagline, "소개");
  assert.equal(c.color, "#E8590C");
  assert.equal(c.iconText, "내");
  assert.equal(c.lang, "en");
  assert.equal(c.keepExample, true);
});

// 사용자가 이름·색·아이콘을 바꿔도 통과해야 한다: 읽히는지와 id 모양만 본다
test("app.config.json은 읽히고 id 모양이 맞다", () => {
  const raw = JSON.parse(readFileSync(new URL("../../app.config.json", import.meta.url), "utf8"));
  assert.equal(typeof raw, "object");
  assert.match(raw.id, /^[a-z0-9-]{2,40}$/);
  assert.equal(loadConfig(raw).id, raw.id);
});

test("features 기본값", () => {
  assert.deepEqual(loadConfig({}).features, { guide: false, labs: false, explain: false, sourceView: true, intro: false, glossary: false, update: false, homeLang: false, basket: false });
});

test("features 이상한 값은 기본값", () => {
  const f = loadConfig({ features: { guide: "yes", labs: true, sourceView: 0 } }).features;
  assert.equal(f.guide, false);
  assert.equal(f.labs, true);
  assert.equal(f.sourceView, true);
  assert.deepEqual(loadConfig({ features: "x" }).features, loadConfig({}).features);
});

test("iconImage: art/<묶음>/<이름>.webp|png 만 받고, 아니면 빈 글자(글자 아이콘)", () => {
  assert.equal(loadConfig({}).iconImage, "");
  assert.equal(loadConfig({ iconImage: "art/hanyeoreum/confident.webp" }).iconImage, "art/hanyeoreum/confident.webp");
  assert.equal(loadConfig({ iconImage: "art/x/face_2.png" }).iconImage, "art/x/face_2.png");
  for (const bad of ["https://evil.example/a.png", "../secret.webp", "art/../x.webp", "art/a.webp", "art/a/b.gif", "art/a/b c.webp", 3, null])
    assert.equal(loadConfig({ iconImage: bad }).iconImage, "", String(bad));
});
