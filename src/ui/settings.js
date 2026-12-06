// 설정: 언어(한/영), 화면(시스템·밝게·어둡게), 소리, 하루 목표, 회사 바꾸기, 저장 내보내기/가져오기, 새 업데이트 받기, 판 번호
import { DISCLAIMER } from "../guide/intro.js";
import { el, mount, dialog, toast, langPick, segment } from "./dom.js";
import { tabBar } from "./nav.js";
import { getTheme, setTheme } from "./theme.js";
import { t, lang } from "../core/i18n.js";
import { themeKey } from "../config.js";
import { DAILY_GOALS } from "../core/rules.js";
import { setDailyGoal } from "../appstate.js";
import { checkImport, importCompare, notSaveText } from "../save/importsave.js";
import { appMark } from "./appmark.js";
import { checkForUpdate } from "../core/update.js";

const VERSION = () => (typeof window.APP_VERSION === "string" && window.APP_VERSION) || t`개발판`;

function row(title, control, note = null) {
  return el("section", { class: "panel set-row" }, el("h2", null, title), control, note ? el("p", { class: "muted" }, note) : null);
}

function exportSave(app) {
  const text = JSON.stringify(app.save, null, 1);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = el("a", { href: url, download: `${app.cfg.id}-save-${app.today()}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(t`저장을 파일로 내보냈어요.`);
}

async function importSave(app, file) {
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { toast(notSaveText(), "bad"); return; }
  const res = checkImport(raw);
  if (!res.ok) { toast(notSaveText(), "bad"); return; }
  const cmp = importCompare(app.save, res.save);
  const ok = await dialog({
    title: t`저장 가져오기`,
    body: [el("p", null, cmp.summary), cmp.warn ? el("p", { class: "warn" }, cmp.warn) : null,
      el("p", { class: "muted" }, t`지금 기록은 가져온 기록으로 바뀌어요.`)],
    buttons: [{ label: t`그만두기`, value: false }, { label: t`가져오기`, value: true, kind: "primary" }],
  });
  if (!ok) return;
  app.replaceSave(res.save);
  toast(t`저장을 가져왔어요.`);
}

async function runUpdateCheck(btn) {
  btn.disabled = true;
  try {
    const r = await checkForUpdate();
    if (r === "found") toast(t`새 판을 받고 있어요. 곧 다시 열려요.`);
    else if (r === "none") toast(t`이미 최신이에요 (판 ${VERSION()}).`);
    else if (r === "offline") toast(t`인터넷에 연결한 뒤 다시 눌러 주세요.`, "bad");
    else if (r === "unsupported") toast(t`여기서는 업데이트를 확인할 수 없어요.`, "bad");
    else toast(t`업데이트를 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.`, "bad");
  } finally {
    btn.disabled = false;
  }
}

export function render(root, app) {
  const s = app.save.settings;
  const rerender = () => render(root, app);
  const pending = app.save.goal_pending;
  const fileInput = el("input", {
    type: "file", accept: "application/json,.json", class: "sr", id: "import-file", tabindex: "-1",
    onchange: async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) await importSave(app, f); },
  });
  const pack = app.pack();
  mount(root, el("div", { class: "screen settings-screen with-tabs" },
    el("header", { class: "top" },
      appMark(app.cfg),
      el("span", { class: "app-name" }, app.cfg.name)),
    el("main", null,
      el("h1", null, t`설정`),
      row(t`언어`, langPick(lang(), (l) => app.setLanguage(l)), t`화면 문구만 바뀌어요. 레슨 내용은 그대로예요.`),
      row(t`화면`, segment(t`화면`, [["system", t`시스템`], ["light", t`밝게`], ["dark", t`어둡게`]], getTheme(themeKey(app.cfg)),
        (v) => { setTheme(themeKey(app.cfg), v); rerender(); })),
      row(t`소리`, segment(t`소리`, [[true, t`켜기`], [false, t`끄기`]], s.sound !== false,
        (v) => { app.commit({ ...app.save, settings: { ...app.save.settings, sound: v } }); rerender(); })),
      row(t`하루 목표`, segment(t`하루 목표`, DAILY_GOALS.map((g) => [g, `${g} XP`]), pending ? pending.value : s.dailyGoal,
        (v) => { app.commit(setDailyGoal(app.save, v, app.today())); rerender(); }),
      pending ? t`새 목표 ${pending.value} XP는 내일부터 적용돼요.` : null),
      app.index.length > 1 && pack
        ? row(t`회사`, el("button", { type: "button", class: "btn ghost wide", onclick: () => app.show("chooser") }, t`회사 바꾸기 (지금: ${pack.name})`))
        : null,
      row(t`저장`, el("div", { class: "btn-row" },
        el("button", { type: "button", class: "btn ghost", id: "export", onclick: () => exportSave(app) }, t`저장 내보내기`),
        el("button", { type: "button", class: "btn ghost", id: "import", onclick: () => fileInput.click() }, t`저장 가져오기`),
        fileInput), t`기록은 이 브라우저에만 있어요. 가끔 내보내 두면 다른 기기로 옮기거나 되살릴 수 있어요.`),
      app.cfg.features.update
        ? row(t`업데이트`, el("button", { type: "button", class: "btn ghost wide", id: "update-check", onclick: (e) => runUpdateCheck(e.currentTarget) }, t`새 업데이트 받기`),
          t`새 판이 있으면 받아서 한 번 다시 열려요. 기록은 그대로예요.`)
        : null,
      app.cfg.features.intro ? el("section", { class: "panel about" }, el("p", { class: "disclaimer" }, DISCLAIMER)) : null,
      el("p", { class: "muted center version" }, t`판 ${VERSION()}`, pack && pack.version ? ` · ${t`자료 ${pack.version}`}` : "")),
    tabBar("settings", (id) => app.show(id), app.cfg.features)));
}
