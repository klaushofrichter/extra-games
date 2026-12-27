// A finger carries the tile: from the hand, from where it is being tried, or from where it was just laid. It follows the
// finger over the map and beside it, snaps to the nearest place where it fits, and stays there when let go; let go
// elsewhere, it goes back (on the board it lies there). In one motion: on every frame the carried tile runs after where it should be.
import { localFrame } from "/shared/board-kit.js";
import { tileUrl } from "./shape.js";

/**
 * @param {PointerEvent} e  the finger going down
 * @param {object} view  the map's own side (mapview.js): host, layer, size(), angle(), under(), onView(), rim(), push(), hold()
 * @param {object} t  what is carried (see `tileOf`)
 */
export function carry(e, view, t) {
  const { host, layer } = view, frame = localFrame(layer), hostFrame = localFrame(host);
  const lifted = e.pointerType === "touch" ? 0.45 : 0; // above a finger, which would hide it
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = new Image(), at = { x: 0, y: 0, s: 1, a: 0 };
  img.src = tileUrl(t.id); img.alt = ""; img.draggable = false; img.className = "cq-carried";
  let px = e.clientX, py = e.clientY, going = false, free = false, spot = null, turn = t.turn, run = 0, then = 0, over = false, entered = false, waits = 0;

  const from = (el, f, x, y) => { const r = el.getBoundingClientRect(); return f(x - (r.left + r.width / 2), y - (r.top + r.height / 2)); };
  /** The middle of an element, in the layer's own px from its middle. */
  const middleOf = (el) => { const r = el.getBoundingClientRect(); return from(layer, frame, r.left + r.width / 2, r.top + r.height / 2); };
  const angle = () => turn * 90 + view.angle();
  const draw = () => { img.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${at.a}deg) scale(${at.s})`; };

  function nearest(p) {
    const s = view.size();
    if (Math.abs(p.x) > host.clientWidth / 2 + s * 0.6 || Math.abs(p.y) > host.clientHeight / 2 + s * 0.6) return null;
    const [mx, my] = view.under(p);
    let best = null;
    for (const q of t.places()) {
      const d = Math.hypot(q.x - mx, q.y - my) - (spot && spot.x === q.x && spot.y === q.y ? 0.15 : 0); // it holds on a little
      if (d < 0.7 && (!best || d < best.d)) best = { d, q };
    }
    return best?.q ?? null;
  }
  function goal(dt) {
    const c = middleOf(host), s = view.size(), k = s / 150;
    if (!free) {
      const p = from(host, hostFrame, px, py);
      p.y -= lifted * s;
      // Held at the rim, and not over a place, it draws the land along; just passing by on the way in doesn't.
      const rim = view.rim(p);
      if (!rim) entered = true;
      waits = entered && rim && !spot ? waits + dt : 0;
      if (waits > 0.35) view.push(rim, dt);
      const q = nearest(p);
      if (q?.x !== spot?.x || q?.y !== spot?.y) {
        // It turns by itself to the next way it fits there.
        if (q) turn = [0, 1, 2, 3].map((n) => (turn + n) % 4).find((n) => q.turns.includes(n)) ?? q.turns[0];
        spot = q ? { x: q.x, y: q.y, turn } : null;
        t.snap(spot);
      }
      if (!spot) return { x: c.x + p.x, y: c.y + p.y, s: k * 1.08, a: angle() + (t.tilt ?? 0) };
    }
    if (spot) { const v = view.onView(spot.x, spot.y); return { x: c.x + v.x - host.clientWidth / 2, y: c.y + v.y - host.clientHeight / 2, s: k, a: angle() }; }
    const home = t.goes ?? t.home;
    return home ? { ...middleOf(home), s: home.clientWidth / 150, a: t.lies?.() ?? angle() } : { ...at, s: 0.01 };
  }
  function follow(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - then) / 1000)), to = goal(dt), k = quick ? 1 : 1 - Math.exp(-dt * (spot || free ? 17 : 32));
    then = now;
    at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k; at.s += (to.s - at.s) * k;
    at.a += ((((to.a - at.a) % 360) + 540) % 360 - 180) * k;
    draw();
    if (free && Math.hypot(to.x - at.x, to.y - at.y) < 1.5 && Math.abs(to.s - at.s) < 0.02 && (t.goes || same(t.aim(), spot))) return done();
    run = requestAnimationFrame(follow);
  }
  function done() {
    if (over) return;
    over = true;
    cancelAnimationFrame(run);
    t.home?.classList.remove("cq-away");
    if (t.el) t.el.style.visibility = "";
    view.hold(false);
    img.remove();
  }
  /** Let go beside the places: it lies there, to be taken from there again. */
  function stay() {
    over = true;
    cancelAnimationFrame(run);
    if (t.el) t.el.style.visibility = "";
    t.home?.classList.remove("cq-away");
    const w = layer.clientWidth / 2 - 80, h = layer.clientHeight / 2 - 80;
    at.x = Math.min(w, Math.max(-w, at.x)); at.y = Math.min(h, Math.max(-h, at.y));
    img.classList.add("cq-loose");
    draw();
    t.stay(img, turn, t.from);
    view.hold(false);
  }
  function move(ev) {
    if (ev.pointerId !== e.pointerId) return;
    if (!going && Math.hypot(ev.clientX - px, ev.clientY - py) < 8) return;
    px = ev.clientX; py = ev.clientY;
    t.moved?.(ev);
    if (going) return;
    going = true;
    const start = t.home && t.home.contains(e.target) ? t.home : e.target;
    Object.assign(at, middleOf(start), { s: start === t.home ? t.home.clientWidth / 150 : view.size() / 150, a: start === t.home ? (t.lies?.() ?? angle()) : angle() });
    layer.appendChild(img);
    draw();
    view.hold(true);
    layer.setPointerCapture?.(e.pointerId); // what the finger went down on may go away
    t.home?.classList.add("cq-away");
    if (t.el) t.el.style.visibility = "hidden";
    t.start?.();
    then = performance.now();
    run = requestAnimationFrame(follow);
  }
  function up(ev) {
    if (ev.pointerId !== e.pointerId) return;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    if (!going) return void view.tapped();
    free = true;
    spot = t.end(spot, ev);
    // Let go over the box it came from, it goes back into it.
    const r = t.box?.getBoundingClientRect(), back = r && ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
    if (!spot && t.stay && !back) return stay();
    if (spot) turn = spot.turn;
    setTimeout(done, 900); // whatever happens, the carried tile goes
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
const same = (a, b) => (a && b ? a.x === b.x && a.y === b.y && a.turn === b.turn : !a && !b);

/**
 * The tile to move, as something to carry, or null when this player has none to move now.
 * @param {"hand" | "aim" | "last"} what  where the finger took it; "last" is the tile just laid, which comes up again
 * @param {{ now: () => { view: object, mine: boolean }, act: (name: string, payload: unknown) => void, home: HTMLElement, box?: HTMLElement, lies?: () => number, tilt?: number, turn: number, began?: () => void, stay?: (img: HTMLElement, turn: number, from: object | null) => void }} o
 *   turn: how it lies in the hand, as a turn on the map; lies: the same on the screen, in degrees; stay: let go beside the
 *   places, it stays there (else it goes home), `from`: where it was tried or laid before; box: let go over it, it goes home
 */
export function tileOf(what, el, { now, act, home, box, lies, tilt, turn, began, stay }) {
  const { view: v, mine } = now(), laid = what === "last";
  if (!mine || v.phase !== (laid ? "plant" : "lay") || !v.tile) return null;
  const id = v.tile, last = v.map.at(-1), from = laid ? { x: last.x, y: last.y, turn: last.turn } : v.aim;
  let sent = laid ? null : v.aim;
  const places = () => { const n = now(); return n.mine && n.view.phase === "lay" && n.view.tile === id ? n.view.places : []; };
  const aim = (spot) => { if (!same(sent, spot)) act("aim", spot ?? {}); sent = spot; };
  return {
    id, places, home, box, lies, tilt, stay, from, el: laid ? el : null, turn: laid ? v.map.at(-1).turn : v.aim?.turn ?? turn, aim: () => now().view.aim,
    start() { began?.(); if (laid) act("lift", null); },
    snap: (spot) => spot && places().length && aim(spot),
    /** Let go: it stays where it snapped in, or lies beside the map, or goes back (with one place only it goes there). */
    end(spot) {
      const all = places();
      if (!spot && !stay && all.length === 1) spot = now().view.aim ?? { x: all[0].x, y: all[0].y, turn: all[0].turns[0] };
      if (all.length) { if (laid && !spot) sent = {}; aim(spot); }
      return all.length ? spot : null;
    },
  };
}

/**
 * The open tile as something to carry: onto the tile in the hand, and they change places; onto a place where it fits, and
 * it is taken and tried there. Let go elsewhere, it goes back (Klaus).
 * @param {{ now: () => { view: object, mine: boolean }, act: (name: string, payload: unknown) => void, home: HTMLElement, hand: HTMLElement, turn: number, offer: (places: object[] | null) => void }} o  home: where it lies open
 */
export function otherOf({ now, act, home, hand, turn, offer }) {
  const { view: v, mine } = now(), id = v?.other;
  if (!mine || v.phase !== "lay" || !id || !v.otherPlaces.length) return null;
  const may = () => { const n = now(); return n.mine && n.view.phase === "lay" && n.view.other === id; };
  const over = (ev) => { const r = hand.getBoundingClientRect(); return ev.clientX > r.left - 12 && ev.clientX < r.right + 12 && ev.clientY > r.top - 12 && ev.clientY < r.bottom + 12; };
  const t = {
    id, home, turn, lies: () => 0, places: () => (may() ? now().view.otherPlaces : []), aim: () => (now().view.tile === id ? now().view.aim : null),
    start: () => offer(v.otherPlaces),
    snap() {},
    moved: (ev) => hand.classList.toggle("cq-meet", over(ev)),
    end(spot, ev) {
      hand.classList.remove("cq-meet");
      offer(null);
      if (!may()) return null;
      if (over(ev)) { t.goes = hand; act("swap", null); return null; }
      if (spot) act("swap", spot);
      return spot;
    },
  };
  return t;
}
