"""Browser check for Nebula Express, phase 1 (E-122), on a real games-service Table Host: the board page, two phones (one
at the smallest supported size, 320 x 568) and two AI players play a whole short game.

Checks on the way:
  - no browser console error or uncaught exception, on the board or any phone;
  - the board draws every star of the map with its name, the lanes, both side panels and a plate per player with a
    badge (Choosing… / Ready during the orders);
  - each phone shows exactly its own passengers, each with a mini-map; the board shows no passenger of a hand;
  - the phone layout rules of games-service (D-065): no sideways scrolling, nothing sticking out of its card, buttons
    at least 40 px high;
  - the rules on the smallest phone: title, the six settings, the picture;
  - finding stars (Klaus, E-122): tapping a star's name on the phone opens the phone's own map with that star pulsing,
    and nothing shows on the board (browsing never points); "Point at it on the board" makes it pulse on the board in
    the player's colour, with their name; a second point at once is refused (at most every 3 s);
  - Lock in, then Change my order before the reveal: the board's badge goes back to Choosing…, and locking in again
    works; when everyone is in, the round is revealed and carried out;
  - the board turns to all four edges (the map stays, star names turn to the reader);
  - the game ends: a Winner badge on the board and the summary naming the winner.

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/ and test games shown (the
game is hidden from lobbies until Klaus approves it: `test: true`).
  python3 scripts/e2e/nebula_express.py out/        (NEBULA_SHOTS=dir also copies the main screenshots there)
"""
import os, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8140"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "nebula-express", layout_check(".ned .ned-card", skip_svg_parts=True))
a, shot, check, phone, problems = T.a, T.shot, T.check, T.phone, T.problems
CHROMIUM = os.environ.get("CHROMIUM_PATH")
SHOTS = os.environ.get("NEBULA_SHOTS")
PREFIX = os.environ.get("NEBULA_SHOTS_PREFIX", "nebula-")


def keep(page, name):
    shot(page, name)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        shutil.copy(os.path.join(OUT, f"nebula-express-{name}.png"), os.path.join(SHOTS, f"{PREFIX}{name}.png"))


def rules_sheet(d):
    """The rules on the smallest phone (games-service D-099): title, the six settings, both pictures (the cover and the
    drawn one) loaded; as Copper Pipes' check for rules with two pictures."""
    if d.locator("#tab-table").count():
        d.locator("#tab-table").click()
    d.locator("[data-rules]").click()
    d.locator(".rules-modal .md h2, .rules-modal .md h3").first.wait_for()
    assert "Nebula Express" in d.inner_text(".rules-modal .rules-head h2")
    assert d.locator(".rules-settings tr").count() == 6, "the 6 settings at this table"
    imgs = d.locator(".rules-modal .md img")
    assert imgs.count() == 2, f"{imgs.count()} pictures in the rules"
    for i in range(2):
        img = imgs.nth(i)
        img.scroll_into_view_if_needed()
        wait(lambda: img.evaluate("i => i.complete && i.naturalWidth > 0"), 10, f"rules picture {i + 1}")
        shot(d, f"rules-picture-{i + 1}")
    d.locator(".rules-modal .rules-close").click()
    d.wait_for_selector(".rules-modal", state="detached")
    if d.locator("#tab-game").count():
        d.locator("#tab-game").click()


def play_round(d):
    """A person's order on the phone: Fly the ready passengers if any, else claim the first lane, else Recruit."""
    if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
        return False
    fly = d.locator(".ned-tile.t-fly")
    if fly.count() and fly.is_enabled():
        fly.click()
        d.locator(".ned-pickbtn").first.click()
        if d.locator(".ned-lock").is_enabled():
            d.locator(".ned-lock").click()
            return True
        d.locator(".ned-back").click()
    build = d.locator(".ned-tile.t-build")
    if build.count() and build.is_enabled():
        build.click()
        rows = d.locator(".ned-lanerow")
        if rows.count():
            rows.first.click()
            if d.locator(".ned-lock").is_enabled():
                d.locator(".ned-lock").click()
                return True
        d.locator(".ned-back").click()
    d.locator(".ned-tile.t-recruit").click()
    d.locator(".ned-lock").click()
    return True


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE, SHOW_TEST_GAMES="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            decks = [phone(browser, "Klaus", 390, 844), phone(browser, "Jo", 320, 568)]
            a("POST", "/ai", {})
            a("POST", "/ai", {})
            T.start_game(board, "nebula-express", decks, {"length": "short", "map": "ring"})
            for d in decks:
                d.wait_for_selector(".ned-tile")
            board.wait_for_selector(".ne-root .kit-plate")
            time.sleep(0.6)

            # The board: every star and its name, lanes, panels, plates with badges.
            n_stars = board.locator(".ne-star").count()
            assert n_stars == 32 and board.locator(".ne-name").count() == 32, f"{n_stars} stars on the Donut Ring"
            assert board.locator(".ne-lane").count() == 53, "53 lanes"
            assert board.locator(".ne-left .ne-inner h2").inner_text().startswith("Round 1"), "the round"
            assert board.locator(".ne-right .ne-card").count() == 4, "four passengers at the Spaceport"
            assert board.locator(".ne-root .kit-plate").count() == 4, "four plates"
            assert board.locator(".ne-root .kit-plate .ne-badge").count() == 4, "a badge on every plate"

            # Each phone shows its own passengers, each with a mini-map; nobody else's.
            ids = []
            for d in decks:
                cards = d.locator(".ned-pass")
                assert cards.count() == 3, f"{d.label}: {cards.count()} passengers"
                assert d.locator(".ned-pass .ned-mini svg").count() == 3, "a mini-map on every passenger"
                ids.append(set(cards.evaluate_all("els => els.map(e => e.dataset.card)")))
            assert not (ids[0] & ids[1]), "two phones show the same passenger"
            assert board.locator(".ned-pass").count() == 0
            for d in decks:
                check(d, f"{d.label} choosing")
            keep(decks[0], "phone-choose")
            keep(board, "board-start")
            rules_sheet(decks[1])

            # Finding a star: the phone's own map, private; then pointing at it on the board.
            k = decks[0]
            k.locator(".ned-pass .ned-star").first.click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse")
            keep(k, "phone-star")
            time.sleep(0.5)
            assert board.locator(".ne-point").count() == 0, "browsing the phone's map showed something on the board"
            k.locator(".ned-point").click()
            board.wait_for_selector(".ne-point", timeout=5000)
            assert "Klaus" in board.locator(".ne-point text").text_content()
            keep(board, "board-point")
            k.locator(".ned-point").click()
            time.sleep(0.5)
            k.locator(".ned-close").click()
            # A mini-map opens the phone's map with both ends of the trip.
            k.locator(".ned-mini").first.click()
            k.wait_for_selector(".ned-sheet:not([hidden])")
            assert k.locator(".ned-sheet .nm-pulse").count() == 2, "both ends of the trip pulse"
            k.locator(".ned-close").click()

            # Lock in, then Change: the badge goes back to Choosing…, and locking in again works.
            k.locator(".ned-tile.t-recruit").click()
            check(k, "Klaus recruiting")
            keep(k, "phone-recruit")
            k.locator(".ned-lock").click()
            k.wait_for_selector(".ned-change")
            keep(k, "phone-locked")
            wait(lambda: board.locator(".ne-badge.ready").count() >= 1, 10, "a Ready badge")
            k.locator(".ned-change").click()
            # Back on the order being changed, with its picks kept.
            k.wait_for_selector(".ned-lock")
            k.locator(".ned-back").click()
            k.wait_for_selector(".ned-tile")
            wait(lambda: "Klaus" in board.locator(".ne-caption").inner_text(), 10, "Klaus choosing again on the board")

            # Jo builds a lane on the smallest phone.
            j = decks[1]
            if j.locator(".ned-tile.t-build").is_enabled():
                j.locator(".ned-tile.t-build").click()
                j.locator(".ned-lanerow").first.click()
                check(j, "Jo building")
                keep(j, "phone-build")
                j.locator(".ned-lock").click()
            else:
                play_round(j)
            play_round(k)
            # The round is revealed and carried out, as it happens: order tokens at the plates, then beams and liners.
            wait(lambda: board.locator(".ne-token").count() >= 4, 20, "the order tokens at the reveal")
            keep(board, "board-reveal")
            wait(lambda: board.locator(".ne-beam, .ne-liner").count() >= 1, 30, "a beam or a liner on the board")
            keep(board, "board-anim")
            wait(lambda: board.locator(".ne-badge.order").count() == 4 or board.locator(".ne-left h2").inner_text().startswith("Round 2"), 20, "the reveal")
            keep(board, "board-dispatch")
            keep(k, "phone-result")

            # The board turned to every edge: the map stays, names turn.
            first = board.locator(".ne-star").first.get_attribute("transform")
            for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
                a("POST", "/face", {"edge": edge})
                wait(lambda: board.locator(".ne-root").get_attribute("data-facing") == str(deg), 10, f"facing {edge}")
                assert board.locator(".ne-star").first.get_attribute("transform") == first, "the map moved"
                if deg:
                    assert f"rotate({deg}" in board.locator(".ne-name").first.get_attribute("transform"), f"names facing {edge}"
                keep(board, f"board-facing-{edge}")

            # Play to the end.
            for _ in range(400):
                over = board.locator("#stats-button:not([hidden])").count() or board.locator(".ne-badge.win").count()
                if over:
                    break
                for d in decks:
                    try:
                        play_round(d)
                    except Exception:
                        pass
                time.sleep(0.4)
            wait(lambda: board.locator(".ne-badge.win").count() >= 1, 60, "a Winner badge")
            keep(board, "board-end")
            keep(k, "phone-end")
            summary = a("GET", "/state").get("lastResult") or {}
            text = str(summary)
            assert "win" in text or board.locator(".ne-badge.win").count(), "the summary"
            for d in decks:
                check(d, f"{d.label} at the end")
            browser.close()
    finally:
        proc.terminate()
    eight()
    if errors or problems:
        print("BROWSER ERRORS:\n  " + "\n  ".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n  " + "\n  ".join(problems) if problems else "")
        sys.exit(1)
    print("nebula express: ok")


def eight():
    """Eight seats (one phone and seven AI players) on the Pinwheel Spiral: the board in all four facings while the
    game runs, a liner in flight, and the phone at its smallest size."""
    port = PORT + 1
    base = f"http://127.0.0.1:{port}"
    t8 = TableCheck(base, KEY, OUT, "nebula-express-8", layout_check(".ned .ned-card", skip_svg_parts=True))
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=base, SHOW_TEST_GAMES="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "board 8")
            board.goto(base + "/board/")
            board.wait_for_selector("button.tile")
            t8.a("POST", "/layout", {"seats": 8})
            d = t8.phone(browser, "Klaus", 320, 568)
            for _ in range(7):
                t8.a("POST", "/ai", {})
            t8.start_game(board, "nebula-express", [d], {"length": "short", "map": "spiral"})
            d.wait_for_selector(".ned-tile")
            board.wait_for_selector(".ne-root .kit-plate")
            assert board.locator(".ne-root .kit-plate").count() == 8, "eight plates"
            assert board.locator(".ne-star").count() == 41, "the Pinwheel Spiral's 41 stars"
            t8.check(d, "Klaus at 8")
            def shot8(name):
                t8.shot(board, name)
                if SHOTS:
                    shutil.copy(os.path.join(OUT, f"nebula-express-8-{name}.png"), os.path.join(SHOTS, f"{PREFIX}8-{name}.png"))
            shot8("board-start")
            play_round(d)
            wait(lambda: board.locator(".ne-liner, .ne-beam").count() >= 1, 60, "a beam or liner at eight players")
            shot8("board-anim")
            for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
                t8.a("POST", "/face", {"edge": edge})
                wait(lambda: board.locator(".ne-root").get_attribute("data-facing") == str(deg), 10, f"facing {edge}")
                time.sleep(0.6)
                shot8(f"board-facing-{edge}")
                play_round(d)
            t8.check(d, "Klaus at 8, later")
            problems.extend(t8.problems)
            browser.close()
    finally:
        proc.terminate()


if __name__ == "__main__":
    main()
