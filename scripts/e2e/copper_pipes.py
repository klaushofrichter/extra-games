"""Browser check for Copper Pipes (E-088, E-089) on a real games-service Table Host: the board page, two phones (one at
the smallest supported size, 320 x 568) and two AI players play a whole game.

Checks on the way:
  - no browser console error or uncaught exception, on the board or any phone;
  - the board draws its plate, the brass rim, 60 empty cells, the Boiler with its gauge, a valve and a front for every
    player, and the platform's seat plates with the player on turn marked;
  - each phone shows exactly its own three fittings, and the board shows no hand;
  - the phone layout rules of games-service (D-065): no sideways scrolling, nothing sticking out of its card, buttons
    at least 40 px high;
  - the rules on the smallest phone: title, the three settings, the cover picture;
  - on a phone, tapping the picked fitting and swiping across it turn it, and the preview says where the steam goes;
  - a placed fitting appears on the board where the front was, with the sounds asked for (place, flow);
  - people play by the preview (a position that keeps their front in play when there is one) to the end; the board
    shows a Winner badge, and the summary names the winner.
  Klaus's feedback (E-090):
  - every player's colour has at least 3:1 contrast against the unused pipes and the empty cells, as drawn;
  - every plate carries a badge (Steam while running; Vented, Burst or Boiler once out), clear of the inlet valves;
  - a turn of a fitting on the phone is animated (a transition on its transform);
  - two fingers move the phone's map (touch events through CDP), Refocus brings it back;
  - at the end the winning pipes glow with steam travelling along them, and stay so on the final screen.
  Klaus's second round (E-091):
  - the status box beside the board overlaps no plate, badge, valve, the board or the Lobby button;
  - steam rises from a running front's badge (its puffs' animation runs), and not from a badge of a front that is out;
  - the winners' plates have a thick gold frame that pulses;
  - the phone's map is clipped to its rounded frame, which is drawn on top, and shows your front in its middle; Refocus
    and Whole board have a translucent dark background.
  Teams (E-092; the game is played in teams of two): both partners' badges carry the same team mark, each phone names
  its partner, and the partner's pipe is drawn dashed on the phone's map.
  Klaus's third round (E-094, E-095):
  - the status box clears the frame's corner ornament (it starts at least 170 px from the board's left);
  - one finger moves the phone's map; a drag is no tap, and a tap moves nothing: it switches the whole board and the
    close-up, which centres the front's cell again; a tap with a small jitter is still a tap; no Whole board or
    Refocus button;
  - Klaus plays in a colour he chose in the lobby (not his seat's): the phone's preview route, his pipe and his valve
    on the board are drawn in it;
  - at the end the ranking shows below the status box, a line per side with names and points, clear of the hexes,
    plates, badges and the status box.
  The second part (`--gauge`, also run by default after the game) plays a short game with 8 seats and a time per turn
  of 7 s, the shortest (E-117): the pressure gauge is absent with no limit, appears beside the plate on turn only after
  2 s, rings its bell once at 3 s left (4 s in, with the gauge already up), shakes in the last 2 s and bursts when the time is up; screenshots at 2, 4 and 8 players of the ranking.
  E2E_PHONE_BROWSER=webkit runs the phones in WebKit (Safari's engine) instead of Chromium, where it is installed
  (`python -m playwright install webkit`); the two-finger pan then goes in as pointer events, as CDP is Chromium's.

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/copper_pipes.py out/        (E2E_BOARD_SCALE=2 takes the board's screenshots at twice the size)
"""
import os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(1, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = next((x for x in sys.argv[1:] if not x.startswith("--")), "e2e-out")
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8130"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "copper-pipes", layout_check(".cpd .card", skip_svg_parts=True))
a, shot, check, phone, problems = T.a, T.shot, T.check, T.phone, T.problems
CHROMIUM = os.environ.get("CHROMIUM_PATH")
PHONE_BROWSER = os.environ.get("E2E_PHONE_BROWSER", "chromium")
# Screenshots for Klaus's fifth round (E-109, E-110), when asked for.
ROUND5 = os.environ.get("E2E_ROUND5_SHOTS")
if ROUND5:
    os.makedirs(ROUND5, exist_ok=True)
ROUND6 = os.environ.get("E2E_ROUND6_SHOTS")  # the preview's plate (E-112)
if ROUND6:
    os.makedirs(ROUND6, exist_ok=True)

# The fitting about to be placed, on the phone's map (E-112): its plate's look against a placed fitting's.
HELD = """() => { const p = document.querySelector('.cpd-held .cp-plate'); if (!p) return null; const cs = getComputedStyle(p);
  const q = document.querySelector('.cpd-tiles .cp-plate'), base = q ? getComputedStyle(q).fill : 'rgb(110, 83, 48)';
  return { fill: cs.fill, stroke: cs.stroke, width: parseFloat(cs.strokeWidth), anim: cs.animationName, base,
    onTarget: !!document.querySelector('.cpd-cell.target') }; }"""

OVERLAPS = """() => {
  const s = document.querySelector('.cp-status').getBoundingClientRect(), out = [];
  const near = (r, what) => { const g = Math.hypot(Math.max(r.left - s.right, s.left - r.right, 0), Math.max(r.top - s.bottom, s.top - r.bottom, 0));
    if (g < 6) out.push(`${what} ${Math.round(g)} px from the status (${[r.left, r.top, r.right, r.bottom].map(Math.round)} / ${[s.left, s.top, s.right, s.bottom].map(Math.round)})`); };
  document.querySelectorAll('.cp-root .kit-plate').forEach((e) => near(e.getBoundingClientRect(), 'a plate'));
  document.querySelectorAll('.cp-badge').forEach((e) => near(e.getBoundingClientRect(), 'a badge'));
  document.querySelectorAll('.cp-valve').forEach((e) => near(e.getBoundingClientRect(), 'a valve'));
  // The board: every cell (the rim's own box is a turned hexagon's, far larger than the board).
  document.querySelectorAll('.cp-cell').forEach((e) => near(e.getBoundingClientRect(), 'a cell of the board'));
  const lobby = [...document.querySelectorAll('button, a')].find((b) => /Lobby/.test(b.textContent || ''));
  if (lobby) near(lobby.getBoundingClientRect(), 'the Lobby button');
  return out;
}"""

STEAM = """() => [...document.querySelectorAll('.cp-badge')].map((b) => {
  const puff = b.querySelector('.cp-puffs b');
  const cs = puff && getComputedStyle(puff);
  return { cls: b.className, anim: cs ? cs.animationName : '', state: cs ? cs.animationPlayState : '' };
})"""

MAP = """() => {
  const box = document.querySelector('.cpd-mapbox'), r = box.getBoundingClientRect(), cs = getComputedStyle(box);
  const me = document.querySelector('.cpd-front.me'), m = me && me.getBoundingClientRect();
  const frame = getComputedStyle(box, '::after');
  const hint = getComputedStyle(document.querySelector('.cpd-hint'));
  return { overflow: cs.overflow, radius: parseFloat(cs.borderTopLeftRadius), frameOnTop: frame.content !== 'none' && frame.zIndex === '1',
    off: m ? Math.hypot(m.left + m.width / 2 - (r.left + r.width / 2), m.top + m.height / 2 - (r.top + r.height / 2)) / r.width : null,
    hint: hint.backgroundColor, buttons: box.querySelectorAll('button').length };
}"""

# The ranking at the end (E-094): its box, and anything it comes within 6 px of.
RANKING = """() => {
  const k = document.querySelector('.cp-rank');
  if (!k || k.hidden) return { shown: false };
  const s = k.getBoundingClientRect(), out = [];
  const near = (r, what) => { const g = Math.hypot(Math.max(r.left - s.right, s.left - r.right, 0), Math.max(r.top - s.bottom, s.top - r.bottom, 0));
    if (g < 6) out.push(`${what} ${Math.round(g)} px from the ranking`); };
  document.querySelectorAll('.cp-root .kit-plate').forEach((e) => near(e.getBoundingClientRect(), 'a plate'));
  document.querySelectorAll('.cp-badge').forEach((e) => near(e.getBoundingClientRect(), 'a badge'));
  document.querySelectorAll('.cp-valve').forEach((e) => near(e.getBoundingClientRect(), 'a valve'));
  document.querySelectorAll('.cp-cell').forEach((e) => near(e.getBoundingClientRect(), 'a cell of the board'));
  near(document.querySelector('.cp-status').getBoundingClientRect(), 'the status box');
  const lines = [...k.querySelectorAll('li')].map((li) => ({ text: li.textContent.trim(), fits: li.querySelector('.cp-who').scrollWidth <= li.querySelector('.cp-who').clientWidth + 1 }));
  return { shown: true, box: [s.left, s.top, s.right, s.bottom].map(Math.round), lines, problems: out };
}"""
SCALE = float(os.environ.get("E2E_BOARD_SCALE", "1"))


BUTTON_STYLE = """() => { const b = document.getElementById('stats-button'), cs = getComputedStyle(b);
  return { borderImage: cs.borderImageSource, background: cs.backgroundImage + ' ' + cs.backgroundColor, color: cs.color, font: cs.fontFamily,
    border: cs.borderTopWidth + ' ' + cs.borderTopStyle, shadow: cs.boxShadow, radius: cs.borderTopLeftRadius, className: b.className, text: b.textContent }; }"""


def png_pixels(path):
    """A PNG screenshot's pixels as rows of (r, g, b): a small decoder (8-bit RGB or RGBA, not interlaced), so the
    check needs nothing beyond the standard library."""
    import struct, zlib
    data = open(path, "rb").read()
    pos, idat, w = 8, b"", 0
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        if kind == b"IHDR":
            w, h, depth, ctype = struct.unpack(">IIBB", body[:10])
            assert depth == 8 and ctype in (2, 6), f"PNG type {ctype}/{depth}"
            bpp = 3 if ctype == 2 else 4
        elif kind == b"IDAT":
            idat += body
        pos += 12 + n
    raw, stride, rows, prev = zlib.decompress(idat), w * bpp, [], bytearray(w * bpp)
    for y in range(h):
        f, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            b, c = prev[x], prev[x - bpp] if x >= bpp else 0
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append([tuple(line[x * bpp:x * bpp + 3]) for x in range(w)])
        prev = line
    return rows


def ink_contrast(png, box, ink=(0x1b, 0x14, 0x07)):
    """Contrast of dark ink against the button's face as drawn: the median of the face's pixels (the letters are a
    small part of it), in the middle half of the button's height, inside its plate's rim."""
    rows = png_pixels(png)
    x0, y0, x1, y1 = box
    h = y1 - y0
    lum = lambda c: sum(k * ((v / 255) / 12.92 if v / 255 <= 0.03928 else ((v / 255 + 0.055) / 1.055) ** 2.4) for k, v in zip((0.2126, 0.7152, 0.0722), c))
    ls = sorted(lum(rows[y][x]) for y in range(int(y0 + h * 0.25), int(y1 - h * 0.25)) for x in range(int(x0 + 16), int(x1 - 16)))
    bg = ls[len(ls) // 2]
    return (bg + 0.05) / (lum(ink) + 0.05)


OUT_LINE = re.compile(r"^(Sealed in the Boiler|Vented at the rim|Burst): \d+ points?$")


def check_out_line(d):
    """A phone whose front is out: its tray is one short line, how the front ended and its points (E-101)."""
    line = d.inner_text(".cpd-tray").strip()
    print(f"{d.label} out during the game: {line!r}")
    assert d.locator(".cpd-tray.line").count() == 1 and d.locator(".cpd-fit").count() == 0, f"{d.label}'s tray: {line!r}"
    assert OUT_LINE.match(line), f"{d.label}'s tray says {line!r}"
    h = d.evaluate("document.querySelector('.cpd-tray').getBoundingClientRect().height")
    assert h <= 60, f"{d.label}'s tray is {h} px high for one line"


def plate_of(board, name):
    """The board's seat plate of the player with this name (the platform's plates carry the name)."""
    return board.locator(".cp-root .kit-plate", has=board.locator(".kit-name", has_text=name)).first


LIGHTS = """() => { const r = document.querySelector('.cp-root'); return { lit: r.dataset.lit ?? null,
  chosen: (document.querySelector('.cp-root .kit-plate.cp-chosen .kit-name') || {}).textContent || null,
  status: document.querySelector('.cp-what').textContent }; }"""


def watch_draw(board, seconds=8):
    """Follow the light show after Start (E-098): the seats lit, in order, and the name on the plate it ends on."""
    seq, chosen, end = [], None, time.time() + seconds
    while time.time() < end:
        g = board.evaluate(LIGHTS)
        if g["lit"] is not None and (not seq or seq[-1] != g["lit"]):
            seq.append(g["lit"])
        if g["chosen"]:
            chosen = g["chosen"].strip()
        if chosen and "places a fitting" in g["status"]:
            break
        time.sleep(0.02)
    return seq, chosen


def touch(page, points):
    """One finger on the phone's map, through the points given ((x, y) in page px), as a phone sends it (CDP touch
    events; in WebKit, which has no CDP, the pointer events a phone's touch makes)."""
    if PHONE_BROWSER != "chromium":
        page.evaluate("""(pts) => {
          const map = document.querySelector('.cpd-map');
          const ev = (type, [x, y]) => map.dispatchEvent(new PointerEvent(type, { pointerId: 21, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true }));
          ev('pointerdown', pts[0]); for (const p of pts.slice(1)) ev('pointermove', p); ev('pointerup', pts[pts.length - 1]);
        }""", [list(p) for p in points])
        return
    cdp = page.context.new_cdp_session(page)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": points[0][0], "y": points[0][1], "id": 1}]})
    for x, y in points[1:]:
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y, "id": 1}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    cdp.detach()


def double_tap(page, x, y):
    """Two quick taps on the map at one place (E-103), as a finger makes them."""
    if PHONE_BROWSER != "chromium":
        for _ in range(2):
            touch(page, [(x, y)])
        return
    cdp = page.context.new_cdp_session(page)
    for _ in range(2):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    cdp.detach()


def map_middle(page):
    box = page.locator(".cpd-map").bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def safe_turn(d):
    """On this phone's turn: find a fitting and position the preview says keeps the front in play, then Place."""
    if not d.locator(".cpd-status.go").count():
        return False
    fits = d.locator(".cpd-fit")
    for i in range(fits.count()):
        d.locator(".cpd-fit").nth(i).click()  # pick it (a second tap would turn it)
        for _ in range(6):
            # The preview is drawn again once a turn has finished (0.18 s, E-090): read it then, not the last one's.
            time.sleep(0.25)
            cls = d.locator(".cpd-say").get_attribute("class") or ""
            if "vented" not in cls and "burst" not in cls:
                d.locator(".cpd-place").click()
                return True
            d.locator(".cpd-right").click()
    d.locator(".cpd-place").click()  # nothing keeps it in play: place anyway
    return True


CONTRAST = """() => {
  const lum = (c) => { const v = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const pipe = getComputedStyle(document.querySelector('.cp-pipe')).stroke;
  const cell = getComputedStyle(document.querySelector('.cp-cell')).fill;
  return [...document.querySelectorAll('.cp-root .kit-plate')].map((p) => { const c = getComputedStyle(p).borderTopColor;
    return { c, pipe: ratio(c, pipe), cell: ratio(c, cell) }; });
}"""

CLEAR = """() => {
  const out = [];
  const valves = [...document.querySelectorAll('.cp-valve')].map((v) => v.getBoundingClientRect());
  for (const b of document.querySelectorAll('.cp-badge')) {
    const r = b.getBoundingClientRect();
    for (const v of valves) {
      const gx = Math.max(v.left - r.right, r.left - v.right, 0), gy = Math.max(v.top - r.bottom, r.top - v.bottom, 0);
      if (Math.hypot(gx, gy) < 6) out.push(`badge "${b.textContent}" ${Math.round(Math.hypot(gx, gy))} px from a valve`);
    }
  }
  return out;
}"""


def two_finger_pan(page, dx, dy):
    """Two fingers on the phone's map, moved together by (dx, dy), as a phone sends them (CDP touch events; in WebKit,
    which has no CDP, as the pointer events a phone's touches make)."""
    box = page.locator(".cpd-map").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    if PHONE_BROWSER != "chromium":
        page.evaluate("""([cx, cy, dx, dy]) => {
          const map = document.querySelector('.cpd-map');
          const ev = (type, id, x, y) => map.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
          ev('pointerdown', 11, cx - 40, cy); ev('pointerdown', 12, cx + 40, cy);
          for (let k = 1; k <= 6; k++) { ev('pointermove', 11, cx - 40 + dx * k / 6, cy + dy * k / 6); ev('pointermove', 12, cx + 40 + dx * k / 6, cy + dy * k / 6); }
          ev('pointerup', 11, cx - 40 + dx, cy + dy); ev('pointerup', 12, cx + 40 + dx, cy + dy);
        }""", [cx, cy, dx, dy])
        return
    cdp = page.context.new_cdp_session(page)
    pts = lambda ox, oy: [{"x": cx - 40 + ox, "y": cy + oy, "id": 1}, {"x": cx + 40 + ox, "y": cy + oy, "id": 2}]
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": pts(0, 0)})
    for k in range(1, 7):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": pts(dx * k / 6, dy * k / 6)})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    cdp.detach()


def rules_sheet(d):
    """As TableCheck.rules_sheet, for rules with two pictures (the cover and an illustration): both load."""
    if d.locator("#tab-table").count():
        d.locator("#tab-table").click()
    d.locator("[data-rules]").click()
    d.locator(".rules-modal .md h2, .rules-modal .md h3").first.wait_for()
    assert "Copper Pipes" in d.inner_text(".rules-modal .rules-head h2")
    assert d.locator(".rules-settings tr").count() == 5, "the 5 settings at this table"
    # A fresh table plays with the Boiler: the setting's default (a table remembers the last game's settings, E-102).
    boiler_row = d.locator(".rules-settings tr", has_text="Boiler in the middle").inner_text()
    assert "On" in boiler_row, f"the Boiler at a fresh table: {boiler_row!r}"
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


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=BASE)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            bctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=SCALE)
            board = bctx.new_page()
            watch(board, "board")
            board.goto(BASE + "/board/")
            board.wait_for_selector("button.tile")
            phones = browser
            if PHONE_BROWSER == "webkit":
                phones = p.webkit.launch()
            decks = [phone(phones, "Klaus", 390, 844), phone(phones, "Jo", 320, 568)]
            a("POST", "/ai", {})
            a("POST", "/ai", {})
            # Klaus picks green in the lobby (his seat's own colour is yellow): everything of his is drawn in green (E-095).
            klaus = next(p for p in a("GET", "/state")["players"] if p["name"] == "Klaus")
            a("POST", f"/players/{klaus['id']}/color", {"color": "#7fd18b"})
            # So does Jo, who will place first (E-098): purple instead of the seat's own.
            jo = next(p for p in a("GET", "/state")["players"] if p["name"] == "Jo")
            a("POST", f"/players/{jo['id']}/color", {"color": "#9d6bf0"})
            # The platform's own look of the end-of-game button, before Copper Pipes is on the board (E-097).
            platform_button = board.evaluate(BUTTON_STYLE)
            T.start_game(board, "copper-pipes", decks, {"teams": True})
            for d in decks:
                d.wait_for_selector(".cpd-tray")
            board.wait_for_selector(".cp-root .kit-plate")
            # Who starts (E-098): the board asks, the phones only say so; nobody can place yet.
            wait(lambda: "Who starts?" in board.inner_text(".cp-status"), 10, "the board asking who starts")
            assert "Random draw" in board.inner_text(".cp-status") and board.locator(".cp-start:not([hidden])").count() == 1
            for d in decks:
                wait(lambda: "Who starts?" in d.inner_text(".cpd-big"), 10, f"{d.label}'s phone waiting for the start")
                assert d.locator(".cpd-status.go").count() == 0 and d.locator("button", has_text="Start").count() == 0, "no Start on a phone"
            time.sleep(0.5)
            shot(board, "board-who-starts")
            # A tap on Jo's plate picks Jo (Jo would not start by playing order: Klaus sits first), Start begins with Jo.
            plate_of(board, "Jo").click()
            wait(lambda: "Jo" in board.inner_text(".cp-status .cp-how"), 10, "Jo picked")
            assert plate_of(board, "Jo").locator(".cp-badge.first").count() == 1, "Jo's plate marked to start"
            shot(board, "board-jo-picked")
            board.locator(".cp-start").click()
            wait(lambda: any(d.locator(".cpd-status.go").count() for d in decks), 20, "a first turn")
            assert decks[1].locator(".cpd-status.go").count() == 1 and decks[0].locator(".cpd-status.go").count() == 0, "Jo places first"
            # Klaus chooses and turns before his turn (E-102): his second fitting, turned once; the preview says what
            # it would do now; only Place waits ("Wait for your turn").
            k = decks[0]
            k.locator(".cpd-fit").nth(1).click()
            klaus_pick = k.locator(".cpd-fit.on").get_attribute("data-id")
            k.locator(".cpd-fit.on").click()
            assert "turned 1" in k.locator(".cpd-fit.on").get_attribute("aria-label")
            wait(lambda: k.inner_text(".cpd-say").startswith("Now:"), 5, "Klaus's preview before his turn")
            assert k.locator(".cpd-place").is_disabled() and k.inner_text(".cpd-place").strip() == "Wait for your turn", k.inner_text(".cpd-place")
            assert k.locator(".cpd-held").count() == 1, "the picked fitting on Klaus's map"
            # Its plate stands apart from placed fittings (E-112): tinted with Klaus's green, outlined in it, pulsing.
            held = k.evaluate(HELD)
            assert held and held["onTarget"] and held["fill"] != held["base"], held
            assert held["stroke"] == "rgb(127, 209, 139)" and held["width"] >= 3 and held["anim"] == "cpd-held", held
            # A tap on the held fitting on the map turns it too (E-151), and a second tap a moment later turns it again.
            k.locator(".cpd-held").click()
            assert "turned 2" in k.locator(".cpd-fit.on").get_attribute("aria-label"), "a tap on the map's fitting turns it"
            time.sleep(0.5)  # no double tap
            k.locator(".cpd-held").click()
            assert "turned 3" in k.locator(".cpd-fit.on").get_attribute("aria-label"), "a later tap turns it again"
            assert k.locator(".cpd-mapbox").get_attribute("data-whole") == "no", "single taps on the fitting don't switch the view"
            for _ in range(4):
                k.locator(".cpd-right").click()  # back to turned 1 (seven sixths), as the check had it
            shot(k, "deck-before-turn-Klaus")
            time.sleep(1.0)
            shot(board, "board-start")

            # The board: plate, rim, cells, the Boiler and its gauge, a valve and a front per player, plates.
            assert "plate.webp" in board.evaluate("getComputedStyle(document.querySelector('.cp-root')).backgroundImage"), "no plate"
            assert board.locator(".cp-rim").count() == 1 and board.locator(".cp-cell").count() == 60, "rim and 60 cells"
            wait(lambda: board.evaluate("(() => { const i = document.querySelector('.cp-boiler image'); return !!i && i.getBBox().width > 0; })()"), 10, "the Boiler's picture")
            assert board.locator(".cp-needle").count() == 1, "the gauge's needle"
            assert board.locator(".cp-valve").count() == 4 and board.locator(".cp-front").count() == 4, "a valve and a front each"
            assert board.locator(".cp-root .kit-plate").count() == 4, "four seat plates"
            assert board.locator(".cp-root .kit-plate.active").count() == 1, "one plate marked for the player on turn"
            # Badges: one on every plate, steaming while the front runs, clear of the valves.
            assert board.locator(".cp-root .kit-plate .cp-badge.run").count() == 4, "a Steam badge on every plate"
            assert not board.evaluate(CLEAR), board.evaluate(CLEAR)
            # Teams: partners' badges carry the same mark, two teams; each phone names its partner (E-092).
            marks = board.evaluate("[...document.querySelectorAll('.cp-root .kit-plate .cp-team')].map((t) => t.dataset.team).sort()")
            assert marks == ["A", "A", "B", "B"], f"team marks: {marks}"
            for d in decks:
                assert "TEAM WITH" in d.inner_text(".cpd-sub").upper(), d.inner_text(".cpd-sub")
            # The status box beside the board overlaps nothing (E-091), and clears the corner's ornament (E-094).
            assert not board.evaluate(OVERLAPS), board.evaluate(OVERLAPS)
            left = board.evaluate("document.querySelector('.cp-status').getBoundingClientRect().left")
            assert left >= 170, f"the status box starts {left} px from the left: on the corner's ornament"
            # Steam rises from every running front's badge.
            for b in board.evaluate(STEAM):
                assert b["anim"] == "cp-rise" and b["state"] == "running", f"steam on a running badge: {b}"

            # The rules on the smallest phone: title, the three settings, the cover picture and the illustration.
            rules_sheet(decks[1])

            # Each phone shows its own three fittings; the board shows none.
            for d in decks:
                assert d.locator(".cpd-fit").count() == 3, f"{d.label} shows {d.locator('.cpd-fit').count()} fittings"
                check(d, f"{d.label} at the start")
            assert board.locator(".cpd-fit").count() == 0, "the board shows a hand"

            # The first phone on turn: tap the picked fitting and swipe across it to turn it; the preview follows.
            end = time.time() + 120
            first = None
            while time.time() < end and first is None:
                first = next((d for d in decks if d.locator(".cpd-status.go").count()), None)
                if first is None:
                    time.sleep(0.2)
            assert first is not None, "no phone got a turn"
            check(first, f"{first.label} on turn")
            shot(first, f"deck-turn-{first.label}")
            label = lambda: first.locator(".cpd-fit.on").get_attribute("aria-label")
            assert "turned 0" in label(), label()
            first.locator(".cpd-fit.on").click()
            assert "turned 1" in label(), f"a tap turns it: {label()}"
            time.sleep(0.3)  # the tray is drawn again once the turn has played (0.2 s): measure it after that
            box = first.locator(".cpd-fit.on").bounding_box()
            y = box["y"] + box["height"] / 2
            first.mouse.move(box["x"] + 10, y)
            first.mouse.down()
            first.mouse.move(box["x"] + 60, y, steps=5)
            first.mouse.move(box["x"] + 100, y, steps=5)
            first.mouse.up()
            assert "turned 3" in label(), f"a swipe of 90 px turns it twice more: {label()}"
            assert first.inner_text(".cpd-say").strip(), "the preview says where the steam goes"
            # A turn is animated: the fitting's transform changes by a transition, about its centre.
            spin = first.locator(".cpd-fit.on .cpd-spin")
            assert "180deg" in (spin.get_attribute("style") or ""), spin.get_attribute("style")
            assert first.evaluate("getComputedStyle(document.querySelector('.cpd-fit.on .cpd-spin')).transitionDuration") == "0.18s"
            # A swipe ends when the button goes up (E-115): one slow enough that the tray is drawn again under it, so
            # that its click misses the fitting, turns it once, and the mouse moving on afterwards turns nothing.
            time.sleep(0.3)
            first.mouse.move(box["x"] + 10, y)
            first.mouse.down()
            first.mouse.move(box["x"] + 60, y, steps=3)
            time.sleep(0.4)
            first.mouse.up()
            first.mouse.move(box["x"] + 10, y, steps=3)
            first.mouse.move(box["x"] + 100, y, steps=3)
            assert "turned 4" in label(), f"a swipe of 50 px turns it once, and nothing after it: {label()}"
            # A quick swipe that comes back to where it began turns it there and back, and its click is no tap.
            time.sleep(0.3)
            first.mouse.move(box["x"] + 10, y)
            first.mouse.down()
            first.mouse.move(box["x"] + 60, y, steps=3)
            first.mouse.move(box["x"] + 10, y, steps=3)
            first.mouse.up()
            assert "turned 4" in label(), f"a swipe there and back leaves it as it was: {label()}"
            shot(first, f"deck-preview-{first.label}")
            # The map is clipped to its rounded frame, drawn on top, and shows the front in its middle (E-091).
            m = first.evaluate(MAP)
            assert m["overflow"] == "hidden" and m["radius"] >= 12 and m["frameOnTop"], f"the map's frame: {m}"
            assert m["off"] is not None and m["off"] < 0.2, f"the front is in the middle of the map: {m}"
            assert m["buttons"] == 0, "no Whole board or Refocus button on the map (E-094)"
            assert m["hint"].startswith("rgba") and "0.72" in m["hint"], f"a translucent hint: {m['hint']}"
            # Klaus's own route on the map is in the colour he chose, not his seat's yellow (E-095).
            mine = next(p for p in a("GET", "/state")["players"] if p["name"] == first.label)
            want = tuple(int(mine["color"][i:i + 2], 16) for i in (1, 3, 5))
            wait(lambda: first.locator(".cpd-route.mine").count() > 0, 5, "the preview route")
            route = first.evaluate("(() => { const r = document.querySelector('.cpd-route.mine'); return r ? getComputedStyle(r).stroke : null; })()")
            if True:
                assert route == f"rgb({want[0]}, {want[1]}, {want[2]})", f"{first.label}'s preview route is {route}, not their colour {mine['color']}"
            me_dot = first.evaluate("getComputedStyle(document.querySelector('.cpd-front.me')).fill")
            assert me_dot == f"rgb({want[0]}, {want[1]}, {want[2]})", f"{first.label}'s front on the map is {me_dot}, not {mine['color']}"
            print(f"{first.label} plays in {mine['color']}: route {route}, front {me_dot}")
            view_of = lambda: first.locator(".cpd-mapbox").get_attribute("data-view")
            whole_of = lambda: first.locator(".cpd-mapbox").get_attribute("data-whole")
            start_view = view_of()
            # Two fingers move the map (E-090).
            two_finger_pan(first, 90, -60)
            wait(lambda: first.locator(".cpd-mapbox").get_attribute("data-pinned") == "yes", 5, "the map moved by two fingers")
            assert view_of() != start_view and whole_of() == "no", "two fingers move the map, and are no tap"
            # One finger moves it too (E-094); the drag is no tap: the close-up stays.
            cx, cy = map_middle(first)
            moved = view_of()
            touch(first, [(cx, cy)] + [(cx - 12 * k, cy + 8 * k) for k in range(1, 9)])
            time.sleep(0.3)
            assert view_of() != moved, "one finger moves the map"
            assert whole_of() == "no", "a one-finger drag is no tap"
            shot(first, f"deck-panned-{first.label}")
            # A single tap (with a little jitter, as a finger has) does nothing: no switch, no move (E-103).
            panned = view_of()
            touch(first, [(cx, cy), (cx + 3, cy + 2), (cx + 4, cy + 3)])
            time.sleep(0.6)
            assert whole_of() == "no" and view_of() == panned, "a single tap changed the map"
            # A double tap shows the whole board, as one smooth zoom (scales in between, recorded frame by frame) ...
            first.evaluate("""() => { window.__scales = []; const g = document.querySelector('.cpd-turn'), t0 = performance.now();
              const look = () => { const m = /scale\\(([\\d.]+)\\)/.exec(g.getAttribute('transform') || ''); if (m) window.__scales.push(Number(m[1]));
                if (performance.now() - t0 < 1500) requestAnimationFrame(look); }; requestAnimationFrame(look); }""")
            double_tap(first, cx, cy)
            wait(lambda: whole_of() == "yes", 5, "a double tap shows the whole board")
            time.sleep(0.8)
            scales = first.evaluate("window.__scales")
            between = sorted({round(x, 3) for x in scales if 0.44 < x < 0.99})
            assert len(between) >= 3, f"the zoom to the whole board jumped: {sorted(set(scales))}"
            assert first.locator(".cpd-mapbox").get_attribute("data-pinned") == "no"
            assert "Tap for the close-up" in first.inner_text(".cpd-mapbox") or first.locator(".cpd-hint[hidden]").count()
            shot(first, f"deck-whole-{first.label}")
            if ROUND5:
                first.screenshot(path=os.path.join(ROUND5, "phone-whole-map.png"))
            if first.locator(".cpd-held").count():
                held = first.evaluate(HELD)
                assert held["fill"] != held["base"] and held["anim"] == "cpd-held", f"the preview's plate on the whole board: {held}"
            if ROUND6:
                first.screenshot(path=os.path.join(ROUND6, "phone-preview-whole-board.png"))
            # ... a drag on the whole board is no tap: it stays (E-109) ...
            touch(first, [(cx, cy)] + [(cx + 12 * k, cy) for k in range(1, 5)])
            time.sleep(0.6)
            assert whole_of() == "yes", "a drag counted as a tap on the whole board"
            # ... a single tap there brings the close-up back, centred on the front's cell, gliding (E-109) ...
            time.sleep(0.4)
            first.evaluate("""() => { window.__scales = []; const g = document.querySelector('.cpd-turn'), t0 = performance.now();
              const look = () => { const m = /scale\\(([\\d.]+)\\)/.exec(g.getAttribute('transform') || ''); if (m) window.__scales.push(Number(m[1]));
                if (performance.now() - t0 < 1500) requestAnimationFrame(look); }; requestAnimationFrame(look); }""")
            touch(first, [(cx, cy), (cx + 2, cy + 1)])
            wait(lambda: whole_of() == "no", 5, "a single tap on the whole board shows the close-up")
            time.sleep(0.8)
            scales = first.evaluate("window.__scales")
            assert len(sorted({round(x, 3) for x in scales if 0.44 < x < 0.99})) >= 3, f"the zoom to the close-up jumped: {sorted(set(scales))}"
            assert view_of() == start_view, f"the close-up centres the front's cell again ({view_of()} after {panned}, at first {start_view})"
            assert first.evaluate(MAP)["off"] < 0.2, "the front in the middle again"
            if ROUND6:
                first.screenshot(path=os.path.join(ROUND6, "phone-preview-close-up.png"))
            # ... and a double tap from the whole board ends in the close-up too (its second tap is no second switch).
            double_tap(first, cx, cy)
            wait(lambda: whole_of() == "yes", 5, "a double tap shows the whole board again")
            time.sleep(0.8)
            double_tap(first, cx, cy)
            wait(lambda: whole_of() == "no", 5, "a double tap from the whole board shows the close-up")
            time.sleep(0.8)
            assert whole_of() == "no", "the second tap of a double tap switched back to the whole board"
            assert view_of() == start_view
            shot(first, f"deck-refocused-{first.label}")
            # Without a time per turn there is never a pressure gauge (E-095), however long a turn takes.
            assert board.locator(".cp-gauge:not([hidden])").count() == 0, "a pressure gauge without a time limit"
            # Taps elsewhere still work: picking and turning a fitting on the tray (below) and Place.
            st = a("GET", "/state")
            before = board.locator(".cp-tiles > g").count()
            # Move the map away first: after the placement it goes back to the front's next cell by itself (E-102).
            cx, cy = map_middle(first)
            touch(first, [(cx, cy)] + [(cx + 15 * k, cy - 10 * k) for k in range(1, 7)])
            wait(lambda: first.locator(".cpd-mapbox").get_attribute("data-pinned") == "yes", 5, "the map moved")
            safe_turn(first)
            wait(lambda: board.locator(".cp-tiles > g").count() > before, 10, "the fitting on the board")
            # The phone has its own move (the board may show it first): its turn is over. Only then can it say whether
            # the front is still running, and only a running front's map goes back to it (E-102).
            wait(lambda: first.locator(".cpd-status.go").count() == 0, 10, f"{first.label}'s phone with its own move")
            if first.locator(".cpd-tray.line").count() == 0:
                wait(lambda: first.locator(".cpd-mapbox").get_attribute("data-pinned") == "no", 5, "the map back on the front")
                time.sleep(0.6)
                assert first.evaluate(MAP)["off"] < 0.2, f"after the placement the map shows the front's next cell: {first.evaluate(MAP)}"
                shot(first, f"deck-recentred-{first.label}")
            # Klaus's turn: his pick and its turn are still there (E-102); Place fits on his 390 x 844 phone.
            k = decks[0]
            end_k = time.time() + 90
            while time.time() < end_k and not k.locator(".cpd-status.go").count() and a("GET", "/state")["phase"] != "finished":
                for d in decks[1:]:
                    safe_turn(d)
                time.sleep(0.2)
            if k.locator(".cpd-status.go").count():
                if klaus_pick and k.locator(f'.cpd-fit[data-id="{klaus_pick}"]').count():
                    assert k.locator(".cpd-fit.on").get_attribute("data-id") == klaus_pick, "Klaus's pick kept for his turn"
                    assert "turned 1" in k.locator(".cpd-fit.on").get_attribute("aria-label"), "and its turn"
                assert k.inner_text(".cpd-place").strip() == "Place" and not k.locator(".cpd-place").is_disabled()
                k.evaluate("window.scrollTo(0, 0)")
                bottom = k.evaluate("document.querySelector('.cpd-place').getBoundingClientRect().bottom")
                print(f"Place on Klaus's 390 x 844 phone ends at {bottom:.0f} px")
                assert bottom <= 844, f"Place is below the screen on a 390 x 844 phone: {bottom}"
                shot(k, "deck-place-visible-Klaus")
            time.sleep(1.5)
            sounds = board.evaluate("[...(window.gameTableSounds || []), ...(window.gameTableSoundsDropped || []).map((s) => s.split(':')[0])]")
            assert "place" in sounds, f"the clank was asked for: {sounds}"
            shot(board, "board-first-move")
            # Every player's colour stands out on the unused pipes and the cells (E-090: at least 3:1).
            for r in board.evaluate(CONTRAST):
                assert r["pipe"] >= 3 and r["cell"] >= 3, f"contrast {r}"
            print("contrast of the players' colours:", [(r["c"], round(r["pipe"], 1), round(r["cell"], 1)) for r in board.evaluate(CONTRAST)])

            # The rest of the game: people play by the preview; AI players on their own.
            mid = False
            out_shot = set()
            end = time.time() + 600
            while time.time() < end:
                st = a("GET", "/state")
                if st["phase"] == "finished":
                    break
                acted = False
                for d in decks:
                    if safe_turn(d):
                        acted = True
                        time.sleep(0.3)
                        break
                # A front out while the game goes on: its phone's tray is one line (E-101).
                for d in decks:
                    if d.label not in out_shot and d.locator(".cpd-tray.line").count() and d.locator(".cpd-big").count() and "win" not in d.inner_text(".cpd-big"):
                        out_shot.add(d.label)
                        shot(d, f"deck-out-{d.label}")
                        check_out_line(d)
                if not mid and board.locator(".cp-tiles > g").count() >= 16:
                    mid = True
                    time.sleep(1.0)
                    shot(board, "board-middle")
                    partners = sum(d.locator(".cpd-partner").count() for d in decks)
                    assert partners >= 1, "the partner's pipe dashed on a phone"
                    for d in decks:
                        shot(d, f"deck-middle-{d.label}")
                if not acted:
                    time.sleep(0.25)
            st = a("GET", "/state")
            assert st["phase"] == "finished", f"the game did not finish (phase {st['phase']})"
            summary = st["summary"]["text"]
            assert "win" in summary, summary
            wait(lambda: board.locator(".cp-badge.won").count() >= 1, 15, "the Winner badge")
            # The ranking (E-094): a line per team, names and points, clear of everything.
            wait(lambda: board.evaluate(RANKING)["shown"], 15, "the ranking")
            rk = board.evaluate(RANKING)
            assert len(rk["lines"]) == 2 and all(l["fits"] for l in rk["lines"]), f"the ranking's lines: {rk}"
            assert not rk["problems"], rk["problems"]
            print("ranking:", rk["lines"])
            # Klaus's pipe and valve on the board are in his colour (E-095).
            kc = next(p for p in a("GET", "/state")["players"] if p["name"] == "Klaus")["color"]
            assert kc == "#7fd18b", f"Klaus's colour: {kc}"
            colours = board.evaluate("[...document.querySelectorAll('.cp-valve')].map((v) => getComputedStyle(v).getPropertyValue('--c').trim())")
            assert kc in colours, f"Klaus's valve in {kc}: {colours}"
            # The winning pipes glow, with steam travelling along them, and still do a while later (the final screen).
            wait(lambda: board.locator(".cp-win-line").count() >= 1, 15, "the winning pipe highlighted")
            assert board.locator(".cp-bubble").count() >= 5, "steam along the winning pipe"
            assert board.locator(".cp-badge.out").count() + board.locator(".cp-badge.won").count() + board.locator(".cp-badge.run").count() == 4
            # Badges of fronts that are out have no steam; the winners' plates pulse in a thick gold frame (E-091).
            for b in board.evaluate(STEAM):
                if " out" in b["cls"] or " won" in b["cls"]:
                    assert b["anim"] == "", f"no steam on {b}"
            win = board.evaluate("""() => [...document.querySelectorAll('.cp-root .kit-plate')].filter((p) => p.querySelector('.cp-badge.won'))
              .map((p) => { const cs = getComputedStyle(p); return { anim: cs.animationName, width: cs.borderTopWidth, color: cs.borderTopColor }; })""")
            assert win and all(w["anim"] == "cp-winplate" and w["width"] == "5px" for w in win), f"the winners' plates: {win}"
            shot(board, "board-final-a")
            time.sleep(0.65)
            shot(board, "board-final-b")
            time.sleep(1.4)
            assert board.locator(".cp-win-line").count() >= 1, "the highlight stays"
            sounds = board.evaluate("[...(window.gameTableSounds || []), ...(window.gameTableSoundsDropped || []).map((s) => s.split(':')[0])]")
            assert "flow" in sounds, f"steam hissed: {sorted(set(sounds))}"
            time.sleep(1.0)
            shot(board, "board-final")
            for d in decks:
                shot(d, f"deck-final-{d.label}")
            # Awards and Results on Copper Pipes' last screen: a brass plate, readable, in the platform's place (E-097).
            board.wait_for_selector("#stats-button:not([hidden])", timeout=20000)
            themed = board.evaluate(BUTTON_STYLE)
            assert "button.webp" in themed["borderImage"], f"the brass button: {themed}"
            assert themed["text"].startswith("Awards & Results"), themed
            bb = board.locator("#stats-button").bounding_box()
            shot(board, "button-themed")
            board.screenshot(path=os.path.join(OUT, "copper-pipes-button-themed-close.png"), clip={"x": bb["x"] - 30, "y": bb["y"] - 30, "width": bb["width"] + 60, "height": bb["height"] + 60})
            c = ink_contrast(os.path.join(OUT, "copper-pipes-button-themed.png"), [v * SCALE for v in (bb["x"], bb["y"], bb["x"] + bb["width"], bb["y"] + bb["height"])])
            print(f"the brass button's text contrast: {c:.1f}:1")
            assert c >= 4.5, f"the button's text has {c:.1f}:1 against the brass"
            # The next game is another: its button is the platform's again (the style stays in the page, scoped to
            # Copper Pipes' own board).
            board.click("#stats-button")
            board.click("[data-close-stats]")
            wait(lambda: not board.locator(".cp-root").count(), 20, "Copper Pipes' board gone")
            a("POST", "/game/close")  # from the results back to the games, as the lobby's close does
            board.wait_for_selector("button.tile", timeout=20000)
            T.start_game(board, "skat", decks)
            board.wait_for_selector("#game-layer > *", timeout=20000)
            wait(lambda: a("GET", "/state")["phase"] == "active", 20, "Skat running")
            time.sleep(1.5)
            assert board.locator("[data-copper-pipes]").count() == 0, "Copper Pipes' board still in the page"
            after = board.evaluate(BUTTON_STYLE)
            for k in ("borderImage", "background", "color", "font", "border", "shadow", "radius"):
                assert after[k] == platform_button[k], f"the next game's button differs from the platform's in {k}: {after[k]} / {platform_button[k]}"
            a("POST", "/game/end")
            print("the button: brass in Copper Pipes, the platform's again in the next game")
            if phones is not browser:
                phones.close()
            browser.close()
    finally:
        proc.terminate()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print(f"ok: Copper Pipes played to the end ({summary}); screenshots in {OUT}")


GAUGE = """() => {
  const g = document.querySelector('.cp-gauge:not(.burst)');
  const needle = g && g.querySelector('.cp-g-needle');
  const m = needle && /rotate\\(([-\\d.]+)\\)/.exec(needle.getAttribute('transform') || '');
  const r = g && g.getBoundingClientRect();
  const out = [];
  if (g && !g.hidden && getComputedStyle(g).opacity > 0.5) {
    const near = (q, what) => { const d = Math.hypot(Math.max(q.left - r.right, r.left - q.right, 0), Math.max(q.top - r.bottom, r.top - q.bottom, 0)); if (d < 4) out.push(`${what} ${Math.round(d)} px from the gauge`); };
    document.querySelectorAll('.cp-root .kit-plate').forEach((e) => near(e.getBoundingClientRect(), 'a plate'));
    document.querySelectorAll('.cp-badge').forEach((e) => near(e.getBoundingClientRect(), 'a badge'));
    document.querySelectorAll('.cp-cell').forEach((e) => near(e.getBoundingClientRect(), 'a cell'));
    near(document.querySelector('.cp-status').getBoundingClientRect(), 'the status box');
  }
  // The mount (E-102): the brass pipe from the plate on turn into the gauge.
  const pipe = g && g.querySelector('.cp-g-pipe'), plate = document.querySelector('.cp-root .kit-plate.active');
  let mount = null;
  if (pipe && plate && !g.hidden) { const p = pipe.getBoundingClientRect(), q = plate.getBoundingClientRect();
    mount = Math.hypot(Math.max(q.left - p.right, p.left - q.right, 0), Math.max(q.top - p.bottom, p.top - q.bottom, 0)); }
  return { mount, size: r ? Math.round(Math.min(r.width, r.height)) : 0, visible: !!g && !g.hidden && getComputedStyle(g).opacity > 0.05, opaque: !!g && !g.hidden && getComputedStyle(g).opacity > 0.9,
    seat: g ? g.dataset.seat : null, angle: m ? Number(m[1]) : null, shake: !!g && g.classList.contains('shake'),
    bursts: document.querySelectorAll('.cp-gauge.burst').length, box: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, problems: out };
}"""


def gauge_part():
    """Eight seats, all people, a time per turn of 7 s (E-095, E-117). For the first rounds nobody moves: at every seat the
    gauge must stay away for 2 s, then show beside the plate on turn (the rotated ones at the top and sides too), clear
    of plates, badges, cells and the status box, ring its bell at 3 s left, shake in the last 2 s and burst when the
    table places for the player. Then the phones play the game out and the board shows the ranking for eight. Then a two-player game (one
    phone, one AI player) for the ranking at two."""
    port = PORT + 1
    base = f"http://127.0.0.1:{port}"
    G = TableCheck(base, KEY, OUT, "copper-pipes-gauge", layout_check(".cpd .card", skip_svg_parts=True))
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=base)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=SCALE).new_page()
            watch(board, "gauge board")
            board.goto(base + "/board/")
            board.wait_for_selector("button.tile")
            G.a("POST", "/layout", {"seats": 8})
            names = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"]
            decks = [G.phone(browser, n, 360, 740) for n in names]
            G.start_game(board, "copper-pipes", decks, {"turnSeconds": 7})
            board.wait_for_selector(".cp-root .kit-plate")
            # Who starts: left on Random, Start plays the light show, which ends on the player the table drew (E-098).
            wait(lambda: board.locator(".cp-start:not([hidden])").count() == 1, 10, "Start on the board")
            assert board.locator(".cp-gauge:not([hidden])").count() == 0, "no gauge before the start"
            # Every light of the show, as the board lights it (recorded in the page from before Start).
            board.evaluate("""() => { window.__lit = []; const r = document.querySelector('.cp-root');
              new MutationObserver(() => { const v = r.dataset.lit; if (v !== undefined && window.__lit.at(-1) !== v) window.__lit.push(v); })
                .observe(r, { attributes: true, attributeFilter: ['data-lit'] }); }""")
            # Every ping as it plays (or is dropped), with the gauge's needle at that moment (E-116).
            board.evaluate("""() => { window.__pings = [];
              const note = (arr) => { const push = arr.push; arr.push = function (...xs) {
                for (const x of xs) if (String(x).split(':')[0] === 'ping') { const g = document.querySelector('.cp-gauge:not(.burst)');
                  const m = /rotate\\((-?[\\d.]+)\\)/.exec(g?.querySelector('.cp-g-needle')?.getAttribute('transform') || '');
                  window.__pings.push({ t: performance.now(), seat: g?.dataset.seat ?? null, angle: m ? Number(m[1]) : null,
                    shown: !!g && !g.hidden, shake: !!g && g.classList.contains('shake') }); }
                return push.apply(this, xs); }; return arr; };
              window.gameTableSounds = note(window.gameTableSounds || []);
              window.gameTableSoundsDropped = note(window.gameTableSoundsDropped || []); }""")
            board.locator(".cp-start").click()
            # While the board's show runs, the phones say the draw is running and name nobody (E-101).
            time.sleep(0.8)
            assert "Drawing who starts" in board.inner_text(".cp-status"), board.inner_text(".cp-status")
            for d in decks:
                words = d.inner_text(".cpd-status")
                assert "Drawing who starts" in words, f"{d.label} during the draw: {words}"
                assert not any(n in words for n in names), f"{d.label}'s phone names someone during the draw: {words}"
                assert d.locator(".cpd-status.go").count() == 0, f"{d.label} may place during the draw"
            G.shot(decks[0], "phone-during-draw")
            t_start = time.time()
            _, chosen = watch_draw(board)
            print(f"show watched for {time.time() - t_start:.1f} s; lit last {board.evaluate('document.querySelector(\'.cp-root\').dataset.lit')}; status {board.inner_text('.cp-what')!r}")
            seq = board.evaluate("window.__lit")
            G.shot(board, "drawn")
            first_phone = next((d for d in decks if d.locator(".cpd-status.go").count()), None)
            wait(lambda: any(d.locator(".cpd-status.go").count() for d in decks), 10, "the drawn player's turn")
            first_phone = next(d for d in decks if d.locator(".cpd-status.go").count())
            print("light show:", seq, "ends on", chosen, "; first to place:", first_phone.label)
            assert len(seq) >= 8, f"the light show lit {len(seq)} plates"
            assert chosen == first_phone.label, f"the light show ended on {chosen}, but {first_phone.label} places first"
            seen, first_angle, shaken, problems_seen, shake_angle = {}, {}, set(), [], {}
            bursts_before = 0
            end = time.time() + 100
            # Nobody moves: every turn runs out. Watch the gauge go round the table.
            while time.time() < end and len(seen) < 8:
                g = board.evaluate(GAUGE)
                if g["visible"] and g["seat"] is not None:
                    seat = g["seat"]
                    if seat not in first_angle:
                        first_angle[seat] = g["angle"]
                    if g["opaque"] and seat not in seen:
                        seen[seat] = g["box"]
                        # 1.5 times the first gauge (72 px across) and mounted on its plate by the pipe (E-102).
                        assert 68 <= g["size"] <= 76, f"seat {seat}: the gauge is {g['size']} px across"
                        assert g["mount"] is not None and g["mount"] <= 3, f"seat {seat}: the mount is {g['mount']} px from the plate"
                        problems_seen += [f"seat {seat}: {x}" for x in g["problems"]]
                        G.shot(board, f"seat-{seat}")
                    if g["shake"] and seat not in shaken:
                        shaken.add(seat)
                        shake_angle[seat] = g["angle"]
                        if len(shaken) == 1:
                            # The heat shows (E-105): a red tint over the dial and a halo, rising to the burst. Close
                            # shots at about 1.5 s and 0.5 s left (the heat-up starts at 2 s left).
                            t_hot = time.time()
                            gb = board.locator(".cp-gauge:not(.burst)").bounding_box()
                            clip = {"x": max(0, gb["x"] - 70), "y": max(0, gb["y"] - 70), "width": gb["width"] + 140, "height": gb["height"] + 140}
                            time.sleep(max(0, 0.5 - (time.time() - t_hot)))
                            board.screenshot(path=os.path.join(OUT, "copper-pipes-gauge-heat-1.5s-left.png"), clip=clip)
                            time.sleep(max(0, 1.5 - (time.time() - t_hot)))
                            heat = board.evaluate("(() => { const h = document.querySelector('.cp-gauge:not(.burst) .cp-g-heat'); return h ? Number(getComputedStyle(h).opacity) : -1; })()")
                            board.screenshot(path=os.path.join(OUT, "copper-pipes-gauge-heat-0.5s-left.png"), clip=clip)
                            print(f"heat tint at about 0.5 s left: {heat:.2f}, {time.time() - t_hot:.2f} s after the heat-up began")
                            assert heat >= 0.5, f"the red heat on the gauge: {heat}"
                        if len(shaken) == 1:
                            G.shot(board, "shaking")
                if g["bursts"] > bursts_before:
                    G.shot(board, f"burst-{len(seen)}")
                bursts_before = g["bursts"]
                time.sleep(0.05)
            st = G.a("GET", "/state")
            print("gauge: first seen at needle angles", first_angle, "shaking at", sorted(shaken))
            assert len(seen) == 8, f"the gauge showed at {len(seen)} of 8 seats: {seen}"
            # Not before 2 s of a 7 s turn: the needle (-135° empty, 135° full) shows at least 2/7 of the time used (-58°).
            for seat, ang in first_angle.items():
                assert ang >= -135 + 270 * 0.27, f"seat {seat}: the gauge showed at {ang}°, before 2 s"
            assert len(shaken) >= 6, f"the gauge shook in the last seconds at {sorted(shaken)}"
            # The heat-up starts 2 s before the burst (E-102): 5 s into a 7 s turn, the needle at 5/7 of its sweep (58°);
            # 1 s earlier would be 19°, 1 s later 96°.
            print("heat-up from needle angles", shake_angle)
            for seat, ang in shake_angle.items():
                assert 40 <= ang <= 85, f"seat {seat}: the heat-up started at {ang}°, not 2 s before the end"
            assert not problems_seen, problems_seen
            # The bell rings once per countdown when 3 s are left (E-116): 4 s into a 7 s turn, 2 s after the gauge showed,
            # the needle at 4/7 of its sweep (19°); within about 0.25 s (6° to 33°), before the heat-up (58°).
            pings = board.evaluate("window.__pings")
            print("pings at needle angles", [(p["seat"], p["angle"]) for p in pings])
            assert len(pings) >= 6, f"the bell at the countdowns: {pings}"
            for p in pings:
                assert p["shown"] and not p["shake"], f"the bell rang without the gauge, or in the heat-up: {p}"
                assert p["angle"] is not None and 6 <= p["angle"] <= 33, f"seat {p['seat']}: the bell at {p['angle']}°, not 3 s before the end"
            gaps = [b["t"] - a["t"] for a, b in zip(pings, pings[1:])]
            assert all(gap > 6000 for gap in gaps), f"the bell rang twice in a countdown: gaps {gaps} ms"
            sounds = board.evaluate("[...(window.gameTableSounds || []), ...(window.gameTableSoundsDropped || []).map((s) => s.split(':')[0])]")
            assert sounds.count("burst") >= 6, f"the gauge's burst was heard: {sounds}"
            assert sounds.count("hiss") >= 6, f"the rising hiss before the burst: {sounds}"
            # The bell once per turn's countdown (E-109, E-116), a second before the hiss.
            assert sounds.count("ping") >= 6, f"the bell before the heat-up: {sounds}"
            # The countdown still running may have rung its bell and not yet begun to hiss.
            assert sounds.count("ping") <= sounds.count("hiss") + 1, f"more bells than countdowns: {sounds}"
            # The hiss rises steadily to the burst (E-105): rendered offline as the board plays it, its level every
            # 100 ms never falls by more than 1 dB, and it rises by more than 15 dB in all.
            env = board.evaluate("""async () => {
              const { buildHiss } = await import('/games/copper-pipes/assets/sounds.js');
              const data = await (await fetch('/games/copper-pipes/assets/sounds/flow.mp3')).arrayBuffer();
              const rate = 44100, ac = new OfflineAudioContext(1, rate * 2.2, rate);
              const buf = await ac.decodeAudioData(data);
              buildHiss(ac, ac.destination, 0, 2.0, 0.45, buf);
              const ch = (await ac.startRendering()).getChannelData(0), out = [];
              for (let i = 0; i + rate / 10 <= rate * 2; i += rate / 10) {
                let e = 0; for (let k = i; k < i + rate / 10; k++) e += ch[k] * ch[k];
                out.push(10 * Math.log10(e / (rate / 10) + 1e-12));
              }
              return out; }""")
            print("hiss level every 100 ms (dB):", [round(x, 1) for x in env])
            drops = [round(b - a, 1) for a, b in zip(env, env[1:]) if b < a - 1.0]
            assert not drops, f"the hiss dips: {drops} ({[round(x, 1) for x in env]})"
            assert env[-1] - env[0] > 15, f"the hiss does not rise: {[round(x, 1) for x in env]}"
            # The gauge sits right of its plate as the plate reads (checked through the gauge's turn = the plate's).
            # Now the phones play it out, quickly; the ranking for eight at the end.
            end = time.time() + 600
            outs = set()
            while time.time() < end and G.a("GET", "/state")["phase"] != "finished":
                acted = False
                for d in decks:
                    if d.label not in outs and d.locator(".cpd-tray.line").count() and "No fittings" not in d.inner_text(".cpd-tray"):
                        try:
                            if G.a("GET", "/state")["phase"] != "finished" and "win" not in d.inner_text(".cpd-big"):
                                outs.add(d.label)
                                check_out_line(d)
                                if len(outs) == 1:
                                    G.shot(d, "phone-out")
                        except AssertionError:
                            raise
                        except Exception:
                            pass
                for d in decks:
                    if d.locator(".cpd-status.go").count():
                        # Place the fitting picked first, at once (the turn may still run out meanwhile: then the
                        # table has placed for this player, and the phone has moved on).
                        try:
                            d.locator(".cpd-place").click(timeout=1500)
                            acted = True
                        except Exception:
                            pass
                        break
                if not acted:
                    time.sleep(0.2)
            assert G.a("GET", "/state")["phase"] == "finished"
            assert outs, "no phone seen with its front out during the game"
            try:
                # People placing at once outrun the board's animations: it shows the last moves after the game ended.
                wait(lambda: board.evaluate(RANKING)["shown"], 180, "the ranking for eight")
            except AssertionError:
                G.shot(board, "no-ranking")
                print("DEBUG", board.evaluate("(() => { const k = document.querySelector('.cp-rank'); return k ? k.outerHTML.slice(0, 300) + ' | ' + document.querySelectorAll('.cp-root').length : 'none'; })()"))
                raise
            rk = board.evaluate(RANKING)
            assert len(rk["lines"]) == 8 and all(l["fits"] for l in rk["lines"]), rk
            assert not rk["problems"], rk["problems"]
            assert board.locator(".cp-gauge:not([hidden]):not(.burst)").count() == 0, "no gauge once the game is over"
            time.sleep(1.0)
            G.shot(board, "ranking-8")
            print("ranking for eight:", [l["text"] for l in rk["lines"]])
            browser.close()
    finally:
        proc.terminate()
    # Two players: one phone and one AI player, for the ranking at two.
    port = PORT + 2
    base = f"http://127.0.0.1:{port}"
    G = TableCheck(base, KEY, OUT, "copper-pipes-gauge", layout_check(".cpd .card", skip_svg_parts=True))
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=base)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=SCALE).new_page()
            watch(board, "two-player board")
            board.goto(base + "/board/")
            board.wait_for_selector("button.tile")
            G.a("POST", "/layout", {"seats": 2})
            d = G.phone(browser, "Klaus", 390, 844)
            G.a("POST", "/ai", {})
            G.start_game(board, "copper-pipes", [d], {"boiler": False})
            board.wait_for_selector(".cp-root .kit-plate")
            board.wait_for_selector(".cp-start:not([hidden])")
            board.locator(".cp-start").click()
            # Without the Boiler (E-094): no Boiler on the board, the middle a cell, no word of it.
            assert board.locator(".cp-boiler image").count() == 0 and board.locator(".cp-cell").count() == 61, "no Boiler: 61 cells"
            assert "Boiler" not in board.inner_text(".cp-status"), board.inner_text(".cp-status")
            G.shot(board, "no-boiler")
            end = time.time() + 300
            phone_words = ""
            while time.time() < end and G.a("GET", "/state")["phase"] != "finished":
                # (Asked in one go: the game may end, and the phone leave it, between a look and a read.)
                phone_words += d.evaluate("document.querySelector('.cpd')?.innerText ?? ''") + "\n"
                if d.locator(".cpd-status.go").count():
                    try:
                        d.locator(".cpd-place").click(timeout=3000)
                    except Exception:
                        pass  # the phone moved on meanwhile (a new view): look again
                else:
                    time.sleep(0.2)
            wait(lambda: board.evaluate(RANKING)["shown"], 120, "the ranking for two")
            rk = board.evaluate(RANKING)
            assert len(rk["lines"]) == 2 and not rk["problems"], rk
            assert "Boiler" not in board.inner_text(".cp-root"), "a word of the Boiler on the board without one"
            assert "Boiler" not in phone_words, "a word of the Boiler on the phone without one"
            time.sleep(1.0)
            G.shot(board, "ranking-2")
            G.shot(d, "phone-end-2")
            browser.close()
    finally:
        proc.terminate()
    if errors or G.problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(G.problems) if G.problems else "")
        sys.exit(1)
    print("ok: the pressure gauge at every seat of eight, the ranking at two and eight")


def select_part():
    """The player's own selection when the time runs out (E-113): Jo (a phone) and an AI player, 7 s a turn. On her first
    turn Jo picks her second fitting and turns it twice, then lets the time run out: exactly that fitting, turned twice,
    is on the board at her cell. On her next turn she touches nothing: the first fitting of her hand, unturned, is
    placed (if that first selection took her front out of play, as it may, a new game's first turn is used). She places
    at once to the end, and Awards and Results count only real moves (her Place taps and the AI player's moves):
    neither her selections nor the table's placements for her. Then a new game: Jo picks and turns a fitting on the tray
    while the table still chooses who starts, and that is what the table places when her first turn runs out (E-115)."""
    port = PORT + 3
    base = f"http://127.0.0.1:{port}"
    S = TableCheck(base, KEY, OUT, "copper-pipes-select", layout_check(".cpd .card", skip_svg_parts=True))
    proc = start_table(port, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="150", PUBLIC_URL=base)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**({"executable_path": CHROMIUM} if CHROMIUM else {}))
            board = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=SCALE).new_page()
            watch(board, "selection board")
            board.goto(base + "/board/")
            board.wait_for_selector("button.tile")
            S.a("POST", "/layout", {"seats": 2})
            d = S.phone(browser, "Jo", 390, 844)
            S.a("POST", "/ai", {})
            jo = None

            def new_game(before_start=None):
                nonlocal jo
                S.start_game(board, "copper-pipes", [d], {"turnSeconds": 7})
                board.wait_for_selector(".cp-start:not([hidden])", timeout=20000)
                jo = next(x["seat"] for x in S.a("GET", "/state")["players"] if x["name"] == "Jo")
                plate_of(board, "Jo").click()
                wait(lambda: "Jo" in board.inner_text(".cp-status .cp-how"), 10, "Jo picked to start")
                if before_start:
                    before_start()
                board.locator(".cp-start").click()
                d.wait_for_selector(".cpd-status.go", timeout=20000)

            fits = lambda: {g.get_attribute("data-cell"): (g.get_attribute("data-seat"), g.get_attribute("data-fit")) for g in board.locator(".cp-tiles > g").all()}
            mine = lambda: {c: f for c, (seat, f) in fits().items() if seat == str(jo)}

            def untouched_turn():
                """Jo's turn with no touch: the phone shows the first fitting picked, unturned; that is placed."""
                wait(lambda: d.locator(".cpd-fit.on").count() == 1, 5, "Jo's tray")
                first = d.locator(".cpd-fit").first.get_attribute("data-id")
                assert d.locator(".cpd-fit.on").get_attribute("data-id") == first, "the phone shows the first fitting picked"
                assert "turned 0" in d.locator(".cpd-fit.on").get_attribute("aria-label"), d.locator(".cpd-fit.on").get_attribute("aria-label")
                before = set(mine())
                wait(lambda: set(mine()) - before, 15, "the table placing for Jo")
                new = [mine()[c] for c in set(mine()) - before]
                print(f"untouched turn: placed {new}, the first fitting was {first}")
                assert new == [f"{first}.0"], f"placed {new}, not the first fitting {first} unturned"
                time.sleep(1.0)
                S.shot(board, "timeout-default")

            # 1. Jo's turn: the second fitting, turned twice (⟳ ⟳); then nothing until the time runs out.
            new_game()
            t_turn = time.time()
            d.locator(".cpd-fit").nth(1).click()
            pick = d.locator(".cpd-fit.on").get_attribute("data-id")
            assert pick == d.locator(".cpd-fit").nth(1).get_attribute("data-id"), "the second fitting picked"
            d.locator(".cpd-right").click()
            d.locator(".cpd-right").click()
            assert "turned 2" in d.locator(".cpd-fit.on").get_attribute("aria-label"), d.locator(".cpd-fit.on").get_attribute("aria-label")
            S.shot(d, "picked-second-turned-twice")
            assert not mine(), "nothing placed before the time ran out"
            wait(lambda: mine(), 15, "the table placing Jo's fitting when her time ran out")
            took = time.time() - t_turn
            placed = mine()
            print(f"Jo's time ran out after {took:.1f} s; placed {placed}, picked {pick} turned 2")
            assert 6.0 <= took <= 10.0, f"the time ran out after {took:.1f} s, not about 7 s"
            assert list(placed.values()) == [f"{pick}.2"], f"placed {placed}, not fitting {pick} turned twice"
            time.sleep(1.0)
            S.shot(board, "timeout-own-selection")

            # 2. Her next turn, untouched, if her front still runs (her own selection may have vented or burst it).
            nxt = wait(lambda: "turn" if d.locator(".cpd-status.go").count() else "out" if d.locator(".cpd-tray.line").count() or S.a("GET", "/state")["phase"] == "finished" else None, 30, "Jo's next turn or her front out")
            default_done = nxt == "turn"
            if default_done:
                untouched_turn()
            else:
                print("Jo's own selection took her front out of play: the untouched turn follows in a new game")

            # 3. Jo places at once from now on, to the end.
            end = time.time() + 400
            while time.time() < end and S.a("GET", "/state")["phase"] != "finished":
                if d.locator(".cpd-status.go").count() and not d.locator(".cpd-place").is_disabled():
                    try:
                        d.locator(".cpd-place").click(timeout=1500)
                    except Exception:
                        pass
                time.sleep(0.15)
            st = S.a("GET", "/state")
            assert st["phase"] == "finished", f"the game did not finish ({st['phase']})"
            # Awards and Results: moves per player are the accepted moves only (the move list's numbered rows).
            log = wait(lambda: S.a("GET", "/history"), 10, "the game's log")[0]
            rows = S.a("GET", f"/history/{log['id']}/1/moves?limit=1000")["rows"]
            moves = [r for r in rows if r["kind"] == "move"]
            quiet = [r for r in rows if r["kind"] == "quiet"]
            per = {}
            for r in moves:
                per[r["player"]] = per.get(r["player"], 0) + 1
            play = {r[0]: r[1] for r in st["summary"]["play"]["rows"]}
            print("Awards and Results moves:", play, "; the move list's moves:", per, "; quiet rows:", len(quiet), "; counts:", log.get("counts"))
            # With her front out on her first turn (the table's placement), Jo made no move and has no row there.
            jo_moves = next((n for k, n in play.items() if k.startswith("Jo")), 0)
            placed_by_jo = len(mine())
            timeouts = 2 if default_done else 1
            assert quiet and all(r["n"] is None for r in quiet), f"Jo's selections as unnumbered quiet rows: {quiet[:3]}"
            assert log["counts"]["quiet"] >= 1 and log["counts"]["intents"] == len(moves), log["counts"]
            assert play == per, f"moves in Awards and Results {play}, in the move list {per}"
            # The turns that ran out are the table's placements, not moves of hers; her selections are none either.
            assert jo_moves == placed_by_jo - timeouts, f"Jo placed {placed_by_jo} fittings, {timeouts} by the table, yet {jo_moves} moves"
            S.shot(board, "end")

            if not default_done:
                board.wait_for_selector("#stats-button:not([hidden])", timeout=30000)
                S.a("POST", "/game/close")
                board.wait_for_selector("button.tile", timeout=20000)
                new_game()
                untouched_turn()
                S.a("POST", "/game/end")

            # 4. A pick made while the table still chooses who starts (E-115): Jo taps her second fitting and taps it
            # twice more (the arrows wait for the game), then Start; she touches nothing on her turn. The phone told
            # the rules once the game began: that fitting, turned twice, is placed when her time runs out.
            wait(lambda: S.a("GET", "/state")["phase"] == "finished", 30, "the game over")
            S.a("POST", "/game/close")
            board.wait_for_selector("button.tile", timeout=20000)
            early = {}

            def pick_early():
                wait(lambda: d.locator(".cpd-fit").count() == 3, 10, "Jo's tray before the start")
                assert "Who starts" in d.inner_text(".cpd-big"), d.inner_text(".cpd-big")
                for _ in range(3):
                    d.locator(".cpd-fit").nth(1).click()
                    time.sleep(0.3)
                early["id"] = d.locator(".cpd-fit.on").get_attribute("data-id")
                assert early["id"] == d.locator(".cpd-fit").nth(1).get_attribute("data-id"), "the second fitting picked before the start"
                assert "turned 2" in d.locator(".cpd-fit.on").get_attribute("aria-label"), d.locator(".cpd-fit.on").get_attribute("aria-label")

            new_game(before_start=pick_early)
            assert "turned 2" in d.locator(".cpd-fit.on").get_attribute("aria-label"), "the pick kept when the game began"
            wait(lambda: mine(), 15, "the table placing Jo's early pick when her time ran out")
            placed = mine()
            print(f"a pick before the start: placed {placed}, picked {early['id']} turned 2")
            assert list(placed.values()) == [f"{early['id']}.2"], f"placed {placed}, not the early pick {early['id']} turned twice"
            S.a("POST", "/game/end")
            browser.close()
    finally:
        proc.terminate()
    if errors or S.problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(S.problems) if S.problems else "")
        sys.exit(1)
    print("ok: the player's own selection placed when the time ran out (also one made before the start), else the first fitting unturned; statistics count moves only")

if __name__ == "__main__":
    try:
        if "--select" in sys.argv:
            select_part()
            sys.exit(0)
        if "--gauge" not in sys.argv:
            main()
        gauge_part()
        select_part()
    except Exception as e:
        if errors:
            print("BROWSER ERRORS:\n" + "\n".join(errors))
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Copper Pipes browser check::{e}")
        raise
