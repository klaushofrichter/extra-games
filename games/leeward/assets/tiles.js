// Leeward's own tile set, for the rules (engine/tiles.ts) and for drawing it (assets/shape.js, assets/paint.js).
// A tile's rim has twelve slots, three per side, clockwise from the north side's west end: north 0 1 2, east 3 4 5,
// south 6 7 8, west 9 10 11. A part of the land holds slots: a town whole sides, a road or the river a side's middle, a
// meadow what is left. So a road parts the meadow beside it by itself; the river is water and parts nothing (E-309).
const N = [0, 1, 2], E = [3, 4, 5], S = [6, 7, 8], W = [9, 10, 11];
const town = (...sides) => ({ kind: "town", slots: sides.flat() });
const market = (...sides) => ({ ...town(...sides), market: true });
const road = (...slots) => ({ kind: "road", slots });
const river = (...slots) => ({ kind: "river", slots });
const meadow = (...slots) => ({ kind: "meadow", slots: slots.flat() });
const orchard = (...slots) => ({ ...meadow(...slots), orchard: true });
const tile = (id, count, parts, tower) => ({ id, count, parts, ...(tower ? { tower: true } : {}) });

/** The land: 72 tiles. */
export const LAND = [
  tile("hamlet", 5, [town(N), meadow(E, S, W)]),
  tile("watch", 2, [town(N), meadow(E, S, W)], true),
  tile("town-road", 3, [town(N), road(4, 10), meadow(3, 11), meadow(5, S, 9)]),
  tile("town-gate", 3, [town(N), road(7), meadow(E, 6), meadow(8, W)]),
  tile("twins", 2, [town(N), town(S), meadow(E, W)]),
  tile("elbow", 3, [town(N), town(E), meadow(S, W)]),
  tile("corner", 3, [town(N, E), meadow(S, W)]),
  tile("corner-market", 2, [market(N, E), meadow(S, W)]),
  tile("corner-road", 3, [town(N, E), road(7, 10), meadow(6, 11), meadow(8, 9)]),
  tile("corner-orchard", 2, [town(N, E), orchard(S, W)]),
  tile("span", 2, [town(N, S), meadow(E), meadow(W)]),
  tile("span-market", 1, [market(N, S), meadow(E), meadow(W)]),
  tile("bay", 3, [town(N, E, W), meadow(S)]),
  tile("bay-gate", 2, [market(N, E, W), road(7), meadow(6), meadow(8)]),
  tile("great-market", 1, [market(N, E, S, W)]),
  tile("bend-east", 2, [town(N), road(4, 7), meadow(3, 8, W), meadow(5, 6)]),
  tile("bend-west", 2, [town(N), road(7, 10), meadow(E, 6, 11), meadow(8, 9)]),
  tile("town-fork", 2, [town(N), road(4), road(7), road(10), meadow(3), meadow(11), meadow(5, 6), meadow(8, 9)]),
  tile("way", 4, [road(1, 7), meadow(2, E, 6), meadow(0, W, 8)]),
  tile("way-orchard", 2, [road(1, 7), orchard(2, E, 6), meadow(0, W, 8)]),
  tile("bend", 5, [road(7, 10), meadow(N, E, 6, 11), meadow(8, 9)]),
  tile("bend-orchard", 2, [road(7, 10), orchard(N, E, 6, 11), meadow(8, 9)]),
  tile("fork", 3, [road(4), road(7), road(10), meadow(N, 3, 11), meadow(5, 6), meadow(8, 9)]),
  tile("crossroads", 2, [road(1), road(4), road(7), road(10), meadow(2, 3), meadow(5, 6), meadow(8, 9), meadow(0, 11)]),
  tile("orchard", 3, [orchard(N, E, S, W)]),
  tile("tower", 4, [meadow(N, E, S, W)], true),
  tile("tower-road", 4, [road(7), meadow(N, E, 6, 8, W)], true),
];

/** The river, laid first: the spring, ten stretches in any order, and the lake it ends in. */
const RIVER_NOW = [
  tile("spring", 1, [river(7), meadow(N, E, 6, 8, W)]),
  tile("reach", 2, [river(1, 7), meadow(0, 2, E, 6, 8, W)]),
  tile("reach-orchard", 1, [river(1, 7), orchard(0, 2, E, 6, 8, W)]),
  tile("river-bend", 2, [river(7, 10), meadow(N, E, 6, 8, 9, 11)]),
  tile("bridge", 2, [river(1, 7), road(4, 10), meadow(0, 2, 3, 11), meadow(5, 6, 8, 9)]),
  tile("river-towns", 1, [river(1, 7), town(E), town(W), meadow(0, 2, 6, 8)]),
  tile("river-hamlet", 1, [river(7, 10), town(N), meadow(E, 6, 8, 9, 11)]),
  tile("river-corner", 1, [river(7, 10), town(N, E), meadow(6, 8, 9, 11)]),
  tile("lake", 1, [river(1), meadow(0, 2, E, S, W)]),
];
const RIVER_OLD = [
  tile("spring", 1, [river(7), meadow(N, E, 6, 8, W)]),
  tile("reach", 2, [river(1, 7), meadow(2, E, 6), meadow(0, W, 8)]),
  tile("reach-orchard", 1, [river(1, 7), orchard(2, E, 6), meadow(0, W, 8)]),
  tile("river-bend", 2, [river(7, 10), meadow(N, E, 6, 11), meadow(8, 9)]),
  tile("bridge", 2, [river(1, 7), road(4, 10), meadow(2, 3), meadow(5, 6), meadow(8, 9), meadow(0, 11)]),
  tile("river-towns", 1, [river(1, 7), town(E), town(W), meadow(2), meadow(6), meadow(0), meadow(8)]),
  tile("river-hamlet", 1, [river(7, 10), town(N), meadow(E, 6, 11), meadow(8, 9)]),
  tile("river-corner", 1, [river(7, 10), town(N, E), meadow(6, 11), meadow(8, 9)]),
  tile("lake", 1, [river(1), meadow(0, 2, E, S, W)]),
];
export const RIVER = globalThis.process?.env.FISH === "old" ? RIVER_OLD : RIVER_NOW;
export const TILES = new Map([...LAND, ...RIVER].map((t) => [t.id, t]));
