// Skat's bid hint (E-068, setting *Bid hint on the phone*): a suggested bid for one player's own cards and position,
// with how it comes together. It runs on that player's phone only (bundled into assets/hint.js by
// scripts/build-skat-hint.ts) and reads only the seat's view: the hand, the position, the bidding. Nothing of it is
// sent to the table, logged or shown to anyone else.
//
// - The Basic hint is the basic AI player's reckoning (agent.ts: plans(), bidLimit(), wantsHand()), step by step: the
//   game, the trumps, the matadors, the value (base × level), the hand's strength against what the game needs and how
//   that strength adds up, and why the other games are out. Instant.
// - The Strong AI's view is the strong player's valuation (pimc.ts: valueHand()): every candidate game played out
//   double-dummy on 16 deals of the unseen cards, seeded from the hand and position (so the same every time), with its
//   win chance, its expected list score at the bid in question, and how far it would bid. It takes a few seconds, so
//   the phone runs it in a Web Worker (assets/hint-worker.js); explainStrong() turns its result into words at any bid.
//
// Cards are written as [cJ] in the texts; the phone draws them as small coloured cards.
import { BASE, BID_VALUES, matadors, nextBid, rankOf, SUITS, suitOf, trumpOrder, type Card, type GameType, type SeatView, type Suit } from "../skat.ts";
import { bestNullDiscard, GRAND_JACK, JACK_VALUE, nullRisk, plans, strengthOf, THRESHOLD, thresholdOf, wantsHand, type Plan } from "./agent.ts";
import { bestAt, expected, TUNING, valueHand, type Option } from "./pimc.ts";

type Trumpish = Exclude<GameType, "null">;
const TRUMP_GAMES: Trumpish[] = [...SUITS, "grand"];
const GAME_WORD: Record<GameType, string> = { c: "Clubs", s: "Spades", h: "Hearts", d: "Diamonds", grand: "Grand", null: "Null" };
const SUIT_LOWER: Record<Suit, string> = { c: "clubs", s: "spades", h: "hearts", d: "diamonds" };
const SUIT_ONE: Record<Suit, string> = { c: "club", s: "spade", h: "heart", d: "diamond" };
/** "1 heart", "3 hearts". */
const suitCards = (n: number, x: Suit) => plural(n, SUIT_ONE[x], SUIT_LOWER[x]);

/** A number as people write it: at most two decimals, no trailing zeros, a real minus sign. */
export const num = (x: number) => {
  const r = Math.round(x * 100) / 100;
  return r < 0 ? `−${-r}` : `${r}`;
};
const signed = (x: number) => (x > 0 ? `+${Math.round(x)}` : x < 0 ? `−${Math.round(-x)}` : "0");
const cards = (cs: Card[]) => cs.map((c) => `[${c}]`).join(" ");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Hearts", "Grand Hand", "Null Ouvert Hand". */
export function gameName(game: GameType, hand: boolean, ouvert = false): string {
  return [GAME_WORD[game], ouvert ? "Ouvert" : "", hand ? "Hand" : ""].filter(Boolean).join(" ");
}

// ---------- the basic reckoning ----------

/** One part of a hand's strength: what it is and what it adds. */
export interface Part {
  what: string;
  value: number;
}

/**
 * How a hand's strength for `g` adds up, part by part, exactly as agent.ts's suitStrength() and grandStrength() count
 * it (a test holds the sums equal): the trumps, the side suits, and the penalties.
 */
export function strengthParts(hand: Card[], g: Trumpish): Part[] {
  const out: Part[] = [];
  const add = (what: string, value: number) => value && out.push({ what, value });
  if (g === "grand") {
    const jacks = trumpOrder("grand").filter((c) => hand.includes(c));
    for (const j of jacks) add(`[${j}]`, GRAND_JACK[j]);
    if (jacks.length <= 1) add(jacks.length ? "only one jack" : "no jack", -2);
    if (!hand.includes("cJ") && !hand.includes("sJ")) add("neither [cJ] nor [sJ]", -1);
    for (const x of SUITS) {
      const side = hand.filter((c) => suitOf(c) === x && rankOf(c) !== "J");
      const ranks = side.map(rankOf);
      if (!side.length) continue;
      const a = ranks.includes("A"), t = ranks.includes("T");
      if (a) add(`[${x}A]`, 1.6);
      if (t) add(`[${x}T]${a ? "" : side.length >= 3 ? " (guarded)" : ""}`, a ? 1.3 : side.length >= 3 ? 0.4 : 0);
      if (a && t) {
        if (ranks.includes("K")) add(`[${x}K] with ace and ten`, 0.6);
        add(`${side.length - 3} more ${side.length - 3 === 1 ? SUIT_ONE[x] : SUIT_LOWER[x]} behind ace and ten`, Math.max(0, side.length - 3) * 0.7);
      }
      if (!a && side.length >= 2) add(`${suitCards(side.length, x)} without the ace`, -0.4);
    }
    return out;
  }
  const order = trumpOrder(g);
  const trumps = hand.filter((c) => rankOf(c) === "J" || suitOf(c) === g).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const c of trumps) {
    const r = rankOf(c);
    add(`[${c}]`, r === "J" ? JACK_VALUE[c] : r === "A" ? 1.5 : r === "T" ? 1.25 : r === "K" || r === "Q" ? 1.0 : 0.9);
  }
  for (const x of SUITS) {
    if (x === g) continue;
    const side = hand.filter((c) => suitOf(c) === x && rankOf(c) !== "J");
    if (!side.length) {
      if (trumps.length >= 5) add(`no ${SUIT_LOWER[x]} (you can trump them)`, 0.6);
      continue;
    }
    const a = side.some((c) => rankOf(c) === "A"), t = side.some((c) => rankOf(c) === "T");
    if (a) add(`[${x}A]`, 1.25);
    if (t) add(`[${x}T]${a ? "" : side.length >= 3 ? " (guarded)" : " (unguarded)"}`, a ? 0.9 : side.length >= 3 ? 0.4 : 0.1);
    if (a && t && side.some((c) => rankOf(c) === "K")) add(`[${x}K] with ace and ten`, 0.3);
    if (side.length === 1 && !a && trumps.length >= 5) add(`a single ${SUIT_ONE[x]} (soon void)`, 0.25);
    if (side.length >= 3 && !a) add(`${suitCards(side.length, x)} without the ace`, -0.3);
  }
  if (trumps.length <= 4) add(`only ${plural(trumps.length, "trump")}`, -(5 - trumps.length) * 0.8);
  return out;
}

/** "with 2 ([cJ] [sJ]; [hJ] missing)" or "without 1 ([cJ] missing)". */
export function matadorWords(hand: Card[], g: Trumpish): { text: string; with: boolean; n: number } {
  const m = matadors(hand, g);
  const order = trumpOrder(g);
  const run = order.slice(0, m.n);
  const next = order[m.n];
  if (m.with) return { ...m, text: `with ${m.n} (${cards(run)}${next ? `; ${cards([next])} missing` : ", every trump"})` };
  return { ...m, text: `without ${m.n} (${cards(run)} missing${next ? `; your highest trump is ${cards([next])}` : ""})` };
}

/** The cards that make Null risky (too high to duck in their suit), with nullRisk()'s count. */
export function nullDanger(hand: Card[]): { risk: number; cards: Card[] } {
  const RANK: Record<string, number> = { "7": 0, "8": 1, "9": 2, T: 3, J: 4, Q: 5, K: 6, A: 7 };
  const bad: Card[] = [];
  for (const x of SUITS) {
    const mine = hand.filter((c) => suitOf(c) === x).sort((a, b) => RANK[rankOf(a)] - RANK[rankOf(b)]);
    mine.forEach((c, i) => RANK[rankOf(c)] - 2 * i > 0 && bad.push(c));
  }
  return { risk: nullRisk(hand), cards: bad };
}

export interface BasicHint {
  /** The highest bid the basic player would go to (0: pass), and the game it counts on. */
  limit: number;
  plan: { game: GameType; hand: boolean; ouvert: boolean; name: string } | null;
  /** What to do now, in a few words ("Bid 20", "Say yes to 18", "Pass", "Take the skat"). */
  now: string;
  headline: string;
  /** How the suggestion comes together, step by step. */
  steps: string[];
  /** Why the other games are out (or worth less). */
  others: string[];
}

/** The basic player's plan with the highest limit, as bidLimit() counts it (the first of equals). */
function bestPlan(ps: Plan[]): Plan | null {
  let best: Plan | null = null;
  for (const p of ps) if (!best || p.limit > best.limit) best = p;
  return best;
}

const spare = (margin: number) =>
  margin >= THRESHOLD.hand
    ? `${num(margin)} to spare, strong enough for Hand (Hand needs ${num(THRESHOLD.hand)} to spare)`
    : margin >= 1
      ? `${num(margin)} to spare, a solid game`
      : `${num(margin)} to spare, just enough`;

/** The bid in question for this seat now: the one to answer, the next one to say, or the bid won. */
export function bidInQuestion(v: SeatView): number {
  const b = v.bidding;
  if (v.phase !== "bidding" || !b) return v.bid || 18;
  if (b.stage === 3) return 18;
  if (b.awaiting === "answer" && v.turn === v.seat) return b.bid;
  return v.nextBid ?? nextBid(b.bid) ?? b.bid;
}

/** What the basic rules say to do now, at this limit (the basic player's bidding, agent.ts). */
function nowFor(v: SeatView, limit: number, playHand: boolean | null): string {
  const b = v.bidding;
  const mine = v.seat;
  if (v.phase === "skat") return playHand ? "Play Hand" : "Take the skat";
  if (!b) return "";
  if (b.passed.includes(mine as number)) return "You have passed";
  if (v.turn !== mine) return limit ? `When it's your turn: go up to ${limit}` : "When it's your turn: pass";
  if (b.awaiting === "answer") return b.bid <= limit ? `Say yes to ${b.bid}` : "Pass";
  if (b.stage === 3) return limit >= 18 ? "Play at 18" : "Pass";
  const next = v.nextBid;
  return next !== null && next <= limit ? `Bid ${next}` : "Pass";
}

/** The basic hint for this seat's view: its own ten cards, the bidding (and, deciding on the skat, the bid won). */
export function basicHint(v: SeatView): BasicHint {
  const hand = v.hand;
  const ps = plans(hand);
  const best = bestPlan(ps);
  const limit = best?.limit ?? 0;
  const steps: string[] = [];
  const others: string[] = [];
  const ranked = TRUMP_GAMES.map((g) => ({ g, s: strengthOf(hand, g), need: thresholdOf(g) })).sort((a, b) => b.s - b.need - (a.s - a.need));
  const kind = (g: Trumpish) => (g === "grand" ? "a Grand" : "a Suit game");

  if (best && best.game !== "null") {
    const g = best.game as Trumpish;
    const s = strengthOf(hand, g);
    const trumps = trumpOrder(g).filter((c) => hand.includes(c));
    const jacks = trumps.filter((c) => rankOf(c) === "J");
    const suit = trumps.filter((c) => rankOf(c) !== "J");
    const m = matadorWords(hand, g);
    const level = 1 + m.n + (best.hand ? 1 : 0);
    steps.push(`Game: ${gameName(g, best.hand)}: of your games it is worth the most (strength ${num(s)}; ${kind(g)} needs ${num(thresholdOf(g))}).`);
    steps.push(
      g === "grand"
        ? `Trumps: only the jacks in a Grand, ${plural(jacks.length, "jack")}${jacks.length ? `: ${cards(jacks)}` : ""}.`
        : `Trumps: ${trumps.length}, ${plural(jacks.length, "jack")}${jacks.length ? ` ${cards(jacks)}` : ""} and ${suitCards(suit.length, g as Suit)}${suit.length ? ` ${cards(suit)}` : ""}.`,
    );
    steps.push(`Matadors: ${m.text}. The skat may change them; the hint counts your ten cards.`);
    steps.push(
      `Value: ${GAME_WORD[g]} ${BASE[g]} × (1 + ${m.n} matador${m.n === 1 ? "" : "s"}${best.hand ? " + 1 Hand" : ""}) = ${BASE[g]} × ${level} = ${BASE[g] * level}.`,
    );
    steps.push(`Strength ${num(s)} against the ${num(thresholdOf(g))} ${kind(g)} needs: ${spare(s - thresholdOf(g))}.`);
    const parts = strengthParts(hand, g);
    steps.push(`How the strength adds up: ${parts.map((p) => `${p.what} ${p.value > 0 ? "+" : ""}${num(p.value)}`).join(", ")} = ${num(s)}.`);
    if (!best.hand && s - thresholdOf(g) < THRESHOLD.hand) steps.push(`Hand: it would need ${num(THRESHOLD.hand)} to spare; take the skat.`);
  } else if (best) {
    const risk = nullRisk(hand);
    steps.push(`Game: ${gameName("null", best.hand, best.ouvert)}: your trump games are too weak, and your cards are low enough for Null.`);
    if (risk === 0) steps.push("Null: every suit can duck under any card led (its lowest cards are low enough): you can play without the skat.");
    else {
      const d = bestNullDiscard(hand);
      steps.push(`Null: ${cards(nullDanger(hand).cards)} could take a trick; take the skat and put away two (now: ${cards(d.discard)}) to make it safe.`);
    }
    steps.push(`Value: Null has fixed values: Null 23, Hand 35, Ouvert 46, Ouvert Hand 59. You can bid up to ${limit} (${gameName("null", best.hand, best.ouvert)}).`);
  } else {
    const top = ranked[0];
    steps.push(`No game is strong enough: your best is ${GAME_WORD[top.g]} with strength ${num(top.s)}, and ${kind(top.g)} needs ${num(top.need)}.`);
    const parts = strengthParts(hand, top.g);
    steps.push(`How the strength adds up for ${GAME_WORD[top.g]}: ${parts.map((p) => `${p.what} ${p.value > 0 ? "+" : ""}${num(p.value)}`).join(", ")} = ${num(top.s)}.`);
  }

  // Why the other games are out, or worth less.
  for (const { g, s, need } of ranked) {
    if (best ? best.game === g : g === ranked[0].g) continue;
    const m = matadors(hand, g).n;
    if (s < need) others.push(`${GAME_WORD[g]}: strength ${num(s)}, needs ${num(need)}: too weak.`);
    else others.push(`${GAME_WORD[g]}: playable (strength ${num(s)}), but worth ${BASE[g] * (1 + m)} (${BASE[g]} × ${1 + m}).`);
  }
  if (!best || best.game !== "null") {
    const n = nullDanger(hand);
    if (n.risk === 0) others.push("Null: safe even without the skat (Null Hand 35, Ouvert Hand 59), but worth less here.");
    else if (n.risk <= 2 && bestNullDiscard(hand).risk === 0) others.push(`Null (23): possible with the skat, putting away ${cards(bestNullDiscard(hand).discard)}; worth less here.`);
    else others.push(`Null: risky, ${cards(n.cards)} could take a trick.`);
  }

  if (best) steps.push(`So: you may bid up to ${limit}, the value of the game you can play. Bid step by step (18, 20, 22 …) and stop there.`);
  const playHand = v.phase === "skat" ? wantsHand(hand, v.bid) : null;
  if (v.phase === "skat") {
    const h = ps.filter((p) => p.hand && p.limit >= v.bid);
    steps.push(
      playHand
        ? `Hand or skat: Hand reaches your bid of ${v.bid} (${h.map((p) => `${gameName(p.game, true, p.ouvert)} ${p.limit}`).join(", ")}) and the hand is strong enough to do without the skat.`
        : h.length
          ? `Hand or skat: Hand would reach ${v.bid}, but the hand is not strong enough to do without the skat: take it.`
          : `Hand or skat: no Hand game reaches your bid of ${v.bid}: take the skat.`,
    );
  }
  const plan = best ? { game: best.game, hand: best.hand, ouvert: best.ouvert, name: gameName(best.game, best.hand, best.ouvert) } : null;
  return {
    limit,
    plan,
    now: nowFor(v, limit, playHand),
    headline: plan ? `Bid up to ${limit} with ${plan.name}` : "Pass: no game is strong enough",
    steps,
    others,
  };
}

// ---------- the strong player's view ----------

/** The strong AI's valuation of this seat's hand (slow: run it in a worker). Deterministic for a hand and position. */
export function strongOptions(v: SeatView, progress?: (done: number, total: number) => void): Option[] {
  return valueHand(v.hand, v.active.indexOf(v.seat!), TUNING, progress);
}

export interface StrongGame {
  name: string;
  game: GameType;
  hand: boolean;
  deals: number;
  won: number;
  /** Deals too deep to solve within the node limit (counted half). */
  unsure: number;
  /** The win chance (unsure deals counted half). */
  chance: number;
  /** The game's value: the most common, and the range over the deals (the skat can add matadors). */
  value: number;
  values: [number, number];
  /** The expected list score at the bid in question. */
  expected: number;
  /** The highest bid this game alone would stand (0: none); the expected score one bid higher. */
  limit: number;
  beyond: { bid: number; expected: number } | null;
  text: string;
}

export interface StrongHint {
  bid: number;
  games: StrongGame[];
  /** The highest bid the strong player would go to (strongLimit()), and with which game. */
  limit: number;
  best: string | null;
  now: string;
  method: string;
  /** Hand or skat, once this player has won the bidding. */
  skat: string | null;
  /** Why no game was played out at all (every trump game far too weak, Null too risky), or null. */
  none: string | null;
}

/** The highest bid where an option's expected score is still at least the margin, as strongLimit() scans. */
function optionLimit(o: Option): { limit: number; beyond: { bid: number; expected: number } | null } {
  let limit = 0;
  let beyond: { bid: number; expected: number } | null = null;
  for (const b of BID_VALUES) {
    const e = expected(o, b);
    if (e >= TUNING.bidMargin) ((limit = b), (beyond = null));
    else {
      if (!beyond) beyond = { bid: b, expected: e };
      if (b > 60) break;
    }
  }
  return { limit, beyond: limit ? beyond : null };
}

const mode = (xs: number[]) => {
  const n = new Map<number, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
};

/** The strong AI's view in words, at the bid in question, from strongOptions()'s result (quick: any bid, any time). */
export function explainStrong(v: SeatView, options: Option[]): StrongHint {
  const bid = bidInQuestion(v);
  const margin = TUNING.bidMargin;
  const games: StrongGame[] = options.map((o) => {
    const won = o.wins.filter((w) => w === 1).length;
    const unsure = o.wins.filter((w) => w === 0.5).length;
    const chance = o.wins.reduce((a, b) => a + b, 0) / Math.max(1, o.wins.length);
    const value = mode(o.values);
    const values: [number, number] = [Math.min(...o.values), Math.max(...o.values)];
    const e = expected(o, bid);
    const { limit, beyond } = optionLimit(o);
    const name = o.game === "null" ? gameName("null", o.hand) : o.hand ? gameName(o.game, true) : `${GAME_WORD[o.game]}, taking the skat`;
    const worth = values[0] === values[1] ? `worth ${value}` : `worth ${values[0]}–${values[1]} (the skat can add matadors)`;
    const exp = e === -Infinity ? `at ${bid} it can't be played (worth ${value}, less than the bid)` : `expected score at ${bid}: ${signed(e)}`;
    const how = limit
      ? `it would bid up to ${limit}${beyond ? `; at ${beyond.bid} the expected score (${beyond.expected === -Infinity ? "not playable" : signed(beyond.expected)}) falls below its safety margin of ${signed(margin)}` : ""}`
      : `not worth bidding: even at 18 the expected score is below ${signed(margin)}`;
    const text = `${name}: won on ${won} of ${o.wins.length} sample deals (${Math.round(chance * 100)} %${unsure ? `; ${unsure} too deep to solve, counted half` : ""}); ${worth}; ${exp}; ${how}.`;
    return { name, game: o.game, hand: o.hand, deals: o.wins.length, won, unsure, chance, value, values, expected: e, limit, beyond, text };
  });
  let limit = 0;
  for (const b of BID_VALUES) {
    if (bestAt(options, b) >= margin) limit = b;
    else if (b > 60) break;
  }
  const atLimit = limit ? games.filter((g) => g.limit >= limit).sort((a, b) => b.chance - a.chance)[0] : null;
  const b = v.bidding;
  let now = "";
  let skat: string | null = null;
  if (v.phase === "skat") {
    const hand = bestAt(options, v.bid, true), pickup = bestAt(options, v.bid, false);
    const playHand = hand > pickup + TUNING.handMargin;
    now = playHand ? "Play Hand" : "Take the skat";
    skat =
      hand === -Infinity
        ? `Hand or skat: no Hand game was valued for this hand; taking the skat is expected to score ${signed(pickup)}.`
        : `Hand or skat: Hand is expected to score ${signed(hand)}, taking the skat ${signed(pickup)}; Hand must be ${TUNING.handMargin} better, so: ${now.toLowerCase()}.`;
  } else if (b) {
    if (b.passed.includes(v.seat as number)) now = "You have passed";
    else if (v.turn !== v.seat) now = limit ? `When it's your turn: go up to ${limit}` : "When it's your turn: pass";
    else if (b.awaiting === "answer") now = b.bid <= limit ? `Say yes to ${b.bid}` : "Pass";
    else if (b.stage === 3) now = limit >= 18 ? "Play at 18" : "Pass";
    else now = v.nextBid !== null && v.nextBid <= limit ? `Bid ${v.nextBid}` : "Pass";
  }
  const deals = options[0]?.wins.length ?? TUNING.bidSamples;
  const method = `The strong AI deals the 22 cards it can't see ${deals} ways (always the same ${deals} for this hand and position), plays each game out with every card open, and counts how often it wins. A won game scores its value + 50, a lost one −(2 × value + 50). It bids while its best game is expected to score at least ${signed(margin)} (passing scores 0).`;
  const none = games.length
    ? null
    : `No game was worth playing out: every trump game is more than 3 below the strength it needs, and Null is too risky (${cards(nullDanger(v.hand).cards)} could take a trick). The strong AI passes.`;
  return { bid, games, limit, best: atLimit?.name ?? null, now, method, skat, none };
}

/** Both at once (tests, and a phone without workers): slow. */
export function strongHint(v: SeatView, progress?: (done: number, total: number) => void): StrongHint {
  return explainStrong(v, strongOptions(v, progress));
}
