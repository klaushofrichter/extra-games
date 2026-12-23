// The city's squares and the power in them (E-210): plain functions shared by the rules, the AI players, the board and
// the phone, so that all of them agree on what fits and what is live. No state, no randomness.
//
// Squares are numbered row by row, 0 to 76. A line is a set of sides: north 1, east 2, south 4, west 8.
export const W = 11, H = 7, CELLS = W * H;
export const PLANT = 3 * W + 5;
/** How long the results stay before the next round, and how long Starview stays, in ms: the rules' timers, and the board's clocks. */
export const NEXT_MS = 45000, WATCH_MS = 120000;
/** The six districts: square, name, lights. The two in the middle row are near; the four corners are worth more. */
export const DISTRICTS = [
  { cell: 0, id: "harbour", name: "Harbour", lights: 3 },
  { cell: W - 1, id: "oldtown", name: "Old Town", lights: 3 },
  { cell: 3 * W, id: "market", name: "Market", lights: 1 },
  { cell: 3 * W + W - 1, id: "theatre", name: "Theatre", lights: 1 },
  { cell: 6 * W, id: "museum", name: "Museum", lights: 3 },
  { cell: CELLS - 1, id: "station", name: "Station", lights: 3 },
];
export const CORNERS = [0, W - 1, 6 * W, CELLS - 1];
const BY_CELL = new Map(DISTRICTS.map((d) => [d.cell, d]));
export const district = (cell) => BY_CELL.get(cell);
/** The sides of each line card before it is turned. */
export const LINES = { straight: 5, corner: 3, tee: 7, cross: 15, dead: 1 };
export const isLine = (kind) => kind in LINES;
/** A card's sides after `rot` quarter turns clockwise. */
export function sides(kind, rot) {
  const m = LINES[kind], r = ((rot % 4) + 4) % 4;
  return ((m << r) | (m >> (4 - r))) & 15;
}
/** How many different ways a card can lie: its turns that differ. */
export const turnsOf = (kind) => (kind === "cross" ? [0] : kind === "straight" ? [0, 1] : [0, 1, 2, 3]);

const STEP = [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]];
/** Each square's neighbours: [square, my side toward it, its side toward me]. */
export const NEXT = Array.from({ length: CELLS }, (_, i) =>
  STEP.flatMap(([b, dx, dy, o]) => {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    return x < 0 || y < 0 || x >= W || y >= H ? [] : [[y * W + x, b, o]];
  }),
);
/** The grid as sides per square: 0 empty, the plant all four. `lines` has { kind, rot } or null per square. */
export const maskOf = (lines) => lines.map((l, i) => (i === PLANT ? 15 : l ? sides(l.kind, l.rot) : 0));

/**
 * What has power: `live` (1 per square with power), `lit` (districts reached, the faulty one too) and `dist` (steps from
 * the plant along the cable, -1 without power). Districts pass no power on.
 */
export function power(mask) {
  const live = new Uint8Array(CELLS), dist = new Int16Array(CELLS).fill(-1), lit = [], q = [PLANT];
  live[PLANT] = 1;
  dist[PLANT] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    for (const [j, mine, its] of NEXT[c]) {
      if (live[j] || !(mask[c] & mine)) continue;
      if (BY_CELL.has(j)) lit.push(j);
      else if (mask[j] & its) q.push(j);
      else continue;
      live[j] = 1;
      dist[j] = dist[c] + 1;
    }
  }
  return { live, lit, dist };
}

/** The sides of a district on which power comes in (E-228). It passes none on, so its other sides stay dead. */
export const fedSides = (mask, live, cell) => NEXT[cell].reduce((a, [j, mine, its]) => (!BY_CELL.has(j) && live[j] && mask[j] & its ? a | mine : a), 0);

/** Why a line with these sides can't lie on this square, or null when it can. */
export function misfit(mask, live, cell, m) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) return "That is not on the board";
  if (cell === PLANT || BY_CELL.has(cell)) return "Lines go on street squares";
  if (mask[cell]) return "There is already a line here";
  let fed = false;
  for (const [j, mine, its] of NEXT[cell]) {
    if (BY_CELL.has(j) || !mask[j]) continue;
    if (!!(m & mine) !== !!(mask[j] & its)) return "It must match every line it touches";
    if (m & mine && live[j]) fed = true;
  }
  return fed ? null : "It must connect to a line with power";
}

/** The squares where a card fits, for each of its turns 0 to 3. */
export function fits(mask, live, kind) {
  const at = Array.from({ length: 4 }, (_, r) => sides(kind, r));
  const out = [[], [], [], []];
  for (let c = 0; c < CELLS; c++) {
    if (mask[c] || BY_CELL.has(c) || !NEXT[c].some(([j]) => live[j])) continue;
    for (let r = 0; r < 4; r++) if (!misfit(mask, live, c, at[r])) out[r].push(c);
  }
  return out;
}

/** How a loose card leans on the board, in degrees: always the same for the same card, never straight. */
export const leanOf = (card) => (card % 2 ? 1 : -1) * (9 + (card % 4) * 1.5);
/** The bin's topmost cards, at most 10, as [offset x, offset y, angle]: the nth card thrown away always lies the same way. */
export function binStack(thrown) {
  const from = Math.max(0, thrown - 10);
  return Array.from({ length: thrown - from }, (_, i) => {
    const n = from + i, h = (Math.imul(n + 1, 2654435761) >>> 0) / 2 ** 32, k = (Math.imul(n + 7, 1597334677) >>> 0) / 2 ** 32;
    return [(h - 0.5) * 12, (k - 0.5) * 12 - i * 1.5, (h + k - 1) * 26];
  });
}

/** A small random stream from a seed (mulberry32), the same on every screen. */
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
 * The light that draws who begins (E-214, as in Copper Pipes): from player to player, slowing down, ending on the one drawn.
 * Steps { seat, at (ms), final }. A player who was chosen on the board gets the last step only.
 */
export function drawSteps(draw, order) {
  if (!draw.random || order.length < 2) return [{ seat: draw.seat, at: 0, final: true }];
  const random = stream(draw.seed), steps = [];
  let at = 0, gap = 70, last = -1;
  while (at < 1900) {
    let seat;
    do seat = order[Math.floor(random() * order.length)];
    while (seat === last);
    steps.push({ seat, at });
    last = seat;
    at += gap;
    if (at > 1000) gap *= 1.28;
  }
  if (last !== draw.seat) steps.push({ seat: draw.seat, at });
  steps.at(-1).final = true;
  return steps;
}
