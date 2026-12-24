"""The picture of the Orbit Burn study (E-273), from the JSON of scripts/orbit-burn-study.ts (needs Playwright and Pillow):

    python3 scripts/orbit-burn-study-picture.py study.json docs/orbit-burn-ai-study.webp [--findings findings.json]

`--findings` gives the boxes at the top: a list of [bold, text].
"""
import argparse, io, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser()
a.add_argument("data"), a.add_argument("out"), a.add_argument("--findings")
o = a.parse_args()
d = json.loads(Path(o.data).read_text())
C = {(c["part"], c["n"]): c for c in d["cells"]}
N = list(range(2, 9))
MODS = {"slipstream": "Slipstream", "gravity-well": "Gravity Well", "hyper-jump": "Hyper Jump", "early-ignition": "Early Ignition", "sidestep": "Sidestep", "brake": "Emergency Brake", "shield": "Deflector Shield", "extra-tank": "Extra Tank", "computer-reset": "Computer Reset"}
NORMAL, EASY, TEAL, INK, MUTED, LINE, CARD = "#e09a2a", "#3f8fd6", "#5fb0b8", "#f0e8d6", "#a7b2b7", "#334147", "#12191d"


def index(cells, key):
    """Wins against an even share, 100 being fair; over several numbers of ships, each race's share counted alike."""
    won = sum(c["by"][key]["wins"] for c in cells if key in c["by"])
    return 100 * won / sum(c["by"][key]["seats"] / c["n"] for c in cells if key in c["by"])


# ---------- does the better pilot win? ----------
def levels():
    w, left, row, top = 620, 96, 44, 34
    x = lambda v: left + (w - left - 50) * v / 160
    s = "".join(f'<line x1="{x(v)}" x2="{x(v)}" y1="{top - 8}" y2="{top + row * 7 - 6}" stroke="{LINE if v != 100 else INK}" stroke-dasharray="{"" if v != 100 else "4 4"}"/><text x="{x(v)}" y="{top + row * 7 + 14}" class="a" text-anchor="middle">{v}</text>' for v in (0, 50, 100, 150))
    s += f'<text x="{x(100)}" y="16" class="a" text-anchor="middle">an even share</text>'
    for i, n in enumerate(N):
        e, g, y = index([C["levels", n]], "easy"), index([C["levels", n]], "normal"), top + row * i + 14
        s += f'<text x="0" y="{y + 5}">{n} ships</text><line x1="{x(e)}" x2="{x(g)}" y1="{y}" y2="{y}" stroke="{MUTED}" stroke-width="2"/>'
        for v, c, anchor, dx in ((e, EASY, "end", -14), (g, NORMAL, "start", 14)):
            s += f'<circle cx="{x(v)}" cy="{y}" r="8" fill="{c}" stroke="{CARD}" stroke-width="2"/><text x="{x(v) + dx}" y="{y + 5}" class="v" text-anchor="{anchor}">{v:.0f}</text>'
    return f'<svg width="{w}" height="{top + row * 7 + 22}">{s}</svg>'


# ---------- the modifiers ----------
def mods():
    few, many = [C["normal", n] for n in (2, 3, 4)], [C["normal", n] for n in (5, 6, 7, 8)]
    rows = sorted(((index(few + many, m), index(few, m), index(many, m), m) for m in MODS), reverse=True)
    def bar(v):
        k, up = abs(v - 100), v >= 100
        return f'<div class="b"><i style="{"left" if up else "right"}:50%;width:{min(50, k * 1.6):.1f}%;background:{NORMAL if up else EASY}"></i><u style="{"left" if up else "right"}:calc(50% + {min(50, k * 1.6):.1f}% + 8px)">{v:.0f}</u></div>'
    return "".join(f'<tr><th><img src="http://study.test/card/{m}">{MODS[m]}</th><td>{bar(all_)}</td><td>{bar(f)}</td><td>{bar(g)}</td></tr>' for all_, f, g, m in rows)


# ---------- the grid ----------
def tone(v):
    p, k = [0x26, 0x31, 0x36], min(1, abs(v - 100) / 35)
    q = [int((NORMAL if v >= 100 else EASY)[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * k):02x}" for x, y in zip(p, q))


grid = "".join(f'<tr><th>{n} ships</th>' + "".join((lambda v: f'<td><i style="background:{tone(v)}">{v:.0f}</i></td>')(index([C["normal", n]], f"grid {g}")) if g <= n else "<td></td>" for g in range(1, 9)) + "</tr>" for n in N)


# ---------- how many share the win ----------
def shared():
    out = ""
    for n in N:
        c = C["normal", n]
        one, two, more = (100 * x / c["races"] for x in (c["winners"][1], c["winners"][2], sum(c["winners"][3:])))
        out += f'<tr><th>{n} ships</th><td><div class="s">' + "".join(f'<i style="width:{v:.2f}%;background:{col}">{f"{v:.0f} %" if v > 7 else ""}</i>' for v, col in ((one, "#4b5d66"), (two, "#2f8791"), (more, "#7fd0d6"))) + f'</div></td><td class="r">{c["rounds"] / c["races"]:.0f}</td></tr>'
    return out


found = json.loads(Path(o.findings).read_text()) if o.findings else []
html = f'''<!doctype html><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0}}body{{width:1360px;padding:30px;background:#0a0f12;color:{INK};font:17px/1.45 "Inter","Liberation Sans",sans-serif}}
header{{height:270px;border-radius:12px;border:3px solid #4a5358;padding:34px 38px;background:linear-gradient(90deg,#060a0df0 0 42%,#060a0d10 78%),url(http://study.test/cover) 50% 45%/cover}}
h1{{font:800 52px/1.08 "Liberation Sans",sans-serif;color:#ffc45c;width:720px}}header p{{width:600px;margin-top:14px;color:#dfe3e2}}
.f{{display:grid;grid-template-columns:repeat({max(1, len(found))},1fr);gap:16px;margin:18px 0 0}}.f div,section{{background:{CARD};border:2px solid {LINE};border-radius:10px;padding:18px 20px}}.f div{{border-left:5px solid #ffc45c}}.f b{{display:block;color:#ffc45c;font-size:20px;margin-bottom:4px}}
section{{margin-top:18px;padding:22px 26px}}.two{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}h2{{font:800 26px "Liberation Sans",sans-serif;color:#ffc45c}}h2+p,.n{{color:{MUTED}}}.n{{font-size:15px;margin-top:14px}}
table{{width:100%;border-spacing:6px;margin-top:10px}}th{{font-weight:600;text-align:left;white-space:nowrap}}thead th{{color:{MUTED};font-weight:400;font-size:15px;text-align:center}}td{{padding:0}}
td>i{{display:block;font:700 17px/36px "Inter","Liberation Sans",sans-serif;text-align:center;border-radius:5px;color:#fff}}
.m th img{{height:62px;border-radius:4px;vertical-align:middle;margin-right:14px}}.b{{position:relative;height:30px;background:linear-gradient(90deg,transparent calc(50% - 1px),{INK} 0 calc(50% + 1px),transparent 0)}}.b i{{position:absolute;top:3px;bottom:3px;border-radius:3px}}.b u{{position:absolute;top:2px;text-decoration:none;font-weight:700}}
.m td{{width:290px}}.s{{display:flex;height:34px;border-radius:5px;overflow:hidden}}.s i{{font:700 15px/34px "Inter","Liberation Sans",sans-serif;text-align:center;color:#fff}}.s i:last-child{{color:#06232a}}.r{{width:80px;text-align:center;font-weight:700}}
.k{{display:flex;gap:22px;margin:12px 0 4px}}.k span::before{{content:"";display:inline-block;width:14px;height:14px;border-radius:7px;margin-right:8px;vertical-align:-1px;background:var(--c)}}svg{{margin-top:12px}}text{{fill:{INK};font-size:16px}}.a{{fill:{MUTED};font-size:14px}}.v{{font-weight:700}}
</style><header><h1>Orbit Burn: does the better pilot win?</h1><p>{d["races"]:,} races of AI pilots among themselves, with two to eight ships on all three tracks, by the game's real rules. Every pilot saw only what a player sees.</p></header>
<div class="f">{"".join(f"<div><b>{b}</b>{t}</div>" for b, t in found)}</div>
<div class="two"><section><h2>Easy against Normal</h2><p>Wins with both levels at the table; 100 is an even share</p>
<div class="k"><span style="--c:{EASY}">Easy</span><span style="--c:{NORMAL}">Normal</span></div>{levels()}</section>
<section><h2>Who shares the win?</h2><p>Everybody who crosses the line in the same round wins</p>
<div class="k"><span style="--c:#4b5d66">one winner</span><span style="--c:#2f8791">two</span><span style="--c:#7fd0d6">three or more</span></div>
<table><thead><tr><th></th><th></th><th>rounds</th></tr></thead>{shared()}</table></section></div>
<section class="m"><h2>Which modifier helps most?</h2><p>Wins of the ships that were dealt it, all pilots Normal; 100 is an even share</p>
<table><thead><tr><th></th><th>all tables</th><th>2 to 4 ships</th><th>5 to 8 ships</th></tr></thead>{mods()}</table></section>
<section><h2>Is the start fair?</h2><p>Wins by the place on the grid, 1 being the first to move, with the start push for those at the back; 100 is an even share</p>
<table><thead><tr><th></th>{"".join(f"<th>{g}</th>" for g in range(1, 9))}</tr></thead>{grid}</table></section>
<p class="n">{next(iter(C.values()))["races"]:,} races for each number of ships and question, three laps, both directions, on the track the table takes for that many ships; every ship dealt another modifier for one use. A shared win counts as a share of one. Orbit Burn {d["version"]}. AI pilots against AI pilots: people bluff, hold grudges and remember who was in the way.</p>'''
with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page(viewport={"width": 1360, "height": 900}, device_scale_factor=1.5)
    def serve(r):
        path = r.request.url.split("study.test/")[1]
        if path == "cover": r.fulfill(path=str(ROOT / "art/orbit-burn/desktop/finish-gate.jpg"), content_type="image/jpeg")
        elif path.startswith("card/"): r.fulfill(path=str(ROOT / f"games/orbit-burn/assets/card-{path[5:]}.webp"), content_type="image/webp")
        else: r.fulfill(body=html, content_type="text/html")
    g.route("http://study.test/**", serve)
    g.goto("http://study.test/", wait_until="networkidle")
    Image.open(io.BytesIO(g.screenshot(full_page=True))).convert("RGB").save(o.out, quality=88, method=6)
    b.close()
