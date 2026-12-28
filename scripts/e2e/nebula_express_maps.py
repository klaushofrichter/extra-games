"""Browser check of Nebula Express's seven star maps (E-153, E-180):

  - the Star map's picture choice on the board: eight cards (Suited to the players and the seven maps), every picture
    loaded;
  - every map starts and draws on the board (all its stars, no browser errors), with the second three maps' turning
    galaxies; the new maps at their player counts (Twin Moons 2 and 3, Nebula Heart 4 and 6, Star Wheel 7 and 8, the
    Trefoil Galaxy 3), a few
    rounds played, screenshots of each (NEBULA_SHOTS=dir copies them there, as nebula-maps2-<map>-<n>p.png);
  - the first three maps, stretched into the same room (E-155), at 3, 6 and 8 players, played and shot the same way;
  - the phone's map holds every star of every map (its Build map, at the smallest phone), and its detail zooms in;
  - Suited to the players at 2 players: one of Pocket Cluster and Twin Moons; at 3: the Trefoil Galaxy.

Starts its own Table Host from .games-service (PORT, default 8142).
  python3 scripts/e2e/nebula_express_maps.py out/
"""
import json, os, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8142"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "nebula-maps", layout_check(".ned .ned-card", skip_svg_parts=True))
SHOTS = os.environ.get("NEBULA_SHOTS")
CHROMIUM = os.environ.get("CHROMIUM_PATH")
MAPS = json.loads(subprocess.run(["node", "-e", 'import("./games/nebula-express/assets/maps.js").then(({MAPS}) => console.log(JSON.stringify(Object.fromEntries(Object.values(MAPS).map((m) => [m.id, m.stars.length])))))'], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
GALAXIES = {"twin": 2, "heart": 2, "wheel": 1, "trefoil": 2}
RUNS = [("twin", 2), ("twin", 3), ("trefoil", 3), ("heart", 4), ("heart", 6), ("wheel", 7), ("wheel", 8), ("pocket", 3), ("ring", 6), ("spiral", 8)]


def keep(page, name):
    T.shot(page, name)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        shutil.copy(os.path.join(OUT, f"nebula-maps-{name}.png"), os.path.join(SHOTS, f"nebula-maps2-{name}.png"))


def clear_spot(svg, busy=False):
    """A spot on a phone's map off every star (a tap on a star selects it and draws the map again): the farthest from
    any star, or (busy) the one nearest the middle that is 24-40 px from the nearest star, so the detail shows stars."""
    return svg.evaluate("""(s, busy) => { const b = s.getBoundingClientRect(), cs = [...s.querySelectorAll('.nm-s')].map((g) => g.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left + r.width / 2, r.top + r.height / 2]);
        let best = null, bv = -Infinity;
        for (let x = b.left + 30; x < b.right - 30; x += 4) for (let y = b.top + 30; y < b.bottom - 30; y += 4) {
          const d = Math.min(...cs.map(([cx, cy]) => Math.hypot(cx - x, cy - y)));
          const v = busy ? (d >= 24 && d <= 40 ? -Math.hypot(x - (b.left + b.right) / 2, y - (b.top + b.bottom) / 2) : -Infinity) : d;
          if (v > bv) (bv = v), (best = { x: x - b.left, y: y - b.top });
        }
        return best; }""", busy)


def seat(n):
    """n seats at the table: the layout for n, the phone, n - 1 AI players."""
    layout = 2 if n <= 2 else 4 if n <= 4 else 6 if n <= 6 else 8
    st = T.a("GET", "/state")
    for p in st.get("players", []):
        if p.get("kind") == "ai":
            T.a("DELETE", f"/players/{p['id']}")
    T.a("POST", "/layout", {"seats": layout})
    for _ in range(n - 1):
        T.a("POST", "/ai", {})


def picker(board):
    """The Star map's picture choice: Suited to the players and the seven maps, each picture loaded."""
    pick_game(board, "nebula-express")
    board.wait_for_selector(".dialog [data-pictures=map]")
    board.locator(".dialog [data-pictures=map]").click()
    cards = board.locator(".overlay.picture-choice .pc-card")
    wait(lambda: cards.count() == 8, 5, "eight cards in the Star map's choice")
    names = cards.locator(".pc-name").all_inner_texts()
    assert names == ["Suited to the players", "Pocket Cluster", "Twin Moons", "Donut Ring", "Nebula Heart", "Pinwheel Spiral", "Star Wheel", "Trefoil Galaxy"], names
    for i in range(8):
        img = cards.nth(i).locator("img")
        img.scroll_into_view_if_needed()
        wait(lambda: img.evaluate("i => i.complete && i.naturalWidth > 0"), 10, f"the picture of {names[i]}")
    board.locator(".overlay.picture-choice .pc-scroll").evaluate("s => s.scrollTop = 0")
    keep(board, "picker")
    board.locator(".overlay.picture-choice [data-pc-close]").click()
    board.locator(".dialog [data-x=no]").click() if board.locator(".dialog [data-x=no]").count() else board.keyboard.press("Escape")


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


def build_round(d):
    """The phone builds (two lanes when it can), else recruits, and waits for the next round."""
    rnd = T.a("GET", "/state").get("game", {})
    if d.locator(".ned-tile.t-build").count() and d.locator(".ned-tile.t-build").is_enabled():
        d.locator(".ned-tile.t-build").click()
        rows = d.locator(".ned-lanerow")
        for i in range(min(2, rows.count())):
            rows.nth(i).click()
        if d.locator(".ned-lock").is_enabled():
            d.locator(".ned-lock").click()
            return
        d.locator(".ned-back").click()
    d.locator(".ned-tile.t-recruit, .ned-tile.t-pass").first.click()
    if d.locator(".ned-lock").is_enabled():
        d.locator(".ned-lock").click()
    else:
        d.locator(".ned-back").click()


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE, SHOW_TEST_GAMES="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            board.evaluate("() => localStorage.setItem('nebula-express.ai-think-scale', '0.05')")  # (E-147: fast AI players)
            d = T.phone(browser, "Klaus", 320, 568)
            picker(board)
            T.to_lobby(board)
            # Suited to the players at 2: one of the two small maps.
            seat(2)
            start(board, d, {"length": "short"})
            n = board.locator(".ne-star").count()
            assert n in (MAPS["pocket"], MAPS["twin"]), f"{n} stars for Suited to the players at 2"
            print("Suited to the players at 2:", "Twin Moons" if n == MAPS["twin"] else "Pocket Cluster", flush=True)
            T.to_lobby(board)
            # At 3 (E-180): the Trefoil Galaxy.
            seat(3)
            start(board, d, {"length": "short"})
            wait(lambda: board.locator(".ne-star").count() == MAPS["trefoil"], 10, "the Trefoil Galaxy for Suited to the players at 3")
            print("Suited to the players at 3: Trefoil Galaxy", flush=True)
            T.to_lobby(board)
            for mid, n in RUNS:
                seat(n)
                start(board, d, {"length": "short", "map": mid})
                wait(lambda: board.locator(".ne-star").count() == MAPS[mid], 10, f"the {MAPS[mid]} stars of {mid}")
                assert board.locator(".ne-root .kit-plate").count() == n, f"{n} plates"
                if mid in GALAXIES:
                    gx = board.locator(".ne-galaxy")
                    assert gx.count() == GALAXIES[mid], f"{mid}: {gx.count()} galaxies"
                    turning = gx.first.evaluate("e => getComputedStyle(e).animationName")
                    assert turning == "ne-spin", f"{mid}: the galaxy turns ({turning})"
                for _ in range(3):
                    d.wait_for_selector(".ned-tile", timeout=60000)
                    build_round(d)
                    time.sleep(1)
                    wait(lambda: d.locator(".ned-change").count() == 0, 60, "the round to be carried out")
                d.wait_for_selector(".ned-tile", timeout=60000)
                time.sleep(1.5)
                keep(board, f"{mid}-{n}p")
                T.check(d, f"Klaus on {mid}")
                if n in (3, 6, 8):
                    # Out of credits after these rounds: no Build to look at until the next flights have paid, which
                    # after an unlucky start takes more than a few rounds.
                    for _ in range(12):
                        if d.locator(".ned-tile.t-build").is_enabled():
                            break
                        build_round(d)
                        time.sleep(1)
                        wait(lambda: d.locator(".ned-change").count() == 0, 60, "the round to be carried out")
                        d.wait_for_selector(".ned-tile", timeout=60000)
                    # The phone's Build map holds every star (its box grows for the maps that use the edges, E-153, E-155).
                    d.locator(".ned-tile.t-build").click()
                    svg = d.locator(".ned-main svg.nm").first
                    svg.wait_for()
                    out = svg.evaluate("""s => { const b = s.getBoundingClientRect(); return [...s.querySelectorAll('circle')].filter((c) => {
                        const r = c.getBoundingClientRect(); return r.width > 0 && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1); }).length; }""")
                    assert out == 0, f"{mid}: {out} stars outside the phone's map"
                    keep(d, f"{mid}-{n}p-phone")
                    # Its detail: a double tap near the middle, off any star, zooms in, the names shown.
                    zm = d.locator("[data-buildmap] svg.nm")
                    zm.dblclick(position=clear_spot(zm, busy=True))
                    d.wait_for_selector("[data-buildmap] svg.nm[data-detail]")
                    time.sleep(0.6)  # the glide
                    keep(d, f"{mid}-{n}p-phone-detail")
                    time.sleep(0.4)
                    zm.dblclick(position=clear_spot(zm))
                    d.wait_for_selector("[data-buildmap] svg.nm:not([data-detail])")
                    d.locator(".ned-back").click()
                T.to_lobby(board)
            browser.close()
    finally:
        proc.terminate()
    if errors or T.problems:
        print("BROWSER ERRORS:\n  " + "\n  ".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n  " + "\n  ".join(T.problems) if T.problems else "")
        sys.exit(1)
    print("nebula express maps: ok")


if __name__ == "__main__":
    main()
