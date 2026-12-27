"""Browser check for the living sea on the board: with WebGL (drawn by the processor here), AI players lay some tiles.

  - the water, the wind and the animals are drawn, frame after frame, and the tiles' pictures come;
  - a visitor comes up when it is called;
  - when the computer is too slow the painter takes over: every tile then has its water painted, and the game goes on.

  python3 scripts/e2e/leeward_life.py out/
"""
import os, sys, time

from leeward import BASE, KEY, OUT, PORT, ROOT, a  # noqa: E402
from playwright.sync_api import sync_playwright
from common import errors, start_table, wait, watch


def main():
    proc = start_table(PORT, TABLE_KEY=KEY, GAMES_DIR=os.path.join(ROOT, "games"), AI_DELAY_MS="300", PUBLIC_URL=BASE, BOARD_PACE_TIMEOUT_MS="1500")
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
            board = br.new_page(viewport={"width": 1280, "height": 720})
            watch(board, "board")
            # The map's own hand on the living layers, to call a visitor and to be too slow.
            board.route("**/assets/life.js*", lambda r: r.fulfill(response=(x := r.fetch()), body=x.text().replace("  return {\n    /** The map changed", "  window.sea = { call: (w) => !!me.call(w), guest: () => visit?.what ?? null, away: () => { visit = null; }, frames: () => count, slow: () => { let n = 0; const t = setInterval(() => { if (++n % 4 === 0) return void requestAnimationFrame(() => {}); const end = performance.now() + 450; while (performance.now() < end); }, 0); setTimeout(() => clearInterval(t), 20000); } };\n  const me = {\n    /** The map changed").replace("    flyOver,\n  };", "    flyOver,\n  };\n  return me;")))
            board.goto(BASE + "/board/")
            a("POST", "/developer", {"allowNoLocalPlayer": True})
            a("POST", "/layout", {"seats": 4})
            for _ in range(2):
                a("POST", "/ai", {})
            a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "short"}})
            a("POST", "/game/start")
            board.wait_for_selector(".cq-tile")
            wait(lambda: board.evaluate("window.sea?.frames() > 5"), 15, "the sea to move")
            wait(lambda: board.locator(".cq-tile canvas").count() >= 6, 25, "tiles to be painted")
            print("a visitor:", any(board.evaluate("sea.call('whale')") for _ in range(10)), "frames", board.evaluate("sea.frames()"))
            time.sleep(2)
            board.screenshot(path=f"{OUT}/life.png")
            # The two that come at a swipe across the table: from the pile to the points, and back.
            mid = lambda q: (lambda r: (r["x"] + r["width"] / 2, r["y"] + r["height"] - 12))(board.locator(q).bounding_box())
            for a_, b_, what in ((".cq-hand", ".cq-houses", "sub"), (".cq-houses", ".cq-hand", "kraken")):
                board.evaluate("sea.away()")
                (x, y), (u, v) = mid(a_), mid(b_)
                board.mouse.move(x, y); board.mouse.down(); board.mouse.move((x + u) / 2, (y + v) / 2, steps=4); board.mouse.move(u, v, steps=4); board.mouse.up()
                board.wait_for_timeout(200)
                assert board.evaluate("sea.guest()") == what, f"no {what} after the swipe: {board.evaluate('sea.guest()')}"
            board.evaluate("sea.away()")
            assert board.locator(".cq-sea").count() == 1, "the sea is gone"
            # Wherever the sea goes, up and left of the start, too, the fish of every place are drawn.
            bad = board.evaluate("""async () => { const { life } = await import('/games/leeward/assets/life.js'), { pictures } = await import('/games/leeward/assets/paint.js'), { atlas } = await pictures(), box = document.createElement('div'), bad = [];
              box.style.cssText = 'position:absolute;width:300px;height:200px'; document.body.append(box); const l = life(box, box, { atlas, camera: () => ({ x: 0, y: 0, size: 60, angle: 0 }), onFail: (e) => bad.push(e) }), map = [];
              for (let x = -9; x <= 9; x += 3) for (let y = -9; y <= 9; y += 3) map.push({ x, y, id: 'orchard', turn: 0 });
              l.setMap(map); for (const t of map) l.tile(`${t.x},${t.y}`, { plants: [], boats: [], fish: [[t.x, t.y, 'fish1', 0.15, 1]], light: [t.x, t.y] }, new Uint8Array(4096), true);
              for (let i = 0; i < 5; i++) l.draw(); const { FLOCKS, SWIMMERS, stays, swim, fly } = await import('/games/leeward/assets/guests.js'), { ATLAS } = await import('/games/leeward/assets/atlas.js');
              // Every guest and every flock, at every moment: known pictures and proper numbers only.
              const put = (list, name, ...n) => { const k = n.pop(); if (!ATLAS[name] || [...n, k?.alpha ?? 1, k?.wide ?? 1].some((v) => !Number.isFinite(v)) || (k?.alpha ?? 1) < 0) bad.push(`${name} ${n} ${JSON.stringify(k)}`); };
              for (const w of [...SWIMMERS, 'sub', 'kraken']) for (let s = 0; s < stays(w); s += 0.09) swim(put, [], [], w, s, [0, 0, 1], s + 50);
              for (const kind of FLOCKS) for (let t = 0; t < 9; t += 0.2) fly(put, [], { kind, n: kind.n[1], x: 0, y: 0, h: 1 }, t, t); if (!bad.length) l.destroy(); box.remove(); return bad; }""")
            assert not bad, f"the living sea broke: {bad}"
            board.evaluate("sea.slow()")
            wait(lambda: board.locator(".cq-sea").count() == 0 and board.evaluate("(() => { const c = document.querySelector('.cq-tile canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return false; return true; })()"), 40, "the painter to take over")
            br.close()
    finally:
        proc.terminate()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward's living sea")


if __name__ == "__main__":
    main()
