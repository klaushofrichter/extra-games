// Copper Pipes (E-085, E-086): an original path-tile game for 1 to 8 players. Every player's steam front starts at an
// inlet on the rim of a hex board; on their turn a player places one of the three fittings in their hand (seen only on
// their phone) on the empty cell their front faces, and every front at that cell follows the pipes until it waits at
// an empty cell, vents at the rim, bursts against another front, or is sealed in the Boiler in the middle. Scoring
// (the default): the length of your pipe, a bonus for the Boiler, half lost in a burst. Last front running: survival.
// Teams of two sit opposite and play together. The board, fittings and path following are in pipes.ts; the AI players
// in ai/agent.ts.
import { count, createRng, defineGame, leastAward, list, mostAward, type GameAward, type GameContext, type SeatInfo, type StepInfo } from "@game-table/sdk";
import { agentFor, quickAgent, type SeatView } from "./ai/agent.ts";
import {
  BOILER,
  CELL_COUNT,
  crossings,
  distance,
  tableInlets,
  isStraight,
  kindOf,
  matchingOf,
  resolve,
  TILE_COUNT,
  type Board,
  type FrontMove,
  type FrontPos,
  type FrontStatus,
  type Segment,
} from "./pipes.ts";

/** Fittings in each hand: the setting *Fittings in each hand*, 3 by default or 2 (E-094). */
export const HAND = 3;
export const handSizeOf = (v: unknown) => (Number(v) === 2 ? 2 : HAND);
/** A front sealed in the Boiler scores its length times `factor`, plus `bonus`: the Boiler doubles a pipe (E-086, chosen
 * by simulation over a fixed bonus of 8 or 15 and over 1.5 times plus 4). */
export const SEAL = { factor: 2, bonus: 0 };
export const sealScore = (len: number) => Math.floor(len * SEAL.factor) + SEAL.bonus;
export type Mode = "scoring" | "survival";

export interface Front extends FrontPos {
  /** Pipes passed through so far (the front's length). */
  len: number;
  /** Every pipe it passed through, in order, for the board to colour. */
  trail: Segment[];
  /** The move (1, 2, …) in which it left play, or null while running. */
  outAt: number | null;
}
export interface Player {
  seat: number;
  name: string;
  hand: number[];
  team: number;
  /** An AI player plays this seat (kept up to date when a seat changes hands). */
  ai?: boolean;
  // statistics, for the awards
  placed: number;
  bridges: number;
  straights: number;
  /** Other fronts put out of play by this player's fittings. */
  knocked: number;
  /** Pipes other fronts were pushed along by this player's fittings. */
  pushed: number;
  /** Pipes this front was pushed along by other players' fittings. */
  carried: number;
  /** The most pipes this front went in one move. */
  longestRun: number;
  /** Turns passed for want of a fitting. */
  passes: number;
  /** Turns on which only one of the player's choices (fitting and position) kept their own front in play. */
  closeShaves: number;
  /** Times other players' fittings pushed this front along and it stayed in play. */
  escapes: number;
  /** Times this player's fitting pushed their partner along and the partner stayed in play (teams). */
  partnerSaves: number;
}
export interface LastMove {
  no: number;
  seat: number;
  cell: number;
  id: number;
  rot: number;
  moves: (Omit<FrontMove, "front" | "with"> & { seat: number; with?: number })[];
}
export interface Selection {
  id: number;
  rot: number;
}
export interface State {
  mode: Mode;
  /** Teams of two (partners opposite) are on. */
  teams: boolean;
  /** Teams were ticked, but the number of players is not 4, 6 or 8: everyone plays alone (E-092). */
  teamsAsked: boolean;
  turnMs: number;
  /** The Boiler sits in the middle (the setting *Boiler in the middle*, on by default); off: the middle is an ordinary cell (E-094). */
  boiler: boolean;
  /** Fittings each running player holds while the pile lasts: 3 or 2 (E-094). */
  handSize: number;
  /** Seats in playing order around the table. */
  order: number[];
  players: Record<number, Player>;
  fronts: Record<number, Front>;
  board: Board;
  pile: number[];
  turn: number;
  /** Fittings placed so far; the number of the move being made is moveNo + 1. */
  moveNo: number;
  /** "starter": before the first move, while the table chooses who starts (E-098). */
  /** "drawing": Start drew the first player and the boards show the draw; nobody places, and the phones and AI players
   * are not told who it is, until it has played (E-101). */
  phase: "starter" | "drawing" | "playing" | "over";
  /**
   * Who starts (E-098): the player picked on the board (null: Random), and once the game began, the draw: the first
   * player and the seed the board's light show derives its sequence from (0 when the player was picked).
   */
  starter: { pick: number | null; draw: { seat: number; seed: number; random: boolean } | null };
  last: LastMove | null;
  /**
   * Each player's selection on the phone (E-113): the fitting picked and how far it is turned, sent as the quiet intent
   * `select` (games-service D-403) on every pick and turn, also before the turn (E-102). Only seats with a selection
   * are here; it goes when they place, when the fitting leaves their hand or their front goes out. When their time runs
   * out the table places it. Private: only the player's own view carries it.
   */
  selected: Record<number, Selection>;
  /** How the game ended: no front running, one left, or no fitting left to place. */
  ending: "" | "allOut" | "lastRunning" | "noFittings";
  winners: number[];
}

type Events = { name: string; data?: unknown }[];
type Result = { state: State; events?: Events } | { reject: string };

/**
 * Seats in playing order: clockwise round the table as the board shows it (E-109), from the south edge's right end:
 * south, west, north, east. Along each edge the platform numbers its seats from left to right as that edge sees them
 * (games-service's seatPositions), so clockwise is the higher seat number first. A rotation of the board (facing north)
 * turns the picture and keeps clockwise clockwise. The order is kept in the state at setup.
 */
const EDGE_ORDER = ["south", "west", "north", "east"] as const;
export function tableOrder(seats: SeatInfo[]): number[] {
  const rank = (s: SeatInfo) => (s.edge ? EDGE_ORDER.indexOf(s.edge) : 0);
  return [...seats].sort((a, b) => rank(a) - rank(b) || b.seat - a.seat).map((s) => s.seat);
}

/**
 * The time per turn in ms: 0 for no limit, else one of the setting's choices (E-110; a typed number before), so at
 * least 5 s for the board's animations, the gauge's 2 s heat-up and its burst (E-102). Any other number (an old
 * table's or a test's) plays as the nearest choice at or above it, 1 to 4 as 5, above 120 as 120.
 */
export const TURN_SECONDS = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const;
export const MIN_TURN_SECONDS = TURN_SECONDS[0];
export function turnMsOf(v: unknown): number {
  const n = Math.max(0, Math.round(Number(v ?? 0)) || 0);
  if (n === 0) return 0;
  return (TURN_SECONDS.find((c) => c >= n) ?? TURN_SECONDS.at(-1)!) * 1000;
}

/** Teams apply with 4, 6 or 8 players; partners sit opposite (half the table apart in playing order). */
export const teamsApply = (n: number) => n >= 4 && n % 2 === 0;
/** What the table is told when Teams is ticked with 1, 2, 3, 5 or 7 players (E-092). */
export const TEAMS_OFF = "Teams need 4, 6 or 8 players: everyone plays alone";
/** A team's mark, A to D, from its number. */
export const teamMark = (team: number) => "ABCD"[team] ?? "?";

/** A front's score: its length, doubled when sealed in the Boiler; a burst loses half (rounded down). */
export function frontScore(f: Pick<Front, "len" | "status">): number {
  if (f.status === "burst") return f.len - Math.floor(f.len / 2);
  return f.status === "sealed" ? sealScore(f.len) : f.len;
}

/**
 * Utilization at the end (E-111): of the pipes in the placed fittings (three each), the share steam has passed
 * through, from any front, each pipe counted once, as a percentage with one decimal (47.3); null with no fitting placed.
 * Read from the fronts' trails; it changes no score, win or award.
 */
export function utilization(s: Pick<State, "board" | "fronts" | "order">): number | null {
  const placed = s.board.filter(Boolean).length;
  if (!placed) return null;
  const used = new Set<string>();
  for (const x of s.order) for (const [cell, a, b] of s.fronts[x].trail) if (s.board[cell]) used.add(`${cell}:${Math.min(a, b)}-${Math.max(a, b)}`);
  return Math.round((1000 * used.size) / (3 * placed)) / 10;
}

/** The score of a seat's side: its own front, or with teams the sum of both partners'. */
export function sideScore(s: Pick<State, "players" | "fronts" | "order" | "teams">, seat: number): number {
  return mates(s, seat).reduce((n, x) => n + frontScore(s.fronts[x]), 0);
}
/** A seat and its partner (with teams), or the seat alone. */
export function mates(s: Pick<State, "players" | "order" | "teams">, seat: number): number[] {
  return s.teams ? s.order.filter((x) => s.players[x].team === s.players[seat].team) : [seat];
}
const running = (s: State) => s.order.filter((x) => s.fronts[x].status === "running");

/** Insert fittings into the pile at random places (from the game's random numbers). */
function shuffleIn(pile: number[], ids: number[], ctx: GameContext) {
  for (const id of ids) pile.splice(ctx.randomInt(0, pile.length), 0, id);
}

/** Running players with fewer fittings than the hand size draw, in playing order from `from`, while the pile lasts. */
function refill(s: State, from: number, events: Events) {
  const size = s.handSize ?? HAND;
  const i0 = s.order.indexOf(from);
  for (let k = 0; k < s.order.length; k++) {
    const seat = s.order[(i0 + k) % s.order.length];
    if (s.fronts[seat].status !== "running") continue;
    let n = 0;
    while (s.players[seat].hand.length < size && s.pile.length) {
      s.players[seat] = { ...s.players[seat], hand: [...s.players[seat].hand, s.pile.pop()!] };
      n++;
    }
    if (n) events.push({ name: "drew", data: { seat, n } });
  }
}

/** Is the game over, and who won? */
function finish(s: State, events: Events): State {
  const live = running(s);
  const sides = new Set(live.map((x) => s.players[x].team));
  let ending: State["ending"] = "";
  if (!live.length) ending = "allOut";
  else if (s.mode === "survival" && (s.teams ? sides.size <= 1 : live.length <= 1) && s.order.length > 1) ending = "lastRunning";
  else if (!live.some((x) => s.players[x].hand.length)) ending = "noFittings";
  if (!ending) return s;
  const winners = winnersOf(s, live, ending);
  events.push({ name: "over", data: { ending, winners } });
  return { ...s, phase: "over", ending, winners };
}

/** The winners (E-086). */
export function winnersOf(s: State, live: number[], ending: State["ending"]): number[] {
  const side = (seats: number[]) => [...new Set(seats.flatMap((x) => mates(s, x)))].sort((a, b) => s.order.indexOf(a) - s.order.indexOf(b));
  if (s.mode === "survival" && s.order.length > 1) {
    if (live.length) return side(live);
    // Everybody out: whoever went out last (in the same move) shares the win.
    const lastOut = Math.max(...s.order.map((x) => s.fronts[x].outAt ?? 0));
    return side(s.order.filter((x) => s.fronts[x].outAt === lastOut));
  }
  // Scoring: the highest score wins; every side that shares it wins with it (E-094, replacing E-086's tie-break by
  // who stayed in play longer).
  const best = Math.max(...s.order.map((x) => sideScore(s, x)));
  void ending;
  return side(s.order.filter((x) => sideScore(s, x) === best));
}

/** The next player to place: the next running front in playing order whose player holds a fitting. */
function nextTurn(s: State, after: number): number | null {
  const i0 = s.order.indexOf(after);
  for (let k = 1; k <= s.order.length; k++) {
    const seat = s.order[(i0 + k) % s.order.length];
    if (s.fronts[seat].status === "running" && s.players[seat].hand.length) return seat;
  }
  return null;
}

function armTurn(s: State, ctx: GameContext) {
  ctx.clearTimer("turn");
  if (s.turnMs > 0 && s.phase === "playing") ctx.setTimer("turn", s.turnMs);
}

// ---------- who starts (E-098) ----------

/** If nobody presses Start, the table draws at random after this long. */
export const AUTO_START_MS = 5 * 60 * 1000;
/** The pick timers never run out by themselves in practice: the board fires them early (skipTimers) on a plate's tap. */
export const PICK_MS = 24 * 60 * 60 * 1000;
export const pickTimer = (seat: number) => `pick${seat}`;

/**
 * How long the boards' light show of a random draw runs from Start (E-101): the rules hold the turn this long (the
 * timer `go`), so no phone shows the player drawn, nobody places and no turn time runs before the show has ended on
 * the board. The show (drawSteps in assets/geometry.js) ends by 2.3 s; a test keeps it inside this.
 */
export const DRAW_SHOW_MS = 2600;

/**
 * Start the game: the picked player, or one drawn at random (the game's random numbers), places first. With `hold` (a
 * table where people chose and pressed Start) a random draw first plays on the boards for DRAW_SHOW_MS (E-101).
 */
function begin(s: State, ctx: GameContext, events: Events, hold = false): State {
  for (const x of s.order) ctx.clearTimer(pickTimer(x));
  ctx.clearTimer("start");
  const pick = s.starter.pick;
  const random = pick === null || !s.players[pick];
  const seat = random ? s.order[ctx.randomInt(0, s.order.length - 1)] : pick!;
  // The board's light show derives its sequence from this seed, so every screen shows the same one, ending on `seat`.
  const seed = random ? ctx.randomInt(1, 2147483646) : 0;
  const drawing = hold && random;
  const t: State = { ...s, phase: drawing ? "drawing" : "playing", turn: seat, starter: { pick: random ? null : pick, draw: { seat, seed, random } } };
  events.push({ name: "started", data: { seat, seed, random } });
  if (drawing) ctx.setTimer("go", DRAW_SHOW_MS);
  else armTurn(t, ctx);
  return t;
}

/** Does every seat hold an AI player? Then nobody waits for Start: the draw is at once (E-098). */
const allAi = (s: State) => s.order.every((x) => s.players[x].ai === true);

/** Place fitting `id` turned by `rot` on the cell the player's front faces. */
export function place(s0: State, seat: number, id: unknown, rot: unknown, ctx: GameContext, auto = false): Result {
  if (s0.phase === "starter") return { reject: "The game has not begun: choose who starts and press Start on the board" };
  if (s0.phase === "drawing") return { reject: "Wait: the board is drawing who starts" };
  if (s0.phase !== "playing") return { reject: "The game is over" };
  if (!s0.players[seat]) return { reject: "You have no seat in this game" };
  if (s0.turn !== seat) return { reject: "Wait for your turn" };
  if (typeof id !== "number" || !s0.players[seat].hand.includes(id)) return { reject: "That fitting is not in your hand" };
  if (typeof rot !== "number" || !Number.isInteger(rot) || rot < 0 || rot > 5) return { reject: "Turn the fitting to one of its six positions" };
  const me = s0.fronts[seat];
  const cell = me.cell;
  const board = [...s0.board];
  board[cell] = { id, rot, seat };
  const order = s0.order;
  const { fronts: after, moves } = resolve(
    board,
    order.map((x) => s0.fronts[x]),
    cell,
    s0.boiler !== false,
  );
  const moveNo = s0.moveNo + 1;
  const s: State = { ...s0, board, moveNo, players: { ...s0.players }, fronts: { ...s0.fronts }, pile: [...s0.pile] };
  const p = s.players[seat];
  const m = matchingOf(board[cell]!);
  s.players[seat] = {
    ...p,
    hand: p.hand.filter((x) => x !== id),
    placed: p.placed + 1,
    bridges: p.bridges + (crossings(m) > 0 ? 1 : 0),
    straights: p.straights + (isStraight(m) ? 1 : 0),
  };
  // How many of the player's choices would have kept their own front in play (for Close Shave).
  const safeChoices = choicesKeepingIn(s0, seat);
  if (safeChoices === 1) s.players[seat] = { ...s.players[seat], closeShaves: s.players[seat].closeShaves + 1 };
  const events: Events = [{ name: "placed", data: { seat, cell, id, rot, kind: kindOf(id), auto } }];
  const back: number[] = [];
  const last: LastMove = { no: moveNo, seat, cell, id, rot, moves: [] };
  for (const mv of moves) {
    const x = order[mv.front];
    const f0 = s0.fronts[x];
    const pos = after[mv.front];
    const gain = mv.path.length;
    const f: Front = { ...f0, cell: pos.cell, side: pos.side, status: pos.status, len: f0.len + gain, trail: [...f0.trail, ...mv.path] };
    if (pos.status !== "running") {
      f.outAt = moveNo;
      back.push(...s.players[x].hand);
      s.players[x] = { ...s.players[x], hand: [] };
    }
    s.fronts[x] = f;
    const px = s.players[x];
    const stays = pos.status === "running" || (pos.status === "sealed" && s.mode === "scoring");
    s.players[x] = { ...px, longestRun: Math.max(px.longestRun, gain), carried: px.carried + (x !== seat ? gain : 0), escapes: px.escapes + (x !== seat && gain > 0 && stays ? 1 : 0) };
    if (x !== seat) {
      const me2 = s.players[seat];
      const partner = s.teams && s.players[x].team === me2.team;
      s.players[seat] = {
        ...me2,
        pushed: me2.pushed + gain,
        knocked: me2.knocked + (!partner && (pos.status === "vented" || pos.status === "burst") ? 1 : 0),
        partnerSaves: me2.partnerSaves + (partner && gain > 0 && stays ? 1 : 0),
      };
    }
    last.moves.push({ seat: x, path: mv.path, end: mv.end, ...(mv.with !== undefined ? { with: order[mv.with] } : {}) });
  }
  s.last = last;
  events.push({ name: "flowed", data: { moves: last.moves } });
  if (back.length) {
    shuffleIn(s.pile, back, ctx);
    events.push({ name: "returned", data: { n: back.length } });
  }
  refill(s, seat, events);
  s.selected = keptSelections(s, seat);
  const done = finish(s, events);
  if (done.phase === "over") {
    ctx.clearTimer("turn");
    return { state: done, events };
  }
  const next = nextTurn(done, seat)!;
  // Players skipped on the way hold no fitting: their turn passes.
  for (let i = order.indexOf(seat) + 1; ; i++) {
    const x = order[i % order.length];
    if (x === next) break;
    if (done.fronts[x].status === "running") {
      done.players[x] = { ...done.players[x], passes: done.players[x].passes + 1 };
      events.push({ name: "passed", data: { seat: x } });
    }
  }
  done.turn = next;
  armTurn(done, ctx);
  return { state: done, events };
}

// ---------- the selection on the phone (E-113) ----------

const isRot = (rot: unknown): rot is number => typeof rot === "number" && Number.isInteger(rot) && rot >= 0 && rot <= 5;

/** Is this selection one the seat could place now: a fitting in their hand, one of six positions, their front running? */
function validSelection(s: State, seat: number, sel: Partial<Selection> | null | undefined): sel is Selection {
  return !!sel && typeof sel.id === "number" && !!s.players[seat]?.hand.includes(sel.id) && isRot(sel.rot) && s.fronts[seat]?.status === "running";
}

/** The selections still valid after a placement by `placer`: theirs goes, and any whose fitting left the hand. */
function keptSelections(s: State, placer: number): Record<number, Selection> {
  const out: Record<number, Selection> = {};
  for (const [k, sel] of Object.entries(s.selected ?? {})) if (Number(k) !== placer && validSelection(s, Number(k), sel)) out[Number(k)] = sel;
  return out;
}

/**
 * The quiet intent `select { id, rot }` (E-113): the fitting the player picked on the phone and how far it is turned.
 * Any time while the game is played, also before their turn (E-102); refused (and nothing changes) unless the seat
 * plays, its front runs, the fitting is in its hand and `rot` is 0 to 5.
 */
export function select(s: State, seat: number, id: unknown, rot: unknown): Result {
  if (s.phase !== "playing") return { reject: s.phase === "over" ? "The game is over" : "The game has not begun" };
  if (!s.players[seat]) return { reject: "You have no seat in this game" };
  if (s.fronts[seat].status !== "running") return { reject: "Your front is out of play" };
  if (typeof id !== "number" || !s.players[seat].hand.includes(id)) return { reject: "That fitting is not in your hand" };
  if (!isRot(rot)) return { reject: "Turn the fitting to one of its six positions" };
  const cur = s.selected?.[seat];
  if (cur && cur.id === id && cur.rot === rot) return { state: s };
  return { state: { ...s, selected: { ...s.selected, [seat]: { id, rot } } } };
}

/**
 * What the table places when a person's time runs out (E-113): their selection if it is still valid, else what their
 * phone shows picked by default: the first fitting in their hand (the phone's tray shows the hand in this order and
 * picks the first), unturned.
 */
export function timeoutChoice(s: State, seat: number): Selection {
  const own = s.selected?.[seat];
  if (validSelection(s, seat, own)) return { id: own.id, rot: own.rot };
  return { id: s.players[seat].hand[0], rot: 0 };
}

/** How many distinct choices (fitting kind and position) would keep the player's own front in play. */
function choicesKeepingIn(s: State, seat: number): number {
  const cell = s.fronts[seat].cell;
  const i = s.order.indexOf(seat);
  const tried = new Set<string>();
  let n = 0;
  for (const id of s.players[seat].hand)
    for (let rot = 0; rot < 6; rot++) {
      const board = [...s.board];
      board[cell] = { id, rot, seat };
      const key = matchingOf(board[cell]!).join("");
      if (tried.has(key)) continue;
      tried.add(key);
      const st = resolve(board, s.order.map((x) => s.fronts[x]), cell, s.boiler !== false).fronts[i].status;
      if (st === "running" || (st === "sealed" && s.mode === "scoring")) n++;
    }
  return n;
}

// ---------- views ----------

/** What a fitting turned some way would do now: for the phone's preview and the AI players. */
export interface Preview {
  id: number;
  rot: number;
  /** Each front that would move: its seat, the pipes it would pass, how it would end. */
  moves: { seat: number; path: Segment[]; end: FrontStatus }[];
}

/**
 * Every fitting in the seat's hand, in all six positions, on the board as it is now: for the player on turn, and
 * (E-102) for any player whose front runs, so they can choose and turn before their turn; it follows the board.
 */
export function previews(s: State, seat: number): Preview[] {
  if (s.phase !== "playing" || !s.players[seat] || s.fronts[seat]?.status !== "running") return [];
  const out: Preview[] = [];
  const cell = s.fronts[seat].cell;
  for (const id of s.players[seat].hand)
    for (let rot = 0; rot < 6; rot++) {
      const board = [...s.board];
      board[cell] = { id, rot, seat };
      const { moves } = resolve(
        board,
        s.order.map((x) => s.fronts[x]),
        cell,
        s.boiler !== false,
      );
      out.push({ id, rot, moves: moves.map((m) => ({ seat: s.order[m.front], path: m.path, end: m.end })) });
    }
  return out;
}

function publicView(s: State) {
  return {
    mode: s.mode,
    teams: s.teams,
    /** With teams, each seat's team mark (A to D); partners share theirs. */
    teamMark: s.teams ? Object.fromEntries(s.order.map((x) => [x, teamMark(s.players[x].team)])) : {},
    /** Teams ticked but not possible with this many players: the board and phones say so. */
    notice: s.teamsAsked && !s.teams ? TEAMS_OFF : "",
    order: s.order,
    turn: s.turn,
    phase: s.phase,
    /** Who starts (E-098): the pick (null: Random) and, once begun, the draw with the seed of the board's light show. */
    starter: s.starter ?? { pick: null, draw: null },
    moveNo: s.moveNo,
    board: s.board,
    fronts: s.fronts,
    names: Object.fromEntries(s.order.map((x) => [x, s.players[x].name])),
    team: Object.fromEntries(s.order.map((x) => [x, s.players[x].team])),
    handCounts: Object.fromEntries(s.order.map((x) => [x, s.players[x].hand.length])),
    scores: Object.fromEntries(s.order.map((x) => [x, frontScore(s.fronts[x])])),
    sideScores: Object.fromEntries(s.order.map((x) => [x, sideScore(s, x)])),
    pile: s.pile.length,
    /** Whether the Boiler is in the middle, and the hand size (E-094): settings, public. */
    boiler: s.boiler !== false,
    handSize: s.handSize ?? HAND,
    /** The time per turn in ms (0: none), for the board's pressure gauge (E-095). */
    turnMs: s.turnMs,
    last: s.last,
    ending: s.ending,
    winners: s.winners,
    /** At the end, the share of the placed fittings' pipes steam has passed through (E-111). */
    utilization: s.phase === "over" ? utilization(s) : null,
    seal: SEAL,
  };
}

function seatView(s: State, seat: number): SeatView {
  const myTurn = s.phase === "playing" && s.turn === seat && !!s.players[seat];
  // While the board shows the draw, a phone (and an AI player) is not told who was drawn (E-101).
  const hide = s.phase === "drawing" ? { turn: -1, starter: { pick: null, draw: null } } : {};
  return {
    ...publicView(s),
    ...hide,
    seat,
    hand: s.players[seat]?.hand ?? [],
    /** With teams, this player's partner (public: who sits where and plays with whom). */
    partner: s.teams && s.players[seat] ? (mates(s, seat).find((x) => x !== seat) ?? null) : null,
    myTurn,
    previews: previews(s, seat),
    /** This player's own selection as the rules hold it (E-113), or null: never anyone else's. */
    selected: s.selected?.[seat] ?? null,
  };
}

export default defineGame<State>({
  setup(ctx, settings) {
    const order = tableOrder(ctx.seats);
    const n = order.length;
    const mode: Mode = settings.mode === "survival" && n > 1 ? "survival" : "scoring";
    const teams = settings.teams === true && teamsApply(n);
    // The first inlet faces the first player's edge; the rest follow evenly around the rim (pipes.ts).
    const ports = tableInlets(n, ctx.seats.filter((x) => x.edge === "south").length);
    const players: Record<number, Player> = {};
    const fronts: Record<number, Front> = {};
    order.forEach((seat, i) => {
      const info = ctx.seats.find((x) => x.seat === seat)!;
      players[seat] = { seat, name: info.name, ai: info.kind === "ai", hand: [], team: teams ? i % (n / 2) : i, placed: 0, bridges: 0, straights: 0, knocked: 0, pushed: 0, carried: 0, longestRun: 0, passes: 0, closeShaves: 0, escapes: 0, partnerSaves: 0 };
      fronts[seat] = { cell: ports[i].cell, side: ports[i].side, status: "running", len: 0, trail: [], outAt: null };
    });
    const pile: number[] = [];
    shuffleIn(
      pile,
      Array.from({ length: TILE_COUNT }, (_, i) => i),
      ctx,
    );
    const s: State = {
      mode,
      teams,
      teamsAsked: settings.teams === true,
      turnMs: turnMsOf(settings.turnSeconds),
      boiler: settings.boiler !== false,
      handSize: handSizeOf(settings.hand),
      order,
      players,
      fronts,
      board: Array.from({ length: CELL_COUNT }, () => null),
      pile,
      turn: order[0],
      moveNo: 0,
      phase: "starter",
      starter: { pick: null, draw: null },
      last: null,
      selected: {},
      ending: "",
      winners: [],
    };
    refill(s, order[0], []);
    // Who starts (E-098): the table picks a player on the board or leaves it on Random, then presses Start. AI players
    // alone don't wait: the draw is at once. One player (E-111): nothing to choose, no draw, the game begins at once.
    if (order.length === 1) return begin({ ...s, starter: { pick: order[0], draw: null } }, ctx, []);
    if (allAi(s)) return begin(s, ctx, []);
    ctx.setTimer("start", AUTO_START_MS);
    for (const x of order) ctx.setTimer(pickTimer(x), PICK_MS);
    return s;
  },

  onIntent(s, seat, intent, ctx) {
    if (intent.name === "place") {
      const p = (intent.payload ?? {}) as { id?: unknown; rot?: unknown; move?: unknown };
      // A phone sends the move number it saw: a placement meant for an earlier board is refused.
      if (p.move !== undefined && p.move !== s.moveNo) return { reject: "The board changed: look again before you place" };
      return place(s, seat, p.id, p.rot, ctx);
    }
    // Quiet (games-service D-403): the phone's pick and turn, not a move (E-113).
    if (intent.name === "select") {
      const p = (intent.payload ?? {}) as { id?: unknown; rot?: unknown };
      return select(s, seat, p.id, p.rot);
    }
    return { reject: `Unknown move ${intent.name}` };
  },

  onTimer(s, id, ctx) {
    if (s.phase === "starter") {
      // Start (the board's button, or nobody pressed it for 5 minutes): begin with the pick or a random player.
      if (id === "start") {
        const events: Events = [];
        return { state: begin(s, ctx, events, true), events };
      }
      // A plate tapped on the board: that player starts; tapped again, back to Random (E-098).
      const m = /^pick(\d+)$/.exec(id);
      if (m && s.players[Number(m[1])]) {
        const seat = Number(m[1]);
        ctx.setTimer(id, PICK_MS);
        const pick = s.starter.pick === seat ? null : seat;
        return { state: { ...s, starter: { ...s.starter, pick } }, events: [{ name: "picked", data: { seat: pick } }] };
      }
      return { state: s };
    }
    // The draw has played on the boards: the player drawn places now, and their turn time starts (E-101).
    if (s.phase === "drawing") {
      if (id !== "go") return { state: s };
      const t: State = { ...s, phase: "playing" };
      armTurn(t, ctx);
      return { state: t, events: [{ name: "go", data: { seat: t.turn } }] };
    }
    if (id !== "turn" || s.phase !== "playing") return { state: s };
    // Out of time (E-113): for a person, the table places their own selection (the fitting picked and turned on the
    // phone), or the phone's default (the first fitting, unturned); a burst they chose is theirs. An AI player whose
    // time runs out gets a quick choice, as a Normal, Cautious AI player would (E-095).
    let p: { id?: number; rot?: number };
    if (s.players[s.turn].ai) p = (quickAgent().choose(seatView(s, s.turn), { random: createRng(s.moveNo + 1) })?.payload ?? {}) as typeof p;
    else p = timeoutChoice(s, s.turn);
    const r = place(s, s.turn, p.id, p.rot, ctx, true);
    return "state" in r ? r : { state: s };
  },

  // Another player took over the seat (games-service D-159): the hand and front stay, the name changes. When the last
  // person at the table is exchanged for an AI player while the table chooses who starts, the draw is at once: the
  // pick stands if a player was picked, else Random (E-098).
  onSeatChanged(s, seat, ctx) {
    const p = s.players[seat.seat];
    if (!p) return { state: s };
    const t: State = { ...s, players: { ...s.players, [seat.seat]: { ...p, name: seat.name, ai: seat.kind === "ai" } } };
    if (t.phase === "starter" && allAi(t) && ctx) {
      const events: Events = [];
      return { state: begin(t, ctx, events), events };
    }
    return { state: t };
  },

  view: (s, seat) => seatView(s, seat),
  boardView: (s) => publicView(s),

  isOver(s) {
    if (s.phase !== "over") return null;
    const name = (x: number) => s.players[x].name;
    const names = s.winners.map(name);
    const score = (x: number) => frontScore(s.fronts[x]);
    const ranking = [...s.order].sort((a, b) => sideScore(s, b) - sideScore(s, a) || score(b) - score(a));
    const how: Record<FrontStatus, string> = { running: "still running", vented: "vented", burst: "burst", sealed: "sealed in the Boiler" };
    const boiler = s.boiler !== false;
    let text: string;
    const verb = names.length === 1 ? "wins" : "win";
    if (s.mode === "survival" && s.order.length > 1) {
      text =
        s.ending === "lastRunning"
          ? `${list(names)} ${verb}: the last ${s.teams ? "team" : "front"} running after ${count(s.moveNo, "fitting")}.`
          : s.ending === "noFittings"
            ? `No fitting left after ${count(s.moveNo, "fitting")}: ${list(names)} ${verb} with ${names.length === 1 ? "the front" : "the fronts"} still running.`
            : `Every front is out after ${count(s.moveNo, "fitting")}; ${list(names)} lasted longest and ${verb}.`;
    } else if (s.order.length === 1) {
      const x = s.order[0];
      text = `${name(x)}'s pipe ${how[s.fronts[x].status] === "still running" ? "ran out of fittings" : `was ${how[s.fronts[x].status]}`} at ${count(s.fronts[x].len, "pipe")} long: ${count(score(x), "point")}.`;
    } else {
      text = `${list(names)} ${verb} with ${count(sideScore(s, s.winners[0]), "point")} after ${count(s.moveNo, "fitting")}.`;
    }
    const scores = (f: (p: Player, seat: number) => number) => s.order.map((seat) => ({ seat, score: f(s.players[seat], seat) }));
    const firstOut = (k: FrontStatus) => Math.min(...s.order.filter((x) => s.fronts[x].status === k).map((x) => s.fronts[x].outAt!));
    const firstSealed = firstOut("sealed");
    const firstVented = firstOut("vented");
    const awards = [
      mostAward({ id: "master-plumber", icon: "🔧", title: "Master Plumber", blurb: "Laid the longest pipe." }, scores((_, x) => s.fronts[x].len), (n) => count(n, "pipe")),
      leastAward({ id: "short-circuit", icon: "🪛", title: "Short Circuit", blurb: "Laid the shortest pipe." }, scores((_, x) => s.fronts[x].len), (n) => count(n, "pipe")),
      boiler && mostAward({ id: "boiler-hero", icon: "🔥", title: "Boiler Hero", blurb: "Was sealed in the Boiler first." }, scores((_, x) => (s.fronts[x].status === "sealed" && s.fronts[x].outAt === firstSealed ? 1 : 0)), () => "sealed first"),
      boiler && mostAward({ id: "pressure-valve", icon: "♨️", title: "Pressure Valve", blurb: "Reached the Boiler with the longest pipe." }, scores((_, x) => (s.fronts[x].status === "sealed" ? s.fronts[x].len : 0)), (n) => count(n, "pipe")),
      mostAward({ id: "steam-vent", icon: "💨", title: "Steam Vent", blurb: "Was the first to vent at the rim." }, scores((_, x) => (s.fronts[x].status === "vented" && s.fronts[x].outAt === firstVented ? 1 : 0)), () => "vented first"),
      mostAward({ id: "burst-pipe", icon: "💥", title: "Burst Pipe", blurb: "Went out in a burst." }, scores((_, x) => (s.fronts[x].status === "burst" ? 1 : 0)), () => "burst"),
      mostAward({ id: "saboteur", icon: "💣", title: "Saboteur", blurb: "Sent the most opponents to the rim or into a burst." }, scores((p) => p.knocked), (n) => count(n, "front")),
      mostAward({ id: "bridge-builder", icon: "🌉", title: "Bridge Builder", blurb: "Placed the most fittings with crossing pipes." }, scores((p) => p.bridges), (n) => count(n, "fitting")),
      mostAward({ id: "long-haul", icon: "🚂", title: "Long Haul", blurb: "Went the furthest in a single move." }, scores((p) => p.longestRun), (n) => count(n, "pipe")),
      mostAward({ id: "survivor", icon: "🛡️", title: "Survivor", blurb: "Stayed in play the longest." }, scores((_, x) => s.fronts[x].outAt ?? s.moveNo + 1), (n) => (n > s.moveNo ? "to the end" : `until fitting ${n}`)),
      mostAward({ id: "lucky-escape", icon: "🍀", title: "Lucky Escape", blurb: "Was pushed along by others' fittings and stayed in play the most often." }, scores((p) => p.escapes), (n) => count(n, "time")),
      mostAward({ id: "close-shave", icon: "😅", title: "Close Shave", blurb: "Had only one safe choice the most often, and found it." }, scores((p) => p.closeShaves), (n) => count(n, "turn")),
      mostAward({ id: "rivet-counter", icon: "🔩", title: "Rivet Counter", blurb: "Placed the most fittings." }, scores((p) => p.placed), (n) => count(n, "fitting")),
      mostAward({ id: "full-steam", icon: "🌬️", title: "Full Steam", blurb: "Pushed other fronts along the most pipes." }, scores((p) => p.pushed), (n) => count(n, "pipe")),
      mostAward({ id: "hitchhiker", icon: "🎈", title: "Hitchhiker", blurb: "Was carried the furthest by other players' fittings." }, scores((p) => p.carried), (n) => count(n, "pipe")),
      // Without a Boiler there is nothing to miss: no Boiler award at all (E-094).
      boiler && mostAward({ id: "near-miss", icon: "🎯", title: "Near Miss", blurb: "Ended next to the Boiler without getting in." }, scores((_, x) => (s.fronts[x].status !== "sealed" && distance(s.fronts[x].cell) === 1 ? 1 : 0)), () => "one cell away"),
      ...(s.teams
        ? [
            mostAward({ id: "team-spirit", icon: "🤝", title: "Team Spirit", blurb: "Carried their partner along and kept them in play." }, scores((p) => p.partnerSaves), (n) => count(n, "time")),
            mostAward({ id: "grand-network", icon: "🕸️", title: "Grand Network", blurb: "The team with the most pipe in all." }, scores((_, x) => mates(s, x).reduce((n, m) => n + s.fronts[m].len, 0)), (n) => count(n, "pipe")),
          ]
        : []),
    ].filter((a): a is GameAward => !!a);
    const columns = ["Player", ...(s.teams ? ["Team", "Team points"] : []), "Points", "Pipe", "End"];
    return {
      text,
      highlights: {
        winners: names,
        mode: s.mode,
        teams: s.teams,
        boiler,
        handSize: s.handSize ?? HAND,
        fittings: s.moveNo,
        ending: s.ending,
        scores: Object.fromEntries(s.order.map((x) => [name(x), score(x)])),
        ends: Object.fromEntries(s.order.map((x) => [name(x), s.fronts[x].status])),
      },
      table: {
        columns,
        rows: ranking.map((x) => [name(x), ...(s.teams ? [teamMark(s.players[x].team), sideScore(s, x)] : []), score(x), s.fronts[x].len, how[s.fronts[x].status]]),
      },
      awards,
    };
  },

  // AI players (E-087): a character and a level per AI player; they read only the seat's view.
  ai(view, _seat, ctx, options) {
    const o = (options ?? {}) as { character?: string; level?: string };
    return agentFor(o.character ?? "cautious", o.level ?? "normal").choose(view as unknown as SeatView, ctx);
  },

  aiFallback(view, _seat, ctx) {
    return quickAgent().choose(view as unknown as SeatView, ctx);
  },

  describe(step: StepInfo<State>) {
    const a = step.after;
    if (step.kind === "intent" && !step.accepted) return { text: `${step.intent?.name} refused: ${step.reason ?? "?"}` };
    // A selection (quiet, E-113): which fitting and how far turned stays private, also in the move list.
    if (step.kind === "intent" && step.intent?.name === "select") return { text: "picks or turns a fitting on the phone" };
    // Who starts (E-098): the start, and the board's picks.
    if (step.before.phase === "starter" && a.phase !== "starter" && a.starter?.draw) {
      const d = a.starter.draw;
      return { text: `${a.players[d.seat]?.name ?? "?"} starts (${d.random ? "drawn at random" : "picked on the board"})` };
    }
    if (step.kind === "timer" && a.phase === "starter" && step.before.starter?.pick !== a.starter?.pick)
      return { text: a.starter.pick === null ? "back to a random draw" : `${a.players[a.starter.pick]?.name ?? "?"} picked to start` };
    const lm = a.last;
    if ((step.kind === "intent" || step.kind === "timer") && lm && lm.no === a.moveNo && lm.no !== step.before.moveNo) {
      const own = lm.moves.find((m) => m.seat === lm.seat);
      const ends: Record<FrontStatus, string> = { running: "", vented: ", vents at the rim", burst: ", bursts", sealed: ", is sealed in the Boiler" };
      const text = `${step.kind === "timer" ? "out of time: the table places" : "places"} a fitting${own ? `: ${count(own.path.length, "pipe")}${ends[own.end]}` : ""}`;
      const steps = lm.moves.filter((m) => m.seat !== lm.seat).map((m) => ({ seat: m.seat, text: `pushed ${count(m.path.length, "pipe")}${ends[m.end]}`, auto: true }));
      return { text, steps };
    }
    return null;
  },
});

export { BOILER };
