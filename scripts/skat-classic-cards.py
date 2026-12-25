"""Skat's Classic card design (E-276): the 32 faces of Hold'em's Classic cards (games-service, games/holdem/assets/cards.js
and cards.css, D-468) as pictures in Skat's shape, two to three.
  python3 scripts/skat-classic-cards.py ../games-service

Writes games/skat/assets/cards/classic/*.webp and classic-tournament/{spade,diamond}-*.webp (green spades, orange diamonds).
Needs: playwright with Chromium, Pillow.
"""
import io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright

SERVICE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".games-service")
OUT = os.path.join(os.path.dirname(__file__), "..", "games", "skat", "assets", "cards")
SUITS = {"c": "club", "s": "spade", "h": "heart", "d": "diamond"}
RANKS = {"7": "7", "8": "8", "9": "9", "T": "10", "J": "jack", "Q": "queen", "K": "king", "A": "ace"}
INK = {"s": "#1e8c3c", "d": "#e07f00"}
W, H = 540, 810
# Hold'em's cards are 1.4 times as high as wide, Skat's 1.5: the pips spread over the whole height, the courts keep their shape.
CSS = f"""body {{ margin: 0; }} .hc {{ --w: {W}px; height: {H}px !important; border-radius: 0 !important; box-shadow: none !important; --display: "Liberation Serif", Georgia, serif; }}
.f-classic .hc-court {{ top: 9.9% !important; bottom: 9.9% !important; }}"""


def serve(route):
    path = route.request.url.split("x.test")[1]
    if path == "/":
        route.fulfill(body="<!doctype html><link rel=stylesheet href=/games/holdem/assets/cards.css><body>", content_type="text/html")
    else:
        route.fulfill(path=SERVICE + path, content_type={"js": "text/javascript", "css": "text/css"}.get(path.rsplit(".", 1)[1], "image/webp"))


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": W, "height": H})
    page.route("http://x.test/**", serve)
    page.goto("http://x.test/")
    page.add_style_tag(content=CSS)
    for four in (False, True):
        folder = os.path.join(OUT, "classic-tournament" if four else "classic")
        os.makedirs(folder, exist_ok=True)
        for s, suit in SUITS.items():
            if four and s not in INK:
                continue
            for r, rank in RANKS.items():
                page.evaluate("""async ([c, ink]) => { const m = await import('/games/holdem/assets/cards.js'), art = new Image(); art.src = '/games/holdem/assets/cards/classic.webp'; await art.decode(); document.body.innerHTML = m.card(c, { face: 'classic' });
                  if (ink) document.querySelector('.hc').style.color = ink; }""", [r + s, INK[s] if four else ""])
                page.wait_for_load_state("networkidle")
                page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")
                Image.open(io.BytesIO(page.screenshot())).convert("RGB").save(os.path.join(folder, f"{suit}-{rank}.webp"), quality=84, method=6)
    b.close()
