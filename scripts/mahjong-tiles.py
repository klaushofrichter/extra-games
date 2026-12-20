"""Mahjong's tile designs and backgrounds made from the generated art (E-171, docs/mahjong-plan.md sections 9 and 10).

Two steps:

  python3 scripts/mahjong-tiles.py prepare <raw-art-dir>
      From the approved art as it came from Higgsfield (outside the repository: tile bodies ~1752 x 2336, paintings
      2048 x 2048, backgrounds 2720 x 1530, raw sound clips): the tile bodies and paintings cropped to what is drawn
      and made smaller, into art/mahjong/ (the sources `build` reads); the backgrounds as 1920 x 1080 WebP into
      games/mahjong/assets/bg/; the sounds trimmed, faded, mono, about -18 LUFS (as Copper Pipes', E-105) into
      games/mahjong/assets/sounds/.

  python3 scripts/mahjong-tiles.py build
      Every tile kind (42) and the back for the designs Ivory, Jade and Lacquer: the design's body, then drawn on it
      (SVG, rendered by Chromium through Playwright) the dots, the bamboo sticks and the characters (outlines of Noto
      Serif CJK from games/mahjong/assets/glyphs.js), or a painting (the 1 bamboo's bird, flowers, seasons), and a
      small index in the corner as on the Clear design. Written as WebP, 180 x 240 (the board shows a tile at most
      about 96 x 128, the phone 46 x 61 at three device pixels), one sheet a design (11 x 4 tiles: a repository may
      bring at most 500 files to a table), into games/mahjong/assets/tiles/<design>.webp; and the cover. Then
      art/mahjong/stamp.json records the hashes of the inputs and outputs; tests/mahjong-ui.test.ts checks that the
      files are what the sources and this script made.

Needs Pillow (with WebP), Playwright with Chromium, and for `prepare` ffmpeg.
"""
import hashlib, io, json, os, re, subprocess, sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "mahjong")
GAME = os.path.join(ROOT, "games", "mahjong")
TILES = os.path.join(GAME, "assets", "tiles")
DESIGNS = ["ivory", "jade", "lacquer"]
PAINTINGS = ["bird", "flower-plum", "flower-orchid", "flower-chrysanthemum", "flower-bamboo", "season-spring", "season-summer", "season-autumn", "season-winter"]
BACKGROUNDS = ["jade", "lantern", "bamboo", "lacquer", "ink"]
SOUNDS = ["select", "setdown", "draw", "meld", "kong", "flower", "wash", "match", "blocked", "hint", "undo", "win", "drawgame", "solved"]
OUT_W, OUT_H = 180, 240  # a tile's picture
COLS, ROWS = 11, 4  # a design's sheet of pictures
SHOT = 2  # rendered at twice that, then made smaller (crisper edges)
# A painting that may not be used (E-171): the chrysanthemum came with a stock site's watermark in it. Its tile is
# drawn instead (its character and a drawn flower) until a clean painting replaces it.
UNUSABLE = {"flower-chrysanthemum"}


# ------------------------------------------------------------------------------------------------ prepare

def crop_alpha(im, cut=40):
    a = im.getchannel("A").point(lambda v: 255 if v > cut else 0)
    return im.crop(a.getbbox())


def prepare(raw):
    os.makedirs(ART, exist_ok=True)
    for d in DESIGNS:
        for part in ("face", "back"):
            im = crop_alpha(Image.open(os.path.join(raw, f"{d}-{part}.png")).convert("RGBA"))
            im.resize((600, 800), Image.LANCZOS).save(os.path.join(ART, f"{d}-{part}.webp"), "WEBP", quality=92, method=6)
    for p in PAINTINGS:
        if p in UNUSABLE:
            continue
        im = crop_alpha(Image.open(os.path.join(raw, f"{p}.png")).convert("RGBA"), 24)
        im.thumbnail((640, 640), Image.LANCZOS)
        im.save(os.path.join(ART, f"{p}.webp"), "WEBP", quality=90, method=6)
    bg = os.path.join(GAME, "assets", "bg")
    os.makedirs(bg, exist_ok=True)
    for b in BACKGROUNDS:
        im = Image.open(os.path.join(raw, f"bg-{b}.png")).convert("RGB")
        if b == "lacquer":  # (the photo's grey floor round the table)
            w, h = im.size
            im = im.crop((int(w * 0.012), int(h * 0.012), int(w * 0.988), int(h * 0.988)))
        im.resize((1920, 1080), Image.LANCZOS).save(os.path.join(bg, f"{b}.webp"), "WEBP", quality=82, method=6)
    snd = os.path.join(GAME, "assets", "sounds")
    os.makedirs(snd, exist_ok=True)
    for s in SOUNDS:
        lufs, secs = sound(os.path.join(raw, "sounds", f"{s}.mp3"), os.path.join(snd, f"{s}.mp3"))
        print(f"{s}: {secs:.2f} s, {'too short to measure' if lufs is None else f'{lufs:.1f} LUFS'}")


def run(args, data=None):
    return subprocess.run(args, input=data, capture_output=True, check=True, stdin=None if data is not None else subprocess.DEVNULL)


def loudness(samples):
    """Integrated loudness (LUFS) by ffmpeg's EBU R128 meter; None for clips too short to measure."""
    import numpy as np
    out = run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", "44100", "-ac", "1", "-i", "-", "-af", "ebur128", "-f", "null", "-"], samples.astype(np.float32).tobytes())
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", out.stderr.decode())
    v = float(m[-1]) if m else None
    return v if v is not None and v > -69 else None


# Each clip: the longest it may be, and where it starts: "peak" for a single knock or click (the raw clips hold a few
# of them over a second of room noise: the loudest is taken), "start" for a sound that runs (from where it begins).
CUTS = {"select": (0.18, "peak"), "setdown": (0.35, "peak"), "draw": (0.6, "peak"), "blocked": (0.35, "peak"), "match": (0.7, "peak"),
        "meld": (0.9, "start"), "kong": (1.2, "start"), "flower": (1.0, "start"), "wash": (2.6, "start"), "hint": (2.0, "start"),
        "undo": (0.8, "start"), "win": (3.0, "start"), "drawgame": (2.5, "start"), "solved": (4.0, "start")}


def sound(src, dst, target=-18.0):
    """A clip made ready: the room noise taken down (ffmpeg's afftdn), cut to its sound (CUTS), a 5 ms fade in and a
    fade out over its last quarter (at most 0.3 s), brought to about -18 LUFS (its loud part, as a short clip has too
    little for the meter) under a limiter at -1 dBFS, mono, 64 kb/s MP3. Returns the loudness measured after."""
    import numpy as np
    name = os.path.basename(src)[:-4]
    longest, how = CUTS.get(name, (3.0, "start"))
    raw = run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", src, "-af", "afftdn=nr=18:nf=-40", "-ac", "1", "-ar", "44100", "-f", "f32le", "-"]).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    x = x / max(1e-9, np.abs(x).max())
    env = np.convolve(np.abs(x), np.ones(441) / 441, mode="same")
    top = env.max()
    if how == "peak":
        a = max(0, int(np.argmax(env)) - 661)
    else:
        a = max(0, int(np.nonzero(env > top * 10 ** (-30 / 20))[0][0]) - 441)
    b = min(len(x), a + int(longest * 44100))
    after = np.nonzero(env[a:b] > top * 10 ** (-42 / 20))[0]
    b = min(b, a + int(after[-1]) + 1323) if len(after) else b
    x = x[a:b].copy()
    n = len(x)
    fin = min(n, 220)
    x[:fin] *= np.linspace(0, 1, fin)
    fout = min(int(n * 0.25), 13230)
    x[n - fout:] *= np.linspace(1, 0, fout) ** 2
    e = np.convolve(np.abs(x), np.ones(441) / 441, mode="same")
    loud = x[e > e.max() * 10 ** (-20 / 20)]
    rms = 20 * np.log10(max(1e-9, np.sqrt(np.mean(loud ** 2))))
    gain = 10 ** (min(24, target - rms) / 20)
    for _ in range(3):  # (a clip long enough for the meter: measured and set again, the limiter in the way)
        y = (x * gain).astype(np.float32)
        run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "f32le", "-ar", "44100", "-ac", "1", "-i", "-", "-af", "alimiter=limit=0.89:level=false:attack=1:release=40",
             "-b:a", "64k", "-map_metadata", "-1", dst], y.tobytes())
        dec = run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", dst, "-ac", "1", "-ar", "44100", "-f", "f32le", "-"]).stdout
        lufs = loudness(np.frombuffer(dec, dtype=np.float32))
        if lufs is None or abs(lufs - target) < 1 or gain >= 10 ** (30 / 20):
            break
        gain *= 10 ** (min(12, target - lufs) / 20)
    return lufs, n / 44100


# ------------------------------------------------------------------------------------------------ build

INK = {"navy": "#1d2f78", "red": "#b3202a", "green": "#14724a", "black": "#1c1c22", "blue": "#1f4fa3", "gold": "#b8862b"}
NUM = "一二三四五六七八九"
WINDS = "東南西北"
FLOWERS, SEASONS = "梅蘭菊竹", "春夏秋冬"


def glyphs():
    s = open(os.path.join(GAME, "assets", "glyphs.js"), encoding="utf8").read()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


def data_uri(path):
    import base64
    return "data:image/webp;base64," + base64.b64encode(open(path, "rb").read()).decode()


def glyph(ch, cx, cy, h, fill, engrave=True):
    """A character, fitted by the page's script into a box `h` high centred on (cx, cy)."""
    eng = ' filter="url(#engrave)"' if engrave else ""
    return f'<path class="fit" data-ch="{ch}" data-cx="{cx}" data-cy="{cy}" data-h="{h}" fill="{fill}"{eng}/>'


def index(text, fill):
    return (f'<text x="27" y="58" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="700" font-size="40" '
            f'fill="{fill}" stroke="#fffaf0" stroke-width="5" paint-order="stroke" filter="url(#soft)">{text}</text>')


def dot(cx, cy, r, c):
    """A traditional dot: coloured rings round a cream ring, a cream eye, a small petal ring on large ones."""
    k = r / 30
    out = [f'<g filter="url(#raise)">',
           f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#g-{c})"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{r * .74}" fill="#fbf5e6"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{r * .6}" fill="url(#g-{c})"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{r * .3}" fill="#fbf5e6"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{r * .17}" fill="{INK[c]}"/>']
    if r > 40:  # the 1 of dots: a ring of small petals and an outer line
        import math
        for i in range(16):
            a = i * math.pi / 8
            out.append(f'<circle cx="{cx + math.cos(a) * r * .87:.1f}" cy="{cy + math.sin(a) * r * .87:.1f}" r="{r * .055:.1f}" fill="#fbf5e6"/>')
        out.append(f'<circle cx="{cx}" cy="{cy}" r="{r * 1.08}" fill="none" stroke="{INK["green"]}" stroke-width="{4 * k:.1f}"/>')
        for i in range(8):
            a = i * math.pi / 4 + math.pi / 8
            out.append(f'<circle cx="{cx + math.cos(a) * r * .45:.1f}" cy="{cy + math.sin(a) * r * .45:.1f}" r="{r * .06:.1f}" fill="{INK["green"]}"/>')
    out.append(f'<ellipse cx="{cx - r * .32:.1f}" cy="{cy - r * .38:.1f}" rx="{r * .3:.1f}" ry="{r * .16:.1f}" fill="#fff" opacity=".35" transform="rotate(-35 {cx - r * .32:.1f} {cy - r * .38:.1f})"/></g>')
    return "".join(out)


# The traditional arrangements (x, y in the 300 x 400 face; colour), from the common Hong Kong sets.
DOTS = {
    1: [(150, 205, "red")],
    2: [(150, 128, "green"), (150, 282, "blue")],
    3: [(88, 112, "blue"), (150, 205, "red"), (212, 298, "green")],
    4: [(97, 135, "blue"), (203, 135, "green"), (97, 275, "green"), (203, 275, "blue")],
    5: [(92, 120, "blue"), (208, 120, "green"), (150, 205, "red"), (92, 290, "green"), (208, 290, "blue")],
    6: [(102, 103, "green"), (198, 103, "green"), (102, 212, "red"), (198, 212, "red"), (102, 302, "red"), (198, 302, "red")],
    7: [(82, 88, "green"), (150, 113, "green"), (218, 138, "green"), (102, 220, "red"), (198, 220, "red"), (102, 308, "red"), (198, 308, "red")],
    8: [(102, 88, "blue"), (198, 88, "blue"), (102, 162, "blue"), (198, 162, "blue"), (102, 236, "blue"), (198, 236, "blue"), (102, 310, "blue"), (198, 310, "blue")],
    9: [(86, 108, "blue"), (150, 108, "blue"), (214, 108, "blue"), (86, 205, "red"), (150, 205, "red"), (214, 205, "red"), (86, 302, "green"), (150, 302, "green"), (214, 302, "green")],
}
DOT_R = {1: 78, 2: 50, 3: 44, 4: 44, 5: 40, 6: 38, 7: 34, 8: 32, 9: 33}


def stick(cx, cy, h, c, turn=0):
    """A bamboo stick: a rounded cane with three joints and a highlight."""
    w = 30
    x, y = cx - w / 2, cy - h / 2
    dark = {"green": "#0b4d30", "red": "#7f1218", "blue": "#163a7a"}[c]
    joints = "".join(f'<rect x="{x - 3}" y="{cy + t * h - 4:.1f}" width="{w + 6}" height="8" rx="4" fill="{dark}"/>' for t in (-0.47, 0, 0.47))
    return (f'<g transform="rotate({turn} {cx} {cy})" filter="url(#raise)"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="15" fill="url(#s-{c})"/>{joints}'
            f'<rect x="{cx - 7}" y="{y + 10}" width="5" height="{h - 20}" rx="2" fill="#fff" opacity=".4"/></g>')


STICKS = {
    2: [(150, 135, "green"), (150, 275, "green")],
    3: [(150, 135, "green"), (100, 275, "green"), (200, 275, "green")],
    4: [(100, 135, "green"), (200, 135, "blue"), (100, 275, "blue"), (200, 275, "green")],
    5: [(90, 135, "green"), (210, 135, "green"), (150, 205, "red"), (90, 275, "green"), (210, 275, "green")],
    6: [(84, 135, "green"), (150, 135, "green"), (216, 135, "green"), (84, 275, "green"), (150, 275, "green"), (216, 275, "green")],
    7: [(150, 100, "red"), (84, 205, "green"), (150, 205, "green"), (216, 205, "green"), (84, 310, "green"), (150, 310, "green"), (216, 310, "green")],
    9: [(84, 100, "green"), (150, 100, "red"), (216, 100, "green"), (84, 205, "green"), (150, 205, "red"), (216, 205, "green"), (84, 310, "green"), (150, 310, "red"), (216, 310, "green")],
}


def bamboo(n):
    if n == 8:  # the eight: an M above a W, the outer sticks straight
        top = [(74, 138, 0), (122, 138, 22), (178, 138, -22), (226, 138, 0)]
        bottom = [(74, 272, 0), (122, 272, -22), (178, 272, 22), (226, 272, 0)]
        return "".join(stick(x, y, 116, "green", t) for x, y, t in top + bottom)
    h = 122 if n in (2, 3, 4, 5, 6) else 94
    return "".join(stick(x, y, h, c) for x, y, c in STICKS[n])


def painting(name, box):
    x0, y0, x1, y1 = box
    p = os.path.join(ART, f"{name}.webp")
    im = Image.open(p)
    k = min((x1 - x0) / im.width, (y1 - y0) / im.height)
    w, h = im.width * k, im.height * k
    return f'<image href="{data_uri(p)}" x="{x0 + (x1 - x0 - w) / 2:.1f}" y="{y0 + (y1 - y0 - h) / 2:.1f}" width="{w:.1f}" height="{h:.1f}" filter="url(#soft)"/>'


def drawn_flower(colour):
    """A plain drawn chrysanthemum, for the painting that may not be used."""
    import math
    petals = "".join(
        f'<ellipse cx="150" cy="{205 - 52}" rx="13" ry="44" fill="{colour}" opacity=".9" transform="rotate({i * 360 / 18:.1f} 150 205)"/>' for i in range(18))
    inner = "".join(
        f'<ellipse cx="150" cy="{205 - 30}" rx="10" ry="28" fill="#f3b33d" transform="rotate({i * 360 / 12 + 15:.1f} 150 205)"/>' for i in range(12))
    leaves = '<path d="M150 260 Q120 330 70 340 Q118 300 150 260Z M150 260 Q182 330 232 338 Q186 300 150 260Z" fill="#3d7a4a"/>'
    return f'<g filter="url(#raise)">{leaves}{petals}{inner}<circle cx="150" cy="205" r="16" fill="#c9771d"/></g>'


def face_markup(k):
    """What is drawn on the face of kind k (300 x 400)."""
    if k < 9:
        return index(k + 1, INK["navy"]) + glyph(NUM[k], 150, 128, 150 if k == 0 else 112, INK["navy"]) + glyph("萬", 150, 272, 150, INK["red"])
    if k < 18:
        n = k - 8
        return index(n, INK["blue"]) + "".join(dot(x, y, DOT_R[n], c) for x, y, c in DOTS[n])
    if k < 27:
        n = k - 17
        return index(n, INK["green"]) + (painting("bird", (36, 48, 270, 370)) if n == 1 else bamboo(n))
    if k < 31:
        return index("ESWN"[k - 27], INK["black"]) + glyph(WINDS[k - 27], 150, 210, 200, INK["black"])
    if k == 31:
        return index("R", INK["red"]) + glyph("中", 150, 210, 210, INK["red"])
    if k == 32:
        return index("G", INK["green"]) + glyph("發", 150, 210, 205, INK["green"])
    if k == 33:
        return (index("Wh", INK["blue"]) + f'<g filter="url(#raise)"><rect x="66" y="78" width="168" height="250" rx="18" fill="none" stroke="{INK["blue"]}" stroke-width="13"/>'
                f'<rect x="90" y="102" width="120" height="202" rx="10" fill="none" stroke="{INK["blue"]}" stroke-width="5"/></g>')
    flower = k < 38
    n = (k - 33) if flower else (k - 37)
    colour = INK["red"] if flower else INK["blue"]
    name = PAINTINGS[n] if flower else PAINTINGS[4 + n]
    art = painting(name, (30, 62, 274, 326)) if name not in UNUSABLE else drawn_flower("#e9b236")
    char = (FLOWERS if flower else SEASONS)[n - 1]
    return index(n, colour) + art + glyph(char, 236, 336, 46, colour, engrave=False)


def defs():
    grad = "".join(
        f'<radialGradient id="g-{c}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="{light}"/><stop offset=".55" stop-color="{INK[c]}"/><stop offset="1" stop-color="{dark}"/></radialGradient>'
        for c, light, dark in (("red", "#e2545b", "#7e1016"), ("green", "#3fa577", "#0a4a2d"), ("blue", "#5a83d6", "#132f6b")))
    sticks = "".join(
        f'<linearGradient id="s-{c}" x1="0" x2="1"><stop offset="0" stop-color="{dark}"/><stop offset=".35" stop-color="{light}"/><stop offset=".7" stop-color="{mid}"/><stop offset="1" stop-color="{dark}"/></linearGradient>'
        for c, light, mid, dark in (("green", "#4cb27c", "#1d8051", "#0c5232"), ("red", "#e0545a", "#b3202a", "#7d1218"), ("blue", "#5a83d6", "#24509f", "#163a7a")))
    filters = ('<filter id="engrave" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="2" stdDeviation=".8" flood-color="#fff" flood-opacity=".8"/>'
               '<feDropShadow dx="0" dy="-1" stdDeviation=".6" flood-color="#000" flood-opacity=".35"/></filter>'
               '<filter id="raise" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="1" dy="3" stdDeviation="2" flood-color="#3b2a10" flood-opacity=".35"/></filter>'
               '<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.5" flood-color="#3b2a10" flood-opacity=".25"/></filter>')
    return f"<defs>{grad}{sticks}{filters}</defs>"


FIT = """(G) => { for (const p of document.querySelectorAll('path.fit')) {
  p.setAttribute('d', G[p.dataset.ch].d); const b = p.getBBox(); const h = +p.dataset.h; const s = h / Math.max(b.height, b.width * 0.9);
  const cx = +p.dataset.cx, cy = +p.dataset.cy;
  p.setAttribute('transform', `translate(${cx - (b.x + b.width / 2) * s} ${cy - (b.y + b.height / 2) * s}) scale(${s})`); } }"""


def svg_for(design, k):
    face = data_uri(os.path.join(ART, f"{design}-{'back' if k == 'back' else 'face'}.webp"))
    body = f'<image href="{face}" x="0" y="0" width="300" height="400" preserveAspectRatio="none"/>'
    if k != "back":
        body += face_markup(k)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="{OUT_W}" height="{OUT_H}">{defs()}{body}</svg>'


def build():
    from playwright.sync_api import sync_playwright
    kinds = list(range(42)) + ["back"]
    G = glyphs()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 400, "height": 400}, device_scale_factor=SHOT)
        os.makedirs(TILES, exist_ok=True)
        for d in DESIGNS:
            # One picture a design (the platform takes at most 500 files from a repository): 11 x 4 cells of
            # OUT_W x OUT_H, kind k at column k % 11, row k // 11, the back in the 43rd cell.
            sheet = Image.new("RGBA", (COLS * OUT_W, ROWS * OUT_H), (0, 0, 0, 0))
            for i, k in enumerate(kinds):
                page.set_content(f'<html><body style="margin:0;background:transparent">{svg_for(d, k)}</body></html>')
                page.evaluate(FIT, G)
                png = page.locator("svg").screenshot(omit_background=True)
                im = Image.open(io.BytesIO(png)).convert("RGBA").resize((OUT_W, OUT_H), Image.LANCZOS)
                sheet.alpha_composite(im, ((i % COLS) * OUT_W, (i // COLS) * OUT_H))
            sheet.save(os.path.join(TILES, f"{d}.webp"), "WEBP", quality=86, method=6)
        browser.close()
    cover()
    stamp()


def tile_with_side(path, w, h, side, depth):  # (path: the tile's picture)
    """A tile's picture with its thickness below and to the right, and a soft shadow."""
    from PIL import ImageDraw, ImageFilter
    t = path.resize((w, h), Image.LANCZOS)
    pad = depth + 18
    out = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    shadow = Image.new("RGBA", out.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([pad + depth, pad + depth + 6, pad + w + depth + 4, pad + h + depth + 10], radius=w // 9, fill=(0, 0, 0, 120))
    out.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(8)))
    body = Image.new("RGBA", out.size, (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle([pad + depth * .6, pad + depth, pad + w + depth * .6, pad + h + depth], radius=w // 9, fill=side)
    out.alpha_composite(body)
    out.alpha_composite(t, (pad, pad))
    return out


def tile_picture(design, k):
    """One tile's picture, cut from its design's sheet."""
    i = 42 if k == "back" else k
    sheet = Image.open(os.path.join(TILES, f"{design}.webp")).convert("RGBA")
    return sheet.crop(((i % COLS) * OUT_W, (i // COLS) * OUT_H, (i % COLS + 1) * OUT_W, (i // COLS + 1) * OUT_H))


def cover():
    """The game's picture (the rules' top, the lobby): our own tiles on the jade felt, a fan of the flowers and seasons
    above a winning hand. No text."""
    W, H = 1280, 720
    bg = Image.open(os.path.join(GAME, "assets", "bg", "jade.webp")).convert("RGBA").resize((W, H), Image.LANCZOS)
    # The fan: eight bonus tiles round a point below the middle.
    for i, k in enumerate([34, 35, 36, 37, 38, 39, 40, 41]):
        t = tile_with_side(tile_picture("ivory", k), 132, 176, (190, 166, 118, 255), 7)
        angle = 42 - i * 12
        r = t.rotate(angle, resample=Image.BICUBIC, expand=True)
        import math
        a = math.radians(angle)
        cx, cy = W / 2 - math.sin(a) * 300, 560 - math.cos(a) * 300
        bg.alpha_composite(r, (int(cx - r.width / 2), int(cy - r.height / 2 - 40)))
    # The hand: four sets and a pair, laid in a row in front.
    hand = [27, 27, 27, 31, 31, 31, 9, 10, 11, 24, 25, 26, 4, 4]
    w, h, gap = 72, 96, 3
    x0 = (W - (len(hand) * (w + gap) + 3 * 14)) / 2
    x = x0
    for i, k in enumerate(hand):
        t = tile_with_side(tile_picture("ivory", k), w, h, (190, 166, 118, 255), 6)
        bg.alpha_composite(t, (int(x - 24), int(H - h - 64 - 24)))
        x += w + gap + (14 if i in (2, 5, 8, 11) else 0)
    bg.convert("RGB").save(os.path.join(GAME, "assets", "cover.webp"), "WEBP", quality=84, method=6)


def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def inputs():
    files = [os.path.join("scripts", "mahjong-tiles.py"), os.path.join("games", "mahjong", "assets", "glyphs.js")]
    files += sorted(os.path.join("art", "mahjong", f) for f in os.listdir(ART) if f.endswith(".webp"))
    return files + [os.path.join("games", "mahjong", "assets", "bg", "jade.webp")]


def outputs():
    out = [os.path.join("games", "mahjong", "assets", "tiles", f"{d}.webp") for d in DESIGNS]
    return sorted(out + [os.path.join("games", "mahjong", "assets", "cover.webp")])


def stamp():
    data = {"inputs": {f: sha(os.path.join(ROOT, f)) for f in inputs()}, "outputs": {f: sha(os.path.join(ROOT, f)) for f in outputs()}}
    with open(os.path.join(ART, "stamp.json"), "w") as f:
        json.dump(data, f, indent=1, sort_keys=True)
        f.write("\n")


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "cover":  # (only the picture, from the tiles there are)
        cover()
        stamp()
        sys.exit(0)
    if len(sys.argv) >= 3 and sys.argv[1] == "prepare":
        prepare(sys.argv[2])
    elif len(sys.argv) >= 2 and sys.argv[1] == "build":
        build()
    else:
        print(__doc__)
        sys.exit(2)
