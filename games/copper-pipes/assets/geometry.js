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
 * The board's status box (E-091): beside the hex board, in the free space left of it and below the north plates; for
 * each facing (info.rotation) its middle on the 1920 × 1080 board. Facing north it stays where it is and only turns in
 * place (E-107: the west side keeps the status and the ranking, the east side the instruments); turned east or west
 * (remote boards) it has its own place beside the board. A test keeps it off every plate, badge, valve, the board and
 * the platform's corner buttons.
 */
export const STATUS = { w: 400, h: 156, at: { 0: [374, 250], 180: [374, 250], 90: [1497, 372], "-90": [423, 708] } };
/**
 * While the table chooses who starts (E-098) the status box is larger (it carries the choice and Start): as high as
 * `h`, grown downwards as it reads where there is room (the ranking is not shown then). The same test keeps it clear.
 */
export const STATUS_STARTER = { w: 400, h: 240, at: { 0: [374, 292], 180: [374, 292], 90: [1539, 372], "-90": [381, 708] } };
/**
 * The ranking at the end (E-094): below the status box, in the free space left of the hex board (facing south or
 * north, turned in place, E-107; beside the status box for a board turned east or west), names and points only.
 * Up to `h` high for eight lines. A test keeps it off every plate, badge, valve, the board, the buttons, the status
 * box and the plate's ornaments.
 */
export const RANK = { w: 340, h: 300, at: { 0: [344, 496], 180: [344, 496], 90: [1577, 750], "-90": [343, 330] } };
/**
 * The ranking of a team game (E-110): at most four lines, each with both partners' names, so wider and lower: on the
 * west side below the west plate, between its turn gauge and the hex's rim, above the south-west plate (facing south
 * or north, turned in place; turned east or west, a team game uses RANK). The same test keeps it clear.
 */
export const RANK_TEAMS = { w: 464, h: 168, at: { 0: [408, 826], 180: [408, 826] } };
/**
 * The plate picture's ornaments (assets/plate.webp as drawn on the 1920 × 1080 board): the four corners' scrolls and
 * gears and the fleurs in the middle of each edge, as boxes measured from the picture (E-094). The straight rails
 * between them carry the seat plates.
 */
const ORN_CORNER = [[0, 0, 405, 45], [0, 0, 340, 95], [0, 0, 250, 120], [0, 0, 200, 145], [0, 0, 140, 330]];
export const ORNAMENTS = [
  ...ORN_CORNER.flatMap(([x0, y0, x1, y1]) => [[x0, y0, x1, y1], [1920 - x1, y0, 1920 - x0, y1], [x0, 1080 - y1, x1, 1080 - y0], [1920 - x1, 1080 - y1, 1920 - x0, 1080 - y0]]),
  [850, 0, 1070, 125], [690, 0, 1230, 80], [850, 955, 1070, 1080], [690, 1000, 1230, 1080], [0, 440, 105, 640], [1815, 440, 1920, 640],
].map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1 }));
/** The board's brass rim: a flat-topped hexagon of circumradius 8.2 × 52 about the middle (as board.js draws it). */
const RIM = Array.from({ length: 6 }, (_, i) => [960 + 426.4 * Math.cos((i * Math.PI) / 3), 540 + 426.4 * Math.sin((i * Math.PI) / 3)]);
/** How far a point is from the rim's outline. */
export function rimGap(x, y) {
  let best = Infinity;
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = RIM[i], [bx, by] = RIM[(i + 1) % 6];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return best;
}
/**
 * The time-limit pressure gauge (E-095, larger since E-102): a circle of radius `r`, mounted to the right of the plate
 * of the player on turn as that plate reads, on the board's rail beside the plate's right end, joined to it by a brass
 * pipe `gap` long. It sits `up` px towards the board from the plate's middle line: as little as clears the
 * ornaments and the board's rim by 6 px (from `ups`), else the place that overlaps the ornaments least.
 */
export const GAUGE = { r: 36, gap: 14, ups: [4, 8, 12, 16, 20, 24, 28, 32, 36, 40] };
/** Where the gauge's middle is on the board, for a plate at { x, y, rot } that is `w` px wide, and its `up`. */
export function gaugeXY(at, w) {
  const a = (at.rot * Math.PI) / 180, lx = w / 2 + GAUGE.gap + GAUGE.r;
  let best = null;
  for (const up of GAUGE.ups) {
    const x = at.x + lx * Math.cos(a) + up * Math.sin(a), y = at.y + lx * Math.sin(a) - up * Math.cos(a);
    if (rimGap(x, y) - GAUGE.r < 6) continue;
    // Never on the status box (in one place facing south or north, E-107; turned east or west only on a remote board).
    {
      const [cx, cy] = STATUS.at[0];
      if (Math.hypot(Math.max(cx - STATUS.w / 2 - x, 0, x - cx - STATUS.w / 2), Math.max(cy - STATUS.h / 2 - y, 0, y - cy - STATUS.h / 2)) - GAUGE.r < 6) continue;
    }
    // How far into the ornaments it reaches (0: 6 px clear of all).
    const into = Math.max(0, ...ORNAMENTS.map((o) => 6 + GAUGE.r - Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.y0 - y, 0, y - o.y1))));
    if (!best || into < best.into - 0.5) best = { x, y, up, into };
    if (into === 0) break;
  }
  return best ? [best.x, best.y, best.up] : [at.x + lx * Math.cos(a), at.y + lx * Math.sin(a), 0];
}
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
/**
 * How a fitting placed at `rot` turns into place on the board (E-089): from unturned, as the phone shows it at first,
 * the short way round, at most half a turn. In sixths, clockwise positive: it starts turned by this from where it lands
 * (0 to -3 for 0 to 3, +2 and +1 for 4 and 5, E-115), and a ratchet click sounds for each sixth.
 */
export const dropTurn = (rot) => (rot <= 3 ? -rot : 6 - rot);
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

/** "Ann", "Ann and Bob", "Ann, Bob and Cleo" (as the rules' summary words it with the SDK's list). */
export const listOf = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** Who won, as the board says it: "Bob (AI) wins", "Bob and Alice win", "Bob, Alice and Mike win" (E-094). */
export const winnersText = (names) => (names.length ? `${listOf(names)} ${names.length === 1 ? "wins" : "win"}` : "Game over");

// ---------- who starts (E-098, E-101): the light show of a random draw, the same on every board ----------

/** A small random stream from the draw's seed (mulberry32): the light show's sequence, the same on every screen. */
export function stream(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * The light show for a Random start: the plates light up one after another in an order derived from the draw's seed,
 * quick at first, slowing after about a second, and stopping on the player drawn within about another second; a
 * tick for each light, a chime at the end. Its steps and their times (ms), for a table of `order`.
 */
export function drawSteps(draw, order) {
  const rnd = stream(draw.seed);
  const steps = [];
  let at = 0, gap = 70, last = -1;
  while (at < 1900) {
    let seat;
    do seat = order[Math.floor(rnd() * order.length)];
    while (order.length > 1 && seat === last);
    steps.push({ seat, at });
    last = seat;
    at += gap;
    if (at > 1000) gap *= 1.28; // slowing down
  }
  // It ends on the player drawn (one more step when the last light was someone else).
  if (steps.at(-1).seat !== draw.seat) steps.push({ seat: draw.seat, at });
  steps.at(-1).final = true;
  return steps;
}
