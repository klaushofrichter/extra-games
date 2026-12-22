// Nebula Express (E-121, E-122): the game's fixed parts and the star map's graph, as pure functions. No state lives
// here; engine/game.ts holds the rules on a plain-JSON state.
import { MAPS, type MapData, type StarKind } from "../assets/maps.js";

export type { MapData, StarKind };

/** The game's numbers (starting values from the design, tuned by simulation: E-122 records what moved). */
export const RULES = {
  startCredits: 8,
  income: 1,
  recruitBonus: 1,
  recruitTake: 2,
  handLimit: 5,
  officeLimit: 7,
  startHand: 3,
  cabins: 2,
  build: 2,
  droneBuild: 3,
  apology: 1,
  port: 4,
  /** ¢ that make one Smile at the end. */
  convert: 3,
  /** Smiles lost for every passenger still in hand at the end. */
  penalty: 1,
  /** Smiles for every cluster served at the end (Grand network). */
  grand: 1,
  /** Fare by distance d (index), 8 and more the last. */
  fare: [0, 1, 2, 3, 5, 6, 8, 10, 12],
  /** How trips are dealt: distance ranges and their shares. */
  trips: [
    { from: 2, to: 3, share: 0.3 },
    { from: 4, to: 5, share: 0.4 },
    { from: 6, to: 8, share: 0.3 },
  ],
  /** Trips dealt per passenger (E-129: 45 passengers, 2 trips each, 90 cards; was 16 × 4). */
  copies: 2,
  subsidy: 2,
  lucky: 2,
  // Klaus, E-147: two longer games, Extra long and Eternity.
  rounds: { short: 10, standard: 14, long: 18, extralong: 24, eternity: 32 } as Record<string, number>,
};
export const fareFor = (d: number) => RULES.fare[Math.min(d, RULES.fare.length - 1)];

export type Trait =
  | { t: "easy"; bonus: number }
  | { t: "group" }
  | { t: "hurry"; max: number; bonus: number }
  | { t: "loves"; kind: StarKind; each: number }
  | { t: "avoids"; kind: StarKind; bonus: number }
  | { t: "sight"; bonus: number }
  | { t: "shy"; bonus: number }
  | { t: "thrill"; bonus: number }
  | { t: "penny"; bonus: number }
  | { t: "tipper"; tip: number }
  /** E-129: the trip ends at a star of your network (your home, or an end of one of your own lanes) */
  | { t: "homebody"; bonus: number }
  /** E-129: for each other passenger delivered in the same Fly */
  | { t: "chatter"; each: number }
  /** E-129: the route passes at least three kinds of star */
  | { t: "collector"; bonus: number };

/** The 45 passengers (design section 7; E-129 added 29, some of a family, some new), each with one trait. */
export const SPECIES: { id: string; name: string; trait: Trait }[] = [
  { id: "blorbs", name: "The Blorbs", trait: { t: "group" } },
  { id: "zippa", name: "Zippa", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "glimmerine", name: "Glimmerine", trait: { t: "loves", kind: "blue", each: 1 } },
  { id: "rumblebelly", name: "Sir Rumblebelly", trait: { t: "tipper", tip: 3 } },
  { id: "wobble", name: "Captain Wobble", trait: { t: "avoids", kind: "red", bonus: 2 } },
  { id: "nana", name: "Nana Nebula", trait: { t: "sight", bonus: 3 } },
  { id: "moxxi", name: "Moxxi", trait: { t: "shy", bonus: 3 } },
  { id: "fizzwick", name: "Fizzwick", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "grubbins", name: "Grubbins", trait: { t: "loves", kind: "green", each: 1 } },
  { id: "kai", name: "Kai Cinder", trait: { t: "loves", kind: "red", each: 1 } },
  { id: "quasar", name: "Dr. Quasar", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "lulu", name: "Lulu Lumen", trait: { t: "thrill", bonus: 3 } },
  { id: "bonk", name: "Bonk", trait: { t: "penny", bonus: 2 } },
  { id: "zyx", name: "Queen Zyx", trait: { t: "tipper", tip: 4 } },
  { id: "honkettes", name: "The Honkettes", trait: { t: "group" } },
  { id: "squidge", name: "Squidge", trait: { t: "easy", bonus: 1 } },
  // E-129: 29 more, so that no passenger is ever twice in play at once (8 × 5 in hand, 4 at the Spaceport, 1 drawn).
  { id: "glorps", name: "The Glorps", trait: { t: "group" } },
  { id: "zappo", name: "Zappo", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "frostine", name: "Frostine", trait: { t: "collector", bonus: 3 } },
  { id: "dimple", name: "Duchess Dimple", trait: { t: "tipper", tip: 3 } },
  { id: "blip", name: "Bosun Blip", trait: { t: "avoids", kind: "blue", bonus: 2 } },
  { id: "cumulo", name: "Grandpa Cumulo", trait: { t: "sight", bonus: 3 } },
  { id: "pixxi", name: "Pixxi", trait: { t: "shy", bonus: 3 } },
  { id: "fizzlette", name: "Fizzlette", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "nibbleton", name: "Nibbleton", trait: { t: "loves", kind: "green", each: 1 } },
  { id: "sizzle", name: "Sizzle", trait: { t: "loves", kind: "red", each: 1 } },
  { id: "dot", name: "Dot Quasar", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "glowbert", name: "Glowbert", trait: { t: "thrill", bonus: 3 } },
  { id: "gravella", name: "Gravella", trait: { t: "penny", bonus: 2 } },
  { id: "zeeva", name: "Princess Zeeva", trait: { t: "tipper", tip: 4 } },
  { id: "honkadoodles", name: "The Honkadoodles", trait: { t: "chatter", each: 1 } },
  { id: "snoozle", name: "Snoozle", trait: { t: "homebody", bonus: 3 } },
  { id: "podlings", name: "The Podlings", trait: { t: "chatter", each: 1 } },
  { id: "bluma", name: "Big Bluma", trait: { t: "loves", kind: "blue", each: 1 } },
  { id: "shellby", name: "Turbo Shellby", trait: { t: "thrill", bonus: 3 } },
  { id: "prickla", name: "Prickla", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "trundle", name: "Trundle", trait: { t: "easy", bonus: 1 } },
  { id: "volta", name: "Volta", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "yorvi", name: "Yorvi", trait: { t: "avoids", kind: "yellow", bonus: 2 } },
  { id: "shroomella", name: "Shroomella", trait: { t: "shy", bonus: 3 } },
  { id: "puffington", name: "Baron Puffington", trait: { t: "tipper", tip: 3 } },
  { id: "scrimpy", name: "Scrimpy", trait: { t: "penny", bonus: 2 } },
  { id: "peeka", name: "Peeka", trait: { t: "sight", bonus: 3 } },
  { id: "fluffpuffs", name: "The Fluffpuffs", trait: { t: "group" } },
  { id: "whizz", name: "Whizz", trait: { t: "hurry", max: 3, bonus: 3 } },
];
export const KIND_NAME: Record<StarKind, string> = { blue: "Ice", yellow: "Sun", red: "Ember", green: "Garden" };
export function traitText(tr: Trait): string {
  switch (tr.t) {
    case "easy": return `Easygoing: +${tr.bonus} Smile`;
    case "group": return "Group: 2 cabins, fare ×2";
    case "hurry": return `In a hurry: at most ${tr.max} lanes, +${tr.bonus} Smiles`;
    case "loves": return `Loves ${KIND_NAME[tr.kind]} stars: +${tr.each} Smile each`;
    case "avoids": return `Avoids ${KIND_NAME[tr.kind]} stars: +${tr.bonus} Smiles`;
    case "sight": return `Sightseer: past a sight, +${tr.bonus} Smiles`;
    case "shy": return `Shy: only your own lanes, +${tr.bonus} Smiles`;
    case "thrill": return `Thrill-seeker: a hyperlane, +${tr.bonus} Smiles`;
    case "penny": return `Penny-pincher: no tolls, +${tr.bonus} Smiles`;
    case "tipper": return `Big tipper: +${tr.tip}¢`;
    case "homebody": return `Homebody: ends on your network, +${tr.bonus} Smiles`;
    case "chatter": return `Chatterbox: +${tr.each} Smile for each other passenger`;
    case "collector": return `Collector: three star kinds, +${tr.bonus} Smiles`;
  }
}

export const MODULES: Record<string, { name: string; cost: number; text: string }> = {
  cabin: { name: "Extra cabin", cost: 3, text: "Fly carries 3 cabins instead of 2." },
  warp: { name: "Warp drive", cost: 4, text: "Once per Fly, one passenger may jump one unclaimed lane (pay its length to the bank)." },
  lounge: { name: "Lounge", cost: 4, text: "+1 Smile for every passenger you deliver." },
  office: { name: "Ticket office", cost: 3, text: "Hold up to 7 passengers; Recruit takes 3." },
  pass: { name: "Toll pass", cost: 4, text: "You pay no tolls; the bank pays the owners." },
  drone: { name: "Construction drone", cost: 4, text: "Build claims up to 3 lanes." },
  sails: { name: "Solar sails", cost: 3, text: "+1¢ more income every round." },
  shield: { name: "Comet shield", cost: 2, text: "Comets and Nebula surcharges don't touch you." },
};
export const MODULE_IDS = Object.keys(MODULES);
export const MAX_MODULES = 3;

export type EventKind = "calm" | "comet" | "nebula" | "festival" | "boom" | "subsidy" | "holiday" | "sale" | "wormhole" | "flare" | "lucky" | "rush";
export interface Ev {
  kind: EventKind;
  lane?: number;
  cluster?: number;
  star?: number;
  a?: number;
  b?: number;
}
/** The event deck (before Calm skies fill it): each kind once or twice. */
export const EVENT_BAG: EventKind[] = ["comet", "comet", "nebula", "nebula", "festival", "festival", "boom", "subsidy", "holiday", "sale", "wormhole", "flare", "lucky", "rush", "calm", "calm", "calm"];

// ---------- the map's graph ----------

export interface Graph {
  map: MapData;
  n: number;
  /** lanes[i] = [a, b, length] */
  lanes: [number, number, number][];
  /** star → [lane id, other star] */
  adj: [number, number][][];
  /** shortest distance (lengths) between every two stars on the whole map */
  dist: number[][];
  /** each lane's share of the shortest routes between all pairs of stars (for the AI players' hubs) */
  between: number[];
  /** star → is a sight */
  sight: boolean[];
  /** cluster → its stars */
  clusterStars: number[][];
  /** lane → cluster when both ends are in one, else -1 */
  laneCluster: number[];
}
const graphs = new Map<string, Graph>();
export function graphOf(id: string): Graph {
  const hit = graphs.get(id);
  if (hit) return hit;
  const map = MAPS[id];
  if (!map) throw new Error(`no map ${id}`);
  const n = map.stars.length;
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  map.lanes.forEach(([a, b], i) => (adj[a].push([i, b]), adj[b].push([i, a])));
  const dist = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const [a, b, l] of map.lanes) dist[a][b] = dist[b][a] = Math.min(dist[a][b], l);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (dist[i][k] + dist[k][j] < dist[i][j]) dist[i][j] = dist[i][k] + dist[k][j];
  // Betweenness of lanes: for every pair, the lanes on one shortest route (ties broken by lane id), counted.
  const between = new Array(map.lanes.length).fill(0);
  for (let s = 0; s < n; s++)
    for (let t = s + 1; t < n; t++) {
      let at = t;
      while (at !== s) {
        const step = adj[at].filter(([li, o]) => dist[s][o] + map.lanes[li][2] === dist[s][at]).sort((x, y) => x[0] - y[0])[0];
        between[step[0]]++;
        at = step[1];
      }
    }
  const pairs = (n * (n - 1)) / 2;
  const g: Graph = {
    map,
    n,
    lanes: map.lanes,
    adj,
    dist,
    between: between.map((x) => x / pairs),
    sight: Array.from({ length: n }, (_, i) => map.sights.some((s) => s.star === i)),
    clusterStars: map.clusters.map((_, k) => map.stars.flatMap((s, i) => (s.k === k ? [i] : []))),
    laneCluster: map.lanes.map(([a, b]) => (map.stars[a].k === map.stars[b].k ? map.stars[a].k : -1)),
  };
  graphs.set(id, g);
  return g;
}

/** The wormhole's lane id during its round: one past the map's lanes. */
/** Fewest lanes between every two stars on the whole map (BFS over the lanes, any length). */
const hopsOf = new Map<Graph, number[][]>();
export function hops(g: Graph): number[][] {
  const hit = hopsOf.get(g);
  if (hit) return hit;
  const out = Array.from({ length: g.n }, (_, s) => {
    const d = new Array(g.n).fill(Infinity);
    d[s] = 0;
    const q = [s];
    for (let i = 0; i < q.length; i++) for (const [, o] of g.adj[q[i]]) if (d[o] === Infinity) (d[o] = d[q[i]] + 1), q.push(o);
    return d;
  });
  hopsOf.set(g, out);
  return out;
}
/** A path from `from` to `to` (fewest lanes) that avoids the stars `blocked` says, or null. */
function pathAvoiding(g: Graph, from: number, to: number, blocked: (s: number) => boolean): number[] | null {
  const prev = new Array(g.n).fill(-1);
  const seen = new Array(g.n).fill(false);
  seen[from] = true;
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const at = q[i];
    if (at === to) break;
    for (const [, o] of g.adj[at]) if (!seen[o] && (o === to || !blocked(o))) (seen[o] = true), (prev[o] = at), q.push(o);
  }
  if (!seen[to]) return null;
  const p = [to];
  while (p[0] !== from) p.unshift(prev[p[0]]);
  return p;
}
/** A simple path from `from` to `to` through the lane `x`–`y` (in that direction), or false. */
function through(g: Graph, from: number, to: number, x: number, y: number): boolean {
  if (x === to || y === from) return false;
  const p1 = x === from ? [from] : pathAvoiding(g, from, x, (s) => s === to || s === y);
  if (!p1) return false;
  const used = new Set(p1);
  if (used.has(y)) return false;
  return y === to || !!pathAvoiding(g, y, to, (s) => used.has(s));
}
/**
 * Can a passenger of this trait between these stars meet its wish on the whole map (Klaus, E-127)? A wish that is a
 * condition (in a hurry: at most 3 lanes) or a bonus (a sight, a hyperlane, a star of a kind, no Ember star on the way)
 * must be reachable with lanes the map has; the deal gives such a passenger only trips where it is.
 */
export function wishPossible(g: Graph, tr: Trait, from: number, to: number): boolean {
  switch (tr.t) {
    case "hurry":
      return hops(g)[from][to] <= tr.max;
    case "avoids":
      return !!pathAvoiding(g, from, to, (s) => g.map.stars[s].c === tr.kind);
    case "loves":
      if (g.map.stars[from].c === tr.kind || g.map.stars[to].c === tr.kind) return true;
      return g.map.stars.some((st, v) => st.c === tr.kind && g.adj[v].some(([, o]) => through(g, from, to, o, v)));
    case "sight":
      if (g.sight[from] || g.sight[to]) return true;
      return g.sight.some((on, v) => on && g.adj[v].some(([, o]) => through(g, from, to, o, v)));
    case "thrill":
      return g.lanes.some(([a, b, len]) => len === 3 && (through(g, from, to, a, b) || through(g, from, to, b, a)));
    case "collector": {
      // Three kinds on one simple route: the ends' kinds and one more star, or a lane between two more kinds.
      const kind = (s: number) => g.map.stars[s].c;
      const ends = new Set([kind(from), kind(to)]);
      if (ends.size === 2) return g.map.stars.some((st, v) => !ends.has(st.c) && g.adj[v].some(([, o]) => through(g, from, to, o, v)));
      return g.lanes.some(([a, b]) => kind(a) !== kind(b) && !ends.has(kind(a)) && !ends.has(kind(b)) && (through(g, from, to, a, b) || through(g, from, to, b, a)));
    }
    default:
      return true;
  }
}

export const wormId = (g: Graph) => g.lanes.length;
export const laneEnds = (g: Graph, ev: Ev, id: number): [number, number, number] => (id === wormId(g) ? [ev.a!, ev.b!, 1] : g.lanes[id]);

// ---------- routes and trips ----------

export interface Card {
  species: number;
  from: number;
  to: number;
  d: number;
  fare: number;
}
export interface Route {
  lanes: number[];
}
/** What a company's flight is judged with: the map as the round began. */
export interface FlyCtx {
  g: Graph;
  owner: number[];
  seat: number;
  served: boolean[];
  ev: Ev;
  modules: string[];
  toll: number;
}
export interface TripResult {
  ok: boolean;
  reason?: string;
  smiles: number;
  fareSmiles: number;
  ownSmiles: number;
  traitSmiles: number;
  tips: number;
  /** ¢ this company pays (tolls unless Toll pass, warp jumps) */
  cost: number;
  /** tolls by owner seat (paid by the company or, with Toll pass, by the bank) */
  tolls: Record<number, number>;
  warp: number;
  own: number;
  foreign: number;
  stars: number[];
}

/** The comet closes this lane this round, for everybody without a shield. */
export const cometCloses = (ev: Ev, modules: string[], id: number) => ev.kind === "comet" && ev.lane === id && !modules.includes("shield");
/** Is this lane flyable for this company this round, and how: own, foreign (toll), wormhole, warp (unclaimed). */
export function laneUse(c: FlyCtx, id: number): "own" | "foreign" | "worm" | "warp" | "closed" {
  const g = c.g;
  if (id === wormId(g)) return c.ev.kind === "wormhole" ? "worm" : "closed";
  if (cometCloses(c.ev, c.modules, id)) return "closed";
  const o = c.owner[id];
  if (o === c.seat) return "own";
  if (o >= 0) return "foreign";
  return c.modules.includes("warp") ? "warp" : "closed";
}
export function tollOf(c: FlyCtx, id: number): number {
  if (c.ev.kind === "holiday") return 0;
  const doubled = c.ev.kind === "nebula" && c.g.laneCluster[id] === c.ev.cluster && !c.modules.includes("shield");
  return c.toll * (doubled ? 2 : 1);
}

/** Judge a trip along a route: is it legal, what it scores and costs. `others`: the other passengers delivered in the same Fly (the Chatterbox's Smiles). */
export function judgeTrip(c: FlyCtx, card: Card, route: Route, others = 0): TripResult {
  const g = c.g;
  const sp = SPECIES[card.species];
  const bad = (reason: string): TripResult => ({ ok: false, reason, smiles: 0, fareSmiles: 0, ownSmiles: 0, traitSmiles: 0, tips: 0, cost: 0, tolls: {}, warp: 0, own: 0, foreign: 0, stars: [] });
  if (!route.lanes.length) return bad("No route");
  if (!c.served[card.from] && !c.served[card.to]) return bad("Neither end is a stop of yours");
  const stars = [card.from];
  let at = card.from,
    own = 0,
    foreign = 0,
    warp = 0,
    cost = 0,
    hyper = false;
  const tolls: Record<number, number> = {};
  const seen = new Set([card.from]);
  for (const id of route.lanes) {
    if (!Number.isInteger(id) || id < 0 || id > wormId(g)) return bad("No such lane");
    const use = laneUse(c, id);
    if (use === "closed") return bad("A lane on the route is closed or unclaimed");
    const [a, b, len] = laneEnds(g, c.ev, id);
    const next = a === at ? b : b === at ? a : -1;
    if (next < 0) return bad("The route is broken");
    if (seen.has(next)) return bad("The route goes round in a circle");
    if (c.ev.kind === "flare" && at !== card.from && g.map.stars[at].c === "yellow") return bad("Solar flare: Sun stars are closed");
    seen.add(next);
    stars.push(next);
    at = next;
    if (len === 3) hyper = true;
    if (use === "own") own++;
    else if (use === "foreign") {
      foreign++;
      const t = tollOf(c, id);
      if (t > 0) {
        const o = c.owner[id];
        tolls[o] = (tolls[o] ?? 0) + t;
        if (!c.modules.includes("pass")) cost += t;
      }
    } else if (use === "warp") {
      warp++;
      cost += len;
    }
  }
  if (at !== card.to) return bad("The route does not reach the passenger's star");
  if (warp > 1) return bad("The warp drive jumps one lane per flight");
  const tr = sp.trait;
  if (tr.t === "hurry" && route.lanes.length > tr.max) return bad(`${sp.name} is in a hurry: at most ${tr.max} lanes`);
  if (tr.t === "shy" && (foreign > 0 || warp > 0 || route.lanes.some((id) => id === wormId(g)))) return bad(`${sp.name} is shy: only your own lanes`);
  let fareSmiles = card.fare;
  if (tr.t === "group") fareSmiles *= 2;
  if (c.ev.kind === "festival" && (c.ev.star === card.from || c.ev.star === card.to)) fareSmiles *= 2;
  const ownSmiles = Math.min(own, card.fare);
  let traitSmiles = 0,
    tips = 0;
  switch (tr.t) {
    case "easy":
    case "hurry":
    case "shy":
      traitSmiles = tr.bonus;
      break;
    case "loves":
      traitSmiles = stars.filter((s) => g.map.stars[s].c === tr.kind).length * tr.each;
      break;
    case "avoids":
      traitSmiles = stars.slice(1, -1).some((s) => g.map.stars[s].c === tr.kind) ? 0 : tr.bonus;
      break;
    case "sight":
      traitSmiles = stars.some((s) => g.sight[s]) ? tr.bonus : 0;
      break;
    case "thrill":
      traitSmiles = hyper ? tr.bonus : 0;
      break;
    case "penny":
      traitSmiles = foreign === 0 ? tr.bonus : 0;
      break;
    case "tipper":
      tips = tr.tip;
      break;
    case "homebody":
      // Your network: your home and the ends of your own lanes, the stars you serve.
      traitSmiles = c.served[card.to] ? tr.bonus : 0;
      break;
    case "chatter":
      traitSmiles = others * tr.each;
      break;
    case "collector":
      traitSmiles = new Set(stars.map((s) => g.map.stars[s].c)).size >= 3 ? tr.bonus : 0;
      break;
  }
  const lounge = c.modules.includes("lounge") ? 1 : 0;
  return { ok: true, smiles: fareSmiles + ownSmiles + traitSmiles + lounge, fareSmiles, ownSmiles, traitSmiles, tips, cost, tolls, warp, own, foreign, stars };
}

/** Shortest route by a weight per lane use (null: not allowed), optionally through one star; at most one warp lane. */
function dijkstra(c: FlyCtx, from: number, to: number, weight: (id: number, use: string, next: number) => number | null, avoidMid?: (s: number) => boolean): number[] | null {
  const g = c.g;
  const lanesAt = (s: number) => {
    const out = g.adj[s].map(([id, o]) => [id, o] as [number, number]);
    if (c.ev.kind === "wormhole") {
      if (s === c.ev.a) out.push([wormId(g), c.ev.b!]);
      if (s === c.ev.b) out.push([wormId(g), c.ev.a!]);
    }
    return out;
  };
  // state = star * 2 + warp used
  const N = g.n * 2;
  const best = new Array(N).fill(Infinity);
  const prev: [number, number][] = new Array(N);
  const done = new Array(N).fill(false);
  best[from * 2] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < N; i++) if (!done[i] && best[i] < Infinity && (u < 0 || best[i] < best[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    const s = u >> 1,
      used = u & 1;
    if (s === to) {
      const path: number[] = [];
      let at = u;
      while (at !== from * 2) {
        path.unshift(prev[at][1]);
        at = prev[at][0];
      }
      return path;
    }
    if (s !== from && avoidMid?.(s)) continue;
    if (c.ev.kind === "flare" && s !== from && g.map.stars[s].c === "yellow") continue;
    for (const [id, o] of lanesAt(s)) {
      const use = laneUse(c, id);
      if (use === "closed") continue;
      if (use === "warp" && used) continue;
      const w = weight(id, use, o);
      if (w === null) continue;
      const v = o * 2 + (use === "warp" ? 1 : used);
      if (best[u] + w < best[v]) {
        best[v] = best[u] + w;
        prev[v] = [u, id];
      }
    }
  }
  return null;
}

export interface RouteOffer {
  lanes: number[];
  smiles: number;
  cost: number;
  warp: number;
  tag: "best" | "cheap" | "short";
}
/** The routes worth judging for a passenger: the cheapest, shortest and best value, and those its wish asks for. */
function routeCandidates(c: FlyCtx, card: Card, forWish = false): number[][] {
  const g = c.g;
  const sp = SPECIES[card.species];
  const tr = sp.trait;
  const cands: number[][] = [];
  const add = (p: number[] | null) => p && p.length && cands.push(p);
  const W = {
    value: (id: number, use: string) => (use === "own" ? 0.25 : use === "foreign" ? 1 + tollOf(c, id) : use === "worm" ? 0.5 : 4 + g.lanes[id][2]),
    cheap: (id: number, use: string) => (use === "own" ? 1 : use === "foreign" ? 1 + 10 * tollOf(c, id) : use === "worm" ? 1 : 30),
    short: () => 1,
    noWarp: (id: number, use: string) => (use === "warp" ? null : use === "own" ? 0.25 : 1 + tollOf(c, id)),
  };
  add(dijkstra(c, card.from, card.to, W.value));
  add(dijkstra(c, card.from, card.to, W.cheap));
  add(dijkstra(c, card.from, card.to, W.short));
  add(dijkstra(c, card.from, card.to, W.noWarp));
  if (tr.t === "shy") add(dijkstra(c, card.from, card.to, (_id, use) => (use === "own" ? 1 : null)));
  if (tr.t === "loves") add(dijkstra(c, card.from, card.to, (_id, use, next) => (use === "warp" ? 6 : g.map.stars[next].c === tr.kind ? 0.3 : 1.2)));
  if (tr.t === "avoids") add(dijkstra(c, card.from, card.to, W.value, (s) => g.map.stars[s].c === tr.kind));
  if (tr.t === "penny") add(dijkstra(c, card.from, card.to, (_id, use) => (use === "foreign" ? null : 1)));
  if (tr.t === "sight" || tr.t === "thrill") {
    const vias = tr.t === "sight" ? g.map.sights.map((s) => s.star) : [];
    for (const v of vias) {
      if (v === card.from || v === card.to) continue;
      const p1 = dijkstra(c, card.from, v, W.value),
        p2 = p1 && dijkstra(c, v, card.to, W.value);
      if (p1 && p2) add([...p1, ...p2]);
    }
    if (tr.t === "thrill")
      g.lanes.forEach(([a, b, l], id) => {
        if (l !== 3 || laneUse(c, id) === "closed" || laneUse(c, id) === "warp") return;
        for (const [x, y] of [[a, b], [b, a]]) {
          const p1 = x === card.from ? [] : dijkstra(c, card.from, x, W.value);
          const p2 = y === card.to ? [] : dijkstra(c, y, card.to, W.value);
          if (p1 && p2) add([...p1, id, ...p2]);
        }
      });
  }
  if (forWish && tr.t === "collector") {
    // E-195 (only to see whether the wish can be met; the routes offered stay as they were): through a star of a kind
    // neither end has.
    const ends = new Set([g.map.stars[card.from].c, g.map.stars[card.to].c]);
    g.map.stars.forEach((st, v) => {
      if (ends.has(st.c) || v === card.from || v === card.to) return;
      const p1 = dijkstra(c, card.from, v, W.value), p2 = p1 && dijkstra(c, v, card.to, W.value);
      if (p1 && p2) add([...p1, ...p2]);
    });
  }
  return cands;
}

/** The (up to three) best routes for a passenger: most Smiles for the ¢, the cheapest, the shortest. */
export function bestRoutes(c: FlyCtx, card: Card): RouteOffer[] {
  if (!c.served[card.from] && !c.served[card.to]) return [];
  const cands = routeCandidates(c, card);
  const seen = new Set<string>();
  const judged: (RouteOffer & { n: number })[] = [];
  for (const p of cands) {
    const k = p.join(",");
    if (seen.has(k)) continue;
    seen.add(k);
    const r = judgeTrip(c, card, { lanes: p });
    if (r.ok) judged.push({ lanes: p, smiles: r.smiles, cost: r.cost, warp: r.warp, tag: "best", n: p.length });
  }
  if (!judged.length) return [];
  const net = (r: { smiles: number; cost: number }) => r.smiles - r.cost / RULES.convert;
  const out: RouteOffer[] = [];
  const take = (r: (typeof judged)[number] | undefined, tag: RouteOffer["tag"]) => {
    if (r && !out.some((o) => o.lanes.join(",") === r.lanes.join(","))) out.push({ lanes: r.lanes, smiles: r.smiles, cost: r.cost, warp: r.warp, tag });
  };
  const by = (f: (r: (typeof judged)[number]) => number) => [...judged].sort((a, b) => f(a) - f(b) || a.n - b.n || a.lanes.join(",").localeCompare(b.lanes.join(",")))[0];
  take(by((r) => -net(r)), "best");
  take(by((r) => r.cost * 100 + r.n), "cheap");
  take(by((r) => r.n * 100 + r.cost), "short");
  return out;
}

/** Stars served by a company: its home and the ends of its lanes. */
export function servedBy(g: Graph, owner: number[], seat: number, home: number): boolean[] {
  const s = new Array(g.n).fill(false);
  s[home] = true;
  owner.forEach((o, id) => {
    if (o === seat) s[g.lanes[id][0]] = s[g.lanes[id][1]] = true;
  });
  return s;
}

/**
 * E-195 (Klaus): a passenger's wish met by a route: its condition kept (judgeTrip refuses a hurried passenger's long
 * route and a shy one's foreign lanes) and, for a wish that is a bonus only on some routes, that bonus earned (a
 * hyperlane, no tolls, no star of the kind avoided, a sight, the end on the network, three kinds of star). The other
 * wishes (Loves, Easygoing, Big tipper, Group, Chatterbox) only add Smiles or fares: any route meets them.
 */
export function wishMet(tr: Trait, r: TripResult): boolean {
  if (!r.ok) return false;
  return ["thrill", "penny", "avoids", "sight", "homebody", "collector"].includes(tr.t) ? r.traitSmiles > 0 : true;
}
/**
 * E-195 (Klaus): are a passenger's start and end joined by claimed lanes, whoever claimed them, along a route that meets
 * its wish (at most 3 lanes in a hurry, no star of the kind it avoids, past a sight, a hyperlane, three kinds of star)?
 * Not whether a company could fly it: who owns a lane, tolls, and the wishes that depend on the flier (Shy,
 * Penny-pincher, Homebody) are left out, so for those only the connection counts; modules and the round's event too.
 */
export function linkedRoute(g: Graph, owner: number[], card: Card): number[] | null {
  const c: FlyCtx = { g, owner: owner.map((o) => (o >= 0 ? 0 : -1)), seat: 0, served: g.map.stars.map(() => true), ev: { kind: "calm" }, modules: [], toll: 1 };
  const tr = SPECIES[card.species].trait;
  for (const p of routeCandidates(c, card, true)) if (wishMet(tr, judgeTrip(c, card, { lanes: p }))) return p;
  return null;
}
