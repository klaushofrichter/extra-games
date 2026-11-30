// Skat's strong AI player (E-057): Perfect-Information Monte Carlo, the technique of the Skat research bots (Kermit:
// Buro, Long, Furtak, Sturtevant, IJCAI 2009). For each decision it deals the cards it cannot see in many ways that
// fit what its seat's view shows (cards played, suits a player could not follow, the skat it put away, and, softly,
// what the bidding says about the other hands), solves each deal with every hand open (the double-dummy solver,
// dds.ts), and plays the card that does best on average: for the declarer, reaching 61 (90 with Schneider
// announced, every trick with Schwarz, no trick in Null), and a little for Schneider either way; for a defender, the
// same from the other side. Bidding, Hand or skat, the two cards put away and the game come from the same
// simulation: each candidate game is played out double-dummy on sampled deals, and the player bids up to the value
// whose expected Seeger-Fabian score is still worth playing.
//
// It reads only the seat's view. Determinism: the same view and the same random numbers give the same move. Card play
// draws its deals from the AI's ctx.random(); valuing a hand in the bidding draws them from a stream seeded by the hand
// and its position (a function of the view), so the value is the same at every bid of that hand and is kept in a
// small cache. Work is bounded by fixed sample counts and node limits, never by the clock.
import { createRng } from "@game-table/sdk";
import {
  BASE,
  BID_VALUES,
  cardPoints,
  deck,
  follows,
  isTrump,
  matadors,
  nullValue,
  rankOf,
  SUITS,
  suitOf,
  trickWinner,
  type Card,
  type Contract,
  type GameType,
  type SeatView,
} from "../skat.ts";
import { AGENTS, bestNullDiscard, bidLimit, nullRisk, strengthOf, thresholdOf, type Agent, type AgentContext, type Intent } from "./agent.ts";
import { cardIndex, gameIndex, maskOf, NodeLimit, OBJ_POINTS, OBJ_TRICKS, Solver, type Position } from "./dds.ts";

type Trumpish = Exclude<GameType, "null">;
const TRUMP_GAMES: Trumpish[] = [...SUITS, "grand"];

/** The knobs of a PIMC player: the strong one (TUNING) and the expert one (EXPERT, E-064). */
export interface Tuning {
  playSamples: number[];
  oversample: number;
  playNodes: number;
  /** Search nodes for a whole card decision: no further deal is started past it. */
  playBudget: number;
  bidSamples: number;
  declareSamples: number;
  bidNodes: number;
  /** Search nodes for valuing a hand, and for announcing: past it, a solve not yet started counts half. */
  bidBudget: number;
  bidMargin: number;
  handMargin: number;
  announce: number;
  /** Trump games valued with the skat taken when bidding. */
  bidGames: number;
  /** After taking the skat: games tried, discards per game, deals for all of them, and how many go on to all deals. */
  declareGames: number;
  declareAway: number;
  declareFirst: number;
  declareKeep: number;
}

/** The knobs of the strong player (the benchmark, scripts/skat-bench.ts, tunes them). */
export const TUNING: Tuning = {
  /** Deals per card decision, by cards in the player's hand (10 … 1). */
  playSamples: [0, 40, 40, 40, 40, 32, 28, 22, 16, 14, 12] as number[],
  /** Deals drawn before weighting by the bidding, per deal kept. */
  oversample: 3,
  /** Search nodes per solve in card play; a deal that needs more is left out. */
  playNodes: 250_000,
  playBudget: Infinity,
  /** Deals per hand valued in the bidding, and per game considered when announcing. */
  bidSamples: 16,
  declareSamples: 10,
  /** Search nodes per solve when valuing a hand; a deal that needs more counts half. */
  bidNodes: 60_000,
  bidBudget: Infinity,
  /** The least expected Seeger-Fabian score of a game worth bidding for (passing scores 0). */
  bidMargin: -70,
  /** How much more a Hand game must be expected to score than taking the skat. */
  handMargin: 8,
  /** Announce Schneider, Schwarz, Ouvert when the deals say it is at least this likely. */
  announce: 0.9,
  bidGames: 2,
  declareGames: 3,
  declareAway: 2,
  declareFirst: 3,
  declareKeep: 2,
};

/**
 * The expert player (E-064): the strong one with more thinking. Three times the deals per card decision, two and a
 * half times when valuing a hand and nearly three times when announcing, larger node limits, one more game valued in
 * the bidding, more games and discards tried after taking the skat. A node budget per decision bounds the worst case
 * (about 13 million nodes, some 5 s on the table PC). Still bounded by counts, never by the clock.
 */
export const EXPERT: Tuning = {
  ...TUNING,
  playSamples: [0, 120, 120, 120, 120, 96, 84, 66, 48, 42, 36],
  oversample: 4,
  playNodes: 600_000,
  playBudget: 12_000_000,
  bidSamples: 40,
  declareSamples: 28,
  bidNodes: 120_000,
  bidBudget: 15_000_000,
  bidGames: 3,
  declareGames: 4,
  declareAway: 3,
  declareFirst: 6,
  declareKeep: 3,
};

// ---------- random numbers ----------

function hashOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
const pick = (n: number, random: () => number) => Math.min(n - 1, Math.floor(random() * n));

// ---------- dealing the unseen cards ----------

interface Slot {
  /** Cards this slot must get. */
  need: number;
  /** Categories (a suit, or "trump") it cannot hold: its player did not follow them. */
  voids: Set<string>;
}

/**
 * One deal of `cards` into `slots` that respects the voids: each card goes to a slot that may hold it, chosen in
 * proportion to the room left. Tries again on a dead end; null if no deal was found.
 */
export function dealInto(cards: Card[], slots: Slot[], game: GameType, random: () => number): Card[][] | null {
  for (let attempt = 0; attempt < 40; attempt++) {
    const order = [...cards];
    for (let i = order.length - 1; i > 0; i--) {
      const j = pick(i + 1, random);
      [order[i], order[j]] = [order[j], order[i]];
    }
    // the most constrained cards first, so a void does not leave a card without a place
    const allowed = order.map((c) => slots.map((s) => !s.voids.has(follows(c, game))));
    const idx = order.map((_, i) => i).sort((a, b) => allowed[a].filter(Boolean).length - allowed[b].filter(Boolean).length);
    const room = slots.map((s) => s.need);
    const out: Card[][] = slots.map(() => []);
    let ok = true;
    for (const i of idx) {
      let total = 0;
      for (let k = 0; k < slots.length; k++) if (allowed[i][k]) total += room[k];
      if (!total) {
        ok = false;
        break;
      }
      let r = random() * total;
      let k = 0;
      for (; k < slots.length; k++) {
        if (!allowed[i][k]) continue;
        r -= room[k];
        if (r < 0) break;
      }
      if (k >= slots.length) k = slots.findLastIndex((_, j) => allowed[i][j] && room[j] > 0);
      out[k].push(order[i]);
      room[k]--;
    }
    if (ok) return out;
  }
  return null;
}

/** What a seat knows during the card play, from its view. */
interface Knowledge {
  game: GameType;
  me: number;
  /** Positions 0, 1, 2 (forehand, middlehand, rearhand) by seat. */
  index: Record<number, number>;
  declarer: number;
  /** Cards each position still holds, where known (mine; the declarer's in Ouvert). */
  known: (Card[] | null)[];
  need: number[];
  voids: Set<string>[];
  /** The skat, when known (a declarer who took it); else 2 cards to deal. */
  skat: Card[] | null;
  unseen: Card[];
  played: Card[][];
  declPoints: number;
  declTricks: number;
}

function knowledge(v: SeatView): Knowledge {
  const c = v.contract!;
  const game = c.game;
  const index: Record<number, number> = {};
  v.active.forEach((s, i) => (index[s] = i));
  const me = index[v.seat!];
  const declarer = index[v.declarer!];
  const played: Card[][] = [[], [], []];
  for (const p of v.played) played[index[p.seat]].push(p.card);
  const voids = [new Set<string>(), new Set<string>(), new Set<string>()];
  const done = v.played.length - v.trick.length;
  let declPoints = 0, declTricks = 0;
  for (let i = 0; i < v.played.length; i += 3) {
    const t = v.played.slice(i, i + 3);
    const led = follows(t[0].card, game);
    for (const p of t.slice(1)) if (follows(p.card, game) !== led) voids[index[p.seat]].add(led);
    if (i + 3 <= done) {
      const w = t[trickWinner(t.map((x) => x.card), game)].seat;
      if (index[w] === declarer) (declPoints += cardPoints(t.map((x) => x.card))), declTricks++;
    }
  }
  const known: (Card[] | null)[] = [null, null, null];
  known[me] = [...v.hand];
  if (v.open && me !== declarer) known[declarer] = [...v.open];
  const skat = me === declarer && v.tookSkat && v.skat ? [...v.skat] : null;
  const seen = new Set<Card>([...v.hand, ...v.played.map((p) => p.card), ...(skat ?? []), ...(known[declarer] && me !== declarer ? known[declarer]! : [])]);
  const unseen = deck().filter((x) => !seen.has(x));
  const need = [0, 1, 2].map((i) => 10 - played[i].length);
  return { game, me, index, declarer, known, need, voids, skat, unseen, played, declPoints, declTricks };
}

interface Sample {
  hands: Card[][];
  skat: Card[];
}

/** Bid values each seat said or held in this deal's bidding. */
function bidsBySeat(v: SeatView): Record<number, number> {
  const out: Record<number, number> = {};
  let bid = 0;
  for (const call of v.bidding?.calls ?? []) {
    if (typeof call.said === "number") bid = call.said;
    if (call.said !== "pass") out[call.seat] = Math.max(out[call.seat] ?? 0, bid);
  }
  return out;
}

/** How well a deal fits the bidding and the announced game (1: fully; less: unlikely). */
function plausibility(v: SeatView, k: Knowledge, s: Sample, bids: Record<number, number>): number {
  const c = v.contract!;
  let w = 1;
  for (let i = 0; i < 3; i++) {
    if (i === k.me) continue;
    const seat = v.active[i];
    if (i === k.declarer) {
      if (c.game === "null") continue;
      const kept = [...s.hands[i], ...k.played[i]];
      const twelve = [...kept, ...s.skat];
      const base = BASE[c.game];
      const level = 1 + matadors(twelve, c.game).n + (c.hand ? 1 : 0) + (c.schneider ? 2 : 0) + (c.schwarz ? 2 : 0) + (c.ouvert ? 1 : 0);
      // A declarer's game normally reaches the bid; one level more is a hope for Schneider.
      if (base * level < v.bid) w *= base * (level + 1) >= v.bid ? 0.35 : 0.08;
      const trumps = kept.filter((x) => isTrump(x, c.game)).length;
      if (c.game === "grand") {
        if (kept.filter((x) => rankOf(x) === "J").length <= 1) w *= 0.5;
      } else if (trumps <= 3) w *= 0.3;
      else if (trumps === 4) w *= 0.7;
    } else if ((bids[seat] ?? 0) >= 18) {
      // A defender who bid: their ten cards were worth about that much.
      const ten = [...s.hands[i], ...k.played[i]];
      if (bidLimit(ten) < bids[seat] * 0.85) w *= 0.5;
    }
  }
  return w;
}

/** n deals that fit the view, drawn from `random`, chosen in proportion to how well they fit the bidding. */
export function sampleDeals(v: SeatView, n: number, random: () => number, t: Tuning = TUNING): Sample[] {
  const k = knowledge(v);
  const slots: Slot[] = [];
  const where: number[] = [];
  for (let i = 0; i < 3; i++)
    if (!k.known[i]) {
      slots.push({ need: k.need[i], voids: k.voids[i] });
      where.push(i);
    }
  if (!k.skat) slots.push({ need: 2, voids: new Set() });
  const bids = bidsBySeat(v);
  const pool: { s: Sample; w: number }[] = [];
  const want = n * t.oversample;
  for (let i = 0; i < want; i++) {
    const d = dealInto(k.unseen, slots, k.game, random);
    if (!d) break;
    const hands = [0, 1, 2].map((i) => (k.known[i] ? [...k.known[i]!] : d[where.indexOf(i)]));
    const s: Sample = { hands, skat: k.skat ? [...k.skat] : d[slots.length - 1] };
    pool.push({ s, w: plausibility(v, k, s, bids) });
  }
  if (!pool.length) return [];
  // systematic resampling by weight
  const total = pool.reduce((a, p) => a + p.w, 0);
  const out: Sample[] = [];
  const step = total / n;
  let u = random() * step, acc = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const target = u + i * step;
    while (j < pool.length - 1 && acc + pool[j].w <= target) acc += pool[j++].w;
    out.push(pool[j].s);
  }
  return out;
}

// ---------- card play ----------

const solver = new Solver();
/** Search nodes so far (all decisions; the benchmark reads the difference). */
export const searchNodes = () => solver.nodes;

/** The goals of a contract for the solver: the objective, the main target, and lesser ones. */
function goals(c: Contract): { objective: number; targets: number[]; weights: number[] } {
  if (c.game === "null") return { objective: OBJ_POINTS, targets: [1], weights: [1] };
  if (c.schwarz || c.ouvert) return { objective: OBJ_TRICKS, targets: [10], weights: [1] };
  if (c.schneider) return { objective: OBJ_POINTS, targets: [90, 61], weights: [1, 0.1] };
  return { objective: OBJ_POINTS, targets: [61, 90, 31], weights: [1, 0.15, 0.15] };
}

/** The value of each legal card summed over the deals, from the seat's side (higher is better). */
export function cardScores(v: SeatView, random: () => number, t: Tuning = TUNING): { scores: Map<Card, number>; solved: number } {
  const k = knowledge(v);
  const c = v.contract!;
  const n = t.playSamples[Math.min(10, v.hand.length)];
  const deals = sampleDeals(v, n, random, t);
  const g = goals(c);
  const scores = new Map<Card, number>(v.legal.map((x) => [x, 0]));
  const sign = k.me === k.declarer ? 1 : -1;
  const leader = k.index[v.leader!];
  const trick = v.trick.map((x) => cardIndex(x.card));
  let solved = 0;
  solver.reset();
  const stop = solver.nodes + t.playBudget;
  for (const s of deals) {
    if (solver.nodes >= stop) break;
    const base = g.objective === OBJ_TRICKS ? k.declTricks : k.declPoints + cardPoints(s.skat);
    const pos: Position = { hands: s.hands.map(maskOf) as [number, number, number], trick, leader, declarer: k.declarer, game: gameIndex(c.game), base, objective: g.objective };
    solver.nodeLimit = solver.nodes + t.playNodes;
    let r: Map<number, number[]>;
    try {
      r = solver.moveThresholds(pos, g.targets);
    } catch (e) {
      if (e instanceof NodeLimit) continue;
      throw e;
    }
    solved++;
    for (const card of v.legal) {
      const a = r.get(cardIndex(card));
      if (!a) continue;
      let u = 0;
      for (let i = 0; i < a.length; i++) u += a[i] * g.weights[i];
      scores.set(card, scores.get(card)! + sign * u);
    }
  }
  solver.nodeLimit = Infinity;
  return { scores, solved };
}

function chooseCard(v: SeatView, ctx: AgentContext, t: Tuning): Card {
  if (v.legal.length === 1) return v.legal[0];
  const fallback = (AGENTS.heuristic.choose(v, ctx)?.payload as { card: Card }).card;
  const { scores, solved } = cardScores(v, () => ctx.random(), t);
  if (!solved) return fallback;
  let best = -Infinity;
  for (const s of scores.values()) best = Math.max(best, s);
  const tied = v.legal.filter((c) => scores.get(c)! >= best - 1e-9);
  // Ties (often: every card wins, or none does) go to the rules of thumb.
  return tied.includes(fallback) ? fallback : tied[0];
}

// ---------- valuing a hand: bidding, Hand or skat ----------

/** A game the player could announce, with its double-dummy results over the deals. */
export interface Option {
  game: GameType;
  hand: boolean;
  ouvert: boolean;
  schneider: boolean;
  schwarz: boolean;
  /** Per deal: 1 won, 0 lost, 0.5 not solved within the node limit. */
  wins: number[];
  /** Per deal: the game's value if won. */
  values: number[];
  discard?: Card[];
}

/** The expected Seeger-Fabian score of an option at a bid (overbid: lost at the smallest multiple reaching it). */
export function expected(o: Option, bid: number): number {
  if (o.game === "null" && o.values[0] < bid) return -Infinity;
  let sum = 0;
  for (let i = 0; i < o.wins.length; i++) {
    const value = o.values[i];
    if (value < bid) {
      const base = o.game === "null" ? value : BASE[o.game as Trumpish];
      sum += -(2 * base * Math.ceil(bid / base) + 50);
      continue;
    }
    sum += o.wins[i] * (value + 50) - (1 - o.wins[i]) * (2 * value + 50);
  }
  return sum / Math.max(1, o.wins.length);
}

/** How far a hand's strength for `g` is above what the basic player needs to play it (agent.ts's thresholds). */
const marginOf = (cards: Card[], g: Trumpish) => strengthOf(cards, g) - thresholdOf(g);

/** The two cards to put away for a game (no jacks; points put away count, trumps put away are lost). */
export function discardFor(twelve: Card[], g: GameType, limit = 1): Card[][] {
  if (g === "null") return [bestNullDiscard(twelve).discard];
  const found: { away: Card[]; score: number }[] = [];
  for (let i = 0; i < twelve.length; i++)
    for (let j = i + 1; j < twelve.length; j++) {
      const away = [twelve[i], twelve[j]];
      if (away.some((c) => rankOf(c) === "J")) continue;
      const rest = twelve.filter((_, x) => x !== i && x !== j);
      found.push({ away, score: marginOf(rest, g) + cardPoints(away) * 0.04 - away.filter((c) => isTrump(c, g)).length * 0.5 });
    }
  found.sort((a, b) => b.score - a.score);
  return found.slice(0, limit).map((f) => f.away);
}

/** Where the current valuation's node budget ends (bidBudget; set by valueHand and the announcing). */
let budgetEnd = Infinity;
const startBudget = (t: Tuning) => (budgetEnd = solver.nodes + t.bidBudget);

function solveWin(pos: Position, target: number, nodes: number): number {
  if (solver.nodes >= budgetEnd) return 0.5;
  solver.nodeLimit = solver.nodes + nodes;
  try {
    return solver.reaches(pos, target) ? 1 : 0;
  } catch (e) {
    if (e instanceof NodeLimit) return 0.5;
    throw e;
  } finally {
    solver.nodeLimit = Infinity;
  }
}

/** Deals of the 22 cards a bidder cannot see: the two other hands and the skat. */
function biddingDeals(hand: Card[], n: number, random: () => number): { others: Card[][]; skat: Card[] }[] {
  const mine = new Set(hand);
  const rest = deck().filter((c) => !mine.has(c));
  const out = [];
  for (let t = 0; t < n; t++) {
    const d = [...rest];
    for (let i = d.length - 1; i > 0; i--) {
      const j = pick(i + 1, random);
      [d[i], d[j]] = [d[j], d[i]];
    }
    out.push({ others: [d.slice(0, 10), d.slice(10, 20)], skat: d.slice(20, 22) });
  }
  return out;
}

const handPositions = (me: number, mine: Card[], others: Card[][]): [number, number, number] => {
  const hands: Card[][] = [];
  let o = 0;
  for (let i = 0; i < 3; i++) hands.push(i === me ? mine : others[o++]);
  return hands.map(maskOf) as [number, number, number];
};

const cache = new Map<string, Option[]>();

/**
 * The games ten cards could be played as, from position `me` (0 forehand … 2 rearhand), each played out
 * double-dummy on the same deals: the best trump games with the skat taken (the skat dealt, two cards put away), the
 * best one as a Hand game, and Null. The deals come from a stream seeded by the hand and position, so the answer is
 * the same at every bid and is cached. `progress` (the phone's bid hint, E-068) hears of every deal solved.
 */
export function valueHand(hand: Card[], me: number, t: Tuning = TUNING, progress?: (done: number, total: number) => void): Option[] {
  const key = `${[...hand].sort().join("")}:${me}`;
  const slot = `${t.bidSamples}/${t.bidNodes}/${t.bidGames}:${key}`;
  const hit = cache.get(slot);
  if (hit) return hit;
  const random = createRng(hashOf(key)); // the SDK's mulberry32, for the streams seeded from a hand
  const deals = biddingDeals(hand, t.bidSamples, random);
  const ranked = TRUMP_GAMES.map((g) => ({ g, m: marginOf(hand, g) })).sort((a, b) => b.m - a.m);
  const options: Option[] = [];
  const risk = nullRisk(hand);
  const games = ranked.slice(0, t.bidGames).filter((x) => x.m >= -3).length + (ranked[0].m >= 0.5 ? 1 : 0) + (risk <= 6 ? 1 : 0) + (risk <= 2 ? 1 : 0);
  let done = 0;
  const total = games * deals.length;
  const solved = (w: number) => (progress?.(++done, total), w);
  solver.reset();
  startBudget(t);
  for (const { g, m } of ranked.slice(0, t.bidGames)) {
    if (m < -3) continue;
    const pickup: Option = { game: g, hand: false, ouvert: false, schneider: false, schwarz: false, wins: [], values: [] };
    for (const d of deals) {
      const twelve = [...hand, ...d.skat];
      const away = discardFor(twelve, g)[0];
      const kept = twelve.filter((c) => !away.includes(c));
      const pos: Position = { hands: handPositions(me, kept, d.others), leader: 0, declarer: me, game: gameIndex(g), base: cardPoints(away) };
      pickup.wins.push(solved(solveWin(pos, 61, t.bidNodes)));
      pickup.values.push(BASE[g] * (1 + matadors(twelve, g).n));
    }
    options.push(pickup);
  }
  const top = ranked[0];
  if (top.m >= 0.5) {
    const g = top.g;
    const o: Option = { game: g, hand: true, ouvert: false, schneider: false, schwarz: false, wins: [], values: [] };
    for (const d of deals) {
      const pos: Position = { hands: handPositions(me, hand, d.others), leader: 0, declarer: me, game: gameIndex(g), base: cardPoints(d.skat) };
      o.wins.push(solved(solveWin(pos, 61, t.bidNodes)));
      o.values.push(BASE[g] * (2 + matadors([...hand, ...d.skat], g).n));
    }
    options.push(o);
  }
  if (risk <= 6) {
    const pickup: Option = { game: "null", hand: false, ouvert: false, schneider: false, schwarz: false, wins: [], values: [] };
    for (const d of deals) {
      const twelve = [...hand, ...d.skat];
      const away = discardFor(twelve, "null")[0];
      const kept = twelve.filter((c) => !away.includes(c));
      pickup.wins.push(solved(solveWin({ hands: handPositions(me, kept, d.others), leader: 0, declarer: me, game: gameIndex("null") }, 1, t.bidNodes)));
      pickup.values.push(nullValue(false, false));
    }
    options.push(pickup);
    if (risk <= 2) {
      const o: Option = { game: "null", hand: true, ouvert: false, schneider: false, schwarz: false, wins: [], values: [] };
      for (const d of deals) {
        o.wins.push(solved(solveWin({ hands: handPositions(me, hand, d.others), leader: 0, declarer: me, game: gameIndex("null") }, 1, t.bidNodes)));
        o.values.push(nullValue(true, false));
      }
      options.push(o);
    }
  }
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  cache.set(slot, options);
  return options;
}

/** The best expected score of the hand at a bid, with or without the skat. */
export function bestAt(options: Option[], bid: number, hand?: boolean): number {
  let best = -Infinity;
  for (const o of options) if (hand === undefined || o.hand === hand) best = Math.max(best, expected(o, bid));
  return best;
}

/** The highest bid worth playing (0: pass). */
export function strongLimit(hand: Card[], me: number, t: Tuning = TUNING): number {
  const options = valueHand(hand, me, t);
  let limit = 0;
  for (const b of BID_VALUES) {
    if (bestAt(options, b) >= t.bidMargin) limit = b;
    else if (b > 60) break;
  }
  return limit;
}

// ---------- announcing the game ----------

interface Declaration {
  game: GameType;
  discard?: Card[];
  ouvert?: boolean;
  schneider?: boolean;
  schwarz?: boolean;
}

/** Deals of the cards a declarer cannot see (the two other hands; in a Hand game the skat too). */
function declarerDeals(v: SeatView, n: number, random: () => number) {
  const mine = new Set(v.hand);
  const rest = deck().filter((c) => !mine.has(c));
  const out: { others: Card[][]; skat: Card[] }[] = [];
  for (let t = 0; t < n; t++) {
    const d = [...rest];
    for (let i = d.length - 1; i > 0; i--) {
      const j = pick(i + 1, random);
      [d[i], d[j]] = [d[j], d[i]];
    }
    out.push({ others: [d.slice(0, 10), d.slice(10, 20)], skat: d.slice(20) });
  }
  return out;
}

/** After taking the skat: the best game and the two cards to put away, by playing the candidates out on deals. */
export function strongDeclareWithSkat(v: SeatView, random: () => number, t: Tuning = TUNING): Declaration {
  const twelve = v.hand;
  const me = v.active.indexOf(v.seat!);
  const bid = v.bid;
  const deals = declarerDeals(v, t.declareSamples, random);
  const candidates: Option[] = [];
  const ranked = TRUMP_GAMES.map((g) => ({ g, away: discardFor(twelve, g, Math.max(3, t.declareAway)) }))
    .map((x) => ({ ...x, m: marginOf(twelve.filter((c) => !x.away[0].includes(c)), x.g) }))
    .sort((a, b) => b.m - a.m);
  solver.reset();
  startBudget(t);
  const nodes = t.bidNodes;
  // Successive halving: every candidate on the first few deals, the best two on all of them.
  const play = (o: Option, from: number, to: number) => {
    const kept = twelve.filter((c) => !o.discard!.includes(c));
    const g = o.game as Trumpish;
    const value = BASE[g] * (1 + matadors(twelve, g).n);
    for (const d of deals.slice(from, to)) {
      const pos: Position = { hands: handPositions(me, kept, d.others), leader: 0, declarer: me, game: gameIndex(g), base: cardPoints(o.discard!) };
      const win = solveWin(pos, 61, nodes);
      // Schneider adds a level to a won game, and may lift it to the bid.
      const schneider = win === 1 ? solveWin(pos, 90, nodes) : 0;
      o.wins.push(win);
      o.values.push(value + (schneider === 1 ? BASE[g] : 0));
    }
  };
  const first = Math.min(t.declareFirst, deals.length);
  for (const { g, away: aways } of ranked.slice(0, t.declareGames))
    for (const away of aways.slice(0, t.declareAway)) {
      const o: Option = { game: g, hand: false, ouvert: false, schneider: false, schwarz: false, wins: [], values: [], discard: away };
      play(o, 0, first);
      candidates.push(o);
    }
  candidates.sort((a, b) => expected(b, bid) - expected(a, bid));
  candidates.splice(t.declareKeep);
  for (const o of candidates) play(o, first, deals.length);
  const nd = bestNullDiscard(twelve);
  if (nd.risk <= 4) {
    const kept = twelve.filter((c) => !nd.discard.includes(c));
    const wins = deals.map((d) => solveWin({ hands: handPositions(me, kept, d.others), leader: 0, declarer: me, game: gameIndex("null") }, 1, nodes));
    const p = wins.reduce((a, b) => a + b, 0) / wins.length;
    candidates.push({ game: "null", hand: false, ouvert: false, schneider: false, schwarz: false, wins, values: wins.map(() => nullValue(false, false)), discard: nd.discard });
    // Double-dummy Null is Null Ouvert: open only when it is very likely.
    if (p >= t.announce) candidates.push({ game: "null", hand: false, ouvert: true, schneider: false, schwarz: false, wins, values: wins.map(() => nullValue(false, true)), discard: nd.discard });
  }
  let best = candidates[0], score = -Infinity;
  for (const o of candidates) {
    const e = expected(o, bid);
    if (e > score) (score = e), (best = o);
  }
  if (!best || score === -Infinity) {
    // Only a Null worth less than the bid: a trump game instead (it may still win).
    const g = ranked[0].g;
    return { game: g, discard: ranked[0].away[0] };
  }
  return { game: best.game, discard: best.discard, ...(best.ouvert ? { ouvert: true } : {}) };
}

/** A Hand game: the game and announcements with the best expected score on deals of the other hands and the skat. */
export function strongDeclareHand(v: SeatView, random: () => number, t: Tuning = TUNING): Declaration {
  const hand = v.hand;
  const me = v.active.indexOf(v.seat!);
  const bid = v.bid;
  const deals = declarerDeals(v, t.declareSamples, random);
  const ranked = TRUMP_GAMES.map((g) => ({ g, m: marginOf(hand, g) })).sort((a, b) => b.m - a.m);
  const candidates: Option[] = [];
  const nodes = t.bidNodes;
  solver.reset();
  startBudget(t);
  for (const { g } of ranked.slice(0, t.bidGames)) {
    const plain: Option = { game: g, hand: true, ouvert: false, schneider: false, schwarz: false, wins: [], values: [] };
    const sn: Option = { ...plain, schneider: true, wins: [], values: [] };
    const sw: Option = { ...plain, schneider: true, schwarz: true, wins: [], values: [] };
    const ov: Option = { ...plain, ouvert: true, schneider: true, schwarz: true, wins: [], values: [] };
    for (const d of deals) {
      const level = 2 + matadors([...hand, ...d.skat], g).n;
      const pos: Position = { hands: handPositions(me, hand, d.others), leader: 0, declarer: me, game: gameIndex(g), base: cardPoints(d.skat) };
      const win = solveWin(pos, 61, nodes);
      const s90 = win === 1 ? solveWin(pos, 90, nodes) : 0;
      const all = s90 === 1 ? solveWin({ ...pos, base: 0, objective: OBJ_TRICKS }, 10, nodes) : 0;
      plain.wins.push(win);
      plain.values.push(BASE[g] * (level + (s90 === 1 ? 1 : 0) + (all === 1 ? 1 : 0)));
      sn.wins.push(s90);
      sn.values.push(BASE[g] * (level + 2 + (all === 1 ? 1 : 0)));
      sw.wins.push(all);
      sw.values.push(BASE[g] * (level + 4));
      ov.wins.push(all);
      ov.values.push(BASE[g] * (level + 5));
    }
    candidates.push(plain);
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    if (mean(sn.wins) >= t.announce) candidates.push(sn);
    if (mean(sw.wins) >= t.announce) candidates.push(sw);
    // Double-dummy is open play: Ouvert only when Schwarz is (all but) certain.
    if (mean(ov.wins) >= Math.max(t.announce, 0.97)) candidates.push(ov);
  }
  const risk = nullRisk(hand);
  if (risk <= 6) {
    const wins = deals.map((d) => solveWin({ hands: handPositions(me, hand, d.others), leader: 0, declarer: me, game: gameIndex("null") }, 1, nodes));
    const p = wins.reduce((a, b) => a + b, 0) / wins.length;
    candidates.push({ game: "null", hand: true, ouvert: false, schneider: false, schwarz: false, wins, values: wins.map(() => nullValue(true, false)) });
    if (p >= t.announce) candidates.push({ game: "null", hand: true, ouvert: true, schneider: false, schwarz: false, wins, values: wins.map(() => nullValue(true, true)) });
  }
  let best: Option | null = null, score = -Infinity;
  for (const o of candidates) {
    const e = expected(o, bid);
    if (e > score) (score = e), (best = o);
  }
  if (!best) return { game: ranked[0].g };
  const d: Declaration = { game: best.game };
  if (best.ouvert) d.ouvert = true;
  if (best.game !== "null" && !best.ouvert) {
    if (best.schwarz) d.schwarz = true;
    if (best.schneider) d.schneider = true;
  }
  return d;
}

// ---------- the player ----------

/** A PIMC player with the given knobs. */
export function pimcAgent(id: string, t: Tuning): Agent {
  return {
    id,
    choose(v, ctx) {
      if (!v.myTurn || v.seat === null) return null;
      const me = v.active.indexOf(v.seat);
      switch (v.phase) {
        case "bidding": {
          const b = v.bidding!;
          const limit = strongLimit(v.hand, me, t);
          if (b.awaiting === "answer") return b.bid <= limit ? { name: "hold" } : { name: "pass" };
          if (b.stage === 3) return limit >= 18 ? { name: "bid", payload: { value: 18 } } : { name: "pass" };
          const next = v.nextBid;
          return next !== null && next <= limit ? { name: "bid", payload: { value: next } } : { name: "pass" };
        }
        case "skat": {
          const options = valueHand(v.hand, me, t);
          const hand = bestAt(options, v.bid, true), pickup = bestAt(options, v.bid, false);
          return { name: hand > pickup + t.handMargin ? "hand" : "pickup" };
        }
        case "declare": {
          const random = () => ctx.random();
          const d = v.tookSkat ? strongDeclareWithSkat(v, random, t) : strongDeclareHand(v, random, t);
          return { name: "declare", payload: d } as Intent;
        }
        case "playing":
          return { name: "play", payload: { card: chooseCard(v, ctx, t) } };
      }
      return null;
    },
  };
}

export const strong: Agent = pimcAgent("strong", TUNING);
export const expert: Agent = pimcAgent("expert", EXPERT);
