// 복습: 오늘 다시 볼 말해 보기 카드. 열 때 복습 목록이 가리키는 장을 불러와 목록을 정리한다
// (없는 레슨·범위 밖 번호·말해 보기가 아닌 자리는 버리고, 못 불러온 장의 항목은 남김).
import { el, mount, icon, bar, dialog } from "./dom.js";
import { renderSpeak } from "./speak.js";
import { waitScreen } from "./lesson.js";
import { dueToday } from "../lesson/review.js";
import { finishReview } from "../reward/finish.js";
import { reviewChapterIds, pruneQueue } from "../appstate.js";
import { packProgress } from "../save/save.js";
import { t } from "../core/i18n.js";

let renderToken = 0;

export function render(root, app) {
  const pack = app.pack();
  const token = ++renderToken;
  const attempt = async () => {
    waitScreen(root, app, false);
    const queue = app.progress(pack.id).review;
    const ids = reviewChapterIds(pack, queue);
    const results = await Promise.all(ids.map((id) => app.loadChapter(pack, id)));
    if (token !== renderToken || app.screen !== "review") return;
    const lessons = new Map();
    const failed = [];
    results.forEach((r, i) => {
      if (r.ok) for (const l of r.chapter.lessons) lessons.set(l.id, l);
      else failed.push(ids[i]);
    });
    const pruned = pruneQueue(queue, pack, lessons, failed);
    if (pruned.length !== queue.length) {
      const next = structuredClone(app.save);
      packProgress(next, pack.id).review = pruned;
      app.commit(next);
    }
    const cards = dueToday(pruned, app.today())
      .filter((e) => lessons.has(e.lessonId))
      .map((e) => ({ entry: e, lesson: lessons.get(e.lessonId), item: lessons.get(e.lessonId).items[e.index] }));
    if (!cards.length && failed.length) { waitScreen(root, app, true, attempt); return; }
    run(root, app, pack, cards);
  };
  attempt();
}

function run(root, app, pack, cards) {
  const ratings = [];
  const progress = el("div", { class: "lesson-progress" });
  const body = el("main", { class: "lesson-body" });
  const quit = async () => {
    if (ratings.length) {
      const ok = await dialog({
        title: t`복습을 그만둘까요?`,
        body: el("p", null, t`지금까지 평가한 카드도 남지 않아요.`),
        buttons: [{ label: t`계속하기`, value: false, kind: "primary" }, { label: t`그만두기`, value: true }],
      });
      if (!ok) return;
    }
    app.show("home");
  };
  mount(root, el("div", { class: "screen lesson-screen review-screen" },
    el("header", { class: "lesson-top" },
      el("button", { type: "button", class: "icon-btn", id: "quit", "aria-label": t`복습 나가기`, onclick: quit }, icon("close")),
      progress,
      el("span", { class: "lesson-tag" }, t`복습`)),
    body));

  function step() {
    const k = ratings.length;
    progress.replaceChildren(bar(k, cards.length, "lp-bar", t`복습 진행`));
    window.scrollTo(0, 0);
    if (k >= cards.length) return finish();
    const c = cards[k];
    const card = renderSpeak(c.item, pack, (rating) => {
      ratings.push({ lessonId: c.entry.lessonId, index: c.entry.index, rating });
      step();
    }, `${c.lesson.id} ${c.lesson.title}`);
    card.dataset.index = String(c.entry.index);
    mount(body, card);
  }

  function finish() {
    if (!ratings.length) {
      mount(body, el("div", { class: "panel" }, el("p", null, t`오늘 복습할 카드가 없어요.`),
        el("button", { type: "button", class: "btn primary wide", onclick: () => app.show("home") }, t`학습 길로`)));
      return;
    }
    const res = finishReview(app.save, pack.id, ratings, new Date(), app.badgeCtx());
    app.commit(res.save);
    app.sound.play(res.gained.level ? "levelup" : "done");
    app.show("done", { mode: "review", gained: res.gained, count: ratings.length });
  }

  step();
}
