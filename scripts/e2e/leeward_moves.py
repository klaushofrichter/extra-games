"""Browser check for moving things about in Leeward and for its end (E-284):

  - no button flashes up when a tile is taken off a place again, and a tile stays where it is let go, also after it was laid;
  - let go over its box it goes back into it; the open tile can be dragged onto the own one;
  - the buttons hide no tile where there is room, and a finger can drag them aside without pressing one;
  - the corner arrows leave the map where it is; the tile in hand doesn't turn with the map;
  - a line of the story lights up its place with its flag, on the board and, apart from it, on the phone;
  - only the tile the buttons are about breathes; two quick taps lay it, one turns it (E-284);
  - the open tile can be dragged straight onto a place; a tap on a laid tile tells what it is;
  - at the end the winner is shown, a player's points can be looked up, and the sea covers the board, also halfway through a turn;
  - with an Expert at the table, a tap on the number of tiles left shows which are still to come, and it keeps count (E-318).

  python3 scripts/e2e/leeward_moves.py out/
"""
import base64, os, sys, time

from leeward import BASE, KEY, NO_GL, OUT, PORT, ROOT, a, middle, patched, start  # noqa: E402
from playwright.sync_api import sync_playwright
from common import errors, join_deck, start_table, wait, watch

OVER = """() => { const b = document.querySelector('.cq-bar').getBoundingClientRect(); return [...document.querySelectorAll('.cq-tile')].filter((e) => { const r = e.getBoundingClientRect(); return Math.min(b.right, r.right) - Math.max(b.left, r.left) > 3 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 3; }).length; }"""
SEEN = """() => { window.barSeen = 0; const f = () => { if (!document.querySelector('.cq-bar').hidden) barSeen++; if (window.barWatch) requestAnimationFrame(f); }; window.barWatch = true; requestAnimationFrame(f); }"""
LIES = """() => [...document.querySelectorAll('.cq-tile:not(.cq-fill)')].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })"""


def pull(page, frm, to, steps=14):
    page.mouse.move(*frm)
    page.mouse.down()
    for k in range(1, steps + 1):
        page.mouse.move(frm[0] + (to[0] - frm[0]) * k / steps, frm[1] + (to[1] - frm[1]) * k / steps)
        page.wait_for_timeout(16)
    page.wait_for_timeout(250)
    page.mouse.up()


def my_turn(board, phone, places=2):
    """Until this player has the choice between places; what comes before is played on."""
    for _ in range(300):
        if phone.evaluate("() => { const b = document.querySelector('[data-do=pass]'); b?.click(); return !!b; }"):
            time.sleep(0.4)
        elif phone.locator("[data-do=lay]").count():
            if board.locator(".cq-mine .cq-place").count() >= places:
                time.sleep(0.7)
                return
            # In one go: the buttons may still be those of the tile just laid, and be gone the moment after.
            phone.evaluate("() => (document.querySelector('[data-do=lay]:not([disabled])') ?? document.querySelector(\"[data-go='1']\"))?.click()")
            time.sleep(0.4)
        else:
            time.sleep(0.1)
    raise AssertionError("no turn with a choice came")


def near(p, q, d=9):
    return abs(p[0] - q[0]) < d and abs(p[1] - q[1]) < d


# The exact borders (E-321): each part's flag stands inside the border of its own place, and of no other. Two bridges run
# through these tiles, so their waters are apart though they lie on the same ones.
BORDERS = """async () => {
  const { borders } = await import('/games/leeward/assets/borders.js'), { anchors, holdings, place, warp } = await import('/games/leeward/assets/shape.js'), { TILES } = await import('/games/leeward/assets/tiles.js');
  const map = [['way', 0, 0, 0], ['way-orchard', 0, 1, 0], ['bend', 0, 2, 2], ['hamlet', 1, 0, 0], ['tower', 1, 1, 0], ['crossroads', 0, -1, 0]].map(([id, x, y, turn]) => ({ id, x, y, turn }));
  const all = borders(), held = holdings(map), svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg')), places = new Map(), ends = new Map(), spots = [], bad = [];
  all.setMap(map);
  for (const t of map) TILES.get(t.id).parts.forEach((p, part) => {
    const tile = `${t.x},${t.y}`, id = held.get(tile)[part].id;
    if (!places.has(id)) { const b = all.border({ tile, part }, { unit: 100 }); if (p.kind !== 'river') ends.set(id, { name: `${t.id} ${part}`, open: !!b?.open }); const e = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')); e.setAttribute('d', b?.line ?? ''); e.setAttribute('fill-rule', 'evenodd'); places.set(id, { e, kind: p.kind }); }
    spots.push({ id, name: `${t.id} ${part}`, at: warp(place(t, anchors(t.id)[part])), kind: p.kind });
  });
  for (const [id, { name, open }] of ends) if (open !== map.some((t) => held.get(`${t.x},${t.y}`).some((h) => h.id === id && h.open))) bad.push(`${name} ${open ? 'closed, but shown as open' : 'open, but not shown'}`);
  for (const s of spots) for (const [id, { e, kind }] of places) { const p = svg.createSVGPoint(); p.x = 100 * s.at[0]; p.y = 100 * s.at[1]; if (e.isPointInFill(p) !== (id === s.id) && (id === s.id || kind === s.kind)) bad.push(`${s.name} ${id === s.id ? 'not in its own' : 'in another'}`); }
  svg.remove();
  return places.size < 6 ? ['too few places'] : bad;
}"""

def moves(p):
    br = p.chromium.launch(args=NO_GL)
    board = br.new_page(viewport={"width": 1920, "height": 1080})
    watch(board, "board")
    board.goto(BASE + "/board/")
    a("POST", "/layout", {"seats": 4})
    phone = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True).new_page()
    watch(phone, "phone", ignore=("navigator.vibrate",))
    join_deck(phone, a("GET", "/join")["url"], "Mira")
    a("POST", "/ai", {})
    a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "short", "river": False}})
    phone.click("#ready")
    wait(lambda: all(x["ready"] for x in a("GET", "/state")["players"]), 5, "everyone to be ready")
    a("POST", "/game/start")
    board.wait_for_selector(".cq-tile")
    board.click(".cq-bar [data-start]")
    free = (520, 860)

    my_turn(board, phone)
    box = middle(board.locator(".cq-tilebox"))
    # Onto a place, off it again, and let go beside the map: no button may show meanwhile, nor after.
    board.evaluate(SEEN)
    board.mouse.move(*box)
    board.mouse.down()
    for to in (middle(board.locator(".cq-place").first), free):
        board.mouse.move(*to, steps=12)
        board.wait_for_timeout(300)
    board.mouse.up()
    board.wait_for_timeout(1500)
    assert board.evaluate("barSeen") == 0, f"the buttons flashed up on {board.evaluate('barSeen')} frames"
    assert near(middle(board.locator(".cq-loose")), free), "the tile doesn't lie where it was let go"
    # Back over its box: it lies in it again.
    pull(board, free, box)
    wait(lambda: board.locator(".cq-loose, .cq-carried").count() == 0, 4, "the tile to go back into its box")
    assert not board.locator(".cq-tilebox.cq-laid").count(), "the box looks empty"
    # The open tile dragged onto the own one: they change places. Let go elsewhere, nothing happens.
    pic = lambda s: board.locator(f"{s} img").get_attribute("src")
    own, other = pic(".cq-tilebox"), pic(".cq-other")
    if board.locator(".cq-other:not([disabled])").count():
        pull(board, middle(board.locator(".cq-other")), (box[0] + 500, box[1]))
        board.wait_for_timeout(500)
        assert pic(".cq-tilebox") == own, "the tile was swapped though it was let go elsewhere"
        pull(board, middle(board.locator(".cq-other")), box)
        wait(lambda: pic(".cq-tilebox") == other and pic(".cq-other") == own, 4, "the tiles to change places")
        print("swapped by dragging")

    # Laid with a choice of flags, and pulled off again: it stays where it is let go.
    for _ in range(12):
        my_turn(board, phone)
        place = middle(board.locator(".cq-place").first)
        pull(board, middle(board.locator(".cq-tilebox")), place)
        board.locator(".cq-bar [data-do=lay]").wait_for()
        board.wait_for_timeout(900)
        wait(lambda: board.evaluate(OVER) == 0, 6, "a place where the buttons hide no tile")  # (they glide there)
        board.click(".cq-bar [data-do=lay]")
        board.wait_for_timeout(700)
        if board.locator(".cq-bar [data-do=lift]").count():
            break
    wait(lambda: board.evaluate(OVER) == 0, 6, "a place where the flags' buttons hide no tile")  # (they glide there)
    board.screenshot(path=f"{OUT}/flags.png")
    pull(board, middle(board.locator(".cq-last")), free)
    board.wait_for_timeout(2500)
    assert board.locator(".cq-loose").count() and near(middle(board.locator(".cq-loose")), free), "after it was laid, the tile didn't stay where it was let go"
    pull(board, free, place)
    board.locator(".cq-bar [data-do=lay]").wait_for()
    # The buttons are dragged aside, and none of them is pressed.
    n, was = board.locator(".cq-tile").count(), middle(board.locator(".cq-bar"))
    aside = (was[0] + 260 if was[0] < 1100 else was[0] - 260, was[1] + (70 if was[1] < 700 else -70))
    pull(board, was, aside)
    board.wait_for_timeout(400)
    assert near(middle(board.locator(".cq-bar")), aside), f"the buttons weren't moved: {middle(board.locator('.cq-bar'))}, {aside}"
    assert board.locator(".cq-tile").count() == n, "moving the buttons pressed one"
    board.locator(".cq-bar [data-do=lay]").click()
    phone.locator("[data-part]").first.click()
    print("moved the tile after it was laid, and the buttons")

    # The open tile dragged onto a place where it fits: it is taken and tried there.
    for _ in range(8):
        my_turn(board, phone)
        if board.locator(".cq-other:not([disabled])").count():
            break
        phone.click("[data-go='1']")
        phone.locator("[data-do=lay]:not([disabled])").click()
    other = pic(".cq-other")
    b = middle(board.locator(".cq-other"))
    own_places = board.locator(".cq-place").count()
    board.mouse.move(*b)
    board.mouse.down()
    board.mouse.move(b[0] + 200, b[1] + 60, steps=8)
    board.wait_for_timeout(150)
    offered = board.locator(".cq-place")
    assert offered.count(), "no place shows for the open tile"
    to = middle(offered.first)
    board.mouse.move(*to, steps=12)
    board.wait_for_timeout(300)
    board.mouse.up()
    board.locator(".cq-bar [data-do=lay]").wait_for()
    wait(lambda: pic(".cq-tilebox") == other, 4, "the open tile to be taken")
    board.wait_for_timeout(900)
    at = middle(board.locator(".cq-aim img"))
    assert near(at, to), f"the open tile was put on {to} and lies at {at}"
    calm = lambda: board.evaluate("[...document.querySelectorAll('.cq-aim img, .cq-tile')].filter((e) => /breathe/.test(getComputedStyle(e).animationName)).length")
    assert calm() == 1, f"{calm()} tiles breathe"
    print("took the open tile by dragging it onto a place")
    # Two quick taps lay it, as it lies; with no flag to choose it stays, and the button lays it.
    n = board.locator(".cq-tile").count()
    # (A busy computer may take them for two single taps: then once more.)
    for _ in range(4):
        board.mouse.dblclick(*middle(board.locator(".cq-aim img")))
        board.wait_for_timeout(1100)
        if board.locator(".cq-tile").count() > n:
            break
    if board.locator(".cq-tile").count() == n:
        board.click(".cq-bar [data-do=lay]")
        board.wait_for_timeout(900)
        assert not board.locator(".cq-bar [data-do=pass]").count(), "two quick taps didn't lay the tile, though a flag could be chosen"
        print("two quick taps left the tile to the button: laying it ended the turn")
    else:
        board.locator(".cq-bar [data-do=pass]").wait_for()
        assert calm() == 1, f"{calm()} tiles breathe once it is laid"
        board.click(".cq-bar [data-do=pass]")
        print("two quick taps laid the tile")
    wait(lambda: calm() == 0 or board.locator(".cq-bar [data-do=lay]").count(), 3, "the breathing to stop with the buttons")
    # A tap on a laid tile: what it is, and it goes at a second tap or by itself.
    my_turn(board, phone)
    board.mouse.click(*middle(board.locator(".cq-tile").first))
    sign = board.locator(".cq-sign:not(.cq-gone)")
    sign.wait_for()
    board.wait_for_timeout(500)
    assert sign.locator("button").count() and board.locator(".cq-glows > *").count(), "the sign tells nothing"
    assert board.locator(".cq-glows > .cq-border path[d]").count() or "Lighthouse" in sign.locator("button").first.inner_text(), "the place shows without its own border"
    assert board.locator(".cq-open-end:not(.cq-open-white)").count() <= board.locator(".cq-border:not(.cq-open-end)").count()
    bad = board.evaluate(BORDERS)
    assert not bad, f"a flag's spot isn't inside the border of its own place alone: {bad}"
    board.screenshot(path=f"{OUT}/sign.png")
    print("a tile says:", sign.inner_text().replace("\n", " | "))
    sign.click(position={"x": 12, "y": 12})
    wait(lambda: board.locator(".cq-sign").count() == 0, 2, "the sign to go at a tap")
    # (a tile the phone's map shows now: it looks where the last tile lies, so the first one may be out of sight)
    # Its middle, where no letter, place or tile being tried lies: a tap on those is theirs. The map may glide still, so it is looked up anew.
    def phone_tells():
        seen = phone.evaluate("""() => { const m = document.querySelector('.cqd-map').getBoundingClientRect(); for (const e of document.querySelectorAll('.cqd-map .cq-tile')) { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, on = document.elementFromPoint(x, y);
          if (x > m.left + 20 && x < m.right - 20 && y > m.top + 20 && y < Math.min(m.bottom, innerHeight) - 20 && on?.closest('.cqd-map') && !on.closest('.cq-place, .cq-aim, .cq-mark, .cq-mini')) return [x, y]; } return null; }""")
        if seen:
            phone.mouse.click(*seen)
            phone.wait_for_timeout(400)
        return phone.locator(".cq-sign:not(.cq-gone)").count()
    wait(phone_tells, 10, "the sign of a laid tile on the phone")
    phone.wait_for_timeout(500)
    phone.screenshot(path=f"{OUT}/phone-sign.png")
    b = phone.locator(".cq-sign").bounding_box()
    assert b["x"] >= 0 and b["x"] + b["width"] <= 391, f"the sign sticks out on the phone: {b}"
    assert not board.locator(".cq-sign").count(), "the phone's sign shows on the board"
    wait(lambda: phone.locator(".cq-sign").count() == 0, 8, "the sign to go by itself")
    assert board.locator(".cq-spin.cq-free").count(), "no round arrows at the edge though a side is empty"

    # The corner arrows turn the panels, not the map; the round arrows turn the map, not the tile in hand.
    my_turn(board, phone)
    lies = board.evaluate(LIES)
    for edge in ("north", "west", "east", "south"):
        board.locator(f"#corners [data-face={edge}]").click()
        board.wait_for_timeout(500)
        now = board.evaluate(LIES)
        assert all(near(p, q, 3) for p, q in zip(lies, now)), f"facing {edge}, the map moved: {lies[0]}, {now[0]}"
    turn = lambda: board.locator(".cq-tilebox").evaluate("(e) => e.style.getPropertyValue('--turn')")
    held = turn()
    board.locator("[data-spin='1']").first.click()
    board.wait_for_timeout(1200)
    assert turn() == held, "the tile in hand turned with the map"
    assert not all(near(p, q, 3) for p, q in zip(lies, board.evaluate(LIES))), "the map didn't turn"

    # A line of the story, on the board and on the phone.
    lines = board.locator(".cq-lines button")
    assert lines.count(), "nothing is told"
    lines.last.click()
    assert board.locator(".cq-glows > *").count(), "the place doesn't light up on the board"
    assert not phone.locator(".cq-glows > *").count(), "the phone lit up too"
    paid = board.locator(".cq-lines button:not(.cq-planted)")
    if paid.count():
        paid.first.click()
        wait(lambda: board.locator(".cq-ghost").count(), 3, "the flag that earned the points")
        board.wait_for_timeout(600)
        board.screenshot(path=f"{OUT}/story.png")
    board.wait_for_timeout(5000)
    assert not board.locator(".cq-glows > *").count(), "it stays lit"
    phone.locator(".cqd-log button").first.click()
    assert phone.locator(".cq-glows > *").count() and not board.locator(".cq-glows > *").count(), "a tap on the phone is for the phone alone"
    phone.wait_for_timeout(900)
    phone.screenshot(path=f"{OUT}/phone-story.png")
    phone.get_by_text("Mira").first.click()
    phone.click("[data-rules]")
    phone.locator(".rules-sheet h4, .rules-sheet h3").first.wait_for()
    phone.wait_for_timeout(500)
    for i in range(5):
        phone.screenshot(path=f"{OUT}/rules-{i}.png")
        phone.locator(".rules-body").evaluate("(e) => e.scrollBy(0, 640)")
        phone.wait_for_timeout(400)
    assert not phone.locator(".rules-sheet img").evaluate_all("(l) => l.filter((x) => x.complete && !x.naturalWidth).length"), "a picture of the rules is missing"
    br.close()


def ending(p):
    br = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    board = br.new_page(viewport={"width": 960, "height": 540})
    watch(board, "board")
    # However slowly the processor draws it here, the sea keeps moving.
    patched(board, "**/assets/life.js*", ("watched >= 150", "watched >= 1e9"), ("late >= 5", "late >= 1e9"),
            ("  const me = {\n    /** The map changed", "  window.sea = { places: () => waters(), way: (w) => wayOf(w, waters(), Math.random), call: (w) => !!me.call(w), guest: () => visit?.what ?? null, away: () => { visit = null; } };\n  const me = {\n    /** The map changed"))
    # The AI players don't wait for the board until the last tiles: only the end is looked at here.
    patched(board, "**/games/leeward/board.js*", ("async whenIdle() {", "async whenIdle() {\n      if (view?.pile > 2) return;"))
    board.goto(BASE + "/board/")
    a("POST", "/developer", {"allowNoLocalPlayer": True})
    a("POST", "/layout", {"seats": 4})
    for _ in range(3):
        a("POST", "/ai", {})
    a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "short", "river": False}})
    a("POST", "/game/start")
    board.wait_for_selector(".cq-tile")
    began = time.time()
    wait(lambda: a("GET", "/state")["phase"] == "finished", 100, "the game to end")
    print(f"played in {time.time() - began:.0f} s")
    board.locator(".cqw-sign").wait_for(timeout=30000)
    assert not board.locator("#stats-button").is_visible(), "the awards are offered before the winner was shown"
    board.wait_for_timeout(3600)
    board.screenshot(path=f"{OUT}/winner.png")
    board.locator("#stats-button").wait_for(timeout=30000)
    wait(lambda: board.locator(".cqw").count() == 0, 5, "the celebration to end")
    wait(lambda: board.locator(".cq-fill").count() > 20 and board.evaluate("[...document.querySelectorAll('.cq-tile')].every((e) => e.matches('.cq-flat') || e.querySelector('canvas'))"), 60, "the sea to be painted")
    board.wait_for_timeout(1500)
    board.screenshot(path=f"{OUT}/end.png")
    # Where the large guests may come up now: under no box, window or button, and not in the outer rim (E-331).
    hidden = board.evaluate("""() => {
      const w = document.querySelector('.cq-world'), r = w.parentElement.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(w).transform), at = (x, y) => { const p = new DOMPoint(x * 150, y * 150).matrixTransform(m), k = r.width / w.parentElement.offsetWidth; return [r.x + p.x * k, r.y + p.y * k]; };
      const covers = [...document.querySelectorAll('.kit-plate, .cq-panel, #corners .corner, #lobby-button, #stats-button, #result-button')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()), all = sea.places();
      const bad = all.filter(({ x, y }) => { const [u, v] = at(x, y), [p, q] = at(x + 1, y), h = Math.hypot(p - u, q - v) / 2 - 1; return u - h < 60 || v - h < 60 || u + h > innerWidth - 60 || v + h > innerHeight - 60 || covers.some((c) => u + h > c.left && u - h < c.right && v + h > c.top && v - h < c.bottom); });
      return { places: all.length, bad: bad.length, covers: covers.length, way: !!sea.way('sub') };
    }""")
    print("places for the large guests at the end:", hidden)
    assert hidden["places"] >= 6 and hidden["way"] and hidden["covers"] > 8 and not hidden["bad"], f"a large guest could come up where it is hidden: {hidden}"
    # Those in the air fly over the finished sea, too (E-332), and all nine come by in turn.
    for what in ("zeppelin", "concorde", "dragon"):
        assert board.evaluate("(w) => { sea.away(); return sea.call(w) && sea.guest(); }", what) == what, f"the {what} doesn't fly over the finished sea"
    board.evaluate("sea.away()")
    said = board.locator(".kit-plate").all_inner_texts() + board.locator(".cq-house").all_inner_texts()
    assert not any("flag" in t for t in said) and board.locator(".cq-left").count() == 0, f"flags beside the points at the end: {said}"

    eye = br.new_page()

    def bare(name):
        """How many spots at the board's rim show the chart, which is brown, and not the sea."""
        shot = base64.b64encode(board.screenshot(path=f"{OUT}/{name}.png")).decode()
        return eye.evaluate("""async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
          let n = 0; const look = (x, y) => { const p = g.getImageData(x, y, 1, 1).data; if (p[0] > p[2] + 12) n++; };
          for (let x = 4; x < i.width; x += 40) for (const y of [4, i.height - 5]) look(x, y); for (let y = 4; y < i.height; y += 40) for (const x of [4, i.width - 5]) look(x, y); return n; }""", shot)
    calm = bare("end")
    assert calm < 6, f"the finished sea doesn't cover the board: {calm} spots"
    # Arrows in the corners: nothing moves, nothing grows.
    lies, fill = board.evaluate(LIES), board.locator(".cq-fill").count()
    board.locator("#corners [data-face=north]").click()
    board.wait_for_timeout(1500)
    assert all(near(x, y, 3) for x, y in zip(lies, board.evaluate(LIES))) and board.locator(".cq-fill").count() == fill, "a corner arrow moved the finished map"
    board.locator("#corners [data-face=south]").click()
    board.wait_for_timeout(800)
    # Halfway through a turn the corners show the sea as well.
    board.evaluate("() => { const w = document.querySelector('.cq-world'); window.half = 0; const f = () => { const m = new DOMMatrix(getComputedStyle(w).transform), d = Math.abs(Math.atan2(m.b, m.a) * 180 / Math.PI) % 90; if (d > 25 && d < 65) half++; requestAnimationFrame(f); }; f(); }")
    board.locator("[data-spin='1']").first.click()
    worst = 0
    for k in range(4):
        worst = max(worst, bare(f"turning-{k}"))
    assert worst < 6, f"empty corners while the map turns: {worst} spots"
    board.wait_for_timeout(2500)
    assert board.locator(".cq-fill").count() == fill, "turning made the sea grow again"
    # Where a player's points came from.
    board.locator(".cq-house").first.click()
    wait(lambda: board.locator(".cq-worth").count() > 0, 3, "the player's points on the map")
    board.wait_for_timeout(900)
    board.screenshot(path=f"{OUT}/points-of-one.png")
    got = sum(int(x) for x in board.locator(".cq-worth").evaluate_all("(l) => l.map((e) => e.textContent)"))
    has = int(board.locator(".cq-house b").first.inner_text())
    assert got == has, f"the map tells {got} points, the list {has}"
    board.locator(".cq-house").first.click()
    assert not board.locator(".cq-worth").count(), "a second tap doesn't put them away"
    # A lighthouse a gap stopped: its sign says where, as the board shows it now (turned by a quarter) (E-303), and the sea keeps its colour (E-313).
    # The colour of the open sea at the left edge.
    sea = lambda: eye.evaluate("""async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d');
          g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 60, i.height, 0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }""", base64.b64encode(board.screenshot()).decode())
    calm_sea = sea()
    towers = board.evaluate("""async () => {
      const { TILES } = await import('/games/leeward/assets/tiles.js'), laid = [...document.querySelectorAll('.cq-tile:not(.cq-fill)')].map((e) => e.getBoundingClientRect());
      const mid = (r) => [r.x + r.width / 2, r.y + r.height / 2], size = laid[0].width, has = (x, y) => laid.some((r) => { const [u, w] = mid(r); return Math.hypot(u - x, w - y) < size / 3; });
      return laid.map(mid).map(([x, y]) => ({ x, y, gaps: [['above', 0, -1], ['to the right', 1, 0], ['below', 0, 1], ['to the left', -1, 0]].filter(([, dx, dy]) => ![1, 2].every((k) => has(x + k * dx * size, y + k * dy * size))).map((g) => g[0]) }));
    }""")
    seen = 0
    for t in towers:
        board.mouse.click(t["x"], t["y"])
        board.wait_for_timeout(450)
        sign = board.locator(".cq-sign:not(.cq-gone)")
        if not sign.count():
            continue
        if "Lighthouse" in sign.inner_text() and t["gaps"]:
            why = sign.locator(".cq-why").inner_text()
            assert why.startswith("It saw no further ") and all((g in why) == (g in t["gaps"]) for g in ("above", "to the right", "below", "to the left")), f"{why!r}, but gaps {t['gaps']}"
            board.wait_for_timeout(500)
            assert sea()[0] < calm_sea[0] + 25, f"the sea gets paler with the sign: {calm_sea} -> {sea()}"  # (paler: 65 more red; the view may move a little)
            board.screenshot(path=f"{OUT}/end-lighthouse-{seen}.png")
            seen += 1
        board.mouse.click(t["x"], t["y"])
        board.wait_for_timeout(200)
        if seen == 3:
            break
    assert seen, "no lighthouse with a gap at the end"
    print("lighthouses with a gap explained:", seen)
    # Again.
    board.click(".cq-again")
    board.locator(".cqw-sign").wait_for()
    board.wait_for_timeout(900)
    board.locator(".cqw").click(position={"x": 40, "y": 300})
    wait(lambda: board.locator(".cqw").count() == 0, 4, "a tap to end the celebration")
    board.click("#stats-button")
    board.locator(".stats-panel").wait_for()
    board.wait_for_timeout(700)
    board.screenshot(path=f"{OUT}/awards.png")
    br.close()


def sheet(p):
    """The tiles still to come: only while an Expert plays, its numbers the table's, also from the side."""
    br = p.chromium.launch(args=NO_GL)
    board = br.new_page(viewport={"width": 1920, "height": 1080})
    watch(board, "board")
    board.goto(BASE + "/board/")
    a("POST", "/layout", {"seats": 4})
    for _ in range(3):
        a("POST", "/ai", {})
    a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "full"}})
    ids = [x["id"] for x in a("GET", "/state")["players"]]
    for i in ids:
        a("POST", f"/players/{i}/ai-options", {"options": {"level": "easy"}})
    a("POST", "/game/start")
    count, total = board.locator(".cq-count"), "() => [...document.querySelectorAll('.cq-kinds b')].reduce((n, e) => n + parseInt(e.textContent), 0)"
    count.wait_for()
    wait(lambda: int(count.locator("b").inner_text()) < 78, 30, "a few moves")
    assert count.is_disabled(), "nobody counts, and still the number is a button"
    a("POST", f"/players/{ids[1]}/ai-options", {"options": {"level": "expert"}})
    wait(lambda: count.is_enabled(), 15, "the number to be a button when an Expert plays")
    for turn, cols in ((0, 9), (1, 6)):
        if turn:
            board.locator("#corners [data-face=west]").click()
            wait(lambda: board.locator(".cq-upper.cq-side").count(), 5, "the board to face the side")
            board.wait_for_timeout(500)
        count.click()
        board.locator(".cq-tally").wait_for()
        assert board.locator(".cq-kinds figure").count() == 36
        assert len(set(board.evaluate("() => [...document.querySelectorAll('.cq-kinds figure')].map((e) => e.offsetLeft)"))) == cols
        wide = board.evaluate("() => { const r = document.querySelector('.cq-tally section').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; }")
        assert min(wide) > 0, f"the sheet sticks out: {wide}"
        # It keeps count while it is open: the number and the kinds agree, but for the few tiles that stay out.
        was = board.evaluate(total)
        wait(lambda: board.evaluate(total) < was, 30, "the sheet to count the next tile")
        both = board.evaluate("() => [[...document.querySelectorAll('.cq-kinds b')].reduce((n, e) => n + parseInt(e.textContent), 0), Number(document.querySelector('.cq-tally h3').textContent.match(/\\d+/)[0])]")
        assert 0 <= both[0] - both[1] < 3, both
        board.wait_for_timeout(600)
        board.screenshot(path=f"{OUT}/leeward-tiles-left-{'side' if turn else 'south'}.png")
        board.mouse.click(8, 540)
        wait(lambda: board.locator(".cq-tally").count() == 0, 3, "a tap to put the sheet away")
    count.click()
    board.locator(".cq-tally").wait_for()
    a("POST", f"/players/{ids[1]}/ai-options", {"options": {"level": "clever"}})
    wait(lambda: board.locator(".cq-tally").count() == 0 and count.is_disabled(), 15, "the sheet to go with the last Expert")
    br.close()


def main():
    parts = os.environ.get("PARTS", "moves ending sheet").split()
    for part in parts:
        proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS={"ending": "1", "sheet": "900"}.get(part, "200"), PUBLIC_URL=BASE, ALLOW_NO_LOCAL_PLAYER="1" if part == "sheet" else "0", BOARD_PACE_TIMEOUT_MS="50" if part == "ending" else "4000")
        try:
            with sync_playwright() as p:
                {"moves": moves, "ending": ending, "sheet": sheet}[part](p)
        finally:
            proc.terminate()
            proc.wait()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward's moves and its end:", ", ".join(parts))


if __name__ == "__main__":
    main()
