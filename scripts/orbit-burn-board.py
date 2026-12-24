#!/usr/bin/env python3
"""Orbit Burn's board pictures (E-238) from the originals in art/orbit-burn/board/ (made with Higgsfield): a background
for each track, darkened so that ships and spaces stand out, and the parts of the frames: a console bezel (cut into nine
by CSS), a porthole ring and a metal plate.
  python3 scripts/orbit-burn-board.py
"""
import os
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, "art", "orbit-burn", "board"), os.path.join(ROOT, "games", "orbit-burn", "assets", "board")
os.makedirs(OUT, exist_ok=True)


def save(im, name, **o):
    im.save(os.path.join(OUT, f"{name}.webp"), method=6, **o)
    print(name, im.size, os.path.getsize(os.path.join(OUT, f"{name}.webp")) // 1024, "KB")


def cut(name, size):
    im = Image.open(os.path.join(SRC, f"{name}.webp")).convert("RGBA")
    im.putalpha(im.getchannel("A").point(lambda v: 0 if v < 24 else v))
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()).resize((size, size), Image.LANCZOS)


for name, light in (("broken-moon", 0.72), ("iron-ring", 0.8), ("grave-of-titans", 0.72)):
    im = Image.open(os.path.join(SRC, f"{name}.webp")).convert("RGB").resize((1920, 1080), Image.LANCZOS)
    save(ImageEnhance.Brightness(im).enhance(light), name, quality=76)
# The finish gate, behind the winner and the head of Awards & Results (E-264).
save(Image.open(os.path.join(SRC, "gate.webp")).convert("RGB").resize((1280, 720), Image.LANCZOS), "gate", quality=74)
save(cut("frame", 640), "frame", quality=88)
save(cut("ring", 220), "ring", quality=88)
save(Image.open(os.path.join(SRC, "plate.webp")).convert("RGB").resize((800, 200), Image.LANCZOS), "plate", quality=78)
