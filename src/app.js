// 앱 시작과 화면 전환. 저장·회사 목록·장 파일 불러오기를 한곳에서 맡고, 화면 파일에 app 객체를 넘긴다.
import { loadConfig, saveKey, themeKey } from "./config.js";
import { localDate } from "./core/today.js";
import { t, setLang, usePack, deviceLang, lang } from "./core/i18n.js";
import { createSound } from "./core/sound.js";
import { loadEx, store, newPackProgress, pickPack } from "./save/save.js";
import { createPersist } from "./save/persist.js";
import { packIndex, loadChapter } from "./pack/packs.js";
import { visiblePacks, badgeCtx, chapterUrl, buildDevIndex, startDay } from "./appstate.js";
import { applyTheme, watchSystem } from "./ui/theme.js";
import { el, mount, toast } from "./ui/dom.js";
import * as chooser from "./ui/chooser.js";
import * as home from "./ui/home.js";
import * as lesson from "./ui/lesson.js";
import * as review from "./ui/review.js";
import * as done from "./ui/done.js";
import * as settings from "./ui/settings.js";
import * as labs from "./labs/labs.js";
import * as glossary from "./glossary/glossary.js";
import * as basket from "./basket/screen.js";
import { setGuide } from "./guide/guide.js";
import { maybeShowIntro } from "./guide/intro.js";
import guideLines from "./guide/lines.json" with { type: "json" };
import { setSourceView } from "./ui/sourceview.js";

const SCREENS = { chooser, home, lesson, review, done, settings, labs, glossary, basket };
const root = document.getElementById("app");

async function fetchJson(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// 영어 화면 문구: 배포판은 build가 넣은 window.APP_I18N_EN, 개발판은 파일
async function loadEnglish() {
  if (window.APP_I18N_EN && typeof window.APP_I18N_EN === "object") return window.APP_I18N_EN;
  try { return await fetchJson("i18n/en.json"); } catch { return null; }
}

// 회사 목록: 배포판은 window.APP_PACK_INDEX, 개발판은 서버의 packs/ 폴더에서 같은 함수(makePackIndex)로 만든다
async function loadIndex() {
  if (Array.isArray(window.APP_PACK_INDEX)) return packIndex(window.APP_PACK_INDEX);
  return buildDevIndex(fetchJson);
}

function createApp(cfg, index, loaded) {
  const storage = (() => { try { return window.localStorage; } catch { return null; } })();
  const persist = createPersist();
  const chapters = new Map(); // "회사:장" → Promise<loadChapter 결과>
  const app = {
    cfg,
    index,
    save: loaded.save,
    screen: null,
    today: () => localDate(new Date()),
    sound: createSound(() => app.save.settings.sound !== false),
    /** 지금 회사(없으면 null) */
    pack() {
      const id = pickPack(app.save, index.map((p) => p.id));
      return index.find((p) => p.id === id) || null;
    },
    /** 지금 회사의 진도(읽기용, 없으면 빈 진도) */
    progress(packId = app.pack() && app.pack().id) {
      const p = app.save.packs && Object.hasOwn(app.save.packs, packId) ? app.save.packs[packId] : null;
      return p || newPackProgress();
    },
    commit(next) {
      app.save = next;
      if (storage) {
        if (!store(storage, next, saveKey(cfg))) toast(t`저장하지 못했어요. 저장 공간을 확인해 주세요.`, "bad");
      }
      persist();
    },
    badgeCtx() { return badgeCtx(index, app.pack() && app.pack().id); },
    /** 장 하나(한 번 받은 것은 다시 쓰고, 실패한 것은 다음에 다시 받는다) */
    loadChapter(pack, chapterId) {
      const key = `${pack.id}:${chapterId}`;
      if (!chapters.has(key)) {
        const p = loadChapter((file) => fetchJson(chapterUrl(pack.id, file, window.APP_CHAPTER_FILES)), pack, chapterId, { explain: cfg.features.explain });
        chapters.set(key, p);
        p.then((r) => { if (!r.ok) chapters.delete(key); });
      }
      return chapters.get(key);
    },
    setLanguage(l) {
      if (!setLang(l)) return;
      app.commit({ ...app.save, settings: { ...app.save.settings, lang: l, langChosen: true } });
      document.documentElement.lang = l;
      app.show(app.screen || "home");
    },
    replaceSave(next) {
      // 가져온 저장도 앱을 열 때처럼 오늘 날짜로 정리한다(옛 날짜의 퀘스트·연속 기록이 남지 않게)
      app.commit(startDay(next, app.today()));
      setLang(next.settings.lang);
      document.documentElement.lang = lang();
      app.show(app.pack() ? "home" : "chooser");
    },
    show(name, params = {}) {
      let screen = SCREENS[name] ? name : "home";
      if (screen === "labs" && !cfg.features.labs) screen = "home";
      if (screen === "glossary" && !cfg.features.glossary) screen = "home";
      if (screen === "basket" && !cfg.features.basket) screen = "home";
      if ((screen === "home" || screen === "lesson" || screen === "review") && !app.pack()) screen = "chooser";
      app.screen = screen;
      document.title = cfg.name;
      SCREENS[screen].render(root, app, params);
      window.scrollTo(0, 0);
    },
  };
  return app;
}

function emptyScreen(cfg) {
  mount(root, el("div", { class: "screen empty-screen" }, el("main", null,
    el("h1", null, cfg.name),
    el("p", null, t`아직 회사 자료가 없어요.`),
    el("p", { class: "muted" }, t`data/packs 폴더에 회사 자료를 넣은 뒤 다시 열어 주세요.`))));
}

async function boot() {
  const cfg = loadConfig(window.APP_CONFIG);
  setSourceView(cfg.features.sourceView);
  setGuide(cfg.features.guide, guideLines);
  document.documentElement.style.setProperty("--accent", cfg.color);
  applyTheme(themeKey(cfg));
  watchSystem(themeKey(cfg));

  let storage = null;
  try { storage = window.localStorage; } catch { storage = null; }
  const loaded = loadEx(storage || { getItem: () => null, setItem() {} }, saveKey(cfg));

  const en = await loadEnglish();
  if (en) usePack("en", en);
  // 처음 여는 사람: 설정 언어가 영어면 영어, 아니면 휴대폰 언어. 쓰던 사람: 고른 언어(고른 적 없으면 휴대폰 언어)
  setLang(loaded.fresh && cfg.lang === "en" ? "en" : deviceLang(loaded.save.settings, navigator.languages));
  loaded.save.settings.lang = lang();
  document.documentElement.lang = lang();

  const index = visiblePacks(await loadIndex(), cfg.keepExample);
  const app = createApp(cfg, index, loaded);
  window.__app = app; // 개발·시험에서 상태를 볼 수 있게

  const today = app.today();
  app.commit(startDay(app.save, today));
  if (loaded.broken) toast(t`저장이 망가져서 새로 시작했어요. 옛 저장은 따로 보관했어요.`, "bad", 8000);

  // 앱을 켜 둔 채 날이 바뀌면 연속 기록·퀘스트를 새 날로
  let day = today;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || app.today() === day) return;
    day = app.today();
    app.commit(startDay(app.save, day));
    if (app.screen === "home") app.show("home");
  });

  root.setAttribute("aria-busy", "false");
  if (!index.length) { emptyScreen(cfg); return; }
  app.show(app.pack() ? "home" : "chooser");
  maybeShowIntro(app, () => app.commit({ ...app.save, settings: { ...app.save.settings, seenIntro: true } }));
}

boot().catch((e) => {
  console.error(e);
  root.setAttribute("aria-busy", "false");
  mount(root, el("p", { class: "fatal" }, t`앱을 여는 중에 문제가 생겼어요. 새로고침해 주세요.`));
});
