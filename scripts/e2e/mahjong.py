"""Browser check for Mahjong (E-166) on real games-service Table Hosts: solo on the board with one phone, then a hand of
the four-player game with two phones and two AI players. The deals come from fixed deal numbers.

Solo (one player, the Little pagoda, deal #4321):
  - the board lays out all 72 tiles and says the deal; a tap on a blocked tile takes nothing;
  - Hint on the phone (asked first) lights two tiles on the board; tapping them takes them;
  - Undo and Reset on the phone (each asked first) put tiles back; New deal… with another number and layout;
  - Give up ends the game with a summary.
Four players (Hong Kong rules, One hand):
  - each phone shows only its own 13 or 14 tiles; the board shows no hand, the compass and four seat plates;
  - the phones draw, pick and discard, answer claim windows (Pass, and Pung or Chow when offered), call Mahjong when
    they can; the hand ends with the board's result panel and the game with a summary.
Everywhere: no browser console error or uncaught exception; the phone layout rules of games-service (D-065); the
rules sheet with its picture.

Starts its own Table Hosts from .games-service (PORT and PORT + 1) with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/mahjong.py out/
"""
import json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8150"))  # and the next, for the four-player table
KEY = "e2ekey"
CHROMIUM = os.environ.get("CHROMIUM_PATH")
MANIFEST = json.load(open(os.path.join(ROOT, "games", "mahjong", "manifest.json")))


def table(port):
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=f"http://127.0.0.1:{port}", SHOW_TEST_GAMES="1")
    return proc, TableCheck(f"http://127.0.0.1:{port}", KEY, OUT, "mahjong", layout_check(cards=".card"))


def open_board(browser, T):
    board = browser.new_page(viewport={"width": 1920, "height": 1080})
    watch(board, "board")
    board.goto(T.base + "/board/")
    board.wait_for_selector("button.tile")
    return board


def confirm(d, button):
    """A phone button that asks first: tap it, then the dialog's yes."""
    d.locator(f'.mjd-solo-buttons [data-do="{button}"]').click()
    d.locator(".mjd-ask:not([hidden]) .mjd-yes").click()
    d.wait_for_selector(".mjd-ask", state="hidden")


def rules_sheet(T, d):
    """The rules on the phone (games-service D-099): the title, the table's settings, every picture loaded."""
    if d.locator("#tab-table").count():
        d.locator("#tab-table").click()
    d.locator("[data-rules]").click()
    d.locator(".rules-modal .md h2, .rules-modal .md h3").first.wait_for(state="attached")
    assert "Mahjong" in d.inner_text(".rules-modal .rules-head h2")
    assert d.locator(".rules-settings tr").count() == len(MANIFEST["settings"]), d.locator(".rules-settings tr").count()
    imgs = d.locator(".rules-modal .md img")
    assert imgs.count() >= 3, imgs.count()
    for i in range(imgs.count()):
        img = imgs.nth(i)
        img.scroll_into_view_if_needed()
        wait(lambda: img.evaluate("i => i.complete && i.naturalWidth > 0"), 10, f"rules picture {i + 1}")
        if i == 0:
            T.shot(d, "rules-tiles")
    d.locator(".rules-modal .rules-close").click()
    d.wait_for_selector(".rules-modal", state="detached")
    if d.locator("#tab-game").count():
        d.locator("#tab-game").click()


def left(board):
    return board.locator(".mjs-tile:not(.gone)").count()


def solo(browser):
    proc, T = table(PORT)
    try:
        board = open_board(browser, T)
        d = T.phone(browser, "Klaus", 390, 844)
        T.start_game(board, "mahjong", [d], {"layout": "pagoda", "seed": 4321})
        board.wait_for_selector(".mjs-tile")
        d.wait_for_selector(".mjd-solo")
        time.sleep(0.6)
        assert board.locator(".mjs-tile").count() == 72, board.locator(".mjs-tile").count()
        assert "Deal #4321" in board.inner_text(".mjs-status"), board.inner_text(".mjs-status")
        T.shot(board, "solo-board-start")
        T.check(d, "solo phone")
        T.shot(d, "solo-phone")
        rules_sheet(T, d)

        # A blocked tile: a shake, nothing taken.
        blocked = board.locator(".mjs-tile:not(.free):not(.gone)").first
        T.tap(board, f'.mjs-tile[data-i="{blocked.get_attribute("data-i")}"]')
        time.sleep(0.4)
        assert left(board) == 72, "a blocked tile was taken"

        # Hint, then take the pair it shows; three times.
        for k in range(3):
            confirm(d, "hint")
            wait(lambda: board.locator(".mjs-tile.hint").count() == 2, 5, "the hint's two tiles")
            if k == 0:
                T.shot(board, "solo-board-hint")
            for el in board.locator(".mjs-tile.hint").all():
                T.tap(board, f'.mjs-tile[data-i="{el.get_attribute("data-i")}"]')
                time.sleep(0.25)
            wait(lambda: left(board) == 72 - 2 * (k + 1), 5, f"pair {k + 1} taken")
        confirm(d, "undo")
        wait(lambda: left(board) == 68, 5, "undo puts a pair back")
        confirm(d, "reset")
        wait(lambda: left(board) == 72, 5, "reset puts every tile back")
        T.shot(d, "solo-phone-after-reset")

        # A new deal: another number and layout.
        d.locator('.mjd-solo-buttons [data-do="deal"]').click()
        d.locator(".mjd-ask-extra input").fill("777")
        d.locator(".mjd-ask-extra select").select_option("turtle")
        T.shot(d, "solo-phone-new-deal")
        d.locator(".mjd-ask:not([hidden]) .mjd-yes").click()
        wait(lambda: board.locator(".mjs-tile").count() == 144 and "Deal #777" in board.inner_text(".mjs-status"), 8, "deal #777 on the turtle")
        time.sleep(0.5)
        T.shot(board, "solo-board-turtle")
        confirm(d, "giveUp")
        wait(lambda: T.a("GET", "/state")["phase"] == "finished", 10, "the game to end")
        summary = T.a("GET", "/state")["summary"]["text"]
        assert "gave up Turtle #777" in summary, summary
        print("solo:", summary)
        board.close()
        d.context.close()
        return T.problems
    finally:
        proc.terminate()


def take_turn(d, seen):
    """One action on this phone, if it has one. True if it acted."""
    if d.locator(".mjd-claim").count():
        btns = d.locator(".mjd-claim-buttons button")
        if d.locator(".mjd-claim-buttons button.on").count():
            return False
        if not seen["claimShot"]:
            T4.shot(d, f"phone-claim-{d.label}")
            seen["claimShot"] = True
        for sel in ['[data-claim="win"]', '[data-claim="pung"]', '[data-claim="chow"]']:
            if d.locator(f".mjd-claim-buttons {sel}").count():
                d.locator(f".mjd-claim-buttons {sel}").first.click()
                seen["claimed"] += 1
                return True
        btns.last.click()  # Pass
        seen["passed"] += 1
        return True
    acts = d.locator(".mjd-actions")
    if not acts.count():
        return False
    if d.locator('.mjd-actions [data-do="win"]').count():
        d.locator('.mjd-actions [data-do="win"]').click()
        seen["won"] = True
        return True
    if d.locator('.mjd-actions [data-do="draw"]').count():
        d.locator('.mjd-actions [data-do="draw"]').click()
        seen["drew"] += 1
        return True
    if d.locator('.mjd-actions [data-do="discard"]').count():
        tiles = d.locator(".mjd-tile")
        n = tiles.count()
        assert n in (14, 11, 8, 5, 2), f"{d.label} discards from {n} tiles"
        t = d.locator(".mjd-tile.drawn") if d.locator(".mjd-tile.drawn").count() else tiles.nth(n - 1)
        tid = t.get_attribute("data-tile")
        t.click()  # pick
        d.locator(f'.mjd-tile.sel[data-tile="{tid}"]').wait_for(timeout=3000)
        if not seen["pickShot"]:
            T4.check(d, f"{d.label} on turn")
            T4.shot(d, f"phone-turn-{d.label}")
            seen["pickShot"] = True
        d.locator(f'.mjd-tile[data-tile="{tid}"]').click()  # and again: discard
        seen["discarded"] += 1
        return True
    return False


T4 = None


def four(browser):
    global T4
    proc, T = table(PORT + 1)
    T4 = T
    try:
        board = open_board(browser, T)
        decks = [T.phone(browser, "Klaus", 390, 844), T.phone(browser, "Jo", 360, 640)]
        T.a("POST", "/ai", {})
        T.a("POST", "/ai", {})
        T.start_game(board, "mahjong", decks, {"length": "hand", "claimSeconds": "3", "seed": 2024})
        for d in decks:
            d.wait_for_selector(".mjd-tile")
        board.wait_for_selector(".mjb-compass")
        time.sleep(1.0)
        T.shot(board, "board-start")
        assert board.locator(".mj-root .kit-plate").count() == 4, "four seat plates"
        assert board.locator(".mjd-tile").count() == 0, "the board shows a hand"
        for d in decks:
            n = d.locator(".mjd-tile").count()
            assert n in (13, 14), f"{d.label} shows {n} tiles"
            T.check(d, f"{d.label} at the start")
            T.shot(d, f"phone-start-{d.label}")
        seen = {"claimShot": False, "pickShot": False, "claimed": 0, "passed": 0, "drew": 0, "discarded": 0, "won": False, "panel": False}
        end = time.time() + 600
        while time.time() < end:
            st = T.a("GET", "/state")
            if st["phase"] == "finished":
                break
            if not seen["panel"] and board.locator(".mjb-panel:not([hidden])").count():
                seen["panel"] = True
                time.sleep(0.4)
                T.shot(board, "board-hand-over")
                for d in decks:
                    T.shot(d, f"phone-hand-over-{d.label}")
            acted = False
            for d in decks:
                try:
                    if take_turn(d, seen):
                        acted = True
                        time.sleep(0.25)
                except Exception as e:  # the view moved on under a tap: look again
                    if "Timeout" not in type(e).__name__ and "detached" not in str(e):
                        raise
            if not acted:
                time.sleep(0.15)
            if seen["discarded"] == 6 and not seen.get("midShot"):
                seen["midShot"] = True
                T.shot(board, "board-play")
        time.sleep(0.8)
        T.shot(board, "board-final")
        st = T.a("GET", "/state")
        assert st["phase"] == "finished", f"the game did not finish (phase {st['phase']})"
        assert seen["drew"] > 0 and seen["discarded"] > 0, seen
        assert seen["panel"] or st["summary"], "no result"
        board.close()
        for d in decks:
            d.context.close()
        print("four players:", {k: v for k, v in seen.items() if not k.endswith("Shot")}, "—", st["summary"]["text"])
        return T.problems
    finally:
        proc.terminate()


def main():
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
        problems += solo(browser)
        problems += four(browser)
        browser.close()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print(f"ok: Mahjong solo and four players; screenshots in {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Mahjong browser check::{e}")
        raise
