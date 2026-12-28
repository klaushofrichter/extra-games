// The maps: what they are made of (the rules build their track from it, engine/track.ts) and how they look on the board
// and the phone. A map is a loop of sections around a free middle, where the board keeps its information window. The
// drawing has 1720 × 848 units; the race goes clockwise and starts at the bottom.
export const MAP_W = 1720, MAP_H = 848;
export const MAPS = [
  { id: "broken-moon", name: "Broken Moon", ships: 4, w: 56, line: [[560, 712], [250, 660], [135, 430], [260, 185], [600, 118], [900, 146], [1200, 112], [1490, 210], [1585, 440], [1460, 670], [960, 715]], sections: [
    { len: 3.2, lanes: 2, n: 3 }, { len: 4, lanes: 2, n: 4, back: { from: 0, to: 3, spaces: 3 } }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 3.6, lanes: 3, n: 4, outer: 1, walls: [[1, 0.09, 0.91]] }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5.4, lanes: 2, n: 5, station: { from: 1, to: 4, spaces: 3 } }, { len: 3.2, lanes: 4, n: 3, kind: "start" }] },
  { id: "iron-ring", name: "Iron Ring", ships: 6, w: 50, line: [[470, 733], [190, 650], [120, 420], [225, 200], [480, 125], [760, 157], [1040, 116], [1360, 130], [1580, 270], [1595, 520], [1430, 700], [960, 730]], sections: [
    { len: 4, lanes: 4, n: 4, back: { from: 0, to: 3, spaces: 3 } }, { len: 4, lanes: 3, n: 4, outer: 1, walls: [[2, 0.09, 0.91]] }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 4, lanes: 3, n: 4 }, { len: 2, lanes: 1, n: 2, kind: "narrow" }, { len: 3, lanes: 2, n: 3 },
    { len: 6, lanes: 3, n: 6, station: { from: 2, to: 5, spaces: 3 } }, { len: 3.4, lanes: 4, n: 3, kind: "start" }] },
  { id: "grave-of-titans", name: "Grave of Titans", ships: 8, w: 44, line: [[480, 742], [205, 675], [112, 480], [180, 280], [340, 165], [560, 135], [800, 165], [1040, 112], [1330, 118], [1550, 240], [1600, 440], [1545, 645], [1330, 742], [900, 740]], sections: [
    { len: 4, lanes: 4, n: 4, back: { from: 0, to: 3, spaces: 3 } }, { len: 4, lanes: 3, n: 4 }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5, lanes: 3, n: 5, outer: 1, walls: [[1, 0.09, 0.91]] }, { len: 4, lanes: 4, n: 4 }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5, lanes: 3, n: 5 }, { len: 5, lanes: 4, n: 5, station: { from: 0, to: 4, spaces: 4 } }, { len: 3.6, lanes: 4, n: 3, kind: "start" }] },
];
/**
 * Spaces of a lane. Lanes side by side have the same number, so that a change of lane is always one clear step to the slab
 * diagonally ahead; only where a wall parts two lanes have the outside ones more, `outer` for each wall (Klaus, E-248).
 */
export const countOf = (s, lane) => s.n + (s.outer ?? 0) * (s.walls ?? []).filter(([b]) => lane >= b).length;

/**
 * A map by its id. "<id>-ccw" is the same track the other way round: the sections come in the opposite order, the grid
 * stays in its place with the finish line at its other end, and the station moves to the other side (`back`): it must come
 * late in the lap, or the outside lanes cannot get there.
 */
export function mapOf(id) {
  const m = MAPS.find((x) => x.id === id);
  if (m || !id.endsWith("-ccw")) return m ?? MAPS[0];
  const from = mapOf(id.slice(0, -4)), start = from.sections.at(-1);
  const turned = from.sections.slice(0, -1).reverse().map((s) => ({
    ...s,
    ...(s.walls ? { walls: s.walls.map(([b, u, v]) => [b, 1 - v, 1 - u]) } : {}),
station: s.back,
  }));
  return { ...from, id, reverse: true, sections: [...turned, start] };
}

/** The middle line as many points, and where a part of the loop lies: `at(f, off)`, off to the outside. */
function centre(P) {
  const p = [], N = P.length, L = [0];
  for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [P[(i + N - 1) % N], P[i], P[(i + 1) % N], P[(i + 2) % N]];
    for (let k = 0; k < 40; k++) { const t = k / 40; p.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  }
  const n = p.length;
  for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]));
  const tan = (i) => { const u = p[(i - 3 + n) % n], v = p[(i + 3) % n], l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; };
  return (f, off) => {
    const d = (((f % 1) + 1) % 1) * L[n];
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= d) lo = m; else hi = m; }
    const t = (d - L[lo]) / Math.max(1e-9, L[lo + 1] - L[lo]), a = p[lo], b = p[(lo + 1) % n], T0 = tan(lo), T1 = tan((lo + 1) % n);
    const x = T0[0] * (1 - t) + T1[0] * t, y = T0[1] * (1 - t) + T1[1] * t, l = Math.hypot(x, y);
    return { x: a[0] + (b[0] - a[0]) * t + (y / l) * off, y: a[1] + (b[1] - a[1]) * t - (x / l) * off, angle: (Math.atan2(y, x) * 180) / Math.PI };
  };
}
const r1 = (v) => Math.round(v * 10) / 10;
const shapes = new Map();
/** Where every space of a map lies (in the rules' order) and the paths to draw the track with. */
export function shape(id) {
  if (shapes.has(id)) return shapes.get(id);
  const m = mapOf(id), w = m.w, total = m.sections.reduce((a, s) => a + s.len, 0), line = centre(m.line), grid = m.sections.at(-1).len / total;
  const at = m.reverse ? (f, off) => { const p = line(1 - grid - f, off); return { ...p, angle: p.angle + 180 }; } : line;
  const quad = (f0, f1, a, b) => {
    const e = [];
    for (let i = 0; i <= 6; i++) e.push(at(f0 + ((f1 - f0) * i) / 6, b));
    for (let i = 0; i <= 6; i++) e.push(at(f1 - ((f1 - f0) * i) / 6, a));
    return `M${e.map((p) => `${r1(p.x)} ${r1(p.y)}`).join("L")}Z`;
  };
  const spaces = [], beds = [], walls = [], flags = [], station = { spaces: [] };
  let pos = 0;
  for (const s of m.sections) {
    const f0 = pos / total, f1 = (pos + s.len) / total, k = s.lanes;
    beds.push(quad(f0, f1, (-k * w) / 2 - 8, (k * w) / 2 + 8));
    for (let lane = 0; lane < k; lane++) for (let c = countOf(s, lane), j = 0; j < c; j++) {
      const g0 = f0 + ((f1 - f0) * j) / c, g1 = f0 + ((f1 - f0) * (j + 1)) / c, pad = 0.04 * (g1 - g0), a = (lane - k / 2) * w;
      spaces.push({ d: quad(g0 + pad, g1 - pad, a + 3, a + w - 3), ...at((g0 + g1) / 2, a + w / 2), kind: s.kind ?? "" });
    }
    if (s.kind === "start") for (let q = 0; q < k * 2; q++) for (let z = 0; z < 2; z++) if ((q + z) % 2) flags.push(quad(f1 - 0.0014 - 0.003 * (z + 1), f1 - 0.0014 - 0.003 * z, (q / 2 - k / 2) * w, ((q + 1) / 2 - k / 2) * w));
    for (const [b, u, v] of s.walls ?? []) walls.push(`M${Array.from({ length: 13 }, (_, i) => at(f0 + (f1 - f0) * (u + ((v - u) * i) / 12), (b - k / 2) * w)).map((p) => `${r1(p.x)} ${r1(p.y)}`).join("L")}`);
    if (s.station) {
      const c = countOf(s, 0), { from, to, spaces: n } = s.station, u = f0 + ((f1 - f0) * (from + 0.75)) / c, v = f0 + ((f1 - f0) * (to + 0.25)) / c, base = (-k * w) / 2 - w - 14, pad = (v - u) * 0.1;
      station.bed = quad(u - pad * 0.6, v + pad * 0.6, base - 8, base + w + 8);
      for (let j = 0; j < n; j++) { const g0 = u + ((v - u) * j) / n, g1 = u + ((v - u) * (j + 1)) / n; station.spaces.push({ d: quad(g0 + 0.0006, g1 - 0.0006, base + 3, base + w - 3), ...at((g0 + g1) / 2, base + w / 2), kind: "station" }); }
      station.sign = at((u + v) / 2, base + w / 2);
      const arrow = (a, x, b, y) => { const p = at(a, x), q = at(b, y); return `M${r1(p.x)} ${r1(p.y)}L${r1(q.x)} ${r1(q.y)}`; };
      station.arrows = [arrow(u - pad * 1.2, (-k * w) / 2 + w * 0.3, u - pad * 0.1, base + w * 0.8), arrow(v + pad * 0.1, base + w * 0.8, v + pad * 1.2, (-k * w) / 2 + w * 0.3)];
    }
    pos += s.len;
  }
  spaces.push(...station.spaces);
  const out = { id, w, spaces, beds, walls, flags, station, at };
  shapes.set(id, out);
  return out;
}
/** The arrowhead of the ways into the station (`url(#ob-tip)`): goes into the `<defs>` of the drawing that shows them. */
export const TIP = '<marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker>';
/** The painted track (scripts/orbit-burn-track.py), in the units of the drawing. */
export const trackImage = (url) => `<image href="${url}" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="none"/>`;
/** The track as SVG markup, plain: for the picture in the rules. */
export function trackSVG(id) {
  const s = shape(id);
  return `<g class="ob-track">${s.beds.map((d) => `<path class="bed" d="${d}"/>`).join("")}<path class="bed dock" d="${s.station.bed}"/>
    ${s.spaces.map((x, i) => `<path class="space ${x.kind}" data-space="${i}" d="${x.d}"/>`).join("")}
    ${s.flags.map((d) => `<path class="flag" d="${d}"/>`).join("")}${s.walls.map((d) => `<path class="wall" d="${d}"/>`).join("")}${s.station.arrows.map((d) => `<path class="way" d="${d}" marker-end="url(#ob-tip)"/>`).join("")}</g>`;
}
