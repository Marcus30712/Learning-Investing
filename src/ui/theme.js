// 화면 색 설정: 시스템 따라가기 · 밝게 · 어둡게. 기기 단위 설정이라 학습 기록과 따로 localStorage 한 칸(themeKey)에 둔다.
// index.html 머리 스크립트와 규칙이 같다(번쩍임 없이 먼저 정함).
export const THEME_VALUES = ["system", "light", "dark"];
export const THEME_COLOR = { light: "#F7F8FB", dark: "#12161F" };

/** 저장 값 정리: 모르는 값은 "system" */
export const cleanTheme = (v) => (THEME_VALUES.includes(v) ? v : "system");
/** 실제로 쓸 색 */
export const resolveTheme = (v, systemDark) => (cleanTheme(v) === "system" ? (systemDark ? "dark" : "light") : cleanTheme(v));

function systemDark() {
  try { return !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-color-scheme: dark)").matches); } catch { return false; }
}

export function getTheme(key) {
  try { return cleanTheme(localStorage.getItem(key)); } catch { return "system"; }
}

/** <html data-theme>·color-scheme·theme-color를 지금 값에 맞춤 */
export function applyTheme(key) {
  const r = resolveTheme(getTheme(key), systemDark());
  const root = document.documentElement;
  root.dataset.theme = r;
  root.style.colorScheme = r;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLOR[r]);
  return r;
}

export function setTheme(key, v) {
  try { localStorage.setItem(key, cleanTheme(v)); } catch { /* 저장 불가: 이번 화면만 */ }
  return applyTheme(key);
}

/** 시스템 설정이 바뀌면(system일 때만) 다시 적용 */
export function watchSystem(key) {
  let mq = null;
  try { mq = globalThis.matchMedia && globalThis.matchMedia("(prefers-color-scheme: dark)"); } catch { mq = null; }
  if (!mq || !mq.addEventListener) return () => {};
  const on = () => { if (getTheme(key) === "system") applyTheme(key); };
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
