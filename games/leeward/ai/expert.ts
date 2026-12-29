// A stronger player (experiment, E-317): it weighs places as the clever one does, but counts. Which tiles are still to
// come follows from those on the map, so it knows how likely each gap of an island or a bridge is to be filled, what may
// still swim into a fishing ground, and what a lighthouse may still see. Its weights were found by play (scripts/leeward-tune.ts).
import { at, FULL_SIGHT, regions, SIDES, sides, sight, turnsOf, type Placed, type Region, type Spot } from "../engine/map.ts";
import { choices, lay, PAY, settle, towerWorth, worth, type Choice, type Land } from "../engine/land.ts";
import { LAND, RIVER, TILES, type Kind } from "../engine/tiles.ts";
import type { Move, Seen } from "./agent.ts";

export interface Weights {
  /** How many tiles of a player's own (and of the others) help to fill a gap, and the share of fitting tiles that close it. */
  own: number; others: number; close: number;
  /** How the chances of several gaps go together (1: independent), and extra for what a place may still grow. */
  gaps: number; grow: number;
  /** What the water may still gain, what a lighthouse may still see. */
  water: number; view: number;
  /** A flag in hand: the last ones, the others, and how it fades towards the end. */
  last: number; flag: number; fade: number;
  /** What the best rival's gain and everybody's costs. */
  rival: number; all: number;
  /** What taking the open tile must bring. */
  swap: number;
}
export const WEIGHTS: Weights = { own: 0.142, others: 0.036, close: 0.39, gaps: 1.06, grow: 1.17, water: 0.485, view: 0.42, last: 5.35, flag: 1.27, fade: 7.6, rival: 0.226, all: 0.12, swap: 0.8 };

/** The tiles not on the map yet, by their four sides as they lie (every turn), and how many there are. */
export interface Rest { count: Map<string, number>; tiles: number; good: number; pile: number; turns: number; fits: Map<string, number> }
const looks = new Map<string, string[]>();
function looksOf(id: string): string[] {
  let l = looks.get(id);
  if (!l) looks.set(id, (l = [...new Set([0, 1, 2, 3].map((t) => sides(id, t).join()))]));
  return l;
}
export function restOf(v: Seen): Rest {
  const count = new Map(LAND.map((t) => [t.id, t.count]));
  for (const t of v.map) if (count.has(t.id)) count.set(t.id, count.get(t.id)! - 1);
  if (v.tile && count.has(v.tile)) count.set(v.tile, count.get(v.tile)! - 1);
  let tiles = 0, good = 0;
  for (const [id, n] of count) { tiles += n; const t = TILES.get(id)!; if (t.tower || t.parts.some((p) => p.orchard)) good += n; }
  return { count, tiles, good, pile: v.pile, turns: v.pile / v.houses.length, fits: new Map() };
}
/** How large a share of the tiles to come fits a place with these sides (null: nothing there yet). */
function share(rest: Rest, wants: (Kind | null)[]): number {
  const key = wants.join();
  let n = rest.fits.get(key);
  if (n === undefined) {
    n = 0;
    for (const [id, c] of rest.count) if (c && looksOf(id).some((l) => { const s = l.split(","); return wants.every((w, i) => w === null || w === s[i]); })) n += c;
    rest.fits.set(key, (n = rest.tiles ? n / rest.tiles : 0));
  }
  return n;
}

export function outlook(land: Land, all: Region[], rest: Rest, w: Weights): Map<number, number> {
  const by = new Map(land.map.map((t) => [at(t.x, t.y), t])), out = new Map<number, number>(), add = (seat: number, x: number) => out.set(seat, (out.get(seat) ?? 0) + x);
  const where = new Map<string, Region>();
  for (const r of all) for (const p of r.parts) where.set(`${p.tile}#${p.part}`, r);
  const held = new Map<Region, Map<number, number>>();
  for (const b of land.banners) if (b.part !== "tower") {
    const r = where.get(`${b.tile}#${b.part}`)!, m = held.get(r) ?? new Map<number, number>();
    m.set(b.seat, (m.get(b.seat) ?? 0) + 1);
    held.set(r, m);
  }
  const wants = (x: number, y: number) => SIDES.map(([dx, dy], s) => { const t = by.get(at(x + dx, y + dy)); return t ? sides(t.id, t.turn)[(s + 2) % 4]! : null; });
  const chances = new Map<string, number>();
  /** How likely an empty place is filled before the end, by somebody who wants it. */
  const filled = (x: number, y: number) => {
    const k = at(x, y);
    let p = chances.get(k);
    if (p === undefined) {
      const near = wants(x, y), f = share(rest, near), n = near.filter(Boolean).length;
      chances.set(k, (p = 1 - Math.exp(-f * (w.own * rest.turns + w.others * (rest.pile - rest.turns)) * (n > 2 ? 1.15 : 1))));
    }
    return p;
  };
  let openWater = 0;
  for (const r of all) if (r.kind === "meadow") openWater += r.open;
  for (const [r, seats] of held) {
    const now = worth(r, all, false);
    let value: number;
    if (r.kind === "meadow") value = now + (openWater ? (w.water * PAY.meadow * rest.good * Math.min(1, rest.pile / Math.max(1, rest.tiles)) * r.open) / openWater : 0);
    else {
      const gaps = new Set<string>();
      for (const p of r.parts) {
        const t = by.get(p.tile)!;
        for (const slot of TILES.get(t.id)!.parts[p.part]!.slots) { const s = (Math.floor(slot / 3) + t.turn) % 4, [dx, dy] = SIDES[s]!; if (!by.has(at(t.x + dx, t.y + dy))) gaps.add(at(t.x + dx, t.y + dy)); }
      }
      let chance = 1;
      for (const g of gaps) { const [x, y] = g.split(",").map(Number) as [number, number]; chance *= Math.min(1, filled(x, y) * (w.close + (1 - w.close) * filled(x, y))) ** w.gaps; }
      value = now + chance * (worth(r, all, true) - now + w.grow * gaps.size);
    }
    const most = Math.max(...seats.values());
    for (const [seat, n] of seats) add(seat, n === most ? value : 0);
  }
  for (const b of land.banners) if (b.part === "tower") {
    const [x, y] = b.tile.split(",").map(Number) as [number, number], seen = sight(land.map, x, y);
    let more = 0;
    for (const [dx, dy] of SIDES) {
      const one = by.has(at(x + dx, y + dy)) ? 1 : filled(x + dx, y + dy), two = by.has(at(x + 2 * dx, y + 2 * dy)) ? 1 : filled(x + 2 * dx, y + 2 * dy) * 0.9;
      more += one + one * two;
    }
    add(b.seat, towerWorth(seen) + w.view * towerWorth(Math.max(0, more - seen)));
  }
  return out;
}

export const inHand = (left: number, rest: Rest, w: Weights) => (Math.min(left, 1) * w.last + Math.max(0, Math.min(left, rest.turns + 1) - 1) * w.flag) * Math.min(1, rest.turns / w.fade);

export function bestPlant(v: Seen, land: Land, all: Region[], seat: number, w: Weights, rest: Rest, open: Choice[], before: { seat: number; points: number; back: number }[]) {
  let best = { value: -Infinity, part: null as number | "tower" | null };
  const mine = v.houses.find((h) => h.seat === seat)!.left, t = land.map.at(-1)!;
  for (const part of [null, ...(mine ? open.map((c) => c.part) : [])]) {
    const with_ = part === null ? land : { map: land.map, banners: [...land.banners, { seat, tile: at(t.x, t.y), part }] };
    const done = settle(with_, all), gained = new Map<number, number>(), left = new Map(v.houses.map((h) => [h.seat, h.left]));
    if (part !== null) left.set(seat, mine - 1);
    for (const p of [...before, ...done.paid]) { gained.set(p.seat, (gained.get(p.seat) ?? 0) + p.points); left.set(p.seat, left.get(p.seat)! + p.back); }
    const look = outlook(done.land, all, rest, w), of = (s: number) => (gained.get(s) ?? 0) + (look.get(s) ?? 0) + inHand(left.get(s)!, rest, w);
    const others = v.houses.filter((h) => h.seat !== seat).map((h) => h.score + of(h.seat));
    const x = of(seat) - w.rival * Math.max(0, ...others) - (w.all * others.reduce((a, b) => a + b, 0)) / Math.max(1, others.length);
    if (x > best.value) best = { value: x, part };
  }
  return best;
}

export function expert(v: Seen, seat: number, random: () => number, w: Weights = WEIGHTS): Move | null {
  if (v.turn !== seat) return null;
  const land: Land = { map: v.map, banners: v.banners }, rest = restOf(v);
  if (v.phase === "plant") {
    const all = regions(v.map), best = bestPlant(v, land, all, seat, w, rest, v.choices, []);
    let call: { tile: string; value: number } | null = null;
    // Calling a lighthouse's flag home: what it brings now and the flag in hand, against what it may still bring.
    for (const tile of v.recalls) {
      const b = land.banners.findIndex((q) => q.seat === seat && q.tile === tile && q.part === "tower"), without = { map: land.map, banners: land.banners.filter((_, i) => i !== b) };
      const now = towerWorth(sight(v.map, ...(tile.split(",").map(Number) as [number, number]))), me = v.houses.find((h) => h.seat === seat)!;
      const v2 = { ...v, houses: v.houses.map((h) => (h === me ? { ...h, left: h.left + 1 } : h)) };
      const x = bestPlant(v2, without, all, seat, w, rest, [], [{ seat, points: now, back: 0 }]).value;
      if (!call || x > call.value) call = { tile, value: x };
    }
    if (call && call.value > best.value + 0.01) return { name: "recall", payload: { tile: call.tile } };
    return best.part === null ? { name: "pass", payload: null } : { name: "plant", payload: { part: best.part } };
  }
  if (v.phase !== "lay" || !v.tile) return null;
  let best: { value: number; spot: Spot; other: boolean } | null = null;
  for (const [id, places] of [[v.tile, v.places], [v.other, v.otherPlaces ?? []]] as const) if (id) for (const p of places)
    for (const turn of p.turns) {
      const spot = { x: p.x, y: p.y, turn }, laid = lay(land, id, spot);
      const x = bestPlant(v, laid.land, laid.all, seat, w, rest, choices(laid.land, laid.all), laid.paid).value + random() * 0.05;
      if (!best || x > best.value + (id === v.other ? w.swap : 0)) best = { value: x, spot, other: id === v.other && id !== v.tile };
    }
  if (best?.other) return { name: "swap", payload: null };
  return best && { name: "lay", payload: { ...best.spot, moves: v.moves } };
}
