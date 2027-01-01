"""Browser check for Orbit Burn (E-230) on a real games-service Table Host: the board and two phones (one small) with AI
players. First eight ships for two rounds, with the board turned to all four sides; then three ships for a whole race.

Checks: no browser errors; the phones keep to the layout rules; the squares in the middle, the boxes and the ships are
there and nothing private shows on the board; a card pushed off a phone and one tapped both count; a choice of spaces can
be made on the phone and on the board; the race ends with a result.
  python3 scripts/e2e/orbit_burn.py out/
"""
import os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(1, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, pick_game, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check, sling  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8113"))
T = None  # the table of the part that runs
CHROMIUM = os.environ.get("CHROMIUM_PATH")
early = {}  # the card a phone chose while the ships still moved
seen = {"new": 0, "early": 0, "sling": 0, "tap": 0, "phone": 0, "drag": 0, "board": 0, "bdrag": 0, "mod": 0, "swap": 0, "notice": 0, "secret": 0}
ME = "() => Number(document.querySelector('.obd').dataset.me)"


def middle(el):
    b = el.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2


def act(d, board, name, again=1):
    """Whatever this phone may do now. True if it did something."""
    if d.locator(".obd-swapped.mods:not([hidden])").count():
        # Replenished: the used modifier goes, the next one turns over; a tap closes it.
        d.wait_for_selector(".obd-swapped.mods .got.open", timeout=3000)
        new = d.locator(".obd-swapped .got .mod span").inner_text()
        if not seen["new"]:
            time.sleep(0.7)
            T.check(d, f"{name} {d.label} new modifier")
            T.shot(d, f"{name}-replenished-{d.label}")
        if d.locator(".obd-swapped").is_visible():
            d.locator(".obd-swapped").click()
        if new != d.locator(".obd-mod:not(.obd-blocked) b").inner_text():
            T.problems.append(f"the new modifier {new} is not in the strip")
        seen["new"] += 1
    if d.locator("[data-stay]").count() and not d.locator(".ob-target").count():
        d.locator("[data-stay]").click()
        return True
    if d.locator(".ob-target").count():
        if seen["phone"] < 2:
            assert re.search(r"You fly \d", d.locator(".obd-played:not([hidden])").inner_text(timeout=2000)), "the phone shows the card that was played"
            T.shot(d, f"{name}-choice-{d.label}")
        # In turn: a tap and a drag on the phone, a tap and a drag on the board.
        way = min(("phone", "drag", "board", "bdrag"), key=lambda k: seen[k])
        if d.locator(".ob-target.mod").count() and seen["secret"] < 2:
            # Only a modifier reaches it: the board does not light it, but the ship may be dragged there.
            to, view = int(d.locator(".ob-target.mod").first.get_attribute("data-to")), T.a("GET", "/game/board")["view"]
            wait(lambda: board.locator(".ob-say").inner_text().startswith((f"{d.label}: drag", f"{d.label} decides")), 20, f"the board to come to {d.label}'s turn")
            time.sleep(0.4)
            assert to not in view["targets"] and not board.locator(f'.ob-target[data-to="{to}"]').count(), "the board gives the modifier away"
            goal = board.evaluate("""async ([map, to]) => { const { shape } = await import('/games/orbit-burn/assets/maps.js'), s = shape(map).spaces[to], p = new DOMPoint(s.x, s.y).matrixTransform(document.querySelector('.ob-field').getScreenCTM()); return [p.x, p.y]; }""", [view["map"], to])
            me = d.evaluate(ME)
            ship = middle(board.locator(f'.ob-ships [data-of="{me}"]'))
            board.mouse.move(*ship)
            board.mouse.down()
            board.mouse.move(*goal, steps=8)
            board.mouse.up()
            wait(lambda: not d.locator(".ob-target").count(), 5, "the ship to go with its modifier from the board")
            seen["secret"] += 1
            return True
        if way in ("board", "bdrag"):
            # The board may still show the move before. Blocked but for a modifier, which is the player's secret, only the
            # phone shows the choice.
            words = lambda: board.locator(".ob-say").inner_text()
            wait(lambda: words().startswith((f"{d.label}: drag", f"{d.label} decides")), 20, f"the board to come to {d.label}'s turn")
            if "decides" in words():
                way = "phone"
        page = d if way in ("phone", "drag") else board
        try:
            if page is board:
                board.wait_for_selector(".ob-target:not(.still)", timeout=4000)
                time.sleep(0.2)
            goal = middle(page.locator(".ob-target path").last)
            ship = middle(page.locator(f'.obd-map [data-of="{d.evaluate(ME)}"]') if page is d else page.locator(f'.ob-ships [data-of="{d.evaluate(ME)}"]'))
            if way == "drag":
                # (it gets its room when the choice begins, and fonts differ by a pixel or two between computers)
                tall = lambda: d.locator(".obd-map").bounding_box()["height"]
                wait(lambda: tall() > 244, 3, "the map to have its room while a space is chosen")
                m = d.locator(".obd-map").bounding_box()
                if not (m["x"] < ship[0] < m["x"] + m["width"] and m["y"] < ship[1] < m["y"] + m["height"]):
                    way = "phone"  # a long way round a bend: the ship is out of the picture, the space is tapped
            if way in ("drag", "bdrag"):
                page.mouse.move(*ship)
                page.mouse.down()
                for i in range(1, 9):
                    page.mouse.move(ship[0] + (goal[0] - ship[0]) * i / 8, ship[1] + (goal[1] - ship[1]) * i / 8)
                    time.sleep(0.02)
                assert page.locator(".ob-target.on").count() == 1, "the space under the ship lights up"
                if seen[way] == 0:
                    T.shot(page, f"{name}-{way}")
                page.mouse.up()
            else:
                page.mouse.click(*goal)
            wait(lambda: not d.locator(".ob-target").count(), 4, f"the ship to go ({way})")
            seen[way] += 1
        except Exception as e:
            if again and page is board:
                # The same player had two turns in a row and the board was a step behind: tap again, as a person would.
                time.sleep(1)
                return act(d, board, name, again - 1)
            T.shot(d, "failed-phone"), T.shot(board, "failed-board")
            why = board.evaluate("document.body.innerText").replace("\n", " | ")[:300]
            raise AssertionError(f"{way}: {e}; table {T.a('GET', '/state')['phase']}, phone {d.locator('.obd-say').all_inner_texts()}, board {why}")
        time.sleep(0.2)
        return True
    cards = d.locator(".obd-card[data-sling]:not(.off)")
    if seen["early"] < int(os.environ.get("ORBIT_EARLY", 3)) and d.label not in early and re.search(r"decides$|^The ships move", d.locator(".obd-say").inner_text(timeout=2000)) and cards.count():
        # The others move: a tap chooses the card for the next round, without a word and without a button to fly it.
        if seen["early"] % 2:
            cards.last.click()
        else:  # pushed up: it slides back and is chosen as well
            x, y = middle(cards.last)
            d.mouse.move(x, y)
            d.mouse.down()
            for i in range(1, 9):
                d.mouse.move(x, y - 25 * i)
                time.sleep(0.02)
            d.mouse.up()
        early[d.label] = ""  # one tap only: a second one lets the card go
        try:
            early[d.label] = d.locator(".obd-card.sel .move b").inner_text(timeout=2500)
        except Exception:
            pass  # the last ship finished meanwhile, or the round began
        else:
            if "Wait" in d.locator(".deck-toast").inner_text():
                T.problems.append("a card chosen early is told to wait")
        return False
    if not d.locator(".obd-say").count() or not d.locator(".obd-say").inner_text(timeout=2000).startswith(("Choose", "You lead", "You co-lead", "You were blocked")) or not cards.count():
        return False
    n = early.pop(d.label, None)
    if n:
        # The round begins: the card is still chosen, and Fly is there (but for a leader's 6).
        time.sleep(0.2)
        fly = d.locator("[data-fly]")
        if fly.count() and fly.inner_text().startswith(f"Fly {n}"):
            seen["early"] += 1
        elif n != "6":
            T.shot(d, "failed-early")
            T.problems.append(f"the {n} chosen early is not ready to fly: {d.locator('.obd-act').inner_text()!r}, the phone says {d.locator('.obd-say').inner_text()!r}, "
                              f"hand {d.locator('.obd-hand .move b').all_inner_texts()}, chosen {d.locator('.obd-card.sel .move b').all_inner_texts()}, toast {d.locator('.deck-toast').all_inner_texts()}")
        if fly.count() and not d.locator(".obd-blocked:not([hidden])").count():
            fly.click()
            time.sleep(0.5)
            return True
    if d.locator(".obd-blocked:not([hidden])").count():
        # Blocked last round, with the house rule on: one card for another. The cards stay whole.
        cut = d.evaluate("document.querySelector('.obd-hand').getBoundingClientRect().bottom - document.querySelector('.obd').getBoundingClientRect().bottom")
        assert cut < 1, f"the cards are cut off by {cut:.0f} px"
        if not seen["swap"]:
            T.check(d, f"{name} {d.label} blocked")
            T.shot(d, f"{name}-blocked-{d.label}")
        if seen["swap"] == 1:
            # Or no swap at all: the offer goes, and the hand stays.
            had = d.locator(".obd-hand .move b").all_inner_texts()
            d.locator("[data-keep]").click()
            wait(lambda: not d.locator(".obd-blocked:not([hidden])").count(), 5, "the offer to go")
            assert d.locator(".obd-hand .move b").all_inner_texts() == had and not d.locator(".obd-swapped:not([hidden])").count()
            seen["swap"] += 1
            return True
        if seen["swap"] % 2 == 0:
            # Dragged onto the strip, even a 6 the leader may not fly.
            (x, y), (tx, ty) = middle(d.locator(".obd-card[data-sling]").last), middle(d.locator(".obd-blocked"))
            d.mouse.move(x, y)
            d.mouse.down()
            for i in range(1, 9):
                d.mouse.move(x + (tx - x) * i / 8, y + (ty - y) * i / 8)
                time.sleep(0.02)
            assert d.locator(".obd-blocked.drop").count() == 1, "the strip lights up under the card"
            d.mouse.up()
        else:
            d.locator(".obd-blocked [data-swap]").click()
            d.locator(".obd-card[data-sling]").last.click()
        wait(lambda: not d.locator(".obd-blocked:not([hidden])").count(), 5, "the swap")
        d.wait_for_selector(".obd-swapped:not([hidden]) .got.open", timeout=4000)
        if not seen["swap"]:
            time.sleep(0.6)
            T.shot(d, f"{name}-swapped-{d.label}")
        got = d.locator(".obd-swapped .got .move b").inner_text()
        d.locator(".obd-swapped").click()
        time.sleep(0.3)
        assert d.locator(".obd-hand .move b").last.inner_text() == got, "the hand shows the card that was drawn"
        assert d.locator(".obd-card.sel").count() == 0, "a swapped card is not chosen"
        seen["swap"] += 1
        return True
    if seen["mod"] < 3 and d.locator("[data-arm]:not(.on)").count():
        # Use, take it back, and use it after all.
        d.locator("[data-arm]").click()
        assert d.locator(".obd-mod.armed [data-arm]").inner_text() == "Don't use", "the way back is on the button"
        d.locator("[data-arm]").click()
        assert d.locator(".obd-mod.armed").count() == 0 and d.locator("[data-arm]").inner_text() == "Use"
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


def over_the_line(d):
    """Only a modifier reaches the finish (E-333): the phone has a button for it, and says so. It is rare in a race, so the phone
    is drawn here with such a turn."""
    v = T.a("GET", "/game/board")["view"]
    got = d.evaluate("""async (v) => {
      const { mount } = await import('/games/orbit-burn/deck.js'), el = document.createElement('div'), sent = [], out = [];
      el.style.cssText = 'position:fixed;inset:0;z-index:999;background:#000'; document.body.append(el);
      const phone = mount(el, { send: async (name, data) => (sent.push([name, data]), { ok: true }), assetUrl: (p) => '/games/orbit-burn/assets/' + p, toast() {}, vibrate() {} });
      const view = (turn) => ({ ...v, phase: 'move', moving: 0, me: 0, going: true, picking: false, changeShip: false, fitting: false, hand: [1, 2, 3], playable: [], pick: { card: 1 }, flies: 1, pulledBy: [], canTakeBack: false, mod: 'sidestep', used: false, renewed: null, maySwap: false, swapped: null, usable: false, turn });
      for (const plain of [[], [v.ships[1].space]]) {
        phone.update(view([{ mod: null, targets: plain }, { mod: 'sidestep', targets: [-1] }]), [], { players: [], prefs: {} });
        const b = el.querySelector('[data-finish]'), r = b?.getBoundingClientRect();
        out.push([el.querySelector('.obd-say').textContent, b?.textContent, !!r && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && b.scrollWidth <= b.clientWidth]);
        b?.click();
      }
      phone.update(view([{ mod: null, targets: [] }]), [], { players: [], prefs: {} });
      out.push([el.querySelector('.obd-say').textContent, el.querySelectorAll('[data-finish]').length]);
      phone.destroy(); el.remove();
      return [out, sent]; }""", v)
    home, go = ["Sidestep takes you over the line", "Over the lineSidestep used", True], ["go", {"to": -1, "mod": "sidestep"}]
    assert got == [[home, home, ["Blocked", 0]], [go, go]], got


def rounds(board, decks, name, until, secs):
    end, slips = time.time() + secs, 0
    while time.time() < end and not until():
        try:
            # A modifier that is played: its card in the left square, gone at a tap.
            note = board.locator(".ob-notice:not([hidden])")
            if note.count():
                if not seen["notice"]:
                    time.sleep(0.4)
                    T.shot(board, f"{name}-notice")
                assert note.locator(".ob-card").count() == 1 and "plays" in note.inner_text(), note.inner_text()
                note.click()
                seen["notice"] += 1
            if not any([act(d, board, name) for d in decks]):
                time.sleep(0.15)
            slips = 0
        except Exception:
            # The race may end while a phone is looked at: it is back in the lobby then.
            time.sleep(0.5)
            slips += 1
            if slips > 2 and not until():
                raise  # once or twice a page changes just as it is touched; three times in a row is a fault
    if not until():
        T.shot(board, f"{name}-stuck")
        for d in decks:
            T.shot(d, f"{name}-stuck-{d.label}")
        raise AssertionError(f"{name}: not reached within {secs} s: {[d.locator('.obd-say').inner_text() for d in decks]} {dict(seen)}")


def part(browser, ships, port, settings):
    """A table with two phones and AI players for the other ships."""
    global T
    early.clear()  # a card chosen early at the table before says nothing about this one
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
        if ships == 8:
            # The tracks as pictures when choosing one.
            pick_game(board, "orbit-burn")
            shot(board, "settings")
            board.locator(".dialog .pc-open").click()
            time.sleep(0.6)
            shot(board, "tracks")
            board.keyboard.press("Escape")
            board.locator(".dialog [data-x=no]").first.click()
        T.start_game(board, "orbit-burn", decks, settings)
        board.wait_for_selector(".ob-root .ob-ships .ob-ship")
        # The hangar opens on the first grid: choose a ship, then fly it.
        for k, d in enumerate(decks):
            d.wait_for_selector(".obd-hangar:not([hidden]) [data-ship] img[src^=data]")
            T.check(d, f"{name} {d.label} hangar")
            d.locator("[data-ship]").nth(2 + k * 5).click()
            d.wait_for_selector(f'.obd-hangar [data-ship="{2 + k * 5}"].on')
            shot(d, f"{name}-hangar-{d.label}")
            d.locator("[data-ship=done]").click()
        # The modifier: one gives it back, the other keeps it; or both pick one.
        for k, d in enumerate(decks):
            d.wait_for_selector(".obd-fit:not([hidden]) [data-fit], .obd-fit:not([hidden]) [data-like]", timeout=25000)
            if d.locator("[data-like]").count():
                assert d.locator("[data-like]").count() == 9
                assert d.locator("[data-fit=take]").is_disabled(), "nothing to confirm before a card is chosen"
                d.locator("[data-like]").nth(8 - k).click()  # near the end of the list: it scrolls there, and stays
                assert d.locator(".obd-list").evaluate("e => e.scrollTop") > 60, "the list keeps its place when a card is tapped"
                assert d.locator("[data-like][aria-pressed=true]").count() == 1 and d.locator("[data-fit=take]").is_enabled()
            T.check(d, f"{name} {d.label} modifier")
            if d.locator(".obd-room").count():
                # The buttons stay below the card and its words, on the smallest phone too; what has no room there scrolls.
                was = d.viewport_size
                d.set_viewport_size({"width": 340, "height": 540})
                room = d.evaluate("""() => { const e = document.querySelector('.obd-room'), end = () => e.querySelector('p:last-child').getBoundingClientRect().bottom, r = e.getBoundingClientRect(), b = [...document.querySelectorAll('.obd-fit > button')].map((x) => x.getBoundingClientRect());
                  e.scrollTop = 1e4; const out = [r.bottom, end(), ...b.flatMap((x) => [x.top, x.bottom])]; return [out, document.querySelector('.obd').getBoundingClientRect().bottom, e.scrollTop]; }""")
                assert room[0][1] <= room[0][0] + 1, room
                assert room[0][0] <= room[0][2] and room[0][3] <= room[0][4] and room[0][5] <= room[1] and room[2] > 0, room
                shot(d, f"{name}-fit-small-{d.label}")
                d.evaluate("document.querySelector('.obd-room').scrollTop = 0")
                d.set_viewport_size(was)
            if d.locator(".obd-one[data-about]").count():
                # A tap on the card's picture explains it.
                d.locator(".obd-one").click()
                d.wait_for_selector(".obd-about:not([hidden]) p")
                time.sleep(0.4)
                T.check(d, f"{name} {d.label} about the modifier")
                shot(d, f"{name}-about-{d.label}")
                d.locator(".obd-about .fly").click()
                assert d.locator(".obd-about:not([hidden])").count() == 0 and d.locator("[data-fit=keep]").count()
            shot(d, f"{name}-fit-{d.label}")
            d.locator("[data-fit=take], [data-fit=back]" if k == 0 else "[data-fit=take], [data-fit=keep]").first.click()
        wait(lambda: decks[0].locator(".obd-say").inner_text().startswith(("Choose", "You lead", "You co-lead")), 25, "the first round")
        if ships <= 4:  # more start in two rows
            assert decks[0].locator(".obd-say").inner_text().startswith("You co-lead"), "side by side on the grid, everybody leads"
        for d in decks:
            over_the_line(d)
        time.sleep(0.5)
        assert board.locator(".ob-ships .ob-ship").count() == ships and board.locator(".ob-root .kit-plate").count() == ships
        assert board.locator(".ob-square:not(.ob-notice)").count() == 2
        # The starting conditions, on the board before the first move: a push for as many as the rules say.
        facts = board.locator(".ob-list .ob-start").inner_text()
        assert "Laps" in facts and "clockwise" in facts, facts
        assert board.locator(".ob-pushes span").count() == {3: 0, 8: 4}[ships], facts
        assert board.locator(".ob-list").evaluate("e => e.scrollHeight - e.clientHeight") <= 0, "the starting conditions fit without scrolling"
        shot(board, f"{name}-start")
        # The lines between the spaces: switched on in the developer settings (behind the gear on a platform before D-459), they show on the board and the phones.
        for want in (1, 0):
            board.locator("#tools-button").click()
            board.wait_for_selector(".overlay.advanced")
            if not board.locator(".overlay.advanced [data-game-tool]").count():
                board.locator(".overlay.advanced [data-close-overlay]").click()
                board.locator("#settings-button").first.click()
            # The window is drawn anew with the table's state, so a button found may be gone when it is tapped: looked up and tapped in one go.
            wait(lambda: board.evaluate("""(want) => {
              const row = [...document.querySelectorAll('.overlay .row')].findLast((r) => r.textContent.includes('Lines between the spaces')), b = row?.querySelector('input,button');
              if (!b) return false;
              if ((b.type === 'checkbox' ? b.checked : b.getAttribute('aria-checked') === 'true') === want) return true;
              b.click();
              return false;
            }""", bool(want)), 6, "the switch for the lines")
            board.keyboard.press("Escape")
            wait(lambda: board.locator(".overlay").count() == 0, 5, "the settings to close")  # (or the next round taps the one fading out)
            wait(lambda: [p.locator(".ob-links").count() for p in (board, *decks)] == [want] * 3, 6, f"the lines are {'on' if want else 'off'} everywhere")
            if want:
                time.sleep(0.5)
                shot(board, f"{name}-lines")
                shot(decks[0], f"{name}-lines-phone")
        # The start push: from four ships on, those at the back of the grid are told so on the phone, and the cards stay whole.
        for d in decks:
            if d.locator(".obd-played .push").count():
                assert ships >= 4, "no start push with three ships"
                cut = d.evaluate("document.querySelector('.obd-hand').getBoundingClientRect().bottom - document.querySelector('.obd').getBoundingClientRect().bottom")
                assert cut < 1, f"the cards are cut off by {cut:.0f} px"
                shot(d, f"{name}-push-{d.label}")
        # One finger pushes the phone's map; the button brings it back.
        d = decks[1]
        box = lambda: d.locator(".obd-map").get_attribute("viewBox")
        was, (x, y) = box(), middle(d.locator(".obd-map"))
        d.mouse.move(x, y)
        d.mouse.down()
        for i in range(1, 9):
            d.mouse.move(x + 6 * i, y + 10 * i)
        d.mouse.up()
        assert box() != was, "the map follows the finger"
        # The Fly button is as wide as the map, and makes room while the button that brings the map back is there.
        d.locator(".obd-card[data-sling]:not(.off)").first.click()
        wide = lambda: d.locator("[data-fly]").bounding_box()["width"] / d.locator(".obd-map").bounding_box()["width"]
        time.sleep(0.4)
        assert wide() < 0.88, wide()
        shot(d, f"{name}-pushed")
        d.locator("[data-home]").click()
        assert box() == was, "the button brings the map back"
        time.sleep(0.4)
        assert wide() > 0.93, wide()
        shot(d, f"{name}-fly")
        d.locator(".obd-card.sel").click()
        for d in decks:
            assert d.locator(".obd-card").count() == 3
            # The platform's two tabs: the player's own and the game's.
            d.locator("#tab-table").click(timeout=5000)
            d.locator("#tab-game").click(timeout=5000)
            d.wait_for_selector(".obd-card")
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
            # During the race a tap on the own ship, in the row or on the map, shows it on the board; no other ship can be taken.
            d = decks[0]
            for spot in (".obd-ship", f'.obd-map .ships [data-of="{d.locator(".obd").get_attribute("data-me")}"]'):
                d.mouse.click(*middle(d.locator(spot).first))
                board.wait_for_selector(".ob-ship .ob-found", state="attached", timeout=4000)
                assert d.locator(".obd-hangar:not([hidden])").count() == 0, "the hangar stays closed during the race"
                time.sleep(0.75)
                shot(board, f"{name}-found")
                board.wait_for_selector(".ob-found", state="detached", timeout=6000)
        else:
            rounds(board, decks, name, lambda: a("GET", "/state")["phase"] == "finished", int(os.environ.get("ORBIT_SECS", "400")))
            time.sleep(2)
            shot(board, f"{name}-end")
            # The last moves by round, scrolled with a finger.
            assert board.locator(".ob-list h3").count() > 8, board.locator(".ob-list").inner_text()
            x, y = middle(board.locator(".ob-list"))
            board.mouse.move(x, y + 60)
            board.mouse.down()
            for i in range(1, 11):
                board.mouse.move(x, y + 60 - 16 * i)
                time.sleep(0.02)
            board.mouse.up()
            assert board.locator(".ob-list").evaluate("e => e.scrollTop") > 60, "the last moves scroll under a finger"
            shot(board, f"{name}-scrolled")
            shot(decks[0], f"{name}-end-phone")
            # Sounds: the last 50 asked for, played or (a browser without sound) dropped. The fanfare comes when the board
            # has shown the last ships' flights, which takes a slow machine a while after the race has ended.
            want, heard, end = {"clack", "lit", "flight", "win"}, set(), time.time() + 20
            while not want <= heard and time.time() < end:
                heard |= set(board.evaluate("[...(window.gameTableSounds || []), ...(window.gameTableSoundsDropped || []).map((s) => s.split(':')[0])]"))
                time.sleep(0.3)
            assert want <= heard, heard
            text = a("GET", "/state")["summary"]["text"]
            assert "win" in text, text
        for d in decks:
            T.check(d, f"{name} {d.label} later")
        return text
    finally:
        for c in browser.contexts:
            c.close()  # before their table stops, or their lost connections count as errors
        proc.terminate()


def main():
    only = os.environ.get("ORBIT_SHIPS")
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
        for k, (ships, settings) in enumerate(((8, {"laps": "2", "blockedSwap": True}), (3, {"laps": "2", "direction": "counterclockwise", "blockedSwap": True, "modifiers": "pick", "replenish": True}))):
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
    assert min(seen[k] for k in ("sling", "tap", "phone", "drag", "board", "bdrag")) > 0 or only, seen
    print("ok: Orbit Burn")


if __name__ == "__main__":
    main()
