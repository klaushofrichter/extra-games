// Moving a ship by hand, on the board and on the phone's map: drag it to one of the lit spaces, or tap a space.
/**
 * `svg` hears the finger, `group` holds the track (its units are the track's). `turn()` gives what may be moved now:
 * { ship: {x, y}, lane, targets: [{ x, y, … }] } or null. `follow(p | null, target)` shows the ship under the finger
 * and the space it would go to (null: back to its place); `drop(target, dragged)` moves it. Returns a function that undoes it all.
 */
export function moveByHand(svg, group, { turn, follow, drop }) {
  let held = null;
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(group.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /** The lit space nearest to the finger, if it is near enough. */
  const nearest = (t, p) => { const best = t.targets.reduce((b, x) => (!b || far(x, p) < far(b, p) ? x : b), null); return best && far(best, p) < t.lane * 1.7 ? best : null; };
  const down = (e) => {
    const t = held ? null : turn();
    if (!t) return;
    const p = at(e);
    held = { id: e.pointerId, t, from: p, dragged: false, ship: far(p, t.ship) < t.lane * 1.2 };
    if (held.ship) { try { svg.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }
  };
  const move = (e) => {
    if (!held || e.pointerId !== held.id || !held.ship) return;
    const p = at(e);
    if (!held.dragged && far(p, held.from) < held.t.lane * 0.25) return;
    held.dragged = true;
    follow(p, nearest(held.t, p));
  };
  const up = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const h = held, p = at(e);
    held = null;
    // The turn may have gone meanwhile (a board and a phone can both move the ship).
    const target = e.type === "pointerup" && turn() && (h.dragged || far(p, h.from) < h.t.lane * 0.6) ? nearest(h.t, p) : null;
    if (h.dragged && !target) follow(null, null);
    if (target) drop(target, h.dragged);
  };
  const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
  for (const [k, f] of Object.entries(on)) svg.addEventListener(k, f);
  return () => { for (const [k, f] of Object.entries(on)) svg.removeEventListener(k, f); };
}
