// Nebula Express's AI players (E-122): the options the manifest offers are the agent's, they read only their seat's
// view (the same order whatever the others hold), answer nothing once locked in, and a short simulation over the maps
// (with time-outs and changed orders) finds no problem: every order legal, every game ended and replayed exactly.
// The levels' order is checked where it is clearest (half the table at each level).
import { beforeAll, describe, expect, it } from "vitest";
import { CHARACTER_NAMES, decide, LEVEL_NAMES } from "../games/nebula-express/ai/agent.ts";
import { seatView, type State } from "../games/nebula-express/engine/game.ts";
import { allOrders, orderFor, simulate } from "../scripts/nebula-sim.ts";
import { loadGame, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("nebula-express");
});

describe("Nebula Express AI players", () => {
  it("offer the manifest's characters and levels", () => {
    const opts = Object.fromEntries(game.manifest.ai.options.map((o) => [o.key, o.values]));
    expect(opts.character).toEqual(CHARACTER_NAMES);
    expect(opts.level).toEqual(LEVEL_NAMES);
  });

  it("never peek: the same order whatever the others hold and however the deck lies", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { rt, clock } = start(game, 4, {}, seed);
      rt.skipTimer("start");
      clock.advance(); // the board's light show (E-133)
      const s = rt.state as State;
      expect(s.phase).toBe("orders");
      for (const level of LEVEL_NAMES)
        for (const character of CHARACTER_NAMES) {
          const a = decide(seatView(s, 0), 0, () => 0.42, { level, character });
          const t = structuredClone(s);
          // Deal the others new hands and shuffle the deck: the view of seat 0 must not change, nor its order.
          const pool = [...t.deck, ...t.companies[1].hand, ...t.companies[2].hand, ...t.companies[3].hand].reverse();
          for (const seat of [1, 2, 3]) t.companies[seat].hand = pool.splice(0, 3);
          t.deck = pool;
          t.selection[1] = { kind: "refit", module: "lounge" };
          expect(JSON.stringify(seatView(t, 0))).toBe(JSON.stringify(seatView(s, 0)));
          expect(decide(seatView(t, 0), 0, () => 0.42, { level, character })).toEqual(a);
        }
    }
  });

  it("answer nothing while the table chooses who goes first or the board draws it, once locked in, or between rounds", () => {
    const { rt, clock } = start(game, 2);
    expect((rt.state as State).phase).toBe("starter");
    expect(rt.aiIntent(0, () => 0.5)).toBeNull();
    rt.skipTimer("start");
    expect((rt.state as State).phase).toBe("drawing");
    expect(rt.aiIntent(0, () => 0.5)).toBeNull();
    clock.advance();
    const m = rt.aiIntent(0, () => 0.5)!;
    expect(rt.submit(0, m, "ai").ok).toBe(true);
    expect(rt.aiIntent(0, () => 0.5)).toBeNull();
  });

  it("balanced seating plays every order of the line-up equally often", () => {
    const pool = ["a", "b", "c", "d"];
    const seen = new Map<string, number>();
    for (let seed = 1; seed <= 48; seed++) {
      const k = orderFor(pool, 4, seed).join("");
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    expect(seen.size).toBe(24);
    expect([...seen.values()].every((n) => n === 2)).toBe(true);
    expect(allOrders(["a", "b", "c", "d", "a", "b", "c", "d"], 8)).toHaveLength(2520);
  });

  it("a short simulation over the maps and counts finds no problem (with time-outs and changed orders)", () => {
    const runs: [number, string][] = [[2, "pocket"], [3, "pocket"], [4, "ring"], [6, "ring"], [8, "spiral"]];
    for (const [players, map] of runs) {
      const r = simulate(game, { players, games: 8, map, ai: ["easy:tycoon", "normal:guide", "hard:baron", "normal:explorer", "easy:shuttle"], timeouts: 0.1, change: 0.15, seed: 100 + players });
      expect(r.problems, `${players} on ${map}`).toEqual([]);
      expect(r.games).toHaveLength(8);
    }
  }, 120_000);

  it("a level is worth more than the one below it (two players, half the table each)", () => {
    for (const [low, high] of [["easy", "normal"], ["normal", "hard"]]) {
      const r = simulate(game, { players: 2, games: 100, map: "pocket", ai: [`${low}:tycoon`, `${high}:tycoon`], orders: true, seed: 1 });
      expect(r.problems).toEqual([]);
      const won = r.games.reduce((a, g) => a + g.agents.reduce((t, ag, seat) => t + (ag.startsWith(high) ? g.share[seat] : 0), 0), 0) / r.games.length;
      expect(won, `${high} against ${low}`).toBeGreaterThan(0.55);
    }
  }, 180_000);
});
