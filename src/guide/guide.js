// 안내 캐릭터 한여름: 상황 → 표정 + 대사 하나. 그림은 art/hanyeoreum/<표정>.webp, 대사는 src/guide/lines.json
import { el } from "../ui/dom.js";

export const FACES = ["base", "joy", "confident", "think", "surprise", "worry", "angry", "tired", "fired"];
export const SITUATIONS = ["morning", "afternoon", "evening", "lessonStart", "correct", "wrong", "lessonEnd", "streakBroken", "labIntro", "intro", "glossaryIntro"];

let on = false;
let lines = null;
/** 켜기·끄기와 대사 묶음(app.config.json features.guide, data/guide/lines.json) */
export function setGuide(enabled, data) { on = enabled === true; lines = data || null; }

/** 상황에 맞는 대사 하나(없으면 null) */
export function pickLine(data, situation, rand = Math.random) {
  const list = data && Array.isArray(data[situation]) ? data[situation] : [];
  if (!list.length) return null;
  const i = Math.min(list.length - 1, Math.floor(rand() * list.length));
  return list[i];
}

/** 시간대 인사 */
export function timeSituation(hour) {
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

/** 홈 인사 상황: 연속 기록이 있다가 끊긴 사람만 streakBroken, 나머지는 시간대 인사 */
export function homeSituation(save, hour) {
  const st = (save && save.streak) || {};
  return st.days === 0 && st.best > 0 ? "streakBroken" : timeSituation(hour);
}

/** 말풍선(꺼져 있거나 대사가 없으면 null) */
export function bubble(line, cls = "") {
  if (!on || !line) return null;
  const img = el("img", { class: "guide-face", src: `art/hanyeoreum/${line.face}.webp`, alt: "", width: 56, height: 56, loading: "lazy" });
  img.addEventListener("error", () => { img.hidden = true; });
  return el("div", { class: `guide ${cls}`.trim(), data: { face: line.face } },
    img, el("p", { class: "guide-say" }, el("b", { class: "guide-name" }, "한여름"), el("span", null, line.text)));
}

/** 지금 대사 묶음에서 골라 말풍선으로 */
export function say(situation, cls = "") {
  return on ? bubble(pickLine(lines, situation), cls) : null;
}
