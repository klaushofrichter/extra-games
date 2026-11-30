"""Browser check for Skat (E-056) on a real games-service Table Host: the board page, two phones (one at the smallest
supported size, 320 x 568) and one AI player play three hands, with cards slung off the phones onto the board.

Checks on the way:
  - no browser console error or uncaught exception, on the board or any phone;
  - the board draws the three seat plates, the skat face down and the corner panel; the bidding bubbles show;
  - each phone shows exactly its own ten cards, and the board shows no hand;
  - the phone layout rules of games-service (D-065): no sideways scrolling, buttons at least 40 px high, in the
    bidding, the skat decision, announcing (twelve cards and the game buttons) and play;
  - the rules on the smallest phone: title, the three settings, the illustration;
  - bidding, taking the skat, putting two cards away by tapping and announcing a game from the small phone;
  - the sling (games-service D-189): a card pushed off a phone lands in the trick on the board; a card that may not
    be played bounces back with a message;
  - the hand's result shows on the board, and Next hand (games-service D-136) deals the next one at once;
  - the board draws the default look (Berlin courts, classic colours, the classic back), and the looks chosen in the
    board's settings (prefs): the English pattern, the tournament colours, the other back;
  - orientation (E-053's way): with players at the south, west and north edges a full trick shows each card turned
    toward its player; the board turned to the north turns the corner panel and the result with it, and the cards
    still face their players.

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/skat.py out/
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = 8099
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "skat", layout_check(cards=None))
a, shot, check, phone, problems = T.a, T.shot, T.check, T.phone, T.problems
CHROMIUM = os.environ.get("CHROMIUM_PATH")
HANDS = 3
SEED = int(os.environ.get("SKAT_SEED", "271828"))

# A point of a card that no other card covers (the hand overlaps).
VISIBLE = """e => { const r = e.getBoundingClientRect();
  for (const fy of [0.5, 0.3, 0.7, 0.15]) for (const fx of [0.3, 0.15, 0.5, 0.7, 0.85]) {
    const x = r.left + r.width * fx, y = r.top + r.height * fy, t = document.elementFromPoint(x, y);
    if (t && e.contains(t)) return [x, y]; }
  return null; }"""

seen = {"three": False, "turned": False, "bid": False, "declared": False, "bounce": False, "landed": False, "result": False, "next": False, "checked": set()}


def grab(el):
    return el.evaluate(VISIBLE)


def sling(d, el):
    """Push a card up and off the top of the phone."""
    b = el.bounding_box()
    x, y = grab(el) or (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    top = d.evaluate("document.querySelector('.skd').getBoundingClientRect().top")
    d.mouse.move(x, y)
    d.mouse.down()
    for i in range(1, 21):
        d.mouse.move(x + 10 * i / 20, y + (top - b["height"] * 0.8 - y) * i / 20)
        time.sleep(0.012)
    d.mouse.up()


def layout_once(d, what):
    key = f"{d.label}:{what}"
    if key in seen["checked"]:
        return
    seen["checked"].add(key)
    time.sleep(0.3)
    check(d, f"{d.label} {what}")
    shot(d, f"deck-{what}-{d.label}")


def take_turn(d, board, bidder):
    """One action on this phone's turn. True if it acted."""
    if not d.locator(".skd-status.go").count():
        return False
    btn = lambda s: d.locator(f".skd-actions button{s}")
    if btn('[data-a="hold"]').count() or btn('[data-a="bid"]').count():
        layout_once(d, "bidding")
        if bidder:
            if btn('[data-a="hold"]').count():
                held = int(btn('[data-a="hold"]').inner_text().split()[-1])
                btn('[data-a="hold"]' if held <= 33 else '[data-a="pass"]').click()
                return True
            v = int(btn('[data-a="bid"]').get_attribute("data-v"))
            if v <= 33:
                btn('[data-a="bid"]').click()
                seen["bid"] = True
                return True
        btn('[data-a="pass"]').click()
        return True
    if btn('[data-a="pickup"]').count():
        layout_once(d, "skat")
        btn('[data-a="pickup"]').click()
        return True
    if d.locator(".skd-games").count():
        wait(lambda: d.locator(".skd-card").count() == 12, 5, "twelve cards after taking the skat")
        layout_once(d, "declare")
        for _ in range(2):
            cards = d.locator(".skd-card:not(.sel)")
            for i in range(cards.count()):
                spot = grab(cards.nth(i))
                if spot:
                    d.mouse.click(*spot)
                    break
            time.sleep(0.2)
        assert d.locator(".skd-card.sel").count() == 2, "two cards marked to put away"
        d.locator('.skd-games button[data-g="grand"]').click()
        shot(d, f"deck-announce-{d.label}")
        d.locator(".skd-announce").click()
        wait(lambda: d.locator(".skd-card").count() == 10, 5, "ten cards after announcing")
        seen["declared"] = True
        return True
    ok = d.locator(".skd-card.ok")
    if ok.count():
        layout_once(d, "play")
        no = d.locator(".skd-card.no")
        if not seen["bounce"] and no.count() and grab(no.first):
            n = d.locator(".skd-card").count()
            sling(d, no.first)
            time.sleep(0.5)
            assert d.locator(".skd-card").count() == n, "a card that may not be played left the phone"
            assert d.locator(".deck-toast.on").count() == 1, "no message for a card that may not be played"
            shot(d, f"deck-bounce-{d.label}")
            seen["bounce"] = True
            return True
        card = next((ok.nth(i) for i in range(ok.count()) if grab(ok.nth(i))), ok.first)
        cid = card.get_attribute("data-card")
        n = d.locator(".skd-card").count()
        sling(d, card)
        wait(lambda: d.locator(".skd-card").count() < n, 5, f"{d.label}: the slung card {cid} was not played")
        if not seen["landed"]:
            # The card comes onto the board and lies in the trick (or has gone with a finished trick).
            wait(lambda: board.locator(f'.sk-trick img[src*="/cards/"]').count() > 0, 5, "the card in the trick on the board")
            shot(board, "board-trick")
            seen["landed"] = True
        return True
    return False


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_page(viewport={"width": 1920, "height": 1080})
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            decks = [phone(browser, "Klaus", 390, 844), phone(browser, "Jo", 320, 568)]
            a("POST", "/ai", {})
            pick_game(board, "skat")
            board.locator(".dialog [data-x=yes]").click()
            time.sleep(0.4)
            # A fixed seed (E-056): the same deals every run, so the small phone wins a bid and announces whatever the timing.
            a("POST", "/game/settings", {"settings": {"hands": "12", "turnSeconds": 0, "seed": SEED}})
            for d in decks:
                d.click("#ready")
            time.sleep(0.4)
            a("POST", "/game/start")
            for d in decks:
                d.wait_for_selector(".skd-card")
            board.wait_for_selector(".sk-root .kit-plate")
            time.sleep(1.2)
            shot(board, "board-start")
            assert board.locator(".sk-root .kit-plate").count() == 3, "three seat plates"
            assert board.locator(".sk-mid .sk-back").count() == 2, "the skat face down"
            assert board.locator(".sk-info").inner_text().startswith("Hand 1 of 12"), board.locator(".sk-info").inner_text()
            assert board.locator(".sk-trick img").count() == 0, "a card on the board before anyone played"

            small = decks[1]
            if small.locator("#tab-table").count():
                small.locator("#tab-table").click()
            small.locator("[data-rules]").click()
            small.locator(".rules-modal .md h2, .rules-modal .md h3").first.wait_for()
            assert "Skat" in small.inner_text(".rules-modal .rules-head h2")
            assert small.locator(".rules-settings tr").count() == 3, "the three settings at this table"
            img = small.locator(".rules-modal .md img")
            img.scroll_into_view_if_needed()
            wait(lambda: img.evaluate("i => i.complete && i.naturalWidth > 0"), 10, "the rules illustration")
            shot(small, "rules")
            small.locator(".rules-modal .rules-close").click()
            small.wait_for_selector(".rules-modal", state="detached")
            if small.locator("#tab-game").count():
                small.locator("#tab-game").click()

            for d in decks:
                assert d.locator(".skd-card").count() in (0, 10), f"{d.label} shows {d.locator('.skd-card').count()} cards"
            # The phone of the player dealt in holds ten faces whose images load.
            for d in decks:
                if d.locator(".skd-card").count():
                    wait(lambda: d.evaluate("[...document.querySelectorAll('.skd-card img')].every(i => i.complete && i.naturalWidth > 0)"), 10, f"{d.label}: card images")
                    shot(d, f"deck-start-{d.label}")

            results = 0
            heard = set()  # the board's sounds (E-062); the board keeps only its last 50 names
            end = time.time() + 600
            while time.time() < end and results < HANDS:
                heard |= set(board.evaluate("window.gameTableSounds || []"))
                if board.locator(".sk-calls .sk-call").count() and not os.path.exists(os.path.join(OUT, "skat-board-bidding.png")):
                    shot(board, "board-bidding")
                if board.locator(".sk-panel:not([hidden]) .sk-go").count():
                    results += 1
                    seen["result"] = True
                    time.sleep(0.6)
                    shot(board, f"board-result-{results}")
                    for d in decks:
                        check(d, f"{d.label} after hand {results}")
                    if results == 1:
                        shot(decks[0], "deck-result-Klaus")
                    no = board.evaluate("() => document.querySelector('.sk-info').innerText")
                    board.locator(".sk-go").click()
                    wait(lambda: not board.locator(".sk-panel:not([hidden])").count(), 5, "Next hand did not deal the next hand")
                    assert board.locator(".sk-info").inner_text() != no
                    seen["next"] = True
                    continue
                if not seen["three"] and board.locator(".sk-trick .sk-at").count() == 3:
                    # A full trick: each card turned toward the edge of the player who played it.
                    angles = board.evaluate("() => [...document.querySelectorAll('.sk-trick .sk-at')].map(e => Number(/rotate\\((-?[\\d.]+)deg\\)/.exec(e.style.transform)[1]))")
                    rots = sorted({round(x / 90) * 90 % 360 for x in angles})
                    assert len(rots) == 3, f"a trick's cards should face three edges, got {angles}"
                    shot(board, "board-trick-three" + ("-turned" if seen["turned"] else ""))
                    seen["three"] = True
                if results == 1 and not seen["turned"]:
                    # Turn the board to face the north: the shared things turn with it, the cards keep facing their players.
                    board.locator("#flip-button").click()
                    wait(lambda: "180deg" in board.locator(".sk-front").evaluate("e => e.style.transform"), 10, "the corner panel turned with the board")
                    seen["turned"] = True
                    seen["three"] = False
                acted = False
                for d in decks:
                    if take_turn(d, board, bidder=d.label == "Jo"):
                        acted = True
                        time.sleep(0.3)
                        break
                if not acted:
                    time.sleep(0.15)
            assert results >= HANDS, f"only {results} hands finished"
            assert seen["landed"], "never saw a slung card land on the board"
            assert seen["bounce"], "never tried a card that may not be played"
            assert seen["declared"], "the small phone never announced a game"
            heard |= set(board.evaluate("window.gameTableSounds || []"))
            for name in ["skat-deal", "skat-bid", "skat-throw", "skat-land", "skat-gather"]:
                assert name in heard, f"the board never played {name}: {sorted(heard)}"
            assert heard & {"skat-declared", "skat-declaredGrand"}, f"no sound for an announced game: {sorted(heard)}"
            assert heard & {"skat-handWon", "skat-handLost", "skat-passedIn"}, f"no sound for a hand's end: {sorted(heard)}"

            # The default look: the classic back.
            assert seen["three"], "never saw a full trick on the turned board"
            wait(lambda: board.locator(".sk-panel:not([hidden])").count() or True, 1)
            imgs = lambda: board.evaluate("() => [...document.querySelectorAll('.sk-root img')].map(i => i.getAttribute('src'))")
            assert any("/backs/classic.webp" in s for s in imgs()), "the classic back on the board"
            # The looks are prefs of the board's settings, which the phones read too.
            a("POST", "/game/prefs", {"prefs": {"design": "english", "colours": "tournament", "back": "skylar"}})
            wait(lambda: any("/backs/skylar.webp" in s for s in imgs()), 10, "the other back on the board")
            time.sleep(0.5)
            berlin = board.evaluate("() => [...document.querySelectorAll('.sk-root img')].filter(i => i.getAttribute('src').includes('/cards/berlin')).map(i => i.closest('[class]').parentElement.className + ' ' + i.getAttribute('src'))")
            assert not berlin, f"Berlin faces after choosing the English pattern: {berlin}"
            for d in decks:
                wait(lambda: all("/cards/berlin" not in s for s in d.evaluate("() => [...document.querySelectorAll('.skd-card img')].map(i => i.getAttribute('src'))")), 10, f"{d.label}: English faces")
            shot(board, "board-looks")
            shot(decks[0], "deck-looks-Klaus")
            browser.close()
    finally:
        proc.terminate()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print(f"ok: Skat, {HANDS} hands played with slung cards; seen {dict((k, v) for k, v in seen.items() if k != 'checked')}; screenshots in {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Skat browser check::{e}")
        raise
