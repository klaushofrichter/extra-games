// Mahjong solitaire (E-163, E-165, E-166): the layouts, deals built backwards that can always be cleared (every deal
// number's way through replays to an empty board), Hint that never points at a pair that can't be taken, Undo and
// Reset that restore the exact earlier position, a new deal by number, and whole games on games-service's runtime.
// MAHJONG_SOLVE_SEEDS=100000 runs the long solvability check (2,000 deal numbers a layout by default).
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import {
  freePairs, generate, geometry, isFree, LAYOUT_IDS, LAYOUTS, newDeal, onDeal, onHint, onRemove, onReset, onUndo, publicSolo, replays, type SoloState,
} from "../games/mahjong/engine/solo.ts";
import { kindOf, matchClass } from "../games/mahjong/engine/tiles.ts";
import { loadGame, replaysExactly, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

const SEEDS = Number(process.env.MAHJONG_SOLVE_SEEDS ?? 2000);
const ok = (r: ReturnType<typeof onRemove>) => {
  if ("reject" in r) throw new Error(r.reject);
  return r.state;
};

describe("the layouts", () => {
  for (const id of LAYOUT_IDS)
    it(`${LAYOUTS[id]!.name}: an even number of tiles, none overlapping, every upper tile resting on others`, () => {
      const pos = LAYOUTS[id]!.pos;
      expect(pos.length % 2).toBe(0);
      expect(pos.length).toBeLessThanOrEqual(144);
      const g = geometry(id); // (throws on overlapping tiles)
      pos.forEach((p, i) => p[2] > 0 && expect(g.below[i]!.length, `tile ${i}`).toBeGreaterThan(0));
      expect(new Set(pos.map((p) => p.join())).size).toBe(pos.length);
    });

  it("the Turtle has all 144 tiles; the Little pagoda is a short game", () => {
    expect(LAYOUTS.turtle!.pos).toHaveLength(144);
    expect(LAYOUTS.pagoda!.pos.length).toBeLessThanOrEqual(80);
  });
});

describe(`every deal can be cleared (${SEEDS} deal numbers a layout)`, () => {
  for (const id of LAYOUT_IDS)
    it(`${LAYOUTS[id]!.name}: each deal's way through replays to an empty board`, () => {
      let most = 0;
      for (let n = 1; n <= SEEDS; n++) {
        const d = generate(id, n);
        most = Math.max(most, d.attempts);
        expect(new Set(d.tiles).size, `#${n}`).toBe(d.tiles.length);
        expect(replays(id, d.tiles, d.solution), `${id} #${n}`).toBe(true);
      }
      // The backward build seldom starts again (the scratch proof: the turtle 6.5 tries on average, at most 57).
      expect(most).toBeLessThan(200);
    }, 120000);

  it("the same number deals the same tiles; another number others", () => {
    expect(generate("turtle", 48213)).toEqual(generate("turtle", 48213));
    expect(generate("turtle", 48213).tiles).not.toEqual(generate("turtle", 48214).tiles);
    expect(generate("pyramid", 5).tiles).not.toEqual(generate("turtle", 5).tiles.slice(0, 138));
  });

  it("flowers match flowers and seasons seasons", () => {
    expect(matchClass(34)).toBe(matchClass(37));
    expect(matchClass(38)).toBe(matchClass(41));
    expect(matchClass(34)).not.toBe(matchClass(38));
  });
});

describe("hint, undo and reset", () => {
  /** Random free pairs taken, a hint asked after every move: it is always a pair that can be taken now. */
  it("hint never points at a pair that can't be taken, and following it clears the board", () => {
    let followed = 0, lost = 0;
    for (const layout of LAYOUT_IDS)
      for (let n = 1; n <= 8; n++) {
        let s = newDeal({ seat: 0, name: "Ann" }, layout, n);
        const r = createRng(n * 13 + layout.length);
        for (let k = 0; k < 20 && !s.over; k++) {
          const pairs = freePairs(s.layout, s.tiles, s.on);
          if (!pairs.length) break;
          const [a, b] = pairs[Math.floor(r() * pairs.length)]!;
          s = ok(onRemove(s, { a, b }, k));
          const h = onHint(s, {});
          if ("reject" in h) throw new Error(h.reject);
          const hs = h.state;
          // E-186: the view says at once, before any hint, whether the way is lost and how far back it is.
          expect(publicSolo(s).offWay).toBe(hs.hint ? null : hs.noWay);
          if (hs.hint) {
            const g = geometry(layout);
            expect(isFree(g, hs.on, hs.hint[0]) && isFree(g, hs.on, hs.hint[1])).toBe(true);
            expect(matchClass(kindOf(hs.tiles[hs.hint[0]]!))).toBe(matchClass(kindOf(hs.tiles[hs.hint[1]]!)));
          } else {
            // No way known: undoing as many moves as it says brings back a position with a way through.
            lost++;
            expect(hs.noWay).toBeGreaterThan(0);
            const u = onUndo(hs, { steps: hs.noWay });
            if ("reject" in u) throw new Error(u.reject);
            const again = onHint(u.state, {});
            expect("state" in again && again.state.hint).toBeTruthy();
            s = u.state;
          }
        }
        // From here, Hint all the way.
        for (let k = 0; k < 80 && !s.over; k++) {
          const h = onHint(s, {});
          if ("reject" in h) throw new Error(h.reject);
          if (!h.state.hint) break;
          s = ok(onRemove(h.state, { a: h.state.hint[0], b: h.state.hint[1] }, 100 + k));
        }
        if (s.over === "won") followed++;
      }
    expect(followed + lost).toBeGreaterThan(0);
    expect(followed).toBeGreaterThanOrEqual(LAYOUT_IDS.length * 8 - lost);
  }, 60000);

  it("undo restores the exact earlier position, any number of times; reset the deal's start", () => {
    let s = newDeal({ seat: 0, name: "Ann" }, "turtle", 77);
    const start = structuredClone(s);
    const seen: SoloState[] = [];
    for (let k = 0; k < 10; k++) {
      seen.push(structuredClone(s));
      const [a, b] = freePairs(s.layout, s.tiles, s.on)[0]!;
      s = ok(onRemove(s, { a, b }, k));
    }
    for (let k = 9; k >= 5; k--) {
      s = ok(onUndo(s, {}));
      expect(s.on).toEqual(seen[k]!.on);
      expect(s.history).toEqual(seen[k]!.history);
    }
    s = ok(onUndo(s, { steps: 3 }));
    expect(s.on).toEqual(seen[2]!.on);
    expect(s.undos).toBe(8);
    s = ok(onReset(s, {}));
    expect(s.on).toEqual(start.on);
    expect(s.plan).toEqual(start.solution);
    expect(s.history).toEqual([]);
    expect("reject" in onUndo(s, {})).toBe(true);
    expect("reject" in onReset(s, {})).toBe(true);
  });

  it("an undo's event names the pairs put back, the last taken first, for the board to play back (E-197)", () => {
    let s = newDeal({ seat: 0, name: "Ann" }, "turtle", 77);
    const taken: [number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const [a, b] = freePairs(s.layout, s.tiles, s.on)[0]!;
      taken.push([a, b]);
      s = ok(onRemove(s, { a, b }, k));
    }
    const three = onUndo(s, { steps: 3 });
    if ("reject" in three) throw new Error(three.reject);
    expect(three.events).toEqual([{ name: "undo", data: { steps: 3, pairs: [taken[3], taken[2], taken[1]] } }]);
    const one = onUndo(three.state, {});
    if ("reject" in one) throw new Error(one.reject);
    expect(one.events[0]!.data).toEqual({ steps: 1, pairs: [taken[0]] });
    // Every pair named is back on the board.
    for (const [a, b] of [taken[3]!, taken[2]!, taken[1]!]) expect(three.state.on[a] && three.state.on[b]).toBe(true);
  });

  it("refuses a blocked tile, tiles that don't match, a gone tile and a stale move", () => {
    const s = newDeal({ seat: 0, name: "Ann" }, "turtle", 3);
    const g = geometry("turtle");
    const blocked = s.on.findIndex((_, i) => !isFree(g, s.on, i));
    const free = s.on.map((_, i) => i).filter((i) => isFree(g, s.on, i));
    const other = s.tiles.findIndex((t, i) => i !== blocked && matchClass(kindOf(t)) === matchClass(kindOf(s.tiles[blocked]!)));
    expect(onRemove(s, { a: blocked, b: other }, 0)).toMatchObject({ reject: expect.stringMatching(/not free/) });
    const [a, b] = freePairs(s.layout, s.tiles, s.on)[0]!;
    const unlike = free.find((i) => matchClass(kindOf(s.tiles[i]!)) !== matchClass(kindOf(s.tiles[a]!)))!;
    expect(onRemove(s, { a, b: unlike }, 0)).toMatchObject({ reject: expect.stringMatching(/don't match/) });
    const after = ok(onRemove(s, { a, b }, 0));
    expect(onRemove(after, { a, b }, 0)).toMatchObject({ reject: expect.stringMatching(/gone/) });
    expect(onRemove(after, { a: 0, b: 1, v: s.v }, 0)).toMatchObject({ reject: expect.stringMatching(/moved on/) });
    expect(onRemove(after, { a: 5, b: 5 }, 0)).toMatchObject({ reject: expect.stringMatching(/two tiles/) });
  });

  it("a new deal by number, also with another layout", () => {
    const s = newDeal({ seat: 0, name: "Ann" }, "turtle", 3);
    const r = onDeal(s, { n: 48213, layout: "pagoda" });
    if ("reject" in r) throw new Error(r.reject);
    expect(r.state.deal).toBe(48213);
    expect(r.state.layout).toBe("pagoda");
    expect(r.state.tiles).toEqual(generate("pagoda", 48213).tiles);
    expect(onDeal(s, { n: 0 })).toMatchObject({ reject: expect.any(String) });
    expect(onDeal(s, { n: 5, layout: "castle" })).toMatchObject({ reject: expect.any(String) });
  });

  it("the view shows the layout, the tiles still there and the free ones, not the way through", () => {
    const v = publicSolo(newDeal({ seat: 0, name: "Ann" }, "turtle", 9));
    expect(v.pos).toHaveLength(144);
    expect(v.left).toBe(144);
    expect(v.free.length).toBeGreaterThan(0);
    expect(JSON.stringify(v)).not.toMatch(/solution|plan/);
  });
});

describe("solo on the runtime", () => {
  it("plays deal #N of the layout chosen, refuses others' moves, and replays exactly when cleared", () => {
    const { rt } = start(game, 1, { seed: 4321, layout: "pagoda" });
    const s0 = rt.state as SoloState;
    expect(s0.mode).toBe("solo");
    expect(s0.deal).toBe(4321);
    expect(s0.layout).toBe("pagoda");
    const before = JSON.stringify(rt.state);
    expect(rt.submit(0, { name: "remove", payload: { a: 0, b: 0 } }, "human").ok).toBe(false);
    expect(rt.submit(0, { name: "draw" }, "human").ok).toBe(false);
    expect(JSON.stringify(rt.state)).toBe(before);
    const rng = createRng(1);
    for (let k = 0; k < 500 && !rt.over; k++) {
      const m = rt.aiIntent(0, rng)!;
      expect(rt.submit(0, m, "board").ok).toBe(true);
    }
    expect(rt.over).toBe(true);
    const sum = rt.summary as any;
    expect(sum.text).toMatch(/cleared Little pagoda #4321/);
    expect(sum.awards.map((a: any) => a.id)).toContain("solved");
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("Give up ends the game with what was cleared", () => {
    const { rt } = start(game, 1, { seed: 12 });
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    expect((rt.summary as any).text).toMatch(/gave up Turtle #12 with 144 tiles left/);
    expect(replaysExactly(game, rt)).toBe(true);
  });
});
