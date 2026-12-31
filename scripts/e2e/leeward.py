"""Browser check for Leeward on a real games-service Table Host: the board and two phones (390 and 320 px wide) play with
an AI player, partly by touch on the board, partly on the phones.

  - the table chooses who begins, and nothing gives it away before the light has stopped;
  - a tile is dragged from the hand to a place, to another one, and once more after it was laid, on the board and on a phone;
  - the map turns by the board's buttons only, and every place shows whole;
  - no browser console error on any page;
  - the tile tried on a phone shows on the board at the same place, and the other way round;
  - the map moves in one motion: on every frame it goes on from the frame before, also while it turns and shrinks;
  - every banner stands on its tile, upright;
  - the small map shows when the map no longer fits, and a tap on it goes there;
  - the phone keeps to its width, nothing sticks out.

  python3 scripts/e2e/leeward.py out/ [seconds]
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, join_deck, start_table, table_api, wait, watch  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
SECONDS = int(sys.argv[2]) if len(sys.argv) > 2 else 45
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8097"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "k"
a = table_api(BASE, KEY)
# The map's place, turn and size on every frame (at the frame's own time, which the map moves by), and how far it went between two.
FILM = """() => { window.film = []; const w = document.querySelector('.cq-world'); const f = (now) => { if (w.isConnected) { const m = new DOMMatrix(getComputedStyle(w).transform); film.push([now, Math.hypot(m.a, m.b), Math.atan2(m.b, m.a) * 180 / Math.PI]); } requestAnimationFrame(f); }; requestAnimationFrame(f); }"""
# (The film may look before the map moves in a frame: then it sees the way of the frame before, so the longer of the two counts.)
JUMPS = """() => { let turn = 0, grow = 0; for (let i = 2; i < film.length; i++) { const dt = Math.max(16, film[i][0] - film[i - 1][0], film[i - 1][0] - film[i - 2][0]) / 16; let d = Math.abs(film[i][2] - film[i - 1][2]); d = Math.min(d, 360 - d); turn = Math.max(turn, d / dt); grow = Math.max(grow, Math.abs(film[i][1] / film[i - 1][1] - 1) / dt); } return { frames: film.length, turn, grow, sizes: [...new Set(film.map((x) => Math.round(x[1] * 150)))].length }; }"""
WIDE = """() => [...document.querySelectorAll('.cqd > *, .cqd-bar button, .cqd-houses > div')].filter((e) => e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className + e.textContent.slice(0, 20)).concat(document.documentElement.scrollWidth > innerWidth ? ['the page scrolls sideways'] : [])"""


# Without WebGL the painter paints the water: quicker on a computer without a graphics card (leeward_life.py looks at the moving sea).
NO_GL = ["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis"]
CARRIED = "() => document.querySelectorAll('.cq-carried').length"
WHERE = "(at) => { const [x, y] = at.split(',').map(Number), w = document.querySelector('.cq-world'), r = w.parentElement.getBoundingClientRect(), p = new DOMPoint(x * 150, y * 150).matrixTransform(new DOMMatrix(getComputedStyle(w).transform)); return [r.x + p.x, r.y + p.y]; }"


def patched(page, glob, *swaps, more=""):
    """The page gets the file with each (old, new) put in, and `more` at its end. A text that is no longer there is an error:
    else the check would silently look at something else."""
    def go(r):
        x = r.fetch()
        t = x.text()
        for old, new in swaps:
            if old not in t:
                errors.append(f"{glob}: nothing to patch: {old[:60]}")
            t = t.replace(old, new)
        r.fulfill(response=x, body=t + more)
    page.route(glob, go)


middle = lambda e: (lambda b: (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2))(e.bounding_box())
state = lambda page: page.locator(".cq-aim:not([hidden]) img").count()


def start(board):
    """Who begins: a tap on a player's box chooses, another goes back to chance; then the light runs round the seats."""
    board.locator(".cq-bar [data-start]").wait_for()
    plate = board.locator(".kit-plate").nth(1)
    plate.click()
    board.locator(".cq-bar [data-chance]").wait_for()
    assert "begins" in plate.inner_text(), "the box doesn't say who begins"
    board.screenshot(path=f"{OUT}/board-start.png")
    plate.click()
    board.locator(".cq-bar [data-chance]").wait_for(state="hidden")
    board.click(".cq-bar [data-start]")
    # Until the light has stopped nothing gives the house away: no tile on the map or in hand, no name (E-327).
    told = lambda: board.evaluate("() => [document.querySelectorAll('.cq-aim:not([hidden]) img, .cq-tilebox img').length, document.querySelector('.cq-who').textContent]")
    early = []
    wait(lambda: (told() == [0, "A new sea"] or early.append(told())) and False or board.locator(".cq-first").count() == 1, 9, "the light to stop at a house")
    assert not early, f"the first turn shows while the light still looks: {early[:2]}"
    wait(lambda: board.locator(".cq-first").count() == 0, 5, "the first turn to begin")
    wait(lambda: told()[0] > 0, 3, "the first tile")


def drag(page, frm, to, shot=None, finger=False):
    """With the mouse, or with a finger: then the tile floats above it, so the finger goes lower."""
    if finger:
        cdp, to = page.context.new_cdp_session(page), (to[0], to[1] + 0.45 * page.evaluate("document.querySelector('.cq-tile').getBoundingClientRect().width"))
        down = lambda x, y: cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        move = lambda x, y: cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
        up = lambda: cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        down, move, up = lambda x, y: (page.mouse.move(x, y), page.mouse.down()), page.mouse.move, page.mouse.up
    down(*frm)
    for k in range(1, 13):
        move(frm[0] + (to[0] - frm[0]) * k / 12, frm[1] + (to[1] - frm[1]) * k / 12)
        page.wait_for_timeout(16)
    page.wait_for_timeout(350)
    if shot:
        page.screenshot(path=shot)
    up()
    wait(lambda: page.evaluate(CARRIED) == 0, 4, "the carried tile to come to rest")


def loosely(page, frm, to):
    page.mouse.move(*frm)
    page.mouse.down()
    page.mouse.move((frm[0] + to[0]) / 2, (frm[1] + to[1]) / 2, steps=5)
    page.mouse.move(*to, steps=5)
    page.wait_for_timeout(500)
    page.mouse.up()
    page.wait_for_timeout(1000)  # (what the table said meanwhile doesn't take it away)
    at = middle(page.locator(".cq-loose"))
    assert abs(at[0] - to[0]) < 8 and abs(at[1] - to[1]) < 8, f"the tile doesn't lie where it was let go: {at}, {to}"


def touch(board, phones):
    """A tile dragged from the hand to a place, on to another, laid, and moved again after that: on the board, then on a phone."""
    done = set()
    for _ in range(400):
        d = next((x for x in phones if x.locator("[data-do=lay], [data-do=pass]").count()), None)
        if len(done) == 2:
            return
        if not d:
            board.wait_for_timeout(100)
            continue
        if d.locator("[data-do=pass]").count():
            d.click("[data-do=pass]")
            wait(lambda: not d.locator("[data-do=pass]").count(), 5, "the turn to end")
            continue
        page, hand, name = (board, ".cq-tilebox", "board") if "board" not in done else (d, ".cqd-tile", "phone")
        page.wait_for_timeout(900)
        places = page.locator(".cq-place")
        if places.count() < 2:
            d.locator("[data-do=lay]:not([disabled])").wait_for()
            d.click("[data-do=lay]")
            wait(lambda: not d.locator("[data-do=lay]").count(), 5, "the tile to be laid")
            continue
        box = page.locator(".cq-map" if name == "board" else ".cqd-map").bounding_box()
        inside = lambda p: box["x"] + 20 < p[0] < box["x"] + box["width"] - 20 and box["y"] + 20 < p[1] < box["y"] + box["height"] - 20
        spots = [middle(places.nth(i)) for i in range(places.count())]
        if name == "board":
            for i in range(places.count()):
                b = places.nth(i).bounding_box()
                assert b["y"] >= box["y"] - 1 and b["y"] + b["height"] <= box["y"] + box["height"] + 1, f"a place is cut off: {b} in {box}"
        ats = {p: places.nth(i).get_attribute("data-at") for i, p in enumerate(spots)}
        spots = [p for p in spots if inside(p)]
        if len(spots) < 2:
            d.click("[data-go='1']")
            d.click("[data-do=lay]")
            wait(lambda: not d.locator("[data-do=lay]").count(), 5, "the tile to be laid")
            continue
        far = max(spots, key=lambda q: abs(q[0] - spots[0][0]) + abs(q[1] - spots[0][1]))
        lies = lambda p: (lambda m, q: abs(m[0] - q[0]) < 6 and abs(m[1] - q[1]) < 6)(middle(page.locator(".cq-aim img")), page.evaluate(WHERE, ats[p]))
        if name == "board":  # let go beside the map it lies there, and is taken from there, or from the hand again
            free = (box["x"] + 90, box["y"] + 90)
            if all(abs(p[0] - free[0]) + abs(p[1] - free[1]) > 200 for p in spots):
                loosely(page, middle(page.locator(hand)), free)
                loosely(page, free, (free[0] + 30, free[1] + 20))
                page.screenshot(path=f"{OUT}/loose.png")
                hand = ".cq-loose"
        drag(page, middle(page.locator(hand)), spots[0], f"{OUT}/drag-{name}.png", finger=name == "phone")
        wait(lambda: state(page) == 1 and lies(spots[0]), 4, f"the tile to lie where it was dropped ({name})")
        page.wait_for_timeout(500)
        drag(page, page.evaluate(WHERE, ats[spots[0]]), page.evaluate(WHERE, ats[far]), finger=name == "phone")
        wait(lambda: lies(far), 4, f"the tile to lie at the other place ({name})")
        page.locator("[data-do=lay]:not([disabled])").click()
        page.wait_for_timeout(1300)
        if not page.locator("[data-do=lift]").count():
            continue  # no banner could be planted there: the turn has ended
        page.screenshot(path=f"{OUT}/laid-{name}.png")
        here, there = middle(page.locator(".cq-last")), page.evaluate(WHERE, ats[spots[0]])
        # Where the land has scrolled the other place out of the window, it goes back to where it was laid.
        drag(page, here, there if inside(there) else (here[0] + 24, here[1]), finger=name == "phone", shot=f"{OUT}/again-{name}.png")
        wait(lambda: state(page) == 1, 4, f"the laid tile to come up again ({name})")
        page.locator("[data-do=lay]:not([disabled])").click()
        page.wait_for_timeout(700)
        if page.locator("[data-do=lift]").count():
            page.click("[data-do=lift]")
            page.locator("[data-do=lay]:not([disabled])").wait_for()
            page.click("[data-do=lay]")
            page.wait_for_timeout(500)
        angle = lambda p: p.locator(".cq-world").evaluate("(e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI); }")
        if name == "board":
            was, seen = angle(board), angle(d)
            board.locator("[data-spin='1']").first.click()
            wait(lambda: (angle(board) - was) % 360 == 90 and (angle(d) - seen) % 360 == 90, 5, "the map to turn on the board and the phone")
            board.screenshot(path=f"{OUT}/board-turned.png")
        assert not d.locator("[data-spin]").count(), "the phone must not turn the map"
        print("dragged on the", name)
        done.add(name)
    raise AssertionError(f"dragged only on {done}")


def main():
    proc = start_table(PORT, TABLE_KEY="k", GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE)
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(args=NO_GL)
            board = br.new_page(viewport={"width": 1920, "height": 1080})
            watch(board, "board")
            board.goto(BASE + "/board/")
            a("POST", "/layout", {"seats": 4})
            phones = []
            for name, w, h in (("Klaus", 390, 760), ("Mira", 320, 620)):
                d = br.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True).new_page()
                watch(d, name, ignore=("navigator.vibrate",))  # Chrome's note when a reloaded phone buzzes before a tap
                phones.append(join_deck(d, a("GET", "/join")["url"], name))
            a("POST", "/ai", {})
            a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "full"}})
            for d in phones:
                d.click("#ready")
            wait(lambda: all(x["ready"] for x in a("GET", "/state")["players"]), 5, "everyone to be ready")
            a("POST", "/game/start")
            board.wait_for_selector(".cq-tile")
            start(board)
            board.evaluate(FILM)
            seat_of = {x["name"]: x["seat"] for x in a("GET", "/state")["players"]}
            touch(board, phones)
            end, turns, shots = time.time() + SECONDS, 0, 0
            wide = set()
            while time.time() < end and a("GET", "/state")["phase"] == "active":
                d = next((x for x in phones if x.locator(".cqd-bar button").count()), None)
                if not d:
                    time.sleep(0.1)
                    continue
                turns += 1
                for x in d.evaluate(WIDE):
                    wide.add(x)
                if d.locator("[data-do=lay]").count():
                    if turns % 3 == 0:  # by touch on the board
                        place = board.locator(".cq-mine .cq-place").first
                        place.wait_for(state="attached", timeout=8000)  # (the board may still show the move before)
                        place.dispatch_event("click")
                        board.locator(".cq-bar [data-do=lay]").wait_for(timeout=4000)
                        d.locator(".cq-aim:not([hidden]) img").wait_for(timeout=4000)
                        if board.locator(".cq-bar [data-do=turn]").count():
                            board.click(".cq-bar [data-do=turn]")
                        if shots < 1:
                            time.sleep(0.6)
                            board.screenshot(path=f"{OUT}/board-aim.png")
                            shots += 1
                        board.click(".cq-bar [data-do=lay]")
                    else:
                        for _ in range(1 + turns % 4):
                            d.click("[data-go='1']")
                        board.locator(".cq-aim:not([hidden]) img").wait_for(timeout=4000)
                        if turns in (4, 5):
                            time.sleep(0.7)
                            d.screenshot(path=f"{OUT}/phone-aim-{turns}.png")
                        d.click("[data-do=lay]")
                    wait(lambda: not d.locator("[data-do=lay]").count(), 5, "the tile to be laid")
                elif d.locator("[data-part]").count() and turns % 5:
                    if turns < 14:
                        time.sleep(0.5)
                        d.screenshot(path=f"{OUT}/phone-plant.png")
                        board.screenshot(path=f"{OUT}/board-plant.png")
                    # By its button on the phone, or by the letter on the tile, on the phone or on the board.
                    page = (d, d, board)[turns % 3]
                    page.locator(".cq-mark").first.click() if turns % 3 else d.locator("[data-part]").first.click()
                    wait(lambda: not d.locator("[data-part]").count(), 5, "the banner to be planted")
                elif d.locator("[data-do=pass]").count():
                    d.click("[data-do=pass]")
                    wait(lambda: not d.locator("[data-do=pass]").count(), 5, "the turn to end")
            time.sleep(2)
            board.screenshot(path=f"{OUT}/board-late.png")
            for d in phones:
                d.screenshot(path=f"{OUT}/phone-late-{d.viewport_size['width']}.png")
            lines = board.locator(".cq-lines button")
            print("payments", lines.count(), lines.first.inner_text().replace("\n", " | ") if lines.count() else "")
            wait(lambda: board.evaluate("[...document.querySelectorAll('.cq-tile')].every((e) => e.matches('.cq-flat') || e.querySelector('canvas'))"), 25, "every tile to be painted on the board")
            wait(lambda: phones[0].evaluate("[...document.querySelectorAll('.cq-tile')].every((e) => e.matches('.cq-flat') || e.querySelector('canvas'))"), 25, "every tile to be painted on the phone")
            film = board.evaluate(JUMPS)
            print("tiles", board.locator(".cq-tile").count(), "turns", turns, film)
            assert not wide, f"sticks out on a phone: {sorted(wide)[:5]}"
            assert film["turn"] < 6 and film["grow"] < 0.06, f"the map jumped: {film}"
            # The small map on a phone: a tap at its corner moves the land there.
            d = phones[0]
            mini = d.locator(".cq-mini")
            if mini.is_visible():
                b, lies = mini.bounding_box(), []
                for k in (0.25, 0.75):  # (it may look at one of the corners already)
                    d.mouse.click(b["x"] + b["width"] * k, b["y"] + b["height"] * k)
                    time.sleep(1.2)
                    lies.append(d.locator(".cq-world").evaluate("(e) => e.style.transform"))
                assert lies[0] != lies[1], "a tap on the small map did nothing"
            # The phone's own settings: simple tiles, a larger map, and the button on the other side; they stay after a reload.
            d.click(".cqd-gear")
            d.screenshot(path=f"{OUT}/phone-settings.png")
            for x in d.evaluate(WIDE):
                raise AssertionError(f"the settings stick out: {x}")
            d.click("[data-set=look][data-value=simple]")
            wait(lambda: d.locator(".cq-tiles canvas").count() == 0, 5, "the simple tiles")
            d.click("[data-set=size][data-value=large]")
            d.click("[data-close]")
            d.reload()
            d.wait_for_selector(".cq-tile")
            time.sleep(1)
            assert d.locator(".cq-tiles canvas").count() == 0, "the phone forgot its settings"
            br.close()
    finally:
        proc.terminate()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward on the board and two phones")


if __name__ == "__main__":
    main()
