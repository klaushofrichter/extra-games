"""Browser check for Lights On (E-210) on a real games-service Table Host: the board, two phones (one at the smallest
supported size, 320 x 568) and two AI players play a whole round.

Checks on the way:
  - no browser console error or uncaught exception, on the board or any phone; every sound file and picture loads;
  - each phone shows its own role, favourite and five cards; the board shows no role before the end;
  - a card flung from the phone leans on the board, is taken back (the hand still has it) with the button and by dragging
    it onto its player's box; let go over the phone's map it lies on the same square of the board; dragged on the board,
    the phone's map follows; it survives a reload of the board, snaps in straight where it fits (turning by itself),
    turns by a tap, and is laid with "Lay it";
  - every player has a portrait of their own and can choose another on the phone;
  - the bin shows the cards thrown away as a pile of at most ten;
  - an action card, when one is dealt, is dropped on a player's box, a line or a district on the board; the bin asks first;
  - a card is also played entirely on the phone: card, square on the small map, Lay it; and thrown away there;
  - the phone layout rules of games-service (D-065) and the rules sheet on the smallest phone;
  - the board's plates, strips and buttons don't overlap each other or the platform's buttons, facing all four edges;
  - the night sky and Skywatch (skywatch below);
  - the end of a round: the result with every role on the board and the phones, and the next round from the board;
  - reduced motion: a game of AI players is shown to its end.
Screenshots with 2, 4 and 8 players, facing south, east and north (LIGHTS_SHOTS=dir copies them there).

Starts its own Table Host from .games-service (PORT, default 8360) with test games shown. ONLY=phones, sky or board
runs one part.
  python3 scripts/e2e/lights_on.py out/
"""
import os, re, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
sys.path.insert(0, HERE)
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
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
  add('.lo-root .kit-plate', 'plate'); add('.lo-in', 'strip'); add('.lo-city', 'map'); add('.lo-badge', 'badge');
  for (const b of document.querySelectorAll('button')) if (!b.closest('.lo-root')) { const r = b.getBoundingClientRect(); if (r.width && r.height) boxes.push(['button ' + (b.id || b.title || b.textContent).trim().slice(0, 24), r]); }
  const out = [];
  boxes.forEach(([a, p], i) => boxes.slice(i + 1).forEach(([b, q]) => { if ((a.startsWith('button') && b.startsWith('button')) || (a.startsWith('plate') && b.startsWith('badge'))) return;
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
        d.locator("[data-do=hok]:not([disabled])").click(timeout=8000)
    else:
        if not d.locator("[data-do=toss]").count():
            d.locator(".lod-card").first.click()
        d.locator("[data-do=toss]").click()
        d.locator("[data-do=toss2]").click()
    wait(lambda: d.locator(".lod-card").evaluate_all("(l) => l.map((e) => e.dataset.sling).join()") != hand or d.locator(".lod-end:not([hidden])").count(), 15, f"{d.label}'s move to count")
    return got


ANGLE = """() => { const m = /rotate\\((-?[\\d.]+)deg/.exec(document.querySelector('.lo-loose').style.transform); return m ? Math.abs(((Number(m[1]) % 90) + 90) % 90) : null; }"""


def fling_and_lay(board, d):
    """A card flung onto the board leans there; back with the button and by dragging it onto its player's own box; let go
    over the phone's map it lies on that square of the board; dragged on the board, the phone's map follows; the board
    reloaded shows it again; turned and laid."""
    i, kind = pick_line(d)
    before = d.locator(".lod-card").count()
    laid = board.locator(".lo-cell.line").count()
    loose = lambda: wait(lambda: board.locator(".lo-loose:not([hidden])").count() and board.locator(".lo-tools:not([hidden])").count(), 8, "the loose card and its buttons")
    in_hand = lambda: (wait(lambda: board.locator(".lo-loose[hidden]").count() and d.locator(".lod.onboard").count() == 0, 8, "the card back in the hand"), time.sleep(0.9))
    sling(d, d.locator(".lod-card").nth(i), ".lod", beyond=0.6)
    loose()
    assert board.locator(".lo-cell.line").count() == laid, "a flung card is not laid yet"
    assert d.locator(".lod.onboard").count() == 1, "the phone says that the card is on the board"
    time.sleep(0.5)
    if not board.locator(".lo-loose.ok").count():
        assert 5 < board.evaluate(ANGLE) < 85, f"a card that is not connected leans: {board.evaluate(ANGLE)}"
    keep(board, "board-loose-angled")
    keep(d, "phone-card-on-board")
    board.locator(".lo-tools [data-do=back]").click()
    in_hand()
    assert d.locator(".lod-card").count() == before
    # Let go over a far square of the phone's map: there it leans on the board as well.
    far = d.locator(".lod-cell.empty[data-cell='13'], .lod-cell.empty[data-cell='20']").first
    cell = far.get_attribute("data-cell")
    b, t = d.locator(".lod-card").nth(i).bounding_box(), far.bounding_box()
    d.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    d.mouse.down()
    for k in range(1, 13):
        d.mouse.move(b["x"] + b["width"] / 2 + (t["x"] + t["width"] / 2 - b["x"] - b["width"] / 2) * k / 12, b["y"] + b["height"] / 2 + (t["y"] + t["height"] / 2 - b["y"] - b["height"] / 2) * k / 12)
        time.sleep(0.03)
    time.sleep(0.15)
    d.mouse.up()
    loose()
    time.sleep(0.6)
    want, got = centre(board, f".lo-cell[data-cell='{cell}']"), centre(board, ".lo-loose")
    assert abs(want[0] - got[0]) < 6 and abs(want[1] - got[1]) < 6, f"on square {cell}: {want}, lies at {got}"
    assert 5 < board.evaluate(ANGLE) < 85 and d.locator(".lod-held:not([hidden]):not(.ok)").count() == 1
    keep(d, "phone-mirror-angled")
    # Dragged onto its player's own box: back to the hand.
    drag(board, centre(board, ".lo-loose"), centre(board, f".kit-plate:has-text('{d.label}')"))
    in_hand()
    assert d.locator(".lod-card").count() == before
    # Again, from the phone with two taps; then a drag on the board, which the phone's map follows.
    d.locator(".lod-card").nth(i).click()
    time.sleep(0.3)
    d.mouse.click(*centre(d, ".lod-cell.now"))
    loose()
    wait(lambda: board.locator(".lo-loose.ok").count() and d.locator(".lod-held.ok").count(), 5, "it snapped in on the board and on the phone")
    time.sleep(0.6)
    keep(board, "board-green-unconfirmed")
    keep(d, "phone-green-unconfirmed")
    start, target = centre(board, ".lo-loose"), centre(board, ".lo-cell[data-cell='17']")
    was = d.locator(".lod-held").get_attribute("style")
    board.mouse.move(*start)
    board.mouse.down()
    for k in range(1, 13):
        board.mouse.move(start[0] + (target[0] - start[0]) * k / 12, start[1] + (target[1] - start[1]) * k / 12)
        time.sleep(0.05)
    wait(lambda: d.locator(".lod-held").get_attribute("style") != was, 3, "the phone's map follows the drag")
    time.sleep(0.4)
    keep(board, "board-dragging")
    keep(d, "phone-follows-drag")
    board.mouse.up()
    time.sleep(0.6)
    # A board opened in the middle shows the card where it lies.
    board.reload()
    loose()
    time.sleep(0.5)
    assert "translate(" in board.evaluate("document.querySelector('.lo-loose').style.transform")
    # To a square where it fits as it lies, or only turned: it turns by itself.
    faint = board.locator(".lo-marks i:not(.now)").count()
    drag(board, centre(board, ".lo-loose"), centre(board, ".lo-marks i:not(.now)" if faint else ".lo-marks i.now"))
    wait(lambda: board.locator(".lo-loose.ok").count(), 5, f"the {kind} snapped in where it fits")
    time.sleep(0.5)
    assert board.evaluate(ANGLE) in (0, 90), f"straight where it fits: {board.evaluate(ANGLE)}"
    if kind != "cross":
        angle = board.evaluate("document.querySelector('.lo-loose').style.transform")
        board.mouse.click(*centre(board, ".lo-loose"))
        wait(lambda: board.evaluate("document.querySelector('.lo-loose').style.transform") != angle, 3, "a tap turns the card")
        for _ in range(4):
            time.sleep(0.5)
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
            time.sleep(1.0)
            continue
        if kind in ("blow", "fix"):
            # Back, and then from the phone: the card, then the player; it flies there in an arc.
            board.locator(".lo-tools [data-do=back]").click()
            wait(lambda: d.locator(".lod.onboard").count() == 0, 5, "the card back in the hand")
            time.sleep(1.0)
            d.locator(".lod-card").nth(i).click()
            d.locator(".lod-people [data-seat]:not([disabled])").first.click()
            time.sleep(0.55)
            keep(board, f"board-{kind}-arc")
            wait(lambda: board.locator(".lo-loose.ok").count() and board.locator(".lo-tools:not([hidden])").count(), 8, f"the {kind} card on the player's box")
            keep(d, f"phone-{kind}")
        else:
            drag(board, centre(board, ".lo-loose"), centre(board, spot))
        wait(lambda: board.locator(".lo-loose.ok").count(), 5, f"the {kind} card on its target")
        time.sleep(0.5)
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
    T.rules_sheet(decks[1], "Lights On", 4)  # latitude and longitude are listed too, though they do not apply
    # Another portrait (E-213): sixteen to choose from, those of others taken; the board shows the choice.
    pictures = lambda: board.locator(".kit-plate .lo-facepic").evaluate_all("(l) => l.map((e) => e.style.backgroundPosition)")
    was = pictures()
    assert len(set(was)) == 4, was
    k.locator(".lod-me").click()
    assert k.locator(".lod-faces [data-face] .lo-facepic").count() == 16 and k.locator(".lod-faces button:disabled").count() == 3
    k.locator(".lod-faces div button:not([disabled]):not(.on)").nth(4).click()
    wait(lambda: len(set(pictures()) - set(was)) == 1, 5, "the new portrait on the board")
    T.check(k, "the portraits")
    keep(k, "phone-portraits")
    for kind in ("Women", "Men"):
        k.locator(".lod-faces nav button", has_text=re.compile(f"^{kind}$")).click()
        assert k.locator(".lod-faces div .lo-facepic").count() == 8, kind
    keep(k, "phone-portraits-men")
    k.locator(".lod-faces nav button", has_text="All").click()
    chosen = k.locator(".lod-me i").evaluate("(e) => e.style.backgroundPosition")
    k.locator(".lod-faces .done").click()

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
    pile = board.locator(".lo-pile")
    thrown = int(pile.get_attribute("data-thrown"))
    assert pile.locator(".lo-card").count() == min(10, thrown), (thrown, pile.locator(".lo-card").count())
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
    # The next game remembers the portrait Klaus chose.
    T.start_game(board, "lights-on", decks, {"rounds": 1})
    k.wait_for_selector(".lod-me i")
    wait(lambda: k.locator(".lod-me i").evaluate("(e) => e.style.backgroundPosition") == chosen, 8, "the remembered portrait")
    wait(lambda: chosen in pictures(), 5, "and on the board")
    assert len(set(pictures())) == 4
    to_lobby(board)
    clear_seats()


THINGS = "(kinds) => document.querySelector('.lo-heaven').skyThings.filter((t) => kinds.includes(t.kind)).map((t) => ({ name: t.name, x: t.x, y: t.y }))"


def skywatch(browser, board):
    """The night sky (E-212): one phone and seven AI players, from Greenwich. Stars behind the dark squares; Skywatch
    holds the game on the board, the phone and for the AI players; a tapped planet tells its name; every word turns with
    the board's facing while an info card is open; lines and names off and on; back to the city, and the game goes on."""
    T.a("POST", "/layout", {"seats": 8})
    d = T.phone(browser, "Klaus", 390, 844)
    for _ in range(7):
        T.a("POST", "/ai", {})
    # The game's settings before the start: the place for the stars.
    pick_game(board, "lights-on")
    time.sleep(0.6)
    assert "Place for the stars" in board.inner_text(".dialog") and "From the table's time zone" in board.inner_text(".dialog")
    keep(board, "settings-place")
    board.locator(".dialog [data-x=yes]").click()
    d.click("#ready")
    time.sleep(0.4)
    T.a("POST", "/game/start")
    board.wait_for_selector(".lo-watchers [data-sky=watch]")
    wait(lambda: board.evaluate("getComputedStyle(document.querySelector('.lo-root')).getPropertyValue('--stars')").startswith("url("), 10, "the stars behind the squares")
    end = time.time() + 150
    while board.locator(".lo-cell.line").count() < 9 and time.time() < end:
        if my_turn(d):
            time.sleep(0.3)
            play_on_phone(d)
        time.sleep(0.1)
    wait(lambda: my_turn(d), 60, "Klaus's turn")
    time.sleep(0.8)
    lit, dark = [board.evaluate(f"getComputedStyle(document.querySelector('{s} .lo-stars')).opacity") for s in (".lo-cell.line.live", ".lo-cell.empty")]
    assert float(lit) == 0 and float(dark) > 0.5, (lit, dark)
    keep(board, "play-stars")
    # An AI player is on when the sky opens: it has to wait too.
    d.locator(".lod-card").first.click()
    d.locator("[data-do=toss]").click()
    d.locator("[data-do=toss2]").click()
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count() and d.locator(".lod-watch:not([hidden])").count(), 8, "Skywatch on the board and the phone")
    time.sleep(2.0)
    keep(d, "phone-skywatch")
    left = board.locator(".lo-strip.left").inner_text()
    time.sleep(4.0)
    assert board.locator(".lo-strip.left").inner_text() == left, "nobody moves during Skywatch"
    keep(board, "skywatch-lines")
    box = board.locator(".lo-heaven").bounding_box()
    things = board.evaluate(THINGS, ["planet", "moon"]) or board.evaluate(THINGS, ["star"])[:1]
    t = things[0]
    board.mouse.click(box["x"] + t["x"] + 9, box["y"] + t["y"] - 7)
    wait(lambda: board.locator(".lo-info:not([hidden])").count(), 3, "an info card")
    assert t["name"] in board.inner_text(".lo-info"), (t, board.inner_text(".lo-info"))
    keep(board, "skywatch-info")
    # The orientation buttons turn every word, not the stars.
    for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
        T.a("POST", "/face", {"edge": edge})
        wait(lambda: f"rotate({deg}deg)" in board.locator(".lo-info").get_attribute("style"), 3, f"the info card facing {edge}")
        assert board.evaluate("getComputedStyle(document.querySelector('.lo-root')).getPropertyValue('--rot')").strip() == f"{deg}deg"
        assert [x for x in board.evaluate(THINGS, ["planet", "moon", "star"]) if x["name"] == t["name"]][0]["x"] == t["x"], "the stars stay"
        time.sleep(0.4)
        r, m = board.locator(".lo-info").bounding_box(), board.locator(".lo-heaven").bounding_box()
        assert r["x"] >= m["x"] and r["y"] >= m["y"] and r["x"] + r["width"] <= m["x"] + m["width"] and r["y"] + r["height"] <= m["y"] + m["height"], f"the info card stays on the map facing {edge}"
        assert board.evaluate(OVERLAPS) == [], (edge, board.evaluate(OVERLAPS))
        if edge == "east":
            keep(board, "skywatch-east")
    board.locator("[data-sky=lines]").click()
    time.sleep(1.0)
    assert board.locator(".lo-heaven.bare").count() == 1
    keep(board, "skywatch-stars-only")
    board.locator("[data-sky=lines]").click()
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count() == 0 and d.locator(".lod-watch[hidden]").count(), 8, "back to the city")
    wait(lambda: board.locator(".lo-strip.left").inner_text() != left, 15, "the AI players play on")
    # The game's items in the settings window.
    board.locator("#settings-button, #gear, button[title*=ettings]").first.click()
    row = board.get_by_text("Stars on the dark squares").first
    row.scroll_into_view_if_needed()
    time.sleep(0.6)
    keep(board, "settings-in-game")
    board.keyboard.press("Escape")
    to_lobby(board)
    clear_seats()


def main():
    proc = start_table(PORT, TABLE_KEY="e2ekey", GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="100", PUBLIC_URL=BASE, SHOW_TEST_GAMES="1", ALLOW_NO_LOCAL_PLAYER="1")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}, timezone_id="Europe/London").new_page()
            watch(board, "board")
            missing = []
            board.on("response", lambda r: missing.append(r.url) if r.status >= 400 and "/games/lights-on/" in r.url else None)
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            if os.environ.get("ONLY") in (None, "phones"):
                with_phones(browser, board)
            if os.environ.get("ONLY") in (None, "sky"):
                skywatch(browser, board)
            if os.environ.get("ONLY") in ("phones", "sky"):
                assert errors == [], "\n".join(errors)
                return

            ai_game(board, 2, 7, "board-2", ("south", "east"))
            to_lobby(board)
            clear_seats()
            ai_game(board, 8, 14, "board-8", ("south", "east", "north", "west"))
            to_lobby(board)
            clear_seats()

            # Reduced motion: a whole game of AI players, to its end.
            quiet = browser.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce", timezone_id="Europe/London").new_page()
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
