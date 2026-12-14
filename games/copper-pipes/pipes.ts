// Copper Pipes (E-085): the board, the fittings and how steam fronts follow the pipes. Pure functions on plain JSON,
// shared by the rules (rules.ts) and the AI players (ai/agent.ts), which run them on what a seat's view shows.
//
// The board is a hex grid of radius 4 (61 cells), pointy-top, in axial coordinates (q, r). The centre cell is the
// Boiler. A cell's six sides are numbered clockwise on the board's picture from the east: 0 E, 1 SE, 2 SW, 3 W, 4 NW,
// 5 NE; side d faces the neighbour in direction d, and the opposite side is (d + 3) % 6. A fitting joins the six ports
// (one in the middle of each side) in three pipes: a perfect matching of the sides. There are 15 such matchings; the
// set has 4 fittings of each, 60 in all, one for every open cell.

export const RADIUS = 4;
/** Axial steps for the six sides: E, SE, SW, W, NW, NE (screen y grows downwards). */
export const DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];
export const opp = (d: number) => (d + 3) % 6;

/** The 61 cells, ring by ring from the centre: index 0 is the Boiler. */
export const CELLS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (let k = 1; k <= RADIUS; k++) {
    // From the ring's upper-left corner, walk its six sides clockwise: E, SE, SW, W, NW, NE.
    let q = 0,
      r = -k;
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
export const CELL_COUNT = CELLS.length; // 61
const indexOf = new Map(CELLS.map(([q, r], i) => [`${q},${r}`, i]));
export const cellAt = (q: number, r: number) => indexOf.get(`${q},${r}`) ?? -1;
/** The neighbour of each cell on each side, or -1 off the board (the rim). */
export const NEIGHBOURS: readonly (readonly number[])[] = CELLS.map(([q, r]) => DIRS.map(([dq, dr]) => cellAt(q + dq, r + dr)));
/** How far a cell is from the Boiler, in cells. */
export const distance = (cell: number) => {
  const [q, r] = CELLS[cell];
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
};
/** Cells on the outer ring. */
export const isRim = (cell: number) => distance(cell) === RADIUS;

/** Centre of a cell on a picture with cells of circumradius 1 (x right, y down). */
export function cellXY(cell: number): [number, number] {
  const [q, r] = CELLS[cell];
  return [Math.sqrt(3) * (q + r / 2), 1.5 * r];
}

// ---------- fittings ----------

/** All 15 perfect matchings of the six sides, as m[side] = partner, in a fixed order. */
export const MATCHINGS: readonly (readonly number[])[] = (() => {
  const out: number[][] = [];
  const go = (m: number[]) => {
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
const matchingIndex = new Map(MATCHINGS.map((m, i) => [m.join(""), i]));
/** A matching turned clockwise by `rot` sixths. */
export function rotateMatching(m: readonly number[], rot: number): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  for (let p = 0; p < 6; p++) out[(p + rot) % 6] = (m[p] + rot) % 6;
  return out;
}
/** ROTATED[k][rot]: the matching index of fitting kind k turned by rot sixths. */
export const ROTATED: readonly (readonly number[])[] = MATCHINGS.map((m) => [0, 1, 2, 3, 4, 5].map((rot) => matchingIndex.get(rotateMatching(m, rot).join(""))!));
export const COPIES = 4;
export const TILE_COUNT = MATCHINGS.length * COPIES; // 60
/** A fitting's kind (its matching as printed) from its id: ids 0–59, four of each kind. */
export const kindOf = (id: number) => Math.floor(id / COPIES);
/** How many pipes of a matching cross (bridges): 0 to 3. */
export function crossings(m: readonly number[]): number {
  let n = 0;
  const pairs = [0, 1, 2, 3, 4, 5].filter((a) => a < m[a]).map((a) => [a, m[a]]);
  for (let i = 0; i < pairs.length; i++)
    for (let j = i + 1; j < pairs.length; j++) {
      const [a, b] = pairs[i];
      const [c, d] = pairs[j];
      const inside = (x: number) => x > a && x < b;
      if (inside(c) !== inside(d)) n++;
    }
  return n;
}
/** The straight fitting (every pipe crosses the cell): sides 0–3, 1–4, 2–5. */
export const isStraight = (m: readonly number[]) => m.every((p, a) => p === opp(a));

// ---------- fronts and moves ----------

export type FrontStatus = "running" | "vented" | "burst" | "sealed";
/** A steam front: on the side `side` of cell `cell`, facing into it (outside the board for a front not yet in). */
export interface FrontPos {
  cell: number;
  side: number;
  status: FrontStatus;
}
/** A placed fitting: its id, kind and turn, and the matching that results. */
export interface Placed {
  id: number;
  rot: number;
  /** The seat that placed it. */
  seat: number;
}
/** The board: per cell a placed fitting, or null (the Boiler is always null). */
export type Board = (Placed | null)[];
export const matchingOf = (p: Placed) => MATCHINGS[ROTATED[kindOf(p.id)][p.rot]];

/** One pipe a front passed through: the cell and the sides it came in and went out. */
export type Segment = [cell: number, from: number, to: number];
export interface FrontMove {
  /** Index of the front (in the list given to `resolve`). */
  front: number;
  /** The pipes passed through, in order; step i of the move is segment i. */
  path: Segment[];
  /** How the move ended: waiting at an empty cell, out at the rim, burst, or sealed in the Boiler. */
  end: FrontStatus;
  /** For a burst: the other front. */
  with?: number;
}

/** A side of a cell as one physical port: the same number from both cells that share it. */
export function portKey(cell: number, side: number): number {
  const n = NEIGHBOURS[cell][side];
  if (n < 0) return 1000 + cell * 6 + side;
  return Math.min(cell * 6 + side, n * 6 + opp(side));
}

/**
 * Every front waiting at `cell` follows the pipes after a fitting was placed there (it already is on `board`), all of
 * them a pipe at a time, together. A front stops at an empty cell (it waits there), at the rim (vented), in the
 * Boiler (sealed), or when it meets another front: two fronts in the same pipe from both ends, or at the same port,
 * burst. Returns the new positions and what happened to each front that moved. With `boiler` false (the setting
 * *Boiler in the middle* off, E-094) the middle is a cell like any other: fittings go there and fronts pass through.
 */
export function resolve(board: Board, fronts: readonly FrontPos[], cell: number, boiler = true): { fronts: FrontPos[]; moves: FrontMove[] } {
  const pos = fronts.map((f) => ({ ...f }));
  const moving = pos.map((f, i) => (f.status === "running" && f.cell === cell ? i : -1)).filter((i) => i >= 0);
  const moves = new Map<number, FrontMove>(moving.map((i) => [i, { front: i, path: [], end: "running" as FrontStatus }]));
  let active = [...moving];
  for (let guard = 0; active.length && guard < 400; guard++) {
    // One pipe each.
    const stepped: { i: number; seg: Segment; next: number }[] = [];
    const still: number[] = [];
    for (const i of active) {
      const f = pos[i];
      if (boiler && f.cell === BOILER) {
        f.status = "sealed";
        moves.get(i)!.end = "sealed";
        continue;
      }
      const placed = board[f.cell];
      if (!placed) {
        moves.get(i)!.end = "running";
        continue;
      }
      const to = matchingOf(placed)[f.side];
      stepped.push({ i, seg: [f.cell, f.side, to], next: NEIGHBOURS[f.cell][to] });
      still.push(i);
    }
    // Two fronts in the same pipe from both ends meet in it.
    const burst = new Set<number>();
    for (let a = 0; a < stepped.length; a++)
      for (let b = a + 1; b < stepped.length; b++) {
        const x = stepped[a].seg,
          y = stepped[b].seg;
        if (x[0] === y[0] && x[1] === y[2] && x[2] === y[1]) {
          burst.add(stepped[a].i).add(stepped[b].i);
          moves.get(stepped[a].i)!.with = stepped[b].i;
          moves.get(stepped[b].i)!.with = stepped[a].i;
        }
      }
    const next: number[] = [];
    for (const s of stepped) {
      const f = pos[s.i];
      const mv = moves.get(s.i)!;
      if (burst.has(s.i)) {
        f.status = "burst";
        mv.end = "burst";
        continue;
      }
      mv.path.push(s.seg);
      if (s.next < 0) {
        // Out at the rim: the front stays at the port it left by.
        f.side = s.seg[2];
        f.status = "vented";
        mv.end = "vented";
        continue;
      }
      f.cell = s.next;
      f.side = opp(s.seg[2]);
      next.push(s.i);
    }
    // Two fronts at the same port (one arriving where another stands or arrives) burst.
    const at = new Map<number, number>();
    for (let i = 0; i < pos.length; i++) {
      const f = pos[i];
      if (f.status !== "running") continue;
      const k = portKey(f.cell, f.side);
      const other = at.get(k);
      if (other === undefined) {
        at.set(k, i);
        continue;
      }
      for (const j of [i, other]) {
        pos[j].status = "burst";
        const mv = moves.get(j) ?? { front: j, path: [], end: "burst" as FrontStatus };
        mv.end = "burst";
        mv.with = j === i ? other : i;
        moves.set(j, mv);
      }
    }
    active = next.filter((i) => pos[i].status === "running");
  }
  return { fronts: pos, moves: [...moves.values()] };
}

// ---------- the inlets ----------

/** The rim's ports (outer sides of outer cells), clockwise on the picture from the east. */
export const RIM_PORTS: readonly { cell: number; side: number; angle: number }[] = (() => {
  const out: { cell: number; side: number; angle: number }[] = [];
  CELLS.forEach((_, cell) => {
    for (let side = 0; side < 6; side++) {
      if (NEIGHBOURS[cell][side] >= 0) continue;
      const [x, y] = cellXY(cell);
      const a = (side * Math.PI) / 3;
      const px = x + (Math.sqrt(3) / 2) * Math.cos(a),
        py = y + (Math.sqrt(3) / 2) * Math.sin(a);
      // Degrees, clockwise from the east on the picture, rounded so that the order never depends on the last bit.
      const angle = Math.round((((Math.atan2(py, px) * 180) / Math.PI + 360) % 360) * 1000) / 1000;
      out.push({ cell, side, angle });
    }
  });
  return out.sort((a, b) => a.angle - b.angle);
})();

/**
 * The inlets for n fronts: evenly spaced around the rim, the first at `start` degrees (clockwise from the east on the
 * picture; 90 is the bottom), going clockwise on the picture, as the players take turns round the table (E-109).
 */
export function inlets(n: number, start: number): { cell: number; side: number }[] {
  const used = new Set<number>();
  const out: { cell: number; side: number }[] = [];
  for (let k = 0; k < n; k++) {
    const want = (((start + (k * 360) / n) % 360) + 360) % 360;
    let best = -1,
      bestD = Infinity;
    RIM_PORTS.forEach((p, i) => {
      if (used.has(i)) return;
      const d = Math.min(Math.abs(p.angle - want), 360 - Math.abs(p.angle - want));
      if (d < bestD - 1e-9) {
        bestD = d;
        best = i;
      }
    });
    used.add(best);
    out.push({ cell: RIM_PORTS[best].cell, side: RIM_PORTS[best].side });
  }
  return out;
}

/**
 * The inlets of a table in playing order (E-109): the first faces the first player, the right end of the south edge
 * (the `south` players at the south edge share the bottom, centred on it), the rest follow clockwise.
 */
export function tableInlets(n: number, south: number): { cell: number; side: number }[] {
  return inlets(n, 90 - ((360 / n) * (Math.max(1, south) - 1)) / 2);
}
