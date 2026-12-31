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
  - who begins: chosen by a tap on a player's box, or by the light that runs round them;
  - the night sky and Starview (starview below), shooting stars and what else flies there;
  - several rounds (rounds below): the results with every role on the board and the phones, the countdown to the next round,
    Stop, Starview meanwhile and after the game, the winner's announcement and the buttons that show it again;
  - reduced motion: a game of AI players is shown to its end.
Screenshots with 3, 4 and 8 players, facing south, east and north (LIGHTS_SHOTS=dir copies them there).

Starts its own Table Host from .games-service (PORT, default 8360) with test games shown. ONLY=phones, sky, rounds or
board runs one part.
  python3 scripts/e2e/lights_on.py out/
"""
import os, re, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(1, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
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
  // The words of the strips' buttons stand on one line, or two at most for the longest ones after the game.
  for (const e of document.querySelectorAll('.lo-watchers [data-sky] span')) if (e.getClientRects().length > 1 || Math.min(e.offsetHeight, 99) > 24) out.push('wraps: ' + e.textContent);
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


def no_turn_when_blown(d):
    """With a blown fuse no line can be laid, so there is nothing to turn either (E-302)."""
    if "no lines until it is repaired" in d.inner_text(".lod-hint"):
        assert d.locator("[data-do=turn], [data-do=hturn]").count() == 0, "Turn shows though the fuse is blown"
        return True


def pick_line(d):
    """Tap the hand's cards until one can be laid somewhere: its place in the hand, or None."""
    for i in range(d.locator(".lod-card").count()):
        d.locator(".lod-card").nth(i).click()
        time.sleep(0.3)
        no_turn_when_blown(d)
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
        verb, ask = {"blow": ("Break it", "break it?"), "fix": ("Insert it", "insert it?"), "cut": ("Remove it", "remove it?"), "look": ("Look!", "look here?")}[kind]
        assert board.locator(".lo-tools [data-do=ok]").inner_text().strip() == verb and ask in board.inner_text(".lo-tools p"), verb
        if kind in ("blow", "fix"):
            assert d.locator("[data-do=hok]").inner_text().strip() == verb, verb
        moves = board.inner_text(".lo-past")
        board.locator(".lo-tools [data-do=ok]").click()
        wait(lambda: board.inner_text(".lo-past") != moves, 8, f"the {kind} card played")
        return kind
    return None


def nothing_to_do(board, d):
    """At the first turn a new fuse and a cable cutter have nothing to do: both screens say why, and offer to throw it away (E-270)."""
    say = board.evaluate("""async () => (await import('/games/lights-on/assets/shared.js')).noUse('look', { cells: [], seats: [] }, 66)""")
    assert say == "Everybody knows the faulty district: the Museum.", say
    kinds = d.locator(".lod-card .lo-card").evaluate_all("(l) => l.map((e) => e.dataset.kind)")
    kind = next((k for k in ("fix", "cut") if k in kinds), None)
    if not kind:
        return False
    why = {"fix": "No fuse is blown now.", "cut": "There is no line to cut yet."}[kind]
    sling(d, d.locator(".lod-card").nth(kinds.index(kind)), ".lod", beyond=0.6)
    board.wait_for_selector(".lo-tools:not([hidden])", timeout=8000)
    time.sleep(0.5)
    for text in (board.inner_text(".lo-tools p"), d.inner_text(".lod-hint")):
        assert text == f"{why} Throw it away?", text
    assert board.locator(".lo-tools [data-do=ok]:not([disabled])").inner_text().strip() == "Throw away" == d.locator("[data-do=htoss]").inner_text().strip()
    keep(board, "board-no-use")
    keep(d, "phone-no-use")
    d.locator("[data-do=back]").click()
    wait(lambda: d.locator(".lod.onboard").count() == 0, 5, "the card back in the hand")
    time.sleep(1.0)
    return True


def clear_seats():
    for p in T.a("GET", "/state")["players"]:
        T.a("DELETE", f"/players/{p['id']}")


def begin(board, pick=None):
    """Who begins: the player named `pick` by a tap on their box, or the light's draw; then the first turn."""
    board.wait_for_selector(".lo-begin:not([hidden]) [data-begin]")
    assert board.locator(".kit-plate.active").count() == 0 and "Chance decides" in board.inner_text(".lo-begin") and "stargazer" in board.inner_text(".lo-stargazers")
    if pick:
        plate = board.locator(f".kit-plate:has-text('{pick}')")
        for want in (1, 0, 1):  # chosen, taken back, chosen
            plate.click()
            wait(lambda: board.locator(".kit-plate.lo-first .begins").count() == want, 5, f"{pick} chosen: {want}")
        assert f"{pick} begins" in board.inner_text(".lo-begin")
        keep(board, "begin-chosen")
    else:
        keep(board, "begin")
    board.locator("[data-begin]").click()
    if not pick:
        seen = set()
        end = time.time() + 6
        while time.time() < end and not board.locator(".kit-plate.lo-first").count():
            seen.add(board.evaluate("document.querySelector('.kit-plate.lo-lit')?.dataset.seat"))
            if len(seen) == 4:
                keep(board, "begin-light")
        assert len(seen - {None}) > 1, f"the light runs round: {seen}"
        first = board.evaluate("document.querySelector('.kit-plate.lo-first')?.dataset.seat")
        keep(board, "begin-drawn")
    wait(lambda: board.locator(".kit-plate.active").count() == 1 and board.locator(".kit-plate.lo-lit").count() == 0, 10, "the first turn")
    if not pick:
        assert board.evaluate("document.querySelector('.kit-plate.active').dataset.seat") == first, "the player drawn begins"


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


def k_say(d):
    return d.locator(".lod-say").inner_text()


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
    assert "Who begins?" in k_say(decks[0])
    begin(board, "Klaus")
    assert my_turn(decks[0])
    time.sleep(0.8)
    assert board.locator(".lo-cell").count() == 77 and board.locator(".lo-cell.district").count() == 6
    assert board.locator(".lo-role").count() == 0, "a role on the board before the end"
    assert board.evaluate(OVERLAPS) == [], board.evaluate(OVERLAPS)
    # The lid covers the secret.
    k = decks[0]
    print("a card with nothing to do:", nothing_to_do(board, k))
    keep(k, "phone-start")
    keep(decks[1], "phone-small-start")
    k.locator(".lod-lid").click()
    assert "covered" in k.inner_text(".lod-lid") and k.locator(".lod-lid .lo-role").count() == 0
    k.locator(".lod-lid").click()
    for d in decks:
        T.check(d, f"{d.label} at the start")
    T.rules_sheet(decks[1], "Lights On", 2)  # not latitude and longitude: they apply to a place of one's own only (games-service D-449)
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
    T.to_lobby(board)
    # The next game remembers the portrait Klaus chose.
    T.start_game(board, "lights-on", decks, {"rounds": "1"})
    k.wait_for_selector(".lod-me i")
    wait(lambda: k.locator(".lod-me i").evaluate("(e) => e.style.backgroundPosition") == chosen, 8, "the remembered portrait")
    wait(lambda: chosen in pictures(), 5, "and on the board")
    assert len(set(pictures())) == 4
    T.to_lobby(board)
    clear_seats()


# Only what a tap at its place gets (`tap` in assets/skyview.js): close to a brighter star that one is meant, and which stars stand close
# together on the map depends on the hour.
THINGS = """(kinds) => { const all = document.querySelector('.lo-heaven').skyThings, far = (t, x, y) => Math.hypot(t.x - x, t.y - y) - t.size * 1.5;
  return all.filter((t) => kinds.includes(t.kind) && all.every((o) => o === t || far(o, t.x + 3, t.y - 2) > far(t, t.x + 3, t.y - 2) + 1)).map((t) => ({ name: t.name, x: t.x, y: t.y })); }"""
# The chosen thing's name against the circle round it, and every other name and letter: the gaps in pixels (negative: they overlap).
CLEAR = """() => {
  const box = (e) => e.getBoundingClientRect(), gap = (p, q) => Math.max(p.left - q.right, q.left - p.right, p.top - q.bottom, q.top - p.bottom);
  const name = document.querySelector('.lo-heaven .names .chosen'), circle = document.querySelector('.lo-heaven .spot');
  if (!name) return null;
  return { circle: gap(box(name), box(circle)), letters: Math.min(...[...document.querySelectorAll('.lo-heaven .rim b')].map((b) => gap(box(name), box(b)))), info: gap(box(name), box(document.querySelector('.lo-info'))) };
}"""
AIR = """() => { const air = [...document.querySelectorAll('.lo-air, .lo-heaven .air')].find((a) => a.children.length); if (!air) return null; const it = air.querySelector('.lo-flyer') ?? air.firstElementChild;
  const c = getComputedStyle(air.closest('.lo-heaven') ?? air), m = air.getBoundingClientRect(), g = document.querySelector('.lo-city').getBoundingClientRect(), r = it.getBoundingClientRect();
  return { clipped: c.overflow === 'hidden' && Math.abs(m.left - g.left) < 2 && Math.abs(m.right - g.right) < 2 && Math.abs(m.top - g.top) < 2 && Math.abs(m.bottom - g.bottom) < 2, x: r.x + r.width / 2 - m.x, y: r.y + r.height / 2 - m.y, tilt: /rotate\\((-?[\\d.]+)/.exec(it.getAnimations()[0]?.effect.getKeyframes()[0].transform ?? '')?.[1] }; }"""

# Where what flies begins and ends: is that outside the map?
ENDS = """() => { const e = document.querySelector('.lo-flyer'), m = e.closest('.lo-air, .lo-heaven').getBoundingClientRect(), list = e.getAnimations({ subtree: true }), hits = (r) => r.right > m.left + 1 && r.left < m.right - 1 && r.bottom > m.top + 1 && r.top < m.bottom - 1;
  const one = list[0], was = one.currentTime, box = one.effect.target, out = [];
  for (const t of [0, one.effect.getComputedTiming().endTime]) { one.currentTime = t; const h = new DOMMatrix(getComputedStyle(box).transform), [ox, oy] = getComputedStyle(box).transformOrigin.split(' ').map(parseFloat), k = m.width / 1320;
    const x = m.left + (h.e + ox) * k, y = m.top + (h.f + oy) * k; out.push(!hits({ left: x, right: x, top: y, bottom: y })); }
  one.currentTime = was; return { out }; }"""


# Santa Claus' way as the reader of a board turned by `rot` sees it: x and y from the map's middle, and how far he leans, along his flight.
SLEIGH = """(rot) => { const e = document.querySelector('.lo-santa'), one = e.getAnimations()[0], was = one.currentTime, r = (-rot * Math.PI) / 180, out = [];
  one.pause();
  for (const k of [0, 0.25, 0.5, 0.75, 1]) { one.currentTime = k * one.effect.getComputedTiming().endTime; const m = new DOMMatrix(getComputedStyle(e).transform), a = Math.atan2(m.b, m.a), cx = m.e + e.offsetWidth / 2 - 660, cy = m.f + e.offsetHeight / 2 - 420;
    out.push([Math.round(cx * Math.cos(r) - cy * Math.sin(r)), Math.round(cx * Math.sin(r) + cy * Math.cos(r)), Math.round((((a * 180) / Math.PI - rot + 540) % 360) - 180)]); }
  one.currentTime = was; one.play(); return out; }"""


def saucer(board):
    a = board.evaluate(AIR)
    if a:
        a["size"] = board.evaluate("(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.lo-ufo')).transform); return Math.hypot(m.a, m.b) * document.querySelector('.lo-ufo').offsetWidth; })()")
    return a


def tap_thing(board, t):
    box = board.locator(".lo-heaven").bounding_box()
    board.mouse.click(box["x"] + t["x"] + 3, box["y"] + t["y"] - 2)
    wait(lambda: board.locator(".lo-info:not([hidden])").count() and t["name"] in board.inner_text(".lo-info"), 3, f"the info card of {t['name']}")
    time.sleep(0.9)


def starview(browser, board):
    """The night sky (E-212, E-214): one phone and seven AI players, from Greenwich. Stars behind the dark squares;
    Starview holds the game on the board, the phone and for the AI players; a tapped planet or star tells its name and
    more; its name steps out of the circle; every word turns with the board's facing, smoothly, while an info card is
    open; lines and names off and on; back to the city, and the game goes on. The last moves of eight players scroll."""
    T.a("POST", "/layout", {"seats": 8})
    d = T.phone(browser, "Klaus", 390, 844)
    for _ in range(7):
        T.a("POST", "/ai", {})
    # The game's settings before the start: the rounds, the place for the stars.
    pick_game(board, "lights-on")
    time.sleep(0.6)
    text = board.inner_text(".dialog")
    assert "Place for the stars" in text and "Time zone" in text and "7 (infinity)" in text and "5 (long)" in text, text
    keep(board, "settings-place")
    board.locator(".dialog [data-x=yes]").click()
    d.click("#ready")
    time.sleep(0.4)
    T.a("POST", "/game/start")
    begin(board)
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
    # One entry for every player; one finger scrolls the list, facing any edge.
    for edge in ("south", "west", "north", "east"):
        T.a("POST", "/face", {"edge": edge})
        time.sleep(0.6)
        assert board.locator(".lo-past li").count() == 8 and board.locator(".lo-past li.now").count() == 1
        flat = edge in ("west", "east")
        room = board.evaluate("(() => { const u = document.querySelector('.lo-past ul'); return u.scrollHeight - u.clientHeight; })()")
        if flat:  # one line a move, one under the other as the reader sees them
            assert board.locator(".lo-past li").evaluate_all("(l) => l.every((e, i) => e.offsetHeight < 26 && (!i || e.offsetTop > l[i - 1].offsetTop))")
        if room <= 1 and not flat:  # short names: all of them fit
            assert board.locator(".lo-past li").last.evaluate("(e) => { const r = e.getBoundingClientRect(), u = e.parentElement.getBoundingClientRect(); return r.top >= u.top - 1 && r.bottom <= u.bottom + 1; }")
            keep(board, f"last-moves-{edge}")
            continue
        assert room > 10, f"eight moves need scrolling facing {edge}: {room}"
        b = board.locator(".lo-past ul").bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
        drag(board, (x, y), {"south": (x, y - 90), "north": (x, y + 90), "west": (x + 90, y), "east": (x - 90, y)}[edge])
        moved = board.evaluate("document.querySelector('.lo-past ul').scrollTop")
        assert moved > 5, f"the last moves scroll facing {edge}: {moved}"
        keep(board, f"last-moves-{edge}")
    T.a("POST", "/face", {"edge": "south"})
    # Shooting stars: anywhere on the map, in any direction, cut off at its edge; and one that is none.
    board.evaluate("document.querySelector('.lo-root').dataset.calm = '1'")
    wait(lambda: board.evaluate(AIR) is None, 20, "the sky to be empty")  # what flew before crosses it first: up to 12 s
    spots = []
    for i in range(14):
        board.evaluate("document.querySelector('.lo-root').loFly('meteor')")
        time.sleep(0.2)
        a = board.evaluate(AIR)
        if a:
            assert a["clipped"], a
            spots.append(a)
        if i == 3:
            keep(board, "meteor")
        time.sleep(0.35)
    tilts = {round(float(a["tilt"]) / 45) for a in spots if a["tilt"]}
    print("meteors:", [(round(a["x"]), round(a["y"]), a["tilt"]) for a in spots])
    assert len(tilts) > 2 and any(a["y"] > 420 for a in spots) and any(a["y"] < 420 for a in spots), spots
    time.sleep(1.5)
    for edge in ("east", "north", "west", "south"):
        T.a("POST", "/face", {"edge": edge})
        time.sleep(0.7)
        # A drag inside the box is none; from the box to the bin it is, once at a time.
        a, z = centre(board, ".lo-strip.left .lo-num"), centre(board, ".lo-pile")
        drag(board, a, centre(board, ".lo-past"))
        assert board.locator(".lo-flyer").count() == 0
        if edge == "east":  # the first call by hand, the others below
            drag(board, a, z)
            drag(board, a, z)
        else:
            board.evaluate("document.querySelector('.lo-root').loFly('ufo', true)")
        assert board.locator(".lo-ufo").count() == 1, f"one saucer, facing {edge}"
        start = saucer(board)
        assert start["clipped"] and start["x"] > 0 and start["y"] > 0 and start["size"] < 45, f"it grows out of nothing inside the map: {start}"
        time.sleep(3.0)
        mid = saucer(board)
        assert mid["size"] > 50, mid
        keep(board, f"ufo-{edge}")
        time.sleep(3.0)
        late = saucer(board)
        side = {"south": "x", "north": "x", "east": "y", "west": "y"}[edge]
        half = 660 if side == "x" else 420
        assert late and (start[side] < half) != (late[side] < half), f"from one side to the other, facing {edge}: {start} {late}"
        wait(lambda: board.locator(".lo-ufo").count() == 0, 4, "it is gone")
        # The swipe goes from the status box to anywhere on the box with the bin and the dawn, also from the last moves.
        for begin_at, end_at in ((".lo-strip.left .lo-num", ".lo-strip.right .lo-track"), (".lo-strip.left .lo-past li", ".lo-strip.right .lo-in")):
            drag(board, centre(board, begin_at), centre(board, end_at))
            assert board.locator(".lo-flyer").count() == 1, f"a swipe from {begin_at} to {end_at} calls one, facing {edge}"
            board.evaluate("document.querySelector('.lo-flyer').remove()")
        if edge == "north":  # nothing in the sky over a city that is all lit
            board.evaluate("document.querySelector('.lo-root').classList.add('lo-dayof')")
            drag(board, a, centre(board, ".lo-strip.right .lo-track"))
            board.evaluate("(() => { const r = document.querySelector('.lo-root'); r.loFly('ufo', true); r.loFly('meteor'); })()")
            assert board.locator(".lo-flyer, .lo-star").count() == 0, "nothing flies over a lit city"
            board.evaluate("document.querySelector('.lo-root').classList.remove('lo-dayof')")
        # Santa Claus (E-226): from the reader's left edge to their right, upright.
        rot = int(board.evaluate("document.querySelector('.lo-root').dataset.facing"))
        board.evaluate("document.querySelector('.lo-root').loFly('santa', true)")
        way = board.evaluate(SLEIGH, rot)
        half = 660 if side == "x" else 420
        print(f"Santa Claus, facing {edge} ({rot}):", way)
        assert way[0][0] < -half - 140 and way[-1][0] > half + 140 and all(p[0] < q[0] for p, q in zip(way, way[1:])), f"from left to right, facing {edge}: {way}"
        assert all(abs(p[2]) < 15 and abs(p[1]) < 840 for p in way), f"upright, facing {edge}: {way}"
        time.sleep(5.2)
        assert board.evaluate(AIR)["clipped"]
        keep(board, f"santa-{edge}")
        if edge == "south":  # the board turns under him: he starts again, upright for the new reader
            T.a("POST", "/face", {"edge": "east"})
            wait(lambda: board.evaluate("document.querySelector('.lo-root').dataset.facing") != str(rot), 4, "the board turned")
            time.sleep(0.3)
            assert board.locator(".lo-santa").count() == 1, "one Santa Claus after the turn"
            way = board.evaluate(SLEIGH, int(board.evaluate("document.querySelector('.lo-root').dataset.facing")))
            assert way[0][0] < way[-1][0] and all(abs(p[2]) < 15 for p in way), f"upright after the turn: {way}"
            T.a("POST", "/face", {"edge": "south"})
            time.sleep(0.5)
        board.evaluate("document.querySelector('.lo-flyer').getAnimations().forEach((x) => x.finish())")
        wait(lambda: board.locator(".lo-flyer").count() == 0, 3, "he is gone")
    while board.evaluate("document.querySelector('.lo-root').loNext()") != "comet":  # (on to where the round of calls begins)
        drag(board, centre(board, ".lo-strip.left .lo-num"), centre(board, ".lo-pile"))
        board.evaluate("document.querySelector('.lo-flyer').remove()")
    # Called again they come in turn: the comet, the satellites, Sputnik and in December Santa Claus, each through the whole sky; then the saucer again.
    a, z = centre(board, ".lo-strip.left .lo-num"), centre(board, ".lo-pile")
    for kind in ("comet", "pearls", "sputnik", *(["santa"] if board.evaluate("new Date().getMonth()") == 11 else [])):
        drag(board, a, z)
        assert board.locator(f".lo-flyer.lo-{kind}").count() == 1 == board.locator(".lo-flyer").count(), kind
        ends = board.evaluate(ENDS)
        assert ends["out"] == [True, True], f"{kind} comes in over one edge and leaves over another: {ends}"
        time.sleep(4.5 if kind == "sputnik" else 3.5)
        assert board.evaluate(AIR)["clipped"]
        keep(board, kind)
        board.evaluate("document.querySelector('.lo-flyer').getAnimations({ subtree: true }).forEach((x) => x.finish())")
        wait(lambda: board.locator(".lo-flyer").count() == 0, 3, f"{kind} is gone")
    # Lit squares lie over it, dark ones and what is written on districts do not.
    over = board.evaluate("""() => { const z = (e) => Number(getComputedStyle(e).zIndex) || 0, air = z(document.querySelector('.lo-city .lo-air'));
      return getComputedStyle(document.querySelector('.lo-city')).isolation === 'isolate' && [...document.querySelectorAll('.lo-cell')].every((c) => c.classList.contains('live') === z(c) > air) && [...document.querySelectorAll('.lo-tag')].every((t) => z(t) > air); }""")
    assert over, "it shows only where there is no light, and the cables lie over all squares"
    # A card dragged below the hand: the strip there lights up, and the phone asks right away (E-267). Kept, then dropped again.
    for again in (0, 1):
        x, y = centre(d, ".lod-card" if again else ".lod-slot:last-child .lod-card")
        d.mouse.move(x, y)
        d.mouse.down()
        d.mouse.move(x, y + 20, steps=3)
        assert d.locator(".lod-bin:not([hidden]):not(.over)").count() == 1, "the place to throw a card away shows while one is dragged"
        bx, by = centre(d, ".lod-bin")
        d.mouse.move(bx, by, steps=5)
        assert d.locator(".lod-bin.over").count() == 1, "it lights up under the card"
        if not again:
            keep(d, "phone-throw-drag")
        d.mouse.up()
        assert d.locator(".lod-bin:not([hidden])").count() == 0 and "Throw this card away" in d.inner_text(".lod-hint")
        time.sleep(0.4)  # the card glides back into the hand
        assert d.locator(".sling-drag").count() == 0 and not d.locator(".deck-toast.show").count()
        if not again:
            keep(d, "phone-throw-ask")
            d.locator("[data-do=no]").click()
    # An AI player is on when the sky opens: it has to wait too.
    d.locator("[data-do=toss2]").click()
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count() and d.locator(".lod-watch:not([hidden])").count(), 8, "Starview on the board and the phone")
    time.sleep(3.2)
    assert "current star constellations" in d.inner_text(".lod-watch")
    keep(d, "phone-starview")
    left = board.locator(".lo-strip.left").inner_text()
    time.sleep(3.0)
    assert board.locator(".lo-strip.left").inner_text() == left, "nobody moves during Starview"
    keep(board, "starview-lines")
    # The drag to the bin works here too: between the stars and their names.
    drag(board, centre(board, ".lo-strip.left .lo-num"), centre(board, ".lo-pile"))
    assert board.locator(".lo-heaven .air .lo-ufo").count() == 1, "the saucer again, in Starview"
    time.sleep(3)
    keep(board, "ufo-starview")
    wait(lambda: board.locator(".lo-ufo").count() == 0, 8, "it is gone")
    # Stars tell what they are; where names stand on the map depends on the moment, so what is up now is tapped.
    stars, planets = board.evaluate(THINGS, ["star"]), board.evaluate(THINGS, ["planet", "moon"])
    named = set(board.locator(".lo-heaven .names span").evaluate_all("(l) => l.map((e) => e.dataset.name)"))
    tapped = 0
    for t in [x for x in stars if x["name"] in named][:3]:
        tap_thing(board, t)
        text = board.inner_text(".lo-info")
        assert re.search(r"(giant|dwarf|star|subgiant) in ", text) and ("sky" in text or "town" in text), text
        tapped += 1
        keep(board, f"starview-info-{tapped}")
    assert tapped == 3, stars[:5]
    t = (planets or stars)[0]
    tap_thing(board, t)
    keep(board, "starview-info")
    # The orientation buttons turn every word, the shorter way and not at once; the stars stay.
    angle = "() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.lo-info')).transform); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI); }"
    for u in [t] + [x for x in stars if x["name"] in named][:4] + planets[1:4]:
        if t is not u:
            tap_thing(board, u)
        for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
            T.a("POST", "/face", {"edge": edge})
            if u is t:
                between = set()
                end = time.time() + 1.2
                while time.time() < end:
                    between.add(board.evaluate(angle))
                assert len(between) > 4, f"the info card turns facing {edge}, it does not jump: {between}"
            time.sleep(1.0)
            assert abs(board.evaluate(angle) - deg) % 360 == 0, (edge, board.evaluate(angle))
            assert [x for x in board.evaluate(THINGS, ["planet", "moon", "star"]) if x["name"] == u["name"]][0]["x"] == u["x"], "the stars stay"
            r, m = board.locator(".lo-info").bounding_box(), board.locator(".lo-heaven").bounding_box()
            assert r["x"] >= m["x"] and r["y"] >= m["y"] and r["x"] + r["width"] <= m["x"] + m["width"] and r["y"] + r["height"] <= m["y"] + m["height"], f"the info card stays on the map facing {edge}"
            gap = board.evaluate(CLEAR)
            assert gap is None or (gap["circle"] >= 2 and gap["letters"] >= 0 and gap["info"] >= 0), f"{u['name']} facing {edge}: {gap}"
            assert board.evaluate(OVERLAPS) == [], (edge, board.evaluate(OVERLAPS))
            if u is t or edge == "west" and u is stars[0]:
                keep(board, f"starview-{'star-' if u is not t else ''}{edge}")
    board.locator("[data-sky=lines]").click()
    time.sleep(2.0)
    assert board.locator(".lo-heaven.bare").count() == 1
    keep(board, "starview-stars-only")
    board.locator("[data-sky=lines]").click()
    board.locator("[data-sky=watch]", has_text="City view").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count() == 0 and d.locator(".lod-watch[hidden]").count(), 8, "back to the city")
    wait(lambda: board.locator(".lo-strip.left").inner_text() != left, 15, "the AI players play on")
    # The game's items in the settings window.
    board.locator("#settings-button, #gear, button[title*=ettings]").first.click()
    row = board.get_by_text("Stars on the dark squares").first
    row.scroll_into_view_if_needed()
    time.sleep(0.6)
    keep(board, "settings-in-game")
    board.keyboard.press("Escape")
    T.to_lobby(board)
    clear_seats()


def play_round(board, d, done):
    """Play on, quickly (as with reduced motion), until the round's results stand on the board."""
    board.emulate_media(reduced_motion="reduce")
    end = time.time() + 400
    while time.time() < end and not done():
        if my_turn(d) and not d.locator(".lod-end:not([hidden])").count():
            play_on_phone(d)
        time.sleep(0.05)
        if board.locator(".lo-strip.left .lo-num").nth(1).inner_text() in ("1", "2"):  # the last cards at their usual pace
            board.emulate_media(reduced_motion="no-preference")
    board.emulate_media(reduced_motion="no-preference")
    assert done(), "the round came to its end"
    time.sleep(1.0)


INSIDE = """(sel) => { const r = document.querySelector(sel).getBoundingClientRect(), m = document.querySelector('.lo-city').getBoundingClientRect(), e = document.querySelector(sel);
  return r.left >= m.left - 1 && r.right <= m.right + 1 && r.top >= m.top - 1 && r.bottom <= m.bottom + 1 && e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1; }"""


def four_ways(board, sel, name):
    for edge in ("west", "north", "east", "south"):
        T.a("POST", "/face", {"edge": edge})
        time.sleep(0.7)
        assert board.evaluate(INSIDE, sel), f"{sel} stays on the map, facing {edge}"
        assert board.evaluate(OVERLAPS) == [], (edge, board.evaluate(OVERLAPS))
        if edge in ("west", "south"):
            keep(board, f"{name}-{edge}")


def rounds(browser, board, n):
    """Two rounds with one phone and AI players: the results, the countdown, Starview meanwhile, Stop, the next round; then
    the last round's results, the winner, both again from the buttons, and Starview after the game."""
    T.a("POST", "/layout", {"seats": n})
    d = T.phone(browser, "Klaus", 390, 844)
    for _ in range(n - 1):
        T.a("POST", "/ai", {})
    T.start_game(board, "lights-on", [d], {"rounds": "2"})
    begin(board)
    first = board.evaluate("document.querySelector('.kit-plate.active').dataset.seat")
    result = lambda: board.locator(".lo-result:not([hidden])").count() == 1
    play_round(board, d, result)
    assert board.locator(".lo-result li").count() == n and set(board.locator(".lo-who em").all_inner_texts()) <= {"Crew", "Stargazer"}
    said = board.inner_text(".lo-result")
    assert re.search(r"The faulty district was the (Harbour|Old Town|Museum|Station)\.", said), said
    secs = lambda: int(board.locator(".lo-count b").inner_text())
    was = secs()
    assert 25 < was <= 45, was
    wait(lambda: secs() < was, 3, "the countdown runs")
    keep(board, f"countdown-{n}")
    d.wait_for_selector(".lod-end:not([hidden])")
    assert re.search(r"begins in \d+ s", d.inner_text(".lod-next")), d.inner_text(".lod-next")
    assert abs(int(re.search(r"\d+", d.inner_text(".lod-next"))[0]) - secs()) <= 1, "the same countdown on the phone"
    T.check(d, "the end of a round")
    keep(d, f"phone-countdown-{n}")
    # Starview meanwhile: the results go, the countdown stands still, stars can be tapped where the window stood.
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count(), 5, "Starview after a round")
    time.sleep(3.2)
    assert board.evaluate("getComputedStyle(document.querySelector('.lo-result')).visibility") == "hidden"
    near = sorted(board.evaluate(THINGS, ["star", "planet", "moon"]), key=lambda t: abs(t["x"] - 660) + abs(t["y"] - 420))[0]
    tap_thing(board, near)
    keep(board, f"starview-after-round-{n}")
    left = int(re.search(r"\d+", d.locator(".lod-next").text_content())[0])
    time.sleep(2.0)
    assert int(re.search(r"\d+", d.locator(".lod-next").text_content())[0]) == left, "the countdown stands still"
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.locator(".lo-root.lo-watch").count() == 0 and board.evaluate("getComputedStyle(document.querySelector('.lo-result')).visibility") == "visible", 5, "the results again")
    assert left - 3 <= secs() <= left, (left, secs())
    # Stop: nobody but the button goes on.
    board.locator(".lo-result [data-stop]").click()
    wait(lambda: "Stopped" in board.inner_text(".lo-result") and "The table starts" in d.inner_text(".lod-next"), 5, "stopped")
    assert board.locator(".lo-count").count() == 0
    four_ways(board, ".lo-result", f"stopped-{n}")
    board.locator(".lo-result [data-next]").click()
    wait(lambda: board.locator(".lo-result[hidden]").count() and "2 of 2" in board.inner_text(".lo-strip.left"), 10, "round 2")
    board.wait_for_selector(".kit-plate.active")
    assert board.evaluate("document.querySelector('.kit-plate.active').dataset.seat") != first, "another player begins"
    assert board.locator(".lo-role").count() == 0, "no role to be seen"
    assert "Round 2/2" in d.inner_text(".lod-facts")
    T.check(d, "the header with the round")
    play_round(board, d, result)
    # The last round's results first; the winner follows by itself, or not when stopped.
    assert "Round 2 of 2" in board.inner_text(".lo-result") and "winner" in board.inner_text(".lo-say")
    assert board.locator(".lo-badge").count() == 0, "the winner is not told before the announcement"
    keep(board, f"last-results-{n}")
    board.locator(".lo-result [data-stop]").click()
    assert "Stopped" in board.inner_text(".lo-result")
    board.locator(".lo-result [data-win]").click()
    board.wait_for_selector(".lo-win:not([hidden])")
    time.sleep(1.6)
    keep(board, f"winner-{n}")
    assert board.locator(".lo-win ol li").count() == n and re.search(r"wins!|share the win!|Nobody", board.inner_text(".lo-win"))
    four_ways(board, ".lo-win", f"winner-{n}")
    board.locator(".lo-win").click()
    wait(lambda: board.locator(".lo-window:not([hidden])").count() == 0, 5, "a tap closes it")
    board.locator("#stats-button:visible").wait_for(timeout=20000)
    assert board.evaluate(OVERLAPS) == [], board.evaluate(OVERLAPS)
    keep(board, f"after-{n}-buttons")
    for what, sel in (("win", ".lo-win"), ("result", ".lo-result")):
        board.locator(f"[data-show={what}]").click()
        board.wait_for_selector(f"{sel}:not([hidden])")
        time.sleep(0.8)
    # Starview after the game is this board's own: the same as before, and back to the results.
    board.locator("[data-sky=watch]").click()
    time.sleep(3.2)
    tap_thing(board, near)
    keep(board, f"starview-after-game-{n}")
    assert board.evaluate(OVERLAPS) == [], board.evaluate(OVERLAPS)
    board.locator("[data-sky=watch]").click()
    wait(lambda: board.evaluate("getComputedStyle(document.querySelector('.lo-result')).visibility") == "visible", 6, "the results again")
    time.sleep(3.0)
    # The platform's own last window: how often each role came (E-214), without a wrapped cell.
    board.locator("#stats-button").click()
    time.sleep(0.8)
    keep(board, f"awards-{n}")
    board.locator(".overlay.statistics [data-x=done], .overlay.statistics button:has-text('Done')").first.click()
    board.wait_for_selector(".summary-table")
    head = [x.strip().lower() for x in board.locator(".summary-table th").all_inner_texts()]
    assert head == ["player", "points", "crew", "stargazer", "favourites"], head
    rows = board.locator(".summary-table tr").evaluate_all("(l) => l.filter((r) => r.querySelector('td')).map((r) => [...r.children].map((c) => [c.textContent.trim(), c.offsetHeight]))")
    assert len(rows) == n and all(int(r[2][0]) + int(r[3][0]) == 2 for r in rows), rows
    assert max(c[1] for r in rows for c in r) < 60, f"no cell wraps: {rows}"
    keep(board, f"finished-{n}")
    time.sleep(0.5)
    keep(d, f"phone-finished-{n}")
    room = d.locator(".summary-scroll").evaluate("(e) => e.scrollWidth - e.clientWidth")
    assert room <= 1, f"the table fits the phone at 390 px: {room} px too wide"
    T.check(d, "the end of the game")
    T.to_lobby(board)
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
                try:
                    starview(browser, board)
                except Exception:
                    T.shot(board, "failed")
                    raise
            if os.environ.get("ONLY") in (None, "rounds"):
                rounds(browser, board, int(os.environ.get("N", "8")))
            if os.environ.get("ONLY") in ("phones", "sky", "rounds"):
                assert errors == [], "\n".join(errors)
                return

            ai_game(board, 3, 7, "board-3", ("south", "east"))
            T.to_lobby(board)
            clear_seats()
            ai_game(board, 8, 14, "board-8", ("south", "east", "north", "west"))
            T.to_lobby(board)
            clear_seats()

            # Reduced motion: a whole game of AI players, to its end.
            quiet = browser.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce", timezone_id="Europe/London").new_page()
            board.close()
            watch(quiet, "board, reduced motion")
            quiet.goto(BASE + "/board/")
            quiet.wait_for_selector("button.tile")
            ai_game(quiet, 4, 99, "board-4", ("south",))
            quiet.locator("#stats-button").wait_for(timeout=30000)
            assert "Awards & Results" in quiet.inner_text("#stats-button")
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
