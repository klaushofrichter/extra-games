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
  E2E_PHONE_BROWSER=webkit runs the phones in WebKit (Safari's engine) instead of Chromium, where it is installed
  (`python -m playwright install webkit`); the two-finger pan then goes in as pointer events, as CDP is Chromium's.

Starts its own Table Host from .games-service with GAMES_DIR pointing at this repo's games/.
  python3 scripts/e2e/copper_pipes.py out/        (E2E_BOARD_SCALE=2 takes the board's screenshots at twice the size)
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, ".games-service", "scripts", "e2e"))
from playwright.sync_api import sync_playwright  # noqa: E402
from common import errors, start_table, watch, wait  # noqa: E402
from game_check import TableCheck, layout_check  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e-out"
os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get("PORT", "8130"))
BASE = f"http://127.0.0.1:{PORT}"
KEY = "e2ekey"
T = TableCheck(BASE, KEY, OUT, "copper-pipes", layout_check(".cpd .card", skip_svg_parts=True))
a, shot, check, phone, problems = T.a, T.shot, T.check, T.phone, T.problems
CHROMIUM = os.environ.get("CHROMIUM_PATH")
PHONE_BROWSER = os.environ.get("E2E_PHONE_BROWSER", "chromium")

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
  const btn = getComputedStyle(document.querySelector('.cpd-zoom'));
  return { overflow: cs.overflow, radius: parseFloat(cs.borderTopLeftRadius), frameOnTop: frame.content !== 'none' && frame.zIndex === '1',
    off: m ? Math.hypot(m.left + m.width / 2 - (r.left + r.width / 2), m.top + m.height / 2 - (r.top + r.height / 2)) / r.width : null,
    button: btn.backgroundColor };
}"""
SCALE = float(os.environ.get("E2E_BOARD_SCALE", "1"))


def safe_turn(d):
    """On this phone's turn: find a fitting and position the preview says keeps the front in play, then Place."""
    if not d.locator(".cpd-status.go").count():
        return False
    fits = d.locator(".cpd-fit")
    for i in range(fits.count()):
        d.locator(".cpd-fit").nth(i).click()  # pick it (a second tap would turn it)
        for _ in range(6):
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
    assert d.locator(".rules-settings tr").count() == 3, "the 3 settings at this table"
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
            T.start_game(board, "copper-pipes", decks, {"teams": True})
            for d in decks:
                d.wait_for_selector(".cpd-tray")
            board.wait_for_selector(".cp-root .kit-plate")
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
            # The status box beside the board overlaps nothing (E-091).
            assert not board.evaluate(OVERLAPS), board.evaluate(OVERLAPS)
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
            shot(first, f"deck-preview-{first.label}")
            # The map is clipped to its rounded frame, drawn on top, and shows the front in its middle (E-091).
            m = first.evaluate(MAP)
            assert m["overflow"] == "hidden" and m["radius"] >= 12 and m["frameOnTop"], f"the map's frame: {m}"
            assert m["off"] is not None and m["off"] < 0.2, f"the front is in the middle of the map: {m}"
            assert m["button"].startswith("rgba") and "0.72" in m["button"], f"translucent buttons: {m['button']}"
            # Two fingers move the map; Refocus brings the front's cell back to the middle.
            start_view = first.locator(".cpd-mapbox").get_attribute("data-view")
            two_finger_pan(first, 90, -60)
            wait(lambda: first.locator(".cpd-mapbox").get_attribute("data-pinned") == "yes", 5, "the map moved by two fingers")
            assert first.locator(".cpd-mapbox").get_attribute("data-view") != start_view
            assert first.locator(".cpd-focus:not([hidden])").count() == 1, "Refocus shows once the map is moved"
            shot(first, f"deck-panned-{first.label}")
            first.locator(".cpd-focus").click()
            time.sleep(0.5)
            assert first.locator(".cpd-mapbox").get_attribute("data-pinned") == "no"
            assert first.locator(".cpd-mapbox").get_attribute("data-view") == start_view, "Refocus centres the front's cell again"
            shot(first, f"deck-refocused-{first.label}")
            st = a("GET", "/state")
            before = board.locator(".cp-tiles > g").count()
            safe_turn(first)
            wait(lambda: board.locator(".cp-tiles > g").count() > before, 10, "the fitting on the board")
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
            if phones is not browser:
                phones.close()
            browser.close()
    finally:
        proc.terminate()
    if errors or problems:
        print("BROWSER ERRORS:\n" + "\n".join(errors) if errors else "", "\nLAYOUT PROBLEMS:\n" + "\n".join(problems) if problems else "")
        sys.exit(1)
    print(f"ok: Copper Pipes played to the end ({summary}); screenshots in {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error title=Copper Pipes browser check::{e}")
        raise
