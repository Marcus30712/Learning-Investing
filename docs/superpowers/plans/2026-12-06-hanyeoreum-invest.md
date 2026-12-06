# 한여름과 투자 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학습 앱 템플릿을 바탕으로, 안내 캐릭터 한여름과 실험실 5개를 갖춘 직장인용 투자 기초 학습 앱 「한여름과 투자」를 만들어 GitHub Pages에 낸다.

**Architecture:** Fullcharge13/Learning-App-Template를 새 저장소로 옮긴다. 새 기능(캐릭터, 실험실, `explain` 말해 보기, 출처 숨기기, 기준일, 처음 안내)은 `app.config.json`의 `features` 값으로 켜고 끄는 떨어진 부품(`src/guide/`, `src/labs/`)으로 붙인다. 레슨은 팩 하나(`data/packs/invest/`)에 JSON으로 쓴다.

**Tech Stack:** 순수 JS(ES 모듈) + esbuild 묶기(`build.py`), node 22 `node --test`, 파이썬 점검기와 Playwright 브라우저 시험(템플릿 그대로)

**Spec:** `docs/superpowers/specs/2026-12-06-stock-learning-app-design.md`

## Global Constraints

- 저장소: `Marcus30712/Learning-Investing` (공개, GitHub Pages). 앱 이름: `한여름과 투자`.
- 화면 문구와 문서는 쉬운 한국어로 쓴다. 레슨은 한국어만.
- 한여름 말투: 친근한 존댓말에 츤데레 한 스푼.
- 참고한 글의 문장·표현·비유를 쓰지 않고, 참고한 글이나 시리즈를 앱 어디에도 적지 않는다.
- 비속어, 커뮤니티 말투, "무조건", "꼭 사세요" 같은 권유 표현을 쓰지 않는다. 실제 상품 이름은 "예를 들면"으로만 쓴다.
- 세금·한도·세율 숫자에는 기준일 「2026년 12월 기준」을 붙인다. 숫자는 공식 자료(금융위원회, 국세청, 금융감독원, 운용사 공식 페이지, S&P 공식 자료)로 확인하고, 확인하지 못한 숫자는 쓰지 않는다.
- 실험실은 실제 시세 데이터를 쓰지 않는다. 시작 값에 「예시 값」을 표시한다.
- `features`가 모두 꺼져 있으면 템플릿과 똑같이 동작하고, 템플릿 시험이 그대로 통과한다.
- **커밋과 푸시:** 사용자가 선택 질문 창에서 "커밋"을 허락해야 작업 브랜치에 커밋한다. 실행을 시작할 때 "작업 단위마다 커밋해도 되는지" 한 번 묻는다. "푸시"를 허락받으면 푸시하고, PR을 열어 main에 바로 합친다.
- 멈춤 지점: Task 8(표정 그림 확인), Task 11(장별 레슨 제목 확인).
- 모든 작업이 끝날 때마다 `npm test`, `python3 -m pytest tests -q`(브라우저 시험 포함), `python3 build.py`를 돌린다. 전체가 통과해야 끝난 것이다.

## Review Focus

1. **실험실 극단 값**: 기간 0년, 수익률 0%나 음수, 손실 100%, 날 수 0에서 화면에 `NaN`, `Infinity`, 음수 돈이 나오면 안 된다. 손실 100%는 「회복할 수 없어요」로 보여 준다. → Task 5, Task 6
2. **예전 저장 파일**: 새 칸(`seenIntro`)이 없는 저장이나 가져오기 파일로 열어도 오류 없이 안내 화면이 한 번 나온다. → Task 9
3. **좁은 화면(360px)**: 한여름 말풍선과 실험실 슬라이더 화면에 가로 넘침이 없어야 한다. → Task 7, Task 6 (`test_no_horizontal_overflow` 확장)
4. **오프라인**: 첫 방문 뒤 비행기 모드에서 한여름 그림이 깨지지 않는다. → Task 8 (sw 미리 받기 목록에 그림 포함)
5. **기능을 모두 끈 상태**: `features`가 모두 거짓이면 출처 보기, 탭, 말풍선이 템플릿과 같다. → Task 2 (기존 시험 전체 통과 + 꺼짐 시험)

---

### Task 1: 새 저장소 세우기

**Files:**
- Create: 템플릿 전체 복사본(새 git 기록), `docs/superpowers/specs/2026-12-06-stock-learning-app-design.md`, 이 계획 파일, `LOG.md`
- Modify: `app.config.json`, `package.json`(`name`: `learning-investing`)

- [ ] **Step 1:** GitHub에 `Marcus30712/Learning-Investing`이 있는지 확인한다. 없으면 `gh repo create Marcus30712/Learning-Investing --public`으로 만든다. 권한이 없으면 사용자에게 빈 저장소를 만들어 달라고 부탁하고 기다린다.
- [ ] **Step 2:** 템플릿 파일을 복사한다(`.git` 제외). `app.config.json`을 `{"id":"hanyeoreum-invest","name":"한여름과 투자","tagline":"직장인을 위한 투자 기초, 하루 5분","color":"#e8833a","iconText":"여","lang":"ko","keepExample":false}`로 바꾼다.
- [ ] **Step 3:** `LOG.md`를 만든다. 첫 줄은 `## 2026-12-06 시작: 학습 앱 템플릿에서 출발`.
- [ ] **Step 4:** 확인: `npm ci && npm test` → 모두 통과. `python3 build.py` → `dist/index.html` 생성. `python3 -m pytest tests -q` → 모두 통과.
- [ ] **Step 5:** 커밋 (허락 확인 후) `chore: 학습 앱 템플릿에서 한여름과 투자 시작`

### Task 2: 기능 켜기·끄기 값과 출처 숨기기

**Files:**
- Modify: `src/config.js`, `src/ui/sourceview.js`, `src/app.js`(설정을 읽은 직후 한 줄)
- Test: `tests/unit/config.test.js`, `tests/unit/ui_pure.test.js`

**Interfaces:**
- Produces: `loadConfig(raw).features` → `{ guide: boolean, labs: boolean, explain: boolean, sourceView: boolean, intro: boolean }`. 기본값은 `sourceView: true`, 나머지는 `false`. 불리언이 아닌 값은 기본값으로 둔다.
- Produces: `setSourceView(on: boolean): void` (`sourceview.js`). 꺼져 있으면 `srcLine()`과 `sourceButton()`이 `null`을 돌려준다.

- [ ] **Step 1: 실패하는 시험 쓰기**
  - `features 기본값`: `loadConfig({}).features`가 `{guide:false,labs:false,explain:false,sourceView:true,intro:false}`와 같다.
  - `features 이상한 값`: `loadConfig({features:{guide:"yes",labs:true}}).features.guide === false`이고 `.labs === true`다.
  - `출처 숨기기`: `setSourceView(false)` 뒤에 `srcLine(pack, {id:"a"}) === null`이고 `sourceButton(pack, {id:"a"}) === null`이다. `setSourceView(true)` 뒤에는 둘 다 요소다.
- [ ] **Step 2:** `npm test`를 돌려 위 시험이 실패하는지 본다.
- [ ] **Step 3:** 구현한다. `app.js`는 `loadConfig` 직후 `setSourceView(cfg.features.sourceView)`를 부른다. `app.config.json`에 `"features":{"guide":true,"labs":true,"explain":true,"sourceView":false,"intro":true}`를 넣는다.
- [ ] **Step 4:** `npm test`와 `python3 -m pytest tests -q`가 모두 통과한다. 시험용 설정(`tests/fixtures/app.config.json`)에는 `features`가 없으므로 템플릿 동작 그대로다.
- [ ] **Step 5:** 커밋 `feat: 기능 켜기·끄기 값과 출처 숨기기`

### Task 3: 말해 보기 `explain` 모드 (동료에게 설명해 보기)

**Files:**
- Modify: `src/pack/schema.js`(`SPEAK_MODES`), `tools/check_pack.py`(`SPEAK_MODES`), `src/ui/speak.js`(머리 글자)
- Test: `tests/unit/schema.test.js`, `tests/check_pack_test.py`

**Interfaces:**
- Produces: `speak` 문제의 `mode: "explain"`. `model`은 문자열 하나이고 `keys`는 3개. 카드 머리말은 「💬 동료에게 설명해 보기」, 앞면 안내는 「소리 내어 설명해 보고」.

- [ ] **Step 1: 실패하는 시험 쓰기**
  - JS: `explain 모드 통과`는 `{type:"speak",mode:"explain",q:"ISA가 뭐야?",model:"…",keys:["a","b","c"],concept:"x",explain:"y",src:{id:"s"}}`에 오류가 없다. `explain model 배열 거부`는 `model`이 배열이면 오류다.
  - 파이썬: `check_pack` 같은 두 경우.
- [ ] **Step 2:** `npm test`와 `python3 -m pytest tests/check_pack_test.py -q`를 돌려 실패를 본다.
- [ ] **Step 3:** 구현한다. 오류 문구는 `mode는 "interview", "customer", "explain" 중 하나여야 해요`로 바꾼다.
- [ ] **Step 4:** 두 시험 모두 통과한다.
- [ ] **Step 5:** 커밋 `feat: 말해 보기에 동료에게 설명해 보기 모드`

### Task 4: 기준일(`asOf`)과 투자 점검 규칙

**Files:**
- Modify: `src/pack/schema.js`, `tools/check_pack.py`, `src/ui/lesson.js`(카드와 해설에 기준일 줄)
- Test: `tests/unit/schema.test.js`, `tests/check_pack_test.py`, `tests/unit/ui_pure.test.js`

**Interfaces:**
- Produces: 카드와 문제의 선택 칸 `asOf: "YYYY-MM"`. 화면에는 `asOfLine("2026-12")` → 「2026년 12월 기준」(`src/ui/lesson.js`에서 export).
- Produces: `pack.json`의 선택 칸 `lint: { banned: string[], dateWords: string[] }`. 점검기 규칙은 두 가지다.
  - 카드의 `say`나 문제의 `q`, `options`, `explain`, `model` 글에 `banned` 낱말이 있으면 **오류**다.
  - 같은 글에 `dateWords` 낱말과 숫자가 함께 있는데 `asOf`가 없으면 **오류**다.

- [ ] **Step 1: 실패하는 시험 쓰기**
  - `asOf 형식`: `"2026-12"`는 통과하고 `"2026/12"`는 오류다.
  - `금지어`: `lint.banned:["무조건"]`인 팩에서 `say:"무조건 사요"`는 오류이고, 오류 문구에 낱말과 레슨 id가 들어간다.
  - `기준일 빠짐`: `lint.dateWords:["비과세"]`에서 `say:"비과세 한도는 200만 원"`에 `asOf`가 없으면 오류이고, `asOf:"2026-12"`가 있으면 통과한다.
  - `lint 없는 팩`: 예시 팩은 지금처럼 오류 0이다.
  - `asOfLine("2026-12") === "2026년 12월 기준"`이다.
- [ ] **Step 2:** 실패를 확인한다.
- [ ] **Step 3:** 구현한다. 레슨 화면은 `asOf`가 있는 카드 아래와 해설 아래에 작은 줄로 보여 준다.
- [ ] **Step 4:** 시험이 모두 통과한다.
- [ ] **Step 5:** 커밋 `feat: 기준일 표시와 투자 점검 규칙`

### Task 5: 실험실 계산 부품

**Files:**
- Create: `src/labs/math.js`, `src/labs/paths.js`
- Test: `tests/unit/labs_math.test.js`

**Interfaces:**
- Produces (`math.js`, 모두 순수 함수, 돈은 원 단위 정수로 반올림):
  - `compound({monthly, annualRate, years}) → {principal, total, gain, doubleYears}`. 매달 말에 넣고 월 복리로 계산한다. `annualRate`는 0.07처럼 소수다. `doubleYears = annualRate > 0 ? 72 / (annualRate*100) : null`.
  - `dca({prices, monthly}) → {invested, units, avgPrice, value}`. `value`는 마지막 가격으로 계산한다.
  - `lumpSum({prices, amount}) → {invested, units, avgPrice, value}`. 첫 가격에 전부 산다.
  - `leverage({dailyMove, days, multiple, feeYearly}) → {index: number[], levered: number[]}`. 하루 오르고(+) 하루 내리기(−)를 반복하고, 시작 값은 1이다. 수수료는 하루에 `feeYearly/365`씩 뺀다.
  - `recoveryNeeded(lossRate) → number | null`. `lossRate / (1 - lossRate)`이고, `lossRate >= 1`이면 `null`이다.
  - `twoPaths() → {a, b}`. 100에서 시작해 a는 +10%, +10%, b는 +50%, −30%를 거친 끝 값이다.
  - `taxCompare({profit, loss, seomin, rates}) → {general, isa}`. general은 `profit * rates.generalRate`(손실은 빼지 않음). isa는 `max(0, profit - loss - 한도) * rates.isaRate`이고, 한도는 `seomin ? rates.isaFreeSeomin : rates.isaFree`.
- Produces (`paths.js`): `PRICE_PATHS = { rising, crashRecover, sideways }`. 각각 길이 12인 지어낸 가격 배열이고 이름 칸 `label`을 둔다.

- [ ] **Step 1: 실패하는 시험 쓰기** (값은 정확히 적는다)
  - `leverage({dailyMove:0.1,days:2,multiple:3,feeYearly:0}).levered.at(-1)`는 `0.91`에 가깝다(1.3×0.7). `index.at(-1)`는 `0.99`에 가깝다.
  - `recoveryNeeded(0.5) === 1`이고 `recoveryNeeded(1) === null`이다.
  - `twoPaths()`는 `{a:121, b:105}`다.
  - `taxCompare({profit:5_000_000, loss:2_000_000, seomin:false, rates:{generalRate:0.154,isaRate:0.099,isaFree:2_000_000,isaFreeSeomin:4_000_000}})`는 `{general:770000, isa:99000}`이고, `seomin:true`면 `isa === 0`이다.
  - `compound({monthly:100000, annualRate:0, years:10})`는 `total === principal === 12_000_000`이고 `doubleYears === null`이다.
  - `dca({prices:[10000,5000,7000], monthly:500000}).avgPrice`는 `6775`에 가깝다(±1).
  - **극단 값(Review Focus 1):** `years:0`, `annualRate:-0.05`, `days:0`, `prices`가 빈 배열일 때 결과에 `NaN`이나 `Infinity`가 없다(`Number.isFinite` 검사, `null` 허용 칸 제외).
- [ ] **Step 2:** `npm test`를 돌려 실패를 본다.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** 통과한다.
- [ ] **Step 5:** 커밋 `feat: 실험실 계산 부품`

### Task 6: 실험실 화면과 탭

**Files:**
- Create: `src/labs/labs.js`(목록과 각 실험실 화면), `src/labs/rates.json`
- Modify: `src/ui/nav.js`(`tabBar`), `src/app.js`(`SCREENS`에 `labs`), `src/ui/done.js`(「실험실에서 해 보기」 버튼), `src/pack/schema.js`·`tools/check_pack.py`(레슨 선택 칸 `lab`), `src/style.css`
- Test: `tests/unit/ui_pure.test.js`, `tests/unit/schema.test.js`, `tests/browser_test.py`

**Interfaces:**
- Consumes: Task 5의 `math.js`, `PRICE_PATHS`, Task 2의 `features.labs`.
- Produces: `LAB_IDS = ["compound","dca","leverage","recovery","isa"]`. `render(root, app, {lab?: string})` 화면. 레슨 칸 `lab`은 `LAB_IDS` 중 하나다.
- Produces: `rates.json` → `{asOf:"2026-12", generalRate, isaRate, isaFree, isaFreeSeomin, sources:[{title,url}]}`. 값은 Task 10에서 조사해 채우고, 이 작업에서는 자리 값과 `"checked": false`를 넣는다.

- [ ] **Step 1: 실패하는 시험 쓰기**
  - `tabBar`는 `features.labs`가 참일 때 탭 3개(학습·실험실·설정), 거짓일 때 2개다.
  - 스키마: `lab:"compound"`는 통과하고 `lab:"x"`는 오류다.
  - 브라우저 시험 `test_labs_extremes`: 실험실마다 슬라이더를 최솟값과 최댓값으로 옮겼을 때 화면 글에 `NaN`, `Infinity`, `-₩`가 없다. 손실 100%면 「회복할 수 없어요」가 보인다.
  - 브라우저 시험: `test_no_horizontal_overflow`에 실험실 5개 화면을 더한다(360px).
- [ ] **Step 2:** 실패를 확인한다.
- [ ] **Step 3:** 구현한다. 그림은 SVG 막대나 선 하나로 그린다. 시작 값 옆에 「예시 값」 표시를 붙이고, 세금 실험실 아래에는 `asOfLine(rates.asOf)`를 단다. 레슨 끝 화면은 레슨에 `lab`이 있으면 「실험실에서 해 보기」 버튼을 보여 준다.
- [ ] **Step 4:** 모든 시험이 통과한다.
- [ ] **Step 5:** 커밋 `feat: 실험실 탭과 화면 5개`

### Task 7: 한여름 대사 부품과 말풍선

**Files:**
- Create: `src/guide/guide.js`, `data/guide/lines.json`
- Modify: `src/ui/home.js`, `src/ui/lesson.js`, `src/ui/done.js`, `src/labs/labs.js`, `src/style.css`
- Test: `tests/unit/guide.test.js`, `tests/browser_test.py`

**Interfaces:**
- Produces: `FACES = ["base","joy","confident","think","surprise","worry","angry","tired","fired"]`
- Produces: `SITUATIONS = ["morning","afternoon","evening","lessonStart","correct","wrong","lessonEnd","streakBroken","labIntro"]`
- Produces: `pickLine(lines, situation, rand = Math.random) → {face, text} | null`. 상황에 대사가 없으면 `null`이다.
- Produces: `bubble(line) → HTMLElement | null`. `features.guide`가 거짓이거나 `line`이 `null`이면 `null`이다. 그림 경로는 `art/hanyeoreum/<face>.webp`다.
- `lines.json` 형식: `{ "<situation>": [ { "face": "<FACE>", "text": "…" } ] }`. 상황마다 대사 3~6개를 Global Constraints의 말투로 쓴다.

- [ ] **Step 1: 실패하는 시험 쓰기**
  - `pickLine`은 `rand`를 고정하면 같은 대사를 고른다. 없는 상황이면 `null`이다.
  - `lines.json`의 모든 `face`가 `FACES` 안에 있고, 모든 `SITUATIONS`에 대사가 하나 이상 있다.
  - `lines.json` 대사에 Task 4의 `lint.banned` 낱말이 없다(같은 목록을 읽어 검사).
  - 브라우저 시험: 홈에 말풍선이 보이고, 360px에서 가로 넘침이 없다.
- [ ] **Step 2:** 실패를 확인한다.
- [ ] **Step 3:** 구현한다. 홈은 시간대 인사, 레슨은 시작·정답·오답 때 대사를 보여 준다. 끝 화면은 `lessonEnd`, 연속 기록이 0으로 돌아간 날에는 `streakBroken`, 실험실 첫 화면은 `labIntro`를 쓴다. 정답·오답 말풍선은 해설 위 한 줄로 작게 둔다.
- [ ] **Step 4:** 통과한다.
- [ ] **Step 5:** 커밋 `feat: 한여름 말풍선과 대사`

### Task 8: 한여름 표정 그림 (멈춤 지점)

**Files:**
- Create: `art/hanyeoreum/source-sheet.png`(원본), `art/hanyeoreum/<face>.webp` 9장, `tools/crop_faces.py`, `docs/faces-preview.png`
- Modify: `build.py`(`art/`를 `dist/art/`로 복사, `OWNED`에 `"art"`, `sw.js` 미리 받기 목록에 그림 추가)
- Test: `tests/build_test.py`

**Interfaces:**
- Consumes: Task 7의 `FACES` 이름.
- Produces: `dist/art/hanyeoreum/<face>.webp`. 각 그림은 정사각형 256×256 이하, 30KB 이하.

- [ ] **Step 1:** 원본 시트를 `art/hanyeoreum/source-sheet.png`로 복사한다. `tools/crop_faces.py`에 표정별 자르기 좌표를 적는다. 이름표가 아니라 그림을 보고 고른다(해적 모자 그림은 쓰지 않는다).
- [ ] **Step 2:** 9장을 자르고, 한 장에 모은 `docs/faces-preview.png`를 만든다.
- [ ] **Step 3: 멈춤.** 미리 보기를 사용자에게 보내고, 표정 짝이 맞는지 선택 질문 창으로 확인받는다. 고칠 곳이 있으면 고치고 다시 보여 준다.
- [ ] **Step 4: 실패하는 시험 쓰기:** `build_test`에 `dist/art/hanyeoreum/joy.webp`가 있고, `sw.js` 미리 받기 목록에 `art/hanyeoreum/joy.webp`가 있는지 확인하는 시험(Review Focus 4).
- [ ] **Step 5:** `build.py`를 고쳐 통과시키고, `python3 -m pytest tests/build_test.py -q`가 통과한다.
- [ ] **Step 6:** 커밋 `feat: 한여름 표정 그림`

### Task 9: 처음 안내 화면과 설정의 안내 문구

**Files:**
- Modify: `src/save/save.js`(새 칸 `seenIntro: false`), `src/save/importsave.js`, `src/app.js`, `src/ui/settings.js`
- Create: `src/guide/intro.js`
- Test: `tests/unit/save.test.js`, `tests/unit/importsave.test.js`, `tests/browser_test.py`

**Interfaces:**
- Produces: `introCard(onClose) → HTMLElement`. 문구는 정해진 그대로 쓴다: 「이 앱은 공부용이에요. 투자 권유가 아니고, 투자 결과의 책임은 본인에게 있어요.」 그 위에 한여름 말투의 한 줄을 둔다(`lines.json`의 `intro` 상황 추가).

- [ ] **Step 1: 실패하는 시험 쓰기**
  - 새 저장에 `seenIntro === false`가 있다.
  - **예전 저장(Review Focus 2):** `seenIntro` 칸이 없는 저장을 불러오면 `false`로 채워지고, 가져오기 검사도 통과한다.
  - 브라우저: 첫 방문 때 안내가 보이고, 닫은 뒤 새로고침하면 보이지 않는다. 설정 화면에 같은 문구가 있다.
- [ ] **Step 2:** 실패를 확인한다.
- [ ] **Step 3:** 구현한다. `features.intro`가 거짓이면 아무것도 하지 않는다.
- [ ] **Step 4:** 통과한다.
- [ ] **Step 5:** 커밋 `feat: 처음 안내와 투자 권유 아님 문구`

### Task 10: 세율·한도 조사와 `rates.json` 채우기

**Files:**
- Modify: `src/labs/rates.json`
- Create: `docs/research/2026-12-rates.md`(조사 기록: 숫자, 공식 출처 주소, 확인 날짜)
- Test: `tests/unit/labs_math.test.js`(`rates.json` 형식 시험)

- [ ] **Step 1:** 다음을 조사한다. 일반 계좌의 배당·분배금 세율, ISA 비과세 한도(일반형·서민형), ISA 초과분 분리과세 세율, ISA 연 납입 한도. 2026년 개정이 있었는지 꼭 확인한다. 공식 자료(국세청, 금융위원회, 기획재정부 보도자료)로만 확인하고 기록에 주소를 적는다.
- [ ] **Step 2: 실패하는 시험 쓰기:** `rates.json`에 `checked === true`, `asOf === "2026-12"`, 숫자 칸 4개가 양수, `sources`가 1개 이상 있어야 한다.
- [ ] **Step 3:** 값을 채우고 `checked: true`로 바꾼다. 확인이 안 된 값이 있으면 멈추고 사용자에게 알린다.
- [ ] **Step 4:** 통과한다.
- [ ] **Step 5:** 커밋 `data: 2026년 12월 기준 세율·한도`

### Task 11: 장별 레슨 제목 목록 (멈춤 지점)

**Files:**
- Create: `data/packs/invest/pack.json`(장 5개, `sources`, `lint`), `docs/lesson-plan.md`

**Interfaces:**
- Produces: `pack.json`. `id: "invest"`, 장 5개는 설계 5-2의 제목 그대로다(왜 투자하나 / 무엇을 사나 / 어떻게 사나 / 어디에 담나 / 현금 흐름 만들기). `lint.banned`에는 비속어, 커뮤니티 말투, "무조건", "꼭 사세요", "몰빵" 등을 넣는다. `lint.dateWords`에는 "세율", "비과세", "한도", "세액공제", "분리과세", "납입"을 넣는다. `sources`에는 조사한 공식 자료만 넣고, 참고한 글은 넣지 않는다.

- [ ] **Step 1:** 설계 5-2의 주제를 장마다 레슨 4~7개로 나눈다. 레슨마다 제목, 목표 한 줄, 연결 실험실(`lab`, 있으면)을 적어 `docs/lesson-plan.md`에 쓴다.
- [ ] **Step 2: 멈춤.** 목록을 사용자에게 보여 주고 선택 질문 창으로 승인받는다. 승인받기 전에는 레슨을 쓰지 않는다.
- [ ] **Step 3:** `pack.json`을 쓴다. 장 파일은 Task 12에서 쓰고, 이 단계에서는 장마다 빈 `lessons: []` 파일을 둔다.
- [ ] **Step 4:** `python3 tools/check_pack.py invest` → 오류 0. 빈 장 경고는 허용한다.
- [ ] **Step 5:** 커밋 `content: 레슨 계획과 팩 뼈대`

### Task 12: 레슨 쓰기 (장마다 한 번씩, 5번 반복)

**Files:**
- Modify: `data/packs/invest/chN.json` (N = 1~5, 장마다 따로 커밋)

- [ ] **Step 1:** 그 장의 주제를 조사한다. 숫자와 제도는 공식 자료로 확인하고, `pack.json`의 `sources`에 출처를 더한다.
- [ ] **Step 2:** 승인된 제목대로 레슨을 쓴다. 레슨마다 설명 카드 3~6장과 문제 6~10개를 두고, 장마다 `speak`(`mode:"explain"`)를 2개 이상 넣는다. 세금 숫자에는 `asOf:"2026-12"`를 붙이고, 실험실이 있는 레슨에는 `lab`을 단다.
- [ ] **Step 3:** `python3 tools/check_pack.py invest` → 오류 0, 경고 0.
- [ ] **Step 4:** 장 하나를 끝낼 때마다 사용자에게 문제 수와 점검 결과를 한 줄로 알린다.
- [ ] **Step 5:** 커밋 `content: N장 <장 제목>`

### Task 13: 면접용 문구 정리, 예시 팩 제거, 문서

**Files:**
- Modify: `src/ui/*.js`의 회사·면접 관련 화면 문구, `src/i18n/en.json`, `README.md`, `README.en.md`, `CLAUDE.md`, `LOG.md`
- Delete: `data/packs/example-co/` (시험용 복사본 `tests/fixtures/packs-example/`는 그대로 둔다)

- [ ] **Step 1:** `grep -rn "회사\|면접\|지원자" src/ui src/i18n`으로 화면 문구를 찾는다. 팩이 하나일 때 보이는 문구는 일반 표현(「과정」, 「학습」)으로 바꾼다. 시험이 기대하는 문구가 바뀌면 시험도 함께 고친다.
- [ ] **Step 2:** `README.md`에 앱 소개(한여름 그림 1장, 실험실 5개, 투자 권유 아님 문구), 쓰는 법, 레슨 고치는 법을 쓴다. `CLAUDE.md`에 이 앱의 글쓰기 규칙(Global Constraints)과 `lint` 설명을 더한다. `LOG.md`를 갱신한다.
- [ ] **Step 3:** 확인: `npm test`, `python3 -m pytest tests -q`, `python3 build.py` → 모두 통과. 빌드 결과에 `example-co`가 없다.
- [ ] **Step 4:** 커밋 `docs: 한여름과 투자 안내서와 문구 정리`

### Task 14: 마무리 확인과 공개

- [ ] **Step 1:** 전체 시험(`npm test`, `python3 -m pytest tests -q`, `python3 tools/check_pack.py invest`, `python3 build.py`)을 돌리고 출력을 보여 준다.
- [ ] **Step 2:** 브라우저 시험의 `test_screenshots`로 홈, 레슨, 실험실, 안내 화면을 찍어 사용자에게 보낸다.
- [ ] **Step 3:** 선택 질문 창으로 "푸시" 허락을 받는다. 허락받으면 푸시하고 PR을 열어 main에 합친다. 저장소 설정에서 Pages가 GitHub Actions로 켜졌는지 확인한다.
- [ ] **Step 4:** 공개 주소를 열어 첫 화면이 뜨는지 확인하고, 주소를 사용자에게 알린다.
