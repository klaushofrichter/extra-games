// How the expert values the sea (E-317): as the clever player does, but it counts. Which tiles are still to come follows
// from those on the map, so it knows how likely each gap of an island or a bridge is to be filled, what may still swim into
// a fishing ground, and what a lighthouse may still see. Its weights were found by play (scripts/leeward-tune.ts on the branch docs/leeward-levels).
// expert.ts looks ahead with it.
import { at, SIDES, sides, sight, type Placed, type Region } from "../engine/map.ts";
import { PAY, settle, towerWorth, worth, type Choice, type Land } from "../engine/land.ts";
import { LAND, TILES, type Kind } from "../engine/tiles.ts";
import type { Seen, Taste } from "./agent.ts";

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
/** A seat with a style of play: what it expects more of. */
export interface Liking { seat: number; taste: Taste }
export const WEIGHTS: Weights = { own: 0.142, others: 0.036, close: 0.39, gaps: 1.06, grow: 1.17, water: 0.485, view: 0.42, last: 5.35, flag: 1.27, fade: 7.6, rival: 0.226, all: 0.12, swap: 0.8 };

/** The tiles not on the map yet, by their four sides as they lie (every turn), and how many there are. */
export interface Rest { count: Map<string, number>; tiles: number; good: number; pile: number; turns: number; fits: Map<string, number> }
const looks = new Map<string, string[]>();
function looksOf(id: string): string[] {
  let l = looks.get(id);
  if (!l) looks.set(id, (l = [...new Set([0, 1, 2, 3].map((t) => sides(id, t).join()))]));
  return l;
}
/** The tiles nobody has seen yet: not on the map, not in hand, not put aside. */
export function restOf(v: Seen): Rest {
  const count = new Map(LAND.map((t) => [t.id, t.count]));
  for (const id of [...v.map.map((t) => t.id), ...v.gone]) if (count.has(id)) count.set(id, count.get(id)! - 1);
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

/** What the flags don't change on a land: its tiles and places, how likely each gap is filled, the open water. */
function groundOf(map: Placed[], all: Region[], rest: Rest, w: Weights) {
  const by = new Map(map.map((t) => [at(t.x, t.y), t]));
  const where = new Map<string, Region>();
  for (const r of all) for (const p of r.parts) where.set(`${p.tile}#${p.part}`, r);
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
  return { by, where, filled, openWater };
}
/** What every seat may expect from its flags. */
export function outlook(land: Land, all: Region[], rest: Rest, w: Weights, like?: Liking, { by, where, filled, openWater } = groundOf(land.map, all, rest, w)): Map<number, number> {
  const out = new Map<number, number>(), add = (seat: number, x: number) => out.set(seat, (out.get(seat) ?? 0) + x);
  const held = new Map<Region, Map<number, number>>();
  for (const b of land.banners) if (b.part !== "tower") {
    const r = where.get(`${b.tile}#${b.part}`)!, m = held.get(r) ?? new Map<number, number>();
    m.set(b.seat, (m.get(b.seat) ?? 0) + 1);
    held.set(r, m);
  }
  const liked = (seat: number, kind: "town" | "road" | "meadow" | "tower") => (like?.seat === seat ? like.taste[kind] : 1);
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
    for (const [seat, n] of seats) add(seat, n === most ? value * liked(seat, r.kind as "town") : 0);
  }
  for (const b of land.banners) if (b.part === "tower") {
    const [x, y] = b.tile.split(",").map(Number) as [number, number], seen = sight(land.map, x, y);
    let more = 0;
    for (const [dx, dy] of SIDES) {
      const one = by.has(at(x + dx, y + dy)) ? 1 : filled(x + dx, y + dy), two = by.has(at(x + 2 * dx, y + 2 * dy)) ? 1 : filled(x + 2 * dx, y + 2 * dy) * 0.9;
      more += one + one * two;
    }
    add(b.seat, (towerWorth(seen) + w.view * towerWorth(Math.max(0, more - seen))) * liked(b.seat, "tower"));
  }
  return out;
}

export const inHand = (left: number, rest: Rest, w: Weights) => (Math.min(left, 1) * w.last + Math.max(0, Math.min(left, rest.turns + 1) - 1) * w.flag) * Math.min(1, rest.turns / w.fade);

/** The best flag for a tile just laid, and its value: each part that is open and none, by what `worthOf` says of the land
 *  once all is paid, each seat's points gained and its flags left. */
export function bestBy(v: Seen, land: Land, all: Region[], seat: number, open: Choice[], before: { seat: number; points: number; back: number }[], worthOf: (done: Land, gained: Map<number, number>, left: Map<number, number>) => number) {
  let best = { value: -Infinity, part: null as number | "tower" | null };
  const mine = v.houses.find((h) => h.seat === seat)!.left, t = land.map.at(-1)!;
  for (const part of [null, ...(mine ? open.map((c) => c.part) : [])]) {
    const with_ = part === null ? land : { map: land.map, banners: [...land.banners, { seat, tile: at(t.x, t.y), part }] };
    const done = settle(with_, all), gained = new Map<number, number>(), left = new Map(v.houses.map((h) => [h.seat, h.left]));
    if (part !== null) left.set(seat, mine - 1);
    for (const p of [...before, ...done.paid]) { gained.set(p.seat, (gained.get(p.seat) ?? 0) + p.points); left.set(p.seat, left.get(p.seat)! + p.back); }
    const value = worthOf(done.land, gained, left);
    if (value > best.value) best = { value, part };
  }
  return best;
}
/** The expert's best flag: its value for the seat against the others, and which part (null: none). */
export function bestPlant(v: Seen, land: Land, all: Region[], seat: number, w: Weights, rest: Rest, open: Choice[], before: { seat: number; points: number; back: number }[], like?: Liking) {
  const ground = groundOf(land.map, all, rest, w);
  return bestBy(v, land, all, seat, open, before, (done, gained, left) => {
    const look = outlook(done, all, rest, w, like, ground), of = (s: number) => (gained.get(s) ?? 0) + (look.get(s) ?? 0) + inHand(left.get(s)!, rest, w);
    const others = v.houses.filter((h) => h.seat !== seat).map((h) => h.score + of(h.seat));
    return of(seat) - w.rival * Math.max(0, ...others) - (w.all * others.reduce((a, b) => a + b, 0)) / Math.max(1, others.length);
  });
}
