"""Browser check for Orbit Burn (E-230) on a real games-service Table Host: the board and two phones (one small) with AI
players. First eight ships for two rounds, with the board turned to all four sides; then three ships for a whole race.

Checks: no browser errors; the phones keep to the layout rules; the squares in the middle, the boxes and the ships are
there and nothing private shows on the board; a card pushed off a phone and one tapped both count; a choice of spaces can
be made on the phone and on the board; the race ends with a result.
  python3 scripts/e2e/orbit_burn.py out/
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check, sling  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8113"))
T = None  # the table of the part that runs
CHROMIUM = os.environ.get("CHROMIUM_PATH")
seen = {"sling": 0, "tap": 0, "phone": 0, "board": 0, "mod": 0}


def act(d, board, name):
    """Whatever this phone may do now. True if it did something."""
    if d.locator(".obd-go button").count():
        T.shot(d, f"{name}-choice-{d.label}") if not seen["phone"] else None
        targets = board.locator(".ob-target")
        if seen["phone"] > seen["board"] and targets.count():
            try:
                targets.first.click(timeout=1500)
                seen["board"] += 1
                time.sleep(0.4)
                return True
            except Exception:
                pass  # the board moved on meanwhile
        try:
            d.locator(".obd-go button").first.click(timeout=1500)
        except Exception:
            return False
        seen["phone"] += 1
        time.sleep(0.4)
        return True
    cards = d.locator(".obd-card[data-sling]:not(.off)")
    if not d.locator(".obd-say").inner_text().startswith(("Choose", "You lead")) or not cards.count():
        return False
    if seen["mod"] < 3 and d.locator("[data-arm]:not(.on)").count():
        d.locator("[data-arm]").click()
        seen["mod"] += 1
    if seen["sling"] <= seen["tap"]:
        sling(d, cards.first, ".obd", beyond=0.4)
        seen["sling"] += 1
    else:
        cards.first.click()
        d.locator("[data-fly]").click()
        seen["tap"] += 1
    time.sleep(0.5)
    return True


def rounds(board, decks, name, until, secs):
    end = time.time() + secs
    while time.time() < end and not until():
        if not any([act(d, board, name) for d in decks]):
            time.sleep(0.15)
    assert until(), f"{name}: not reached within {secs} s"


def part(browser, ships, port, settings):
    """A table with two phones and AI players for the other ships."""
    global T
    base, name, text = f"http://127.0.0.1:{port}", f"{ships}-ships", ""
    T = TableCheck(base, "e2ekey", OUT, "orbit-burn", layout_check(cards=".ob-card"))
    a, shot = T.a, T.shot
    proc = start_table(port, TABLE_KEY="e2ekey", GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="60", PUBLIC_URL=base, SHOW_TEST_GAMES="1")
    try:
        a("POST", "/layout", {"seats": 8 if ships > 4 else 4})
        board = browser.new_page(viewport={"width": 1920, "height": 1080})
        watch(board, "board")
        board.goto(base + "/board/")
        board.wait_for_selector("button.tile")
        decks = [T.phone(browser, "Klaus", 390, 844), T.phone(browser, "Jo", 360, 600)]
        for _ in range(ships - 2):
            a("POST", "/ai", {})
        T.start_game(board, "orbit-burn", decks, settings)
        board.wait_for_selector(".ob-root .ob-ships .ob-ship")
        wait(lambda: decks[0].locator(".obd-say").inner_text().startswith(("Choose", "You lead")), 25, "the first round")
        time.sleep(0.5)
        assert board.locator(".ob-ships .ob-ship").count() == ships and board.locator(".ob-root .kit-plate").count() == ships
        assert board.locator(".ob-square").count() == 2
        shot(board, f"{name}-start")
        for d in decks:
            assert d.locator(".obd-card").count() == 3
            T.check(d, f"{name} {d.label}")
            shot(d, f"{name}-{d.label}")
        if ships == 8:
            rounds(board, decks, name, lambda: "Round\n3" in board.locator(".ob-square.now").inner_text(), 120)
            for edge in ("east", "north", "west", "south"):
                a("POST", "/face", {"edge": edge})
                time.sleep(0.8)
                shot(board, f"{name}-{edge}")
                want = {"east": -90, "north": 180, "west": 90, "south": 0}[edge]
                assert f"rotate({want}deg)" in board.locator(".ob-square.now").get_attribute("style"), f"the squares face {edge}"
        else:
            rounds(board, decks, name, lambda: a("GET", "/state")["phase"] == "finished", 400)
            time.sleep(2)
            shot(board, f"{name}-end")
            shot(decks[0], f"{name}-end-phone")
            text = a("GET", "/state")["summary"]["text"]
            assert "win" in text, text
        for d in decks:
            T.check(d, f"{name} {d.label} later")
        return text
    finally:
        proc.terminate()


def main():
    only = os.environ.get("ORBIT_SHIPS")
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
        for k, (ships, settings) in enumerate(((8, {"laps": "2"}), (3, {"laps": "2", "direction": "counterclockwise"}))):
            if only and int(only) != ships:
                continue
            text = part(browser, ships, PORT + k, settings)
            print(f"{ships} ships", dict(seen), text)
            if T.problems or errors:
                break
        browser.close()
    if errors or T.problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors), "\nLAYOUT PROBLEMS:\n" + "\n".join(T.problems))
        sys.exit(1)
    assert min(seen["sling"], seen["tap"], seen["phone"]) > 0, seen
    print("ok: Orbit Burn")


if __name__ == "__main__":
    main()
