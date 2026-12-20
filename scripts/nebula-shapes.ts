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
