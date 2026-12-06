// 레슨·복습 끝: 얻은 XP, 연속 기록, 첫 시도 정답률, 레벨업, 끝낸 퀘스트·상자, 새 배지, 오늘 배운 것
import { say } from "../guide/guide.js";
import { asOfLine } from "../core/asof.js";
import { el, mount, icon } from "./dom.js";
import { levelName } from "./nav.js";
import { hintKindHere, openInstallSheet } from "./installsheet.js";
import { QUESTS, CHEST_XP } from "../reward/quests.js";
import { BADGES } from "../reward/badges.js";
import { t, tx } from "../core/i18n.js";

export function render(root, app, params = {}) {
  const g = params.gained;
  if (!g) { app.show("home"); return; }
  const review = params.mode === "review";
  const lesson = params.lesson;
  const quests = (g.quests || []).map((id) => QUESTS.find((q) => q.id === id)).filter(Boolean);
  const badges = (g.badges || []).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
  const tiles = [
    el("li", { class: "tile xp" }, icon("star"), el("b", null, `+${g.xp}`), el("span", null, "XP")),
    el("li", { class: `tile flame${app.save.streak.days > 0 ? " lit" : ""}` }, icon("flame"), el("b", null, String(app.save.streak.days)), el("span", null, t`일 연속`)),
    review
      ? el("li", { class: "tile acc" }, icon("review"), el("b", null, String(params.count || 0)), el("span", null, t`복습한 카드`))
      : el("li", { class: "tile acc" }, icon("check"), el("b", null, `${Math.round((params.accuracy ?? 1) * 100)}%`), el("span", null, t`첫 시도 정답`)),
  ];
  const next = async () => {
    const key = `${app.cfg.id}.installHint`;
    const kind = !review && params.firstLessonEver ? hintKindHere(key) : null;
    if (kind) await openInstallSheet(kind, key);
    app.show("home");
  };
  mount(root, el("div", { class: "screen done-screen" },
    el("main", null,
      el("div", { class: "done-hero" },
        el("span", { class: "done-mark", "aria-hidden": "true" }, icon("check")),
        el("h1", null, review ? t`복습 완료!` : t`${lesson.id} 레슨 완료!`),
        review ? null : el("p", { class: "muted center" }, lesson.title)),
      review ? null : say("lessonEnd"),
      g.level ? el("p", { class: "perk level" }, icon("star"), el("span", null, t`레벨 ${g.level.to} 달성: ${levelName(g.level.to)}`)) : null,
      g.milestone ? el("p", { class: "perk" }, icon("flame"), el("span", null, t`연속 ${g.milestone}일 달성!`)) : null,
      el("ul", { class: "tiles", "aria-label": t`받은 보상` }, tiles),
      !review && params.perfect ? el("p", { class: "perk" }, icon("star"), el("span", null, t`실수 없이 끝냈어요`)) : null,
      lesson && lesson.summary && lesson.summary.length
        ? el("section", { class: "panel summary" }, el("h2", null, t`오늘 배운 것`), el("ol", null, lesson.summary.map((s) => el("li", null, s))),
          asOfLine(lesson.asOf) ? el("p", { class: "asof-line" }, asOfLine(lesson.asOf)) : null)
        : null,
      !review && lesson && lesson.lab && app.cfg.features.labs
        ? el("button", { type: "button", class: "btn ghost wide", id: "try-lab", onclick: () => app.show("labs", { lab: lesson.lab }) }, icon("flask"), t`실험실에서 해 보기`)
        : null,
      quests.length || g.chest
        ? el("section", { class: "panel" }, el("h2", null, t`끝낸 퀘스트`), el("ul", { class: "plain" },
          quests.map((q) => el("li", null, icon("check"), el("span", null, tx(`quest.${q.id}.name`, q.name)), el("b", { class: "plus" }, `+${q.reward}`))),
          g.chest ? el("li", null, icon("chest"), el("span", null, t`보너스 상자`), el("b", { class: "plus" }, `+${CHEST_XP}`)) : null))
        : null,
      badges.length
        ? el("section", { class: "panel" }, el("h2", null, t`새 배지`), el("ul", { class: "badge-list" },
          badges.map((b) => el("li", { class: "badge got" }, icon("badge"), el("span", null, tx(`badge.${b.id}.name`, b.name))))))
        : null),
    el("footer", { class: "lesson-foot" }, el("button", { type: "button", class: "btn primary wide", id: "done-next", onclick: next }, t`계속`))));
  root.querySelector("#done-next").focus({ preventScroll: true });
}
