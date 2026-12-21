// Nebula Express's three maps (E-121, E-122): stars placed by formula with seeded jitter, at least 82 px apart; lanes
// from the Gabriel graph (planar: no lanes cross, no star lies on a lane), longer ones dropped, lengths 1/2/3 by
// distance; the eight home stars the ones furthest towards each seat; a few sights; names mixed from real stars (in
// their real colour where the kind allows it: Antares red, Vega blue…) and fantasy ones, every name easy to tell apart
// (Klaus, E-122); every cluster named after a real star in it ("Antares Reach").
//
// Writes games/nebula-express/assets/maps.js (the data the rules, the board and the phone read) and a picture of each
// map for the setting's picture choice (assets/maps/<id>.svg, games-service D-373).
//   node scripts/nebula-maps.ts            write them
//   node scripts/nebula-maps.ts --check    exit 1 if the committed files differ (tests/nebula-maps.test.ts runs it)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { starFits } from "./nebula-room.ts";
import { clusterShape, fittedShapes } from "./nebula-shapes.ts";
import { SPECIES } from "../games/nebula-express/engine/core.ts";

const OUT = join(import.meta.dirname, "..", "games", "nebula-express", "assets");
type Kind = "blue" | "yellow" | "red" | "green";
const KINDS: Kind[] = ["blue", "yellow", "red", "green"];

/** Real stars by the kind their colour fits (green has none: Garden stars are all fantasy). */
const REAL: Record<Kind, string[]> = {
  blue: ["Vega", "Rigel", "Sirius", "Deneb", "Spica", "Altair", "Regulus", "Achernar", "Bellatrix", "Alnilam", "Castor", "Fomalhaut", "Mintaka", "Shaula"],
  yellow: ["Capella", "Polaris", "Procyon", "Canopus", "Mirfak", "Wezen", "Sadr"],
  red: ["Antares", "Betelgeuse", "Aldebaran", "Arcturus", "Mira", "Pollux", "Dubhe", "Kochab", "Menkar", "Hamal"],
  green: [],
};
const FANTASY: Record<Kind, string[]> = {
  blue: ["Frosty", "Bluebell", "Glacier", "Snowdrop", "Icicle", "Lagoon"],
  yellow: ["Taffy", "Mango", "Yuzu", "Honey", "Biscuit", "Waffle", "Butter", "Lemon", "Toffee", "Nugget"],
  red: ["Cinder", "Chili", "Paprika", "Ruby", "Salsa", "Cherry", "Radish"],
  green: ["Clover", "Fern", "Basil", "Moss", "Sprout", "Kiwi", "Olive", "Sage", "Lime", "Pickle", "Bamboo", "Ivy", "Willow", "Juniper", "Thyme", "Gecko", "Tadpole", "Lettuce"],
};
/** More names for the second three maps (E-153): real stars of the kind's colour, then fantasy ones. */
const MORE: Record<Kind, string[]> = {
  blue: ["Adhara", "Saiph", "Mimosa", "Hadar", "Acrux", "Elnath", "Alpheratz", "Markab", "Puddle", "Sleet", "Drizzle", "Opal", "Tundra"],
  yellow: ["Muphrid", "Sargas", "Caph", "Alhena", "Avior", "Custard", "Banana", "Pancake", "Sunny", "Crumpet"],
  red: ["Mirach", "Scheat", "Gacrux", "Enif", "Alphard", "Schedar", "Menkent", "Tomato", "Rhubarb", "Brick", "Garnet", "Pepper"],
  green: ["Pistachio", "Peapod", "Cactus", "Leafy", "Hops", "Celery", "Fennel", "Matcha", "Lichen", "Parsley"],
};
const REAL_MORE = ["Adhara", "Saiph", "Mimosa", "Hadar", "Acrux", "Elnath", "Alpheratz", "Markab", "Muphrid", "Sargas", "Caph", "Alhena", "Avior", "Mirach", "Scheat", "Gacrux", "Enif", "Alphard", "Schedar", "Menkent"];
const SUFFIX = ["Reach", "Shoals", "Drift", "Isles", "Cove", "Loop", "Spur", "Bend", "Fringe", "Tip", "Core", "Pocket", "Fields", "Patch", "Haven"];
const SIGHTS = ["Cosmic Café", "Crystal Geysers", "Moon Zoo", "Rainbow Falls", "Star Fair"];
const SEATS: Record<string, [number, number]> = {
  south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0],
  southwest: [-0.8, 0.6], southeast: [0.8, 0.6], northwest: [-0.8, -0.6], northeast: [0.8, -0.6],
};
const TINT: Record<string, string> = { pink: "#FF7AC6", lemon: "#FFE45C", mint: "#5FE3C0", tangerine: "#FF9F43", cyan: "#4FC3FF", lavender: "#B79CFF" };

const rng = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);

/** Two names are too alike: the same first three letters, or fewer than three letters' difference (edit distance). */
function alike(a: string, b: string) {
  const x = a.toLowerCase(), y = b.toLowerCase();
  if (x.slice(0, 3) === y.slice(0, 3)) return true;
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[x.length][y.length] < 3;
}

interface ClusterSpec { name?: string; tint: string; colour: Kind; x: number; y: number; r: number; sx?: number; n: number }
interface Star { x: number; y: number; c: Kind; n: string; k: number }

/** A star placed by hand (the second three maps, E-153): x, y, its cluster, and its kind if it must be one. */
type Fixed = [number, number, number, Kind?];
interface Spec {
  id: string;
  name: string;
  seed: number;
  clusters: ClusterSpec[];
  extra?: { x: number; y: number; cluster: number; colour: Kind }[];
  hole?: { x: number; y: number; r: number } | null;
  core?: { x: number; y: number; r: number } | null;
  maxLane: number;
  players: string;
  best: [number, number];
  character: string;
  /** E-153: stars placed by hand, each moved by up to `jitter` px; they must fit the board in every layout (nebula-room.ts). */
  fixed?: { at: Fixed[]; jitter: number };
  /** E-153: the home star of each seat name, as an index into `fixed.at`. */
  homes?: Record<string, number>;
  /** E-153: lanes the Gabriel graph gives that the map leaves out (pairs of indices into `fixed.at`). */
  without?: [number, number][];
  /** E-153: more names to choose from (the first three maps keep their pools, so they stay as they are). */
  names?: Partial<Record<Kind, string[]>>;
  /** E-153: the clusters that get a sight (about their middle), if not the first ones. */
  sights?: number[];
}

function build(spec: Spec) {
  const r = rng(spec.seed);
  const stars: Star[] = [];
  const hole = spec.hole ?? null;
  const near = (x: number, y: number, d: number) => stars.some((s) => Math.hypot(s.x - x, s.y - y) < d);
  const inArea = (x: number, y: number) => x > 450 && x < 1470 && y > 215 && y < 865;
  for (const e of spec.extra ?? []) stars.push({ x: e.x, y: e.y, c: e.colour, n: "", k: e.cluster });
  for (const [x0, y0, k, kind] of spec.fixed?.at ?? []) {
    const c = spec.clusters[k];
    let x = x0, y = y0;
    for (let tries = 0; tries < 50; tries++) {
      x = Math.round(x0 + (r() * 2 - 1) * spec.fixed!.jitter);
      y = Math.round(y0 + (r() * 2 - 1) * spec.fixed!.jitter);
      if (starFits(x, y) && !near(x, y, 82)) break;
      (x = x0), (y = y0);
    }
    if (!starFits(x, y)) throw new Error(`${spec.id}: a star at ${x}, ${y} is too near the plates, panels or buttons`);
    if (near(x, y, 82)) throw new Error(`${spec.id}: a star at ${x}, ${y} is nearer than 82 px to another`);
    const colour = kind ?? c.colour;
    stars.push({ x, y, c: colour, n: "", k });
  }
  if (spec.fixed) {
    // The kinds about evenly (E-153): a shuffled deck of the four kinds; a star that must be one kind keeps it.
    const free = spec.fixed.at.flatMap(([, , , kind], i) => (kind ? [] : [i + (spec.extra?.length ?? 0)]));
    const deck = Array.from({ length: free.length }, (_, i) => KINDS[i % 4]);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    free.forEach((si, i) => (stars[si].c = deck[i]));
  }
  if (spec.fixed) spec.clusters.forEach((c) => (c.n = 0));
  spec.clusters.forEach((c, ci) => {
    let placed = 0,
      tries = 0;
    while (placed < c.n && tries++ < 5000) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * c.r;
      const x = Math.round(c.x + Math.cos(a) * d * (c.sx ?? 1)),
        y = Math.round(c.y + Math.sin(a) * d);
      if (!inArea(x, y) || near(x, y, 82) || (hole && Math.hypot(x - hole.x, y - hole.y) < hole.r + 40)) continue;
      const colour = r() < 0.5 ? c.colour : KINDS[Math.floor(r() * 4)];
      stars.push({ x, y, c: colour, n: "", k: ci });
      placed++;
    }
  });
  // Names: the first star of each cluster a real one (it names the cluster); then real and fantasy in turn.
  const used: string[] = [];
  const free = (list: string[]) => list.filter((nm) => !used.some((u) => alike(u, nm)));
  const more = spec.names ?? {};
  const realOf = (k: Kind) => (more[k] ? [...REAL[k], ...more[k].filter((n) => REAL_MORE.includes(n))] : REAL[k]);
  const fantasyOf = (k: Kind) => (more[k] ? [...FANTASY[k], ...more[k].filter((n) => !REAL_MORE.includes(n))] : FANTASY[k]);
  const pick = (kind: Kind, real: boolean) => {
    const pools = real ? [realOf(kind), fantasyOf(kind)] : [fantasyOf(kind), realOf(kind)];
    for (const pool of pools) {
      const ok = free(pool);
      if (ok.length) return ok[Math.floor(r() * ok.length)];
    }
    for (const k of KINDS) {
      const ok = free(fantasyOf(k));
      if (ok.length) return ok[Math.floor(r() * ok.length)];
    }
    throw new Error(`no name left for ${kind}`);
  };
  const clusterNames: string[] = [];
  spec.clusters.forEach((c, ci) => {
    // E-153: on a map placed by hand a cluster's real star is one of another kind than Garden, if it has one.
    const first = (spec.fixed && stars.find((s) => s.k === ci && s.c !== "green")) || stars.find((s) => s.k === ci)!;
    if (first.c === "green") first.c = c.colour === "green" ? "blue" : c.colour; // a real star leads the cluster
    first.n = pick(first.c, true);
    used.push(first.n);
    clusterNames[ci] = c.name ?? `${first.n} ${SUFFIX[(ci * 5 + spec.seed) % SUFFIX.length]}`;
  });
  for (const s of stars)
    if (!s.n) {
      s.n = pick(s.c, r() < 0.45);
      used.push(s.n);
    }
  // Gabriel graph lanes.
  const lanes: [number, number, number][] = [];
  for (let i = 0; i < stars.length; i++)
    for (let j = i + 1; j < stars.length; j++) {
      const a = stars[i],
        b = stars[j];
      const mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2,
        rr = Math.hypot(a.x - b.x, a.y - b.y) / 2;
      if (rr * 2 > spec.maxLane) continue;
      if (spec.without?.some(([p, q]) => (p === i && q === j) || (p === j && q === i))) continue;
      if (stars.some((s, k) => k !== i && k !== j && Math.hypot(s.x - mx, s.y - my) < rr)) continue;
      if (hole) {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          t = Math.max(0, Math.min(1, ((hole.x - a.x) * dx + (hole.y - a.y) * dy) / (dx * dx + dy * dy)));
        if (Math.hypot(a.x + t * dx - hole.x, a.y + t * dy - hole.y) < hole.r + 10) continue;
      }
      const d = rr * 2;
      lanes.push([i, j, d < 125 ? 1 : d < 185 ? 2 : 3]);
    }
  const homes: Record<string, number> = { ...spec.homes };
  const taken = new Set<number>(Object.values(homes));
  if (!spec.homes) for (const [seat, [dx, dy]] of Object.entries(SEATS)) {
    let best = -1,
      bv = -1e9;
    stars.forEach((s, i) => {
      if (taken.has(i)) return;
      const v = ((s.x - 960) * dx) / 520 + ((s.y - 540) * dy) / 345;
      if (v > bv) (bv = v), (best = i);
    });
    taken.add(best);
    homes[seat] = best;
  }
  const sights: { star: number; name: string }[] = [];
  spec.clusters.forEach((c, ci) => {
    if (spec.sights ? !spec.sights.includes(ci) : sights.length >= Math.min(5, Math.ceil(spec.clusters.length * 0.7))) return;
    const cand = stars
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => s.k === ci && !taken.has(i))
      .sort((p, q) => Math.hypot(p.s.x - c.x, p.s.y - c.y) - Math.hypot(q.s.x - c.x, q.s.y - c.y))[0];
    if (cand) sights.push({ star: cand.i, name: SIGHTS[sights.length] });
  });
  return {
    id: spec.id,
    name: spec.name,
    players: spec.players,
    best: spec.best,
    character: spec.character,
    hole,
    core: spec.core ?? null,
    clusters: spec.clusters.map((c, ci) => ({ name: clusterNames[ci], tint: c.tint, x: Math.round(c.x), y: Math.round(c.y), rx: Math.round((c.r + 70) * (c.sx ?? 1)), ry: Math.round(c.r + 55) })),
    stars,
    lanes,
    homes,
    sights,
  };
}

/**
 * E-155 (Klaus): the first three maps, built as before (the same stars, names, lanes and their lengths, homes, sights),
 * then stretched about the board's middle into the room the plates' smaller margins freed (E-153): every coordinate
 * and size times `k`, and moved `dy` px down (the Pocket Cluster, which sat low, 48 px up). A scale keeps lanes from crossing and stars
 * off lanes; every star still fits the board in every layout (nebula-room.ts), with 2 px to spare.
 */
function stretch(m: ReturnType<typeof build>, k: number, dy = 0) {
  const X = (x: number) => Math.round(960 + (x - 960) * k), Y = (y: number) => Math.round(540 + (y - 540) * k + dy);
  const disc = (d: { x: number; y: number; r: number } | null) => d && { x: X(d.x), y: Y(d.y), r: Math.round(d.r * k) };
  for (const s of m.stars) {
    (s.x = X(s.x)), (s.y = Y(s.y));
    if (!starFits(s.x, s.y, 2)) throw new Error(`${m.id}: ${s.n} at ${s.x}, ${s.y} does not fit the board`);
  }
  // `sky`: the board stretches the map's sky picture the same way (board.js), so its clouds stay under the clusters.
  return { ...m, hole: disc(m.hole), core: disc(m.core), clusters: m.clusters.map((c) => ({ ...c, x: X(c.x), y: Y(c.y), rx: Math.round(c.rx * k), ry: Math.round(c.ry * k) })), sky: { k, dy } };
}

/**
 * E-159 (Klaus): the second three maps look irregular, not symmetric: each star placed anew by a search that kept the
 * map's rules: the same stars, names, lanes and their lengths, homes and sights; only the positions changed, by up to
 * 80 px. Every lane is still drawn at a distance that fits its length (1: under 125 px, 2: 125 to 185, 3: longer), no
 * lanes cross, no star sits within 40 px of another star's lane, no two stars are nearer than on the map before, and
 * every star fits the board in every layout. A cluster's cloud moves with its stars (by their mean shift).
 */
function moved(m: ReturnType<typeof build>, at: [number, number][]) {
  if (at.length !== m.stars.length) throw new Error(`${m.id}: ${at.length} positions for ${m.stars.length} stars`);
  const before = m.stars.map((s) => [s.x, s.y]);
  let near = Infinity;
  for (let i = 0; i < before.length; i++) for (let j = i + 1; j < before.length; j++) near = Math.min(near, Math.hypot(before[i][0] - before[j][0], before[i][1] - before[j][1]));
  m.stars.forEach((s, i) => ((s.x = at[i][0]), (s.y = at[i][1])));
  const P = m.stars;
  const segDist = (p: Star, a: Star, b: Star) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
  };
  const side = (p: Star, q: Star, r: Star) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  for (const s of P) if (!starFits(s.x, s.y, 2)) throw new Error(`${m.id}: ${s.n} at ${s.x}, ${s.y} does not fit the board`);
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++)
      if (Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) < Math.floor(near)) throw new Error(`${m.id}: ${P[i].n} and ${P[j].n} are nearer than before`);
  for (const [a, b, len] of m.lanes) {
    const d = Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y);
    if (len !== (d < 125 ? 1 : d < 185 ? 2 : 3)) throw new Error(`${m.id}: the lane ${P[a].n}–${P[b].n} (${Math.round(d)} px) no longer looks length ${len}`);
    P.forEach((s, k) => {
      if (k !== a && k !== b && segDist(s, P[a], P[b]) < 40) throw new Error(`${m.id}: ${s.n} is on the lane ${P[a].n}–${P[b].n}`);
    });
    for (const [c, e] of m.lanes)
      if (c !== a && c !== b && e !== a && e !== b && side(P[a], P[b], P[c]) * side(P[a], P[b], P[e]) < 0 && side(P[c], P[e], P[a]) * side(P[c], P[e], P[b]) < 0)
        throw new Error(`${m.id}: the lanes ${P[a].n}–${P[b].n} and ${P[c].n}–${P[e].n} cross`);
  }
  const clusters = m.clusters.map((c, k) => {
    const mine = P.map((s, i) => [s, i] as const).filter(([s]) => s.k === k);
    const dx = mine.reduce((t, [s, i]) => t + s.x - before[i][0], 0) / mine.length;
    const dy = mine.reduce((t, [s, i]) => t + s.y - before[i][1], 0) / mine.length;
    return { ...c, x: Math.round(c.x + dx), y: Math.round(c.y + dy) };
  });
  return { ...m, clusters };
}

function pocket() {
  const tints = ["pink", "mint", "cyan"];
  const cols: Kind[] = ["red", "green", "blue"];
  const cl = [90, 210, 330].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    return { tint: TINT[tints[i]], colour: cols[i], x: 960 + Math.cos(a) * 250, y: 540 + Math.sin(a) * 175, r: 175, sx: 1.25, n: 7 };
  });
  return stretch(build({ id: "pocket", name: "Pocket Cluster", seed: 8, clusters: cl, maxLane: 240, players: "2–4", best: [2, 3], character: "Three tight clusters nudging each other: little room, quick clashes, every lane counts.", extra: [{ x: 960, y: 540, cluster: 0, colour: "yellow" }] }), 1.37, -48);
}
function ring() {
  const tints = ["cyan", "pink", "mint", "tangerine", "lemon", "lavender"];
  const cols: Kind[] = ["blue", "red", "green", "yellow", "yellow", "blue"];
  const cl = [0, 60, 120, 180, 240, 300].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    return { tint: TINT[tints[i]], colour: cols[i], x: 960 + Math.cos(a) * 400, y: 540 + Math.sin(a) * 255, r: 105, n: 5 };
  });
  return stretch(build({
    id: "ring", name: "Donut Ring", seed: 11, clusters: cl, hole: { x: 960, y: 540, r: 120 }, maxLane: 260, players: "3–6", best: [4, 6],
    character: "Six clusters on a ring around the Big Donut; no lane crosses the middle, so the two ways round compete.",
    extra: [{ x: 960, y: 830, cluster: 1, colour: "green" }, { x: 960, y: 250, cluster: 4, colour: "blue" }],
  }), 1.19);
}
function spiral() {
  const P: [number, number, string, Kind][] = [[960, 540, "lemon", "yellow"], [1165, 600, "pink", "red"], [1095, 805, "tangerine", "yellow"], [770, 815, "mint", "green"], [560, 650, "lemon", "green"], [755, 480, "mint", "green"], [825, 275, "cyan", "blue"], [1150, 265, "lavender", "blue"], [1360, 430, "cyan", "blue"]];
  const cl = P.map(([x, y, tint, colour], i) => ({ tint: TINT[tint], colour, x, y, r: i ? 100 : 80, n: i ? 5 : 4 }));
  return stretch(build({ id: "spiral", name: "Pinwheel Spiral", seed: 23, clusters: cl, maxLane: 250, players: "5–8", best: [7, 8], core: { x: 960, y: 540, r: 60 }, character: "Two long arms round a bright core: the core is the crossroads, the arm tips are far-away resorts." }), 1.18);
}

// ---------- The second three maps (E-153): placed by hand, using the room the plates' smaller margins freed ----------

/** A star at `deg` degrees (0 = east, 90 = north) `d` px from (cx, cy). */
const at = (cx: number, cy: number, d: number, deg: number): [number, number] => [Math.round(cx + Math.cos((deg * Math.PI) / 180) * d), Math.round(cy - Math.sin((deg * Math.PI) / 180) * d)];

/** E-159: where the twin map's stars are, in the order build() makes them. */
const TWIN_AT: [number, number][] = [[694,563],[812,565],[724,480],[623,464],[571,569],[636,669],[736,643],[1167,566],[1271,502],[1152,469],[1059,508],[1090,609],[1158,686],[1242,617],[899,367],[929,509],[909,620],[931,766],[900,192],[929,911],[401,493],[1512,582],[698,213],[1137,224],[751,820],[1157,914]];
/** E-159: where the heart map's stars are, in the order build() makes them. */
const HEART_AT: [number, number][] = [[729,426],[833,437],[932,483],[1047,463],[1170,473],[649,508],[772,517],[874,553],[984,561],[1099,574],[1199,569],[692,603],[796,618],[915,639],[1035,669],[1156,684],[1523,590],[1464,412],[1366,297],[1233,171],[905,182],[608,207],[472,266],[408,376],[455,498],[463,724],[594,809],[743,914],[998,837],[1250,846],[1377,855],[1506,770]];
/** E-159: where the wheel map's stars are, in the order build() makes them. */
const WHEEL_AT: [number, number][] = [[983,574],[1087,591],[1024,486],[929,454],[864,557],[884,643],[1003,676],[1192,518],[1152,423],[1058,393],[969,375],[839,437],[725,445],[684,566],[747,699],[830,726],[922,740],[1121,691],[1218,685],[1294,583],[1383,602],[1463,508],[1209,340],[1305,269],[1369,185],[940,285],[892,199],[672,352],[585,330],[559,236],[576,516],[491,471],[402,496],[628,708],[530,778],[482,891],[910,828],[993,918],[1257,771],[1350,800],[1454,838],[1445,360],[1130,161],[704,219],[394,324],[463,667],[738,899],[1249,910],[1518,656]];

function twin() {
  // Two dense moons, each a hexagon round a middle star, under its own small galaxy; three bridges (top, middle,
  // bottom) across the strait between them; thin edges where the homes sit.
  const W = 0, E = 1, N = 2, S = 3;
  const moon = (cx: number, k: number): Fixed[] => [[cx, 540, k], ...[30, 90, 150, 210, 270, 330].map((a) => [...at(cx, 540, 108, a), k] as Fixed)];
  const fx: Fixed[] = [
    ...moon(700, W), // 0–6
    ...moon(1220, E), // 7–13
    [960, 345, N], [960, 499, N], [960, 581, S], [960, 735, S], // 14–17 the bridges: top, middle (two stars), bottom
    [960, 178, N], [960, 902, S], // 18 north, 19 south
    [400, 540, W], [1520, 540, E], // 20 west, 21 east
    [720, 205, N], [1200, 205, N], [720, 875, S], [1200, 875, S], // 22 NW, 23 NE, 24 SW, 25 SE
  ];
  return moved(build({
    sights: [0, 1, 2, 3],
    id: "twin", name: "Twin Moons", seed: 31, maxLane: 300, players: "2–4", best: [2, 3],
    character: "Two dense moons, each round its own little galaxy, joined by three bridges: the homes wait on the thin edges.",
    clusters: [
      { tint: TINT.cyan, colour: "blue", x: 610, y: 540, r: 175, sx: 1.25, n: 0 },
      { tint: TINT.pink, colour: "red", x: 1310, y: 540, r: 175, sx: 1.25, n: 0 },
      { tint: TINT.lemon, colour: "yellow", x: 960, y: 290, r: 130, sx: 1.6, n: 0 },
      { tint: TINT.mint, colour: "green", x: 960, y: 790, r: 130, sx: 1.6, n: 0 },
    ],
    fixed: { at: fx, jitter: 4 },
    homes: { north: 18, south: 19, west: 20, east: 21, northwest: 22, northeast: 23, southwest: 24, southeast: 25 },
    names: MORE,
  }), TWIN_AT);
}

function heart() {
  // Thin outside, dense inside: a heart of short lanes under a large galaxy, the homes on a sparse rim of long lanes.
  const fx: Fixed[] = [];
  for (const [y, xs] of [[455, [760, 860, 960, 1060, 1160]], [540, [710, 810, 910, 1010, 1110, 1210]], [625, [760, 860, 960, 1060, 1160]]] as [number, number[]][])
    for (const x of xs) fx.push([x, y, x < 960 || (x === 960 && y < 540) ? 0 : 1]); // 0–15
  // 16–31: the rim, a rounded rectangle of 16 stars counter-clockwise from the east.
  const side = (deg: number) => (deg > 135 && deg < 225 ? 4 : deg >= 45 && deg <= 135 ? 2 : deg >= 225 && deg <= 315 ? 3 : 5);
  for (let i = 0; i < 16; i++) {
    const deg = i * 22.5, c = Math.cos((deg * Math.PI) / 180), sn = Math.sin((deg * Math.PI) / 180);
    fx.push([Math.round(960 + 565 * Math.sign(c) * Math.abs(c) ** 0.7), Math.round(540 - 362 * Math.sign(sn) * Math.abs(sn) ** 0.7), side(deg)]);
  }
  const R = (deg: number) => 16 + deg / 22.5;
  return moved(build({
    sights: [0, 1, 2, 3],
    id: "heart", name: "Nebula Heart", seed: 37, maxLane: 330, players: "3–6", best: [4, 6],
    character: "A dense heart of short lanes under a big galaxy, the homes on a thin rim: long rim trips pay well.",
    clusters: [
      { tint: TINT.lavender, colour: "blue", x: 830, y: 540, r: 110, sx: 1.25, n: 0 },
      { tint: TINT.pink, colour: "red", x: 1090, y: 540, r: 110, sx: 1.25, n: 0 },
      { tint: TINT.cyan, colour: "blue", x: 960, y: 215, r: 60, sx: 3.9, n: 0 },
      { tint: TINT.mint, colour: "green", x: 960, y: 865, r: 60, sx: 3.9, n: 0 },
      { tint: TINT.lemon, colour: "yellow", x: 450, y: 540, r: 170, sx: 0.6, n: 0 },
      { tint: TINT.tangerine, colour: "red", x: 1470, y: 540, r: 170, sx: 0.6, n: 0 },
    ],
    fixed: { at: fx, jitter: 8 },
    homes: { east: R(0), northeast: R(67.5), north: R(90), northwest: R(112.5), west: R(180), southwest: R(247.5), south: R(270), southeast: R(292.5) },
    names: MORE,
  }), HEART_AT);
}

function wheel() {
  // A dense hub under a big galaxy, a ring round it, and eight spokes out to the seats' homes, joined near the edge by
  // outer stars: rings and spokes cross, so there are many ways round. The board is wide, so the north and south
  // homes are nearer the hub than the others: their spokes are one long lane, the others' chains of short ones, so
  // every home is about as far from the hub in lane lengths (E-153).
  const HOME: [string, number, number][] = [["east", 1528, 540], ["northeast", 1420, 180], ["north", 960, 175], ["northwest", 500, 180], ["west", 392, 540], ["southwest", 500, 900], ["south", 960, 905], ["southeast", 1420, 900]];
  const angle = (x: number, y: number) => ((Math.atan2(540 - y, x - 960) * 180) / Math.PI + 360) % 360;
  const spokes = HOME.map(([, x, y]) => angle(x, y));
  const sector = (deg: number) => 1 + spokes.map((a, i) => [Math.min(Math.abs(a - deg), 360 - Math.abs(a - deg)), i]).sort((p, q) => p[0] - q[0])[0][1];
  const RX = 300, RY = 178;
  const ring = (deg: number): [number, number] => [Math.round(960 + RX * Math.cos((deg * Math.PI) / 180)), Math.round(540 - RY * Math.sin((deg * Math.PI) / 180))];
  const fx: Fixed[] = [[960, 540, 0], ...[0, 60, 120, 180, 240, 300].map((a) => [...at(960, 540, 120, a), 0] as Fixed)]; // 0–6 the hub
  for (const a of [...spokes, 64, 116, 244, 296].sort((p, q) => p - q)) fx.push([...ring(a), sector(a)]); // the ring
  const homes: Record<string, number> = {};
  HOME.forEach(([seat, x, y], i) => {
    const [rx, ry] = ring(spokes[i]);
    const parts = Math.ceil(Math.hypot(x - rx, y - ry) / 116);
    // The spoke, bent a little like a pinwheel's arm (its stars off the straight line, clockwise).
    const len = Math.hypot(x - rx, y - ry), nx = -(y - ry) / len, ny = (x - rx) / len;
    for (let k = 1; k < parts; k++) {
      const bend = 22 * Math.sin((Math.PI * k) / parts);
      fx.push([Math.round(rx + ((x - rx) * k) / parts + nx * bend), Math.round(ry + ((y - ry) * k) / parts + ny * bend), i + 1]);
    }
    homes[seat] = fx.length;
    fx.push([x, y, i + 1]);
  });
  // The outer stars between the homes.
  for (const [x, y] of [[1500, 362], [1190, 172], [730, 172], [420, 362], [420, 718], [730, 908], [1190, 908], [1500, 718]] as [number, number][]) fx.push([x, y, sector(angle(x, y))]);
  const tints = [TINT.lemon, TINT.cyan, TINT.pink, TINT.mint, TINT.tangerine, TINT.lavender, TINT.cyan, TINT.pink, TINT.mint];
  const cols: Kind[] = ["yellow", "blue", "red", "green", "yellow", "blue", "red", "green", "yellow"];
  const clusters: ClusterSpec[] = [{ tint: tints[0], colour: cols[0], x: 960, y: 540, r: 110, n: 0 }];
  HOME.forEach((_, i) => {
    const mine = fx.filter((f) => f[2] === i + 1);
    const cx = mine.reduce((t, f) => t + f[0], 0) / mine.length, cy = mine.reduce((t, f) => t + f[1], 0) / mine.length;
    clusters.push({ tint: tints[i + 1], colour: cols[i + 1], x: Math.round(cx), y: Math.round(cy), r: 115, n: 0 });
  });
  return moved(build({
    sights: [0, 2, 4, 6, 8],
    id: "wheel", name: "Star Wheel", seed: 41, maxLane: 300, players: "5–8", best: [7, 8],
    character: "A busy hub under a big galaxy, a ring round it and eight spokes out to the homes: rings and spokes cross, so there are many ways round.",
    clusters,
    fixed: { at: fx, jitter: 3 },
    homes,
    names: MORE,
  }), WHEEL_AT);
}

/**
 * E-180 (Klaus): a map made for three players: a centre with three arms, one per player. Built 3-fold symmetric (each
 * arm the same stars, kinds, lanes and lengths turned by 120°: the hub's three Sun stars round the galaxy, a ladder of
 * four stars out to the home at the arm's tip, a star beside the tip and an outpost between two arms), then distorted
 * (`moved()`, TREFOIL_AT) so that it does not look symmetric. The arms point west, north and south: the seats three
 * players get in the four-seat layout (south, west, north) have equal homes, the arms' tips; the outposts between
 * the arms are east, northwest and southwest.
 */
const TREFOIL_ARM: [string, number, number, Kind][] = [
  ["hub", 100, 0, "yellow"], ["b", 195, -22, "red"], ["c", 195, 22, "green"], ["d", 285, -20, "blue"], ["e", 285, 20, "yellow"],
  ["home", 432, 0, "green"], ["outpost", 350, -60, "red"], ["side", 378, 27, "blue"],
];
/** E-180: where the Trefoil Galaxy's stars are, in the order build() makes them (each arm from the hub out). */
const TREFOIL_AT: [number, number][] = [[876,503],[774,442],[780,573],[661,405],[668,611],[399,472],[659,181],[557,655],[1046,447],[1149,388],[1001,364],[1261,347],[960,278],[1153,172],[1519,567],[962,164],[1013,618],[960,704],[1115,679],[884,756],[1222,731],[986,918],[567,880],[1296,824]];
function trefoil() {
  const AXES = [180, 60, 300]; // west, north, south
  const fx: Fixed[] = [];
  const idx = (arm: number, part: string) => arm * TREFOIL_ARM.length + TREFOIL_ARM.findIndex(([p]) => p === part);
  AXES.forEach((axis, arm) => {
    for (const [part, r, phi, kind] of TREFOIL_ARM) fx.push([...at(960, 540, r, axis + phi), part === "hub" ? 0 : ["b", "c", "d", "e"].includes(part) ? 1 + arm : 4 + arm, kind]);
  });
  // The clusters: the hub, each arm's ladder, and each arm's rim (its tip, the star beside it and its outpost). An
  // arm's middle is set a little towards its first star, so its sight is that star in every arm (the same in all three).
  const tints = [TINT.lemon, TINT.pink, TINT.mint, TINT.cyan, TINT.lavender, TINT.tangerine, TINT.pink];
  const clusters: ClusterSpec[] = [{ tint: tints[0], colour: "yellow", x: 960, y: 540, r: 90, n: 0 }];
  for (const kind of ["ladder", "rim"])
    AXES.forEach((axis, arm) => {
      const [x, y] = kind === "ladder" ? at(960, 540, 215, axis - 14) : at(960, 540, 370, axis - 10);
      clusters.push({ tint: tints[clusters.length], colour: (["red", "green", "blue"] as Kind[])[arm], x, y, r: 105, n: 0 });
    });
  const m = build({
    sights: [1, 2, 3],
    id: "trefoil", name: "Trefoil Galaxy", seed: 53, maxLane: 330, players: "3", best: [3, 3],
    character: "Three arms round a turning galaxy, one for each player, with outposts between them: the same map from every arm.",
    clusters,
    fixed: { at: fx, jitter: 0 },
    // Lanes between the arms only at the hub and through the outposts, so the arms stand apart (the Gabriel graph
    // would also join each outpost to the ladders beside it).
    without: [0, 1, 2].flatMap((arm) => ["b", "c"].flatMap((part) => [0, 1, 2].map((o) => [idx(arm, part), idx(o, "outpost")] as [number, number]))),
    homes: { west: idx(0, "home"), north: idx(1, "home"), south: idx(2, "home"), northwest: idx(0, "outpost"), east: idx(1, "outpost"), southwest: idx(2, "outpost"), northeast: idx(1, "d"), southeast: idx(2, "side") },
    names: MORE,
  });
  return moved(m, TREFOIL_AT);
}

/**
 * E-195 (Klaus): the passengers' home stars. A star is home to at most one passenger's kind, matched to its trait
 * where it fits (Kai Cinder, who loves Ember stars, lives on one; a Sightseer beside a sight; a Thrill-seeker at a
 * hyperlane's end; the shy in quiet corners with few lanes; the hurried on busy crossroads); a star that suits nobody
 * stays without, and a passenger whom no star suits is a wanderer on that map (the Penny-pinchers always: they never
 * pay rent). At most two home stars each, and at most 60 % of a map's stars have one, so the map keeps quiet corners. A hash of
 * the map, star and passenger breaks ties, so it is fixed for each map (no randomness at play).
 */
function homeSpecies(m: { id: string; stars: Star[]; lanes: [number, number, number][]; homes: Record<string, number>; sights: { star: number }[] }): (string | null)[] {
  const deg = m.stars.map((_, i) => m.lanes.filter(([a, b]) => a === i || b === i).length);
  const hyper = m.stars.map((_, i) => m.lanes.some(([a, b, l]) => l === 3 && (a === i || b === i)));
  const near = m.stars.map((_, i) => new Set([m.stars[i].c, ...m.lanes.flatMap(([a, b]) => (a === i ? [m.stars[b].c] : b === i ? [m.stars[a].c] : []))]).size);
  const isHome = new Set(Object.values(m.homes)), isSight = new Set(m.sights.map((x) => x.star));
  const real = new Set([...Object.values(REAL).flat(), ...REAL_MORE]);
  const big = Math.max(...m.stars.map((s) => m.stars.filter((t) => t.k === s.k).length));
  const score = (sp: (typeof SPECIES)[number], i: number) => {
    const st = m.stars[i], tr = sp.trait;
    switch (tr.t) {
      case "loves": return st.c === tr.kind ? 5 : 0;
      case "avoids": return st.c !== tr.kind && deg[i] <= 3 && !m.lanes.some(([a, b]) => (a === i && m.stars[b].c === tr.kind) || (b === i && m.stars[a].c === tr.kind)) ? 3 : 0;
      case "sight": return isSight.has(i) ? 5 : 0;
      case "homebody": return isHome.has(i) ? 4 : 0;
      case "thrill": return hyper[i] ? 4 : 0;
      case "hurry": return deg[i] >= 5 ? 3 : 0;
      case "group": case "chatter": return m.stars.filter((t) => t.k === st.k).length === big && deg[i] >= 4 ? 3 : 0;
      case "collector": return near[i] >= 4 ? 4 : 0;
      case "shy": return deg[i] <= 2 && !isHome.has(i) ? 3 : 0;
      case "tipper": return real.has(st.n) && deg[i] >= 4 ? 3 : 0;
      case "easy": return st.c === "green" && deg[i] <= 3 ? 3 : 0;
    }
    return 0;
  };
  const hash = (text: string) => { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32; };
  const pairs: { i: number; sp: number; v: number }[] = [];
  m.stars.forEach((_, i) => SPECIES.forEach((sp, k) => { const v = score(sp, i); if (v > 0) pairs.push({ i, sp: k, v: v + hash(`${m.id}:${i}:${sp.id}`) }); }));
  // Everyone's first home before anyone's second.
  const out: (string | null)[] = m.stars.map(() => null);
  const count = new Array(SPECIES.length).fill(0);
  const most = Math.ceil(m.stars.length * 0.6);
  let n = 0;
  for (const round of [1, 2])
    for (const p of [...pairs].sort((a, b) => b.v - a.v))
      if (n < most && !out[p.i] && count[p.sp] < round) ((out[p.i] = SPECIES[p.sp].id), count[p.sp]++, n++);
  return out;
}

/** E-201: the maps whose clusters are joined into one area each and grown to fit (a trial on the Trefoil Galaxy). */
const FITTED = new Set(["trefoil"]);
/** E-195: each cluster's outline (scripts/nebula-shapes.ts) and each star's home species, added to every map. */
function finish<M extends ReturnType<typeof build>>(m: M) {
  const h = homeSpecies(m);
  const shapes = FITTED.has(m.id) ? fittedShapes(m.stars) : m.clusters.map((_, k) => clusterShape(m.stars, k));
  return { ...m, stars: m.stars.map((s, i) => (h[i] ? { ...s, h: h[i] } : s)), clusters: m.clusters.map((c, k) => ({ ...c, shape: shapes[k] })) };
}
const MAPS = [pocket(), ring(), spiral(), twin(), heart(), wheel(), trefoil()].map(finish);
const STAR_FILL: Record<Kind, string> = { blue: "#5BC0FF", yellow: "#FFD93D", red: "#FF6B6B", green: "#6BE38A" };

/** The part of the board a map's picture shows: the wider room the plates' smaller margins freed (E-153; all of them, E-155). */
const VIEW: [number, number, number, number] = [360, 140, 1200, 790];
/** A small picture of a map for the setting's picture choice: no text, no images, no outside references. */
function picture(m: (typeof MAPS)[number]) {
  const [x0, y0, w, h] = VIEW;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="320" height="211">${drawing(m)}</svg>\n`;
}
/**
 * The picture of *Suited to the players* (Klaus, E-127: not an empty box): the maps as cards, the three sizes from the
 * left, the first three maps in front and the second three behind them (E-153: it draws one of each size's two), the
 * Trefoil Galaxy among them (E-180).
 */
function autoPicture() {
  const x0 = 430, y0 = 190, w = 1060, h = 700;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="320" height="211">`;
  const cards: [string, number, number, number][] = [["twin", -8, -292, -92], ["trefoil", -3, -97, -112], ["heart", 3, 97, -112], ["wheel", 8, 292, -92], ["pocket", -9, -270, 80], ["spiral", 9, 270, 80], ["ring", 0, 0, 60]];
  s += `<defs>${cards.map(([id]) => { const [vx, vy, vw, vh] = VIEW; return `<clipPath id="card-${id}"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="40"/></clipPath>`; }).join("")}</defs>`;
  for (const [id, angle, dx, dy] of cards) {
    const m = MAPS.find((x) => x.id === id)!;
    const [vx, vy, vw, vh] = VIEW;
    const k = (0.44 * 1060) / vw;
    s += `<g transform="translate(${960 + dx} ${540 + dy}) rotate(${angle}) scale(${k.toFixed(3)}) translate(-960 -540)"><rect x="${vx - 16}" y="${vy - 16}" width="${vw + 32}" height="${vh + 32}" rx="54" fill="#FFF6E0" stroke="#1F1A3D" stroke-width="8"/><g clip-path="url(#card-${id})">${drawing(m)}</g></g>`;
  }
  return s + "</svg>\n";
}
function drawing(m: (typeof MAPS)[number]) {
  const [x0, y0, w, h] = VIEW;
  let s = "";
  s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="40" fill="#2f3a8f"/>`;
  for (const c of m.clusters) s += `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${c.tint}" opacity="0.22"/>`;
  if (m.hole) s += `<circle cx="${m.hole.x}" cy="${m.hole.y}" r="${m.hole.r}" fill="#1a1240" stroke="#FF7AC6" stroke-width="22"/>`;
  if (m.core) s += `<circle cx="${m.core.x}" cy="${m.core.y}" r="${m.core.r}" fill="#FFE45C" opacity="0.35"/>`;
  for (const [a, b] of m.lanes) s += `<line x1="${m.stars[a].x}" y1="${m.stars[a].y}" x2="${m.stars[b].x}" y2="${m.stars[b].y}" stroke="#E8E4FF" stroke-width="6" stroke-opacity="0.75"/>`;
  for (const st of m.stars) s += `<circle cx="${st.x}" cy="${st.y}" r="17" fill="${STAR_FILL[st.c]}" stroke="#1F1A3D" stroke-width="5"/>`;
  return s;
}

const header = `// Generated by scripts/nebula-maps.ts: do not edit by hand (E-122). The seven maps of Nebula Express: stars { x, y on
// the 1920 × 1080 board, c kind, n name, k cluster }, lanes [a, b, length], homes by seat name, sights, clusters; the
// first three also sky { k, dy }: how far they were stretched (E-155), for the board to stretch their sky picture alike.
// E-195: a star's h is the passenger at home there (SPECIES id, at most one per star); a cluster's shape its outline
// for the board's highlight: out and inner are loops of points (x0, y0, x1, y1…), drawn as smooth curves; fade in px.
`;
const js = `${header}export const MAPS = ${JSON.stringify(Object.fromEntries(MAPS.map((m) => [m.id, m])))};\nexport const MAP_IDS = ${JSON.stringify(MAPS.map((m) => m.id))};\n`;
const files: Record<string, string> = { [join(OUT, "maps.js")]: js };
for (const m of MAPS) files[join(OUT, "maps", `${m.id}.svg`)] = picture(m);
files[join(OUT, "maps", "auto.svg")] = autoPicture();

if (process.argv.includes("--check")) {
  let bad = 0;
  for (const [p, text] of Object.entries(files)) {
    let cur = "";
    try {
      cur = readFileSync(p, "utf8");
    } catch {}
    if (cur !== text) (bad++, console.error(`out of date: ${p}`));
  }
  process.exit(bad ? 1 : 0);
}
mkdirSync(join(OUT, "maps"), { recursive: true });
for (const [p, text] of Object.entries(files)) writeFileSync(p, text);
for (const m of MAPS) {
  const by = [1, 2, 3].map((k) => m.lanes.filter((l) => l[2] === k).length);
  console.log(`${m.name}: ${m.stars.length} stars, ${m.clusters.length} clusters (${m.clusters.map((c) => c.name).join(", ")}), ${m.lanes.length} lanes (${by.join("/")}), kinds ${KINDS.map((k) => m.stars.filter((s) => s.c === k).length).join("/")}`);
  console.log(`  ${m.stars.map((s) => s.n + ((s as { h?: string }).h ? ` (${(s as { h?: string }).h})` : "")).join(", ")}`);
}
