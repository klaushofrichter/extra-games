// The land with its banners: laying a tile, holdings that grow together, what a closed place pays, the last count. Works
// on what everyone sees, so the AI players use it, too.
import { at, FULL_SIGHT, inSight, regions, sight, type Placed, type Region, type Spot } from "./map.ts";
import { TILES, type Kind } from "./tiles.ts";

/** A banner on a part of a tile (its number in the tile's list), or on its tower. */
export interface Banner { seat: number; tile: string; part: number | "tower" }
export interface Land { map: Placed[]; banners: Banner[] }
export type Source = "town" | "road" | "tower" | "meadow" | "joined";
/** Points for a house, the tile to show them at, and what they are for, in words. */
export interface Paid { seat: number; points: number; source: Source; tile: string; back: number; why: string; /** Tiles of the place. */ size: number; shared?: boolean; /** The place, and the flags that earned it. */ tiles: string[]; flags: Banner[] }

/** What everything pays, in one place; scripts/leeward-balance.ts tries other numbers. */
export const PAY = {
  /** A tile of a closed town, and each market in it; half of both when the land is done. */
  town: 2,
  /** A tile of a road, and each town on the way of a closed one. */
  road: 1, roadTown: 2,
  /** Each tile a tower sees. */
  tower: 2,
  /** Each tower and each orchard in a meadow. */
  meadow: 2,
};

const on = (r: Region, b: Banner) => b.part !== "tower" && r.parts.some((p) => p.tile === b.tile && p.part === b.part);
export const held = (land: Land, r: Region) => land.banners.filter((b) => on(r, b));

/** What a region pays: closed during the game, or for what stands at the end. */
export function worth(r: Region, all: Region[], closed: boolean): number {
  if (r.kind === "town") return (closed ? PAY.town : PAY.town / 2) * (r.tiles.length + r.markets);
  if (r.kind === "road") {
    if (!closed) return PAY.road * r.tiles.length;
    const towns = all.filter((o) => o.kind === "town" && o.tiles.some((t) => r.tiles.includes(t))).length;
    return PAY.road * r.tiles.length + PAY.roadTown * towns;
  }
  if (r.kind === "meadow") return PAY.meadow * (r.towers + r.orchards);
  return 0;
}
const words = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
const both = (a: string[]) => a.filter((x) => !x.startsWith("0 ")).join(" and ");
/** Why a region pays what `worth` says. */
function why(r: Region, all: Region[], closed: boolean, shared: boolean): string {
  const what = `${{ town: "Island", road: "Bridge", meadow: "Fishing ground", river: "" }[r.kind]}${closed ? " finished" : r.kind === "meadow" ? "" : r.open ? " not finished" : ""}${shared ? ", shared" : ""}`;
  if (r.kind === "town") return `${what}: ${both([words(r.tiles.length, "tile"), words(r.markets, "market")])}, ${words(closed ? PAY.town : PAY.town / 2, "point")} each`;
  if (r.kind === "road") {
    const towns = closed ? (worth(r, all, true) - PAY.road * r.tiles.length) / PAY.roadTown : 0;
    return `${what}: ${words(r.tiles.length, "tile")}${towns ? `, and ${PAY.roadTown} points for ${towns === 1 ? "the island" : `each of ${towns} islands`} on its way` : ""}`;
  }
  return r.towers + r.orchards ? `${what}: ${both([words(r.towers, "lighthouse"), words(r.orchards, "shoal")])}, ${PAY.meadow} points each` : `${what}: no lighthouse and no shoal in it`;
}
/** One that sees all its tiles is never cashed in by hand (E-329). */
export const whyTower = (seen: number) => seen === FULL_SIGHT ? `Lighthouse complete, cashed in automatically: it sees all ${words(seen, "tile")}, ${PAY.tower} points each` : `Lighthouse: it sees ${words(seen, "tile")}, ${PAY.tower} points each`;
/** What a tower pays that sees so many tiles. */
export const towerWorth = (seen: number) => PAY.tower * seen;

/**
 * Lay a tile. Where holdings of several houses have grown together, the house with the most banners there takes the
 * whole; the others get theirs back with a point each. Houses with equally many share it.
 */
export function lay(land: Land, id: string, s: Spot): { land: Land; all: Region[]; paid: Paid[] } {
  const map = [...land.map, { x: s.x, y: s.y, id, turn: s.turn }], tile = at(s.x, s.y);
  const all = regions(map), paid: Paid[] = [];
  let banners = land.banners;
  for (const r of all) {
    if (!r.tiles.includes(tile)) continue;
    const here = banners.filter((b) => on(r, b)), n = new Map<number, number>();
    for (const b of here) n.set(b.seat, (n.get(b.seat) ?? 0) + 1);
    if (n.size < 2) continue;
    const most = Math.max(...n.values());
    for (const [seat, k] of n) if (k < most) paid.push({ seat, points: k, source: "joined", tile, back: k, why: `Outnumbered: ${words(k, "flag")} sent home, 1 point each`, size: r.tiles.length, tiles: r.tiles, flags: here.filter((b) => b.seat === seat) });
    banners = banners.filter((b) => !on(r, b) || n.get(b.seat) === most);
  }
  return { land: { map, banners }, all, paid };
}

export interface Choice { part: number | "tower"; kind: Kind | "tower" }
/** Where a banner may be planted on the tile just laid: any part whose whole region nobody holds, each region once. */
export function choices(land: Land, all: Region[]): Choice[] {
  const t = land.map.at(-1)!, tile = at(t.x, t.y), out: Choice[] = [], seen = new Set<Region>();
  TILES.get(t.id)!.parts.forEach((p, part) => {
    if (p.kind === "river") return;
    const r = all.find((x) => x.parts.some((q) => q.tile === tile && q.part === part))!;
    if (seen.has(r)) return; // parts of the tile that meet again beyond it are one place
    seen.add(r);
    if (!land.banners.some((b) => on(r, b))) out.push({ part, kind: p.kind });
  });
  if (TILES.get(t.id)!.tower) out.push({ part: "tower", kind: "tower" });
  return out;
}

/** Pay what is closed: towns and roads with no open side, towers that miss nothing. The banners go home. */
export function settle(land: Land, all: Region[]): { land: Land; paid: Paid[] } {
  const paid: Paid[] = [];
  let banners = land.banners;
  const pay = (here: Banner[], points: number, source: Source, tile: string, why: string, tiles: string[]) => {
    const shared = new Set(here.map((b) => b.seat)).size > 1;
    for (const seat of new Set(here.map((b) => b.seat))) paid.push({ seat, points, source, tile, back: here.filter((b) => b.seat === seat).length, why, size: source === "tower" ? 1 : tiles.length, tiles, flags: here, ...(shared ? { shared } : {}) });
    banners = banners.filter((b) => !here.includes(b));
  };
  for (const r of all) {
    if ((r.kind !== "town" && r.kind !== "road") || r.open) continue;
    const here = banners.filter((b) => on(r, b));
    if (here.length) pay(here, worth(r, all, true), r.kind, here[0]!.tile, why(r, all, true, new Set(here.map((b) => b.seat)).size > 1), r.tiles);
  }
  for (const b of banners.filter((x) => x.part === "tower")) {
    const [x, y] = b.tile.split(",").map(Number) as [number, number];
    if (sight(land.map, x, y) === FULL_SIGHT) pay([b], towerWorth(FULL_SIGHT), "tower", b.tile, whyTower(FULL_SIGHT), inSight(land.map, x, y));
  }
  return { land: { map: land.map, banners }, paid };
}

/** What every banner still standing brings when the last tile is laid. */
export function lastCount(land: Land, all = regions(land.map)): Paid[] {
  const paid: Paid[] = [];
  for (const r of all) {
    const here = land.banners.filter((b) => on(r, b));
    for (const seat of new Set(here.map((b) => b.seat))) {
      const mine = here.filter((b) => b.seat === seat);
      paid.push({ seat, points: worth(r, all, false), source: r.kind as Source, tile: mine[0]!.tile, back: mine.length, why: why(r, all, false, mine.length < here.length), size: r.tiles.length, tiles: r.tiles, flags: here, ...(mine.length < here.length ? { shared: true } : {}) });
    }
  }
  for (const b of land.banners) {
    if (b.part !== "tower") continue;
    const [x, y] = b.tile.split(",").map(Number) as [number, number];
    const seen = sight(land.map, x, y);
    paid.push({ seat: b.seat, points: towerWorth(seen), source: "tower", tile: b.tile, back: 1, why: whyTower(seen), size: 1, tiles: inSight(land.map, x, y), flags: [b] });
  }
  return paid;
}
