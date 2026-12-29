// Looking ahead (experiment, E-317): the counting player's best moves are played on for a round or so, over tiles drawn from
// those still to come, everybody moving as the counting player would; the move that leaves the most is chosen.
import { regions, riverSpots, sight, spots, type Placed, type Spot } from "../engine/map.ts";
import { choices, lastCount, lay, settle, towerWorth, type Banner, type Land } from "../engine/land.ts";
import { LAND, RIVER, TILES } from "../engine/tiles.ts";
import { expert, bestPlant, inHand, outlook, restOf, WEIGHTS, type Weights } from "./expert.ts";
import type { Move, Seen } from "./agent.ts";

export interface Depth { /** Moves weighed, and how far behind the best they may be. */ width: number; within: number; /** Draws of the tiles to come. */ draws: number; /** Turns played on, in rounds. */ rounds: number; /** What the first impression still counts. */ trust: number }
export const DEPTH: Depth = { width: 5, within: 6, draws: 6, rounds: 1, trust: 0.3 };

interface House { seat: number; left: number; score: number }
interface Sea { map: Placed[]; banners: Banner[]; houses: House[]; turn: number; river: string[]; pile: string[]; tile: string | null; other: string | null }
type Part = number | "tower" | null;
interface Try { value: number; id: string; spot: Spot; part: Part }

const places = (s: Sea, id: string) => (TILES.get(id)!.parts.some((p) => p.kind === "river") ? riverSpots(s.map, id) : spots(s.map, id));
const seenOf = (s: Sea): Seen => ({ phase: "lay", turn: s.houses[s.turn]!.seat, tile: s.tile, other: s.other, places: [], map: s.map, banners: s.banners, houses: s.houses, pile: s.river.length + s.pile.length + (s.other ? 1 : 0), choices: [], recalls: [], moves: 0 });

/** Every move of the one whose turn it is, as the counting player values it. */
function moves(s: Sea, w: Weights): Try[] {
  const v = seenOf(s), rest = restOf(v), seat = v.turn, out: Try[] = [];
  for (const id of new Set([s.tile, s.other])) if (id) for (const spot of places(s, id)) {
    const laid = lay(s, id, spot), b = bestPlant(v, laid.land, laid.all, seat, w, rest, choices(laid.land, laid.all), laid.paid);
    out.push({ value: b.value - (id === s.other && id !== s.tile ? w.swap : 0), id, spot, part: b.part });
  }
  return out;
}
function paidTo(houses: House[], paid: { seat: number; points: number; back: number }[]): House[] {
  const out = houses.map((h) => ({ seat: h.seat, left: h.left, score: h.score }));
  for (const p of paid) { const h = out.find((x) => x.seat === p.seat)!; h.score += p.points; h.left += p.back; }
  return out;
}
/** The turn ends: what is closed pays, and the next tile is drawn. */
function ended(s: Sea, land: Land, houses: House[]): Sea {
  const done = settle(land, regions(land.map)), n: Sea = { map: land.map, banners: done.land.banners, houses: paidTo(houses, done.paid), turn: (s.turn + 1) % houses.length, river: s.river, pile: s.pile, tile: null, other: s.other };
  return drawn(n);
}
function drawn(n: Sea): Sea {
  for (;;) {
    const river = n.river.length > 0;
    if (river) { n.tile = n.river[0]!; n.river = n.river.slice(1); } else { n.tile = n.pile[0] ?? null; n.pile = n.pile.slice(1); if (!n.other) { n.other = n.pile[0] ?? null; n.pile = n.pile.slice(1); } }
    if (!n.tile) { if (!n.other) return n; n.tile = n.other; n.other = null; }
    if (places(n, n.tile).length) return n;
  }
}
function played(s: Sea, t: Try): Sea {
  const other = t.id === s.tile ? s.other : s.tile, laid = lay(s, t.id, t.spot);
  return planted({ ...s, other }, laid.land, paidTo(s.houses, laid.paid), t.part);
}
function planted(s: Sea, land: Land, houses: House[], part: Part): Sea {
  if (part === null) return ended(s, land, houses);
  const seat = s.houses[s.turn]!.seat, t = land.map.at(-1)!;
  return ended(s, { map: land.map, banners: [...land.banners, { seat, tile: `${t.x},${t.y}`, part }] }, houses.map((h) => (h.seat === seat ? { ...h, left: h.left - 1 } : h)));
}
/** What the sea is worth to a seat: its points and prospects against the others'. */
function standing(s: Sea, seat: number, w: Weights): number {
  let of: (h: House) => number;
  if (!s.tile) { const last = lastCount(s); of = (h) => h.score + last.reduce((n, p) => n + (p.seat === h.seat ? p.points : 0), 0); }
  else { const rest = restOf(seenOf(s)), look = outlook(s, regions(s.map), rest, w); of = (h) => h.score + (look.get(h.seat) ?? 0) + inHand(h.left, rest, w); }
  const others = s.houses.filter((h) => h.seat !== seat).map(of);
  return of(s.houses.find((h) => h.seat === seat)!) - w.rival * Math.max(...others) - (w.all * others.reduce((a, b) => a + b, 0)) / others.length;
}
function on(s: Sea, turns: number, w: Weights): Sea {
  for (; turns > 0 && s.tile; turns--) {
    let best: Try | null = null;
    for (const t of moves(s, w)) if (!best || t.value > best.value) best = t;
    if (!best) break;
    s = played(s, best);
  }
  return s;
}
/** The tiles to come in some order: those of the current with its end last, then the others. */
function draws(v: Seen, random: () => number, hand: (string | null | undefined)[]): { river: string[]; pile: string[] } {
  const count = new Map([...LAND, ...RIVER].map((t) => [t.id, t.count]));
  for (const id of [...v.map.map((t) => t.id), ...hand]) if (id) count.set(id, count.get(id)! - 1);
  const mixed = (from: { id: string }[]) => {
    const all = from.flatMap((t) => Array<string>(Math.max(0, count.get(t.id)!)).fill(t.id));
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; }
    return all;
  };
  const river = v.map[0]?.id === "spring" ? mixed(RIVER).filter((id) => id !== "spring") : [];
  if (river.includes("lake")) { river.splice(river.indexOf("lake"), 1); river.push("lake"); }
  return { river, pile: mixed(LAND).slice(0, Math.max(0, v.pile - river.length - (v.other ? 1 : 0))) };
}

export function search(v: Seen, seat: number, random: () => number, d: Depth = DEPTH, w: Weights = WEIGHTS): Move | null {
  if (v.turn !== seat || (v.phase !== "lay" && v.phase !== "plant")) return null;
  const houses = v.houses.map((h) => ({ seat: h.seat, left: h.left, score: h.score })), turn = houses.findIndex((h) => h.seat === seat), turns = Math.round(d.rounds * houses.length);
  const base = { map: v.map, banners: v.banners, houses, turn, tile: v.tile, other: v.other ?? null };
  type Option = { move: Move; first: number; after: (s: Sea) => Sea };
  let options: Option[];
  if (v.phase === "lay") {
    const all = moves({ ...base, river: [], pile: Array<string>(Math.max(0, v.pile - (v.other ? 1 : 0))).fill("") }, w).sort((a, b) => b.value - a.value);
    options = all.filter((t) => t.value > all[0]!.value - d.within).slice(0, d.width).map((t) => ({ move: t.id === v.tile ? { name: "lay", payload: { ...t.spot, moves: v.moves } } : { name: "swap", payload: null }, first: t.value, after: (s) => played(s, t) }));
  } else {
    const land: Land = { map: v.map, banners: v.banners }, all = regions(v.map), rest = restOf(v);
    const plain = (part: Part) => bestPlant(v, land, all, seat, w, rest, part === null ? [] : v.choices.filter((c) => c.part === part), []);
    options = [{ move: { name: "pass", payload: null }, first: plain(null).value, after: (s) => planted(s, land, s.houses, null) }];
    if (houses[turn]!.left) for (const c of v.choices) options.push({ move: { name: "plant", payload: { part: c.part } }, first: options[0]!.first, after: (s) => planted(s, land, s.houses, c.part) });
    for (const tile of v.recalls) {
      const [x, y] = tile.split(",").map(Number) as [number, number], without = { map: v.map, banners: v.banners.filter((b) => !(b.seat === seat && b.tile === tile && b.part === "tower")) };
      options.push({ move: { name: "recall", payload: { tile } }, first: options[0]!.first, after: (s) => ended(s, without, paidTo(s.houses, [{ seat, points: towerWorth(sight(v.map, x, y)), back: 1 }])) });
    }
  }
  if (options.length < 2) return options[0]?.move ?? expert(v, seat, random, w);
  const sum = options.map(() => 0);
  for (let i = 0; i < d.draws; i++) {
    const next = draws(v, random, [v.phase === "lay" ? v.tile : null, v.other]);
    options.forEach((o, k) => (sum[k]! += standing(on(o.after({ ...base, ...next }), turns, w), seat, w)));
  }
  const value = options.map((o, k) => sum[k]! / d.draws + (v.phase === "lay" ? d.trust * o.first : 0));
  return options[value.indexOf(Math.max(...value))]!.move;
}
