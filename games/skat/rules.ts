// Skat (E-056) by tournament rules (ISkO) for three players, or four with the dealer sitting out each hand. Bidding
// (middlehand to forehand, then rearhand to the winner), the skat taken or a Hand game, two cards put away, a Suit,
// Grand or Null game announced, ten tricks, and every game settled on a Seeger-Fabian list for a fixed number of hands.
// Cards are played by pushing them off the phone onto the board (games-service's sling, D-189). The pure card logic
// is in skat.ts, the AI players in ai/agent.ts.
import { count, createRng, defineGame, leastAward, list, mostAward, type GameAward, type GameContext, type SeatInfo, type StepInfo } from "@game-table/sdk";
import { shuffle } from "@game-table/sdk/cards";
import { agentFor } from "./ai/agent.ts";
import {
  BID_VALUES,
  GAME_TYPES,
  cardName,
  cardPoints,
  contractName,
  deck,
  isCard,
  legalCards,
  nextBid,
  nullValue,
  rankOf,
  seegerFabian,
  settle,
  trickWinner,
  type Bidding,
  type Card,
  type CardPoints,
  type Contract,
  type GameType,
  type ListEntry,
  type Played,
  type Role,
  type SeatView,
} from "./skat.ts";

interface Player {
  seat: number;
  name: string;
  /** Games won and lost as declarer, and lost games of others (each counts for the defenders). */
  won: number;
  lost: number;
  defended: number;
  grands: number;
  nulls: number;
  handGames: number;
  bestGame: number;
  highestBid: number;
  bestPoints: number;
  tricks: number;
  schneider: number;
  schwarz: number;
  /** Deals in which this player passed without saying a value. */
  quiet: number;
}

interface Deal {
  no: number;
  dealer: number;
  active: number[];
  out: number | null;
  hands: Record<number, Card[]>;
  /** The hands as dealt: a declarer's matadors count these ten and the skat. */
  dealt: Record<number, Card[]>;
  skat: Card[];
  /** The bidding; once there is a declarer, its `bid` is the game's (`bidOf`). */
  bidding: Bidding;
  declarer: number | null;
  tookSkat: boolean | null;
  /** The two cards put away (the skat itself in a Hand game). */
  putAway: Card[];
  contract: Contract | null;
  trick: Played[];
  leader: number | null;
  played: Played[];
  lastTrick: { cards: Played[]; winner: number } | null;
  /** The cards of the tricks each active seat took, three a trick (`tricksOf`). */
  won: Record<number, Card[]>;
}

export interface State {
  handsToPlay: number;
  /** The deals' seed (a setting): the same seed deals the same cards, hand after hand, whatever is played. */
  seed: number;
  turnMs: number;
  /** The pause after a hand before the next deal (a setting, E-063); 0: until the board's Next hand. */
  resultMs: number;
  /** When the next hand is dealt (game time, ctx.now()) while the countdown runs; null without a countdown. */
  nextAt: number | null;
  /** The countdown stopped by the board's Pause (E-063): the time it had left. */
  paused: number | null;
  /** Learning aids (E-068), settings: the card points on the board; the bid hint on the phone. */
  showPoints: boolean;
  bidHint: boolean;
  order: number[];
  players: Record<number, Player>;
  phase: SeatView["phase"];
  turn: number | null;
  deal: Deal;
  list: ListEntry[];
  winners: number[];
}

/** The pause after a game before the next deal by default; the board's Next hand ends it at once (skipTimers, like E-054). */
export const RESULT_MS = 30000;
/** The longest wait a timer can hold (about 24 days): no countdown, or one paused, waits for Next hand (E-054, E-063). */
export const HOLD_MS = 2 ** 31 - 1;
/** A resumed countdown runs at least this long, so Resume never deals the next hand at once (E-063). */
export const RESUME_MIN_MS = 5000;
type Events = { name: string; data?: unknown }[];
type Step = { state: State; events: Events } | { reject: string };

const EDGE_ORDER = ["south", "west", "north", "east"] as const;
/** Seats in playing order: clockwise round the table, as Skat is played (south, west, north, east). */
export function tableOrder(seats: SeatInfo[]): number[] {
  const rank = (s: SeatInfo) => (s.edge ? EDGE_ORDER.indexOf(s.edge) : 0);
  return [...seats].sort((a, b) => rank(a) - rank(b) || a.seat - b.seat).map((s) => s.seat);
}

const after = (seats: number[], seat: number) => seats[(seats.indexOf(seat) + 1) % seats.length];

/** The game's bid: the bidding's last value once there is a declarer, else 0. */
const bidOf = (d: Deal) => (d.declarer === null ? 0 : d.bidding.bid);
/** Tricks taken this hand by each active seat. */
const tricksOf = (d: Deal): Record<number, number> => Object.fromEntries(Object.entries(d.won).map(([seat, cards]) => [seat, cards.length / 3]));
/** A seat's points on the list so far. */
export const totalOf = (s: Pick<State, "list">, seat: number) => s.list.reduce((n, e) => n + e.scores[seat], 0);
const totals = (s: State) => Object.fromEntries(s.order.map((x) => [x, totalOf(s, x)]));

/**
 * The cards of hand `no` for a seed: one shuffle of the pack per hand, in order, from the seed's own random numbers,
 * so the same seed gives the same deals however the bidding and the play went.
 */
export function dealCards(seed: number, no: number): Card[] {
  const random = createRng(seed);
  let cards = deck();
  for (let i = 0; i < no; i++) cards = shuffle(deck(), random);
  return cards;
}

/** A new deal: the dealer moves on clockwise each hand; at four the dealer sits out. 3 cards, skat, 4, then 3. */
function newDeal(s: State, no: number): Deal {
  const n = s.order.length;
  // The first dealer sits before the first seat, so the first seat is forehand in the first hand.
  const dealer = s.order[(no - 2 + n) % n];
  const fh = after(s.order, dealer);
  const mh = after(s.order, fh);
  const rh = after(s.order, mh);
  const active = [fh, mh, rh];
  const cards = dealCards(s.seed, no);
  const hands: Record<number, Card[]> = { [fh]: [], [mh]: [], [rh]: [] };
  let i = 0;
  const give = (k: number) => {
    for (const seat of active) (hands[seat].push(...cards.slice(i, i + k)), (i += k));
  };
  give(3);
  const skat = cards.slice(i, i + 2);
  i += 2;
  give(4);
  give(3);
  return {
    no,
    dealer,
    active,
    out: n === 4 ? dealer : null,
    hands,
    dealt: { [fh]: [...hands[fh]], [mh]: [...hands[mh]], [rh]: [...hands[rh]] },
    skat,
    bidding: { stage: 1, speaker: mh, listener: fh, awaiting: "say", bid: 0, calls: [], passed: [] },
    declarer: null,
    tookSkat: null,
    putAway: [],
    contract: null,
    trick: [],
    leader: null,
    played: [],
    lastTrick: null,
    won: { [fh]: [], [mh]: [], [rh]: [] },
  };
}

function armTurn(s: State, ctx: GameContext) {
  ctx.clearTimer("turn");
  if (s.turnMs > 0 && s.turn !== null) ctx.setTimer("turn", s.turnMs);
}

function startDeal(s0: State, no: number, ctx: GameContext): State {
  const deal = newDeal(s0, no);
  const s: State = { ...s0, deal, phase: "bidding", turn: deal.bidding.speaker, nextAt: null, paused: null };
  armTurn(s, ctx);
  return s;
}

const setPlayer = (s: State, seat: number, patch: Partial<Player>) => (s.players = { ...s.players, [seat]: { ...s.players[seat], ...patch } });

// ---------- bidding ----------

/** The end of a duel: the stage's winner meets rearhand, becomes declarer, or (nobody said a value) may open at 18. */
function duelOver(s: State, winner: number, events: Events, ctx: GameContext): State {
  const b = s.deal.bidding;
  if (b.stage === 1) {
    const bidding: Bidding = { ...b, stage: 2, speaker: s.deal.active[2], listener: winner, awaiting: "say" };
    return { ...s, deal: { ...s.deal, bidding }, turn: bidding.speaker };
  }
  if (b.bid === 0) {
    // Middlehand and rearhand passed without a value: forehand may still play at 18, or the hand is passed in.
    const bidding: Bidding = { ...b, stage: 3, speaker: winner, listener: null, awaiting: "say" };
    return { ...s, deal: { ...s.deal, bidding }, turn: winner };
  }
  return becomeDeclarer(s, winner, b.bid, events, ctx);
}

function becomeDeclarer(s: State, seat: number, bid: number, events: Events, ctx: GameContext): State {
  events.push({ name: "declarer", data: { seat, bid } });
  setPlayer(s, seat, { highestBid: Math.max(s.players[seat].highestBid, bid) });
  return { ...s, phase: "skat", deal: { ...s.deal, declarer: seat }, turn: seat };
}

function bidding(s0: State, seat: number, name: string, payload: { value?: unknown }, ctx: GameContext): Step {
  const b = s0.deal.bidding;
  if (s0.turn !== seat) return { reject: "Wait for your turn" };
  const s: State = { ...s0, players: { ...s0.players } };
  const events: Events = [];
  const call = (said: number | "yes" | "pass") => {
    events.push({ name: "call", data: { seat, said } });
    return [...b.calls, { seat, said }];
  };
  if (name === "pass") {
    const calls = call("pass");
    const passed = [...b.passed, seat];
    if (!b.calls.some((c) => c.seat === seat && c.said !== "pass")) setPlayer(s, seat, { quiet: s.players[seat].quiet + 1 });
    if (b.stage === 3) return { state: passIn({ ...s, deal: { ...s.deal, bidding: { ...b, calls, passed } } }, events, ctx), events };
    const winner = b.awaiting === "say" ? b.listener! : b.speaker;
    const next = { ...s, deal: { ...s.deal, bidding: { ...b, calls, passed } } };
    return { state: duelOver(next, winner, events, ctx), events };
  }
  if (name === "bid") {
    if (b.awaiting !== "say") return { reject: "Answer the bid: hold it or pass" };
    const value = Number(payload?.value);
    if (!BID_VALUES.includes(value)) return { reject: "That is not a bid value" };
    if (value <= b.bid) return { reject: `Bid more than ${b.bid}` };
    const calls = call(value);
    setPlayer(s, seat, { highestBid: Math.max(s.players[seat].highestBid, value) });
    if (b.stage === 3) return { state: becomeDeclarer({ ...s, deal: { ...s.deal, bidding: { ...b, calls, bid: value } } }, seat, value, events, ctx), events };
    const bidding: Bidding = { ...b, calls, bid: value, awaiting: "answer" };
    return { state: { ...s, deal: { ...s.deal, bidding }, turn: b.listener }, events };
  }
  if (name === "hold") {
    if (b.awaiting !== "answer") return { reject: b.stage === 3 ? "Play at 18, or pass" : "Wait for a bid to answer" };
    const calls = call("yes");
    setPlayer(s, seat, { highestBid: Math.max(s.players[seat].highestBid, b.bid) });
    const bidding: Bidding = { ...b, calls, awaiting: "say" };
    return { state: { ...s, deal: { ...s.deal, bidding }, turn: b.speaker }, events };
  }
  return { reject: `unknown move ${name}` };
}

// ---------- the declarer's choices ----------

function declare(s0: State, seat: number, p: Record<string, unknown>, ctx: GameContext): Step {
  const d = s0.deal;
  const game = p.game as GameType;
  if (!GAME_TYPES.includes(game)) return { reject: "Choose a game: a suit, Grand or Null" };
  const hand = !d.tookSkat;
  const ouvert = p.ouvert === true;
  let schneider = p.schneider === true;
  let schwarz = p.schwarz === true;
  let cards = d.hands[seat];
  let putAway = d.skat;
  if (d.tookSkat) {
    const discard = Array.isArray(p.discard) ? p.discard : [];
    if (discard.length !== 2 || discard[0] === discard[1] || !discard.every((c) => isCard(c) && cards.includes(c))) return { reject: "Put two of your cards away first" };
    cards = cards.filter((c) => !discard.includes(c));
    putAway = discard as Card[];
  } else if (Array.isArray(p.discard) && p.discard.length) return { reject: "In a Hand game the skat stays as it is" };
  if (game === "null") {
    if (schneider || schwarz) return { reject: "Null has no Schneider or Schwarz" };
    const v = nullValue(hand, ouvert);
    if (v < bidOf(d)) return { reject: `${contractName({ game, hand, ouvert, schneider: false, schwarz: false })} is worth ${v}, less than the bid of ${bidOf(d)}` };
  } else {
    if ((schneider || schwarz) && !hand) return { reject: "Schneider and Schwarz can be announced only in a Hand game" };
    if (ouvert && !hand) return { reject: "Suit and Grand games are open only as Hand games" };
    if (ouvert) schneider = schwarz = true;
    if (schwarz) schneider = true;
  }
  const contract: Contract = { game, hand, ouvert, schneider, schwarz };
  const s: State = { ...s0, players: { ...s0.players } };
  if (game === "grand") setPlayer(s, seat, { grands: s.players[seat].grands + 1 });
  if (hand) setPlayer(s, seat, { handGames: s.players[seat].handGames + 1 });
  const fh = d.active[0];
  const next: State = { ...s, phase: "playing", turn: fh, deal: { ...d, hands: { ...d.hands, [seat]: cards }, putAway, contract, leader: fh } };
  const events: Events = [{ name: "declared", data: { seat, contract, name: contractName(contract) } }];
  armTurn(next, ctx);
  return { state: next, events };
}

// ---------- play ----------

function play(s0: State, seat: number, card: unknown, ctx: GameContext, auto = false): Step {
  const d = s0.deal;
  if (s0.turn !== seat) return { reject: "Wait for your turn" };
  if (!isCard(card) || !d.hands[seat].includes(card)) return { reject: "That card is not in your hand" };
  const game = d.contract!.game;
  const trickCards = d.trick.map((t) => t.card);
  if (!legalCards(d.hands[seat], trickCards, game).includes(card)) {
    const led = trickCards[0];
    const what = game !== "null" && (led[1] === "J" || led[0] === game) ? "a trump" : { c: "clubs", s: "spades", h: "hearts", d: "diamonds" }[led[0]];
    return { reject: `Follow suit: play ${what}` };
  }
  const hands = { ...d.hands, [seat]: d.hands[seat].filter((c) => c !== card) };
  const trick = [...d.trick, { seat, card }];
  const played = [...d.played, { seat, card }];
  const events: Events = [{ name: "played", data: { seat, card, auto } }];
  let deal: Deal = { ...d, hands, trick, played };
  let s: State = { ...s0, deal };
  if (trick.length < 3) {
    s.turn = after(d.active, seat);
    armTurn(s, ctx);
    return { state: s, events };
  }
  const winner = trick[trickWinner(trick.map((t) => t.card), game)].seat;
  const points = cardPoints(trick.map((t) => t.card));
  deal = { ...deal, trick: [], leader: winner, lastTrick: { cards: trick, winner }, won: { ...d.won, [winner]: [...d.won[winner], ...trick.map((t) => t.card)] } };
  s = { ...s, deal, turn: winner, players: { ...s.players } };
  setPlayer(s, winner, { tricks: s.players[winner].tricks + 1 });
  events.push({ name: "trick", data: { winner, cards: trick, points } });
  // Null ends as soon as the declarer takes a trick; every other game after ten tricks.
  const done = played.length === 30 || (game === "null" && winner === d.declarer);
  if (done) return { state: endGame(s, events, ctx), events };
  armTurn(s, ctx);
  return { state: s, events };
}

// ---------- the end of a game ----------

function finish(s: State, entry: ListEntry, events: Events, ctx: GameContext): State {
  ctx.clearTimer("turn");
  const list = [...s.list, entry];
  events.push({ name: "result", data: entry });
  // The countdown to the next hand; with none (0) the timer holds until the board's Next hand (E-054's way, E-063).
  // After the last hand too: its result shows like every other, and the countdown leads to the final list (E-070).
  ctx.setTimer("next", s.resultMs > 0 ? s.resultMs : HOLD_MS);
  return { ...s, list, phase: "result", turn: null, nextAt: s.resultMs > 0 ? ctx.now() + s.resultMs : null, paused: null };
}

function passIn(s: State, events: Events, ctx: GameContext): State {
  const d = s.deal;
  const entry: ListEntry = {
    no: d.no, dealer: d.dealer, declarer: null, passedIn: true, game: "Passed in", contract: null, bid: 0, won: false, value: 0, level: 0, matadors: null,
    overbid: false, points: 0, tricks: 0, schneider: false, schwarz: false, scores: Object.fromEntries(s.order.map((x) => [x, 0])), totals: totals(s), skat: d.skat,
  };
  events.push({ name: "passedIn", data: { no: d.no } });
  return finish(s, entry, events, ctx);
}

function endGame(s0: State, events: Events, ctx: GameContext): State {
  const d = s0.deal;
  const seat = d.declarer!;
  const c = d.contract!;
  const points = cardPoints(d.won[seat]) + cardPoints(d.putAway);
  const r = settle(c, [...d.dealt[seat], ...d.skat], bidOf(d), points, tricksOf(d)[seat]);
  const scores = seegerFabian(r.won, r.value, seat, s0.order);
  const s: State = { ...s0, players: { ...s0.players } };
  const p = s.players[seat];
  setPlayer(s, seat, {
    won: p.won + (r.won ? 1 : 0),
    lost: p.lost + (r.won ? 0 : 1),
    nulls: p.nulls + (r.won && c.game === "null" ? 1 : 0),
    bestGame: r.won ? Math.max(p.bestGame, r.value) : p.bestGame,
    bestPoints: c.game === "null" ? p.bestPoints : Math.max(p.bestPoints, points),
    schneider: p.schneider + (r.won && r.schneider && c.game !== "null" ? 1 : 0),
    schwarz: p.schwarz + (r.won && r.schwarz && c.game !== "null" ? 1 : 0),
  });
  if (!r.won) for (const x of d.active) if (x !== seat) setPlayer(s, x, { defended: s.players[x].defended + 1 });
  const entry: ListEntry = {
    no: d.no, dealer: d.dealer, declarer: seat, passedIn: false, game: contractName(c), contract: c, bid: bidOf(d), won: r.won, value: r.value, level: r.level,
    matadors: c.game === "null" ? null : r.matadors, overbid: r.overbid, points, tricks: r.tricks, schneider: r.schneider, schwarz: r.schwarz, scores,
    totals: Object.fromEntries(s.order.map((x) => [x, totalOf(s, x) + scores[x]])), skat: d.putAway,
  };
  return finish(s, entry, events, ctx);
}

// ---------- views ----------

/**
 * The card points so far (E-068, setting *Show the card points*): the declarer's and the defenders', from the tricks
 * won. While the hand is played the skat is left out (the defenders must not learn what was put away); once it is over
 * the declarer's include the skat, as the ISkO counts them, so the two add up to 120 (unless Null ended early, where
 * no points are shown at all). Null when the setting is off, before the game is announced, and in Null.
 */
export function pointsOf(s: State): CardPoints | null {
  const d = s.deal;
  if (!s.showPoints || d.declarer === null || !d.contract || d.contract.game === "null") return null;
  const ended = s.phase === "result" || s.phase === "over";
  if (s.phase !== "playing" && !ended) return null;
  const skat = ended ? cardPoints(d.putAway) : 0;
  const declarer = cardPoints(d.won[d.declarer]) + skat;
  const defenders = d.active.filter((x) => x !== d.declarer).reduce((n, x) => n + cardPoints(d.won[x]), 0);
  return { declarer, defenders, skat: ended ? skat : null };
}

function roleOf(d: Deal, seat: number): Role | null {
  const i = d.active.indexOf(seat);
  if (i >= 0) return (["forehand", "middlehand", "rearhand"] as const)[i];
  return d.out === seat ? "out" : null;
}

function viewFor(s: State, seat: number | null): SeatView {
  const d = s.deal;
  const mine = seat !== null && d.hands[seat] ? d.hands[seat] : [];
  const ended = s.phase === "result" || s.phase === "over";
  const isDeclarer = seat !== null && seat === d.declarer;
  const myTurn = seat !== null && s.turn === seat;
  let skat: Card[] | null = null;
  if (ended && d.declarer !== null) skat = d.putAway;
  else if (ended) skat = d.skat;
  else if (isDeclarer && d.contract && d.tookSkat) skat = d.putAway;
  // The declarer who picked up the skat sees which two cards it brought until the game is announced (also after a
  // reload: the phone can't tell them from the hand); nobody else does.
  else if (isDeclarer && s.phase === "declare" && d.tookSkat) skat = d.skat;
  return {
    seat,
    phase: s.phase,
    handNo: d.no,
    hands: s.handsToPlay,
    order: s.order,
    active: d.active,
    dealer: d.dealer,
    out: d.out,
    names: Object.fromEntries(s.order.map((x) => [x, s.players[x].name])),
    totals: totals(s),
    turn: s.turn,
    myTurn,
    role: seat === null ? null : roleOf(d, seat),
    hand: mine,
    bidding: d.bidding,
    nextBid: nextBid(d.bidding.bid),
    declarer: d.declarer,
    bid: bidOf(d),
    tookSkat: d.tookSkat,
    contract: d.contract,
    skat,
    open: d.contract?.ouvert && d.declarer !== null && !ended ? d.hands[d.declarer] : null,
    trick: d.trick,
    leader: d.leader,
    played: d.played,
    lastTrick: d.lastTrick,
    tricks: tricksOf(d),
    legal: myTurn && s.phase === "playing" ? legalCards(mine, d.trick.map((t) => t.card), d.contract!.game) : [],
    last: s.list.at(-1) ?? null,
    list: s.list,
    winners: s.winners,
    resultMs: s.resultMs,
    paused: s.paused,
    seed: s.seed,
    points: pointsOf(s),
    bidHint: s.bidHint,
  };
}

// ---------- the countdown after a hand (E-063) ----------

/**
 * Pause and Resume on the board's result (board intents, sent for a player at the table; the dealer who sits out may
 * too). A paused countdown keeps the timer "next" armed with the longest hold, so the board's Next hand (skipTimer)
 * still deals at once; Resume continues from the time that was left, at least RESUME_MIN_MS.
 */
function countdown(s: State, name: "pause" | "resume", ctx: GameContext): Step {
  const last = s.list.length >= s.handsToPlay; // after the last hand the countdown leads to the final list (E-070)
  if (s.phase !== "result") return { reject: "There is no countdown to the next hand now" };
  if (s.resultMs <= 0) return { reject: last ? "No countdown to pause: tap the button for the final result" : "No countdown to pause: tap Next hand to go on" };
  if (name === "pause") {
    if (s.paused !== null) return { reject: "The countdown is paused already" };
    const left = Math.max(0, Math.min(s.resultMs, (s.nextAt ?? ctx.now()) - ctx.now()));
    ctx.setTimer("next", HOLD_MS);
    return { state: { ...s, paused: left, nextAt: null }, events: [{ name: "paused", data: { left } }] };
  }
  if (s.paused === null) return { reject: "The countdown is running" };
  const ms = Math.max(RESUME_MIN_MS, s.paused);
  ctx.setTimer("next", ms);
  return { state: { ...s, paused: null, nextAt: ctx.now() + ms }, events: [{ name: "resumed", data: { ms } }] };
}

// ---------- the game ----------

function onIntent(s: State, seat: number, intent: { name: string; payload?: unknown }, ctx: GameContext): Step {
  if (s.phase === "over") return { reject: "The game is over" };
  const p = (intent.payload ?? {}) as Record<string, unknown>;
  const d = s.deal;
  if (intent.name === "pause" || intent.name === "resume") return countdown(s, intent.name, ctx);
  if (!d.active.includes(seat)) return { reject: d.out === seat ? "You deal this hand and sit it out" : "You are not in this game" };
  if (s.phase === "result") return { reject: s.list.length >= s.handsToPlay ? "The final result is coming" : "The next hand is coming" };
  switch (intent.name) {
    case "bid":
    case "hold":
    case "pass":
      if (s.phase !== "bidding") return { reject: "The bidding is over" };
      {
        const r = bidding(s, seat, intent.name, p, ctx);
        if ("state" in r && r.state.phase !== "result" && r.state.phase !== "over") armTurn(r.state, ctx);
        return r;
      }
    case "pickup":
    case "hand": {
      if (s.phase !== "skat") return { reject: "There is no skat to decide on now" };
      if (seat !== d.declarer) return { reject: "Only the declarer decides on the skat" };
      const took = intent.name === "pickup";
      const deal: Deal = { ...d, tookSkat: took, hands: took ? { ...d.hands, [seat]: [...d.hands[seat], ...d.skat] } : d.hands };
      const next: State = { ...s, phase: "declare", deal };
      armTurn(next, ctx);
      return { state: next, events: [{ name: took ? "pickedUp" : "handGame", data: { seat } }] };
    }
    case "declare":
      if (s.phase !== "declare") return { reject: s.phase === "skat" ? "Take the skat or play Hand first" : "The game is announced already" };
      if (seat !== d.declarer) return { reject: "Only the declarer announces the game" };
      return declare(s, seat, p, ctx);
    case "play":
      if (s.phase !== "playing") return { reject: "Wait until the game is announced" };
      return play(s, seat, p.card, ctx);
  }
  return { reject: `unknown move ${intent.name}` };
}

/**
 * The hands to play at this table (E-066): the setting as chosen at a table of three (multiples of 3); at a table of
 * four rounded up to a multiple of 4 (3 → 4, 6 → 8, 18 → 20), so that everyone deals as often. One hand stays one.
 */
export function handsFor(chosen: number, players: number): number {
  const n = Math.max(1, Math.floor(chosen) || 1);
  return players >= 4 && n > 1 ? Math.ceil(n / 4) * 4 : n;
}

export default defineGame<State>({
  setup(ctx, settings) {
    const order = tableOrder(ctx.seats).slice(0, 4);
    const players: Record<number, Player> = {};
    for (const x of ctx.seats)
      players[x.seat] = { seat: x.seat, name: x.name, won: 0, lost: 0, defended: 0, grands: 0, nulls: 0, handGames: 0, bestGame: 0, highestBid: 0, bestPoints: 0, tricks: 0, schneider: 0, schwarz: 0, quiet: 0 };
    const base = {
      handsToPlay: handsFor(Number(settings.hands ?? 3), order.length),
      seed: Math.max(0, Math.floor(Number(settings.seed ?? 0))) || 0,
      turnMs: Math.max(0, Number(settings.turnSeconds ?? 0)) * 1000,
      resultMs: Math.max(0, Number(settings.nextSeconds ?? RESULT_MS / 1000)) * 1000,
      nextAt: null,
      paused: null,
      showPoints: settings.showPoints === true || settings.showPoints === "true",
      bidHint: settings.bidHint === true || settings.bidHint === "true",
      order,
      players,
      phase: "bidding",
      turn: null,
      list: [],
      winners: [],
    } as unknown as State;
    return startDeal(base, 1, ctx);
  },

  onIntent,

  onTimer(s, id, ctx) {
    if (id === "next" && s.phase === "result" && s.list.length >= s.handsToPlay) {
      // The last hand's result has been shown: the final list (E-070).
      const best = Math.max(...s.order.map((x) => totalOf(s, x)));
      const winners = s.order.filter((x) => totalOf(s, x) === best);
      return { state: { ...s, phase: "over", turn: null, nextAt: null, paused: null, winners }, events: [{ name: "won", data: { winners } }] };
    }
    if (id === "next" && s.phase === "result") {
      const next = startDeal(s, s.deal.no + 1, ctx);
      return { state: next, events: [{ name: "deal", data: { no: next.deal.no, dealer: next.deal.dealer } }] };
    }
    if (id === "turn" && s.turn !== null && s.phase !== "result" && s.phase !== "over") {
      // Out of time: the table moves for the player as an AI player would.
      const seat = s.turn;
      const m = agentFor().choose(viewFor(s, seat), ctx);
      if (m) {
        const r = m.name === "play" ? play(s, seat, (m.payload as { card: Card }).card, ctx, true) : onIntent(s, seat, m, ctx);
        if ("state" in r) return { state: r.state, events: [...r.events, { name: "auto", data: { seat } }] };
      }
      // The AI's move was refused (it shouldn't be, E-073): a declaration the rules always take, Grand with two
      // non-jacks put away; otherwise the clock starts again, so the turn never stalls.
      if (s.phase === "declare") {
        const hand = s.deal.hands[seat];
        const discard = s.deal.tookSkat ? hand.filter((c) => rankOf(c) !== "J").slice(0, 2) : undefined;
        const r = onIntent(s, seat, { name: "declare", payload: { game: "grand", ...(discard ? { discard } : {}) } }, ctx);
        if ("state" in r) return { state: r.state, events: [...r.events, { name: "auto", data: { seat } }] };
      }
      armTurn(s, ctx);
      return { state: s };
    }
    return { state: s };
  },

  // Another player took over the seat (games-service D-159): the cards and the list stay, the name changes.
  onSeatChanged(s, seat) {
    const p = s.players[seat.seat];
    return p ? { state: { ...s, players: { ...s.players, [seat.seat]: { ...p, name: seat.name } } } } : { state: s };
  },

  view: (s, seat) => viewFor(s, seat),
  boardView: (s) => {
    const v = viewFor(s, null);
    return { ...v, seat: null, hand: [], legal: [], myTurn: false, role: null };
  },

  isOver(s) {
    if (s.phase !== "over") return null;
    const total = (seat: number) => totalOf(s, seat);
    const ranking = [...s.order].sort((a, b) => total(b) - total(a));
    const names = s.winners.map((x) => s.players[x].name);
    const best = total(ranking[0]);
    const scores = (f: (p: Player) => number) => s.order.map((seat) => ({ seat, score: f(s.players[seat]) }));
    const awards = [
      mostAward({ id: "soloist", icon: "🎩", title: "Soloist", blurb: "Won the most games as declarer." }, scores((p) => p.won), (n) => count(n, "game")),
      mostAward({ id: "bold-bidder", icon: "📣", title: "Bold Bidder", blurb: "Played the most games as declarer." }, scores((p) => p.won + p.lost), (n) => count(n, "game")),
      mostAward({ id: "big-game", icon: "💎", title: "Big Game", blurb: "Won the game worth the most." }, scores((p) => p.bestGame), (n) => `worth ${n}`),
      mostAward({ id: "high-bidder", icon: "📈", title: "High Bidder", blurb: "Bid or held the highest value." }, scores((p) => p.highestBid), (n) => `${n}`),
      mostAward({ id: "grand-master", icon: "👑", title: "Grand Master", blurb: "Played the most Grands." }, scores((p) => p.grands), (n) => count(n, "Grand")),
      mostAward({ id: "zero-hero", icon: "🕳️", title: "Zero Hero", blurb: "Won the most Null games." }, scores((p) => p.nulls), (n) => count(n, "Null game")),
      mostAward({ id: "bare-hands", icon: "✋", title: "Bare Hands", blurb: "Played the most Hand games." }, scores((p) => p.handGames), (n) => count(n, "Hand game")),
      mostAward({ id: "the-wall", icon: "🧱", title: "The Wall", blurb: "Defended against the most lost games." }, scores((p) => p.defended), (n) => count(n, "game")),
      mostAward({ id: "point-collector", icon: "🧮", title: "Point Collector", blurb: "Took the most card points in one game as declarer." }, scores((p) => p.bestPoints), (n) => count(n, "point")),
      mostAward({ id: "trick-taker", icon: "🃏", title: "Trick Taker", blurb: "Took the most tricks." }, scores((p) => p.tricks), (n) => count(n, "trick")),
      mostAward({ id: "tailor", icon: "✂️", title: "Tailor", blurb: "Won the most games Schneider." }, scores((p) => p.schneider), (n) => count(n, "game")),
      mostAward({ id: "black-out", icon: "🌑", title: "Black Out", blurb: "Won a game taking every trick." }, scores((p) => p.schwarz), (n) => count(n, "game")),
      mostAward({ id: "wallflower", icon: "🌼", title: "Wallflower", blurb: "Passed without a word the most often." }, scores((p) => p.quiet), (n) => count(n, "hand")),
      leastAward({ id: "steady-hand", icon: "🧘", title: "Steady Hand", blurb: "Lost the fewest games as declarer." }, scores((p) => p.lost), (n) => count(n, "game")),
    ].filter((a): a is GameAward => a !== null);
    return {
      text: `${list(names)} ${names.length === 1 ? "wins" : "win"} with ${count(best, "point")} after ${count(s.list.length, "hand")} (seed ${s.seed}).`,
      highlights: { winners: names, hands: s.list.length, seed: s.seed, totals: Object.fromEntries(s.order.map((x) => [s.players[x].name, total(x)])) },
      table: {
        columns: ["Player", "Points", "Won", "Lost", "Defended"],
        rows: ranking.map((x) => {
          const p = s.players[x];
          return [p.name, total(x), p.won, p.lost, p.defended];
        }),
      },
      awards,
    };
  },

  // The AI option "level" (E-057, E-319): "strong" (the default) plays Monte Carlo with a double-dummy solver, "basic" by
  // rules of thumb. It runs in a worker thread (manifest ai.worker), so a search never holds the table.
  ai(view, _seat, ctx, options) {
    return agentFor((options as { level?: string } | undefined)?.level ?? "strong").choose(view as unknown as SeatView, ctx);
  },

  aiFallback(view, _seat, ctx) {
    return agentFor("basic").choose(view as unknown as SeatView, ctx);
  },

  describe(step: StepInfo<State>) {
    const a = step.after;
    const columns = { hand: a.deal.no, game: a.deal.contract ? contractName(a.deal.contract) : "" };
    if (step.kind === "intent" && !step.accepted) return { text: `${step.intent?.name} refused: ${step.reason ?? "?"}`, columns };
    if (step.kind === "intent") {
      const p = (step.intent?.payload ?? {}) as Record<string, unknown>;
      switch (step.intent?.name) {
        case "bid":
          return { text: `bids ${p.value}`, columns };
        case "hold":
          return { text: `holds ${step.before.deal.bidding.bid}`, columns };
        case "pass":
          return { text: "passes", columns };
        case "pickup":
          return { text: "takes the skat", columns };
        case "hand":
          return { text: "plays Hand", columns };
        case "declare":
          return { text: `announces ${columns.game}`, columns };
        case "play":
          return { text: `plays the ${cardName(String(p.card))}`, columns };
        case "pause":
        case "resume": {
          const what = a.list.length >= a.handsToPlay ? "the final result" : "the next hand";
          return { text: `${step.intent.name === "pause" ? "pauses" : "resumes"} the countdown to ${what}`, columns };
        }
      }
    }
    if (step.kind === "timer") return { text: step.timer === "next" ? `Hand ${a.deal.no} is dealt` : "Out of time: the table moves for them", columns };
    return null;
  },
});
