// Copper Pipes in the browser (E-088): the board's geometry and the fittings, the same as the rules' pipes.ts (a test
// keeps them equal), and how a fitting is drawn as SVG: copper pipes with highlights, crossing pipes as bridges.
// Cells are pointy-top hexagons; side d (0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE) is at 60·d degrees, clockwise on the picture.

export const RADIUS = 4;
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const opp = (d) => (d + 3) % 6;

export const CELLS = (() => {
  const out = [[0, 0]];
  for (let k = 1; k <= RADIUS; k++) {
    let q = 0, r = -k;
    for (let side = 0; side < 6; side++) {
      const [dq, dr] = DIRS[side];
      for (let i = 0; i < k; i++) {
        out.push([q, r]);
        q += dq;
        r += dr;
      }
    }
  }
  return out;
})();
export const BOILER = 0;
const index = new Map(CELLS.map(([q, r], i) => [`${q},${r}`, i]));
export const cellAt = (q, r) => index.get(`${q},${r}`) ?? -1;
export const NEIGHBOURS = CELLS.map(([q, r]) => DIRS.map(([dq, dr]) => cellAt(q + dq, r + dr)));
export const distance = (cell) => {
  const [q, r] = CELLS[cell];
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
};

export const MATCHINGS = (() => {
  const out = [];
  const go = (m) => {
    const a = m.indexOf(-1);
    if (a < 0) return void out.push([...m]);
    for (let b = a + 1; b < 6; b++) {
      if (m[b] !== -1) continue;
      m[a] = b;
      m[b] = a;
      go(m);
      m[a] = m[b] = -1;
    }
  };
  go([-1, -1, -1, -1, -1, -1]);
  return out;
})();
export function rotateMatching(m, rot) {
  const out = [0, 0, 0, 0, 0, 0];
  for (let p = 0; p < 6; p++) out[(p + rot) % 6] = (m[p] + rot) % 6;
  return out;
}
export const kindOf = (id) => Math.floor(id / 4);
export const matchingFor = (id, rot) => rotateMatching(MATCHINGS[kindOf(id)], rot);

/** A cell's centre with cells of circumradius R, the Boiler at (0, 0). */
export function cellXY(cell, R) {
  const [q, r] = CELLS[cell];
  return [R * Math.sqrt(3) * (q + r / 2), R * 1.5 * r];
}
/** The middle of side d of a hexagon of circumradius R, from its centre. */
export function portXY(d, R) {
  const a = (d * Math.PI) / 3, k = (R * Math.sqrt(3)) / 2;
  return [k * Math.cos(a), k * Math.sin(a)];
}
/** Where a front's inlet valve sits: outside the rim, beyond the port it comes in by (E-090: clear of the badges). */
export const VALVE = { out: 1.25, r: 15 };
export function inletXY(cell, side, R) {
  const [x, y] = cellXY(cell, R), [px, py] = portXY(side, R);
  return [x + px * VALVE.out, y + py * VALVE.out];
}
/**
 * The board's status box (E-091): beside the hex board, in the free space left of it and below the north plates, as
 * the reader of the board's front sees it; for each facing (info.rotation) its middle on the 1920 × 1080 board, turned
 * with the board. A test keeps it off every plate, badge, valve, the board and the platform's corner buttons.
 */
export const STATUS = { w: 400, h: 156, at: { 0: [320, 250], 180: [1600, 830], 90: [1497, 372], "-90": [423, 708] } };
/** The hexagon's outline (pointy-top). */
export function hexPoints(R, cx = 0, cy = 0) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = ((60 * i - 30) * Math.PI) / 180;
    return `${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

const f = (x) => x.toFixed(1);
/**
 * The path of the pipe from side a to side b in a cell of circumradius R centred at (cx, cy); `join` continues a path
 * (no move to its start), for a front's whole route through several cells.
 */
export function pipePath(a, b, R, cx = 0, cy = 0, join = false) {
  const [x0, y0] = portXY(a, R), [x1, y1] = portXY(b, R);
  const sep = Math.min((a - b + 6) % 6, (b - a + 6) % 6);
  const start = join ? "" : `M${f(cx + x0)} ${f(cy + y0)}`;
  if (sep === 3) return `${start}L${f(cx + x1)} ${f(cy + y1)}`;
  // Bends: tight round a corner for neighbouring sides, wider for sides two apart.
  const k = sep === 1 ? 0.55 : 0.25;
  return `${start}C${f(cx + x0 * k)} ${f(cy + y0 * k)} ${f(cx + x1 * k)} ${f(cy + y1 * k)} ${f(cx + x1)} ${f(cy + y1)}`;
}
/** A front's route through the given pipes ([cell, from, to], …) as one path, cells of circumradius R. */
export function routePath(segments, R) {
  return segments.map(([cell, a, b], i) => {
    const [x, y] = cellXY(cell, R);
    return pipePath(a, b, R, x, y, i > 0);
  }).join("");
}
/** The three pipes of a matching, in drawing order: straight ones last, so that they bridge over the bends. */
export function pipes(m) {
  const pairs = [0, 1, 2, 3, 4, 5].filter((a) => a < m[a]).map((a) => [a, m[a]]);
  const sep = ([a, b]) => Math.min((a - b + 6) % 6, (b - a + 6) % 6);
  return pairs.sort((p, q) => sep(p) - sep(q));
}

/**
 * A fitting as SVG markup (a <g>, centred at 0, 0): the hex plate, its three copper pipes (each one dark under-stroke,
 * copper, a highlight, so that a later pipe crossing an earlier one reads as a bridge over it) and rivets at the ports.
 * `glow` colours given pipes (a front's trail): { "a-b": "#rrggbb" }.
 */
export function fittingSVG(m, R, { plate = true, glow = {}, cls = "", fill = "" } = {}) {
  const w = Math.max(3, R * 0.2);
  let s = `<g class="cp-fit ${cls}">`;
  if (plate) s += `<polygon class="cp-plate" points="${hexPoints(R * 0.97)}"${fill ? ` style="fill:${fill}"` : ""}/>`;
  for (const [a, b] of pipes(m)) {
    const d = pipePath(a, b, R);
    const g = glow[`${a}-${b}`] ?? glow[`${b}-${a}`];
    s += `<path d="${d}" class="cp-pipe-under" stroke-width="${f(w * 1.9)}"/>`;
    s += `<path d="${d}" class="cp-pipe" stroke-width="${f(w)}"/>`;
    s += `<path d="${d}" class="cp-pipe-hi" stroke-width="${f(w * 0.3)}"/>`;
    if (g) s += `<path d="${d}" class="cp-steam" style="--c:${g}" stroke-width="${f(w * 0.55)}"/>`;
  }
  for (let p = 0; p < 6; p++) {
    const [x, y] = portXY(p, R * 0.97);
    s += `<circle class="cp-flange" cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.75)}"/>`;
  }
  return s + "</g>";
}
