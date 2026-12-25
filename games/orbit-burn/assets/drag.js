// Moving a ship by hand, on the board and on the phone's map: drag it to one of the lit spaces, or tap a space. The
// phone's map can also be pushed around with the finger.
/**
 * `svg` hears the finger, `group` holds the track (its units are the track's). `turn()` gives what may be moved now:
 * { ship: {x, y}, lane, targets: [{ x, y, … }], others? } or null. `others` are spaces that are not lit: a ship may be dragged there,
 * and the rules say whether it can go (`target.other`: true, with `lit`, the lit space it would go to otherwise). `follow(p | null, target)` shows the ship under the finger
 * and the space it would go to (null: back to its place); `drop(target, dragged)` moves it. With `pan(dx, dy)` (pixels) a
 * finger beside the ship pushes the map, and a ship held at the map's edge takes the map along. Returns a function that
 * undoes it all.
 */
export function moveByHand(svg, group, { turn, follow, drop, pan }) {
  let held = null, frame = 0;
  const SLACK = 9, EDGE = 44; // pixels
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(group.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /** The lit space nearest to the finger, if it is near enough. */
  const nearest = (t, p) => { const best = t.targets.reduce((b, x) => (!b || far(x, p) < far(b, p) ? x : b), null); return best && far(best, p) < t.lane * 1.7 ? best : null; };
  /** Where a dragged ship would go: the space under it, lit or not. */
  const under = (t, p) => { const lit = nearest(t, p), best = nearest({ ...t, targets: [...t.targets, ...(t.others ?? [])] }, p); return best && !t.targets.includes(best) ? { ...best, other: true, lit } : lit; };
  const carry = () => { const p = at(held.last); follow(p, nearest(held.t, p)); };
  /** A ship held at the edge: the map comes along, frame by frame. */
  const edge = () => {
    if (!held?.dragged || !pan) return void (frame = 0);
    const r = svg.getBoundingClientRect(), { clientX: x, clientY: y } = held.last;
    // Over a lit space it stays: that is where the ship was going.
    const there = nearest(held.t, at(held.last));
    // Only the way the finger went: a ship may well lie at the edge when it is taken.
    const mx = x - held.first.clientX, my = y - held.first.clientY;
    const dx = there ? 0 : mx < -20 && x < r.left + EDGE ? 5 : mx > 20 && x > r.right - EDGE ? -5 : 0, dy = there ? 0 : my < -20 && y < r.top + EDGE ? 5 : my > 20 && y > r.bottom - EDGE ? -5 : 0;
    if (dx || dy) { pan(dx, dy); carry(); }
    frame = requestAnimationFrame(edge);
  };
  const down = (e) => {
    const t = held ? null : turn();
    if (held || (!t && !pan)) return;
    held = { id: e.pointerId, t, first: e, last: e, dragged: false, pushed: false, ship: !!t && far(at(e), t.ship) < t.lane * 1.2 };
    if (held.ship || pan) { try { svg.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }
  };
  const move = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const before = held.last, gone = Math.hypot(e.clientX - held.first.clientX, e.clientY - held.first.clientY);
    if (held.ship) {
      held.last = e;
      if (!held.dragged && gone < SLACK) return;
      held.dragged = true;
      carry();
      if (!frame && pan) frame = requestAnimationFrame(edge);
    } else if (pan && (held.pushed || gone >= SLACK)) {
      held.pushed = true;
      held.last = e;
      pan(e.clientX - before.clientX, e.clientY - before.clientY);
    }
  };
  const up = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const h = held, p = at(e);
    held = null;
    // The turn may have gone meanwhile (a board and a phone can both move the ship).
    const target = e.type === "pointerup" && h.t && !h.pushed && turn() ? (h.dragged ? under(h.t, p) : nearest(h.t, p)) : null;
    if (h.dragged && !target) follow(null, null);
    if (target) drop(target, h.dragged);
  };
  const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
  for (const [k, f] of Object.entries(on)) svg.addEventListener(k, f);
  return () => { held = null; cancelAnimationFrame(frame); for (const [k, f] of Object.entries(on)) svg.removeEventListener(k, f); };
}
