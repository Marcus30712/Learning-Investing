// 한여름의 바구니 화면: 공부해서 번 XP를 지어낸 바구니 4개에 넣고, 달력 하루마다 값이 움직인다.
// 넣은 XP는 돌아오지 않고, 레벨·하루 목표는 그대로다(save.xp는 건드리지 않음).
import { el, mount, icon, dialog, toast } from "../ui/dom.js";
import { statusBar, tabBar } from "../ui/nav.js";
import { t, tx } from "../core/i18n.js";
import { say, basketSituation } from "../guide/guide.js";
import { BASKET_IDS } from "./market.js";
import { available, putIn, move, summary } from "./basket.js";
import { BADGES, checkBadges } from "../reward/badges.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const CHART_DAYS = 90;

const names = () => ({ stock: t`주식 바구니`, bond: t`채권 바구니`, cash: t`현금 바구니`, hot: t`화제 종목` });
const hints = () => ({
  stock: t`오르내림이 크지만 길게 보면 오르는 편이에요`,
  bond: t`천천히, 조금씩 움직여요`,
  cash: t`거의 그대로예요`,
  hot: t`크게 뛰고 크게 떨어져요`,
});

const comma = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** 1,000 아래는 소수 한 자리(작은 움직임도 보이게), 위는 정수 */
const num = (v) => (Math.abs(v) < 1000 ? (Math.round(v * 10) / 10).toFixed(1) : comma(v));
const signed = (v) => (Math.round(v * 10) > 0 ? "+" : Math.round(v * 10) < 0 ? "−" : "") + num(Math.abs(v));
const pct = (r) => `${r > 0.0005 ? "+" : r < -0.0005 ? "−" : ""}${(Math.abs(r) * 100).toFixed(1)}%`;

function chart(history) {
  const pts = history.slice(-CHART_DAYS);
  if (pts.length < 2) return el("p", { class: "muted basket-chart-empty" }, t`하루가 지나면 그래프가 생겨요.`);
  const W = 300, H = 100;
  const vals = pts.map((p) => p[1]);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const span = hi - lo || 1;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("class", "basket-chart");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", t`최근 ${pts.length}일 합계`);
  const line = document.createElementNS(SVG_NS, "polyline");
  line.setAttribute("points", vals.map((v, i) => `${(i / (vals.length - 1)) * (W - 8) + 4},${H - 4 - ((v - lo) / span) * (H - 8)}`).join(" "));
  line.setAttribute("fill", "none");
  line.setAttribute("stroke-width", "2.5");
  line.setAttribute("class", "basket-line");
  svg.append(line);
  return svg;
}

/** 저장을 바꾸고, 새 배지가 있으면 알린다 */
function commitWithBadges(app, next) {
  const got = checkBadges(next, { today: app.today() });
  const s = got.length ? { ...next, badges: [...(next.badges || []), ...got] } : next;
  app.commit(s);
  for (const id of got) {
    const b = BADGES.find((x) => x.id === id);
    const name = tx(`badge.${id}.name`, b ? b.name : id);
    toast(t`새 배지: ${name}`, "good");
  }
}

async function onPut(root, app, id) {
  const left = available(app.save);
  if (left < 10) { toast(t`레슨을 끝내면 넣을 XP가 생겨요.`); return; }
  const nm = names()[id];
  const opts = [10, 50, 100].filter((n) => n <= left).map((n) => ({ label: `${n} XP`, value: n }));
  const v = await dialog({
    title: t`${nm}에 넣기`,
    body: el("p", null, t`넣을 수 있는 XP: ${comma(left)}. 넣은 XP는 돌아오지 않지만 레벨은 그대로예요.`),
    buttons: [...opts, { label: t`전부`, value: "all" }, { label: t`그만두기`, value: null }].map((b, i) => ({ ...b, kind: i === 0 ? "primary" : "ghost" })),
    cls: "basket-sheet",
  });
  if (v === null || v === undefined) return;
  const r = putIn(app.save, id, v, app.today());
  if (!r.ok) { toast(t`넣지 못했어요.`, "bad"); return; }
  commitWithBadges(app, r.save);
  render(root, app);
}

async function onMove(root, app, from) {
  const have = app.save.basket.holdings[from] || 0;
  if (!(have > 0)) { toast(t`옮길 것이 없어요.`); return; }
  const to = await dialog({
    title: t`어디로 옮길까요?`,
    body: el("p", null, t`옮길 때마다 1%를 수수료로 떼요(최소 1). 자주 옮기면 그만큼 줄어요.`),
    buttons: [...BASKET_IDS.filter((x) => x !== from).map((x) => ({ label: names()[x], value: x })), { label: t`그만두기`, value: null }]
      .map((b, i) => ({ ...b, kind: i === 0 ? "primary" : "ghost" })),
    cls: "basket-sheet",
  });
  if (!to) return;
  const amt = await dialog({
    title: t`얼마나 옮길까요?`,
    buttons: [{ label: t`절반`, value: have / 2, kind: "primary" }, { label: t`전부`, value: "all" }, { label: t`그만두기`, value: null }],
    cls: "basket-sheet",
  });
  if (amt === null || amt === undefined) return;
  const r = move(app.save, from, to, amt, app.today());
  if (!r.ok) { toast(t`옮기지 못했어요.`, "bad"); return; }
  commitWithBadges(app, r.save);
  render(root, app);
}

function intro(root, app) {
  return el("section", { class: "panel basket-intro" },
    el("h2", null, t`한여름의 바구니`),
    el("ul", null,
      el("li", null, t`지어낸 시장이에요. 실제 시세나 실제 상품이 아니에요.`),
      el("li", null, t`레슨으로 번 XP를 넣어요. 넣은 XP는 돌아오지 않지만 레벨은 그대로예요.`),
      el("li", null, t`하루가 지날 때마다 바구니 값이 움직여요.`)),
    el("button", { type: "button", class: "btn primary", onclick: () => {
      app.commit({ ...app.save, settings: { ...app.save.settings, seenBasketIntro: true } });
      render(root, app);
    } }, t`알겠어요`));
}

export function render(root, app) {
  const today = app.today();
  // 시간이 지나 얻은 「들고 가기」 배지는 화면을 열 때 알린다
  if (checkBadges(app.save, { today }).length) commitWithBadges(app, app.save);
  const b = app.save.basket;
  const sum = summary(b, today);
  const nm = names(), hn = hints();
  const rows = BASKET_IDS.map((id) => el("li", { class: "basket-row", data: { basket: id } },
    el("div", { class: "basket-name" }, el("b", null, nm[id]), el("small", { class: "muted" }, hn[id])),
    el("b", { class: "basket-value" }, num(b.holdings[id] || 0)),
    el("div", { class: "basket-actions" },
      el("button", { type: "button", class: "btn ghost basket-put", onclick: () => onPut(root, app, id) }, t`넣기`),
      el("button", { type: "button", class: "btn ghost basket-move", disabled: !((b.holdings[id] || 0) > 0), onclick: () => onMove(root, app, id) }, t`옮기기`))));
  mount(root, el("div", { class: "screen with-tabs basket-screen" },
    statusBar(app.save, today),
    el("main", null,
      el("h1", { class: "screen-title" }, t`바구니`),
      app.save.settings.seenBasketIntro ? null : intro(root, app),
      say(basketSituation(sum)),
      el("section", { class: "panel basket-sum" },
        el("p", { class: "basket-total-line" }, icon("basket"), el("b", { id: "basket-total" }, num(sum.total)), el("small", null, " XP")),
        el("dl", { class: "basket-facts" },
          el("dt", null, t`어제보다`), el("dd", null, signed(sum.yesterday)),
          el("dt", null, t`넣은 XP`), el("dd", null, comma(sum.putIn)),
          el("dt", null, t`수익률`), el("dd", null, pct(sum.rate)),
          el("dt", null, t`낸 수수료`), el("dd", null, num(b.fees)),
          el("dt", null, t`더 넣을 수 있는 XP`), el("dd", null, comma(available(app.save)))),
        chart(b.history)),
      el("ul", { class: "basket-list" }, rows),
      el("p", { class: "muted basket-note" }, t`지어낸 흐름이에요. 실제 시세가 아니에요. 투자 권유가 아니에요.`)),
    tabBar("basket", (id) => app.show(id), app.cfg.features)));
}
