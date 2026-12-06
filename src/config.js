// 앱 설정(app.config.json) 읽기. 순수 함수: 파일을 읽지 않고 이미 파싱한 객체를 받는다.
const ID_RE = /^[a-z0-9-]{2,40}$/;
// 앱 표시 그림(왼쪽 위 박스·홈 화면 아이콘): 저장소 art/ 안의 그림만. build.py ICON_IMAGE_RE와 같다.
export const ICON_IMAGE_RE = /^art\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(webp|png)$/;
const DEFAULTS = Object.freeze({
  id: "learning-app",
  name: "학습 앱",
  tagline: "",
  color: "#3b6ef5",
  iconText: "학",
  lang: "ko",
  keepExample: false,
});

const FEATURE_DEFAULTS = Object.freeze({ guide: false, labs: false, explain: false, sourceView: true, intro: false, glossary: false, update: false, homeLang: false, basket: false });

/** 기능 켜기·끄기 값. 불리언이 아닌 값은 기본값 */
function loadFeatures(raw) {
  const r = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const [k, d] of Object.entries(FEATURE_DEFAULTS)) out[k] = typeof r[k] === "boolean" ? r[k] : d;
  return out;
}

const str = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);

/** 빠진·이상한 칸은 기본값으로 채운 설정 */
export function loadConfig(raw) {
  const r = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    id: typeof r.id === "string" && ID_RE.test(r.id) ? r.id : DEFAULTS.id,
    name: str(r.name, DEFAULTS.name),
    tagline: typeof r.tagline === "string" ? r.tagline.trim() : DEFAULTS.tagline,
    color: typeof r.color === "string" && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : DEFAULTS.color,
    iconText: str(r.iconText, DEFAULTS.iconText),
    iconImage: typeof r.iconImage === "string" && ICON_IMAGE_RE.test(r.iconImage) ? r.iconImage : "",
    lang: r.lang === "en" ? "en" : "ko",
    keepExample: r.keepExample === true,
    features: loadFeatures(r.features),
  };
}

/** 진도 저장 열쇠 */
export const saveKey = (cfg) => `${cfg.id}.save`;
/** 테마 저장 열쇠 */
export const themeKey = (cfg) => `${cfg.id}.theme`;
