import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePackIndex, packIndex, loadChapter } from "../../src/pack/packs.js";

// 사용자가 고치는 data/packs 대신 고정된 시험용 사본
const dir = new URL("../fixtures/packs-example/example-co/", import.meta.url);
const readJson = (f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
const pack = readJson("pack.json");
const chapters = pack.chapters.map((c) => readJson(c.file));

test("makePackIndex: 예시 팩에서 정해진 모양을 만든다", () => {
  const [p] = makePackIndex([{ pack, chapters }]);
  assert.deepEqual(Object.keys(p).sort(), ["chapters", "example", "id", "name", "role", "sources", "summary", "version"]);
  assert.equal(p.id, "example-co");
  assert.equal(p.example, true);
  assert.equal(p.chapters.length, 5);
  const ch = p.chapters[0];
  assert.deepEqual(Object.keys(ch).sort(), ["file", "id", "lessons", "title"]);
  assert.equal(ch.file, "ch1.json");
  const stub = ch.lessons[0];
  assert.deepEqual(Object.keys(stub).sort(), ["goal", "id", "itemCount", "speakCount", "summary", "title", "updated"]);
  assert.equal(stub.id, "1-1");
  assert.ok(Array.isArray(stub.summary));
  assert.equal(stub.updated, "2026-12-01");
  assert.ok(!("cards" in stub) && !("items" in stub));
  const lesson = chapters[0].lessons[0];
  assert.equal(stub.itemCount + stub.speakCount, lesson.items.length);
  assert.equal(stub.speakCount, lesson.items.filter((i) => i.type === "speak").length);
});

test("packIndex는 makePackIndex 결과를 그대로 돌려준다(JSON을 거쳐도)", () => {
  const idx = makePackIndex([{ pack, chapters }]);
  assert.deepEqual(packIndex(JSON.parse(JSON.stringify(idx))), idx);
});

test("packIndex: 망가진 팩·장·레슨은 던지지 않고 뺀다", () => {
  const idx = makePackIndex([{ pack, chapters }]);
  const bad = JSON.parse(JSON.stringify(idx));
  bad[0].chapters.push({ id: 9 }, null);
  bad[0].chapters[0].lessons.push({ title: "id 없음" }, 7);
  const out = packIndex([...bad, null, { name: "id 없음" }, "x"]);
  assert.equal(out.length, 1);
  assert.equal(out[0].chapters.length, 5);
  assert.equal(out[0].chapters[0].lessons.length, idx[0].chapters[0].lessons.length);
  assert.deepEqual(packIndex(undefined), []);
  assert.deepEqual(packIndex({}), []);
});

test("packIndex: updated 모양이 틀리면 null", () => {
  const raw = [{ id: "a", name: "A", chapters: [{ id: 1, title: "t", file: "c.json", lessons: [{ id: "1-1", title: "x", updated: "v1" }] }] }];
  assert.equal(packIndex(raw)[0].chapters[0].lessons[0].updated, null);
});

const idxPack = makePackIndex([{ pack, chapters }])[0];
const fetchFrom = (map) => async (path) => {
  if (!(path in map)) throw new Error("404 " + path);
  return map[path];
};
const files = Object.fromEntries(pack.chapters.map((c, i) => [c.file, chapters[i]]));

test("loadChapter: 장 파일의 file 경로로 불러온다", async () => {
  const seen = [];
  const r = await loadChapter(async (p) => (seen.push(p), files[p]), idxPack, 2);
  assert.equal(r.ok, true);
  assert.deepEqual(seen, ["ch2.json"]);
  assert.equal(r.chapter.id, 2);
  assert.equal(r.skipped, 0);
  assert.ok(r.chapter.lessons[0].items.length > 0);
});

test("loadChapter: 망가진 문제는 빼고 skipped에 센다", async () => {
  const copy = JSON.parse(JSON.stringify(files["ch1.json"]));
  const n = copy.lessons[0].items.length;
  copy.lessons[0].items.push({ type: "choice", q: "?" }, { type: "nope" });
  const r = await loadChapter(fetchFrom({ "ch1.json": copy }), idxPack, 1);
  assert.equal(r.ok, true);
  assert.equal(r.skipped, 2);
  assert.equal(r.chapter.lessons[0].items.length, n);
});

test("loadChapter: 없는 장·파싱 오류는 던지지 않고 ok:false", async () => {
  const r1 = await loadChapter(fetchFrom(files), idxPack, 99);
  assert.equal(r1.ok, false);
  assert.equal(typeof r1.error, "string");
  const r2 = await loadChapter(fetchFrom({ "ch1.json": "<html>" }), idxPack, 1);
  assert.equal(r2.ok, false);
  const r3 = await loadChapter(fetchFrom({ "ch1.json": { id: 1, title: "x" } }), idxPack, 1);
  assert.equal(r3.ok, false);
});

test("broken chapter file yields error chapter only", async () => {
  const fetchJson = async (p) => {
    if (p === "ch3.json") throw new Error("깨짐");
    return files[p];
  };
  const results = await Promise.all(pack.chapters.map((c) => loadChapter(fetchJson, idxPack, c.id)));
  assert.deepEqual(results.map((r) => r.ok), [true, true, false, true, true]);
  assert.match(results[2].error, /깨짐/);
});

test("loadChapter: 장 id는 숫자·글자 모양이 달라도 같으면 찾는다", async () => {
  const r = await loadChapter(fetchFrom(files), idxPack, "2");
  assert.equal(r.ok, true);
});

test("loadChapter: explain을 끄면 mode explain 말해 보기를 뺀다(망가진 것으로 세지 않음)", async () => {
  const copy = JSON.parse(JSON.stringify(files["ch1.json"]));
  const src = copy.lessons[0].items[0].src;
  const ex = { type: "speak", mode: "explain", concept: "c", q: "설명해 보세요", model: "모범", keys: ["a", "b", "c"], explain: "해설", src };
  copy.lessons[0].items.push(ex);
  const n = copy.lessons[0].items.length;
  const get = async () => copy;
  const on = await loadChapter(get, idxPack, 1);
  assert.equal(on.chapter.lessons[0].items.length, n);
  const off = await loadChapter(get, idxPack, 1, { explain: false });
  assert.equal(off.chapter.lessons[0].items.length, n - 1);
  assert.ok(off.chapter.lessons[0].items.every((it) => it.mode !== "explain"));
  assert.equal(off.skipped, 0);
});
