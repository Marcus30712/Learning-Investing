// 용어 사전 화면: 검색창 + 낱말 목록. 낱말을 누르면 뜻과 관련 레슨 번호가 펼쳐진다.
import { el, mount } from "../ui/dom.js";
import { statusBar, tabBar } from "../ui/nav.js";
import { t } from "../core/i18n.js";
import { say } from "../guide/guide.js";
import { asOfLine } from "../core/asof.js";
import { searchTerms } from "./search.js";
import TERMS from "./terms.json" with { type: "json" };

function lessonTitle(app, id) {
  const pack = app.pack && app.pack();
  for (const ch of (pack && pack.chapters) || []) {
    const l = (ch.lessons || []).find((x) => x.id === id);
    if (l) return l.title;
  }
  return "";
}

function item(app, term, k) {
  const defId = `gl-def-${k}`;
  const def = el("div", { class: "gl-def", id: defId, hidden: true },
    el("p", null, term.def),
    term.asOf ? el("p", { class: "asof-line" }, asOfLine(term.asOf)) : null,
    el("p", { class: "muted gl-lesson" }, `${t`관련 레슨`}: ${term.lesson} ${lessonTitle(app, term.lesson)}`.trim()));
  const btn = el("button", { type: "button", class: "gl-btn", "aria-expanded": "false", "aria-controls": defId },
    el("b", { class: "gl-term" }, term.term),
    term.aka.length ? el("small", { class: "muted" }, term.aka.join(" · ")) : null);
  btn.addEventListener("click", () => {
    def.hidden = !def.hidden;
    btn.setAttribute("aria-expanded", String(!def.hidden));
  });
  return el("li", { class: "gl-item" }, btn, def);
}

export function render(root, app) {
  const list = el("ul", { class: "gl-list" });
  const input = el("input", { type: "search", id: "gl-q", placeholder: t`낱말 찾기`, "aria-label": t`낱말 찾기`, autocomplete: "off" });
  const update = () => {
    const found = searchTerms(TERMS, input.value);
    list.replaceChildren(...(found.length ? found.map((x, k) => item(app, x, k)) : [el("li", { class: "muted gl-empty" }, t`찾는 낱말이 없어요`)]));
  };
  input.addEventListener("input", update);
  update();
  mount(root, el("div", { class: "screen with-tabs glossary-screen" },
    statusBar(app.save, app.today()),
    el("main", null,
      el("h1", { class: "screen-title" }, t`사전`),
      say("glossaryIntro"),
      input,
      list),
    tabBar("glossary", (id) => app.show(id), app.cfg.features)));
}
