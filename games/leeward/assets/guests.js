// Who comes by on the living sea (life.js): what swims, what flies over, and a few large guests hardly anybody gets to see. All
// draw with put(list, picture, x, y, size, turn, …): `low` lies in the water under the bridges and the mist, `top` flies
// over everything.

import { RIVER } from "./tiles.js";

// ---------- in the water: rare, so that each is a surprise (Klaus) ----------
export const SWIMMERS = ["dolphin", "whale", "turtle", "manta", "dolphin", "shark", "jelly", "octopus", "puffer", "lionfish", "eagle", "flying"];
/** Who comes next: never the same twice running, dolphins twice as likely as the others. */
export function visitor(last, roll) { const all = SWIMMERS.filter((w) => w !== last); return all[Math.floor(roll * all.length)]; }
/** How long each stays, in seconds. */
export const stays = (what) => LARGE[what]?.lasts ?? { whale: 10, dolphin: 5.4, flying: 5.2, jelly: 17, octopus: 13 }[what] ?? 11;
const DEEP = [0.1, 0.48, 0.6], SIZE = { whale: 0.52, shark: 0.24, puffer: 0.15, lionfish: 0.18, eagle: 0.26 };
const mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
/** 0 before a, 1 between b and c, 0 again after d. */
const swell = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

function splash(put, low, u, v, g, size) {
  put(low, "ring", u, v, size + g * 0.42, 0, { alpha: 0.8 * (1 - g / 0.45) });
  put(low, "puff", u, v, size * 2, 0, { alpha: 0.7 * (1 - g / 0.45) });
}
/** Out of the water and in again, one after another: dolphins, flying fish. */
function leap(put, low, top, what, s, [x, y, h], { many, apart, beat, size, wide }) {
  const cx = Math.cos(h), sy = Math.sin(h);
  for (let i = 0; i < many; i++) {
    const q = (s - i * apart) / beat, n = Math.floor(q), f = q - n, along = -0.42 + 0.3 * Math.min(2.99, Math.max(0, q)) + i * 0.02, side = (i - (many - 1) / 2) * wide;
    if (q < 0 || n > 2) continue;
    const u = x + cx * along - sy * side, v = y + sy * along + cx * side, up = Math.sin(Math.PI * f), air = f > 0.14 && f < 0.86;
    for (const [g, at] of [[f - 0.14, 0.14], [f - 0.86, 0.86]]) if (g > 0 && g < 0.45) { const back = (f - at) * 0.3; splash(put, low, u - cx * back, v - sy * back, g, 0.06 * (size / 0.2)); }
    put(air ? top : low, what, u, v, size * (0.86 + 0.3 * up), h, { alpha: air ? 1 : 0.45, dye: air ? null : [0.1, 0.5, 0.62] });
  }
}
/** The guest in the water, `s` seconds after it came. @param {[number, number, number]} spot  where, and which way */
export function swim(put, low, top, what, s, spot, t, clear = () => 1) {
  if (LARGE[what]) return LARGE[what].draw(put, low, top, s, spot, t, clear);
  const [x, y, h] = spot, p = s / stays(what), cx = Math.cos(h), sy = Math.sin(h), deep = Math.sin(Math.PI * Math.min(1, p)) ** 0.6;
  if (what === "dolphin") return leap(put, low, top, what, s, spot, { many: 3, apart: 0.55, beat: 1.45, size: 0.2, wide: 0.11 });
  if (what === "flying") return leap(put, low, top, what, s, spot, { many: 6, apart: 0.24, beat: 1.25, size: 0.13, wide: 0.075 });
  if (what === "jelly") {
    // Four of them drift along; each closes its bell and glides on a little.
    for (let i = 0; i < 4; i++) {
      const beat = s * 0.62 + i * 0.27, k = beat % 1, go = (Math.floor(beat) + 1 - (1 - k) ** 2.2) * 0.034 - 0.2, side = (i - 1.5) * 0.13 + Math.sin(s * 0.5 + i * 2) * 0.02, back = (i % 2) * 0.12;
      const u = x + cx * (go - back) - sy * side, v = y + sy * (go - back) + cx * side, wide = 1 - 0.24 * Math.sin(Math.PI * Math.min(1, k * 2.2));
      put(low, "jelly", u, v, 0.2 + (i % 3) * 0.02, h + Math.sin(s * 0.7 + i) * 0.16, { alpha: 0.86 * Math.min(1, deep * 1.2), wide });
    }
    return;
  }
  if (what === "octopus") {
    // By fits and starts, its arms trailing; it goes pale and dark.
    const beat = s * 0.55, k = beat % 1, go = (Math.floor(beat) + 1 - (1 - k) ** 3) * 0.085 - 0.3;
    return void put(low, "octopus", x + cx * go, y + sy * go, 0.34 * (1 + 0.05 * Math.sin(s * 2)), h + Math.sin(s * 0.8) * 0.14, { alpha: 0.92 * deep, wide: 1 - 0.3 * Math.sin(Math.PI * Math.min(1, k * 1.8)), dye: p < 0.12 || p > 0.88 ? DEEP : null });
  }
  const run = what === "whale" ? 0.34 : what === "puffer" || what === "lionfish" ? 0.4 : 0.75, u = x + cx * run * (p - 0.5), v = y + sy * run * (p - 0.5), turn = h + Math.sin(t * 1.4) * 0.07;
  const near = what === "whale" || what === "puffer" || what === "lionfish"; // swims so high that its colours show
  // A pufferfish blows itself up once, for a while.
  const size = (SIZE[what] ?? 0.2) * (what === "puffer" ? 1 + 0.55 * swell(s, 4, 4.7, 7, 8.4) : 1);
  put(low, what, u, v, size, turn, { alpha: deep * (near ? 0.95 : 0.72), dye: near && p > 0.25 && p < 0.75 ? null : DEEP });
  if (what !== "whale") return;
  for (let i = 0; i < 9; i++) { const g = (s - 3 - i * 0.07) / 1.7; if (g > 0 && g < 1) put(top, "puff", u + cx * 0.13 + (0.03 + g * 0.2) * Math.cos(i * 2.4) * 0.6 + g * 0.1, v + sy * 0.13 + (0.03 + g * 0.2) * Math.sin(i * 2.4) * 0.6 - g * 0.04, 0.05 + g * 0.15, 0, { alpha: 0.85 * (1 - g) }); }
  for (const at of [2.2, 7.4]) { const g = (s - at) / 1.8; if (g > 0 && g < 1) put(low, "ring", u, v, 0.3 + g * 0.55, 0, { alpha: 0.5 * (1 - g) }); }
}

const bubbles = (put, low, x, y, s, from, to, wide, many = 10) => { for (let i = 0; i < many; i++) { const g = ((s - from) * 0.9 + i * 0.37) % 1, a = i * 2.4; if (s > from && s < to) put(low, i % 3 ? "puff" : "ring", x + Math.cos(a) * wide * (0.3 + 0.7 * ((i * 0.61) % 1)), y + Math.sin(a) * wide * (0.3 + 0.7 * ((i * 0.61) % 1)), 0.03 + g * 0.07, 0, { alpha: 0.75 * (1 - g) }); } };
/** Whether a tile shows nothing but water, shoals included: no island, bridge or lighthouse. */
export const waterOnly = (tile) => !tile.tower && tile.parts.every((p) => p.kind === "meadow" || p.kind === "river");
/**
 * The large ones, in the order in which a swipe calls them; another one goes here. `lasts`: seconds; `draw`: what draws
 * it; `cues`: its sounds, each [name, seconds after it came] (the board plays them, and the drawing keeps time with them);
 * `sign`: its name and what a tap on it tells (sign.js). It goes from a place of water straight to the one beside it
 * (Klaus), or stays on one (`alone`), which is the whirlpool where there is one (`pool`); `off`: it has left its place
 * after so many seconds.
 */
export const LARGE = {
  sub: { lasts: 25.4, draw: submarine, cues: [["gurgle", 0.6], ["gurgle", 10], ["conch", 13.9]], sign: ["The Nautilus", "Captain Nemo’s submarine, from the novel by Jules Verne. First it has a good look round, then it sails on."] },
  kraken: { lasts: 19, draw: kraken, alone: true, cues: [["gurgle", 2.4], ["gurgle", 8], ["whale", 9.5]], sign: ["The kraken", "The giant of the old sailors’ tales, with arms that could pull down a ship. This one only wants to see who is playing."] },
  nessie: { lasts: 22, draw: nessie, cues: [["gurgle", 1], ["gurgle", 4.4], ["whale", 6.4]], sign: ["Nessie", "The monster of Loch Ness in Scotland, seen by many and never proved. It seems to be on holiday in warmer water."] },
  pirates: { lasts: 24, draw: pirates, cues: [["wave", 1], ...[11, 11.28, 11.56, 12.4, 12.68, 12.96].map((at) => ["cannon", at])], sign: ["A pirate ship", "It comes out of the fog, fires a salute, and is gone before anybody can ask about the treasure."] },
  lizard: { lasts: 21, draw: lizard, cues: [["wave", 1], ["gurgle", 7.4], ["whale", 10.8], ["splash3", 14.6]], sign: ["The great sea lizard", "A giant cousin of the marine iguanas, which really do dive for their food. It comes up for one roar, then it sleeps on."] },
  saucer: { lasts: 19.4, draw: saucer, alone: true, pool: true, off: 15.4, cues: [["countdown", 0], ["saucer", 2.4], ["launch", 8.4], ["splash2", 8.6]], sign: ["A flying saucer", "Its base lies on the bottom of the sea, and it starts through the whirlpool. Where it flies, nobody knows."] },
  // Those in the air (`air`) fly over the map like the birds, from mist to mist: `pace` tiles a second, `size` in tiles;
  // `lead`: they are heard so many seconds before they are seen. `lasts` depends on how far they have to go.
  zeppelin: { air: true, pace: 0.42, size: 1.4, lead: 1.5, lasts: 30, draw: zeppelin, cues: [["zeppelin", 0], ["zeppelin", 10.6]], sign: ["A zeppelin", "An airship from the 1930s, on its round over the islands. It is in no hurry, and its passengers have the best view of all."] },
  concorde: { air: true, pace: 3.4, size: 1.1, lead: 1.6, lasts: 6, draw: concorde, cues: [["concorde", 0]], sign: ["Concorde", "It crossed the Atlantic in three and a half hours, twice as fast as sound. If you can read this, it is gone already."] },
  dragon: { air: true, pace: 1.05, size: 1.05, lead: 0.3, lasts: 12, draw: dragon, cues: [["dragon", 0]], sign: ["A dragon", "Old charts said that dragons live where nobody has been. Now that you chart the sea, this one is looking for a quieter place."] },
};
export const SURPRISES = Object.keys(LARGE);
const MINUTE = 60_000;
/**
 * One after the other: `next` brings the first that has a place now (`put` tries it and says
 * whether it had). Those before it stay where they are, so they come next; it goes to the end (Klaus, E-328).
 */
export function inTurn(names) {
  const line = [...names];
  return {
    next(put) {
      const i = line.findIndex((what) => put(what));
      if (i >= 0) line.push(...line.splice(i, 1));
      return i >= 0;
    },
  };
}
/**
 * When the large ones come by themselves (E-301): the first 8 to 12 minutes into a game, then one 12 to 16 minutes after
 * the other, two or three in a game of 40 minutes. In turn, in any order, so that none comes twice before all did; the next
 * game goes on where the last one ended (E-328).
 */
export function largeClock(random = Math.random) {
  const order = SURPRISES.map((what) => [random(), what]).sort((a, b) => a[0] - b[0]), line = inTurn(order.map(([, what]) => what));
  let at = 0, retry = 0;
  return {
    /** A new game. */
    start(now) { at = now + (8 + 4 * random()) * MINUTE; retry = 0; },
    due: (now) => at > 0 && now >= at && now >= retry,
    /** It is time: `put` brings the named one and says whether it had a place; without one for any, it is tried again soon. */
    came(put, now) {
      const here = line.next(put);
      if (here) at = now + (12 + 4 * random()) * MINUTE; else retry = now + 10_000;
      return here;
    },
  };
}
/** The board's: it goes on when the sea is made anew (another look chosen in the settings). */
export const LARGE_CLOCK = largeClock();
/** The sounds of those that come by themselves. */
export const CUES = { whale: [["whale", 2.6]], dolphin: [["dolphin", 0.3]], flying: [["splash3", 0.5]] };
/** The places a large one is on, `s` seconds after it came: one, or two beside each other; none before it can be seen, and
 *  none for the saucer once it is off. */
export function placesOf(what, s, [x, y, h, path]) {
  const g = LARGE[what];
  if (g.air) { const at = path && airAt(what, s, [x, y, h, path]); return at && s > g.lead ? [[Math.round(at[0]), Math.round(at[1])]] : []; }
  if (s < 0.8 || s > g.lasts - 0.6 || s > (g.off ?? Infinity)) return [];
  const here = [Math.round(x), Math.round(y)];
  return g.alone ? [here] : [here, [Math.round(x + Math.cos(h)), Math.round(y + Math.sin(h))]];
}
/** Where a large one comes up, [x, y, heading], or null: the kraken stays on one place of water, the others go from one
 *  straight to the one beside it (Klaus); on the best there are. @param {{ x: number, y: number, less: number, pool?: [number, number] }[]} places */
export function wayOf(what, places, random) {
  const g = LARGE[what] ?? {}, ways = g.alone
    ? places.map((p) => ({ less: g.pool && p.pool ? -1 : p.less, way: [...((g.pool && p.pool) || [p.x, p.y]), random() * 6.283] }))
    : places.flatMap((p) => places.filter((q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) === 1).map((q) => ({ less: p.less + q.less, way: [p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x)] })));
  const least = Math.min(...ways.map((w) => w.less)), best = ways.filter((w) => w.less === least);
  return best[Math.floor(random() * best.length)]?.way ?? null;
}
/** Whether a place is in full view (E-331): its tile, by its middle and size on the board, lies under none of the boxes and windows
 *  and not in the outer rim, where the players' names are. @param {{ x: number, y: number, size: number }} tile
 *  @param {{ x0: number, y0: number, x1: number, y1: number }[]} covers @param {{ w: number, h: number }} board */
export function inView({ x, y, size }, covers, { w, h }, rim = 0) {
  const r = size / 2;
  return x - r >= rim && y - r >= rim && x + r <= w - rim && y + r <= h - rim && !covers.some((c) => x + r > c.x0 && x - r < c.x1 && y + r > c.y0 && y - r < c.y1);
}
/** Whether the game is in full swing: the current, if there is one, is laid to its end, and some land beside it. Only then do
 *  those in the air come (Klaus). @param {{ id: string }[]} map */
export function inSwing(map) {
  const land = map.filter((t) => !RIVER.some((r) => r.id === t.id)).length;
  return land >= 6 && (land === map.length || map.some((t) => t.id === "lake"));
}
/** The way of one in the air over `at`, as `spot`: [x, y, heading, { first, last, lasts }], or null if it shows nowhere. */
export function airWay(what, at, h, clear, reach) {
  const { size, pace, lead } = LARGE[what], path = flight({ bird: what, size, n: [1, 1], way: "row" }, at, h, clear, reach);
  path.first -= size / 2; path.last += size / 2;
  return [at.x, at.y, h, { ...path, lasts: lead + (path.last - path.first) / pace }];
}
/** Where it is `s` seconds after it came. */
export function airAt(what, s, [x, y, h, { first }]) {
  const { pace, lead } = LARGE[what], q = first + Math.max(0, s - lead) * pace;
  return [x + Math.cos(h) * q, y + Math.sin(h) * q];
}
/** Those that leap out of the water: they need more room than those that swim, over two places of water and never over a bridge (Klaus). */
export const LEAPERS = ["dolphin", "flying"];
/** Where they leap: along the middle of two such places side by side; or null. */
export function leapOver(places, random) {
  const way = wayOf("", places, random);
  return way && [way[0] + Math.cos(way[2]) / 2, way[1] + Math.sin(way[2]) / 2, way[2]];
}
/** First only a periscope, which has a good look round; then the whole ship, straight to the middle of the next tile, so that it stays on two. (Our own, after the old novel.) */
function submarine(put, low, top, s, [x, y, h], t) {
  const cx = Math.cos(h), sy = Math.sin(h), go = ease((s - 11.4) / 12), u = x + cx * go, v = y + sy * go;
  const eye = swell(s, 0.6, 1.5, 9, 9.8), look = h + 1.35 * swell(s, 2.1, 3.7, 4.1, 5.6) - 1.35 * swell(s, 5.4, 6.8, 7.2, 8.6);
  if (eye > 0) {
    for (const k of [0, 0.5]) { const g = (s * 0.5 + k) % 1; put(low, "ring", x, y, 0.08 + g * 0.2, 0, { alpha: 0.5 * eye * (1 - g) }); }
    // Its light goes where it looks, like a small lighthouse's (Klaus).
    const lit = swell(s, 1.2, 1.9, 8.7, 9.4);
    for (const [far, wide, bright] of [[0.95, 1.2, 0.6], [0.6, 0.8, 0.6]]) put(low, "beam", x + Math.cos(look) * (far / 2 + 0.03), y + Math.sin(look) * (far / 2 + 0.03), far, look, { alpha: bright * lit, wide, dye: [1, 0.95, 0.7] });
    put(low, "scope", x, y, 0.15 * (0.7 + 0.3 * eye), look, { alpha: eye });
  }
  bubbles(put, low, x, y, s, 9.8, 13.2, 0.26, 16);
  const up = swell(s, 10.8, 13.4, 20.4, 23.8);
  if (up <= 0) return;
  // The wake, then the ship over it.
  for (let i = 0; i < 9; i++) { const g = (s * 0.7 + i / 9) % 1; for (const side of [-1, 1]) put(low, "puff", u - cx * (0.4 + g * 0.34) - sy * side * (0.03 + g * 0.1), v - sy * (0.4 + g * 0.34) + cx * side * (0.03 + g * 0.1), 0.05 + g * 0.07, 0, { alpha: 0.55 * (1 - g) * swell(s, 12.9, 14.4, 20.4, 21.9) }); }
  put(low, "sub", u, v, mix(0.88, 0.98, up), h + Math.sin(t * 0.7) * 0.012, { alpha: up, dye: up < 0.8 ? [0.08, 0.36, 0.48] : null });
  bubbles(put, low, u, v, s, 21, 24.4, 0.3, 16);
}
/** A shadow, arms that feel about, and then all of it: never larger than a tile (Klaus). */
function kraken(put, low, top, s, [x, y, h], t) {
  const dark = swell(s, 0, 2.4, 8, 9.4), up = swell(s, 8, 10, 14.4, 17);
  if (dark > 0) put(low, "kraken", x, y, mix(0.6, 0.78, ease(s / 6)), h + Math.sin(t * 0.4) * 0.12, { alpha: 0.42 * dark, dye: [0.02, 0.2, 0.3] });
  for (let i = 0; i < 6; i++) {
    const a = h + i * 1.047 + 0.35, on = swell(s, 2.4 + i * 0.5, 3.4 + i * 0.5, 8, 9 + (i % 3) * 0.2), r = 0.27, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r;
    if (on <= 0) continue;
    const g = (s - 2.4 - i * 0.5) / 1.4;
    if (g > 0 && g < 1) put(low, "ring", u, v, 0.1 + g * 0.24, 0, { alpha: 0.7 * (1 - g) });
    put(low, "arm", u, v, 0.27 * (0.45 + 0.55 * on), a + Math.sin(t * 1.5 + i * 1.9) * 0.38, { alpha: on, wide: 1 + 0.12 * Math.sin(t * 2.1 + i) });
  }
  bubbles(put, low, x, y, s, 7.6, 10, 0.34, 18);
  if (up > 0) put(low, "kraken", x, y, mix(0.78, 0.92, up) * (1 + 0.018 * Math.sin(t * 2)), h + Math.sin(t * 0.6) * 0.09, { alpha: up, dye: up < 0.75 ? [0.05, 0.3, 0.42] : null });
  bubbles(put, low, x, y, s, 14.8, 18, 0.36, 18);
}
/** The monster from a far, cold lake: first one hump, then three, then a long neck that looks round; it swims to the next
 *  tile, and hump after hump goes under. */
function nessie(put, low, top, s, [x, y, h], t) {
  const cx = Math.cos(h), sy = Math.sin(h), go = ease((s - 7.5) / 11), nose = 0.88 + 0.58 * go; // (long: from end to end of two tiles, on its way included)
  const at = (back, sway) => { const q = nose - back, side = Math.sin(t * 1.3 - back * 7) * sway; return [x + cx * q - sy * side, y + sy * q + cx * side]; };
  bubbles(put, low, ...at(0.76, 0), s, 0, 2.6, 0.24, 10);
  // The last hump first in the drawing, so that each lies over the one behind it.
  for (const [i, back, size] of [[2, 1.21, 0.24], [1, 1, 0.33], [0, 0.73, 0.4]]) {
    const on = swell(s, 1 + i * 0.9, 2 + i * 0.9, 18 + i * 0.7, 19 + i * 0.7), wave = 0.5 + 0.5 * Math.sin(t * 2.1 - i * 1.5), [u, v] = at(back, 0.045);
    if (on <= 0) continue;
    const g = (s * 0.55 + i * 0.37) % 1;
    put(low, "ring", u, v, size * (0.8 + g * 0.7), 0, { alpha: 0.4 * on * (1 - g) });
    put(low, "hump", u, v, size * (0.86 + 0.16 * wave), h + Math.cos(t * 1.3 - back * 7) * 0.1, { wide: 1.35 + 0.25 * wave, alpha: on * (0.8 + 0.2 * wave), dye: on < 0.8 ? [0.06, 0.34, 0.42] : null });
  }
  const up = swell(s, 4.2, 5.8, 17, 18.4);
  if (up <= 0) return;
  const look = 0.3 * swell(s, 5.6, 6.2, 6.6, 7.1) - 0.3 * swell(s, 6.9, 7.4, 7.9, 8.5), [u, v] = at(0.29, 0.03);
  for (let i = 0; i < 6; i++) { const g = (s * 0.8 + i / 6) % 1, side = i % 2 ? 1 : -1, q = at(0.45 + g * 0.4, 0); put(low, "puff", q[0] - sy * side * (0.06 + g * 0.14), q[1] + cx * side * (0.06 + g * 0.14), 0.05 + g * 0.08, 0, { alpha: 0.5 * (1 - g) * up * swell(s, 7.5, 9, 17, 18) }); }
  put(low, "nessie", u, v, 0.64 * mix(0.86, 1, up), h + look + Math.sin(t * 0.9) * 0.05, { alpha: up, dye: up < 0.8 ? [0.06, 0.34, 0.42] : null, wide: 1.25 });
}
/** A bank of fog that rolls in, stays and goes: it hides who comes out of it and who goes into it. */
function fogBank(put, low, x, y, on, t) {
  if (on > 0) for (let i = 0; i < 46; i++) { const a = i * 2.4 + t * (i % 2 ? 0.06 : -0.05), r = 0.4 * Math.sqrt((i + 0.5) / 46) * mix(1.2, 1, on) * (1 + 0.12 * Math.sin(i * 5.3 + t * 0.4)); put(low, "puff", x + Math.cos(a) * r, y + Math.sin(a) * r, 0.36 + 0.14 * Math.sin(i * 3.7), 0, { alpha: 0.42 * on, dye: i % 3 ? null : [0.8, 0.88, 0.94] }); }
}
/** Pirates: their ship comes out of a bank of fog, fires a salute to both sides and is gone in the next one. */
function pirates(put, low, top, s, [x, y, h], t) {
  const cx = Math.cos(h), sy = Math.sin(h), go = ease((s - 3.5) / 17), u = x + cx * go, v = y + sy * go, on = swell(s, 2.6, 6.2, 18, 21);
  const turn = h + Math.sin(t * 0.8) * 0.025;
  if (on > 0) {
    for (let i = 0; i < 10; i++) { const g = (s * 0.6 + i / 10) % 1; for (const side of [-1, 1]) { const b = 0.36 + g * 0.3 * Math.min(1, go * 4), w = 0.05 + g * 0.1; put(low, "puff", u - cx * b - sy * side * w, v - sy * b + cx * side * w, 0.05 + g * 0.07, 0, { alpha: 0.5 * (1 - g) * on * swell(s, 5, 7, 18, 20) }); } }
    put(low, "pirates", u, v, 0.9, turn, { alpha: on });
  }
  // The salute: three guns a side, one after the other; a flash, and smoke that drifts away.
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const g = s - 11 - i * 0.28 - (side > 0 ? 1.4 : 0);
    if (g <= 0 || g > 2.6) continue;
    const along = 0.16 - i * 0.15, off = 0.17 + 0.16 * (1 - Math.exp(-g * 2.4)), p = x + cx * (ease((s - g - 3.5) / 17) + along) - sy * side * off, q = y + sy * (ease((s - g - 3.5) / 17) + along) + cx * side * off;
    if (g < 0.16) put(low, "puff", p, q, 0.17, 0, { alpha: 1, dye: [1, 0.62, 0.12] });
    for (let k = 0; k < 3; k++) put(low, "puff", p + 0.03 * Math.cos(k * 2.1) * (1 + g), q + 0.03 * Math.sin(k * 2.1) * (1 + g), 0.1 + g * 0.09, 0, { alpha: 0.75 * (1 - g / 2.6) });
  }
  fogBank(put, low, x, y, swell(s, 0, 2.6, 6, 9.5), t);
  fogBank(put, low, x + cx, y + sy, swell(s, 14, 17.5, 21, 24), t);
}
/** Our own giant of the deep, a sea lizard: long only a dark shape whose crest cuts the water, then all of it, for one roar. */
function lizard(put, low, top, s, [x, y, h], t) {
  const cx = Math.cos(h), sy = Math.sin(h), go = 0.86 * ease(s / 20) + 0.07, u = x + cx * go, v = y + sy * go;
  const deep = swell(s, 0.2, 2.6, 17, 20.6), up = swell(s, 8, 9.8, 14, 16), turn = h + Math.sin(t * 2.2) * 0.05;
  for (let i = 0; i < 10; i++) { const g = (s * 0.7 + i / 10) % 1; for (const side of [-1, 1]) put(low, "puff", u + cx * (0.24 - g * 0.6) - sy * side * (0.02 + g * 0.17), v + sy * (0.24 - g * 0.6) + cx * side * (0.02 + g * 0.17), 0.04 + g * 0.08, 0, { alpha: 0.5 * (1 - g) * deep }); }
  put(low, "lizard", u, v, mix(0.86, 0.96, up), turn, { alpha: mix(0.6, 1, up) * deep, dye: up < 0.7 ? [0.03, 0.22, 0.32] : null });
  bubbles(put, low, u, v, s, 7.4, 10, 0.32, 16);
  // The roar: rings run ahead of it.
  for (let i = 0; i < 3; i++) { const g = (s - 11 - i * 0.35) / 1.5; if (g > 0 && g < 1) put(low, "ring", u + cx * 0.42, v + sy * 0.42, 0.08 + g * 0.5, 0, { alpha: 0.7 * (1 - g) }); }
  bubbles(put, low, u, v, s, 14.4, 17, 0.32, 16);
}
/** A saucer from the bottom of the sea (our own, after the serials of the sixties): the whirlpool opens, it rises out of it,
 *  hangs in the air for a moment, and is off into the mist. In time with its sounds (`cues`): a voice counts down from 0 s and says
 *  zero at 7.6 s, engines and band come in at 8.4 s, and both leap away at 15.4 s. */
function saucer(put, low, top, s, [x, y, h], t, clear) {
  const pool = swell(s, 0, 6.6, 11.8, 14.6);
  if (pool > 0) {
    put(low, "whirl", x, y, 0.92 * mix(0.3, 1, pool), -(s * 1.6 + 0.16 * s * s), { alpha: Math.min(1, pool * 1.3) });
    for (let i = 0; i < 14; i++) { const g = (s * 0.5 + i / 14) % 1, a = i * 2.4 - g * 3 - s * 1.4, r = 0.46 * (1 - g * 0.75); put(low, "puff", x + Math.cos(a) * r, y + Math.sin(a) * r, 0.05 + 0.03 * g, 0, { alpha: 0.6 * pool * Math.sin(Math.PI * g) }); }
  }
  const up = ease((s - 8) / 2.8);
  if (up <= 0) return;
  // Slowly out of the water, then away, faster and faster.
  const away = Math.max(0, s - 15.4), far = 0.5 * away ** 2.6, hang = up * (away ? 0 : 1), u = x + Math.cos(h) * far + 0.012 * Math.sin(t * 1.7) * hang, v = y + Math.sin(h) * far + 0.012 * Math.cos(t * 1.3) * hang, size = mix(0.34, 0.8, up) * (1 + 0.02 * Math.sin(t * 2.4)), seen = Math.min(1, up * 2.2) * clear(u, v);
  if (seen <= 0) return;
  const over = up > 0.55 ? top : low, turn = s * 0.5 + 0.7 * ease((s - 14) / 3) * (s - 14);
  if (away) for (let i = 1; i < 7; i++) { const back = Math.min(far, i * 0.11 * Math.min(3, away * 1.6)); put(top, "puff", u - Math.cos(h) * back, v - Math.sin(h) * back, size * (0.62 - i * 0.07), 0, { alpha: 0.4 * seen * (1 - i / 7), dye: [0.5, 1, 0.9] }); }
  put(over, "saucer", u, v, size, turn, { alpha: seen, wide: 1 - 0.16 * Math.min(1, away), dye: up < 0.6 ? [0.1, 0.42, 0.5] : null });
  // Lamps run round its rim; water drips from it at first.
  for (let i = 0; i < 12; i++) { const a = turn + (i / 12) * 6.283, on = 0.5 + 0.5 * Math.sin(t * 7 - i * 1.05); if (up > 0.6 && !away) put(over, "puff", u + Math.cos(a) * size * 0.3, v + Math.sin(a) * size * 0.3, 0.085, 0, { alpha: 0.8 * on ** 3 * seen, dye: [1, 0.7, 0.2] }); }
  for (let i = 0; i < 9; i++) { const g = ((s - 8.4) * 0.8 + i / 9) % 1, a = i * 2.4; if (s > 8.4 && s < 13) put(low, "ring", x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0.04 + g * 0.12, 0, { alpha: 0.7 * (1 - g) }); }
}

/** Fire, hot to cool: a dye takes only part of a picture's own white away, so these reach past the colours they give. */
const FIRE = [[1.5, 1.1, -0.4], [1.7, 0.1, -1], [1.8, -0.7, -0.5]];
/** Slow and steady, a little up and down in the wind. */
function zeppelin(put, low, top, s, spot, t, clear) {
  const [u0, v0] = airAt("zeppelin", s, spot), h = spot[2], sway = 0.03 * Math.sin(t * 0.5), u = u0 - Math.sin(h) * sway, v = v0 + Math.cos(h) * sway, on = clear(u, v), size = LARGE.zeppelin.size * (1 + 0.012 * Math.sin(t * 0.7)), turn = h + 0.025 * Math.sin(t * 0.33);
  if (on <= 0) return;
  put(top, "zeppelin", u, v, size, turn, { alpha: on });
}
/** There and gone, with fire behind its engines and two white trails. */
function concorde(put, low, top, s, spot, t, clear) {
  const [u, v] = airAt("concorde", s, spot), h = spot[2], cx = Math.cos(h), sy = Math.sin(h), size = LARGE.concorde.size;
  // The trails stay for a while, longer than the aircraft is over them.
  const gone = Math.max(0, s - LARGE.concorde.lead) * LARGE.concorde.pace;
  for (let q = 0.45; q < Math.min(gone, 5); q += 0.055) for (const side of [-1, 1]) {
    const a = u - cx * q - sy * side * (0.12 + q * 0.012), b = v - sy * q + cx * side * (0.12 + q * 0.012), on = clear(a, b);
    if (on > 0) put(low, "puff", a, b, 0.1 + q * 0.035, 0, { alpha: 0.36 * on * (1 - q / 5) });
  }
  const on = clear(u, v);
  if (on <= 0) return;
  for (const side of [-0.119, -0.087, 0.087, 0.119]) for (let i = 0; i < 4; i++) { const back = size * 0.285 + i * 0.045; put(low, "puff", u - cx * back - sy * side * size, v - sy * back + cx * side * size, 0.075 - i * 0.012, 0, { alpha: on * (0.95 - i * 0.2) * (0.8 + 0.2 * Math.sin(t * 40 + i + side * 9)), dye: i ? FIRE[1] : FIRE[0] }); }
  put(top, "concorde", u, v, size, h, { alpha: on });
}
/** Slow, heavy wing beats, a glide in between, and one breath of fire. */
function dragon(put, low, top, s, spot, t, clear) {
  const g = LARGE.dragon, [u0, v0] = airAt("dragon", s, spot), h = spot[2], wind = 0.12 * Math.sin(s * 0.9), turn = h + 0.13 * Math.cos(s * 0.9), u = u0 - Math.sin(h) * wind, v = v0 + Math.cos(h) * wind, on = clear(u, v);
  if (on <= 0) return;
  // Down fast, up slowly; between two rows of beats it glides.
  const k = (s * 0.95) % 1, beat = k < 0.4 ? Math.sin((Math.PI / 2) * (k / 0.4)) : Math.cos((Math.PI / 2) * ((k - 0.4) / 0.6)), glide = swell(s % 7, 4.6, 5, 6.5, 6.9), wide = mix(1 - 0.42 * beat, 0.98, glide), size = g.size * (1 + 0.045 * beat * (1 - glide));
  put(top, "dragon", u, v, size, turn, { alpha: on, wide });
  // (with the roar in its sound)
  const breath = swell(s, 3.2, 3.5, 4.5, 5), cx = Math.cos(turn), sy = Math.sin(turn);
  if (breath > 0) for (let i = 0; i < 26; i++) { const f = (s * 2.4 + i / 26) % 1, far = size * 0.44 + f * 0.55, off = (((i * 0.61) % 1) - 0.5) * (0.03 + f * 0.24); put(low, "puff", u + cx * far - sy * off, v + sy * far + cx * off, 0.07 + f * 0.17, 0, { alpha: on * breath * (1 - f) * 0.95, dye: FIRE[f < 0.22 ? 0 : f < 0.62 ? 1 : 2] }); }
}

// ---------- in the air ----------
/** @typedef {{ bird: string, n: [number, number], size: number, pace: number, flap: number, way: "row" | "pair" | "wedge", often: number }} Flock */
/** @type {Flock[]}  n: how many, from and to; flap: beats a second, few for those that glide; wedge: in a V, like geese */
export const FLOCKS = [
  { bird: "gull", n: [1, 3], size: 0.26, pace: 0.75, flap: 5, way: "row", often: 5 },
  { bird: "tern", n: [2, 4], size: 0.2, pace: 0.95, flap: 8, way: "row", often: 2 },
  { bird: "pelican", n: [1, 1], size: 0.34, pace: 0.6, flap: 2, way: "row", often: 2 },
  { bird: "pelican", n: [5, 7], size: 0.3, pace: 0.62, flap: 2.4, way: "wedge", often: 1 },
  { bird: "ibis", n: [7, 9], size: 0.25, pace: 0.68, flap: 4.5, way: "wedge", often: 2 },
  { bird: "frigate", n: [1, 1], size: 0.38, pace: 0.5, flap: 0.8, way: "row", often: 1 },
  { bird: "macaw", n: [2, 2], size: 0.25, pace: 0.85, flap: 7, way: "pair", often: 2 },
  { bird: "parrot", n: [3, 5], size: 0.2, pace: 0.9, flap: 9, way: "row", often: 2 },
  { bird: "tropic", n: [2, 2], size: 0.26, pace: 0.8, flap: 6, way: "pair", often: 1 },
  { bird: "heron", n: [1, 1], size: 0.34, pace: 0.5, flap: 2.6, way: "row", often: 1 },
  { bird: "booby", n: [2, 3], size: 0.28, pace: 0.85, flap: 3.5, way: "row", often: 1 },
];
/** Which birds come next, not the same twice running. */
export function flock(last, roll) {
  const all = FLOCKS.filter((f) => f !== last);
  let z = roll * all.reduce((s, f) => s + f.often, 0);
  return all.find((f) => (z -= f.often) < 0) ?? all[0];
}
/** Where the i-th bird of n flies, behind the first and beside its way. */
export function post(way, i, size) {
  if (way === "wedge") { const rank = Math.ceil(i / 2); return [-rank * size * 0.95, (i % 2 ? 1 : -1) * rank * size * 0.85]; }
  if (way === "pair") return [-i * size * 0.35, i * size * 1.15];
  return [-i * size * 1.25, (i % 2 ? 0.9 : 0) * i * size];
}
/** From where to where a flock flies over `at`: from just before its first bird comes out of the mist until its last has gone
 *  into it again, no farther than `reach`. */
export function flight({ bird, size, n: [, most], way }, at, h, clear, reach) {
  const on = [], tail = -Math.min(...Array.from({ length: most }, (_, i) => post(way, i, size)[0]));
  for (let q = -reach; q <= reach; q += 0.1) if (clear(at.x + Math.cos(h) * q, at.y + Math.sin(h) * q) > 0) on.push(q);
  return { first: (on[0] ?? 0) - 0.3, last: (on.at(-1) ?? 0) + tail + 0.6 };
}
/** The birds on their way. @param {{ kind: Flock, n: number, x: number, y: number, h: number }} b @param {number} along  how far they are on it */
export function fly(put, top, b, along, t, clear = () => 1) {
  const { kind: { bird, size, flap, way } } = b, cx = Math.cos(b.h), sy = Math.sin(b.h);
  for (let i = 0; i < b.n; i++) {
    const [back, off] = post(way, i, size), loose = way === "wedge" ? 0.03 : 0.16, q = along + back + Math.sin(t * 0.8 + i * 1.7) * loose * 0.2, side = off + Math.sin(t * 0.5 + i) * loose;
    // Wings beat for a while, then they glide.
    const beat = Math.sin(t * 0.55 + i * 0.7) > -0.35 || flap > 6 ? Math.sin(t * flap + i * (way === "wedge" ? 0.5 : 2)) ** 2 : 1;
    const u = b.x + cx * q - sy * side, v = b.y + sy * q + cx * side, alpha = clear(u, v);
    if (alpha > 0) put(top, bird, u, v, size, b.h + Math.cos(t * 0.5 + i) * loose * 0.6, { wide: 0.8 + 0.2 * beat, alpha });
  }
}
