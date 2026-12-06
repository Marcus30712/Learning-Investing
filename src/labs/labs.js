// 실험실 화면: 목록 → 실험실 하나(슬라이더·고르기, 결과 글, 작은 그림)
import { el, mount, icon } from "../ui/dom.js";
import { statusBar, tabBar } from "../ui/nav.js";
import { t } from "../core/i18n.js";
import { say } from "../guide/guide.js";
import { LAB_IDS, LAB_DEFS, defaults, labResult, inputText } from "./view.js";
import rates from "./rates.json" with { type: "json" };

const SVG_NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

/** 막대(가로) 또는 선 그림 */
function chart(res) {
  const W = 300;
  if (res.chart === "line") {
    const H = 120;
    const all = res.series.flatMap((s) => s.values);
    const max = Math.max(1, ...all);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "lab-chart", role: "img", "aria-label": res.series.map((s) => s.label).join(", ") });
    res.series.forEach((s, i) => {
      const n = Math.max(1, s.values.length - 1);
      const pts = s.values.map((v, j) => `${(j / n) * (W - 8) + 4},${H - 4 - (v / max) * (H - 8)}`).join(" ");
      svg.append(svgEl("polyline", { points: pts, fill: "none", class: `lab-line s${i}`, "stroke-width": 2.5 }));
    });
    return el("figure", { class: "lab-fig" }, svg,
      el("figcaption", { class: "lab-legend" }, res.series.map((s, i) => el("span", { class: `key s${i}` }, s.label))));
  }
  const max = Math.max(1, ...res.series.map((s) => s.values[0] || 0));
  return el("figure", { class: "lab-fig" }, el("ul", { class: "lab-bars" }, res.series.map((s, i) =>
    el("li", null, el("span", { class: "lab-bar-label" }, s.label),
      el("span", { class: "lab-bar-track" }, el("span", { class: `lab-bar s${i}`, style: `width:${Math.max(2, ((s.values[0] || 0) / max) * 100)}%` }))))));
}

function renderList(root, app) {
  mount(root, el("div", { class: "screen with-tabs labs-screen" },
    statusBar(app.save, app.today()),
    el("main", null,
      el("h1", { class: "screen-title" }, t`실험실`),
      say("labIntro"),
      el("ul", { class: "lab-list" }, LAB_IDS.map((id) => el("li", null,
        el("button", { type: "button", class: "lab-card", data: { lab: id }, onclick: () => app.show("labs", { lab: id }) },
          icon("flask"), el("span", null, el("b", null, LAB_DEFS[id].title), el("small", null, LAB_DEFS[id].desc))))))),
    tabBar("labs", (id) => app.show(id), app.cfg.features)));
}

function renderLab(root, app, id, extra = null) {
  const def = LAB_DEFS[id];
  const vals = defaults(id);
  const out = el("section", { class: "lab-out", "aria-live": "polite" });
  const update = () => {
    const res = labResult(id, vals, rates);
    // replaceChildren은 null을 "null" 글자로 넣으므로 빈 칸은 걸러 낸다
    out.replaceChildren(...[
      el("dl", { class: "lab-lines" }, res.lines.flatMap((l) => [el("dt", null, l.label), el("dd", null, l.value)])),
      chart(res),
      res.note ? el("p", { class: "muted lab-note" }, res.note) : null,
      res.asOf ? el("p", { class: "asof-line" }, res.asOf) : null,
    ].filter(Boolean));
  };
  const control = (inp) => {
    const val = el("output", { class: "lab-val" }, inputText(inp, vals[inp.key]));
    if (inp.kind === "range") {
      const r = el("input", { type: "range", min: inp.min, max: inp.max, step: inp.step, value: inp.value, data: { key: inp.key }, "aria-label": inp.label });
      r.addEventListener("input", () => { vals[inp.key] = Number(r.value); val.textContent = inputText(inp, vals[inp.key]); update(); });
      return el("label", { class: "lab-in" }, el("span", { class: "lab-in-head" }, el("span", null, inp.label), val), r);
    }
    const seg = el("div", { class: "lab-seg", role: "group", "aria-label": inp.label }, inp.options.map(([v, label]) =>
      el("button", { type: "button", class: `chip${v === vals[inp.key] ? " on" : ""}`, data: { key: inp.key, val: String(v) },
        onclick: (e) => {
          vals[inp.key] = v;
          seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.currentTarget));
          val.textContent = inputText(inp, v);
          update();
        } }, label)));
    return el("div", { class: "lab-in" }, el("span", { class: "lab-in-head" }, el("span", null, inp.label), val), seg);
  };
  update();
  mount(root, el("div", { class: "screen with-tabs lab-screen", data: { lab: id } },
    el("main", null,
      el("button", { type: "button", class: "btn ghost small", id: "lab-back", onclick: () => app.show("labs") }, t`뒤로`),
      el("h1", { class: "screen-title" }, def.title),
      extra,
      el("p", { class: "muted" }, def.desc),
      el("p", { class: "example-note" }, def.exampleNote),
      el("section", { class: "lab-ins" }, def.inputs.map(control)),
      out),
    tabBar("labs", (x) => app.show(x), app.cfg.features, () => app.show("labs"))));
}

export function render(root, app, params = {}) {
  if (params.lab && LAB_DEFS[params.lab]) renderLab(root, app, params.lab, params.extra || null);
  else renderList(root, app);
}
