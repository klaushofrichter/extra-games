import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STYLES } from "../games/orbit-burn/ai/agent.ts";
import { cardsFor, choices, deck, endRound, gauge, move, MODS, occupied, options, pathOf, pointsFor, power, raceOrder, reach, reachable, reveal, startPush, startRace, swapCard, turnOrder, turnPicks, useNow, viewOf, type Race, type Rules } from "../games/orbit-burn/engine/race.ts";
import { buildTrack, mapOf, MAPS } from "../games/orbit-burn/engine/track.ts";
import { countOf } from "../games/orbit-burn/assets/maps.js";
import { SLABS } from "../games/orbit-burn/assets/tracks/slabs.js";
import { HELP } from "../scripts/orbit-burn-help.ts";
import { linksFile, look } from "../scripts/orbit-burn-links.ts";
import { rulesPicture } from "../scripts/orbit-burn-maps.ts";
import { trackData } from "../scripts/orbit-burn-track-data.ts";
import { race } from "../scripts/orbit-burn-sim.ts";
import { createRng as rng } from "../.games-service/packages/sdk/src/index.ts";

const tracks = MAPS.flatMap((m) => [m, mapOf(`${m.id}-ccw`)]).map((m) => buildTrack(m));
const rules = (laps = 3, more: Partial<Rules> = {}): Rules => ({ laps, cards: 24, thrusters: true, order: "leader", dock: "stop", swap: false, ...more });
const at = (t: (typeof tracks)[0], section: number, lane: number, j: number) => t.spaces.findIndex((s, i) => s.section === section && s.lane === lane && t.spaces.slice(0, i).filter((x) => x.section === section && x.lane === lane).length === j);
/** A race with the ships put on given spaces, in lap 1. */
function put(t: (typeof tracks)[0], spaces: number[], more: Partial<Rules> = {}): Race {
  const r = startRace(t, rules(3, more), spaces.map(() => null), rng(1), spaces.map((_, i) => i));
  spaces.forEach((s, i) => { r.ships[i].space = s; r.ships[i].line = 1; });
  return r;
}

describe("Orbit Burn's tracks", () => {
  it.each(tracks.map((t) => [t.id, t] as const))("%s: every space leads on, can be reached and lies on the loop", (_, t) => {
    const into = new Set(t.spaces.flatMap((s) => s.next));
    t.spaces.forEach((s, i) => {
      expect(s.next.length).toBeGreaterThan(0);
      expect(s.toLine).toBeLessThan(Infinity);
      expect(into.has(i), `space ${i}`).toBe(true);
      if (!s.last) for (const n of s.next) expect(t.spaces[n].at).toBeGreaterThan(s.at);
    });
    expect(new Set(t.grid.slice(0, t.ships)).size).toBe(t.ships);
    expect(t.detour).toBeGreaterThanOrEqual(0);
  });
  it("walls keep the lanes apart", () => {
    const t = tracks[0], beside = at(t, 3, 0, 1);
    expect(t.spaces[beside].next.map((n) => t.spaces[n].lane)).toEqual([0]);
    // Only Sidestep gets over: one lane to the side, then the card and one more in the new lane.
    expect(t.spaces[beside].beside.map((n) => t.spaces[n].lane)).toEqual([1]);
    const r = put(t, [beside, at(t, 0, 0, 0)]), lanes = (mod?: "sidestep") => new Set(options(t, r, 0, { card: 1, mod }).map((o) => t.spaces[o.to].lane));
    expect([[...lanes()], lanes("sidestep").has(1)]).toEqual([[0], true]);
  });
});

describe("Orbit Burn's pictures of the tracks", () => {
  it("are drawn from the tracks as they are, and say the right lap (node scripts/orbit-burn-maps.ts)", () => {
    const dir = join(import.meta.dirname, "..", "games", "orbit-burn"), manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    expect(readFileSync(join(dir, "assets", "rules.svg"), "utf8") === rulesPicture(), "node scripts/orbit-burn-maps.ts").toBe(true);
    expect(readFileSync(join(dir, "assets", "tracks", "links.js"), "utf8") === linksFile(), "node scripts/orbit-burn-links.ts").toBe(true);
    for (const [file, svg] of Object.entries(HELP)) expect(readFileSync(join(dir, "assets", file), "utf8") === svg, "node scripts/orbit-burn-help.ts").toBe(true);
    for (const m of MODS) if (m !== "computer-reset") expect(HELP["about.js"], m).toContain(`"${m}": "<svg`);
    const made = JSON.parse(readFileSync(join(dir, "assets", "tracks", "made.json"), "utf8"));
    expect(made.from, "python3 scripts/orbit-burn-track.py").toBe(createHash("sha256").update(trackData()).digest("hex"));
    for (const t of tracks) expect(SLABS[t.id], t.id).toHaveLength(t.spaces.length);
    const cards = manifest.settings.find((s: any) => s.key === "map").pictures;
    for (const m of MAPS) expect(cards[m.id].detail).toContain(`Up to ${m.ships} ships · a lap of ${buildTrack(m).lap} spaces`);
  });
});

describe("Orbit Burn's moves", () => {
  const t = tracks[0];
  it("the deck averages 3½", () => {
    for (const n of [16, 20, 22, 24, 26, 30]) { const d = deck(n); expect(d).toHaveLength(n); expect(d.reduce((a, c) => a + c, 0)).toBe(n * 3.5); }
    expect(cardsFor(t, 3) % 2).toBe(0);
  });
  it("a move is exact and never passes over a ship", () => {
    const narrow = at(t, 2, 0, 0), before = at(t, 1, 0, 3), taken = occupied(t, put(t, [before, narrow]), 0);
    expect(reachable(t, taken, before, 2, false)).toEqual([]);
    expect(reachable(t, taken, before, 1, false, true)).toEqual([]);
    expect(reachable(t, taken, before, 2, false, true).map((o) => [o.to, o.jumped])).toEqual([[at(t, 2, 0, 1), true]]);
  });
  it("the leader may not play a 6, unless nothing else is left", () => {
    const r = put(t, [at(t, 1, 0, 2), at(t, 0, 0, 0)]);
    r.ships[0].hand = [6, 2, 6]; r.ships[1].hand = [6, 2, 6];
    expect(choices(t, r, 0)).toEqual([2]);
    expect(choices(t, r, 1)).toEqual([6, 2]);
    r.ships[0].hand = [6];
    expect(choices(t, r, 0)).toEqual([6]);
  });
  it("side by side, the inside lane goes first", () => {
    expect(raceOrder(t, put(t, [at(t, 6, 2, 1), at(t, 6, 0, 1), at(t, 6, 1, 1)]))).toEqual([1, 2, 0]);
  });
  it("a blocked ship stays and keeps its card", () => {
    const r = put(t, [at(t, 1, 0, 3), at(t, 2, 0, 0)], { order: "last" });
    r.ships[0].hand = [2, 3, 4]; r.ships[1].hand = [1, 1, 1];
    r.ships[0].pick = { card: 2 }; r.ships[1].pick = { card: 1 };
    reveal(t, r);
    expect(r.queue).toEqual([0, 1]);
    expect(options(t, r, 0, { card: 2 })).toEqual([]);
    move(t, r, null);
    expect(r.ships[0]).toMatchObject({ space: at(t, 1, 0, 3), hand: [2, 3, 4], blocked: 1 });
  });
  it("house rule: a blocked ship may swap any one card before it picks again", () => {
    const r = put(t, [at(t, 1, 0, 3), at(t, 2, 0, 0)], { order: "last", swap: true });
    r.ships[0].hand = [2, 3, 4]; r.ships[0].draw = [1, 6]; r.ships[1].hand = [1, 1, 1];
    r.ships[0].pick = { card: 2 }; r.ships[1].pick = { card: 1 };
    reveal(t, r);
    move(t, r, null);
    expect(r.ships[0].maySwap).toBe(true);
    swapCard(r, 0, 4, rng(2));
    const s = r.ships[0];
    expect([s.hand.length, s.hand.slice(0, 2), [...s.hand, ...s.draw].sort(), s.played, s.maySwap]).toEqual([3, [2, 3], [1, 2, 3, 4, 6], [], false]);
    // It may be the same card again.
    const drawn = new Set(Array.from({ length: 40 }, (_, k) => { const q = put(t, [at(t, 1, 0, 3), at(t, 2, 0, 0)]); q.ships[0].hand = [2, 3, 4]; q.ships[0].draw = [1, 6]; swapCard(q, 0, 4, rng(k)); return q.ships[0].hand[2]; }));
    expect(drawn).toEqual(new Set([1, 4, 6]));
    expect(r.ships[1].maySwap).toBe(false);
  });
  it("a ship may stop at the station early, and cannot fly past its last chance", () => {
    const from = at(t, 5, 0, 1), station = t.spaces.findIndex((s) => s.station), r = put(t, [from, at(t, 0, 0, 0)]);
    expect(options(t, r, 0, { card: 6 }).some((o) => o.to === station)).toBe(true);
    r.ships[0].line = 2;
    expect(options(t, r, 0, { card: 6 }).every((o) => t.spaces[o.to].station)).toBe(true);
    expect(options(t, { ...r, rules: rules(3, { dock: "exact" }) }, 0, { card: 6 }).some((o) => t.spaces[o.to].station)).toBe(false);
  });
  it("the gauge falls to nothing at the last allowed stop, and is full after it", () => {
    const r = put(t, [at(t, 5, 0, 4), at(t, 0, 0, 0)]);
    r.ships[0].line = 2;
    expect(gauge(t, r, r.ships[0])).toBeLessThan(0.02);
    expect(gauge(t, r, r.ships[1])).toBeGreaterThan(0.5);
    r.ships[0].fueled = true;
    expect(gauge(t, r, r.ships[0])).toBe(1);
  });
  it("Gravity Well slows the leader by one, and the Deflector Shield stops it", () => {
    for (const shield of [false, true]) {
      const r = put(t, [at(t, 1, 0, 0), at(t, 0, 0, 0)]);
      r.ships[1].mod = "gravity-well"; r.ships[0].mod = shield ? "shield" : null;
      r.ships[0].pick = { card: 4 }; r.ships[1].pick = { card: 2, mod: "gravity-well" };
      reveal(t, r);
      expect(r.dragged).toEqual(shield ? [] : [0]);
      expect([power(r, 0, { card: 4 }), power(r, 1, r.ships[1].pick!)]).toEqual([shield ? 4 : 3, 3]);
      expect(r.ships[1].used).toBe(true);
    }
  });
  it("two Gravity Wells in a round take one space in all, never the last one, and both ships fly further", () => {
    for (const card of [1, 2, 5]) {
      const r = startRace(t, rules(3), Array(3).fill(null), rng(9), [0, 1, 2]), [a, b, c] = raceOrder(t, r);
      delete r.push;
      r.ships[a].pick = { card };
      for (const i of [b, c]) (r.ships[i].mod = "gravity-well"), (r.ships[i].pick = { card: 2, mod: "gravity-well" });
      reveal(t, r);
      expect([a, b, c].map((i) => power(r, i, r.ships[i].pick!))).toEqual([Math.max(1, card - 1), 3, 3]);
      expect([b, c].map((i) => r.ships[i].used)).toEqual([true, true]);
    }
  });
  it("Early Ignition: moves first in the next round only, several of them in race order, and the leader stays the leader", () => {
    const t4 = tracks.find((x) => x.ships >= 6)!, r = startRace(t4, rules(3), Array(4).fill(null), rng(9), [0, 1, 2, 3]), order = raceOrder(t4, r), [a, b, c, d] = order;
    // As if both had flown with it in the round before.
    r.first = [d, c];
    expect(turnOrder(t4, r)).toEqual([c, d, a, b]);
    r.ships[d].mod = "gravity-well";
    r.ships.forEach((s, i) => (s.pick = i === d ? { card: s.hand[0], mod: "gravity-well" } : { card: s.hand[0] }));
    reveal(t4, r);
    expect([r.queue, r.dragged, r.first]).toEqual([[c, d, a, b], [a], undefined]);
    // Played: spent by the move, and gone after the round it was for.
    const n = startRace(t4, rules(3), [null, null, null, "early-ignition"], rng(9), [0, 1, 2, 3]);
    n.ships.forEach((s, i) => (s.pick = { card: 0, ...(i === 3 ? { mod: "early-ignition" as const } : {}) }));
    reveal(t4, n);
    while (n.queue[0] !== 3) move(t4, n, null);
    move(t4, n, null);
    expect([n.ships[3].used, n.first]).toEqual([false, undefined]); // blocked: kept
    while (n.queue.length) move(t4, n, null);
    n.ships.forEach((s, i) => (s.pick = { card: s.hand[0], ...(i === 3 ? { mod: "early-ignition" as const } : {}) }));
    reveal(t4, n);
    while (n.queue.length) { const i = n.queue[0]; move(t4, n, i === 3 ? { to: n.ships[3].space, crossed: false, finish: false, jumped: false, side: -1 } : null); }
    expect([n.ships[3].used, n.first, turnOrder(t4, n)[0]]).toEqual([true, [3], 3]);
    n.ships.forEach((s) => (s.pick = { card: s.hand[0] }));
    reveal(t4, n);
    expect([n.queue[0], n.first]).toEqual([3, undefined]);
  });
  it("Computer Reset changes the whole hand for others of the pile, and throws the lowest old card away", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = put(t, [at(t, 1, 0, 0), at(t, 0, 0, 0)]), s = r.ships[0], all = () => [...s.hand, ...s.draw, ...s.played].sort().join("");
      s.draw = [6, 6, 6, 6]; s.hand = [2, 1, 2];
      const before = all();
      useNow(r, 0, "computer-reset", rng(seed));
      expect([s.hand, [...s.draw].sort(), all(), s.played, s.used]).toEqual([[6, 6, 6], [2, 2, 6], before, [1], true]);
      // A short pile: whatever it has, and the rest from the old cards.
      Object.assign(s, { draw: [5], hand: [1, 1, 2], played: [] });
      useNow(r, 0, "computer-reset", rng(seed));
      expect([s.hand[0], [...s.hand].sort(), s.draw, s.played]).toEqual([5, [1, 2, 5], [], [1]]);
    }
  });
  it("Hyper Jump: the jump costs one space, a move past nobody does not", () => {
    const before = at(t, 1, 0, 3), r = put(t, [before, at(t, 2, 0, 0)]), go = (card: number) => options(t, r, 0, { card, mod: "hyper-jump" });
    r.ships[0].fueled = true;
    expect(go(2)).toEqual([]); // the ship's space and the one behind it are 2, and 1 is the price
    expect(go(3).map((o) => [o.to, o.jumped])).toEqual([[at(t, 2, 0, 1), true]]);
    expect([reach(r, 0, { card: 3, mod: "hyper-jump" }, go(3)[0]), pathOf(t, occupied(t, r, 0), before, 2, go(3)[0])]).toEqual([2, [at(t, 2, 0, 1)]]);
    r.ships[1].space = at(t, 0, 0, 0);
    expect(go(2).map((o) => o.to)).toEqual(options(t, r, 0, { card: 2 }).map((o) => o.to));
  });
  it("Sidestep is offered with every card, a 1 as well; the brake not with a 1", () => {
    const r = put(t, [at(t, 1, 0, 1), at(t, 0, 0, 0)]), offered = (mod: "sidestep" | "brake", card: number) => { Object.assign(r.ships[0], { mod, pick: { card } }); return turnPicks(t, r, 0).some((p) => p.mod === mod); };
    expect([offered("sidestep", 1), offered("sidestep", 3), offered("brake", 1), offered("brake", 2)]).toEqual([true, true, true, true]);
  });
  it("Emergency Brake with a 1: the ship stands still, and card and brake are spent (E-275)", () => {
    const from = at(t, 1, 0, 0), r = put(t, [from, at(t, 0, 0, 0)]);
    for (const dragged of [[], [0]]) {
      const q = structuredClone(r);
      Object.assign(q.ships[0], { mod: "brake", hand: [1, 4, 5], pick: { card: 1 } });
      Object.assign(q, { queue: [0], dragged });
      const [plain, brake] = turnPicks(t, q, 0), o = options(t, q, 0, brake);
      expect([plain.mod, brake.mod, o.map((x) => x.to)]).toEqual([undefined, "brake", [from]]);
      expect(options(t, q, 0, plain).every((x) => x.to !== from)).toBe(true);
      q.ships[0].pick = brake;
      move(t, q, o[0]);
      expect(q.ships[0]).toMatchObject({ space: from, used: true, blocked: 0, played: [1], wasted: 0 });
      expect(q.ships[0].hand).not.toContain(1);
      // Blocked: it stays anyway, with both cards kept.
      const b = put(t, [from, ...t.spaces[from].next]);
      Object.assign(b.ships[0], { mod: "brake", hand: [1, 4, 5], pick: { card: 1 } });
      expect(turnPicks(t, b, 0)).toHaveLength(1);
    }
  });
  it("Deflector Shield pushes a blocked ship on by up to two spaces", () => {
    const from = at(t, 1, 0, 0), r = put(t, [from, at(t, 2, 0, 0)]), far = (card: number) => options(t, r, 0, { card, mod: "shield" }).map((o) => o.to);
    expect(far(6)).toEqual(options(t, r, 0, { card: 2 }).map((o) => o.to));
    expect(far(2)).toEqual(options(t, r, 0, { card: 1 }).map((o) => o.to));
  });
  it("replenish: whoever used their modifier gets another one when the round is over, but no spare tank for a full ship", () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) for (const on of [true, false]) {
      const r = put(t, [at(t, 1, 0, 0), at(t, 0, 0, 0), at(t, 0, 1, 0)], { replenish: on });
      Object.assign(r.ships[0], { mod: "brake", used: true, fueled: true });
      Object.assign(r.ships[1], { mod: "shield", used: false });
      endRound(t, r, rng(seed));
      expect(r.ships[1]).toMatchObject({ mod: "shield", used: false });
      expect([r.ships[0].used, r.ships[2].mod]).toEqual([!on, null]);
      expect(r.ships[0].renewed).toEqual(on ? { from: "brake", n: 1 } : undefined);
      if (on) got.add(r.ships[0].mod!); else expect(r.ships[0].mod).toBe("brake");
    }
    expect([...got].sort()).toEqual(MODS.filter((m) => m !== "brake" && m !== "extra-tank").sort());
  });
  it("replenish: the spare tank opens as soon as the station is behind, not only at the last chance (E-272)", () => {
    // Every space from which some card flies past the station or over the line, in the first of four laps, with and without replenish.
    let past = 0, before = 0;
    for (const on of [true, false]) for (const x of t.spaces) for (const card of [2, 5]) {
      const from = t.spaces.indexOf(x), r = put(t, [from, from === 0 ? 1 : 0], { replenish: on, laps: 4 });
      Object.assign(r.ships[0], { mod: "extra-tank", pick: { card } });
      for (const o of options(t, r, 0, { card })) {
        if (o.finish) continue;
        const q = structuredClone(r);
        q.queue = [0];
        move(t, q, o);
        const s = q.ships[0], went = !t.spaces[o.to].station && t.toStation[from] !== Infinity && (o.crossed || t.toStation[o.to] === Infinity);
        expect([s.used, s.fueled], `${from} to ${o.to}, ${on}`).toEqual(on && went ? [true, true] : [false, t.spaces[o.to].station]);
        if (on) went ? past++ : before++;
      }
    }
    expect(past).toBeGreaterThan(5);
    expect(before).toBeGreaterThan(20);
  });
  it("a player's view hides the cards of the others and the order of the own pile", () => {
    const r = put(t, [at(t, 1, 0, 0), at(t, 0, 0, 0)]);
    r.ships[1].mod = "brake";
    const v = viewOf(r, 0);
    expect(v.ships[1]).toMatchObject({ hand: [], draw: [], mod: null });
    expect(v.ships[0].draw).toEqual([...r.ships[0].draw].sort());
  });
});

describe("Orbit Burn's races", () => {
  it.each(tracks.map((t) => [t.id, t] as const))("%s: whole races end, with a place for everybody, and the same seed gives the same race", (_, t) => {
    for (let seed = 1; seed <= 12; seed++) for (const laps of [2, 3, 4]) {
      const mods = Array.from({ length: t.ships }, (_, i) => (seed % 2 ? null : MODS[(i + seed) % MODS.length]));
      const go = () => race(t, rules(laps, { cards: cardsFor(t, laps, 0.05) }), mods.map(() => STYLES.steady), mods, seed);
      const { r } = go();
      expect(r.round).toBeLessThan(120);
      // Everybody has a place; ships of the same round share one, and the next comes after all of them.
      for (const s of r.ships) expect(s.place).toBe(1 + r.ships.filter((x) => x.place < s.place).length);
      if (seed < 3) expect(go().r).toEqual(r);
    }
  });
  it("the board plays every sound of the packed file, and its table has the file's order and lengths", () => {
    const dir = join(import.meta.dirname, ".."), read = (f: string) => readFileSync(join(dir, f), "utf8");
    const table = [.../SOUNDS = \{([\s\S]*?)\n\};/.exec(read("games/orbit-burn/assets/sounds.js"))![1].matchAll(/^\s+(\w+): \[([\d.]+)/gm)].map((m) => [m[1], Number(m[2])]);
    expect(table).toEqual([...read("scripts/orbit-burn-sounds.sh").matchAll(/^cue (\w+) [\d.]+ ([\d.]+)/gm)].map((m) => [m[1], Number(m[2])]));
    expect([...new Set([...read("games/orbit-burn/board.js").matchAll(/cue\(info, "(\w+)"/g)].map((m) => m[1]))].sort()).toEqual(table.map(([n]) => n).sort());
    expect(existsSync(join(dir, "games/orbit-burn/assets/sounds.mp3"))).toBe(true);
  });
  it("the start push: from four ships on those at the back of the grid fly further, in the first round only", () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const t = tracks.find((x) => x.ships >= n)!, grid = Array.from({ length: n }, (_, i) => (i * 3 + 1) % n === 0 && n % 3 === 0 ? i : n - 1 - i), r = startRace(t, rules(3, { push: true }), Array(n).fill(null), rng(4), grid);
      const extra = grid.map((ship) => power(r, ship, { card: 3 }) - 3);
      expect(extra).toEqual(grid.map((_, i) => startPush(t, n)[n - 1 - i] ?? 0));
      expect(extra.some(Boolean)).toBe(n >= 4);
      r.round = 2;
      expect(grid.map((ship) => power(r, ship, { card: 3 }))).toEqual(grid.map(() => 3));
    }
  });
  it("the start push is smaller for four and six ships on a larger track than they need", () => {
    const on = (id: string, n: number) => startPush(tracks.find((x) => x.id === id)!, n);
    expect([on("broken-moon", 4), on("iron-ring", 4), on("grave-of-titans-ccw", 4), on("iron-ring", 5), on("grave-of-titans", 5), on("iron-ring-ccw", 6), on("grave-of-titans", 6), on("grave-of-titans", 8)]).toEqual([[2, 1], [1], [1], [1, 1], [1, 1], [2, 1, 1], [1, 1], [3, 2, 2, 1]]);
  });
  it("a ship that has refueled may fly into the station again, and through it", () => {
    for (const t of tracks) {
      const first = t.spaces.findIndex((s) => s.station), before = t.spaces.findIndex((s) => s.next.includes(first) && !s.station), r = put(t, [before, at(t, 0, 0, 0), at(t, 0, 1, 0)]);
      Object.assign(r.ships[0], { fueled: true, line: 1, hand: [1, 5, 5], pick: { card: 1 } });
      r.queue = [0];
      const o = options(t, r, 0, { card: 1 }).find((x) => x.to === first)!;
      move(t, r, o);
      expect(r.ships[0]).toMatchObject({ place: 0, fueled: true, space: first });
      expect(options(t, r, 0, { card: 5 }).some((x) => !t.spaces[x.to].station)).toBe(true);
    }
  });
  it("one step looks like one step: every connection agrees with the painted picture, and lanes side by side match", () => {
    for (const t of tracks) {
      const see = look(t.id);
      t.spaces.forEach((a, i) => {
        if (a.station) return;
        for (const j of a.next) {
          const b = t.spaces[j], v = see(i, j), what = `${t.id} ${i} → ${j}`;
          if (b.station) continue; // the way in has its own lights
          expect(v.turn, `${what} goes sideways`).toBeLessThan(48);
          expect(v.length / see(i, a.ahead).length, `${what} looks like two steps`).toBeLessThan(1.4);
          expect(v.over, `${what} leads over another slab`).toBeLessThan(32);
          expect(v.wall, `${what} runs into a wall`).toBeGreaterThan(12);
        }
      });
    }
    // The same number of spaces in lanes side by side, or a wall between them.
    for (const m of MAPS) for (const s of m.sections) for (let lane = 1; lane < s.lanes; lane++) if (!(s.walls ?? []).some(([b]) => b === lane)) expect(countOf(s, lane), m.id).toBe(countOf(s, lane - 1));
  });
  it("who crosses the line in the same round shares the place, whoever moves first; the next one comes after them", () => {
    const t = tracks[0], home = t.spaces.flatMap((s, i) => (s.last ? [i] : [])), r = put(t, [home[0], home[1], home[2], at(t, 0, 0, 0)]);
    r.ships.forEach((s, i) => Object.assign(s, { line: i < 3 ? 3 : 2, fueled: true, hand: [2, 3, 4], draw: [2, 3], pick: { card: 2 } }));
    const turn = (ships: number[]) => { ships.forEach((i) => (r.ships[i].pick = { card: 2 })); reveal(t, r); while (r.queue.length) { const i = r.queue[0], o = options(t, r, i, r.ships[i].pick!); move(t, r, o.find((x) => x.finish) ?? o[0]); } };
    r.ships[2].space = at(t, 5, 0, 0); // a round behind the first two
    turn([0, 1, 2, 3]);
    expect(r.ships.map((s) => s.place)).toEqual([1, 1, 0, 0]);
    expect(endRound(t, r, rng(1))).toBe(false);
    r.ships[2].space = home[2];
    turn([2, 3]);
    expect(r.ships.map((s) => s.place)).toEqual([1, 1, 3, 0]);
    expect(endRound(t, r, rng(1))).toBe(true); // the one left alone
    expect(r.ships.map((s) => s.place)).toEqual([1, 1, 3, 4]);
    expect(r.ships.map((s) => pointsFor(s.place, 4))).toEqual([6, 6, 3, 2]);
  });
  it("without the thrusters a ship without cards is out", () => {
    const t = tracks[0], r = put(t, [at(t, 1, 0, 0), at(t, 0, 0, 0), at(t, 0, 1, 0)], { thrusters: false });
    Object.assign(r.ships[2], { hand: [], draw: [] });
    expect(endRound(t, r, rng(1))).toBe(false);
    expect(r.ships[2].place).toBe(-1);
  });
});
