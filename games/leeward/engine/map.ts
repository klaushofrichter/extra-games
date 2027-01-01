// The growing map: which tile lies where, where the next one fits, and what the land has grown into. Plain data in and
// out, no randomness; coordinates may be negative, since the map grows any way it likes.
import { TILES, type Kind } from "./tiles.ts";

/** A tile on the map, turned `turn` quarters clockwise. */
export interface Placed { x: number; y: number; id: string; turn: number }
export interface Spot { x: number; y: number; turn: number }
/** North, east, south, west. */
export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export const at = (x: number, y: number) => `${x},${y}`;

/** What each side of a tile shows when it is turned. */
const turnedSides = new Map<string, Kind[][]>();
export function sides(id: string, turn: number): Kind[] {
  let all = turnedSides.get(id);
  if (!all) {
    const own = [0, 1, 2, 3].map((s) => TILES.get(id)!.parts.find((p) => p.slots.includes(3 * s + 1))!.kind);
    turnedSides.set(id, (all = [0, 1, 2, 3].map((t) => own.map((_, s) => own[(s - t + 4) % 4]!))));
  }
  return all[turn]!;
}
const looks = new Map<string, number[]>();
/** The turns that make a difference: a straight road looks the same upside down, an orchard all round. */
export function turnsOf(id: string): number[] {
  if (!looks.has(id)) {
    const as = (turn: number) => TILES.get(id)!.parts.map((p) => `${p.kind}${p.market ? "*" : ""}${p.orchard ? "+" : ""}${p.slots.map((s) => (s + 3 * turn) % 12).sort((a, b) => a - b).join()}`).sort().join("|");
    looks.set(id, [0, 1, 2, 3].filter((t) => ![...Array(t).keys()].some((u) => as(u) === as(t))));
  }
  return looks.get(id)!;
}
/** The tiles by their places, kept for a map asked about again and again (as long as it is the same one). */
const known = new WeakMap<Placed[], { n: number; last: Placed | undefined; by: Map<string, Placed> }>();
function index(map: Placed[]): Map<string, Placed> {
  const had = known.get(map);
  if (had && had.n === map.length && had.last === map.at(-1)) return had.by;
  const by = new Map(map.map((t) => [at(t.x, t.y), t]));
  known.set(map, { n: map.length, last: map.at(-1), by });
  return by;
}

/** Every place and turn where the tile fits. */
export function spots(map: Placed[], id: string): Spot[] {
  if (!map.length) return [{ x: 0, y: 0, turn: 0 }];
  const byPlace = index(map), seen = new Set<string>(), out: Spot[] = [];
  const turned = [0, 1, 2, 3].map((t) => sides(id, t));
  for (const t of map)
    for (const [dx, dy] of SIDES) {
      const x = t.x + dx, y = t.y + dy;
      if (byPlace.has(at(x, y)) || seen.has(at(x, y))) continue;
      seen.add(at(x, y));
      const around = SIDES.map(([ax, ay]) => byPlace.get(at(x + ax, y + ay)));
      const wants = around.map((n, s) => (n ? sides(n.id, n.turn)[(s + 2) % 4] : null));
      for (const turn of turnsOf(id)) {
        if (wants.every((w, s) => w === null || w === turned[turn]![s])) out.push({ x, y, turn });
      }
    }
  return out;
}

/** One town, road, meadow or river over all its tiles. */
export interface Region { kind: Kind; tiles: string[]; parts: { tile: string; part: number }[]; markets: number; orchards: number; /** Towers standing in it (a meadow). */ towers: number; /** Slots on the rim of the map still waiting for a tile. */ open: number }

/** The part that holds each slot of the rim, for a tile and its turn: the AI players count the land thousands of times. */
const holders = new Map<string, number[][]>();
function holdersOf(id: string): number[][] {
  let h = holders.get(id);
  if (!h) {
    const parts = TILES.get(id)!.parts;
    h = [0, 1, 2, 3].map((turn) => Array.from({ length: 12 }, (_, slot) => parts.findIndex((p) => p.slots.includes((slot - 3 * turn + 12) % 12))));
    holders.set(id, h);
  }
  return h;
}
/** The land as it lies: every region with the tiles it covers. */
export function regions(map: Placed[]): Region[] {
  // Every part of every tile has a number: those of tile i begin at base[i].
  const byPlace = new Map<number, number>(), base: number[] = [], parent: number[] = [], open: number[] = [];
  const spot = (x: number, y: number) => (x + 512) * 1024 + y + 512;
  map.forEach((t, i) => {
    byPlace.set(spot(t.x, t.y), i);
    base.push(parent.length);
    for (let k = TILES.get(t.id)!.parts.length; k > 0; k--) { parent.push(parent.length); open.push(0); }
  });
  const find = (k: number): number => {
    let r = k;
    while (parent[r] !== r) r = parent[r]!;
    while (parent[k] !== r) { const up = parent[k]!; parent[k] = r; k = up; }
    return r;
  };
  map.forEach((t, i) => {
    const own = holdersOf(t.id)[t.turn]!;
    for (let s = 0; s < 4; s++) {
      const j = byPlace.get(spot(t.x + SIDES[s]![0], t.y + SIDES[s]![1])), next = j === undefined ? null : holdersOf(map[j]!.id)[map[j]!.turn]!;
      for (let k = 0; k < 3; k++) {
        const mine = base[i]! + own[3 * s + k]!;
        if (!next) open[mine]!++;
        else { const a = find(mine), b = find(base[j!]! + next[3 * ((s + 2) % 4) + 2 - k]!); if (a !== b) parent[a] = b; }
      }
    }
  });
  const out = new Map<number, Region>();
  map.forEach((t, i) => {
    const tile = at(t.x, t.y), kind = TILES.get(t.id)!;
    kind.parts.forEach((p, k) => {
      const n = base[i]! + k, key = find(n);
      let r = out.get(key);
      if (!r) out.set(key, (r = { kind: p.kind, tiles: [], parts: [], markets: 0, orchards: 0, towers: 0, open: 0 }));
      if (r.tiles.at(-1) !== tile) r.tiles.push(tile); // (a tile's parts come one after the other)
      r.parts.push({ tile, part: k });
      r.markets += p.market ? 1 : 0;
      r.orchards += p.orchard ? 1 : 0;
      r.towers += p.kind === "meadow" && kind.tower ? 1 : 0; // (a tile with a tower has one meadow)
      r.open += open[n]!;
    });
  });
  return [...out.values()];
}

/**
 * Where a tile of the river may go: on from its end, with free land ahead on every side of the next place, so the river
 * never runs into itself. The lake only needs the end.
 */
export function riverSpots(map: Placed[], id: string): Spot[] {
  const end = map.at(-1)!, taken = index(map);
  return spots(map, id).filter((s) => {
    const k = SIDES.findIndex(([dx, dy]) => end.x + dx === s.x && end.y + dy === s.y);
    if (k < 0 || sides(end.id, end.turn)[k] !== "river") return false;
    const back = (k + 2) % 4, out = sides(id, s.turn).findIndex((x, i) => x === "river" && i !== back);
    if (out < 0) return id === "lake";
    const x = s.x + SIDES[out]![0], y = s.y + SIDES[out]![1];
    return !taken.has(at(x, y)) && !SIDES.some(([dx, dy]) => taken.has(at(x + dx, y + dy)));
  });
}

/** What a tower at x, y sees: up to two tiles each way along its row and column, as far as the land goes without a gap. */
export function sight(map: Placed[], x: number, y: number): number {
  const taken = index(map);
  return SIDES.reduce((n, [dx, dy]) => n + (taken.has(at(x + dx, y + dy)) ? (taken.has(at(x + 2 * dx, y + 2 * dy)) ? 2 : 1) : 0), 0);
}
/** Those tiles, and the tower's own first. */
export function inSight(map: Placed[], x: number, y: number): string[] {
  const taken = index(map), out = [at(x, y)];
  for (const [dx, dy] of SIDES) for (const k of [1, 2]) { if (!taken.has(at(x + k * dx, y + k * dy))) break; out.push(at(x + k * dx, y + k * dy)); }
  return out;
}
export const FULL_SIGHT = 8;
