// The shapes on the tiles: islands (`town`), bridges (`road`), the current (`river`), and where flags stand. The painter
// (paint.js) draws the laid tiles from these as one picture. In the rules and here, the parts keep their first names: a
// town is an island, a road a bridge, a tower a lighthouse, a meadow a fishing ground, an orchard a shoal, the river the
// current (E-284).
import { TILES } from "./tiles.js";

const S = 120, C = S / 2;
const quarter = ([x, y], k) => { for (let i = 0; i < k; i++) [x, y] = [S - y, x]; return [x, y]; };
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const bulge = (t, p = 0.62) => Math.sin(Math.PI * t) ** p;

/** The outline of a town over whole sides, and the part of it that is wall (not the tile's rim). */
function townShape(sides) {
  const shapes = {
    "0": { rim: [[0, 0], [S, 0]], wall: curve(18, (t) => [S - S * t, 41 * bulge(t)]) },
    "0,1": { rim: [[0, 0], [S, 0], [S, S]], wall: curve(22, (t) => [S - S * t + 9 * bulge(t), S - S * t - 9 * bulge(t)]) },
    "0,2": { rim: [[0, 0], [S, 0]], wall: curve(16, (t) => [S - 27 * bulge(t), S * t]), far: [[S, S], [0, S]], wall2: curve(16, (t) => [27 * bulge(t), S - S * t]) },
    "0,1,3": { rim: [[0, S], [0, 0], [S, 0], [S, S]], wall: curve(18, (t) => [S - S * t, S - 33 * bulge(t)]) },
    "0,1,2,3": { rim: [[0, 0], [S, 0], [S, S], [0, S]], wall: [] },
  };
  for (const [key, s] of Object.entries(shapes))
    for (let k = 0; k < 4; k++) {
      const turned = key.split(",").map((n) => (Number(n) + k) % 4).sort().join();
      if (turned !== [...sides].sort().join()) continue;
      const q = (pts) => (pts ?? []).map((p) => quarter(p, k));
      return { area: q([...s.rim, ...s.wall, ...(s.far ?? []), ...(s.wall2 ?? [])]), walls: [q(s.wall), q(s.wall2)].filter((w) => w.length) };
    }
  throw new Error(`no town over the sides ${sides}`);
}
const inside = ([x, y], poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
const near = ([x, y], pts) => Math.min(...pts.map(([a, b]) => Math.hypot(a - x, b - y)), Infinity);
const mid = (slot) => [[C, 0], [S, C], [C, S], [0, C]][Math.floor(slot / 3)];
/** Where a slot meets the rim. */
export const rim = (slot) => quarter([20 + 40 * (slot % 3), 0], Math.floor(slot / 3));

/** A road's or river's course: through the middle, or from the rim to a town, a tower or the crossing. */
function course(part, tile, sway) {
  const ends = part.slots.map(mid);
  if (ends.length === 2) {
    const [a, b] = ends, straight = a[0] === b[0] || a[1] === b[1];
    return curve(20, (t) => {
      const q = (1 - t) ** 2, m = 2 * t * (1 - t), e = t * t;
      const w = straight ? 1.3 * sway * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) : 0; // straight over the rims
      return [q * a[0] + m * C + e * b[0] + (a[0] === b[0] ? w : 0), q * a[1] + m * C + e * b[1] + (a[1] === b[1] ? w : 0)];
    });
  }
  const [a] = ends, alone = tile.parts.filter((p) => p.kind === part.kind).length === 1;
  const stop = tile.tower ? 0.62 : alone && part.kind === "road" && tile.parts.some((p) => p.kind === "town") ? 1.25 : 1;
  const all = curve(14, (t) => [a[0] + (C - a[0]) * t * stop, a[1] + (C - a[1]) * t * stop]);
  const towns = tile.parts.filter((p) => p.kind === "town").map((p) => townShape(sidesOf(p)).area);
  return all.filter((p) => !towns.some((t) => inside(p, t)));
}
const sidesOf = (p) => [...new Set(p.slots.map((s) => Math.floor(s / 3)))];

export function layout(tile) {
  const sway = tile.id.includes("way") || tile.id.startsWith("reach") ? 7 : 0;
  const towns = tile.parts.map((p) => (p.kind === "town" ? townShape(sidesOf(p)) : null));
  const lines = tile.parts.map((p) => (p.kind === "road" || p.kind === "river" ? course(p, tile, p.kind === "river" && tile.id === "bridge" ? 0 : sway) : null));
  return { towns, lines };
}

/** The spot on each part where a banner stands, in the tile's own 120 × 120: well inside its part, clear of the rest. */
const spotsOf = new Map();
export function anchors(id) {
  if (spotsOf.has(id)) return spotsOf.get(id);
  const tile = TILES.get(id), { towns, lines } = layout(tile), out = { tower: [C, C] };
  const taken = [...lines.filter(Boolean).flat(), ...towns.filter(Boolean).flatMap((t) => t.walls.flat()), ...(tile.tower ? [[C, C]] : []), ...(id === "lake" || id === "spring" ? curve(12, (t) => [C + (id === "lake" ? 34 : 14) * Math.cos(6.283 * t), C + 4 + (id === "lake" ? 28 : 14) * Math.sin(6.283 * t)]) : [])];
  tile.parts.forEach((p, i) => {
    if (lines[i]) return void (out[i] = lines[i][Math.floor(lines[i].length * (lines[i].length > 16 ? 0.5 : 0.35))]);
    let best = null;
    for (let x = 14; x <= S - 14; x += 4)
      for (let y = 14; y <= S - 14; y += 4) {
        if (id === "lake" && Math.hypot(x - C, (y - C - 4) * 1.15) < 36) continue;
        if (id === "reach-orchard" && x < C) continue; // its fish swim east of the current, as on its picture
        const here = towns[i] ? inside([x, y], towns[i].area) : !towns.some((t) => t && inside([x, y], t.area));
        if (!here) continue;
        if (!towns[i]) {
          // A meadow's own land: the nearest rim that isn't a town's belongs to it.
          const slot = [...Array(12).keys()].filter((s) => tile.parts.find((q) => q.slots.includes(s)).kind === "meadow").sort((a, b) => Math.hypot(rim(a)[0] - x, rim(a)[1] - y) - Math.hypot(rim(b)[0] - x, rim(b)[1] - y))[0];
          if (!p.slots.includes(slot)) continue;
        }
        const room = Math.min(near([x, y], taken), 30) - Math.hypot(x - C, y - C) * 0.08;
        if (!best || room > best.room) best = { room, at: [x, y] };
      }
    out[i] = best?.at ?? rim(p.slots[0]).map((v) => Math.min(S - 12, Math.max(12, v)));
  });
  spotsOf.set(id, out);
  return out;
}

/** The picture of a single tile, as in the hand (made by scripts/leeward-tile-pictures.py). */
export const tileUrl = (id) => `/games/leeward/assets/tiles/${id}.webp`;

/**
 * A tile that is not in the game, for the picture at the end: its four sides, clockwise from the north, as letters
 * (t: island, r: bridge, m: water, w: the current). Returns its name.
 */
export function define(sides) {
  const id = sides.startsWith("any-") ? sides : `any-${sides}`;
  if (TILES.has(id)) return id;
  const on = (k) => [0, 1, 2, 3].filter((s) => id[4 + s] === k), roads = on("r").map((s) => 3 * s + 1), flow = on("w").map((s) => 3 * s + 1);
  const parts = on("t").map((s) => ({ kind: "town", slots: [3 * s, 3 * s + 1, 3 * s + 2] }));
  if (roads.length === 2) parts.push({ kind: "road", slots: roads }); else for (const r of roads) parts.push({ kind: "road", slots: [r] });
  if (flow.length) parts.push({ kind: "river", slots: flow });
  const rest = [...Array(12).keys()].filter((s) => !parts.some((p) => p.slots.includes(s)));
  if (rest.length) parts.push({ kind: "meadow", slots: rest });
  TILES.set(id, { id, count: 0, parts, ...(roads.length === 1 && id[4 + ((roads[0] - 1) / 3 + 2) % 4] !== "t" ? { pier: true } : {}) });
  return id;
}

// ---------- the laid map ----------
/** Everything wanders a little off the grid, the same way everywhere, so that the coast doesn't look cut from tiles. */
const G = (() => { let a = 77; const g = new Float32Array(65536); for (let i = 0; i < g.length; i++) { a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9; g[i] = ((a ^ (a >>> 13)) >>> 0) / 2 ** 32; } return g; })();
/** Smooth noise from 0 to 1. */
export function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), a = X & 255, b = (X + 1) & 255, c = (Y & 255) << 8, d = ((Y + 1) & 255) << 8;
  let u = x - X, v = y - Y;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (G[c + a] * (1 - u) + G[c + b] * u) * (1 - v) + (G[d + a] * (1 - u) + G[d + b] * u) * v;
}
export function fbm(x, y, o = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; a *= 0.5; }
  return s / (1 - 0.5 ** o);
}
export const warp = ([x, y]) => [x + 0.22 * (noise(x * 1.1 + 40, y * 1.1) - 0.5), y + 0.22 * (noise(x * 1.1, y * 1.1 + 90) - 0.5)];

/** A point of a tile's own 120 × 120 on the map; a laid tile's middle is its x, y. */
export function place(t, [x, y]) {
  x = x / S - 0.5; y = y / S - 0.5;
  for (let i = 0; i < t.turn; i++) [x, y] = [-y, x];
  return [t.x + x, t.y + y];
}
const at = (x, y) => `${x},${y}`;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** Which parts of all tiles belong together, and whether they are closed: for each tile, by part, { id, open }. */
export function holdings(map) {
  for (const t of map) if (!TILES.has(t.id)) define(t.id);
  const by = new Map(map.map((t) => [at(t.x, t.y), t])), up = new Map(), open = new Set();
  const find = (k) => { while (up.get(k) !== k) k = up.get(k); return k; };
  const part = (t, slot) => `${at(t.x, t.y)}#${TILES.get(t.id).parts.findIndex((p) => p.slots.includes((slot - 3 * t.turn + 12) % 12))}`;
  for (const t of map) TILES.get(t.id).parts.forEach((_, i) => up.set(`${at(t.x, t.y)}#${i}`, `${at(t.x, t.y)}#${i}`));
  const bare = [];
  for (const t of map) for (let slot = 0; slot < 12; slot++) {
    const s = Math.floor(slot / 3), n = by.get(at(t.x + STEP[s][0], t.y + STEP[s][1])), mine = part(t, slot);
    if (n) up.set(find(mine), find(part(n, 3 * ((s + 2) % 4) + 2 - (slot % 3)))); else bare.push(mine);
  }
  for (const k of bare) open.add(find(k));
  return new Map(map.map((t) => [at(t.x, t.y), TILES.get(t.id).parts.map((_, i) => { const id = find(`${at(t.x, t.y)}#${i}`); return { id, open: open.has(id) }; })]));
}
/** The course of a bridge or the current on a tile; a bridge's end goes on under the beach or to its lighthouse. */
export function ways(id) {
  if (known.has(id)) return known.get(id);
  const tile = TILES.get(id), { towns, lines } = layout(tile), areas = towns.filter(Boolean).map((t) => t.area);
  const out = lines.map((line, i) => {
    const p = tile.parts[i];
    if (!line || p.slots.length > 1) return line;
    const a = mid(p.slots[0]), stop = tile.tower ? 0.8 : tile.pier ? 1 : tile.parts.filter((q) => q.kind === p.kind).length > 1 || !areas.length ? 1 : 1.7, all = [];
    for (let k = 0, into = 0; k <= 40 && into < 7; k++) {
      const q = [a[0] + ((C - a[0]) * stop * k) / 40, a[1] + ((C - a[1]) * stop * k) / 40];
      if (areas.some((z) => inside(q, z))) into++;
      all.push(q);
    }
    return all;
  });
  const made = { towns, lines: out };
  known.set(id, made);
  return made;
}
const known = new Map();
/** Bridges that meet, or one that ends, at a jetty in the middle of a tile. */
export const meets = (id) => TILES.get(id).pier || TILES.get(id).parts.filter((p) => p.kind === "road" && p.slots.length === 1).length > 1;
