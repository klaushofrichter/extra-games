// How the growing map lies on a screen: large tiles at first, smaller ones step by step when the land with the places all
// round it no longer fits, and below the smallest step it scrolls. It turns only when somebody turns it (E-284).

/** Tile sizes in px, largest first. */
export const BOARD_STEPS = [150, 126, 106, 90, 76, 64, 56];
/** Places on both sides of the land, always shown whole: a tile's width each. */
export const RIM = 2;

/**
 * @param {{ x0: number, y0: number, x1: number, y1: number }} b  the outermost tiles
 * @param {{ width: number, height: number }} room  the space for the map, in px
 * @param {number} quarter  how often the map is turned
 * @param {number[]} steps  tile sizes, largest first
 */
export function fit(b, room, quarter = 0, steps = BOARD_STEPS) {
  const w = b.x1 - b.x0 + 1 + RIM, h = b.y1 - b.y0 + 1 + RIM, [W, H] = quarter % 2 ? [h, w] : [w, h];
  const size = steps.find((s) => W * s <= room.width && H * s <= room.height);
  return { size: size ?? steps.at(-1), scroll: size === undefined };
}

/** The size at which all the land shows, however small: for the end. */
export function whole(b, room, quarter = 0) {
  const w = b.x1 - b.x0 + 1.4, h = b.y1 - b.y0 + 1.4, [W, H] = quarter % 2 ? [h, w] : [w, h];
  return Math.min(BOARD_STEPS[0], room.width / W, room.height / H);
}

/** The tiles' outermost places. */
export function bounds(map) {
  const xs = map.map((t) => t.x), ys = map.map((t) => t.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/**
 * A bar whose buttons don't fit the room in one line takes as few lines as it needs, about equally long (E-300).
 * @param {number[]} widths  of its buttons, @param {number} room  the widest it may be
 * @returns {number | null} the width to give it; null: one line fits
 */
export function foldWidth(widths, room, gap = 8, pad = 20) {
  const lines = (w) => { let n = 1, x = 0; for (const b of widths) { if (x && x + gap + b > w - pad) { n++; x = b; } else x += (x ? gap : 0) + b; } return n; };
  const all = widths.reduce((a, b) => a + b + gap, pad - gap);
  if (all <= room) return null;
  const need = lines(room);
  for (let w = Math.ceil(all / need); w < room; w += 10) if (lines(w) <= need) return Math.min(room, w + 6); // (a button's width is a rounded one)
  return room;
}
