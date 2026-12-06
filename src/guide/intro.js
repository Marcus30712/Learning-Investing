// 처음 안내: 공부용 앱이고 투자 권유가 아니라는 문구. 처음 한 번 창으로, 설정에는 늘.
import { el, dialog } from "../ui/dom.js";
import { say } from "./guide.js";

export const DISCLAIMER = "이 앱은 공부용이에요. 투자 권유가 아니고, 투자 결과의 책임은 본인에게 있어요.";

/** 안내 내용(한여름 한마디 + 문구) */
export function introCard() {
  return el("div", { class: "intro-card" }, say("intro"), el("p", { class: "disclaimer" }, DISCLAIMER));
}

/** 아직 안 봤으면 창을 띄우고, 닫으면 onSeen() */
export async function maybeShowIntro(app, onSeen) {
  if (!app.cfg.features.intro || app.save.settings.seenIntro) return;
  await dialog({ title: "한여름과 투자에 온 걸 환영해요", body: introCard(), buttons: [{ label: "알겠어요", value: true, kind: "primary" }], cls: "intro" });
  onSeen();
}
