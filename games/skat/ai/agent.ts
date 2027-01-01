// Skat's AI players (E-056, E-057). Every player reads only its seat's view (SeatView), never the game's state, and
// moves through the same intents as a phone. The basic player (this file) is a heuristic one: it values a hand for
// each game, bids up to what it expects to win, takes the skat or plays Hand, puts away two cards, picks the game, and
// plays by rules of thumb for declarer and defenders. The strong player (pimc.ts) plays Perfect-Information Monte
// Carlo with a double-dummy solver (dds.ts); the expert player (E-064) is the same with more thinking. The AI option
// "level" (manifest) chooses between them.
import { expert, strong } from "./pimc.ts";
import {
  BASE,
  cardPoints,
  deck,
  follows,
  isTrump,
  matadors,
  nullValue,
  power,
  rankOf,
  SUITS,
  suitOf,
  trickWinner,
  type Card,
  type GameType,
  type SeatView,
  type Suit,
} from "../skat.ts";

export interface Intent {
  name: string;
  payload?: unknown;
}
/** What an agent may use besides the view: the AI's own random numbers (from the table, deterministic). */
export interface AgentContext {
  random(): number;
}
export interface Agent {
  id: string;
  /** The move for this seat now, or null when it is not this seat's turn. */
  choose(view: SeatView, ctx: AgentContext): Intent | null;
}

// ---------- valuing a hand ----------

type Trumpish = Exclude<GameType, "null">;
export const JACK_VALUE: Record<string, number> = { cJ: 2.0, sJ: 1.75, hJ: 1.5, dJ: 1.25 };
export const GRAND_JACK: Record<string, number> = { cJ: 2.5, sJ: 2.25, hJ: 2.0, dJ: 1.75 };
const has = (cards: Card[], c: Card) => cards.includes(c);

/** How strong ten cards are for a Suit game in `trump`: about 9 is a fair game with the skat, 11 a Hand game. */
export function suitStrength(cards: Card[], trump: Suit): number {
  let s = 0;
  const trumps = cards.filter((c) => isTrump(c, trump));
  for (const c of trumps) s += rankOf(c) === "J" ? JACK_VALUE[c] : rankOf(c) === "A" ? 1.5 : rankOf(c) === "T" ? 1.25 : rankOf(c) === "K" || rankOf(c) === "Q" ? 1.0 : 0.9;
  for (const x of SUITS) {
    if (x === trump) continue;
    const side = cards.filter((c) => suitOf(c) === x && rankOf(c) !== "J");
    if (!side.length) {
      if (trumps.length >= 5) s += 0.6;
      continue;
    }
    const a = side.some((c) => rankOf(c) === "A"), t = side.some((c) => rankOf(c) === "T");
    if (a) s += 1.25;
    if (t) s += a ? 0.9 : side.length >= 3 ? 0.4 : 0.1;
    if (a && t && side.some((c) => rankOf(c) === "K")) s += 0.3;
    if (side.length === 1 && !a && trumps.length >= 5) s += 0.25;
    if (side.length >= 3 && !a) s -= 0.3;
  }
  if (trumps.length <= 4) s -= (5 - trumps.length) * 0.8;
  return s;
}

/** How strong ten cards are for a Grand: about 10 is a fair Grand with the skat. */
export function grandStrength(cards: Card[]): number {
  let s = 0;
  const jacks = cards.filter((c) => rankOf(c) === "J");
  for (const j of jacks) s += GRAND_JACK[j];
  if (jacks.length <= 1) s -= 2;
  if (!has(cards, "cJ") && !has(cards, "sJ")) s -= 1;
  for (const x of SUITS) {
    const side = cards.filter((c) => suitOf(c) === x && rankOf(c) !== "J").map(rankOf);
    if (!side.length) continue;
    const a = side.includes("A"), t = side.includes("T");
    if (a) s += 1.6;
    if (t) s += a ? 1.3 : side.length >= 3 ? 0.4 : 0;
    if (a && t) {
      if (side.includes("K")) s += 0.6;
      s += Math.max(0, side.length - 3) * 0.7;
    }
    if (!a && side.length >= 2) s -= 0.4;
  }
  return s;
}

const NULL_RANK: Record<string, number> = { "7": 0, "8": 1, "9": 2, T: 3, J: 4, Q: 5, K: 6, A: 7 };
/** How dangerous cards are in Null: 0 when every suit is safe (its i-th lowest card at most two steps above 7, 9, J …). */
export function nullRisk(cards: Card[]): number {
  let risk = 0;
  for (const x of SUITS) {
    const ranks = cards.filter((c) => suitOf(c) === x).map((c) => NULL_RANK[rankOf(c)]).sort((a, b) => a - b);
    ranks.forEach((r, i) => (risk += Math.max(0, r - 2 * i)));
  }
  return risk;
}

/** The least Null risk after putting away two of `cards`, and those two. */
export function bestNullDiscard(cards: Card[]): { risk: number; discard: Card[] } {
  let best = { risk: Infinity, discard: cards.slice(0, 2) };
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++) {
      const rest = cards.filter((_, k) => k !== i && k !== j);
      const r = nullRisk(rest);
      if (r < best.risk) best = { risk: r, discard: [cards[i], cards[j]] };
    }
  return best;
}

export const THRESHOLD = { suit: 7.0, grand: 8.5, hand: 2.2 };
export const strengthOf = (cards: Card[], g: Trumpish) => (g === "grand" ? grandStrength(cards) : suitStrength(cards, g));
/** The strength a hand needs to play `g` (the strong player's discard weighs hands against it too). */
export const thresholdOf = (g: Trumpish) => (g === "grand" ? THRESHOLD.grand : THRESHOLD.suit);

export interface Plan {
  game: GameType;
  hand: boolean;
  ouvert: boolean;
  /** The highest bid this plan can stand. */
  limit: number;
  /** How far over the line the hand is (more is safer). */
  margin: number;
}

/** The games ten cards could win, each with the highest bid it could stand. */
export function plans(cards: Card[]): Plan[] {
  const out: Plan[] = [];
  for (const g of [...SUITS, "grand"] as Trumpish[]) {
    const margin = strengthOf(cards, g) - thresholdOf(g);
    if (margin < 0) continue;
    const m = matadors(cards, g).n;
    out.push({ game: g, hand: false, ouvert: false, limit: BASE[g] * (1 + m), margin });
    if (margin >= THRESHOLD.hand) out.push({ game: g, hand: true, ouvert: false, limit: BASE[g] * (2 + m), margin: margin - THRESHOLD.hand });
  }
  const risk = nullRisk(cards);
  if (risk === 0) {
    out.push({ game: "null", hand: true, ouvert: true, limit: nullValue(true, true), margin: 0.5 });
    out.push({ game: "null", hand: true, ouvert: false, limit: nullValue(true, false), margin: 1 });
  } else if (risk <= 2 && bestNullDiscard(cards).risk === 0) out.push({ game: "null", hand: false, ouvert: false, limit: nullValue(false, false), margin: 0.5 });
  return out;
}

/** The highest bid these ten cards stand (0: pass). */
export const bidLimit = (cards: Card[]) => Math.max(0, ...plans(cards).map((p) => p.limit));

// ---------- the declarer's choices ----------

interface Declaration {
  game: GameType;
  discard?: Card[];
  ouvert?: boolean;
  schneider?: boolean;
  schwarz?: boolean;
}

/** After taking the skat: the best game and the two cards to put away, from all twelve cards. */
export function declareWithSkat(cards: Card[], bid: number): Declaration {
  let best: { d: Declaration; score: number; value: number } | null = null;
  const consider = (d: Declaration, score: number, value: number) => {
    const ok = value >= bid;
    const key = (ok ? 1000 : 0) + score;
    if (!best || key > (best.value >= bid ? 1000 : 0) + best.score) best = { d, score, value };
  };
  for (const g of [...SUITS, "grand"] as Trumpish[]) {
    const value = BASE[g] * (1 + matadors(cards, g).n);
    for (let i = 0; i < cards.length; i++)
      for (let j = i + 1; j < cards.length; j++) {
        const away = [cards[i], cards[j]];
        // Jacks stay: in a Suit or Grand game they are the highest trumps (twelve cards always leave two others).
        if (away.some((c) => rankOf(c) === "J")) continue;
        const rest = cards.filter((_, k) => k !== i && k !== j);
        // Points put away are the declarer's; trumps put away are lost for play.
        const score = strengthOf(rest, g) - thresholdOf(g) + cardPoints(away) * 0.04 - away.filter((c) => isTrump(c, g)).length * 0.5;
        consider({ game: g, discard: away }, score, value);
      }
  }
  // A Null is a candidate only when it is worth the bid: unlike a Suit or Grand game (lost as overbid), the rules
  // refuse a Null below the bid (E-073).
  const n = bestNullDiscard(cards);
  if (n.risk === 0) {
    const ouvert = bid > nullValue(false, false);
    if (nullValue(false, ouvert) >= bid) consider({ game: "null", discard: n.discard, ouvert }, 1.2, nullValue(false, ouvert));
  } else if (n.risk <= 1 && nullValue(false, false) >= bid) consider({ game: "null", discard: n.discard }, -0.5, nullValue(false, false));
  return best!.d;
}

/** A Hand game: the best game for the ten cards that reaches the bid. */
export function declareHand(cards: Card[], bid: number): Declaration {
  const ps = plans(cards).filter((p) => p.hand && p.limit >= bid);
  ps.sort((a, b) => b.margin - a.margin || b.limit - a.limit);
  const p = ps[0];
  if (p) {
    if (p.game === "null") return { game: "null", ouvert: p.ouvert || bid > nullValue(true, false) };
    return { game: p.game };
  }
  // Nothing reaches the bid: the game whose Hand value comes closest.
  let best: Trumpish = "grand", v = -1;
  for (const g of [...SUITS, "grand"] as Trumpish[]) {
    const value = BASE[g] * (2 + matadors(cards, g).n) + strengthOf(cards, g);
    if (value > v) ((v = value), (best = g));
  }
  return { game: best };
}

/** Take the skat or play Hand, from the ten cards and the bid this player won. */
export function wantsHand(cards: Card[], bid: number): boolean {
  const ps = plans(cards);
  const pickup = ps.filter((p) => !p.hand && p.limit >= bid);
  const hand = ps.filter((p) => p.hand && p.limit >= bid);
  if (!hand.length) return false;
  if (!pickup.length) return true;
  // Strong enough to do without the skat, and Hand is worth more.
  return hand.some((p) => p.margin >= 1);
}

// ---------- card play ----------

const sameSide = (v: SeatView, a: number, b: number) => a === b || (a !== v.declarer && b !== v.declarer);

/** Categories each seat has shown it no longer holds (it did not follow). */
function voids(v: SeatView, game: GameType): Record<number, Set<string>> {
  const out: Record<number, Set<string>> = {};
  for (const s of v.active) out[s] = new Set();
  const all = [...v.played.slice(0, v.played.length - v.trick.length), ...v.trick];
  for (let i = 0; i < all.length; i += 3) {
    const t = all.slice(i, i + 3);
    const led = follows(t[0].card, game);
    for (const p of t.slice(1)) if (follows(p.card, game) !== led) out[p.seat]?.add(led);
  }
  return out;
}

/** Cards that may still be played against this seat: not in its hand, not played, not (for a declarer who took it) the
 * skat. An Ouvert declarer's open cards are among them (E-333). */
function unseen(v: SeatView): Card[] {
  const seen = new Set([...v.hand, ...v.played.map((p) => p.card), ...(v.seat === v.declarer && v.skat ? v.skat : [])]);
  return deck().filter((c) => !seen.has(c));
}

function lowest(cards: Card[], game: GameType): Card {
  // The least points, then the weakest; trumps kept when possible.
  return [...cards].sort((a, b) => Number(isTrump(a, game)) - Number(isTrump(b, game)) || cardPoints([a]) - cardPoints([b]) || power(a, game, follows(a, game)) - power(b, game, follows(b, game)))[0];
}

function playSuitGame(v: SeatView): Card {
  const game = v.contract!.game;
  const me = v.seat!;
  const legal = v.legal;
  if (legal.length === 1) return legal[0];
  const hidden = unseen(v);
  const gone = voids(v, game);
  const trick = v.trick.map((t) => t.card);
  const opponents = v.active.filter((s) => !sameSide(v, s, me));
  const trumpsOut = hidden.filter((c) => isTrump(c, game)).length;
  /** The card is the highest of its kind still out. */
  const top = (c: Card) => {
    const cat = follows(c, game);
    return !hidden.some((h) => follows(h, game) === cat && power(h, game, cat) > power(c, game, cat));
  };
  const trumpCost = (c: Card) => (isTrump(c, game) ? (rankOf(c) === "J" ? 4 + "dhsc".indexOf(suitOf(c)) : 2) : 0);

  if (!trick.length) {
    const mine = v.hand.filter((c) => isTrump(c, game));
    if (me === v.declarer) {
      if (trumpsOut > 0 && mine.length) {
        const high = [...mine].sort((a, b) => power(b, game, "trump") - power(a, game, "trump"));
        if (top(high[0])) return high[0];
        if (mine.length > trumpsOut) return high.at(-1)!;
      }
      // A sure winner in a side suit nobody can trump.
      const sure = legal.filter((c) => !isTrump(c, game) && top(c) && (trumpsOut === 0 || opponents.every((o) => !gone[o]?.has(suitOf(c)))));
      if (sure.length) return sure.sort((a, b) => cardPoints([b]) - cardPoints([a]))[0];
      const side = legal.filter((c) => !isTrump(c, game) && rankOf(c) !== "T");
      if (side.length) return lowest(side, game);
      return lowest(legal, game);
    }
    // A defender leads: a sure ace or ten the declarer can't trump, else a low card of a suit the declarer still has.
    const decl = v.declarer!;
    const sure = legal.filter((c) => !isTrump(c, game) && top(c) && !gone[decl]?.has(suitOf(c)));
    if (sure.length) return sure.sort((a, b) => cardPoints([b]) - cardPoints([a]))[0];
    const side = legal.filter((c) => !isTrump(c, game) && rankOf(c) !== "T" && rankOf(c) !== "A");
    const notVoid = side.filter((c) => !gone[decl]?.has(suitOf(c)));
    if (notVoid.length) return lowest(notVoid, game);
    if (side.length) return lowest(side, game);
    return lowest(legal, game);
  }

  const led = follows(trick[0], game);
  const bestIdx = trickWinner(trick, game);
  const bestPower = power(trick[bestIdx], game, led);
  const winnerSeat = v.trick[bestIdx].seat;
  const friendWins = sameSide(v, winnerSeat, me);
  const pts = cardPoints(trick);
  const winning = legal.filter((c) => power(c, game, led) > bestPower);
  const last = trick.length === 2;
  const smear = () => [...legal].sort((a, b) => cardPoints([b]) - cardPoints([a]) - (trumpCost(b) - trumpCost(a)) * 3)[0];

  if (last) {
    if (friendWins) return cardPoints([smear()]) > 0 && trumpCost(smear()) < 3 ? smear() : lowest(legal, game);
    if (winning.length && (pts > 0 || winning.some((c) => !isTrump(c, game)))) {
      return winning.sort((a, b) => cardPoints([b]) - trumpCost(b) * 3 - (cardPoints([a]) - trumpCost(a) * 3))[0];
    }
    return lowest(legal, game);
  }
  // Second to play.
  const third = v.active.find((s) => s !== me && !v.trick.some((t) => t.seat === s))!;
  const thirdFriend = sameSide(v, third, me);
  if (friendWins) {
    // The friend led: smear when their card holds (the last player must follow and can't beat it).
    const holds = top(trick[0]) && !gone[third]?.has(led);
    return holds ? smear() : lowest(legal, game);
  }
  if (winning.length) {
    const safe = winning.filter((c) => top(c) && (follows(c, game) === "trump" || !gone[third]?.has(led) || thirdFriend));
    if (safe.length) return safe.sort((a, b) => trumpCost(a) - trumpCost(b) || cardPoints([b]) - cardPoints([a]))[0];
    if (!thirdFriend && pts >= 10) {
      const trumping = winning.filter((c) => isTrump(c, game) && led !== "trump");
      if (trumping.length) return trumping.sort((a, b) => power(b, game, led) - power(a, game, led))[0];
    }
  }
  return lowest(legal, game);
}

function playNull(v: SeatView): Card {
  const game: GameType = "null";
  const me = v.seat!;
  const legal = v.legal;
  if (legal.length === 1) return legal[0];
  const rank = (c: Card) => power(c, game, suitOf(c));
  const trick = v.trick.map((t) => t.card);
  const gone = voids(v, game);
  const high = (cs: Card[]) => [...cs].sort((a, b) => rank(b) - rank(a))[0];
  const low = (cs: Card[]) => [...cs].sort((a, b) => rank(a) - rank(b))[0];
  if (me === v.declarer) {
    if (!trick.length) {
      const others = v.active.filter((s) => s !== me);
      const open = legal.filter((c) => others.some((o) => !gone[o]?.has(suitOf(c))));
      return low(open.length ? open : legal);
    }
    const led = suitOf(trick[0]);
    const best = trick[trickWinner(trick, game)];
    if (suitOf(legal[0]) !== led) return high(legal); // can't follow: throw the most dangerous card
    const under = legal.filter((c) => rank(c) < power(best, game, led));
    if (under.length) return high(under);
    return trick.length === 2 ? high(legal) : low(legal);
  }
  // Defenders try to make the declarer take a trick.
  const decl = v.declarer!;
  if (!trick.length) {
    const target = legal.filter((c) => !gone[decl]?.has(suitOf(c)));
    return low(target.length ? target : legal);
  }
  const led = suitOf(trick[0]);
  if (suitOf(legal[0]) !== led) return high(legal);
  const declPlayed = v.trick.find((t) => t.seat === decl);
  if (declPlayed) {
    const winner = v.trick[trickWinner(trick, game)].seat;
    if (winner === decl) {
      const under = legal.filter((c) => rank(c) < power(declPlayed.card, game, led));
      return under.length ? high(under) : low(legal);
    }
    return high(legal);
  }
  return low(legal);
}

// ---------- the player ----------

/** The answer in the bidding of somebody who goes up to `limit`. (A function: pimc.ts and this file import each other.) */
export function bidUpTo(v: SeatView, limit: number): Intent {
  const b = v.bidding!;
  if (b.awaiting === "answer") return b.bid <= limit ? { name: "hold" } : { name: "pass" };
  if (b.stage === 3) return limit >= 18 ? { name: "bid", payload: { value: 18 } } : { name: "pass" };
  const next = v.nextBid;
  return next !== null && next <= limit ? { name: "bid", payload: { value: next } } : { name: "pass" };
}

const heuristic: Agent = {
  id: "heuristic",
  choose(v) {
    if (!v.myTurn || v.seat === null) return null;
    switch (v.phase) {
      case "bidding":
        return bidUpTo(v, bidLimit(v.hand));
      case "skat":
        return { name: wantsHand(v.hand, v.bid) ? "hand" : "pickup" };
      case "declare": {
        const d = v.tookSkat ? declareWithSkat(v.hand, v.bid) : declareHand(v.hand, v.bid);
        return { name: "declare", payload: d };
      }
      case "playing":
        return { name: "play", payload: { card: v.contract!.game === "null" ? playNull(v) : playSuitGame(v) } };
    }
    return null;
  },
};

/** The players by id; "basic" is the AI option's name for the heuristic player. */
export const AGENTS: Record<string, Agent> = {
  heuristic,
  basic: heuristic,
  // a getter: pimc.ts imports this file, so `strong` may not be defined yet when this object is made
  get strong() {
    return strong;
  },
  get expert() {
    return expert;
  },
};
/** The agent for an AI player's style; the heuristic player when none (or an unknown one) is given. */
export const agentFor = (style?: string): Agent => AGENTS[style ?? ""] ?? heuristic;
