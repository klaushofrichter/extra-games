#!/usr/bin/env python3
"""Orbit Burn's cards (E-235): one picture with all card pictures for the board and the phones, from the originals in
art/orbit-burn/cards/ (made with Higgsfield, no words or numbers in them: assets/parts.js writes those). And the cards as
they look in the game, with their names and numbers, for the rules for players (E-271): assets/card-*.webp.
  python3 scripts/orbit-burn-cards.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, "art", "orbit-burn", "cards"), os.path.join(ROOT, "games", "orbit-burn", "assets", "cards.webp")
# In the order of CARDS in assets/parts.js, four in a row. Afterburner and System Reboot left the game (E-258); their pictures stay in art/.
CARDS = ["move-1", "move-2", "move-3", "move-4", "move-5", "move-6", "back", "gravity-well", "hyper-jump", "sidestep", "extra-tank", "shield", "slipstream", "brake", "early-ignition", "computer-reset"]
# Closer to the subject: how much, and where its middle is.
ZOOM = {"back": (1.08, 0.5, 0.5), "gravity-well": (1.12, 0.5, 0.42), "hyper-jump": (1.15, 0.48, 0.4), "sidestep": (1.1, 0.5, 0.42), "slipstream": (1.1, 0.52, 0.4), "early-ignition": (1.08, 0.5, 0.42), "computer-reset": (1.02, 0.5, 0.4)}
W, H = 264, 383

sheet = Image.new("RGB", (W * 4, H * -(-len(CARDS) // 4)))
for k, name in enumerate(CARDS):
    im = Image.open(os.path.join(SRC, f"{name}.webp")).convert("RGB")
    z, cx, cy = ZOOM.get(name, (1, 0.5, 0.46))
    w = min(im.width, im.height * W / H) / z
    h = w * H / W
    x = min(max(cx * im.width - w / 2, 0), im.width - w)
    y = min(max(cy * im.height - h / 2, 0), im.height - h)
    sheet.paste(im.resize((W, H), Image.LANCZOS, (x, y, x + w, y + h)), (k % 4 * W, k // 4 * H))
sheet.save(OUT, quality=84, method=6)
print(os.path.getsize(OUT) // 1024, "KB")

# ---------- the cards for the rules ----------
MODS = {"slipstream": "Slipstream", "gravity-well": "Gravity Well", "hyper-jump": "Hyper Jump", "early-ignition": "Early Ignition", "sidestep": "Sidestep", "brake": "Emergency Brake", "shield": "Deflector Shield", "extra-tank": "Extra Tank", "computer-reset": "Computer Reset"}
FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
CW, CH = 208, 302


def card(name, text, size, edge):
    """One card as assets/shared.css draws it: the picture, darker towards the bottom, the words, a border with round corners."""
    k, z = CARDS.index(name), 2
    w, h = CW * z, CH * z
    im = sheet.crop((k % 4 * W, k // 4 * H, k % 4 * W + W, k // 4 * H + H)).resize((w, h), Image.LANCZOS).convert("RGB")
    shade = Image.new("L", (1, h))
    for y in range(h):
        shade.putpixel((0, y), int(209 * min(1, max(0, (y / h - 0.45) / 0.385))))
    im.paste((6, 9, 11), mask=shade.resize((w, h)))
    font, lines = ImageFont.truetype(FONT, size * z), text.split(" ") if len(text) > 11 else [text]
    layer = Image.new("RGBA", (w, h))
    d, step = ImageDraw.Draw(layer), int(size * z * 1.06)
    y0 = h - (0.05 if len(text) > 1 else 0.02) * h - step * len(lines)
    for i, line in enumerate(lines):
        d.text(((w - d.textlength(line, font)) / 2, y0 + i * step), line, (244, 234, 210, 255), font)
    glow = Image.new("RGBA", (w, h), (6, 9, 11, 0))
    glow.putalpha(layer.getchannel("A").filter(ImageFilter.GaussianBlur(5 * z)).point(lambda v: min(255, v * 2)))
    out = Image.alpha_composite(Image.alpha_composite(im.convert("RGBA"), glow), layer)
    ImageDraw.Draw(out).rounded_rectangle((0, 0, w - 1, h - 1), int(w * 0.07), outline=edge, width=3 * z)
    round_ = Image.new("L", (w, h))
    ImageDraw.Draw(round_).rounded_rectangle((0, 0, w - 1, h - 1), int(w * 0.07), fill=255)
    out.putalpha(round_)
    return out.resize((CW, CH), Image.LANCZOS)


def keep(im, name):
    im.save(os.path.join(os.path.dirname(OUT), name), quality=80, method=6)
    print(name, os.path.getsize(os.path.join(os.path.dirname(OUT), name)) // 1024, "KB")


for name, text in MODS.items():
    keep(card(name, text, 27, (79, 155, 164)), f"card-{name}.webp")
GAP = 14
row = Image.new("RGBA", (CW * 6 + GAP * 5, CH))
for n in range(1, 7):
    row.paste(card(f"move-{n}", str(n), 132, (168, 128, 60)), ((n - 1) * (CW + GAP), 0))
keep(row.resize((row.width * 2 // 3, row.height * 2 // 3), Image.LANCZOS), "card-moves.webp")
