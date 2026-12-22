// The Hong Kong game for four players (docs/mahjong-plan.md sections 3 and 4, E-163–E-166): pure functions on a
// plain-JSON state. The deal, the wall with its live and dead ends, flowers and seasons, draw and discard, the claim
// window after every discard (Mahjong before pung/kong before chow, the head bump), concealed and added kongs, robbing
// a kong, the win and its faan, payments, the dealer, the winds and the game's length, the wall running out.
//
// Every function that answers an intent takes the state as read-only and returns a new one, or a refusal.
import { score, points, type Meld, type Score, type WinContext } from "./faan.ts";
import { shanten, waits as waitsOf } from "./hand.ts";
import { countsOf, isBonus, kindName, kindOf, KINDS, rng, shuffle, suitOf, TILES, WIND_NAMES } from "./tiles.ts";

export type Length = "hand" | "east" | "two" | "full";
export interface HkSettings {
  minFaan: number;
  limit: number;
  payment: "shared" | "discarder";
  claimMs: number;
  turnMs: number;
  length: Length;
  autoDraw: boolean;
  showWaits: boolean;
  seed: number;
}

export interface HkMeld extends Meld {
  tiles: number[];
  /** The seat the claimed tile came from (null: from the own hand). */
  from: number | null;
  /** The claimed tile. */
  claimed: number | null;
}

export interface Stats {
  won: number;
  selfDrawn: number;
  dealtIn: number;
  biggest: number;
  bonus: number;
  kongs: number;
  robbed: number;
  streak: number;
  bestStreak: number;
  oneSuit: number;
  limits: number;
  quickest: number;
  lastTile: number;
  points: number;
}

export interface Player {
  seat: number;
  name: string;
  ai: boolean;
  /** Concealed tiles, in the player's own order. */
  hand: number[];
  melds: HkMeld[];
  bonus: number[];
  /** The discard row (tiles claimed from it are taken out). */
  discards: number[];
  score: number;
  /** Tiles drawn this hand (live and dead end). */
  drawn: number;
  stats: Stats;
  /** The tile to discard when the turn time runs out (a quiet intent). */
  selected: number | null;
  /** The player's own places for their hidden tiles (E-178): SLOTS places, null where one is empty. A tile that goes
   *  leaves its place empty; a tile that comes takes the place emptied last (syncSlots). Absent until the first sync. */
  slots?: (number | null)[];
  /** Places emptied, the last one last. */
  gaps?: number[];
  /** The hand the places belong to (a new deal starts them afresh). */
  slotsHand?: number;
}

export type Opt = { type: "win"; faan: number } | { type: "kong" } | { type: "pung" } | { type: "chow"; runs: number[] };
export interface Answer {
  type: "win" | "kong" | "pung" | "chow" | "pass";
  run?: number;
}
export interface Window {
  kind: "discard" | "rob";
  tile: number;
  from: number;
  opened: number;
  options: Record<string, Opt[]>;
  answers: Record<string, Answer | null>;
  /** Seats that pulled the tile toward their box on the board with more than one claim to choose (E-170): their
   *  phone asks which. */
  pulled?: Record<string, boolean>;
}

export interface HandResult {
  hand: number;
  prevailing: number;
  dealer: number;
  winner: number | null;
  from: number | null;
  selfDrawn: boolean;
  tile: number | null;
  faan: number;
  base: number;
  limit: boolean;
  items: { name: string; faan: number; bonus?: boolean }[];
  points: number;
  changes: Record<string, number>;
  /** Every hand, revealed at the end of a hand: concealed tiles, melds and bonus tiles per seat. */
  hands: Record<string, { hand: number[]; melds: HkMeld[]; bonus: number[] }>;
}

export interface HkState {
  mode: "hk";
  v: number;
  /** The background drawn for this game (E-182), shown when the table's choice is Random. */
  background?: string;
  settings: HkSettings;
  order: number[];
  players: Record<string, Player>;
  /** The wall: index 0 is the live end, the last tile the dead end. */
  wall: number[];
  /** Tiles taken from the dead end this hand. */
  dead: number;
  dice: [number, number];
  firstDealer: number;
  dealer: number;
  prevailing: number;
  /** How often the deal has passed on in this wind's round (4: the wind moves on). */
  passes: number;
  hand: number;
  phase: "turn" | "claim" | "rob" | "handOver" | "over";
  turn: number;
  needDraw: boolean;
  /** The tile the player whose turn it is has just drawn (a self-drawn win is possible). */
  drawn: number | null;
  /** The tile just drawn replaced a kong or a flower (Wikipedia's "Win by Kong" counts both, E-167). */
  replacement: "kong" | "flower" | null;
  discards: number;
  claimed: boolean;
  window: Window | null;
  /** An added kong waiting for the rob window: the meld's index. */
  addedKong: { seat: number; meld: number; tile: number } | null;
  last: HandResult | null;
  results: { winner: number | null; faan: number; selfDrawn: boolean; from: number | null }[];
  /** Last discard on the table (for the board's mark), null after it was claimed or a new turn began. */
  lastDiscard: { seat: number; tile: number } | null;
  /** The deal is being shown on the board and the phones (E-194): from the deal until its timer; the AI players wait. */
  dealing?: boolean;
}

export interface Ctx {
  now(): number;
  setTimer(id: string, ms: number): void;
  clearTimer(id: string): void;
}
export interface Ev {
  name: string;
  data?: unknown;
}
export type Result = { state: HkState; events: Ev[] } | { reject: string };

export const MIN_WINDOW_MS = 1000;
export const HAND_PAUSE_MS = 20000;
/** The deal shown on the board and the phones (E-194): the length of the "deal" timer every deal starts, their shared
 *  clock (assets/deal-hk.js has the same; tests/mahjong-deal.test.ts keeps the two equal). */
export const DEAL_MS = 8000;
/** A safety net for very long games (dealers winning or draws without end): the game ends after this many hands per
 *  wind's round played. A real game hardly reaches it. */
export const HANDS_PER_WIND_CAP = 16;

const winds = { hand: 1, east: 1, two: 2, full: 4 } as const;

const emptyStats = (): Stats => ({ won: 0, selfDrawn: 0, dealtIn: 0, biggest: -1, bonus: 0, kongs: 0, robbed: 0, streak: 0, bestStreak: 0, oneSuit: 0, limits: 0, quickest: 0, lastTile: 0, points: 0 });

/** Seats in turn order: south, east, north, west (play passes to the right; seen from above, counter-clockwise). */
export function turnOrder(seats: { seat: number; edge: string }[]): number[] {
  const at = (e: string) => seats.find((s) => s.edge === e)?.seat;
  const order = ["south", "east", "north", "west"].map(at).filter((s): s is number => s !== undefined);
  // Seats on other edges (not in a four-seat layout) follow in seat order.
  for (const s of seats) if (!order.includes(s.seat)) order.push(s.seat);
  return order;
}

export const next = (s: HkState, seat: number) => s.order[(s.order.indexOf(seat) + 1) % s.order.length]!;
/** A seat's wind for this hand: East 0 for the dealer, then in turn order. */
export const seatWind = (s: HkState, seat: number) => (s.order.indexOf(seat) - s.order.indexOf(s.dealer) + 4) % 4;
const P = (s: HkState, seat: number) => s.players[seat]!;

export function setupHk(seats: { seat: number; name: string; kind: string; edge: string }[], settings: HkSettings): HkState {
  const order = turnOrder(seats);
  const r = rng((settings.seed * 7919 + 17) >>> 0);
  const dice: [number, number] = [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
  const firstDealer = order[(dice[0] + dice[1] - 1) % order.length]!;
  const players: Record<string, Player> = {};
  for (const x of seats)
    players[x.seat] = { seat: x.seat, name: x.name, ai: x.kind === "ai", hand: [], melds: [], bonus: [], discards: [], score: 0, drawn: 0, stats: emptyStats(), selected: null };
  const s: HkState = {
    mode: "hk", v: 0, settings, order, players, wall: [], dead: 0, dice, firstDealer, dealer: firstDealer, prevailing: 0, passes: 0, hand: 0,
    phase: "turn", turn: firstDealer, needDraw: false, drawn: null, replacement: null, discards: 0, claimed: false, window: null, addedKong: null,
    last: null, results: [], lastDiscard: null,
  };
  return s;
}

// ---------------------------------------------------------------- the deal

/** Deals a new hand (mutates `s`, a copy). */
export function deal(s: HkState, events: Ev[], ctx: Ctx) {
  s.hand++;
  const r = rng((s.settings.seed * 1009 + s.hand * 101 + 7) >>> 0);
  s.wall = shuffle(Array.from({ length: TILES }, (_, i) => i), r);
  s.dead = 0;
  if (s.hand > 1) s.dice = [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
  for (const seat of s.order) Object.assign(P(s, seat), { hand: [], melds: [], bonus: [], discards: [], drawn: 0, selected: null });
  const from = s.order.indexOf(s.dealer);
  for (let round = 0; round < 13; round++) for (let k = 0; k < 4; k++) P(s, s.order[(from + k) % 4]!).hand.push(s.wall.shift()!);
  P(s, s.dealer).hand.push(s.wall.shift()!);
  s.phase = "turn";
  s.turn = s.dealer;
  s.needDraw = false;
  s.drawn = null;
  s.replacement = null;
  s.discards = 0;
  s.claimed = false;
  s.window = null;
  s.addedKong = null;
  s.lastDiscard = null;
  s.v++;
  events.push({ name: "deal", data: { hand: s.hand, dealer: s.dealer, prevailing: s.prevailing, dice: s.dice } });
  // Flowers and seasons in the deal: from the dealer round in turn order, until no one holds one.
  for (let again = true; again; ) {
    again = false;
    for (let k = 0; k < 4; k++) {
      const p = P(s, s.order[(from + k) % 4]!);
      while (p.hand.some(isBonus)) {
        const b = p.hand.find(isBonus)!;
        p.hand = p.hand.filter((t) => t !== b);
        p.bonus.push(b);
        p.stats.bonus++;
        events.push({ name: "flower", data: { seat: p.seat, tile: b } });
        if (!s.wall.length) return washout(s, events, ctx);
        p.hand.push(s.wall.pop()!);
        s.dead++;
        again = true;
      }
    }
  }
  for (const seat of s.order) if (P(s, seat).bonus.length === 8) return win(s, seat, null, null, events, ctx, { selfDrawn: true });
  // The deal is shown on the board and the phones (E-194): its timer is their shared clock, and until it runs out the AI
  // players wait (`dealing`); the dealer's phone waits for it too, so the dealer's turn time starts after it.
  s.dealing = true;
  ctx.setTimer("deal", DEAL_MS);
  startTurn(s, ctx, DEAL_MS);
}

function startTurn(s: HkState, ctx: Ctx, extra = 0) {
  ctx.clearTimer("turn");
  if (s.settings.turnMs > 0) ctx.setTimer("turn", s.settings.turnMs + extra);
}

/** Draw for the player whose turn it is, from the live end or (a replacement) the dead end, flowers set aside. */
function drawTile(s: HkState, events: Ev[], ctx: Ctx, dead: boolean): boolean {
  const p = P(s, s.turn);
  for (let first = true; ; first = false) {
    if (!s.wall.length) {
      washout(s, events, ctx);
      return false;
    }
    const fromDead = dead || !first;
    const t = fromDead ? s.wall.pop()! : s.wall.shift()!;
    if (fromDead) s.dead++;
    p.drawn++;
    events.push({ name: "draw", data: { seat: p.seat, end: fromDead ? "dead" : "live" } });
    if (isBonus(t)) {
      p.bonus.push(t);
      p.stats.bonus++;
      events.push({ name: "flower", data: { seat: p.seat, tile: t } });
      if (p.bonus.length === 8) {
        s.drawn = null;
        win(s, p.seat, null, null, events, ctx, { selfDrawn: true });
        return false;
      }
      // A flower's replacement counts as a replacement tile, like a kong's (E-167).
      s.replacement = "flower";
      continue;
    }
    p.hand.push(t);
    s.drawn = t;
    s.needDraw = false;
    return true;
  }
}

// ---------------------------------------------------------------- what a seat may do

const exposedCount = (p: Player) => p.melds.length;
const handKinds = (p: Player) => p.hand.map(kindOf);

function winContext(s: HkState, seat: number, concealedKinds: number[], winKind: number, extra: Partial<WinContext>): WinContext {
  const p = P(s, seat);
  return {
    concealed: concealedKinds,
    melds: p.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed })),
    bonus: p.bonus.map(kindOf),
    seatWind: seatWind(s, seat),
    prevailing: s.prevailing,
    winKind,
    selfDrawn: false,
    ...extra,
  };
}

/** The dealer's first 14 tiles as dealt: nothing drawn, laid down, discarded or claimed yet (a win now is a Heavenly hand). */
const dealtHand = (s: HkState, seat: number) =>
  seat === s.dealer && s.discards === 0 && !s.claimed && s.drawn === null && P(s, seat).melds.length === 0;

/** The score a self-drawn win would have now (the player whose turn it is), or null. */
export function selfWin(s: HkState, seat: number): Score | null {
  if (s.phase !== "turn" || s.turn !== seat || s.needDraw) return null;
  const p = P(s, seat);
  if (s.drawn === null && !dealtHand(s, seat)) return null;
  const winKind = kindOf(s.drawn ?? p.hand[p.hand.length - 1]!);
  const sc = score(
    winContext(s, seat, handKinds(p), winKind, {
      selfDrawn: true,
      lastTile: s.wall.length === 0,
      kongReplacement: s.replacement !== null,
      heavenly: dealtHand(s, seat),
    }),
    s.settings.limit,
  );
  return sc && sc.base >= s.settings.minFaan ? sc : null;
}

/** Kongs the player whose turn it is may declare: concealed (four in the hand) or added (onto an own pung). */
export function kongOptions(s: HkState, seat: number): { kind: number; how: "concealed" | "added" }[] {
  if (s.phase !== "turn" || s.turn !== seat || s.needDraw || !s.wall.length) return [];
  const p = P(s, seat);
  const c = countsOf(p.hand);
  const out: { kind: number; how: "concealed" | "added" }[] = [];
  for (let k = 0; k < KINDS; k++) if (c[k] === 4) out.push({ kind: k, how: "concealed" });
  for (const m of p.melds) if (m.type === "pung" && c[m.kind]! > 0) out.push({ kind: m.kind, how: "added" });
  return out;
}

/** What `seat` may claim of the discard `tile` from `from`. */
function claimOptions(s: HkState, seat: number, tile: number, from: number, kind: "discard" | "rob"): Opt[] {
  const p = P(s, seat);
  const k = kindOf(tile);
  const c = countsOf(p.hand);
  const out: Opt[] = [];
  const kinds = [...handKinds(p), k];
  const earthly = kind === "discard" && from === s.dealer && s.discards === 1 && !s.claimed;
  const sc = score(winContext(s, seat, kinds, k, { robbingKong: kind === "rob", earthly, lastTile: kind === "discard" && s.wall.length === 0 }), s.settings.limit);
  if (sc && sc.base >= s.settings.minFaan) out.push({ type: "win", faan: sc.faan });
  if (kind === "rob" || !s.wall.length) return out;
  if (c[k]! >= 3) out.push({ type: "kong" });
  if (c[k]! >= 2) out.push({ type: "pung" });
  if (seat === next(s, from) && k < 27) {
    const runs: number[] = [];
    for (let low = k - 2; low <= k; low++) {
      if (low < 0 || suitOf(low) !== suitOf(k) || low % 9 > 6) continue;
      if ([low, low + 1, low + 2].every((x) => x === k || c[x]! > 0)) runs.push(low);
    }
    if (runs.length) out.push({ type: "chow", runs });
  }
  return out;
}

// ---------------------------------------------------------------- intents

const stale = (s: HkState, p: Record<string, unknown> | undefined) => p && p.v !== undefined && p.v !== s.v;
const STALE = "The table moved on: try again";

export function onDraw(s0: HkState, seat: number, p: Record<string, unknown> | undefined, ctx: Ctx): Result {
  if (s0.phase !== "turn") return { reject: "Wait for your turn" };
  if (s0.turn !== seat) return { reject: "It is not your turn" };
  if (!s0.needDraw) return { reject: "You have drawn already: discard a tile" };
  if (stale(s0, p)) return { reject: STALE };
  const s = structuredClone(s0);
  const events: Ev[] = [];
  s.v++;
  s.replacement = null;
  if (drawTile(s, events, ctx, false)) s.lastDiscard = null;
  return { state: s, events };
}

export function onDiscard(s0: HkState, seat: number, p: Record<string, unknown> | undefined, ctx: Ctx): Result {
  if (s0.phase !== "turn") return { reject: "Wait for your turn" };
  if (s0.turn !== seat) return { reject: "It is not your turn" };
  if (s0.needDraw) return { reject: "Draw a tile first" };
  if (stale(s0, p)) return { reject: STALE };
  const tile = Number(p?.tile);
  if (!P(s0, seat).hand.includes(tile)) return { reject: "That tile is not in your hand" };
  const s = structuredClone(s0);
  return { state: s, events: discard(s, seat, tile, ctx) };
}

function discard(s: HkState, seat: number, tile: number, ctx: Ctx): Ev[] {
  const p = P(s, seat);
  s.dealing = false; // (the game has moved on: the AI players answer at once, E-194)
  p.hand = p.hand.filter((t) => t !== tile);
  p.discards.push(tile);
  p.selected = null;
  s.discards++;
  s.drawn = null;
  s.replacement = null;
  s.lastDiscard = { seat, tile };
  s.v++;
  ctx.clearTimer("turn");
  const events: Ev[] = [{ name: "discard", data: { seat, tile } }];
  openWindow(s, "discard", tile, seat, ctx, events);
  return events;
}

function openWindow(s: HkState, kind: "discard" | "rob", tile: number, from: number, ctx: Ctx, events: Ev[]) {
  const options: Record<string, Opt[]> = {};
  const answers: Record<string, Answer | null> = {};
  for (const seat of s.order) {
    if (seat === from) continue;
    const o = claimOptions(s, seat, tile, from, kind);
    if (o.length) (options[seat] = o), (answers[seat] = null);
  }
  s.phase = kind === "rob" ? "rob" : "claim";
  s.window = { kind, tile, from, opened: ctx.now(), options, answers };
  // Nobody sees who may claim: a window with no choice for anyone stays open its least time too.
  ctx.setTimer("claim", Object.keys(options).length ? s.settings.claimMs : MIN_WINDOW_MS);
  events.push({ name: "window", data: { kind, tile, from } });
}

export function onKong(s0: HkState, seat: number, p: Record<string, unknown> | undefined, ctx: Ctx): Result {
  if (s0.phase !== "turn" || s0.turn !== seat) return { reject: "It is not your turn" };
  if (s0.needDraw) return { reject: "Draw a tile first" };
  if (stale(s0, p)) return { reject: STALE };
  const kind = Number(p?.kind);
  const opt = kongOptions(s0, seat).find((o) => o.kind === kind);
  if (!opt) return { reject: s0.wall.length ? "You can't make a kong of that tile" : "No tile is left to replace a kong" };
  const s = structuredClone(s0);
  const pl = P(s, seat);
  const events: Ev[] = [];
  s.v++;
  ctx.clearTimer("turn");
  if (opt.how === "concealed") {
    const tiles = pl.hand.filter((t) => kindOf(t) === kind);
    pl.hand = pl.hand.filter((t) => kindOf(t) !== kind);
    pl.melds.push({ type: "kong", kind, concealed: true, tiles, from: null, claimed: null });
    pl.stats.kongs++;
    events.push({ name: "kong", data: { seat, kind, how: "concealed" } });
    s.replacement = "kong";
    s.drawn = null;
    if (drawTile(s, events, ctx, true)) (s.replacement = "kong"), startTurn(s, ctx);
    return { state: s, events };
  }
  // An added kong: the others may rob it first.
  const tile = pl.hand.find((t) => kindOf(t) === kind)!;
  const meld = pl.melds.findIndex((m) => m.type === "pung" && m.kind === kind);
  s.addedKong = { seat, meld, tile };
  s.drawn = null;
  events.push({ name: "kong", data: { seat, kind, how: "added", tile } });
  openWindow(s, "rob", tile, seat, ctx, events);
  return { state: s, events };
}

export function onWin(s0: HkState, seat: number, p: Record<string, unknown> | undefined, ctx: Ctx): Result {
  if (s0.phase !== "turn" || s0.turn !== seat) return { reject: "It is not your turn" };
  if (stale(s0, p)) return { reject: STALE };
  if (s0.needDraw) return { reject: "Draw a tile first" };
  const sc = selfWin(s0, seat);
  if (!sc) return { reject: winRefusal(s0, seat) };
  const s = structuredClone(s0);
  const events: Ev[] = [];
  const pl = P(s, seat);
  win(s, seat, null, s.drawn ?? pl.hand[pl.hand.length - 1]!, events, ctx, {
    selfDrawn: true,
    lastTile: s.wall.length === 0,
    kongReplacement: s.replacement !== null,
    heavenly: dealtHand(s, seat),
  });
  return { state: s, events };
}

function winRefusal(s: HkState, seat: number): string {
  const p = P(s, seat);
  if (s.drawn === null && !dealtHand(s, seat)) return "You can win on a tile you drew, or claim a discard";
  const sc = score(winContext(s, seat, handKinds(p), kindOf(s.drawn ?? p.hand.at(-1)!), { selfDrawn: true }), s.settings.limit);
  if (!sc) return "Your hand is not complete";
  return `Your hand has ${sc.base} faan; ${s.settings.minFaan} are needed to win`;
}

export function onClaim(s0: HkState, seat: number, name: string, p: Record<string, unknown> | undefined, ctx: Ctx): Result {
  const w = s0.window;
  if (!w || (s0.phase !== "claim" && s0.phase !== "rob")) return { reject: "No discard to claim now" };
  if (p && p.v !== undefined && p.v !== s0.v) return { reject: STALE };
  const opts = w.options[seat];
  if (!opts) return { reject: seat === w.from ? "You can't claim your own tile" : "You can't claim this tile" };
  let answer: Answer;
  // Pulled on the board (E-170): no type. One claim possible: that one; several: the phone asks which.
  if (name === "claim" && (p?.type === undefined || p?.type === "any")) {
    const choices = opts.flatMap((o): Answer[] => (o.type === "chow" ? o.runs.map((run) => ({ type: "chow" as const, run })) : [{ type: o.type }]));
    if (choices.length !== 1) {
      if (w.pulled?.[seat] || w.answers[seat]) return { reject: w.answers[seat] ? "You have answered already: change it on your phone" : "Choose your claim on your phone" };
      const s = structuredClone(s0);
      s.window!.pulled = { ...(s.window!.pulled ?? {}), [seat]: true };
      return { state: s, events: [] };
    }
    answer = choices[0]!;
  } else if (name === "pass") answer = { type: "pass" };
  else {
    const type = String(p?.type);
    const o = opts.find((x) => x.type === type);
    if (!o) return { reject: type === "win" ? "That tile doesn't complete your hand" : `You can't ${type === "chow" ? "chow" : type === "kong" ? "kong" : "pung"} this tile` };
    if (o.type === "chow") {
      const run = p?.run === undefined ? o.runs[0]! : Number(p.run);
      if (!o.runs.includes(run)) return { reject: "That run can't be made with this tile" };
      answer = { type: "chow", run };
    } else answer = { type: o.type };
  }
  const s = structuredClone(s0);
  s.window!.answers[seat] = answer;
  const events: Ev[] = [];
  // Everyone with a choice has answered: close, but not before the window's least time.
  if (Object.values(s.window!.answers).every((a) => a !== null)) {
    const open = ctx.now() - s.window!.opened;
    if (open >= MIN_WINDOW_MS) {
      ctx.clearTimer("claim");
      closeWindow(s, events, ctx);
    } else ctx.setTimer("claim", MIN_WINDOW_MS - open);
  }
  return { state: s, events };
}

export function onArrange(s0: HkState, seat: number, p: Record<string, unknown> | undefined): Result {
  const pl = P(s0, seat);
  if (!pl) return { reject: "You have no hand" };
  const same = (a: number[]) => a.length === pl.hand.length && [...a].sort((x, y) => x - y).join() === [...pl.hand].sort((x, y) => x - y).join();
  // The places (E-178): SLOTS entries, a tile or null, the tiles exactly the hand's. Or the old form, the hand's order:
  // laid out from the first place on.
  let slots: (number | null)[];
  if (Array.isArray(p?.slots)) {
    const raw = p.slots as unknown[];
    if (raw.length !== SLOTS || raw.some((x) => x !== null && !Number.isInteger(x))) return { reject: "The table moved on: your hand changed" };
    slots = raw.map((x) => (x === null ? null : Number(x)));
  } else if (Array.isArray(p?.order)) {
    const order = (p.order as unknown[]).map(Number);
    slots = [...order, ...Array(Math.max(0, SLOTS - order.length)).fill(null)];
  } else return { reject: "The table moved on: your hand changed" };
  const tiles = slots.filter((t): t is number => t !== null);
  if (slots.length !== SLOTS || !same(tiles)) return { reject: "The table moved on: your hand changed" };
  const s = structuredClone(s0);
  const q = P(s, seat);
  q.slots = slots;
  q.gaps = (q.gaps ?? []).filter((g) => slots[g] === null);
  q.slotsHand = s.hand;
  q.hand = tiles;
  return { state: s, events: [] };
}

/** The times a table may give to claim a discard, in seconds (the manifest's `claimSeconds`). */
export const CLAIM_SECONDS = [3, 5, 8, 12, 20];

/**
 * A rule changed during the game (E-178): the time to claim a discard, from the board's gear. Any seated player may
 * change it (the board sends it for a player at the table); it counts from the next window, so a window that is open
 * keeps its time, and the step number stays (an answer sent meanwhile still counts).
 */
export function onRule(s0: HkState, p: Record<string, unknown> | undefined): Result {
  const secs = Number(p?.claimSeconds);
  if (!CLAIM_SECONDS.includes(secs)) return { reject: `The time to claim is one of ${CLAIM_SECONDS.join(", ")} seconds` };
  const s = structuredClone(s0);
  s.settings.claimMs = secs * 1000;
  return { state: s, events: [{ name: "rule", data: { claimSeconds: secs } }] };
}

/** The places of a hand on the phone (E-178): three rows of five. A hand holds 14 tiles at most, so at least one place
 *  is free, two between turns and three more for each set laid down. */
export const SLOTS = 15;

/**
 * Keeps every player's places in step with their hand (E-178), after every step: tiles that left the hand leave their
 * place empty (remembered as emptied, in order); tiles that came take the place emptied last that is still empty,
 * else the first empty one. Nothing moves to fill a gap. A new deal lays the hand out from the first place on. The
 * hand's order (`hand`) follows the places. Mutates `s` (a fresh state of the step).
 */
export function syncSlots(s: HkState) {
  for (const seat of s.order) {
    const p = P(s, seat);
    if (!p.slots || p.slotsHand !== s.hand || p.slots.length !== SLOTS) {
      p.slots = [...p.hand.slice(0, SLOTS), ...Array(Math.max(0, SLOTS - p.hand.length)).fill(null)];
      p.gaps = [];
      p.slotsHand = s.hand;
    }
    const slots = p.slots, gaps = p.gaps ?? (p.gaps = []);
    const inHand = new Set(p.hand);
    slots.forEach((t, i) => {
      if (t !== null && !inHand.has(t)) {
        slots[i] = null;
        gaps.push(i);
      }
    });
    const placed = new Set(slots);
    for (const t of p.hand) {
      if (placed.has(t)) continue;
      let at = -1;
      while (gaps.length && at < 0) {
        const g = gaps.pop()!;
        if (slots[g] === null) at = g;
      }
      if (at < 0) at = slots.indexOf(null);
      if (at < 0) slots.push(t); // (never: a hand has fewer tiles than places)
      else slots[at] = t;
    }
    p.gaps = gaps.filter((g) => slots[g] === null).slice(-SLOTS);
    p.hand = slots.filter((t): t is number => t !== null);
  }
}

export function onSelect(s0: HkState, seat: number, p: Record<string, unknown> | undefined): Result {
  const pl = P(s0, seat);
  if (!pl) return { reject: "You have no hand" };
  const tile = p?.tile === null ? null : Number(p?.tile);
  if (tile !== null && !pl.hand.includes(tile)) return { reject: "That tile is not in your hand" };
  const s = structuredClone(s0);
  P(s, seat).selected = tile;
  return { state: s, events: [] };
}

// ---------------------------------------------------------------- timers

export function onClaimTimer(s0: HkState, ctx: Ctx): Result {
  if (!s0.window) return { state: s0, events: [] };
  const s = structuredClone(s0);
  const events: Ev[] = [];
  closeWindow(s, events, ctx);
  return { state: s, events };
}

/** The turn time ran out: draw if needed, then discard the selected tile (or the drawn one). */
export function onTurnTimer(s0: HkState, ctx: Ctx): Result {
  if (s0.phase !== "turn") return { state: s0, events: [] };
  const s = structuredClone(s0);
  const events: Ev[] = [{ name: "timeUp", data: { seat: s.turn } }];
  if (s.needDraw && !drawTile(s, events, ctx, false)) return { state: s, events };
  const p = P(s, s.turn);
  const tile = p.selected !== null && p.hand.includes(p.selected) ? p.selected : (s.drawn ?? p.hand[p.hand.length - 1]!);
  events.push(...discard(s, s.turn, tile, ctx));
  return { state: s, events };
}

/** The deal has been shown (E-194): the AI players may play. Nothing else changes. */
export function onDealTimer(s0: HkState): Result {
  if (!s0.dealing) return { state: s0, events: [] };
  return { state: { ...s0, dealing: false }, events: [] };
}

export function onHandTimer(s0: HkState, ctx: Ctx): Result {
  if (s0.phase !== "handOver") return { state: s0, events: [] };
  const s = structuredClone(s0);
  const events: Ev[] = [{ name: "nextHand", data: { hand: s.hand + 1 } }];
  deal(s, events, ctx);
  return { state: s, events };
}

// ---------------------------------------------------------------- the window closes

function closeWindow(s: HkState, events: Ev[], ctx: Ctx) {
  const w = s.window!;
  s.window = null;
  // Answers in turn order after the discarder: the first Mahjong wins (the head bump), then pung or kong, then chow.
  const after: number[] = [];
  for (let k = 1; k < s.order.length; k++) after.push(s.order[(s.order.indexOf(w.from) + k) % s.order.length]!);
  const pick = (types: string[]) => after.find((seat) => types.includes(w.answers[seat]?.type ?? "pass"));
  const winner = pick(["win"]);
  if (w.kind === "rob") {
    const ak = s.addedKong!;
    s.addedKong = null;
    if (winner !== undefined) {
      const maker = P(s, ak.seat);
      maker.hand = maker.hand.filter((t) => t !== ak.tile);
      events.push({ name: "robbed", data: { seat: winner, from: ak.seat, tile: ak.tile } });
      P(s, winner).stats.robbed++;
      win(s, winner, ak.seat, ak.tile, events, ctx, { robbingKong: true });
      return;
    }
    const maker = P(s, ak.seat);
    maker.hand = maker.hand.filter((t) => t !== ak.tile);
    const m = maker.melds[ak.meld]!;
    m.type = "kong";
    m.tiles.push(ak.tile);
    maker.stats.kongs++;
    s.phase = "turn";
    s.turn = ak.seat;
    s.v++;
    events.push({ name: "kongMade", data: { seat: ak.seat, kind: m.kind } });
    if (drawTile(s, events, ctx, true)) (s.replacement = "kong"), startTurn(s, ctx);
    return;
  }
  if (winner !== undefined) {
    const from = P(s, w.from);
    from.discards = from.discards.filter((t) => t !== w.tile);
    const earthly = w.from === s.dealer && s.discards === 1 && !s.claimed;
    win(s, winner, w.from, w.tile, events, ctx, { earthly, lastTile: s.wall.length === 0 });
    return;
  }
  const taker = pick(["kong", "pung"]) ?? pick(["chow"]);
  s.phase = "turn";
  s.v++;
  if (taker === undefined) {
    s.turn = next(s, w.from);
    s.drawn = null;
    s.replacement = null;
    if (!s.wall.length) return washout(s, events, ctx);
    s.needDraw = true;
    if (s.settings.autoDraw) {
      if (!drawTile(s, events, ctx, false)) return;
      s.lastDiscard = null;
    }
    startTurn(s, ctx);
    return;
  }
  const a = w.answers[taker]!;
  const pl = P(s, taker);
  const from = P(s, w.from);
  from.discards = from.discards.filter((t) => t !== w.tile);
  const k = kindOf(w.tile);
  let kinds: number[];
  if (a.type === "chow") kinds = [a.run!, a.run! + 1, a.run! + 2].filter((x) => x !== k);
  else kinds = a.type === "kong" ? [k, k, k] : [k, k];
  const used: number[] = [];
  for (const x of kinds) {
    const t = pl.hand.find((id) => kindOf(id) === x && !used.includes(id))!;
    used.push(t);
  }
  pl.hand = pl.hand.filter((t) => !used.includes(t));
  const tiles = [...used, w.tile].sort((x, y) => kindOf(x) - kindOf(y));
  const meld: HkMeld = { type: a.type as "chow" | "pung" | "kong", kind: a.type === "chow" ? a.run! : k, concealed: false, tiles, from: w.from, claimed: w.tile };
  pl.melds.push(meld);
  s.claimed = true;
  s.turn = taker;
  s.needDraw = false;
  s.drawn = null;
  s.replacement = null;
  s.lastDiscard = null;
  events.push({ name: "claim", data: { seat: taker, type: a.type, tile: w.tile, from: w.from, kind: meld.kind } });
  if (a.type === "kong") {
    pl.stats.kongs++;
    if (!drawTile(s, events, ctx, true)) return;
    s.replacement = "kong";
  }
  startTurn(s, ctx);
}

// ---------------------------------------------------------------- the end of a hand

function reveal(s: HkState) {
  const hands: HandResult["hands"] = {};
  for (const seat of s.order) {
    const p = P(s, seat);
    hands[seat] = { hand: [...p.hand], melds: structuredClone(p.melds), bonus: [...p.bonus] };
  }
  return hands;
}

function win(s: HkState, seat: number, from: number | null, tile: number | null, events: Ev[], ctx: Ctx, extra: Partial<WinContext>) {
  const p = P(s, seat);
  if (tile !== null && from !== null) p.hand.push(tile);
  const winKind = tile === null ? kindOf(p.hand[p.hand.length - 1] ?? 0) : kindOf(tile);
  const selfDrawn = from === null;
  let sc = score(winContext(s, seat, handKinds(p), winKind, { selfDrawn, ...extra }), s.settings.limit);
  if (!sc || p.bonus.length === 8) {
    // All eight flowers and seasons: a win at once, at the limit, whatever the hand.
    sc = { items: [{ name: "All eight flowers and seasons", faan: s.settings.limit, id: "eightBonus" } as never], faan: s.settings.limit, base: s.settings.limit, limit: true };
  }
  const pts = points(sc.faan);
  const changes: Record<string, number> = {};
  for (const x of s.order) changes[x] = 0;
  for (const x of s.order) {
    if (x === seat) continue;
    let pay: number;
    if (selfDrawn) pay = 2 * pts;
    else if (s.settings.payment === "discarder") pay = x === from ? 4 * pts : 0;
    else pay = x === from ? 2 * pts : pts;
    changes[x] -= pay;
    changes[seat] += pay;
  }
  for (const x of s.order) P(s, x).score += changes[x]!;
  const st = p.stats;
  st.won++;
  if (selfDrawn) st.selfDrawn++;
  if (from !== null) P(s, from).stats.dealtIn++;
  st.biggest = Math.max(st.biggest, sc.faan);
  st.points = Math.max(st.points, changes[seat]!);
  if (sc.limit) st.limits++;
  if (sc.items.some((i) => i.id === "pureOneSuit" || i.id === "mixedOneSuit")) st.oneSuit++;
  if (extra.lastTile) st.lastTile++;
  st.quickest = st.quickest ? Math.min(st.quickest, p.drawn) : Math.max(1, p.drawn);
  const result: HandResult = {
    hand: s.hand, prevailing: s.prevailing, dealer: s.dealer, winner: seat, from, selfDrawn, tile,
    faan: sc.faan, base: sc.base, limit: sc.limit, items: sc.items.map((i) => ({ name: i.name, faan: i.faan, ...(i.bonus ? { bonus: true } : {}) })),
    points: pts, changes, hands: reveal(s),
  };
  events.push({ name: "win", data: { seat, from, tile, faan: sc.faan, selfDrawn } });
  endHand(s, result, events, ctx);
}

function washout(s: HkState, events: Ev[], ctx: Ctx) {
  const changes: Record<string, number> = {};
  for (const x of s.order) changes[x] = 0;
  events.push({ name: "washout" });
  endHand(s, { hand: s.hand, prevailing: s.prevailing, dealer: s.dealer, winner: null, from: null, selfDrawn: false, tile: null, faan: 0, base: 0, limit: false, items: [], points: 0, changes, hands: reveal(s) }, events, ctx);
}

function endHand(s: HkState, r: HandResult, events: Ev[], ctx: Ctx) {
  s.last = r;
  s.results.push({ winner: r.winner, faan: r.faan, selfDrawn: r.selfDrawn, from: r.from });
  s.window = null;
  s.addedKong = null;
  s.drawn = null;
  s.needDraw = false;
  s.v++;
  ctx.clearTimer("turn");
  ctx.clearTimer("claim");
  // The dealer keeps the deal after a win of their own or a draw; otherwise it passes on, and once round, the wind.
  const d = P(s, s.dealer);
  if (r.winner === s.dealer || r.winner === null) {
    if (r.winner === s.dealer) d.stats.streak++;
    d.stats.bestStreak = Math.max(d.stats.bestStreak, d.stats.streak);
  } else {
    d.stats.streak = 0;
    s.dealer = next(s, s.dealer);
    s.passes++;
    if (s.passes >= s.order.length) (s.passes = 0), s.prevailing++;
  }
  const wantWinds = winds[s.settings.length];
  const capped = s.hand >= HANDS_PER_WIND_CAP * wantWinds;
  if (s.settings.length === "hand" || s.prevailing >= wantWinds || capped) {
    s.phase = "over";
    events.push({ name: "over" });
    return;
  }
  s.phase = "handOver";
  ctx.setTimer("hand", HAND_PAUSE_MS);
}

// ---------------------------------------------------------------- views

function publicPlayer(s: HkState, seat: number) {
  const p = P(s, seat);
  return { seat, name: p.name, wind: seatWind(s, seat), count: p.hand.length, melds: p.melds, bonus: p.bonus, discards: p.discards, score: p.score };
}

export function publicHk(s: HkState) {
  return {
    mode: "hk" as const,
    v: s.v,
    phase: s.phase,
    order: s.order,
    handNo: s.hand,
    prevailing: s.prevailing,
    dealer: s.dealer,
    dice: s.dice,
    turn: s.turn,
    needDraw: s.needDraw,
    wall: s.wall.length,
    dead: s.dead,
    players: Object.fromEntries(s.order.map((x) => [x, publicPlayer(s, x)])),
    window: s.window ? { kind: s.window.kind, tile: s.window.tile, from: s.window.from } : null,
    lastDiscard: s.lastDiscard,
    /** The deal is being shown (E-194). */
    dealing: !!s.dealing,
    last: s.phase === "handOver" || s.phase === "over" ? s.last : null,
    length: s.settings.length,
    limit: s.settings.limit,
    /** The time to claim a discard now (it may change during the game, E-178). */
    claimSeconds: s.settings.claimMs / 1000,
    minFaan: s.settings.minFaan,
    over: s.phase === "over",
  };
}
export type HkBoardView = ReturnType<typeof publicHk>;

export function seatHk(s: HkState, seat: number) {
  const base = publicHk(s);
  const p = s.players[seat];
  if (!p) return { ...base, seat, me: null };
  const myTurn = s.phase === "turn" && s.turn === seat;
  const opts = s.window?.options[seat] ?? null;
  const answer = s.window?.answers[seat] ?? null;
  const win = myTurn ? selfWin(s, seat) : null;
  const exposed = p.melds.length;
  // What the hand waits for, with the faan a win on a discard of it would bring (13-tile hands, when shown).
  let waiting: { kind: number; faan: number | null }[] = [];
  if (s.settings.showWaits && p.hand.length === 13 - 3 * exposed) {
    waiting = waitsOf(countsOf(p.hand), exposed).map((k) => {
      const sc = score(winContext(s, seat, [...handKinds(p), k], k, {}), s.settings.limit);
      return { kind: k, faan: sc && sc.base >= s.settings.minFaan ? sc.faan : null };
    });
  }
  return {
    ...base,
    seat,
    me: {
      hand: p.hand,
      /** The player's own places (E-178): SLOTS entries, null where empty. */
      slots: p.slots ?? [...p.hand, ...Array(Math.max(0, SLOTS - p.hand.length)).fill(null)],
      drawn: myTurn ? s.drawn : null,
      selected: p.selected,
      wind: seatWind(s, seat),
      canDraw: myTurn && s.needDraw,
      canDiscard: myTurn && !s.needDraw,
      win: win ? { faan: win.faan, items: win.items.map((i) => ({ name: i.name, faan: i.faan })) } : null,
      kongs: myTurn && !s.needDraw ? kongOptions(s, seat) : [],
      claim: opts && s.window ? { options: opts, answer, tile: s.window.tile, from: s.window.from, kind: s.window.kind, pulled: !!s.window.pulled?.[seat] } : null,
      waits: waiting,
    },
    myTurn: (myTurn && s.phase === "turn") || (!!opts && answer === null),
  };
}
export type HkSeatView = ReturnType<typeof seatHk>;

/** Shanten of a seat's concealed hand (for statistics and the AI). */
export const handShanten = (hand: number[], exposed: number) => shanten(countsOf(hand), exposed);

export const windName = (w: number) => WIND_NAMES[w]!;
export { kindName };
