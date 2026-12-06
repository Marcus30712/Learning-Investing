// 위 상태 줄(연속 기록·XP·레벨·하루 목표)과 아래 탭 줄(학습·설정)
import { el, icon, bar } from "./dom.js";
import { t, tx } from "../core/i18n.js";
import { levelProgress, levelTitle } from "../core/levels.js";
import { goalFor } from "../core/rules.js";

export function levelName(level) {
  const lt = levelTitle(level);
  return tx(lt.key, lt.ko);
}

export function statusBar(save, today) {
  const goal = goalFor(save, today);
  const todayXp = save.streak.todayDate === today ? Math.max(0, save.streak.todayXp || 0) : 0;
  const met = todayXp >= goal;
  const p = levelProgress(save.xp);
  const top = p.need === 0;
  return el("header", { class: "status" },
    el("div", { class: "stats-row" },
      el("span", { class: `stat flame${save.streak.days > 0 ? " lit" : ""}`, title: t`연속 기록` },
        icon("flame"), el("b", null, String(save.streak.days)), el("small", null, t`일 연속`)),
      el("span", { class: "stat xp" }, icon("star"), el("b", null, String(Math.max(0, save.xp))), el("small", null, "XP")),
      el("span", { class: "stat lv" }, el("b", null, `Lv ${p.level}`), el("small", { class: "lv-name" }, levelName(p.level)))),
    el("div", { class: `goal${met ? " met" : ""}` },
      el("span", { class: "goal-label" }, met ? t`오늘 목표 달성` : t`오늘 목표`, " ", el("b", null, `${Math.min(todayXp, 999)}/${goal} XP`)),
      bar(todayXp, goal, "goal-bar", t`오늘 목표 XP`),
      el("span", { class: "sr" }, top ? t`가장 높은 레벨이에요` : t`다음 레벨까지 ${p.need - p.into} XP`)));
}

/** 아래 탭 목록. 실험실이 켜져 있으면 가운데에 */
export function tabList(features) {
  const f = features || {};
  return ["home", f.labs === true ? "labs" : null, f.basket === true ? "basket" : null, f.glossary === true ? "glossary" : null, "settings"].filter(Boolean);
}

/** 맨 위로 부드럽게(움직임 줄이기를 켠 사람은 바로) */
export function scrollTop(win = window) {
  const reduce = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  win.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}

/** 아래 탭 줄. 보고 있는 탭을 다시 누르면 onReselect(기본: 맨 위로) */
export function tabBar(active, go, features, onReselect = () => scrollTop()) {
  const all = { home: [t`학습`, "book"], labs: [t`실험실`, "flask"], basket: [t`바구니`, "basket"], glossary: [t`사전`, "dict"], settings: [t`설정`, "gear"] };
  const tabs = tabList(features).map((id) => [id, ...all[id]]);
  return el("nav", { class: "tabbar", "aria-label": t`화면 이동` }, tabs.map(([id, label, ic]) => el("button", {
    type: "button", class: `tab${id === active ? " on" : ""}`, data: { go: id }, "aria-current": id === active ? "page" : null,
    onclick: () => { if (id !== active) go(id); else onReselect(); },
  }, icon(ic), el("span", null, label))));
}
