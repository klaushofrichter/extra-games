// Lights On's AI players (E-210). They read only their seat's view, like a person: the public board and what everybody
// did this round, their own role, favourite, hand and what their telescope showed them. The crew lays what brings the
// lights nearest and remembers who made things worse; stargazers do the most harm they can, from the first move: playing it
// safe loses (E-215). `easy` sees less: it slips now and then, suspects nobody, and its stargazers are bold only towards dawn.
// `hard` (E-229) also counts dead lines that one new line would wake, plans for the cheapest set of places that is enough, and
// watches who blows and mends whose fuse, and builds a way round when no line brings a light nearer (E-268). Its stargazers cut where the gap is hardest to mend and only once a place goes dark, blow
// the fuse of whoever helps the city most, and where there are three of them they begin in disguise.
import { CELLS, CORNERS, DISTRICTS, district, isLine, maskOf, misfit, NEXT, power, sides, turnsOf, type Line } from "../assets/grid.js";
import type { SeatView } from "../engine/game.ts";
import { RULES, type Kind } from "../engine/core.ts";

export interface AiOptions { level?: string; character?: string }
export interface Intent { name: string; payload: Record<string, unknown> }

/**
 * What a character likes (E-319): factors on what a move is worth to it, for the crew and the stargazers alike, so that it gives no role
 * away. `look` at a district, `mend` another's fuse, `blow` one; `doubt`: how much suspicion it needs before it acts; `fav`: what its
 * favourite district weighs. The all-rounder is the player the levels were compared with (docs/lights-on-ai.md).
 */
interface Taste { look: number; mend: number; blow: number; doubt: number; fav: number }
const PLAIN: Taste = { look: 1, mend: 1, blow: 1, doubt: 1, fav: 1 };
export const CHARACTERS: Record<string, Taste> = {
  allrounder: PLAIN,
  detective: { ...PLAIN, look: 2.5, doubt: 0.7 },
  neighbour: { ...PLAIN, mend: 1.8, doubt: 1.5, blow: 0.7 },
  hothead: { ...PLAIN, blow: 1.8, doubt: 0.5, mend: 0.6 },
  homebody: { ...PLAIN, fav: 2.5 },
};

/** What the crew would rather keep: the first goes last when a card is thrown away. */
const WORTH: Record<Kind, number> = { cross: 6, tee: 5, straight: 4, corner: 4, fix: 3, cut: 2, blow: 2, look: 1, dead: 0 };

/** The lines that carry power on. */
const CARRIERS = ["straight", "corner", "tee", "cross"] as const;
/**
 * Hard's numbers, found by simulation (E-229). Of the night (0 dusk, 1 dawn): until when three stargazers stay in disguise, and from
 * when a stargazer cuts even if no place goes dark. The others are values of a move or shares of suspicion.
 */
const HARD = { disguise: 0.08, lateCut: 0.8, far: 0.7, goal: 3, goalFar: 0.88, look: 0.7, mendOther: 0.9, trusted: 0.1, blow: 0.12 };

/** A way round (E-268): what a line costs whose kind this player does not hold, while there are cards to draw and after; one held costs 1. */
const SCARCE = 2, GONE = 4;

/** Empty squares each unlit district still needs, from the live lines' open ends. */
function distances(mask: number[], live: Uint8Array): Record<number, number> {
  const steps = new Uint8Array(CELLS), q: number[] = [];
  for (let c = 0; c < CELLS; c++) {
    if (!live[c] || !mask[c]) continue;
    for (const [j, mine] of NEXT[c]) if (mask[c] & mine && !mask[j] && !district(j) && !steps[j]) (steps[j] = 1), q.push(j);
  }
  for (let h = 0; h < q.length; h++) for (const [j] of NEXT[q[h]]) if (!mask[j] && !district(j) && !steps[j]) (steps[j] = steps[q[h]] + 1), q.push(j);
  const out: Record<number, number> = {};
  for (const d of DISTRICTS) if (!live[d.cell]) out[d.cell] = Math.min(99, ...NEXT[d.cell].map(([j]) => steps[j] || 99));
  return out;
}

/** Like distances, but dead lines still carry: what a cut left behind counts, a gap costs one line. */
function repairs(mask: number[], live: Uint8Array): Record<number, number> {
  const cost = new Int16Array(CELLS).fill(99), out: Record<number, number> = {};
  let ring: number[] = [];
  for (let c = 0; c < CELLS; c++) if (live[c] && mask[c]) (cost[c] = 0), ring.push(c);
  for (let k = 0; ring.length; k++) {
    const next: number[] = [];
    for (let h = 0; h < ring.length; h++) {
      const c = ring[h];
      if (cost[c] !== k) continue;
      for (const [j, mine, its] of NEXT[c]) {
        if (mask[c] && !(mask[c] & mine)) continue;
        if (district(j)) out[j] = Math.min(out[j] ?? 99, k);
        else if (!mask[j]) cost[j] > k + 1 && ((cost[j] = k + 1), next.push(j));
        else if (mask[j] & its && cost[j] > k) (cost[j] = k), ring.push(j);
      }
    }
    ring = next;
  }
  const need: Record<number, number> = {};
  for (const d of DISTRICTS) if (!live[d.cell]) need[d.cell] = out[d.cell] ?? 99;
  return need;
}
/** The fewest lines that would light enough places, whichever they are; a line that serves two counts twice. */
function cheapest(lights: number, live: Uint8Array, need: Record<number, number>, faulty: number): number {
  let ways = [{ lights: 0, lines: 0 }];
  for (const d of DISTRICTS) if (d.cell !== faulty) ways = ways.flatMap((w) => [w, { lights: w.lights + d.lights, lines: w.lines + (live[d.cell] ? 0 : need[d.cell]) }]);
  return Math.min(99, ...ways.filter((w) => w.lights >= lights).map((w) => w.lines));
}

/** The ways a carrying line can lie: its sides and its kind. */
const LAID = CARRIERS.flatMap((kind) => turnsOf(kind).map((rot) => ({ kind, m: sides(kind, rot) })));
/**
 * What each unlit district still needs, bends and all: along the way every square takes a line that turns or goes straight on
 * there and matches the lines beside it. `price` says how dear a kind is, so a way of corners counts for who holds corners (E-268).
 */
function ways(mask: number[], live: Uint8Array, price: Record<(typeof CARRIERS)[number], number>): Record<number, number> {
  // A state is an empty square and the side by which the power comes in.
  const best = new Float64Array(CELLS * 16).fill(99), need: Record<number, number> = {}, open: [cost: number, cell: number, side: number][] = [];
  for (const d of DISTRICTS) if (!live[d.cell]) need[d.cell] = 99;
  const passed = new Float64Array(CELLS).fill(99);
  /** The power leaves a square towards a neighbour: into a district, on through a line that lies there, or to an empty square. */
  const on = (cost: number, j: number, its: number) => {
    if (district(j)) return void (j in need && cost < need[j] && (need[j] = cost));
    if (mask[j]) {
      if (!(mask[j] & its) || cost >= passed[j]) return;
      passed[j] = cost;
      for (const [k, mine, theirs] of NEXT[j]) if (mask[j] & mine) on(cost, k, theirs);
    } else if (cost < best[j * 16 + its]) (best[j * 16 + its] = cost), open.push([cost, j, its]);
  };
  for (let c = 0; c < CELLS; c++) if (live[c] && mask[c]) for (const [j, mine, its] of NEXT[c]) if (mask[c] & mine && !live[j]) on(0, j, its);
  while (open.length) {
    let at = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[at][0]) at = i;
    const [cost, c, side] = open[at];
    open[at] = open[open.length - 1];
    open.pop();
    if (cost > best[c * 16 + side]) continue;
    let must = side, never = 0;
    for (const [j, mine, its] of NEXT[c]) if (mask[j]) mask[j] & its ? (must |= mine) : (never |= mine);
    if (never & must) continue;
    for (const [j, mine, its] of NEXT[c]) {
      if (mine === side || never & mine) continue;
      let dear = 99;
      for (const l of LAID) if ((l.m & (must | mine)) === (must | mine) && !(l.m & never)) dear = Math.min(dear, price[l.kind]);
      if (dear < 99) on(cost + dear, j, its);
    }
  }
  return need;
}

/** The faulty district as far as this player can tell, or -1. */
export function guessFaulty(v: SeatView): number {
  if (v.faulty !== null) return v.faulty;
  const seen = Object.entries(v.known).find(([, bad]) => bad);
  if (seen) return Number(seen[0]);
  const good = new Set([...v.proven, ...Object.keys(v.known).map(Number), v.fav]);
  const rest = CORNERS.filter((c) => !good.has(c));
  return rest.length === 1 ? rest[0] : -1;
}

export function decide(v: SeatView, random: () => number, options: AiOptions = {}): Intent | null {
  if (!v.myTurn) return null;
  const taste = CHARACTERS[options.character ?? ""] ?? PLAIN, easy = options.level === "easy", hard = options.level === "hard", star = v.role === "stars", faulty = guessFaulty(v);
  const grid = v.grid as (Line | null)[], mask = maskOf(grid);
  /** How well the city stands for this player: every district's lights, less the farther it is from power. */
  const far = hard && !star ? HARD.far : 0.8;
  const score = (m: number[], live = power(m).live) => {
    const need = hard ? repairs(m, live) : distances(m, live);
    let sum = 0;
    for (const d of DISTRICTS) {
      const w = (d.cell === faulty ? 0 : d.lights) + (d.cell === v.fav ? (star ? taste.fav - 1 : taste.fav) : 0);
      sum += w * (live[d.cell] ? 1 : far ** (need[d.cell] + 0.6));
    }
    if (hard && !star) sum += HARD.goal * HARD.goalFar ** cheapest(v.need, live, need, faulty);
    return sum;
  };
  const now = score(mask);
  /** The score with one square changed. */
  const changed = (cell: number, m: number) => {
    const was = mask[cell];
    mask[cell] = m;
    const s = score(mask) - now;
    mask[cell] = was;
    return s;
  };

  /** Hard's stargazer looks at a cut: the lights that go out, and how likely a line card is one that mends the gap, 0 to 1. */
  const cut = (cell: number) => {
    const was = mask[cell], before = power(mask).live;
    mask[cell] = 0;
    const { live } = power(mask), cards = (kinds: readonly (typeof CARRIERS)[number][]) => kinds.reduce((a, k) => a + RULES.deck[k], 0);
    const dark = DISTRICTS.reduce((a, d) => a + (d.cell !== faulty && before[d.cell] && !live[d.cell] ? d.lights : 0), 0);
    const mends = cards(CARRIERS.filter((k) => turnsOf(k).some((r) => !misfit(mask, live, cell, sides(k, r))))) / cards(CARRIERS);
    mask[cell] = was;
    return { dark, mends };
  };

  const moves: { value: number; intent: Intent }[] = [];
  const mine = (m: Intent) => m.name === "play" && m.payload.to === v.me; // its own fuse
  const add = (value: number, name: string, payload: Record<string, unknown>) => moves.push({ value: easy ? value + (random() - 0.5) * 0.7 : value, intent: { name, payload } });
  const suspect = easy ? {} : suspicion(v, score, hard);
  /** Lowest for who helps the city most, and is on soon: the one whose fuse Hard's stargazer blows. */
  const helper = (s: number) => (suspect[s] ?? 0) + 0.02 * ((v.order.indexOf(s) - v.order.indexOf(v.me) + v.order.length) % v.order.length);
  const dawn = 1 - v.left / v.total;
  const tried = new Set<Kind>();
  for (const c of v.hand) {
    if (tried.has(c.kind)) continue;
    tried.add(c.kind);
    if (isLine(c.kind)) {
      if (v.blown || !c.fits) continue;
      for (const rot of turnsOf(c.kind)) for (const cell of c.fits[rot]) add(changed(cell, sides(c.kind, rot)), "lay", { card: c.id, cell, rot });
    } else if (c.kind === "cut") {
      for (const cell of c.cells) {
        const harm = changed(cell, 0), gap = star && hard ? cut(cell) : null;
        if (gap && !gap.dark && dawn < HARD.lateCut) continue; // not yet
        add(gap ? harm * (1.6 - gap.mends) - gap.dark * (1 - gap.mends) * 0.6 : harm - (star ? 0 : 0.15), "play", { card: c.id, cell });
      }
    } else if (c.kind === "fix") {
      if (c.seats.includes(v.me)) add(star ? -2 : 2, "play", { card: c.id, to: v.me });
      else if (!star) for (const to of c.seats) if ((suspect[to] ?? 0) < (hard ? HARD.trusted : 0.25) * taste.doubt) add((hard ? HARD.mendOther : 0.5) * taste.mend, "play", { card: c.id, to });
    } else if (c.kind === "blow") {
      if (star && c.seats.length) add((hard ? -0.9 + dawn * 0.5 : -0.2 - dawn * 0.6) * taste.blow, "play", { card: c.id, to: hard ? [...c.seats].sort((a, b) => helper(a) - helper(b))[0] : c.seats[Math.floor(random() * c.seats.length)] });
      else {
        const to = [...c.seats].sort((a, b) => (suspect[b] ?? 0) - (suspect[a] ?? 0))[0];
        if (to !== undefined && (suspect[to] ?? 0) > (hard ? HARD.blow : 0.25) * taste.doubt) add((hard ? 0.45 + Math.min(1, suspect[to]) : 0.7) * taste.blow, "play", { card: c.id, to });
      }
    } else if (faulty < 0) {
      const look = c.cells.filter((x) => !(x in v.known) && x !== v.fav);
      if (look.length) add(star ? 0 : (hard ? HARD.look : 0.18) * taste.look, "play", { card: c.id, cell: look[Math.floor(random() * look.length)] });
    }
  }

  /** Nothing brings a light nearer by the shortest way: a line that starts or goes on with a way round, for the kinds in this hand. */
  function detour(instead: Intent | null): Intent | null {
    const price = Object.fromEntries(CARRIERS.map((k) => [k, v.hand.some((c) => c.kind === k) ? 1 : v.hand.length < RULES.hand ? GONE : SCARCE])) as Record<(typeof CARRIERS)[number], number>;
    const plan = () => { const { live } = power(mask); return cheapest(v.need, live, ways(mask, live, price), faulty); };
    const shorter = (kind: Line["kind"], cell: number, rot: number) => { mask[cell] = sides(kind, rot); const p = plan(); mask[cell] = 0; return p; };
    let least = plan() - 0.01, way: Intent | null = null;
    if (instead) {
      const { card, cell, rot } = instead.payload as { card: number; cell: number; rot: number };
      if (shorter(v.hand.find((c) => c.id === card)!.kind as Line["kind"], cell, rot) < least) return null; // it does
    }
    for (const kind of CARRIERS) {
      const c = v.hand.find((x) => x.kind === kind);
      if (c?.fits) for (const rot of turnsOf(kind)) for (const cell of c.fits[rot]) {
        const p = shorter(kind, cell, rot);
        if (p < least) (least = p), (way = { name: "lay", payload: { card: c.id, cell, rot } });
      }
    }
    return way;
  }

  let best: Intent | null = null;
  if (star) {
    const bold = easy ? 0.1 + dawn * 1.4 : Infinity;
    // In disguise nothing that everybody would see: the city's best cards go face down instead.
    if (hard && v.roles.stars > 2 && dawn < HARD.disguise) return moves.find((m) => mine(m.intent))?.intent ?? toss(v, true);
    best = moves.filter((m) => m.value < 0 && (m.value > -bold || mine(m.intent))).sort((a, b) => a.value - b.value)[0]?.intent ?? null;
  } else {
    const top = moves.sort((a, b) => b.value - a.value)[0];
    if (top && top.value >= 0.02) best = top.intent;
    // Without new cards the hands decide: then a line that shortens a way round is better than one that shortens none.
    if (hard && !v.blown && (!best || (best.name === "lay" && v.hand.length < RULES.hand))) best = detour(best) ?? best;
  }
  return best ?? toss(v, star);
}

/** Throw a card away: the crew its least useful one, a stargazer its most useful one. */
function toss(v: SeatView, star: boolean): Intent {
  const c = [...v.hand].sort((a, b) => (WORTH[a.kind] - WORTH[b.kind]) * (star ? -1 : 1) || a.id - b.id)[0];
  return { name: "toss", payload: { card: c.id } };
}

/** Who made things worse for this player this round, from what everybody saw: above 0 is suspicious. `more`: fuses and thrown cards too. */
function suspicion(v: SeatView, score: (m: number[]) => number, more = false): Record<number, number> {
  const out: Record<number, number> = {}, m = maskOf(v.grid.map(() => null));
  const bump = (seat: number, by: number) => (out[seat] = Math.max(-0.5, (out[seat] ?? 0) + by));
  let was = score(m);
  for (const p of v.past) {
    if (p.a === "blow" && p.to === v.me) bump(p.seat, 0.3);
    if (more && p.a === "blow" && p.to !== v.me) bump(p.seat, (out[p.to!] ?? 0) > 0.2 ? -0.1 : 0.2);
    if (more && p.a === "fix" && p.to !== p.seat) bump(p.seat, (out[p.to!] ?? 0) > 0.2 ? 0.05 : -0.2);
    if (more && p.a === "toss") bump(p.seat, 0.03);
    if (p.a !== "lay" && p.a !== "cut") continue;
    m[p.cell!] = p.a === "lay" ? sides(p.kind!, p.rot!) : 0;
    const s = score(m), d = s - was;
    was = s;
    bump(p.seat, d < 0 ? Math.min(0.6, -d) : -Math.min(0.12, d * 0.5));
  }
  return out;
}

/** A quick legal move when an AI player is out of time. */
export function quick(v: SeatView): Intent | null {
  return v.myTurn ? toss(v, false) : null;
}
