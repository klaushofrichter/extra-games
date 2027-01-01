import { before, BEGINS_MS, lightMs, lightSteps } from "../games/leeward/assets/begin.js";
import { describe, expect, it } from "vitest";
import { choose, type Level } from "../games/leeward/ai/agent.ts";
import { restOf } from "../games/leeward/ai/count.ts";
import { expert } from "../games/leeward/ai/expert.ts";
import { LAND, RIVER } from "../games/leeward/engine/tiles.ts";
import { stayOut, tilesLeft } from "../games/leeward/assets/about.js";
import { fullNote, paidNote } from "../games/leeward/assets/told.js";
import { choices, lastCount, lay, settle, type Banner, type Land } from "../games/leeward/engine/land.ts";
import { regions, sight, type Placed } from "../games/leeward/engine/map.ts";
import { BANNERS, type State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, playOut, replaysExactly, seats, start as setOut } from "./harness.ts";

const game = await loadGame("leeward");
/** A game that has begun: chance has chosen who does. */
const start = (g: typeof game, n: number, settings: Record<string, unknown> = {}, seed = 1) => {
  const r = setOut(g, n, settings, seed);
  r.clock.advance();
  return r;
};
const tile = (x: number, y: number, id: string, turn = 0): Placed => ({ x, y, id, turn });
const banner = (seat: number, at: string, part: Banner["part"]): Banner => ({ seat, tile: at, part });

describe("what places pay", () => {
  it("a closed town: 2 a tile and 2 a market; the banner goes home", () => {
    const land: Land = { map: [tile(0, 0, "hamlet")], banners: [banner(0, "0,0", 0)] };
    const r = lay(land, "hamlet", { x: 0, y: -1, turn: 2 });
    expect(settle(r.land, r.all)).toMatchObject({ land: { map: r.land.map, banners: [] }, paid: [{ seat: 0, points: 4, source: "town", tile: "0,0", back: 1, why: "Island finished: 2 tiles, 2 points each", size: 2, flags: [{ seat: 0, tile: "0,0" }] }] });
    const m: Land = { map: [tile(0, 0, "corner-market"), tile(0, -1, "hamlet", 2)], banners: [banner(1, "0,0", 0)] };
    const q = lay(m, "hamlet", { x: 1, y: 0, turn: 3 });
    expect(settle(q.land, q.all).paid).toMatchObject([{ seat: 1, points: 8 }]);
  });
  it("a closed road: 1 a tile and 2 for each town it reaches", () => {
    const land: Land = { map: [tile(0, 0, "town-gate")], banners: [banner(0, "0,0", 1)] };
    const r = lay(land, "town-gate", { x: 0, y: 1, turn: 2 });
    expect(settle(r.land, r.all).paid).toMatchObject([{ points: 2 + 4, source: "road", why: "Bridge finished: 2 tiles, and 2 points for each of 2 islands on its way" }]);
  });
  it("a tower: 2 for each tile it sees; with nothing missing it pays at once", () => {
    const cross = [[1, 0], [2, 0], [-1, 0], [-2, 0], [0, 1], [0, 2], [0, -1]].map(([x, y]) => tile(x!, y!, "orchard"));
    const land: Land = { map: [tile(0, 0, "tower"), ...cross], banners: [banner(0, "0,0", "tower")] };
    expect(sight(land.map, 0, 0)).toBe(7);
    expect(lastCount(land)).toMatchObject([{ points: 14, source: "tower", why: "Lighthouse: it sees 7 tiles, 2 points each" }]);
    const r = lay(land, "orchard", { x: 0, y: -2, turn: 0 });
    expect(settle(r.land, r.all).paid).toMatchObject([{ points: 16, source: "tower" }]);
    expect(sight([tile(0, 0, "tower"), tile(2, 0, "orchard")], 0, 0)).toBe(0); // a gap hides what lies behind it
  });
  it("a meadow at the end: 2 for each tower and orchard in it, nothing for its size", () => {
    const map = [tile(0, 0, "hamlet"), tile(1, 0, "hamlet"), tile(2, 0, "hamlet")];
    expect(lastCount({ map, banners: [banner(0, "0,0", 1)] })).toMatchObject([{ points: 0, source: "meadow", why: "Fishing ground: no lighthouse and no shoal in it" }]);
    expect(lastCount({ map: [...map, tile(3, 0, "orchard"), tile(4, 0, "tower"), tile(5, 0, "tower")], banners: [banner(0, "0,0", 1)] })).toMatchObject([{ points: 6, why: "Fishing ground: 2 lighthouses and 1 shoal, 2 points each" }]);
    // A road parts the meadow: what lies beyond it doesn't count.
    expect(lastCount({ map: [tile(0, 0, "way"), tile(1, 0, "orchard"), tile(-1, 0, "orchard")], banners: [banner(0, "0,0", 1)] })).toMatchObject([{ points: 2 }]);
  });
});

describe("holdings that grow together", () => {
  const row = [tile(0, 0, "tower"), tile(2, 0, "tower")];
  it("go to the house with more banners; the other gets a point for each it takes back", () => {
    const land: Land = { map: [...row, tile(0, 1, "tower")], banners: [banner(0, "0,0", 0), banner(0, "0,1", 0), banner(1, "2,0", 0)] };
    const r = lay(land, "tower", { x: 1, y: 0, turn: 0 });
    expect(r.paid).toMatchObject([{ seat: 1, points: 1, source: "joined", tile: "1,0", back: 1, why: "Outnumbered: 1 flag sent home, 1 point each", size: 4 }]);
    expect(r.land.banners.map((b) => b.seat)).toEqual([0, 0]);
  });
  it("are shared by houses with equally many", () => {
    const r = lay({ map: row, banners: [banner(0, "0,0", 0), banner(1, "2,0", 0)] }, "tower", { x: 1, y: 0, turn: 0 });
    expect(r.paid).toEqual([]);
    expect(lastCount(r.land).map((p) => [p.seat, p.points])).toEqual([[0, 6], [1, 6]]);
    expect(choices(r.land, r.all)).toEqual([{ part: "tower", kind: "tower" }]); // the meadow is held, the new tower is free
  });
});

describe("fishing grounds that are one", () => {
  const offers = (map: Land["map"], id: string, x: number, y: number, turn: number) => { const r = lay({ map, banners: [] }, id, { x, y, turn }); return choices(r.land, r.all); };
  it("the current is water and parts nothing; a bridge across it does (E-309)", () => {
    for (const t of RIVER) expect(t.parts.filter((p) => p.kind === "meadow").length, t.id).toBe(t.id === "bridge" ? 2 : 1);
    expect(offers([tile(0, -1, "spring")], "river-towns", 0, 0, 0).map((c) => c.kind)).toEqual(["town", "town", "meadow"]);
    expect(offers([tile(0, -1, "spring")], "bridge", 0, 0, 0).map((c) => c.kind)).toEqual(["road", "meadow", "meadow"]);
  });
  it("water that meets again round a bridge's end is one place", () => {
    expect(offers([tile(0, -1, "tower-road")], "way", 0, 0, 0).map((c) => c.kind)).toEqual(["road", "meadow"]);
  });
});

const ai = (level: Level, random = () => 0.5) => (v: any, seat: number) => choose(v, seat, random, level);
describe("the game", () => {
  it("the current comes in two waves, each with a bridge and an island or two, in any order (E-316)", () => {
    const orders = new Set<string>(), all = RIVER.flatMap((t) => (t.id === "spring" || t.id === "lake" ? [] : Array<string>(t.count).fill(t.id))).sort();
    for (let seed = 1; seed <= 60; seed++) {
      const s = start(game, 3, {}, seed * 7919).rt.state as State, came = [s.tile!, ...s.river], n = (wave: string[], kind: string) => wave.filter((id) => RIVER.find((t) => t.id === id)!.parts.some((p) => p.kind === kind)).length;
      expect(came.pop()).toBe("lake");
      expect([...came].sort()).toEqual(all);
      for (const wave of [came.slice(0, 5), came.slice(5)]) {
        expect(n(wave, "road")).toBe(1);
        expect([1, 2]).toContain(n(wave, "town"));
      }
      orders.add(came.join());
    }
    expect(orders.size).toBeGreaterThan(55);
  });
  it("the current sets out to a side, never up or down", () => {
    const ways = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => (start(game, 2, {}, seed * 7919).rt.state as State).map[0]!.turn));
    expect([...ways].sort()).toEqual([1, 3]);
  });
  it("the open tile can be put on a place at once, and everyone can ask what lies where", () => {
    const { rt } = start(game, 2, { river: false }, 5);
    const s = () => rt.state as State, v = () => rt.boardView() as any, seat = () => s().houses[s().turn]!.seat;
    while (!v().otherPlaces.length) rt.submit(seat(), { name: "lay", payload: { ...v().places[0], turn: v().places[0].turns[0], moves: v().moves } }, "human");
    const other = s().other, p = v().otherPlaces.at(-1), spot = { x: p.x, y: p.y, turn: p.turns.at(-1) };
    expect(rt.submit(seat(), { name: "swap", payload: { x: 99, y: 0, turn: 0 } }, "human").ok).toBe(false);
    expect(s().other).toBe(other);
    expect(rt.submit(seat(), { name: "swap", payload: spot }, "human").ok).toBe(true);
    expect([s().tile, s().aim]).toEqual([other, spot]);
    const flags = v().known.reduce((n: number, k: any) => n + k.flags.reduce((m: number, f: any) => m + f.n, 0), 0);
    expect(flags).toBe(s().banners.length);
    expect(typeof v().ends).toBe("boolean");
  });
  it("begins with the spring, and the river reaches its lake", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { rt } = start(game, 2, { land: "short" }, seed);
      const st = () => rt.state as State;
      for (let g = 0; g < 60 && st().map.length < 14; g++) rt.submit((rt.state as any).houses[st().turn].seat, choose(rt.view(st().houses[st().turn]!.seat) as any, st().houses[st().turn]!.seat, () => (seed * 7919 + g * 31) % 97 / 97, "easy") as any, "ai");
      const river = regions(st().map).filter((r) => r.kind === "river");
      expect(river.length).toBe(1);
      expect(river[0]!.open).toBe(0);
    }
  });
  it("plays to the end at every table size, keeps count of banners, and replays exactly", () => {
    for (const n of [2, 3, 4, 5]) {
      const { rt, clock } = start(game, n, { land: "short", river: n % 2 === 0 }, 40 + n);
      const choice = ai(n % 2 ? "easy" : "clever");
      playOutChecked(rt, clock, choice);
      const s = rt.state as State;
      expect(s.houses.every((h) => h.left <= BANNERS && h.score === Object.values(h.by).reduce((a, b) => a + b, 0))).toBe(true);
      expect(s.map.length + s.aside + s.spare.length).toBe(n % 2 ? 36 : 48);
      expect(s.houses.reduce((a, h) => a + h.left, 0)).toBe(BANNERS * n);
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });
  it("the expert plays a whole game, the same way for the same chance (E-317)", () => {
    const quick = { width: 2, within: 3, draws: 1, rounds: 0.5, trust: 0.3 }, play = () => {
      const { rt } = start(game, 2, { land: "short" }, 77), random = createRng(5), st = () => rt.state as State;
      let swaps = 0;
      while (!rt.over) {
        const seat = st().houses[st().turn]!.seat, v = rt.view(seat) as any, before = JSON.stringify(v), m = expert(v, seat, random, "fisher", Infinity, quick)!;
        expect(JSON.stringify(v)).toBe(before);
        expect(rt.submit(seat, m as any, "ai").ok, JSON.stringify(m)).toBe(true);
        // The open tile is taken for a place, and goes there.
        if (m.name === "swap" && (rt.view(seat) as any).places.length > 1) { swaps++; expect(expert(rt.view(seat) as any, seat, random, "fisher", Infinity, quick)).toEqual({ name: "lay", payload: { ...m.payload!, moves: st().moves } }); }
      }
      return [swaps > 0, JSON.stringify(st().houses)];
    };
    const once = play();
    expect(once[0]).toBe(true);
    expect(play()).toEqual(once);
  });
  it("the expert stops thinking when its time is up", () => {
    const { rt } = start(game, 3, {}, 9), seat = (rt.state as State).houses[(rt.state as State).turn]!.seat, from = Date.now();
    expect(expert(rt.view(seat) as any, seat, createRng(1), "balanced", 0, { width: 5, within: 99, draws: 100000, rounds: 1, trust: 0.3 })).not.toBeNull();
    expect(Date.now() - from).toBeLessThan(5000);
  });
  it("refuses what is not allowed and changes nothing", () => {
    const { rt } = start(game, 2, {}, 3);
    const s = () => rt.state as State, me = s().houses[s().turn]!.seat, before = JSON.stringify(s());
    const no = (seat: number, name: string, payload?: unknown) => expect(rt.submit(seat, { name, payload } as any, "human").ok, name).toBe(false);
    no(1 - me, "pass"); no(me, "pass"); no(me, "plant", { part: 0 }); no(me, "lay", { x: 9, y: 9, turn: 0, moves: 0 }); no(me, "lay", { x: "a" }); no(me, "aim", { x: 50, y: 0, turn: 0 }); no(me, "dance");
    const p = (rt.view(me) as any).places[0];
    no(me, "lay", { x: p.x, y: p.y, turn: p.turns[0], moves: 5 });
    expect(JSON.stringify(s())).toBe(before);
  });
  it("never shows the order of the tiles to come, only how many", () => {
    const { rt } = start(game, 2, {}, 3);
    const v = JSON.stringify([rt.view(0), rt.boardView()]);
    expect(v).not.toContain('"pile":[');
    expect(v).not.toContain('"river":[');
    expect((rt.boardView() as any).pile).toBe(72 + 10 - 1); // the spring lies, one tile is drawn, one is kept back so that both lay equally many
  });
  it("lets the table choose who begins, or chance after a while; AI players alone begin at once", () => {
    const { rt } = setOut(game, 3, {}, 2);
    const s = () => rt.state as State;
    expect([s().phase, (rt.boardView() as any).turn, (rt.view(0) as any).myTurn]).toEqual(["start", -1, false]);
    expect(rt.submit(0, { name: "pass", payload: null }, "human").ok).toBe(false);
    expect(rt.submit(0, { name: "pick", payload: { seat: 7 } }, "human").ok).toBe(false);
    expect(rt.submit(0, { name: "pick", payload: { seat: 2 } }, "human").ok).toBe(true);
    rt.fireTimer("start");
    expect([s().phase, s().houses[s().turn]!.seat]).toEqual(["lay", 2]);
    expect((setOut(game, 3, {}, 2, { seats: seats(3, "ai") }).rt.state as State).phase).toBe("lay");
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => (start(game, 3, {}, seed).rt.state as State).turn)).size).toBe(3);
  });
  it("shows the table as it was until the light has stopped at the house that begins (E-327)", () => {
    for (const river of [true, false]) {
      const { rt } = setOut(game, 3, { river }, 2), was = [rt.boardView(), rt.view(1)];
      rt.fireTimer("start");
      expect((rt.boardView() as any).tile).not.toBe(null);
      expect([before(rt.boardView() as any), before(rt.view(1) as any)]).toEqual(was);
    }
    const houses = [{ seat: 4 }, { seat: 0 }, { seat: 2 }];
    for (const [k, h] of houses.entries()) {
      const steps = lightSteps(3, k, true);
      expect([steps.length >= 9, steps.length % 3]).toEqual([true, k]); // it stops at the house that begins
      expect(lightMs(houses, { seat: h.seat, chance: true })).toBe(steps.at(-1)! + BEGINS_MS);
    }
    expect(lightMs(houses, { seat: 0, chance: false })).toBe(BEGINS_MS); // chosen: no search, but it is told
  });
  it("takes a tile up again before the turn ends, and everything it did", () => {
    const { rt } = start(game, 2, { river: false }, 4);
    const s = () => rt.state as State, me = s().houses[s().turn]!.seat, v = rt.view(me) as any, p = v.places[0], was = structuredClone(s());
    rt.submit(me, { name: "lay", payload: { x: p.x, y: p.y, turn: p.turns[0], moves: v.moves } }, "human");
    expect(s().phase).toBe("plant");
    expect(rt.submit(1 - me, { name: "lift", payload: null }, "human").ok).toBe(false);
    expect(rt.submit(me, { name: "lift", payload: null }, "human").ok).toBe(true);
    expect([s().map, s().banners, s().houses, s().tile, s().log, s().phase]).toEqual([was.map, was.banners, was.houses, was.tile, was.log, "lay"]);
    expect(s().aim).toEqual({ x: p.x, y: p.y, turn: p.turns[0] });
    expect(rt.submit(me, { name: "lift", payload: null }, "human").ok).toBe(false);
  });
  it("keeps the name of a player who came by an exchange when a tile is taken up again", () => {
    const { rt } = start(game, 2, { river: false }, 4);
    const s = () => rt.state as State, me = s().houses[s().turn]!.seat, v = rt.view(me) as any, p = v.places[0];
    rt.seatChanged({ seat: me, playerId: "other", name: "Max", kind: "human", edge: "north" } as any); // (before a tile is laid, too)
    expect(s().houses.find((h) => h.seat === me)!.name).toBe("Max");
    rt.submit(me, { name: "lay", payload: { x: p.x, y: p.y, turn: p.turns[0], moves: v.moves } }, "human");
    expect(s().phase).toBe("plant");
    rt.seatChanged({ seat: 1 - me, playerId: "new", name: "Zoe (AI)", kind: "ai", edge: "south" } as any);
    expect(rt.submit(me, { name: "lift", payload: null }, "human").ok).toBe(true);
    expect(s().houses.find((h) => h.seat === 1 - me)!.name).toBe("Zoe (AI)");
  });
  it("lets the house to move take the open tile instead, and leaves its own for the next", () => {
    const { rt } = start(game, 2, { river: false }, 4), s = () => rt.state as State, me = s().houses[s().turn]!.seat, v = rt.view(me) as any;
    expect(v.other).toBeTruthy();
    expect(v.otherPlaces.length).toBeGreaterThan(0);
    expect(rt.submit(1 - me, { name: "swap", payload: null }, "human").ok).toBe(false);
    expect(rt.submit(me, { name: "swap", payload: null }, "human").ok).toBe(true);
    const w = rt.view(me) as any;
    expect([w.tile, w.other, w.places, w.pile]).toEqual([v.other, v.tile, v.otherPlaces, v.pile]);
    rt.submit(me, { name: "lay", payload: { x: w.places[0].x, y: w.places[0].y, turn: w.places[0].turns[0], moves: w.moves } }, "human");
    if (s().phase === "plant") rt.submit(me, { name: "pass", payload: null }, "human");
    expect(s().other).toBe(v.tile);
    expect((start(game, 2, { river: false, openTile: false }, 4).rt.boardView() as any).other).toBe(null);
  });
  it("lets every house lay equally many tiles when all of them fit", () => {
    for (const n of [2, 3, 4, 5]) { const s = start(game, n, {}, 6).rt.state as State; expect((s.river.length + s.pile.length + (s.tile ? 1 : 0) + (s.other ? 1 : 0)) % n).toBe(0); }
  });
  it("puts a tile with one place there already, ready to be laid", () => {
    let one = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const v = start(game, 2, {}, seed).rt.boardView() as any, n = v.places.reduce((a: number, p: any) => a + p.turns.length, 0);
      expect(v.aim).toEqual(v.places.length === 1 ? { x: v.places[0].x, y: v.places[0].y, turn: v.places[0].turns[0] } : null);
      if (n === 1) one++;
    }
    expect(one).toBeGreaterThan(0);
  });
  it("turns the map for everyone, whoever's turn it is, and nothing else", () => {
    const { rt } = start(game, 2, {}, 3), was = rt.state as State;
    for (const seat of [0, 1]) expect(rt.submit(seat, { name: "spin", payload: { quarter: seat + 1 } }, "human").ok).toBe(true);
    expect(rt.state).toEqual({ ...was, quarter: 2 });
    expect(rt.submit(0, { name: "spin", payload: { quarter: 0.5 } }, "human").ok).toBe(false);
  });
  it("brings every banner home at the end, also one that earned nothing", () => {
    for (const seed of [1, 2, 3]) {
      const { rt, clock } = start(game, 2, { land: "short" }, seed);
      playOutChecked(rt, clock, ai("easy"));
      expect((rt.state as State).houses.map((h) => h.left)).toEqual([BANNERS, BANNERS]);
      // The list of payments explains every point.
      const { log, houses } = rt.state as State;
      for (const h of houses) expect(log.filter((p) => p.seat === h.seat).reduce((a, p) => a + (p.points ?? 0), 0)).toBe(h.score);
      expect(log.every((p) => p.points === undefined || p.why.includes(": "))).toBe(true);
      // Every line knows its place and the flags that stood there; every flag that was planted is told.
      const s = rt.state as State, there = new Set(s.map.map((t) => `${t.x},${t.y}`));
      expect(log.every((p) => p.flags.length && p.tiles.includes(p.tile) && p.tiles.every((t) => there.has(t)))).toBe(true);
      expect(log.filter((p) => p.points === undefined).length).toBe(houses.reduce((a, h) => a + h.planted, 0));
      // The rounds go up one by one, and what comes after the last tile is marked as the last count.
      const rounds = log.map((p) => p.round), end = log.findIndex((p) => p.end), all = (s.map.length - 1) / houses.length;
      expect(rounds).toEqual([...rounds].sort((a, b) => a - b));
      expect([rounds[0]! >= 1, rounds.at(-1)]).toEqual([true, Math.ceil(all)]);
      expect(end).toBeGreaterThan(0);
      expect(log.slice(end).every((p) => p.end && p.points !== undefined) && log.slice(0, end).every((p) => !p.end)).toBe(true);
    }
  });
  it("tells which tiles are still to come, without the order: what nobody has seen is what the pile, and what stays out, hold (E-318)", () => {
    for (const settings of [{}, { land: "short", river: false }]) for (const seed of [1, 2, 3, 4]) {
      const { rt } = start(game, 5, settings, seed), random = createRng(seed);
      const pack = LAND.reduce((a, t) => a + t.count, 0), short = "land" in settings;
      while (!rt.over) {
        const s = rt.state as State, seat = s.houses[s.turn]!.seat, v = rt.view(seat) as any, left = new Map(tilesLeft(v).map((t: any) => [t.id, t.left] as const));
        const hidden = [...s.pile, ...s.river, ...s.spare, ...(s.other ? [s.other] : [])];
        for (const id of new Set(hidden)) expect(left.get(id)).toBeGreaterThanOrEqual(hidden.filter((x) => x === id).length);
        const all = [...left.values()].reduce((a, n) => a + n, 0);
        expect(all).toBe(hidden.length + (short ? pack - 36 : 0));
        expect(stayOut(v)).toBe(s.spare.length + (short ? pack - 36 : 0));
        rt.submit(seat, choose(v, seat, random, "easy") as never, "ai");
      }
    }
  });
  it("lays the tile for a player out of time, and goes on", () => {
    const { rt, clock } = start(game, 2, { turnSeconds: 30 }, 5);
    const first = (rt.state as State).turn;
    expect((rt.state as State).phase).toBe("lay");
    clock.advance();
    expect((rt.state as State).map.length).toBe(2);
    expect((rt.state as State).turn).toBe(1 - first);
  });
});

function playOutChecked(rt: any, clock: any, choice: (v: any, seat: number) => unknown) {
  playOut(rt, clock, (_v, _t) => { const seat = rt.state.houses[rt.state.turn].seat; const m = choice(rt.view(seat), seat); return m; }, 5000, () => false);
  void clock;
}

it("a lighthouse can be cashed in for what it sees with the tile just laid, as the button says", () => {
  let grew = 0, paid = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { rt } = start(game, 2, { river: false }, seed), st = () => rt.state as unknown as State;
    for (let guard = 0; guard < 400 && st().phase !== "over"; guard++) {
      const s = structuredClone(st()), seat = s.houses[s.turn]!.seat, v = rt.view(seat) as unknown as { homes: { tile: string; now: number }[]; choices: { part: number | "tower" }[]; phase: string };
      if (s.phase === "plant" && v.homes.length) {
        const at = v.homes[0]!, [x, y] = at.tile.split(",").map(Number), before = s.map.slice(0, -1), had = s.houses[s.turn]!.score;
        expect(at.now).toBe(2 * sight(s.map, x!, y!));
        if (sight(before, x!, y!) < sight(s.map, x!, y!)) {
          grew++;
          const mine = s.turn, n = s.log.length;
          rt.submit(seat, { name: "recall", payload: { tile: at.tile } }, "human");
          const line = st().log[n]!;
          expect([line.source, line.points]).toEqual(["tower", at.now]);
          expect(st().houses[mine]!.score).toBeGreaterThanOrEqual(had + at.now);
          paid++;
          continue;
        }
      }
      if (s.phase === "plant") { const c = v.choices.find((q) => q.part === "tower"); if (c) rt.submit(seat, { name: "plant", payload: { part: "tower" } }, "human"); else rt.submit(seat, { name: "pass" }, "human"); continue; }
      if (s.phase !== "lay") break;
      const p = (rt.view(seat) as unknown as { places: { x: number; y: number; turns: number[] }[] }).places, towers = s.banners.filter((b) => b.part === "tower").map((b) => b.tile.split(",").map(Number));
      const near = p.find((q) => towers.some(([a, b]) => Math.abs(q.x - a!) + Math.abs(q.y - b!) === 1)) ?? p[0]!;
      rt.submit(seat, { name: "lay", payload: { x: near.x, y: near.y, turn: near.turns[0], moves: s.moves } }, "human");
    }
  }
  expect(grew).toBeGreaterThan(5);
  expect(paid).toBe(grew);
});

it("tells of a lighthouse that sees all its tiles before it is cashed in by itself, and as it pays (E-329)", () => {
  const { rt } = start(game, 2, { river: false }, 1), s = rt.state as unknown as State, cross = [[1, 0], [2, 0], [-1, 0], [-2, 0], [0, 1], [0, 2], [0, -1]];
  const seat = s.houses[s.turn]!.seat;
  Object.assign(s, { map: [tile(0, 0, "tower"), ...cross.map(([x, y]) => tile(x!, y!, "orchard"))], banners: [banner(seat, "0,0", "tower")], tile: "tower", aim: null, moves: 0 });
  s.houses[s.turn]!.left--;
  const lays = rt.view(seat) as any;
  expect(fullNote(lays)).toBe("");
  expect(rt.submit(seat, { name: "lay", payload: { x: 0, y: -2, turn: 0, moves: 0 } }, "human").ok).toBe(true);
  const v = rt.view(seat) as any;
  expect([v.phase, v.homes]).toEqual(["plant", []]); // nothing to press for it
  expect(fullNote(v)).toContain("+16 points, cashed in automatically");
  rt.submit(seat, { name: "pass", payload: null }, "human");
  const done = rt.view(seat) as any, line = done.log.find((p: any) => p.source === "tower");
  expect([line.points, line.why]).toEqual([16, "Lighthouse complete, cashed in automatically: it sees all 8 tiles, 2 points each"]);
  expect([paidNote(done, line), paidNote(done, { ...line, source: "road" }), paidNote(done, { ...line, tile: "0,-2" })]).toEqual(["Lighthouse complete", "", ""]);
  expect(fullNote(done)).toBe("");
});

it("an AI player lays the best place it finds, also when the open tile is of the same kind (E-333)", () => {
  let same = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { rt } = start(game, 2, { river: false }, seed), random = createRng(seed);
    for (let k = 0; k < 60 && !rt.over; k++) {
      const s = rt.state as State, seat = s.houses[s.turn]!.seat, v = rt.view(seat) as any;
      if (v.phase === "lay") {
        // Two tiles of a kind are one choice: the same as without an open tile.
        const twin = { ...v, other: v.tile, otherPlaces: v.places }, alone = { ...v, other: null, otherPlaces: [] };
        for (const level of ["easy", "clever"] as const) expect(choose(twin, seat, () => 0.5, level)).toEqual(choose(alone, seat, () => 0.5, level));
        same++;
      }
      rt.submit(seat, choose(v, seat, random, "clever") as never, "ai");
    }
  }
  expect(same).toBeGreaterThan(100);
});

it("the expert does not wait for tiles that were put aside (E-333)", () => {
  const { rt } = start(game, 2, { river: false }, 3), s = rt.state as State, v = rt.view(s.houses[s.turn]!.seat) as any;
  const id = LAND.find((t) => t.id !== v.tile && t.id !== v.map[0].id)!.id, all = restOf(v), less = restOf({ ...v, gone: [id] });
  expect([less.tiles, less.count.get(id)]).toEqual([all.tiles - 1, all.count.get(id)! - 1]);
});
