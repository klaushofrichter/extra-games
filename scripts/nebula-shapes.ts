// Nebula Express (E-195): the outline of every cluster, worked out once per map by scripts/nebula-maps.ts and stored in
// maps.js, for the board's cluster highlight (a star tapped lights its cluster).
//
// The outline is a contour of a signed distance field on a 4 px grid (negative inside):
//   own   the cluster's stars (each a disc of R px) and the lines of its minimum spanning tree (ribbons of RL px),
//         joined with a smooth minimum, so nearby stars melt into one blob (metaballs);
//   vor   a margin from the other clusters: a point belongs to this cluster only if it is nearer to one of its stars
//         than to any other cluster's star by MARGIN px (so two clusters' outlines never overlap);
//   clear every other cluster's star keeps CLEAR px outside (its picture is 48 px across).
// The three are joined with a smooth maximum (rounded corners). Marching squares gives the outline at 0 and an inset
// at −fade (the fill's soft edge fades over that band: 20 % of the shape's depth, 12 to 26 px); both are simplified
// to a few dozen points that the board draws as Catmull-Rom curves (shared.js, smoothPath).

export const SHAPE = { step: 4, R: 62, RL: 30, k: 30, k2: 14, MARGIN: 34, CLEAR: 44, simplify: 1.6 };

type P = { x: number; y: number };
const segDist = (p: P, a: P, b: P) => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
};
/** Polynomial smooth minimum (Inigo Quilez): at most min(a, b), rounding within k. */
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/** The minimum spanning tree of some points (Prim), as pairs of indices. */
function mst(pts: P[]): [number, number][] {
  if (pts.length < 2) return [];
  const inTree = [0], out: [number, number][] = [];
  const rest = new Set(pts.map((_, i) => i).slice(1));
  while (rest.size) {
    let best: [number, number] = [-1, -1], bd = Infinity;
    for (const i of inTree) for (const j of rest) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d < bd) (bd = d), (best = [i, j]);
    }
    out.push(best);
    inTree.push(best[1]);
    rest.delete(best[1]);
  }
  return out;
}

/** Contour loops of `f` at `level` (marching squares with linear interpolation), as closed point lists. */
function contour(f: Float64Array, nx: number, ny: number, x0: number, y0: number, step: number, level: number): P[][] {
  const v = (i: number, j: number) => f[j * nx + i] - level;
  const point = new Map<string, P>();
  // An edge's crossing: e 0 the horizontal edge (i,j)–(i+1,j), e 1 the vertical one (i,j)–(i,j+1).
  const pt = (i: number, j: number, e: number): string => {
    const key = `${i},${j},${e}`;
    if (!point.has(key)) {
      const a = v(i, j), b = e === 0 ? v(i + 1, j) : v(i, j + 1);
      const t = a / (a - b);
      point.set(key, e === 0 ? { x: x0 + (i + t) * step, y: y0 + j * step } : { x: x0 + i * step, y: y0 + (j + t) * step });
    }
    return key;
  };
  const next = new Map<string, string>();
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = v(i, j) < 0, b = v(i + 1, j) < 0, c = v(i + 1, j + 1) < 0, d = v(i, j + 1) < 0;
      const T = () => pt(i, j, 0), Rr = () => pt(i + 1, j, 1), B = () => pt(i, j + 1, 0), L = () => pt(i, j, 1);
      const seg = (p: string, q: string) => next.set(p, q);
      const mid = () => (v(i, j) + v(i + 1, j) + v(i + 1, j + 1) + v(i, j + 1)) / 4 < 0;
      switch ((a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0)) {
        case 1: seg(L(), T()); break;
        case 2: seg(T(), Rr()); break;
        case 3: seg(L(), Rr()); break;
        case 4: seg(Rr(), B()); break;
        case 5: if (mid()) (seg(L(), B()), seg(Rr(), T())); else (seg(L(), T()), seg(Rr(), B())); break;
        case 6: seg(T(), B()); break;
        case 7: seg(L(), B()); break;
        case 8: seg(B(), L()); break;
        case 9: seg(B(), T()); break;
        case 10: if (mid()) (seg(T(), L()), seg(B(), Rr())); else (seg(T(), Rr()), seg(B(), L())); break;
        case 11: seg(B(), Rr()); break;
        case 12: seg(Rr(), L()); break;
        case 13: seg(Rr(), T()); break;
        case 14: seg(T(), L()); break;
      }
    }
  const loops: P[][] = [];
  const seen = new Set<string>();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop: P[] = [];
    let at: string | undefined = start;
    while (at && !seen.has(at)) {
      seen.add(at);
      loop.push(point.get(at)!);
      at = next.get(at);
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/** Ramer–Douglas–Peucker on a closed loop. */
function simplify(loop: P[], tol: number): P[] {
  const rdp = (pts: P[]): P[] => {
    if (pts.length < 3) return pts;
    let far = 0, fd = -1;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = segDist(pts[i], pts[0], pts[pts.length - 1]);
      if (d > fd) (fd = d), (far = i);
    }
    if (fd <= tol) return [pts[0], pts[pts.length - 1]];
    return [...rdp(pts.slice(0, far + 1)).slice(0, -1), ...rdp(pts.slice(far))];
  };
  let far = 0, fd = -1;
  loop.forEach((p, i) => {
    const d = Math.hypot(p.x - loop[0].x, p.y - loop[0].y);
    if (d > fd) (fd = d), (far = i);
  });
  const a = rdp(loop.slice(0, far + 1)), b = rdp([...loop.slice(far), loop[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

export const area = (loop: P[]) => loop.reduce((t, p, i) => { const q = loop[(i + 1) % loop.length]; return t + p.x * q.y - q.x * p.y; }, 0) / 2;

export interface ClusterShape {
  /** outline loops, each a flat list x0,y0,x1,y1… (outer loops, and a hole where another cluster's star sits inside) */
  out: number[][];
  /** the inset where the soft edge begins */
  inner: number[][];
  /** the soft edge's width, px */
  fade: number;
}

/** The outline of cluster `k` of a map with these stars. */
export function clusterShape(stars: { x: number; y: number; k: number }[], k: number): ClusterShape {
  const { step, R, RL, k: K, k2, MARGIN, CLEAR, simplify: tol } = SHAPE;
  const own = stars.filter((s) => s.k === k), other = stars.filter((s) => s.k !== k);
  const dOtherAt = (p: P) => Math.min(Infinity, ...other.map((s) => Math.hypot(p.x - s.x, p.y - s.y)));
  const dOwnAt = (p: P) => Math.min(...own.map((s) => Math.hypot(p.x - s.x, p.y - s.y)));
  // A ribbon only where the margin from the other clusters leaves room for it along its whole length (a ribbon cut
  // half-way would leave a stub pointing nowhere).
  const tree = mst(own)
    .map(([i, j]) => [own[i], own[j]] as [P, P])
    .filter(([a, b]) => Array.from({ length: 21 }, (_, n) => ({ x: a.x + ((b.x - a.x) * n) / 20, y: a.y + ((b.y - a.y) * n) / 20 })).every((p) => (dOwnAt(p) - dOtherAt(p) + MARGIN) / 2 < -RL && dOtherAt(p) > CLEAR + RL));
  const pad = R + 3 * step;
  const x0 = Math.floor((Math.min(...own.map((s) => s.x)) - pad) / step) * step, y0 = Math.floor((Math.min(...own.map((s) => s.y)) - pad) / step) * step;
  const nx = Math.ceil((Math.max(...own.map((s) => s.x)) + pad - x0) / step) + 1, ny = Math.ceil((Math.max(...own.map((s) => s.y)) + pad - y0) / step) + 1;
  const f = new Float64Array(nx * ny);
  let deepest = 0;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const p = { x: x0 + i * step, y: y0 + j * step };
      let o = Infinity, dOwn = Infinity;
      for (const s of own) {
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        dOwn = Math.min(dOwn, d);
        o = o === Infinity ? d - R : smin(o, d - R, K);
      }
      for (const [a, b] of tree) o = smin(o, segDist(p, a, b) - RL, K);
      let dOther = Infinity;
      for (const s of other) dOther = Math.min(dOther, Math.hypot(p.x - s.x, p.y - s.y));
      let v = o;
      if (dOther < Infinity) v = smax(smax(v, (dOwn - dOther + MARGIN) / 2, k2), CLEAR - dOther, k2);
      // The grid's rim is outside, so every loop closes.
      if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) v = Math.max(v, 1);
      f[j * nx + i] = v;
      deepest = Math.max(deepest, -v);
    }
  const fade = Math.round(Math.max(12, Math.min(26, deepest * 0.25)));
  // Kept: outer loops round one of the cluster's stars, and holes round another cluster's star (a gap among the
  // cluster's own stars is filled).
  const holds = (l: P[], p: P) => {
    let inside = false;
    for (let i = 0, j = l.length - 1; i < l.length; j = i++)
      if (l[i].y > p.y !== l[j].y > p.y && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) inside = !inside;
    return inside;
  };
  const flat = (loops: P[][], minArea: number, inset: boolean) => {
    // Outer loops turn the way the largest one turns; holes the other way.
    const sign = Math.sign(area(loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a), loops[0] ?? [])));
    const outer = (l: P[]) => Math.sign(area(l)) === sign;
    return loops
      .filter((l) => Math.abs(area(l)) >= minArea && (outer(l) ? inset || own.some((s) => holds(l, s)) : other.some((s) => holds(l, s))))
      .map((l) => simplify(l, tol).flatMap((p) => [Math.round(p.x), Math.round(p.y)]));
  };
  return { out: flat(contour(f, nx, ny, x0, y0, step, 0), 300, false), inner: flat(contour(f, nx, ny, x0, y0, step, -fade), 120, true), fade };
}

// ---------- E-201: joined, fitted outlines (a trial on the Trefoil Galaxy) ----------
//
// Klaus: one area per cluster, as large as it can be without touching another. On one grid over the whole map:
//   skeleton  each cluster's stars, the ribbons of its tree that today's outline keeps, and a corridor joining the
//             parts today's outline leaves apart (`joins`): straight where the line keeps FIT.straight px from every
//             other star and out of the other clusters' outlines, else a path found round them (Dijkstra on the grid);
//   reach     a point within FIT.reach px of its cluster's stars and kept ribbons, or FIT.joinReach px of a join (so a
//             join that goes round other clusters stays a band, not a second region);
//   share     nearer, by FIT.gap px, to its cluster's skeleton than to any other cluster's (a Voronoi-like partition
//             of the map by skeleton, so two clusters never overlap and keep a visible gap between them);
//   clear     every other cluster's star keeps SHAPE.CLEAR px outside;
//   room      the outline stays on the map's picture (ROOM), clear of the side panels.
// Then marching squares, the inset and the simplification as above.

export const FIT = { reach: 120, joinReach: 40, gap: 14, straight: 60, band: 9, bandClear: 30, run: 40 };
/** Where an outline may reach and a routed join may go: the part of the board the map's picture shows (nebula-maps.ts' VIEW), 20 px more round it. */
export const ROOM = { x0: 340, y0: 120, x1: 1580, y1: 950 };

const W = 1920, H = 1080, PAD = 120;
const grid = (step: number) => {
  const x0 = -PAD, y0 = -PAD, nx = Math.ceil((W + 2 * PAD) / step) + 1, ny = Math.ceil((H + 2 * PAD) / step) + 1;
  return { x0, y0, nx, ny, x: (c: number) => x0 + (c % nx) * step, y: (c: number) => y0 + Math.floor(c / nx) * step, at: (p: P) => Math.round((p.y - y0) / step) * nx + Math.round((p.x - x0) / step) };
};

/** The parts (4-connected) of the cells below 0; −1 outside. */
function parts(f: Float64Array, nx: number, ny: number) {
  const lab = new Int32Array(f.length).fill(-1);
  let n = 0;
  for (let s = 0; s < f.length; s++) {
    if (f[s] >= 0 || lab[s] >= 0) continue;
    const st = [s];
    lab[s] = n;
    while (st.length) {
      const c = st.pop()!, i = c % nx, j = Math.floor(c / nx);
      for (const q of [i + 1 < nx ? c + 1 : -1, i > 0 ? c - 1 : -1, j + 1 < ny ? c + nx : -1, j > 0 ? c - nx : -1]) if (q >= 0 && f[q] < 0 && lab[q] < 0) (lab[q] = n), st.push(q);
    }
    n++;
  }
  return lab;
}

/** Douglas–Peucker on an open line. */
function simplifyOpen(pts: P[], tol: number): P[] {
  if (pts.length < 3) return pts;
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > fd) (fd = d), (far = i);
  }
  if (fd <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplifyOpen(pts.slice(0, far + 1), tol).slice(0, -1), ...simplifyOpen(pts.slice(far), tol)];
}

/** Long straight runs split every FIT.run px: a Catmull-Rom curve through very uneven points overshoots at the corners. */
function even(loop: P[]): P[] {
  return loop.flatMap((p, i) => {
    const q = loop[(i + 1) % loop.length], n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / FIT.run);
    return Array.from({ length: Math.max(1, n) }, (_, t) => ({ x: p.x + ((q.x - p.x) * t) / Math.max(1, n), y: p.y + ((q.y - p.y) * t) / Math.max(1, n) }));
  });
}

/** The outlines of every cluster of a map, joined into one area each and grown to fit (E-201). */
export function fittedShapes(stars: { x: number; y: number; k: number }[]): ClusterShape[] {
  const { step, R, RL, k: K, k2, MARGIN, CLEAR, simplify: tol } = SHAPE;
  const g = grid(step), N = g.nx * g.ny;
  const K_ = Math.max(...stars.map((s) => s.k)) + 1;
  const clusters = Array.from({ length: K_ }, (_, k) => ({ own: stars.filter((s) => s.k === k), other: stars.filter((s) => s.k !== k) }));
  const dist = (p: P, ss: P[]) => Math.min(Infinity, ...ss.map((s) => Math.hypot(p.x - s.x, p.y - s.y)));
  // 1. Today's outline as a field (clusterShape's), its kept ribbons, and the distances to own and other stars.
  const base = clusters.map(({ own, other }) => {
    const tree = mst(own)
      .map(([i, j]) => [own[i], own[j]] as [P, P])
      .filter(([a, b]) => Array.from({ length: 21 }, (_, n) => ({ x: a.x + ((b.x - a.x) * n) / 20, y: a.y + ((b.y - a.y) * n) / 20 })).every((p) => (dist(p, own) - dist(p, other) + MARGIN) / 2 < -RL && dist(p, other) > CLEAR + RL));
    const f = new Float64Array(N), dOwn = new Float64Array(N), dOther = new Float64Array(N);
    for (let c = 0; c < N; c++) {
      const p = { x: g.x(c), y: g.y(c) };
      let o = Infinity;
      for (const s of own) { const d = Math.hypot(p.x - s.x, p.y - s.y); o = o === Infinity ? d - R : smin(o, d - R, K); }
      for (const [a, b] of tree) o = smin(o, segDist(p, a, b) - RL, K);
      dOwn[c] = dist(p, own);
      dOther[c] = dist(p, other);
      f[c] = smax(smax(o, (dOwn[c] - dOther[c] + MARGIN) / 2, k2), CLEAR - dOther[c], k2);
    }
    return { f, dOwn, dOther, tree };
  });
  // 2. The joins: the parts today's outline leaves apart, joined along the parts' spanning tree (Kruskal over star pairs).
  const route = (k: number, from: Set<number>, to: Set<number>): P[] | null => {
    const b = base[k], others = base.filter((_, o) => o !== k);
    const cost = (c: number) => {
      const x = g.x(c), y = g.y(c);
      if (b.dOther[c] < FIT.bandClear + FIT.band || x < ROOM.x0 + FIT.joinReach || y < ROOM.y0 + FIT.joinReach || x > ROOM.x1 - FIT.joinReach || y > ROOM.y1 - FIT.joinReach) return Infinity;
      let v = 1 + Math.max(0, b.dOwn[c] - b.dOther[c] + MARGIN) / 12;
      for (const o of others) if (o.f[c] < 0) v += 6;
      return v;
    };
    const d = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const heap: [number, number][] = [];
    const push = (c: number, v: number) => {
      heap.push([v, c]);
      for (let i = heap.length - 1; i > 0; ) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ; ) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
      }
      return top;
    };
    for (const c of from) (d[c] = 0), push(c, 0);
    while (heap.length) {
      const [v, c] = pop();
      if (v > d[c]) continue;
      if (to.has(c)) {
        const path: P[] = [];
        for (let x = c; x >= 0; x = prev[x]) path.push({ x: g.x(x), y: g.y(x) });
        return simplifyOpen(path.reverse(), 3);
      }
      const i = c % g.nx, j = Math.floor(c / g.nx);
      for (const [di, dj, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 1 || jj < 1 || ii >= g.nx - 1 || jj >= g.ny - 1) continue;
        const q = jj * g.nx + ii, cq = cost(q);
        if (cq === Infinity) continue;
        if (v + w * cq < d[q]) (d[q] = v + w * cq), (prev[q] = c), push(q, d[q]);
      }
    }
    return null;
  };
  const joins = clusters.map(({ own }, k) => {
    const lab = parts(base[k].f, g.nx, g.ny), part = own.map((s) => lab[g.at(s)]);
    const root = new Map<number, number>();
    const find = (x: number): number => { const r = root.get(x) ?? x; return r === x ? x : find(r); };
    const pairs: [number, number, number][] = [];
    for (let a = 0; a < own.length; a++) for (let b = a + 1; b < own.length; b++) pairs.push([a, b, Math.hypot(own[a].x - own[b].x, own[a].y - own[b].y)]);
    pairs.sort((p, q) => p[2] - q[2] || p[0] - q[0] || p[1] - q[1]);
    const lines: P[][] = [];
    for (const [a, b] of pairs) {
      const ra = find(part[a]), rb = find(part[b]);
      if (ra === rb) continue;
      root.set(ra, rb);
      const A = own[a], B = own[b];
      const clear = Array.from({ length: 81 }, (_, n) => ({ x: A.x + ((B.x - A.x) * n) / 80, y: A.y + ((B.y - A.y) * n) / 80 })).every((p) => dist(p, clusters[k].other) >= FIT.straight && base.every((o, j) => j === k || o.f[g.at(p)] >= 0));
      if (clear) { lines.push([A, B]); continue; }
      const from = new Set<number>(), to = new Set<number>();
      for (let c = 0; c < N; c++) if (lab[c] === part[a]) from.add(c); else if (lab[c] === part[b]) to.add(c);
      const path = route(k, from, to);
      if (!path) throw new Error(`cluster ${k}: no way to join ${a} and ${b}`);
      lines.push(path);
    }
    return lines;
  });
  // 3. Each cluster's skeleton: its stars and kept ribbons (`core`), and its joins.
  const core = clusters.map(() => new Float64Array(N)), join = clusters.map(() => new Float64Array(N).fill(Infinity));
  clusters.forEach(({ own }, k) => {
    const segs = joins[k].flatMap((l) => l.slice(1).map((p, i) => [l[i], p] as [P, P]));
    for (let c = 0; c < N; c++) {
      const p = { x: g.x(c), y: g.y(c) };
      let v = dist(p, own);
      for (const [a, b] of base[k].tree) v = Math.min(v, segDist(p, a, b));
      core[k][c] = v;
      for (const [a, b] of segs) join[k][c] = Math.min(join[k][c], segDist(p, a, b));
    }
  });
  const skel = clusters.map((_, k) => core[k].map((v, c) => Math.min(v, join[k][c])));
  // 4. The field: within reach of the skeleton, nearer to it (by the gap) than to any other cluster's, clear of other stars.
  return clusters.map(({ own, other }, k) => {
    const f = new Float64Array(N);
    let deepest = 0;
    for (let c = 0; c < N; c++) {
      let near = Infinity;
      for (let j = 0; j < K_; j++) if (j !== k) near = Math.min(near, skel[j][c]);
      let v = smax(smin(core[k][c] - FIT.reach, join[k][c] - FIT.joinReach, K), (skel[k][c] - near + FIT.gap) / 2, k2);
      v = smax(v, CLEAR - base[k].dOther[c], k2);
      // and on the map's picture: nothing under the side panels or the plates.
      v = smax(v, Math.max(ROOM.x0 - g.x(c), g.x(c) - ROOM.x1, ROOM.y0 - g.y(c), g.y(c) - ROOM.y1), k2);
      const i = c % g.nx, j = Math.floor(c / g.nx);
      if (i === 0 || j === 0 || i === g.nx - 1 || j === g.ny - 1) v = Math.max(v, 1);
      f[c] = v;
      deepest = Math.max(deepest, -v);
    }
    const fade = Math.round(Math.max(12, Math.min(26, deepest * 0.25)));
    const holds = (l: P[], p: P) => {
      let inside = false;
      for (let i = 0, j = l.length - 1; i < l.length; j = i++)
        if (l[i].y > p.y !== l[j].y > p.y && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) inside = !inside;
      return inside;
    };
    const flat = (loops: P[][], minArea: number, inset: boolean) => {
      const sign = Math.sign(area(loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a), loops[0] ?? [])));
      const outer = (l: P[]) => Math.sign(area(l)) === sign;
      return loops
        .filter((l) => Math.abs(area(l)) >= minArea && (outer(l) ? inset || own.some((s) => holds(l, s)) : other.some((s) => holds(l, s))))
        .map((l) => even(simplify(l, tol)).flatMap((p) => [Math.round(p.x), Math.round(p.y)]));
    };
    return { out: flat(contour(f, g.nx, g.ny, g.x0, g.y0, step, 0), 300, false), inner: flat(contour(f, g.nx, g.ny, g.x0, g.y0, step, -fade), 120, true), fade };
  });
}
