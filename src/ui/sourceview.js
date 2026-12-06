// 근거(출처) 보기: 자료 이름 · 위치(쪽·글 제목) · 웹 주소.
// 웹 주소는 http(s)만 고리로 만든다(javascript: 같은 주소는 글로만 보임). 새 탭에서 열고 rel="noopener".
import { el, icon, dialog } from "./dom.js";
import { t } from "../core/i18n.js";

let sourceView = true;
/** 출처 보기 켜기·끄기(app.config.json features.sourceView) */
export function setSourceView(on) { sourceView = on !== false; }
export function sourceViewOn() { return sourceView; }

const list = (src) => (Array.isArray(src) ? src : src ? [src] : []).filter((s) => s && typeof s === "object");

export function safeUrl(u) {
  if (typeof u !== "string") return null;
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch { return null; }
}

function sourceOf(pack, id) {
  return ((pack && pack.sources) || []).find((s) => s.id === id) || null;
}

/** 「출처: 자료 이름 · 위치」 한 줄 */
export function srcLine(pack, src) {
  if (!sourceView) return null;
  const parts = list(src).map((s) => {
    const def = sourceOf(pack, s.id);
    return `${def ? def.title : s.id}${s.loc ? ` · ${s.loc}` : ""}`;
  });
  if (!parts.length) return null;
  return el("p", { class: "src-line" }, icon("book"), el("span", null, t`출처: ${parts.join(", ")}`));
}

/** 근거 창 */
export function openSource(pack, src) {
  const rows = list(src).map((s) => {
    const def = sourceOf(pack, s.id);
    const href = def ? safeUrl(def.url) : null;
    return el("li", { class: "src-item" },
      el("b", { class: "src-title" }, def ? def.title : s.id),
      s.loc ? el("span", { class: "src-loc" }, t`위치: ${s.loc}`) : null,
      href ? el("a", { class: "src-url", href, target: "_blank", rel: "noopener noreferrer" }, icon("link"), el("span", null, href))
        : def && def.url ? el("span", { class: "src-loc" }, def.url) : null);
  });
  return dialog({
    title: t`근거`,
    body: el("ul", { class: "src-list" }, rows),
    buttons: [{ label: t`닫기`, value: true, kind: "primary" }],
    cls: "source",
  });
}

/** 「근거 보기」 단추 */
export function sourceButton(pack, src) {
  if (!sourceView) return null;
  if (!list(src).length) return null;
  return el("button", { type: "button", class: "btn ghost small src-btn", onclick: () => openSource(pack, src) }, icon("book"), t`근거 보기`);
}
