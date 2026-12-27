// A whole map laid by chance: for the tests and the study of its size (scripts/leeward-map-study.ts).
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { at, riverSpots, SIDES, spots, type Placed, type Spot } from "../games/leeward/engine/map.ts";
import { LAND, RIVER, type Tile } from "../games/leeward/engine/tiles.ts";

/** `typical` likes places with several neighbours, as people do; `random` takes any; `long` pushes one way. */
export type Way = "typical" | "random" | "long";
export function grow(seed: number, way: Way, along = true): { map: Placed[]; left: number } {
  const random = createRng(seed);
  const pile = (tiles: Tile[]) => {
    const a = tiles.flatMap((t) => Array<string>(t.count).fill(t.id));
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    return a;
  };
  const river = pile(RIVER).filter((id) => id !== "spring" && id !== "lake");
  const map: Placed[] = [];
  let left = 0;
  for (const id of ["spring", ...river, "lake", ...pile(LAND)]) {
    const open: Spot[] = map.length && map.length < 12 ? riverSpots(map, id) : spots(map, id);
    if (!open.length) { left++; continue; }
    const taken = new Set(map.map((t) => at(t.x, t.y)));
    const near = (s: Spot) => SIDES.filter(([dx, dy]) => taken.has(at(s.x + dx, s.y + dy))).length;
    const w = open.map((s) => (way === "typical" ? near(s) ** 2.2 : way === "long" ? 1.35 ** Math.abs(s.x) : 1));
    let z = random() * w.reduce((a, b) => a + b, 0);
    map.push({ ...(open.find((_, i) => (z -= w[i]!) <= 0) ?? open[0]!), id, ...(id === "spring" ? { turn: along ? (seed % 2 ? 1 : 3) : 0 } : {}) });
  }
  return { map, left };
}
