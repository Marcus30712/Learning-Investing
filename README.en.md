# Hanyeoreum & Investing (한여름과 투자)

[한국어](README.md)

### ▶ [Play now](https://marcus30712.github.io/Learning-Investing/)

<p align="center"><img src="docs/img/card-en-01.png" alt="Card 1: Money basics, five minutes a day — from investing to budgets, loans, tax and fraud" width="100%"></p>
<p align="center"><img src="docs/img/card-en-02.png" alt="Card 2: Nine chapters, the big picture — 49 lessons, 302 questions, 74 glossary terms" width="49%"> <img src="docs/img/card-en-03.png" alt="Card 3: Move the numbers — eight labs (compounding, DCA vs lump sum, leveraged ETF decay, loss recovery, ISA vs taxable account, pension tax credit, savings goal, repayment methods)" width="49%"><br><img src="docs/img/card-en-04.png" alt="Card 4: Glossary, explain it to a coworker, as of December 2026" width="49%"> <img src="docs/img/card-en-05.png" alt="Card 5: Just one lesson today — link and Add to Home Screen, not investment advice" width="49%"></p>

A mobile app that teaches **investing and money basics** to busy office workers in Korea, five to ten minutes a day, guided by the character Hanyeoreum. Lessons are in Korean.

> This app is for learning only. It is not investment advice; you are responsible for your own investment results.

## How to use

- Open it on your phone and choose **Add to Home Screen** to use it like an app. It works offline.
- Progress stays on this device. Move it with **Export save** and **Import** in Settings.
- If you see an old version, tap **Get the latest update** in Settings.
- Put the XP you earn into **Baskets** (bottom tab). It is a made-up market that moves each day; your level stays the same.

<details>
<summary><b>Chapters</b> (9 chapters · 49 lessons)</summary>

1. Why invest · 2. What to buy · 3. How to buy · 4. Where to hold it · 5. Building cash flow · 6. Money basics · 7. Credit and loans · 8. Pay, tax and insurance · 9. Stopping financial fraud

</details>

<details>
<summary><b>For developers</b></summary>

- Preview: `npm ci && python3 tools/dev.py`, then open http://127.0.0.1:8765/
- Checks: `python3 tools/check_pack.py invest` · `npm test` · `python3 build.py`
- Pushing to `main` builds and publishes to GitHub Pages via GitHub Actions.

</details>

Built on [Learning App Template](https://github.com/Fullcharge13/Learning-App-Template). Code under the MIT License (`LICENSE`).

Lesson content (`data/`), Hanyeoreum artwork (`art/`) and card news images (`docs/img/card-*`) are not covered by the MIT License.
Copyright (c) 2026 Marcus30712. All rights reserved.
