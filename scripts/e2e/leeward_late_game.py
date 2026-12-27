"""Browser check for Leeward's late game: AI players lay the whole land on a small board window's map, until the board has to
scroll. The small map shows, a tap on it and a finger's drag move the land, every banner stands upright on its tile, the
game ends with its summary and the whole land in view, and the map never jumps.

  python3 scripts/e2e/leeward_late_game.py out/
"""
import os, sys, time

from leeward import BASE, FILM, JUMPS, KEY, OUT, PORT, ROOT, a, NO_GL  # noqa: E402
from playwright.sync_api import sync_playwright
from common import errors, start_table, wait, watch

UPRIGHT = """() => [...document.querySelectorAll('.cq-banner:not(.cq-home)')].map((e) => { const m = new DOMMatrix(getComputedStyle(e.closest('.cq-flagworld')).transform).multiply(new DOMMatrix(getComputedStyle(e).transform)); return Math.abs(Math.atan2(m.b, m.a) * 180 / Math.PI); }).filter((d) => d > 1).length"""


OUTSIDE = """() => { const r = document.querySelector('.cq-map').getBoundingClientRect(); return [...document.querySelectorAll('.cq-tile:not(.cq-fill)')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1; }).length; }"""


def smaller(board):
    """A smaller room for the map, so that it has to scroll long before the end."""
    board.route("**/games/leeward/board.js*", lambda r: r.fulfill(response=(x := r.fetch()), body=x.text().replace('over = v.phase === "over"', 'over = v.phase === "over" && !window.scrolls').replace("{ width: 1500, height: 832 }", "{ width: 700, height: 400 }")))
    board.route("**/games/leeward/board.css*", lambda r: r.fulfill(response=(x := r.fetch()), body=x.text() + ".cq-map { left: 610px !important; top: 340px !important; width: 700px !important; height: 400px !important; }"))


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="1", PUBLIC_URL=BASE, BOARD_PACE_TIMEOUT_MS="1000")
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(args=NO_GL)
            board = br.new_page(viewport={"width": 1920, "height": 1080})
            watch(board, "board")
            smaller(board)
            board.goto(BASE + "/board/")
            a("POST", "/developer", {"allowNoLocalPlayer": True})
            a("POST", "/layout", {"seats": 4})
            for _ in range(4):
                a("POST", "/ai", {})
            a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "short"}})
            a("POST", "/game/start")
            board.wait_for_selector(".cq-tile")
            board.evaluate(FILM)
            tilted = scrolled = 0
            end = time.time() + 130
            while time.time() < end and a("GET", "/state")["phase"] == "active":
                time.sleep(0.4)
                tilted += board.evaluate(UPRIGHT)
                scrolled += board.locator(".cq-board > .cq-mini").is_visible()
            assert a("GET", "/state")["phase"] == "finished", f"not finished; {board.locator('.cq-tile').count()} tiles"
            time.sleep(2)
            film = board.evaluate(JUMPS)
            print("tiles", board.locator(".cq-tile").count(), film, a("GET", "/state")["summary"]["text"])
            assert film["turn"] < 6 and film["grow"] < 0.06, f"the map jumped: {film}"
            assert tilted == 0, "a banner leans"
            board.screenshot(path=f"{OUT}/late.png")
            # The finished picture: the sea grows over the holes and the whole board.
            wait(lambda: board.locator(".cq-fill").count() > 20 and board.evaluate("document.querySelectorAll('.cq-tile').length === document.querySelectorAll('.cq-tile canvas').length"), 40, "the sea to grow over the board")
            time.sleep(0.6)
            board.screenshot(path=f"{OUT}/finale.png")
            assert scrolled, "no small map though the land didn't fit"
            out = board.evaluate(OUTSIDE)
            assert not out, f"{out} tiles of the finished land don't show"
            # Again as it was before the last tile, when the land had to scroll; turning is still possible.
            board.evaluate("window.scrolls = true")
            board.locator("[data-spin='1']").first.click()
            mini = board.locator(".cq-board > .cq-mini")
            mini.wait_for(timeout=8000)
            time.sleep(1)
            place = lambda: board.locator(".cq-world").evaluate("(e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return [m.e, m.f]; }")
            b = mini.bounding_box()
            was = place()
            board.mouse.click(b["x"] + b["width"] * 0.3, b["y"] + b["height"] * 0.3)
            time.sleep(1.2)
            one = place()
            board.mouse.click(b["x"] + b["width"] * 0.7, b["y"] + b["height"] * 0.7)
            time.sleep(1.2)
            two = place()
            assert one != two or one != was, "a tap on the small map did nothing"
            m = board.locator(".cq-map").bounding_box()
            x, y = m["x"] + m["width"] * 0.35, m["y"] + m["height"] * 0.5
            board.mouse.move(x, y)
            board.mouse.down()
            for k in range(1, 9):
                board.mouse.move(x + 14 * k, y + 14 * k)
            time.sleep(0.2)
            board.mouse.up()
            time.sleep(0.8)
            assert place() != two, "a finger did not move the land"
            br.close()
    finally:
        proc.terminate()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward's late game")


if __name__ == "__main__":
    main()
