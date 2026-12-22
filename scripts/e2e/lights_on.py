"""Browser check for Lights On (E-210) on a real games-service Table Host: the board, two phones (one at the smallest
supported size, 320 x 568) and two AI players play a whole round.

Checks on the way:
  - no browser console error or uncaught exception, on the board or any phone; every sound file and picture loads;
  - each phone shows its own role, favourite and five cards; the board shows no role before the end;
  - a card flung from the phone lies loose on the board, is taken back (the hand still has it), flung again, dragged to
    a square that fits, turned by a tap, and laid with "Lay it"; dropped on a square where it fits only turned, it turns;
  - an action card, when one is dealt, is dropped on a player's box, a line or a district on the board; the bin asks first;
  - a card is also played entirely on the phone: card, square on the small map, Lay it; and thrown away there;
  - the phone layout rules of games-service (D-065) and the rules sheet on the smallest phone;
  - the board's plates, strips and buttons don't overlap each other or the platform's buttons, facing all four edges;
  - the end of a round: the result with every role on the board and the phones, and the next round from the board;
  - reduced motion: a game of AI players is shown to its end.
Screenshots with 2, 4 and 8 players, facing south, east and north (LIGHTS_SHOTS=dir copies them there).

Starts its own Table Host from .games-service (PORT, default 8360) with test games shown. ONLY=board leaves out the part
with phones.
  python3 scripts/e2e/lights_on.py out/
"""
import os, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
sys.path.insert(0, HERE)
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check, sling  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8360"))
BASE = f"http://127.0.0.1:{PORT}"
T = TableCheck(BASE, "e2ekey", OUT, "lights-on", layout_check(".lod-lid", skip_svg_parts=True))
SHOTS = os.environ.get("LIGHTS_SHOTS")
CHROMIUM = os.environ.get("CHROMIUM_PATH")

# Boxes that must not touch: plates, strips, the platform's buttons.
OVERLAPS = """() => {
  const boxes = [], add = (sel, what) => document.querySelectorAll(sel).forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).visibility !== 'hidden') boxes.push([what + ' ' + (e.textContent || e.id || '').trim().slice(0, 20), r]); });
  add('.lo-root .kit-plate', 'plate'); add('.lo-in', 'strip'); add('.lo-city', 'map');
  for (const b of document.querySelectorAll('button')) if (!b.closest('.lo-root')) { const r = b.getBoundingClientRect(); if (r.width && r.height) boxes.push(['button ' + (b.id || b.title || b.textContent).trim().slice(0, 24), r]); }
  const out = [];
  boxes.forEach(([a, p], i) => boxes.slice(i + 1).forEach(([b, q]) => { if (a.startsWith('button') && b.startsWith('button')) return;
    if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(a + ' / ' + b); }));
  for (const e of document.querySelectorAll('.lo-in')) if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) out.push(`strip overflows: ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
  return out;
}"""


def keep(page, name):
    T.shot(page, name)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        shutil.copy(os.path.join(OUT, f"lights-on-{name}.png"), os.path.join(SHOTS, f"{name}.png"))


def my_turn(d):
    return d.locator(".lod.go").count() == 1


def centre(page, sel):
    b = page.locator(sel).first.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2


def drag(page, a, b):
    page.mouse.move(*a)
    page.mouse.down()
    for i in range(1, 13):
        page.mouse.move(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)
        time.sleep(0.015)
    page.mouse.up()


def pick_line(d):
    """Tap the hand's cards until one can be laid somewhere: its place in the hand, or None."""
    for i in range(d.locator(".lod-card").count()):
        d.locator(".lod-card").nth(i).click()
        time.sleep(0.3)
        kind = d.locator(".lod-card").nth(i).locator(".lo-card").get_attribute("data-kind")
        if kind in ("straight", "corner", "tee", "cross", "dead") and d.locator(".lod-cell.now").count():
            return i, kind
    return None


def play_on_phone(d):
    """One whole turn on the phone alone."""
    if d.locator(".lod.onboard").count():
        d.locator("[data-do=back]").click()
        wait(lambda: d.locator(".lod.onboard").count() == 0, 5, "the card back in the hand")
    hand = d.locator(".lod-card").evaluate_all("(l) => l.map((e) => e.dataset.sling).join()")
    got = pick_line(d)
    if got:
        x, y = centre(d, ".lod-cell.now")
        d.mouse.click(x, y)
        time.sleep(0.15)
        d.locator("[data-do=ok]").click()
    else:
        if not d.locator("[data-do=toss]").count():
            d.locator(".lod-card").first.click()
        d.locator("[data-do=toss]").click()
        d.locator("[data-do=toss2]").click()
    wait(lambda: d.locator(".lod-card").evaluate_all("(l) => l.map((e) => e.dataset.sling).join()") != hand or d.locator(".lod-end:not([hidden])").count(), 15, f"{d.label}'s move to count")
    return got


def fling_and_lay(board, d):
    """A card flung onto the board, taken back, flung again, dragged, turned and laid."""
    i, kind = pick_line(d)
    before = d.locator(".lod-card").count()
    laid = board.locator(".lo-cell.line").count()
    card = d.locator(".lod-card").nth(i)
    sling(d, card, ".lod", beyond=0.6)
    board.wait_for_selector(".lo-loose:not([hidden])", timeout=8000)
    wait(lambda: board.locator(".lo-tools:not([hidden])").count(), 5, "the buttons beside the loose card")
    assert board.locator(".lo-cell.line").count() == laid, "a flung card is not laid yet"
    assert d.locator(".lod.onboard").count() == 1, "the phone says that the card is on the board"
    keep(d, "phone-card-on-board")
    board.locator(".lo-tools [data-do=back]").click()
    wait(lambda: board.locator(".lo-loose[hidden]").count(), 5, "the card taken back")
    wait(lambda: d.locator(".lod.onboard").count() == 0, 5, "the phone has it again")
    assert d.locator(".lod-card").count() == before
    time.sleep(0.3)
    sling(d, d.locator(".lod-card").nth(i), ".lod", beyond=0.6)
    board.wait_for_selector(".lo-tools:not([hidden])", timeout=8000)
    time.sleep(0.4)
    # To a square where it fits as it lies, or (a corner, a dead end) only turned: it turns by itself.
    faint = board.locator(".lo-marks i:not(.now)").count()
    target = centre(board, ".lo-marks i:not(.now)" if faint else ".lo-marks i.now")
    start = centre(board, ".lo-loose")
    board.mouse.move(*start)
    board.mouse.down()
    for k in range(1, 8):
        board.mouse.move(start[0] + (target[0] - start[0]) * k / 10, start[1] + (target[1] - start[1]) * k / 10)
        time.sleep(0.03)
    keep(board, "board-dragging")
    for k in range(8, 11):
        board.mouse.move(start[0] + (target[0] - start[0]) * k / 10, start[1] + (target[1] - start[1]) * k / 10)
    board.mouse.up()
    wait(lambda: board.locator(".lo-loose.ok").count(), 5, f"the {kind} snapped in where it fits")
    if kind in ("straight", "corner", "dead", "tee"):
        angle = board.evaluate("document.querySelector('.lo-loose').style.transform")
        board.mouse.click(*centre(board, ".lo-loose"))
        wait(lambda: board.evaluate("document.querySelector('.lo-loose').style.transform") != angle, 3, "a tap turns the card")
        for _ in range(4):
            time.sleep(0.35)
            if board.locator(".lo-loose.ok").count():
                break
            board.locator(".lo-tools [data-do=turn]").click()
    keep(board, "board-lay-it")
    board.locator(".lo-tools [data-do=ok]").click()
    wait(lambda: board.locator(".lo-cell.line").count() == laid + 1, 8, "the line laid")
    wait(lambda: d.locator(".lod-card").count() == 5 and not d.locator(".lod.onboard").count(), 10, "a new card in the hand")


def fling_action(board, d):
    """An action card flung onto the board and dropped on a player's box, a line or a corner district. Its kind, or None."""
    for i in range(d.locator(".lod-card").count()):
        kind = d.locator(".lod-card").nth(i).locator(".lo-card").get_attribute("data-kind")
        if kind not in ("blow", "cut", "look", "fix"):
            continue
        sling(d, d.locator(".lod-card").nth(i), ".lod", beyond=0.6)
        board.wait_for_selector(".lo-tools:not([hidden])", timeout=8000)
        time.sleep(0.4)
        spot = ".kit-plate.lo-target" if kind in ("blow", "fix") else ".lo-marks i.now"
        if not board.locator(spot).count():  # nowhere to play it: into the bin, and back to the hand
            drag(board, centre(board, ".lo-loose"), centre(board, ".lo-pile"))
            wait(lambda: "Throw it away?" in board.inner_text(".lo-tools"), 5, "the bin asks first")
            board.locator(".lo-tools [data-do=back]").click()
            wait(lambda: d.locator(".lod.onboard").count() == 0, 5, "the card back in the hand")
            time.sleep(0.4)
            continue
        drag(board, centre(board, ".lo-loose"), centre(board, spot))
        wait(lambda: board.locator(".lo-loose.ok").count(), 5, f"the {kind} card on its target")
        keep(board, f"board-{kind}")
        moves = board.inner_text(".lo-past")
        board.locator(".lo-tools [data-do=ok]").click()
        wait(lambda: board.inner_text(".lo-past") != moves, 8, f"the {kind} card played")
        return kind
    return None


def to_lobby(board):
    if T.a("GET", "/state")["phase"] in ("active", "paused"):
        T.a("POST", "/game/end")
        wait(lambda: T.a("GET", "/state")["phase"] not in ("active", "paused"), 10, "the game to end")
    if T.a("GET", "/state")["phase"] != "idle":
        T.a("POST", "/game/close")
    board.wait_for_selector("button.tile", timeout=20000)


def clear_seats():
    for p in T.a("GET", "/state")["players"]:
        T.a("DELETE", f"/players/{p['id']}")


def ai_game(board, n, lines, name, faces=("south",), settings=None):
    """A game of n AI players until `lines` lines lie on the board; screenshots facing each edge."""
    T.a("POST", "/layout", {"seats": n if n in (2, 4, 6, 8) else 8})
    for _ in range(n):
        T.a("POST", "/ai", {})
    T.start_game(board, "lights-on", [], settings)
    board.wait_for_selector(".lo-root .kit-plate")
    wait(lambda: board.locator(".lo-cell.line").count() >= lines or board.locator(".lo-result:not([hidden])").count(), 150, f"{lines} lines with {n} players")
    for edge in faces:
        T.a("POST", "/face", {"edge": edge})
        time.sleep(1.0)
        keep(board, f"{name}-{edge}")
        assert board.evaluate(OVERLAPS) == [], (edge, board.evaluate(OVERLAPS))
    T.a("POST", "/face", {"edge": "south"})


def with_phones(browser, board):
    """A round of two played by two phones and two AI players, and the start of the second."""
    T.a("POST", "/layout", {"seats": 4})
    decks = [T.phone(browser, "Klaus", 390, 844), T.phone(browser, "Jo", 320, 568)]
    T.a("POST", "/ai", {})
    T.a("POST", "/ai", {})
    T.start_game(board, "lights-on", decks, {"rounds": 2})
    for d in decks:
        d.wait_for_selector(".lod-card")
        assert d.locator(".lod-card").count() == 5
        assert d.locator(".lod-lid .lod-medal.lo-role").count() == 1 and d.locator(".lod-fav b").inner_text() in ("Harbour", "Old Town", "Market", "Theatre", "Museum", "Station")
    board.wait_for_selector(".lo-root .kit-plate")
    time.sleep(0.8)
    assert board.locator(".lo-cell").count() == 77 and board.locator(".lo-cell.district").count() == 6
    assert board.locator(".lo-role").count() == 0, "a role on the board before the end"
    assert board.evaluate(OVERLAPS) == [], board.evaluate(OVERLAPS)
    # The lid covers the secret.
    k = decks[0]
    keep(k, "phone-start")
    keep(decks[1], "phone-small-start")
    k.locator(".lod-lid").click()
    assert "covered" in k.inner_text(".lod-lid") and k.locator(".lod-lid .lo-role").count() == 0
    k.locator(".lod-lid").click()
    for d in decks:
        T.check(d, f"{d.label} at the start")
    T.rules_sheet(decks[1], "Lights On", 1)

    flung, action = False, None
    by_phone = 0
    deadline = time.time() + 420
    while time.time() < deadline and not board.locator(".lo-result:not([hidden])").count():
        on = next((d for d in decks if my_turn(d) and not d.locator(".lod-end:not([hidden])").count()), None)
        if not on:
            time.sleep(0.15)
            continue
        time.sleep(0.4)
        if on is k and not flung and pick_line(k):
            keep(k, "phone-picked")
            fling_and_lay(board, k)
            flung = True
            continue
        if on is k and flung and not action:
            action = fling_action(board, k)
            if action:
                continue
        play_on_phone(on)
        by_phone += 1
        if by_phone in (2, 3):
            T.check(on, f"{on.label} in play")
            keep(on, f"phone-{on.label.lower()}-play")
    print("an action card played on the board:", action)
    assert flung and by_phone > 3, (flung, by_phone)
    board.wait_for_selector(".lo-result:not([hidden])", timeout=20000)
    time.sleep(1.5)
    assert board.locator(".lo-result li").count() == 4 and board.locator(".lo-result .lo-role").count() == 4
    assert board.evaluate(OVERLAPS) == [], board.evaluate(OVERLAPS)
    keep(board, "board-end")
    for d in decks:
        d.wait_for_selector(".lod-end:not([hidden])", timeout=20000)
        assert d.locator(".lod-end li").count() == 4
        T.check(d, f"{d.label} at the end of the round")
    keep(k, "phone-end")
    # The next round, from the board: fresh cards, a dark city, no roles to be seen.
    board.locator(".lo-result [data-next]").click()
    wait(lambda: board.locator(".lo-result[hidden]").count() and board.locator(".lo-cell.line").count() <= 1, 15, "a dark city for round 2")
    wait(lambda: k.locator(".lod-end[hidden]").count(), 10, "the phone's next round")
    assert "Round 2/2" in k.inner_text(".lod-facts") and board.locator(".lo-role").count() == 0
    to_lobby(board)
    clear_seats()


def main():
    proc = start_table(PORT, TABLE_KEY="e2ekey", GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="100", PUBLIC_URL=BASE, SHOW_TEST_GAMES="1", ALLOW_NO_LOCAL_PLAYER="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}).new_page()
            watch(board, "board")
            missing = []
            board.on("response", lambda r: missing.append(r.url) if r.status >= 400 and "/games/lights-on/" in r.url else None)
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            if os.environ.get("ONLY") != "board":
                with_phones(browser, board)

            ai_game(board, 2, 7, "board-2", ("south", "east"))
            to_lobby(board)
            clear_seats()
            ai_game(board, 8, 14, "board-8", ("south", "east", "north", "west"))
            to_lobby(board)
            clear_seats()

            # Reduced motion: a whole game of AI players, to its end.
            quiet = browser.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce").new_page()
            board.close()
            watch(quiet, "board, reduced motion")
            quiet.goto(BASE + "/board/")
            quiet.wait_for_selector("button.tile")
            ai_game(quiet, 4, 99, "board-4", ("south",))
            quiet.locator("#stats-button").wait_for(timeout=30000)
            assert "Awards and Results" in quiet.inner_text("#stats-button")
            assert missing == [], missing
            browser.close()
        assert T.problems == [], "\n".join(T.problems)
        assert errors == [], "\n".join(errors)
        print("Lights On: all checks passed")
    finally:
        proc.terminate()
        proc.wait()


if __name__ == "__main__":
    main()
