// The end: the sea grows on over the holes and round the land, so that the winner stands before a finished picture; beyond
// lies open water without tiles (life.js, mapview.js). Mostly sea, so that what was charted stays the main thing (Klaus).
// Only for the eye: these tiles belong to no game. The same map always gets the same picture.
import { define } from "./shape.js";
import { TILES } from "./tiles.js";

const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]], at = (x, y) => `${x},${y}`;
/** A number from 0 to 1 for a place, always the same. */
function dice(x, y, seed) { let a = Math.imul(x + 811, 73856093) ^ Math.imul(y + 419, 19349663) ^ Math.imul(seed + 1, 83492791); a = Math.imul(a ^ (a >>> 15), 2246822519); a = Math.imul(a ^ (a >>> 13), 3266489917); return ((a ^ (a >>> 16)) >>> 0) / 2 ** 32; }
const own = new Map();
/** What the sides of a tile show, one letter each: t(own), r(oad), m(eadow), w(ater that flows). */
function sides(id, turn) {
  if (!own.has(id)) own.set(id, [0, 1, 2, 3].map((s) => ({ town: "t", road: "r", meadow: "m", river: "w" })[TILES.get(id).parts.find((p) => p.slots.includes(3 * s + 1)).kind]));
  const o = own.get(id);
  return [0, 1, 2, 3].map((s) => o[(s - turn + 4) % 4]);
}
// How often each kind comes: open water most, then small islands and shoals; no lighthouses, those belong to the game (Klaus).
const OPEN = define("mmmm");
const LIKE = { [OPEN]: 13, orchard: 3.2, [define("rmmm")]: 0.3, hamlet: 8, elbow: 2, twins: 2, corner: 4, "corner-orchard": 1.5, "corner-market": 0.8, bay: 1.2, span: 0.8, "great-market": 0.5, way: 1.2, "way-orchard": 0.8, bend: 1.2, "bend-orchard": 0.8, "town-gate": 3, "town-road": 0.6 };

/** How far land may be added on each side, so that the whole picture still fits the board: one tile above and below, more to the
 *  sides, where there is room. `quarter`: how the map lies. */
export function rimOf(map, quarter) {
  const xs = map.map((t) => t.x), ys = map.map((t) => t.y), [w, h] = quarter % 2 ? [1, 3] : [3, 1];
  return { x0: Math.min(...xs) - w, y0: Math.min(...ys) - h, x1: Math.max(...xs) + w, y1: Math.max(...ys) + h };
}
/** The outermost tiles with something on them, the added ones too: an island or a bridge has to show whole. */
export function landOf(map, fill) {
  const all = [...map, ...fill.filter((t) => t.id !== OPEN)], xs = all.map((t) => t.x), ys = all.map((t) => t.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
/**
 * @param {{ x: number, y: number, id: string, turn: number }[]} map
 * @param {number} reach  how far from the land places are filled, in tiles; what lies beyond is open water
 * @param {{ x0: number, y0: number, x1: number, y1: number }} [rim]  and no farther than this
 * @returns the tiles for every empty place there, from the land outwards
 */
export function complete(map, reach, rim) {
  const near = new Set(), r = Math.ceil(reach);
  for (const t of map) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy) <= reach && (!rim || (t.x + dx >= rim.x0 && t.x + dx <= rim.x1 && t.y + dy >= rim.y0 && t.y + dy <= rim.y1))) near.add(at(t.x + dx, t.y + dy));
  const by = new Map(map.map((t) => [at(t.x, t.y), t])), out = [], seed = map.length * 7 + map.reduce((s, t) => (s * 31 + t.x * 5 + t.y * 3 + t.turn) % 997, 7);
  const queue = map.flatMap((t) => STEP.map(([dx, dy]) => [t.x + dx, t.y + dy])), all = Object.keys(LIKE).flatMap((id) => [0, 1, 2, 3].map((turn) => ({ id, turn, s: sides(id, turn) })));
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    if (by.has(at(x, y)) || !near.has(at(x, y))) continue;
    const want = STEP.map(([dx, dy], s) => { const n = by.get(at(x + dx, y + dy)); return n ? sides(n.id, n.turn)[(s + 2) % 4] : near.has(at(x + dx, y + dy)) ? null : "m"; });
    const fits = all.filter((t) => t.s.every((v, s) => want[s] === null || want[s] === v));
    // An island of its own is rare, and what the land needs to close comes first. What opens nothing new comes more often, so that islands close and bridges arrive; no new
    // bridge begins on the open sea.
    const bridge = want.includes("r"), coast = want.includes("t"), weigh = (t) => (!bridge && t.s.includes("r") ? 0 : (LIKE[t.id] / 4) * (t.id === OPEN || coast || bridge ? 1 : 0.1)) * 0.16 ** t.s.filter((v, s) => want[s] === null && v !== "m").length;
    let pick = null;
    if (fits.length) {
      let z = dice(x, y, seed);
      z *= fits.reduce((s, t) => s + weigh(t), 0);
      pick = fits.find((t) => weigh(t) && (z -= weigh(t)) <= 0) ?? fits.find(weigh) ?? fits[0];
    } else {
      // No tile of the game would fit here: one is made.
      pick = { id: define(want.map((v) => v ?? "m").join("")), turn: 0 };
    }
    const t = { x, y, id: pick.id, turn: pick.turn, fill: true };
    by.set(at(x, y), t);
    out.push(t);
    queue.push(...STEP.map(([dx, dy]) => [x + dx, y + dy]));
  }
  return out;
}
