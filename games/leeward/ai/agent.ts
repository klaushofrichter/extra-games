// The AI players. They see what everyone sees (the seat's view) and weigh every place for the tile and every banner: the
// points at once, what their open holdings may still bring, and what that leaves the others.
import { at, FULL_SIGHT, regions, sight, type Region, type Spot } from "../engine/map.ts";
import { choices, lay, PAY, settle, towerWorth, worth, type Banner, type Choice, type Land } from "../engine/land.ts";

export type Level = "easy" | "clever" | "expert";
/** What a player likes: how much more (or less) it expects of each kind of place, and how much it cares about the others. */
export type Style = "balanced" | "islander" | "builder" | "keeper" | "fisher" | "rival";
export type Taste = { town: number; road: number; tower: number; meadow: number; care: number };
export const STYLES: Record<Style, Taste> = {
  balanced: { town: 1, road: 1, tower: 1, meadow: 1, care: 1 },
  // A strong liking costs games (scripts/leeward-styles.ts): these lean, and stay as strong as the others.
  islander: { town: 1.18, road: 0.95, tower: 0.95, meadow: 0.95, care: 1 },
  builder: { town: 0.95, road: 1.2, tower: 0.95, meadow: 0.95, care: 1 },
  keeper: { town: 0.95, road: 0.95, tower: 1.3, meadow: 0.95, care: 1 },
  fisher: { town: 0.95, road: 0.95, tower: 1, meadow: 1.22, care: 1 },
  rival: { town: 1, road: 1, tower: 1, meadow: 1, care: 2 },
};
export interface Seen { phase: string; turn: number; tile: string | null; aim?: Spot | null; other?: string | null; /** Tiles that fitted nowhere and were put aside. */ gone?: string[]; otherPlaces?: { x: number; y: number; turns: number[] }[]; places: { x: number; y: number; turns: number[] }[]; map: Land["map"]; banners: Banner[]; houses: { seat: number; left: number; score: number }[]; pile: number; choices: Choice[]; recalls: string[]; moves: number }
export type Move = { name: "lay"; payload: Spot & { moves: number } } | { name: "plant"; payload: { part: number | "tower" } } | { name: "recall"; payload: { tile: string } } | { name: "pass"; payload: null } | { name: "swap"; payload: Spot | null };

/** Which region a part of a tile belongs to; kept for the land that is weighed for every player. */
const places = new WeakMap<Region[], Map<string, Region>>();
function placesOf(all: Region[]): Map<string, Region> {
  let m = places.get(all);
  if (!m) places.set(all, (m = new Map(all.flatMap((r) => r.parts.map((p) => [`${p.tile}#${p.part}`, r] as const)))));
  return m;
}

/** What a house may expect from its banners on the land as it lies. `rest`: turns each house still has. */
function outlook(land: Land, all: Region[], seat: number, rest: number, taste: Taste): number {
  let sum = 0;
  const mine = new Set<Region>(), where = placesOf(all);
  for (const b of land.banners) if (b.seat === seat && b.part !== "tower") mine.add(where.get(`${b.tile}#${b.part}`)!);
  for (const r of all) {
    if (!mine.has(r)) continue;
    const now = worth(r, all, false);
    if (r.kind === "meadow") { sum += taste.meadow * (now + (r.open ? Math.min(rest, 10) * 0.09 * PAY.meadow : 0)); continue; }
    // Open sides (three slots each for a town, one for a road) make it less likely to be closed in time.
    const gaps = r.kind === "town" ? r.open / 3 : r.open;
    const chance = Math.min(1, rest / (2 + 2 * gaps)) * (r.kind === "town" ? 0.78 : 0.86) ** gaps;
    sum += taste[r.kind as "town" | "road"] * (now + chance * (worth(r, all, true) - now + 1.5));
  }
  for (const b of land.banners) {
    if (b.seat !== seat || b.part !== "tower") continue;
    const [x, y] = b.tile.split(",").map(Number) as [number, number], seen = sight(land.map, x, y);
    // Where nothing lies yet, there is still a chance to see it.
    sum += taste.tower * (towerWorth(seen) + Math.min(1, rest / 9) * (towerWorth(FULL_SIGHT) - towerWorth(seen)) * (0.25 + 0.07 * seen));
  }
  return sum;
}

/** What a banner in hand is worth: much when it is one of the last, little when the game ends. */
const inHand = (left: number, rest: number) => Math.min(left, rest + 1) * (left <= 1 ? 2.4 : left <= 3 ? 1.7 : 1.1) * Math.min(1, rest / 8);

function value(v: Seen, land: Land, all: Region[], seat: number, gained: Map<number, number>, left: Map<number, number>, level: Level, taste: Taste): number {
  const rest = v.pile / v.houses.length;
  const of = (s: number) => (gained.get(s) ?? 0) + outlook(land, all, s, rest, s === seat ? taste : STYLES.balanced) + inHand(left.get(s)!, rest);
  if (level === "easy") return of(seat);
  const others = v.houses.filter((h) => h.seat !== seat).map((h) => h.score + of(h.seat));
  // What it takes from one house helps all the others, too: worth less the more houses there are.
  const care = taste.care / v.houses.length;
  return of(seat) - care * (0.7 * Math.max(...others, 0) + (0.5 * others.reduce((a, b) => a + b, 0)) / Math.max(1, others.length));
}

/** The best banner for a tile just laid: its value, and which part (null: none). */
function bestPlant(v: Seen, land: Land, all: Region[], seat: number, level: Level, taste: Taste, open: Choice[], before: { seat: number; points: number; back: number }[]) {
  let best = { value: -Infinity, part: null as number | "tower" | null };
  const mine = v.houses.find((h) => h.seat === seat)!.left;
  for (const part of [null, ...(mine ? open.map((c) => c.part) : [])]) {
    const t = land.map.at(-1)!;
    const with_ = part === null ? land : { map: land.map, banners: [...land.banners, { seat, tile: at(t.x, t.y), part }] };
    const done = settle(with_, all), gained = new Map<number, number>(), left = new Map(v.houses.map((h) => [h.seat, h.left]));
    if (part !== null) left.set(seat, mine - 1);
    for (const p of [...before, ...done.paid]) {
      gained.set(p.seat, (gained.get(p.seat) ?? 0) + p.points);
      left.set(p.seat, left.get(p.seat)! + p.back);
    }
    const x = value(v, done.land, all, seat, gained, left, level, taste);
    if (x > best.value) best = { value: x, part };
  }
  return best;
}

export function choose(v: Seen, seat: number, random: () => number, level: Level, style: Style = "balanced"): Move | null {
  if (v.turn !== seat) return null;
  const land: Land = { map: v.map, banners: v.banners }, taste = STYLES[style] ?? STYLES.balanced;
  if (v.phase === "plant") {
    const all = regions(v.map), best = bestPlant(v, land, all, seat, level, taste, v.choices, []);
    // Calling a tower's banner home: when it is needed more elsewhere.
    if (best.part === null && level === "clever" && !v.houses.find((h) => h.seat === seat)!.left) {
      const near = v.recalls.map((tile) => ({ tile, seen: sight(v.map, ...(tile.split(",").map(Number) as [number, number])) })).sort((a, b) => b.seen - a.seen)[0];
      if (near && near.seen >= 4 && v.pile > v.houses.length * 2) return { name: "recall", payload: { tile: near.tile } };
    }
    return best.part === null ? { name: "pass", payload: null } : { name: "plant", payload: { part: best.part } };
  }
  if (v.phase !== "lay" || !v.tile) return null;
  let best: { value: number; spot: Spot; other: boolean } | null = null;
  for (const [id, places] of [[v.tile, v.places], [v.other, v.otherPlaces ?? []]] as const) if (id) for (const p of places) {
    // Taking the open tile must bring more than laying one's own; two tiles of a kind are the same choice (E-333).
    const other = places !== v.places;
    if (other && id === v.tile) break;
    for (const turn of p.turns) {
      const spot = { x: p.x, y: p.y, turn }, laid = lay(land, id, spot);
      const x = bestPlant(v, laid.land, laid.all, seat, level, taste, choices(laid.land, laid.all), laid.paid).value + random() * (level === "easy" ? 5 : 0.3) - (other ? (level === "easy" ? 5 : 0.8) : 0);
      if (!best || x > best.value) best = { value: x, spot, other };
    }
  }
  if (best?.other) return { name: "swap", payload: null };
  return best && { name: "lay", payload: { ...best.spot, moves: v.moves } };
}
