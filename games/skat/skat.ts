// Skat by tournament rules (E-056, the International Skat Order, ISkO): the cards, what follows what, who wins a trick,
// matadors, game values, the bid values, the settlement of a game and the Seeger-Fabian list's points. Pure functions,
// no state: the rules (rules.ts), the AI (ai/agent.ts) and the tests use them alike.

export const SUITS = ["c", "s", "h", "d"] as const;
export type Suit = (typeof SUITS)[number];
export const RANKS = ["7", "8", "9", "T", "J", "Q", "K", "A"] as const;
export type Rank = (typeof RANKS)[number];
/** A card: suit letter and rank, "cJ" (jack of clubs), "hT" (ten of hearts), "d7". */
export type Card = string;
export type GameType = Suit | "grand" | "null";
export const GAME_TYPES: GameType[] = ["c", "s", "h", "d", "grand", "null"];

export const suitOf = (c: Card) => c[0] as Suit;
export const rankOf = (c: Card) => c[1] as Rank;
export const isCard = (c: unknown): c is Card => typeof c === "string" && c.length === 2 && (SUITS as readonly string[]).includes(c[0]) && (RANKS as readonly string[]).includes(c[1]);

/** Base values: clubs 12, spades 11, hearts 10, diamonds 9, Grand 24. */
export const BASE: Record<Exclude<GameType, "null">, number> = { c: 12, s: 11, h: 10, d: 9, grand: 24 };
/** Null's fixed values: plain, Hand, Ouvert, Ouvert Hand. */
export const NULL_VALUE = { plain: 23, hand: 35, ouvert: 46, ouvertHand: 59 } as const;
export const nullValue = (hand: boolean, ouvert: boolean) => (ouvert ? (hand ? NULL_VALUE.ouvertHand : NULL_VALUE.ouvert) : hand ? NULL_VALUE.hand : NULL_VALUE.plain);

/** Card points: ace 11, ten 10, king 4, queen 3, jack 2, the rest 0 (120 in the pack). */
export const POINTS: Record<Rank, number> = { A: 11, T: 10, K: 4, Q: 3, J: 2, "9": 0, "8": 0, "7": 0 };
export const cardPoints = (cards: Card[]) => cards.reduce((n, c) => n + POINTS[rankOf(c)], 0);

export const SUIT_NAMES: Record<Suit, string> = { c: "Clubs", s: "Spades", h: "Hearts", d: "Diamonds" };
const RANK_NAMES: Record<Rank, string> = { "7": "7", "8": "8", "9": "9", T: "10", J: "Jack", Q: "Queen", K: "King", A: "Ace" };
const SUIT_ONE: Record<Suit, string> = { c: "clubs", s: "spades", h: "hearts", d: "diamonds" };
/** "Jack of clubs", "10 of hearts". */
export const cardName = (c: Card) => `${RANK_NAMES[rankOf(c)]} of ${SUIT_ONE[suitOf(c)]}`;

/** The 32 cards. */
export function deck(): Card[] {
  return SUITS.flatMap((s) => RANKS.map((r) => `${s}${r}`));
}

// ---------- order and tricks ----------

const JACKS: Card[] = ["cJ", "sJ", "hJ", "dJ"];
/** Plain suit order in Suit and Grand games, low to high (the jacks are trumps there). */
const PLAIN = ["7", "8", "9", "Q", "K", "T", "A"];
/** Null order, low to high: no trumps, the ten between nine and jack. */
const NULL_ORDER = ["7", "8", "9", "T", "J", "Q", "K", "A"];

export const isTrump = (c: Card, game: GameType) => game !== "null" && (rankOf(c) === "J" || suitOf(c) === game);
/** What a card counts as when following: "trump", or its suit. */
export const follows = (c: Card, game: GameType): Suit | "trump" => (isTrump(c, game) ? "trump" : suitOf(c));

/** The trumps of a game from the highest down: the four jacks, then (Suit games) A 10 K Q 9 8 7 of the trump suit. */
export function trumpOrder(game: GameType): Card[] {
  if (game === "null") return [];
  if (game === "grand") return [...JACKS];
  return [...JACKS, ...["A", "T", "K", "Q", "9", "8", "7"].map((r) => `${game}${r}`)];
}

/** A card's strength in a trick whose first card follows `led`; −1 when it can't win (another suit, not a trump). */
export function power(c: Card, game: GameType, led: Suit | "trump"): number {
  if (game === "null") return suitOf(c) === led ? NULL_ORDER.indexOf(rankOf(c)) : -1;
  if (isTrump(c, game)) return 100 + (rankOf(c) === "J" ? 20 + (3 - JACKS.indexOf(c)) : PLAIN.indexOf(rankOf(c)));
  return suitOf(c) === led ? PLAIN.indexOf(rankOf(c)) : -1;
}

/** Index of the card that wins a trick (the cards in the order played). */
export function trickWinner(trick: Card[], game: GameType): number {
  const led = follows(trick[0], game);
  let best = 0;
  for (let i = 1; i < trick.length; i++) if (power(trick[i], game, led) > power(trick[best], game, led)) best = i;
  return best;
}

/** The cards of `hand` that may be played to `trick` (follow what was led, else anything). */
export function legalCards(hand: Card[], trick: Card[], game: GameType): Card[] {
  if (!trick.length) return [...hand];
  const led = follows(trick[0], game);
  const same = hand.filter((c) => follows(c, game) === led);
  return same.length ? same : [...hand];
}

// ---------- values ----------

/** Matadors: "with n" when the top trump is held (n trumps in a row from the top), else "without n". */
export function matadors(cards: Card[], game: GameType): { with: boolean; n: number } {
  const order = trumpOrder(game);
  if (!order.length) return { with: false, n: 0 };
  const has = new Set(cards);
  const w = has.has(order[0]);
  let n = 0;
  while (n < order.length && has.has(order[n]) === w) n++;
  return { with: w, n };
}

/** Every value a bid can have: each Suit and Grand base times every level a game can reach, and the Null values. */
export function bidValues(): number[] {
  const out = new Set<number>(Object.values(NULL_VALUE));
  for (const [g, base] of Object.entries(BASE)) {
    // The highest level: 1 + all matadors + Hand, Schneider, announced, Schwarz, announced, Ouvert.
    const top = 1 + trumpOrder(g as GameType).length + 6;
    for (let level = 2; level <= top; level++) out.add(base * level);
  }
  return [...out].filter((v) => v >= 18).sort((a, b) => a - b);
}
export const BID_VALUES = bidValues();
export const nextBid = (bid: number) => BID_VALUES.find((v) => v > bid) ?? null;

export interface Contract {
  game: GameType;
  hand: boolean;
  ouvert: boolean;
  /** Announced (Hand games only; implied by Schwarz announced and by Ouvert). */
  schneider: boolean;
  schwarz: boolean;
}

export interface Settlement {
  won: boolean;
  value: number;
  base: number;
  level: number;
  matadors: { with: boolean; n: number };
  overbid: boolean;
  /** Card points of the declarer, the skat included (Suit and Grand). */
  points: number;
  tricks: number;
  schneider: boolean;
  schwarz: boolean;
}

/**
 * Settles a game: won or lost and its value (ISkO). `cards` are the declarer's twelve (the ten dealt and the skat:
 * matadors count the skat), `points` their card points with the skat, `tricks` the tricks they took.
 */
export function settle(c: Contract, cards: Card[], bid: number, points: number, tricks: number): Settlement {
  if (c.game === "null") {
    const value = nullValue(c.hand, c.ouvert);
    const overbid = value < bid;
    return { won: tricks === 0 && !overbid, value, base: value, level: 1, matadors: { with: false, n: 0 }, overbid, points, tricks, schneider: false, schwarz: false };
  }
  const base = BASE[c.game];
  const m = matadors(cards, c.game);
  const schwarzAnnounced = c.schwarz || c.ouvert;
  const schneiderAnnounced = c.schneider || schwarzAnnounced;
  // Schneider: one side has 30 points or fewer; Schwarz: one side took every trick (the skat is no trick).
  const schneider = points >= 90 || points <= 30;
  const schwarz = tricks === 10 || tricks === 0;
  const level =
    1 + m.n + (c.hand ? 1 : 0) + (schneider || schneiderAnnounced ? 1 : 0) + (schneiderAnnounced ? 1 : 0) + (schwarz || schwarzAnnounced ? 1 : 0) + (schwarzAnnounced ? 1 : 0) + (c.ouvert ? 1 : 0);
  let value = base * level;
  let won = points >= 61 && (!schneiderAnnounced || points >= 90) && (!schwarzAnnounced || tricks === 10);
  const overbid = value < bid;
  if (overbid) {
    // Overbid: lost, at the smallest multiple of the base value that reaches the bid.
    won = false;
    value = base * Math.ceil(bid / base);
  }
  return { won, value, base, level, matadors: m, overbid, points, tricks, schneider, schwarz };
}

/**
 * Seeger-Fabian points for one game: the declarer +(value + 50) when won, −(2 × value + 50) when lost; a lost game
 * gives every other player at the table 40 (three players) or 30 (four).
 */
export function seegerFabian(won: boolean, value: number, declarer: number, seats: number[]): Record<number, number> {
  const out: Record<number, number> = Object.fromEntries(seats.map((s) => [s, 0]));
  if (won) out[declarer] = value + 50;
  else {
    out[declarer] = -(2 * value + 50);
    for (const s of seats) if (s !== declarer) out[s] = seats.length >= 4 ? 30 : 40;
  }
  return out;
}

/** "Hearts", "Grand Hand", "Null Ouvert Hand", "Clubs Hand Schneider announced". */
export function contractName(c: Pick<Contract, "game" | "hand" | "ouvert" | "schneider" | "schwarz">): string {
  const name = c.game === "null" ? "Null" : c.game === "grand" ? "Grand" : SUIT_NAMES[c.game];
  const parts = [name];
  if (c.ouvert) parts.push("Ouvert");
  if (c.hand) parts.push("Hand");
  if (c.game !== "null" && !c.ouvert) {
    if (c.schwarz) parts.push("Schwarz announced");
    else if (c.schneider) parts.push("Schneider announced");
  }
  return parts.join(" ");
}

// ---------- what a seat sees (the AI reads this, never the state) ----------

export type Phase = "bidding" | "skat" | "declare" | "playing" | "result" | "over";
export type Role = "forehand" | "middlehand" | "rearhand" | "out";

export interface Call {
  seat: number;
  /** A value said, "yes" (held), "pass". */
  said: number | "yes" | "pass";
}
export interface Bidding {
  stage: 1 | 2 | 3;
  speaker: number;
  listener: number | null;
  awaiting: "say" | "answer";
  bid: number;
  calls: Call[];
  passed: number[];
}
export interface Played {
  seat: number;
  card: Card;
}
export interface ListEntry {
  no: number;
  dealer: number;
  declarer: number | null;
  passedIn: boolean;
  game: string;
  contract: Contract | null;
  bid: number;
  won: boolean;
  value: number;
  level: number;
  matadors: { with: boolean; n: number } | null;
  overbid: boolean;
  points: number;
  tricks: number;
  schneider: boolean;
  schwarz: boolean;
  /** Seeger-Fabian points of this game per seat, and the totals after it. */
  scores: Record<number, number>;
  totals: Record<number, number>;
  skat: Card[];
}

/** A seat's view (and, without the private fields, the board's). */
export interface SeatView {
  seat: number | null;
  phase: Phase;
  handNo: number;
  hands: number;
  order: number[];
  /** Forehand, middlehand, rearhand of this deal. */
  active: number[];
  /** The dealer, sitting out at a four-player table. */
  dealer: number;
  out: number | null;
  names: Record<number, string>;
  totals: Record<number, number>;
  turn: number | null;
  myTurn: boolean;
  role: Role | null;
  hand: Card[];
  bidding: Bidding | null;
  nextBid: number | null;
  declarer: number | null;
  bid: number;
  tookSkat: boolean | null;
  contract: Contract | null;
  /** The two cards of the skat: the declarer's after taking it (the two picked up until the game is announced, then
   * what they put away), everyone's after the game. */
  skat: Card[] | null;
  /** The declarer's cards, open in an Ouvert game. */
  open: Card[] | null;
  trick: Played[];
  leader: number | null;
  played: Played[];
  lastTrick: { cards: Played[]; winner: number } | null;
  tricks: Record<number, number>;
  legal: Card[];
  last: ListEntry | null;
  list: ListEntry[];
  winners: number[];
  /** The pause after a game, for the board's countdown bar (0: until Next hand). */
  resultMs: number;
  /** The countdown to the next hand stopped on the board (E-063): the time it had left, or null while it runs. */
  paused?: number | null;
  /** The deals' seed: the same seed deals the same cards. */
  seed: number;
  /** The card points so far, with the setting *Show the card points* on (E-068); else null. */
  points?: CardPoints | null;
  /** The setting *Bid hint on the phone* (E-068): the phone offers a hint while bidding. */
  bidHint?: boolean;
}

/** The card points of a hand so far (E-068): the skat counts for the declarer once the hand is over (`skat` then). */
export interface CardPoints {
  declarer: number;
  defenders: number;
  /** The skat's points, included in the declarer's at the end; null while the hand is played (not counted yet). */
  skat: number | null;
}
