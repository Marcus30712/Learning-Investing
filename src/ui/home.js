// 홈(학습 길): 상태 줄, 지금 할 레슨, 오늘 복습, 오늘의 퀘스트, 장·레슨 목록(잠금·새 내용 점), 배지
import { say, homeSituation } from "../guide/guide.js";
import { el, mount, icon, bar, dialog, toast, langSelect } from "./dom.js";
import { statusBar, tabBar } from "./nav.js";
import { curriculum, nextLesson } from "../pack/curriculum.js";
import { dueToday } from "../lesson/review.js";
import { QUESTS, CHEST_XP } from "../reward/quests.js";
import { visibleBadges } from "../reward/badges.js";
import { t, tx, lang } from "../core/i18n.js";
import { appMark } from "./appmark.js";

function header(app, pack) {
  const many = app.index.length > 1;
  const name = [el("b", null, pack.name), pack.example ? el("span", { class: "tag example" }, t`예시`) : null];
  return el("header", { class: "top" },
    appMark(app.cfg),
    many
      ? el("button", { type: "button", class: "pack-chip", id: "pack-chip", "aria-label": t`회사 바꾸기: ${pack.name}`, onclick: () => app.show("chooser") },
        name, icon("swap"))
      : el("span", { class: "pack-chip static", id: "pack-chip" }, name),
    app.cfg.features.homeLang ? el("div", { class: "top-end" }, langSelect(lang(), (l) => app.setLanguage(l), "home-lang")) : null);
}

function nowPanel(app, pack, curId) {
  const prog = app.progress(pack.id);
  const head = el("h2", null, t`지금 할 레슨`);
  if (!curId) {
    const all = pack.chapters.every((c) => c.lessons.every((l) => prog.completed_lessons.includes(l.id)));
    return el("section", { class: "panel now-panel" }, head,
      el("p", null, all ? t`모든 레슨을 끝냈어요. 복습하거나 레슨을 다시 풀어 봐요.` : t`열린 레슨이 없어요.`));
  }
  const ch = pack.chapters.find((c) => c.lessons.some((l) => l.id === curId));
  const l = ch.lessons.find((x) => x.id === curId);
  return el("section", { class: "panel now-panel" }, head,
    el("p", { class: "now-ch" }, t`${ch.id}장 · ${ch.title}`),
    el("p", { class: "now-title" }, el("b", null, l.id), " ", l.title),
    l.goal ? el("p", { class: "muted" }, l.goal) : null,
    el("button", { type: "button", class: "btn primary wide", id: "now-start", onclick: () => app.show("lesson", { lessonId: curId }) },
      icon("play"), prog.completed_lessons.length ? t`이어서 하기` : t`첫 레슨 시작`));
}

function reviewPanel(app, pack) {
  const queue = app.progress(pack.id).review;
  if (!queue.length) return null;
  const n = dueToday(queue, app.today()).length;
  return el("section", { class: "panel review-panel" },
    el("div", null,
      el("h2", null, n ? t`오늘 복습 ${n}장` : t`오늘은 복습할 카드가 없어요`),
      el("p", { class: "muted" }, n ? t`어제 다 말하지 못한 말해 보기 카드예요` : t`복습 대기 ${queue.length}장 · 날짜가 되면 여기에 떠요`)),
    n ? el("button", { type: "button", class: "btn sun", id: "review-start", onclick: () => app.show("review") }, icon("review"), t`복습하기`) : null);
}

function questPanel(app) {
  const q = app.save.quests;
  const rows = (q.ids || []).map((id) => {
    const def = QUESTS.find((x) => x.id === id);
    if (!def) return null;
    const p = Math.min(def.goal, Math.max(0, (q.progress || {})[id] || 0));
    const done = (q.done || []).includes(id);
    const name = tx(`quest.${id}.name`, def.name);
    return el("li", { class: `quest${done ? " done" : ""}` },
      el("span", { class: "q-ic" }, icon(done ? "check" : "star")),
      el("div", { class: "q-main" }, el("span", { class: "q-name" }, name), bar(p, def.goal, "q-bar", name)),
      el("span", { class: "q-num" }, `${p}/${def.goal}`),
      el("span", { class: "q-reward" }, `+${def.reward}`));
  });
  return el("section", { class: "panel quests" },
    el("h2", null, t`오늘의 퀘스트`),
    el("ul", { class: "quest-list" }, rows),
    el("p", { class: `chest${q.chest ? " open" : ""}` }, icon("chest"),
      el("span", null, q.chest ? t`보너스 상자를 열었어요 (+${CHEST_XP} XP)` : t`3개를 모두 끝내면 보너스 +${CHEST_XP} XP`)));
}

function lessonRow(app, l, chapterLocked) {
  const stateText = { done: t`완료`, current: t`지금`, open: t`열림`, locked: t`잠김` }[l.status];
  const glyph = l.status === "locked" ? icon("lock") : l.status === "done" ? icon("check") : icon("play");
  return el("li", null, el("button", {
    type: "button", class: `lesson-row ${l.status}`, data: { lesson: l.id, status: l.status },
    "aria-label": `${l.id} ${l.title}, ${stateText}${l.isNew ? `, ${t`새 내용 있음`}` : ""}`,
    onclick: async () => {
      if (l.status === "locked") {
        toast(chapterLocked ? t`1장을 끝내면 열려요.` : t`앞 레슨을 끝내면 열려요.`);
        return;
      }
      if (l.status === "done") {
        const ok = await dialog({
          title: t`${l.id} ${l.title} 다시 하기`,
          body: el("p", null, t`끝낸 레슨도 다시 풀 수 있어요. 다시 하기는 XP를 조금 받아요.`),
          buttons: [{ label: t`그만두기`, value: false }, { label: t`다시 풀기`, value: true, kind: "primary" }],
        });
        if (!ok) return;
      }
      app.show("lesson", { lessonId: l.id });
    },
  },
  el("span", { class: "row-ic" }, glyph),
  el("span", { class: "row-main" }, el("span", { class: "row-id" }, l.id), el("span", { class: "row-title" }, l.title)),
  l.isNew ? el("span", { class: "new-dot" }, t`새 내용`) : null,
  l.status === "current" ? el("span", { class: "tag now" }, t`지금`) : null));
}

function chapterList(app, pack, curId) {
  const prog = app.progress(pack.id);
  const chapters = curriculum({ chapters: pack.chapters, completed: prog.completed_lessons, currentId: curId, seenUpdates: prog.seen_updates });
  return chapters.map((c, ci) => {
    const allLocked = c.lessons.length > 0 && c.lessons.every((l) => l.status === "locked");
    return el("section", { class: "panel chapter", data: { chapter: c.id } },
      el("h2", { class: "chapter-title" },
        el("span", { class: "ch-no" }, t`${c.id}장`), el("span", { class: "ch-name" }, c.title),
        el("span", { class: "ch-count" }, `${c.done}/${c.total}`)),
      c.lessons.length
        ? el("ol", { class: "lesson-list" }, c.lessons.map((l) => lessonRow(app, l, ci > 0 && allLocked)))
        : el("p", { class: "muted ch-error" }, t`이 장을 불러오지 못했어요.`));
  });
}

function badgePanel(app) {
  const shown = visibleBadges(app.cfg.features);
  const have = new Set(app.save.badges.filter((id) => shown.some((b) => b.id === id)));
  return el("section", { class: "panel badges" },
    el("h2", null, t`배지 ${have.size}/${shown.length}`),
    el("ul", { class: "badge-list" }, shown.map((b) => el("li", { class: `badge${have.has(b.id) ? " got" : ""}`, title: tx(`badge.${b.id}.desc`, b.desc) },
      icon("badge"), el("span", null, tx(`badge.${b.id}.name`, b.name)),
      el("span", { class: "sr" }, have.has(b.id) ? t`받음` : t`아직`)))));
}

export function render(root, app) {
  const pack = app.pack();
  const prog = app.progress(pack.id);
  const curId = nextLesson(pack.chapters, prog.completed_lessons);
  mount(root, el("div", { class: "screen home-screen with-tabs" },
    header(app, pack),
    statusBar(app.save, app.today()),
    el("main", null,
      el("h1", { class: "sr" }, t`학습 길`),
      say(homeSituation(app.save, new Date().getHours())),
      nowPanel(app, pack, curId),
      reviewPanel(app, pack),
      questPanel(app),
      chapterList(app, pack, curId),
      badgePanel(app)),
    tabBar("home", (id) => app.show(id), app.cfg.features)));
}
