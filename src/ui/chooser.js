// 회사 고르기: 회사 카드(이름·직무·한 줄 소개, 예시면 「예시」 표시)와 끝낸 레슨 수
import { el, mount, icon } from "./dom.js";
import { t } from "../core/i18n.js";

function lessonCount(pack) {
  return pack.chapters.reduce((n, c) => n + c.lessons.length, 0);
}

export function render(root, app) {
  const current = app.pack();
  const cards = app.index.map((p) => {
    const done = app.progress(p.id).completed_lessons.filter((id) => p.chapters.some((c) => c.lessons.some((l) => l.id === id))).length;
    return el("li", null, el("button", {
      type: "button", class: `pack-card${current && current.id === p.id ? " on" : ""}`, data: { pack: p.id },
      onclick: () => {
        app.commit({ ...app.save, currentPack: p.id });
        app.show("home");
      },
    },
    el("span", { class: "pack-name" }, el("b", null, p.name), p.example ? el("span", { class: "tag example" }, t`예시`) : null),
    p.role ? el("span", { class: "pack-role" }, p.role) : null,
    p.summary ? el("span", { class: "pack-summary" }, p.summary) : null,
    el("span", { class: "pack-progress" }, t`끝낸 레슨 ${done}/${lessonCount(p)}`)));
  });
  mount(root, el("div", { class: "screen chooser-screen" },
    el("header", { class: "top" },
      current ? el("button", { type: "button", class: "icon-btn", "aria-label": t`학습 길로`, onclick: () => app.show("home") }, icon("close")) : null,
      el("span", { class: "app-mark", "aria-hidden": "true" }, app.cfg.iconText),
      el("span", { class: "app-name" }, app.cfg.name)),
    el("main", null,
      el("h1", null, t`회사 고르기`),
      el("p", { class: "muted" }, t`연습할 회사를 골라요. 회사마다 진도가 따로 남아요.`),
      el("ul", { class: "pack-list" }, cards),
      el("p", { class: "muted small-note" }, t`회사를 더하려면 회사 자료를 data/packs 폴더에 넣어요(README 참고).`))));
}
