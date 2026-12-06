#!/usr/bin/env python3
"""앱 아이콘 만들기: 강조색 바탕에 글자 하나(app.config.json의 iconText), 또는 그림 하나(iconImage). Pillow를 쓴다.

    python3 tools/icon.py <out 폴더> <글자> <#색>      out/icons/ 에 PNG를 만든다

만드는 파일(out/icons/):
  icon-192.png, icon-512.png            보통 아이콘(모서리가 둥근 사각형)
  icon-maskable-512.png                 안드로이드가 모양을 잘라 쓰는 아이콘(꽉 찬 사각형, 글자는 안전 영역 안)
  apple-touch-icon.png (180×180)        아이폰 홈 화면(꽉 찬 사각형, 모서리는 아이폰이 깎음)

한글 글자를 그리려면 한글 글꼴이 있어야 한다. fc-list로 찾고, 없으면 알기 쉬운 오류로 멈춘다.
"""
import os
import shutil
import subprocess
import sys

ICONS = [
    # (파일, 크기, 종류, manifest에 넣을지)
    ("icons/icon-192.png", 192, "any", True),
    ("icons/icon-512.png", 512, "any", True),
    ("icons/icon-maskable-512.png", 512, "maskable", True),
    ("icons/apple-touch-icon.png", 180, "full", False),
]

# fc-list가 없을 때 찾아볼 흔한 자리(리눅스·맥·윈도)
FALLBACK_FONTS = [
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "/Library/Fonts/AppleGothic.ttf",
    "C:\\Windows\\Fonts\\malgunbd.ttf",
    "C:\\Windows\\Fonts\\malgun.ttf",
]


class FontMissing(SystemExit):
    pass


def _fc_fonts():
    """fc-list로 한글 글꼴 목록: [(파일, 번호, 이름, 굵기)]"""
    if not shutil.which("fc-list"):
        return []
    try:
        r = subprocess.run(["fc-list", "-f", "%{file}|%{index}|%{family}|%{style}\n", ":lang=ko"],
                           capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.SubprocessError):
        return []
    out = []
    for line in r.stdout.splitlines():
        parts = line.split("|")
        if len(parts) != 4 or not os.path.isfile(parts[0]):
            continue
        try:
            idx = int(parts[1] or 0)
        except ValueError:
            idx = 0
        out.append((parts[0], idx, parts[2], parts[3]))
    return out


def _score(font):
    path, _, family, style = font
    s = 0
    if "KR" in family or "Korean" in family or "Gothic" in family or "Nanum" in path:
        s += 4
    if "Sans" in family or "Gothic" in family:
        s += 2
    if "Bold" in style and "Semi" not in style and "Extra" not in style:
        s += 3
    if "Serif" in family or "Mono" in family:
        s -= 3
    return s


def find_font():
    """(글꼴 파일, ttc 번호). 없으면 FontMissing"""
    fonts = _fc_fonts()
    if fonts:
        best = max(fonts, key=_score)
        return best[0], best[1]
    for p in FALLBACK_FONTS:
        if os.path.isfile(p):
            return p, 0
    raise FontMissing(
        "아이콘을 만들 한글 글꼴을 찾지 못했어요.\n"
        "  - 리눅스: sudo apt install fonts-noto-cjk  (또는 fonts-nanum)\n"
        "  - 맥·윈도: 보통 이미 있어요. fc-list :lang=ko 로 확인해 보세요.")


def _ink(hex_color):
    """바탕색 위에 읽기 좋은 글자색(밝은 바탕이면 진한 글자)"""
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return (17, 24, 39) if lum > 170 else (255, 255, 255)


def draw(size, text, color, kind, font_path, index):
    from PIL import Image, ImageDraw, ImageFont
    scale = 4  # 크게 그려서 줄이면 가장자리가 매끈하다
    S = size * scale
    bg = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if kind == "any":
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=bg + (255,))
        glyph = 0.58
    else:
        d.rectangle((0, 0, S, S), fill=bg + (255,))
        glyph = 0.46 if kind == "maskable" else 0.58  # maskable은 가운데 80% 안전 영역 안에
    font = ImageFont.truetype(font_path, int(S * glyph), index=index)
    d.text((S / 2, S / 2), text, font=font, fill=_ink(color) + (255,), anchor="mm")
    return im.resize((size, size), Image.LANCZOS)


def draw_image(size, image_path, kind):
    """그림 아이콘: 그림을 정사각형으로 꽉 채운다. 보통 아이콘(any)만 모서리를 둥글게 깎는다.
    maskable도 꽉 채운다(얼굴 그림은 가운데에 있어 안전 영역 안에 든다)."""
    from PIL import Image, ImageDraw
    with Image.open(image_path) as src:
        im = src.convert("RGBA")
    w, h = im.size
    side = min(w, h)
    im = im.crop(((w - side) // 2, 0, (w - side) // 2 + side, side))  # 얼굴이 위에 있으니 위쪽 기준
    scale = 4
    S = size * scale
    im = im.resize((S, S), Image.LANCZOS)
    if kind == "any":
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=255)
        im.putalpha(mask)
    return im.resize((size, size), Image.LANCZOS)


def render(out, text, color, image=None):
    """out/icons/에 아이콘을 만들고 manifest용 목록을 돌려준다. image(파일 경로)가 있으면 그림 아이콘"""
    text = (text or "").strip()[:2] or "?"
    font_path, index = (None, 0) if image else find_font()
    os.makedirs(os.path.join(out, "icons"), exist_ok=True)
    manifest = []
    for rel, size, kind, listed in ICONS:
        pic = draw_image(size, image, kind) if image else draw(size, text, color, kind, font_path, index)
        pic.save(os.path.join(out, rel), optimize=True)
        if listed:
            entry = {"src": rel, "sizes": "%dx%d" % (size, size), "type": "image/png"}
            if kind == "maskable":
                entry["purpose"] = "maskable"
            manifest.append(entry)
    return manifest


def files():
    """만드는 아이콘 파일 이름 전부(서비스 작업자가 미리 받을 목록)"""
    return [rel for rel, *_ in ICONS]


def main(argv):
    if len(argv) != 4:
        print("사용법: python3 tools/icon.py <out 폴더> <글자> <#색>")
        return 2
    render(argv[1], argv[2], argv[3])
    print("아이콘을 만들었어요: %s" % os.path.join(argv[1], "icons"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
