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
  - after Klaus's first game (E-126): a double tap on a big map (a star's, the Build screen's) shows the detail around
    that spot with every star named, a tap there brings the whole map back, and a tap on a star in the Build map still
    picks it; a tap on a passenger shows its trip with START and END told apart, and "Point at start and end" shows
    both on the board in the player's colour; a passenger with several routes steps through them in the trip's map
    (its sides and a swipe, "Route k of n", wrapping round) and Fly this route keeps the one shown;
  - after his second game (E-127): one finger drags the detail about (the viewBox moves, the detail stays: a drag is no
    tap) and the page under a window never scrolls; a passenger's face opens its card (portrait, who it is, its wish
    explained, the star kinds); the Recruit screen shows the Spaceport's passengers with a mini-map each and a Take
    button, and their trip on the phone's map; the lanes picked to claim pulse in the player's colour; the Build list's
    gaps are even; pointing at a trip with a route shows the route on the board (else the dotted line); a tap on a
    Spaceport passenger on the board shows its start and end for 2 s;
  - after his third game (E-128): the board chooses who goes first (a plate's tap picks, again Random, Start begins;
    the phones wait), the first company's marker on its plate; a tap on the phone's banner lights the company's
    network on the board (its home before any lane) and on the phone, a tap on a plate does the same on the board;
    a passenger's window steps through its list (a swipe below the map, the arrows, wrapping round), also the
    Spaceport's; Recruit locks in only with a pick; booked out, the Recruit tile is Pass: +1¢, and no screen speaks of
    the phone or a hand; the last round's card on the phone and the board's round log (in every facing);
  - after his fourth game (E-133): the whole passenger card is pushed off the phone (a finger scrolls a tall card;
    its arrows still work) and shows in full on the board, clear of the panels; a second card puffs the first away;
    the badge on the flinger's passenger takes it back; at eight players a random first pick runs the light show
    (screenshot mid-show) and the phone waits for it;
  - Lock in, then Change my order before the reveal: the board's badge goes back to Choosing…, and locking in again
    works; when everyone is in, the round is revealed and carried out;
  - the board turns to all four edges (the map stays, star names turn to the reader);
  - the game ends: a Winner badge on the board and the summary naming the winner.

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/ and test games shown (the
game is hidden from lobbies until Klaus approves it: `test: true`).
  python3 scripts/e2e/nebula_express.py out/        (NEBULA_SHOTS=dir also copies the main screenshots there)
"""
import json, os, shutil, subprocess, sys, time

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


def zoom_check(d, sel, name, at=None):
    """A double tap on a big map (on the star `at`, else near its top left) shows the detail (a smaller viewBox, every
    star named); a tap brings it back (E-126)."""
    svg = d.locator(sel)
    full = [float(x) for x in svg.get_attribute("viewBox").split()]
    named = d.locator(sel + " .nm-n").count()
    pos = {"x": 120, "y": 90}
    if at:
        b, s = d.locator(at).first.bounding_box(), svg.bounding_box()
        pos = {"x": b["x"] + b["width"] / 2 - s["x"], "y": b["y"] + b["height"] / 2 - s["y"]}
    svg.dblclick(position=pos)
    d.wait_for_selector(sel + "[data-detail]")
    time.sleep(0.6)  # the glide
    box = [float(x) for x in d.locator(sel).get_attribute("viewBox").split()]
    assert box[2] < full[2] / 2 and box[3] < full[3] / 2, f"{name}: the detail is no closer ({box} of {full})"
    assert d.locator(sel + " .nm-n").count() > named, f"{name}: the detail names every star"
    keep(d, f"phone-zoom-{name}")
    time.sleep(0.4)  # not a double tap with the last one
    # A single tap in the detail only selects (E-129): the detail stays; a double tap zooms back out.
    d.locator(sel).click(position={"x": 60, "y": 60})
    time.sleep(0.5)
    assert d.locator(sel + "[data-detail]").count() == 1, f"{name}: a single tap zoomed out"
    d.locator(sel).dblclick(position={"x": 60, "y": 60})
    d.wait_for_selector(sel + ":not([data-detail])")
    time.sleep(0.6)
    back = [float(x) for x in d.locator(sel).get_attribute("viewBox").split()]
    assert all(abs(a - b) < 0.5 for a, b in zip(back, full)), f"{name}: the whole map is not back ({back})"
    time.sleep(0.4)


def drag_check(d, sel, name):
    """In the detail one finger drags the map about (E-127): the viewBox moves, the detail stays (a drag is no tap), and
    the page under the window does not scroll."""
    svg = d.locator(sel)
    svg.dblclick(position={"x": 150, "y": 110})
    d.wait_for_selector(sel + "[data-detail]")
    time.sleep(0.6)
    before = d.locator(sel).get_attribute("viewBox")
    scroll = d.evaluate("() => [document.scrollingElement.scrollTop, ...[...document.querySelectorAll('*')].filter(e => e.scrollTop).map(e => e.scrollTop)]")
    b = d.locator(sel).bounding_box()
    d.mouse.move(b["x"] + b["width"] * 0.6, b["y"] + b["height"] * 0.6)
    d.mouse.down()
    d.mouse.move(b["x"] + b["width"] * 0.3, b["y"] + b["height"] * 0.35, steps=8)
    d.mouse.up()
    time.sleep(0.5)
    after = d.locator(sel).get_attribute("viewBox")
    assert after != before, f"{name}: the drag did not move the detail"
    assert d.locator(sel + "[data-detail]").count() == 1, f"{name}: the drag counted as a tap"
    now = d.evaluate("() => [document.scrollingElement.scrollTop, ...[...document.querySelectorAll('*')].filter(e => e.scrollTop).map(e => e.scrollTop)]")
    if ".ned-sheet" in sel:
        assert now == scroll, f"{name}: the page scrolled under the window ({scroll} → {now})"
    keep(d, f"phone-drag-{name}")
    time.sleep(0.4)
    d.locator(sel).dblclick(position={"x": 60, "y": 60})
    d.wait_for_selector(sel + ":not([data-detail])")
    time.sleep(0.6)


def info_check(d, face):
    """A passenger's face opens its card (E-127): portrait, who it is, its wish explained, the star kinds."""
    face.click()
    d.wait_for_selector(".ned-info:not([hidden]) .ned-infocard")
    assert d.locator(".ned-info .ned-portrait img").count() == 1, "the portrait"
    assert d.locator(".ned-info .ned-looks").inner_text().strip(), "who it is"
    assert len(d.locator(".ned-info .ned-wishtext").inner_text()) > 30, "the wish explained"
    assert d.locator(".ned-info .ned-kinds svg").count() == 4, "the four star kinds"
    keep(d, "phone-info")
    assert "Just for fun" not in d.locator(".ned-info").inner_text()
    d.locator(".ned-info [data-infoclose]").click()
    d.wait_for_selector(".ned-info", state="hidden")


def board_taps(board, k, j):
    """E-129 on the board: the Spaceport's footer, the rings' legend, event cards, a plate's details (double tap), and a
    passenger flung from Klaus's phone (glides in, turns when dragged, pops on a tap)."""
    foot = board.locator(".ne-deck").inner_text()
    assert "Deck" not in foot and "passengers" in foot and "free lanes" in foot and len(board.locator(".ne-deck span").all()) == 3, foot
    # Coverage (Klaus, E-160): the share of stars a claimed lane touches, a whole per cent (0 % before any lane).
    import re as _re
    assert _re.search(r"Coverage \d{1,3}%$", foot.strip().splitlines()[-1].strip()), foot
    assert board.locator(".ne-legend").count() == 0, "no rings' legend in the status box (E-147); the rings stay on the map"
    # The standings (Klaus, E-161): a tap on the Spaceport's title shows the leading companies (at most four) with their
    # Smiles and the Smiles they would have at the end; another tap brings the passengers back.
    board.locator(".ne-porttitle").click()
    board.wait_for_selector(".ne-standings li")
    rows = board.locator(".ne-standings li")
    assert rows.count() == board.locator(".kit-plates > .kit-plate").count() and board.locator(".ne-right .ne-card").count() == 0, rows.count()
    assert board.locator(".ne-porttitle").inner_text().strip() == "Standings"
    # Equal Smiles share a rank, the next skips the shared places (E-168): rank = 1 + how many have more Smiles.
    shown = board.evaluate("() => [...document.querySelectorAll('.ne-standings li')].map((li) => [Number(li.dataset.rank), Number(li.querySelector('.ne-now').textContent.trim())])")
    assert all(r == 1 + sum(1 for _, o in shown if o > m) for r, m in shown), shown
    assert all("at the end" in t and "from ¢" in t for t in rows.all_inner_texts()), rows.all_inner_texts()
    keep(board, "standings")
    board.locator(".ne-porttitle").click()
    board.wait_for_selector(".ne-right .ne-card")
    assert board.locator(".ne-standings").count() == 0 and board.locator(".ne-porttitle").inner_text().strip() == "Spaceport"
    for which in ("now", "next"):
        card = board.locator(f".ne-left [data-ev='{which}']")
        title = card.locator("b").inner_text()
        card.click()
        if any(w in title for w in ("Comet", "Festival", "Nebula", "Wormhole")):
            board.wait_for_selector(".ne-evtap", timeout=2000)
            keep(board, "board-event-tap")
            wait(lambda: board.locator(".ne-evtap").count() == 0, 5, "the event's stars fading")
    # E-148, E-195: a tap on a star lights its cluster for about 1.5 s (its outline and its stars ringed).
    board.locator(".ne-star[data-star]").nth(5).click()
    board.wait_for_selector(".ne-clustertap path.edge", state="attached", timeout=2000)
    time.sleep(0.4)
    keep(board, "r10-cluster-tap")
    wait(lambda: board.locator(".ne-clustertap").count() == 0, 4, "the cluster's light fading")
    # A double tap on Jo's plate: the company's details in the middle; a tap closes them.
    plate = board.locator(".ne-root .kit-plates > .kit-plate", has_text="Jo").first
    plate.dblclick()
    board.wait_for_selector(".ne-details", timeout=3000)
    time.sleep(1.1)
    text = board.locator(".ne-details").text_content()
    assert "Jo" in text and "Smiles" in text and "Home" in text and "Modules" in text, text
    keep(board, "board-details")
    # E-135: a double tap on another plate while it is open: Jo's shrinks away, Klaus's grows.
    board.locator(".ne-root .kit-plates > .kit-plate", has_text="Klaus").first.dblclick()
    # Read at once (the closing window and the opening one may both be there for a moment).
    wait(lambda: board.evaluate("() => { const d = document.querySelectorAll('.ne-details'); return d.length === 1 && d[0].textContent.includes('Klaus'); }"), 5, "Klaus's details after Jo's")
    time.sleep(1.0)
    # It turns with the board's facing while open.
    a("POST", "/face", {"edge": "east"})
    wait(lambda: "rotate(-90" in (board.locator(".ne-details").get_attribute("style") or ""), 5, "the details turned east")
    time.sleep(0.6)
    keep(board, "r5-details-east")
    a("POST", "/face", {"edge": "south"})
    wait(lambda: "rotate(0" in (board.locator(".ne-details").get_attribute("style") or ""), 5, "the details back south")
    board.locator(".ne-details").click()
    wait(lambda: board.locator(".ne-details").count() == 0, 5, "the details closing")
    fling_check(board, k, j)


def touch(d, points, gap=0.016):
    """A finger on a phone (Chromium's touch input: the browser scrolls as on a phone, touch-action and all)."""
    cdp = d.context.new_cdp_session(d)
    (x, y), rest = points[0], points[1:]
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for x, y in rest:
        time.sleep(gap)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    cdp.detach()


def push_up(d, x, y, steps=8, sideways=4):
    """Push a card up and off the top of the phone, quickly."""
    touch(d, [(x + i * sideways, y - i * (y + 150) / steps) for i in range(steps + 1)])


def push_picture(d, sideways=4):
    """Push an open passenger card up by its picture (E-144: the picture is the handle). The finger goes down where it
    can: on the picture's middle as far as it shows inside the card's window, which is checked to be the picture (a
    card scrolled far down hides it above the screen, and a push there touches nothing)."""
    at = d.evaluate("""() => {
        const o = document.querySelector('.ned-info'), p = o.querySelector('.ned-portrait');
        const a = o.getBoundingClientRect(), b = p.getBoundingClientRect();
        const top = Math.max(a.top, b.top), bottom = Math.min(a.bottom, b.bottom);
        if (bottom - top < 40) return null;
        const x = b.left + b.width / 2, y = (top + bottom) / 2;
        return p.contains(document.elementFromPoint(x, y)) ? [x, y] : null;
    }""")
    assert at, "the passenger's picture shows on the phone, to push it by"
    push_up(d, at[0], at[1], sideways=sideways)


def visible_toast(d):
    """The phone's message while it shows (the platform's toast keeps its last words once hidden: no reading those)."""
    return d.locator(".deck-toast.on").all_text_contents()


def no_card_half_out(board):
    """E-144: once a fling is over, no card is left showing at a seat's edge (the sling's slots are all hidden)."""
    wait(lambda: board.evaluate("() => [...document.querySelectorAll('.sling-item')].every((e) => getComputedStyle(e).visibility === 'hidden')"), 4, "no card left half out at a seat's edge")


def fling_from(board, k, opener, name):
    """Open a passenger's card from a list of the phone (`opener` clicks its face) and fling it by its picture."""
    opener()
    k.wait_for_selector(".ned-info:not([hidden]) .ned-infocard")
    species = k.locator(".ned-info .ned-title").inner_text()
    push_picture(k, sideways=6)
    wait(lambda: species in (board.locator(".ne-shownwrap").text_content() if board.locator(".ne-shownwrap").count() == 1 else ""), 6, f"{species} on the board, flung from {name}")
    no_card_half_out(board)
    k.wait_for_selector(".ned-info", state="hidden")
    time.sleep(3.2)  # the 3 s between a player's gestures


def info_end(d):
    """Scroll a passenger's card to its end, as a finger would before pushing it."""
    d.evaluate("() => { const o = document.querySelector('.ned-info'); o.scrollTop = o.scrollHeight; o.dispatchEvent(new Event('scroll')); }")
    time.sleep(0.2)


def fling_check(board, k, j):
    """E-133, E-144: a passenger's card is pushed off the phone by its picture and shows in full on the board (the
    passenger, not the trip); a tap on the card's buttons still works and the card still scrolls; a second card puffs
    the first away; the passenger's portrait on the flinger's phone says it is on the board, and a tap there takes it
    back; flung from every list the phone opens a card from, no card is left half out at a seat's edge."""
    # Jo's small phone: the card is taller than the screen. A finger moving up scrolls it; nothing is flung.
    j.locator(".ned-main .ned-pass .ned-face").first.click()
    j.wait_for_selector(".ned-info:not([hidden]) .ned-infocard")
    o = j.locator(".ned-info")
    assert o.evaluate("e => e.scrollHeight > e.clientHeight + 20"), "Jo's card is taller than the phone"
    bb = j.locator(".ned-info .ned-looks").bounding_box()
    x, y = bb["x"] + bb["width"] / 2, bb["y"] + 20
    touch(j, [(x, y - i * 30) for i in range(8)], gap=0.03)
    time.sleep(0.5)
    assert o.evaluate("e => e.scrollTop") > 40, "the card scrolled"
    assert j.locator(".ned-info:not([hidden])").count() == 1 and board.locator(".ne-shownwrap").count() == 0, "a scroll is no fling"
    # A tap on the card's arrows still steps to the next passenger.
    name = j.locator(".ned-info .ned-title").inner_text()
    j.locator(".ned-info .ned-pstep[data-pstep='1']").click()
    wait(lambda: j.locator(".ned-info .ned-title").inner_text() != name, 3, "the next passenger")
    # E-144: the picture is the handle (the whole card stuck on some phones): at the card's end a push on its text
    # scrolls or does nothing, a push on its picture flings it.
    info_end(j)
    bb = j.locator(".ned-info .ned-kinds").bounding_box()
    push_up(j, bb["x"] + bb["width"] / 2, bb["y"] + 10)
    time.sleep(0.8)
    assert board.locator(".ne-shownwrap").count() == 0 and j.locator(".ned-info:not([hidden])").count() == 1, "a push on the text is no fling"
    j.locator(".ned-info").evaluate("e => e.scrollTop = 0")
    time.sleep(0.2)
    push_picture(j)
    board.wait_for_selector(".ne-shownwrap", timeout=6000)
    j.wait_for_selector(".ned-info", state="hidden")
    time.sleep(0.6)
    card = board.locator(".ne-shownwrap")
    # E-144: the passenger (portrait, name, fare, wish in full, who they are), not the trip.
    assert card.locator(".ne-shownpic img").count() == 1 and card.locator(".ne-shownfare").count() == 1 and card.locator(".ne-shownlooks").inner_text().strip()
    assert card.locator(".ne-shownwish span").inner_text().strip() and card.locator("svg").count() == 0, "the whole card, no trip map"
    cb = card.bounding_box()
    assert cb["width"] >= 300 and cb["height"] >= 300, f"a big card: {cb}"
    for sel in (".ne-left", ".ne-right"):
        pb = board.locator(sel).bounding_box()
        assert cb["x"] >= pb["x"] + pb["width"] or cb["x"] + cb["width"] <= pb["x"], f"the card clear of {sel}"
    keep(board, "fling-board")
    # Klaus flings his: Jo's puffs away (smoke and sparkles), Klaus's lands; one card on the board.
    k.locator(".ned-main .ned-pass .ned-face").first.click()
    k.wait_for_selector(".ned-info:not([hidden]) .ned-infocard")
    push_picture(k)
    board.wait_for_selector(".ne-puff", state="attached", timeout=6000)
    time.sleep(0.15)
    keep(board, "fling-puff")
    wait(lambda: board.locator(".ne-shownwrap:not(.popping)").count() == 1 and board.locator(".ne-shownwrap").count() == 1, 6, "Klaus's card alone on the board")
    assert board.locator(".ne-shownwrap").get_attribute("data-seat") != None
    # Klaus's phone: the passenger's face says it is on the board; a tap takes it back (after the 3 s between taps).
    k.wait_for_selector(".ned-main .ned-face.ned-onboard")
    assert k.locator(".ned-main .ned-face.ned-onboard").count() == 1
    k.locator(".ned-main .ned-face.ned-onboard").scroll_into_view_if_needed()
    keep(k, "fling-badge")
    time.sleep(3.1)
    k.locator(".ned-main .ned-face.ned-onboard").click()
    board.wait_for_selector(".ne-puff", state="attached", timeout=4000)
    wait(lambda: board.locator(".ne-shownwrap").count() == 0, 4, "the card taken back")
    wait(lambda: k.locator(".ned-onboard").count() == 0, 4, "the badge gone")
    assert k.locator(".ned-info:not([hidden])").count() == 0, "taking back opens no card"
    # Without a card on the board the face opens the card again; push it from its picture, then drag and tap it on the board.
    time.sleep(4)  # showing again only 3 s after taking back (the rules' clock: a margin for a slow machine)
    k.locator(".ned-main .ned-pass .ned-face").first.click()
    k.wait_for_selector(".ned-info:not([hidden]) .ned-infocard")
    keep(k, "fling-phone")
    # Scrolled a little, the picture still showing: the push takes it from where it shows (push_picture checks it is
    # under the finger). Scrolled to the card's end, a passenger with a long text hides the picture above the screen.
    k.locator(".ned-info").evaluate("e => { e.scrollTop = 60; e.dispatchEvent(new Event('scroll')); }")
    time.sleep(0.2)
    push_picture(k, sideways=10)
    try:
        board.wait_for_selector(".ne-shownwrap", timeout=6000)
    except Exception:
        raise AssertionError(f"the card pushed from its picture did not land; the phone says: {visible_toast(k)}")
    time.sleep(0.6)
    card = board.locator(".ne-shownwrap")
    before = card.get_attribute("style")
    cb = card.bounding_box()
    board.mouse.move(cb["x"] + cb["width"] / 2, cb["y"] + cb["height"] / 2)
    board.mouse.down()
    board.mouse.move(cb["x"] + cb["width"] / 2 - 200, cb["y"] + cb["height"] / 2 - 40, steps=8)
    board.mouse.up()
    assert card.get_attribute("style") != before, "the drag moved and turned the card"
    keep(board, "board-fling-dragged")
    card.click()
    wait(lambda: board.locator(".ne-shownwrap").count() == 0, 3, "the card popping")
    if k.locator(".ned-info:not([hidden])").count():
        k.locator(".ned-info [data-infoclose]").click()
    # E-144: flung from every list that opens a passenger's card: the Spaceport's on Recruit, the send-back list, Fly.
    time.sleep(3.2)
    k.locator(".ned-tile.t-recruit").click()
    fling_from(board, k, lambda: k.locator(".ned-ports .ned-portcard .ned-face").first.click(), "the Recruit list")
    keep(board, "r8-fling-recruit")
    fling_from(board, k, lambda: k.locator(".ned-backs .ned-backcard .ned-face").first.click(), "the send-back list")
    k.locator(".ned-back").click()
    if k.locator(".ned-tile.t-fly").is_enabled():
        k.locator(".ned-tile.t-fly").click()
        fling_from(board, k, lambda: k.locator(".ned-main .ned-pass .ned-face").first.click(), "the Fly list")
        k.locator(".ned-back").click()
    else:
        print("fling from the Fly list: nobody ready to fly in round 1")
    board.locator(".ne-shownwrap").click()
    wait(lambda: board.locator(".ne-shownwrap").count() == 0, 3, "the card popping")


def carousel_check(d):
    """A passenger with several routes: the trip's map steps through them (its sides, a swipe), wrapping round, and
    Fly this route keeps the one shown (E-126). False while no passenger has two routes."""
    if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
        return False
    many = d.locator(".ned-main .ned-pass:not([data-routes='0']):not([data-routes='1'])")
    if not many.count():
        return False
    card = many.first
    cid, n = card.get_attribute("data-card"), int(card.get_attribute("data-routes"))
    card.locator(".ned-trait").click()
    d.wait_for_selector(".ned-sheet:not([hidden]) .ned-carousel.many")
    of = lambda: d.locator(".ned-routeof").inner_text()
    assert of() == f"Route 1 of {n}", of()
    d.locator(".ned-rstep.next").click()
    assert of() == f"Route 2 of {n}", of()
    d.locator(".ned-rstep.prev").click()
    d.locator(".ned-rstep.prev").click()
    assert of() == f"Route {n} of {n}", f"wrapping round: {of()}"
    box = d.locator(".ned-carousel svg").bounding_box()
    y = box["y"] + box["height"] / 2
    d.mouse.move(box["x"] + box["width"] * 0.75, y)
    d.mouse.down()
    d.mouse.move(box["x"] + box["width"] * 0.25, y, steps=6)
    d.mouse.up()
    assert of() == f"Route 1 of {n}", f"a swipe to the left: {of()}"
    assert not d.locator(".ned-carousel svg[data-detail]").count(), "a swipe is no tap"
    d.locator(".ned-rstep.next").click()
    keep(d, "phone-carousel")
    # Pointing at the trip shows the route shown on the phone, lane by lane (E-127).
    lanes = d.locator(".ned-sheet .ned-point").get_attribute("data-lanes")
    assert lanes, "the point button carries the route"
    time.sleep(3.1)
    d.locator(".ned-sheet .ned-point").click()
    BOARD[0].wait_for_selector(".ne-point.route .ne-triproute", timeout=5000)
    assert len(BOARD[0].locator(".ne-point.route .ne-triproute").get_attribute("points").split()) == len(lanes.split(",")) + 1, "the route's stars"
    keep(BOARD[0], "board-trip-route")
    d.locator(".ned-tripfly").click()
    assert "Flying" in d.locator(".ned-tripfly").inner_text()
    d.locator(".ned-close").click()
    picked = d.locator(f".ned-main .ned-pass.picked[data-card='{cid}']")
    assert picked.count() == 1, "Fly this route picks the passenger"
    assert f"(2/{n})" in picked.locator(".ned-other").inner_text(), "the route shown is the one kept"
    if d.locator(".ned-lock").is_enabled():
        d.locator(".ned-lock").click()
    else:
        d.locator(".ned-back").click()
    return True


def warp_harness(browser):
    """E-148, the Warp drive on the Fly list, on a phone given a made-up view (scripts/e2e/nebula_warp_view.ts: Klaus
    with the drive and two passengers whose route jumps a lane, the second with another route without a jump): the
    drive's picture on "Fly this one" and "✓ Flying", on one line; a second warp passenger refused with "Warp drive in
    use" for about 2 s; "Other route" to the route without a jump drops the picture and lets the second fly."""
    data = subprocess.run(["node", os.path.join(ROOT, "scripts", "e2e", "nebula_warp_view.ts")], capture_output=True, text=True, check=True, cwd=ROOT).stdout
    d = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page()
    d.on("pageerror", lambda e: errors.append(f"warp phone: {e}"))
    d.goto(BASE + "/deck/terms.html")
    d.evaluate("""async (data) => {
        document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="/shared/theme.css">');
        document.body.innerHTML = '<main id="app" style="height:100vh"></main>';
        const { mount } = await import("/games/nebula-express/deck.js");
        window.__toasts = [];
        const ctx = { send: () => {}, toast: (t) => window.__toasts.push(t), vibrate: () => {}, gesture: () => {} };
        mount(document.getElementById("app"), ctx).update(data.view, [], data.info);
    }""", json.loads(data))
    d.wait_for_selector(".ned-tile.t-fly")
    d.locator(".ned-tile.t-fly").click()
    wait(lambda: d.locator(".ned-pickbtn:has(.ned-warp)").count() == 2, 5, "two passengers' buttons with the Warp drive")
    # The passenger with two routes (a jump, and one without) and the one with a jump only.
    v = json.loads(data)["view"]
    ids = [h["id"] for h in v["hand"] if any(r["warp"] for r in h["routes"])]
    one_id = next(i for i in ids if len(next(h for h in v["hand"] if h["id"] == i)["routes"]) == 1)
    two_id = next(i for i in ids if i != one_id)
    one, two = d.locator(f".ned-pass[data-card='{one_id}']"), d.locator(f".ned-pass[data-card='{two_id}']")
    line = two.locator(".ned-pickbtn").evaluate("""e => { const i = e.querySelector('.ned-warp').getBoundingClientRect();
        const r = document.createRange(); r.selectNodeContents(e); const t = [...r.getClientRects()].filter((x) => x.width > 0);
        const top = Math.min(...t.map((x) => x.top)), bottom = Math.max(...t.map((x) => x.bottom));
        return { iconMid: (i.top + i.bottom) / 2, top, bottom, lineH: parseFloat(getComputedStyle(e).fontSize) * 2.2, over: e.scrollWidth - e.clientWidth }; }""")
    assert line["top"] <= line["iconMid"] <= line["bottom"] and line["bottom"] - line["top"] <= line["lineH"] and line["over"] <= 2, f"the button on one line: {line}"
    two.locator(".ned-pickbtn").click()
    wait(lambda: "Flying" in two.locator(".ned-pickbtn").inner_text() and two.locator(".ned-pickbtn .ned-warp").count() == 1, 3, "✓ Flying with the drive")
    keep(d, "r10-warp-flying")
    # A second passenger on the drive: refused, for about 2 s.
    one.locator(".ned-pickbtn").click()
    d.wait_for_selector(".ned-pickbtn.ned-busy:text('Warp drive in use')", timeout=1500)
    assert "Warp drive in use" in d.evaluate("window.__toasts"), "a toast says so too"
    assert d.locator(".ned-pickbtn:text('Flying')").count() == 1, "the second is not picked"
    keep(d, "r10-warp-in-use")
    time.sleep(2.1)
    assert d.locator(".ned-pickbtn.ned-busy").count() == 0, "the warning goes after about 2 s"
    # Other route: the one without a jump has no picture and frees the drive for the other passenger.
    two.locator(".ned-other").click()
    wait(lambda: two.locator(".ned-pickbtn .ned-warp").count() == 0, 3, "the picture gone on the route without a jump")
    one.locator(".ned-pickbtn").click()
    wait(lambda: d.locator(".ned-pickbtn:text('Flying')").count() == 2, 3, "both flying, one with the drive")
    assert d.locator(".ned-pickbtn:has(.ned-warp)").count() == 1, "the drive shown once"
    # Back to the jump while the other holds the drive: refused, the route stays.
    two.locator(".ned-other").click()
    d.wait_for_selector(".ned-other.ned-busy:text('Warp drive in use')", timeout=1500)
    assert two.locator(".ned-pickbtn .ned-warp").count() == 0, "the route stayed the one without a jump"
    keep(d, "r10-warp-other-route")
    d.context.close()


def try_carousel(d):
    """carousel_check, but a round that moves on under it only leaves the phone as it found it: try again later."""
    try:
        return carousel_check(d)
    except AssertionError:
        raise
    except Exception:
        if d.locator(".ned-sheet:not([hidden]) .ned-close").count():
            d.locator(".ned-close").click()
        if d.locator(".ned-back").count():
            d.locator(".ned-back").click()
        return False


def refit_warp(d):
    """Fit the Warp drive (a jump over one unclaimed lane gives trips more routes); False if it cannot."""
    tile = d.locator(".ned-tile.t-refit")
    if not tile.count() or not tile.is_enabled():
        return False
    tile.click()
    mod = d.locator(".ned-mod[data-module='warp']")
    if mod.is_enabled():
        mod.click()
        d.locator(".ned-lock").click()
        return True
    d.locator(".ned-back").click()
    return False


def recruit(d):
    """Recruit from the deck (more passengers, more trips with several routes), or Pass when booked out (E-128)."""
    if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
        return
    if d.locator(".ned-tile.t-pass").count():
        d.locator(".ned-tile.t-pass").click()
        d.locator(".ned-lock").click()
        return
    d.locator(".ned-tile.t-recruit").click()
    assert not d.locator(".ned-lock").is_enabled(), "Recruit locks in only with a pick"
    take = int(d.locator(".ned-h").inner_text().split("take ")[1].split(" ")[0])
    for _ in range(take):
        d.locator(".ned-port.deck").click()
    d.locator(".ned-lock").click()


def last_box(d):
    """E-134: the phone's last-round box opens to the whole round, as the board's log, and folds back."""
    box = d.locator(".ned-last")
    mine = box.inner_text()
    box.locator("b").first.click()
    d.wait_for_selector(".ned-last.open .ned-log li")
    assert d.locator(".ned-last.open .ned-log li").count() >= 2 and "what everyone did" in d.locator(".ned-last").inner_text()
    keep(d, "r5-phone-round")
    # One finger scrolls the page over the open box.
    y0 = d.evaluate("() => (document.scrollingElement || document.documentElement).scrollTop + [...document.querySelectorAll('*')].reduce((a, e) => a + (e.scrollTop || 0), 0)")
    b = d.locator(".ned-last").bounding_box()
    touch(d, [(b["x"] + 40, b["y"] + 60 - i * 25) for i in range(8)], gap=0.03)
    time.sleep(0.5)
    y1 = d.evaluate("() => (document.scrollingElement || document.documentElement).scrollTop + [...document.querySelectorAll('*')].reduce((a, e) => a + (e.scrollTop || 0), 0)")
    assert y1 > y0, f"the page scrolled over the box ({y0} → {y1})"
    d.locator(".ned-last b").first.click()
    wait(lambda: d.locator(".ned-last.open").count() == 0, 3, "the box folding back")
    assert "what happened to you" in d.locator(".ned-last").inner_text(), mine
    return True


def log_scroll(board):
    """E-135: the board's round log scrolls with one finger (a drag), and the status box's text is not selectable."""
    log = board.locator(".ne-left .ne-log")
    if not log.evaluate("e => e.scrollHeight > e.clientHeight + 10"):
        return False
    # (Read in one step: the panel may be redrawn between finding the log and reading its box.)
    assert board.evaluate("() => getComputedStyle(document.querySelector('.ne-left .ne-inner')).userSelect") == "none", "the status box's text is not selectable"
    # (Up to three tries: the panel may be redrawn under the drag while the round goes on.)
    for _ in range(3):
        if not log.evaluate("e => e.scrollHeight > e.clientHeight + 10"):
            return False
        b = log.bounding_box()
        board.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] - 20)
        board.mouse.down()
        board.mouse.move(b["x"] + b["width"] / 2, b["y"] + 20, steps=8)
        board.mouse.up()
        time.sleep(0.2)
        if log.evaluate("e => e.scrollTop") > 10:
            break
    assert log.evaluate("e => e.scrollTop") > 10, "the log scrolled"
    keep(board, "r5-log")
    return True


def start_check(board, decks, plates):
    """Who goes first (E-128): the phones wait; a plate's tap picks, again Random; Start begins with the pick."""
    board.wait_for_selector(".ne-start")
    for d in decks:
        d.wait_for_selector(".ned-main :text('Who goes first?')")
        assert not d.locator(".ned-tile").count()
        assert not d.locator(".ned-ev").count(), "space events on a phone before round 1 (E-143)"
    plate = lambda name: board.locator(".ne-root .kit-plates > .kit-plate", has_text=name).first
    plate(plates[1]).click()
    wait(lambda: plates[1] in board.locator(".ne-pick").inner_text(), 5, f"{plates[1]} picked")
    assert plate(plates[1]).locator(".ne-firstmark").count() == 1, "the marker on the picked plate"
    plate(plates[1]).click()
    wait(lambda: "Random" in board.locator(".ne-pick").inner_text(), 5, "back to Random")
    plate(plates[0]).click()
    wait(lambda: plates[0] in board.locator(".ne-pick").inner_text(), 5, f"{plates[0]} picked")
    keep(board, "board-starter")
    board.locator(".ne-start").click()
    for d in decks:
        d.wait_for_selector(".ned-tile")
    wait(lambda: plates[0] in board.locator(".ne-first").inner_text(), 10, f"{plates[0]} goes first")
    assert plate(plates[0]).locator(".ne-firstmark").count() == 1, "the first company's marker"


def play_round(d):
    """A person's order on the phone: Fly the ready passengers if any, else claim the first lane, else Recruit."""
    # A lock the rules refused (a route's tolls above the credits) leaves the phone on its order: back to the tiles.
    if not d.locator(".ned-change").count() and d.locator(".ned-back").count():
        d.locator(".ned-back").click()
    if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
        return False
    fly = d.locator(".ned-tile.t-fly")
    if fly.count() and fly.is_enabled():
        fly.click()
        # The first passenger it can afford (a too dear one's button is disabled): else the round stalls on it.
        pick = d.locator(".ned-pickbtn:not([disabled])")
        if pick.count():
            pick.first.click()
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
    recruit(d)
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
            start_check(board, decks, ["Klaus", "Jo"])
            # E-147: the two AI players lock in 2 to 6 s after the round opened, one after the other. Then, for the rest of
            # the check, the board lets them think a twentieth of that.
            t0, readies = time.time(), []
            while time.time() - t0 < 9 and len(readies) < 2:
                n = board.locator(".ne-root .kit-plate .ne-badge.ready").count()
                if n > len(readies):
                    readies += [time.time() - t0] * (n - len(readies))
                time.sleep(0.05)
            print("AI players locked in after (s):", [round(x, 1) for x in readies], flush=True)
            assert len(readies) == 2 and readies[0] >= 1.0 and readies[1] <= 7.5 and readies[1] - readies[0] >= 0.3, f"AI players' time to choose: {readies}"
            board.evaluate("() => localStorage.setItem('nebula-express.ai-think-scale', '0.05')")
            # E-135: while everyone chooses, the first mover's plate wears a golden badge.
            board.wait_for_selector(".ne-badge.mover")
            assert board.locator(".ne-badge.mover").count() == 1 and board.locator(".kit-plate", has_text="Klaus").locator(".ne-badge.mover").count() == 1
            keep(board, "r5-first-mover")
            # E-143: no space events on the phones before round 1 (checked in start_check); an event card tapped on a
            # phone marks the same card in the board's status box (a Nebula also shows its cluster on the phone).
            ev = decks[0].locator(".ned-ev.now")
            kind_title = ev.locator("b").inner_text()
            ev.locator("b").click()
            board.wait_for_selector(".ne-ev.now.ne-evmark", timeout=5000)
            keep(board, "r7-event-mark")
            if "Nebula" in kind_title:
                decks[0].wait_for_selector(".ned-sheet:not([hidden]) .nm-haze")
                keep(decks[0], "r7-phone-nebula")
            if decks[0].locator(".ned-sheet:not([hidden]) .ned-close").count():
                decks[0].locator(".ned-sheet .ned-close").click()
            wait(lambda: board.locator(".ne-evmark").count() == 0, 5, "the mark fading after 2 s")
            # E-138: the plates 40 % nearer the edge; the panels as near to the side plates (tabs and all).
            gaps = board.evaluate("""() => {
                const r = (e) => e.getBoundingClientRect();
                const k = 1920 / r(document.querySelector('.ne-root')).width;
                const west = [...document.querySelectorAll('.ne-root .kit-plates > .kit-plate')].find((p) => r(p).height > r(p).width);
                if (!west) return null;
                const right = Math.max(r(west).right, ...[...west.querySelectorAll('.ne-badge')].map((b) => r(b).right));
                const panel = r(document.querySelector('.ne-left .ne-inner'));
                return { edge: (r(west).left - r(document.querySelector('.ne-root')).left) * k, panel: (panel.left - right) * k };
            }""")
            print("gaps", gaps)
            assert gaps and abs(gaps["edge"] - gaps["panel"]) <= 4 and gaps["edge"] <= 16, f"plate and panel gaps: {gaps}"
            board.wait_for_selector(".ne-root .kit-plate")
            time.sleep(0.6)

            # The board: every star and its name, lanes, panels, plates with badges.
            n_stars = board.locator(".ne-star").count()
            assert n_stars == 32 and board.locator(".ne-name").count() == 32, f"{n_stars} stars on the Donut Ring"
            assert board.locator(".ne-lane").count() == 53, "53 lanes"
            assert board.locator(".ne-left .ne-inner h2").inner_text().startswith("Round 1"), "the round"
            assert board.locator(".ne-right .ne-card").count() == 4, "four passengers at the Spaceport"
            assert board.locator(".ne-root .kit-plate").count() == 4, "four plates"
            assert board.locator(".ne-root .kit-plate .ne-badge:not(.mover)").count() == 4, "a badge on every plate"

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
            # A passenger's trip is one chip, "A → B", never broken over two lines (E-129); it opens the trip window.
            chip = k.locator(".ned-main .ned-pass .ned-pair").first
            assert "→" in chip.inner_text() and chip.evaluate("e => e.getClientRects().length") == 1, "one chip, one line"
            chip.click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse.start")
            # The trip's double button (E-134) shows both stars; a star named there shows that one.
            k.locator(".ned-sheet .ned-legend .ned-trippair").click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .ned-sub .ned-star")
            k.locator(".ned-sheet .ned-sub .ned-star").first.click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .ned-point")
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse")
            keep(k, "phone-star")
            # The detail of the star's map: a double tap, and a tap back (E-126).
            zoom_check(k, ".ned-sheet svg.nm", "star", at=".ned-sheet .nm-s.hot")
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
            # A tap on a passenger card: its trip, START and END told apart; pointing shows both on the board (E-126).
            time.sleep(3.2)  # pointing again only after 3 s
            # Scrolled down to the last passenger, a window opened and closed keeps the page where it was (E-129).
            last = k.locator(".ned-main .ned-pass .ned-trait").last
            last.scroll_into_view_if_needed()
            where = lambda: k.evaluate("() => [...document.querySelectorAll('*'), document.scrollingElement].map(e => e.scrollTop).reduce((a, b) => a + b, 0)")
            before = where()
            assert before > 0, "the page scrolled down"
            last.click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse.start")
            k.locator(".ned-close").click()
            time.sleep(0.3)
            assert where() == before, f"closing the window scrolled the page ({before} → {where()})"
            k.locator(".ned-main .ned-pass .ned-trait").first.click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse.start")
            # E-143: no names on the whole galaxy (unreadable on a phone); the rings tell start and end apart.
            assert k.locator(".ned-sheet svg.nm:not([data-detail]) .nm-n").count() == 0, "names on the whole galaxy"
            assert k.locator(".ned-sheet .nm-pulse.start").count() == 1 and k.locator(".ned-sheet .nm-pulse.end").count() == 1, "start and end told apart"
            assert board.locator(".ne-point").count() == 0, "showing a trip on the phone showed something on the board"
            keep(k, "phone-trip")
            k.locator(".ned-point").click()
            board.wait_for_selector(".ne-point.trip", timeout=5000)
            texts = board.locator(".ne-point.trip text").all_text_contents()
            assert len(texts) == 2 and "Klaus" in texts[0] and "from" in texts[0] and texts[1].startswith("to "), texts
            if not k.locator(".ned-sheet .ned-point[data-lanes]").count():
                assert board.locator(".ne-point.trip .ne-tripline").count() == 1, "no route: the dotted line"
            keep(board, "board-trip")
            # One finger drags the detail about, and the page under the window stays (E-127).
            drag_check(k, ".ned-sheet svg.nm", "trip")
            # The window's passengers one after another (E-128): a swipe below the map, the arrows, wrapping round.
            of = lambda: k.locator(".ned-sheet .ned-pof").inner_text()
            assert of() == "Your passenger 1 of 3", of()
            zone = k.locator(".ned-sheet .ned-swipe").bounding_box()
            y = zone["y"] + 30
            k.mouse.move(zone["x"] + zone["width"] * 0.8, y)
            k.mouse.down()
            k.mouse.move(zone["x"] + zone["width"] * 0.2, y, steps=6)
            k.mouse.up()
            assert of() == "Your passenger 2 of 3", f"a swipe: {of()}"
            k.locator(".ned-sheet .ned-pstep").first.click()
            k.locator(".ned-sheet .ned-pstep").first.click()
            assert of() == "Your passenger 3 of 3", f"wrapping round: {of()}"
            keep(k, "phone-passenger-carousel")
            # E-134: the trip as one double button, no Start/End words; a finger's swipe on the Point button or on
            # "Your passenger k of n" steps too (and points at nothing).
            assert k.locator(".ned-sheet .ned-legend .ned-trippair").count() == 1 and "Start" not in k.locator(".ned-sheet .ned-legend").inner_text()
            assert k.locator(".ned-sheet .ned-legend").evaluate("e => e.getBoundingClientRect().height") < 50, "the trip on one line"
            keep(k, "r5-trip")
            time.sleep(3.2)
            points = board.locator(".ne-point").count()
            for sel, want_of in ((".ned-sheet .ned-point", "Your passenger 1 of 3"), (".ned-sheet .ned-pof", "Your passenger 2 of 3")):
                bb = k.locator(sel).bounding_box()
                y = bb["y"] + bb["height"] / 2
                touch(k, [(bb["x"] + bb["width"] * 0.85 - i * bb["width"] * 0.1, y) for i in range(8)], gap=0.02)
                time.sleep(0.4)
                assert of() == want_of, f"a swipe on {sel}: {of()}"
            time.sleep(0.6)
            assert board.locator(".ne-point").count() == points, "a swipe on the Point button pointed"
            k.locator(".ned-close").click()
            # A passenger's face opens its card (E-127).
            info_check(k, k.locator(".ned-main .ned-pass .ned-face").first)

            # A tap on a Spaceport passenger on the board: its start and end for 2 s (E-127).
            board.locator(".ne-right .ne-card[data-port]").first.click()
            board.wait_for_selector(".ne-spot", timeout=3000)
            assert board.locator(".ne-spot circle").count() == 2 and "from" in board.locator(".ne-spot text").first.text_content()
            keep(board, "board-spot")
            wait(lambda: board.locator(".ne-spot").count() == 0, 5, "the Spaceport passenger's trip fading after 2 s")

            # Klaus's banner: his network lights on the board (his home: no lane yet) and on his phone (E-128).
            time.sleep(3.1)
            k.locator(".ned-company").click()
            board.wait_for_selector(".ne-net circle", timeout=5000)
            assert board.locator(".ne-net line").count() == 0 and board.locator(".ne-net circle").count() == 1, "the home star before any lane"
            assert k.locator(".ned.ned-flash").count() == 1, "the phone lights it too"
            keep(board, "board-network-banner")
            wait(lambda: board.locator(".ne-net").count() == 0, 5, "the network fading")
            # A tap on Jo's plate on the board: the same, for Jo, on the board only.
            board.locator(".ne-root .kit-plates > .kit-plate", has_text="Jo").first.click()
            board.wait_for_selector(".ne-net circle", timeout=3000)
            wait(lambda: board.locator(".ne-net").count() == 0, 5, "the plate's network fading")
            time.sleep(0.4)
            board_taps(board, k, decks[1])

            # Lock in, then Change: the badge goes back to Choosing…, and locking in again works.
            k.locator(".ned-tile.t-recruit").click()
            assert not k.locator(".ned-lock").is_enabled(), "Recruit locks in only with a pick (E-128)"
            # The Spaceport's passengers like your own (E-127): a mini-map each, a Take button, their trip on the map.
            ports = k.locator(".ned-main .ned-portcard")
            assert ports.count() == 4 and k.locator(".ned-main .ned-portcard .ned-mini svg").count() == 4, "the Spaceport's passengers with mini-maps"
            ports.first.locator(".ned-take").click()
            assert "Taking" in k.locator(".ned-main .ned-portcard").first.locator(".ned-take").inner_text()
            k.locator(".ned-main .ned-portcard .ned-trait").nth(1).click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse.start")
            assert k.locator(".ned-sheet .ned-take").count() == 1, "taking it from its trip"
            assert k.locator(".ned-sheet .ned-pof").inner_text() == "Spaceport passenger 2 of 4"
            k.locator(".ned-sheet .ned-pstep").nth(1).click()
            assert k.locator(".ned-sheet .ned-pof").inner_text() == "Spaceport passenger 3 of 4"
            keep(k, "phone-recruit-trip")
            k.locator(".ned-close").click()
            info_check(k, k.locator(".ned-main .ned-portcard .ned-face").nth(2))
            # Sending back first (E-129): a toggle on each of Klaus's passengers; it makes room, and comes off again.
            # E-144: the same cards as the Spaceport's: mini-map, the trip's chip, a Send back button.
            backs = k.locator(".ned-backs .ned-backcard")
            assert backs.count() == 3 and k.locator(".ned-backs .ned-backcard .ned-trip .ned-pair").count() == 3, "Klaus's passengers to send back, with their trips"
            backs.first.locator(".ned-sendback").click()
            assert "Sending back" in backs.first.inner_text() and "(1 of 3)" in k.locator(".ned-main").inner_text()
            backs.first.locator(".ned-trip .ned-pair").click()
            k.wait_for_selector(".ned-sheet:not([hidden]) .nm-pulse.start")
            # E-154: the trip window of a passenger in the send-back list sends it back too, and takes it off again.
            assert "Sending this back" in k.locator(".ned-sheet .ned-tripback").inner_text()
            k.locator(".ned-sheet .ned-tripback").click()
            assert "Send this back" in k.locator(".ned-sheet .ned-tripback").inner_text() and "(0 of 3)" in k.locator(".ned-main").inner_text()
            k.locator(".ned-sheet .ned-tripback").click()
            assert "(1 of 3)" in k.locator(".ned-main").inner_text()
            k.locator(".ned-sheet .ned-close").click()
            box = backs.first.locator(".ned-sendback").bounding_box()
            assert box and box["width"] > backs.first.bounding_box()["width"] * 0.8, "Send back spans the card (E-154)"
            # The phone may draw its screen again meanwhile (a new view): scroll to the card as it is then.
            for attempt in range(3):
                try:
                    backs.first.scroll_into_view_if_needed(timeout=3000)
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    time.sleep(0.3)
            keep(k, "phone-send-back")
            keep(k, "r8-send-back")
            # E-144: sending back alone is a Recruit too: without the Spaceport passenger taken, Lock in still lights.
            ports.first.locator(".ned-take").click()
            assert "Taking" not in ports.first.locator(".ned-take").inner_text()
            assert k.locator(".ned-lock").is_enabled() and "Send back" in k.locator(".ned-lock").inner_text(), "send back alone"
            ports.first.locator(".ned-take").click()
            backs.first.locator(".ned-sendback").click()
            k.locator(".ned-port.deck").click()  # and one from the deck: Klaus is booked out next round
            assert k.locator(".ned-lock").is_enabled()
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
            k.locator(".ned-tile.t-recruit").click()
            assert k.locator(".ned-lock").is_enabled(), "the picks kept"

            # Jo builds a lane on the smallest phone.
            j = decks[1]
            if j.locator(".ned-tile.t-build").is_enabled():
                j.locator(".ned-tile.t-build").click()
                # A tap on a star in the Build map still picks it; a double tap shows the detail (E-126).
                j.locator("[data-buildmap] .nm-s").nth(3).click()
                j.wait_for_selector("[data-allstars]")
                time.sleep(0.4)
                zoom_check(j, "[data-buildmap] svg.nm", "build")
                drag_check(j, "[data-buildmap] svg.nm", "build")
                j.locator("[data-allstars]").click()
                # A second lane may hang on the first (Klaus, E-142): picking one offers the lanes at its far star too,
                # and unpicking it takes them away again.
                n0 = j.locator(".ned-lanerow").count()
                # E-148: in the order of their names as shown (from Jo's own star), chained ones sorted in.
                names = lambda: [t.split("\n")[0].split(". ", 1)[-1].replace(" (hyperlane)", "").strip() for t in j.locator(".ned-lanerow span").all_inner_texts()]
                assert names() == sorted(names(), key=str.casefold), f"the Build list sorted: {names()}"
                j.locator(".ned-lanerow").first.click()
                n1 = j.locator(".ned-lanerow").count()
                after = names()
                assert after == sorted(after, key=str.casefold), f"the Build list sorted with the chained lanes: {after}"
                keep(j, "r10-build-sorted")
                j.locator(".ned-lanerow.on").first.click()
                assert j.locator(".ned-lanerow").count() == n0, "unpicking takes the chained lanes away"
                j.locator(".ned-lanerow").first.click()
                print("build list", n0, "then", n1)
                assert n1 >= n0, f"picking a lane never takes lanes away: {n0} then {n1}"
                # The picked lane pulses in Jo's colour (E-127); the list's gaps are as thin as the one above it.
                assert "--c" in (j.locator("[data-buildmap] .nm-l.pick").first.get_attribute("style") or ""), "the picked lane in the player's colour"
                gaps = j.evaluate("""() => {
                    const els = [document.querySelector('.ned-mapcard'), ...document.querySelectorAll('.ned-main .ned-lanerow'), document.querySelector('.ned-main .ned-sum')];
                    const r = els.map((e) => e.getBoundingClientRect());
                    return r.slice(1).map((b, i) => Math.round(b.top - r[i].bottom));
                }""")
                assert max(gaps) - min(gaps) <= 1, f"uneven gaps in the Build list: {gaps}"
                # With every lane picked, no more are on offer, on the map or in the list (E-149); freeing one brings them back.
                j.locator(".ned-lanerow:not(.on)").first.click()
                assert j.locator("[data-buildmap] .nm-l.can").count() == 0, "no lane on offer when all are picked"
                assert j.locator(".ned-lanerow").count() == j.locator(".ned-lanerow.on").count() == 2, "only the picked lanes listed"
                j.locator(".ned-lanerow.on", has_text="2. ").first.click()  # the second pick: the first stays
                assert j.locator("[data-buildmap] .nm-l.can").count() > 0, "lanes on offer again after freeing one"
                check(j, "Jo building")
                keep(j, "phone-build")
                j.locator(".ned-lock").click()
            else:
                play_round(j)
            k.locator(".ned-lock").click()
            # The round is revealed and carried out, as it happens: order tokens at the plates, then beams and liners.
            wait(lambda: board.locator(".ne-token").count() >= 4, 20, "the order tokens at the reveal")
            keep(board, "board-reveal")
            wait(lambda: board.locator(".ne-beam, .ne-liner").count() >= 1, 30, "a beam or a liner on the board")
            keep(board, "board-anim")
            wait(lambda: board.locator(".ne-badge.order").count() == 4 or board.locator(".ne-left h2").inner_text().startswith("Round 2"), 20, "the reveal")
            keep(board, "board-dispatch")
            keep(k, "phone-result")

            # Round 2 (E-128): the round log on the board; the last round's card on the phone; Klaus is booked out.
            wait(lambda: board.locator(".ne-log li").count() >= 4 and "Round 1" in board.locator(".ne-log").text_content(), 30, "round 1 in the board's log")
            assert "Klaus" in board.locator(".ne-log").text_content() and "recruited 2" in board.locator(".ne-log").text_content(), board.locator(".ne-log").text_content()
            keep(board, "board-log")
            k.wait_for_selector(".ned-tile.t-pass")
            assert "Round 1: what happened to you" in k.locator(".ned-last").inner_text() and k.locator(".ned-last .ned-results p").count() >= 2
            assert "Pass: +1¢" in k.locator(".ned-tile.t-pass").inner_text()
            text = k.locator(".ned").inner_text().lower()
            assert "phone is full" not in text and "hand full" not in text, "no talk of the phone or a hand"
            keep(k, "phone-booked-out")
            k.locator(".ned-tile.t-pass").click()
            assert "Booked out (5 of 5 passengers)" in k.locator(".ned-main").inner_text()
            keep(k, "phone-pass")
            # Booked out, Klaus may still send some back and recruit (E-129).
            k.locator(".ned-main .ned-linkbtn[data-screen='recruit']").click()
            assert not k.locator(".ned-lock").is_enabled() and "take 0" in k.locator(".ned-h").inner_text()
            k.locator(".ned-backs .ned-sendback").first.click()
            assert "take 1" in k.locator(".ned-h").inner_text(), k.locator(".ned-h").inner_text()
            k.locator(".ned-port.deck").click()
            assert k.locator(".ned-lock").is_enabled()
            k.locator(".ned-back").click()

            # The board turned to every edge: the map stays, names turn.
            first = board.locator(".ne-star").first.get_attribute("transform")
            for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
                a("POST", "/face", {"edge": edge})
                wait(lambda: board.locator(".ne-root").get_attribute("data-facing") == str(deg), 10, f"facing {edge}")
                assert board.locator(".ne-star").first.get_attribute("transform") == first, "the map moved"
                if deg:
                    assert f"rotate({deg}" in board.locator(".ne-name").first.get_attribute("transform"), f"names facing {edge}"
                assert board.locator(".ne-log li").count() >= 1, f"the round log facing {edge}"
                # E-143: without a timer the Spaceport's numbers lie inside its panel, on one line, off its cards.
                fits = board.evaluate("""() => {
                    const d = document.querySelector('.ne-right .ne-deck'), p = d.closest('.ne-inner');
                    const a = d.getBoundingClientRect(), b = p.getBoundingClientRect();
                    if (!(a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1)) return 'clipped';
                    const meets = (c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1;
                    return [...p.querySelectorAll('.ne-card')].some((c) => meets(c.getBoundingClientRect())) ? 'over a card' : 'ok';
                }""")
                assert fits == "ok", f"the Spaceport's numbers facing {edge}: {fits}"
                time.sleep(0.4)
                keep(board, f"board-facing-{edge}")

            # Play to the end; on the way, a passenger with several routes steps through them (E-126).
            routes_seen = False
            r5 = {"last": False, "log": False, "end": False}
            # E-137: the phones hold the results while the board shows the last round. Watch when each shows what.
            k.evaluate("""() => new MutationObserver(() => {
                const t = document.querySelector('.ned-main')?.textContent ?? '';
                if (t.includes('The last round') && !window.__ending) window.__ending = Date.now();
                if (document.querySelector('.ned-main .ned-big') && /\\bwins?\\b/.test(document.querySelector('.ned-main .ned-big').textContent) && !window.__result) window.__result = Date.now();
            }).observe(document.body, { subtree: true, childList: true, characterData: true })""")
            board.evaluate("() => new MutationObserver(() => { if (document.querySelector('.ne-win') && !window.__win) window.__win = Date.now(); }).observe(document.body, { subtree: true, childList: true })")
            for _ in range(400):
                over = board.locator("#stats-button:not([hidden])").count() or board.locator(".ne-badge.win").count()
                if over:
                    break
                if not r5["last"] and k.locator(".ned-last").count() and k.locator(".ned-tile").count():
                    r5["last"] = last_box(k)
                # E-143: while a round is carried out, the kind under way heads the status box's caption.
                t = board.evaluate("() => document.querySelector('.ne-caption .ne-nowkind')?.textContent ?? ''")  # read at once: it comes and goes
                if t:
                    assert t in ("Flying", "Recruiting", "Building", "Refitting"), t
                    if t not in r5.setdefault("kinds", []):
                        r5["kinds"].append(t)
                        if len(r5["kinds"]) == 1:
                            keep(board, "r7-dispatch-heading")
                if not r5["log"] and board.locator(".ne-log li").count() >= 10:
                    r5["log"] = log_scroll(board)
                if not r5["end"] and "End of game" in board.locator(".ne-left").inner_text():
                    r5["end"] = True
                    keep(board, "r5-last-round")
                if not routes_seen:
                    routes_seen = try_carousel(k)
                for d in decks:
                    try:
                        play_round(d)
                    except Exception:
                        pass
                time.sleep(0.4)
            print("route carousel at 4 players:", "checked" if routes_seen else "no passenger with two routes in this game")
            try:
                wait(lambda: board.locator(".ne-badge.win").count() >= 1, 60, "a Winner badge")
            except AssertionError:
                keep(k, "stuck-klaus"); keep(decks[1], "stuck-jo"); keep(board, "stuck-board")
                raise
            # The winner's announcement in the middle (E-136); a tap closes it, "Show again" brings it back.
            board.wait_for_selector(".ne-win", timeout=15000)
            time.sleep(0.9)
            assert "win" in board.locator(".ne-win").inner_text() and board.locator(".ne-win .ne-winpts").count() == 1
            keep(board, "r5-winner")
            board.locator(".ne-win").click()
            wait(lambda: board.locator(".ne-win").count() == 0, 3, "the announcement closing")
            board.wait_for_selector("[data-showwin]")
            board.locator("[data-showwin]").click()
            board.wait_for_selector(".ne-win", timeout=3000)
            board.locator(".ne-win").click()
            assert r5["end"], "the End of game card in the last round"
            assert r5.get("kinds"), "a kind heading while the rounds were carried out (E-143)"
            ending, result, win = k.evaluate("window.__ending"), k.evaluate("window.__result"), board.evaluate("window.__win")
            print("ending, results, announcement (ms):", ending, result, win)
            assert ending and result and win and ending < result, "the phones waited for the board's last round (E-137)"
            assert abs(result - win) < 2500, "the phones' results come with the board's announcement (E-137)"
            print("round 5 checks:", r5)
            assert board.locator(".ne-first").count() == 0, "no first company in the status box once the game is over (E-161)"
            # At the end the Spaceport shows the final standings by itself (E-162) and keeps them: a tap on the title
            # no longer brings the passengers back (E-169).
            board.wait_for_selector(".ne-standings li", timeout=3000)
            assert board.locator(".ne-porttitle").inner_text().strip() == "Standings"
            assert all("in flight" in t for t in board.locator(".ne-standings li").all_inner_texts()), "the standings are final at the end"
            keep(board, "standings-end")
            board.locator(".ne-porttitle").click()
            time.sleep(0.4)
            assert board.locator(".ne-standings li").count() >= 1 and board.locator(".ne-right .ne-card").count() == 0, "the standings stay at the end"
            # The round log keeps the last five rounds (E-169): a 10-round game shows rounds 6 to 10.
            heads = board.locator(".ne-log small").all_inner_texts()
            assert len([h for h in heads if h.lower().startswith("round ")]) == 5, heads
            keep(board, "board-end")
            keep(k, "phone-end")
            summary = a("GET", "/state").get("lastResult") or {}
            text = str(summary)
            assert "win" in text or board.locator(".ne-badge.win").count(), "the summary"
            for d in decks:
                check(d, f"{d.label} at the end")
            warp_harness(browser)
            browser.close()
    finally:
        proc.terminate()
    eight()
    if errors or problems:
        print("BROWSER ERRORS:\n  " + "\n  ".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n  " + "\n  ".join(problems) if problems else "")
        sys.exit(1)
    print("nebula express: ok")


BOARD = [None]


def eight():
    """Eight seats (one phone and seven AI players) on the Pinwheel Spiral: the board in all four facings while the
    game runs, a liner in flight, the phone at its smallest size, and the route carousel (E-126)."""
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
            BOARD[0] = board
            board.evaluate("() => localStorage.setItem('nebula-express.ai-think-scale', '0.05')")  # (E-147: fast AI players here)
            t8.a("POST", "/layout", {"seats": 8})
            d = t8.phone(browser, "Klaus", 320, 568)
            for _ in range(7):
                t8.a("POST", "/ai", {})
            t8.start_game(board, "nebula-express", [d], {"length": "long", "map": "spiral", "roundSeconds": "60"})  # long: rounds enough for the routes; a timer for the gauge (E-138)
            board.wait_for_selector(".ne-start")
            board.locator(".ne-start").click()  # Random: the table draws who goes first
            # The light show (E-133): the plates light up in turn, slowing down; the phones wait until it ends on the pick.
            board.wait_for_selector(".kit-plate.ne-lit", timeout=5000)
            time.sleep(0.5)
            t8.shot(board, "first-show")
            if SHOTS:
                shutil.copy(os.path.join(OUT, "nebula-express-8-first-show.png"), os.path.join(SHOTS, f"{PREFIX}first-show.png"))
            assert board.locator(".ne-firstmark").count() == 0, "no marker during the show"
            assert d.locator(".ned-tile").count() == 0 and "Drawing who goes first" in d.locator(".ned-main").inner_text(), "the phone waits for the show"
            board.wait_for_selector(".kit-plate.ne-chosen", timeout=5000)
            d.wait_for_selector(".ned-tile", timeout=8000)
            wait(lambda: board.locator(".ne-firstmark").count() == 1, 10, "the first company's marker")
            assert board.locator(".kit-plate.ne-chosen .ne-firstmark").count() == 1 or board.locator(".kit-plate.ne-chosen").count() == 0, "the marker on the picked plate"
            board.wait_for_selector(".ne-root .kit-plate")
            assert board.locator(".ne-root .kit-plate").count() == 8, "eight plates"
            assert board.locator(".ne-star").count() == 41, "the Pinwheel Spiral's 41 stars"
            t8.check(d, "Klaus at 8")
            def shot8(name):
                t8.shot(board, name)
                if SHOTS:
                    shutil.copy(os.path.join(OUT, f"nebula-express-8-{name}.png"), os.path.join(SHOTS, f"{PREFIX}8-{name}.png"))
            shot8("board-start")
            # E-138: the round's timer on the Spaceport side; a glowing frame from 20 % left (Klaus waits for it).
            board.wait_for_selector(".ne-right .ne-gauge .seg")
            assert board.locator(".ne-gauge .seg").count() == 24
            shot8("r6-gauge")
            board.wait_for_selector(".ne-gauge.low", timeout=70000)
            assert board.locator(".ne-gauge .seg.off").count() >= 18, "the segments go out"
            shot8("r6-gauge-low")
            play_round(d)
            wait(lambda: board.locator(".ne-liner, .ne-beam").count() >= 1, 60, "a beam or liner at eight players")
            shot8("board-anim")
            # While last round's order tokens are on the plates, no plate says "Choosing…" or "Ready" yet (E-146).
            mixed = board.evaluate("() => document.querySelectorAll('.ne-token').length > 0 && document.querySelectorAll('.kit-plate .ne-badge.choosing, .kit-plate .ne-badge.ready').length > 0")
            assert not mixed, "order tokens and Choosing/Ready badges at once"
            for edge, deg in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
                t8.a("POST", "/face", {"edge": edge})
                wait(lambda: board.locator(".ne-root").get_attribute("data-facing") == str(deg), 10, f"facing {edge}")
                time.sleep(0.6)
                shot8(f"board-facing-{edge}")
                # The timer and the numbers stay inside the Spaceport panel and off its cards in every facing (cut off east and west before).
                fits = board.evaluate("""() => {
                    const g = document.querySelector('.ne-right .ne-gauge'), p = g && g.closest('.ne-inner');
                    if (!g) return 'no gauge';
                    const a = g.getBoundingClientRect(), b = p.getBoundingClientRect();
                    const inside = (a) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
                    const meets = (c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1;
                    if (!inside(a) || !inside(p.querySelector('.ne-deck').getBoundingClientRect())) return 'clipped';
                    return [...p.querySelectorAll('.ne-card')].some((c) => meets(c.getBoundingClientRect())) ? 'over a card' : 'ok';
                }""")
                assert fits in ("ok", "no gauge"), f"the timer is {fits} facing {edge}"
                # Fit the Warp drive early on: more ways to fly a trip, for the route carousel below.
                if edge != "east" or not refit_warp(d):
                    play_round(d)
            # Seven AI players claim many lanes: Klaus (with the Warp drive) builds and recruits until a passenger has
            # several routes, then steps through them (E-126).
            # Whether a passenger gets several routes depends on the game's draw (the table's seed is random): when a
            # game ends without one, the next game is another draw; up to six games, so the check always runs.
            seen = False
            games = 1
            until = time.time() + 300
            while time.time() < until or (not seen and games < 6):
                if board.locator(".ne-badge.win").count() or time.time() >= until:
                    if seen or games >= 6:
                        break
                    games += 1
                    print(f"route carousel at 8 players: no passenger with several routes yet; game {games}", flush=True)
                    # Back to the lobby (as common.reset, keeping the players), then a new game: a new draw.
                    if t8.a("GET", "/state")["phase"] in ("active", "paused"):
                        t8.a("POST", "/game/end")
                        wait(lambda: t8.a("GET", "/state")["phase"] not in ("active", "paused"), 10, "the game to end")
                    if t8.a("GET", "/state")["phase"] != "idle":
                        t8.a("POST", "/game/close")
                    board.wait_for_selector("button.tile", timeout=20000)
                    t8.start_game(board, "nebula-express", [d], {"length": "long", "map": "spiral"})
                    board.wait_for_selector(".ne-start")
                    board.locator(".ne-start").click()
                    d.wait_for_selector(".ned-tile", timeout=15000)
                    refit_warp(d)
                    until = time.time() + 300
                    continue
                if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
                    time.sleep(0.4)  # locked in: the round is still being shown
                    continue
                seen = try_carousel(d)
                if seen:
                    break
                # Build to reach more stars (a trip needs one of its ends served), else recruit.
                build = d.locator(".ned-tile.t-build")
                if not d.locator(".ned-change").count() and build.count() and build.is_enabled():
                    build.click()
                    rows = d.locator(".ned-lanerow")
                    for i in range(min(2, rows.count())):
                        rows.nth(i).click()
                    if d.locator(".ned-lock").is_enabled():
                        d.locator(".ned-lock").click()
                    else:
                        d.locator(".ned-back").click()
                        recruit(d)
                else:
                    recruit(d)
                time.sleep(0.5)
            assert seen, f"no passenger with several routes at eight players in {games} games: the route carousel was not checked"
            t8.check(d, "Klaus at 8, later")
            # E-144: Klaus fits modules until he has 3: then Refit is dimmed but opens, nothing can be picked, no lock.
            full = False
            until = time.time() + 240
            while time.time() < until and not board.locator(".ne-badge.win").count():
                if d.locator(".ned-change").count() or not d.locator(".ned-tile").count():
                    time.sleep(0.4)
                    continue
                if d.locator(".ned-tile.t-refit.ned-dim").count():
                    d.locator(".ned-tile.t-refit").click()
                    d.wait_for_selector(".ned-full")
                    assert d.locator(".ned-mod:not([disabled])").count() == 0 and not d.locator(".ned-lock").is_enabled(), "a fourth module"
                    t8.shot(d, "r8-refit-full")
                    if SHOTS:
                        shutil.copy(os.path.join(OUT, "nebula-express-8-r8-refit-full.png"), os.path.join(SHOTS, f"{PREFIX}r8-refit-full.png"))
                    d.locator(".ned-back").click()
                    full = True
                    break
                tile = d.locator(".ned-tile.t-refit")
                if tile.is_enabled():
                    tile.click()
                    mods = d.locator(".ned-mod:not([disabled])")
                    if mods.count():
                        mods.first.click()
                        d.locator(".ned-lock").click()
                        continue
                    d.locator(".ned-back").click()
                recruit(d)
                time.sleep(0.4)
            print("refit with 3 modules:", "checked" if full else "not reached before the end")
            # E-144: every plate's numbers with its modules, and its delivered faces, stay inside the plate.
            out = board.evaluate("""() => [...document.querySelectorAll('.ne-root .kit-plates > .kit-plate')].flatMap((p) => {
                const b = p.getBoundingClientRect();
                return [...p.querySelectorAll('.ne-line, .ne-dock')].filter((e) => {
                    const r = e.getBoundingClientRect();
                    return r.width && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1);
                }).map((e) => p.textContent.slice(0, 20) + ': ' + e.className);
            })""")
            assert not out, f"outside their plates: {out}"
            shot8("r8-plates")
            problems.extend(t8.problems)
            browser.close()
    finally:
        proc.terminate()


if __name__ == "__main__":
    main()
