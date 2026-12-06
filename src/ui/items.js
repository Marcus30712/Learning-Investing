// 고르기 계열 문제 그리기(종류별). 채점은 lesson/judge.js가 한다.
// renderItem(item, seed, onChange) → { node, response(), lock() }
//  - onChange(ready): 답을 다 골랐는지(「확인」 단추 켜기)
//  - response(): judge()에 넘길 값(원래 번호 기준)
import { el } from "./dom.js";
import { shuffleChoices, shuffleOrder } from "../core/shuffle.js";
import { t } from "../core/i18n.js";

function optionList(texts, order, onPick, label) {
  const btns = order.map((orig, k) => el("button", {
    type: "button", class: "opt", role: "radio", "aria-checked": "false", data: { k },
    onclick: () => onPick(orig, k),
  }, el("span", { class: "opt-key", "aria-hidden": "true" }, String(k + 1)), el("span", { class: "opt-text" }, texts[orig])));
  return { box: el("div", { class: "options", role: "radiogroup", "aria-label": label }, btns), btns };
}

function choiceLike(item, seed, onChange) {
  const opts = item.type === "blank" ? item.chips : item.options;
  const { order } = shuffleChoices(opts, item.answer, seed);
  let pick = null;
  const slot = item.type === "blank" ? el("span", { class: "slot empty" }, "＿＿") : null;
  const { box, btns } = optionList(opts, order, (orig, k) => {
    pick = orig;
    btns.forEach((b, j) => { b.classList.toggle("on", j === k); b.setAttribute("aria-checked", String(j === k)); });
    if (slot) { slot.textContent = opts[orig]; slot.classList.remove("empty"); }
    onChange(true);
  }, item.type === "blank" ? t`칩` : t`보기`);
  const parts = [];
  if (item.type === "best") parts.push(el("div", { class: "customer" }, el("span", { class: "who" }, t`고객`), el("p", null, item.customer)));
  if (slot) {
    const [a, b] = String(item.text).split("___");
    parts.push(el("p", { class: "sentence" }, a, slot, b));
  }
  if (item.type === "blank") box.classList.add("chips");
  parts.push(box);
  return { node: parts, response: () => pick, lock: () => btns.forEach((b) => { b.disabled = true; }) };
}

function trueFalse(item, onChange) {
  let pick = null;
  const mk = (v, label) => el("button", {
    type: "button", class: "opt tf", role: "radio", "aria-checked": "false", data: { value: String(v) },
    onclick: () => {
      pick = v;
      btns.forEach((b) => { const on = b.dataset.value === String(v); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
      onChange(true);
    },
  }, el("span", { class: "tf-mark", "aria-hidden": "true" }, v ? "O" : "X"), el("span", { class: "opt-text" }, label));
  const btns = [mk(true, t`맞아요`), mk(false, t`아니에요`)];
  return {
    node: el("div", { class: "options tf-row", role: "radiogroup", "aria-label": t`참 거짓` }, btns),
    response: () => pick,
    lock: () => btns.forEach((b) => { b.disabled = true; }),
  };
}

function orderItem(item, seed, onChange) {
  const lines = item.lines;
  const order = shuffleOrder(lines, seed);
  const placed = [];
  const answer = el("ol", { class: "order-answer", "aria-label": t`고른 순서` });
  let locked = false;
  const pool = order.map((li) => el("button", {
    type: "button", class: "line", data: { li },
    onclick: () => { if (locked || placed.includes(li)) return; placed.push(li); draw(); },
  }, lines[li]));
  function draw() {
    answer.replaceChildren(...(placed.length ? placed.map((li, k) => el("li", null, el("button", {
      type: "button", class: "line placed", "aria-label": t`${k + 1}번째 빼기: ${lines[li]}`,
      onclick: () => { if (locked) return; placed.splice(k, 1); draw(); },
    }, lines[li]))) : [el("li", { class: "empty" }, t`아래 줄을 순서대로 눌러요`)]));
    pool.forEach((b) => { b.hidden = placed.includes(Number(b.dataset.li)); });
    onChange(placed.length === lines.length);
  }
  draw();
  return {
    node: [answer, el("div", { class: "order-pool" }, pool)],
    response: () => placed.slice(),
    lock: () => { locked = true; answer.querySelectorAll("button").forEach((b) => { b.disabled = true; }); },
  };
}

function matchItem(item, seed, onChange) {
  const pairs = item.pairs;
  const rightOrder = shuffleOrder(pairs.map((p) => p[1]), seed);
  const link = new Array(pairs.length).fill(null); // 왼쪽 i → 오른쪽 원래 번호
  let sel = null;
  let locked = false;
  const left = pairs.map((p, i) => el("button", { type: "button", class: "m-btn m-left", data: { i }, onclick: () => tapLeft(i) },
    el("span", { class: "m-no", "aria-hidden": "true" }), el("span", { class: "m-text" }, p[0])));
  const right = rightOrder.map((ri) => el("button", { type: "button", class: "m-btn m-right", data: { ri }, onclick: () => tapRight(ri) },
    el("span", { class: "m-no", "aria-hidden": "true" }), el("span", { class: "m-text" }, pairs[ri][1])));
  function tapLeft(i) {
    if (locked) return;
    if (link[i] !== null) { link[i] = null; sel = null; } else sel = sel === i ? null : i;
    draw();
  }
  function tapRight(ri) {
    if (locked) return;
    const owner = link.indexOf(ri);
    if (owner >= 0) { link[owner] = null; draw(); return; }
    if (sel === null) return;
    link[sel] = ri;
    sel = null;
    draw();
  }
  function draw() {
    left.forEach((b, i) => {
      const n = link[i] !== null ? String(i + 1) : "";
      b.querySelector(".m-no").textContent = n;
      b.classList.toggle("paired", link[i] !== null);
      b.classList.toggle("on", sel === i);
      b.setAttribute("aria-pressed", String(sel === i));
    });
    right.forEach((b) => {
      const owner = link.indexOf(Number(b.dataset.ri));
      b.querySelector(".m-no").textContent = owner >= 0 ? String(owner + 1) : "";
      b.classList.toggle("paired", owner >= 0);
    });
    onChange(link.every((v) => v !== null));
  }
  draw();
  return {
    node: [el("p", { class: "hint" }, t`왼쪽을 누른 뒤 짝이 되는 오른쪽을 눌러요`),
      el("div", { class: "match" }, el("div", { class: "match-col match-left" }, left), el("div", { class: "match-col match-right" }, right))],
    response: () => link.slice(),
    lock: () => { locked = true; [...left, ...right].forEach((b) => { b.disabled = true; }); },
  };
}

export function renderItem(item, seed, onChange) {
  switch (item.type) {
    case "choice": case "best": case "blank": return choiceLike(item, seed, onChange);
    case "truefalse": return trueFalse(item, onChange);
    case "order": return orderItem(item, seed, onChange);
    case "match": return matchItem(item, seed, onChange);
    default: return { node: [], response: () => null, lock: () => {} };
  }
}

/** 틀렸을 때 보여 줄 정답 */
export function answerNode(item) {
  let body;
  switch (item.type) {
    case "choice": case "best": body = item.options[item.answer]; break;
    case "blank": body = item.chips[item.answer]; break;
    case "truefalse": body = item.answer ? t`맞아요 (O)` : t`아니에요 (X)`; break;
    case "order": body = el("ol", { class: "ans-list" }, item.lines.map((l) => el("li", null, l))); break;
    case "match": body = el("ul", { class: "ans-list" }, item.pairs.map((p) => el("li", null, `${p[0]} — ${p[1]}`))); break;
    default: return null;
  }
  return el("div", { class: "answer" }, el("span", { class: "answer-label" }, t`정답`), typeof body === "string" ? el("span", null, body) : body);
}
