"""Browser check for Mahjong (E-166) on real games-service Table Hosts: solo on the board with one phone, then a hand of
the four-player game with two phones and two AI players. The deals come from fixed deal numbers.

Solo (one player, the Little pagoda, deal #4321):
  - the board lays out all 72 tiles and says the deal; a tap on a blocked tile takes nothing;
  - Hint on the phone (asked first) lights two tiles on the board; tapping them takes them;
  - Undo and Reset on the phone (each asked first) put tiles back; New deal… with another number and layout;
  - Give up ends the game with a summary.
Four players (Hong Kong rules, One hand), phase 2 (E-170):
  - each phone shows only its own 13 or 14 tiles; the board shows no hand, the wall's 72 stacks, the compass and four
    seat plates; the board in all four facings, nothing of the game under the platform's buttons;
  - a tile dragged along the hand on the phone moves there and stays (the quiet `arrange`);
  - Klaus discards by pushing tiles up off his phone (the sling: the board shows it coming in at his seat, then on his
    discards), Jo by tapping; Klaus draws by pulling the wall's live end into his box on the board, and pulls an open
    discard he can claim into his box;
  - the phones answer claim windows (Pass, and Pung or Chow when offered), call Mahjong when they can; the hand ends
    with the board's result panel and the game with a summary;
  - the tiles' design and the background chosen in the board's gear change the board and the phones and are kept
    on the table (every design and background shot, solo and four players);
  - E-177–E-179: the hand on each phone fits the screen (four to a row on the tall one), and Klaus rearranges it while
    the others play; a pull from the wall changes nothing else on the board; the worst case of a hand drawn on the
    board in all four facings meets nothing; the time to claim set in the gear; the plates in the plaque; the claim
    panel's Decline.
  - E-187: the Lobby button in the style of the background shown, a look of its own on each (Random's drawn one too),
    its ornament loaded; a close-up of it on every background.
  - E-282: the result panel in the style of each background: made of its picture, inside the board (a shot of each).
  - E-189: the solo game's music: set on the phone (a style and a volume), the board's audio graph playing it (after a
    tap on its note, when the board's audio waits for one), volume 0 stopping it, the deal's end stopping it, and the
    next game on the same table starting with the kept choice.
  - E-185: the solo status on the board hidden at first, shown and hidden again by a tap on the phone's status box.
  - E-188: Peek. Off at first: a drag on a stack's top tile moves nothing. Turned on from the phone: the tile follows
    the mouse, the tile beneath shows, and on release it glides back to its place; the peek is counted on the phone
    and on the board's status, and selects nothing.
  - E-197: off the way, the board's status bar says No win possible and the pairs to undo; the phone's Undo of three
    pairs comes back on the board as three separate pairs about 0.5 s apart; Show free tiles' rim and the tiles
    that are not free stepping back, with close-ups before and after on four backgrounds and designs.
  - E-198: the hint's halo goes at the next move (an undo) and by itself after 10 s, fading; two undos sent quickly
    play back as two pairs about 0.5 s apart (the second waits for the first); Show free tiles' 4 px gold outline
    and the tile a little forward. MJ_SHOTS=<dir> also records the board's 3-pair undo as a webm.
  - E-182–E-184: the settings in order (Solo's layout first, the time to claim listing 3, 5, 8, 12, 20 with 5 chosen,
    Hard the AI players' level); the background Random by default, showing the one the game drew; Claim on the
    phone, with the tile, and the claimed set on the phone and the board; the rules' part on a seat's tiles.
  - E-191: the phone's Tiles, Background, Music and Volume pulldowns (no Random; two to a row at 360 px) change the
    board and the gear agrees; Random from the gear shows on the phone as the style playing and the drawn background;
    Show free tiles from the phone and the gear; the status centred; a repeat peek not counted; a tap on the empty
    board lets go of a picked tile. E-192: no turn bar on the four-player board.
  - E-194: the deal at the start of the hand: the board marks it (the dice rolling, the break lit, blocks in flight)
    while the wall shrinks and the hidden tiles grow, nobody discards meanwhile, and it ends after 6–8 s with 13, 13,
    13 and 14 hidden tiles; the phones reveal their tiles four at a time, hold their buttons, and end with 13 or 14.
    With reduced motion (a table of its own, PORT + 2, one phone and three AI players) the board's deal takes about a
    second with nothing flying, the AI players play on, and the phone reveals its hand. MJ_VIDEO=<dir> records the
    board's deal as a video (PORT + 3).
  - E-199: after a hint, an undo and peeks, a new deal shows 0 hints, 0 undos, 0 peeks and 0:00 on the phone's counts
    line and the board's status.
Everywhere: no browser console error or uncaught exception; the phone layout rules of games-service (D-065); the
rules sheet with its picture.

Starts its own Table Hosts from .games-service (PORT and PORT + 1) with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/mahjong.py out/
"""
import json, os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(1, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check, sling  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8150"))  # and the next, for the four-player table
KEY = "e2ekey"
CHROMIUM = os.environ.get("CHROMIUM_PATH")
MANIFEST = json.load(open(os.path.join(ROOT, "games", "mahjong", "manifest.json")))


def table(port):
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=f"http://127.0.0.1:{port}", SHOW_TEST_GAMES="1")
    return proc, TableCheck(f"http://127.0.0.1:{port}", KEY, OUT, "mahjong", layout_check(cards=".card"))


def open_board(browser, T, scale=1):
    board = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=scale)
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
    # What lies at a seat on the board (E-184): left, right and above the plate.
    seat = d.locator(".rules-modal .md :is(h2, h3, h4, h5)", has_text="At your seat on the board")
    seat.scroll_into_view_if_needed()
    d.locator(".rules-modal .rules-body").evaluate("(b, h) => b.scrollTop += h.getBoundingClientRect().top - b.getBoundingClientRect().top - 8", seat.element_handle())
    time.sleep(0.2)
    assert "Left of the plate" in d.inner_text(".rules-modal .md")
    T.shot(d, "rules-seat")
    d.locator(".rules-modal .rules-close").click()
    d.wait_for_selector(".rules-modal", state="detached")
    if d.locator("#tab-game").count():
        d.locator("#tab-game").click()


def settings_order(board, T):
    """The game's settings (E-182): Solo's layout first, then the four-player game's, the deal number last; the time to
    claim lists 3 first with 5 chosen; Hard the AI players' level. In the dialog choosing the game and the gear."""
    pick_game(board, "mahjong")
    dlg = board.locator(".dialog.form")
    dlg.wait_for()
    labels = [x.strip() for x in dlg.locator(".fields label > span:first-child").all_inner_texts()]
    assert labels[0] == "Solo: layout" and labels[1] == "Rules" and labels[-2].startswith("Deal number"), labels
    T.shot(board, "settings-dialog")
    board.locator(".dialog [data-x=yes]").click()
    time.sleep(0.4)
    board.click("#settings-button")
    group = board.locator(".overlay.settings .game-rules")
    group.wait_for()
    rows = [x.strip() for x in group.locator(".row > span:first-child").all_inner_texts()]
    assert rows[0].startswith("Solo: layout") and rows[1].startswith("Rules"), rows
    sel = group.locator(".row", has_text="Time to claim").locator("select")
    assert sel.locator("option").all_inner_texts() == ["3 seconds", "5 seconds", "8 seconds", "12 seconds", "20 seconds"], sel.locator("option").all_inner_texts()
    assert sel.evaluate("s => s.value") == "5"
    group.scroll_into_view_if_needed()
    T.shot(board, "settings-gear")
    board.click(".overlay.settings [data-close-overlay]")
    level = next(o for o in MANIFEST["ai"]["options"] if o["key"] == "level")
    assert level["default"] == "hard"


def left(board):
    return board.locator(".mjs-tile:not(.gone)").count()


def free_pairs(board):
    """The free pairs that match, read from the board's tiles (ids as in engine/tiles.ts)."""
    tiles = board.evaluate("""() => [...document.querySelectorAll('.mjs-tile.free:not(.gone)')].map(e => [+e.dataset.i, +e.dataset.t])""")
    def cls(t):
        k = t >> 2 if t < 136 else 34 + (t - 136)
        return 38 if k >= 38 else 34 if k >= 34 else k
    return [(a, b) for x, (a, ta) in enumerate(tiles) for (b, tb) in tiles[x + 1:] if cls(ta) == cls(tb)]


def off_way(board, d, T):
    """E-186: take pairs that are not the way until the deal can no longer be cleared; the phone says so at once, and its
    Undo button goes back to where it can."""
    start = left(board)
    for k in range(start // 2):
        if d.locator(".mjd-offway").count():
            break
        pairs = free_pairs(board)
        assert pairs, "no free pair, yet the phone gives no notice"
        a, b = pairs[(7 * k) % len(pairs)]  # a spread of choices: seldom the way through for long
        n = left(board)
        T.tap(board, f'.mjs-tile[data-i="{a}"]')
        time.sleep(0.2)
        T.tap(board, f'.mjs-tile[data-i="{b}"]')
        wait(lambda: left(board) == n - 2 or d.locator(".mjd-offway").count() > 0, 5, "the pair taken")
        time.sleep(0.3)
    d.wait_for_selector(".mjd-offway", timeout=5000)
    label = d.inner_text(".mjd-offway button")
    assert label.startswith("Undo "), label
    time.sleep(0.3)
    T.shot(d, "solo-phone-off-way")
    d.locator(".mjd-offway button").click()
    d.wait_for_selector(".mjd-offway", state="detached", timeout=5000)
    confirm(d, "hint")  # back on a way: the hint lights two tiles
    wait(lambda: board.locator(".mjs-tile.hint").count() == 2, 5, "a hint after going back")
    print("off the way after", (start - left(board)) // 2, "pairs;", label)
    if left(board) < start:
        confirm(d, "reset")
        wait(lambda: left(board) == start, 5, "reset puts every tile back")


def peek(board, d, T):
    """Peek (E-188): a stack's top tile dragged aside shows the tile beneath and glides back; off, a drag does nothing."""
    def center(i):
        b = board.locator(f'.mjs-tile[data-i="{i}"]').bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2

    def under(x, y):
        return board.evaluate("([x, y]) => document.elementFromPoint(x, y)?.closest('.mjs-tile')?.dataset.i ?? null", [x, y])

    def switch():
        d.locator('.mjd-peek').click()

    assert d.locator(".mjd-peek:not(.on)").count() == 1, "Peek is on at the start"
    assert board.locator(".mjs-tile.lift").count() == 0, "tiles lift with Peek off"
    switch()
    board.wait_for_selector(".mjs-tile.lift", timeout=5000)
    d.wait_for_selector(".mjd-peek.on", timeout=5000)
    i = board.locator(".mjs-tile.lift").last.get_attribute("data-i")
    switch()
    wait(lambda: board.locator(".mjs-tile.lift").count() == 0, 5, "Peek off again")

    def drag(i, dx, dy, hold=None):
        x0, y0 = center(i)
        board.mouse.move(x0, y0)
        board.mouse.down()
        for k in range(1, 13):
            board.mouse.move(x0 + dx * k / 12, y0 + dy * k / 12)
            time.sleep(0.02)
        time.sleep(0.15)
        got = hold(x0, y0) if hold else None
        board.mouse.up()
        return got

    # Off: the drag moves nothing and counts nothing.
    x0, y0 = center(i)
    moved = drag(i, 140, 30, lambda x, y: (center(i), under(x, y)))
    assert abs(moved[0][0] - x0) < 2 and abs(moved[0][1] - y0) < 2, f"a tile moved with Peek off: {moved}"
    assert moved[1] == i, f"another tile showed with Peek off: {moved}"
    time.sleep(0.3)
    assert "peek" not in d.text_content(".mjd-solo"), d.text_content(".mjd-solo")

    # On: the tile follows the mouse, the tile beneath shows; on release it glides back.
    switch()
    d.wait_for_selector(".mjd-peek.on", timeout=5000)
    wait(lambda: "0 peeks" in d.text_content(".mjd-line-text"), 5, "the phone's count at 0")
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="visible", timeout=5000)

    def mid(x, y):
        c = center(i)
        beneath = under(x, y)
        peeking = board.locator(f'.mjs-tile[data-i="{i}"].peeking').count()
        T.shot(board, "solo-board-peek")
        return c, beneath, peeking

    c, beneath, peeking = drag(i, 140, 30, mid)
    assert peeking == 1, "the tile isn't lifted"
    assert abs(c[0] - x0) > 100, f"the tile didn't follow the mouse: {c} from {(x0, y0)}"
    assert beneath is not None and beneath != i, f"no tile beneath shows: {beneath}"
    time.sleep(0.6)
    back = center(i)
    assert abs(back[0] - x0) < 1.5 and abs(back[1] - y0) < 1.5, f"the tile didn't glide back: {back} vs {(x0, y0)}"
    assert board.locator(".mjs-tile.peeking").count() == 0
    assert board.locator(".mjs-tile.sel").count() == 0, "a peek selected a tile"
    wait(lambda: "1 peek" in d.text_content(".mjd-line-text"), 5, "the phone counts the peek")
    wait(lambda: board.locator(".mjs-peeks").is_visible() and board.text_content(".mjs-peeks") == "1 peek", 5, "the board counts the peek")
    T.shot(d, "solo-phone-peek")
    T.shot(board, "solo-board-peek-status")
    # E-191: the same tile again counts no more; another tile counts.
    drag(i, -120, 20)
    time.sleep(0.8)
    assert "1 peek" in d.text_content(".mjd-line-text") and board.text_content(".mjs-peeks") == "1 peek", d.text_content(".mjd-line-text")
    j = next(x for x in board.locator(".mjs-tile.lift").evaluate_all("els => els.map(e => e.dataset.i)") if x != i)
    drag(j, 120, 40)
    wait(lambda: "2 peeks" in d.text_content(".mjd-line-text"), 5, "another tile counted")
    wait(lambda: board.text_content(".mjs-peeks") == "2 peeks", 5, "the board counts two")
    # A tap still selects: a short press without moving.
    free = board.locator(".mjs-tile.free").first.get_attribute("data-i")
    T.tap(board, f'.mjs-tile[data-i="{free}"]')
    wait(lambda: board.locator(".mjs-tile.sel").count() == 1, 5, "a tap selects")
    T.tap(board, f'.mjs-tile[data-i="{free}"]')
    wait(lambda: board.locator(".mjs-tile.sel").count() == 0, 5, "a second tap deselects")
    # Back as it was: Peek off, the status hidden (the count stays).
    switch()
    d.wait_for_selector(".mjd-peek:not(.on)", timeout=5000)
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="hidden", timeout=5000)


MUSIC = "() => window.__mjMusic ?? null"
SHOTS = os.environ.get("MJ_SHOTS")  # also save the pull request's screenshots here


def phone_value(d, cls):
    return d.locator(f".{cls}").input_value()


def phone_options(d, cls):
    return [x.strip() for x in d.locator(f".{cls} option").all_inner_texts()]


def music(board, d, T):
    """E-189, E-191: the music off at first; the phone's pulldowns (no Random): Water at 3 plays on the board; 0 stops
    it; Random at 2 from the board's gear plays one of the four, and the phone's pulldown names the one that plays."""
    card = d.locator(".mjd-looks")
    card.scroll_into_view_if_needed()
    assert phone_value(d, "mjd-volume-pick") == "0", "the music is not off at first"
    assert phone_options(d, "mjd-music-pick") == ["Forest", "Water", "Zither", "Bells"], phone_options(d, "mjd-music-pick")
    assert phone_options(d, "mjd-volume-pick") == ["Off", "1", "2", "3", "4", "5"]
    m = board.evaluate(MUSIC)
    assert not m or not m.get("playing"), m
    d.locator(".mjd-music-pick").select_option("water")
    d.locator(".mjd-volume-pick").select_option("3")
    wait(lambda: (board.evaluate(MUSIC) or {}).get("volume") == 3 and board.evaluate(MUSIC).get("choice") == "water", 5, "the board to hear Water at 3")
    if board.locator(".mjs-music-hint").is_visible():
        T.shot(board, "solo-board-music-hint")
        board.locator(".mjs-music-hint").click()
    wait(lambda: board.evaluate(MUSIC).get("playing") == "water" and board.evaluate(MUSIC).get("context") == "running", 8, "Water playing")
    assert board.locator(".mjs-music-hint").is_hidden()
    before = board.evaluate(MUSIC)["events"]
    time.sleep(1.2)
    now = board.evaluate(MUSIC)
    assert now["events"] > before and now["nodes"] > 5, (before, now)
    # The gear agrees with the phone.
    board.click("#settings-button")
    style_row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(r"^\s*Music style"))
    style_row.wait_for()
    assert "Water" in style_row.locator("select option:checked").inner_text(), style_row.inner_text()
    vol_row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(r"^\s*Music volume"))
    assert vol_row.locator("select option:checked").inner_text().strip() == "3"
    board.click(".overlay.settings [data-close-overlay]")
    time.sleep(0.4)
    card.scroll_into_view_if_needed()
    T.shot(d, "solo-phone-music")
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        d.screenshot(path=os.path.join(SHOTS, "phone-390.png"))
        card.screenshot(path=os.path.join(SHOTS, "phone-settings-card-390.png"))
        d.set_viewport_size({"width": 360, "height": 780})
        time.sleep(0.5)
        card.scroll_into_view_if_needed()
        d.screenshot(path=os.path.join(SHOTS, "phone-360.png"))
        card.screenshot(path=os.path.join(SHOTS, "phone-settings-card-360.png"))
        d.set_viewport_size({"width": 390, "height": 844})
        time.sleep(0.3)
    # Two pulldowns to a row on a 360 px phone, Tiles first, nothing wider than the card.
    d.set_viewport_size({"width": 360, "height": 780})
    time.sleep(0.3)
    boxes = d.evaluate("() => [...document.querySelectorAll('.mjd-pick')].map(e => { const r = e.getBoundingClientRect(); return [e.querySelector('span').textContent, r.left, r.top, r.right]; })")
    assert [b[0] for b in boxes][:1] == ["Tiles"], boxes
    assert all(b[3] <= 360 for b in boxes), boxes
    assert abs(boxes[0][2] - boxes[1][2]) < 2 and boxes[2][2] > boxes[0][2] + 20, f"not two to a row at 360 px: {boxes}"
    d.set_viewport_size({"width": 390, "height": 844})
    time.sleep(0.3)
    d.locator(".mjd-volume-pick").select_option("0")
    wait(lambda: board.evaluate(MUSIC).get("playing") is None, 5, "volume 0 to stop the music")
    # Random only in the gear (E-191); the phone shows the style that plays.
    gear_pick(board, "Music style", "Random")
    gear_pick(board, "Music volume", "2")
    wait(lambda: board.evaluate(MUSIC).get("playing") in ("forest", "water", "guzheng", "bells"), 8, "Random playing one of the four")
    playing = board.evaluate(MUSIC)["playing"]
    wait(lambda: phone_value(d, "mjd-music-pick") == playing and phone_value(d, "mjd-volume-pick") == "2", 5, "the phone to name Random's style")
    assert "Random" not in phone_options(d, "mjd-music-pick")
    print("music:", board.evaluate(MUSIC), "phone shows", phone_value(d, "mjd-music-pick"))


def phone_looks(board, d, T):
    """E-191: the background chosen on the phone changes the board and the gear; Random (from the gear) shows on the
    phone as the background in use; Show free tiles on the phone and in the gear are one choice."""
    assert "Random" not in phone_options(d, "mjd-bg-pick"), phone_options(d, "mjd-bg-pick")
    drawn = board.locator(".mj-root").get_attribute("data-background")
    assert board.locator(".mj-root").get_attribute("data-background-choice") == "random"
    assert phone_value(d, "mjd-bg-pick") == drawn, (phone_value(d, "mjd-bg-pick"), drawn)
    d.locator(".mjd-bg-pick").select_option("ink")
    wait(lambda: board.locator(".mj-root[data-background=ink][data-background-choice=ink]").count() == 1, 5, "the phone's background on the board")
    board.click("#settings-button")
    row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(r"^\s*Background"))
    row.wait_for()
    assert "Ink mountains" in row.locator("select option:checked").inner_text()
    board.click(".overlay.settings [data-close-overlay]")
    gear_pick(board, "Background", "Random")
    wait(lambda: board.locator(f".mj-root[data-background-choice=random][data-background={drawn}]").count() == 1, 5, "Random again")
    wait(lambda: phone_value(d, "mjd-bg-pick") == drawn, 5, "the phone to show Random's background")
    # Show free tiles (E-314): off at first; on from the phone and off again, the gear says off; on from the gear, the phone says on.
    assert board.locator(".mjs-tile.lit").count() == 0, "free tiles lit at first"
    d.locator(".mjd-solo-buttons .mjd-free:not(.on)").click()
    wait(lambda: board.locator(".mjs-tile.lit").count() > 0, 5, "the free tiles lit from the phone")
    d.locator(".mjd-free.on").click()
    wait(lambda: board.locator(".mjs-tile.lit").count() == 0 and board.locator(".mjs-tile.free").count() > 0, 5, "the free tiles no longer lit")
    d.wait_for_selector(".mjd-free:not(.on)", timeout=5000)
    board.click("#settings-button")
    row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(r"^\s*Show free tiles"))
    row.wait_for()
    assert row.locator("[role=switch]").get_attribute("aria-checked") == "false"
    row.scroll_into_view_if_needed()
    time.sleep(0.3)
    T.shot(board, "solo-gear-highlight")
    if SHOTS:
        board.screenshot(path=os.path.join(SHOTS, "board-gear-highlight-free.png"))
    row.locator("[role=switch]").click()
    board.click(".overlay.settings [data-close-overlay]")
    wait(lambda: board.locator(".mjs-tile.lit").count() > 0, 5, "the free tiles lit again")
    d.wait_for_selector(".mjd-free.on", timeout=5000)


def status_centred(board, d, T):
    """E-191: the solo status, when shown, centred on the board."""
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="visible", timeout=5000)
    time.sleep(0.3)
    b = board.locator(".mjs-status").bounding_box()
    mid = b["x"] + b["width"] / 2
    assert abs(mid - 960) < 2, f"the status is not centred: {b}"
    T.shot(board, "solo-board-status-centred")
    if SHOTS:
        board.screenshot(path=os.path.join(SHOTS, "board-status-centred.png"))
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="hidden", timeout=5000)


def deselect(board, T):
    """E-191: a tile picked, then a tap on the board where there is no tile or button: no tile picked any more."""
    free = board.locator(".mjs-tile.free").first.get_attribute("data-i")
    T.tap(board, f'.mjs-tile[data-i="{free}"]')
    wait(lambda: board.locator(".mjs-tile.sel").count() == 1, 5, "a tap selects")
    n = left(board)
    assert board.evaluate("() => document.elementFromPoint(250, 540)?.closest('.mjs-tile:not(.gone), button') ?? null") is None
    board.mouse.click(250, 540)  # empty felt left of the layout
    wait(lambda: board.locator(".mjs-tile.sel").count() == 0, 5, "a tap on the empty board to deselect")
    assert left(board) == n


def music_kept(board, d, T):
    """E-189: the deal's end stops the music; a new game on the same table starts with the kept choice (Random at 2)."""
    wait(lambda: (board.evaluate(MUSIC) or {}).get("playing") is None, 8, "the music to stop at the end")
    T.a("POST", "/game/close")  # back to the games, as the lobby's close does
    board.wait_for_selector("button.tile", timeout=20000)
    T.start_game(board, "mahjong", [d], {"layout": "pagoda", "seed": 1234})
    board.wait_for_selector(".mjs-tile", timeout=20000)
    wait(lambda: (board.evaluate(MUSIC) or {}).get("volume") == 2 and board.evaluate(MUSIC).get("choice") == "random", 10, "the next game to keep the music")
    wait(lambda: board.evaluate(MUSIC).get("playing") in ("forest", "water", "guzheng", "bells"), 8, "the kept music playing")
    wait(lambda: phone_value(d, "mjd-volume-pick") == "2", 5, "the phone to show the kept volume")
    print("music kept:", board.evaluate(MUSIC))


# E-198: the free-tile highlight as it was before (E-197's thin rim), put back for a "before" close-up only.
OLD_HIGHLIGHT = """.mjs-tile.lit { outline: none !important; transform: none !important; filter: brightness(1.08) !important;
  box-shadow: 0 0 0 2px rgba(255,238,178,.95), 0 0 0 3px rgba(60,38,8,.5), 0 0 16px 3px rgba(255,210,96,.5),
    var(--mj-body), calc(var(--dz) + 2px) calc(var(--dz) + 3px) 6px rgba(0,0,0,.45) !important; }"""


def highlight(board, d, T):
    """E-197, E-198: Show free tiles reads clearly from a few metres: a free tile a little forward in a 4 px gold
    outline edged dark, with a glow, the others further back; close-ups before (E-197's thin rim, put back for the shot)
    and after on four backgrounds, each with another tile design."""
    assert board.locator(".mjs-tiles.lighting").count() == 1, "the layer is not marked while the highlight is on"
    time.sleep(0.5)  # (the tiles' filter has a short transition)
    style = board.evaluate("""() => { const lit = document.querySelector('.mjs-tile.lit'); const other = document.querySelector('.mjs-tile:not(.lit):not(.gone) > :is(svg, .mj-tile-img)');
      const c = getComputedStyle(lit);
      return { ring: c.boxShadow, lit: c.filter, other: getComputedStyle(other).filter, outline: parseFloat(c.outlineWidth), outlineStyle: c.outlineStyle,
        outlineColor: c.outlineColor, transform: c.transform }; }""")
    rgb = [int(x) for x in re.findall(r"\d+", style["outlineColor"])[:3]]
    assert style["outline"] >= 3 and style["outlineStyle"] == "solid" and rgb[0] > 240 and 170 < rgb[1] < 225 and rgb[2] < 120, style
    assert "rgba(48, 28, 4" in style["ring"] and "rgba(255, 196, 60" in style["ring"], style
    assert style["transform"] not in ("none", ""), style
    assert "brightness(1.08)" in style["lit"] and "brightness(0.7)" in style["other"], style
    for bg, design in (("jade", "ivory"), ("bamboo", "jade"), ("lacquer", "lacquer"), ("ink", "clear")):
        d.locator(".mjd-bg-pick").select_option(bg)
        d.locator(".mjd-design-pick").select_option(design)
        wait(lambda: board.locator(f".mj-root[data-background={bg}][data-design={design}]").count() == 1, 5, f"the {bg} background, {design} tiles")
        time.sleep(0.6)
        r = board.locator(".mjs-tiles").bounding_box()
        clip = {"x": r["x"] - 20, "y": r["y"] + r["height"] * 0.15, "width": min(r["width"] * 0.55, 760), "height": min(r["height"] * 0.6, 430)}
        for when in ("before", "after"):
            if when == "before":
                board.evaluate("(css) => { const s = document.createElement('style'); s.id = 'mj-old-highlight'; s.textContent = css; document.head.appendChild(s); }", OLD_HIGHLIGHT)
            time.sleep(0.3)
            T.shot(board, f"solo-highlight-{bg}-{design}-{when}")
            if SHOTS:
                board.screenshot(path=os.path.join(SHOTS, f"highlight-{bg}-{design}-{when}.png"), clip=clip)
            board.evaluate("() => document.getElementById('mj-old-highlight')?.remove()")
    d.locator(".mjd-design-pick").select_option("ivory")
    gear_pick(board, "Background", "Random")  # (the phone has no Random)
    wait(lambda: board.locator(".mj-root[data-background-choice=random][data-design=ivory]").count() == 1, 5, "Random and Ivory again")


# Each tile's return to the board (the class `gone` removed), with the time, for the undo played back (E-197).
RETURNS = """() => { window.__mjBack = []; const t0 = performance.now(); window.__mjBackObs?.disconnect();
  (window.__mjBackObs = new MutationObserver((list) => { for (const m of list) { const el = m.target;
    if (el.classList.contains('mjs-tile') && m.oldValue?.split(' ').includes('gone') && !el.classList.contains('gone')) window.__mjBack.push([+el.dataset.i, performance.now() - t0]); } })
  ).observe(document.querySelector('.mjs-tiles'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }); }"""


def hint_halo(board, d, T):
    """E-198: the hint's halo goes at the next move (here an undo), fading out, and by itself after 10 s."""
    confirm(d, "hint")
    wait(lambda: board.locator(".mjs-tile.hint").count() == 2, 5, "the hint's two tiles")
    time.sleep(0.4)
    halo = "() => [...document.querySelectorAll('.mjs-tile')].map((e) => +getComputedStyle(e, '::after').opacity).filter((o) => o > 0.01)"
    assert board.evaluate(halo) == [1, 1], board.evaluate(halo)
    T.shot(board, "solo-board-hint-halo")
    if SHOTS:
        r = board.locator(".mjs-tiles").bounding_box()
        board.screenshot(path=os.path.join(SHOTS, "hint-halo.png"), clip={"x": r["x"] - 20, "y": r["y"] - 20, "width": r["width"] + 40, "height": r["height"] + 40})
    n = left(board)
    confirm(d, "undo")  # a move: the halo goes at once
    wait(lambda: board.locator(".mjs-tile.hint").count() == 0, 3, "the halo to go with the undo")
    assert left(board) == n + 2
    # It fades (about 1 s) rather than snapping off.
    board.wait_for_timeout(250)
    fading = board.evaluate(halo)
    assert len(fading) == 2 and all(o < 0.95 for o in fading), f"the halo did not fade: {fading}"
    T.shot(board, "solo-board-hint-fading")
    board.wait_for_timeout(1200)
    assert board.evaluate(halo) == [], board.evaluate(halo)
    # Alone, it goes after 10 s.
    confirm(d, "hint")
    wait(lambda: board.locator(".mjs-tile.hint").count() == 2, 5, "the hint's two tiles")
    t0 = time.time()
    board.wait_for_timeout(8500)
    assert board.locator(".mjs-tile.hint").count() == 2, "the halo went before 10 s"
    wait(lambda: board.locator(".mjs-tile.hint").count() == 0, 4, "the halo to go after 10 s")
    took = time.time() - t0
    assert 9 < took < 12, took
    board.wait_for_timeout(1300)
    assert board.evaluate(halo) == []
    print(f"hint halo: gone with an undo (fading), and alone after {took:.1f} s")


# The phone's socket kept (patched before its next message), so two undos can be sent back to back (E-198).
KEEP_SOCKET = """() => { const ws = WebSocket.prototype; ws.__send ??= ws.send;
  ws.send = function (d) { window.__mjws = this; return ws.__send.call(this, d); }; }"""
UNDO_TWICE = """async () => { const send = (seq) => window.__mjws.send(JSON.stringify({ v: 1, ch: "game", type: "intent", seq, payload: { name: "undo", payload: {} } }));
  send(90001); await new Promise((r) => setTimeout(r, 150)); send(90002); }"""


def quick_undo(board, d, T):
    """E-198: a second undo while the first is still coming back waits its turn: two pairs, about 0.5 s apart."""
    start = left(board)
    k = 0
    while (72 - left(board)) // 2 < 2:
        a, b = free_pairs(board)[0]
        n = left(board)
        T.tap(board, f'.mjs-tile[data-i="{a}"]')
        time.sleep(0.2)
        T.tap(board, f'.mjs-tile[data-i="{b}"]')
        wait(lambda: left(board) == n - 2, 5, "the pair taken")
        time.sleep(0.6)
        k += 1
    n = left(board)
    board.evaluate(RETURNS)
    d.evaluate(UNDO_TWICE)
    wait(lambda: left(board) == n + 4, 5, "two pairs back")
    board.wait_for_timeout(400)
    times = sorted(t for _, t in board.evaluate("() => window.__mjBack"))
    groups = []
    for t in times:
        if groups and t - groups[-1][-1] < 120:
            groups[-1].append(t)
        else:
            groups.append([t])
    assert [len(g) for g in groups] == [2, 2], f"two quick undos came back {groups}"
    gap = groups[1][0] - groups[0][0]
    assert 450 < gap < 700, f"the second undo's pair came {gap} ms after the first, not about 0.5 s"
    print(f"two quick undos: two pairs {round(gap)} ms apart (from {start} tiles, {k} pairs taken first)")


def deal_stats(board, d, T):
    """E-199: a new deal starts its counts from 0: after a hint, an undo and peeks, the phone's counts line and the
    board's status (with Peek on) show 0 hints, 0 undos, 0 peeks and 0:00 for the next deal."""
    a, b = free_pairs(board)[0]
    n = left(board)
    T.tap(board, f'.mjs-tile[data-i="{a}"]')
    time.sleep(0.2)
    T.tap(board, f'.mjs-tile[data-i="{b}"]')
    wait(lambda: left(board) == n - 2, 5, "the pair taken")
    confirm(d, "hint")
    confirm(d, "undo")
    wait(lambda: left(board) == n, 5, "the pair back")
    d.locator(".mjd-peek").click()
    d.wait_for_selector(".mjd-peek.on", timeout=5000)
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="visible", timeout=5000)
    counts = lambda: d.text_content(".mjd-counts")
    before = counts()
    assert re.search(r"[1-9]\d* hints · [1-9]\d* undos · [1-9]\d* peeks? · ", before), before
    assert board.text_content(".mjs-peeks") != "0 peeks", board.text_content(".mjs-peeks")
    d.locator('.mjd-solo-buttons [data-do="deal"]').click()
    d.locator(".mjd-ask-extra input").fill("4322")
    d.locator(".mjd-ask-extra select").select_option("pagoda")
    d.locator(".mjd-ask:not([hidden]) .mjd-yes").click()
    wait(lambda: "Deal #4322" in board.text_content(".mjs-status") and "Deal #4322" in d.text_content(".mjd-big"), 8, "deal #4322")
    wait(lambda: counts().startswith("0 pairs taken · 0 hints · 0 undos · 0:00"), 5, f"the phone's counts at 0 ({counts()})")
    assert "0 peeks" in d.text_content(".mjd-line-text"), d.text_content(".mjd-line-text")
    wait(lambda: board.text_content(".mjs-peeks") == "0 peeks", 5, "the board's peeks at 0")
    time.sleep(1.2)  # the clock stands until the first pair is taken
    assert board.text_content(".mjs-time") == "0:00", board.text_content(".mjs-time")
    T.shot(d, "solo-phone-new-deal-counts")
    T.shot(board, "solo-board-new-deal-status")
    print(f"new deal: counts from '{before}' to '{counts()}', board '{board.text_content('.mjs-status')}'")
    d.locator(".mjd-peek").click()
    d.wait_for_selector(".mjd-peek:not(.on)", timeout=5000)
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="hidden", timeout=5000)


def screencast(page):
    """Records the page (Chrome's screencast) until the returned function is called with a .webm path."""
    cdp = page.context.new_cdp_session(page)
    frames = []

    def frame(f):
        frames.append((f["metadata"]["timestamp"], f["data"], f["metadata"]))
        cdp.send("Page.screencastFrameAck", {"sessionId": f["sessionId"]})

    cdp.on("Page.screencastFrame", frame)
    cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 85, "maxWidth": 1280, "maxHeight": 720})

    def stop(path):
        cdp.send("Page.stopScreencast")
        cdp.detach()
        import base64, collections, subprocess, tempfile
        # (Chrome's first frames can come in another size while it settles: only the frames of the usual size are kept)
        def size(f):  # a JPEG's size from its SOF marker
            b, i = base64.b64decode(f[1]), 2
            while i < len(b) and b[i + 1] not in (0xC0, 0xC1, 0xC2):
                i += 2 + int.from_bytes(b[i + 2:i + 4], "big")
            return (int.from_bytes(b[i + 7:i + 9], "big"), int.from_bytes(b[i + 5:i + 7], "big")) if i < len(b) else None
        usual = collections.Counter(size(f) for f in frames).most_common(1)[0][0]
        frames[:] = [f for f in frames if size(f) == usual]
        with tempfile.TemporaryDirectory() as tmp:
            lines = []
            for k, (t, data, _) in enumerate(frames):
                name = os.path.join(tmp, f"{k:05d}.jpg")
                open(name, "wb").write(base64.b64decode(data))
                nxt = frames[k + 1][0] if k + 1 < len(frames) else t + 0.5
                lines += [f"file '{name}'", f"duration {max(0.001, nxt - t):.4f}"]
            lines.append(f"file '{name}'")
            open(os.path.join(tmp, "list.txt"), "w").write("\n".join(lines) + "\n")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"),
                            "-vf", "scale=1280:720,setsar=1,fps=30", "-c:v", "libvpx-vp9", "-b:v", "2M", path], check=True)
        print("recorded", path, len(frames), "frames")
    return stop


def no_win_and_undo(board, d, T):
    """E-197: off the way, the board's status bar says No win possible with the pairs to undo (and fits the centred bar);
    the phone's Undo of three pairs plays back on the board one pair at a time, about 0.5 s apart."""
    d.evaluate(KEEP_SOCKET)
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="visible", timeout=5000)
    start = left(board)
    k = 0
    # Off the way, then on until three pairs are to be undone (each pair taken off the way adds one).
    while not re.search(r"Undo ([3-9]|\d\d) pairs", d.inner_text(".mjd-offway button") if d.locator(".mjd-offway").count() else ""):
        pairs = free_pairs(board)
        assert pairs and k < start // 2, "no free pair left before three to undo"
        a, b = pairs[(7 * k) % len(pairs)]
        n = left(board)
        T.tap(board, f'.mjs-tile[data-i="{a}"]')
        time.sleep(0.2)
        T.tap(board, f'.mjs-tile[data-i="{b}"]')
        wait(lambda: left(board) == n - 2, 5, "the pair taken")
        time.sleep(0.6)
        k += 1
    steps = int(re.search(r"Undo (\d+) pairs", d.inner_text(".mjd-offway button")).group(1))
    text = board.inner_text(".mjs-pairs.noway")
    assert text == f"No win possible · undo {steps} pairs", text
    b = board.locator(".mjs-status").bounding_box()
    assert abs(b["x"] + b["width"] / 2 - 960) < 2, b
    assert b["width"] < 1000, f"the bar with the no-way text would not fit a turned board's side: {b}"
    time.sleep(0.3)
    T.shot(board, "solo-board-status-no-win")
    if SHOTS:
        board.screenshot(path=os.path.join(SHOTS, "board-status-no-win.png"))
        board.screenshot(path=os.path.join(SHOTS, "board-status-no-win-bar.png"), clip={"x": b["x"] - 30, "y": max(0, b["y"] - 16), "width": b["width"] + 60, "height": b["height"] + 32})
    board.evaluate(RETURNS)
    cast = screencast(board) if SHOTS else None
    d.locator(".mjd-offway button").click()
    wait(lambda: left(board) == n - 2 + 2 * steps, 5, f"{steps} pairs back")
    board.wait_for_timeout(400 + (900 if cast else 0))
    if cast:
        cast(os.path.join(SHOTS, f"undo-{steps}-pairs.webm"))
    back = board.evaluate("() => window.__mjBack")
    times = sorted(t for _, t in back)
    groups = []
    for t in times:
        if groups and t - groups[-1][-1] < 120:
            groups[-1].append(t)
        else:
            groups.append([t])
    assert [len(g) for g in groups] == [2] * steps, f"the pairs came back {groups}"
    gaps = [groups[i + 1][0] - groups[i][0] for i in range(steps - 1)]
    assert all(380 < g < 700 for g in gaps), f"the pairs came back {gaps} ms apart, not about 0.5 s"
    print(f"no win possible after {k} pairs: {text}; {steps} pairs back, {[round(g) for g in gaps]} ms apart")
    d.wait_for_selector(".mjd-offway", state="detached", timeout=5000)
    assert board.locator(".mjs-pairs.noway").count() == 0
    quick_undo(board, d, T)
    d.locator("[data-status-toggle]").click()
    board.wait_for_selector(".mjs-status", state="hidden", timeout=5000)
    confirm(d, "reset")
    wait(lambda: left(board) == start, 5, "reset puts every tile back")


def solo(browser):
    proc, T = table(PORT)
    try:
        board = open_board(browser, T, scale=2)
        d = T.phone(browser, "Klaus", 390, 844)
        settings_order(board, T)
        T.a("POST", "/game/settings", {"settings": {"layout": "pagoda", "seed": 4321}})
        d.click("#ready")
        time.sleep(0.4)
        T.a("POST", "/game/start")
        board.wait_for_selector(".mjs-tile")
        d.wait_for_selector(".mjd-solo")
        time.sleep(0.6)
        assert board.locator(".mjs-tile").count() == 72, board.locator(".mjs-tile").count()
        assert "Deal #4321" in board.text_content(".mjs-status"), board.text_content(".mjs-status")
        # The status on the board (E-185): hidden at first; a tap on the phone's status box shows it, a reload of the
        # board keeps it, another tap hides it.
        assert board.locator(".mjs-status").is_hidden(), "the status shows at the start"
        T.shot(board, "solo-board-status-off")
        d.locator("[data-status-toggle]").click()
        board.wait_for_selector(".mjs-status", state="visible", timeout=5000)
        d.wait_for_selector("[data-status-toggle].on", timeout=5000)
        time.sleep(0.3)
        T.shot(board, "solo-board-status-on")
        T.shot(d, "solo-phone-status-on")
        board.reload()
        board.wait_for_selector(".mjs-status", state="visible", timeout=15000)
        d.locator("[data-status-toggle]").click()
        board.wait_for_selector(".mjs-status", state="hidden", timeout=5000)
        d.wait_for_selector("[data-status-toggle]:not(.on)", timeout=5000)
        T.shot(board, "solo-board-start")
        T.check(d, "solo phone")
        T.shot(d, "solo-phone")
        music(board, d, T)
        phone_looks(board, d, T)
        status_centred(board, d, T)
        rules_sheet(T, d)
        peek(board, d, T)
        deselect(board, T)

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
        hint_halo(board, d, T)  # (with an undo: a pair back)
        assert left(board) == 68, "undo puts a pair back"
        confirm(d, "reset")
        wait(lambda: left(board) == 72, 5, "reset puts every tile back")
        T.shot(d, "solo-phone-after-reset")
        off_way(board, d, T)
        highlight(board, d, T)
        no_win_and_undo(board, d, T)
        deal_stats(board, d, T)

        # A new deal: another number and layout.
        d.locator('.mjd-solo-buttons [data-do="deal"]').click()
        d.locator(".mjd-ask-extra input").fill("777")
        d.locator(".mjd-ask-extra select").select_option("turtle")
        T.shot(d, "solo-phone-new-deal")
        d.locator(".mjd-ask:not([hidden]) .mjd-yes").click()
        wait(lambda: board.locator(".mjs-tile").count() == 144 and "Deal #777" in board.text_content(".mjs-status"), 8, "deal #777 on the turtle")
        time.sleep(0.5)
        T.shot(board, "solo-board-turtle")
        looks(board, T, [d], "solo", phone_tiles=False)
        # The phase-2 layouts (E-170), and a pair matched (it flies away).
        for n, layout, count in ((888, "dragon", 102), (999, "bridges", 134)):
            d.locator('.mjd-solo-buttons [data-do="deal"]').click()
            d.locator(".mjd-ask-extra input").fill(str(n))
            d.locator(".mjd-ask-extra select").select_option(layout)
            d.locator(".mjd-ask:not([hidden]) .mjd-yes").click()
            wait(lambda: board.locator(".mjs-tile").count() == count and f"Deal #{n}" in board.text_content(".mjs-status"), 8, f"deal #{n} on the {layout}")
            time.sleep(0.5)
            T.shot(board, f"solo-board-{layout}")
        confirm(d, "hint")
        wait(lambda: board.locator(".mjs-tile.hint").count() == 2, 5, "the hint's two tiles")
        for el in board.locator(".mjs-tile.hint").all():
            T.tap(board, f'.mjs-tile[data-i="{el.get_attribute("data-i")}"]')
        time.sleep(0.12)
        T.shot(board, "solo-board-match")
        wait(lambda: left(board) == 132, 5, "the pair taken")
        confirm(d, "giveUp")
        wait(lambda: T.a("GET", "/state")["phase"] == "finished", 10, "the game to end")
        summary = T.a("GET", "/state")["summary"]["text"]
        assert "gave up Bridges #999" in summary, summary
        print("solo:", summary)
        music_kept(board, d, T)
        board.close()
        d.context.close()
        return T.problems
    finally:
        proc.terminate()


PLATFORM = "#corners .corner, #lobby-button, #settings-button, #tools-button, #flip-button"
# Rectangles of the game's tiles that lie under a platform button (corner arrows, Lobby, gear, tools).
COVERED = """(sel) => { const plat = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
  const out = []; for (const e of document.querySelectorAll('.mjb-t, .mjb-stand, .mjb-stack:not([data-n="0"]), .mjb-compass')) {
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    for (const p of plat) if (r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top) out.push(e.className); }
  return out; }"""


# Pixels that differ between two screenshots (PNG bytes, base64), outside some boxes (screenshot coordinates).
PIXELS_DIFF = """async ([a, b, masks]) => { const load = async (s) => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
  const [x, y] = await Promise.all([load(a), load(b)]); const c = new OffscreenCanvas(x.width, x.height), g = c.getContext('2d');
  g.drawImage(x, 0, 0); const p = g.getImageData(0, 0, x.width, x.height).data; g.clearRect(0, 0, x.width, x.height); g.drawImage(y, 0, 0);
  const q = g.getImageData(0, 0, x.width, x.height).data; let n = 0, box = null;
  for (let j = 0; j < x.height; j++) for (let i = 0; i < x.width; i++) {
    if (masks.some((m) => i >= m.x && i < m.x + m.w && j >= m.y && j < m.y + m.h)) continue;
    const k = 4 * (j * x.width + i);
    if (Math.max(Math.abs(p[k] - q[k]), Math.abs(p[k + 1] - q[k + 1]), Math.abs(p[k + 2] - q[k + 2])) > 6) { n++; box ??= [i, j]; } }
  return { n, first: box }; }"""


def pull_steady(board, live, dst):
    """Klaus's bug (E-177): a pull from the wall starts, and nothing else on the board is drawn any differently. The
    middle of the board before and while the tile is held, apart from the stack pulled (it fades), the tile in the hand,
    and the seats' boxes that light up."""
    import base64
    clip = {"x": 500, "y": 120, "width": 920, "height": 840}
    s = live.bounding_box()
    x0, y0 = s["x"] + s["width"] / 2, s["y"] + s["height"] / 2
    board.mouse.move(x0, y0)
    time.sleep(0.3)
    a = base64.b64encode(board.screenshot(clip=clip)).decode()
    board.mouse.down()
    b = dst.bounding_box()
    for i in range(1, 7):
        board.mouse.move(x0 + (b["x"] + b["width"] / 2 - x0) * i / 40, y0 + (b["y"] + b["height"] / 2 - y0) * i / 40)
        time.sleep(0.02)
    time.sleep(0.5)
    after = base64.b64encode(board.screenshot(clip=clip)).decode()
    rects = board.evaluate("""() => [...document.querySelectorAll('.mjb-stack.pulling, .mjb-drag:not([hidden]), .mjb-box > div')]
      .map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }))""")
    masks = [{"x": r["x"] - clip["x"] - 30, "y": r["y"] - clip["y"] - 30, "w": r["w"] + 60, "h": r["h"] + 60} for r in rects]
    d = board.evaluate(PIXELS_DIFF, [a, after, masks])
    T4.shot(board, "board-pull-draw")
    assert d["n"] <= 12, f"starting a pull changed {d['n']} pixels elsewhere on the board (first at {d['first']})"
    for i in range(7, 41):
        board.mouse.move(x0 + (b["x"] + b["width"] / 2 - x0) * i / 40, y0 + (b["y"] + b["height"] / 2 - y0) * i / 40)
        time.sleep(0.012)
    board.mouse.up()
    print("pull from the wall: nothing else changed", d)


def drag_on_board(board, src, dst, steps=16, shot=None):
    """A finger on the board: from the middle of `src` to the middle of `dst` (locators), let go there."""
    a, b = src.bounding_box(), dst.bounding_box()
    x0, y0 = a["x"] + a["width"] / 2, a["y"] + a["height"] / 2
    x1, y1 = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    board.mouse.move(x0, y0)
    board.mouse.down()
    for i in range(1, steps + 1):
        board.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps)
        time.sleep(0.015)
    if shot:
        T4.shot(board, shot)
    board.mouse.up()


def plate(board, name):
    return board.locator(".mj-root .kit-plate", has_text=name).first


def hand_ids(d):
    return [t.get_attribute("data-tile") for t in d.locator(".mjd-hand .mjd-tile").all()]


def slot_ids(d):
    """The hand's places on the phone (E-178): a tile id or None for each of the 15."""
    return d.evaluate("() => [...document.querySelectorAll('.mjd-hand .mjd-slot')].map((c) => c.querySelector('.mjd-tile')?.dataset.tile ?? null)")


def hand_box(d):
    """Where the hand is and how large its places are: the same all game long (E-178)."""
    return d.evaluate("""() => { const h = document.querySelector('.mjd-hand').getBoundingClientRect(), c = document.querySelector('.mjd-slot').getBoundingClientRect();
      return [Math.round(h.x), Math.round(h.y), Math.round(h.width), Math.round(c.width), Math.round(c.height)]; }""")


def reorder(d):
    """Drag the tile in the first occupied place onto the fourth place after it: the two change places (E-178), nothing
    else moves, and it stays."""
    before = slot_ids(d)
    i = next(k for k, t in enumerate(before) if t is not None)
    j = i + 3
    cells = d.locator(".mjd-hand .mjd-slot")
    a, b = cells.nth(i).bounding_box(), cells.nth(j).bounding_box()
    d.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    d.mouse.down()
    for k in range(1, 13):
        d.mouse.move(a["x"] + a["width"] / 2 + (b["x"] - a["x"]) * k / 12, a["y"] + a["height"] / 2 + 3)
        time.sleep(0.02)
    T4.shot(d, f"phone-drag-{d.label}")
    d.mouse.up()
    want = list(before)
    want[i], want[j] = want[j], want[i]
    wait(lambda: slot_ids(d) == want, 5, "the tiles changed places")
    time.sleep(1.2)  # (the table has the places: another update keeps them)
    assert slot_ids(d) == want, (slot_ids(d), want)


def take_turn(board, d, seen):
    """One action on this phone (Klaus by pushing and pulling, Jo by tapping), if it has one. True if it acted."""
    klaus = d.label == "Klaus"
    if d.locator(".mjd-claim").count():
        if d.locator(".mjd-claim-buttons button.on").count():
            return False
        assert hand_box(d) == HAND_AT[d.label], f"{d.label}: the hand moved with the claim panel: {hand_box(d)} vs {HAND_AT[d.label]}"
        go = d.locator(".mjd-claim-buttons [data-claim-go]")
        if go.count():
            # Claim (E-183): the tile on the button is the discard; one claim is made at once, several open the choices.
            tid = go.locator("[data-claim-tile]").get_attribute("data-claim-tile")
            assert tid is not None
            assert d.inner_text(".mjd-claim-buttons [data-pass]").strip() == "Decline"
            if not seen["claimShot"]:
                T4.shot(d, f"phone-claim-{d.label}")
                seen["claimShot"] = True
            caption = go.inner_text()
            # Claim on the phone until a claimed set is laid down; then Klaus pulls one on the board, and the rest are
            # declined.
            if klaus and seen["claimSet"] and not seen["claimPulled"] and "Mahjong" not in caption and board.locator(".mjb-t.open.pull").count():
                drag_on_board(board, board.locator(".mjb-t.open.pull").first, plate(board, "Klaus"), shot="board-pull-claim")
                seen["claimPulled"] = True
                wait(lambda: d.locator(".mjd-claim-buttons button.on, .mjd-claim.pulled").count() > 0 or not d.locator(".mjd-claim").count(), 5, "the pulled claim on the phone")
                if d.locator(".mjd-claim.pulled").count():
                    T4.shot(d, "phone-claim-pulled")
                    d.locator('.mjd-claim-buttons [data-claim]').first.click()
                seen["claimed"] += 1
                return True
            if seen["claimSet"] and "Mahjong" not in caption:
                go = None
        if go is not None and go.count():
            sets = d.locator(".mjd-open .mjd-meld").count()
            go.click()
            seen["phoneClaims"] += 1
            wait(lambda: d.locator(".mjd-claim-buttons button.on, .mjd-claim.pulled").count() > 0 or not d.locator(".mjd-claim").count(), 5, "Claim answered or its choices open")
            if d.locator(".mjd-claim.pulled").count():
                if not seen.get("choicesShot"):
                    T4.shot(d, f"phone-claim-choices-{d.label}")
                    seen["choicesShot"] = True
                for sel in ['[data-claim="win"]', '[data-claim="kong"]', '[data-claim="pung"]', '[data-claim="chow"]']:
                    if d.locator(f".mjd-claim-buttons {sel}").count():
                        d.locator(f".mjd-claim-buttons {sel}").first.click()
                        break
            seen["claimed"] += 1
            if not klaus:
                seen["gap"] = None  # (a set laid down leaves places of its own)
            # The window closes; a claim that won lays its set down: on the phone and at the seat on the board.
            wait(lambda: not d.locator(".mjd-claim").count(), 25, "the claim window closed")
            time.sleep(0.6)
            if d.locator(".mjd-open .mjd-meld").count() > sets:
                assert board.locator(f'.mjb-seat .mjb-t.claimed').count() > 0, "the claimed set on the board"
                seen["claimSet"] = True
                if not seen.get("claimSetShot"):
                    T4.shot(d, f"phone-claimed-set-{d.label}")
                    T4.shot(board, "board-claimed-set")
                    seen["claimSetShot"] = True
            elif d.locator('.mjd-result').count():
                seen["claimSet"] = seen["claimSet"] or "win"
            return True
        assert d.inner_text(".mjd-claim-buttons [data-pass]").strip() == "Decline"
        hand_fits(d)
        d.locator(".mjd-claim-buttons [data-pass]").click()
        seen["passed"] += 1
        return True
    if klaus and not seen["reorderedOff"] and not d.locator(".mjd-hand.can").count() and not d.locator(".mjd-actions").count() and d.locator(".mjd-tile").count() >= 13:
        reorder(d)  # while the others play (E-177)
        seen["reorderedOff"] = True
        return True
    acts = d.locator(".mjd-actions")
    if acts.count() and d.locator('.mjd-actions [data-do="win"]').count():
        d.locator('.mjd-actions [data-do="win"]').click()
        seen["won"] = True
        return True
    if acts.count() and d.locator('.mjd-actions [data-do="draw"]').count():
        live = board.locator(".mjb-stack.pull")
        if klaus and seen["pulledDraws"] < 2 and live.count():
            n = d.locator(".mjd-tile").count()
            if not seen["pulledDraws"]:
                pull_steady(board, live.first, plate(board, "Klaus"))
            else:
                drag_on_board(board, live.first, plate(board, "Klaus"))
            wait(lambda: d.locator(".mjd-tile").count() == n + 1 or not d.locator('.mjd-actions [data-do="draw"]').count(), 5, "a tile drawn by pulling on the board")
            seen["pulledDraws"] += 1
        else:
            gap = seen.get("gap") if not klaus else None
            n = d.locator(".mjd-tile").count()
            d.locator('.mjd-actions [data-do="draw"]').click()
            if gap is not None:
                # The tile drawn lands in the place the discard left empty (E-178), nothing else moved.
                wait(lambda: d.locator(".mjd-tile").count() == n + 1, 5, "Jo's tile drawn")
                after = slot_ids(d)
                k, old = gap
                assert after[k] is not None and after[k] not in old, (k, old, after)
                assert [t for i, t in enumerate(after) if i != k] == [t for i, t in enumerate(old) if i != k], (old, after)
                T4.shot(d, "phone-gap-filled-Jo")
                seen["gapFilled"] = True
                seen["gap"] = None
        seen["drew"] += 1
        return True
    if d.locator(".mjd-hand.can").count():
        assert hand_box(d) == HAND_AT[d.label], f"{d.label}: the hand moved: {hand_box(d)} vs {HAND_AT[d.label]}"
        tiles = d.locator(".mjd-tile")
        n = tiles.count()
        assert n in (14, 11, 8, 5, 2), f"{d.label} discards from {n} tiles"
        t = d.locator(".mjd-tile.drawn") if d.locator(".mjd-tile.drawn").count() else tiles.nth(n - 1)
        tid = t.get_attribute("data-tile")
        before = board.locator(".mjb-seat .mjb-slot").count()
        if klaus:
            if not seen["reordered"] and n == 14:
                reorder(d)
                seen["reordered"] = True
                return True
            if not seen["slingShot"]:
                T4.check(d, f"{d.label} on turn")
                T4.shot(d, f"phone-turn-{d.label}")
            sling(d, d.locator(f'.mjd-tile[data-tile="{tid}"]'), ".mjd-hand")
            if not seen["slingShot"]:
                time.sleep(0.15)
                T4.shot(board, "board-sling-landing")
                seen["slingShot"] = True
            wait(lambda: board.locator(f'.mjb-seat .mjb-t[data-tile="{tid}"]:not(.landing)').count() == 1, 6, "the slung tile on the board")
            seen["slung"] += 1
        else:
            if not seen.get("gapMade"):
                # Once, a tile from the middle of the hand: its place stays empty (E-178).
                t = tiles.nth(1)
                tid = t.get_attribute("data-tile")
            t.click()  # pick
            d.locator(f'.mjd-tile.sel[data-tile="{tid}"]').wait_for(timeout=3000)
            if not seen["pickShot"]:
                T4.check(d, f"{d.label} on turn")
                T4.shot(d, f"phone-turn-{d.label}")
                seen["pickShot"] = True
            k = slot_ids(d).index(tid)
            d.locator(f'.mjd-tile[data-tile="{tid}"]').click()  # and again: discard
            if not seen.get("gapMade"):
                wait(lambda: slot_ids(d)[k] is None, 5, "the discard's place left empty")
                T4.shot(d, "phone-gap-Jo")
                seen["gapMade"] = True
                seen["gap"] = (k, slot_ids(d))
        seen["discarded"] += 1
        return True
    return False


T4 = None
HAND_AT = {}


def facings(board, T):
    """The board in all four facings: screenshots, and no tile under a platform button."""
    for face in ("east", "north", "west", "south"):
        board.click(f"#corners .corner[data-face={face}]")
        wait(lambda: T.a("GET", "/state")["gameFacing"] == face, 5, f"the game to face {face}")
        time.sleep(0.8)
        T.shot(board, f"board-facing-{face}")
        covered = board.evaluate(COVERED, PLATFORM)
        assert not covered, f"facing {face}: under a platform button: {covered}"


# A busy last part of a hand, drawn by the game's own board module over the running game (its own root hidden): the
# most a seat can have in front of it (E-177), long names, a badge on a plate, at the board's facing.
WORST = """async ([rot, front]) => {
  const { mount } = await import('/games/mahjong/board.js');
  const kit = await import('/shared/board-kit.js');
  const real = document.querySelector('.mj-root:not(.mj-worst .mj-root)');
  const layer = real.parentElement;
  real.style.display = 'none';
  const host = document.createElement('div'); host.className = 'mj-worst'; host.style.cssText = 'position:absolute;inset:0';
  layer.appendChild(host);
  const edges = ['south', 'west', 'north', 'east'];
  const names = ['Player 1 with a long name', 'Cleo (AI)', 'Noah (AI)', 'Anna (AI)'];
  let id = 0; const ids = (n) => Array.from({ length: n }, () => id++ % 136);
  const kong = (concealed) => { const t = ids(4); return { type: 'kong', kind: t[0] >> 2, concealed, tiles: t, from: concealed ? null : 1, claimed: concealed ? null : t[2] }; };
  const pung = () => { const t = ids(3); return { type: 'pung', kind: t[0] >> 2, concealed: false, tiles: t, from: 2, claimed: t[1] }; };
  const seat = (s, discards, melds, bonus) => ({ seat: s, name: names[s], wind: (s + 1) % 4, count: 14 - 3 * melds.length - (s === 0 ? 0 : 1), melds,
    bonus: Array.from({ length: bonus }, (_, i) => 136 + ((s * 2 + i) % 8)), discards: ids(discards), score: [1284, -96, -544, -644][s] });
  const players = { 0: seat(0, 30, [kong(true), kong(false), kong(false), kong(false)], 7), 1: seat(1, 26, [pung(), pung(), kong(false)], 5),
    2: seat(2, 24, [pung(), pung()], 3), 3: seat(3, 25, [kong(false), pung(), pung(), pung()], 6) };
  const view = { mode: 'hk', v: 300, phase: 'claim', order: [0, 3, 2, 1], handNo: 4, prevailing: 0, dealer: 2, dice: [3, 5], turn: 3, needDraw: false,
    wall: 6, dead: 12, players, window: { kind: 'discard', tile: players[3].discards.at(-1), from: 3 }, lastDiscard: { seat: 3, tile: players[3].discards.at(-1) },
    last: null, length: 'east', limit: 10, minFaan: 1, claimSeconds: 8, over: false };
  const info = { players: edges.map((e, s) => ({ id: 'p' + s, name: names[s], kind: s ? 'ai' : 'human', location: 'local', seat: s, connected: true, ready: true, color: ['#ffd23f', '#4fc3f7', '#ef5350', '#66bb6a'][s] })),
    seatColors: {}, seatEdges: edges, seatPositions: kit.seatPositions(edges), frontEdge: front, rotation: rot, controlSeats: [], boardControl: true,
    settings: {}, prefs: {}, timers: { claim: Date.now() + 6000 }, now: Date.now(), receivedAt: Date.now(), over: false, sound: false };
  const ctx = { gameId: 'mahjong', assetUrl: (p) => '/games/mahjong/assets/' + p, act: async () => ({ ok: false }), skipTimer: async () => ({ ok: false }) };
  const m = mount(host, ctx);
  m.update(view, [], info);
  window.__worst = () => { m.destroy(); host.remove(); real.style.display = ''; };
}"""
# Tiles and plates of the worst case that meet each other, the compass, the wall or a platform button.
WORST_OVERLAPS = """() => { const root = document.querySelector('.mj-worst');
  const box = (e) => e.getBoundingClientRect();
  const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const tiles = [...root.querySelectorAll('.mjb-seat .mjb-slot > *')].map((e) => ({ e, r: box(e), what: e.className }));
  const plates = [...root.querySelectorAll('.kit-plate')].map((e) => ({ e, r: box(e), what: 'plate ' + e.textContent.trim().slice(0, 12) }));
  const badges = [...root.querySelectorAll('.mjb-badge')].map((e) => ({ e, r: box(e), what: 'badge' }));
  const fixed = [...root.querySelectorAll('.mjb-compass, .mjb-stack:not([data-n="0"])')].map((e) => ({ e, r: box(e), what: e.className }));
  const plat = [...document.querySelectorAll('#corners .corner, #lobby-button, #settings-button, #tools-button, #flip-button')].filter((e) => e.offsetParent).map((e) => ({ r: box(e), what: e.id || e.className }));
  const out = []; const all = [...tiles, ...plates, ...badges];
  for (let i = 0; i < all.length; i++) {
    const a = all[i];
    if (a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight) out.push(a.what + ' off the board');
    for (const p of [...plat, ...fixed]) if (meet(a.r, p.r)) out.push(a.what + ' meets ' + p.what);
    for (const b of all.slice(i + 1)) {
      if ((a.what === 'badge' && b.what.startsWith('plate')) || (b.what === 'badge' && a.what.startsWith('plate'))) continue;
      if (meet(a.r, b.r)) out.push(a.what + ' meets ' + b.what);
    } }
  return { problems: out.slice(0, 20), tiles: tiles.length }; }"""


def worst_case(board, T):
    """The busiest a seat can be (E-177), in all four facings: nothing meets anything, nor a platform button."""
    for face, rot in (("east", -90), ("north", 180), ("west", 90), ("south", 0)):
        board.click(f"#corners .corner[data-face={face}]")
        wait(lambda: T.a("GET", "/state")["gameFacing"] == face, 5, f"the game to face {face}")
        time.sleep(0.5)
        board.evaluate(WORST, [rot, face])
        time.sleep(0.8)
        T.shot(board, f"board-worst-{face}")
        r = board.evaluate(WORST_OVERLAPS)
        board.evaluate("() => window.__worst()")
        assert r["tiles"] > 150, r
        assert not r["problems"], f"facing {face}: {r['problems']}"


def themed_buttons(board):
    """The seat plates in the board's plaque (E-179); the Lobby button in the background's style (E-187)."""
    src = board.locator(".mj-root .kit-plate").first.evaluate("(e) => getComputedStyle(e).borderImageSource")
    assert "plaque.webp" in src, f"the plates: {src}"
    url = board.locator(".mj-root").evaluate("(e) => getComputedStyle(e).getPropertyValue('--mj-plaque')")
    path = re.search(r'url\("?([^")]+)', url).group(1)
    assert board.evaluate("(u) => fetch(u).then((r) => r.ok)", path), f"the plaque picture {url}"
    assert "plaque.webp" not in board.locator("#lobby-button").evaluate("(e) => getComputedStyle(e).borderImageSource")
    lobby_look(board)


LOBBY_ORNAMENT = {"lantern": "plum.webp", "bamboo": "bamboo.webp", "lacquer": "cloud.webp", "ink": "ink.webp"}


def lobby_look(board, shot=None):
    """The Lobby button's look on the background shown (E-187): its colours, border and ornament (fetched), and a
    close-up of it on the board. Returns the look, to compare between backgrounds."""
    bg = board.locator(".mj-root").get_attribute("data-background")
    btn = board.locator("#lobby-button")
    btn.wait_for(state="visible")
    look = btn.evaluate("""(e) => { const s = getComputedStyle(e);
      return { image: s.backgroundImage, color: s.backgroundColor, fg: s.color, border: s.borderTopColor + ' ' + s.borderTopWidth, radius: s.borderTopLeftRadius }; }""")
    orn = LOBBY_ORNAMENT.get(bg)
    if orn:
        assert f"lobby/{orn}" in look["image"], f"{bg}: the Lobby button's ornament {look['image']}"
        u = re.search(r'url\("?([^")]+)', look["image"]).group(1)
        assert board.evaluate("(u) => fetch(u).then((r) => r.ok)", u), f"{bg}: the ornament {u}"
    else:
        assert "lobby/" not in look["image"], f"{bg}: {look['image']}"
    if shot:
        r = btn.bounding_box()
        x, y = max(r["x"] - 50, 0), max(r["y"] - 36, 0)
        board.screenshot(path=os.path.join(OUT, f"{shot}.png"), clip={"x": x, "y": y, "width": r["width"] + 100, "height": r["height"] + 72})
    return json.dumps(look, sort_keys=True)


def panel_looks(board, T):
    """The result panel in the style of the background shown (E-282): a look of its own on each, its pictures fetched,
    and the panel inside the board."""
    root = board.locator(".mj-root")
    shown = root.get_attribute("data-background")
    seen = {}
    for b in BACKGROUNDS:
        root.evaluate("(e, b) => (e.dataset.background = b)", b)
        look = board.locator(".mjb-panel").evaluate("""(e) => { const s = getComputedStyle(e), h = getComputedStyle(e.querySelector('h2'));
          return { image: s.backgroundImage, frame: s.borderImageSource, border: s.borderTopColor + s.borderTopWidth, color: s.backgroundColor, fg: s.color, head: h.color }; }""")
        for u in re.findall(r'url\("?([^")]+)', look["image"] + look["frame"]):
            assert board.evaluate("(u) => fetch(u).then((r) => r.ok)", u), f"{b}: the panel's picture {u}"
        if b in PICTURES:
            assert f"bg/{b}.webp" in look["image"], f"{b}: the panel is not made of its background: {look['image']}"
        box = board.locator(".mjb-panel").bounding_box()
        assert box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= 1920 and box["y"] + box["height"] <= 1080, f"{b}: the panel {box}"
        board.wait_for_timeout(150)
        T.shot(board, f"board-panel-{b}")
        seen[b] = json.dumps(look, sort_keys=True)
    assert len(set(seen.values())) == len(BACKGROUNDS), f"two backgrounds share a panel: {seen}"
    root.evaluate("(e, b) => (e.dataset.background = b)", shown)


def claim_time(board, T):
    """The time to claim changes during the game in the board's gear (E-178): the gear shows the table's new time."""
    gear_pick(board, "Time to claim a discard", "8 seconds")
    time.sleep(0.6)
    board.click("#settings-button")
    row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(r"^\s*Time to claim"))
    row.wait_for()
    chosen = row.locator("select").evaluate("(s) => s.selectedOptions[0].textContent.trim()")
    assert chosen == "8 seconds", chosen
    board.click(".overlay.settings [data-close-overlay]")


def hand_fits(d):
    """The hand on the phone (E-177, E-178): its places all on screen without scrolling."""
    r = d.evaluate("""() => { const t = [...document.querySelectorAll('.mjd-hand .mjd-tile')].map((e) => e.getBoundingClientRect());
      return { w: Math.min(...t.map((x) => x.width)), bottom: Math.max(...t.map((x) => x.bottom)), rows: new Set(t.map((x) => Math.round(x.top))).size, n: t.length, h: innerHeight }; }""")
    assert r["bottom"] <= r["h"], f"{d.label}: the hand goes below the screen: {r}"
    return r


DESIGNS = ["ivory", "jade", "lacquer", "clear"]
BACKGROUNDS = ["jade", "lantern", "bamboo", "lacquer", "ink", "plain"]
PICTURES = BACKGROUNDS[:5]  # what Random draws from (E-182)
NAMES = {"ivory": "Ivory", "jade": "Jade", "lacquer": "Lacquer", "clear": "Clear"}
BG_NAMES = {"jade": "Jade felt", "lantern": "Lantern night", "bamboo": "Bamboo mat", "lacquer": "Red lacquer", "ink": "Ink mountains", "plain": "Plain"}


def gear_pick(board, row_label, option):
    """The board's gear: pick an option of one of the game's own items (a pulldown), then close the window."""
    board.click("#settings-button")
    row = board.locator(".overlay.settings .game-settings .row", has_text=re.compile(rf"^\s*{row_label}"))
    row.wait_for()
    row.locator("select").select_option(label=option)
    board.click(".overlay.settings [data-close-overlay]")


def looks(board, T, phones, prefix, designs=DESIGNS, backgrounds=BACKGROUNDS, phone_tiles=True):
    """The gear's Tiles and Background (E-170, E-171): the board and the phones change at once, the choice is kept in
    the game's data (a reload shows it); every design and background shot."""
    board.click("#settings-button")
    board.locator(".overlay.settings .game-settings .row", has_text="Background").wait_for()
    T.shot(board, f"{prefix}-gear")
    board.click(".overlay.settings [data-close-overlay]")
    for d in designs:
        gear_pick(board, "Tiles", NAMES[d])
        wait(lambda: board.locator(f".mj-root[data-design={d}]").count() == 1, 5, f"the {d} tiles")
        if d != "clear":
            wait(lambda: board.locator(f'.mj-tile-img[style*="tiles/{d}.webp"]').count() > 0, 5, f"{d} pictures on the board")
            assert board.evaluate(f"() => fetch('/games/mahjong/assets/tiles/{d}.webp').then((r) => r.ok)"), f"the {d} sheet"
        for ph in phones:
            if d != "clear" and phone_tiles:
                wait(lambda: ph.locator(f'.mj-tile-img[style*="tiles/{d}.webp"]').count() > 0, 5, f"{d} tiles on {ph.label}'s phone")
        time.sleep(0.5)
        T.shot(board, f"{prefix}-design-{d}")
        for ph in phones:
            T.shot(ph, f"{prefix}-phone-design-{d}")
    gear_pick(board, "Tiles", NAMES["ivory"])
    # Random (E-182), the default: the background the game drew, the same after choosing another and Random again.
    drawn = board.locator(".mj-root").get_attribute("data-background")
    assert board.locator(".mj-root").get_attribute("data-background-choice") == "random"
    assert drawn in PICTURES, drawn
    lobby = {}
    for b in backgrounds:
        gear_pick(board, "Background", BG_NAMES[b])
        wait(lambda: board.locator(f".mj-root[data-background={b}]").count() == 1, 5, f"the {b} background")
        time.sleep(0.6)
        T.shot(board, f"{prefix}-background-{b}")
        lobby[b] = lobby_look(board, f"{prefix}-lobby-{b}")
    # The Lobby button follows the background (E-187): a look of its own on each.
    assert len(set(lobby.values())) == len(backgrounds), f"the Lobby button looks the same on two backgrounds: {lobby}"
    gear_pick(board, "Background", "Random")
    wait(lambda: board.locator(f".mj-root[data-background-choice=random][data-background={drawn}]").count() == 1, 5, "Random's background again")
    time.sleep(0.3)
    assert lobby_look(board) == lobby[drawn], "the Lobby button doesn't follow Random's background"
    gear_pick(board, "Background", BG_NAMES["lantern"])
    board.reload()
    board.wait_for_selector(".mj-root[data-background=lantern]", timeout=15000)
    gear_pick(board, "Background", BG_NAMES["jade"])
    wait(lambda: board.locator(".mj-root[data-background=jade]").count() == 1, 5, "the jade background again")


def hidden_counts(board):
    return sorted(int(n) for n in board.locator(".mjb-hidden").evaluate_all("els => els.map(e => e.dataset.n)"))


def discards_on_board(board):
    return board.locator(".mjb-seat .mjb-t[data-tile]").count()


DEAL_WATCH = """() => { window.__deal = []; window.__dealSeen = {}; new MutationObserver(() => { const r = document.querySelector('.mj-root');
  const on = !!r && r.classList.contains('mjb-dealing'); const l = window.__deal, seen = window.__dealSeen;
  if (!l.length || l[l.length - 1][0] !== on) l.push([on, performance.now()]);
  for (const [k, sel] of [['break', '.mjb-stack.break'], ['rolling', '.mjb-dice.rolling'], ['flying', '.sling-flight .mjb-dealfly']]) if (document.querySelector(sel)) seen[k] = (seen[k] || 0) + 1;
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); }"""


def deal_took(board):
    """How long the board's deal class stayed on (s), from the watcher DEAL_WATCH put on the board."""
    log = board.evaluate("() => window.__deal")
    on = [t for o, t in log if o]
    off = [t for o, t in log if not o and on and t > on[0]]
    return (off[0] - on[0]) / 1000 if on and off else None


def dealt_right(board):
    """After the deal: 13, 13, 13 and 14 hidden tiles, or the dealer (an AI player, waiting for the deal) has discarded."""
    c, n = hidden_counts(board), discards_on_board(board)
    assert c == [13, 13, 13, 14] or (c == [13, 13, 13, 13] and n == 1), (c, n)


def deal_shown(board, decks, T):
    """E-194: the deal at the start of the hand, on the board and the phones, sampled as it goes."""
    board.wait_for_selector(".mj-root.mjb-dealing", timeout=10000)
    t0 = time.time()
    full, flights, held = [], 0, True
    phone = {d.label: [] for d in decks}
    shots = [(1.0, "board-deal-dice"), (2.6, "board-deal-blocks"), (4.6, "board-deal-late")]
    while board.locator(".mj-root.mjb-dealing").count() and time.time() - t0 < 12:
        full.append(board.locator('.mjb-stack[data-n="2"]').count())
        flights = max(flights, board.locator(".sling-flight .mjb-dealfly").count())
        assert discards_on_board(board) == 0, "a discard during the deal"
        for d in decks:
            if d.locator(".mjd-hand.dealing").count():
                phone[d.label].append(d.locator(".mjd-tile").count())
                held = held and d.locator(".mjd-actions button, .mjd-line.on").count() == 0
        if shots and time.time() - t0 >= shots[0][0]:
            name = shots.pop(0)[1]
            T.shot(board, name)
            if SHOTS:
                board.screenshot(path=os.path.join(SHOTS, f"{name}.png"))
            if name != "board-deal-dice":
                for d in decks:
                    T.shot(d, f"phone-{name[6:]}-{d.label}")
                    if SHOTS:
                        d.screenshot(path=os.path.join(SHOTS, f"phone-{name[6:]}-{d.label}.png"))
        time.sleep(0.08)
    time.sleep(0.1)
    took = deal_took(board)
    print(f"the deal took {took:.1f} s on the board; stacks full: {full[0]} → {full[-1]}; flights at once: {flights}; phones: {phone}")
    assert full and took is not None and 6 < took < 8.5, f"the deal took {took} s"
    assert full[0] >= 66 and full[-1] <= 46, (full[0], full[-1])
    assert all(a >= b for a, b in zip(full, full[1:])), f"the wall grew during the deal: {full}"
    seen = board.evaluate("() => window.__dealSeen")
    assert flights > 0 and seen.get("break") and seen.get("rolling") and seen.get("flying"), (flights, seen)
    assert held, "a phone offered a move during the deal"
    for d in decks:
        seen = phone[d.label]
        assert seen and min(seen) < 13 and any(n in (4, 8, 12) for n in seen), f"{d.label} revealed {seen}"
        assert seen == sorted(seen), f"{d.label}'s tiles went back: {seen}"
    for d in decks:
        wait(lambda: not d.locator(".mjd-hand.dealing").count(), 4, f"{d.label}'s deal over")
        assert d.locator(".mjd-tile").count() in (13, 14)
    dealt_right(board)
    assert board.locator(".sling-flight .mjb-dealfly").count() == 0


def deal_reduced(browser):
    """E-194 with reduced motion on the board, one phone and three AI players: the deal in about a second with nothing
    flying, the AI players playing on (nobody stuck), the phone's hand revealed."""
    proc, T = table(PORT + 2)
    try:
        board = browser.new_page(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
        watch(board, "board")
        board.goto(T.base + "/board/")
        board.wait_for_selector("button.tile")
        d = T.phone(browser, "Ann", 390, 844)
        for _ in range(3):
            T.a("POST", "/ai", {})
        board.evaluate(DEAL_WATCH)
        T.start_game(board, "mahjong", [d], {"length": "hand", "claimSeconds": "3", "seed": 77})
        board.wait_for_selector(".mj-root.mjb-dealing-short", timeout=10000)
        t0, flights = time.time(), 0
        while board.locator(".mj-root.mjb-dealing").count() and time.time() - t0 < 6:
            flights = max(flights, board.locator(".sling-flight .mjb-dealfly").count())
            assert discards_on_board(board) == 0, "a discard during the deal"
            time.sleep(0.03)
        time.sleep(0.2)
        took = deal_took(board)
        assert took is not None and 0.8 < took < 1.5 and flights == 0 and not board.evaluate("() => window.__dealSeen").get("flying"), (took, flights)
        dealt_right(board)
        T.shot(board, "board-deal-reduced")
        wait(lambda: d.locator(".mjd-tile").count() in (13, 14) and not d.locator(".mjd-hand.dealing").count(), 10, "the phone's hand revealed")
        # The AI players play on; Ann draws, discards and declines when it is her turn.
        end = time.time() + 120
        while time.time() < end and discards_on_board(board) < 8 and T.a("GET", "/state")["phase"] != "finished":
            try:
                if d.locator(".mjd-claim [data-pass]").count():
                    d.locator(".mjd-claim [data-pass]").first.click()
                elif d.locator('[data-do="win"]').count():
                    d.locator('[data-do="win"]').first.click()
                elif d.locator('[data-do="draw"]').count():
                    d.locator('[data-do="draw"]').first.click()
                elif d.locator(".mjd-hand.can .mjd-tile").count():
                    t = d.locator(".mjd-hand.can .mjd-tile").last
                    t.click()
                    t.click()
            except Exception as e:  # the view moved on under a tap
                if "Timeout" not in type(e).__name__ and "detached" not in str(e):
                    raise
            time.sleep(0.3)
        n = discards_on_board(board)
        assert n >= 8 or T.a("GET", "/state")["phase"] == "finished", f"the game got stuck after {n} discards"
        print(f"reduced motion: the deal took {took:.1f} s; {n} discards after it")
        board.close()
        d.context.close()
        return T.problems
    finally:
        proc.terminate()


def deal_video(browser, out):
    """The board's deal recorded (MJ_VIDEO): one phone and three AI players, until a moment after the deal."""
    proc, T = table(PORT + 3)
    try:
        ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, record_video_dir=out, record_video_size={"width": 1280, "height": 720})
        board = ctx.new_page()
        watch(board, "board")
        board.goto(T.base + "/board/")
        board.wait_for_selector("button.tile")
        d = T.phone(browser, "Ann", 390, 844)
        for _ in range(3):
            T.a("POST", "/ai", {})
        T.start_game(board, "mahjong", [d], {"length": "hand", "seed": 2024})
        board.wait_for_selector(".mj-root.mjb-dealing", timeout=10000)
        board.wait_for_selector(".mj-root.mjb-dealing", state="detached", timeout=12000)
        time.sleep(2.5)
        path = board.video.path()
        ctx.close()
        d.context.close()
        print(f"the deal's video: {path}")
    finally:
        proc.terminate()


def four(browser):
    global T4
    proc, T = table(PORT + 1)
    T4 = T
    try:
        board = open_board(browser, T)
        decks = [T.phone(browser, "Klaus", 390, 844), T.phone(browser, "Jo", 360, 640)]
        T.a("POST", "/ai", {})
        T.a("POST", "/ai", {})
        board.evaluate(DEAL_WATCH)
        T.start_game(board, "mahjong", decks, {"length": "hand", "claimSeconds": "3", "seed": 2024})
        deal_shown(board, decks, T)
        for d in decks:
            d.wait_for_selector(".mjd-tile")
        board.wait_for_selector(".mjb-compass")
        time.sleep(1.0)
        T.shot(board, "board-start")
        # E-192: no yellow turn bar in front of the seat whose turn it is; the plate's own highlight shows it.
        assert board.locator(".mjb-lamp").count() == 0
        if SHOTS:
            board.screenshot(path=os.path.join(SHOTS, "four-board-no-turn-bar.png"))
        assert board.locator(".mj-root .kit-plate").count() == 4, "four seat plates"
        assert board.locator(".mjb-stack").count() == 72, board.locator(".mjb-stack").count()
        assert board.locator(".mjd-tile").count() == 0, "the board shows a hand"
        for d in decks:
            n = d.locator(".mjd-tile").count()
            assert n in (13, 14), f"{d.label} shows {n} tiles"
            T.check(d, f"{d.label} at the start")
            T.shot(d, f"phone-start-{d.label}")
        for d in decks:
            r = hand_fits(d)
            HAND_AT[d.label] = hand_box(d)
            assert d.locator(".mjd-hand .mjd-slot").count() == 15
            print(f"{d.label}'s hand: tiles {r['w']:.0f} px wide, 15 places in rows of 5")
        facings(board, T)
        themed_buttons(board)
        worst_case(board, T)
        claim_time(board, T)
        gear_pick(board, "Time to claim a discard", "3 seconds")
        looks(board, T, decks, "board")
        themed_buttons(board)  # still, after the worst case's board came and went
        seen = {"claimShot": False, "pickShot": False, "slingShot": False, "claimPulled": False, "pulledDraws": 0, "reordered": False, "reorderedOff": False, "slung": 0,
                "claimed": 0, "passed": 0, "drew": 0, "discarded": 0, "won": False, "panel": False, "phoneClaims": 0, "claimSet": False}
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
                    if take_turn(board, d, seen):
                        acted = True
                        time.sleep(0.25)
                except Exception as e:  # the view moved on under a tap: look again
                    if "Timeout" not in type(e).__name__ and "detached" not in str(e) and "the slung tile" not in str(e) and "pulling" not in str(e):
                        raise
            if not acted:
                time.sleep(0.15)
            if seen["discarded"] == 6 and not seen.get("midShot"):
                seen["midShot"] = True
                T.shot(board, "board-play")
        time.sleep(0.8)
        T.shot(board, "board-final")
        seen["panel"] = seen["panel"] or board.locator(".mjb-panel:not([hidden])").count() > 0
        panel_looks(board, T)
        st = T.a("GET", "/state")
        assert st["phase"] == "finished", f"the game did not finish (phase {st['phase']})"
        assert seen["drew"] > 0 and seen["discarded"] > 0, seen
        assert seen["slung"] > 0, f"no tile was pushed off the phone: {seen}"
        assert seen["pulledDraws"] > 0, f"no tile was drawn by pulling on the board: {seen}"
        assert seen["reordered"], "the hand was never rearranged"
        assert seen["reorderedOff"], "the hand was never rearranged while the others played"
        assert seen.get("gapMade"), "no discard left its place empty"
        assert seen["panel"], "no result panel on the board"
        assert seen["phoneClaims"] > 0, f"Claim was never pressed on a phone: {seen}"
        assert seen["claimSet"], f"no claim pressed on a phone laid its set down: {seen}"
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
        problems += deal_reduced(browser)
        if os.environ.get("MJ_VIDEO"):
            deal_video(browser, os.environ["MJ_VIDEO"])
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
