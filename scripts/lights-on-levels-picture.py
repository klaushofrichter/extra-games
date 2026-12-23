"""The picture of the Lights On level study (E-224, E-229), from the JSON of scripts/lights-on-levels.ts (needs Playwright and Pillow):

    python3 scripts/lights-on-levels-picture.py levels.json docs/lights-on-ai-study.webp

`--findings findings.json` gives the boxes at the top: a list of [bold, text].
"""
import argparse, io, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser()
a.add_argument("data"), a.add_argument("out"), a.add_argument("--findings"), a.add_argument("--version", default="")
o = a.parse_args()
d = json.loads(Path(o.data).read_text())
T = {(t["n"], t["study"], t["crew"], t["stars"]): t["total"] for t in d["tables"]}
N = sorted({t["n"] for t in d["tables"]})
STARS = {3: 1, 4: 1, 5: 2, 6: 2, 7: 3, 8: 3}
HARD, NORMAL, EASY, INK, MUTED, LINE, CARD = "#d55181", "#c98500", "#3987e5", "#f4ead2", "#a9bac4", "#2b4252", "#10222f"

def mix(c, k):  # from the neutral middle towards a pole
    p, q = [int("2a3b47"[i:i + 2], 16) for i in (0, 2, 4)], [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * k):02x}" for x, y in zip(p, q))
def cell(v):
    k = min(1, abs(v - 50) / 45)
    return f'<td><i style="background:{mix("#b67a05" if v >= 50 else "#2f6fc4", k)}">{v:.0f} %</i></td>'

LEVELS = [("easy", "Easy"), ("normal", "Normal"), ("hard", "Hard")]
def crew(n, c): t = T[n, "teams", *c]; return 100 * t["crewWins"] / t["games"]
heat = "".join(f'<tr><th>{n} players<small>{n - STARS[n]} crew, {STARS[n]} stargazer{"s" if STARS[n] > 1 else ""}</small></th>' + "".join(cell(crew(n, (c, st))).replace("<td>", f'<td class="{"same" if c == st else ""}{" gap" if k == 0 and c != "easy" else ""}">') for c, _ in LEVELS for k, (st, _) in enumerate(LEVELS)) + "</tr>" for n in N)
heads = '<tr><th></th>' + "".join(f'<th colspan="3" class="{"gap" if c != "easy" else ""}">Crew {l}</th>' for c, l in LEVELS) + '</tr><tr class="sub"><th>Stargazers</th>' + "".join(f'<th class="{"gap" if k == 0 and c != "easy" else ""}">{l}</th>' for c, _ in LEVELS for k, (_, l) in enumerate(LEVELS)) + "</tr>"

def points(n, level, roles):
    by = T[n, "mixed", "easy", "easy"]["by"]
    return sum(by[f"{level} {r}"]["points"] for r in roles) / sum(by[f"{level} {r}"]["seats"] for r in roles)
def dumbbells(title, roles, labels):
    w, left, row, top, x = 470 if labels else 372, 98 if labels else 0, 50, 44, None
    plot = w - left - 44
    x = lambda v: left + 14 + plot * v / 5
    s = [f'<text x="{left + 14}" y="18" class="h">{title}</text>']
    for v in range(6):
        s.append(f'<line x1="{x(v)}" x2="{x(v)}" y1="{top - 8}" y2="{top + row * len(N) - 12}" stroke="{LINE}"/><text x="{x(v)}" y="{top + row * len(N) + 8}" class="a" text-anchor="middle">{v}</text>')
    for i, n in enumerate(N):
        y = top + row * i + 16
        if labels: s.append(f'<text x="0" y="{y + 5}" class="r">{n} players</text>')
        dots = sorted((points(n, l, roles), c) for l, c in (("easy", EASY), ("normal", NORMAL), ("hard", HARD)))
        s.append(f'<line x1="{x(dots[0][0])}" x2="{x(dots[-1][0])}" y1="{y}" y2="{y}" stroke="{MUTED}" stroke-width="2"/>')
        for v, c in sorted(dots, key=lambda d: d[1] == HARD): s.append(f'<circle cx="{x(v)}" cy="{y + {EASY: 0, NORMAL: -7, HARD: 7}[c]}" r="7" fill="{c}" stroke="{CARD}" stroke-width="2"/>')
        s.append(f'<text x="{x(dots[0][0]) - 13}" y="{y + 5}" class="v" text-anchor="end">{dots[0][0]:.1f}</text><text x="{x(dots[-1][0]) + 13}" y="{y + 5}" class="v">{dots[-1][0]:.1f}</text>')
    return f'<svg width="{w}" height="{top + row * len(N) + 16}">{"".join(s)}</svg>'

found = json.loads(Path(o.findings).read_text()) if o.findings else []
per = next(t["total"]["games"] for t in d["tables"])
html = f'''<!doctype html><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0}}body{{width:1360px;padding:30px;background:#081722;color:{INK};font:17px/1.45 "Inter","Liberation Sans",sans-serif}}
header{{height:250px;border-radius:14px;border:2px solid #b8892f;padding:34px 38px;background:linear-gradient(90deg,#071420e8 0 45%,#07142010 80%),url(cover) 50% 38%/cover}}
h1{{font:700 50px/1.1 "Liberation Serif",serif;color:#ffd05e;width:690px}}header p{{width:600px;margin-top:14px;color:#dfe6e4}}
.f{{display:grid;grid-template-columns:repeat({max(1, len(found))},1fr);gap:16px;margin:18px 0}}.f div,section{{background:{CARD};border:1px solid {LINE};border-radius:12px;padding:18px 20px}}.f div{{border-left:5px solid #ffd05e}}.f b{{display:block;color:#ffe3a0}}
section{{margin-top:18px;padding:22px 26px}}h2{{font:700 27px "Liberation Serif",serif;color:#ffd05e}}h2+p,.n{{color:{MUTED}}}.n{{font-size:15px;margin-top:12px}}
.same i{{outline:2px solid #ffe3a0}}.gap{{padding-left:14px!important}}tr.sub th{{font-weight:400;color:{MUTED};font-size:15px}}tr.sub th:first-child{{text-align:right!important;padding-right:10px}}table{{width:100%;border-spacing:6px;margin-top:10px;table-layout:fixed}}th{{font-weight:600;text-align:left;width:190px}}th small{{display:block;font-weight:400;color:{MUTED};font-size:14px}}thead th{{text-align:center;width:auto;vertical-align:bottom}}thead th:first-child{{width:190px}}
td{{padding:0}}td i{{display:block;font:700 19px/46px "Inter","Liberation Sans",sans-serif;text-align:center;border-radius:6px;color:#fff}}
.k{{display:flex;gap:22px;margin:10px 0 14px}}.k span::before{{content:"";display:inline-block;width:14px;height:14px;border-radius:7px;margin-right:8px;vertical-align:-1px;background:var(--c)}}
.k .fr::before{{border-radius:4px;background:none;border:2px solid #ffe3a0;width:16px;height:12px}}.d{{display:flex;gap:22px}}text{{fill:{INK};font-size:16px}}.h{{font-weight:700}}.a{{fill:{MUTED};font-size:14px}}.v{{font-size:15px;font-weight:600}}
</style><header><h1>Lights On: does a better AI player win?</h1><p>{d["games"]:,} rounds of AI players among themselves, with three to eight players, through the game's real rules. Every AI player saw only what a player sees.</p></header>
<div class="f">{"".join(f"<div><b>{b}</b>{t}</div>" for b, t in found)}</div>
<section><h2>Who wins the round?</h2><p>How often the crew wins, when the whole crew plays at one level and all stargazers at one level</p>
<table><thead>{heads}</thead>{heat}</table>
<div class="k" style="margin-bottom:0"><span style="--c:#b67a05">the crew wins more often</span><span style="--c:#2f6fc4">the stargazers win more often</span><span style="--c:#2a3b47">about even (50 %)</span><span class="fr">framed: the same level on both sides</span></div></section>
<section><h2>What does a level earn?</h2><p>Points a player makes in a round, with all three levels at the table: 3 for winning, 2 for the favourite district</p>
<div class="k"><span style="--c:{EASY}">Easy</span><span style="--c:{NORMAL}">Normal</span><span style="--c:{HARD}">Hard</span></div>
<div class="d">{dumbbells("All players", ["crew", "stars"], True)}{dumbbells("As crew", ["crew"], False)}{dumbbells("As stargazer", ["stars"], False)}</div></section>
<p class="n">{per:,} rounds for each number of players and combination; a win rate is good to about ±{98 / per ** 0.5:.1f} points (95 %). {"Lights On " + o.version + ". " if o.version else ""}AI players against AI players: people talk, promise and accuse, which no simulation shows. Tool: npm run sim:lights-on-levels; the write-up: docs/lights-on-ai.md in extra-games.</p>'''
with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page(viewport={"width": 1360, "height": 900}, device_scale_factor=1.5)
    g.route("**/cover", lambda r: r.fulfill(path=str(ROOT / "games/lights-on/assets/cover.webp"), content_type="image/webp"))
    g.route("http://study.test/", lambda r: r.fulfill(body=html, content_type="text/html"))
    g.goto("http://study.test/", wait_until="networkidle")
    Image.open(io.BytesIO(g.screenshot(full_page=True))).convert("RGB").save(o.out, quality=88, method=6)
    b.close()
