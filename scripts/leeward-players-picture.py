"""Takes the pictures of the two studies (scripts/leeward-players.html and leeward-points.html; their numbers are those of
docs/leeward-players.md and docs/leeward-points.md).

    python3 scripts/leeward-players-picture.py [folder]     # docs/ by default

The website shows it, too (games-service, apps/cloud/public/site/games/leeward/players.webp and points.webp, each with a -small one).
"""
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "docs"
with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={"width": 1440, "height": 900})
    for name in ("leeward-players", "leeward-points"):
        page.goto((HERE / f"{name}.html").as_uri())
        page.wait_for_timeout(400)
        picture = Image.open(io.BytesIO(page.screenshot(full_page=True))).convert("RGB")
        picture.save(OUT / f"{name}.webp", quality=88, method=6)
        print(name, picture.size)
