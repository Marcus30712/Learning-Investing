// 새 판 확인(설정의 「새 업데이트 받기」). 서비스 작업자에게 서버의 sw.js가 바뀌었는지 묻는다.
// 새 판이 있으면 작업자가 설치되고(skipWaiting) build.py의 controllerchange가 페이지를 한 번 다시 읽는다.

/**
 * @returns {Promise<"found"|"none"|"offline"|"unsupported"|"error">}
 */
export async function checkForUpdate(nav = globalThis.navigator) {
  if (!nav || !nav.serviceWorker || typeof nav.serviceWorker.getRegistration !== "function") return "unsupported";
  if (nav.onLine === false) return "offline";
  let reg;
  try { reg = await nav.serviceWorker.getRegistration(); } catch { return "error"; }
  if (!reg) return "unsupported";
  try { await reg.update(); } catch { return "error"; }
  return reg.installing || reg.waiting ? "found" : "none";
}
