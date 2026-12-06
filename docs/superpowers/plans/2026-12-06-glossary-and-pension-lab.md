# 용어 사전과 연금 세액공제 실험실 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 「한여름과 투자」에 아래 탭 「사전」(검색되는 용어 사전)과 6번째 실험실 「연금 세액공제」를 더한다.

**Architecture:** 실험실은 기존 `src/labs/`(math → view → labs.js) 틀에 하나를 더한다. 사전은 `src/glossary/`(순수 검색 함수 + 화면 + terms.json)로 떨어진 부품을 만들고 `features.glossary`로 켠다.

**Tech Stack:** 순수 JS, node --test, Playwright(pytest) — 기존 그대로

**Spec:** `docs/superpowers/specs/2026-12-06-glossary-and-pension-lab-design.md`

## Global Constraints
- 세율·한도 숫자는 `src/labs/rates.json` 한 곳(asOf "2026-12"). 연금: 연금저축 600만 원, 합계 900만 원, 총급여 5,500만 원 이하 16.5%, 넘으면 13.2%.
- 한여름 말투(친근한 존댓말 + 츤데레 한 스푼), `src/guide/banned.js` 금지어 쓰지 않기.
- 커밋은 사용자 허락 후, 푸시는 선택 질문 창 허락 후.
- 매 작업 끝에 `npm test`, `python3 -m pytest tests -q`, `python3 tools/check_pack.py invest`, `python3 build.py` 모두 통과.

## Review Focus
1. 연금 실험실 극단 값(총급여 최소·최대, 납입 0, 둘 다 최대)에서 NaN·음수 돈·null이 없다 → Task 2 (기존 `test_labs_extremes`가 LAB_IDS를 따라 자동 포함, 단위 시험 corners도 자동)
2. 총급여 정확히 5,500만 원은 16.5% → Task 1 시험
3. 사전 검색에서 빈 검색어는 전체, 대소문자·띄어쓰기 무시("etf", "주당 순이익") → Task 3 시험
4. 사전 화면 360px 가로 넘침 없음 → Task 4 브라우저 시험
5. `features.glossary` 꺼짐이면 탭 3칸 그대로 → Task 4 단위 시험

---

### Task 1: 연금 세액공제 계산
**Files:** Modify `src/labs/math.js`, `src/labs/rates.json`, `docs/research/2026-12-rates.md`; Test `tests/unit/labs_math.test.js`
**Interfaces:** Produces `pensionCredit({ salary, pension, irp, rates }) → { eligible, rate, refund, excess }` (원 단위 정수). rates 칸: `pensionCap: 6000000`, `pensionTotalCap: 9000000`, `pensionRateLow: 0.165`, `pensionRateHigh: 0.132`, `pensionSalaryLine: 55000000`.
- [ ] 실패 시험: (4천만, 600만, 300만) → eligible 9,000,000, rate 0.165, refund 1,485,000, excess 0 · (6천만, 800만, 0) → eligible 6,000,000, rate 0.132, refund 792,000, excess 2,000,000 · (5,500만, 0, 900만) → rate 0.165, eligible 9,000,000 · (3천만, 0, 0) → 모두 0 · 음수/NaN 입력 → 유한한 0 이상.
- [ ] 실패 확인 → 구현 → 통과 → rates.json·조사 기록 갱신 → 커밋 `feat: 연금 세액공제 계산`

### Task 2: 연금 실험실 화면
**Files:** Modify `src/labs/view.js`(LAB_IDS 끝에 `"pension"`, LAB_DEFS, labResult), `tools/check_pack.py`(LAB_IDS), `data/packs/invest/ch4.json`(4-4 `lab: "pension"`), `src/guide/lines.json` 필요 없음; Test `tests/unit/labs_view.test.js`
**Interfaces:** Consumes Task 1. 입력: salary 20,000,000~150,000,000 step 5,000,000 기본 45,000,000 · pension 0~15,000,000 step 500,000 기본 4,000,000 · irp 0~15,000,000 step 500,000 기본 2,000,000. lines: 「공제 대상 금액」, 「공제율」, 「돌려받는 세금(최대)」, 「공제받지 못하는 금액」. note: "실제 환급액은 내야 할 세금(결정세액)보다 클 수 없고, 다른 공제에 따라 달라져요." asOf 표시.
- [ ] 실패 시험: LAB_IDS 6개(마지막 "pension"), 기본값 결과 「돌려받는 세금(최대)」 = "990,000원", asOf "2026년 12월 기준". 기존 극단 값 시험이 pension도 돈다.
- [ ] 실패 확인 → 구현 → 통과(브라우저 `test_labs_extremes`, 목록 5→6개로 시험 수정) → 커밋 `feat: 연금 세액공제 실험실`

### Task 3: 사전 데이터와 검색
**Files:** Create `src/glossary/terms.json`, `src/glossary/search.js`; Test `tests/unit/glossary.test.js`
**Interfaces:** `terms.json`: `[{ term, aka: string[], def, lesson, asOf? }]` 40개 안팎, 가나다순. `searchTerms(terms, query) → terms[]` (빈 검색어면 전체, 공백 제거·소문자로 term/aka/def 포함 검사, term 맞는 것이 먼저).
- [ ] 실패 시험: 빈 검색 = 전체 · "etf" → 첫 결과 term "ETF" · "주당 순이익" → EPS 포함 · 모든 lesson이 invest 팩 레슨 id · term 중복 없음 · 금지어 없음 · dateWords+숫자면 asOf 있음 · 30개 이상.
- [ ] 실패 확인 → 구현·낱말 작성(레슨 내용과 같은 뜻) → 통과 → 커밋 `feat: 용어 사전 데이터와 검색`

### Task 4: 사전 탭과 화면
**Files:** Modify `src/config.js`(features.glossary 기본 false), `src/ui/nav.js`(tabList), `src/app.js`(SCREENS.glossary, 꺼지면 home), `app.config.json`(glossary true), `src/guide/guide.js`·`lines.json`(`glossaryIntro` 3개), `src/i18n/en.json`("사전":"Glossary"), `src/style.css`, `tests/fixtures/app.features.json`; Create `src/glossary/glossary.js`; Test `tests/unit/labs_view.test.js`(tabList), `tests/unit/config.test.js`, `tests/browser_invest_test.py`
**Interfaces:** `tabList(features)` → glossary 켜짐이면 `["home","labs","glossary","settings"]`(labs 꺼지면 빠짐). 아이콘 `book-open` 새로. 화면: 검색 input#gl-q, 목록 `.gl-item` 버튼(누르면 `.gl-def` 펼침, 「관련 레슨: 2-5 제목」), 결과 없으면 「찾는 낱말이 없어요」.
- [ ] 실패 시험: config 기본 glossary false · tabList 4칸/3칸 · 브라우저: 사전 탭 → "etf" 입력 → 첫 항목 ETF → 누르면 뜻과 「관련 레슨」 → 없는 말 → 「찾는 낱말이 없어요」 · 360px fits · 콘솔 오류 없음.
- [ ] 실패 확인 → 구현 → 통과 → README·LOG 갱신 → 커밋 `feat: 용어 사전 탭`
