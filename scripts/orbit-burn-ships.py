#!/usr/bin/env python3
"""Orbit Burn's ships (E-231): one picture with all designs, nose to the right, for the board and the phones, from the
originals in art/orbit-burn/ (made with Higgsfield, seen from above, nose up; what is painted in the player's colour is
magenta, assets/ships.js puts the colour in).
  python3 scripts/orbit-burn-ships.py
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, "art", "orbit-burn"), os.path.join(ROOT, "games", "orbit-burn", "assets")
# In the order of SHIPS in assets/ships.js.
SHIPS = ["needle", "arrowhead", "twin-hull", "pincer", "tug", "fork", "outrigger", "hammerhead", "beetle", "scrapper"]
CELL = 256

sheet = Image.new("RGBA", (CELL * 5, CELL * 2))
for k, name in enumerate(SHIPS):
    im = Image.open(os.path.join(SRC, f"{name}.webp")).convert("RGBA")
    im.putalpha(im.getchannel("A").point(lambda v: 0 if v < 24 else v))
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()).rotate(-90, expand=True)
    f = (CELL - 6) / max(im.size)
    im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    sheet.paste(im, (k % 5 * CELL + (CELL - im.width) // 2, k // 5 * CELL + (CELL - im.height) // 2))
    print(f'{name}: length {im.width / CELL:.2f}, width {im.height / CELL:.2f}')
sheet.save(os.path.join(OUT, "ships.webp"), quality=92, method=6, exact=False)
print(os.path.getsize(os.path.join(OUT, "ships.webp")) // 1024, "KB")
