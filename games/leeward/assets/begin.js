// Who begins, when the table leaves it to chance: a light runs round the seats, slower and slower, and stops at the
// house that begins. Until then nobody sees whose turn it is, or a tile on the map (Klaus, E-327).

/** When the light goes on, seat by seat, in milliseconds: at least nine steps, then on to the `k`-th of `n` houses. */
export function lightSteps(n, k, chance) {
  const steps = chance ? n * Math.ceil(9 / n) + k : 0, at = [];
  for (let i = 1, wait = 0; i <= steps; i++) at.push((wait += 70 + 190 * (i / steps) ** 3));
  return at;
}
/** How long it is told who begins, before the first turn shows. */
export const BEGINS_MS = 1100;
/** From the draw to the first turn, for a `begins` event. */
export const lightMs = (houses, { seat, chance }) => (lightSteps(houses.length, houses.findIndex((h) => h.seat === seat), chance).at(-1) ?? 0) + BEGINS_MS;

/** The table as it stood before the first tile was drawn. */
export const before = (v) => ({ ...v, phase: "start", turn: -1, turnName: "", tile: null, other: null, places: [], otherPlaces: [], aim: null, choices: [], recalls: [], homes: [], ends: false, onRiver: false, pile: v.pile + (v.tile ? 1 : 0), ...("myTurn" in v ? { myTurn: false } : {}) });
