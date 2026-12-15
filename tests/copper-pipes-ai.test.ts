// Copper Pipes' AI players (E-087) and the simulation tool (scripts/pipes-sim.ts): every AI move is legal and comes
// from the seat's view alone; a short simulation run across 2, 4 and 8 players and team mode has no refused move,
// deadlock or crash, replays exactly, and shows Hard clearly beating Easy and Easy beating random moves; every award
// comes out in simulated games.
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { agentFor, CHARACTER_NAMES, LEVEL_NAMES, unseen } from "../games/copper-pipes/ai/agent.ts";
import type { State } from "../games/copper-pipes/rules.ts";
import { configs, gamesFor, rowsOf } from "../scripts/pipes-characters.ts";
import { allOrders, orderFor, parseAgent, placesOf, playGame, report, simulate, summarise, type SimOptions } from "../scripts/pipes-sim.ts";
import { loadGame, start as startGame, type Game } from "./harness.ts";
/** A game begun as the table begins it (E-098): the board picks the first player in playing order and presses Start. */
function start(...a: Parameters<typeof startGame>) {
  const r = startGame(...a);
  const s = r.state();
  if (s.phase === "starter") {
    r.rt.skipTimer(`pick${s.order[0]}`);
    r.rt.skipTimer("start");
  }
  return r;
}

let game: Game;
beforeAll(async () => {
  game = await loadGame("copper-pipes");
});

const rate = (rows: ReturnType<typeof summarise>, agent: string) => rows.find((r) => r.agent === agent)!.rate;

describe("the AI players", () => {
  it("answer null when it is not their turn, and a legal placement when it is, at every level and character", () => {
    const { rt, state } = start(game, 4, { turnSeconds: 0 }, 3);
    const s: State = state();
    for (const level of LEVEL_NAMES)
      for (const character of CHARACTER_NAMES) {
        const a = agentFor(character, level);
        for (const x of s.order.filter((y) => y !== s.turn)) expect(a.choose(rt.view(x) as any, { random: createRng(1) })).toBeNull();
        const m: any = a.choose(rt.view(s.turn) as any, { random: createRng(1) });
        expect(m.name).toBe("place");
        expect(s.players[s.turn].hand).toContain(m.payload.id);
        expect(m.payload.move).toBe(s.moveNo);
      }
  });

  it("read only the seat's view: the same move whatever the others hold", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { state } = start(game, 4, { turnSeconds: 0 }, seed);
      const s: State = state();
      const swapped = structuredClone(s);
      let k = 0;
      for (const x of s.order) if (x !== s.turn) swapped.players[x].hand = swapped.players[x].hand.map(() => s.pile[k++]);
      for (const level of LEVEL_NAMES) {
        const o = { level, character: "saboteur" };
        expect(game.def.ai!(game.def.view(swapped, s.turn), s.turn, { random: createRng(seed) } as any, o)).toEqual(game.def.ai!(game.def.view(s, s.turn), s.turn, { random: createRng(seed) } as any, o));
      }
    }
  });

  it("count unseen fittings from the board and their own hand only", () => {
    const { rt, state } = start(game, 2, { turnSeconds: 0 }, 1);
    const s: State = state();
    const v: any = rt.view(s.turn);
    const u = unseen(v);
    expect(u.reduce((a, b) => a + b, 0)).toBe(60 - 3);
  });

  it("take every option name the manifest offers, and fall back to Cautious and Normal", () => {
    const o = game.manifest.ai.options;
    expect(o.find((x) => x.key === "character")!.values).toEqual(CHARACTER_NAMES);
    expect(o.find((x) => x.key === "level")!.values).toEqual(LEVEL_NAMES);
    expect(agentFor("nonsense", "???").id).toBe("normal:cautious");
    expect(parseAgent("hard:saboteur").label).toBe("hard:saboteur");
    expect(parseAgent("boiler").label).toBe("normal:boiler");
    expect(() => parseAgent("wizard")).toThrow(/unknown AI/);
  });

  it("think quickly: a Hard move at eight players takes well under the table's pause", () => {
    const { rt, state } = start(game, 8, { turnSeconds: 0 }, 5);
    const a = agentFor("saboteur", "hard");
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) a.choose(rt.view(state().turn) as any, { random: createRng(i) });
    expect((performance.now() - t0) / 20).toBeLessThan(100);
  });
});

describe("the simulation tool", () => {
  it("a short run across 2, 4 and 8 players and team mode: no problem, and Hard clearly beats Easy", () => {
    const runs: [SimOptions, number][] = [
      [{ players: 2, games: 60, ai: ["hard:cautious", "easy:cautious"], seed: 1 }, 0.6],
      [{ players: 4, games: 50, ai: ["hard:longpipe", "easy:longpipe"], seed: 101 }, 0.3],
      [{ players: 8, games: 30, ai: ["hard:saboteur", "easy:saboteur"], seed: 201 }, 0.15],
      [{ players: 4, games: 40, teams: true, ai: ["hard:boiler", "easy:boiler"], seed: 301 }, 0.6],
      [{ players: 4, games: 20, mode: "survival", ai: ["hard:cautious", "easy:cautious"], seed: 401 }, 0.3],
    ];
    for (const [o, hardAtLeast] of runs) {
      const r = simulate(game, o);
      expect(r.problems, report(o, r, 0)).toEqual([]);
      expect(r.games).toHaveLength(o.games);
      const rows = summarise(r);
      const hard = rate(rows, o.ai![0]),
        easy = rate(rows, o.ai![1]);
      expect(hard, report(o, r, 0)).toBeGreaterThanOrEqual(hardAtLeast);
      expect(hard - easy, report(o, r, 0)).toBeGreaterThan(0.1);
    }
  });

  it("Easy beats a player who places at random", () => {
    // Random moves through a stand-in for the seat's AI: any fitting, any position.
    let easyWins = 0;
    const games = 60;
    for (let seed = 1; seed <= games; seed++) {
      const { rt, state } = start(game, 2, { turnSeconds: 0 }, seed);
      const rng = createRng(seed);
      const easy = agentFor("cautious", "easy");
      const randomSeat = state().order[seed % 2];
      for (let g = 0; !rt.over && g < 200; g++) {
        const s: State = state();
        const v: any = rt.view(s.turn);
        const m = s.turn === randomSeat ? { name: "place", payload: { id: v.hand[Math.floor(rng() * v.hand.length)], rot: Math.floor(rng() * 6) } } : easy.choose(v, { random: rng });
        expect(rt.submit(s.turn, m!, "ai").ok).toBe(true);
      }
      const s: State = state();
      if (s.winners.includes(state().order[(seed + 1) % 2]) && !s.winners.includes(randomSeat)) easyWins++;
    }
    expect(easyWins / games).toBeGreaterThan(0.7);
  });

  it("plays the same game again from its seed", () => {
    const o: SimOptions = { players: 4, games: 1, ai: ["hard:saboteur", "easy:boiler", "normal:longpipe"], seed: 42 };
    const a = playGame(game, o, 42, 0);
    const b = playGame(game, o, 42, 0);
    expect(a.facts).toEqual(b.facts);
    expect(JSON.stringify(a.rt.state)).toBe(JSON.stringify(b.rt.state));
  });

  it("every award comes out in simulated games, never for nobody or for everybody", () => {
    const seen = new Map<string, number>();
    const team = new Set(["team-spirit", "grand-network"]);
    const opts: SimOptions[] = [
      { players: 4, games: 30, ai: ["hard:saboteur", "normal:longpipe", "easy:boiler", "hard:cautious"], seed: 7 },
      { players: 8, games: 15, ai: ["easy:saboteur", "normal:boiler"], seed: 70 },
      { players: 4, games: 20, teams: true, ai: ["normal:cautious", "hard:saboteur"], seed: 700 },
    ];
    for (const o of opts)
      for (let k = 0; k < o.games; k++) {
        const { rt } = playGame(game, o, o.seed! + k, k);
        const s = rt.state as State;
        for (const a of (game.def.isOver(s) as any).awards) {
          seen.set(a.id, (seen.get(a.id) ?? 0) + 1);
          expect(a.seats.length).toBeGreaterThan(0);
          expect(a.seats.length).toBeLessThan(s.order.length);
          if (team.has(a.id)) expect(s.teams).toBe(true);
        }
      }
    const all = ["master-plumber", "short-circuit", "boiler-hero", "pressure-valve", "steam-vent", "burst-pipe", "saboteur", "bridge-builder", "long-haul", "survivor", "lucky-escape", "close-shave", "rivet-counter", "full-steam", "hitchhiker", "near-miss", "team-spirit", "grand-network"];
    expect([...seen.keys()].sort()).toEqual([...all].sort());
  });

  it("seats a pool in all its distinct orders, one per seed (E-118)", () => {
    const four = allOrders(["a", "b", "c", "d"], 4);
    expect(four).toHaveLength(24);
    expect(new Set(four.map((x) => x.join())).size).toBe(24);
    const eight = allOrders(["a", "b", "c", "d"], 8);
    expect(eight).toHaveLength(2520);
    for (const o of eight) for (const k of "abcd") expect(o.filter((x) => x === k)).toHaveLength(2);
    // Every character equally often in every seat, and every ordered pair equally often side by side.
    const seat = new Map<string, number>(),
      next = new Map<string, number>();
    for (const o of eight)
      o.forEach((x, i) => {
        seat.set(`${i}${x}`, (seat.get(`${i}${x}`) ?? 0) + 1);
        if (x !== o[(i + 1) % 8]) next.set(`${x}${o[(i + 1) % 8]}`, (next.get(`${x}${o[(i + 1) % 8]}`) ?? 0) + 1);
      });
    expect(new Set(seat.values())).toEqual(new Set([630]));
    expect(next.size).toBe(12);
    expect(new Set(next.values()).size).toBe(1);
    expect(allOrders(["a", "b", "c", "d"], 2)).toHaveLength(12);
    expect(allOrders(["e", "n", "h", "n"], 4)).toHaveLength(12);
    // Any P seeds in a row play every order once.
    const seen = new Set(Array.from({ length: 24 }, (_, k) => orderFor(["a", "b", "c", "d"], 4, 101 + k).join()));
    expect(seen.size).toBe(24);
  });

  it("gives finishing places, ties sharing theirs, and seats the order the seed chose", () => {
    expect(placesOf([10, 30, 20, 30])).toEqual([4, 1.5, 3, 1.5]);
    const o: SimOptions = { players: 4, games: 8, ai: ["hard:cautious", "hard:longpipe", "easy:boiler", "easy:saboteur"], orders: true, seed: 5 };
    const r = simulate(game, o);
    expect(r.problems).toEqual([]);
    for (const g of r.games) {
      expect(g.place.reduce((a, b) => a + b, 0)).toBe(10);
      expect(new Set(g.agents).size).toBe(4);
      const winners = g.share.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
      for (const w of winners) expect(g.place[w]).toBe((1 + winners.length) / 2);
    }
    const surv = simulate(game, { ...o, mode: "survival", games: 4 });
    for (const g of surv.games) g.share.forEach((x, i) => x > 0 && expect(g.place[i]).toBeLessThanOrEqual(g.place.filter((p, j) => g.share[j] === 0).reduce((a, b) => Math.min(a, b), 9)));
    const rows = rowsOf({ study: "characters", table: "hard", players: 4, mode: "scoring", boiler: "on", pool: o.ai!, games: 8 }, r);
    expect(rows.reduce((a, x) => a + x.rate, 0)).toBeCloseTo(1, 9);
    for (const x of rows) expect(x.ofPar).toBeCloseTo(x.rate * 4, 9);
  });

  it("plans the comparison's tables: every order equally often, the levels study's mixes and pairs", () => {
    const c = configs({ study: "characters", games: "4=1000,8=3000", players: [4, 8], levels: ["easy", "hard"], variants: ["scoring:on", "survival:on"], character: "" });
    expect(c).toHaveLength(8);
    expect(c.find((x) => x.players === 4)!.games).toBe(1008);
    expect(c.find((x) => x.players === 8)!.games).toBe(5040);
    expect(gamesFor("700", 8)).toBe(700);
    const l = configs({ study: "levels", games: "100", players: [4, 8], levels: ["easy", "normal", "hard"], variants: ["scoring:on"], character: "longpipe" });
    expect(l.map((x) => `${x.players}${x.table}`)).toEqual(["4mix", "4easy-normal", "4easy-hard", "4normal-hard", "8mix", "8easy-normal", "8easy-hard", "8normal-hard"]);
    expect(l[0].pool).toEqual(["easy:longpipe", "normal:longpipe", "hard:longpipe", "normal:longpipe"]);
    expect(l[4].pool.filter((x) => x.startsWith("hard"))).toHaveLength(2);
    expect(l[2].pool).toEqual(["easy:longpipe", "easy:longpipe", "hard:longpipe", "hard:longpipe"]);
  });
});
