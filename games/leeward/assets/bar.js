// The buttons on the board stand near the tile they are about, where they hide as little of the land as they can. When the
// tile moves (the map turns, shrinks, scrolls) they go along, and when they need another side they glide there. A finger
// can move them out of the way: there they stay for this turn (Klaus).
import { localFrame } from "/shared/board-kit.js";

const GAP = 16;
/**
 * The best place for a bar of w × h px, by its middle.
 * @param {{ x: number, y: number, size: number }} tile  the tile it is about, by its middle
 * @param {{ x: number, y: number, size: number }[]} land  the laid tiles, @param {{ x: number, y: number }[]} flags
 * @param {{ x0: number, y0: number, x1: number, y1: number }} room  where it has to stay
 * @param {{ x0: number, y0: number, x1: number, y1: number }[]} clear  what it must not lie on: the players' boxes, the panels
 */
export function spotFor(w, h, tile, land, flags, room, clear = []) {
  const s = tile.size / 2 + GAP, near = land.filter((t) => t.x !== tile.x || t.y !== tile.y);
  const xs = new Set([tile.x, tile.x - s - w / 2, tile.x + s + w / 2]), ys = new Set([tile.y, tile.y - s - h / 2, tile.y + s + h / 2]);
  for (let x = room.x0 + w / 2; x <= room.x1 - w / 2 + 1; x += 34) xs.add(x);
  for (let y = room.y0 + h / 2; y <= room.y1 - h / 2 + 1; y += 26) ys.add(y);
  let best = null;
  for (const x of xs) for (const y of ys) {
    if (x - w / 2 < room.x0 - 1 || x + w / 2 > room.x1 + 1 || y - h / 2 < room.y0 - 1 || y + h / 2 > room.y1 + 1) continue;
    const dx = Math.max(0, Math.abs(x - tile.x) - w / 2 - tile.size / 2), dy = Math.max(0, Math.abs(y - tile.y) - h / 2 - tile.size / 2);
    if (dx < GAP - 1 && dy < GAP - 1) continue; // never on the tile itself
    let cost = Math.hypot(dx, dy) + 0.12 * (Math.abs(x - tile.x) + Math.abs(y - tile.y)) - (y > tile.y ? 6 : 0); // rather below, where the hand is
    for (const t of near) {
      if (best && cost >= best.cost) break;
      const a = Math.min(x + w / 2, t.x + t.size / 2) - Math.max(x - w / 2, t.x - t.size / 2), b = Math.min(y + h / 2, t.y + t.size / 2) - Math.max(y - h / 2, t.y - t.size / 2);
      if (a > 1 && b > 1) cost += 150 + (600 * a * b) / (t.size * t.size);
    }
    for (const r of clear) if (x + w / 2 > r.x0 - 6 && x - w / 2 < r.x1 + 6 && y + h / 2 > r.y0 - 6 && y - h / 2 < r.y1 + 6) cost += 20_000;
    for (const f of flags) if (Math.abs(f.x - x) < w / 2 + 14 && f.y > y - h / 2 && f.y - 44 < y + h / 2) cost += 260;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return best;
}

/**
 * @param {HTMLElement} bar
 * @param {HTMLElement} layer  what it moves in; its place is given from there
 */
export function barPlace(bar, layer) {
  let off = null, goal = null, own = null, sig = "", tile = null, frame = 0, then = 0, moved = false;
  const put = (x, y) => { bar.style.transform = `translate(${x - bar.offsetWidth / 2}px, ${y - bar.offsetHeight / 2}px)`; };
  const inside = (p) => { const w = bar.offsetWidth / 2 + 6, h = bar.offsetHeight / 2 + 6; return { x: Math.min(layer.clientWidth - w, Math.max(w, p.x)), y: Math.min(layer.clientHeight - h, Math.max(h, p.y)) }; };
  // Wherever its tile goes, the bar stays whole on the board (Klaus).
  function draw() { if (own) own = inside(own); const p = own ?? (off && inside({ x: tile.x + off.x, y: tile.y + off.y })); if (p) put(p.x, p.y); }
  function glide(now) {
    const k = 1 - Math.exp(-Math.min(0.05, (now - then) / 1000) * 8);
    then = now;
    off.x += (goal.x - off.x) * k; off.y += (goal.y - off.y) * k;
    const there = Math.hypot(goal.x - off.x, goal.y - off.y) < 0.5;
    if (there) off = { ...goal };
    draw();
    frame = there || own || bar.hidden ? 0 : requestAnimationFrame(glide);
  }
  bar.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    moved = false;
    const f = localFrame(layer), from = own ?? (off && { x: tile.x + off.x, y: tile.y + off.y });
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId || !from) return;
      const d = f(ev.clientX - e.clientX, ev.clientY - e.clientY);
      if (!moved && Math.hypot(d.x, d.y) < 12) return;
      moved = true;
      bar.classList.add("cq-moved");
      own = { x: from.x + d.x, y: from.y + d.y };
      draw();
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      for (const [n, g] of [["pointermove", move], ["pointerup", up], ["pointercancel", up]]) window.removeEventListener(n, g);
      bar.classList.remove("cq-moved");
      setTimeout(() => (moved = false), 60);
    };
    for (const [n, g] of [["pointermove", move], ["pointerup", up], ["pointercancel", up]]) window.addEventListener(n, g);
  });
  // A finger that moved the bar pressed none of its buttons.
  bar.addEventListener("click", (e) => { if (moved) { moved = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  return {
    /** The tile is at `now` (its middle and size); `find` gives the bar's middle seen from the tile's, asked again when `key` changes. */
    follow(now, key, find) {
      const fresh = !off;
      tile = now;
      const k = `${key}|${bar.offsetWidth}|${bar.offsetHeight}`;
      if (fresh || k !== sig) {
        sig = k;
        goal = find(bar.offsetWidth, bar.offsetHeight);
        if (fresh || matchMedia("(prefers-reduced-motion: reduce)").matches) off = { ...goal };
        else if (!frame) { then = performance.now(); frame = requestAnimationFrame(glide); }
      }
      draw();
    },
    /** The bar was hidden: it comes again at its place at once. */
    gone() { off = null; cancelAnimationFrame(frame); frame = 0; },
    /** The next turn: a bar that was moved aside stands by its tile again. */
    free() { own = null; },
  };
}
