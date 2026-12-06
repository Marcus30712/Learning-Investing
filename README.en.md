# Hanyeoreum & Investing (한여름과 투자)

[한국어](README.md)

### ▶ [Play now](https://marcus30712.github.io/Learning-Investing/)

A mobile learning web app that teaches investing basics to busy office workers in Korea, guided by the character Hanyeoreum. Lessons are in Korean.

> This app is for learning only. It is not investment advice; you are responsible for your own investment results.

- 5 chapters, 29 lessons: why invest, what to buy (indexes, ETFs, sectors, taxes, currency), how to buy (dollar-cost averaging, staying calm, leveraged ETF risk), where to hold it (ISA, retirement and pension accounts, parking accounts), and building cash flow (dividends, buybacks, REITs, covered calls, bonds, retirement withdrawals).
- 6 labs with sliders: compounding, DCA vs lump sum, leveraged ETF decay, loss recovery, ISA vs taxable account tax, pension tax credit.
- A searchable glossary tab with 48 terms.
- Tax and limit figures are marked "as of December 2026".

Preview: `npm ci && python3 tools/dev.py`, then open http://127.0.0.1:8765/.
Checks: `python3 tools/check_pack.py invest`, `npm test`, `python3 build.py`.

Built on [Learning App Template](https://github.com/Fullcharge13/Learning-App-Template). Code under the MIT License.
