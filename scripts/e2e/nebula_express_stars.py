"""Browser check of Nebula Express's star taps and Spaceport cards (E-195):

  - a tap on a star lights its cluster: the cluster's own outline (a soft fill and an edge) and a ring round each of
    its stars, the tapped one stronger; it goes after 1.5 s, and a tap on another star replaces it;
  - a double tap on a star opens its panel (name, kind, cluster, lanes, travels, passengers, the home species where
    there is one), facing whoever sits nearest the tap; a tap anywhere closes it;
  - a passenger card names its home star (the Spaceport on the board, the phone's cards);
  - a Spaceport card turns light green once its start and end are joined by claimed lanes, as it wishes;
  - an open star panel follows the board's facing: facing the board's way it turns and moves with it, facing a player
    it keeps facing them (E-200);
  - facing east, the Standings show the companies side by side along the panel, four in view, and scroll along it
    (7 players on the Star Wheel);
  - on the Trefoil Galaxy (3 players), the Nebula Heart and the Pocket Cluster, with screenshots of each
    (NEBULA_SHOTS=dir copies them there).

Starts its own Table Host from .games-service (PORT, default 8320); GAMES_DIR another games folder (to shoot the old
highlight from an older checkout: OLD=1 only taps and shoots).
  python3 scripts/e2e/nebula_express_stars.py out/
"""
import json, os, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
sys.path.insert(0, HERE)
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8320"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
OLD = os.environ.get("OLD") == "1"
GAMES = os.environ.get("GAMES_DIR", os.path.join(ROOT, "games"))
T = TableCheck(BASE, KEY, OUT, "nebula-stars", layout_check(".ned .ned-card", skip_svg_parts=True))
SHOTS = os.environ.get("NEBULA_SHOTS")
CHROMIUM = os.environ.get("CHROMIUM_PATH")
RUNS = [("trefoil", 3), ("heart", 4), ("pocket", 2)]
if os.environ.get("ONLY") == "standings":
    RUNS = []
# The home species of this checkout's maps (an older checkout's board has none: OLD taps the same stars).
HOMES = json.loads(subprocess.run(["node", "-e", 'import("./games/nebula-express/assets/maps.js").then(({MAPS}) => console.log(JSON.stringify(Object.fromEntries(Object.values(MAPS).map((m) => [m.id, m.stars.map((s) => s.h ?? null)])))))'], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def keep(page, name):
    T.shot(page, name)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        shutil.copy(os.path.join(OUT, f"nebula-stars-{name}.png"), os.path.join(SHOTS, f"{'old' if OLD else 'new'}-{name}.png"))


def to_lobby(board):
    if T.a("GET", "/state")["phase"] in ("active", "paused"):
        T.a("POST", "/game/end")
        wait(lambda: T.a("GET", "/state")["phase"] not in ("active", "paused"), 10, "the game to end")
    if T.a("GET", "/state")["phase"] != "idle":
        T.a("POST", "/game/close")
    board.wait_for_selector("button.tile", timeout=20000)


def seat(n):
    layout = 2 if n <= 2 else 4 if n <= 4 else 6 if n <= 6 else 8
    for p in T.a("GET", "/state").get("players", []):
        if p.get("kind") == "ai":
            T.a("DELETE", f"/players/{p['id']}")
    T.a("POST", "/layout", {"seats": layout})
    for _ in range(n - 1):
        T.a("POST", "/ai", {})


def start(board, d, settings):
    pick_game(board, "nebula-express")
    board.locator(".dialog [data-x=yes]").click()
    time.sleep(0.4)
    T.a("POST", "/game/settings", {"settings": settings})
    d.click("#ready")
    time.sleep(0.4)
    T.a("POST", "/game/start")
    board.wait_for_selector(".ne-start")
    board.locator(".ne-start").click()
    d.wait_for_selector(".ned-tile", timeout=15000)
    time.sleep(1.5)


def stars_of(board, mid):
    """The map as the board has it: each star's name, cluster, home species and centre on the screen."""
    return board.evaluate("""async (mid) => { const { MAPS } = await import('/games/nebula-express/assets/maps.js'); const m = MAPS[mid];
        if (document.querySelectorAll('.ne-star').length !== m.stars.length) return null;
        return { stars: m.stars.map((s, i) => { const r = document.querySelector(`.ne-star[data-star="${i}"]`).getBoundingClientRect(); return { i, n: s.n, k: s.k, h: s.h ?? null, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }),
          clusters: m.clusters.map((c) => c.name) }; }""", mid)


def plates(board):
    """Each seated plate's centre on the screen and its turn (degrees, from its transform)."""
    return board.evaluate("""() => [...document.querySelectorAll('.kit-plates > .kit-plate')].map((p) => { const r = p.getBoundingClientRect(); const t = getComputedStyle(p).transform;
        let deg = 0; if (t && t !== 'none') { const [a, b] = t.slice(7, -1).split(',').map(Number); deg = Math.round(Math.atan2(b, a) * 180 / Math.PI); }
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, rot: deg }; })""")


def tap(board, s):
    board.mouse.click(s["x"], s["y"])


def double_tap(board, s):
    board.mouse.click(s["x"], s["y"])
    time.sleep(0.08)
    board.mouse.click(s["x"], s["y"])


def same_turn(a, b):
    return (int(a) - int(b)) % 360 == 0


def nearest(items, p):
    return min(items, key=lambda q: (q["x"] - p["x"]) ** 2 + (q["y"] - p["y"]) ** 2)


def facing(ps, p, board_rot=0):
    """The turn a star's panel takes: the plate clearly nearest the tap (the next a quarter further), else the board's."""
    ds = sorted(((q["x"] - p["x"]) ** 2 + (q["y"] - p["y"]) ** 2) ** 0.5 for q in ps)
    if len(ds) > 1 and ds[0] > 0.8 * ds[1]:
        return board_rot
    return nearest(ps, p)["rot"]


def panel_geo(board):
    """The open star panel: the turn it says it has, the turn of its computed transform, and its centre's place."""
    return board.evaluate("""() => { const e = document.querySelector('.ne-starpanel'); if (!e) return null; const t = getComputedStyle(e).transform;
        let deg = 0; if (t && t !== 'none') { const [a, b] = t.slice(7, -1).split(',').map(Number); deg = Math.round(Math.atan2(b, a) * 180 / Math.PI); }
        return { facing: Number(e.dataset.facing), deg, left: parseFloat(e.style.left), top: parseFloat(e.style.top), board: Number(document.querySelector('.ne-root').dataset.facing) }; }""")


def follows_facing(board, m, ps):
    """E-200 (Klaus): an open star panel follows the board's facing. Facing the board's way, it turns and moves with the
    board; facing a player, it keeps facing that player."""
    def turn_to(edge, deg):
        T.a("POST", "/face", {"edge": edge})
        wait(lambda: board.evaluate("() => Number(document.querySelector('.ne-root').dataset.facing)") == deg, 5, f"the board facing {edge}")
        time.sleep(0.8)  # the panel's glide (.45 s)

    middle = next((x for x in m["stars"] if facing(ps, x, None) is None), None)
    assert middle, "a star with no plate clearly nearest (its panel faces the board's way)"
    double_tap(board, middle)
    board.wait_for_selector(".ne-starpanel")
    time.sleep(0.5)
    g0 = panel_geo(board)
    assert same_turn(g0["facing"], 0) and same_turn(g0["deg"], 0), f"facing south, the panel faces south: {g0}"
    turn_to("east", -90)
    g1 = panel_geo(board)
    assert g1, "the panel stays open when the board turns"
    assert same_turn(g1["facing"], -90) and same_turn(g1["deg"], -90), f"the panel turns with the board: {g0} {g1}"
    assert (g1["left"], g1["top"]) != (g0["left"], g0["top"]), f"and moves to its place for that facing: {g0} {g1}"
    keep(board, "trefoil-panel-east")
    turn_to("south", 0)
    g2 = panel_geo(board)
    assert same_turn(g2["facing"], 0) and same_turn(g2["deg"], 0) and (g2["left"], g2["top"]) == (g0["left"], g0["top"]), f"and back: {g0} {g2}"
    board.mouse.click(960, 1000)
    wait(lambda: board.locator(".ne-starpanel").count() == 0, 3, "the panel to close")
    # Facing a player: the board's turn leaves it facing them.
    turned = [p for p in ps if not same_turn(p["rot"], 0)]
    near = next((x for x in m["stars"] if turned and facing(ps, x, None) is not None and not same_turn(facing(ps, x, None), 0)), None)
    if near:
        want = facing(ps, near, None)
        double_tap(board, near)
        board.wait_for_selector(".ne-starpanel")
        time.sleep(0.5)
        assert same_turn(panel_geo(board)["facing"], want), "the panel faces the player by the star"
        turn_to("east", -90)
        ps2 = plates(board)
        g3 = panel_geo(board)
        assert same_turn(g3["facing"], nearest(ps2, near)["rot"]) and same_turn(g3["deg"], g3["facing"]), f"it keeps facing that player: {want} {g3}"
        turn_to("south", 0)
        board.mouse.click(960, 1000)
        wait(lambda: board.locator(".ne-starpanel").count() == 0, 3, "the panel to close")


def play_round(d):
    """The phone builds two lanes when it can (else recruits) and waits for the round to be carried out."""
    d.wait_for_selector(".ned-tile", timeout=60000)
    locked = False
    if d.locator(".ned-tile.t-build").count() and d.locator(".ned-tile.t-build").is_enabled():
        d.locator(".ned-tile.t-build").click()
        rows = d.locator(".ned-lanerow")
        for i in range(min(2, rows.count())):
            rows.nth(i).click()
        if d.locator(".ned-lock").is_enabled():
            d.locator(".ned-lock").click()
            locked = True
        else:
            d.locator(".ned-back").click()
    if not locked:
        d.locator(".ned-tile.t-recruit, .ned-tile.t-pass").first.click()
        if not d.locator(".ned-lock").is_enabled() and d.locator("[data-deck]").count():
            d.locator("[data-deck]").first.click()  # a passenger from the deck
        d.locator(".ned-lock").click() if d.locator(".ned-lock").is_enabled() else d.locator(".ned-back").click()
    time.sleep(1)
    wait(lambda: d.locator(".ned-change").count() == 0, 60, "the round to be carried out")


def run(board, d, mid, n):
    seat(n)
    start(board, d, {"length": "standard", "map": mid})
    m = stars_of(board, mid)
    assert m, f"the board draws {mid}"
    for x in m["stars"]:
        x["h"] = HOMES[mid][x["i"]]
    # A star with a home species, nearest the middle (its panel then has every part).
    s = sorted([x for x in m["stars"] if x["h"]], key=lambda x: abs(x["x"] - 960) + abs(x["y"] - 540))[0]
    tap(board, s)
    time.sleep(0.45)
    keep(board, f"{mid}-tap")
    if OLD:
        time.sleep(1.5)
        return
    size = sum(1 for x in m["stars"] if x["k"] == s["k"])
    assert board.locator(".ne-clustertap path.edge").count() == 1, "the cluster's outline"
    assert board.locator(".ne-clustertap path.fill").count() == 1, "the cluster's soft fill"
    assert board.locator(".ne-clusterstars circle").count() == size, f"{size} stars ringed"
    assert board.locator(".ne-clusterstars circle.tapped").count() == 1, "the tapped star stronger"
    # Another star's tap replaces it; it goes after 1.5 s.
    tap(board, next(x for x in m["stars"] if x["k"] != s["k"]))
    time.sleep(0.3)
    assert board.locator(".ne-clustertap").count() == 1, "one cluster lit at a time"
    wait(lambda: board.locator(".ne-clustertap, .ne-clusterstars").count() == 0, 3, "the light to go")
    # A double tap opens the panel, facing whoever sits nearest.
    double_tap(board, s)
    board.wait_for_selector(".ne-starpanel")
    time.sleep(0.5)
    panel = board.locator(".ne-starpanel")
    text = panel.inner_text().lower()
    for part in (s["n"], m["clusters"][s["k"]], "lanes", "travels", "passengers", "waiting here", "want to come here", "left from here", "delivered here", "at home here"):
        assert part.lower() in text, f"the panel shows {part!r}: {text!r}"
    assert board.locator(".ne-clustertap.held").count() == 1, "the cluster stays lit while the panel is open"
    ps = plates(board)
    want = facing(ps, s)
    assert same_turn(panel.get_attribute("data-facing"), want), f"the panel faces {panel.get_attribute('data-facing')}, not {want}"
    keep(board, f"{mid}-panel")
    # A tap anywhere closes it, and the light with it.
    board.mouse.click(960, 1000)
    wait(lambda: board.locator(".ne-starpanel").count() == 0, 3, "the panel to close")
    wait(lambda: board.locator(".ne-clustertap").count() == 0, 3, "the light to go with it")
    # A star by a plate turned another way: the panel turns to that player.
    turned = [p for p in ps if not same_turn(p["rot"], want)]
    if turned:
        t = nearest(m["stars"], turned[0])
        double_tap(board, t)
        board.wait_for_selector(".ne-starpanel")
        time.sleep(0.5)
        assert same_turn(board.locator(".ne-starpanel").get_attribute("data-facing"), facing(ps, t)), "the panel faces the player by that star"
        keep(board, f"{mid}-panel-turned")
        board.mouse.click(960, 1000)
        wait(lambda: board.locator(".ne-starpanel").count() == 0, 3, "the panel to close")
    if mid == "trefoil":
        follows_facing(board, m, ps)
    # Passenger cards name their home stars: the Spaceport on the board, the phone's Recruit screen.
    homes = board.locator(".ne-right .ne-card .ne-homeline")
    assert homes.count() >= 1, "the Spaceport's cards name a home"
    assert all(x.lower().startswith("home: ") or x.lower() == "a wanderer" for x in homes.all_inner_texts()), homes.all_inner_texts()
    d.locator(".ned-tile.t-recruit, .ned-tile.t-pass").first.click()
    time.sleep(0.4)
    if d.locator(".ned-homeline").count():
        d.locator(".ned-homeline").first.scroll_into_view_if_needed()
        keep(d, f"{mid}-phone-card")
    T.check(d, f"Klaus on {mid}")
    d.locator(".ned-back").click()
    # Spaceport cards turn light green once a company could fly them (lanes are claimed round by round).
    if mid == "trefoil":
        green = board.locator(".ne-right .ne-card.ne-linked")
        assert green.count() == 0, "nothing is joined before a lane is claimed"
        for _ in range(14):
            if T.a("GET", "/state")["phase"] not in ("active", "paused"):
                break
            play_round(d)
            time.sleep(1.5)
            if green.count():
                break
        assert green.count() > 0, "a Spaceport card turns green once its trip is joined"
        bg = green.first.evaluate("e => getComputedStyle(e).backgroundColor")
        assert bg == "rgb(234, 248, 234)", bg
        keep(board, f"{mid}-spaceport-green")


def standings_east(board, d):
    """E-195: facing east the Standings stand side by side along the panel (up and down the screen), about four in view;
    a drag along it scrolls to the rest. Facing south they stay as they were (under each other)."""
    seat(7)
    start(board, d, {"length": "short", "map": "wheel"})
    board.locator(".ne-right [data-standings]").click()
    board.wait_for_selector(".ne-right .ne-standings li")
    T.a("POST", "/face", {"edge": "east"})
    wait(lambda: board.locator(".ne-right .ne-inner.wide .ne-standings").count() == 1, 5, "the panel lying along its length")
    time.sleep(0.6)
    geo = lambda: board.evaluate("""() => { const l = document.querySelector('.ne-right .ne-standings'); const r = l.getBoundingClientRect();
        const items = [...l.querySelectorAll('li')].map((e) => e.getBoundingClientRect());
        return { n: items.length, seen: items.filter((i) => i.top >= r.top - 1 && i.bottom <= r.bottom + 1).length, xs: [...new Set(items.map((i) => Math.round(i.left)))].length,
          left: l.scrollLeft, room: l.scrollWidth - l.clientWidth, h: r.height, w: r.width, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }""")
    g = geo()
    assert g["n"] == 7, g
    assert g["h"] > g["w"], f"the list lies along the screen's height: {g}"
    assert g["xs"] == 1, f"the cards side by side along the panel (one column on the screen): {g}"
    assert 3 <= g["seen"] <= 5, f"about four companies in view: {g}"
    assert g["room"] > 0, f"the rest scroll: {g}"
    keep(board, "standings-east")
    # Facing east the panel's start is at the bottom of the screen: dragging down brings the next companies in.
    board.mouse.move(g["cx"], g["cy"] - 150)
    board.mouse.down()
    for k in range(1, 11):
        board.mouse.move(g["cx"], g["cy"] - 150 + 30 * k)
    board.mouse.up()
    time.sleep(0.3)
    g2 = geo()
    assert g2["left"] > g["left"] + 50, f"a drag along the panel scrolls it: {g} {g2}"
    keep(board, "standings-east-scrolled")
    T.a("POST", "/face", {"edge": "south"})
    wait(lambda: board.locator(".ne-right .ne-inner.wide").count() == 0, 5, "the panel standing again")
    time.sleep(0.4)
    g3 = board.evaluate("""() => { const items = [...document.querySelectorAll('.ne-right .ne-standings li')].map((e) => Math.round(e.getBoundingClientRect().left)); return new Set(items).size; }""")
    assert g3 == 1, "facing south the companies stand under each other, as before"
    keep(board, "standings-south")


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=GAMES, AI_DELAY_MS="150", PUBLIC_URL=BASE, SHOW_TEST_GAMES="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            board.evaluate("() => localStorage.setItem('nebula-express.ai-think-scale', '0.05')")
            d = T.phone(browser, "Klaus", 360, 740)
            for mid, n in RUNS:
                run(board, d, mid, n)
                to_lobby(board)
            if not OLD:
                standings_east(board, d)
                to_lobby(board)
            browser.close()
    finally:
        proc.terminate()
    if errors or T.problems:
        print("BROWSER ERRORS:\n  " + "\n  ".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n  " + "\n  ".join(T.problems) if T.problems else "")
        sys.exit(1)
    print("nebula express stars: ok")


if __name__ == "__main__":
    main()
