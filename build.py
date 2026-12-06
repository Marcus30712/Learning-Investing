#!/usr/bin/env python3
"""배포 빌드: src/를 HTML 한 장(dist/index.html)으로 합치고, 회사 자료를 장 파일로 내보낸다.

    python3 build.py                                   # 배포용 → dist/
    python3 build.py --out 다른/폴더                    # 다른 폴더에
    python3 build.py --packs-dir 다른/팩/폴더           # 회사 자료를 다른 폴더에서(기본 data/packs)
    python3 build.py --config 다른/app.config.json      # 다른 설정 파일로(시험용)

쓰기 전에 out 폴더에서 빌드가 만드는 것(index.html, manifest.webmanifest, sw.js, icons/, packs/)만 지운다.

결과물 (out 폴더):
  index.html                       CSS·앱·설정·레슨 목록이 들어간 한 장. 외부 <script src> 없음
                                   window.APP_CONFIG, APP_VERSION(package.json), APP_PACK_INDEX(레슨 목록),
                                   APP_CHAPTER_FILES({회사: {"ch1.json": "packs/회사/ch1-<지문>.json"}}), APP_I18N_EN
  packs/<회사>/chN-<지문>.json      장 하나의 레슨 전체. 지문 = 파일 내용 sha256 앞 8자(같은 내용 → 같은 이름)
  manifest.webmanifest             홈 화면 앱 설명(이름·색은 app.config.json에서)
  icons/*.png                      iconText 글자 아이콘, 또는 iconImage 그림 아이콘(tools/icon.py)
  sw.js                            서비스 작업자(장 파일을 모두 미리 받아 오프라인에서도 레슨이 열림)

규칙
- 넣을 회사: data/packs/ 아래 pack.json이 있는 폴더. 예시가 아닌 회사가 하나라도 있고 keepExample이 거짓이면
  "example": true 회사를 뺀다(앱의 visiblePacks와 같은 규칙).
- 넣을 회사마다 먼저 점검기(tools/check_pack.py)를 돌린다. 오류가 하나라도 있으면 아무것도 쓰지 않고 멈춘다(종료 코드 1).
- 레슨 목록은 앱과 같은 함수(src/pack/packs.js의 makePackIndex)를 node로 불러 만든다.
- 앱(src/app.js)과 CSS는 esbuild로 묶고 줄인다(IIFE, es2022·safari16).
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
TARGET = ["es2022", "safari16"]
OWNED = ("index.html", "manifest.webmanifest", "sw.js", "icons", "packs", "art")
ART_DIR = os.path.join(ROOT, "art")
FILE_RE = re.compile(r"^[A-Za-z0-9_-]+\.json$")

sys.path.insert(0, os.path.join(ROOT, "tools"))
from check_pack import check_pack  # noqa: E402
import icon  # noqa: E402

# esbuild를 JS API로 불러 앱과 CSS를 글자로 받는다
NODE_BUNDLE = r"""
const [esbuildPath, argsJson] = process.argv.slice(1);
const esbuild = (await import(esbuildPath)).default;
const a = JSON.parse(argsJson);
const common = { bundle: true, minify: true, write: false, target: a.target, legalComments: "none", logLevel: "warning", charset: "utf8" };
const app = await esbuild.build({ ...common, entryPoints: [a.app], format: "iife" });
const css = await esbuild.build({ ...common, entryPoints: [a.css], loader: { ".css": "css" } });
process.stdout.write(JSON.stringify({ app: app.outputFiles[0].text, css: css.outputFiles[0].text }));
"""

# 앱과 같은 함수로 설정을 다듬고(loadConfig) 레슨 목록을 만든다(makePackIndex). 입력은 표준 입력의 JSON
NODE_INDEX = r"""
const [configUrl, packsUrl] = process.argv.slice(1);
const { loadConfig } = await import(configUrl);
const { makePackIndex } = await import(packsUrl);
let text = "";
for await (const chunk of process.stdin) text += chunk;
const input = JSON.parse(text);
process.stdout.write(JSON.stringify({ config: loadConfig(input.config), index: makePackIndex(input.packs) }));
"""


def fail(msg):
    sys.stderr.write("build: " + msg + "\n")
    raise SystemExit(1)


def need_node():
    if not shutil.which("node"):
        fail("node를 찾지 못했어요. Node.js 18 이상을 설치한 뒤 다시 해 주세요(esbuild가 node로 돌아요).")
    if not os.path.exists(os.path.join(ROOT, "node_modules", "esbuild", "lib", "main.js")):
        fail("node_modules/esbuild가 없어요. 먼저 npm install 을 해 주세요.")


def read_json(path, what):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        fail("%s을(를) 읽지 못했어요: %s (%s)" % (what, path, e))


def js_value(v):
    """<script> 안에 넣을 수 있는 JSON 값. < 는 \\u003c 로(글 안의 </script> 가 태그를 닫지 않게)"""
    return (json.dumps(v, ensure_ascii=False, separators=(",", ":"))
            .replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def html_text(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def inline_script(code):
    # 문자열·템플릿·정규식 안의 </script 는 <\/script 로 바꿔도 뜻이 같다
    return re.sub(r"</(script)", r"<\\/\1", code, flags=re.I)


def replace_block(html, name, new):
    start, end = "<!-- APP:%s -->" % name, "<!-- /APP:%s -->" % name
    i, j = html.find(start), html.find(end)
    if i < 0 or j < 0:
        fail("src/index.html에 %s 표시가 없어요" % name)
    return html[:i] + new + html[j + len(end):]


def check_output(html):
    """한 장짜리 결과에 바깥 파일을 부르는 script·stylesheet가 남지 않았는지 확인한다"""
    if re.search(r"<script\b[^>]*\ssrc\s*=", html, re.I):
        fail("결과물에 외부 <script src>가 남았어요")
    if re.search(r"<link\b[^>]*rel\s*=\s*[\"']?stylesheet", html, re.I):
        fail('결과물에 <link rel="stylesheet">가 남았어요(CSS는 안에 넣어야 해요)')


# ---------------------------------------------------------------- 회사 고르기·점검

def pack_folders(packs_dir):
    if not os.path.isdir(packs_dir):
        return []
    return sorted(d for d in os.listdir(packs_dir) if os.path.isfile(os.path.join(packs_dir, d, "pack.json")))


def is_example(packs_dir, slug):
    try:
        with open(os.path.join(packs_dir, slug, "pack.json"), encoding="utf-8") as f:
            pack = json.load(f)
    except (OSError, ValueError):
        return False
    return isinstance(pack, dict) and pack.get("example") is True


def choose_packs(packs_dir, keep_example):
    """넣을 회사 폴더 이름. 규칙은 src/appstate.js의 visiblePacks와 같다:
    keepExample이거나 예시가 아닌 회사가 없으면 전부, 아니면 예시를 뺀다"""
    slugs = pack_folders(packs_dir)
    flags = {s: is_example(packs_dir, s) for s in slugs}
    if keep_example or not any(not f for f in flags.values()):
        return slugs
    return [s for s in slugs if not flags[s]]


def check_all(packs_dir, slugs):
    """넣을 회사마다 점검기. 오류가 있으면 보고를 찍고 멈춘다"""
    bad = []
    for slug in slugs:
        rep = check_pack(os.path.join(packs_dir, slug))
        if rep.errors:
            bad.append((slug, rep))
    if not bad:
        return
    lines = ["회사 자료에 오류가 있어 빌드를 멈췄어요. 고친 뒤 다시 해 주세요.",
             "(python3 tools/check_pack.py <폴더> 로 따로 점검할 수 있어요)"]
    for slug, rep in bad:
        lines.append("")
        lines.append("[%s] 오류 %d개" % (slug, len(rep.errors)))
        lines += ["  오류 " + e for e in rep.errors]
    sys.stderr.write("\n".join(lines) + "\n")
    raise SystemExit(1)


def chapter_files(packs_dir, slugs):
    """회사마다 장 파일을 줄인 JSON으로 → 이름에 지문.
    돌려줌: raws([{pack, chapters}]), files({회사: {원래 이름: 새 이름}}), bodies({새 이름: 바이트})"""
    raws, files, bodies = [], {}, {}
    for slug in slugs:
        pack = read_json(os.path.join(packs_dir, slug, "pack.json"), "pack.json")
        chapters = []
        files[slug] = {}
        for c in pack.get("chapters") or []:
            name = c.get("file") if isinstance(c, dict) else None
            if not isinstance(name, str) or not FILE_RE.match(name):
                fail("[%s] 장 파일 이름이 이상해요: %r (예: ch1.json)" % (slug, name))
            data = read_json(os.path.join(packs_dir, slug, name), "장 파일")
            body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            out_name = "packs/%s/%s-%s.json" % (slug, name[:-len(".json")], hashlib.sha256(body).hexdigest()[:8])
            files[slug][name] = out_name
            bodies[out_name] = body
            chapters.append(data)
        raws.append({"pack": pack, "chapters": chapters})
    return raws, files, bodies


# ---------------------------------------------------------------- node 부르기

def node(script, args, stdin=None, what="node"):
    r = subprocess.run(["node", "--input-type=module", "-e", script, *args], cwd=ROOT,
                       input=stdin, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr)
        fail(what + " 실패")
    if r.stderr.strip():
        sys.stderr.write(r.stderr)
    return json.loads(r.stdout)


def make_index(config_raw, raws):
    return node(NODE_INDEX, ["file://" + os.path.join(SRC, "config.js"), "file://" + os.path.join(SRC, "pack", "packs.js")],
                stdin=json.dumps({"config": config_raw, "packs": raws}, ensure_ascii=False), what="레슨 목록 만들기")


def bundle():
    args = {"app": os.path.join(SRC, "app.js"), "css": os.path.join(SRC, "style.css"), "target": TARGET}
    esb = os.path.join(ROOT, "node_modules", "esbuild", "lib", "main.js")
    return node(NODE_BUNDLE, ["file://" + esb, json.dumps(args)], what="esbuild")


# ---------------------------------------------------------------- 합치기

CONFIG = """<script>
window.APP_CONFIG = {config};
window.APP_VERSION = {version};
window.APP_PACK_INDEX = {index};
window.APP_CHAPTER_FILES = {files};
window.APP_I18N_EN = {en};
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {{
  // 새 판의 작업자가 이 페이지를 맡으면 한 번만 다시 읽는다(옛 판 화면이 지워진 장 파일을 찾지 않게).
  // 처음 설치(맡던 작업자가 없음) 때는 다시 읽지 않는다.
  var hadController = !!navigator.serviceWorker.controller, reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", function () {{
    if (!hadController) {{ hadController = true; return; }}
    if (reloading) return;
    reloading = true;
    location.reload();
  }});
  window.addEventListener("load", function () {{
    navigator.serviceWorker.register("sw.js").catch(function (e) {{ console.warn("sw", e); }});
  }});
}}
</script>"""

HEAD_LINKS = """<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">"""


def make_html(config_raw, cfg, version, index, files, en, b):
    with open(os.path.join(SRC, "index.html"), encoding="utf-8") as f:
        html = f.read()
    html, n = re.subn(r"<title>.*?</title>", lambda m: "<title>%s</title>" % html_text(cfg["name"]), html, count=1)
    if not n:
        fail("src/index.html에 <title>이 없어요")
    html = re.sub(r'<link rel="icon" href="data:,">\n?', "", html, count=1)
    html = html.replace("</title>\n", "</title>\n" + HEAD_LINKS + "\n", 1)
    if "<!-- APP:CONFIG -->" not in html:
        fail("src/index.html에 CONFIG 표시가 없어요")
    config = CONFIG.format(config=js_value(config_raw), version=js_value(version), index=js_value(index),
                           files=js_value(files), en=js_value(en))
    html = html.replace("<!-- APP:CONFIG -->", config, 1)
    html = replace_block(html, "STYLE", "<style>" + b["css"].replace("</", "<\\/") + "</style>")
    html = replace_block(html, "SCRIPT", "<script>" + inline_script(b["app"]) + "</script>")
    check_output(html)
    return html


def copy_art(out):
    """art/<묶음>/*.webp(안내 캐릭터 그림)을 out/art/로 복사하고 상대 경로 목록을 돌려준다. 원본 시트(png)는 빼고."""
    files = []
    if not os.path.isdir(ART_DIR):
        return files
    for sub in sorted(os.listdir(ART_DIR)):
        src = os.path.join(ART_DIR, sub)
        if not os.path.isdir(src):
            continue
        for name in sorted(os.listdir(src)):
            if not name.endswith(".webp"):
                continue
            os.makedirs(os.path.join(out, "art", sub), exist_ok=True)
            shutil.copyfile(os.path.join(src, name), os.path.join(out, "art", sub, name))
            files.append(f"art/{sub}/{name}")
    return files


def clean(out):
    for name in OWNED:
        p = os.path.join(out, name)
        if os.path.isdir(p):
            shutil.rmtree(p)
        elif os.path.exists(p):
            os.remove(p)


def build(out, packs_dir, config_path):
    need_node()
    icon.find_font()  # 한글 글꼴이 없으면 아무것도 쓰기 전에 멈춘다
    config_raw = read_json(config_path, "설정 파일")
    if not isinstance(config_raw, dict):
        fail("설정 파일 최상위가 객체가 아니에요: " + config_path)
    version = read_json(os.path.join(ROOT, "package.json"), "package.json").get("version")
    if not isinstance(version, str) or not version:
        fail("package.json에 version이 없어요")
    en = read_json(os.path.join(SRC, "i18n", "en.json"), "영어 화면 문구")

    slugs = choose_packs(packs_dir, config_raw.get("keepExample") is True)
    check_all(packs_dir, slugs)
    raws, files, bodies = chapter_files(packs_dir, slugs)
    made = make_index(config_raw, raws)
    cfg, index = made["config"], made["index"]
    if [p["id"] for p in index] != slugs:
        fail("레슨 목록에서 빠진 회사가 있어요(pack.json의 id·name을 확인해 주세요)")
    b = bundle()
    html = make_html(config_raw, cfg, version, index, files, en, b)

    os.makedirs(out, exist_ok=True)
    clean(out)
    data = html.encode("utf-8")
    with open(os.path.join(out, "index.html"), "wb") as f:
        f.write(data)
    for name, body in sorted(bodies.items()):
        os.makedirs(os.path.dirname(os.path.join(out, name)), exist_ok=True)
        with open(os.path.join(out, name), "wb") as f:
            f.write(body)

    icon_image = cfg.get("iconImage") or ""
    if icon_image and not os.path.isfile(os.path.join(ROOT, icon_image)):
        fail(f"app.config.json의 iconImage 그림이 없어요: {icon_image}")
    icons = icon.render(out, cfg["iconText"], cfg["color"], os.path.join(ROOT, icon_image) if icon_image else None)
    manifest = read_json(os.path.join(ROOT, "manifest.webmanifest"), "manifest.webmanifest")
    manifest.update({"name": cfg["name"], "short_name": cfg["name"], "description": cfg["tagline"],
                     "lang": cfg["lang"], "theme_color": cfg["color"], "icons": icons})
    man_body = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with open(os.path.join(out, "manifest.webmanifest"), "wb") as f:
        f.write(man_body)

    feats = config_raw.get("features") if isinstance(config_raw.get("features"), dict) else {}
    art_files = copy_art(out) if feats.get("guide") is True else []  # 안내 캐릭터를 켠 앱만 표정 그림을 싣는다
    if icon_image and icon_image not in art_files:  # 왼쪽 위 박스 그림은 늘 싣는다
        os.makedirs(os.path.dirname(os.path.join(out, icon_image)), exist_ok=True)
        shutil.copyfile(os.path.join(ROOT, icon_image), os.path.join(out, icon_image))
        art_files.append(icon_image)
    icon_files = icon.files() + art_files
    app_files = ["./", "index.html", "manifest.webmanifest"] + icon_files
    chapter_list = sorted(bodies)
    h = hashlib.sha256(data)
    for name in chapter_list:
        h.update(name.encode("utf-8"))
        h.update(bodies[name])
    h.update(man_body)
    for rel in icon_files:
        with open(os.path.join(out, rel), "rb") as f:
            h.update(f.read())
    with open(os.path.join(ROOT, "sw.js"), encoding="utf-8") as f:
        sw = f.read()
    sw = (sw.replace("__APP_ID__", cfg["id"]).replace("__APP_VERSION__", version)
            .replace("__APP_HASH__", h.hexdigest()[:10])
            .replace("__APP_FILES__", json.dumps(app_files))
            .replace("__APP_CHAPTER_FILES__", json.dumps(chapter_list)))
    if "__APP_" in sw:
        fail("sw.js에 채우지 못한 자리 표시가 남았어요")
    with open(os.path.join(out, "sw.js"), "w", encoding="utf-8") as f:
        f.write(sw)

    print("dist: %s" % out)
    print("판 %s, 회사 %d곳 (%s)" % (version, len(slugs), ", ".join(slugs) or "없음"))
    print("index.html %.1f KB (앱 %.1f KB, CSS %.1f KB)" % (len(data) / 1024, len(b["app"].encode()) / 1024,
                                                         len(b["css"].encode()) / 1024))
    print("장 파일 %d개, %.1f KB" % (len(chapter_list), sum(len(v) for v in bodies.values()) / 1024))
    if not slugs:
        print("주의: 회사 자료가 없어요. 앱은 「아직 회사 자료가 없어요」 화면을 보여요.")


def main():
    ap = argparse.ArgumentParser(description="배포 빌드 → dist/")
    ap.add_argument("--out", default=os.path.join(ROOT, "dist"))
    ap.add_argument("--packs-dir", default=os.path.join(ROOT, "data", "packs"), help="회사 자료 폴더(기본 data/packs)")
    ap.add_argument("--config", default=os.path.join(ROOT, "app.config.json"), help="설정 파일(기본 app.config.json)")
    a = ap.parse_args()
    build(os.path.abspath(a.out), os.path.abspath(a.packs_dir), os.path.abspath(a.config))


if __name__ == "__main__":
    main()
