"""The turning swirls of Nebula Express's sky (E-143), made from the maps' pictures once, so the board turns a plain
picture (no filter at every frame):

  python3 scripts/nebula-swirls.py      (needs Pillow and NumPy; writes games/nebula-express/assets/swirl-<map>.webp
                                         and the Donut Ring's turning hole, blackhole-soft.webp)

Each is the picture's disc around the swirl's centre (board.js's SWIRL): its dark outlines painted over with the colours
beside them (a thin dark line is filled from its edges, a few pixels a step; wide dark areas, like the Donut Ring's
middle, stay see-through), dimmed as the veil dims the sky, and its outer 20 % fading to transparent.
"""
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "games", "nebula-express", "assets")
SWIRL = {"ring": (960, 540, 262), "spiral": (960, 534, 450)}
DIM, SAT = 0.5, 0.85  # what the veil does to the sky around it (board.css: brightness .5, saturate .85)
DARK = 0.2  # brightness below which a pixel is outline (the outlines are near black; the sky and stripes are brighter)
EDGE = 0.45  # next to an outline, the blend of outline and colour below this counts as outline too
STEPS = 7  # how far (pixels) an outline is filled from each side


def make(name, cx, cy, r, src_file=None, out_file=None, dim=DIM, keep_dark=False):
    img = Image.open(os.path.join(ASSETS, src_file or f"bg-{name}.webp")).convert("RGBA")
    src = np.asarray(img, dtype=np.float64)
    rgb = src[cy - r : cy + r, cx - r : cx + r, :3].copy()
    base = src[cy - r : cy + r, cx - r : cx + r, 3] / 255
    lum = (0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]) / 255
    line = lum < DARK
    wide = np.zeros_like(line)
    if keep_dark:
        # Only thin lines: a dark area wider than 9 px (the hole's middle) stays as it is.
        def spread(m, n, fn):
            out = m.copy()
            for dy in range(-n, n + 1):
                for dx in range(-n, n + 1):
                    out = fn(out, np.roll(np.roll(m, dy, 0), dx, 1))
            return out
        wide = spread(spread(lum < EDGE, 4, np.logical_and), 5, np.logical_or)
        line &= ~wide
    near = np.zeros_like(line)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            near |= np.roll(np.roll(line, dy, 0), dx, 1)
    known = ~(line | (near & (lum < EDGE) & ~wide))
    for _ in range(STEPS):
        # Every unknown pixel next to known ones takes their mean colour.
        acc, n = np.zeros_like(rgb), np.zeros(known.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    k = np.roll(np.roll(known, dy, 0), dx, 1)
                    acc += np.roll(np.roll(rgb, dy, 0), dx, 1) * k[..., None]
                    n += k
        grow = ~known & (n > 0)
        rgb[grow] = acc[grow] / n[grow][:, None]
        known = known | grow
    grey = (0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2])[..., None]
    rgb = np.clip((grey + (rgb - grey) * SAT) * dim, 0, 255)
    y, x = np.mgrid[0 : 2 * r, 0 : 2 * r]
    d = np.hypot(x - r + 0.5, y - r + 0.5) / r
    edge = np.clip((1 - d) / 0.2, 0, 1)
    # A wide dark area: see-through in the sky's swirls; the hole keeps its dark middle (it is the hole).
    alpha = edge * base * (1 if keep_dark else known)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    out_file = out_file or f"swirl-{name}.webp"
    Image.fromarray(out, "RGBA").save(os.path.join(ASSETS, out_file), "WEBP", quality=88, method=6)
    print(out_file, 2 * r, "px")


if __name__ == "__main__":
    for name, (cx, cy, r) in SWIRL.items():
        make(name, cx, cy, r)
    # The hole (drawn as it is, not under the veil): its outline and sticker border gone, its middle kept.
    make("hole", 128, 128, 128, src_file="blackhole.webp", out_file="blackhole-soft.webp", dim=1.0, keep_dark=True)
