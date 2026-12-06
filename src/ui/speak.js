// 말해 보기 카드: 앞면(질문 + 「답 보기」) → 뒷면(모범 답안 · 핵심 3개 · 근거 · 자기 평가 3개).
// 고객 문의(customer) 모범 답안은 4단계에 「공감」「확인」「안내」「마무리」 꼬리표를 단다.
import { el, icon } from "./dom.js";
import { srcLine, sourceButton } from "./sourceview.js";
import { t, tp } from "../core/i18n.js";

const STEP_LABELS = () => [tp("step", "공감"), tp("step", "확인"), tp("step", "안내"), tp("step", "마무리")];

function modelNode(item) {
  if (item.mode === "customer" && Array.isArray(item.model)) {
    const labels = STEP_LABELS();
    return el("ol", { class: "model steps" }, item.model.map((p, i) =>
      el("li", { class: "step" }, el("span", { class: "step-tag" }, labels[i] || String(i + 1)), el("p", null, p))));
  }
  const paras = Array.isArray(item.model) ? item.model : [item.model];
  return el("div", { class: "model" }, paras.map((p) => el("p", null, p)));
}

/**
 * @param item 말해 보기 문제
 * @param pack 회사(근거 이름을 찾는 데 씀)
 * @param onRate (rating: "full"|"partial"|"none") => void
 * @param tag 위쪽 작은 꼬리표(복습일 때 레슨 이름 등)
 */
export function renderSpeak(item, pack, onRate, tag = null) {
  const customer = item.mode === "customer";
  const head = el("p", { class: `speak-head ${customer ? "customer" : "interview"}` },
    icon(customer ? "chat" : "mic"), el("span", null, customer ? t`고객 문의` : t`면접관 질문`));
  const q = el("h1", { class: "speak-q" }, item.q);
  const card = el("article", { class: "speak-card", data: { side: "front" } });
  const front = [
    tag ? el("p", { class: "tag" }, tag) : null,
    head, q,
    el("p", { class: "speak-hint" }, customer ? t`상담사가 되어 소리 내어 답해 보세요` : t`소리 내어 답해 보세요`),
    el("button", { type: "button", class: "btn primary wide", id: "flip", onclick: flip }, t`답 보기`),
  ];
  card.append(...front.filter(Boolean));

  function flip() {
    const rate = (r) => () => { card.querySelectorAll(".rate button").forEach((b) => { b.disabled = true; }); onRate(r); };
    card.dataset.side = "back";
    card.replaceChildren(...[
      tag ? el("p", { class: "tag" }, tag) : null,
      head, el("p", { class: "speak-q small" }, item.q),
      el("section", { class: "speak-sec" }, el("h2", null, t`모범 답안`), modelNode(item)),
      el("section", { class: "speak-sec keys" }, el("h2", null, t`핵심`),
        el("ul", { class: "key-list" }, item.keys.map((k) => el("li", null, icon("check"), el("span", null, k))))),
      el("div", { class: "speak-src" }, srcLine(pack, item.src), sourceButton(pack, item.src)),
      el("p", { class: "rate-q" }, t`얼마나 말했나요?`),
      el("div", { class: "rate" },
        el("button", { type: "button", class: "btn primary", data: { rate: "full" }, onclick: rate("full") }, t`다 말했어요`),
        el("button", { type: "button", class: "btn ghost", data: { rate: "partial" }, onclick: rate("partial") }, t`일부만`),
        el("button", { type: "button", class: "btn ghost", data: { rate: "none" }, onclick: rate("none") }, t`못 했어요`)),
    ].filter(Boolean));
    const h = card.querySelector("h2");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }
  return card;
}
