// What the board and the phones say alike: the words for a flag to plant or to take back, the story with its rounds, whose
// flags lie where, and a long press on a button that only shows what it is about.
import { esc } from "/shared/board-kit.js";

export const LETTERS = "ABCDEFGHIJKLMNOPQRS";
const many = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const KIND = { town: "Island", road: "Bridge", meadow: "Fishing", tower: "Lighthouse" };

/** The buttons after a tile was laid: where a flag may go (A, B, …), and which lighthouses may be cashed in, with the next letters. */
export function plantButtons(view, color) {
  return view.choices.map((c, i) => `<button data-part="${c.part}"><b>${LETTERS[i]}</b><span>${KIND[c.kind]}<small>${many(c.tiles.length, "tile")} · ${many(c.now, "point")}</small></span></button>`).join("")
    + view.homes.map((h, i) => `<button data-recall="${h.tile}"><b class="cq-own" style="--c:${esc(color)}">${LETTERS[view.choices.length + i]}</b><span>Cash in lighthouse<small>+${h.now} points, the flag comes back</small></span></button>`).join("");
}
/** The lighthouses of the player whose turn it is that see all their tiles: they are cashed in by themselves as the turn ends (E-329). */
export const fullViews = (view) => view.known.filter((p) => p.kind === "tower" && !p.open && p.flags.some((f) => f.seat === view.turn));
/** What stands before those buttons then: nothing to press, but the points and the flag that come anyway. */
export const fullNote = (view) => fullViews(view).map((p) => `<span class="cq-full"><strong>Lighthouse complete</strong><small>+${p.now} points, cashed in automatically</small></span>`).join("");
/** The word under the points of such a lighthouse as they are paid; "" for all others (one with a full view can't be cashed in by hand). */
export const paidNote = (view, p) => (p.source === "tower" && view.known.some((q) => q.kind === "tower" && !q.open && q.parts[0].tile === p.tile) ? "Lighthouse complete" : "");
/** The word on the button that does nothing: with nothing to plant there is nothing to refuse. */
export const passWord = (view) => (view.choices.length ? "No flag" : "Go on");
/** The letters on the map that belong to those buttons. */
export function plantMarks(view, color) {
  const at = view.map.at(-1);
  return [...view.choices.map((c, i) => ({ part: c.part, letter: LETTERS[i], tile: `${at.x},${at.y}` })), ...view.homes.map((h, i) => ({ home: true, letter: LETTERS[view.choices.length + i], tile: h.tile, color }))];
}
/** The place a button or a letter is about, for the map's `tell`; a lighthouse with the two points of each tile it sees. */
export function placeOf(view, data) {
  const h = (data.recall || data.home) && view.homes.find((q) => q.tile === (data.recall ?? data.home));
  if (h) return { seat: view.turn, tile: h.tiles[0], tiles: h.tiles, each: h.tiles.slice(1), per: "+2" };
  const part = data.part ?? data.mark, c = part !== undefined && view.choices.find((q) => String(q.part) === part);
  if (!c) return null;
  const at = view.map.at(-1), tile = `${at.x},${at.y}`;
  return c.kind === "tower" ? { seat: view.turn, tile, tiles: c.tiles, each: c.tiles.filter((t) => t !== tile), per: "+2" } : { seat: view.turn, tile, tiles: c.tiles, place: { tile, part: c.part }, points: c.now };
}

/**
 * A finger that rests on a button shows what it is about, for as long as it rests and a little longer; letting go does nothing.
 * @param {HTMLElement} el  where the buttons are, @param {(data: DOMStringMap) => object | null} about, @param {(place: object | null, ms: number) => void} show
 * @param {AbortSignal} signal  takes the listeners off the window when the game closes
 */
export function longPress(el, about, show, signal) {
  let timer = 0, held = false;
  const end = () => { clearTimeout(timer); timer = 0; if (held) { show(held, 3500); setTimeout(() => (held = false), 80); } };
  el.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button"), place = b && about(b.dataset);
    clearTimeout(timer); held = false;
    if (!place) return;
    const x = e.clientX, y = e.clientY;
    const off = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    const move = (ev) => { if (ev.pointerId === e.pointerId && Math.hypot(ev.clientX - x, ev.clientY - y) > 14 && !held) { clearTimeout(timer); off(); } };
    const up = (ev) => { if (ev.pointerId === e.pointerId) { off(); end(); } };
    timer = setTimeout(() => { held = place; show(place, 0); }, 450);
    for (const [n, f] of [["pointermove", move], ["pointerup", up], ["pointercancel", up]]) window.addEventListener(n, f, { signal });
  });
  el.addEventListener("click", (e) => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

/** A player's flags on the map, each with what it holds and what that pays now; at the end where their points came from. */
export function flagsOf(view, seat) {
  if (view.phase === "over") return view.log.filter((p) => p.seat === seat && p.points);
  return view.banners.filter((b) => b.seat === seat).map((b) => {
    const p = view.known.find((q) => q.parts.some((r) => r.tile === b.tile && r.part === b.part));
    return { seat, tile: b.tile, tiles: p?.tiles ?? [b.tile], flags: [b], points: p?.now ?? 0 };
  });
}
/** The players as the table ranks them: most points first. */
export const ranked = (view) => [...view.houses].sort((a, b) => b.score - a.score);

/**
 * The story, the newest first: a line between the rounds, and before the last count. Each line has its number in `data-line`.
 * @param {(seat: number) => string} color
 * @param {(p: object, name: string) => string} line  the inside of a line, @param {number} [most]  how many lines while the game goes on
 */
export function story(view, color, line, most = Infinity) {
  const name = (seat) => esc(view.houses.find((h) => h.seat === seat).name), over = view.phase === "over", out = [];
  let round = null, last = null;
  for (let n = view.log.length - 1; n >= 0 && (over || view.log.length - n <= most); n--) {
    const p = view.log[n];
    if (p.end && last === null) {
      last = true;
      const sum = view.houses.map((h) => [h.seat, view.log.filter((q) => q.end && q.seat === h.seat).reduce((s, q) => s + (q.points ?? 0), 0)]).sort((a, b) => b[1] - a[1]);
      out.push(`<h4 class="cq-count-last">The last count</h4><p class="cq-sums">${sum.map(([s, k]) => `<span style="--c:${esc(color(s))}">${name(s)} <b>+${k}</b></span>`).join("")}</p>`);
    }
    if (!p.end && p.round && p.round !== round) {
      if (last) { last = false; out.push(`<h4 class="cq-count-last">The last tile lies</h4>`); }
      round = p.round;
      out.push(`<h4>Round ${round}</h4>`);
    }
    out.push(`<button type="button"${p.points === undefined ? ' class="cq-planted"' : ""} data-line="${n}" style="--c:${esc(color(p.seat))}">${line(p, name(p.seat))}</button>`);
  }
  return out.join("");
}

/** A number of quarter turns as 0 to 3. */
export const mod4 = (n) => ((n % 4) + 4) % 4;
/** The tile in the hand turns the short way round: from `from` quarter turns to where `to` shows the same. */
export const shortWay = (from, to) => from + ((mod4(to - from) + 2) % 4) - 2;
