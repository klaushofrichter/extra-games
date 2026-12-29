// What a laid tile is: a small sign beside it, after a tap. Each place on it has a line, and its tiles light up on the map.
// It goes by itself after some seconds, or at a tap.
import { esc } from "/shared/board-kit.js";
import { ATLAS, SHEET } from "./atlas.js";
import { often, partsOf } from "./about.js";
import { spotFor } from "./bar.js";
import { LARGE } from "./guests.js";
import { spotOf } from "./mapview.js";

export const SIGN_MS = 5500;
const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const ICON = {
  town: `<path d="M3 17c4-6 14-6 18 0z" fill="#e8cf93"/><path d="M12 15V8M12 8c-3-3-6-1-7 1M12 8c3-3 6-1 7 1M12 8c-1-3-3-4-5-4M12 8c1-3 3-4 5-4" stroke="#7fc25a" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  road: `<path d="M2 9h20M2 15h20" stroke="#8a5f33" stroke-width="2"/><path d="M5 7v10M9 7v10M13 7v10M17 7v10M21 7v10" stroke="#d9ac6b" stroke-width="2.6"/>`,
  tower: `<path d="M9 20l1.4-12h3.2L15 20z" fill="#f1e6d2"/><path d="M9.7 13h4.6l.4 3.4H9.3z" fill="#d8503f"/><circle cx="12" cy="6" r="2.4" fill="#ffd76a"/><path d="M15 5l6-2v5zM9 5L3 3v5z" fill="#ffd76a" opacity=".6"/>`,
  meadow: `<path d="M3 12c3-5 10-5 14 0-4 5-11 5-14 0z" fill="#ffb24a"/><path d="M16 12l5-4v8z" fill="#ffb24a"/><circle cx="7" cy="11" r="1.1" fill="#24160a"/>`,
  new: `<circle cx="12" cy="12" r="8.6" fill="none" stroke="#e8cf93" stroke-width="2" stroke-dasharray="3.4 3"/><path d="M9.4 9.6c.3-3.4 5.4-3 5 .1-.3 1.8-2.4 1.9-2.4 3.8M12 16.4v.4" stroke="#e8cf93" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  river: `<path d="M2 8c4-4 6 4 10 0s6 4 10 0M2 15c4-4 6 4 10 0s6 4 10 0" stroke="#58b6df" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
};

/** A guest's sign comes softly and goes softly, and stands between for as long as it takes to read it (Klaus). */
const FADE_MS = 1000, TELL_MS = FADE_MS + 8000;
const HAND_MS = 8000;
/** A picture of the sheet, in a square of `px`. */
function picture(name, px) {
  const [x, y, w, h] = ATLAS[name], k = px / Math.max(w, h);
  return `<i class="cq-guest" style="width:${px}px;height:${px}px"><i style="width:${w * k}px;height:${h * k}px;background:url(/games/leeward/assets/atlas.webp) ${-x * k}px ${-y * k}px / ${SHEET[0] * k}px ${SHEET[1] * k}px no-repeat"></i></i>`;
}
/**
 * At the end the sea closes round the map, and what a lighthouse saw seems to stop for no reason: where a gap ended it
 * (E-303). `angle`: how the map is turned, in degrees; the words are the reader's.
 */
export function gapsOf(map, tile, angle = 0) {
  const [x, y] = tile.split(",").map(Number), laid = new Set(map.map((t) => `${t.x},${t.y}`)), q = Math.round(angle / 90);
  const words = ["above", "to the right", "below", "to the left"], sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const out = sides.flatMap(([dx, dy], i) => ([1, 2].every((k) => laid.has(`${x + k * dx},${y + k * dy}`)) ? [] : [(((i + q) % 4) + 4) % 4])).sort().map((i) => words[i]);
  return out.length ? `It saw no further ${out.length > 1 ? `${out.slice(0, -1).join(", ")} and ${out.at(-1)}` : out[0]}: no tile was laid there.` : "";
}
/** The lines for a tile, the place nearest to where it was tapped first. */
export function linesOf(view, tile, at, angle) {
  const far = (p) => Math.min(...p.parts.filter((q) => q.tile === tile).map((q) => { const [x, y] = spotOf(view.map, tile, q.part); return Math.hypot(x - at[0], y - at[1]); }));
  const name = (seat) => view.houses.find((h) => h.seat === seat)?.name ?? "";
  return view.known.filter((p) => p.parts.some((q) => q.tile === tile)).sort((a, b) => far(a) - far(b)).map((p) => {
    const size = n(p.kind === "tower" ? p.tiles.length - 1 : p.tiles.length, "tile"), points = n(p.now, "point"), over = view.phase === "over";
    const what = { town: "Island", road: "Bridge", meadow: "Fishing ground", tower: "Lighthouse" }[p.kind];
    const facts = p.kind === "tower" ? [`sees ${size}`, points]
      : p.kind === "meadow" ? [size, [p.lights && n(p.lights, "lighthouse"), p.shoals && n(p.shoals, "shoal of fish", "shoals of fish")].filter(Boolean).join(", ") || "no lighthouse and no fish", points]
      : [size, p.markets ? n(p.markets, "market") : "", p.open ? "not finished" : "finished", points].filter(Boolean);
    // What has paid has no flags any more: the story knows whose they were.
    const paid = view.log.filter((l) => l.points !== undefined && l.source === p.kind && l.tiles.length === p.tiles.length && l.tiles.every((t) => p.tiles.includes(t)));
    const who = p.flags.length ? p.flags.map((f) => ({ seat: f.seat, text: `${name(f.seat)}: ${n(f.n, "flag")}` })) : paid.map((l) => ({ seat: l.seat, text: `${name(l.seat)} got ${n(l.points, "point")}` }));
    return { kind: p.kind, what, facts: facts.join(" · "), more: over && p.kind === "tower" ? gapsOf(view.map, p.tiles[0], angle) : "", who, none: over || !p.open ? "Nobody held it" : "No flag", glow: { seat: p.flags[0]?.seat ?? paid[0]?.seat ?? -1, tile, tiles: p.tiles, place: p.kind === "tower" ? null : p.parts[0], flags: paid.flatMap((l) => l.flags) } };
  });
}

/**
 * @param {HTMLElement} layer  what it stands in
 * @param {{ view: () => object, land: object, color: (seat: number) => string, place: (x: number, y: number) => { x: number, y: number, size: number }, room: () => { x0: number, y0: number, x1: number, y1: number } }} o  place: a tile's middle in the layer; room: where the sign may stand; clear: what it must not lie on
 */
export function tileSign(layer, { view, land, color, place, room, clear = () => [], onClose }) {
  let el = null, timer = 0, open = "";
  function close(soft = true) {
    if (!el) return;
    const e = el;
    clearTimeout(timer);
    el = null; open = "";
    land.tell([]);
    onClose?.();
    e.classList.add("cq-gone");
    setTimeout(() => e.remove(), !soft ? 0 : e.classList.contains("cq-soft") ? FADE_MS + 40 : 320);
  }
  function stay(ms = SIGN_MS) { clearTimeout(timer); timer = setTimeout(close, ms); }
  /** A second tap on what a sign is about puts it away (true); else what was told before ends: another sign, or a player's flags. */
  function again(key) {
    if (open === key) return close(), true;
    el ? close() : onClose?.();
    return false;
  }
  /**
   * The sign for `key`: near `me` ({ x, y, size } in the layer), where it hides as little as it can of the `land` (tiles) and
   * least of all what it tells about (`told`, places in the layer). `soft`: it comes and goes softly.
   */
  function raise(key, html, me, { told = [], ms = SIGN_MS, soft = false, land: tiles = view().map } = {}) {
    el = document.createElement("div");
    el.className = soft ? "cq-sign cq-soft" : "cq-sign"; open = key;
    if (soft) el.style.setProperty("--fade", `${FADE_MS}ms`);
    el.innerHTML = html;
    layer.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight, r = room(), all = tiles.map((q) => place(q.x, q.y)), seen = (q) => q.x > r.x0 && q.x < r.x1 && q.y > r.y0 && q.y < r.y1;
    const best = spotFor(w, h, me, [...all, ...told, ...told, ...told].filter(seen), [], r, clear()) ?? { x: (r.x0 + r.x1) / 2, y: r.y1 - h / 2 };
    el.style.left = `${best.x - w / 2}px`; el.style.top = `${best.y - h / 2}px`;
    stay(ms);
    return el;
  }
  /** What the tile in hand is; `me`: where it lies in the layer, { x, y, size } (Klaus). `over`: rather over the map than
   *  over what lies beside it, on a phone. */
  function hand(id, me, over = false) {
    if (again(`hand:${id}`)) return;
    const html = `${partsOf(id).map((p) => `<p><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[p.kind]}</svg><span><b>${p.what}</b><small>${p.text}</small></span></p>`).join("")}<p class="cq-often"><em>${often(id)}</em></p>`;
    raise(`hand:${id}`, html, me, { ms: HAND_MS, ...(over ? { land: [] } : {}) }).addEventListener("click", () => close());
  }
  /** Who the guest is, and where: { what, places }. */
  function tell({ what, places }) {
    if (again(what)) return;
    const [name, text] = LARGE[what].sign, told = places.map(([x, y]) => place(x, y));
    raise(what, `<p>${picture(what, 76)}<span><b>${name}</b><small>${text}</small><em>Only a visitor: it changes nothing in the game.</em></span></p>`, told[0], { told, ms: TELL_MS, soft: true }).addEventListener("click", () => close());
  }
  function show(x, y, at) {
    const v = view(), tile = `${x},${y}`;
    if (again(tile)) return;
    const t = v.map.find((q) => q.x === x && q.y === y), lines = t ? linesOf(v, tile, at, land.lies().angle) : [];
    if (!t && !land.added(x, y)) return;
    const river = /^(spring|reach|river|bridge|lake)/.test(t?.id);
    const sign = raise(tile, lines.map((l, i) => `<button type="button" data-n="${i}"${i ? "" : ' class="on"'}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[l.kind]}</svg><span><b>${l.what}</b><small>${l.facts}</small>${l.more ? `<small class="cq-why">${l.more}</small>` : ""}<em>${l.who.map((w) => `<i style="--c:${esc(color(w.seat))}">${esc(w.text)}</i>`).join("") || l.none}</em></span></button>`).join("") + (t ? "" : `<p><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.new}</svg><span><b>Uncharted</b><small>Nobody laid this. The sea grew on here after the last tile, and it counts for nobody.</small></span></p>`) + (river ? `<p><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.river}</svg><span><b>The current</b><small>Nobody can hold it</small></span></p>` : ""), place(x, y), { land: v.map, told: (lines[0]?.glow.tiles ?? []).map((k) => place(...k.split(",").map(Number))) });
    const light = (i) => { if (lines[i]) land.tell([lines[i].glow], { ms: SIGN_MS, follow: false }); };
    light(0);
    sign.addEventListener("click", (e) => {
      const b = e.target.closest("[data-n]"), i = b && Number(b.dataset.n);
      // Another line lights up its place; the lit one, or anywhere else, and the sign goes.
      if (!b || b.classList.contains("on")) return close();
      for (const q of sign.querySelectorAll("button")) q.classList.toggle("on", q === b);
      light(i); stay();
    });
  }
  /** The tile in hand was swapped: its sign, if it stands, tells of the new one, for the full time (E-301). */
  const swapped = (id, me, over) => { if (id && open.startsWith("hand:") && open !== `hand:${id}`) hand(id, me, over); };
  return { show, tell, hand, swapped, close, guest: () => open in LARGE };
}
