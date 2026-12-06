# 한여름의 바구니 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 공부해서 번 XP를 지어낸 바구니 4개에 넣고, 달력 하루마다 값이 움직이는 「바구니」 탭을 만든다.

**Architecture:** 순수 함수 두 모듈(`src/basket/market.js` 하루 움직임·따라잡기, `src/basket/basket.js` 넣기·옮기기·요약)과 화면 하나(`src/basket/screen.js`). 저장에 `basket` 칸을 더하고(saveVer 2), 앱을 열 때 `startDay`에서 어제까지 따라잡는다. 기능은 `features.basket`으로 켜고 끈다.

**Tech Stack:** 바닐라 JS ES 모듈, esbuild(build.py), node --test, pytest + Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-hanyeoreum-basket-design.md`

## Global Constraints

- 실제 시세·실제 상품 이름·서버를 쓰지 않는다. 화면에 「지어낸 흐름이에요. 실제 시세가 아니에요」를 늘 보인다.
- 넣은 XP는 돌아오지 않는다. `save.xp`, 레벨, 하루 목표, 연속 기록은 바구니가 바꾸지 않는다.
- 같은 날짜·같은 바구니는 늘 같은 움직임. 따라잡기는 어제까지, 최대 365일. 날짜가 뒤로 가면 그대로.
- 옮기기 수수료 1%(최소 1). 넣기 단위 10 XP.
- `lint.banned` 낱말, 권유 표현을 쓰지 않는다. 내렸을 때 한여름은 팔라고 하지 않는다.
- 화면 글자는 ``t`…` ``로 감싸고 `src/i18n/en.json`에 영어를 넣는다. 한여름 대사는 기존처럼 한국어만.
- `features.basket` 기본값 false, 이 앱 `app.config.json`은 true.

## Review Focus

1. 넣을 XP보다 많이 넣기·0 이하·소수 → 거절하고 저장 그대로 (Task 2 `putIn rejects bad amounts`).
2. 오래 비운 뒤 열기(400일)·기기 날짜가 과거로 감 → 365일만 / 변화 없음 (Task 1 `advance caps and ignores past`).
3. 바구니가 없는 옛 저장·깨진 basket 칸을 가져오기 → 빈 바구니로 고침 (Task 3 `migrate fills and cleans basket`).
4. 값이 0에 가까워진 화제 종목에서 옮기기·수익률 계산 → NaN·음수 없음 (Task 2 `move from tiny holding`).
5. 탭 5개가 좁은 화면(320px)에서 넘치지 않음 (Task 6 브라우저 `test_basket_tab_fits_320`).

---

### Task 1: 하루 움직임과 따라잡기

**Files:**
- Create: `src/basket/markets.json`, `src/basket/market.js`
- Test: `tests/unit/basket_market.test.js`

**Interfaces:**
- Produces:
  - `BASKET_IDS: string[]` = `["stock","bond","cash","hot"]`
  - `dayMove(date: string, id: string): number` — 그날 수익률(예: 0.004). markets.json의 `mean`, `vol`로 계산, −0.4 아래로 자름. cash는 `mean` 그대로.
  - `advance(basket: Basket, today: string): Basket` — `basket.lastDay` 다음 날부터 어제까지 holdings에 하루씩 곱하고 `history`에 `[날짜, 합계]`를 넣는다(400개까지). `lastDay`를 어제로. 새 객체를 돌려준다.
- markets.json: `{"stock":{"mean":0.0003,"vol":0.01},"bond":{"mean":0.00012,"vol":0.0025},"cash":{"mean":0.00008,"vol":0},"hot":{"mean":0,"vol":0.035}}`

- [ ] **Step 1: 실패하는 시험 쓰기** — `dayMove is deterministic`(같은 입력 두 번 같음, 다른 날 다름), `dayMove cash is mean`, `dayMove clipped`(2000일 돌려 모두 ≥ −0.4), `advance applies days up to yesterday`(lastDay 2026-12-01, today 2026-12-04 → 3일 적용, lastDay 2026-12-03, history 3개), `advance caps and ignores past`(lastDay 400일 전 → history 365개, today가 lastDay 이전 → 그대로), `advance null lastDay sets yesterday without moving`.
- [ ] **Step 2: 실행해 실패 확인** — `node --test tests/unit/basket_market.test.js` → 모듈 없음으로 FAIL
- [ ] **Step 3: 구현** — 씨앗은 `날짜+id` 문자열 해시(FNV-1a) → mulberry32 → Box–Muller. 날짜 하루 더하기는 `core/rules.js`의 `nextDay`.
- [ ] **Step 4: 실행해 통과 확인** — 같은 명령 → PASS
- [ ] **Step 5: 커밋 메모** — 커밋은 사용자 승인 뒤 한 번에(이 프로젝트 규칙).

### Task 2: 넣기·옮기기·요약

**Files:**
- Create: `src/basket/basket.js`
- Test: `tests/unit/basket.test.js`

**Interfaces:**
- Consumes: Task 1 `BASKET_IDS`.
- Produces:
  - `newBasket(): Basket` = `{ putIn:0, lastDay:null, firstDay:null, lastMoveDay:null, fees:0, holdings:{stock:0,bond:0,cash:0,hot:0}, history:[] }`
  - `available(save): number` = `max(0, floor(save.xp) − save.basket.putIn)`
  - `putIn(save, id, amount, today): {ok:true, save} | {ok:false, reason}` — amount는 10의 배수 정수 > 0 또는 `"all"`(10 단위로 내림). firstDay·lastDay 없으면 today·어제로.
  - `move(save, from, to, amount, today)` — 같은 바구니·가진 것보다 많음 거절. 수수료 `max(1, round(amount×0.01))`(amount보다 크지 않게), `fees`에 더하고 `lastMoveDay = today`.
  - `summary(basket, today): { total, putIn, gain, rate, yesterday, holdDays }` — rate는 putIn 0이면 0. yesterday = history 마지막 두 합계의 차(없으면 0). holdDays = today − (lastMoveDay ?? firstDay) 날 수(없으면 0).

- [ ] **Step 1: 실패하는 시험 쓰기** — `available subtracts putIn`, `putIn keeps xp and level`(save.xp 그대로), `putIn rejects bad amounts`(0, −10, 15, 2.5, 남은 것보다 많음, 없는 id → ok:false, 저장 같음), `putIn all rounds down to 10`, `move charges 1% min 1`, `move from tiny holding`(holding 0.5에서 0.5 옮기기 → 음수·NaN 없음), `summary rate and holdDays`.
- [ ] **Step 2: 실행해 실패 확인** — `node --test tests/unit/basket.test.js` → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 실행해 통과 확인** — PASS

### Task 3: 저장 판 2

**Files:**
- Modify: `src/save/save.js` (SAVE_VER 2, newSave에 `basket: newBasket()`, `clean`에 basket 정리)
- Test: `tests/unit/save.test.js`, `tests/unit/importsave.test.js`

**Interfaces:**
- Consumes: Task 2 `newBasket`.
- Produces: `cleanBasket(raw): Basket` (save.js 안, 내보냄) — 숫자 아닌 값·음수·NaN은 0, 날짜 아닌 것은 null, 알 수 없는 바구니 id 버림, history는 `[날짜, 유한수]`만.

- [ ] **Step 1: 실패하는 시험** — `newSave has empty basket and ver 2`, `migrate fills and cleans basket`(basket 없음 → 빈 바구니, `holdings.stock:"x"` → 0, `putIn:-5` → 0, `history:[["bad",1],["2026-12-01",5]]` → 하나만), 가져오기 왕복에 basket 유지.
- [ ] **Step 2: 실패 확인** — `npm test` 에서 해당 시험 FAIL
- [ ] **Step 3: 구현** — 기존 시험 가운데 `saveVer === 1`을 기대하는 것은 2로 고친다(Ruling으로 기록).
- [ ] **Step 4: `npm test` 전체 PASS**

### Task 4: 배지 4개

**Files:**
- Modify: `src/reward/badges.js` (BADGES·RULES에 `basket_first`, `basket_spread`, `basket_hold_30`, `basket_hold_100`)
- Test: `tests/unit/badges.test.js`

**Interfaces:**
- Consumes: Task 2 `summary`. 규칙은 `ctx.today`(없으면 hold 배지 건너뜀)를 쓴다.
- 조건(스펙 그대로): first = putIn > 0, spread = 바구니 3개 이상이 각각 합계의 10% 이상, hold_N = summary.holdDays ≥ N 그리고 putIn > 0.

- [ ] **Step 1: 실패하는 시험** — 각 배지 얻음/못 얻음 한 쌍씩, 옮기면 hold 날 수가 다시 시작.
- [ ] **Step 2: 실패 확인** → **Step 3: 구현** → **Step 4: `npm test` PASS**

### Task 5: 켜기·탭·하루 시작에 따라잡기

**Files:**
- Modify: `src/config.js`(FEATURE_DEFAULTS에 `basket:false`), `app.config.json`(`basket:true`), `src/ui/nav.js`(tabList 순서 home·labs·basket·glossary·settings, 이름 「바구니」, 아이콘 `basket`), `src/ui/dom.js`(아이콘 `basket`), `src/appstate.js`(`startDay`에서 `features`가 아니라 늘 `advance` — 바구니가 비어도 lastDay만 움직임), `src/app.js`(SCREENS에 `basket`, 꺼져 있으면 home)
- Test: `tests/unit/config.test.js`, `tests/unit/nav_scroll.test.js`(tabList), `tests/unit/appstate.test.js`

**Interfaces:**
- Consumes: Task 1 `advance`. Produces: `tabList(features)`가 basket을 넣음.

- [ ] **Step 1: 실패하는 시험** — `basket feature defaults false`, `tabList puts basket after labs`, `startDay advances basket to yesterday`.
- [ ] **Step 2: 실패 확인** → **Step 3: 구현** → **Step 4: `npm test` PASS**

### Task 6: 바구니 화면

**Files:**
- Create: `src/basket/screen.js`
- Modify: `src/guide/guide.js`(SITUATIONS에 `basketUp`, `basketDown`, `basketFlat`, `basketHold`, `basketEmpty`), `src/guide/lines.json`(상황마다 대사 3개 이상, 존댓말, 「팔아야」 금지), `src/i18n/en.json`, `src/style.css`
- Test: `tests/unit/guide.test.js`(새 상황에 대사 있음, 내림 대사에 「팔」 없음), `tests/browser_invest_test.py`

**Interfaces:**
- Consumes: Task 2 전부, Task 4 `checkBadges(save, {today})` → 새 배지는 기존 토스트 방식으로 알림.
- Produces: `render(root, app, params)`; 요소: `.basket-screen`, `#basket-total`, `.basket-row[data-basket=id]`, `button.basket-put`, `button.basket-move`, `.basket-chart`(최근 90일 SVG), `.basket-note`(지어낸 흐름 문구), 처음 안내 `.basket-intro`(닫으면 `settings.seenBasketIntro = true`).
- 대사 고르기: putIn 0 → basketEmpty; holdDays ≥ 30 → basketHold; 아니면 yesterday 비율 > +0.2% up, < −0.2% down, 그 밖 flat.

- [ ] **Step 1: 실패하는 브라우저 시험** — `test_basket_tab_visible`, `test_basket_put_then_next_day_moves`(DAY1에 레슨 하나 → 바구니에 10 넣기 → DAY2로 시계 → 합계가 10과 다름, 상단 XP 그대로), `test_basket_tab_fits_320`(320px에서 탭 줄 가로 넘침 없음), `test_basket_reselect_scrolls_top`.
- [ ] **Step 2: 실패 확인** — `python3 -m pytest -q tests/browser_invest_test.py -k basket` → FAIL
- [ ] **Step 3: 구현** — 넣기·옮기기는 작은 아래 시트(기존 `installsheet` 모양)에 10·50·100·전부 버튼.
- [ ] **Step 4: 통과 확인** → 전체 `npm test`, `python3 -m pytest -q`(끝나면 `git checkout -- docs/img/settings.png`)

### Task 7: 문서와 마무리

**Files:**
- Modify: `CLAUDE.md`(켜기·끄기 목록에 basket), `README.md`·`README.en.md`(쓰는 법에 바구니 한 줄), `LOG.md`
- [ ] **Step 1:** 문서 고치기
- [ ] **Step 2:** `python3 tools/check_pack.py invest` → `오류 0 · 경고 0`, `npm test` → fail 0, `python3 -m pytest -q` → 모두 통과, `python3 build.py` → 끝까지
- [ ] **Step 3:** 전체 브랜치 검토(직접 검토, 결과를 사용자에게 보고) → 사용자에게 푸시·커밋 묻기
