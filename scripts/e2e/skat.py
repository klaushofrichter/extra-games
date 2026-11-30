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
    still face their players;
  - E-063: the phone's hand (10 and 12 cards) at 375 x 812, 375 x 635, 320 x 568 and 430 x 932, every card inside the
    screen with its index uncovered; the board facing each of its four edges with the corner arrows (nothing over the
    platform's buttons, the plates or the corner panel), and a made-up mid-hand board with a declarer on every edge in
    every facing; Pause, Resume and Next hand on the result; the card back changed while a card is held at the edge;
    every played card drawn where its flight ended.

  SKAT_GALLERY_ONLY=1 checks only the made-up boards (quick, for working on the layout).

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/skat.py out/
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, grab as grab_at, layout_check, sling as sling_off  # noqa: E402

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

seen = {"edgeBack": False, "hands": [], "twelve": False, "paused": False, "three": False, "turned": False, "bid": False, "declared": False, "bounce": False, "landed": False, "result": False, "next": False, "checked": set()}


# Where a finger takes a card: its left part first (the hand overlaps from the right).
XS = (0.3, 0.15, 0.5, 0.7, 0.85)


def grab(el):
    return grab_at(el, XS)


def sling(d, el):
    """Push a card up and off the top of the phone."""
    sling_off(d, el, ".skd", XS)


EDGE_BACK = "() => [...document.querySelectorAll('.sling-layer .sling-item img')].filter((i) => i.closest('.sling-item').style.visibility !== 'hidden').map((i) => i.getAttribute('src'))"


# Continuity (E-063): the last place of every card's flight on the board, and where the board draws it the frame after
# it landed: a played card in the trick, a swept trick's card on top of the winner's pile.
LANDINGS = """() => {
  window.skLandings = [];
  const flying = new Map();
  const rect = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
  const loop = () => {
    for (const f of document.querySelectorAll('.sling-flight')) {
      const c = f.querySelector('.sk-card'), i = c?.querySelector('img');
      if (c) flying.set(f, { src: i?.getAttribute('src') ?? '', r: rect(c), t: performance.now() });
    }
    for (const [f, v] of flying) if (!f.isConnected) {
      flying.delete(f);
      const here = [...document.querySelectorAll('.sk-trick .sk-card')].find((c) => c.querySelector('img')?.getAttribute('src') === v.src);
      if (here) window.skLandings.push({ src: v.src, flight: v.r, drawn: rect(here) });
    }
    requestAnimationFrame(loop);
  };
  loop();
}"""


def sling_held(d, el, board):
    """Push a card partly off the phone and hold it: the board shows its back at the player's edge. The card back is
    changed in the board's settings meanwhile, and the held card shows the new back (E-063); then it is let go above
    the top and played."""
    b = el.bounding_box()
    x, y = grab(el) or (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    top = d.evaluate("document.querySelector('.skd').getBoundingClientRect().top")
    d.mouse.move(x, y)
    d.mouse.down()
    for i in range(1, 16):
        d.mouse.move(x + 6 * i / 15, y + (top - b["height"] * 0.35 - y) * i / 15)
        time.sleep(0.015)
    wait(lambda: any("/backs/classic.webp" in s for s in board.evaluate(EDGE_BACK)), 5, "the held card's back at the player's edge")
    shot(board, "board-edge-back-classic")
    for back in ["skylar", "classic"]:
        a("POST", "/game/prefs", {"prefs": {"back": back}})
        wait(lambda: (lambda srcs: srcs and all(f"/backs/{back}.webp" in s for s in srcs))(board.evaluate(EDGE_BACK)), 5, f"the held card shows the {back} back")
        if back == "skylar":
            shot(board, "board-edge-back-skylar")
    for i in range(1, 8):
        d.mouse.move(x + 6, top - b["height"] * 0.35 - b["height"] * 0.5 * i / 7)
        time.sleep(0.015)
    d.mouse.up()
    seen["edgeBack"] = True


def layout_once(d, what):
    key = f"{d.label}:{what}"
    if key in seen["checked"]:
        return
    seen["checked"].add(key)
    time.sleep(0.3)
    check(d, f"{d.label} {what}")
    shot(d, f"deck-{what}-{d.label}")

# ---------- the board's layout in all four facings (E-063) ----------

# The rectangles that must stay apart on the board, from the elements drawn: the corner panel, the seat plates (with a
# badge on each), the trick, the stacks, the skat by the declarer, the result, and the platform's own buttons (the
# corner arrows, Lobby, the gear and the tools). Cards lie tilted a few degrees, so their boxes are taken a little in.
OVERLAPS = """() => {
  const vis = (e) => e && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length;
  const box = (e, k) => { const r = e.getBoundingClientRect(); return { l: r.left + k, t: r.top + k, r: r.right - k, b: r.bottom - k, w: r.width, h: r.height, el: e }; };
  const all = (sel, k) => [...document.querySelectorAll(sel)].filter(vis).map((e) => box(e, k)).filter((r) => r.w > 2 && r.h > 2);
  const g = {
    panel: all('.sk-info', 1),
    result: all('.sk-panel:not([hidden])', 1),
    plates: all('.sk-root .kit-plate', 1).concat(all('.sk-root .kit-plate .sk-badge', 1)),
    trick: all('.sk-trick .sk-card', 16),
    stacks: all('.sk-stacks .sk-stack:not(.sk-skat-by) .sk-card', 14),
    counts: all('.sk-stacks .sk-stack:not(.sk-skat-by) b', 1),
    skatby: all('.sk-skat-by .sk-card', 14),
    platform: all('#corners button, #lobby-button, #settings-button, #tools-button, #flip-button, .fake-platform', 1),
  };
  const pairs = [['panel', 'plates'], ['panel', 'trick'], ['panel', 'stacks'], ['panel', 'skatby'], ['panel', 'platform'],
    ['plates', 'trick'], ['plates', 'stacks'], ['plates', 'skatby'], ['platform', 'trick'], ['platform', 'stacks'], ['platform', 'skatby'],
    ['stacks', 'trick'], ['stacks', 'skatby'], ['skatby', 'trick'], ['result', 'plates'], ['result', 'platform'], ['result', 'panel']];
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const out = [];
  for (const [x, y] of pairs) for (const a of g[x]) for (const b of g[y]) if (a.el !== b.el && !a.el.contains(b.el) && !b.el.contains(a.el) && hit(a, b))
    out.push(`${x} [${Math.round(a.l)},${Math.round(a.t)},${Math.round(a.r)},${Math.round(a.b)}] / ${y} [${Math.round(b.l)},${Math.round(b.t)},${Math.round(b.r)},${Math.round(b.b)}]`);
  // Stacks of different players, and everything inside the board.
  const seatOf = (e) => e.closest('.sk-stack')?.dataset.seat;
  for (const a of g.stacks) for (const b of g.stacks) if (seatOf(a.el) < seatOf(b.el) && hit(a, b)) out.push(`stacks of ${seatOf(a.el)} and ${seatOf(b.el)}`);
  for (const k of ['panel', 'trick', 'stacks', 'skatby', 'plates']) for (const a of g[k]) if (a.l < -2 || a.t < -2 || a.r > 1922 || a.b > 1082) out.push(`${k} leaves the board`);
  return out;
}"""

# A board with four players mid-hand, drawn from a made-up view: every plate with a badge, a stack at every active
# player, a full trick, and the skat by a declarer on the given edge; the board facing `front`.
GALLERY = """async ([front, declEdge, handNo]) => {
  const kit = await import('/shared/board-kit.js');
  const mod = await import('/games/skat/board.js');
  document.querySelector('#sk-gallery')?.remove();
  const host = document.createElement('div');
  host.id = 'sk-gallery';
  host.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:100000;background:#000';
  document.body.appendChild(host);
  const edges = ['south', 'west', 'north', 'east'];
  const pos = kit.seatPositions(edges);
  const seatOf = (e) => edges.indexOf(e);
  const decl = seatOf(declEdge);
  // The dealer sits out: the player after the declarer's left... any seat that is not the declarer.
  const out = (decl + 2) % 4;
  const order = [0, 1, 2, 3];
  const active = order.filter((s) => s !== out);
  const names = { 0: 'Klaus', 1: 'Jo', 2: 'Rosa (AI)', 3: 'Maximilian' };
  const trickCards = ['cJ', 'hT', 'h9'];
  const view = {
    seat: null, phase: 'playing', handNo, hands: 12, order, active, dealer: out, out, names,
    totals: { 0: 123, 1: -45, 2: 310, 3: 0 }, turn: active[0], myTurn: false, role: null, hand: [],
    bidding: { stage: 2, speaker: 0, listener: 1, awaiting: 'say', bid: 36, calls: [], passed: [] }, nextBid: 40,
    declarer: decl, bid: 36, tookSkat: true, contract: { game: 'h', hand: false, ouvert: false, schneider: false, schwarz: false },
    skat: null, open: null, trick: active.map((s, i) => ({ seat: s, card: trickCards[i] })), leader: active[0],
    played: Array.from({ length: 21 }, () => ({ seat: 0, card: 'c7' })), lastTrick: null,
    tricks: Object.fromEntries(active.map((s, i) => [s, [10, 1, 3][i]])), legal: [], last: null, list: [], winners: [],
    resultMs: 30000, paused: null, seed: 1234,
  };
  const info = {
    players: order.map((s) => ({ id: 'p' + s, name: names[s], kind: s === 2 ? 'ai' : 'human', location: 'local', seat: s, connected: true, ready: true, color: ['#e5484d', '#3e9bf5', '#f2b81c', '#46a758'][s] })),
    seatColors: {}, seatEdges: edges, seatPositions: pos, frontEdge: front, rotation: kit.ROT[front], controlSeats: [0], boardControl: true,
    settings: {}, prefs: { back: declEdge === 'west' || declEdge === 'south' ? 'skylar' : 'classic' }, timers: {}, now: Date.now(), receivedAt: Date.now(), over: false, aiThinking: [], sound: false,
  };
  const b = mod.mount(host, { gameId: 'skat', act: async () => ({ ok: true }), skipTimer: async () => ({ ok: true }), assetUrl: (p) => p });
  b.update(view, [], info);
  // A badge on every plate (the guide's check: keep clear of where a badge would be, on every plate).
  for (const p of host.querySelectorAll('.kit-plate')) if (!p.querySelector('.sk-badge')) p.insertAdjacentHTML('beforeend', '<span class="sk-badge">Declarer</span>');
  // The platform's corner arrows and Lobby button beside its corner (D-227), where the table draws them.
  const fake = (l, t, w, h) => host.insertAdjacentHTML('beforeend', `<div class="fake-platform" style="position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;border:2px dashed #f0f;z-index:99"></div>`);
  for (const [l, t] of [[32, 32], [1830, 32], [32, 990], [1830, 990]]) fake(l, t, 58, 58);
  fake(1700, 32, 118, 44);
  await new Promise((r) => setTimeout(r, 900));
  return host.querySelectorAll('.sk-card').length;
}"""


def board_gallery(browser):
    """The board's layout from a made-up mid-hand view: an east and a west declarer, each in all four facings."""
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    watch(page, "gallery")
    page.goto(BASE + "/board/")
    page.wait_for_selector("button.tile")
    for i, decl in enumerate(["east", "west", "north", "south"]):
        for j, front in enumerate(["south", "west", "north", "east"]):
            n = page.evaluate(GALLERY, [front, decl, 1 + 4 * i + j])  # each its own scatter of the trick (E-063)
            assert n > 10, f"the gallery drew {n} cards"
            bad = page.evaluate(OVERLAPS)
            # The panel's text turns to the facing, the panel stays where it is.
            tf = page.evaluate("() => document.querySelector('#sk-gallery .sk-info-in').style.transform")
            assert f"rotate({ {'south': 0, 'west': 90, 'north': 180, 'east': -90}[front] }deg)" in tf, tf
            r = page.evaluate("() => { const r = document.querySelector('#sk-gallery .sk-info').getBoundingClientRect(); return [r.left, r.top]; }")
            assert abs(r[0] - 108) < 2 and abs(r[1] - 14) < 2, f"the corner panel moved: {r}"
            if decl in ("east", "west") or front == "south":
                shot(page, f"board-layout-{decl}-declarer-facing-{front}")
            if bad:
                problems.append(f"board layout, declarer {decl}, facing {front}: " + "; ".join(bad[:6]))
    page.close()


# The hand on a phone (E-063): every card inside the screen, every card's index (the top-left corner) uncovered, no
# sideways scrolling. Checked at the iPhone X's full screen, with its browser bars, the smallest supported phone and a
# large one.
HAND = """() => {
  const cards = [...document.querySelectorAll('.skd-card')], W = innerWidth, H = innerHeight, bad = [];
  for (const e of cards) {
    const r = e.getBoundingClientRect();
    if (r.left < -0.5 || r.right > W + 0.5 || r.top < -0.5 || r.bottom > H + 0.5) bad.push(`${e.dataset.card} outside the screen`);
    for (const [fx, fy] of [[0.07, 0.06], [0.12, 0.12], [0.08, 0.2], [0.16, 0.06]]) {
      const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      if (!t || !e.contains(t)) { bad.push(`${e.dataset.card}'s index is covered`); break; }
    }
  }
  if (document.scrollingElement.scrollWidth > W + 1) bad.push('the page scrolls sideways');
  const rows = new Set(cards.map((e) => Math.round(e.getBoundingClientRect().top / 8)));
  return { n: cards.length, w: cards[0] ? Math.round(cards[0].getBoundingClientRect().width) : 0, rows: rows.size, bad };
}"""
SIZES = [(375, 812), (375, 635), (320, 568), (430, 932)]


def hand_check(d, n, what):
    """The phone's hand at every size, n cards; back to the phone's own size afterwards."""
    own = d.viewport_size
    for w, h in SIZES:
        d.set_viewport_size({"width": w, "height": h})
        time.sleep(0.5)
        r = d.evaluate(HAND)
        if r["n"] != n:
            problems.append(f"{d.label} {what} at {w}x{h}: {r['n']} cards, expected {n}")
        if r["bad"]:
            problems.append(f"{d.label} {what} at {w}x{h}: " + "; ".join(r["bad"][:5]))
        seen["hands"].append(f"{n} cards at {w}x{h}: {r['rows']} rows, {r['w']} px wide")
        shot(d, f"deck-hand-{n}-{w}x{h}")
    d.set_viewport_size(own)
    time.sleep(0.4)


def face(board, edge):
    """Turn the board with the platform's corner arrow for that edge (facing any, D-227)."""
    board.locator(f'#corners button[data-face="{edge}"]').click()
    deg = {"south": 0, "west": 90, "north": 180, "east": -90}[edge]
    wait(lambda: f"rotate({deg}deg)" in board.locator(".sk-info-in").evaluate("e => e.style.transform"), 10, f"the corner panel's text turned to the {edge}")
    time.sleep(0.6)


def four_ways(board):
    """The board in all four facings mid-hand: the text turns, nothing overlaps the platform's buttons; ends facing north."""
    for edge in ["west", "east", "south", "north"]:
        face(board, edge)
        r = board.evaluate("() => { const r = document.querySelector('.sk-info').getBoundingClientRect(); return [r.left, r.top]; }")
        assert abs(r[0] - 108) < 2 and abs(r[1] - 14) < 2, f"the corner panel moved: {r}"
        assert board.locator("#corners button").count() == 4, "the corner arrows stay during the game"
        bad = board.evaluate(OVERLAPS)
        if bad:
            problems.append(f"board facing {edge}: " + "; ".join(bad[:6]))
        shot(board, f"board-facing-{edge}")
    seen["turned"] = True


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
        if not seen["twelve"]:
            hand_check(d, 12, "twelve cards")
            seen["twelve"] = True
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
        if seen["landed"] and not seen["edgeBack"]:
            sling_held(d, card, board)
        else:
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
            board_gallery(browser)
            if os.environ.get("SKAT_GALLERY_ONLY"):  # only the board's layout, for working on it
                browser.close()
                print("\n".join(problems + errors) or "gallery ok")
                sys.exit(1 if problems or errors else 0)
            board = browser.new_page(viewport={"width": 1920, "height": 1080})
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            decks = [phone(browser, "Klaus", 375, 812), phone(browser, "Jo", 320, 568)]
            a("POST", "/ai", {})
            # A fixed seed (E-056): the same deals every run, so the small phone wins a bid and announces whatever the timing.
            T.start_game(board, "skat", decks, {"hands": "12", "turnSeconds": 0, "nextSeconds": 30, "seed": SEED})
            for d in decks:
                d.wait_for_selector(".skd-card")
            board.wait_for_selector(".sk-root .kit-plate")
            board.evaluate(LANDINGS)
            time.sleep(1.2)
            shot(board, "board-start")
            assert board.locator(".sk-root .kit-plate").count() == 3, "three seat plates"
            assert board.locator(".sk-mid .sk-back").count() == 2, "the skat face down"
            assert board.locator(".sk-info").inner_text().startswith("Hand 1 of 12"), board.locator(".sk-info").inner_text()
            assert board.locator(".sk-trick img").count() == 0, "a card on the board before anyone played"

            T.rules_sheet(decks[1], "Skat", 4, shot="rules")

            for d in decks:
                assert d.locator(".skd-card").count() in (0, 10), f"{d.label} shows {d.locator('.skd-card').count()} cards"
            # The phone of the player dealt in holds ten faces whose images load.
            for d in decks:
                if d.locator(".skd-card").count():
                    wait(lambda: d.evaluate("[...document.querySelectorAll('.skd-card img')].every(i => i.complete && i.naturalWidth > 0)"), 10, f"{d.label}: card images")
                    shot(d, f"deck-start-{d.label}")
                    hand_check(d, 10, "ten cards")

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
                    if results <= 2:
                        # Pause stops the countdown (E-063); Resume continues it, Next hand deals at once even while paused.
                        board.locator(".sk-pause").click()
                        wait(lambda: board.locator('.sk-pause[data-a="resume"]').count() == 1, 5, "Pause turned into Resume")
                        left = board.locator(".sk-left").inner_text()
                        assert left.startswith("Paused"), left
                        time.sleep(1.6)
                        assert board.locator(".sk-left").inner_text() == left, "the countdown went on while paused"
                        shot(board, f"board-result-paused-{results}")
                        if results == 1:
                            board.locator(".sk-pause").click()
                            wait(lambda: board.locator('.sk-pause[data-a="pause"]').count() == 1, 5, "Resume turned into Pause")
                            wait(lambda: board.locator(".sk-left").inner_text().startswith("Next hand in"), 5, "the countdown resumed")
                            shot(board, "board-result-resumed")
                        else:
                            bad = board.evaluate(OVERLAPS)
                            if bad:
                                problems.append("the result, turned: " + "; ".join(bad[:6]))
                            assert "rotate(180deg)" in board.locator(".sk-panel").evaluate("e => e.style.transform"), "the result faces the board's front"
                        seen["paused"] = True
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
                if results == 1 and not seen["turned"] and board.locator(".sk-stacks .sk-stack:not(.sk-skat-by)").count() and any(d.locator(".skd-card.ok").count() for d in decks):
                    # Mid-hand, a phone to play (the table waits): the board in all four facings, then facing north.
                    four_ways(board)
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
            assert seen["twelve"], "never checked a hand of twelve cards"
            # A played card lies where its flight ended (E-063): within 2 px, the flight's last frame against the trick.
            landings = board.evaluate("window.skLandings")
            assert len(landings) >= 5, f"only {len(landings)} landings seen"
            for x in landings:
                off = max(abs(p - q) for p, q in zip(x["flight"], x["drawn"]))
                if off > 2.5:
                    problems.append(f"a card moved {off:.1f} px after landing: {x}")
            seen["landings"] = len(landings)
            assert seen["edgeBack"], "never changed the card back while a card was held at the edge"
            assert seen["paused"], "never paused the countdown"
            assert seen["turned"], "never turned the board"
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

            # A game of one hand, to its end (E-070): the last hand's result shows like every other, its button reads
            # "Final result after 1 hand", and only that leads to the final list.
            a("POST", "/game/end", {})
            wait(lambda: a("GET", "/state")["phase"] != "active", 10, "the game to end")
            if a("GET", "/state")["phase"] != "idle":
                a("POST", "/game/close", {})
            T.start_game(board, "skat", decks, {"hands": "1", "turnSeconds": 0, "nextSeconds": 0, "seed": SEED})
            end = time.time() + 300
            while time.time() < end and not board.locator(".sk-panel:not([hidden]) .sk-go").count():
                # The phones redraw as the new game deals (a button can move or be replaced under the click): a click
                # that doesn't land in 3 s is tried again on the next round, with the phone's state as it is then.
                acted = False
                for d in decks:
                    d.set_default_timeout(3000)
                    try:
                        acted = take_turn(d, board, bidder=False)
                    except PlaywrightTimeout:
                        acted = False
                    finally:
                        d.set_default_timeout(30000)
                    if acted:
                        break
                if not acted:
                    time.sleep(0.2)
            assert board.locator(".sk-panel h2").inner_text().startswith("Hand 1"), board.locator(".sk-panel h2").inner_text()
            label = board.locator(".sk-go").inner_text()
            assert label == "Final result after 1 hand", label
            assert board.locator(".sk-left").inner_text() == "Tap the button for the final result", board.locator(".sk-left").inner_text()
            time.sleep(0.5)
            assert "The list after" not in board.locator(".sk-panel").inner_text(), "the final list came before its button"
            shot(board, "board-result-last")
            board.locator(".sk-go").click()
            wait(lambda: "The list after 1 hands" in board.locator(".sk-panel").inner_text() or "The list after 1 hand" in board.locator(".sk-panel").inner_text(), 5, "the final list after the last result")
            shot(board, "board-final-list")
            seen["final"] = True
            browser.close()
    finally:
        proc.terminate()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print("hands: " + "; ".join(seen["hands"]))
    print(f"ok: Skat, {HANDS} hands played with slung cards; seen {dict((k, v) for k, v in seen.items() if k not in ('checked', 'hands'))}; screenshots in {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Skat browser check::{e}")
        raise
