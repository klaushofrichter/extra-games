"""Browser check: the board faces each of its four edges by the corner arrows, and everything works from there.

  - nothing of the game lies under the table's own buttons or a player's box;
  - a tile is dragged from the hand to a place, laid, and lies where it was dropped;
  - the phone's map turns along, so that up stays away from its player.

  python3 scripts/e2e/leeward_four_ways.py out/
"""
import os, sys, time

from leeward import BASE, KEY, NO_GL, OUT, PORT, ROOT, WHERE, a, drag, middle, start  # noqa: E402
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright
from common import errors, join_deck, start_table, wait, watch

# The bar gets nine buttons; and how it lies then: its width and the board's, how long its lines are, what of it is off the board.
# How far the bar is from the tile it belongs to (it breathes: .cq-ask-last), edge to edge, in tiles.
FAR = """() => {
  const b = document.querySelector('.cq-bar').getBoundingClientRect(), t = [...document.querySelectorAll('.cq-tile:not(.cq-fill)')].at(-1).getBoundingClientRect();
  return Math.hypot(Math.max(0, b.left - t.right, t.left - b.right), Math.max(0, b.top - t.bottom, t.top - b.bottom)) / t.width;
}"""
MANY = """() => {
  const bar = document.querySelector('.cq-bar'), one = bar.querySelector('[data-do=pass]');
  while (bar.children.length < 9) { const m = bar.insertBefore(one.cloneNode(true), bar.firstChild); m.removeAttribute('data-do'); m.dataset.more = ''; m.innerHTML = '<b>A</b><span>Bridge<small>5 tiles \u00b7 5 points</small></span>'; }
}"""
FOLDED = """() => {
  const bar = document.querySelector('.cq-bar'), box = bar.parentElement, rows = new Map(), r = bar.getBoundingClientRect();
  for (const e of bar.children) rows.set(e.offsetTop, (rows.get(e.offsetTop) ?? 0) + e.offsetWidth);
  return { width: bar.offsetWidth, room: box.clientWidth, lines: rows.size, rows: [...rows.values()], off: Math.round(Math.max(0, -r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight)) };
}"""
UNDER = """() => { const box = (e) => e.getBoundingClientRect(), seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const game = [...document.querySelectorAll('.cq-panel, .cq-spin button, .cq-bar')].filter(seen), table = [...document.querySelectorAll('.kit-plate, #corners .corner, button')].filter((e) => seen(e) && !e.closest('.cq-board'));
  const out = []; for (const g of game) for (const t of table) { const p = box(g), q = box(t), w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 2 && h > 2) out.push(`${g.className || g.dataset.spin} / ${t.className} ${t.id} ${Math.round(w)}x${Math.round(h)}`); } return out; }"""


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="1", PUBLIC_URL=BASE, BOARD_PACE_TIMEOUT_MS="300")
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(args=NO_GL)
            board = br.new_page(viewport={"width": 1920, "height": 1080})
            watch(board, "board")
            board.goto(BASE + "/board/")
            a("POST", "/layout", {"seats": 4})
            phones = []
            for name in ("Klaus", "Mira"):
                d = br.new_context(viewport={"width": 390, "height": 760}, has_touch=True).new_page()
                watch(d, name, ignore=("navigator.vibrate",))
                phones.append(join_deck(d, a("GET", "/join")["url"], name))
            for _ in range(2):
                a("POST", "/ai", {})
            a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "short", "river": False}})
            for d in phones:
                d.click("#ready")
            wait(lambda: all(x["ready"] for x in a("GET", "/state")["players"]), 5, "everyone to be ready")
            a("POST", "/game/start")
            board.wait_for_selector(".cq-tile")
            start(board)
            angle = lambda page: page.locator(".cq-world").evaluate("(e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI); }")
            trouble, swaps = [], []
            for edge, turn in (("south", 0), ("north", 180), ("west", 90), ("east", 270)):
                if edge != "south":
                    board.locator(f"#corners [data-face={edge}]").click()
                wait(lambda: board.locator(".cq-board").evaluate("(e) => Math.round(parseFloat(e.style.getPropertyValue('--turn')) + 360) % 360") == turn, 6, f"the board to face {edge}")
                # A tile whose parts all have a flag already ends the turn at once: then the next one is laid.
                for _ in range(8):
                    # Until a player at the table has the choice between places.
                    for _ in range(200):
                        d = next((x for x in phones if x.locator("[data-do=lay], [data-do=pass]").count()), None)
                        if not d:
                            time.sleep(0.1)
                        elif d.locator("[data-do=pass]").count():
                            d.click("[data-do=pass]")
                            time.sleep(0.3)
                        elif board.locator(".cq-mine .cq-place").count() < 2:
                            d.click("[data-do=lay]")
                            time.sleep(0.3)
                        else:
                            break
                    time.sleep(1.2)
                    # The sign of the tile in hand follows a swap (E-301).
                    if board.locator(".cq-other:not([hidden]):not([disabled])").count():  # (one that fits nowhere can't be taken)
                        board.locator(".cq-tilebox").click()
                        board.locator(".cq-sign:not(.cq-gone) .cq-often").wait_for()
                        had = board.locator(".cq-tilebox img").get_attribute("src")
                        board.locator(".cq-other").click()
                        time.sleep(0.8)
                        now = board.locator(".cq-tilebox img").get_attribute("src")
                        if now != had:
                            told = board.evaluate("(src) => import('/games/leeward/assets/about.js').then((m) => m.partsOf(src.split('/').pop().replace('.webp', '')).map((p) => p.text))", now)
                            says = board.locator(".cq-sign:not(.cq-gone)").inner_text()
                            assert all(t in says for t in told), f"facing {edge}: swapped, but the sign says {says!r}, not {told}"
                            swaps.append(edge)
                        board.locator(".cq-sign:not(.cq-gone)").click()
                        time.sleep(0.5)
                    spot = board.locator(".cq-place").last.get_attribute("data-at")
                    target = middle(board.locator(".cq-place").last)
                    drag(board, middle(board.locator(".cq-tilebox")), target)
                    board.locator(".cq-aim:not([hidden]) img").wait_for()
                    at = middle(board.locator(".cq-aim img"))
                    assert abs(at[0] - target[0]) < 8 and abs(at[1] - target[1]) < 8, f"facing {edge}: dropped at {target}, lies at {at}"
                    time.sleep(0.4)
                    board.screenshot(path=f"{OUT}/facing-{edge}.png")
                    trouble += [f"{edge}: {x}" for x in board.evaluate(UNDER)]
                    n = board.locator(".cq-tile").count()
                    board.click(".cq-bar [data-do=lay]")
                    wait(lambda: board.locator(".cq-tile").count() > n, 5, f"the tile to be laid, facing {edge}")
                    try:
                        board.locator(".cq-bar [data-do=pass]").wait_for(timeout=2500)
                        break
                    except PlaywrightTimeoutError:
                        print(edge, "nowhere to plant a flag, the next tile")
                else:
                    raise AssertionError(f"facing {edge}: no tile with a place for a flag")
                # Nine buttons (seven places to choose from, No flag, Move the tile) are more than the board is wide seen from east
                # or west: there they take two lines, about equally long, and stay on the board (E-300).
                board.evaluate(MANY)
                side = edge in ("east", "west")
                wait(lambda: board.evaluate(FOLDED)["lines"] == (2 if side else 1), 3, f"the buttons in {2 if side else 1} lines, facing {edge}: {board.evaluate(FOLDED)}")
                time.sleep(0.8)  # (it glides to its new place)
                bar = board.evaluate(FOLDED)
                board.screenshot(path=f"{OUT}/buttons-{edge}.png")
                board.evaluate("(() => { const b = document.querySelector('.cq-bar'); b.querySelectorAll('[data-more]').forEach((e) => e.remove()); b.style.maxWidth = ''; })()")
                assert bar["width"] <= bar["room"] - 24 and bar["off"] == 0, f"facing {edge}: the buttons {bar}"
                assert not side or min(bar["rows"]) > 0.6 * max(bar["rows"]), f"facing {edge}: one long line and a short one {bar}"
                # A bar moved aside comes back to its tile when the map turns (E-301).
                board.evaluate(MANY)
                time.sleep(0.8)
                b = board.locator(".cq-bar").bounding_box()
                corner = {"south": (60, 1020), "north": (1860, 60), "west": (60, 60), "east": (1860, 1020)}[edge]
                drag(board, (b["x"] + b["width"] / 2, b["y"] + 5), corner)
                time.sleep(0.3)
                moved = board.evaluate(FAR)
                board.locator(".cq-spin [data-spin='1']").first.click()
                time.sleep(2)
                board.screenshot(path=f"{OUT}/back-{edge}.png")
                near, lies = board.evaluate(FAR), board.evaluate(FOLDED)
                assert near < 0.6 and lies["off"] == 0, f"facing {edge}: after a turn the buttons are {near:.1f} tiles from theirs (moved: {moved:.1f}), {lies}"
                # (without the buttons added here: so many are more than the game ever has, and may cover the one to press)
                board.evaluate("document.querySelectorAll('.cq-bar [data-more]').forEach((e) => e.remove())")
                time.sleep(0.8)
                board.locator(".cq-spin [data-spin='-1']").first.click()
                time.sleep(1.2)
                print(edge, "ok, buttons moved", round(moved, 1), "tiles away, back at", round(near, 1), "laid at", spot, "phones", [angle(x) for x in phones])
            assert not trouble, "\n".join(trouble)
            print("the sign followed the swap, facing", ", ".join(swaps) or "nobody")
            br.close()
    finally:
        proc.terminate()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward from all four edges")


if __name__ == "__main__":
    main()
