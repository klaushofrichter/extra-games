"""Packs the generated pictures (scripts/art/*.png, not in the repository) into assets/atlas.webp and assets/atlas.js.

  python3 scripts/leeward-atlas.py <folder with plants.png huts.png things.png sea.png sand.jpg green.jpg chart.jpg teak.jpg cover.jpg>
"""
import json, os, sys
from PIL import Image

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "games", "leeward", "assets")
SHEETS = {
    "plants.png": (4, 4, 92, "palm0 palm1 palm2 palm3 palm4 palm5 palm6 palm7 tree0 tree1 tree2 agave banana0 banana1 bush0 bush1".split()),
    "huts.png": (4, 4, 96, "round0 round1 round2 round3 hut0 hut1 hut2 hut3 hut4 hut5 hut6 hut7 long shed cloth nets".split()),
    "sea.png": (4, 4, 104, "fish0 fish1 fish2 fish3 fish4 fish5 turtle manta dolphin whale shark gull canoe boat dugout raft".split()),
    "things.png": (3, 3, 176, "light0 light1 market0 market1 jetty coral0 coral1 rocks fire".split()),
}
BIG = {"whale": 210, "canoe": 130, "dolphin": 120}
items = []
for f, (cols, rows, size, names) in SHEETS.items():
    img = Image.open(os.path.join(SRC, f)).convert("RGBA")
    w, h = img.width // cols, img.height // rows
    for i, name in enumerate(names):
        x, y = (i % cols) * w, (i // cols) * h
        cell = img.crop((x, y, x + w, y + h))
        box = cell.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        cell = cell.crop(box)
        k = BIG.get(name, size) / max(cell.size)
        items.append((name, cell.resize((max(1, round(cell.width * k)), max(1, round(cell.height * k))), Image.LANCZOS)))
# Soft shapes for foam, spray and light.
def soft(w, h, f):
    i = Image.new("RGBA", (w, h))
    i.putdata([(255, 255, 255, int(255 * max(0, min(1, f((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1))))) for y in range(h) for x in range(w)])
    return i
items.append(("puff", soft(48, 48, lambda x, y: (1 - (x * x + y * y) ** 0.5) ** 1.3 if x * x + y * y < 1 else 0)))
items.append(("ring", soft(64, 64, lambda x, y: 1 - abs((x * x + y * y) ** 0.5 - 0.8) / 0.17)))
items.append(("beam", soft(200, 56, lambda x, y: (1 - (x + 1) / 2) ** 1.4 * max(0, 1 - (abs(y) / (0.1 + 0.9 * (x + 1) / 2)) ** 2) * 0.9)))
items.sort(key=lambda a: -a[1].height)
W, x, y, row, at = 1024, 2, 2, 0, {}
for name, i in items:
    if x + i.width + 2 > W:
        x, y, row = 2, y + row + 4, 0
    at[name] = [x, y, i.width, i.height]
    x, row = x + i.width + 4, max(row, i.height)
H = 1024
assert y + row <= H, y + row
sheet = Image.new("RGBA", (W, H))
for name, i in items:
    sheet.paste(i, at[name][:2])
sheet.save(os.path.join(OUT, "atlas.webp"), quality=86, method=6)
with open(os.path.join(OUT, "atlas.js"), "w") as f:
    f.write("// Written by scripts/leeward-atlas.py: where each picture lies in atlas.webp (x, y, width, height), 1024 px square.\nexport const ATLAS = " + json.dumps(at) + ";\n")
for name, size, q in (("sand.jpg", (384, 384), 93), ("green.jpg", (512, 512), 78), ("chart.jpg", (1600, 893), 72), ("teak.jpg", (512, 512), 70), ("cover.jpg", (1280, 720), 78)):
    i = Image.open(os.path.join(SRC, name)).convert("RGB")
    if name == "cover.jpg":
        h = round(i.width * 9 / 16); i = i.crop((0, max(0, (i.height - h) // 2), i.width, max(0, (i.height - h) // 2) + h))
    i.resize(size, Image.LANCZOS).save(os.path.join(OUT, name.replace(".jpg", ".webp")), quality=q, method=6)
