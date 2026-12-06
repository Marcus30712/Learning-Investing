// 「홈 화면에 추가」 안내. 사파리 웹사이트 상태로는 7일 동안 열지 않으면 저장이 지워질 수 있어서
// 아이폰·아이패드에서만, 첫 레슨을 끝낸 뒤 한 번 안내한다.
// - 사파리: 홈 화면에 추가하는 3단계("safari") / 앱 안 브라우저(카카오톡 등): 사파리로 열라는 안내("inapp")
import { el } from "./dom.js";
import { t } from "../core/i18n.js";

const IN_APP = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\//;
const OTHER_BROWSER = /CriOS|FxiOS|EdgiOS/;

export function isIOS(ua, maxTouchPoints = 0) {
  const s = String(ua || "");
  return /iP(hone|ad|od)/.test(s) || (/Macintosh/.test(s) && Number(maxTouchPoints) > 1);
}

/** @returns {"safari" | "inapp" | null} */
export function installHintKind({ ua, maxTouchPoints = 0, standalone = false, shown = false }) {
  if (standalone || shown) return null;
  const s = String(ua || "");
  if (!isIOS(s, maxTouchPoints)) return null;
  if (IN_APP.test(s)) return "inapp";
  return OTHER_BROWSER.test(s) ? null : "safari";
}

/** 이 기기에서 지금 안내할 종류(이미 보였으면 null) */
export function hintKindHere(key) {
  let shown = false;
  try { shown = localStorage.getItem(key) === "1"; } catch { shown = false; }
  const standalone = (globalThis.matchMedia && globalThis.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  return installHintKind({ ua: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, standalone, shown });
}

/** 안내 시트. 닫히면 resolve. 열면 「보였음」을 기록한다 */
export function openInstallSheet(kind, key) {
  try { localStorage.setItem(key, "1"); } catch { /* 저장 불가 */ }
  return new Promise((resolve) => {
    const steps = kind === "inapp"
      ? [el("p", null, t`지금은 앱 안의 브라우저로 보고 있어요. 화면의 … 메뉴에서 「Safari로 열기」를 누른 뒤 홈 화면에 추가해 주세요.`)]
      : [el("ol", { class: "ins-steps" },
        el("li", null, t`아래쪽 공유 단추(네모에 위 화살표)를 눌러요`),
        el("li", null, t`「홈 화면에 추가」를 골라요`),
        el("li", null, t`오른쪽 위 「추가」를 눌러요`))];
    const box = el("div", { class: "modal install", role: "dialog", "aria-modal": "true", "aria-labelledby": "ins-title" },
      el("h2", { id: "ins-title" }, t`홈 화면에 추가하기`),
      steps,
      el("p", { class: "muted" }, t`사파리에서는 7일 동안 열지 않으면 기록이 지워질 수 있어요. 홈 화면에 추가하면 더 안전하게 남아요.`),
      el("button", { type: "button", class: "btn primary wide", id: "ins-ok", onclick: () => close() }, t`알겠어요`));
    const wrap = el("div", { class: "modal-back", role: "presentation" }, box);
    const close = () => { wrap.remove(); resolve(); };
    document.body.append(wrap);
    box.querySelector("#ins-ok").focus({ preventScroll: true });
  });
}
