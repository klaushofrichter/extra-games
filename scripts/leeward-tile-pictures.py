"""Paints every kind of tile by itself, as it lies in the hand: games/leeward/assets/tiles/<id>.webp, and the picture of
the rules for players, assets/turn.webp. Run it again when the painter (assets/paint.js) or its pictures change.

  python3 scripts/leeward-tile-pictures.py
"""
import base64, io, mimetypes, os
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "games", "leeward")


def files(route):
    path = route.request.url.split("http://table", 1)[1].split("?")[0]
    if path == "/":
        return route.fulfill(body="<p>", content_type="text/html")
    f = os.path.join(ROOT, path.replace("/games/leeward/", ""))
    kind = "text/javascript" if f.endswith(".js") else mimetypes.guess_type(f)[0] or "application/octet-stream"
    route.fulfill(body=open(f, "rb").read(), content_type=kind)


def save(url, path, size, quality):
    Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGB").resize(size, Image.LANCZOS).save(path, quality=quality, method=6)


with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    page.on("pageerror", lambda e: print("ERROR", e))
    page.route("http://table/**", files)
    page.goto("http://table/")
    page.evaluate("""async () => { const { pictures, painter } = await import('/games/leeward/assets/paint.js'), { TILES } = await import('/games/leeward/assets/tiles.js'); window.ids = [...TILES.keys()]; window.brush = painter(await pictures(), { res: 512, detail: 128 });
      window.one = (id) => { brush.setMap([{ x: 0, y: 0, id, turn: 0 }]); return brush.paint(0, 0).toDataURL(); };
      window.many = (map, w, h) => { brush.setMap(map); const c = document.createElement('canvas'); c.width = w * 512; c.height = h * 512; const g = c.getContext('2d'); g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, c.width, c.height); for (const t of map) g.drawImage(brush.paint(t.x, t.y), t.x * 512, t.y * 512); return c.toDataURL(); }; }""")
    os.makedirs(os.path.join(ROOT, "assets", "tiles"), exist_ok=True)
    for i in page.evaluate("ids"):
        save(page.evaluate(f"one({i!r})"), os.path.join(ROOT, "assets", "tiles", f"{i}.webp"), (256, 256), 80)
    # A lighthouse at a bridge's end, a bridge, an island that is closed.
    land = [("tower-road", 0, 0, 3), ("way-orchard", 1, 0, 1), ("town-gate", 2, 0, 1), ("hamlet", 3, 0, 3)]
    save(page.evaluate("(m) => many(m, 4, 1)", [{"id": i, "x": x, "y": y, "turn": t} for i, x, y, t in land]), os.path.join(ROOT, "assets", "turn.webp"), (1024, 256), 82)
