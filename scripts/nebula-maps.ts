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

function build(spec: { id: string; name: string; seed: number; clusters: ClusterSpec[]; extra?: { x: number; y: number; cluster: number; colour: Kind }[]; hole?: { x: number; y: number; r: number } | null; core?: { x: number; y: number; r: number } | null; maxLane: number; players: string; best: [number, number]; character: string }) {
  const r = rng(spec.seed);
  const stars: Star[] = [];
  const hole = spec.hole ?? null;
  const near = (x: number, y: number, d: number) => stars.some((s) => Math.hypot(s.x - x, s.y - y) < d);
  const inArea = (x: number, y: number) => x > 450 && x < 1470 && y > 215 && y < 865;
  for (const e of spec.extra ?? []) stars.push({ x: e.x, y: e.y, c: e.colour, n: "", k: e.cluster });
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
  const pick = (kind: Kind, real: boolean) => {
    const pools = real ? [REAL[kind], FANTASY[kind]] : [FANTASY[kind], REAL[kind]];
    for (const pool of pools) {
      const ok = free(pool);
      if (ok.length) return ok[Math.floor(r() * ok.length)];
    }
    for (const k of KINDS) {
      const ok = free(FANTASY[k]);
      if (ok.length) return ok[Math.floor(r() * ok.length)];
    }
    throw new Error(`no name left for ${kind}`);
  };
  const clusterNames: string[] = [];
  spec.clusters.forEach((c, ci) => {
    const first = stars.find((s) => s.k === ci)!;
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
  const homes: Record<string, number> = {};
  const taken = new Set<number>();
  for (const [seat, [dx, dy]] of Object.entries(SEATS)) {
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
    if (sights.length >= Math.min(5, Math.ceil(spec.clusters.length * 0.7))) return;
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

function pocket() {
  const tints = ["pink", "mint", "cyan"];
  const cols: Kind[] = ["red", "green", "blue"];
  const cl = [90, 210, 330].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    return { tint: TINT[tints[i]], colour: cols[i], x: 960 + Math.cos(a) * 250, y: 540 + Math.sin(a) * 175, r: 175, sx: 1.25, n: 7 };
  });
  return build({ id: "pocket", name: "Pocket Cluster", seed: 8, clusters: cl, maxLane: 240, players: "2–4", best: [2, 3], character: "Three tight clusters nudging each other: little room, quick clashes, every lane counts.", extra: [{ x: 960, y: 540, cluster: 0, colour: "yellow" }] });
}
function ring() {
  const tints = ["cyan", "pink", "mint", "tangerine", "lemon", "lavender"];
  const cols: Kind[] = ["blue", "red", "green", "yellow", "yellow", "blue"];
  const cl = [0, 60, 120, 180, 240, 300].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    return { tint: TINT[tints[i]], colour: cols[i], x: 960 + Math.cos(a) * 400, y: 540 + Math.sin(a) * 255, r: 105, n: 5 };
  });
  return build({
    id: "ring", name: "Donut Ring", seed: 11, clusters: cl, hole: { x: 960, y: 540, r: 120 }, maxLane: 260, players: "3–6", best: [4, 6],
    character: "Six clusters on a ring around the Big Donut; no lane crosses the middle, so the two ways round compete.",
    extra: [{ x: 960, y: 830, cluster: 1, colour: "green" }, { x: 960, y: 250, cluster: 4, colour: "blue" }],
  });
}
function spiral() {
  const P: [number, number, string, Kind][] = [[960, 540, "lemon", "yellow"], [1165, 600, "pink", "red"], [1095, 805, "tangerine", "yellow"], [770, 815, "mint", "green"], [560, 650, "lemon", "green"], [755, 480, "mint", "green"], [825, 275, "cyan", "blue"], [1150, 265, "lavender", "blue"], [1360, 430, "cyan", "blue"]];
  const cl = P.map(([x, y, tint, colour], i) => ({ tint: TINT[tint], colour, x, y, r: i ? 100 : 80, n: i ? 5 : 4 }));
  return build({ id: "spiral", name: "Pinwheel Spiral", seed: 23, clusters: cl, maxLane: 250, players: "5–8", best: [7, 8], core: { x: 960, y: 540, r: 60 }, character: "Two long arms round a bright core: the core is the crossroads, the arm tips are far-away resorts." });
}

const MAPS = [pocket(), ring(), spiral()];
const STAR_FILL: Record<Kind, string> = { blue: "#5BC0FF", yellow: "#FFD93D", red: "#FF6B6B", green: "#6BE38A" };

/** A small picture of a map for the setting's picture choice: no text, no images, no outside references. */
function picture(m: (typeof MAPS)[number]) {
  const x0 = 430, y0 = 190, w = 1060, h = 700;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="320" height="211">${drawing(m)}</svg>\n`;
}
/** The picture of *Suited to the players* (Klaus, E-127: not an empty box): the three maps as a fan of cards. */
function autoPicture() {
  const x0 = 430, y0 = 190, w = 1060, h = 700;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="320" height="211">`;
  s += `<defs><clipPath id="card"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="40"/></clipPath></defs>`;
  const cards: [string, number, number, number][] = [["pocket", -9, -255, 30], ["spiral", 9, 255, 30], ["ring", 0, 0, -10]];
  for (const [id, angle, dx, dy] of cards) {
    const m = MAPS.find((x) => x.id === id)!;
    s += `<g transform="translate(${960 + dx} ${540 + dy}) rotate(${angle}) scale(.5) translate(-960 -540)"><rect x="${x0 - 16}" y="${y0 - 16}" width="${w + 32}" height="${h + 32}" rx="54" fill="#FFF6E0" stroke="#1F1A3D" stroke-width="8"/><g clip-path="url(#card)">${drawing(m)}</g></g>`;
  }
  return s + "</svg>\n";
}
function drawing(m: (typeof MAPS)[number]) {
  const x0 = 430, y0 = 190, w = 1060, h = 700;
  let s = "";
  s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="40" fill="#2f3a8f"/>`;
  for (const c of m.clusters) s += `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${c.tint}" opacity="0.22"/>`;
  if (m.hole) s += `<circle cx="${m.hole.x}" cy="${m.hole.y}" r="${m.hole.r}" fill="#1a1240" stroke="#FF7AC6" stroke-width="22"/>`;
  if (m.core) s += `<circle cx="${m.core.x}" cy="${m.core.y}" r="${m.core.r}" fill="#FFE45C" opacity="0.35"/>`;
  for (const [a, b] of m.lanes) s += `<line x1="${m.stars[a].x}" y1="${m.stars[a].y}" x2="${m.stars[b].x}" y2="${m.stars[b].y}" stroke="#E8E4FF" stroke-width="6" stroke-opacity="0.75"/>`;
  for (const st of m.stars) s += `<circle cx="${st.x}" cy="${st.y}" r="17" fill="${STAR_FILL[st.c]}" stroke="#1F1A3D" stroke-width="5"/>`;
  return s;
}

const header = `// Generated by scripts/nebula-maps.ts: do not edit by hand (E-122). The three maps of Nebula Express: stars { x, y on
// the 1920 × 1080 board, c kind, n name, k cluster }, lanes [a, b, length], homes by seat name, sights, clusters.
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
  console.log(`  ${m.stars.map((s) => s.n).join(", ")}`);
}
