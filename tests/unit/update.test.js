import { test } from "node:test";
import assert from "node:assert/strict";
import { checkForUpdate } from "../../src/core/update.js";

// 가짜 navigator: 등록(reg)의 update()가 끝난 뒤 installing/waiting 상태를 흉내 낸다
function fakeNav({ online = true, reg = null, sw = true } = {}) {
  if (!sw) return { onLine: online };
  return { onLine: online, serviceWorker: { getRegistration: async () => reg } };
}
function fakeReg({ finds = false, fails = false } = {}) {
  const reg = { installing: null, waiting: null, updated: 0 };
  reg.update = async () => { reg.updated += 1; if (fails) throw new Error("net"); if (finds) reg.installing = {}; };
  return reg;
}

test("checkForUpdate: 새 판이 있으면 found", async () => {
  const reg = fakeReg({ finds: true });
  assert.equal(await checkForUpdate(fakeNav({ reg })), "found");
  assert.equal(reg.updated, 1);
});

test("checkForUpdate: 새 판이 없으면 none", async () => {
  assert.equal(await checkForUpdate(fakeNav({ reg: fakeReg() })), "none");
});

test("checkForUpdate: 인터넷이 없으면 서버에 묻지 않고 offline", async () => {
  const reg = fakeReg({ finds: true });
  assert.equal(await checkForUpdate(fakeNav({ online: false, reg })), "offline");
  assert.equal(reg.updated, 0);
});

test("checkForUpdate: 서비스 작업자를 못 쓰거나 등록이 없으면 unsupported", async () => {
  assert.equal(await checkForUpdate(fakeNav({ sw: false })), "unsupported");
  assert.equal(await checkForUpdate(fakeNav({ reg: null })), "unsupported");
  assert.equal(await checkForUpdate(undefined), "unsupported");
});

test("checkForUpdate: 확인 중 오류가 나면 error", async () => {
  assert.equal(await checkForUpdate(fakeNav({ reg: fakeReg({ fails: true }) })), "error");
});
