# 한여름과 투자

[English](README.en.md)

### ▶ [바로 플레이하기](https://marcus30712.github.io/Learning-Investing/)

<p align="center"><img src="docs/img/card-ko-01.png" alt="카드 1: 돈 공부, 하루 5분이면 충분해요 — 투자부터 예산·대출·연말정산·사기 막기까지" width="100%"></p>
<p align="center"><img src="docs/img/card-ko-02.png" alt="카드 2: 아홉 장이면 돈의 큰 그림이 보여요 — 레슨 49 · 문제 302 · 용어 사전 74" width="49%"> <img src="docs/img/card-ko-03.png" alt="카드 3: 숫자를 움직여 보세요 — 실험실 8개(복리, 적립식 vs 한 번에, 레버리지, 손실 회복, ISA vs 일반 계좌 세금, 연금 세액공제, 목표 금액 모으기, 상환 방식 비교)" width="49%"><br><img src="docs/img/card-ko-04.png" alt="카드 4: 용어 사전, 동료에게 설명해 보기, 2026년 12월 기준 표시" width="49%"> <img src="docs/img/card-ko-05.png" alt="카드 5: 오늘은 한 레슨만 — 주소와 홈 화면에 추가, 투자 권유 아님" width="49%"></p>

직장인을 위한 **투자·돈 관리 기초 학습 앱**이에요. 안내 캐릭터 한여름과 하루 5~10분, 휴대폰으로 공부해요.

> 이 앱은 공부용이에요. 투자 권유가 아니고, 투자 결과의 책임은 본인에게 있어요.

## 쓰는 법

- 휴대폰에서 열고 **홈 화면에 추가**하면 앱처럼 쓸 수 있어요. 인터넷이 끊겨도 열려요.
- 진도는 이 기기에만 저장돼요. 다른 기기로는 설정의 **저장 내보내기·가져오기**로 옮겨요.
- 예전 판으로 보이면 설정의 **새 업데이트 받기**를 눌러요.
- 공부해서 모은 XP는 아래 탭 **바구니**에 넣어 볼 수 있어요. 지어낸 시장이라 하루마다 값이 오르내리고, 넣어도 레벨은 그대로예요.

<details>
<summary><b>장 목록 보기</b> (9장 · 49레슨)</summary>

| 장 | 내용 |
|---|---|
| 1. 왜 투자하나 | 물가와 예금, 복리와 72의 법칙, 손실의 비대칭, 주식의 뜻, 미국 시장의 강점과 한계 |
| 2. 무엇을 사나 | 지수와 S&P500, 펀드와 지수 비교, ETF, 11개 섹터, 기본 숫자(시가총액·EPS·PER), ETF 세금 차이, 환노출·환헷지 |
| 3. 어떻게 사나 | 적립식 투자, 흔들릴 때 버티는 법, 레버리지 ETF의 위험, 투자 원칙, 충동 매매 줄이기 |
| 4. 어디에 담나 | ISA, ISA에 담을 것, 퇴직연금 DB·DC·IRP, 연금저축과 IRP, 파킹통장·CMA·MMF |
| 5. 현금 흐름 만들기 | 배당 용어, 배당 귀족, 자사주 소각, 리츠, 커버드콜 ETF, 채권, 은퇴 후 꺼내 쓰기 |
| 6. 돈 관리 기초 | 재무목표 적기, 자산·부채·순자산, 돈의 흐름, 예산과 지출 기록, 비상금과 종잣돈 |
| 7. 신용과 대출 | 신용점수, 상환 방식 세 가지, 마이너스통장·할부·리볼빙, 채무조정, 불법 추심 대응 |
| 8. 월급·세금·보험 | 4대 보험과 원천징수, 소득공제와 세액공제, 보험의 기본, 보험 들기 전 확인할 것, 투자성향과 금융소비자의 권리 |
| 9. 금융사기 막기 | 보이스피싱·스미싱, 앱 설치 요구, 리딩방, 가짜 코인, 피해 직후 할 일 |

</details>

<details>
<summary><b>만드는 사람용</b></summary>

- 미리 보기: `npm ci` 뒤 `python3 tools/dev.py` → 브라우저에서 http://127.0.0.1:8765/
- 레슨은 `data/packs/invest/ch1.json` … `ch9.json`, 세율·한도는 `src/labs/rates.json`에 있어요. 글쓰기 규칙은 `CLAUDE.md`, 조사 기록은 `docs/research/`에 있어요.
- 고친 뒤 확인: `python3 tools/check_pack.py invest` · `npm test` · `python3 build.py`
- `main`에 올리면 GitHub Actions가 빌드해서 GitHub Pages로 공개해요.

</details>

[Learning App Template](https://github.com/Fullcharge13/Learning-App-Template)을 바탕으로 만들었어요. 코드는 MIT 라이선스예요(`LICENSE`).

레슨 내용(`data/`), 한여름 그림(`art/`), 카드뉴스(`docs/img/card-*`)는 MIT 라이선스에 들어가지 않아요.
Copyright (c) 2026 Marcus30712. All rights reserved.
