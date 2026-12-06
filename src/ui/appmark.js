// 화면 왼쪽 위의 작은 앱 표시(app-mark). app.config.json의 iconImage가 있으면 그 그림, 없으면 iconText 글자.
import { el } from "./dom.js";

/** 무엇을 그릴지(순수): { img } 또는 { text } */
export function markContent(cfg) {
  return cfg.iconImage ? { img: cfg.iconImage } : { text: cfg.iconText };
}

/** app-mark 요소 */
export function appMark(cfg) {
  const m = markContent(cfg);
  if (m.img) {
    return el("span", { class: "app-mark has-img", "aria-hidden": "true" },
      el("img", { src: m.img, alt: "", width: 36, height: 36 }));
  }
  return el("span", { class: "app-mark", "aria-hidden": "true" }, m.text);
}
