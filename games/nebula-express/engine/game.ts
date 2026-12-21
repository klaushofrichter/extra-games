// Nebula Express's rules on a plain-JSON state (E-121, E-122): setup, the orders of a round, their resolution in
// dispatch order, the events, the end and the final scoring, and the views. Pure functions; randomness only from the
// context the caller passes (ctx.random), nothing mutated that was passed in.
import { MAPS } from "../assets/maps.js";
import {
  bestRoutes,
  EVENT_BAG,
  fareFor,
  graphOf,
  judgeTrip,
  laneEnds,
  MAX_MODULES,
  MODULE_IDS,
  MODULES,
  RULES,
  servedBy,
  SPECIES,
  tollOf,
  wormId,
  type Card,
  type Ev,
  type EventKind,
  type FlyCtx,
  type Graph,
  type RouteOffer,
  wishPossible,
  linkedRoute,
} from "./core.ts";

export type Order =
  | { kind: "fly"; trips: { card: number; lanes: number[] }[] }
  | { kind: "build"; lanes: number[] }
  /** back (E-129): passengers sent back to the bottom of the deck before taking new ones */
  | { kind: "recruit"; take: ("deck" | number)[]; back?: number[] }
  | { kind: "refit"; module: string }
  /** Pass (Klaus, E-128): skip the round for 1¢; always legal, so a company is never stuck. */
  | { kind: "pass" };

export interface Stats {
  fares: number;
  tollsIn: number;
  tollsOut: number;
  longest: number;
  lanes: number;
  hyper: number;
  traits: number;
  festival: number;
  fullHouse: number;
  tips: number;
  gadgetRound: number;
  clashWon: number;
  clashLost: number;
  home: number;
  delivered: number;
  orders: Record<string, number>;
  ownSmiles: number;
  apology: number;
  /** every ¢ that came in (income, tolls, tips, recruiting, subsidies, apologies) */
  earned: number;
}
export interface Company {
  seat: number;
  name: string;
  ai: boolean;
  home: number;
  smiles: number;
  credits: number;
  modules: string[];
  hand: number[];
  delivered: number[];
  stats: Stats;
  final: { credits: number; penalty: number; grand: number } | null;
}
export interface Step {
  seat: number;
  kind: Order["kind"];
  /** fly */
  trips?: { card: number; lanes: number[]; smiles: number; tips: number; tolls: Record<number, number>; cost: number }[];
  /** build: lanes claimed, lost to an earlier company, dropped for want of a connection */
  won?: number[];
  lost?: number[];
  dropped?: number[];
  /** recruit: face-up cards taken (public), cards drawn blind, port cards lost to an earlier company */
  took?: number[];
  blind?: number;
  /** recruit: passengers sent back to the deck first (E-129) */
  back?: number;
  missed?: number;
  /** recruit: each Spaceport passenger it chose that an earlier company took first, with that company (E-206) */
  lostTo?: { seat: number; species: number }[];
  /** recruit: passengers it had room for but got none, the deck being empty (E-206) */
  short?: number;
  module?: string;
  credits: number;
  smiles: number;
}
export interface RoundLog {
  round: number;
  event: Ev;
  orders: Record<number, Order["kind"]>;
  steps: Step[];
  timedOut: number[];
}
export interface State {
  map: string;
  rounds: number;
  round: number;
  /** starter: the table chooses who goes first (E-128, as Copper Pipes' E-098); then the rounds' orders */
  /** drawing (E-133): a random pick is shown on the board (Copper Pipes' light show) before round 1 opens */
  phase: "starter" | "drawing" | "orders" | "ending" | "over";
  /** who goes first, while the table chooses: a player picked on the board, or null for a random draw at Start */
  starter: { pick: number | null };
  /** who went first and how (E-133): the board's light show plays it from `seed`; null before Start */
  draw: { seat: number; seed: number; random: boolean } | null;
  /** the passenger card flung onto the board (E-133: one at a time), and whose it is */
  shown: { seat: number; card: number } | null;
  toll: number;
  eventsOn: boolean;
  modulesOn: boolean;
  roundMs: number;
  /** seats in playing order (clockwise) */
  order: number[];
  /** index in `order` of the company that goes first this round */
  beacon: number;
  firstBeacon: number;
  companies: Record<number, Company>;
  owner: number[];
  cards: Card[];
  deck: number[];
  port: (number | null)[];
  event: Ev;
  next: Ev;
  bag: EventKind[];
  selection: Record<number, Order | null>;
  locked: Record<number, Order | null>;
  last: RoundLog | null;
  /** the round before `last` (E-128: the board's round log shows two) */
  prev: RoundLog | null;
  /** the rounds before `prev`, newest first, so the board's round log shows five (Klaus, E-169) */
  older?: RoundLog[];
  lastPoint: Record<number, number>;
  /** lane → how often it was flown (Busiest Lane) */
  traffic: number[];
  /**
   * star → how many delivered trips passed through it, neither starting nor ending there (E-195: the board's star panel
   * counts a star's travels as these and the trips that started or ended there, from the delivered rows). Games begun
   * before it have none and count from their next Fly on.
   */
  through?: number[];
  ending: "rounds" | "lanes" | "passengers" | null;
  winners: number[];
}

export interface Ctx {
  random(): number;
  setTimer?(id: string, ms: number): void;
  clearTimer?(id: string): void;
  now?(): number;
}
export interface SeatIn {
  seat: number;
  name: string;
  kind: "human" | "ai";
  edge?: string;
}

const EDGE_ORDER = ["south", "west", "north", "east"];
/** Seats in playing order, clockwise on the board: south, west, north, east; along an edge the higher seat first (as Copper Pipes, E-109). */
export const tableOrder = (seats: SeatIn[]) => [...seats].sort((a, b) => EDGE_ORDER.indexOf(a.edge ?? "south") - EDGE_ORDER.indexOf(b.edge ?? "south") || b.seat - a.seat).map((s) => s.seat);

/** A seat's compass name (games-service's seatName for the seats at the table): south, southwest, northeast… */
export function seatNameOf(seats: SeatIn[], seat: number): string {
  const me = seats.find((s) => s.seat === seat)!;
  const edge = me.edge ?? "south";
  const mine = seats.filter((s) => (s.edge ?? "south") === edge).map((s) => s.seat).sort((a, b) => a - b);
  if (mine.length < 2) return edge;
  // South: low seat numbers to the west; north: low seat numbers to the east (games-service seatPositions).
  const k = mine.indexOf(seat);
  const westFirst = edge === "south" ? mine : [...mine].reverse();
  if (edge === "south" || edge === "north") {
    const i = westFirst.indexOf(seat);
    return i === 0 ? `${edge}west` : i === mine.length - 1 ? `${edge}east` : edge;
  }
  return k === 0 ? `north${edge}` : `south${edge}`;
}

const shuffle = <T,>(xs: T[], random: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clone = <T,>(x: T): T => structuredClone(x);
const newStats = (): Stats => ({ fares: 0, tollsIn: 0, tollsOut: 0, longest: 0, lanes: 0, hyper: 0, traits: 0, festival: 0, fullHouse: 0, tips: 0, gadgetRound: 0, clashWon: 0, clashLost: 0, home: 0, delivered: 0, orders: {}, ownSmiles: 0, apology: 0, earned: 0 });

export interface Settings {
  map?: string;
  length?: string;
  roundSeconds?: string | number;
  events?: boolean;
  modules?: boolean;
  toll?: string | number;
}
/**
 * The maps suited to a number of players (E-153): the first three maps and the second three, by size; for three
 * players the Trefoil Galaxy alone, made for three (E-180: its homes are even at every level, Pocket Cluster's and
 * the Twin Moons' are not at all levels).
 */
export const SUITED: [number, string[]][] = [[2, ["pocket", "twin"]], [3, ["trefoil"]], [6, ["ring", "heart"]], [8, ["spiral", "wheel"]]];
/** The map of a game: the one chosen, or for *Suited to the players* one of the suited maps, drawn (E-153). */
export function mapFor(setting: string | undefined, players: number, random?: () => number) {
  if (setting && setting in MAPS) return setting;
  const pair = (SUITED.find(([most]) => players <= most) ?? SUITED[SUITED.length - 1])[1];
  return random ? pair[Math.floor(random() * pair.length)] : pair[0];
}

/**
 * Deal the game's passenger cards from the map: 16 species × 4 trips, distances by RULES.trips, and only trips where
 * the species' wish can be met on the map (Klaus, E-127: no passenger in a hurry on a trip of more than 3 lanes). A
 * distance band without such a trip gives way to the nearest shorter one, then the nearest longer one.
 */
export function dealCards(g: Graph, random: () => number): Card[] {
  const pairs = RULES.trips.map((b) => {
    const out: [number, number][] = [];
    for (let a = 0; a < g.n; a++) for (let c = 0; c < g.n; c++) if (a !== c && g.dist[a][c] >= b.from && g.dist[a][c] <= b.to) out.push([a, c]);
    return out;
  });
  const cards: Card[] = [];
  for (let sp = 0; sp < SPECIES.length; sp++) {
    const fit = pairs.map((list) => list.filter(([a, c]) => wishPossible(g, SPECIES[sp].trait, a, c)));
    for (let k = 0; k < RULES.copies; k++) {
      let x = random(),
        bi = 0;
      while (bi < RULES.trips.length - 1 && x >= RULES.trips[bi].share) (x -= RULES.trips[bi].share), bi++;
      const near = fit.map((_, i) => i).sort((p, q) => Math.abs(p - bi) - Math.abs(q - bi) || p - q);
      const list = fit[near.find((i) => fit[i].length) ?? bi];
      const [from, to] = list[Math.floor(random() * list.length)];
      const d = g.dist[from][to];
      cards.push({ species: sp, from, to, d, fare: fareFor(d) });
    }
  }
  return cards;
}

/**
 * Draw the first card of the deck whose passenger is not in play (in a hand or at the Spaceport): never two of the same
 * at once (Klaus, E-129). The cards skipped keep their places. Null when every card left is of a passenger in play (only
 * possible with Ticket offices: more than 45 passengers held).
 */
export function drawCard(p: { cards: Card[]; deck: number[]; hands: () => number[][]; port: (number | null)[] }): number | null {
  const busy = new Set<number>();
  for (const h of p.hands()) for (const id of h) busy.add(p.cards[id].species);
  for (const id of p.port) if (id !== null) busy.add(p.cards[id].species);
  const i = p.deck.findIndex((id) => !busy.has(p.cards[id].species));
  if (i < 0) return null;
  const id = p.deck[i];
  p.deck = [...p.deck.slice(0, i), ...p.deck.slice(i + 1)];
  return id;
}
const poolOf = (s: State) => ({ cards: s.cards, deck: s.deck, hands: () => Object.values(s.companies).map((c) => c.hand), port: s.port });
/**
 * Draw a passenger for the Spaceport or a recruit (E-144, Klaus): when no card left in the deck may come (each is of a
 * passenger in play, never two at once, E-129), the delivered passengers go back to the bottom of the deck and may
 * travel again: the oldest deliveries first (each company's first, then each one's second, …, companies in table
 * order), each card once, none already in the deck, a hand or the Spaceport. They stay in their company's delivered row.
 */
function drawFor(s: State): number | null {
  let pool = poolOf(s);
  let id = drawCard(pool);
  s.deck = pool.deck;
  if (id !== null) return id;
  const inPlay = new Set<number>([...s.deck, ...Object.values(s.companies).flatMap((c) => c.hand), ...s.port.filter((x): x is number => x !== null)]);
  const back: number[] = [];
  const most = Math.max(0, ...Object.values(s.companies).map((c) => c.delivered.length));
  for (let k = 0; k < most; k++)
    for (const seat of s.order) {
      const d = s.companies[seat].delivered[k];
      if (d !== undefined && !inPlay.has(d) && !back.includes(d)) back.push(d);
    }
  if (!back.length) return null;
  s.deck = [...s.deck, ...back];
  pool = poolOf(s);
  id = drawCard(pool);
  s.deck = pool.deck;
  return id;
}

export function setup(seatsIn: SeatIn[], settings: Settings, ctx: Ctx): State {
  const map = mapFor(settings.map, seatsIn.length, ctx.random);
  const g = graphOf(map);
  const rounds = RULES.rounds[settings.length ?? "standard"] ?? RULES.rounds.standard;
  const order = tableOrder(seatsIn);
  const cards = dealCards(g, ctx.random);
  let deck = shuffle(cards.map((_, i) => i), ctx.random);
  const companies: Record<number, Company> = {};
  for (const s of seatsIn) {
    const home = g.map.homes[seatNameOf(seatsIn, s.seat)] ?? 0;
    companies[s.seat] = { seat: s.seat, name: s.name, ai: s.kind === "ai", home, smiles: 0, credits: RULES.startCredits, modules: [], hand: [], delivered: [], stats: newStats(), final: null };
  }
  // Never two of the same passenger in play at once (Klaus, E-129): each draw skips a card whose passenger is in a hand
  // or at the Spaceport.
  const pool = { cards, deck, hands: () => Object.values(companies).map((c) => c.hand), port: [] as (number | null)[] };
  for (const seat of order) for (let k = 0; k < RULES.startHand; k++) {
    const id = drawCard(pool);
    if (id !== null) companies[seat].hand.push(id);
  }
  for (let i = 0; i < RULES.port; i++) pool.port.push(drawCard(pool));
  deck = pool.deck;
  const port = pool.port;
  const eventsOn = settings.events !== false;
  const modulesOn = settings.modules !== false;
  let bag: EventKind[] = [];
  if (eventsOn) {
    const kinds = EVENT_BAG.filter((k) => modulesOn || k !== "sale");
    while (bag.length < rounds) bag = bag.concat(shuffle(kinds, ctx.random));
  }
  const s: State = {
    map,
    rounds,
    round: 0,
    phase: "orders",
    toll: Number(settings.toll) === 2 ? 2 : 1,
    eventsOn,
    modulesOn,
    roundMs: Math.max(0, Number(settings.roundSeconds ?? 0)) * 1000,
    order,
    beacon: 0,
    firstBeacon: order[0],
    starter: { pick: null },
    draw: null,
    shown: null,
    companies,
    owner: g.lanes.map(() => -1),
    cards,
    deck,
    port,
    event: { kind: "calm" },
    next: { kind: "calm" },
    bag,
    selection: {},
    locked: {},
    last: null,
    prev: null,
    older: [],
    lastPoint: {},
    traffic: g.lanes.map(() => 0),
    through: g.map.stars.map(() => 0),
    ending: null,
    winners: [],
  };
  // AI players alone don't wait for the table: the first company is drawn at once (as Copper Pipes, E-098).
  if (seatsIn.every((x) => x.kind === "ai")) return begin(s, ctx, []);
  s.phase = "starter";
  s.round = 0;
  ctx.setTimer?.("start", AUTO_START_MS);
  for (const x of order) ctx.setTimer?.(pickTimer(x), PICK_MS);
  return s;
}

// ---------- who goes first (Klaus, E-128; the mechanism of Copper Pipes' E-098) ----------

/** If nobody presses Start on the board, the table draws who goes first after this long. */
export const AUTO_START_MS = 5 * 60 * 1000;
/** The pick timers never run out by themselves in practice: the board fires them early (skipTimers) on a plate's tap. */
export const PICK_MS = 24 * 60 * 60 * 1000;
export const pickTimer = (seat: number) => `pick${seat}`;

/** Start: the player picked on the board goes first, or one drawn now (the game's random numbers); round 1 opens. */
/**
 * How long the board's light show of a random pick runs (E-133, Copper Pipes' E-101): with people at the table the
 * rules hold round 1 this long (the timer `go`), so no phone chooses before the show has ended on the board. The show
 * (drawSteps in assets/shared.js) ends by 2.3 s; a test keeps it inside this.
 */
export const DRAW_SHOW_MS = 2600;

/**
 * Start: the player picked on the board goes first, or one drawn now (the game's random numbers). With `hold` (people
 * pressed Start, or the table started itself) a random pick first plays on the board for DRAW_SHOW_MS (phase
 * `drawing`); otherwise (AI players alone) round 1 opens at once and the board plays the show while the AI players
 * wait for it (`whenIdle`).
 */
export function begin(s0: State, ctx: Ctx, events: Ev2[], hold = false): State {
  for (const x of s0.order) ctx.clearTimer?.(pickTimer(x));
  ctx.clearTimer?.("start");
  const pick = s0.starter.pick;
  const random = pick === null || !s0.companies[pick];
  const first = random ? s0.order[Math.floor(ctx.random() * s0.order.length)] : pick!;
  // The show's sequence comes from this seed, so every board shows the same one, ending on `first`.
  const seed = random ? 1 + Math.floor(ctx.random() * 2147483646) : 0;
  const s = clone(s0);
  s.beacon = s.order.indexOf(first);
  s.firstBeacon = first;
  s.starter = { pick: random ? null : pick };
  s.draw = { seat: first, seed, random };
  events.push({ name: "started", data: { seat: first, random, seed } });
  if (hold && random) {
    s.phase = "drawing";
    ctx.setTimer?.("go", DRAW_SHOW_MS);
    return s;
  }
  return startRound(s, ctx, true);
}

/** The table's timers while it chooses: Start, and a plate tapped on the board (it picks that player; again, Random). */
export function onStarterTimer(s: State, id: string, ctx: Ctx): Result {
  // The show has played on the board: round 1 opens (E-133).
  if (s.phase === "drawing") {
    if (id !== "go") return { state: s };
    const t = startRound(s, ctx, true);
    return { state: t, events: [{ name: "round", data: { round: t.round, event: t.event, next: t.next } }] };
  }
  if (s.phase !== "starter") return { state: s };
  if (id === "start") {
    const events: Ev2[] = [];
    const t = begin(s, ctx, events, true);
    if (t.phase === "orders") events.push({ name: "round", data: { round: t.round, event: t.event, next: t.next } });
    return { state: t, events };
  }
  const m = /^pick(\d+)$/.exec(id);
  if (!m || !s.companies[Number(m[1])]) return { state: s };
  const seat = Number(m[1]);
  ctx.setTimer?.(id, PICK_MS);
  const n = clone(s);
  n.starter = { pick: s.starter.pick === seat ? null : seat };
  return { state: n, events: [{ name: "picked", data: { seat: n.starter.pick } }] };
}

/** The last person at the table became an AI player while the table chooses: the game starts at once (the pick stands). */
export function startIfAllAi(s: State, ctx: Ctx): Result {
  if (s.phase !== "starter" || !Object.values(s.companies).every((c) => c.ai)) return { state: s };
  const events: Ev2[] = [];
  const t = begin(s, ctx, events);
  events.push({ name: "round", data: { round: t.round, event: t.event, next: t.next } });
  return { state: t, events };
}

/** Draw the next event and its target (announced a round ahead). */
function announce(s: State, ctx: Ctx): { ev: Ev; bag: EventKind[] } {
  if (!s.eventsOn || !s.bag.length) return { ev: { kind: "calm" }, bag: s.bag };
  const [kind, ...bag] = s.bag;
  const g = graphOf(s.map);
  const r = (n: number) => Math.floor(ctx.random() * n);
  const ev: Ev = { kind };
  if (kind === "comet") ev.lane = r(g.lanes.length);
  if (kind === "nebula") ev.cluster = r(g.map.clusters.length);
  if (kind === "festival") ev.star = r(g.n);
  if (kind === "wormhole") {
    const far: [number, number][] = [];
    for (let a = 0; a < g.n; a++) for (let b = a + 1; b < g.n; b++) if (g.dist[a][b] >= 5) far.push([a, b]);
    const [a, b] = far[r(far.length)];
    ev.a = a;
    ev.b = b;
  }
  return { ev, bag };
}

/** A new round: last round's forecast takes effect, the next one is drawn; subsidies; the orders open. */
function startRound(s0: State, ctx: Ctx, first = false): State {
  const s = clone(s0);
  s.round++;
  if (first) {
    s.event = { kind: "calm" };
  } else s.event = s.next;
  const nx = announce(s, ctx);
  s.next = nx.ev;
  s.bag = nx.bag;
  if (s.event.kind === "subsidy") for (const c of Object.values(s.companies)) (c.credits += RULES.subsidy), (c.stats.earned += RULES.subsidy);
  if (s.event.kind === "lucky") {
    const least = Math.min(...Object.values(s.companies).map((c) => c.smiles));
    for (const c of Object.values(s.companies)) if (c.smiles === least) (c.credits += RULES.lucky), (c.stats.earned += RULES.lucky);
  }
  s.phase = "orders";
  s.selection = {};
  s.locked = {};
  for (const seat of s.order) (s.selection[seat] = null), (s.locked[seat] = null);
  if (s.roundMs > 0) ctx.setTimer?.("round", s.roundMs);
  return s;
}

export const dispatchOrder = (s: State) => s.order.map((_, i) => s.order[(s.beacon + i) % s.order.length]);
// Each reads only the event, the map and the company's modules, so the AI can ask them of its own view (ai/agent.ts).
type EventOf = Pick<State, "event">;
type ModulesOf = Pick<Company, "modules">;
export const capacityOf = (s: EventOf, c: ModulesOf) => RULES.cabins + (c.modules.includes("cabin") ? 1 : 0) + (s.event.kind === "rush" ? 1 : 0);
export const handLimitOf = (c: ModulesOf) => (c.modules.includes("office") ? RULES.officeLimit : RULES.handLimit);
export const recruitTakeOf = (s: EventOf, c: ModulesOf) => RULES.recruitTake + (c.modules.includes("office") ? 1 : 0) + (s.event.kind === "boom" ? 1 : 0);
export const buildMaxOf = (c: ModulesOf) => (c.modules.includes("drone") ? RULES.droneBuild : RULES.build);
export const moduleCostOf = (s: EventOf, m: string) => Math.max(1, MODULES[m].cost - (s.event.kind === "sale" ? 1 : 0));
export function laneCostOf(s: Pick<State, "event" | "map">, c: ModulesOf, id: number) {
  const g = graphOf(s.map);
  const nebula = s.event.kind === "nebula" && g.laneCluster[id] === s.event.cluster && !c.modules.includes("shield");
  return g.lanes[id][2] + (nebula ? 1 : 0);
}
export function flyCtx(s: State, seat: number, owner = s.owner): FlyCtx {
  const g = graphOf(s.map);
  const c = s.companies[seat];
  return { g, owner, seat, served: servedBy(g, owner, seat, c.home), ev: s.event, modules: c.modules, toll: s.toll };
}

/** Check an order for this seat now (as the round began). Returns a reason for people, or null when legal. */
export function checkOrder(s: State, seat: number, o: unknown): string | null {
  if (!o || typeof o !== "object") return "Choose an order";
  const order = o as Order;
  const c = s.companies[seat];
  const g = graphOf(s.map);
  switch (order.kind) {
    case "fly": {
      if (!Array.isArray(order.trips) || !order.trips.length) return "Pick at least one passenger";
      const fc = flyCtx(s, seat);
      let cabins = 0,
        cost = 0,
        warp = 0;
      const seen = new Set<number>();
      for (const t of order.trips) {
        if (!t || !Number.isInteger(t.card) || !c.hand.includes(t.card) || seen.has(t.card)) return "That passenger is not on your phone";
        if (!Array.isArray(t.lanes) || t.lanes.length > 60) return "Plan a route";
        seen.add(t.card);
        const card = s.cards[t.card];
        cabins += SPECIES[card.species].trait.t === "group" ? 2 : 1;
        const r = judgeTrip(fc, card, { lanes: t.lanes }, order.trips.length - 1);
        if (!r.ok) return `${SPECIES[card.species].name}: ${r.reason}`;
        cost += r.cost;
        warp += r.warp;
      }
      if (cabins > capacityOf(s, c)) return `Your liner has ${capacityOf(s, c)} cabins`;
      if (warp > 1) return "The warp drive jumps one lane per Fly";
      if (cost > c.credits) return `The tolls come to ${cost}¢; you have ${c.credits}¢`;
      return null;
    }
    case "build": {
      if (!Array.isArray(order.lanes) || !order.lanes.length) return "Pick a lane to claim";
      if (order.lanes.length > buildMaxOf(c)) return `You may claim ${buildMaxOf(c)} lanes`;
      const served = servedBy(g, s.owner, seat, c.home);
      let cost = 0;
      const seen = new Set<number>();
      for (const id of order.lanes) {
        if (!Number.isInteger(id) || id < 0 || id >= g.lanes.length || seen.has(id)) return "No such lane";
        seen.add(id);
        if (s.owner[id] >= 0) return "That lane is claimed already";
        if (s.event.kind === "comet" && s.event.lane === id && !c.modules.includes("shield")) return "The comet closes that lane this round";
        const [a, b] = g.lanes[id];
        if (!served[a] && !served[b]) return "A lane must touch your network";
        served[a] = served[b] = true;
        cost += laneCostOf(s, c, id);
      }
      if (cost > c.credits) return `That costs ${cost}¢; you have ${c.credits}¢`;
      return null;
    }
    case "pass":
      return null;
    case "recruit": {
      // Passengers sent back first (E-129): from your hand, each once; they make room.
      const back = order.back ?? [];
      if (!Array.isArray(back) || back.length > c.hand.length || new Set(back).size !== back.length || back.some((id) => !c.hand.includes(id))) return "You can only send back your own passengers";
      const room = Math.min(recruitTakeOf(s, c), handLimitOf(c) - c.hand.length + back.length);
      if (!Array.isArray(order.take)) return "Pick a passenger, or one from the deck";
      // Sending back alone is a Recruit too (Klaus, E-144): it takes nobody, and brings Recruit's 1¢.
      if (!order.take.length) return back.length ? null : "Pick a passenger, or one from the deck, or send one back";
      if (room <= 0) return `Booked out (${c.hand.length} of ${handLimitOf(c)} passengers): Pass instead, or send some back`;
      if (order.take.length > room) return `Take up to ${room} passengers`;
      const idx = new Set<number>();
      for (const t of order.take) {
        if (t === "deck") continue;
        if (!Number.isInteger(t) || (t as number) < 0 || (t as number) >= RULES.port || s.port[t as number] === null || idx.has(t as number)) return "That passenger is not at the Spaceport";
        idx.add(t as number);
      }
      return null;
    }
    case "refit": {
      if (!s.modulesOn) return "Ship modules are off in this game";
      if (!MODULE_IDS.includes(order.module)) return "No such module";
      if (c.modules.includes(order.module)) return "You have that module";
      if (c.modules.length >= MAX_MODULES) return `At most ${MAX_MODULES} modules`;
      if (moduleCostOf(s, order.module) > c.credits) return `It costs ${moduleCostOf(s, order.module)}¢`;
      return null;
    }
  }
  return "Choose an order";
}

/** Booked out (E-128): the company holds as many passengers as it may. */
export const bookedOut = (s: State, c: Company) => c.hand.length >= handLimitOf(c);
/** The order a company gets when the time runs out: its own selection if legal, else Recruit from the deck, or Pass when booked out. */
export function fallbackOrder(s: State, seat: number): Order {
  const sel = s.selection[seat];
  if (sel && !checkOrder(s, seat, sel)) return sel;
  const c = s.companies[seat];
  if (bookedOut(s, c)) return { kind: "pass" };
  return { kind: "recruit", take: Array.from({ length: Math.min(recruitTakeOf(s, c), handLimitOf(c) - c.hand.length) }, () => "deck" as const) };
}
/** The orders are carried out by kind (Klaus, E-128): every Fly, then Recruit and Pass, then Build, then Refit; within
 * a kind in the round's order from the first company, so a clash goes to the earlier one. */
export const DISPATCH_KINDS: Order["kind"][][] = [["fly"], ["recruit", "pass"], ["build"], ["refit"]];
export function dispatchSteps(s: State, orders: Record<number, Order>): number[] {
  const round = dispatchOrder(s);
  return DISPATCH_KINDS.flatMap((kinds) => round.filter((seat) => kinds.includes(orders[seat].kind)));
}

export type Ev2 = { name: string; data?: unknown };

/** All orders are in: reveal them and carry them out by kind (Fly, Recruit and Pass, Build, Refit), then end the round. */
export function resolveRound(s0: State, ctx: Ctx, timedOut: number[] = []): { state: State; events: Ev2[] } {
  const s = clone(s0);
  const g = graphOf(s.map);
  const events: Ev2[] = [];
  ctx.clearTimer?.("round");
  const orders: Record<number, Order> = {};
  for (const seat of s.order) orders[seat] = s.locked[seat] ?? fallbackOrder(s, seat);
  const log: RoundLog = { round: s.round, event: s.event, orders: Object.fromEntries(s.order.map((x) => [x, orders[x].kind])), steps: [], timedOut };
  events.push({ name: "reveal", data: { round: s.round, orders: log.orders, timedOut } });
  const startOwner = [...s.owner];
  // Who took each Spaceport passenger this round, and which: a later company choosing it learns who was first (E-206).
  const portTaken: Record<number, { seat: number; species: number }> = {};
  for (const seat of dispatchSteps(s, orders)) {
    const c = s.companies[seat];
    const o = orders[seat];
    c.stats.orders[o.kind] = (c.stats.orders[o.kind] ?? 0) + 1;
    const before = { credits: c.credits, smiles: c.smiles };
    const step: Step = { seat, kind: o.kind, credits: 0, smiles: 0 };
    if (o.kind === "fly") {
      const fc: FlyCtx = { g, owner: startOwner, seat, served: servedBy(g, startOwner, seat, c.home), ev: s.event, modules: c.modules, toll: s.toll };
      step.trips = [];
      for (const t of o.trips) {
        const card = s.cards[t.card];
        const r = judgeTrip(fc, card, { lanes: t.lanes }, o.trips.length - 1);
        if (!r.ok || r.cost > c.credits) continue; // cannot happen for a checked order (Fly goes first: ¢ are as checked)
        c.credits -= r.cost;
        for (const [o2, amt] of Object.entries(r.tolls)) {
          s.companies[+o2].credits += amt;
          s.companies[+o2].stats.tollsIn += amt;
          s.companies[+o2].stats.earned += amt;
        }
        if (!c.modules.includes("pass")) c.stats.tollsOut += Object.values(r.tolls).reduce((a, b) => a + b, 0);
        c.smiles += r.smiles;
        c.credits += r.tips;
        c.stats.earned += r.tips;
        c.hand = c.hand.filter((x) => x !== t.card);
        c.delivered.push(t.card);
        for (const id of t.lanes) if (id < g.lanes.length) s.traffic[id]++;
        s.through ??= g.map.stars.map(() => 0);
        for (const x of r.stars.slice(1, -1)) s.through[x]++;
        const st = c.stats;
        st.fares += r.fareSmiles;
        st.ownSmiles += r.ownSmiles;
        st.traits += r.traitSmiles;
        st.tips += r.tips;
        st.longest = Math.max(st.longest, card.d);
        st.delivered++;
        if (s.event.kind === "festival" && (s.event.star === card.from || s.event.star === card.to)) st.festival++;
        if (card.from === c.home || card.to === c.home) st.home++;
        step.trips.push({ card: t.card, lanes: t.lanes, smiles: r.smiles, tips: r.tips, tolls: r.tolls, cost: r.cost });
      }
      c.stats.fullHouse = Math.max(c.stats.fullHouse, step.trips.length);
    } else if (o.kind === "build") {
      step.won = [];
      step.lost = [];
      step.dropped = [];
      const served = servedBy(g, s.owner, seat, c.home);
      for (const id of o.lanes) {
        const cost = laneCostOf(s, c, id);
        if (s.owner[id] >= 0) {
          step.lost.push(id);
          c.credits += RULES.apology; // the lane's ¢ were never taken; the apology coin is extra
          c.stats.clashLost++;
          c.stats.apology += RULES.apology;
          c.stats.earned += RULES.apology;
          const winner = s.companies[s.owner[id]];
          if (winner && winner.seat !== seat) winner.stats.clashWon++;
          continue;
        }
        const [a, b, len] = g.lanes[id];
        if (!served[a] && !served[b]) {
          step.dropped.push(id);
          continue;
        }
        if (cost > c.credits) {
          step.dropped.push(id);
          continue;
        }
        c.credits -= cost;
        s.owner[id] = seat;
        served[a] = served[b] = true;
        step.won.push(id);
        c.stats.lanes++;
        if (len === 3) c.stats.hyper++;
      }
    } else if (o.kind === "recruit") {
      step.took = [];
      step.blind = 0;
      step.missed = 0;
      // First the passengers sent back go to the bottom of the deck (E-129), then the new ones come.
      const back = (o.back ?? []).filter((id) => c.hand.includes(id));
      if (back.length) {
        c.hand = c.hand.filter((id) => !back.includes(id));
        s.deck = [...s.deck, ...back];
        step.back = back.length;
      }
      let room = handLimitOf(c) - c.hand.length;
      for (const t of o.take) {
        if (room <= 0) break;
        if (t !== "deck" && s.port[t] !== null) {
          portTaken[t] = { seat, species: s.cards[s.port[t]!].species };
          c.hand.push(s.port[t]!);
          step.took.push(s.port[t]!);
          s.port[t] = null;
        } else {
          if (t !== "deck") {
            step.missed++;
            if (portTaken[t]) (step.lostTo ??= []).push(portTaken[t]);
          }
          // A blind draw instead (never a passenger someone holds or the Spaceport shows); none when the deck is empty.
          const id = drawFor(s);
          if (id === null) {
            step.short = (step.short ?? 0) + 1;
            continue;
          }
          c.hand.push(id);
          step.blind++;
        }
        room--;
      }
      c.credits += RULES.recruitBonus;
      c.stats.earned += RULES.recruitBonus;
    } else if (o.kind === "pass") {
      c.credits += RULES.recruitBonus;
      c.stats.earned += RULES.recruitBonus;
    } else if (o.kind === "refit") {
      c.credits -= moduleCostOf(s, o.module);
      c.modules.push(o.module);
      step.module = o.module;
      if (c.modules.length === MAX_MODULES && !c.stats.gadgetRound) c.stats.gadgetRound = s.round;
    }
    step.credits = c.credits - before.credits;
    step.smiles = c.smiles - before.smiles;
    log.steps.push(step);
    events.push({ name: "dispatch", data: step });
  }
  // Round end: income, the Spaceport refills, the beacon moves.
  for (const c of Object.values(s.companies)) {
    const inc = RULES.income + (c.modules.includes("sails") ? 1 : 0);
    c.credits += inc;
    c.stats.earned += inc;
  }
  for (let i = 0; i < RULES.port; i++) if (s.port[i] === null) s.port[i] = drawFor(s);
  // The first company's marker moves one seat clockwise every round from round 3 on: the first company also goes first
  // in round 2 (E-122's rule, back by Klaus's word, E-129: at 8 players going first was worth 91 % of par without it,
  // 101 % with it, 3,200 games each; at 4 players 108 % and 110 %).
  if (s.round !== 1) s.beacon = (s.beacon + 1) % s.order.length;
  // A card flung to the board goes once its passenger has left the flinger's hand and the Spaceport (delivered, sent
  // back, recruited by another): the phone could no longer take it back.
  if (s.shown && !s.companies[s.shown.seat]?.hand.includes(s.shown.card) && !s.port.includes(s.shown.card)) s.shown = null;
  if (s.prev) s.older = [s.prev, ...(s.older ?? [])].slice(0, 3);
  s.prev = s.last;
  s.last = log;
  for (const seat of s.order) s.locked[seat] = null;
  events.push({ name: "roundEnd", data: { round: s.round, beacon: s.order[s.beacon] } });
  const allClaimed = s.owner.every((o) => o >= 0);
  const noPassengers = !s.deck.length && s.port.every((p) => p === null) && Object.values(s.companies).every((c) => !c.hand.length);
  if (s.round >= s.rounds || allClaimed || noPassengers) {
    s.ending = s.round >= s.rounds ? "rounds" : allClaimed ? "lanes" : "passengers";
    // The end waits for the board (Klaus, E-137): while it shows the last round the game is "ending"; when it is done it
    // fires the timer "over" early (skipTimers), and the final score, the phones' results and the board's announcement
    // come together. ENDING_MS is only the longest wait, for a table whose board has gone.
    s.phase = "ending";
    ctx.setTimer?.("over", ENDING_MS);
    return { state: s, events };
  }
  // The next round's orders open at once (continuity of play): the phones choose while the board shows this round.
  const next = startRound(s, ctx);
  events.push({ name: "round", data: { round: next.round, event: next.event, next: next.next } });
  return { state: next, events };
}

export const clustersServed = (s: State, seat: number) => {
  const g = graphOf(s.map);
  const served = servedBy(g, s.owner, seat, s.companies[seat].home);
  return new Set(served.flatMap((on, i) => (on ? [g.map.stars[i].k] : []))).size;
};

/**
 * The Smiles a company would have if the game ended now (Klaus, E-161): what the final score adds to its Smiles, from
 * its credits, the passengers left in its hand and the clusters it serves. After the end, its Smiles.
 */
export function outlook(s: State, seat: number) {
  const c = s.companies[seat];
  if (c.final) return c.smiles;
  const p = outlookParts(s, seat);
  return c.smiles + p.credits - p.penalty + p.grand;
}
/** What the final score adds (Klaus, E-169: the standings show it): Smiles from credits, passengers left, clusters. */
export function outlookParts(s: State, seat: number) {
  const c = s.companies[seat];
  return c.final ?? { credits: Math.floor(c.credits / RULES.convert), penalty: c.hand.length * RULES.penalty, grand: clustersServed(s, seat) * RULES.grand };
}

function finalScore(s: State) {
  for (const c of Object.values(s.companies)) {
    const credits = Math.floor(c.credits / RULES.convert);
    const penalty = c.hand.length * RULES.penalty;
    const grand = clustersServed(s, c.seat) * RULES.grand;
    c.final = { credits, penalty, grand };
    c.smiles += credits - penalty + grand;
  }
  const best = Math.max(...Object.values(s.companies).map((c) => c.smiles));
  s.winners = s.order.filter((x) => s.companies[x].smiles === best);
}

// ---------- intents ----------

export type Result = { state: State; events?: Ev2[] } | { reject: string };

const CHOOSING = "Wait: the board chooses who goes first";
const DRAWING = "Wait: the board is drawing who goes first";
export function onLock(s: State, seat: number, payload: any, ctx: Ctx): Result {
  if (s.phase === "starter") return { reject: CHOOSING };
  if (s.phase === "drawing") return { reject: DRAWING };
  if (s.phase !== "orders") return { reject: "Wait for the next round" };
  if (!(seat in s.companies)) return { reject: "You have no company in this game" };
  if (payload?.round !== s.round) return { reject: "That was for another round" };
  const why = checkOrder(s, seat, payload?.order);
  if (why) return { reject: why };
  const n = clone(s);
  n.locked[seat] = clone(payload.order);
  n.selection[seat] = clone(payload.order);
  const events: Ev2[] = [{ name: "locked", data: { seat } }];
  if (n.order.every((x) => n.locked[x])) {
    const r = resolveRound(n, ctx);
    return { state: r.state, events: [...events, ...r.events] };
  }
  return { state: n, events };
}
export function onUnlock(s: State, seat: number, payload: any): Result {
  if (s.phase !== "orders") return { reject: "The orders are revealed" };
  if (payload?.round !== s.round) return { reject: "That was for another round" };
  if (!s.locked[seat]) return { reject: "You have not locked in" };
  const n = clone(s);
  n.locked[seat] = null;
  return { state: n, events: [{ name: "unlocked", data: { seat } }] };
}
export function onSelect(s: State, seat: number, payload: any): Result {
  if (s.phase === "starter") return { reject: CHOOSING };
  if (s.phase === "drawing") return { reject: DRAWING };
  if (s.phase !== "orders") return { reject: "Wait for the next round" };
  if (!(seat in s.companies)) return { reject: "You have no company in this game" };
  const o = payload?.order ?? null;
  if (o !== null && (typeof o !== "object" || !["fly", "build", "recruit", "refit", "pass"].includes(o.kind) || JSON.stringify(o).length > 2000)) return { reject: "Choose an order" };
  if (JSON.stringify(s.selection[seat] ?? null) === JSON.stringify(o)) return { state: s };
  const n = clone(s);
  n.selection[seat] = o;
  return { state: n };
}
/**
 * Point at a star on the board for everyone (Klaus, E-122), or at a passenger's start and end together (`to`, E-126):
 * a player's choice, at most every 3 s; nothing else changes.
 */
export const POINT_GAP_MS = 3000;
/**
 * The shared pace of pointing, showing and hiding: a company's seat, at most one gesture every 3 s. A copy of the state
 * stamped with this gesture's time, or `reject` (the caller's wording) when it comes too soon.
 */
function gesture(s: State, seat: number, now: number, reject: string): State | { reject: string } {
  if (!(seat in s.companies)) return { reject: "You have no company in this game" };
  if (s.lastPoint[seat] !== undefined && now - s.lastPoint[seat] < POINT_GAP_MS) return { reject };
  const n = clone(s);
  n.lastPoint[seat] = now;
  return n;
}
export function onPoint(s: State, seat: number, payload: any, now: number): Result {
  const g = graphOf(s.map);
  // The company's network (Klaus, E-128: a tap on the phone's banner): its lanes and their stars, or its home.
  if (payload?.network !== undefined) {
    if (payload.network !== true || payload.star !== undefined || payload.to !== undefined || payload.lanes !== undefined) return { reject: "No such point" };
    const n = gesture(s, seat, now, "Wait a moment before pointing again");
    return "reject" in n ? n : { state: n, events: [{ name: "point", data: { seat, network: true } }] };
  }
  // The Solar flare's Sun stars (Klaus, E-134: a tap on its event card on the phone lights them on the board too).
  if (payload?.flare !== undefined) {
    if (payload.flare !== true || Object.keys(payload).length !== 1) return { reject: "No such point" };
    if (!(seat in s.companies)) return { reject: "You have no company in this game" };
    if (s.event.kind !== "flare" && s.next.kind !== "flare") return { reject: "No Solar flare now or next round" };
    const n = gesture(s, seat, now, "Wait a moment before pointing again");
    return "reject" in n ? n : { state: n, events: [{ name: "point", data: { seat, flare: true } }] };
  }
  const star = payload?.star;
  if (!Number.isInteger(star) || star < 0 || star >= g.n) return { reject: "No such star" };
  // A passenger's trip (Klaus, E-126): its start (star) and its end (to), shown together and told apart.
  const to = payload?.to;
  if (to !== undefined && (!Number.isInteger(to) || to < 0 || to >= g.n || to === star)) return { reject: "No such star" };
  // The route the phone shows (E-127): lanes of the map (or this round's wormhole) from the start to the end, no star
  // twice. Shown on the board only; it need not be one the company may fly.
  const lanes = payload?.lanes;
  if (lanes !== undefined) {
    if (to === undefined || !Array.isArray(lanes) || !lanes.length || lanes.length > 60) return { reject: "No such route" };
    let at = star;
    const seen = new Set([star]);
    for (const id of lanes) {
      if (!Number.isInteger(id) || id < 0 || id > wormId(g) || (id === wormId(g) && s.event.kind !== "wormhole")) return { reject: "No such route" };
      const [a, b] = laneEnds(g, s.event, id);
      const next = a === at ? b : b === at ? a : -1;
      if (next < 0 || seen.has(next)) return { reject: "No such route" };
      seen.add(next);
      at = next;
    }
    if (at !== to) return { reject: "No such route" };
  }
  const n = gesture(s, seat, now, "Wait a moment before pointing again");
  if ("reject" in n) return n;
  return { state: n, events: [{ name: "point", data: to === undefined ? { seat, star } : lanes === undefined ? { seat, star, to } : { seat, star, to, lanes: [...lanes] } }] };
}
/**
 * Show a passenger on the board (Klaus, E-129: flung from the phone). Its card, from your hand or the Spaceport, lands
 * on the board turned by `turn` degrees (the fling's direction); a quiet intent at most every 3 s, sharing pointing's
 * pace; nothing else changes. It shows the passenger's trip to the table.
 */
export function onShow(s: State, seat: number, payload: any, now: number): Result {
  const card = payload?.card, turn = payload?.turn ?? 0;
  if (!(seat in s.companies)) return { reject: "You have no company in this game" };
  if (!Number.isInteger(card) || !(s.companies[seat].hand.includes(card) || s.port.includes(card))) return { reject: "That passenger is not yours or at the Spaceport" };
  if (!Number.isInteger(turn) || turn < -180 || turn > 180) return { reject: "No such turn" };
  const n = gesture(s, seat, now, "Wait a moment before showing again");
  if ("reject" in n) return n;
  n.shown = { seat, card }; // one card on the board at a time: a new one replaces any (E-133)
  const c = s.cards[card];
  return { state: n, events: [{ name: "show", data: { seat, card, species: c.species, from: c.from, to: c.to, fare: c.fare, turn } }] };
}
/** Take your flung card off the board (E-133: a tap on its portrait on your phone): only the company that flung it. */
export function onHide(s: State, seat: number, now: number): Result {
  if (!(seat in s.companies)) return { reject: "You have no company in this game" };
  if (s.shown?.seat !== seat) return { reject: "No card of yours is on the board" };
  const n = gesture(s, seat, now, "Wait a moment");
  if ("reject" in n) return n;
  n.shown = null;
  return { state: n, events: [{ name: "hide", data: { seat } }] };
}

/** The longest the end waits for the board to show the last round (E-137). */
export const ENDING_MS = 45_000;
/** The board has shown the last round (or the wait is over): the final score, and the game is over (E-137). */
export function onEndingTimer(s: State): Result {
  if (s.phase !== "ending") return { state: s };
  const n = clone(s);
  finalScore(n);
  n.phase = "over";
  return { state: n, events: [{ name: "final", data: { winners: n.winners, ending: n.ending } }] };
}

export function onRoundTimer(s: State, ctx: Ctx): Result {
  if (s.phase !== "orders") return { state: s };
  const timedOut = s.order.filter((x) => !s.locked[x]);
  return resolveRound(s, ctx, timedOut);
}

// ---------- views ----------

export function publicView(s: State) {
  const g = graphOf(s.map);
  return {
    map: s.map,
    round: s.round,
    rounds: s.rounds,
    phase: s.phase,
    toll: s.toll,
    modulesOn: s.modulesOn,
    eventsOn: s.eventsOn,
    roundMs: s.roundMs,
    order: s.order,
    beacon: s.order[s.beacon],
    dispatch: dispatchOrder(s),
    companies: s.order.map((x) => {
      const c = s.companies[x];
      return { seat: x, name: c.name, home: c.home, smiles: c.smiles, credits: c.credits, modules: c.modules, hand: c.hand.length, delivered: c.delivered.map((id) => ({ id, ...s.cards[id] })), locked: !!s.locked[x], final: c.final, outlook: outlook(s, x), parts: outlookParts(s, x) };
    }),
    owner: s.owner,
    // E-195 (Klaus): `linked`, a Spaceport passenger's start and end are joined by claimed lanes (anyone's) on a route
    // that meets its wish (linkedRoute); its card is tinted a light green on the board and the phones.
    port: s.port.map((id) => (id === null ? null : { id, ...s.cards[id], linked: !!linkedRoute(g, s.owner, s.cards[id]) })),
    deck: s.deck.length,
    event: s.event,
    next: s.next,
    last: s.last,
    prev: s.prev,
    older: s.older ?? [],
    starter: s.phase === "starter" ? s.starter : null,
    draw: s.draw,
    shown: s.shown,
    lanesLeft: s.owner.filter((o) => o < 0).length,
    /** E-195: star → delivered trips that passed through it (public: every Fly is shown on the board) */
    through: s.through ?? g.map.stars.map(() => 0),
    wormLane: wormId(g),
    winners: s.winners,
    ending: s.ending,
  };
}
export type PublicView = ReturnType<typeof publicView>;

export function seatView(s: State, seat: number) {
  return s.companies[seat] ? playerView(s, seat) : { ...publicView(s), me: seat, watcher: true };
}
export function playerView(s: State, seat: number) {
  const pub = publicView(s);
  const c = s.companies[seat];
  const g = graphOf(s.map);
  const fc = flyCtx(s, seat);
  const hand = c.hand.map((id) => {
    const card = s.cards[id];
    const routes: RouteOffer[] = s.phase === "orders" ? bestRoutes(fc, card) : [];
    return { id, ...card, routes };
  });
  // The Spaceport's passengers with the routes this company could fly them on now (E-127: seen before recruiting).
  const port = pub.port.map((p) => (p ? { ...p, routes: s.phase === "orders" ? bestRoutes(fc, s.cards[p.id]) : [] } : null));
  const served = fc.served.flatMap((on, i) => (on ? [i] : []));
  const buildable =
    s.phase === "orders"
      ? g.lanes.flatMap(([a, b], id) => (s.owner[id] < 0 && (fc.served[a] || fc.served[b]) && !(s.event.kind === "comet" && s.event.lane === id && !c.modules.includes("shield")) ? [{ id, cost: laneCostOf(s, c, id) }] : []))
      : [];
  // Free lanes that don't touch the network yet (Klaus, E-142): a second lane may hang on the first one claimed in the
  // same Build, so the phone offers these once a picked lane reaches them.
  const chainable =
    s.phase === "orders"
      ? g.lanes.flatMap(([a, b], id) => (s.owner[id] < 0 && !fc.served[a] && !fc.served[b] && !(s.event.kind === "comet" && s.event.lane === id && !c.modules.includes("shield")) ? [{ id, cost: laneCostOf(s, c, id) }] : []))
      : [];
  return {
    ...pub,
    port,
    me: seat,
    hand,
    served,
    buildable,
    chainable,
    capacity: capacityOf(s, c),
    handLimit: handLimitOf(c),
    recruitTake: recruitTakeOf(s, c),
    buildMax: buildMaxOf(c),
    moduleCosts: Object.fromEntries(MODULE_IDS.map((m) => [m, moduleCostOf(s, m)])),
    selection: s.selection[seat] ?? null,
    myLocked: s.locked[seat] ?? null,
    myTurn: s.phase === "orders" && !s.locked[seat],
    /** cards seen by everyone: delivered, or taken face up from the Spaceport (for the AI players' count of unseen trips) */
    seenCards: [...new Set([...Object.values(s.companies).flatMap((x) => x.delivered), ...(s.last?.steps.flatMap((st) => st.took ?? []) ?? [])])],
    cardsTotal: s.cards.length,
  };
}
export type SeatView = ReturnType<typeof seatView>;
export type PlayerView = ReturnType<typeof playerView>;
export { tollOf, laneEnds };
