// Lights On's rules as pure functions on a plain-JSON state (E-210): a round's deal, laying lines, action cards, the
// power, the end of a round, and what each seat may see. Randomness only from the context; nothing passed in is changed.
import { CELLS, CORNERS, DISTRICTS, district, fits, isLine, maskOf, misfit, PLANT, power, sides, turnsOf, type Power } from "../assets/grid.js";
import { GREENWICH, PLACES } from "../assets/places.js";
import { KIND_OF, NEXT_MS, RULES, WATCH_MS, type ActionKind, type Held, type Kind, type Past, type Placed, type Player, type Role, type RoundResult, type Sky, type State, type Stats } from "./core.ts";

import { dealFaces, faceFor, FACES } from "./faces.ts";

export interface Chance { random(): number }
export interface Clock { setTimer(id: string, ms: number): void }
export interface Ev { name: string; data?: Record<string, unknown> }
export type Step = { state: State; events?: Ev[] } | { reject: string };
export interface SeatIn { seat: number; name: string; kind: string; edge?: string }

const STATS: Stats = { laid: 0, dead: 0, lights: 0, districts: 0, surge: 0, cut: 0, dark: 0, blown: 0, fixed: 0, helped: 0, looks: 0, tossed: 0, hit: 0, fav: 0, won: 0, starWins: 0 };
const EDGES = ["south", "west", "north", "east"];
/** The seats clockwise round the table, from the south edge (on an edge the seat numbers run the other way). */
export const tableOrder = (seats: SeatIn[]) =>
  [...seats].sort((a, b) => EDGES.indexOf(a.edge ?? "south") - EDGES.indexOf(b.edge ?? "south") || b.seat - a.seat).map((s) => s.seat);

function shuffle<T>(items: T[], c: Chance): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(c.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function setup(seats: SeatIn[], settings: Record<string, unknown>, c: Chance): State {
  const order = tableOrder(seats);
  const players: Record<string, Player> = {};
  for (const s of seats) players[s.seat] = { seat: s.seat, name: s.name, ai: s.kind === "ai", role: "crew", fav: 0, hand: [], blown: false, points: 0, face: 0, facePicked: false, known: {}, stats: { ...STATS } };
  const s: State = {
    sky: skyFor(settings),
    phase: "playing", rounds: Math.max(1, Math.min(3, Number(settings.rounds) || 1)), round: 0, order, first: Math.floor(c.random() * order.length), turn: order[0],
    players, need: 0, grid: [], deck: [], thrown: 0, unseen: "crew", faulty: 0, faultyShown: false, proven: [], held: null, past: [], moveNo: 0, result: null,
  };
  for (const [seat, face] of Object.entries(dealFaces(seats, c))) players[seat].face = face;
  deal(s, c);
  return s;
}

/** Where the sky is seen from: a city, a latitude and longitude, or, until the board tells its time zone's, Greenwich. */
function skyFor(settings: Record<string, unknown>): Sky {
  const base = { at: null, zone: false, watch: false }, city = PLACES[String(settings.skyPlace)];
  if (city) return { ...base, lat: city[0], lon: city[1] };
  if (settings.skyPlace === "manual") return { ...base, lat: degrees(settings.skyLat, 90) ?? GREENWICH.lat, lon: degrees(settings.skyLon, 180) ?? GREENWICH.lon };
  return { ...base, ...GREENWICH, zone: true };
}
const degrees = (v: unknown, most: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= most ? Math.round(v * 10) / 10 : null);

/** A new round: roles, favourites, the faulty district and the hands. Changes the (fresh) state it is given. */
function deal(s: State, c: Chance) {
  const t = RULES.table[s.order.length] ?? RULES.table[8];
  s.round++;
  s.phase = "playing";
  s.need = t.lights;
  s.grid = Array(CELLS).fill(null);
  s.thrown = 0;
  s.faulty = CORNERS[Math.floor(c.random() * CORNERS.length)];
  s.faultyShown = false;
  s.proven = [];
  s.held = null;
  s.past = [];
  s.result = null;
  const roles = shuffle<Role>([...Array<Role>(t.crew).fill("crew"), ...Array<Role>(t.stars).fill("stars")], c);
  s.deck = shuffle(KIND_OF.map((_, i) => i), c);
  // A favourite is always a district that works: an impossible wish would be no fun, and the player knows that much.
  const wishes = DISTRICTS.map((d) => d.cell).filter((x) => x !== s.faulty);
  s.order.forEach((seat, i) => {
    const p = s.players[seat];
    p.role = roles[i];
    p.fav = wishes[Math.floor(c.random() * wishes.length)];
    p.hand = s.deck.splice(0, RULES.hand);
    p.blown = false;
    p.known = {};
  });
  s.unseen = roles[s.order.length];
  s.turn = s.order[(s.first + s.round - 1) % s.order.length];
}

const powerOf = (s: State): Power => power(maskOf(s.grid));
/** The lights that count: reached districts, without the faulty one. */
export const lightsOf = (lit: number[], faulty: number) => lit.reduce((a, c) => a + (c === faulty ? 0 : district(c)!.lights), 0);

const NAME: Record<ActionKind, string> = { blow: "Blown fuse", fix: "New fuse", cut: "Cable cutter", look: "Telescope" };
/** Where an action card may go, from public facts and (for the telescope) what this seat has seen. */
export function targets(s: State, seat: number, kind: ActionKind): { cells: number[]; seats: number[] } {
  if (kind === "blow") return { cells: [], seats: s.order.filter((x) => x !== seat && !s.players[x].blown) };
  if (kind === "fix") return { cells: [], seats: s.order.filter((x) => s.players[x].blown) };
  if (kind === "cut") return { cells: s.grid.flatMap((g, i) => (g ? [i] : [])), seats: [] };
  return { cells: s.faultyShown ? [] : CORNERS.filter((c) => !s.proven.includes(c)), seats: [] };
}
function noTarget(s: State, seat: number, kind: ActionKind, cell: unknown, to: unknown): string | null {
  const t = targets(s, seat, kind);
  if (kind === "blow" || kind === "fix") {
    if (t.seats.includes(to as number)) return null;
    if (kind === "fix") return t.seats.length ? "That player's fuse is fine" : "Nobody has a blown fuse";
    return to === seat ? "Choose another player" : t.seats.length ? "That player's fuse is already blown" : "Every other fuse is already blown";
  }
  if (t.cells.includes(cell as number)) return null;
  if (kind === "cut") return t.cells.length ? "The cable cutter takes a line that lies on the board" : "There is no line to cut yet";
  return s.faultyShown ? "Everybody knows the faulty district already" : "Choose a corner district that has not had light yet";
}

/** The checks every move shares: a running round, this seat's turn, a card in its hand. Returns the card or a reason. */
function mine(s: State, seat: number, p: Record<string, unknown> | undefined): number | string {
  if (s.phase !== "playing") return "The round is over";
  if (s.sky.watch) return WAITS;
  if (s.turn !== seat) return "Wait for your turn";
  const card = p?.card;
  if (!Number.isInteger(card) || !s.players[seat]?.hand.includes(card as number)) return "That card is not in your hand";
  return card as number;
}
const WAITS = "Skywatch: the game waits";
const turnOf = (v: unknown) => (Number.isInteger(v) ? (((v as number) % 4) + 4) % 4 : 0);

// ---------- a card on its way (quiet: not a move) ----------

/** Where a card on its way lies: over a square, on a player's box, or nowhere in particular. */
function spot(state: State, p: Record<string, unknown> | undefined): { cell: number | null; to: number | null } | string {
  const cell = p?.cell ?? null, to = p?.to ?? null;
  if (cell !== null && (!Number.isInteger(cell) || (cell as number) < 0 || (cell as number) >= CELLS)) return "That is not on the board";
  if (to !== null && (!Number.isInteger(to) || !state.players[String(to)])) return "Nobody sits there";
  return { cell: to === null ? (cell as number | null) : null, to: to as number | null };
}

/** A card flung onto the board, or put on a place from the phone's map: it lies there loose until it is played or taken back. */
export function onFling(state: State, seat: number, p: Record<string, unknown> | undefined): Step {
  const card = mine(state, seat, p);
  if (typeof card === "string") return { reject: card };
  const kind = KIND_OF[card], at = spot(state, p);
  if (typeof at === "string") return { reject: at };
  if (isLine(kind) && state.players[seat].blown) return { reject: "Your fuse is blown: you can't lay lines until it is repaired" };
  const held: Held = { seat, card, kind, rot: turnOf(p?.rot), ...at };
  return { state: { ...state, held }, events: [{ name: "flung", data: { seat, card, kind } }] };
}

/** The loose card is moved or turned, on the board or from the phone. Nothing is played yet. */
export function onAim(state: State, seat: number, p: Record<string, unknown> | undefined): Step {
  const h = state.held;
  if (!h || h.seat !== seat || state.phase !== "playing") return { reject: "There is no card of yours on the board" };
  const at = spot(state, p);
  if (typeof at === "string") return { reject: at };
  return { state: { ...state, held: { ...h, rot: p?.rot === undefined ? h.rot : turnOf(p.rot), ...at } } };
}

export function onBack(state: State, seat: number): Step {
  if (!state.held || state.held.seat !== seat) return { reject: "There is no card of yours on the board" };
  return { state: { ...state, held: null }, events: [{ name: "back", data: { seat, card: state.held.card, kind: state.held.kind } }] };
}

// ---------- the night sky (quiet: not a move) ----------

/** The board tells, once a game, the moment it began and the place of its time zone: the rules have no clock of the day. */
export function onNight(state: State, p: Record<string, unknown> | undefined): Step {
  if (state.sky.at !== null) return { reject: "The sky is set for this game" };
  const at = p?.at;
  if (typeof at !== "number" || !Number.isFinite(at) || at < Date.UTC(1900, 0, 1) || at > Date.UTC(2050, 0, 1)) return { reject: "That is no moment the sky is known for" };
  const sky: Sky = { ...state.sky, at: Math.round(at / 60000) * 60000 };
  const lat = degrees(p?.lat, 90), lon = degrees(p?.lon, 180);
  if (sky.zone && lat !== null && lon !== null) Object.assign(sky, { lat, lon });
  return { state: { ...state, sky } };
}
/** Skywatch begins (a card on its way goes back to the hand), or somebody touched the sky: it stays a while longer. */
export function onWatch(state: State, c: Clock): Step {
  if (state.phase !== "playing") return { reject: "Skywatch is for the night: the round is over" };
  c.setTimer("watch", WATCH_MS);
  return state.sky.watch ? { state } : { state: { ...state, held: null, sky: { ...state.sky, watch: true } }, events: [{ name: "watch", data: { on: true } }] };
}
/** It ends as a timer, from the button too: a timer's step wakes the AI players, a quiet intent would not. */
export function onWatchEnd(state: State): Step {
  return state.sky.watch ? { state: { ...state, sky: { ...state.sky, watch: false } }, events: [{ name: "watch", data: { on: false } }] } : { state };
}

// ---------- moves ----------

export function onLay(state: State, seat: number, p: Record<string, unknown> | undefined, c: Clock): Step {
  const card = mine(state, seat, p);
  if (typeof card === "string") return { reject: card };
  const kind = KIND_OF[card];
  if (!isLine(kind)) return { reject: "That is not a line" };
  if (state.players[seat].blown) return { reject: "Your fuse is blown: you can't lay lines until it is repaired" };
  const cell = p?.cell as number, rot = turnOf(p?.rot);
  const mask = maskOf(state.grid), before = power(mask);
  const why = misfit(mask, before.live, cell, sides(kind, rot));
  if (why) return { reject: why };
  const s = structuredClone(state), me = s.players[seat];
  s.grid[cell] = { id: card, kind, rot, seat };
  const after = powerOf(s);
  const woke = [...after.live.keys()].filter((i) => after.live[i] && !before.live[i] && !district(i)).length;
  const lit = after.lit.filter((d) => !before.live[d]);
  me.stats.laid++;
  if (kind === "dead") me.stats.dead++;
  me.stats.surge = Math.max(me.stats.surge, woke);
  const fresh = lit.filter((d) => d !== s.faulty);
  me.stats.districts += fresh.length;
  me.stats.lights += lightsOf(fresh, s.faulty);
  for (const d of fresh) if (CORNERS.includes(d) && !s.proven.includes(d)) s.proven.push(d);
  const events: Ev[] = [{ name: "laid", data: { seat, card, kind, rot, cell, lit: fresh } }];
  if (lit.includes(s.faulty) && !s.faultyShown) {
    s.faultyShown = true;
    events.push({ name: "faulty", data: { cell: s.faulty } });
  }
  return finish(s, seat, card, { seat, a: "lay", cell, kind, rot }, events, c);
}

export function onPlay(state: State, seat: number, p: Record<string, unknown> | undefined, c: Clock): Step {
  const card = mine(state, seat, p);
  if (typeof card === "string") return { reject: card };
  const kind = KIND_OF[card];
  if (isLine(kind)) return { reject: "A line goes on a square" };
  const why = noTarget(state, seat, kind, p?.cell, p?.to);
  if (why) return { reject: why };
  const cell = p?.cell as number, to = p?.to as number;
  const s = structuredClone(state), me = s.players[seat].stats;
  if (kind === "blow") {
    s.players[to].blown = true;
    s.players[to].stats.hit++;
    me.blown++;
    return finish(s, seat, card, { seat, a: "blow", to }, [{ name: "blow", data: { seat, to } }], c);
  }
  if (kind === "fix") {
    s.players[to].blown = false;
    me.fixed++;
    if (to !== seat) me.helped++;
    return finish(s, seat, card, { seat, a: "fix", to }, [{ name: "fix", data: { seat, to } }], c);
  }
  if (kind === "cut") {
    const before = powerOf(s), was = s.grid[cell]!;
    s.grid[cell] = null;
    s.thrown++;
    const after = powerOf(s);
    me.cut++;
    me.dark += [...before.live.keys()].filter((i) => before.live[i] && !after.live[i] && i !== cell).length;
    return finish(s, seat, card, { seat, a: "cut", cell, kind: was.kind, rot: was.rot }, [{ name: "cut", data: { seat, cell, kind: was.kind, rot: was.rot, out: before.lit.filter((d) => !after.live[d]) } }], c);
  }
  // What the telescope shows is only in this player's view; that they looked, and where, everybody sees.
  s.players[seat].known[cell] = cell === s.faulty;
  me.looks++;
  return finish(s, seat, card, { seat, a: "look", cell }, [{ name: "look", data: { seat, cell } }], c);
}

export function onToss(state: State, seat: number, p: Record<string, unknown> | undefined, c: Clock): Step {
  const card = mine(state, seat, p);
  if (typeof card === "string") return { reject: card };
  const s = structuredClone(state);
  s.players[seat].stats.tossed++;
  // Face down: the event names no card.
  return finish(s, seat, card, { seat, a: "toss" }, [{ name: "toss", data: { seat } }], c);
}

/** The card leaves the hand, a new one comes, and the round ends or the next player with cards is on. */
function finish(s: State, seat: number, card: number, did: Past, events: Ev[], c: Clock): Step {
  const me = s.players[seat];
  me.hand = me.hand.filter((x) => x !== card);
  if (did.a !== "lay") s.thrown++;
  s.held = null;
  s.past.push(did);
  s.moveNo++;
  const lights = lightsOf(powerOf(s).lit, s.faulty);
  const won = lights >= s.need;
  if (!won && s.deck.length) {
    me.hand.push(s.deck.shift()!);
    events.push({ name: "drew", data: { seat } });
  }
  const from = s.order.indexOf(seat);
  const next = s.order.map((_, i) => s.order[(from + 1 + i) % s.order.length]).find((x) => s.players[x].hand.length);
  if (won || next === undefined) endRound(s, won, lights, events, c);
  else s.turn = next;
  return { state: s, events };
}

function endRound(s: State, crew: boolean, lights: number, events: Ev[], c: Clock) {
  const lit = powerOf(s).lit;
  const result: RoundResult = { crew, lights, gains: {} };
  for (const seat of s.order) {
    const p = s.players[seat], star = p.role === "stars";
    const win = star !== crew ? RULES.winPoints : 0, fav = lit.includes(p.fav) !== star ? RULES.favouritePoints : 0;
    result.gains[seat] = { win, fav };
    p.points += win + fav;
    if (win) p.stats.won++;
    if (win && star) p.stats.starWins++;
    if (fav) p.stats.fav++;
  }
  s.result = result;
  s.phase = s.round >= s.rounds ? "over" : "roundEnd";
  events.push({ name: "roundEnd", data: { crew, lights, round: s.round } });
  if (s.phase === "roundEnd") c.setTimer("next", NEXT_MS);
}

export function onNext(state: State, c: Chance): Step {
  if (state.phase !== "roundEnd") return { state };
  const s = structuredClone(state);
  deal(s, c);
  return { state: s, events: [{ name: "round", data: { round: s.round } }] };
}

/**
 * Another player has the seat: the name changes, and a card on its way goes back to the hand. They get a portrait that goes
 * with their name, unless the seat's was chosen by hand; either way they may have a choice of their own to remember.
 */
export function onSeat(state: State, seat: { seat: number; name: string; kind: string }, c: Chance): Step {
  if (!state.players[seat.seat]) return { state };
  const s = structuredClone(state), p = s.players[seat.seat];
  p.name = seat.name;
  p.ai = seat.kind === "ai";
  if (p.facePicked) p.facePicked = false;
  else p.face = faceFor(p.name, s.order.filter((x) => x !== p.seat).map((x) => s.players[x].face), c);
  if (s.held?.seat === seat.seat) s.held = null;
  return { state: s };
}
/**
 * A player takes another portrait (quiet: not a move, at any time). `remembered`: their phone found the one they chose in an
 * earlier game. It wins over a portrait that only went with somebody's name: that player gets another free one. One that
 * somebody chose stays theirs, and nothing changes.
 */
export function onFace(state: State, seat: number, p: Record<string, unknown> | undefined, c: Chance): Step {
  const face = p?.face as number, me = state.players[seat];
  if (!Number.isInteger(face) || face < 0 || face >= FACES) return { reject: "There is no such portrait" };
  const other = state.order.find((x) => x !== seat && state.players[x].face === face);
  if (p?.remembered === true) {
    if (me.facePicked || (other !== undefined && state.players[other].facePicked)) return { state };
  } else if (other !== undefined) return { reject: "Somebody has that portrait already" };
  const s = structuredClone(state);
  s.players[seat].face = face;
  s.players[seat].facePicked = true;
  if (other !== undefined) s.players[other].face = faceFor(s.players[other].name, s.order.filter((x) => x !== other).map((x) => s.players[x].face), c);
  return { state: s, events: [{ name: "portrait", data: { seat, face } }] };
}

// ---------- views ----------

export interface HeldView extends Held {
  /** May it be played as it lies now? */
  ok: boolean;
  why: string | null;
  fits: number[][] | null;
  cells: number[];
  seats: number[];
}
export interface PublicPlayer { seat: number; name: string; face: number; cards: number; blown: boolean; points: number }
export interface PublicView {
  phase: State["phase"]; round: number; rounds: number; order: number[]; turn: number; need: number; lights: number;
  players: Record<string, PublicPlayer>;
  grid: (Placed | null)[];
  deck: number; thrown: number; left: number; total: number;
  /** The faulty district once it is known to all, else null. */
  faulty: number | null;
  proven: number[]; held: HeldView | null; past: Past[]; moveNo: number;
  roles: { crew: number; stars: number };
  sky: Sky;
  /** Only once the round is over. */
  reveal: { roles: Record<string, Role>; favs: Record<string, number>; faulty: number; unseen: Role; result: RoundResult } | null;
}
export function publicView(s: State): PublicView {
  const mask = maskOf(s.grid), pw = power(mask), open = s.phase !== "playing";
  const each = <T,>(f: (p: Player) => T) => Object.fromEntries(s.order.map((x) => [x, f(s.players[x])]));
  const t = RULES.table[s.order.length] ?? RULES.table[8];
  let held: HeldView | null = null;
  if (s.held) {
    const h = s.held, line = isLine(h.kind);
    const tg = isLine(h.kind) ? { cells: [], seats: [] } : targets(s, h.seat, h.kind);
    const why = isLine(h.kind) ? (h.cell === null ? "Drag it to a square" : misfit(mask, pw.live, h.cell, sides(h.kind, h.rot))) : noTarget(s, h.seat, h.kind, h.cell, h.to);
    held = { ...h, ok: !why, why, fits: line ? fits(mask, pw.live, h.kind as "tee") : null, ...tg };
  }
  return {
    phase: s.phase, round: s.round, rounds: s.rounds, order: s.order, turn: s.turn, need: s.need, lights: lightsOf(pw.lit, s.faulty),
    players: each((p) => ({ seat: p.seat, name: p.name, face: p.face, cards: p.hand.length, blown: p.blown, points: p.points })),
    grid: s.grid.map((g) => g && { ...g }),
    deck: s.deck.length, thrown: s.thrown, left: s.deck.length + s.order.reduce((a, x) => a + s.players[x].hand.length, 0), total: KIND_OF.length,
    faulty: s.faultyShown || open ? s.faulty : null,
    proven: s.proven, held, past: s.past, moveNo: s.moveNo, roles: { crew: t.crew, stars: t.stars }, sky: s.sky,
    reveal: open && s.result ? { roles: each((p) => p.role), favs: each((p) => p.fav), faulty: s.faulty, unseen: s.unseen, result: s.result } : null,
  };
}

/** What a hand card can do now: a line's squares per turn, or an action's squares and players. */
export interface CardView { id: number; kind: Kind; fits: number[][] | null; cells: number[]; seats: number[] }
export interface SeatView extends PublicView {
  me: number; facePicked: boolean; myTurn: boolean; role: Role; fav: number; blown: boolean; hand: CardView[]; known: Record<string, boolean>;
}
export function seatView(s: State, seat: number): SeatView {
  const v = publicView(s), p = s.players[seat], mask = maskOf(s.grid), { live } = power(mask);
  const hand = p.hand.map((id): CardView => {
    const kind = KIND_OF[id];
    return isLine(kind) ? { id, kind, fits: fits(mask, live, kind), cells: [], seats: [] } : { id, kind, fits: null, ...targets(s, seat, kind) };
  });
  return { ...v, me: seat, facePicked: p.facePicked, myTurn: s.phase === "playing" && !s.sky.watch && s.turn === seat, role: p.role, fav: p.fav, blown: p.blown, hand, known: p.known };
}
export { NAME, PLANT, turnsOf };
