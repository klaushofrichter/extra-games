"""The turning swirls of Nebula Express's sky (E-143), made from the maps' pictures once, so the board turns a plain
picture (no filter at every frame):

  python3 scripts/nebula-swirls.py      (needs Pillow and NumPy; writes games/nebula-express/assets/swirl-<map>.webp
                                         and the Donut Ring's turning hole, blackhole-soft.webp)

Each is the picture's disc around the swirl's centre (board.js's SWIRL): its dark outlines painted over with the colours
beside them (a thin dark line is filled from its edges, a few pixels a step; wide dark areas, like the Donut Ring's
middle, stay see-through), dimmed as the veil dims the sky, and its outer 20 % fading to transparent.

The second three maps (E-153) turn galaxies drawn on their own (docs/nebula-express/art/galaxy-*.webp, made with
Higgsfield on a plain violet sky; E-180's Trefoil Galaxy two more, and a sky of its own): the violet keyed out, dimmed as the veil, and see-through towards the rim (the outer
35 % fading to fully transparent, no hard edge). Their still sky (bg-<map>.webp) is the plain sky
(docs/nebula-express/art/sky-plain.webp) with a soft glow under each galaxy. board.js's GALAXIES places and turns them.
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


ART = os.path.join(HERE, "..", "docs", "nebula-express", "art")
MAP_SCALE = 0.94  # board.js: the map drawn a little smaller about the board's middle
# The second three maps' galaxies (map coordinates, as board.js's GALAXIES): source, out file, centre, radius, dimming.
GALAXIES = {
    "twin": [("galaxy-cyan", "swirl-twin-a", 700, 540, 210, 0.62), ("galaxy-pink", "swirl-twin-b", 1220, 540, 210, 0.62)],
    "heart": [("galaxy-wide", "swirl-heart", 960, 540, 430, 0.55), ("galaxy-core", "swirl-heart-core", 960, 540, 200, 0.6)],
    "wheel": [("galaxy-pinwheel", "swirl-wheel", 960, 540, 410, 0.55)],
    # E-180: a three-armed galaxy over the hub (its arms of unequal length, like the map's), and a small one in the
    # room east of it, turning the other way.
    "trefoil": [("galaxy-trefoil", "swirl-trefoil", 978, 523, 300, 0.55), ("galaxy-trefoil-small", "swirl-trefoil-b", 1350, 545, 130, 0.6)],
}
# A map's own still sky (Higgsfield, E-180: clouds at other places), else the plain one.
SKY = {"trefoil": "sky-trefoil"}
FADE = 0.35  # the outer share of the radius that fades out


def galaxy(src, out, r, dim):
    img = np.asarray(Image.open(os.path.join(ART, f"{src}.webp")).convert("RGB"), dtype=np.float64)
    n = img.shape[0]
    border = np.concatenate([img[:8].reshape(-1, 3), img[-8:].reshape(-1, 3), img[:, :8].reshape(-1, 3), img[:, -8:].reshape(-1, 3)])
    sky = np.median(border, axis=0)
    # The plain violet sky keyed out: how far a pixel is from it, softly.
    key = np.clip((np.linalg.norm(img - sky, axis=2) - 12) / 70, 0, 1)
    y, x = np.mgrid[0:n, 0:n]
    d = np.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2)
    t = np.clip((1 - d) / FADE, 0, 1)
    fade = t * t * (3 - 2 * t)  # smooth: no visible edge where the fading starts or ends
    grey = (0.3 * img[..., 0] + 0.59 * img[..., 1] + 0.11 * img[..., 2])[..., None]
    rgb = np.clip((grey + (img - grey) * SAT) * dim, 0, 255)
    out_img = Image.fromarray(np.dstack([rgb, key * fade * 255]).astype(np.uint8), "RGBA").resize((2 * r, 2 * r), Image.LANCZOS)
    out_img.save(os.path.join(ASSETS, f"{out}.webp"), "WEBP", quality=88, method=6)
    print(f"{out}.webp", 2 * r, "px")
    return key * fade


def sky(name, layers):
    """The still sky of a map: the plain sky, a soft glow under each galaxy (on the board, so at the map's scale)."""
    from PIL import ImageFilter

    base = Image.open(os.path.join(ART, f"{SKY.get(name, 'sky-plain')}.webp")).convert("RGB").resize((1920, 1080))
    for src, _, cx, cy, r, _ in layers:
        g = Image.open(os.path.join(ART, f"{src}.webp")).convert("RGB")
        n = g.size[0]
        yy, xx = np.mgrid[0:n, 0:n]
        d = np.hypot(xx - n / 2, yy - n / 2) / (n / 2)
        mask = Image.fromarray((np.clip((1 - d) / 0.6, 0, 1) ** 2 * 110).astype(np.uint8), "L")
        size = round(2 * r * MAP_SCALE * 1.15)
        g = g.filter(ImageFilter.GaussianBlur(n / 30)).resize((size, size))
        mask = mask.resize((size, size))
        bx, by = 960 + (cx - 960) * MAP_SCALE, 540 + (cy - 540) * MAP_SCALE
        base.paste(g, (round(bx - size / 2), round(by - size / 2)), mask)
    base.save(os.path.join(ASSETS, f"bg-{name}.webp"), "WEBP", quality=86, method=6)
    print(f"bg-{name}.webp")


if __name__ == "__main__":
    for name, layers in GALAXIES.items():
        for src, out, _, _, r, dim in layers:
            galaxy(src, out, r, dim)
        sky(name, layers)
    for name, (cx, cy, r) in SWIRL.items():
        make(name, cx, cy, r)
    # The hole (drawn as it is, not under the veil): its outline and sticker border gone, its middle kept.
    make("hole", 128, 128, 128, src_file="blackhole.webp", out_file="blackhole-soft.webp", dim=1.0, keep_dark=True)
