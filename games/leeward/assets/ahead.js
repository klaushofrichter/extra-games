// The phone doesn't wait for the table to show a swap of the two tiles (E-304): it knows both and where each fits. The
// table still decides; what it says replaces what was shown, and a swap it refuses is taken back.

/** What the player sees once the open tile is taken instead, as the rules' `swap` makes it. (`ends`: whether laying it would end the turn, only the table knows; until then nothing is laid by a mere second tap.) */
export function swappedView(v) {
  const one = v.otherPlaces.length === 1 ? v.otherPlaces[0] : null;
  return { ...v, tile: v.other, other: v.tile, places: v.otherPlaces, otherPlaces: v.places, aim: one ? { x: one.x, y: one.y, turn: one.turns[0] } : null, ends: true };
}
const can = (v) => !!v?.myTurn && v.phase === "lay" && !!v.other && v.otherPlaces.length > 0;

/**
 * @param {{ show: (view: object) => void, send: () => Promise<boolean>, late?: number }} o  show: draws a view that the table hasn't sent;
 *   send: asks the table for the swap, false if it refuses; late: how long its answer may take, in ms, before the table's view counts again
 */
export function swapAhead({ show, send, late = 4000 }) {
  let truth = null, flipped = false, busy = null, came = null;
  const seen = () => (flipped && can(truth) ? swappedView(truth) : truth);
  async function push() {
    while (flipped) {
      const arrives = new Promise((ok) => { came = () => ok(true); });
      if (await send()) { let t; const there = await Promise.race([arrives, new Promise((ok) => { t = setTimeout(() => ok(false), late); })]); clearTimeout(t); if (there) continue; }
      if (flipped) { flipped = false; show(truth); }
    }
  }
  return {
    /** The table's view: what to draw for it. */
    table(v) {
      if (truth && busy) {
        if (v.turn !== truth.turn || v.phase !== "lay") { flipped = false; came?.(); }
        else if (v.moves !== truth.moves && v.tile === truth.other && v.other === truth.tile) { flipped = !flipped; came?.(); } // the swap arrived
      }
      truth = v;
      return seen();
    },
    /** A tap on the open tile: shown at once, as often as somebody taps. */
    swap() {
      if (!can(seen())) return false;
      flipped = !flipped;
      show(seen());
      busy ??= push().finally(() => { busy = null; came = null; });
      return true;
    },
    /** Every other move waits until the table has the tile that is shown. */
    settled: () => busy ?? Promise.resolve(),
  };
}
