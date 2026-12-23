#!/usr/bin/env python3
"""Paints Orbit Burn's tracks (E-239): every space a slab of its own, of moon rock, deck plating or hull armour, with
chipped edges and dark gaps instead of lines, from the shapes the game plays on (scripts/orbit-burn-track-data.ts) and
the materials in art/orbit-burn/board/. Also the small pictures for choosing a track.
  python3 scripts/orbit-burn-track.py [map ...]
"""
import hashlib, json, math, os, random, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART, OUT = os.path.join(ROOT, "art", "orbit-burn", "board"), os.path.join(ROOT, "games", "orbit-burn", "assets")
W, H, Z = 1720, 848, 2  # the drawing's units, and pixels for each
# The material, its light, its colour, and how ragged its edges are.
MATERIAL = {"broken-moon": ("rock", 0.74, (1.06, 0.98, 0.87), 5.0), "iron-ring": ("deck", 0.6, (1.0, 0.98, 0.95), 3.0), "grave-of-titans": ("hull", 0.74, (1.0, 1.0, 0.95), 3.4)}


def points(d):
    return [tuple(float(v) for v in p.split()) for p in re.split("[ML]", d.rstrip("Z")) if p.strip()]


def ragged(poly, rnd, much):
    """The outline with a chipped edge: many points, pushed inwards by a rough and a fine noise, corners knocked off."""
    out, n = [], len(poly)
    cx, cy = sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n
    lengths = [math.dist(poly[i], poly[(i + 1) % n]) for i in range(n)]
    total, step = sum(lengths), 4.5
    waves = [(rnd.uniform(0.02, 0.06), rnd.uniform(0, 7), 0.5), (rnd.uniform(0.09, 0.2), rnd.uniform(0, 7), 0.35)]
    chips = [(rnd.uniform(0, total), rnd.uniform(5, 13), rnd.uniform(0.8, 2.2) * much) for _ in range(rnd.randint(2, 5))]
    run = 0
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        for k in range(max(1, int(lengths[i] / step))):
            t = k / max(1, int(lengths[i] / step))
            at = run + t * lengths[i]
            into = much * (0.55 + sum(h * math.sin(at * f + s) for f, s, h in waves) * 0.6 + rnd.uniform(-0.18, 0.28))
            for c, wide, deep in chips:
                into += deep * max(0, 1 - abs(at - c) / wide)
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            l = math.hypot(cx - x, cy - y) or 1
            out.append((x + (cx - x) / l * into, y + (cy - y) / l * into))
        run += lengths[i]
    return out


def mask_of(poly, box, grow=0):
    m = Image.new("L", ((box[2] - box[0]) * 2, (box[3] - box[1]) * 2))
    ImageDraw.Draw(m).polygon([((x * Z - box[0]) * 2, (y * Z - box[1]) * 2) for x, y in poly], fill=255)
    m = m.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
    return m.filter(ImageFilter.MaxFilter(grow * 2 + 1)) if grow else m


def box_of(poly, pad):
    xs, ys = [p[0] * Z for p in poly], [p[1] * Z for p in poly]
    return max(0, int(min(xs)) - pad), max(0, int(min(ys)) - pad), min(W * Z, int(max(xs)) + pad), min(H * Z, int(max(ys)) + pad)


def shifted(a, dx, dy):
    return np.roll(np.roll(a, dy, 0), dx, 1)


def slab(canvas, poly, stuff, rnd, much, tint, light, height=1.0):
    """One slab: its shadow, a cut of the material turned at random, light on the upper left edge, dark on the other."""
    edge = ragged(poly, rnd, much)
    box = box_of(edge, 26)
    m = mask_of(edge, box)
    w, h = m.size
    shade = Image.new("RGBA", m.size, (0, 0, 0, 0))
    shade.putalpha(m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.85)))
    canvas.alpha_composite(shade, (min(box[0] + 5, W * Z - w), min(box[1] + 7, H * Z - h)))
    side = int(math.hypot(w, h)) + 4
    x, y = rnd.randint(0, stuff.width - side), rnd.randint(0, stuff.height - side)
    cut = stuff.crop((x, y, x + side, y + side)).rotate(rnd.uniform(0, 360), Image.BICUBIC)
    c = (side - w) // 2, (side - h) // 2
    rgb = np.asarray(cut.crop((c[0], c[1], c[0] + w, c[1] + h))).astype(float)
    rgb = (rgb - rgb.mean()) * 1.15 + rgb.mean()
    a = np.asarray(m).astype(float) / 255
    soft = np.asarray(m.filter(ImageFilter.GaussianBlur(3))).astype(float) / 255
    wide = np.asarray(m.filter(ImageFilter.GaussianBlur(11))).astype(float) / 255
    bevel = (shifted(soft, -4, -5) - shifted(soft, 4, 5)) * -1  # + where the light falls on
    gx = np.linspace(-1, 1, w)[None, :] * rnd.uniform(-0.07, 0.07) + np.linspace(-1, 1, h)[:, None] * rnd.uniform(-0.07, 0.07)
    lit = light * (rnd.uniform(0.86, 1.1) + gx) * (0.62 + 0.38 * np.clip(wide * 1.6 - 0.45, 0, 1)) + bevel * 0.55 * height
    rgb = np.clip(rgb * np.array(tint)[None, None, :] * lit[..., None] + np.clip(bevel, 0, 1)[..., None] * 34 * height, 0, 255)
    out = Image.fromarray(np.dstack([rgb, a * 255]).astype("uint8"), "RGBA")
    if rnd.random() < 0.45:  # a crack
        d = ImageDraw.Draw(out)
        i, j = rnd.sample(range(len(edge)), 2)
        p, q = [(e[0] * Z - box[0], e[1] * Z - box[1]) for e in (edge[i], edge[j])]
        way, far = [p], rnd.uniform(0.35, 0.8)
        for k in range(1, 9):
            t = far * k / 8
            way.append((p[0] + (q[0] - p[0]) * t + rnd.uniform(-6, 6), p[1] + (q[1] - p[1]) * t + rnd.uniform(-6, 6)))
        for k in range(8):
            d.line([way[k], way[k + 1]], fill=(8, 9, 10, 235), width=max(1, 4 - k // 2))
        out.putalpha(Image.fromarray(np.minimum(np.asarray(out.getchannel("A")), (a * 255).astype("uint8"))))
    canvas.alpha_composite(out, (box[0], box[1]))
    return edge


def worn(size, rnd, keep):
    """Old paint: a mask with much of it scraped off."""
    r = np.random.default_rng(rnd.randint(0, 1 << 30))
    big = Image.fromarray((r.random((size[1] // 14 + 2, size[0] // 14 + 2)) * 255).astype("uint8")).resize(size, Image.BICUBIC)
    fine = Image.fromarray((r.random((size[1] // 3 + 2, size[0] // 3 + 2)) * 255).astype("uint8")).resize(size, Image.BICUBIC)
    v = np.asarray(big).astype(float) * 0.6 + np.asarray(fine).astype(float) * 0.4
    return np.clip((v - 255 * (1 - keep) * 0.75) / 40, 0, 1)


def paint(canvas, draw, rgb, strength, rnd, keep=0.62, floor=0.45):
    """Worn paint on the slabs: `draw(d)` draws it in white."""
    m = Image.new("L", canvas.size)
    draw(ImageDraw.Draw(m))
    box = m.getbbox()
    if not box:
        return
    m = m.crop(box).filter(ImageFilter.GaussianBlur(0.8))
    under = np.asarray(canvas.crop(box)).astype(float)
    a = np.asarray(m).astype(float) / 255 * worn(m.size, rnd, keep) * strength * (under[..., 3] / 255)
    # Paint takes the light and dark of what it lies on.
    tone = np.clip(under[..., :3].mean(2, keepdims=True) / 95, floor, 1.35)
    under[..., :3] = under[..., :3] * (1 - a[..., None]) + np.clip(np.array(rgb)[None, None, :] * tone, 0, 255) * a[..., None]
    canvas.paste(Image.fromarray(under.astype("uint8"), "RGBA"), box[:2])


def inset(poly, by):
    n = len(poly)
    cx, cy = sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n
    return [(x + (cx - x) * by, y + (cy - y) * by) for x, y in poly]


def wall(canvas, d, stuff, rnd, light):
    """A ridge nobody gets across: jagged wreckage, still glowing underneath."""
    pts = points(d)
    glow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.line([(x * Z, y * Z) for x, y in pts], fill=(255, 74, 18, 255), width=40, joint="curve")
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(17)))
    g.line([(x * Z, y * Z) for x, y in pts], fill=(255, 120, 40, 255), width=20, joint="curve")
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(5)))
    long = [0]
    for a, b in zip(pts, pts[1:]):
        long.append(long[-1] + math.dist(a, b))
    at = 0
    while at < long[-1] - 6:
        size = rnd.uniform(17, 34)
        k = max(i for i in range(len(long)) if long[i] <= at + size / 2 or i == 0)
        k = min(k, len(pts) - 2)
        t = (at + size / 2 - long[k]) / max(1e-6, long[k + 1] - long[k])
        x, y = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t
        turn = math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0]) + rnd.uniform(-0.35, 0.35)
        n, shard = rnd.randint(5, 7), []
        for i in range(n):
            w = 2 * math.pi * i / n + rnd.uniform(-0.3, 0.3)
            u, v = math.cos(w) * size * rnd.uniform(0.5, 0.74), math.sin(w) * rnd.uniform(6.5, 13)
            shard.append((x + u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn)))
        slab(canvas, shard, stuff, rnd, 0.6, (1.05, 0.72, 0.6), light * 0.95, 1.5)
        at += size * 0.86


def track(name, data):
    base = name.replace("-ccw", "")
    material, light, hue, much = MATERIAL[base]
    stuff = Image.open(os.path.join(ART, f"{material}.webp")).convert("RGB")
    stuff = Image.fromarray(np.clip(np.asarray(stuff).astype(float) * 92 / np.asarray(stuff).mean(), 0, 255).astype("uint8"))
    canvas = Image.new("RGBA", (W * Z, H * Z), (0, 0, 0, 0))
    spaces = [(k, points(d)) for k, d in data["spaces"]]
    # The ground falls into shade around the track, so that it stands out from the picture behind it.
    m = Image.new("L", canvas.size)
    for _, p in spaces:
        ImageDraw.Draw(m).polygon([(x * Z, y * Z) for x, y in p], fill=255)
    m = m.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(13))
    shade = Image.new("RGBA", canvas.size, (3, 5, 7, 255))
    shade.putalpha(m.point(lambda v: int(v * 0.86)))
    canvas.alpha_composite(shade)
    tints = {"": (1, 1, 1), "narrow": (1.12, 0.92, 0.7), "start": (1.14, 1.15, 1.17), "station": (0.6, 1.0, 1.06)}
    rnd = random.Random(name)
    # Rubble under and beside the slabs.
    for kind, p in spaces:
        for _ in range(rnd.randint(3, 7)):
            i = rnd.randrange(len(p))
            t, (ax, ay), (bx, by) = rnd.random(), p[i], p[(i + 1) % len(p)]
            x, y, r = ax + (bx - ax) * t + rnd.uniform(-9, 9), ay + (by - ay) * t + rnd.uniform(-9, 9), rnd.uniform(2, 7.5)
            stone = [(x + math.cos(w * 1.05) * r * rnd.uniform(0.6, 1.1), y + math.sin(w * 1.05) * r * rnd.uniform(0.6, 1.1)) for w in range(6)]
            slab(canvas, stone, stuff, rnd, 0.3, hue, light * 0.8, 0.9)
    edges = []
    for i, (kind, p) in enumerate(spaces):
        r = random.Random(f"{base}{i}{kind}")
        edges.append(slab(canvas, p, stuff, r, much * (0.6 if kind == "station" else r.uniform(0.7, 1.15)), [a * b for a, b in zip(tints[kind], hue)], light * r.uniform(0.88, 1.12)))
    line = lambda d, pts, w, close=True: d.line([(x * Z, y * Z) for x, y in (pts + pts[:2] if close else pts)], fill=255, width=w, joint="curve")
    for kind, p in spaces:
        if kind == "start":
            paint(canvas, lambda d: line(d, inset(p, 0.17), 5), (214, 216, 210), 0.62, rnd, 0.55)
        elif kind == "narrow":
            # Hazard stripes along both edges.
            def stripes(d, p=p):
                n = len(p) // 2
                for side in (p[:n], p[n:]):
                    for k in range(n - 1):
                        for t in (0.05, 0.55):
                            q = [side[k][j] + (side[k + 1][j] - side[k][j]) * t for j in (0, 1)]
                            r = [side[k][j] + (side[k + 1][j] - side[k][j]) * (t + 0.27) for j in (0, 1)]
                            c = [sum(v[j] for v in p) / len(p) for j in (0, 1)]
                            into = lambda v, by, c=c: (v[0] + (c[0] - v[0]) * by, v[1] + (c[1] - v[1]) * by)
                            d.polygon([(x * Z, y * Z) for x, y in (into(q, 0.06), into(r, 0.06), into(r, 0.25), into(q, 0.25))], fill=255)
            paint(canvas, stripes, (214, 146, 38), 0.72, rnd, 0.55)
        elif kind == "station":
            paint(canvas, lambda d: line(d, inset(p, 0.14), 5), (105, 226, 236), 0.95, rnd, 0.72)
    paint(canvas, lambda d: [d.polygon([(x * Z, y * Z) for x, y in points(f)], fill=255) for f in data["flags"]], (236, 238, 238), 1, rnd, 0.86, 0.8)
    for d0 in data["arrows"]:
        (ax, ay), (bx, by) = points(d0)[0], points(d0)[-1]
        l = math.dist((ax, ay), (bx, by))
        ux, uy = (bx - ax) / l, (by - ay) / l
        # Approach lights: the way in and the way out.
        lamp = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        g = ImageDraw.Draw(lamp)
        for k in range(3):
            x, y, s = ax + ux * l * (0.12 + 0.4 * k), ay + uy * l * (0.12 + 0.4 * k), 6 + k
            g.line([((x - ux * s - uy * s * 1.2) * Z, (y - uy * s + ux * s * 1.2) * Z), (x * Z, y * Z), ((x - ux * s + uy * s * 1.2) * Z, (y - uy * s - ux * s * 1.2) * Z)], fill=(130, 240, 248, 150 + 50 * k), width=7, joint="curve")
        canvas.alpha_composite(lamp.filter(ImageFilter.GaussianBlur(9)))
        canvas.alpha_composite(lamp.filter(ImageFilter.GaussianBlur(1)))
    for d0 in data["walls"]:
        wall(canvas, d0, stuff, random.Random(f"{base}{d0[:9]}"), light)
    # The slabs' outlines, for the light a player's ship may go to.
    return canvas, ["M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in e[::2]) + "Z" for e in edges]


def main():
    text = subprocess.check_output(["node", os.path.join(ROOT, "scripts", "orbit-burn-track-data.ts")], text=True)
    data, only = json.loads(text), sys.argv[1:]
    for d in ("tracks", "maps"):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    small, slabs = [], {}
    for name, shape in data.items():
        if only and name not in only:
            continue
        im, slabs[name] = track(name, shape)
        file = os.path.join(OUT, "tracks", f"{name}.webp")
        im.save(file, quality=78, alpha_quality=80, method=5)
        print(name, os.path.getsize(file) // 1024, "KB")
        if not name.endswith("-ccw"):
            sky = Image.open(os.path.join(OUT, "board", f"{name}.webp")).convert("RGBA")
            sky.alpha_composite(im.resize((W, H), Image.LANCZOS), (100, 116))
            pic = sky.crop((60, 76, 1860, 1004)).convert("RGB").resize((720, 371), Image.LANCZOS)
            pic.save(os.path.join(OUT, "maps", f"{name}.webp"), quality=80, method=6)
            small.append(pic)
    if not only:
        auto = Image.new("RGB", (720, 371), (6, 9, 11))
        for pic, at in zip(small, ((8, 4), (364, 4), (186, 188))):
            auto.paste(pic.resize((348, 179), Image.LANCZOS), at)
        auto.save(os.path.join(OUT, "maps", "auto.webp"), quality=80, method=6)
        with open(os.path.join(OUT, "tracks", "slabs.js"), "w") as f:
            f.write("// Made by scripts/orbit-burn-track.py: the outline of every slab, in the rules' order of the spaces.\nexport const SLABS = " + json.dumps(slabs, separators=(",", ":")) + ";\n")
        with open(os.path.join(OUT, "tracks", "made.json"), "w") as f:
            json.dump({"from": hashlib.sha256(text.encode()).hexdigest()}, f)
            f.write("\n")


main()
