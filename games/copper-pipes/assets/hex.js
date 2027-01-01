// Copper Pipes: the hex board and the fittings, once for the rules (pipes.ts) and the browser (geometry.js). Plain
// numbers, no imports. The sides and the axial coordinates are explained in pipes.ts.

export const RADIUS = 4;
/** Axial steps for the six sides: E, SE, SW, W, NW, NE (y grows downwards). */
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const opp = (d) => (d + 3) % 6;

/** The 61 cells, ring by ring from the centre: index 0 is the Boiler. */
export const CELLS = (() => {
  const out = [[0, 0]];
  for (let k = 1; k <= RADIUS; k++) {
    // From the ring's upper-left corner, walk its six sides clockwise: E, SE, SW, W, NW, NE.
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
/** The neighbour of each cell on each side, or -1 off the board (the rim). */
export const NEIGHBOURS = CELLS.map(([q, r]) => DIRS.map(([dq, dr]) => cellAt(q + dq, r + dr)));
/** How far a cell is from the Boiler, in cells. */
export const distance = (cell) => {
  const [q, r] = CELLS[cell];
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
};

/** All 15 perfect matchings of the six sides, as m[side] = partner, in a fixed order. */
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
/** A matching turned clockwise by `rot` sixths. */
export function rotateMatching(m, rot) {
  const out = [0, 0, 0, 0, 0, 0];
  for (let p = 0; p < 6; p++) out[(p + rot) % 6] = (m[p] + rot) % 6;
  return out;
}
export const COPIES = 4;
/** A fitting's kind (its matching as printed) from its id: ids 0–59, four of each kind. */
export const kindOf = (id) => Math.floor(id / COPIES);
