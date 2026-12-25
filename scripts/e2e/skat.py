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
  - E-068, the learning aids, both settings on: the board's panel counts the declarer's and the defenders' card points
    (120 with the skat at the end); the Hint button on the phones in the bidding opens the bid hint below the hand with
    a suggestion and its explanation (at 375 x 812 and 320 x 568), and the strong AI's view finishes in its worker with
    the phone's CPU slowed down four times (Emulation.setCPUThrottlingRate 4; timed, and the same valuation timed on the
    main thread); the hand's cards are exactly as large and where they were with the settings off and on, the hint open
    or closed, at every phone size (a made-up phone).

  - E-075, the bid hint in the deck beside the board (games-service D-175, *Play from the board*, a Table Host of its
    own at 1600 x 900 with a touchscreen): the board kit's wide bar shows while the hint is open, clear of the hint and
    behind every card (E-076),
    and goes when it closes; the page follows one finger, one finger that starts sideways, two fingers, a mouse drag
    (a touchscreen that reaches the browser as one), a drag from the status box and the line, and the bar's thumb; a
    card pressed and dragged is the card's, not a scroll, and in the play a card slung with a finger is played. On the phones the page has no bar (touch-scroll) and scrolls as before.

  - E-083, the end of the whole game: while the final list shows, the corner panel says who won the whole game (the
    list's highest total, the plates' Winner badges) with that total, not the last hand's result; at the real game's
    end and on made-up final boards (screenshots at deviceScaleFactor 2): one winner and a tie of three, long names, the
    board facing each of its four edges, the text inside the panel.

  SKAT_PORT sets the Table Host's port (default 8099); SKAT_DECK_PORT the one for the deck beside the board (8103).

  SKAT_FINAL_ONLY=1 checks only the made-up final boards (E-083).

  SKAT_GALLERY_ONLY=1 checks only the made-up boards (quick, for working on the layout).

  SKAT_DECK_ONLY=1 checks only the deck beside the board (E-075).

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/skat.py out/
"""
import base64, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright  # noqa: E402
from common import errors, players, start_table, table_api, watch, wait  # noqa: E402
from game_check import TableCheck, grab as grab_at, layout_check, sling as sling_off  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("SKAT_PORT", "8099"))
DECK_PORT = int(os.environ.get("SKAT_DECK_PORT", "8103"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "skat", layout_check(cards=None))
a, shot, check, phone, problems = T.a, T.shot, T.check, T.phone, T.problems
CHROMIUM = os.environ.get("CHROMIUM_PATH")
HANDS = 3
SEED = int(os.environ.get("SKAT_SEED", "271828"))

seen = {"points": False, "pointsEnd": False, "hint": [], "deckSame": 0, "edgeBack": False, "hands": [], "twelve": False, "paused": False, "three": False, "turned": False, "bid": False, "declared": False, "bounce": False, "landed": False, "result": False, "next": False, "checked": set()}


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


# The board at the end of the whole game (E-083), from a made-up view: the final list in the middle, the last hand's
# result still in the view (`last`, the declarer), the winners given; the board facing `front`.
FINAL_BOARD = """async ([front, names, totals, winners]) => {
  const kit = await import('/shared/board-kit.js');
  const mod = await import('/games/skat/board.js');
  document.querySelector('#sk-gallery')?.remove();
  const host = document.createElement('div');
  host.id = 'sk-gallery';
  host.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:100000;background:#000';
  document.body.appendChild(host);
  const edges = ['south', 'west', 'north', 'east'].slice(0, names.length);
  const order = edges.map((_, i) => i);
  const contract = { game: 'grand', hand: false, ouvert: false, schneider: false, schwarz: false };
  const last = { no: 3, passedIn: false, declarer: 1, contract, game: 'Grand', bid: 48, won: true, value: 48, level: 2, matadors: { with: true, n: 1 }, points: 72, tricks: 6, schneider: false, schwarz: false, overbid: false,
    scores: Object.fromEntries(order.map((s) => [s, s === 1 ? 98 : 0])), totals, skat: ['c7', 'd8'] };
  const list = [{ ...last, no: 1, totals: Object.fromEntries(order.map((s) => [s, 0])) }, { ...last, no: 2 }, last];
  const view = {
    seat: null, phase: 'over', handNo: 3, hands: 3, order, active: order.slice(0, 3), dealer: 0, out: null, names: Object.fromEntries(names.map((n, i) => [i, n])),
    totals, turn: null, myTurn: false, role: null, hand: [], bidding: null, nextBid: null,
    declarer: 1, bid: 48, tookSkat: true, contract, skat: null, open: null, trick: [], leader: null, played: [], lastTrick: null,
    tricks: {}, legal: [], last, list, winners, resultMs: 0, paused: null, seed: 4711,
  };
  const info = {
    players: order.map((s) => ({ id: 'p' + s, name: names[s], kind: 'human', location: 'local', seat: s, connected: true, ready: true, color: ['#e5484d', '#3e9bf5', '#f2b81c', '#46a758'][s] })),
    seatColors: {}, seatEdges: edges, seatPositions: kit.seatPositions(edges), frontEdge: front, rotation: kit.ROT[front], controlSeats: [0], boardControl: true,
    settings: {}, prefs: {}, timers: {}, now: Date.now(), receivedAt: Date.now(), over: true, aiThinking: [], sound: false,
  };
  const b = mod.mount(host, { gameId: 'skat', act: async () => ({ ok: true }), skipTimer: async () => ({ ok: true }), assetUrl: (p) => p });
  b.update(view, [], info);
  await new Promise((r) => setTimeout(r, 700));
  return true;
}"""

# The corner panel at the end (E-083), and the final list in the middle: what each says, and whether the panel's text
# stays inside its square.
FINAL_READ = """() => {
  const info = document.querySelector('.sk-info'), inner = document.querySelector('.sk-info-in');
  const heads = [...document.querySelectorAll('.sk-panel .sk-list tr:first-child th')].slice(3).map((e) => e.textContent);
  const sums = [...document.querySelectorAll('.sk-panel .sk-list tr.sum td')].slice(3);
  const best = sums.map((e, i) => e.classList.contains('best') ? [heads[i], e.innerText] : null).filter(Boolean);
  const box = info.getBoundingClientRect();
  const out = [...inner.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1); }).map((e) => e.innerText.slice(0, 40));
  const plates = [...document.querySelectorAll('.kit-plate')].map((e) => e.innerText);
  return { plates, text: info.innerText, transform: inner.style.transform, best, badges: document.querySelectorAll('.kit-plate .sk-badge.win').length,
    list: !!document.querySelector('.sk-panel:not([hidden]) .sk-list'), outside: out, overflow: inner.scrollHeight > inner.clientHeight + 1 || inner.scrollWidth > inner.clientWidth + 1 };
}"""


def final_text_check(r, where):
    """The corner panel names exactly the list's highlighted players with their total (E-083), not the last hand."""
    text = r["text"]
    if not r["list"]:
        problems.append(f"{where}: no final list in the middle")
    if not r["best"]:
        problems.append(f"{where}: no highlighted total on the list")
        return
    if not text.startswith("Final result"):
        problems.append(f"{where}: the corner panel does not start with the final result: {text!r}")
    flat = " ".join(text.split())
    for who, total in r["best"]:
        if " ".join(who.split()) not in flat:
            problems.append(f"{where}: the winner {who!r} is not in the corner panel: {text!r}")
    total = r["best"][0][1]
    want = f"Total {total}" + (" each" if len(r["best"]) > 1 else "")
    if want not in flat:
        problems.append(f"{where}: {want!r} is not in the corner panel: {text!r}")
    verb = " win" if len(r["best"]) > 1 else " wins"
    if verb not in flat:
        problems.append(f"{where}: no {verb.strip()!r} in the corner panel: {text!r}")
    for gone in ("Hand ", "Bid ", "Trick ", "deals", "Declarer"):
        if gone in text:
            problems.append(f"{where}: the corner panel still shows the last hand ({gone.strip()!r}): {text!r}")
    # The plates show only the game's total at the end, no role from the last hand (E-083).
    for plate in r["plates"]:
        flat_plate = " ".join(plate.split())
        for gone in ("Declarer", "Deals", "Forehand", "Middlehand", "Rearhand"):
            if gone in flat_plate:
                problems.append(f"{where}: a plate still shows the last hand ({gone!r}): {flat_plate!r}")
        if "Total " not in flat_plate:
            problems.append(f"{where}: a plate shows no total: {flat_plate!r}")
    if r["badges"] != len(r["best"]):
        problems.append(f"{where}: {r['badges']} Winner badges for {len(r['best'])} highlighted totals")
    if r["outside"] or r["overflow"]:
        problems.append(f"{where}: the corner panel's text leaves its square: {r['outside']}")


def final_gallery(browser):
    """The board at the end from made-up views (E-083): one winner and a tie, short and long names, four facings;
    screenshots at deviceScaleFactor 2."""
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=2)
    watch(page, "final")
    page.goto(BASE + "/board/")
    page.wait_for_selector("button.tile")
    cases = [
        ("one", ["Klaus", "Jo", "Rosa (AI)"], {0: 120, 1: 263, 2: -40}, [1]),
        ("tie", ["Klaus", "Jo", "Rosa (AI)", "Max"], {0: 98, 1: 98, 2: 98, 3: -50}, [0, 1, 2]),
        # Names are at most 12 characters (games-service's MAX_NAME); wide letters, three of them tied.
        ("long", ["WWWWWWWWWWWW", "Bartholomäus", "Maximilian A"], {0: 1250, 1: 40, 2: -230}, [0]),
        ("long-tie", ["WWWWWWWWWWWW", "Bartholomäus", "Rosa (AI)", "MMMMMMMMMMMM"], {0: -1250, 1: -1250, 2: -1310, 3: -1250}, [0, 1, 3]),
    ]
    deg = {"south": 0, "west": 90, "north": 180, "east": -90}
    for case, names, totals, winners in cases:
        for front in ["south", "west", "north", "east"]:
            page.evaluate(FINAL_BOARD, [front, names, {str(k): v for k, v in totals.items()}, winners])
            r = page.evaluate(FINAL_READ)
            final_text_check(r, f"final board {case}, facing {front}")
            if f"rotate({deg[front]}deg)" not in r["transform"]:
                problems.append(f"final board {case}, facing {front}: the corner panel's text is not turned ({r['transform']})")
            bad = page.evaluate(OVERLAPS)
            if bad:
                problems.append(f"final board {case}, facing {front}: " + "; ".join(bad[:6]))
            if front in ("south", "north") or case == "long-tie":
                shot(page, f"board-final-{case}-facing-{front}")
                page.locator("#sk-gallery .sk-info").screenshot(path=os.path.join(OUT, f"skat-board-final-{case}-facing-{front}-panel.png"))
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


# ---------- the learning aids (E-068) ----------

# The hand's cards on a made-up phone: deck.js mounted over the page with a view in the bidding (10 cards, buttons) or
# announcing (12 cards, the game buttons), the bid hint setting off or on, the hint closed or open. Every card's place
# and width.
DECK_CARDS = """async ([hint, open, twelve, keep, given]) => {
  const mod = await import('/games/skat/deck.js');
  document.querySelector('#sk-deckcmp')?.remove();
  const host = document.createElement('div');
  host.id = 'sk-deckcmp';
  const top = document.querySelector('.skd-page')?.getBoundingClientRect().top ?? 96;
  host.style.cssText = `position:fixed;left:0;top:${top}px;right:0;bottom:0;z-index:100000;background:${getComputedStyle(document.body).backgroundColor};overflow:hidden`;
  document.body.appendChild(host);
  const ten = given ?? ['cJ', 'sJ', 'hA', 'hK', 'h9', 'h8', 's9', 's8', 'd8', 'c8'];
  const hand = twelve ? [...ten, 'dA', 'd7'] : ten;
  const view = {
    seat: 1, phase: twelve ? 'declare' : 'bidding', handNo: 1, hands: 3, order: [0, 1, 2], active: [0, 1, 2], dealer: 2, out: null,
    names: { 0: 'Ann', 1: 'Ben', 2: 'Cleo' }, totals: { 0: 0, 1: 0, 2: 0 }, turn: 1, myTurn: true, role: 'middlehand', hand,
    bidding: { stage: 1, speaker: 1, listener: 0, awaiting: 'say', bid: 0, calls: [], passed: [] }, nextBid: 18,
    declarer: twelve ? 1 : null, bid: twelve ? 18 : 0, tookSkat: twelve ? true : null, contract: null, skat: null, open: null, trick: [], leader: null,
    played: [], lastTrick: null, tricks: {}, legal: [], last: null, list: [], winners: [], resultMs: 30000, paused: null, seed: 1,
    points: null, bidHint: hint,
  };
  const info = { seat: 1, players: [], prefs: {}, settings: {}, timers: {}, now: Date.now(), receivedAt: Date.now() };
  const d = mod.mount(host, { gameId: 'skat', seat: 1, send: async () => ({ ok: true }), gesture() {}, toast() {}, vibrate() {}, assetUrl: (p) => '/games/skat/assets/' + p });
  d.update(view, [], info);
  await new Promise((r) => setTimeout(r, 300));
  if (open) {
    const b = host.querySelector('.skd-hintbtn');
    if (!b || b.hidden) return 'no Hint button';
    b.click();
    for (let i = 0; i < 50 && !host.querySelector('.skd-help-big'); i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 500));
    host.querySelector('.skd-page').scrollTop = 0;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (keep) return [];
  const out = [...host.querySelectorAll('.skd-card')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.card, Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; });
  d.destroy();
  host.remove();
  return out;
}"""


def deck_same(d):
    """The hand's cards with the bid hint off, on, and on with the hint open: the same places and sizes (E-063's grid),
    at every phone size, with 10 cards while bidding and 12 while announcing."""
    own = d.viewport_size
    for w, h in SIZES:
        d.set_viewport_size({"width": w, "height": h})
        time.sleep(0.4)
        for twelve in (False, True):
            off = d.evaluate(DECK_CARDS, [False, False, twelve, False, None])
            on = d.evaluate(DECK_CARDS, [True, False, twelve, False, None])
            assert len(off) == (12 if twelve else 10), off
            if off != on:
                problems.append(f"the hand at {w}x{h} ({len(off)} cards) differs with the bid hint on: {off[:2]} / {on[:2]}")
            if not twelve:
                opened = d.evaluate(DECK_CARDS, [True, True, twelve, False, None])
                if opened != off:
                    problems.append(f"the hand at {w}x{h} differs with the hint open: {off[:2]} / {opened[:2] if isinstance(opened, list) else opened}")
            seen["deckSame"] += 1
    d.set_viewport_size(own)
    time.sleep(0.3)


# The strong AI's valuation of this phone's hand on the page's own thread, timed (the worker's time is in data-ms).
STRONG_MAIN = """async () => {
  const m = await import('/games/skat/assets/hint.js');
  const v = window.__skHintView;
  const t = performance.now();
  m.strongOptions(v);
  return Math.round(performance.now() - t);
}"""


# The strong valuation of many hands (dealt from a fixed seed, each from all three positions) on the page's thread,
# timed: the phone-class numbers for E-068 (run with the CPU slowed down four times). Then the five slowest of 1,200
# valuations (400 such deals) in Node, the worst cases known.
SLOWEST = [[2, "s9,sT,cQ,dJ,hJ,c8,h9,c7,cA,sQ"], [0, "sJ,dQ,d7,dT,s7,sK,dJ,s8,sT,cQ"], [1, "sJ,dQ,d7,dT,s7,sK,dJ,s8,sT,cQ"],
           [0, "d9,hJ,cK,sJ,h8,dA,dK,hT,hQ,dT"], [1, "hA,cT,sJ,d8,cK,dJ,cQ,sK,sA,c8"]]
STRONG_BENCH = """async ([n, slowest]) => {
  const m = await import('/games/skat/assets/hint.js');
  let x = 68;
  const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296);
  const deck = [];
  for (const s of 'cshd') for (const r of '789TJQKA') deck.push(s + r);
  const times = [];
  for (let i = 0; i < n; i++) {
    const d = [...deck];
    for (let k = d.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [d[k], d[j]] = [d[j], d[k]]; }
    for (let seat = 0; seat < 3; seat++) {
      const t = performance.now();
      const o = m.strongOptions({ seat, active: [0, 1, 2], hand: d.slice(0, 10) });
      times.push([Math.round(performance.now() - t), o.length]);
    }
  }
  const worst = [];
  for (const [seat, hand] of slowest) {
    const t = performance.now();
    m.strongOptions({ seat, active: [0, 1, 2], hand: hand.split(',') });
    worst.push(Math.round(performance.now() - t));
  }
  return { times, worst };
}"""


# Start the strong view's run, wait for its progress to move, and tap Stop: the Stop button must be the same element as
# before the progress moved (redrawn, a tap on it can be lost), and the run must stop.
STOP_CHECK = """async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const run = () => document.querySelector('.skd-help .skd-strong-run');
  for (let i = 0; i < 100 && !run(); i++) await sleep(20);
  if (!run()) return { skipped: document.querySelector('.skd-help .skd-strong-done') ? 'finished' : 'never ran' };
  const stop = run().querySelector('[data-h=cancel]'), p0 = run().dataset.progress;
  for (let i = 0; i < 500 && run() && run().dataset.progress === p0; i++) await sleep(5);
  if (!run()) return { skipped: 'finished' };
  const p1 = run().dataset.progress, same = stop.isConnected && run().querySelector('[data-h=cancel]') === stop;
  stop.click();
  await sleep(50);
  return { same, p0, p1, stopped: !run() };
}"""


def scroll_help(d, sel, scope=""):
    d.evaluate(f"""() => {{ const p = document.querySelector('{scope} .skd-page'), e = document.querySelector('{scope} {sel}');
      p.scrollTop = e.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop - 6; }}""")
    time.sleep(0.3)


def hint_check(d):
    """The bid hint on this phone during the bidding (E-068): Hint opens it below the hand at once with a suggestion and
    its explanation; the strong AI's view finishes in its worker with the CPU slowed down four times; screenshots at
    375 x 812 and 320 x 568; closed again. The hand stays as it was."""
    label = d.label
    btn = d.locator(".skd-hintbtn")
    wait(lambda: btn.is_visible(), 10, f"{label}: the Hint button in the bidding")
    # The Hint pill stands as far from the status box's top as from its right edge (E-074).
    gap = d.evaluate("""() => { const c = document.querySelector('.skd-status'), p = c.querySelector('.skd-hintbtn span');
      const a = c.getBoundingClientRect(), b = p.getBoundingClientRect();
      return [b.top - a.top - c.clientTop, a.right - c.clientLeft - b.right].map(Math.round); }""")
    assert abs(gap[0] - gap[1]) <= 1, f"{label}: the Hint pill's top and right margins differ: {gap}"
    before = d.evaluate(HAND)
    btn.click()
    d.locator(".skd-help .skd-help-big").first.wait_for(timeout=10000)
    text = d.inner_text(".skd-help-basic")
    assert ("Bid up to" in text or "Pass: no game" in text) and "Now:" in text, text
    assert "Value:" in text or "No game is strong enough" in text, text
    assert d.locator(".skd-help-basic .skd-chip").count() > 0, "the hint's cards drawn as cards"
    assert d.evaluate(HAND)["w"] == before["w"], "the hand's cards changed size with the hint open"
    # A phone scrolls the hint by touch on its own, as before: no wide bar there (only beside the board, E-075).
    assert d.locator(".skd-page.touch-scroll, .skd-page .scroll-bar").count() == 0, f"{label}: the board kit's bar on a phone"
    own = d.viewport_size
    for w, h in [(375, 812), (320, 568)]:
        d.set_viewport_size({"width": w, "height": h})
        time.sleep(0.5)
        scroll_help(d, ".skd-help")
        check(d, f"{label} hint at {w}x{h}")
        shot(d, f"hint-basic-{w}x{h}-{label}")
        scroll_help(d, ".skd-help-basic ul")
        shot(d, f"hint-basic-more-{w}x{h}-{label}")
    d.set_viewport_size(own)
    time.sleep(0.3)
    # The strong AI's view, on a phone-class CPU (four times slower).
    d.evaluate("() => { window.__skHintView = null; }")
    cdp = d.context.new_cdp_session(d)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    scroll_help(d, ".skd-help-strong")
    # Progress moves only the bar and its words: the Stop button stays the same element while the strong AI thinks,
    # and a tap on it stops the run (E-073).
    d.locator(".skd-strong-go").click()
    stop = d.evaluate(STOP_CHECK)
    assert stop.get("skipped") or (stop["same"] and stop["stopped"]), f"Stop while the strong AI thinks: {stop}"
    seen["stop"] = stop
    if stop.get("skipped") != "finished":
        wait(lambda: d.locator(".skd-strong-go").count() > 0, 5, "the strong view can start again after Stop")
    t0 = time.time()
    if d.locator(".skd-strong-go").count():
        d.locator(".skd-strong-go").click()
    wait(lambda: d.locator(".skd-strong-run, .skd-strong-done").count() > 0, 5, "the strong view starts")
    if d.locator(".skd-strong-run").count():
        time.sleep(0.6)
        shot(d, f"hint-strong-progress-{label}")
    wait(lambda: d.locator(".skd-strong-done").count() > 0, 60, f"{label}: the strong AI's view finishes")
    wall = time.time() - t0
    worker_ms = int(d.locator(".skd-strong-done").get_attribute("data-ms"))
    # The same valuation on the page's thread, slowed down as well (a fresh module copy: no cache from the worker).
    d.evaluate("""() => { const s = [...document.querySelectorAll('.skd-card')].map((e) => e.dataset.card); window.__skHintView = { seat: 1, active: [0, 1, 2], hand: s }; }""")
    main_ms = d.evaluate(STRONG_MAIN)
    if not seen.get("bench"):
        r = d.evaluate(STRONG_BENCH, [int(os.environ.get("SKAT_HINT_BENCH", "12")), SLOWEST])
        ms = sorted(t for t, _ in r["times"])
        seen["bench"] = f"{len(ms)} valuations on the page's thread, CPU x4: mean {sum(ms) / len(ms):.0f} ms, median {ms[len(ms) // 2]} ms, p90 {ms[int(len(ms) * 0.9)]} ms, max {ms[-1]} ms; the five slowest known: {r['worst']} ms"
        ms = sorted(ms + r["worst"])
        if ms[-1] > 5000:
            problems.append(f"the strong AI's view took {ms[-1]} ms on a phone-class CPU (over 5 s): {seen['bench']}")
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
    strong = d.inner_text(".skd-strong-done")
    assert ("won on" in strong and "sample deals" in strong and "expected score" in strong) or "No game was worth playing out" in strong, strong
    assert "Strong AI:" in strong, strong
    for w, h in [(375, 812), (320, 568)]:
        d.set_viewport_size({"width": w, "height": h})
        time.sleep(0.5)
        scroll_help(d, ".skd-help-strong")
        check(d, f"{label} strong view at {w}x{h}")
        shot(d, f"hint-strong-{w}x{h}-{label}")
        scroll_help(d, ".skd-strong-done .skd-help-list")
        shot(d, f"hint-strong-more-{w}x{h}-{label}")
    d.set_viewport_size(own)
    time.sleep(0.3)
    seen["hint"].append(f"{label}: strong view {worker_ms} ms in the worker ({wall:.1f} s on screen), {main_ms} ms on the page's thread, CPU x4")
    d.locator(".skd-help-close").click()
    wait(lambda: d.locator(".skd-help").is_hidden(), 5, "the hint closes")
    assert d.evaluate("() => document.querySelector('.skd-page').scrollTop") < 2 or (time.sleep(0.8) or d.evaluate("() => document.querySelector('.skd-page').scrollTop") < 2), "back up to the hand"
    after = d.evaluate(HAND)
    assert after["w"] == before["w"] and after["rows"] == before["rows"], f"the hand changed: {before} / {after}"


def hint_showcase(d):
    """The bid hint for a hand with several games to weigh (a made-up phone over the page, middlehand to bid 18): the
    basic reckoning and the strong AI's view, screenshots at 375 x 812 and 320 x 568."""
    own = d.viewport_size
    hand = ["cJ", "sJ", "hJ", "hA", "hT", "h9", "h8", "sA", "s7", "d8"]
    d.evaluate(DECK_CARDS, [True, True, False, True, hand])
    S = "#sk-deckcmp"
    d.locator(f"{S} .skd-strong-go").click()
    wait(lambda: d.locator(f"{S} .skd-strong-done").count() > 0, 60, "the showcase's strong view finishes")
    text = d.inner_text(f"{S} .skd-help")
    for want in ["Bid up to", "Matadors: with 3", "Value:", "How the strength adds up", "won on", "it would bid up to"]:
        assert want in text, f"{want!r} not in the hint: {text}"
    for w, h in [(375, 812), (320, 568)]:
        d.set_viewport_size({"width": w, "height": h})
        time.sleep(0.5)
        d.evaluate(f"() => document.querySelector('{S} .skd-page').scrollTop = 0")
        time.sleep(0.3)
        shot(d, f"hint-showcase-hand-{w}x{h}")
        for i, sel in enumerate([".skd-help", ".skd-help-basic ul", ".skd-help-strong", ".skd-strong-done .skd-help-list"]):
            scroll_help(d, sel, S)
            check(d, f"hint showcase at {w}x{h}")
            shot(d, f"hint-showcase-{i + 1}-{w}x{h}")
    d.evaluate(f"() => document.querySelector('{S}').remove()")
    d.set_viewport_size(own)
    time.sleep(0.3)


# The board's corner panel with the card points (E-068).
POINTS = """() => { const p = document.querySelector('.sk-info .sk-pts'); if (!p) return null;
  const n = [...p.querySelectorAll('b')].map((b) => Number(b.textContent));
  return { declarer: n[0], defenders: n[1], end: !!document.querySelector('.sk-info .sk-pts-note'), text: document.querySelector('.sk-info').innerText }; }"""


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
            # The status names the two cards the skat brought, also after a reload (the rules' view carries them for
            # the declarer, E-073).
            skat_chips = lambda: d.locator(".skd-sub .skd-chip").count()
            assert "skat:" in d.inner_text(".skd-sub") and skat_chips() == 2, d.inner_text(".skd-sub")
            d.reload()
            wait(lambda: d.locator(".skd-card").count() == 12 and d.locator(".skd-games").count() > 0, 15, "twelve cards after a reload")
            wait(lambda: skat_chips() == 2, 5, f"the skat's two cards in the status after a reload: {d.inner_text('.skd-sub')!r}")
            # A reloaded page has had no tap yet, so Chrome blocks the phone's buzz for the turn (and logs it).
            errors[:] = [e for e in errors if not (e.startswith(f"{d.label}: ") and "Blocked call to navigator.vibrate" in e)]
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


def board_deck_hint(p):
    """E-075: the bid hint in the deck beside the board (games-service D-175) scrolls on the table's touchscreen with
    the board kit's wide bar and its drag, from one finger, two, a mouse, the status box and the bar's thumb; a card
    stays the card's, and a card slung with a finger is played. Its own Table Host, 1600 x 900 with touch; the seed has
    an AI player bid to this deck first, so the bidding waits for it while the hint is open."""
    base = f"http://127.0.0.1:{DECK_PORT}"
    proc = start_table(DECK_PORT, TABLE_KEY="k", PUBLIC_URL=base, AI_DELAY_MS="150", GAMES_DIR=os.path.join(ROOT, "games"))
    at = table_api(base)
    try:
        browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
        ctx = browser.new_context(viewport={"width": 1600, "height": 900}, has_touch=True)
        page = ctx.new_page()
        watch(page, "board-deck")
        page.goto(base + "/board/")
        page.wait_for_selector("text=Pick a game")
        page.click("#tools-button")
        page.click(".overlay.advanced [data-adv=board-deck]")
        page.wait_for_url("**/board/play.html", timeout=10000)
        board, deck = page.frame_locator("#board"), page.frame_locator("#deck")
        deck.locator("input[name=name]").wait_for(timeout=10000)
        deck.locator("input[name=name]").click()
        pad = board.locator(".key-pad.name-pad")
        pad.wait_for(timeout=5000)
        pad.locator("[data-clear]").click()
        for k in "Dev":
            pad.locator(f'[data-key="{k}"]').click()
        pad.locator("[data-save]").click()
        wait(lambda: "Dev" in players(at), 10, "Dev at the table")
        at("POST", "/ai", {})
        at("POST", "/ai", {})
        at("POST", "/game/select", {"gameId": "skat", "settings": {"hands": "3", "turnSeconds": 0, "seed": SEED, "bidHint": True}})
        deck.locator("#ready").click()
        wait(lambda: all(x["ready"] for x in players(at).values()), 10, "everyone ready")
        at("POST", "/game/start", {})
        deck.locator(".skd-card").first.wait_for(timeout=15000)
        d = next(f for f in page.frames if "/deck/" in f.url)
        bar_shown = lambda: d.evaluate("() => { const b = document.querySelector('.skd-page .scroll-bar'); return !!b && !b.hidden; }")
        assert not bar_shown(), "the wide bar shows before the hint is open"
        btn = deck.locator(".skd-hintbtn")
        wait(lambda: btn.is_visible(), 15, "the Hint button beside the board")
        # This deck's turn first (the AI player bids to it): the turn coming would take the page back up (E-068).
        deck.locator('button[data-a="pass"]').wait_for(timeout=15000)
        btn.click()
        deck.locator(".skd-help .skd-help-big").first.wait_for(timeout=10000)
        bad = []  # what fails, all of it, before the check stops
        page.wait_for_timeout(800)  # (the page scrolls to the hint)
        if not bar_shown():
            bad.append("no wide bar while the hint is open")
        m = bar_shown() and d.evaluate("""() => { const p = document.querySelector('.skd-page'), b = p.querySelector('.scroll-bar').getBoundingClientRect(),
          h = document.querySelector('.skd-help').getBoundingClientRect(), r = p.getBoundingClientRect();
          return { bar: b.width, barLeft: b.left, barRight: r.right - b.right, help: h.right, room: p.scrollHeight - p.clientHeight }; }""")
        if m and not (26 <= m["bar"] <= 32 and 0 <= m["barRight"] <= 12):
            bad.append(f"the bar's width or place: {m}")
        if m and m["help"] > m["barLeft"] - 2:
            bad.append(f"the bar lies over the hint: {m}")
        # Every card lies over the bar, none under it (E-076): at the top of the page, where the hand meets the bar, the
        # point in each overlap belongs to the card.
        under = bar_shown() and d.evaluate("""() => { const p = document.querySelector('.skd-page'), top = p.scrollTop; p.scrollTop = 0;
          const b = p.querySelector('.scroll-bar').getBoundingClientRect(), out = [];
          let seen = 0;
          for (const c of document.querySelectorAll('.skd-card')) {
            const r = c.getBoundingClientRect(), x = (Math.max(r.left, b.left) + Math.min(r.right, b.right)) / 2, y = (Math.max(r.top, b.top) + Math.min(r.bottom, b.bottom)) / 2;
            if (Math.min(r.right, b.right) - Math.max(r.left, b.left) < 4 || Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) < 4) continue;
            seen++;
            if (!document.elementFromPoint(x, y)?.closest('.skd-card')) out.push(c.dataset.card);
          }
          p.scrollTop = top; return { seen, out }; }""")
        if under and not under["seen"]:
            bad.append("no card overlaps the bar: the stacking check saw nothing")
        if under and under["out"]:
            bad.append(f"cards under the bar: {under['out']}")
        # …and wherever no card covers it, the bar takes the press (not the status box or the buttons over it).
        lost = bar_shown() and d.evaluate("""() => { const p = document.querySelector('.skd-page'), top = p.scrollTop; p.scrollTop = 0;
          const b = p.querySelector('.scroll-bar').getBoundingClientRect(), x = b.left + b.width / 2, out = [];
          for (let y = b.top + 4; y < Math.min(b.bottom, innerHeight) - 4; y += 10) {
            const e = document.elementFromPoint(x, y);
            if (e && !e.closest('.skd-card') && !e.closest('.scroll-bar')) out.push(Math.round(y) + ':' + e.className);
          }
          p.scrollTop = top; return out; }""")
        if lost:
            bad.append(f"the bar doesn't take the press at {lost[:4]}")
        room = d.evaluate("() => { const p = document.querySelector('.skd-page'); return p.scrollHeight - p.clientHeight; }")
        assert room > 200, f"nothing to scroll with the hint open: {room} px"
        shot(page, "board-deck-hint")
        cdp = ctx.new_cdp_session(page)
        off = page.locator("#deck").bounding_box()
        top = lambda: d.evaluate("() => document.querySelector('.skd-page').scrollTop")
        settle = lambda: wait(lambda: (lambda a: (page.wait_for_timeout(120), a == top())[1])(top()), 5, "the page to settle")

        def mid():
            d.evaluate("() => { const p = document.querySelector('.skd-page'); p.scrollTop = Math.round((p.scrollHeight - p.clientHeight) / 2); }")
            page.wait_for_timeout(150)
            return top()

        def at_el(sel, fx=0.5, fy=0.5):
            r = d.evaluate("""([s, fx, fy]) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), p = document.querySelector('.skd-page').getBoundingClientRect();
              const t = Math.max(r.top, p.top), b = Math.min(r.bottom, p.bottom); return [r.left + r.width * fx, t + (b - t) * fy]; }""", [sel, fx, fy])
            return off["x"] + r[0], off["y"] + r[1]

        def touch(kind, pts):
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})

        def fingers(paths):
            """Fingers along their paths (lists of points), together, then lifted."""
            touch("touchStart", [q[0] for q in paths])
            for k in range(1, len(paths[0])):
                touch("touchMove", [q[k] for q in paths])
                time.sleep(0.016)
            touch("touchEnd", [])

        def mouse(x, y, dy):
            page.mouse.move(x, y)
            page.mouse.down()
            for k in range(1, 11):
                page.mouse.move(x, y + dy * k / 10)
                time.sleep(0.016)
            page.mouse.up()

        line = lambda x, y, dx, dy, n=10: [(x + dx * k / n, y + dy * k / n) for k in range(n + 1)]
        # Each from the middle, on the hint's text: up the content goes (the page scrolls down), and down.
        for name, go in [
            ("one finger", lambda x, y, s: fingers([line(x, y, 0, -150 * s)])),
            ("one finger, first sideways", lambda x, y, s: fingers([line(x, y, 30, -6 * s, 3) + [(x + 30 + 3 * k, y - (6 + 8 * k) * s) for k in range(1, 20)]])),
            ("two fingers", lambda x, y, s: fingers([line(x - 40, y, 0, -150 * s), line(x + 40, y, 0, -150 * s)])),
            ("a mouse", lambda x, y, s: mouse(x, y, -150 * s)),
        ]:
            for s in (1, -1):
                t0 = mid()
                go(*at_el(".skd-help-basic", 0.4, 0.5), s)
                settle()
                moved = top() - t0
                if moved * s <= 60:
                    bad.append(f"{name} ({'up' if s > 0 else 'down'}) on the hint moved the page by {moved} px")
        # From the hand's status box and the line under it (the hand, which a phone's finger leaves to the cards): the
        # page goes back up to it.
        for sel in (".skd-status", ".skd-line"):
            t0 = d.evaluate("(sel) => { const p = document.querySelector('.skd-page'), s = document.querySelector(sel); p.scrollTop = s.offsetTop + s.offsetHeight - 40; return p.scrollTop; }", sel)
            page.wait_for_timeout(150)
            fingers([line(*at_el(sel, 0.3, 0.5), 0, 120)])
            settle()
            if top() >= t0 - min(30, t0):
                bad.append(f"a finger from {sel} moved the page from {t0} to {top()} px")
        # The bar's thumb, dragged.
        if bar_shown():
            mid()
            settle()  # an earlier swipe's fling may still move the page, and the thumb with it
            t0 = top()
            # Grabbed where it shows: the cards lie over the bar (E-076), so not where one covers it. Its place is
            # measured once the page is still, in the deck's frame, then offset to the page.
            at = d.evaluate("""() => { const t = document.querySelector('.skd-page .scroll-thumb'), r = t.getBoundingClientRect(), x = r.left + r.width / 2;
              for (let y = r.top + 6; y < r.bottom - 6; y += 4) if (document.elementFromPoint(x, y) === t) return [x, y];
              return null; }""")
            if at is None:
                bad.append("the bar's thumb is covered by cards all along")
            else:
                fingers([line(off["x"] + at[0], off["y"] + at[1], 0, 80)])
                settle()
                if top() - t0 <= 60:
                    bad.append(f"dragging the bar's thumb moved the page by {top() - t0} px")
        assert not bad, "the bid hint beside the board (E-075): " + "; ".join(bad)
        # A card pressed and dragged is the card's, not a scroll (in the bidding it goes nowhere).
        d.evaluate("() => (document.querySelector('.skd-page').scrollTop = 0)")
        page.wait_for_timeout(200)
        fingers([line(*at_el(".skd-card", 0.3, 0.5), 0, -120)])
        settle()
        assert top() == 0, f"a card dragged beside the board scrolled the page ({top()} px)"
        # Closed: up to the hand, and no bar.
        deck.locator(".skd-help-close").click()
        wait(lambda: not bar_shown(), 5, "the wide bar to go with the hint")
        # Pass; when this deck's turn comes in the play, a card slung with a finger is played (games-service D-189).
        deck.locator('button[data-a="pass"]').click()
        wait(lambda: deck.locator(".skd-card.ok").count() > 0, 60, "this deck's turn in the play")
        page.wait_for_timeout(600)  # (the cards that may be played lift)
        n = deck.locator(".skd-card").count()
        cx, cy = at_el(".skd-card.ok", 0.3, 0.6)
        line_y = off["y"] + d.evaluate("() => document.querySelector('.skd-line').getBoundingClientRect().top")
        fingers([line(cx, cy, 0, line_y - 50 - cy, 15)])
        wait(lambda: deck.locator(".skd-card").count() == n - 1, 10, "the card slung beside the board to be played")
        assert top() == 0, f"slinging a card beside the board scrolled the page ({top()} px)"
        seen["boardDeck"] = True
        browser.close()
    finally:
        proc.terminate()


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board_deck_hint(p)
            if os.environ.get("SKAT_DECK_ONLY"):  # only the deck beside the board (E-075)
                browser.close()
                print("\n".join(problems + errors) or "deck beside the board ok")
                sys.exit(1 if problems or errors else 0)
            final_gallery(browser)
            if os.environ.get("SKAT_FINAL_ONLY"):  # only the made-up final boards (E-083)
                browser.close()
                print("\n".join(problems + errors) or "final boards ok")
                sys.exit(1 if problems or errors else 0)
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
            T.start_game(board, "skat", decks, {"hands": "12", "turnSeconds": 0, "nextSeconds": 30, "seed": SEED, "showPoints": True, "bidHint": True})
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

            T.rules_sheet(decks[1], "Skat", 6, shot="rules")
            # The learning aids (E-068): the bid hint on each phone in the first bidding, and the hand's size unchanged.
            deck_same(decks[0])
            hint_showcase(decks[0])
            for d in decks:
                if d.locator(".skd-card").count():
                    hint_check(d)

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
                pts = board.evaluate(POINTS)
                if pts and not pts["end"] and not seen["points"] and pts["declarer"] + pts["defenders"] > 0:
                    assert "declarer" in pts["text"].lower() and "defenders" in pts["text"].lower(), pts
                    shot(board, "board-points")
                    board.locator(".sk-info").screenshot(path=os.path.join(OUT, "skat-board-points-panel.png"))
                    seen["points"] = True
                if pts and pts["end"] and not seen["pointsEnd"]:
                    assert pts["declarer"] + pts["defenders"] == 120, pts
                    board.locator(".sk-info").screenshot(path=os.path.join(OUT, "skat-board-points-end-panel.png"))
                    seen["pointsEnd"] = True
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
            assert seen["points"], "never saw the card points on the board (E-068)"
            assert seen["hint"], "never opened the bid hint (E-068)"
            assert seen["deckSame"] >= 8, "never compared the hand with the bid hint off and on"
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
            # The classic design brings all 32 faces (E-276).
            a("POST", "/game/prefs", {"prefs": {"design": "classic", "colours": "classic", "back": "classic"}})
            for d in decks:
                wait(lambda: (lambda s: bool(s) and all("/cards/classic/" in x for x in s))(d.evaluate("() => [...document.querySelectorAll('.skd-card img')].filter(i => i.complete && i.naturalWidth).map(i => i.getAttribute('src'))")), 10, f"{d.label}: classic faces")
            shot(board, "board-classic")
            shot(decks[0], "deck-classic-Klaus")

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
            last_info = board.locator(".sk-info").inner_text()
            assert last_info.startswith("Hand 1 of 1"), last_info
            board.locator(".sk-go").click()
            wait(lambda: board.locator(".sk-panel h2").count() and board.locator(".sk-panel h2").inner_text() == "The list after 1 hand", 5, "the final list after the last result")
            # The corner panel says who won the whole game while the list shows, not the last hand (E-083), turned
            # to the board's facing like the list.
            wait(lambda: board.locator(".sk-info").inner_text().startswith("Final result"), 5, "the corner panel to show the final result")
            time.sleep(0.5)
            r = board.evaluate(FINAL_READ)
            final_text_check(r, "the real game's end")
            assert r["text"] != last_info
            panel_rot = board.locator(".sk-panel").evaluate("e => e.style.transform")
            turn = panel_rot[panel_rot.index("rotate("):] if "rotate(" in panel_rot else "rotate(0deg)"
            assert turn in r["transform"], f"the corner panel faces another way than the list: {r['transform']} / {panel_rot}"
            seen["finalPanel"] = r["text"].replace("\n", " / ")
            shot(board, "board-final-list")
            # The same board at device scale 2 (the board's page is at 1): Chromium's own capture, since Playwright's
            # screenshot keeps the page's scale.
            cdp = board.context.new_cdp_session(board)
            cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1920, "height": 1080, "deviceScaleFactor": 2, "mobile": False})
            time.sleep(0.5)
            png = cdp.send("Page.captureScreenshot", {"format": "png"})["data"]
            with open(os.path.join(OUT, "skat-board-final-list-2x.png"), "wb") as f:
                f.write(base64.b64decode(png))
            cdp.send("Emulation.clearDeviceMetricsOverride")
            cdp.detach()
            seen["final"] = True
            browser.close()
    finally:
        proc.terminate()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print("hands: " + "; ".join(seen["hands"]))
    print("bid hint: " + "; ".join(seen["hint"]) + f"; {seen.get('bench')}; Stop while thinking: {seen.get('stop')}")
    print(f"ok: Skat, {HANDS} hands played with slung cards; seen {dict((k, v) for k, v in seen.items() if k not in ('checked', 'hands'))}; screenshots in {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Skat browser check::{e}")
        raise
