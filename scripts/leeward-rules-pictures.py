"""Pictures of the tiles for how-to-play.md, from the tiles as they lie in the hand (assets/tiles): a strip for each thing
on them, and all tiles with how often they come.

  python3 scripts/leeward-rules-pictures.py
"""
import json, os, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "games", "leeward", "assets")
SETS = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", f"import {{ LAND, RIVER }} from '{os.path.abspath(ROOT)}/tiles.js'; console.log(JSON.stringify([...LAND, ...RIVER].map((t) => [t.id, t.count])))"]))
BACK = (58, 42, 24)
font = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", n)
os.makedirs(os.path.join(ROOT, "rules"), exist_ok=True)


def tile(name, size, tint=None):
    img = Image.open(os.path.join(ROOT, "tiles", f"{name}.webp")).convert("RGB")
    if tint:
        over = Image.new("RGBA", img.size)
        d = ImageDraw.Draw(over)
        for box, color, letter in tint:
            d.rectangle([v * 256 for v in box], fill=color + (105,))
            x, y = (box[0] + box[2]) * 128, (box[1] + box[3]) * 128
            d.ellipse([x - 26, y - 26, x + 26, y + 26], fill=(255, 224, 138, 255), outline=(27, 20, 7, 255), width=3)
            d.text((x, y), letter, font=font(32), fill=(27, 20, 7, 255), anchor="mm")
        img = Image.alpha_composite(img.convert("RGBA"), over).convert("RGB")
    return img.resize((size, size), Image.LANCZOS)


def strip(name, tiles, tints={}):
    s, g = 172, 10
    out = Image.new("RGB", (4 * s + 5 * g, s + 2 * g), BACK)
    x = g + (4 - len(tiles)) * (s + g) // 2
    for t in tiles:
        out.paste(tile(t, s, tints.get(t)), (x, g))
        x += s + g
    out.save(os.path.join(ROOT, "rules", f"{name}.webp"), quality=80, method=6)


strip("islands", ["hamlet", "corner", "bay", "twins"])
strip("markets", ["corner-market", "span-market", "bay-gate", "great-market"])
strip("bridges", ["way", "bend", "fork", "town-road"])
strip("lighthouses", ["tower", "tower-road", "watch"])
strip("shoals", ["orchard", "way-orchard", "bend-orchard", "corner-orchard"])
A, B, C = (255, 214, 92), (240, 110, 90), (190, 120, 240)
strip("fishing", ["tower", "way", "fork"], {
    "tower": [((0, 0, 1, 1), A, "A")],
    "way": [((0, 0, .42, 1), A, "A"), ((.58, 0, 1, 1), B, "B")],
    "fork": [((0, 0, 1, .4), A, "A"), ((.6, .62, 1, 1), B, "B"), ((0, .62, .42, 1), C, "C")],
})
strip("current", ["spring", "reach", "river-bend", "lake"])
# What a lighthouse sees: a cross with a gap.
s, g = 128, 6
out = Image.new("RGB", (5 * (s + g) + g, 5 * (s + g) + g), BACK)
see = {(2, 1): "way", (2, 0): "hamlet", (1, 2): "bend", (0, 2): "corner", (2, 3): "orchard"}
d = ImageDraw.Draw(out)
for (x, y), name in {**see, (2, 2): "tower", (4, 2): "twins"}.items():
    X, Y = g + x * (s + g), g + y * (s + g)
    img = tile(name, s)
    out.paste(Image.blend(img, Image.new("RGB", img.size, BACK), .62) if (x, y) == (4, 2) else img, (X, Y))
    if (x, y) in see:
        d.rectangle([X, Y, X + s - 1, Y + s - 1], outline=(255, 224, 138), width=5)
        d.ellipse([X + 42, Y + 42, X + 86, Y + 86], fill=(27, 20, 7), outline=(255, 224, 138), width=3)
        d.text((X + 64, Y + 64), "+2", font=font(22), fill=(255, 224, 138), anchor="mm")
for x, y in ((3, 2), (2, 4)):
    X, Y = g + x * (s + g), g + y * (s + g)
    for k in range(0, s, 16):
        for line in ([X + k, Y, X + k + 8, Y], [X + k, Y + s - 1, X + k + 8, Y + s - 1], [X, Y + k, X, Y + k + 8], [X + s - 1, Y + k, X + s - 1, Y + k + 8]):
            d.line(line, fill=(176, 140, 92), width=3)
out.save(os.path.join(ROOT, "rules", "view.webp"), quality=80, method=6)
cols, s, g = 6, 110, 8
rows = -(-len(SETS) // cols)
out = Image.new("RGB", (cols * (s + g) + g, rows * (s + g) + g), BACK)
d = ImageDraw.Draw(out)
for i, (name, n) in enumerate(SETS):
    x, y = g + (i % cols) * (s + g), g + (i // cols) * (s + g)
    out.paste(tile(name, s), (x, y))
    d.rounded_rectangle([x + s - 38, y + s - 26, x + s - 2, y + s - 2], 6, fill=(27, 20, 7))
    d.text((x + s - 20, y + s - 14), f"{n}×", font=font(17), fill=(255, 224, 138), anchor="mm")
out.save(os.path.join(ROOT, "rules", "all.webp"), quality=78, method=6)
print({f: os.path.getsize(os.path.join(ROOT, "rules", f)) for f in sorted(os.listdir(os.path.join(ROOT, "rules")))}, len(SETS))
