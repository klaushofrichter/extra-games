"""Browser check for Copper Pipes' instruments east of the hex (E-107) on a real games-service Table Host.

The gallery (made-up views mounted on the board page, as Skat's layout gallery does): for 1 to 8 players, 2, 3 and 4
teams, facing south and north, the instrument shows one tube per side in table order (the box fitting their number),
clear of every plate, badge, cell, valve and the status box; its values, dials and lamps are the view's; a value that
changes glides there (the level passes values in between, the dial counts along) and whenIdle waits for it; a lamp
fades out when its front goes out; a tap switches to the thermometer (cross-fade) and back; facing north nothing moves
and only the text turns; with one player the tube and the thermometer stand side by side, and a tap changes nothing;
teams show two layers of colour and the team letter. Then real games of AI players: 8 players mid-game (the tubes
against the seat plates' points, lamps dark for fronts that are out, the thermometer against the status box's pile), and
the screenshots for Klaus.

Then the board's end at any moment (E-226): the made-up board is destroyed and its root emptied, as the platform does
it, while each of its animations runs (the glide, a fitting turning into place, steam on its way, a puff, the light
show, the pressure gauge); nothing it had scheduled may run after that, and whenIdle answers. Then real games of AI
players are ended in the middle of a glide.

  python3 scripts/e2e/copper_pipes_instruments.py out/       (--teardown: only the board's end)
"""
import os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
SHOTS = os.environ.get("E2E_INSTR_SHOTS", OUT)
os.makedirs(SHOTS, exist_ok=True)
ROUND5 = os.environ.get("E2E_ROUND5_SHOTS", OUT)  # Klaus's fifth round (E-109, E-110)
os.makedirs(ROUND5, exist_ok=True)
PORT = int(os.environ.get("PORT", "8140"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "copper-pipes-instruments")
CHROMIUM = os.environ.get("CHROMIUM_PATH")

# A made-up view of `n` players (or teams), the board facing `rot`, mounted on the board page.
GALLERY = """async ([n, teams, rot, mode, values, outs, pile, extra]) => {
  const kit = await import('/shared/board-kit.js');
  const mod = await import('/games/copper-pipes/board.js');
  const ins = await import('/games/copper-pipes/assets/instruments.js');
  window.__gal?.destroy();
  document.querySelector('#cp-gallery')?.remove();
  const host = document.createElement('div');
  host.id = 'cp-gallery';
  host.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:100000;background:#000';
  document.body.appendChild(host);
  const layout = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8;
  const edges = { 1: ['south'], 2: ['south', 'north'], 4: ['south', 'west', 'north', 'east'], 6: ['south', 'south', 'north', 'north', 'east', 'west'], 8: ['south', 'south', 'south', 'north', 'north', 'north', 'east', 'west'] }[layout];
  const seats = edges.slice(0, n).map((edge, seat) => ({ seat, edge }));
  // The rules' playing order (clockwise, E-109) and inlets (pipes.ts), from the rim ports.
  const RANK = ['south', 'west', 'north', 'east'];
  const order = [...seats].sort((a, b) => RANK.indexOf(a.edge) - RANK.indexOf(b.edge) || b.seat - a.seat).map((s) => s.seat);
  const south = seats.filter((s) => s.edge === 'south').length || 1, start = 90 - ((360 / n) * (south - 1)) / 2;
  const used = new Set(), ports = [];
  for (let k = 0; k < n; k++) {
    const want = (((start + (k * 360) / n) % 360) + 360) % 360;
    let best = -1, bd = Infinity;
    ins.RIM_PORTS.forEach((p, i) => { if (used.has(i)) return; const d = Math.min(Math.abs(p.angle - want), 360 - Math.abs(p.angle - want)); if (d < bd - 1e-9) { bd = d; best = i; } });
    used.add(best); ports.push(ins.RIM_PORTS[best]);
  }
  const names = ['Klaus', 'Bob', 'Tom', 'Rosa', 'Otto', 'Theo', 'Leo', 'Bea'];
  const colors = ['#f0d24b', '#62b6ec', '#e8474e', '#ef8a3d', '#81d08f', '#9e6bf0', '#dde3e8', '#ee90ce'];
  const fronts = {}, scores = {}, sideScores = {}, handCounts = {}, team = {}, teamMark = {};
  order.forEach((seat, i) => {
    const status = outs[i] ?? 'running';
    const len = values[i] ?? 0;
    fronts[seat] = { cell: ports[i].cell, side: ports[i].side, status, len, trail: [], outAt: status === 'running' ? null : 5 };
    scores[seat] = status === 'burst' ? len - Math.floor(len / 2) : status === 'sealed' ? 2 * len : len;
    handCounts[seat] = status === 'running' ? 3 : 0;
    team[seat] = teams ? i % (n / 2) : i;
    if (teams) teamMark[seat] = 'ABCD'[i % (n / 2)];
  });
  order.forEach((seat) => { sideScores[seat] = teams ? order.filter((x) => team[x] === team[seat]).reduce((s, x) => s + scores[x], 0) : scores[seat]; });
  const view = Object.assign({ mode, teams, teamMark, notice: '', order, turn: order[0], phase: 'playing', starter: { pick: null, draw: null }, moveNo: 12,
    board: Array(61).fill(null), fronts, names: Object.fromEntries(order.map((s) => [s, names[s]])), team, handCounts, scores, sideScores, pile,
    boiler: true, handSize: 3, turnMs: 0, last: null, ending: null, winners: [], seal: { factor: 2, bonus: 0 } }, extra || {});
  const pos = kit.seatPositions(edges);
  const info = {
    players: seats.map((s) => ({ id: 'p' + s.seat, name: names[s.seat], kind: 'ai', location: 'local', seat: s.seat, connected: true, ready: true, color: colors[s.seat] })),
    seatColors: {}, seatEdges: edges, seatPositions: pos, frontEdge: rot === 180 ? 'north' : 'south', rotation: rot, controlSeats: [], boardControl: true,
    settings: {}, prefs: {}, timers: {}, now: Date.now(), receivedAt: Date.now(), over: false, aiThinking: [], sound: false,
  };
  const b = mod.mount(host, { gameId: 'copper-pipes', act: async () => ({ ok: true }), skipTimer: async () => ({ ok: true }) });
  b.update(view, [], info);
  window.__gal = b; window.__galView = view; window.__galInfo = info;
  await new Promise((r) => setTimeout(r, 300));
  return order;
}"""

# The instrument as drawn: its tubes, what they show, and anything it comes within 6 px of.
READ = """() => {
  const root = document.querySelector('#cp-gallery') || document;
  const g = root.querySelector('.cpi');
  if (!g || g.hasAttribute('hidden')) return { shown: false };
  const show = g.dataset.show;
  const vis = (sel) => { const e = g.querySelector(sel); return e ? Number(getComputedStyle(e).opacity) : -1; };
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
  const parts = [];
  if (show !== 'thermo') parts.push(['the scales', box(g.querySelector('.cpi-scales > g[filter]'))]);
  if (show !== 'scales') parts.push(['the thermometer', box(g.querySelector('.cpi-thermo > g[filter]'))]);
  const lp = g.querySelector('.cpi-leverplate');
  if (lp) parts.push(['the lever plate', box(lp)]);
  const near = [];
  const test = (r, what) => { for (const [pn, s] of parts) { const d = Math.hypot(Math.max(r.left - s.right, s.left - r.right, 0), Math.max(r.top - s.bottom, s.top - r.bottom, 0)); if (d < 6) near.push(`${what} ${Math.round(d)} px from ${pn}`); } };
  root.querySelectorAll('.kit-plate').forEach((e) => test(e.getBoundingClientRect(), 'a plate'));
  root.querySelectorAll('.cp-badge').forEach((e) => test(e.getBoundingClientRect(), 'a badge'));
  root.querySelectorAll('.cp-valve').forEach((e) => test(e.getBoundingClientRect(), 'a valve'));
  root.querySelectorAll('.cp-cell').forEach((e) => test(e.getBoundingClientRect(), 'a cell'));
  const st = root.querySelector('.cp-status'); if (st) test(st.getBoundingClientRect(), 'the status box');
  const rk = root.querySelector('.cp-rank'); if (rk && !rk.hidden) test(rk.getBoundingClientRect(), 'the ranking');
  const tubes = [...g.querySelectorAll('.cpi-tube')].map((t) => ({ value: Number(t.dataset.value), names: t.dataset.names, lit: t.dataset.lit === '1',
    lamp: Number(getComputedStyle(t.querySelector('.cpi-lamp')).opacity), dial: t.querySelector('.cpi-num').textContent,
    level: Number(t.querySelector('.cpi-level').getAttribute('width')), layers: t.querySelectorAll('[clip-path] rect:not([fill^="url"])').length,
    chip: (t.querySelector('.cpi-chip') || {}).textContent || '', y: Number(t.querySelector('.cpi-level').getAttribute('y')),
    lead: t.classList.contains('lead'), ring: Number(getComputedStyle(t.querySelector('.cpi-lead')).opacity), pulse: getComputedStyle(t.querySelector('.cpi-lead')).animationName }));
  const turned = [...g.querySelectorAll('.cp-t')].filter((t) => /rotate\\(180/.test(t.getAttribute('transform') || '')).length;
  return { shown: true, show, scales: vis('.cpi-scales'), thermo: vis('.cpi-thermo'), tubes, near, full: Number(g.dataset.full), pile: g.querySelector('.cpi-pile-n').textContent,
    turned, texts: g.querySelectorAll('.cp-t').length, box: parts.map(([n, b]) => [n, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]),
    status: box(st), lever: lp ? lp.style.transform : '' };
}"""

# Records a tube's liquid level and dial every frame, for `ms`.
TRACE = """([i, ms]) => new Promise((res) => {
  const root = document.querySelector('#cp-gallery') || document;
  const t = root.querySelectorAll('.cpi-tube')[i], out = [], t0 = performance.now();
  const f = (now) => { out.push([Math.round(now - t0), Number(t.querySelector('.cpi-level').getAttribute('width')), t.querySelector('.cpi-num').textContent, Number(getComputedStyle(t.querySelector('.cpi-lamp')).opacity)]);
    if (now - t0 < ms) requestAnimationFrame(f); else res(out); };
  requestAnimationFrame(f); })"""

UPDATE = """([patch]) => { const v = structuredClone(window.__galView); for (const [k, val] of Object.entries(patch)) {
    if (k === 'fronts') for (const [s, f] of Object.entries(val)) v.fronts[s] = { ...v.fronts[s], ...f }; else v[k] = { ...(typeof v[k] === 'object' && !Array.isArray(v[k]) ? v[k] : {}), ...val }; }
  if (patch.phase) v.phase = patch.phase.v; if (patch.pile !== undefined) v.pile = patch.pile.v;
  window.__galView = v; window.__gal.update(v, [], window.__galInfo); return true; }"""


def gallery(page):
    # Every number of players and teams, facing south and north: the box fits the tubes and keeps clear of everything.
    heights = {}
    for teams in (False, True):
        for n in ([4, 6, 8] if teams else range(1, 9)):
            for rot in (0, 180):
                vals = [27, 20, 18, 14, 14, 13, 7, 6][:n]
                page.evaluate(GALLERY, [n, teams, rot, "scoring", vals, [], 20, None])
                r = page.evaluate(READ)
                where = f"{n} players{' in teams' if teams else ''}, facing {rot}"
                assert r["shown"], where
                sides = n // 2 if teams else n
                assert len(r["tubes"]) == sides, f"{where}: {len(r['tubes'])} tubes"
                assert not r["near"], f"{where}: {r['near']}"
                # Table order, top to bottom, whatever the values (and whatever the facing).
                ys = [t["y"] for t in r["tubes"]]
                assert ys == sorted(ys), f"{where}: tubes out of order"
                # The status box and ranking stay west, the instrument east, in both facings (E-107).
                assert r["status"]["right"] < 600, f"{where}: the status box at {r['status']}"
                assert all(b[1] > 1300 for b in r["box"]), f"{where}: the instrument at {r['box']}"
                if rot == 180:
                    assert r["turned"] == r["texts"] and r["texts"] > 0, f"{where}: {r['turned']} of {r['texts']} texts turned"
                else:
                    assert r["turned"] == 0, f"{where}: text turned facing south"
                if teams:
                    assert all(t["layers"] == 2 for t in r["tubes"]), f"{where}: team tubes without two layers {r['tubes']}"
                    assert [t["chip"] for t in r["tubes"]] == list("ABCD"[:sides]), f"{where}: team letters {[t['chip'] for t in r['tubes']]}"
                if n == 1:
                    assert r["show"] == "both" and r["scales"] > 0.99 and r["thermo"] > 0.99 and not r["lever"], f"{where}: side by side {r}"
                if rot == 0:
                    heights[(n, teams)] = r["box"][0][4] - r["box"][0][2]
                    name = {(1, False): "1-player", (4, False): "4-players", (8, True): "teams-4"}.get((n, teams))
                    if name:
                        page.screenshot(path=os.path.join(SHOTS, f"instruments-gallery-{name}.png"))
                elif n == 8 and not teams:
                    page.screenshot(path=os.path.join(SHOTS, "instruments-gallery-8-north.png"))
    for n in range(2, 9):
        assert heights[(n, False)] > heights[(n - 1, False)], f"the box does not grow from {n - 1} to {n} players: {heights}"
    print("box heights by players:", {k[0]: v for k, v in heights.items() if not k[1]}, "teams:", {k[0] // 2: v for k, v in heights.items() if k[1]})

    # Values: 8 players, the view's points on the dials, the levels in proportion on the full scale.
    order = page.evaluate(GALLERY, [8, False, 0, "scoring", [27, 20, 18, 14, 14, 13, 7, 6], ["running", "vented", "running", "vented", "vented", "vented", "burst", "burst"], 2, None])
    r = page.evaluate(READ)
    vals = [27, 20, 18, 14, 14, 13, 4, 3]  # burst halves the score
    assert [t["value"] for t in r["tubes"]] == vals and [int(t["dial"]) for t in r["tubes"]] == vals, r["tubes"]
    full = r["full"]
    for t in r["tubes"]:
        assert abs(t["level"] - r["tubes"][0]["level"] * t["value"] / 27) < 1.5, f"levels out of proportion: {r['tubes']}"
    assert [t["lit"] for t in r["tubes"]] == [True, False, True, False, False, False, False, False]
    assert all((t["lamp"] > 0.99) == t["lit"] for t in r["tubes"]), r["tubes"]
    page.screenshot(path=os.path.join(SHOTS, "instruments-gallery-8-players.png"))
    # A value changes: the level glides there and the dial counts along (about 0.7 s, ease-out); whenIdle waits.
    page.evaluate("window.__idle = null; window.__t0 = performance.now()")
    page.evaluate(UPDATE, [{"scores": {str(order[0]): 33}, "sideScores": {str(order[0]): 33}, "fronts": {str(order[0]): {"len": 33}}}])
    page.evaluate("() => { window.__gal.whenIdle().then(() => window.__idle = performance.now() - window.__t0); }")
    tr = page.evaluate(TRACE, [0, 1000])
    dials = [int(x[2]) for x in tr]
    levels = [x[1] for x in tr]
    inbetween = [x for x in tr if 27 < int(x[2]) < 33]
    assert dials[-1] == 33 and len(set(dials)) >= 5, f"the dial does not count up: {dials}"
    assert len(set(round(l) for l in levels)) >= 8 and levels == sorted(levels), f"the level does not glide up: {levels}"
    done = next(x[0] for x in tr if int(x[2]) == 33 and x[1] == levels[-1])
    assert 450 <= done <= 900, f"the level arrived after {done} ms"
    wait(lambda: page.evaluate("window.__idle") is not None, 5, "whenIdle")
    assert page.evaluate("window.__idle") >= 550, f"whenIdle answered after {page.evaluate('window.__idle')} ms, before the tube arrived"
    print(f"a tube from 27 to 33: {len(inbetween)} frames in between, there after {done} ms; whenIdle after {page.evaluate('window.__idle'):.0f} ms")
    # A burst halves it: the level falls back smoothly.
    page.evaluate(UPDATE, [{"scores": {str(order[0]): 17}, "fronts": {str(order[0]): {"status": "burst"}}}])
    tr = page.evaluate(TRACE, [0, 1000])
    levels = [x[1] for x in tr]
    assert levels == sorted(levels, reverse=True) and len(set(round(l) for l in levels)) >= 8, f"the level does not fall smoothly: {levels}"
    # The lamp of a front that goes out fades (not at once).
    lamp = [x[3] for x in tr]
    assert lamp[-1] < 0.01 and any(0.05 < x < 0.95 for x in lamp), f"the lamp does not fade out: {lamp}"
    # A value beyond the scale steps it up, animated, and the scale does not shrink after.
    page.evaluate(UPDATE, [{"scores": {str(order[2]): full + 5}, "fronts": {str(order[2]): {"len": full + 5}}}])
    time.sleep(1.0)
    r2 = page.evaluate(READ)
    assert r2["full"] == full + 20, f"the scale {full} → {r2['full']} for {full + 5}"
    page.evaluate(UPDATE, [{"scores": {str(order[2]): 1}, "fronts": {str(order[2]): {"len": 1}}}])
    time.sleep(1.0)
    assert page.evaluate(READ)["full"] == full + 20, "the scale shrank"
    # The end: every lamp dark, the tubes in the same order.
    before = [t["y"] for t in page.evaluate(READ)["tubes"]]
    page.evaluate(UPDATE, [{"phase": {"v": "over"}}])
    time.sleep(0.8)
    r = page.evaluate(READ)
    assert not any(t["lit"] for t in r["tubes"]) and all(t["lamp"] < 0.01 for t in r["tubes"]), r["tubes"]
    assert [t["y"] for t in r["tubes"]] == before

    # A tap switches to the thermometer (cross-fade) and back; the pile is the view's.
    page.evaluate(GALLERY, [8, False, 0, "scoring", [27, 20, 18, 14, 14, 13, 7, 6], [], 9, None])
    box = page.locator("#cp-gallery .cpi").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.5)
    time.sleep(0.2)
    mid = page.evaluate(READ)
    assert mid["show"] == "thermo" and 0.02 < mid["thermo"] < 0.98, f"no cross-fade: {mid['scales']} / {mid['thermo']}"
    time.sleep(0.5)
    r = page.evaluate(READ)
    assert r["thermo"] > 0.99 and r["scales"] < 0.01 and r["pile"] == "9", r
    page.screenshot(path=os.path.join(SHOTS, "instruments-gallery-thermometer.png"))
    page.evaluate(UPDATE, [{"pile": {"v": 3}}])
    time.sleep(0.9)
    assert page.evaluate(READ)["pile"] == "3"
    page.mouse.click(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.5)
    time.sleep(0.6)
    assert page.evaluate(READ)["show"] == "scales"
    # Last front running: the pipe length; PIPE on the band.
    page.evaluate(GALLERY, [4, False, 0, "survival", [12, 9, 15, 4], ["running", "burst"], 9, None])
    r = page.evaluate(READ)
    assert [t["value"] for t in r["tubes"]] == [12, 9, 15, 4], r["tubes"]
    assert page.locator("#cp-gallery .cpi-unit").text_content() == "PIPE"
    # One player: a tap changes nothing.
    page.evaluate(GALLERY, [1, False, 0, "scoring", [41], [], 30, None])
    box = page.locator("#cp-gallery .cpi").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.7, box["y"] + box["height"] * 0.5)
    time.sleep(0.5)
    r = page.evaluate(READ)
    assert r["show"] == "both" and r["scales"] > 0.99 and r["thermo"] > 0.99, r
    leaders_and_ranking(page)
    # Turned east or west (a remote board): no instrument.
    page.evaluate(GALLERY, [4, False, 90, "scoring", [1, 2, 3, 4], [], 9, None])
    assert not page.evaluate(READ)["shown"], "an instrument on a board turned east"
    page.evaluate("window.__gal?.destroy(); document.querySelector('#cp-gallery')?.remove()")


# The ranking at the end, as drawn: each line's height, whether any name is cut, and anything within 6 px of the box.
RANKING = """() => {
  const root = document.querySelector('#cp-gallery') || document, k = root.querySelector('.cp-rank');
  if (!k || k.hidden) return { shown: false };
  const s = k.getBoundingClientRect(), near = [];
  const test = (r, what) => { const d = Math.hypot(Math.max(r.left - s.right, s.left - r.right, 0), Math.max(r.top - s.bottom, s.top - r.bottom, 0)); if (d < 6) near.push(`${what} ${Math.round(d)} px from the ranking`); };
  root.querySelectorAll('.kit-plate').forEach((e) => test(e.getBoundingClientRect(), 'a plate'));
  root.querySelectorAll('.cp-badge').forEach((e) => test(e.getBoundingClientRect(), 'a badge'));
  root.querySelectorAll('.cp-valve').forEach((e) => test(e.getBoundingClientRect(), 'a valve'));
  root.querySelectorAll('.cp-cell').forEach((e) => test(e.getBoundingClientRect(), 'a cell'));
  test(root.querySelector('.cp-status').getBoundingClientRect(), 'the status box');
  const lines = [...k.querySelectorAll('li')].map((li) => ({ text: li.textContent.trim(), h: li.getBoundingClientRect().height,
    cut: [...li.querySelectorAll('.cp-nm, .cp-who')].some((e) => e.scrollWidth > e.clientWidth + 1) }));
  return { shown: true, lines, near, box: [s.left, s.top, s.right, s.bottom].map(Math.round), inside: k.scrollHeight <= k.clientHeight + 1 };
}"""


def leaders_and_ranking(page):
    """The leader's frame (E-109): the highest dial pulses, ties all pulse, nothing at 0; it follows the glide. The team
    ranking with long names (E-110) fits without wrapping, clear of everything, in both facings."""
    page.evaluate(GALLERY, [8, False, 0, "scoring", [27, 27, 18, 14, 14, 13, 7, 6], [], 9, None])
    r = page.evaluate(READ)
    assert [t["lead"] for t in r["tubes"]] == [True, True] + [False] * 6, r["tubes"]
    assert all(t["ring"] > 0.9 and t["pulse"] == "cpi-lead" for t in r["tubes"][:2]) and all(t["ring"] < 0.05 for t in r["tubes"][2:]), r["tubes"]
    time.sleep(0.4)
    page.screenshot(path=os.path.join(ROUND5, "leader-frames-tie.png"))
    page.screenshot(path=os.path.join(ROUND5, "leader-frames-tie-close.png"), clip={"x": 1380, "y": 200, "width": 400, "height": 700})
    # One leader, as the third tube's value glides past the others: it takes the frame on the way.
    order = page.evaluate(GALLERY, [4, False, 0, "scoring", [12, 9, 15, 4], [], 9, None])
    assert [t["lead"] for t in page.evaluate(READ)["tubes"]] == [False, False, True, False]
    page.evaluate(UPDATE, [{"scores": {str(order[1]): 20}, "fronts": {str(order[1]): {"len": 20}}}])
    seen = page.evaluate("""() => new Promise((res) => { const root = document.querySelector('#cp-gallery'), out = [], t0 = performance.now();
      const f = (now) => { const ts = [...root.querySelectorAll('.cpi-tube')]; out.push([ts[1].querySelector('.cpi-num').textContent, ts.map((t) => t.classList.contains('lead'))]);
        if (now - t0 < 1000) requestAnimationFrame(f); else res(out); }; requestAnimationFrame(f); })""")
    ties = [x for x in seen if x[0] == "15"]
    assert ties and all(x[1][1] and x[1][2] for x in ties), f"no shared frame as the values met: {seen}"
    assert seen[-1][1] == [False, True, False, False], seen[-1]
    page.screenshot(path=os.path.join(ROUND5, "leader-frame-one.png"), clip={"x": 1380, "y": 300, "width": 400, "height": 500})
    # Nothing pulses while every value is 0.
    page.evaluate(GALLERY, [4, False, 0, "scoring", [0, 0, 0, 0], [], 48, None])
    assert not any(t["lead"] for t in page.evaluate(READ)["tubes"])
    # Teams: the highest team value; Last front running: the longest pipe.
    page.evaluate(GALLERY, [8, True, 0, "scoring", [27, 20, 18, 14, 14, 13, 7, 6], [], 9, None])
    tubes = page.evaluate(READ)["tubes"]
    top = max(t["value"] for t in tubes)
    assert [t["lead"] for t in tubes] == [t["value"] == top for t in tubes], tubes
    page.evaluate(GALLERY, [4, False, 0, "survival", [12, 9, 15, 4], ["running", "burst"], 9, None])
    assert [t["lead"] for t in page.evaluate(READ)["tubes"]] == [False, False, True, False]
    # Reduced motion: a steady frame.
    page.emulate_media(reduced_motion="reduce")
    page.evaluate(GALLERY, [4, False, 0, "scoring", [12, 9, 15, 4], [], 9, None])
    t = page.evaluate(READ)["tubes"][2]
    assert t["lead"] and t["ring"] > 0.9 and t["pulse"] == "none", t
    page.emulate_media(reduced_motion="no-preference")

    # The team ranking at the end with long names: 4 teams of 2, one line each, no name cut, clear of everything.
    long = {"names": {"0": "Maximilian Bartholomew", "1": "Rosa (AI)", "2": "Bartholomew (AI)", "3": "Konstantin (AI)",
                      "4": "Alexandra Montgomery", "5": "Theodora (AI)", "6": "Leo (AI)", "7": "Bea"}}
    for rot in (0, 180):
        order = page.evaluate(GALLERY, [8, True, rot, "scoring", [27, 20, 18, 14, 14, 13, 7, 6], [], 0, None])
        page.evaluate(UPDATE, [{"names": long["names"], "phase": {"v": "over"}}])
        page.evaluate("([w]) => { const v = structuredClone(window.__galView); v.winners = w; window.__galView = v; window.__gal.update(v, [], window.__galInfo); }", [[order[0], order[4]]])
        wait(lambda: page.evaluate(RANKING)["shown"], 5, "the team ranking")
        time.sleep(0.4)
        rk = page.evaluate(RANKING)
        print(f"team ranking facing {rot}:", [l["text"] for l in rk["lines"]], rk["box"])
        assert len(rk["lines"]) == 4, rk
        assert not any(l["cut"] for l in rk["lines"]), f"a name cut: {rk['lines']}"
        assert all(l["h"] <= 32 for l in rk["lines"]), f"a line wraps: {rk['lines']}"
        assert rk["inside"] and not rk["near"], rk
        assert rk["box"][2] < 700 and rk["box"][1] > 600, f"not low on the west side: {rk['box']}"
        page.screenshot(path=os.path.join(ROUND5, f"team-ranking-long-names{'-north' if rot else ''}.png"))
    # An absurdly long name is cut with an ellipsis, not wrapped.
    page.evaluate(UPDATE, [{"names": {"0": "Maximilian Bartholomew von Hohenzollern-Sigmaringen der Dritte"}}])
    time.sleep(0.3)
    rk = page.evaluate(RANKING)
    assert any(l["cut"] for l in rk["lines"]) and all(l["h"] <= 32 for l in rk["lines"]), rk["lines"]


# Notes every timer and frame the game's board.js schedules that still runs once window.__closed is set.
PROBE = """() => {
  window.__late = []; window.__closed = false;
  const wrap = (name) => { const real = window[name].bind(window);
    window[name] = (fn, ...a) => { const at = new Error().stack.split('\\n').filter((l) => l.includes('/copper-pipes/board.js')).map((l) => l.trim());
      return real(at.length ? (...x) => { if (window.__closed) window.__late.push(name + ' ' + at.join(' < ')); fn(...x); } : fn, ...a); }; };
  wrap('setTimeout'); wrap('requestAnimationFrame');
}"""

# Starts one of the board's animations on the made-up board; `ms` later the board goes, as the platform's closeGame does it.
END_DURING = """async ([what, ms]) => {
  const v = structuredClone(window.__galView), info = { ...window.__galInfo }, a = v.order[0], events = [];
  if (what === 'glide') v.scores[a] = v.sideScores[a] = v.fronts[a].len = 40;
  if (what === 'move') {
    const from = v.fronts[a], path = [[from.cell, from.side, (from.side + 3) % 6]];
    v.board[from.cell] = { id: 3, rot: 3, seat: a };
    v.fronts[a] = { ...from, status: 'vented', len: 1, trail: path };
    events.push({ name: 'placed', data: { seat: a, cell: from.cell, id: 3, rot: 3, auto: false } }, { name: 'flowed', data: { moves: [{ seat: a, path, end: 'vented' }] } });
  }
  if (what === 'draw') { v.moveNo = 0; v.starter = { pick: null, draw: { seat: a, seed: 7, random: true } }; events.push({ name: 'started', data: {} }); }
  if (what === 'gauge') { v.turnMs = 7000; info.now = info.receivedAt = Date.now(); info.timers = { turn: info.now + 4500 }; }
  window.__closed = false; window.__late.length = 0;
  window.__gal.update(v, events, info);
  let idle = false;
  window.__gal.whenIdle().then(() => (idle = true));
  await new Promise((r) => setTimeout(r, ms));
  const root = document.querySelector('#cp-gallery');
  const seen = { glide: root.querySelector('.cpi-num').textContent !== '40', move: !!root.querySelector('.cp-tiles > g'), puff: !!root.querySelector('.cp-puff'),
    steam: !!root.querySelector('.cp-front.moving'), draw: !!root.querySelector('.cp-lit'), gauge: !!root.querySelector('.cp-gauge.shown') };
  window.__gal.destroy();
  root.innerHTML = '';
  window.__closed = true;
  window.__gal = null;
  await new Promise((r) => setTimeout(r, 1800));
  window.__closed = false;
  return { seen, idle, late: [...new Set(window.__late)] };
}"""


def teardown(page):
    """The board goes while something is still pending (E-226)."""
    page.evaluate(PROBE)
    for what, ms, shows in [("glide", 150, "glide"), ("move", 100, "move"), ("move", 700, "steam"), ("move", 1100, "puff"), ("draw", 600, "draw"), ("gauge", 300, "gauge")]:
        page.evaluate(GALLERY, [4, False, 0, "scoring", [12, 9, 15, 4], [], 20, None])
        before = len(errors)
        r = page.evaluate(END_DURING, [what, ms])
        where = f"the board gone {ms} ms into the {what}"
        assert r["seen"][shows], f"{where}: the {shows} was not on: {r['seen']}"
        assert len(errors) == before, f"{where}: {errors[before:]}"
        assert not r["late"], f"{where}: still ran: {r['late']}"
        assert r["idle"], f"{where}: whenIdle never answered"
    page.evaluate("document.querySelector('#cp-gallery')?.remove()")
    print("the board gone in the middle of each animation: nothing ran on")


def end_during_glide(browser, games=3):
    """Real games of two AI players, each ended while a tube glides to its new value (E-226)."""
    board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
    watch(board, "ended board")
    board.goto(T.base + "/board/")
    board.wait_for_selector("button.tile")
    T.a("POST", "/layout", {"seats": 2})
    for _ in range(2):
        T.a("POST", "/ai", {})
    before = len(errors)
    for _ in range(games):
        T.start_game(board, "copper-pipes", [])
        board.wait_for_function("""() => [...document.querySelectorAll('.cp-root .cpi-tube')].some((t) => t.dataset.value !== '0' && t.querySelector('.cpi-num').textContent !== t.dataset.value)""", timeout=60000)
        T.a("POST", "/game/end")
        time.sleep(1.0)
        if T.a("GET", "/state")["phase"] != "lobby":
            T.a("POST", "/game/close")
        board.wait_for_selector("button.tile", timeout=20000)
        assert len(errors) == before, f"a game ended during a glide: {errors[before:]}"
    print(f"{games} games ended in the middle of a glide: no error")
    board.close()
    for p in T.a("GET", "/state")["players"]:
        T.a("DELETE", f"/players/{p['id']}")


def plates(board):
    """Each seat plate's name and the points it shows, and whether its front is out."""
    return board.evaluate("""() => [...document.querySelectorAll('.cp-root .kit-plate')].map((p) => ({
      name: p.querySelector('.kit-name').textContent.trim(), extra: p.querySelector('.kit-extra').textContent,
      out: !!p.querySelector('.cp-badge.out'), run: !!p.querySelector('.cp-badge.run') }))""")


def settled(board):
    """The tubes once nothing moves: dials equal to the values."""
    r = board.evaluate(READ)
    return r if r["shown"] and all(t["dial"] == str(t["value"]) for t in r["tubes"]) else None


def real_game(browser, n, settings, moves, shots, teams=False):
    """A game of `n` AI players: wait for `moves` fittings, then check the instrument against the plates."""
    board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
    watch(board, f"board {n}")
    board.goto(T.base + "/board/")
    board.wait_for_selector("button.tile")
    T.a("POST", "/layout", {"seats": n if n in (1, 2, 4, 6, 8) else 8})
    for _ in range(n):
        T.a("POST", "/ai", {})
    if shots == "4-players":
        # The settings window (E-110): Time per turn is a choice, No limit by default, nothing under 7 seconds (E-117).
        pick_game(board, "copper-pipes")
        sel = board.locator(".dialog select[name=turnSeconds]")
        sel.wait_for()
        opts = sel.evaluate("s => [...s.options].map((o) => o.textContent)")
        assert opts[0] == "No limit" and opts[1] == "7 seconds" and len(opts) == 10, opts
        assert sel.evaluate("s => s.options[s.selectedIndex].textContent") == "No limit"
        board.screenshot(path=os.path.join(ROUND5, "settings-window.png"))
        sel.select_option("30")
        time.sleep(0.3)
        board.screenshot(path=os.path.join(ROUND5, "settings-window-30-seconds.png"))
        board.locator(".dialog [data-x=yes]").click()
        time.sleep(0.4)
        if settings:
            T.a("POST", "/game/settings", {"settings": settings})
        time.sleep(0.4)
        T.a("POST", "/game/start")
    else:
        T.start_game(board, "copper-pipes", [], settings)
    board.wait_for_selector(".cp-root .kit-plate")
    wait(lambda: board.evaluate("(() => { const g = document.querySelector('.cpi'); return !!g && !g.hasAttribute('hidden'); })()"), 20, "the instrument")
    start_pile = int(board.evaluate("document.querySelector('.cpi').dataset.pile"))
    wait(lambda: start_pile - int(board.evaluate("document.querySelector('.cpi').dataset.pile")) >= moves
         or T.a("GET", "/state")["phase"] == "finished", 240, f"{moves} fittings placed")
    return board


def check_against_plates(board, teams=False):
    """The tubes show the plates' points (with teams, the team's), in table order; lamps dark for fronts that are out."""
    for _ in range(40):
        r = settled(board)
        ps = plates(board)
        if not r:
            time.sleep(0.1)
            continue
        pts = {}
        for p in ps:
            m = re.search(r"team (\d+)", p["extra"]) if teams else re.match(r"(\d+) pts?", p["extra"])
            pts[p["name"]] = (int(m.group(1)) if m else None, p["out"], p["run"])
        rows = []
        for t in r["tubes"]:
            names = t["names"].split(" & ")
            rows.append((t, [pts.get(x) for x in names]))
        if all(all(q is not None for q in qs) for _, qs in rows):
            ok = all(qs[0][0] == t["value"] for t, qs in rows)
            # A lamp is lit only for a side with a running front; dark when every front of it is out.
            lamps = all((not t["lit"]) if all(q[1] for q in qs) else True for t, qs in rows) and all((not t["lit"]) or any(q[2] for q in qs) for t, qs in rows)
            if ok and lamps:
                return r, rows
        time.sleep(0.1)
    raise AssertionError(f"the tubes do not match the plates: {settled(board)} / {plates(board)}")


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", ALLOW_NO_LOCAL_PLAYER="1", PUBLIC_URL=BASE)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            watch(page, "gallery")
            page.goto(BASE + "/board/")
            page.wait_for_selector("button.tile")
            if "--teardown" not in sys.argv:
                gallery(page)
            teardown(page)
            page.close()
            end_during_glide(browser)
            if "--teardown" in sys.argv:
                browser.close()
                return print("ok: nothing runs on once the board has gone")

            # Eight AI players mid-game: the tubes against the plates; the thermometer against the status box.
            board = real_game(browser, 8, {}, 20, "8")
            T.a("POST", "/face", {"edge": "south"})
            r, rows = check_against_plates(board)
            outs = [t for t, qs in rows if all(q[1] for q in qs)]
            print("8 players:", [(t["names"], t["value"], t["lit"]) for t in r["tubes"]])
            board.screenshot(path=os.path.join(SHOTS, "instruments-8-players-mid-game.png"))
            order = [t["names"] for t in r["tubes"]]
            # North facing keeps the sides: the instrument east, the status box west, the tubes in the same order.
            T.a("POST", "/face", {"edge": "north"})
            wait(lambda: board.evaluate(READ)["turned"] > 0, 10, "the text turned facing north")
            r = board.evaluate(READ)
            assert r["status"]["right"] < 600 and all(b[1] > 1300 for b in r["box"]), r
            assert [t["names"] for t in r["tubes"]] == order, "the tubes changed order facing north"
            assert not r["near"], r["near"]
            board.screenshot(path=os.path.join(SHOTS, "instruments-8-players-north.png"))
            T.a("POST", "/face", {"edge": "south"})
            wait(lambda: board.evaluate(READ)["turned"] == 0, 10, "the text upright facing south")
            # The thermometer: a tap, the pile as the status box says it.
            box = board.locator(".cpi").bounding_box()
            board.mouse.click(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.4)
            time.sleep(0.9)
            r = board.evaluate(READ)
            words = board.inner_text(".cp-status")
            m = re.search(r"(\d+) fittings? in the pile", words)
            assert r["show"] == "thermo" and r["thermo"] > 0.99, r
            if m:
                wait(lambda: board.evaluate(READ)["pile"] == m.group(1) or board.evaluate(READ)["pile"] == re.search(r"(\d+) fittings? in the pile", board.inner_text(".cp-status")).group(1), 5, "the pile on the thermometer")
            board.screenshot(path=os.path.join(SHOTS, "instruments-thermometer.png"))
            board.mouse.click(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.4)
            time.sleep(0.6)
            # A lamp goes dark when its front goes out: follow the lit tubes until one of them is out.
            lit = {t["names"] for t in board.evaluate(READ)["tubes"] if t["lit"]}
            seen_dark = False
            end = time.time() + 180
            while time.time() < end and not seen_dark and T.a("GET", "/state")["phase"] != "finished":
                r = settled(board)
                if r:
                    ps = {p["name"]: p for p in plates(board)}
                    for t in r["tubes"]:
                        if t["names"] in lit and ps.get(t["names"], {}).get("out"):
                            wait(lambda: next(x for x in board.evaluate(READ)["tubes"] if x["names"] == t["names"])["lamp"] < 0.01, 3, "the lamp dark")
                            seen_dark = True
                            print(f"lamp dark once {t['names']}'s front went out")
                time.sleep(0.2)
            assert seen_dark or T.a("GET", "/state")["phase"] == "finished", "no lamp seen going dark"
            # The end: every lamp dark, the order unchanged.
            wait(lambda: T.a("GET", "/state")["phase"] == "finished", 300, "the end of the 8-player game")
            wait(lambda: board.evaluate(READ)["shown"] and not any(t["lit"] or t["lamp"] > 0.01 for t in board.evaluate(READ)["tubes"]), 30, "every lamp dark at the end")
            assert [t["names"] for t in board.evaluate(READ)["tubes"]] == order, "the tubes changed order at the end"
            board.screenshot(path=os.path.join(SHOTS, "instruments-8-players-end.png"))
            # Utilization at the end (E-111): a line in the status box, fitting it.
            util = board.evaluate("""() => { const u = document.querySelector('.cp-status .cp-util'), b = document.querySelector('.cp-status');
              return { text: u && !u.hidden ? u.textContent : '', fits: b.scrollHeight <= b.clientHeight + 1 && u.scrollWidth <= u.clientWidth + 1 }; }""")
            assert re.fullmatch(r"Utilization \d{1,2}\.\d%", util["text"]), util
            assert util["fits"], util
            print("end status:", board.inner_text(".cp-status").replace("\n", " / "))
            board.screenshot(path=os.path.join(ROUND5, "end-status-utilization.png"))
            board.screenshot(path=os.path.join(ROUND5, "end-status-utilization-close.png"), clip={"x": 150, "y": 150, "width": 460, "height": 220})
            board.close()
            browser.close()
    finally:
        proc.terminate()
    # Fresh tables for the other games (the table moves on after a game only through its screens).
    for n, settings, moves, name, teams in [(4, {}, 22, "4-players", False), (8, {"teams": True}, 24, "teams", True), (1, {}, 30, "1-player", False)]:
        port = PORT + {4: 1, 8: 2, 1: 3}[n]
        T.base = f"http://127.0.0.1:{port}"
        proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", ALLOW_NO_LOCAL_PLAYER="1", PUBLIC_URL=T.base)
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
                board = real_game(browser, n, settings, moves, name, teams)
                r, rows = check_against_plates(board, teams)
                if teams:
                    assert len(r["tubes"]) == 4 and all(t["layers"] == 2 for t in r["tubes"]), r["tubes"]
                    assert [t["chip"] for t in r["tubes"]] == list("ABCD"), r["tubes"]
                if n == 1:
                    assert r["show"] == "both" and r["scales"] > 0.99 and r["thermo"] > 0.99 and not r["lever"], r
                assert not r["near"], r["near"]
                print(f"{name}:", [(t["names"], t["value"], t["lit"]) for t in r["tubes"]])
                board.screenshot(path=os.path.join(SHOTS, f"instruments-{name}.png"))
                browser.close()
        finally:
            proc.terminate()
    # One person alone (E-111): no "Who starts?", no Start, no light show: their turn at once.
    T.base = f"http://127.0.0.1:{PORT + 4}"
    proc = start_table(PORT + 4, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=T.base)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "solo board")
            board.goto(T.base + "/board/")
            board.wait_for_selector("button.tile")
            T.a("POST", "/layout", {"seats": 1})
            d = T.phone(browser, "Klaus", 390, 844)
            board.evaluate("() => { window.__lit = 0; new MutationObserver(() => { if (document.querySelector('.kit-plate.cp-lit')) window.__lit++; }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); }")
            T.start_game(board, "copper-pipes", [d])
            board.wait_for_selector(".cp-root .kit-plate")
            wait(lambda: d.locator(".cpd-status.go").count() == 1, 10, "the solo player's turn at once")
            time.sleep(1.0)
            words = board.inner_text(".cp-status")
            assert "Who starts" not in words and "Drawing" not in words, words
            assert board.locator(".cp-start:not([hidden])").count() == 0, "a Start button for one player"
            assert board.evaluate("window.__lit") == 0, "a light show for one player"
            d.locator(".cpd-place").click()
            wait(lambda: board.locator(".cp-tiles > g").count() == 1, 10, "the solo player's first fitting")
            board.screenshot(path=os.path.join(ROUND5, "solo-begins-at-once.png"))
            browser.close()
    finally:
        proc.terminate()
    if errors or T.problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print(f"ok: Copper Pipes' instruments; screenshots in {SHOTS}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if errors:
            print("BROWSER ERRORS:\n" + "\n".join(errors))
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Copper Pipes instruments check::{e}")
        raise
