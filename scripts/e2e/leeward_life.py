"""Browser check for the living sea on the board: with WebGL (drawn by the processor here), AI players lay some tiles.

  - the water, the wind and the animals are drawn, frame after frame, and the tiles' pictures come;
  - a visitor comes up when it is called; a tap on a large one says who it is;
  - the magnifier shows the tiles at their largest, and the whole map again;
  - when the computer is too slow the painter takes over: every tile then has its water painted, and the game goes on.

  python3 scripts/e2e/leeward_life.py out/
"""
import math, os, sys, time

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
            # The map's own hand on the living layers, to call a visitor and to be too slow: only then may it give way, however busy
            # this computer is.
            board.route("**/assets/life.js*", lambda r: r.fulfill(response=(x := r.fetch()), body=x.text().replace("function set(l) {", "function set(l) { if (level === l - 1 && !window.maySlow) { slow = watched = 0; return; }").replace("  const me = {\n    /** The map changed", "  window.sea = { call: (w) => !!me.call(w), guest: () => visit?.what ?? null, pair: () => !!wayOf('sub', waters(), Math.random), spot: () => visit?.spot, over: () => { visit.from = -99; }, tile: () => map.findIndex((t) => t.x === Math.round(visit.spot[0]) && t.y === Math.round(visit.spot[1])), heeded: () => { const was = flags, w = waters()[0], k = `${w?.x},${w?.y}`, less = () => waters().find((t) => t.x === w.x && t.y === w.y).less; if (!w) return null; flags = new Set(); const free = less(); me.setFlags([k]); const taken = less(); flags = was; return taken > free; }, water: () => map.filter((t) => waterOnly(TILES.get(t.id))).map((t) => [t.x, t.y]), away: () => { visit = null; }, frames: () => count, slow: () => { window.maySlow = true; let n = 0; const t = setInterval(() => { if (++n % 4 === 0) return void requestAnimationFrame(() => {}); const end = performance.now() + 450; while (performance.now() < end); }, 0); setTimeout(() => clearInterval(t), 20000); } };\n  const me = {\n    /** The map changed")))
            board.goto(BASE + "/board/")
            a("POST", "/developer", {"allowNoLocalPlayer": True})
            a("POST", "/layout", {"seats": 4})
            for _ in range(2):
                a("POST", "/ai", {})
            a("POST", "/game/select", {"gameId": "leeward", "settings": {"land": "full"}})
            a("POST", "/game/start")
            board.wait_for_selector(".cq-tile")
            wait(lambda: board.evaluate("window.sea?.frames() > 5"), 15, "the sea to move")
            wait(lambda: board.locator(".cq-tile canvas").count() >= 6, 25, "tiles to be painted")
            print("a visitor:", any(board.evaluate("sea.call('whale')") for _ in range(10)), "frames", board.evaluate("sea.frames()"))
            time.sleep(2)
            board.screenshot(path=f"{OUT}/life.png")
            # Those that come in turn at a swipe across the table, from the pile to the points. With a finger, wherever on
            # the panels it begins and ends, a name and the waiting tile, too.
            touch = board.context.new_cdp_session(board)
            def finger(*way):
                pts = [(way[0][0] + (way[1][0] - way[0][0]) * i / 8, way[0][1] + (way[1][1] - way[0][1]) * i / 8) for i in range(9)]
                for i, (x, y) in enumerate(pts):
                    touch.send("Input.dispatchTouchEvent", {"type": "touchStart" if i == 0 else "touchMove", "touchPoints": [{"x": x, "y": y}]})
                    board.wait_for_timeout(20)
                touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            at = lambda q, k=0.5: (lambda r: (r["x"] + r["width"] / 2, r["y"] + r["height"] * k))(board.locator(q).first.bounding_box())
            large = ("sub", "kraken", "nessie", "pirates", "lizard", "saucer", "zeppelin", "concorde", "dragon")
            wait(lambda: board.evaluate("sea.pair()"), 60, "two tiles of water side by side")
            assert board.evaluate("sea.heeded()"), "a place with a flag is not the later choice"
            for a_, b_, what, *last in ((at(".cq-hand", 0.95), at(".cq-houses", 0.93), "sub"), (at(".cq-count"), at(".cq-house"), "kraken"), (at(".cq-hand", 0.95), at(".cq-house"), "nessie"), (at(".cq-hand", 0.95), at(".cq-houses", 0.93), "pirates"), (at(".cq-hand", 0.95), at(".cq-houses", 0.93), "lizard"), (at(".cq-hand", 0.95), at(".cq-houses", 0.93), "saucer"), (at(".cq-hand", 0.95), at(".cq-houses", 0.93), "sub", True)):
                board.evaluate("sea.away()")
                finger(a_, b_)
                # (On a busy computer the finger's release is handled a few frames later.)
                wait(lambda: board.evaluate("sea.guest()") in large, 5, f"a large guest after the swipe {a_} {b_}")
                came = board.evaluate("sea.guest()")
                # Those in the air have waited at the front until the game is in full swing (E-328): then one of them comes first.
                if last and came == "zeppelin":
                    continue
                assert came == what, f"{came} instead of {what} after the swipe {a_} {b_}"
                # On tiles that are water only: the kraken in the middle of one, the others straight on to the next.
                (x, y, h), water = board.evaluate("sea.spot()"), board.evaluate("sea.water()")
                if what == "saucer":  # (from the whirlpool, whose middle is not quite its tile's)
                    assert any(math.hypot(x - u, y - v) < 0.4 for u, v in water), f"the place of the saucer: {x, y}"
                    continue
                assert [x, y] in water and (what == "kraken" or ([round(x + math.cos(h)), round(y + math.sin(h))] in water and abs(math.sin(2 * h)) < 1e-6)), f"the place of the {what}: {x, y, h}"
            # A tap on its tile says who it is; a second one, or a tap on the sign, and that is gone.
            def named(what, name):
                board.evaluate("sea.away()")
                assert board.evaluate("(w) => sea.call(w)", what), f"no place for the {what}"
                board.wait_for_timeout(1000)
                tried = []
                # (its own tile first: they are in the map's order. It doesn't wait for a slow computer.)
                for x, y in board.evaluate("(() => { const all = [...document.querySelectorAll('.cq-tile')], k = sea.tile(); return [...all.slice(k, k + 1), ...all].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); })()"):
                    tried.append((x, y))
                    board.mouse.click(x, y)
                    board.wait_for_timeout(40)
                    told = "(() => { const e = document.querySelector('.cq-sign:not(.cq-gone)'); if (!e) return null; const r = e.getBoundingClientRect(); return [e.innerText, r.x + r.width / 2, r.y + r.height / 2]; })()"
                    sign = board.evaluate(told)
                    if sign and name in sign[0]:
                        # It comes softly, within a second, and goes the same way.
                        clear = lambda: float(board.evaluate("(() => { const e = document.querySelector('.cq-soft'); return e ? getComputedStyle(e).opacity : 0; })()"))
                        early = clear()
                        wait(lambda: clear() == 1, 4, "the guest's sign to be there")
                        assert early < 0.9, f"the guest's sign came at once: {early}"
                        board.screenshot(path=f"{OUT}/guest-{what}.png")
                        board.mouse.click(*board.evaluate(told)[1:])
                        print(f"{name}: found at tap {len(tried)}")
                        wait(lambda: name not in (board.evaluate(told) or [""])[0], 3, "the guest's sign to go")
                        board.wait_for_timeout(150)
                        going = clear()
                        assert 0 < going <= 1, f"the guest's sign went at once: {going}"
                        wait(lambda: board.locator(".cq-soft").count() == 0, 4, "the guest's sign to be gone")
                        return
                raise AssertionError(f"no tile tells of {name}")
            # Those in the air wait until the game is in full swing: not while the current is laid.
            if board.locator(".cq-tile").count() < 13:
                assert not any(board.evaluate("(w) => sea.call(w)", w) for w in ("zeppelin", "concorde", "dragon")), "something flies while the current is laid"
            named("sub", "The Nautilus")
            named("saucer", "A flying saucer")
            board.evaluate("sea.away(); sea.call('sub')")
            # Called while one is here: the next comes as soon as that one has gone. The other way nothing comes.
            finger(at(".cq-hand", 0.95), at(".cq-houses", 0.93))
            assert board.evaluate("sea.guest()") == "sub"
            board.evaluate("sea.over()")
            wait(lambda: board.evaluate("sea.guest()") in ("kraken", "zeppelin", "concorde"), 5, "the next guest after the submarine")  # (in full swing one in the air)
            board.evaluate("sea.away()")
            finger(at(".cq-houses", 0.93), at(".cq-hand", 0.95))
            board.wait_for_timeout(200)
            assert board.evaluate("sea.guest()") not in large, "a guest after a swipe the other way"  # (a dolphin may come by)
            board.evaluate("sea.away()")
            assert board.locator(".cq-sea").count() == 1, "the sea is gone"
            # A tap on the tile in hand, at the upper left, says what it is; another one, and that is gone.
            for _ in range(8):  # (the AI players change it, and a turn ends the sign)
                board.locator(".cq-tilebox").click()
                if board.locator(".cq-sign:not(.cq-gone) .cq-often").count():
                    break
            sign = board.locator(".cq-sign:not(.cq-gone)")
            assert "of these" in sign.inner_text(), "no words about the tile in hand"
            board.screenshot(path=f"{OUT}/hand-sign.png")
            # A tap on a player's box at the edge lights up their flags as one in the list does; another tap ends it, and so do 10 s.
            lit = lambda: board.locator(".cq-house.shown").count()
            for way in ("again", "alone"):
                def tapped():
                    if not lit():
                        board.locator(".kit-plate").first.click()
                    return lit() == 1
                wait(tapped, 10, "a player's flags")  # (the next tile ends it, too)
                if way == "again":
                    # (The list is drawn anew with every move, so its rows don't hold still for a careful click.)
                    wait(lambda: tapped() and board.evaluate("(() => { const e = document.querySelector('.cq-house.shown'); e?.click(); return !!e; })()"), 10, "a tap on the lit player")
                wait(lambda: lit() == 0, 1 if way == "again" else 12, f"the flags to go ({way})")
            # (A long game: it must not end before this is all seen, since at the end the whole land shows.)
            assert a("GET", "/state")["phase"] == "active", "the game ended before the checks were through"
            # The magnifier: there once the map no longer fits at its largest; the tiles at their largest and the small map; and back.
            wide, large = lambda: board.evaluate("document.querySelector('.cq-tile').getBoundingClientRect().width"), 150 * 1280 / 1920
            glass = board.locator(".cq-spin [data-near]:not([hidden])").first
            wait(lambda: glass.count(), 60, "the magnifier")
            fits = wide()
            assert fits < large - 5 and board.locator(".cq-mini").is_hidden(), f"tiles of {fits} px with a magnifier"
            glass.click()
            wait(lambda: abs(wide() - large) < 2, 15, "the tiles at their largest")
            assert board.locator(".cq-mini").is_visible(), "no small map"
            board.wait_for_timeout(500)
            board.screenshot(path=f"{OUT}/near.png")
            glass.click()
            wait(lambda: wide() < large - 5 and board.locator(".cq-mini").is_hidden(), 15, "the whole map again")
            board.wait_for_timeout(500)
            board.screenshot(path=f"{OUT}/fits.png")
            # They fly over the flags and under the points that are told (E-326), and nothing of them stays behind.
            board.evaluate("sea.away()")
            inked = "(() => { const c = document.querySelector('.cq-sky > .cq-flyers'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; })()"
            wait(lambda: any(board.evaluate("sea.call('zeppelin')") for _ in range(10)), 60, "a way for the zeppelin")  # (not before the game is in full swing)
            wait(lambda: board.evaluate(inked), 20, "the zeppelin over the flags")
            assert board.evaluate("(() => { const after = (a, b) => document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & 4; return after('.cq-banners', '.cq-flyers') && after('.cq-flyers', '.cq-told'); })()"), "the zeppelin is not between the flags and the points"
            board.evaluate("sea.away()")
            wait(lambda: not board.evaluate(inked), 5, "the sky to be empty again")
            # Wherever the sea goes, up and left of the start, too, the fish of every place are drawn.
            bad = board.evaluate("""async () => { const { life } = await import('/games/leeward/assets/life.js'), { pictures } = await import('/games/leeward/assets/paint.js'), { atlas } = await pictures(), box = document.createElement('div'), bad = [];
              box.style.cssText = 'position:absolute;width:300px;height:200px'; document.body.append(box); const l = life(box, box, { sky: box, atlas, camera: () => ({ x: 0, y: 0, size: 60, angle: 0 }), onFail: (e) => bad.push(e) }), map = [];
              for (let x = -9; x <= 9; x += 3) for (let y = -9; y <= 9; y += 3) map.push({ x, y, id: 'orchard', turn: 0 });
              l.setMap(map); for (const t of map) l.tile(`${t.x},${t.y}`, { plants: [], boats: [], fish: [[t.x, t.y, 'fish1', 0.15, 1]], light: [t.x, t.y] }, new Uint8Array(4096), true);
              for (let i = 0; i < 5; i++) l.draw(); const { FLOCKS, SWIMMERS, stays, swim, fly } = await import('/games/leeward/assets/guests.js'), { ATLAS } = await import('/games/leeward/assets/atlas.js');
              // Every guest and every flock, at every moment: known pictures and proper numbers only.
              const put = (list, name, ...n) => { const k = n.pop(); if (!ATLAS[name] || [...n, k?.alpha ?? 1, k?.wide ?? 1].some((v) => !Number.isFinite(v)) || (k?.alpha ?? 1) < 0) bad.push(`${name} ${n} ${JSON.stringify(k)}`); };
              for (const w of [...SWIMMERS, 'sub', 'kraken', 'nessie', 'pirates', 'lizard', 'saucer']) for (let s = 0; s < stays(w); s += 0.09) swim(put, [], [], w, s, [0, 0, 1], s + 50);
              for (const kind of FLOCKS) for (let t = 0; t < 9; t += 0.2) fly(put, [], { kind, n: kind.n[1], x: 0, y: 0, h: 1 }, t, t); if (!bad.length) l.destroy(); box.remove(); return bad; }""")
            assert not bad, f"the living sea broke: {bad}"
            board.evaluate("sea.slow()")
            wait(lambda: board.locator(".cq-sea").count() == 0 and board.evaluate("(() => { const e = document.querySelector('.cq-tile.cq-flat'); if (!e) return false; const r = e.getBoundingClientRect(), all = [...document.querySelectorAll('.cq-tiles .cq-sheet')].find((s) => { const b = s.getBoundingClientRect(); return b.left <= r.left && b.right >= r.right && b.top <= r.top && b.bottom >= r.bottom; }), b = all.getBoundingClientRect(), k = all.width / b.width, w = Math.floor(r.width * k * 0.9); const d = all.getContext('2d').getImageData(Math.round((r.left + r.width * 0.05 - b.left) * k), Math.round((r.top + r.height * 0.05 - b.top) * k), w, w).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return false; return true; })()"), 40, "the painter to take over")
            br.close()
    finally:
        proc.terminate()
    if errors:
        print("BROWSER ERRORS:\n" + "\n".join(errors))
        sys.exit(1)
    print("ok: Leeward's living sea")


if __name__ == "__main__":
    main()
