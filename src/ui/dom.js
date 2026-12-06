// 화면 공용 도우미. 모든 글은 글자 마디(textContent)로만 넣는다 — HTML 글을 해석하는 API는 쓰지 않는다.
import { t } from "../core/i18n.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function append(node, child) {
  if (child === null || child === undefined || child === false || child === true) return;
  if (Array.isArray(child)) { for (const c of child) append(node, c); return; }
  node.append(child instanceof Node ? child : document.createTextNode(String(child)));
}

/**
 * 요소 만들기: el("button", { class: "btn", onclick: fn, "aria-label": "…", data: { i: 1 } }, "글", 다른요소)
 * - 글자 자식은 글자 마디로 들어간다(태그로 해석하지 않음)
 * - on으로 시작하는 함수 칸은 이벤트, false·null 칸은 건너뜀, true는 빈 속성
 */
export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  setAttrs(node, attrs);
  append(node, children);
  return node;
}

function setAttrs(node, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "data" && typeof v === "object") for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    else if (k === "style" && typeof v === "object") for (const [sk, sv] of Object.entries(v)) node.style.setProperty(sk, String(sv));
    else node.setAttribute(k, v === true ? "" : String(v));
  }
}

/** 자식을 모두 지우고 새 자식을 넣는다 */
export function mount(root, ...children) {
  root.replaceChildren();
  append(root, children);
  return root;
}

// 선 아이콘(24 격자, currentColor). 각 값은 path d 목록
const ICONS = {
  flame: ["M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.6 1.2 2.5 2.2 2.5C10.5 8.5 11 5.5 12 3z"],
  star: ["M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  cross: ["M6.5 6.5l11 11M17.5 6.5l-11 11"],
  lock: ["M5.5 12a1.5 1.5 0 0 1 1.5-1.5h10a1.5 1.5 0 0 1 1.5 1.5v6.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5z", "M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"],
  path: ["M6 20c0-4 12-4 12-8S6 8 6 4"],
  gear: ["M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"],
  play: ["M7 4.5v15l12.5-7.5z"],
  review: ["M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"],
  book: ["M4 5.5A2 2 0 0 1 6 4h13v14H6a2 2 0 0 0-2 2zM4 20V5.5M8 8h7"],
  mic: ["M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z", "M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"],
  chat: ["M4 5.5h16v10H9l-5 4z"],
  close: ["M6.5 6.5l11 11M17.5 6.5l-11 11"],
  badge: ["M12 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z", "M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"],
  swap: ["M7 7h11l-3-3M17 17H6l3 3"],
  link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
  chest: ["M3.5 11h17v8.5h-17zM3.5 11l2-6.5h13l2 6.5M10.5 13.5v3h3v-3"],
  dict: ["M5 4.5h10.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h10.5M9 8h5M9 11h3"],
  globe: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M3 12h18", "M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"],
  basket: ["M3 10h18l-2 10H5L3 10Z", "M8 10l4-6 4 6", "M9 14v3M12 14v3M15 14v3"],
  flask: ["M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3M7.5 15h9"],
};

export function icon(name, cls = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [k, v] of Object.entries({ class: `ic ${cls}`.trim(), viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", stroke: "currentColor",
    "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, v);
  for (const d of ICONS[name] || []) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

/** 진행 막대 */
export function bar(value, max, cls = "", label = "") {
  const pct = max > 0 ? Math.min(100, Math.round((Math.max(0, value) / max) * 100)) : 0;
  return el("div", { class: `bar ${cls}`.trim(), role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(max),
    "aria-valuenow": String(Math.min(Math.max(0, value), max)), "aria-label": label || null },
  el("span", { style: { width: `${pct}%` } }));
}

/** 확인 창. body: 요소·글·배열. buttons: [{ label, value, kind }] → 누른 value로 resolve(바깥·Esc는 null) */
export function dialog({ title, body = null, buttons, cls = "" }) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const actions = buttons.map((b) => el("button", { class: `btn ${b.kind || "ghost"}`, type: "button", onclick: () => close(b.value) }, b.label));
    const box = el("div", { class: `modal ${cls}`.trim(), role: "dialog", "aria-modal": "true", "aria-labelledby": "dlg-title" },
      el("h2", { id: "dlg-title" }, title),
      body ? el("div", { class: "modal-body" }, body) : null,
      el("div", { class: "modal-actions" }, actions));
    const wrap = el("div", { class: "modal-back", role: "presentation" }, box);
    function close(v) {
      wrap.remove();
      document.removeEventListener("keydown", onKey);
      if (prev && prev.focus) prev.focus({ preventScroll: true });
      resolve(v);
    }
    const onKey = (e) => { if (e.key === "Escape") close(null); };
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(null); });
    document.addEventListener("keydown", onKey);
    document.body.append(wrap);
    (box.querySelector(".btn.primary") || box.querySelector("button")).focus({ preventScroll: true });
  });
}

/** 잠깐 뜨는 알림 */
export function toast(msg, kind = "", ms = 3600) {
  let box = document.getElementById("toasts");
  if (!box) {
    box = el("div", { id: "toasts", class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(box);
  }
  const item = el("div", { class: `toast ${kind}`.trim() }, msg);
  box.append(item);
  setTimeout(() => item.remove(), ms);
}

// 언어 고르기 단추. 언어 이름은 그 언어로 쓰므로 번역하지 않는다.
const LANG_NAMES = [["ko", "한국어"], ["en", "English"]]; // I18N_SKIP 언어 이름
export function langPick(current, onPick) {
  return el("div", { class: "seg", role: "group", "aria-label": t`언어` },
    LANG_NAMES.map(([id, name]) => el("button", {
      type: "button", class: `seg-btn${id === current ? " on" : ""}`, lang: id, "aria-pressed": String(id === current),
      data: { lang: id }, onclick: () => { if (id !== current) onPick(id); },
    }, name)));
}

/** 언어 내림 상자(홈 머리글). 지구 아이콘 + 언어 이름 목록 */
export function langSelect(current, onPick, id = "lang-select") {
  const sel = el("select", { id, "aria-label": t`언어`, onchange: (e) => { if (e.target.value !== current) onPick(e.target.value); } },
    LANG_NAMES.map(([v, name]) => el("option", { value: v, lang: v, selected: v === current }, name)));
  sel.value = current;
  return el("label", { class: "lang-select" }, icon("globe"), sel);
}

/** 여러 값 중 하나 고르기 단추 줄 */
export function segment(label, options, current, onPick) {
  return el("div", { class: "seg", role: "group", "aria-label": label },
    options.map(([value, text]) => el("button", {
      type: "button", class: `seg-btn${value === current ? " on" : ""}`, "aria-pressed": String(value === current),
      data: { value: String(value) }, onclick: () => { if (value !== current) onPick(value); },
    }, text)));
}
