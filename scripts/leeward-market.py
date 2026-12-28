"""Puts new pictures of the market (E-301) where the old ones lie in assets/atlas.webp; run leeward-tile-pictures.py and
leeward-rules-pictures.py after it.

  python3 scripts/leeward-market.py <market0.png> <market1.png>
"""
import json, os, sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "games", "leeward", "assets")
js = open(os.path.join(OUT, "atlas.js")).read()
at, sheet = json.loads(js[js.index("{"):js.index("};") + 1]), Image.open(os.path.join(OUT, "atlas.webp")).convert("RGBA")
for name, f in zip(("market0", "market1"), sys.argv[1:]):
    x, y, _, _ = at[name]
    i = Image.open(f).convert("RGBA")
    i = i.crop(i.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox())
    k = 172 / max(i.size)
    i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS)
    pad = Image.new("RGBA", (i.width + 4, i.height + 4))
    pad.paste(i, (2, 2))
    # The sand as warm and dark as the beaches', and its rim runs out into the green.
    r, g, b, a = pad.split()
    rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g.point(lambda v: v * 0.96), b.point(lambda v: v * 0.86)))).enhance(0.9)
    soft = a.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(3))
    pad = Image.merge("RGBA", (*rgb.split(), ImageChops.darker(a, soft)))
    sheet.paste((0, 0, 0, 0), (x, y, x + 176, y + 176))
    sheet.paste(pad, (x, y))
    at[name] = [x, y, pad.width, pad.height]
sheet.save(os.path.join(OUT, "atlas.webp"), quality=90, method=6)
open(os.path.join(OUT, "atlas.js"), "w").write(js[:js.index("{")] + json.dumps(at) + ";\n")
