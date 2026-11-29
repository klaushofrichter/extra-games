"""Builds Skat's card faces (E-056) from the split English-pattern deck of skaat-deck (MIT packaging of Dmitry Fomin's
CC0 "English pattern playing cards deck" on Wikimedia Commons): marks the suit symbols and indices of every card, makes
the files small with svgo, and writes the classic colours and the tournament colours (spades green, diamonds orange;
clubs and hearts stay as they are). Only the suit marks change colour: the court figures keep theirs.

    python3 scripts/skat-cards.py <skaat-deck>/resources/cards

Needs Playwright's Chromium (scripts/e2e/requirements.txt) to measure where things are, and svgo (`npx -y svgo@3.3.2`).
Writes games/skat/assets/cards/english/*.svg and english-tournament/{spade,diamond}-*.svg. A later design (the Berlin
pattern) goes beside it in cards/<design>/ (and cards/<design>-tournament/) with the same file names (a bundle
allows six levels of folders, so the variants are not one level deeper).
"""
import os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "games", "skat", "assets", "cards", "english")
SUITS = {"club": "rgb(0, 0, 0)", "spade": "rgb(0, 0, 0)", "heart": "rgb(244, 67, 54)", "diamond": "rgb(244, 67, 54)"}
RANKS = ["7", "8", "9", "10", "jack", "queen", "king", "ace"]
# Stand-in colours while optimising, one per suit, so the suit marks can be told from the figures' own black and red.
MARK = {"club": "#000001", "spade": "#000002", "heart": "#f44301", "diamond": "#f44302"}
CLASSIC = {"club": "#000", "spade": "#000", "heart": "#f44336", "diamond": "#f44336"}
TOURNAMENT = {"club": "#000", "spade": "#2e7d32", "heart": "#f44336", "diamond": "#fb8c00"}
# On a court card the suit marks sit in fixed places (viewBox units, left/top of their boxes): the index letter and
# the small pip in two corners, and the big pip inside the frame's corners.
COURT_MARKS = [(5.2, 7.8), (84.5, 121.5), (84.5, 120.2), (3.8, 23.7), (83.2, 107.0), (15.7, 11.8), (15.8, 11.8), (63.4, 107.0)]

MARK_JS = """([col, court, places, mark]) => {
  const svg = document.querySelector('svg'), vb = svg.viewBox.baseVal, R = svg.getBoundingClientRect(), k = vb.width / R.width;
  let n = 0;
  for (const el of svg.querySelectorAll('path, rect, circle, ellipse, polygon')) {
    if (getComputedStyle(el).fill !== col || el.getAttribute('id') === 'rect26713') continue;
    const r = el.getBoundingClientRect(), x = (r.left - R.left) * k, y = (r.top - R.top) * k;
    if (court && !places.some(([px, py]) => Math.abs(px - x) < 0.4 && Math.abs(py - y) < 0.4)) continue;
    el.style.fill = mark;
    n++;
  }
  svg.removeAttribute('width'); svg.removeAttribute('height');
  return [n, new XMLSerializer().serializeToString(svg)];
}"""


def main():
    os.makedirs(OUT + "-tournament", exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="skat-cards-")
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 950, "height": 1426})
        for suit, col in SUITS.items():
            for rank in RANKS:
                name = f"{suit}-{rank}"
                svg = open(os.path.join(SRC, f"{name}.svg"), encoding="utf8").read()
                page.set_content("<body style='margin:0'>" + svg.split("?>", 1)[1] + "</body>")
                page.evaluate("() => { const s = document.querySelector('svg'); s.setAttribute('width', '950'); s.setAttribute('height', '1426'); }")
                n, marked = page.evaluate(MARK_JS, [col, rank in ("jack", "queen", "king"), COURT_MARKS, MARK[suit]])
                court = rank in ("jack", "queen", "king")
                if court and n != 6 or not court and n < 3:
                    raise SystemExit(f"{name}: found {n} suit marks")
                open(os.path.join(tmp, f"{name}.svg"), "w", encoding="utf8").write(marked)
        b.close()
    subprocess.run(["npx", "-y", "svgo@3.3.2", "-q", "-p", "2", "-f", tmp, "-o", tmp], check=True)
    for f in sorted(os.listdir(tmp)):
        suit = f.split("-")[0]
        svg = open(os.path.join(tmp, f), encoding="utf8").read()
        assert MARK[suit] in svg, f
        svg = re.sub(r"\s(id|class)=\"[^\"]*\"", "", svg)
        open(os.path.join(OUT, f), "w", encoding="utf8").write(svg.replace(MARK[suit], CLASSIC[suit]))
        if TOURNAMENT[suit] != CLASSIC[suit]:
            open(os.path.join(OUT + "-tournament", f), "w", encoding="utf8").write(svg.replace(MARK[suit], TOURNAMENT[suit]))
    print("written to", OUT)


main()
