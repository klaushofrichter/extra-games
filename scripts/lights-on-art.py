#!/usr/bin/env python3
"""Lights On's pictures (E-210): makes games/lights-on/assets/*.webp from the painted originals in art/lights-on/
(Higgsfield). Every tile goes into the atlas twice: lit (a little brighter, with a glow round its windows and lamps) and
dark (the same picture without its warm light, in teal), so that the board can fade one into the other and nothing moves.

  python3 scripts/lights-on-art.py [dir with originals, default art/lights-on]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "art", "lights-on")
OUT = os.path.join(ROOT, "games", "lights-on", "assets")
T = 224  # a tile in the atlas; the board shows it at 120, the phone at up to 130 (twice that on a sharp screen)
# The order is TILES in assets/shared.js. (picture, the middle share of it that is shown, quarter turns)
TILES = [("straight1", 1, 0), ("straight2", 1, 0), ("corner1", 1, 0), ("corner2", 1, 0), ("tee1", 1, 0), ("cross1", 1, 0), ("dead1", 1, 0), None,
         None, ("plant", .86, 0), ("harbour", .92, 0), ("oldtown", .62, 0), ("market", .72, 0), ("theatre", .72, 0), ("museum", .8, 0), ("station", .9, 0)]
SHIFT = {"oldtown": (0, -.03), "harbour": (-.04, .04), "theatre": (0, 0)}


def load(name, mode="RGB"):
    for ext in ("webp", "png"):
        p = os.path.join(SRC, f"{name}.{ext}")
        if os.path.exists(p):
            return Image.open(p).convert(mode)
    raise SystemExit(f"no {name} in {SRC}")


def middle(im, share, shift=(0, 0)):
    w = im.width * share
    x, y = (im.width - w) / 2 + shift[0] * im.width, (im.height - w) / 2 + shift[1] * im.height
    x, y = max(0, min(im.width - w, x)), max(0, min(im.height - w, y))
    return im.resize((T, T), Image.LANCZOS, box=(x, y, x + w, y + w))


def warmth(a):
    """How much of a pixel is lamp light: warm and bright."""
    lum = a @ [.3, .55, .15]
    return np.clip((a[..., 0] - a[..., 2] - .12) / .3, 0, 1) * np.clip((lum - .3) / .3, 0, 1), lum


def lit(im, blur=T / 14):
    a = np.asarray(im, float) / 255
    w, _ = warmth(a)
    glow = np.asarray(Image.fromarray((w * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(blur)), float) / 255
    a = a ** .8 * [1.16, 1.06, .92]
    a = 1 - (1 - np.clip(a, 0, 1)) * (1 - glow[..., None] * [.62, .4, .1])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))


def dark(im):
    a = np.asarray(im, float) / 255
    w, lum = warmth(a)
    lum = lum * (1 - .55 * w)
    b = .78 * lum[..., None] * [.5, .86, 1.0] + .22 * a * (1 - .6 * w[..., None])
    return Image.fromarray((np.clip(b * .8 + [.012, .03, .045], 0, 1) * 255).astype("uint8"))


def save(im, name, q):
    p = os.path.join(OUT, name)
    im.save(p, "WEBP", quality=q, method=6)
    print(f"{name}: {im.size[0]} x {im.size[1]}, {os.path.getsize(p) // 1024} KB")


def tiles():
    sheet = Image.new("RGB", (T * 4, T * 8))
    for i, tile in enumerate(TILES):
        if not tile:
            continue  # was an empty square's picture; the painted map has their place now
        name, share, turns = tile
        im = middle(load(name), share, SHIFT.get(name, (0, 0))).rotate(-90 * turns)
        x, y = i % 4 * T, i // 4 * T
        sheet.paste(lit(im), (x, y))
        sheet.paste(dark(im), (x, y + 4 * T))
    save(sheet, "tiles.webp", 78)


def city():
    """The city without power lines (E-214): one painting under the whole map, so that no square repeats and none has an
    edge. Dark, and lit for the crew's end; both from the same picture."""
    im = load("city").resize((1760, 1120), Image.LANCZOS)
    save(lit(im, 9), "city.webp", 66)
    save(dark(im), "city-dark.webp", 62)


def actions():
    """The four action cards, cut from the concept's sheet of cards inside their thin frame."""
    im = load("cards")
    k = im.width / 1600
    sheet = Image.new("RGB", (T * 4, T))
    # blown fuse, new fuse, cutter, telescope: the cutter has a picture of its own
    for i, box in enumerate([(456, 489, 766, 799), (836, 489, 1146, 799), None, (1216, 489, 1526, 799)]):
        p = im.resize((T, T), Image.LANCZOS, box=tuple(v * k for v in box)) if box else load("cutter").resize((T, T), Image.LANCZOS)
        a = np.asarray(p, float) / 255
        sheet.paste(Image.fromarray((np.clip(a ** .85 * 1.08, 0, 1) * 255).astype("uint8")), (i * T, 0))
    save(sheet, "actions.webp", 80)


def round_sheet(pics, name, size, cols):
    sheet = Image.new("RGBA", (size * cols, size * ((len(pics) + cols - 1) // cols)))
    for i, p in enumerate(pics):
        p = p.resize((size, size), Image.LANCZOS)
        m = Image.new("L", (size * 4, size * 4))
        ImageDraw.Draw(m).ellipse((6, 6, size * 4 - 6, size * 4 - 6), fill=255)
        sheet.paste(p, (i % cols * size, i // cols * size), m.resize((size, size), Image.LANCZOS))
    save(sheet, name, 82)


if __name__ == "__main__":
    tiles()
    city()
    ufo = load("ufo", "RGBA")
    ufo.thumbnail((300, 300), Image.LANCZOS)
    save(ufo, "ufo.webp", 84)
    actions()
    # The portraits: women 0 to 7, men 8 to 15 (games/lights-on/engine/faces.ts). (sheet, column, row) on two sheets alike.
    def portrait(sheet, col, row, r=177):
        im = load(sheet)
        k, x, y = im.width / 1600, (238, 615, 987, 1362)[col], (260, 645)[row]
        return im.crop(tuple(int(v * k) for v in (x - r, y - r, x + r, y + r)))
    women = [("people", 0, 0), ("people", 2, 0), ("people", 0, 1), ("people", 2, 1)] + [("people2", c, 0) for c in range(4)]
    men = [("people", 1, 0), ("people", 3, 0), ("people", 1, 1), ("people", 3, 1)] + [("people2", c, 1) for c in range(4)]
    round_sheet([portrait(*p) for p in women + men], "people.webp", 132, 4)
    crew, phone = load("crewmedal"), load("phone")
    c, f = crew.width / 1024, phone.width / 900
    round_sheet([crew.crop(tuple(int(v * c) for v in (100, 100, 924, 924))), phone.crop(tuple(int(v * f) for v in (304, 299, 596, 591)))], "roles.webp", 200, 2)
    save(phone.crop(tuple(int(v * f) for v in (130, 325, 300, 590))).resize((170, 265), Image.LANCZOS), "wood.webp", 60)
    save(load("sky").resize((1280, 720), Image.LANCZOS), "sky.webp", 62)
    save(load("title").resize((960, 540), Image.LANCZOS), "cover.webp", 74)
