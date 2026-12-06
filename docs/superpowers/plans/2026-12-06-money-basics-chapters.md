# 6~9장 돈 관리·신용·월급과 세금·금융사기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 같은 팩에 6~9장(레슨 20개), 새 실험실 2개(goal, repay), 사전 낱말을 더한다.

**Architecture:** 실험실 계산은 `src/labs/math.js` 순수 함수, 화면 정의는 `view.js`의 `LAB_DEFS`/`labResult`. 레슨은 저장소 밖 생성 스크립트(`/home/claude/gen/ch6.py`…`ch9.py`, `common.py`)가 `data/packs/invest/ch6~9.json`을 쓴다. 점검기(`tools/check_pack.py`)와 앱 두 곳에 실험실 id 목록이 있다.

**Tech Stack:** 순수 JS ES 모듈(node --test), Python 점검기·빌드(pytest), Playwright 브라우저 시험.

**Spec:** `docs/superpowers/specs/2026-12-06-money-basics-chapters-design.md` · 조사: `docs/research/2026-12-money-basics.md`

## Global Constraints
- 기존 레슨 id·장 번호·1~5장 내용은 바꾸지 않는다.
- 숫자는 조사 기록의 「쓸 숫자·제도」 표에 있는 것만. 「쓰지 않을 것」은 쓰지 않는다.
- 세율·한도·요율·공제 숫자가 있는 카드·문제·요약에는 `asOf: "2026-12"`.
- `lint.banned` 낱말 금지, 권유 표현·상품 추천 금지, 참고한 책 이름·문장 금지.
- 말투: 한여름의 친근한 존댓말(카드·해설 글은 설명조 존댓말 「~해요」).
- 레슨마다 문제 6~10개, 장마다 `mode: "explain"` 2개 이상, 정답 위치 섞기.

## Review Focus
1. 실험실 경계값(수익률 0, 기간 최소, 금리 최대)에서 NaN·Infinity·음수 → Task 1·2 시험.
2. 새 dateWords(보험료율·최고금리·소득공제·요율)와 숫자가 있는데 asOf가 빠진 글 → Task 3 점검기 시험 + Task 4 `check_pack`.
3. 실험실 탭이 8개가 되어 아래 탭에 가리거나 넘침 → Task 2 브라우저 시험(`clear_of_tabbar`).
4. 사기 레슨이 수법을 자세히 가르치는 글 → Task 4 자체 검토 목록.
5. 장이 늘어 홈 「지금 할 레슨」·배지가 이상 → Task 5 전체 시험.

---

### Task 1: 실험실 계산 (goal, repay)

**Files:** Modify `src/labs/math.js` · Test `tests/unit/labs_math.test.js`

**Interfaces — Produces:**
- `goalSaving({ target: number, months: number, annualRate: number }) → { monthly, principal, gain }` (annualRate는 0.05 같은 소수, 0이면 monthly = target/months)
- `repayCompare({ principal: number, annualRate: number, years: number }) → { equal: {first, interest}, principalEven: {first, interest}, bullet: {first, interest} }` (월 단위, first는 첫 달 상환액)

- [ ] 시험: `goalSaving({target:1200000, months:12, annualRate:0})` → monthly 100000, gain 0.
- [ ] 시험: `goalSaving({target:10000000, months:24, annualRate:0.06})` monthly ≈ 10000000×0.005/((1.005)^24−1) (±1원), principal = monthly×24, gain = target − principal > 0.
- [ ] 시험: `repayCompare({principal:12000000, annualRate:0.06, years:1})` → bullet.interest 720000, principalEven.interest = 12000000×0.005×13/2 = 390000, equal.interest ≈ 393,..(공식) 그리고 principalEven < equal < bullet.
- [ ] 시험: 금리 0이면 세 방식 이자 0, equal.first = principal/n.
- [ ] 돌려서 실패 확인 → 구현 → 통과.

### Task 2: 실험실 화면·목록 (앱과 점검기)

**Files:** Modify `src/labs/view.js`, `tools/check_pack.py`(LAB_IDS) · Test `tests/unit/labs_view.test.js`, `tests/browser_invest_test.py`, `tests/check_pack_test.py`(있는 파일 이름에 맞춤)

**Interfaces — Consumes:** Task 1 함수. **Produces:** `LAB_IDS` 끝에 `"goal", "repay"`.

- [ ] 시험 고치기: 「실험실은 정확히 6개」 → 8개(id 순서 포함), 브라우저 `lab-card` 8개, LABS 목록에 두 개 추가.
- [ ] 시험: goal 기본값에서 「매달 모을 돈」 줄이 있고, 극단값 시험(기존 루프)이 새 실험실도 돈다.
- [ ] 시험: repay 결과에 세 방식 이름과 「총이자」가 있고 note에 예시 안내.
- [ ] 점검기 시험: 레슨 `lab: "goal"`이 오류 없음.
- [ ] 구현: `LAB_DEFS.goal`(target 1,000,000~100,000,000 step 1,000,000 기본 10,000,000 / months 6~120 step 6 기본 24 / rate 0~10 step 0.5 기본 3), `LAB_DEFS.repay`(principal 1,000,000~100,000,000 step 1,000,000 기본 30,000,000 / rate 1~15 step 0.5 기본 5 / years 1~10 기본 3), `labResult` 두 갈래(차트 bars).

### Task 3: 점검 낱말

**Files:** Modify `data/packs/invest/pack.json`(`lint.dateWords`에 보험료율·최고금리·소득공제·요율) · Test `tests/check_pack_test.py`

- [ ] 시험: 임시 팩에서 "보험료율 9.5%" 카드에 asOf가 없으면 오류(기존 dateWords 시험 방식 그대로).
- [ ] pack.json에 낱말 추가, `check_pack invest` 오류 0 유지.

### Task 4: 6~9장 레슨 쓰기 (생성 파일, TDD 예외)

**Files:** Create `/home/claude/gen/ch6.py`~`ch9.py`, Modify `/home/claude/gen/common.py`(SOURCES에 공식 출처 추가) → 쓰는 파일 `data/packs/invest/ch6~9.json`, `pack.json`(chapters 6~9, sources)

- [ ] common.py SOURCES에 추가: `mohw-nps-2026`, `nhis-2026`, `law-card`(조특법 126조의2), `easylaw-withdraw`(청약철회), `law-fcpa47`(위법계약해지), `fsc-fcpa`(금소법 중요사항), `ccrs-adjust`(신복위 채무조정), `kr-debtor-agent`(채무자대리인), `kr-phishing`(보이스피싱 대처), `fss-app-warning`(앱 설치 요구 경보), `fsc-advisory`(유사투자자문), `fiu-vasp`(가상자산사업자), `credit-score`(신용평가회사 공시), 그 밖은 `notes`(개념).
- [ ] 장마다 레슨 5개, 레슨당 카드 3~5장·문제 6~8개, 장마다 explain 2개 이상(서로 다른 레슨), 6-1 `lab:"goal"`, 7-2 `lab:"repay"`, 숫자 있는 레슨은 `date_lessons`로 asOf.
- [ ] pack.json `chapters`에 6~9 추가, `version` 오늘 날짜.
- [ ] 자체 검토: 숫자마다 조사 표와 대조, 사기 레슨은 "알아보기·피하기·신고"만, 상품명 없음.
- [ ] 확인: `python3 tools/check_pack.py invest` → `오류 0 · 경고 0`.

### Task 5: 사전·문서·전체 확인

**Files:** Modify `src/glossary/terms.json`, `README.md`, `README.en.md`, `CLAUDE.md`(실험실 id 목록), `LOG.md` · Test `tests/unit/glossary.test.js`(낱말 수 시험이 있으면 고침)

- [ ] 사전 낱말 15개 안팎 추가(순자산, 현금흐름, 비상금, 신용점수, 원리금균등상환, 원금균등상환, 만기일시상환, 리볼빙, 채무조정, 법정 최고금리, 원천징수(있으면 건너뜀), 소득공제, 세액공제(있으면 건너뜀), 청약철회권, 위법계약해지권, 유사투자자문업, 지급정지). 숫자 있는 뜻에는 asOf. 관련 레슨 id 연결.
- [ ] README 숫자(장·레슨·실험실·낱말 수) 갱신, CLAUDE.md 실험실 id 목록, LOG.
- [ ] 전체: `npm test`, `python3 -m pytest tests -q`, `python3 tools/check_pack.py invest`, `python3 build.py` 모두 통과.
- [ ] 최종 검토(새 눈) 뒤 커밋·푸시는 선택 질문 창으로 여쭙는다.
