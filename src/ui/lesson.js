// 레슨 화면: 설명 카드(출처 줄) → 문제(종류별) → 해설·「근거 보기」 → 틀린 문제 다시 → 말해 보기 → 끝.
// 진행 순서는 lesson/lessonflow.js 상태 기계가 정하고, 이 파일은 그리기만 한다.
import { say } from "../guide/guide.js";
import { el, mount, icon, bar, dialog } from "./dom.js";
import { renderItem, answerNode } from "./items.js";
import { renderSpeak } from "./speak.js";
import { srcLine, sourceButton } from "./sourceview.js";
import { asOfLine } from "../core/asof.js";

/** 기준일 작은 줄(없으면 null) */
function asOfNode(v) {
  const s = asOfLine(v);
  return s ? el("p", { class: "asof-line" }, s) : null;
}
import { current, nextCard, answer, rateSpeak, summary } from "../lesson/lessonflow.js";
import { newSession, touchResult, finishInfo } from "../lesson/session.js";
import { judge } from "../lesson/judge.js";
import { newSeed } from "../core/shuffle.js";
import { finishLesson } from "../reward/finish.js";
import { lessonChapter } from "../appstate.js";
import { t } from "../core/i18n.js";

// 결과가 뜬 뒤 「계속」을 막아 두는 시간(두 번 누름 막기)
const NEXT_GUARD_MS = 350;

/** 불러오는 중 / 불러오지 못함 화면 */
export function waitScreen(root, app, error, retry) {
  mount(root, el("div", { class: "screen wait-screen", "aria-busy": error ? "false" : "true" },
    el("main", { role: "status", "aria-live": "polite" },
      error
        ? [el("h1", null, t`불러오지 못했어요`), el("p", { class: "muted" }, t`인터넷 연결을 확인하고 다시 시도해 주세요. 지금까지의 진도는 그대로예요.`),
          el("div", { class: "btn-row" },
            el("button", { type: "button", class: "btn ghost", onclick: () => app.show("home") }, t`학습 길로`),
            el("button", { type: "button", class: "btn primary", id: "retry", onclick: retry }, t`다시 시도`))]
        : el("p", { class: "muted center" }, t`레슨을 펼치는 중…`))));
}

let renderToken = 0;

export function render(root, app, params = {}) {
  const pack = app.pack();
  const ch = lessonChapter(pack, params.lessonId);
  const token = ++renderToken;
  const attempt = async () => {
    waitScreen(root, app, false);
    const r = ch ? await app.loadChapter(pack, ch.id) : { ok: false };
    if (token !== renderToken || app.screen !== "lesson") return; // 그사이 다른 화면으로 갔음
    const lesson = r.ok ? r.chapter.lessons.find((l) => l.id === params.lessonId) : null;
    if (!lesson) { waitScreen(root, app, true, attempt); return; }
    run(root, app, pack, lesson);
  };
  attempt();
}

function run(root, app, pack, lesson) {
  const S = newSession(lesson);
  const seed = newSeed();
  const progress = el("div", { class: "lesson-progress" });
  const body = el("main", { class: "lesson-body" });
  const foot = el("footer", { class: "lesson-foot" });
  const result = el("section", { class: "result", role: "status", "aria-live": "polite", hidden: true });
  const quit = async () => {
    const ok = await dialog({
      title: t`레슨을 그만둘까요?`,
      body: el("p", null, t`지금 레슨의 진행은 남지 않아요.`),
      buttons: [{ label: t`계속하기`, value: false, kind: "primary" }, { label: t`그만두기`, value: true }],
    });
    if (ok) app.show("home");
  };
  mount(root, el("div", { class: "screen lesson-screen" },
    el("header", { class: "lesson-top" },
      el("button", { type: "button", class: "icon-btn", id: "quit", "aria-label": t`레슨 나가기`, onclick: quit }, icon("close")),
      progress,
      el("span", { class: "lesson-tag" }, lesson.id)),
    body, foot, result));

  const footButton = (label, kind, onclick, id = "next", disabled = false) => {
    const b = el("button", { type: "button", class: `btn ${kind} wide`, id, onclick, disabled });
    b.append(label);
    foot.replaceChildren(b);
    return b;
  };

  function step() {
    progress.replaceChildren(bar(Math.round(summary(S.flow).progress * 100), 100, "lp-bar", t`레슨 진행`));
    result.hidden = true;
    result.replaceChildren();
    const cur = current(S.flow, lesson);
    window.scrollTo(0, 0);
    if (cur.phase === "done") return finish();
    if (cur.phase === "cards") return showCard(cur);
    if (cur.phase === "speak") return showSpeak(cur);
    return showItem(cur);
  }

  function showCard(cur) {
    const first = cur.index === 0;
    mount(body, el("article", { class: "card-view" },
      first ? say("lessonStart", "small") : null,
      first && lesson.goal ? el("p", { class: "goal-line" }, icon("book"), el("span", null, t`목표: ${lesson.goal}`)) : null,
      el("h1", { class: "lesson-title" }, lesson.title),
      el("p", { class: "card-count" }, t`설명 ${cur.index + 1}/${lesson.cards.length}`),
      el("div", { class: "say" }, el("p", null, cur.card.say)),
      asOfNode(cur.card.asOf),
      srcLine(pack, cur.card.src)));
    footButton(t`다음`, "primary", () => { S.flow = nextCard(S.flow); step(); });
  }

  function showItem(cur) {
    const it = cur.item;
    let check = null;
    let ready = false;
    const view = renderItem(it, seed + cur.index, (r) => { ready = r; if (check) check.disabled = !r; });
    const q = it.type === "best" ? (it.q || t`고객에게 가장 좋은 안내는 무엇일까요?`) : it.q;
    mount(body, el("article", { class: "item-view", data: { index: cur.index, type: it.type } },
      cur.retry ? el("p", { class: "tag retry" }, icon("review"), t`다시 한 번`) : null,
      el("h1", { class: "q" }, q),
      view.node));
    check = footButton(t`확인`, "primary", () => {
      const ok = judge(it, view.response());
      view.lock();
      const { combo } = touchResult(S, cur, ok, false);
      app.sound.play(ok ? (combo ? "combo" : "correct") : "wrong");
      showResult(cur, ok);
    }, "check", !ready);
  }

  function showResult(cur, ok) {
    const it = cur.item;
    foot.replaceChildren();
    result.replaceChildren(
      el("div", { class: `result-in ${ok ? "ok" : "bad"}` },
        el("p", { class: "result-head" }, icon(ok ? "check" : "cross"), el("b", null, ok ? t`정답이에요!` : t`아쉬워요`)),
        say(ok ? "correct" : "wrong", "small"),
        ok ? null : answerNode(it),
        it.explain ? el("p", { class: "result-explain" }, it.explain) : null,
        asOfNode(it.asOf),
        el("div", { class: "result-actions" },
          sourceButton(pack, it.src),
          el("button", { type: "button", class: `btn ${ok ? "primary" : "coral"}`, id: "next", disabled: true, onclick: () => { S.flow = answer(S.flow, ok); step(); } }, t`계속`))));
    result.hidden = false;
    // 「확인」을 빠르게 두 번 누르면 두 번째 누름이 같은 자리에 뜬 「계속」에 닿아 결과를 못 보고 넘어간다.
    // 결과가 뜬 뒤 잠깐은 「계속」을 막아 둔다
    const nextBtn = result.querySelector("#next");
    setTimeout(() => {
      if (!nextBtn.isConnected) return;
      nextBtn.disabled = false;
      nextBtn.focus({ preventScroll: true });
    }, NEXT_GUARD_MS);
  }

  function showSpeak(cur) {
    foot.replaceChildren();
    const card = renderSpeak(cur.item, pack, (rating) => {
      S.flow = rateSpeak(S.flow, rating);
      step();
    });
    card.dataset.index = String(cur.index);
    mount(body, card);
  }

  function finish() {
    const info = finishInfo(S, lesson);
    const prev = app.save;
    const sum = summary(S.flow);
    const mainCount = lesson.items.filter((i) => i.type !== "speak").length;
    const res = finishLesson(prev, pack.id, { ...info, updated: lesson.updated || null }, new Date(), app.badgeCtx());
    app.commit(res.save);
    app.sound.play(res.gained.level ? "levelup" : "done");
    app.show("done", {
      mode: "lesson", lesson, gained: res.gained, perfect: sum.perfect,
      accuracy: mainCount ? sum.firstTryCount / mainCount : 1,
      firstLessonEver: (prev.stats.lessons || 0) === 0,
    });
  }

  step();
}
