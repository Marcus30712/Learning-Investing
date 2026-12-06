#!/usr/bin/env python3
"""한여름 캐릭터 시트에서 표정 얼굴을 잘라 art/hanyeoreum/<표정>.webp로 저장하고, 확인용 미리 보기를 만든다.

    python3 tools/crop_faces.py

표정은 시트의 글자 이름이 아니라 그림을 보고 골랐다(시트 글자 일부가 그림과 맞지 않음).
좌표: (가운데 x, 가운데 y, 한 변 길이) — 원본 1408×768 기준.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "hanyeoreum")
SHEET = os.path.join(ART, "source-sheet.png")
SIZE = 256

FACES = {
    "base": (130, 130, 130),       # 왼쪽 위: 기본 미소
    "joy": (300, 145, 130),        # 두 팔 들고 웃음
    "fired": (475, 130, 130),      # 반짝이 + 주먹 (의욕)
    "angry": (130, 368, 130),      # 빨간 화남
    "tired": (300, 368, 130),      # 피곤
    "worry": (475, 368, 130),      # 땀방울 걱정
    "confident": (705, 215, 240),  # 가운데 큰 그림: 허리에 손, 자신감
    "think": (895, 338, 124),      # 물음표: 생각
    "surprise": (1030, 338, 124),  # 느낌표: 놀람
}


def crop_all(sheet_path=SHEET, out_dir=ART):
    im = Image.open(sheet_path).convert("RGB")
    out = {}
    for name, (cx, cy, side) in FACES.items():
        h = side // 2
        face = im.crop((cx - h, cy - h, cx + h, cy + h)).resize((SIZE, SIZE), Image.LANCZOS)
        path = os.path.join(out_dir, f"{name}.webp")
        face.save(path, "WEBP", quality=80, method=6)
        out[name] = face
    return out


def preview(faces, path):
    cols = 3
    rows = (len(faces) + cols - 1) // cols
    cell = SIZE + 36
    sheet = Image.new("RGB", (cols * cell, rows * cell), "white")
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    for i, (name, im) in enumerate(faces.items()):
        x, y = (i % cols) * cell, (i // cols) * cell
        sheet.paste(im, (x + 18, y + 4))
        d.text((x + 18, y + SIZE + 6), name, fill="black", font=font)
    sheet.save(path)


if __name__ == "__main__":
    faces = crop_all()
    target = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "docs", "faces-preview.png")
    preview(faces, target)
    print(target)
