// 원본 앱의 흔적(이름·Python 관련)이 src/ 안 파일 이름과 내용에 없어야 한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../../src", import.meta.url).pathname;
const RE = /\bria\b|리아|유키|두억|pyodide|\bpython\b/i;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? [{ p, dir: true }, ...walk(p)] : [{ p, dir: false }];
  });
}

test("src/ 파일 이름과 내용에 원본 앱 흔적이 없다", () => {
  const files = walk(SRC);
  assert.ok(files.length > 0);
  const bad = [];
  for (const { p, dir } of files) {
    const rel = p.slice(SRC.length + 1);
    if (RE.test(rel)) bad.push(`이름: ${rel}`);
    if (!dir && RE.test(readFileSync(p, "utf8"))) bad.push(`내용: ${rel}`);
  }
  assert.deepEqual(bad, []);
});

test("검사식: aria-label·criteria는 걸리지 않고 Ria·파이썬 아닌 python은 걸린다", () => {
  assert.equal(RE.test("aria-label criteria"), false);
  assert.equal(RE.test("Ria"), true);
  assert.equal(RE.test("Python 3"), true);
  assert.equal(RE.test("Pyodide"), true);
});
