// The exact border of a place on the map: an island along its beach, a fishing ground up to the beaches and bridges that
// part it, a bridge along its boards (E-321). It comes from what the painter draws the coasts from, so it lies where the
// picture has it, however the tiles run into each other.
import { painter } from "./paint.js";
import { anchors, holdings, place, rim, warp, ways } from "./shape.js";
import { TILES } from "./tiles.js";

const n = 40, STEP = 1 / n; // spots along a tile's side
const BRIDGE = 0.07; // half a bridge's width with its rails, in tiles
const at = (x, y) => `${x},${y}`;
const cut = (v) => Math.max(-STEP, Math.min(STEP, v));

/** How far a point is from a line. */
function off(u, v, pts) {
  let best = 9;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l)) : 0, ex = ax + t * dx - u, ey = ay + t * dy - v, d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
/** How far a point is outside a shape; less than nothing: inside. */
function outside(u, v, area) {
  let hit = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [ax, ay] = area[i], [bx, by] = area[j];
    if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) hit = !hit;
  }
  const d = off(u, v, [...area, area[0]]);
  return hit ? -d : d;
}

export function borders() {
  const brush = painter(null, { detail: 48, keep: 400 });
  let map = [], by = new Map(), held = new Map(), kept = new Map();
  /** `fill`: the open sea laid round the map at the end; it moves the coasts a little, but joins nothing. */
  function setMap(tiles, fill = []) {
    map = tiles; by = new Map(map.map((t) => [at(t.x, t.y), t])); held = holdings(map);
    brush.setMap([...map, ...fill]);
  }
  /** A bridge's way over a tile; where it runs out of the map, on past the rim, as it may be drawn a little short of it. */
  function course(t, line) {
    const pts = line.map((v) => warp(place(t, v)));
    for (const [end, i] of [[line[0], 0], [line.at(-1), pts.length - 1]]) {
      const [u, v] = place(t, end), dx = u - t.x, dy = v - t.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.499 || by.has(at(Math.round(t.x + 2 * dx), Math.round(t.y + 2 * dy)))) continue;
      const past = [pts[i][0] + 0.4 * dx, pts[i][1] + 0.4 * dy];
      if (i) pts.push(past); else pts.unshift(past);
    }
    return pts;
  }
  /**
   * What lies where on a tile: how far the coast is (+ on land), whose land it would be, how far the bridges are, and
   * which part of the tile the water belongs to.
   */
  function spots(x, y) {
    const sig = brush.sign(x, y), k = at(x, y), had = kept.get(k);
    if (had?.sig === sig) return had;
    const t = by.get(k), tile = TILES.get(t.id), size = n * n, coast = new Float32Array(size), boards = new Float32Array(size), isle = new Int16Array(size).fill(-1), water = new Int8Array(size).fill(-1);
    // The bridges on it and on the four tiles beside it, so that they run on over its rim.
    const roads = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([dx, dy]) => {
      const q = by.get(at(x + dx, y + dy));
      return q ? ways(q.id).lines.flatMap((l, i) => (l && TILES.get(q.id).parts[i].kind === "road" ? [{ tile: at(q.x, q.y), part: i, pts: course(q, l) }] : [])) : [];
    });
    // The islands on this tile and beside it, each a part of a tile.
    const isles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = by.get(at(x + dx, y + dy));
      if (q) TILES.get(q.id).parts.forEach((p, i) => { if (p.kind === "town") isles.push({ tile: at(q.x, q.y), part: i, area: ways(q.id).towns[i].area.map((v) => place(q, v)) }); });
    }
    const several = new Set(isles.map((i) => held.get(i.tile)[i.part].id)).size > 1;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const i = b * n + a, u = x - 0.5 + (a + 0.5) * STEP, v = y - 0.5 + (b + 0.5) * STEP;
      coast[i] = brush.coast(x, y, u, v);
      boards[i] = roads.length ? Math.min(...roads.map((l) => off(u, v, l.pts))) - BRIDGE : 9;
      if (coast[i] > -2 * STEP && isles.length) {
        let best = Infinity;
        if (!several) isle[i] = 0;
        else isles.forEach((q, j) => { const d = outside(u, v, q.area); if (d < best) { best = d; isle[i] = j; } });
      }
    }
    // The water runs in from the tile's rim, and stops at beaches and bridges.
    const grounds = tile.parts.flatMap((p, i) => (p.kind === "meadow" ? [i] : [])), open = (i) => coast[i] < 0 && boards[i] > 0;
    if (grounds.length === 1) water.fill(grounds[0]);
    else if (grounds.length) {
      let edge = [];
      // From each of a part's slots on the rim, and from where its flag stands, the nearest open water, but not far: a
      // bridge may lie between.
      for (const part of grounds) for (const p of [...tile.parts[part].slots.map(rim), anchors(t.id)[part]]) {
        const [u, v] = place(t, p), ca = (u - x + 0.5) * n - 0.5, cb = (v - y + 0.5) * n - 0.5;
        let best = 0.17 * n, i = -1;
        for (let b = Math.max(0, Math.ceil(cb - best)); b < n && b <= cb + best; b++) for (let a = Math.max(0, Math.ceil(ca - best)); a < n && a <= ca + best; a++) { const d = Math.hypot(a - ca, b - cb); if (d < best && open(b * n + a)) { best = d; i = b * n + a; } }
        if (i >= 0 && water[i] < 0) { water[i] = part; edge.push(i); }
      }
      // What is cut off from the rim, and the bridges themselves, go to the water beside them.
      for (const may of [open, () => true]) {
        for (let i = 0; may !== open && i < size; i++) if (water[i] >= 0) edge.push(i);
        while (edge.length) {
          const next = [];
          for (const i of edge) {
            const a = i % n;
            for (const j of [a ? i - 1 : -1, a < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < size && water[j] < 0 && may(j)) { water[j] = water[i]; next.push(j); }
          }
          edge = next;
        }
      }
    }
    const out = { sig, coast, boards, isle, isles, water, roads };
    kept.set(k, out);
    return out;
  }

  /**
   * The border of the place that part `part` of the tile at `tile` belongs to, as an SVG path; `unit`: a tile's size in it.
   * With it, `open`: the stretches on the rim of the map, where a tile laid beside it carries the place on; empty when
   * nothing can.
   * `within`: only on these tiles, if the place has grown since. Null: no such place, or the beaches cover all of it.
   */
  function border({ tile, part }, { within = null, unit = 1 } = {}) {
    const id = held.get(tile)?.[part]?.id, kind = id && TILES.get(by.get(tile).id).parts[part].kind;
    if (!["town", "road", "meadow"].includes(kind)) return null;
    const mine = new Map(map.map((t) => [at(t.x, t.y), t]).filter(([k]) => held.get(k).some((h) => h.id === id) && (!within || within.includes(k))));
    if (!mine.size) return null;
    // A beach may reach a little onto the tile beside it.
    const show = new Map(mine);
    if (kind === "town") for (const t of mine.values()) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = by.get(at(t.x + dx, t.y + dy)); if (q) show.set(at(q.x, q.y), q); }
    const xs = [...show.values()].map((t) => t.x), ys = [...show.values()].map((t) => t.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const W = (Math.max(...xs) - x0 + 1) * n + 2, H = (Math.max(...ys) - y0 + 1) * n + 2, f = new Float32Array(W * H).fill(-STEP);
    for (const [k, t] of show) {
      const s = spots(t.x, t.y), own = held.get(k).map((h) => h.id === id), roads = kind === "road" ? s.roads.filter((q) => held.get(q.tile)[q.part].id === id && (!within || within.includes(q.tile))) : [];
      const isles = s.isles.map((q) => held.get(q.tile)[q.part].id === id && (!within || within.includes(q.tile)));
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
        const i = b * n + a;
        let v;
        if (kind === "town") v = s.isle[i] < 0 ? -STEP : isles[s.isle[i]] ? s.coast[i] : -Math.abs(s.coast[i]);
        else if (kind === "meadow") { v = Math.min(-s.coast[i], s.boards[i]); if (!own[s.water[i]]) v = -Math.abs(v); }
        else v = BRIDGE - Math.min(...roads.map((l) => off(t.x - 0.5 + (a + 0.5) * STEP, t.y - 0.5 + (b + 0.5) * STEP, l.pts)));
        f[((t.y - y0) * n + b + 1) * W + (t.x - x0) * n + a + 1] = cut(v) || -1e-6;
      }
    }
    const X = (a) => x0 - 0.5 + (a - 0.5) * STEP, Y = (b) => y0 - 0.5 + (b - 0.5) * STEP;
    const path = (pts) => pts.map((q) => q.map((v) => (v * unit).toFixed(1)).join(" ")).join("L");
    const loops = trace(f, W, H).map((loop) => loop.map(([a, b]) => [X(a), Y(b)]));
    if (!loops.length) return null;
    return { line: loops.map((l) => `M${path(thin(l, 0.004))}Z`).join(""), open: loops.flatMap((l) => ends(l, id)).map((l) => `M${path(thin(l, 0.004, false))}`).join("") };
  }
  /**
   * The parts of a border that lie on the rim of the map, with nothing beside them yet: only on sides that the place
   * `id` runs out of, not where a beach merely touches the rim.
   */
  function ends(loop, id) {
    // The side `s` (from the north, clockwise) of the tile at x, y, at `q` of its length: is it this place's, and free?
    const isOut = (x, y, s, q) => {
      const t = by.get(at(x, y)), [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][s];
      if (!t || by.has(at(x + dx, y + dy))) return false;
      const parts = TILES.get(t.id).parts, part = (k) => parts.findIndex((p) => p.slots.includes((3 * s + k - 3 * t.turn + 12) % 12)), here = held.get(at(x, y));
      const middle = part(1);
      // The water beside a bridge or the current reaches as far as their middle.
      return here[["road", "river"].includes(parts[middle].kind) && here[middle].id !== id ? part(q < 0.5 ? 0 : 2) : middle].id === id;
    };
    const free = ([x, y]) => {
      const u = Math.floor(x) + 0.5, v = Math.floor(y) + 0.5, cx = Math.round(x), cy = Math.round(y), a = x - cx + 0.5, b = y - cy + 0.5;
      return (Math.abs(x - u) < 0.02 && (isOut(u - 0.5, cy, 1, b) || isOut(u + 0.5, cy, 3, 1 - b))) || (Math.abs(y - v) < 0.02 && (isOut(cx, v - 0.5, 2, 1 - a) || isOut(cx, v + 0.5, 0, a)));
    };
    const on = loop.map(free), from = on.indexOf(false), out = [];
    if (from < 0) return [[...loop, loop[0]]];
    let run = [];
    for (let i = 1; i <= loop.length; i++) {
      const k = (from + i) % loop.length;
      if (on[k]) run.push(loop[k]);
      else { if (run.length > 3) out.push(run); run = []; }
    }
    return out;
  }
  /** Works out one tile that isn't known yet, for a moment when nothing else is to be done; false: all are known. */
  function warm() {
    const t = map.find((q) => kept.get(at(q.x, q.y))?.sig !== brush.sign(q.x, q.y));
    if (t) spots(t.x, t.y);
    return !!t;
  }
  return { setMap, border, warm };
}

/** The closed lines where a field of numbers goes through nothing, the higher side always on the same hand. */
export function trace(f, W, H) {
  const next = new Map(), spot = new Map();
  // Each side of a square of four spots has a number: 2 * spot for the one to the right, + 1 for the one below.
  const cross = (i, down) => {
    const k = 2 * i + down;
    if (!spot.has(k)) { const j = i + (down ? W : 1), t = f[i] / (f[i] - f[j]); spot.set(k, down ? [i % W, Math.floor(i / W) + t] : [(i % W) + t, Math.floor(i / W)]); }
    return k;
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, a = f[i] > 0, b = f[i + 1] > 0, c = f[i + W + 1] > 0, d = f[i + W] > 0;
    if (a === b && b === c && c === d) continue;
    const top = a !== b && cross(i, 0), right = b !== c && cross(i + 1, 1), low = c !== d && cross(i + W, 0), left = a !== d && cross(i, 1);
    // Walk round the square: from where it goes up to where it goes down again.
    const sides = [[top, a], [right, b], [low, c], [left, d]].filter(([k]) => k !== false);
    for (let q = 0; q < sides.length; q++) { const [k, from] = sides[q], [m] = sides[(q + 1) % sides.length]; if (!from) next.set(m, k); }
  }
  const loops = [];
  while (next.size) {
    const loop = [], from = next.keys().next().value;
    for (let k = from; next.has(k); ) { loop.push(spot.get(k)); const m = next.get(k); next.delete(k); k = m; }
    if (loop.length > 8) loops.push(loop); // not the crumbs
  }
  return loops;
}
/** The line without the points that make no difference; `round`: its end is its beginning. */
function thin(pts, by, round = true) {
  const out = [pts[0]], n = round ? pts.length : pts.length - 1;
  for (let i = 1, from = 0; i < n; i++) {
    const [ax, ay] = pts[from], [bx, by2] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by2 - ay) || 1;
    let far = false;
    for (let j = from + 1; j <= i && !far; j++) far = Math.abs((pts[j][0] - ax) * (by2 - ay) - (pts[j][1] - ay) * (bx - ax)) / l > by;
    if (far) { out.push(pts[i]); from = i; }
  }
  if (!round) out.push(pts.at(-1));
  return out;
}
