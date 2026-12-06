# 개발 안내

앱 엔진을 고치거나 시험을 돌릴 때 보는 문서입니다. 회사를 추가하는 것만이라면 [README](../README.md)로 충분해요.

## 준비물

| 무엇 | 왜 |
|---|---|
| Python 3.10 이상 | 미리 보기 서버, 점검기, 빌드 |
| Node.js 18 이상 | 단위 시험(`npm test`), 빌드(esbuild) |
| `npm install` | esbuild 설치 |
| `pip install -r requirements-dev.txt` | pytest, Playwright(브라우저 시험), Pillow(아이콘) |
| `python3 -m playwright install chromium` | 브라우저 시험용 크로미움 |
| 한글 글꼴 | 빌드할 때 아이콘 글자를 그림(예: 우분투 `sudo apt-get install fonts-nanum`) |

## 명령

```bash
python3 tools/dev.py                      # 미리 보기(빌드 없이) → http://127.0.0.1:8765/
python3 tools/dev.py --port 9000          # 다른 포트
python3 tools/dev.py --packs-dir 폴더      # 다른 회사 자료 폴더로
python3 tools/dev.py --config 설정.json    # 다른 설정 파일로

python3 tools/check_pack.py example-co    # 회사 팩 점검(slug 또는 폴더 경로). 오류가 있으면 종료 코드 1
npm test                                  # 단위 시험(node --test)
python3 -m pytest tests -q                # 점검기·빌드·브라우저 시험

python3 build.py                          # 배포 빌드 → dist/
python3 build.py --out 폴더 --packs-dir 폴더 --config 설정.json
```

## 폴더

```
app.config.json        앱 이름·색·아이콘 글자·언어·keepExample
CLAUDE.md              Claude가 따르는 변환 안내서(팩 형식 요약 포함)
inbox/<회사>/           원본 자료(git에 올리지 않음)
data/packs/<회사>/      pack.json, ch1.json … (git에 올림)
src/                   앱(ES 모듈, 빌드 도구 없이 브라우저에서 바로 열림)
  config.js            설정 읽기
  core/                날짜·연속 기록·레벨·섞기·조사·화면 문구·효과음
  pack/                팩 불러오기·형식 검사·장 단위 잠금·「새 내용」 점
  lesson/              레슨 흐름(설명 카드 → 문제 → 틀린 문제 다시 → 말해 보기)
  reward/              XP·퀘스트·배지
  save/                저장·저장 보호·내보내기/가져오기
  ui/                  화면
  i18n/en.json         영어 화면 문구
tools/dev.py           미리 보기 서버
tools/check_pack.py    회사 팩 점검기
tools/icon.py          아이콘 PNG 만들기
build.py               배포 빌드
sw.js                  오프라인용 서비스 작업자(빌드가 값을 채움)
.github/workflows/pages.yml   main에 올리면 빌드해서 GitHub Pages에 공개
tests/unit/            단위 시험(node)
tests/*_test.py        점검기·빌드·브라우저 시험(pytest)
```

## 빌드 결과(dist/)

- `index.html` 한 장에 앱·CSS·설정·레슨 목록이 모두 들어간다(외부 스크립트 없음).
- `packs/<회사>/chN-<지문>.json`: 장 파일. 내용이 같으면 이름도 같다.
- `manifest.webmanifest`, `icons/`, `sw.js`: 홈 화면 추가와 오프라인.
- 넣을 회사마다 점검기를 먼저 돌리고, 오류가 하나라도 있으면 아무것도 쓰지 않고 멈춘다.
- 예시가 아닌 회사가 하나라도 있고 `keepExample`이 거짓이면 예시 회사(`"example": true`)를 뺀다.

## 공개(GitHub Pages)

`.github/workflows/pages.yml`이 `main`에 올릴 때마다 `npm ci` → `pip install Pillow` → 한글 글꼴 설치 → `python3 build.py`를 하고 `dist/`를 공개한다.
저장소 Settings → Pages → Source를 **GitHub Actions**로 한 번 바꿔 두어야 한다.

## 저장

- localStorage 한 칸, 열쇠는 `<app.config.json의 id>.save`. `id`를 바꾸면 이전 진도를 못 찾는다.
- 회사별 진도는 `packs.<회사 id>` 아래에 따로. 사라진 회사의 진도 칸은 지우지 않고 보관한다.

## 알아 둘 점

- 화면 문구는 한국어가 원문이고 `src/i18n/en.json`에 영어를 둔다. 문구를 더하면 영어도 더한다.
- `tests/unit/branding.test.js`가 `src/`에 다른 앱 이름이 남지 않았는지 본다.
- 점검기 규칙(`tools/check_pack.py`)과 앱의 형식 검사(`src/pack/schema.js`)는 같아야 한다. 하나를 바꾸면 둘 다 바꾼다.
- 시험은 사용자가 고치는 `data/packs/`와 `app.config.json`에 기대지 않는다. 예시 회사 사본은 `tests/fixtures/packs-example/`, 시험용 설정은 `tests/fixtures/app.config.json`에 있다. 회사를 더하거나 앱 이름을 바꿔도 시험은 그대로 통과해야 한다. 예외 하나: `tests/check_pack_test.py`는 `data/packs/`의 회사 팩마다 점검기 오류가 없는지 본다(내용 점검).
