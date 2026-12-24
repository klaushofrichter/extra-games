#!/usr/bin/env python3
"""Orbit Burn's cards (E-235): one picture with all card pictures for the board and the phones, from the originals in
art/orbit-burn/cards/ (made with Higgsfield, no words or numbers in them: assets/parts.js writes those).
  python3 scripts/orbit-burn-cards.py
"""
import os
from PIL import Image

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
