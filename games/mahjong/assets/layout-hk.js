// Where things lie on the four-player board (E-177): pure geometry, shared by assets/board-hk.js and the tests. Every
// seat has its own frame: x along its edge (positive to the player's right), y from the board's middle toward the
// player. The seat plate sits 61 px in from the edge (E-193: further out than the platform's 92, as Nebula Express';
// board-hk.js hands seatPlates these places, PLATE_INSET); in front of it, toward the middle, the
// player's discards in rows, the first row nearest the plate; to the plate's right the hidden tiles standing, with the
// flowers and seasons above them; to its left the sets laid down, two to a row. The north and south edges are long and
// shallow (540 px from the middle, 960 along), the east and west ones deep and short (960 and 540), so each kind has its
// own sizes and rows. Everything is sized for the worst case of a hand (MAX below) and kept clear of the platform's
// buttons (the corner arrows, the gear and tools at the bottom-left, the Lobby button at the top-right).

export const C = { x: 960, y: 540 };
/** A discard, the same at every edge. */
export const DT = { w: 46, h: 61, gap: 3 };
/** A stack of the wall: 72 in a square, 18 to a side. E-193: about 13 % larger than before (22 × 29, step 23, at 212
 *  px), the room the plates gave by moving out: the live end's beckoning glow at its widest (3 px ring, 4 px spread, 20
 *  px blur) still ends 7 px or more short of the north and south discards' innermost row in the worst case. */
export const ST = { w: 25, h: 33, step: 26 };
export const WALL_HALF = 9 * ST.step;
export const WALL_Y = 240;
/** How far the live stack's glow reaches beyond the stack at most (board.css, mjb-beckon). */
export const WALL_GLOW = 24;
/** The wall's outer edge, with its shadow. */
export const WALL_OUT = WALL_Y + ST.h / 2 + 6;
/** The seat plate (its size is set in board.css): centre 61 px from the edge (E-193). */
export const PLATE = { w: 280, h: 84, inset: 61 };
/** Where the seat plates go (E-193): the platform's places for the seats, moved out to PLATE.inset from their edge. */
export function platePositions(pos) {
  return (pos ?? []).map((p) => {
    if (!p) return p;
    const q = { ...p };
    if (p.edge === "south") q.y = 1080 - PLATE.inset;
    else if (p.edge === "north") q.y = PLATE.inset;
    else if (p.edge === "east") q.x = 1920 - PLATE.inset;
    else if (p.edge === "west") q.x = PLATE.inset;
    return q;
  });
}
/** A badge sticks out 18 px above the plate, near its right end (games-service's badge convention), 6 px kept clear. */
const BADGE = { up: 18, clear: 6 };
/** The most a seat can have in front of it (E-177): discards in one hand (26 in theory, see docs/decisions.md E-177;
 *  room for 30), four kongs, seven flowers and seasons while playing (the eighth wins at once), 14 hidden tiles. */
export const MAX = { discards: 30, meldTiles: 16, melds: 4, bonus: 8, hidden: 14 };

const LONG = {
  kind: "long", d: 540, hw: 960, perRow: 15,
  MT: { w: 36, h: 48, gap: 1, set: 10 }, BT: { w: 34, h: 45, gap: 2 }, HT: { w: 22, h: 36, gap: 1 },
};
const SHORT = {
  kind: "short", d: 960, hw: 540, perRow: 8,
  MT: { w: 32, h: 43, gap: 1, set: 8 }, BT: { w: 30, h: 40, gap: 2 }, HT: { w: 18, h: 30, gap: 1 },
};
/** A seat's geometry by its edge. */
export const geo = (edge) => (edge === "east" || edge === "west" ? SHORT : LONG);

const plateTop = (g) => g.d - PLATE.inset - PLATE.h / 2;
const plateBottom = (g) => g.d - PLATE.inset + PLATE.h / 2;
/** Space kept beside the plate (from its side to the first tile). */
const SIDE = PLATE.w / 2 + 18;

/** Discards per row: the edge's rows, wider when more than its rows hold (never in a real hand). */
export function perRow(edge, n) {
  const g = geo(edge);
  const rows = g.kind === "long" ? 2 : 4;
  return Math.max(g.perRow, Math.ceil(n / rows));
}

/** The i-th of n discards: rows from the plate toward the middle, each row centred. */
export function discardAt(edge, i, n) {
  const g = geo(edge);
  const per = perRow(edge, n);
  const sx = DT.w + DT.gap, sy = DT.h + DT.gap;
  const row = Math.floor(i / per), col = i % per;
  const bottom = plateTop(g) - BADGE.up - BADGE.clear;
  return { x: -(per * sx - DT.gap) / 2 + col * sx, y: bottom - DT.h - row * sy, w: DT.w, h: DT.h };
}

/** The sets laid down: to the plate's left, two to a row, the first nearest the plate in the row toward the middle. Each
 *  set's tiles from left to right; returns one box per tile, by set. */
export function meldsAt(edge, melds) {
  const g = geo(edge), t = g.MT;
  const top0 = plateTop(g) - 16; // (E-193: two rows end level with the plate, which now lies near the edge)
  const out = [];
  let right = -SIDE, row = 0;
  melds.forEach((m, k) => {
    if (k === 2) (right = -SIDE), (row = 1);
    const n = m.tiles?.length ?? m;
    const w = n * (t.w + t.gap) - t.gap;
    const x0 = right - w;
    out.push(Array.from({ length: n }, (_, i) => ({ x: x0 + i * (t.w + t.gap), y: top0 + row * (t.h + 3), w: t.w, h: t.h })));
    right = x0 - t.set;
  });
  return out;
}

/** Where the next set will lie (for a claimed tile's flight). */
export function nextMeldAt(edge, melds) {
  const all = meldsAt(edge, [...melds, { tiles: [0, 0, 0] }]);
  return all[all.length - 1][1];
}

/** The i-th flower or season: to the plate's right, above the hidden tiles. */
export function bonusAt(edge, i) {
  const g = geo(edge), t = g.BT;
  const y = plateBottom(g) - g.HT.h - 4 - t.h - 4;
  return { x: SIDE + i * (t.w + t.gap), y, w: t.w, h: t.h };
}

/** The i-th hidden tile, standing: to the plate's right, level with its bottom. */
export function hiddenAt(edge, i) {
  const g = geo(edge), t = g.HT;
  return { x: SIDE + i * (t.w + t.gap), y: plateBottom(g) - t.h - 2, w: t.w, h: t.h };
}

/** The plate's box in its seat's frame. */
export const plateAt = (edge) => {
  const g = geo(edge);
  return { x: -PLATE.w / 2, y: plateTop(g), w: PLATE.w, h: PLATE.h };
};
/** Where a badge may be (games-service's convention: 22 px from the plate's right, up to about 100 px wide). */
export const badgeAt = (edge) => {
  const p = plateAt(edge);
  return { x: p.x + p.w - 22 - 100, y: p.y - BADGE.up, w: 100, h: BADGE.up };
};

/** The seat's box on the board: where a tile pulled to the seat is let go (the plate, its discards and its sides). */
export function boxAt(edge) {
  const g = geo(edge);
  const inner = discardAt(edge, MAX.discards - 1, MAX.discards).y - 10;
  const w = g.kind === "long" ? 1000 : 880;
  return { x: -w / 2, y: inner, w, h: g.d - 8 - inner };
}

/** The seat whose share of the board a local point (in that seat's frame) lies in: past the wall, and between the
 *  diagonals to the board's corners. */
export function inShare(edge, l) {
  const g = geo(edge);
  // (on a diagonal itself the short edge's seat has it, so no point belongs to two seats)
  const share = g.kind === "long" ? l.y / g.d > Math.abs(l.x) / g.hw : l.y / g.d >= Math.abs(l.x) / g.hw;
  return l.y > WALL_OUT + 10 && l.y < g.d + 20 && share;
}

/** A point in a seat's frame on the board (rot: the seat's rotation, degrees). */
export function toBoard(rot, x, y) {
  const r = (rot * Math.PI) / 180;
  return { x: C.x + x * Math.cos(r) - y * Math.sin(r), y: C.y + x * Math.sin(r) + y * Math.cos(r) };
}
/** A point on the board in a seat's frame. */
export function toLocal(rot, x, y) {
  const r = (rot * Math.PI) / 180, dx = x - C.x, dy = y - C.y;
  return { x: dx * Math.cos(r) + dy * Math.sin(r), y: -dx * Math.sin(r) + dy * Math.cos(r) };
}
/** A box in a seat's frame as a box on the board (rotations are multiples of 90°). */
export function boxOnBoard(rot, b) {
  const a = toBoard(rot, b.x, b.y), c = toBoard(rot, b.x + b.w, b.y + b.h);
  return { x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), w: Math.abs(c.x - a.x), h: Math.abs(c.y - a.y) };
}

/** The seat's mat (E-179): a darker inlay on the table under the plate, the hidden tiles, the flowers and the sets, so
 *  they read as one rack at the player's edge. */
export function matAt(edge) {
  const g = geo(edge);
  const y = plateTop(g) - 22;
  const w = g.kind === "long" ? 1010 : 880;
  return { x: -w / 2, y, w, h: plateBottom(g) + 10 - y }; // (E-193: 10 px below the plate, which lies near the edge)
}
