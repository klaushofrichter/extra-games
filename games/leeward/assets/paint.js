// Paints the laid tiles as one seascape: coasts that run on over the tiles' rims, light from one side, however a tile was
// turned, villages that grow when an island is closed, bridges that get their railings and lanterns when both ends are
// there. Each tile has a picture of its own, painted from what lies on it and round it, so a new tile changes only its
// neighbours. The same land always gives the same picture, on every screen.
import { ATLAS } from "./atlas.js";
import { anchors, fbm, holdings, meets, noise, place, warp, ways } from "./shape.js";
import { TILES } from "./tiles.js";

/** The kinds of fish in a shoal: most of them, and a few others among them. Bright ones, so that a shoal is seen from afar. */
const SHOALS = [["fish0", "fish1"], ["fish1", "fish0"], ["fish0", "fish3"], ["clown", "clown"], ["tang", "fish1"], ["angel", "fish1"], ["parrotfish", "fish1"], ["fish1", "fish2"], ["clown", "tang"], ["needle", "angel"]];
const url = (f) => `/games/leeward/assets/${f}`;
const load = async (f) => {
  if (typeof document === "undefined") { const r = await fetch(url(f)); if (!r.ok) throw new Error(f); return createImageBitmap(await r.blob()); }
  const i = new Image(); i.src = url(f); await i.decode(); return i;
};
let art = null;
/** The pictures everything is made of; the same for all painters of a page. */
export const pictures = () => (art ??= Promise.all([load("atlas.webp"), load("sand.webp"), load("green.webp")]).then(([atlas, sand, green]) => ({ atlas, sand: pixels(sand), green: pixels(green) })));
function pixels(img) {
  const c = sheet(img.width, img.height), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return { n: img.width, d: g.getImageData(0, 0, img.width, img.height).data };
}
export function sheet(w, h) { if (typeof document === "undefined") return new OffscreenCanvas(w, h); const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

const at = (x, y) => `${x},${y}`;
function dice(seed) { let a = seed | 0; return () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9), ((a ^ (a >>> 13)) >>> 0) / 2 ** 32); }
const seedOf = (x, y, k) => Math.imul(x + 911, 73856093) ^ Math.imul(y + 577, 19349663) ^ Math.imul(k, 83492791);
const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const PAD = 0.5; // how far round a tile the painter looks, in tiles

/** Signed distance of a mask, + inside, in px. */
function distances(mask, N) {
  const n = N * N, d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1), g = new Float64Array(N);
  const one = (on) => {
    const f = new Float64Array(n);
    for (let i = 0; i < n; i++) f[i] = mask[i] === on ? 0 : 1e9;
    const pass = () => {
      let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 1; q < N; q++) { let s; do s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
      k = 0;
      for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; }
    };
    for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) g[y] = f[y * N + x]; pass(); for (let y = 0; y < N; y++) f[y * N + x] = d[y]; }
    for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) g[x] = f[y * N + x]; pass(); for (let x = 0; x < N; x++) f[y * N + x] = d[x]; }
    return f;
  };
  const a = one(0), b = one(1), o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = Math.sqrt(a[i]) - Math.sqrt(b[i]);
  return o;
}
/** Three box blurs, close to a Gaussian (iPhones have no canvas filter). */
function blur(a, N, r) {
  const t = new Float32Array(N), w = 2 * r + 1;
  const run = (from, step) => {
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += a[from + Math.min(N - 1, Math.max(0, i)) * step];
    for (let i = 0; i < N; i++) { t[i] = sum / w; sum += a[from + Math.min(N - 1, i + r + 1) * step] - a[from + Math.max(0, i - r) * step]; }
    for (let i = 0; i < N; i++) a[from + i * step] = t[i];
  };
  for (let k = 0; k < 3; k++) { for (let y = 0; y < N; y++) run(y * N, 1); for (let x = 0; x < N; x++) run(x, N); }
  return a;
}

/**
 * @param {{ atlas: HTMLImageElement, sand: object, green: object }} art
 * @param {{ res?: number, detail?: number, alive?: boolean, keep?: number }} o  res: a tile's size in px; detail: of the
 *   coast; edges: a fine line between the tiles; alive: water and plants are left out, for the living layers (life.js); keep: how many tiles' coasts to remember
 */
export function painter(art, { res = 192, detail = 96, alive = false, edges = true, keep = 200 } = {}) {
  const r = detail, N = 2 * r, scratch = sheet(N, N), sg = scratch.getContext("2d", { willReadFrequently: true });
  let by = new Map(), held = new Map();
  const memory = new Map(), plans = new Map();

  function setMap(map) { by = new Map(map.map((t) => [at(t.x, t.y), t])); held = holdings(map); }
  /** What a tile's picture depends on: itself and the eight round it, and what of theirs is closed. */
  function sign(x, y, far = 1) {
    let s = "";
    for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) {
      const k = at(x + dx, y + dy), t = by.get(k);
      s += t ? `${t.id}${t.turn}${held.get(k).map((h) => (h.open ? 0 : 1)).join("")}|` : "|";
    }
    return s;
  }
  const around = (x, y) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => by.get(at(x + dx, y + dy)))).filter(Boolean);

  // ---------- coasts ----------
  function fields(x, y) {
    const k = at(x, y), sig = sign(x, y), had = memory.get(k);
    if (had?.sig === sig) return had;
    const near = around(x, y), ox = x - 0.5 - PAD, oy = y - 0.5 - PAD, P = ([a, b]) => [(a - ox) * r, (b - oy) * r];
    const layer = (draw) => { sg.fillStyle = "#000"; sg.fillRect(0, 0, N, N); sg.fillStyle = sg.strokeStyle = "#fff"; draw(sg); const d = sg.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = d[4 * i] / 255; return o; };
    const trace = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); };
    const soft = Math.round(r * 0.083), one = new Float32Array(N * N), two = new Float32Array(N * N);
    const whole = blur(layer((g) => { for (const t of near) { const [a, b] = P([t.x - 0.5, t.y - 0.5]); g.fillRect(a - 0.5, b - 0.5, r + 1, r + 1); } }), N, soft);
    const isles = new Map();
    for (const t of near) TILES.get(t.id).parts.forEach((p, i) => { if (p.kind !== "town") return; const h = held.get(at(t.x, t.y))[i], l = isles.get(h.id) ?? []; l.push(ways(t.id).towns[i].area.map((q) => P(place(t, q)))); isles.set(h.id, l); });
    for (const areas of isles.values()) {
      const f = blur(layer((g) => { g.lineWidth = 2; for (const a of areas) { trace(g, a); g.closePath(); g.fill(); g.stroke(); } }), N, soft);
      for (let i = 0; i < f.length; i++) if (f[i] > one[i]) { two[i] = one[i]; one[i] = f[i]; } else if (f[i] > two[i]) two[i] = f[i];
    }
    const land = new Uint8Array(N * N);
    if (isles.size) for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const i = b * N + a;
      if (one[i] < 0.05) continue;
      const u = ox + (a + 0.5) / r, v = oy + (b + 0.5) / r, w = 1 / Math.max(0.3, whole[i]), q = (fbm(u * 3.4 + 50, v * 3.4 + 50, 4) - 0.5) * 0.42;
      // Two islands that only touch keep a strip of water between them.
      land[i] = one[i] * w + q > 0.4 && (one[i] - two[i]) * w > (two[i] > 0.02 ? 0.36 : 0) ? 1 : 0;
    }
    const lines = (kind, width) => {
      let any = false;
      const m = layer((g) => {
        g.lineWidth = width * r; g.lineJoin = "round";
        for (const t of near) {
          ways(t.id).lines.forEach((l, i) => { if (l && TILES.get(t.id).parts[i].kind === kind) { any = true; g.lineCap = "round"; trace(g, l.map((q) => P(warp(place(t, q))))); g.stroke(); } });
          if (kind === "river" && (t.id === "lake" || t.id === "spring")) { g.beginPath(); g.arc(...P(warp([t.x, t.y])), r * (t.id === "lake" ? 0.27 : 0.13), 0, 7); g.fill(); }
        }
      });
      return any ? distances(Uint8Array.from(m, (q) => (q >= 0.5 ? 1 : 0)), N) : null;
    };
    const out = { sig, sd: isles.size ? distances(land, N) : null, river: lines("river", 0.15) };
    memory.delete(k); memory.set(k, out);
    if (memory.size > keep) memory.delete(memory.keys().next().value);
    return out;
  }
  /** A distance at a point of the map near tile x, y, in tiles; far away it is just "far". */
  function look(f, x, y, u, v) {
    if (!f) return -FAR;
    const a = Math.min(N - 1.001, Math.max(0, (u - x + 0.5 + PAD) * r - 0.5)), b = Math.min(N - 1.001, Math.max(0, (v - y + 0.5 + PAD) * r - 0.5)), i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j, k = j * N + i;
    return Math.max(-FAR, Math.min(FAR, ((f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + N] * (1 - p) + f[k + N + 1] * p) * q) / r));
  }

  // ---------- what stands on a tile ----------
  function plan(x, y) {
    const k = at(x, y), t = by.get(k), sig = sign(x, y), had = plans.get(k);
    if (had?.sig === sig) return had;
    const { sd } = fields(x, y), roll = dice(seedOf(x, y, 1)), tile = TILES.get(t.id), spots = anchors(t.id), h = held.get(k), s = (u, v) => look(sd, x, y, u, v);
    const out = { sig, huts: [], plants: [], things: [], shoals: [], fish: [], boats: [], light: null }, taken = [];
    const free = (u, v, d) => !taken.some((q) => Math.hypot(q[0] - u, q[1] - v) < d + q[2]);
    tile.parts.forEach((p, i) => {
      const q = warp(place(t, spots[i]));
      if (p.kind === "town" && p.market) { out.things.push([...q, `market${Math.floor(roll() * 2)}`, 0.44, 0]); taken.push([...q, 0.22]); }
      else if (p.kind !== "river") taken.push([...q, 0.075]); // a flag may stand here
      if (p.orchard) out.shoals.push(q);
    });
    out.fish = out.shoals.flatMap((q, i) => swarm(t, q, s, dice(seedOf(x, y, 5 + i))));
    if (tile.tower) { out.light = warp([x, y]); taken.push([...out.light, 0.2]); }
    if (!sd) return plans.set(k, out), out;
    const closed = tile.parts.some((p, i) => p.kind === "town" && !h[i].open);
    // Huts keep off the tile's rim, so that they never stand on a neighbour's; plants grow over it.
    const kinds = ["round0", "round1", "round2", "round3", "hut0", "hut1", "hut2", "hut3", "hut4", "hut5", "hut6", "hut7"];
    let n = 0;
    for (let i = 0; i < 90 && n < (closed ? 9 : 3); i++) {
      const u = x - 0.41 + roll() * 0.82, v = y - 0.41 + roll() * 0.82, kind = roll(), sway = roll(), e = s(u, v), special = n === 4 ? "cloth" : n === 6 ? "nets" : n === 7 ? "long" : null;
      if (e < 0.115 || !free(u, v, 0.092)) continue;
      const gx = s(u + 0.03, v) - s(u - 0.03, v), gy = s(u, v + 0.03) - s(u, v - 0.03);
      const name = special ?? kinds[Math.floor(kind * kinds.length)];
      out.huts.push([u, v, name, name === "long" ? 0.23 : name === "nets" ? 0.2 : name.startsWith("round") ? 0.15 + kind * 0.03 : 0.165 + sway * 0.03, Math.atan2(gy, gx) + Math.PI / 2 + (sway - 0.5) * 0.5]);
      taken.push([u, v, 0.09]);
      n++;
    }
    if (closed && n > 5) for (let i = 0; i < 40; i++) { const u = x - 0.36 + roll() * 0.72, v = y - 0.36 + roll() * 0.72; if (s(u, v) > 0.16 && free(u, v, 0.085)) { out.things.push([u, v, "fire", 0.15, 0]); taken.push([u, v, 0.085]); break; } }
    for (let i = 0; i < 230; i++) {
      const u = x - 0.5 + roll(), v = y - 0.5 + roll(), kind = roll(), size = roll(), e = s(u, v);
      if (e < 0.035 || !free(u, v, 0.05)) continue;
      const shore = e < 0.12;
      if (!shore && kind > 0.8) continue;
      const name = shore ? (kind < 0.9 ? `palm${Math.floor(size * 8)}` : "agave") : kind < 0.3 ? `palm${Math.floor(size * 8)}` : kind < 0.58 ? `tree${Math.floor(size * 3)}` : kind < 0.68 ? `banana${size < 0.5 ? 0 : 1}` : `bush${size < 0.5 ? 0 : 1}`;
      out.plants.push([u, v, name, (name.startsWith("palm") ? 0.19 : name.startsWith("tree") ? 0.17 : name === "agave" ? 0.09 : 0.13) * (0.85 + size * 0.3), (kind - 0.4) * 1.3]);
      taken.push([u, v, name.startsWith("palm") ? 0.028 : 0.045]);
    }
    // A boat lies at some beaches, its bow to the sand.
    if (roll() < (closed ? 0.6 : 0.2)) for (let i = 0; i < 60; i++) {
      const u = x - 0.36 + roll() * 0.72, v = y - 0.36 + roll() * 0.72, e = s(u, v);
      if (e > -0.06 || e < -0.12 || (fields(x, y).river && look(fields(x, y).river, x, y, u, v) > -0.12) || !clear(t, u, v, 0.17)) continue;
      const a = Math.atan2(s(u, v + 0.03) - s(u, v - 0.03), s(u + 0.03, v) - s(u - 0.03, v)), kind = ["canoe", "boat", "dugout", "dugout", "raft"][Math.floor(roll() * 5)];
      out.boats.push([u, v, kind, kind === "canoe" ? 0.26 : kind === "raft" ? 0.13 : 0.18, a + (roll() - 0.5) * 0.5]);
      break;
    }
    out.plants.sort((a, b) => a[1] - b[1]);
    plans.set(k, out);
    return out;
  }

  /** A swarm of fish round q, all going one way, spread over the open water there: nothing round, so that nobody takes it for a
   *  lighthouse (Klaus). [x, y, picture, size, turn] each. */
  function swarm(t, q, s, roll) {
    const lines = ways(t.id).lines.flatMap((l) => (l ? l.map((p) => warp(place(t, p))) : [])), room = [];
    const off = (u, v, d) => lines.every((p) => Math.hypot(p[0] - u, p[1] - v) > d);
    for (let b = -0.4; b <= 0.4; b += 0.04) for (let a = -0.4; a <= 0.4; a += 0.04) {
      const u = t.x + a, v = t.y + b, n = Math.ceil(Math.hypot(u - q[0], v - q[1]) / 0.05);
      // On this side of the bridges, clear of the current and of the beach.
      if (s(u, v) < -0.13 && off(u, v, 0.13) && Array.from({ length: n }, (_, i) => off(q[0] + ((u - q[0]) * i) / n, q[1] + ((v - q[1]) * i) / n, 0.06)).every(Boolean)) room.push([u, v]);
    }
    if (!room.length) return [];
    // Along the way where there is most room.
    const m = room.reduce((c, p) => [c[0] + p[0] / room.length, c[1] + p[1] / room.length], [0, 0]);
    let xx = 0, yy = 0, xy = 0;
    for (const [u, v] of room) { xx += (u - m[0]) ** 2; yy += (v - m[1]) ** 2; xy += (u - m[0]) * (v - m[1]); }
    const long = Math.hypot(xx - yy, 2 * xy) / (xx + yy), way = (long > 0.12 ? Math.atan2(2 * xy, xx - yy) / 2 : roll() * 6.28) + (roll() < 0.5 ? Math.PI : 0), bend = (roll() - 0.5) * 1.6;
    const cx = Math.cos(way), sy = Math.sin(way), out = [], [most, some] = SHOALS[Math.floor(roll() * SHOALS.length)];
    for (let i = 0; i < 260 && out.length < 11; i++) {
      const [u, v] = room[Math.floor(roll() * room.length)], along = (u - m[0]) * cx + (v - m[1]) * sy, side = -(u - m[0]) * sy + (v - m[1]) * cx;
      if (Math.abs(side - bend * along * along) > 0.21 || out.some((p) => { const dx = p[0] - u, dy = p[1] - v, a = dx * cx + dy * sy, b = -dx * sy + dy * cx; return (a / 0.17) ** 2 + (b / 0.092) ** 2 < 1; })) continue;
      out.push([u, v, out.length % 4 === 3 ? some : most, 0.15 + roll() * 0.035, way + bend * along * 1.2 + (roll() - 0.5) * 0.25]);
    }
    return out;
  }
  /** No bridge, shoal or lighthouse of the tile within d of a point. */
  function clear(t, u, v, d) {
    const far = (q) => Math.hypot(q[0] - u, q[1] - v) > d, tile = TILES.get(t.id), spots = anchors(t.id);
    return ways(t.id).lines.every((l, i) => !l || tile.parts[i].kind !== "road" || l.every((q) => far(warp(place(t, q))))) && tile.parts.every((p, i) => p.kind === "river" || far(warp(place(t, spots[i])))) && (!tile.tower || Math.hypot(t.x - u, t.y - v) > d + 0.15);
  }

  // ---------- painting ----------
  function sprite(g, [u, v, name, size, turn], P, shadow) {
    const [sx, sy, w, h] = ATLAS[name], [a, b] = P([u, v]), k = (size * res) / Math.max(w, h);
    g.save();
    if (shadow) { g.translate(a + shadow * res, b + shadow * res); g.globalAlpha = 0.34; g.rotate(turn); g.scale(k, k); g.drawImage(shade(), sx, sy, w, h, -w / 2, -h / 2, w, h); }
    else { g.translate(a, b); g.rotate(turn); g.scale(k, k); g.drawImage(art.atlas, sx, sy, w, h, -w / 2, -h / 2, w, h); }
    g.restore();
  }
  const o = [0, 0, 0], SEA = [[143, 224, 207], [95, 199, 196], [53, 163, 184], [27, 116, 156]], STOPS = [0, 0.09, 0.2, 0.44];
  function sea(d) { let i = 0; while (i < 2 && d > STOPS[i + 1]) i++; const t = Math.min(1, Math.max(0, (d - STOPS[i]) / (STOPS[i + 1] - STOPS[i]))); for (let k = 0; k < 3; k++) o[k] = mix(SEA[i][k], SEA[i + 1][k], t); }

  /** The picture of tile x, y; `bare`: a tile by itself, as in the hand. */
  function paint(x, y) {
    const { sd, river } = fields(x, y), out = sheet(res, res), g = out.getContext("2d"), X = x - 0.5, Y = y - 0.5, P = ([a, b]) => [(a - X) * res, (b - Y) * res];
    const near = around(x, y), all = near.map((t) => plan(t.x, t.y));
    // Under the water's surface, or the water itself where nothing makes it move.
    if (!alive) {
      const img = g.createImageData(res, res), px = img.data;
      for (let b = 0; b < res; b++) for (let a = 0; a < res; a++) {
        const u = X + (a + 0.5) / res, v = Y + (b + 0.5) / res, k = 4 * (b * res + a), d = -look(sd, x, y, u, v), f = fbm(u * 2.2 + 57, v * 2.2 + 50, 3);
        sea(Math.max(0, d) + (f - 0.5) * 0.16);
        const rip = 0.955 + 0.09 * noise(u * 9 + f * 3 + 60, v * 26 + f * 5 + 60);
        let foam = 0;
        if (d < 0.2) foam = Math.max(sm(0.035, 0.012, d) * 0.85, sm(0.02, 0, Math.abs(d - 0.08 - f * 0.05)) * 0.5 * sm(0.35, 0.55, noise(u * 11 + 70, v * 11 + 70)));
        const w = river ? look(river, x, y, u, v) : -1, cur = sm(-0.045, 0.03, w) * 0.8, s = noise(w * 26 + f * 4 + 60, (u + v) * 3 + 60);
        px[k] = mix(mix(o[0] * rip, 8 + s * 34, cur), 250, foam); px[k + 1] = mix(mix(o[1] * rip, 62 + s * 60, cur), 250, foam); px[k + 2] = mix(mix(o[2] * rip, 116 + s * 50, cur), 250, foam); px[k + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    // The swarms; on the board they swim (life.js).
    if (!alive) for (const p of all) { for (const q of p.fish) sprite(g, q, P, 0.02); for (const q of p.fish) sprite(g, q, P); }
    bridges(g, near, P);
    if (sd) g.drawImage(ground(x, y, sd, X, Y), 0, 0);
    for (const p of all) for (const q of p.things) sprite(g, q, P);
    for (const p of all) for (const q of p.huts) sprite(g, q, P, 0.022);
    for (const p of all) for (const q of p.huts) sprite(g, q, P);
    if (!alive) { for (const p of all) for (const q of p.boats) { sprite(g, q, P, 0.014); sprite(g, q, P); } for (const p of all) for (const q of p.plants) sprite(g, q, P, 0.026); for (const p of all) for (const q of p.plants) sprite(g, q, P); }
    for (const p of all) if (p.light) {
      const [a, b] = P(p.light), k = res;
      g.strokeStyle = "rgba(10,30,40,.36)"; g.lineCap = "round"; g.lineWidth = 0.12 * k;
      g.beginPath(); g.moveTo(a + 0.05 * k, b + 0.05 * k); g.lineTo(a + 0.24 * k, b + 0.24 * k); g.stroke();
      sprite(g, [...p.light, `light${(Math.round(p.light[0] * 3) & 1)}`, 0.4, 0], P);
    }
    rims(g, x, y);
    return out;
  }
  let dark = null;
  /** The sheet's pictures as shadows. */
  function shade() {
    if (dark) return dark;
    dark = sheet(art.atlas.width, art.atlas.height);
    const g = dark.getContext("2d");
    g.drawImage(art.atlas, 0, 0);
    g.globalCompositeOperation = "source-in"; g.fillStyle = "#06202a"; g.fillRect(0, 0, dark.width, dark.height);
    return dark;
  }
  function ground(x, y, sd, X, Y) {
    const c = sheet(res, res), g = c.getContext("2d"), img = g.createImageData(res, res), px = img.data, { sand, green } = art;
    const hill = (e, u, v) => (e <= 0 ? 0 : 0.1 * (1 - Math.exp(-e / 0.19)) + fbm(u * 5 + 50, v * 5 + 50, 3) * 0.062 * sm(0.03, 0.16, e)), step = 1.2 / res;
    for (let b = 0; b < res; b++) for (let a = 0; a < res; a++) {
      const u = X + (a + 0.5) / res, v = Y + (b + 0.5) / res, e = look(sd, x, y, u, v);
      if (e < -0.012) continue;
      const k = 4 * (b * res + a), f = fbm(u * 6 + 50, v * 6 + 50, 3), grass = sm(0.06, 0.115, e + (f - 0.5) * 0.09);
      const p = 4 * ((((v * 256) % sand.n + sand.n) % sand.n | 0) * sand.n + (((u * 256) % sand.n + sand.n) % sand.n | 0)), q = 4 * ((((v * 256) % green.n + green.n) % green.n | 0) * green.n + (((u * 256) % green.n + green.n) % green.n | 0));
      const h = hill(e, u, v), light = 1 + Math.max(-0.34, Math.min(0.3, (2 * h - hill(look(sd, x, y, u - step, v), u - step, v) - hill(look(sd, x, y, u, v - step), u, v - step)) * 34)), wet = mix(0.8, 1.02, sm(0, 0.035, e));
      const under = 1 - 0.28 * sm(0.16, 0.04, e) * grass; // the wood's edge lies in its own shade
      for (let n = 0; n < 3; n++) px[k + n] = mix(sand.d[p + n] * wet, green.d[q + n] * 1.08 * under, grass) * light;
      px[k + 3] = 255 * sm(-0.012, 0.004, e);
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const WOOD = ["#b98a58", "#a97b4b", "#c79a66", "#9c7045", "#b3834f"];
  function bridges(g, near, P) {
    const k = res, all = [];
    for (const t of near) ways(t.id).lines.forEach((l, i) => { if (l && TILES.get(t.id).parts[i].kind === "road") all.push({ pts: l.map((q) => P(warp(place(t, q)))), done: !held.get(at(t.x, t.y))[i].open, roll: dice(seedOf(t.x, t.y, 7 + i)) }); });
    const line = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); };
    g.lineJoin = "round"; g.lineCap = "butt";
    g.save(); g.translate(0.045 * k, 0.05 * k); g.strokeStyle = "rgba(6,40,58,.38)"; g.lineWidth = 0.095 * k; for (const b of all) { line(b.pts); g.stroke(); } g.restore();
    for (const b of all) {
      g.strokeStyle = b.done ? "#5a3b22" : "#6b4a2c"; g.lineWidth = 0.026 * k;
      for (const side of [-0.034, 0.034]) { line(beside(b.pts, side * k)); g.stroke(); }
    }
    for (const b of all) walk(b.pts, 0.0315 * k, (x, y, a, n) => {
      const c = b.roll(), w = (b.done ? 0.112 : 0.1) + (b.roll() - 0.5) * 0.014;
      if (!b.done && c < 0.13) return; // boards still missing
      g.save(); g.translate(x, y); g.rotate(a + (b.roll() - 0.5) * (b.done ? 0.05 : 0.16));
      g.fillStyle = "#4c3019"; g.fillRect(-0.0148 * k, (-w * k) / 2, 0.0296 * k, w * k);
      g.fillStyle = WOOD[Math.floor(c * 5)]; g.fillRect(-0.0118 * k, (-w * k) / 2 + 0.6, 0.0236 * k, w * k - 1.2);
      g.fillStyle = "rgba(255,240,205,.3)"; g.fillRect(-0.0118 * k, (-w * k) / 2 + 0.6, 0.006 * k, w * k - 1.2);
      g.restore();
    });
    // A finished bridge has rails of rope on posts, and lanterns.
    for (const b of all) {
      if (b.done) { g.strokeStyle = "#e3c793"; g.lineWidth = 0.011 * k; for (const side of [-0.058, 0.058]) { line(beside(b.pts, side * k)); g.stroke(); } }
      walk(b.pts, 0.166 * k, (x, y, a, n) => {
        for (const side of [-1, 1]) {
          const u = x - Math.sin(a) * 0.058 * k * side, v = y + Math.cos(a) * 0.058 * k * side;
          g.fillStyle = "#3f2814"; g.beginPath(); g.arc(u, v, 0.017 * k, 0, 7); g.fill();
          g.fillStyle = b.done && (n + (side > 0 ? 1 : 0)) % 2 ? "#ffd873" : "#c99a63"; g.beginPath(); g.arc(u - 0.003 * k, v - 0.003 * k, 0.0105 * k, 0, 7); g.fill();
        }
      });
    }
    for (const t of near) if (meets(t.id)) { const q = warp([t.x, t.y]); sprite(g, [...q, "jetty", 0.31, 0], P, 0.045); sprite(g, [...q, "jetty", 0.31, 0], P); }
  }
  function rims(g, x, y) {
    const k = res;
    g.lineCap = "butt";
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], s) => {
      const edge = !by.has(at(x + dx, y + dy)), spot = (q, off) => (s === 0 ? [q, off] : s === 1 ? [1 - off, q] : s === 2 ? [q, 1 - off] : [off, q]);
      if (edge && by.get(at(x, y)).fill) return; // open water goes on there
      if (!edge && (!edges || by.get(at(x, y)).fill || by.get(at(x + dx, y + dy)).fill)) return;
      g.beginPath();
      for (let i = 0; i <= 12; i++) { const q = i / 12, [a, b] = spot(q, edge ? 0.006 + 0.012 * noise((s % 2 ? y : x) * 12 + i + 99, s * 7 + 99) : 0); i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k); }
      if (edge) { g.strokeStyle = "rgba(48,36,24,.75)"; g.lineWidth = 0.016 * k; } else { g.strokeStyle = "rgba(255,255,255,.17)"; g.lineWidth = 0.008 * k; }
      g.stroke();
    });
  }
  /** For the moving water: how far the coast and the current are and which way it flows, 32 × 32 spots of the tile. */
  function depths(x, y, n = 32) {
    const { sd, river } = fields(x, y), d = new Uint8Array(n * n * 4), flow = river ? around(x, y).flatMap(streams) : [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const u = x - 0.5 + (a + 0.5) / n, v = y - 0.5 + (b + 0.5) / n, k = 4 * (b * n + a);
      let way = null, best = 1;
      for (const [p, q, dx, dy] of flow) { const e = Math.hypot(p - u, q - v); if (e < best) { best = e; way = [dx, dy]; } }
      d[k + 2] = 128 + 127 * (way?.[0] ?? 0); d[k + 3] = 128 + 127 * (way?.[1] ?? 0);
      d[k] = 128 + 127 * (look(sd, x, y, u, v) / FAR); d[k + 1] = 128 + 127 * (look(river, x, y, u, v) / FAR);
    }
    return d;
  }
  /** Points along the current on a tile with the way it goes there: from the spring to the lake, as it was laid. */
  function streams(t) {
    const i = TILES.get(t.id).parts.findIndex((p) => p.kind === "river");
    if (i < 0) return [];
    const order = [...by.keys()], me = order.indexOf(at(t.x, t.y)), pts = ways(t.id).lines[i].map((q) => warp(place(t, q)));
    const from = me > 0 ? by.get(order[me - 1]) : null, late = (p) => (from ? Math.hypot(p[0] - from.x, p[1] - from.y) : Math.hypot(p[0] - t.x, p[1] - t.y));
    if (late(pts[0]) > late(pts.at(-1))) pts.reverse();
    return pts.slice(1).map((p, k) => { const [ax, ay] = pts[k], d = Math.hypot(p[0] - ax, p[1] - ay) || 1; return [...p, (p[0] - ax) / d, (p[1] - ay) / d]; });
  }
  /** How far a point near tile x, y is from the coast, + on land, for the exact borders (borders.js). */
  const coast = (x, y, u, v) => look(fields(x, y).sd, x, y, u, v);
  return { setMap, sign, paint, plan, depths, coast };
}
export const FAR = 0.45;

function beside(pts, d) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / n) * d, p[1] + ((b[0] - a[0]) / n) * d]; });
}
/** Calls `f` about every `step` along the line, with the way it goes there. */
function walk(pts, step, f) {
  // A whole number of steps for each line, so that the next tile's boards go on without a gap.
  const long = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  step = long / Math.max(1, Math.round(long / step));
  let left = step / 2, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, d = Math.hypot(dx, dy);
    while (left <= d && d) { f(ax + (dx * left) / d, ay + (dy * left) / d, Math.atan2(dy, dx), n++); left += step; }
    left -= d;
  }
}
