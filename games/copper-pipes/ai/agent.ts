// Copper Pipes' AI players (E-087). Each reads only its seat's view (SeatView): the board, the fronts, its own hand
// and the number of fittings in the others' hands and the pile, never the game's state. It tries every fitting in its
// hand in all six positions (at most 18 moves), runs the pipes for each (pipes.ts, the rules' own code) and values
// what follows. A character says what it cares about; a level how far it looks:
//
// - Easy: its own front now (does it survive, how far it goes), with some noise and the odd careless move.
// - Normal: also every front's chances next time: how many of the fittings still unseen (60 minus the board, minus
//   its own hand) would keep that front in play at the cell it waits at (mobility), and the Boiler's pull.
// - Hard: also one round ahead for itself: the best it can do next turn with the fittings it keeps plus what it may
//   draw, and what an opponent who places on the same cell first is likely to do to it.
//
// Randomness comes only from the AI's own stream (ctx.random), so a simulation with a seed plays the same game again.
import { BOILER, distance, isRim, MATCHINGS, resolve, ROTATED, kindOf, COPIES, type Board, type FrontPos, type FrontStatus } from "../pipes.ts";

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

/** A front as the view shows it. */
export interface ViewFront extends FrontPos {
  len: number;
  outAt: number | null;
}
/** A seat's view of the game (rules.ts, seatView): public, plus its own hand. */
export interface SeatView {
  mode: "scoring" | "survival";
  teams: boolean;
  order: number[];
  turn: number;
  phase: "starter" | "drawing" | "playing" | "over";
  moveNo: number;
  board: Board;
  fronts: Record<number, ViewFront>;
  team: Record<number, number>;
  handCounts: Record<number, number>;
  pile: number;
  /** A sealed front scores floor(length × factor) + bonus. */
  seal: { factor: number; bonus: number };
  /** The Boiler is in the middle (E-094; absent in views from before it: on). Off: the middle is an ordinary cell. */
  boiler?: boolean;
  /** Fittings in each hand while the pile lasts: 3 or 2 (E-094). */
  handSize?: number;
  seat: number;
  hand: number[];
  partner?: number | null;
  myTurn: boolean;
  [k: string]: unknown;
}

export interface Character {
  /** Per pipe gained in this move (on top of the pipe's worth in the score). */
  gain: number;
  /** Weight of a front's chance to stay in play (mobility) times its expected future length. */
  future: number;
  /** How much it counts on reaching the Boiler (1 = as likely as simulations say). */
  boiler: number;
  /** The Boiler's bonus as this character values it (1 = as scored). */
  seal: number;
  /** How much the opponents' gains and losses count against its own (0–1.5). */
  opponents: number;
  /** How much the strongest other side counts against the average of them (0–1). */
  leader: number;
  /** Penalty for waiting at a rim cell. */
  rim: number;
  /** Penalty for waiting at a cell another front faces too. */
  shared: number;
}
export const CHARACTERS: Record<string, Character> = {
  // Stays in play: values mobility most, keeps off the rim and away from other fronts.
  cautious: { gain: 0.1, future: 1.4, boiler: 1, seal: 1, opponents: 0.3, leader: 0.3, rim: 1.5, shared: 1.5 },
  // Long pipes: values every pipe now, and only takes the Boiler late.
  longpipe: { gain: 0.6, future: 1.1, boiler: 0.6, seal: 0.6, opponents: 0.3, leader: 0.3, rim: 0.6, shared: 0.8 },
  // Heads for the Boiler.
  boiler: { gain: 0.2, future: 1.2, boiler: 1.3, seal: 1.1, opponents: 0.3, leader: 0.3, rim: 0.8, shared: 0.8 },
  // Hurts the others: pushes them to the rim and into bursts, and spoils their next fittings.
  saboteur: { gain: 0.1, future: 1.3, boiler: 1, seal: 1, opponents: 0.7, leader: 0.7, rim: 1, shared: 0.6 },
};
export const CHARACTER_NAMES = Object.keys(CHARACTERS);

export interface Level {
  mobility: boolean;
  lookahead: boolean;
  /** Spread of the noise added to each move's value. */
  noise: number;
  /** Chance of a careless move: any fitting that keeps its own front in play, picked at random. */
  careless: number;
}
export const LEVELS: Record<string, Level> = {
  easy: { mobility: false, lookahead: false, noise: 2.5, careless: 0.25 },
  normal: { mobility: true, lookahead: false, noise: 0.05, careless: 0 },
  hard: { mobility: true, lookahead: true, noise: 0.05, careless: 0 },
};
export const LEVEL_NAMES = Object.keys(LEVELS);

const KINDS = MATCHINGS.length;
/** About how likely a running front ends in the Boiler, by its distance from it (from simulations). */
const SEAL_CHANCE = [1, 0.6, 0.4, 0.25, 0.15];
/** A stand-in fitting with the given matching (kind k at rotation 0 is matching k). */
const fitting = (m: number, seat: number) => ({ id: m * COPIES, rot: 0, seat });

/** Fittings of each kind (matching) not on the board and not in this hand: the pile and the others' hands. */
export function unseen(view: Pick<SeatView, "board" | "hand">): number[] {
  const n = Array.from({ length: KINDS }, () => COPIES);
  for (const p of view.board) if (p) n[kindOf(p.id)]--;
  for (const id of view.hand) n[kindOf(id)]--;
  return n.map((x) => Math.max(0, x));
}

interface Pos {
  /** The Boiler is in the middle. */
  boiler: boolean;
  board: Board;
  fronts: FrontPos[];
  lens: number[];
}

/** Would `front` stay in play (running, or sealed when that counts) if matching m were placed at the cell it faces? */
function aliveWith(p: Pos, front: number, m: number, sealOk: boolean): { alive: boolean; gain: number; end: FrontStatus; cell: number } {
  const f = p.fronts[front];
  const board = [...p.board];
  board[f.cell] = fitting(m, -1);
  const r = resolve(board, p.fronts, f.cell, p.boiler);
  const mv = r.moves.find((x) => x.front === front)!;
  const end = r.fronts[front].status;
  return { alive: end === "running" || (sealOk && end === "sealed"), gain: mv.path.length, end, cell: r.fronts[front].cell };
}

/** For each matching: does the front stay in play with it? Then per kind: does any rotation keep it? */
function kindSafety(p: Pos, front: number, sealOk: boolean): boolean[] {
  const byMatching = Array.from({ length: KINDS }, (_, m) => aliveWith(p, front, m, sealOk).alive);
  return ROTATED.map((rots) => rots.some((m) => byMatching[m]));
}

/** The chance that a hand of h fittings drawn from `pool` holds none that keeps the front in play. */
function stuckChance(safe: boolean[], pool: number[], h: number): number {
  const total = pool.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  const bad = pool.reduce((a, n, k) => a + (safe[k] ? 0 : n), 0);
  return Math.pow(bad / total, Math.max(1, h));
}

export class PipeAgent implements Agent {
  id: string;
  character: Character;
  level: Level;
  constructor(character: Character, level: Level, name: string) {
    this.character = character;
    this.level = level;
    this.id = name;
  }

  choose(view: SeatView, ctx: AgentContext): Intent | null {
    if (!view.myTurn || view.phase !== "playing" || !view.hand.length) return null;
    const order = view.order;
    const me = order.indexOf(view.seat);
    const cell = view.fronts[view.seat].cell;
    const boiler = view.boiler !== false;
    const base: Pos = { boiler, board: view.board, fronts: order.map((x) => view.fronts[x]), lens: order.map((x) => view.fronts[x].len) };
    const pool = unseen(view);
    // Every fitting in every position, once per distinct matching.
    const seen = new Map<number, { id: number; rot: number }>();
    for (const id of view.hand) for (let rot = 0; rot < 6; rot++) {
      const m = ROTATED[kindOf(id)][rot];
      if (!seen.has(m)) seen.set(m, { id, rot });
    }
    const cands = [...seen.entries()].map(([m, mv]) => {
      const board = [...view.board];
      board[cell] = { id: mv.id, rot: mv.rot, seat: view.seat };
      const r = resolve(board, base.fronts, cell, boiler);
      const lens = base.lens.map((l, i) => l + (r.moves.find((x) => x.front === i)?.path.length ?? 0));
      const keep = [...view.hand];
      keep.splice(keep.indexOf(mv.id), 1);
      const value = this.value(view, { boiler, board, fronts: r.fronts, lens }, base, me, keep, pool, m);
      return { ...mv, value, ownEnd: r.fronts[me].status };
    });
    // A careless moment (Easy): any move that keeps its own front in play.
    if (this.level.careless && ctx.random() < this.level.careless) {
      const ok = cands.filter((c) => c.ownEnd === "running");
      const pick = (ok.length ? ok : cands)[Math.floor(ctx.random() * (ok.length || cands.length))];
      return { name: "place", payload: { id: pick.id, rot: pick.rot, move: view.moveNo } };
    }
    let best = cands[0],
      bestV = -Infinity;
    for (const c of cands) {
      const v = c.value + (ctx.random() - 0.5) * 2 * this.level.noise;
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    return { name: "place", payload: { id: best.id, rot: best.rot, move: view.moveNo } };
  }

  /** How good a position is for this seat's side, less (by character) how good it is for the others. */
  value(view: SeatView, p: Pos, before: Pos, me: number, keep: number[], pool: number[], _placed: number): number {
    const order = view.order;
    const survival = view.mode === "survival" && order.length > 1;
    const c = this.character;
    const myTeam = view.team[view.seat];
    const live = p.fronts.filter((f) => f.status === "running").length;
    const empty = p.board.filter((x, i) => !x && (i !== BOILER || !p.boiler)).length;
    // About how much longer a front that can keep moving will get.
    const horizon = Math.max(2, Math.min(12, (0.6 * empty) / Math.max(1, live)));
    const sealed = (len: number) => len + (Math.floor(len * view.seal.factor) + view.seal.bonus - len) * c.seal;
    let mine = 0,
      theirs = new Map<number, number>();
    for (let i = 0; i < order.length; i++) {
      const x = order[i];
      const f = p.fronts[i];
      const ours = view.teams ? view.team[x] === myTeam : x === view.seat;
      let v: number;
      if (survival) {
        if (f.status !== "running") v = 0;
        else {
          const ch = i === me && this.level.lookahead ? this.survivalAhead(view, p, i, keep, pool) : this.chance(view, p, i, x, i === me ? keep : null, pool, false);
          v = 30 + 30 * ch - (isRim(f.cell) ? c.rim : 0);
        }
      } else {
        const len = p.lens[i];
        if (f.status === "burst") v = len - Math.floor(len / 2);
        else if (f.status === "vented") v = len;
        else if (f.status === "sealed") v = sealed(len);
        else {
          const ch = i === me && this.level.lookahead ? null : this.chance(view, p, i, x, i === me ? keep : null, pool, true);
          v = i === me && this.level.lookahead ? this.lookahead(view, p, i, keep, pool, horizon) : this.runningValue(view, len, ch!, f.cell, horizon, p.boiler);
          v -= isRim(f.cell) ? c.rim : 0;
        }
        if (i === me) v += (p.lens[i] - before.lens[i]) * c.gain;
      }
      if (f.status === "running") {
        const sharing = p.fronts.some((g, j) => j !== i && g.status === "running" && g.cell === f.cell);
        if (sharing) v -= c.shared;
      }
      if (ours) mine += v;
      else {
        theirs.set(view.team[x], (theirs.get(view.team[x]) ?? 0) + v);
      }
    }
    if (!theirs.size) return mine;
    // The other sides: on average, and the strongest of them (the one to beat), mixed by character.
    const vals = [...theirs.values()];
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return mine - c.opponents * ((1 - c.leader) * mean + c.leader * Math.max(...vals));
  }

  /**
   * A running front's worth: its length plus what it may still gain (its chance to keep moving times the pipes left
   * per front), and the chance it ends in the Boiler (higher the closer it is, by character) times what sealing adds.
   */
  runningValue(view: SeatView, len: number, chance: number, cell: number, horizon: number, boiler = true): number {
    const c = this.character;
    const grow = len + chance * c.future * horizon;
    // Without a Boiler (E-094) nothing seals: a front is worth what it has and may still lay.
    if (!boiler) return grow;
    const pSeal = Math.min(0.95, (SEAL_CHANCE[distance(cell)] ?? 0) * c.boiler * (0.5 + 0.5 * chance));
    return grow + pSeal * (Math.floor(grow * view.seal.factor) + view.seal.bonus - grow);
  }

  /** The chance the front stays in play next time it moves: from its hand (its own seat) or the unseen fittings. */
  chance(view: SeatView, p: Pos, i: number, seat: number, keep: number[] | null, pool: number[], sealOk: boolean): number {
    if (!this.level.mobility) return isRim(p.fronts[i].cell) ? 0.55 : 0.7;
    const safe = kindSafety(p, i, sealOk);
    if (keep) {
      if (keep.some((id) => safe[kindOf(id)])) return 1;
      return view.pile > 0 ? 1 - stuckChance(safe, pool, 1) : 0;
    }
    return 1 - stuckChance(safe, pool, view.handCounts[seat] ?? view.handSize ?? 3);
  }

  /**
   * Hard, last front running: how likely its own front lives through its next turn and still has a way on after it.
   * For each fitting it may hold then (those it keeps, and on average the one it draws), the best position: in play,
   * and how many unseen kinds would keep it in play from where it then waits. An opponent who faces the same cell and
   * places first decides instead: on average over what they may hold, at a position that keeps them in play.
   */
  survivalAhead(view: SeatView, p: Pos, i: number, keep: number[], pool: number[]): number {
    const order = view.order;
    const total = pool.reduce((a, b) => a + b, 0) || 1;
    const after = (m: number) => {
      const f = p.fronts[i];
      const board = [...p.board];
      board[f.cell] = fitting(m, -1);
      const r = resolve(board, p.fronts, f.cell, p.boiler);
      if (r.fronts[i].status !== "running") return 0;
      const next: Pos = { boiler: p.boiler, board, fronts: r.fronts, lens: p.lens };
      const safe = kindSafety(next, i, false);
      const ok = pool.reduce((a, n, k) => a + (safe[k] ? n : 0), 0);
      return 0.5 + 0.5 * (ok / total);
    };
    const byM = Array.from({ length: KINDS }, (_, m) => after(m));
    const kindBest = ROTATED.map((rots) => Math.max(...rots.map((m) => byM[m])));
    const f = p.fronts[i];
    const myIdx = order.indexOf(view.seat);
    const turnIdx = order.indexOf(view.turn);
    const dist = (x: number) => (order.indexOf(x) - turnIdx + order.length) % order.length;
    const rival = order.find((x, j) => j !== i && x !== view.seat && p.fronts[j].status === "running" && p.fronts[j].cell === f.cell && (myIdx === turnIdx || dist(x) < dist(view.seat)));
    if (rival !== undefined) {
      const j = order.indexOf(rival);
      let sum = 0;
      for (let k = 0; k < KINDS; k++) {
        if (!pool[k]) continue;
        const theirs = ROTATED[k].map((m) => ({ m, ok: aliveWith(p, j, m, false).alive }));
        const ok = theirs.filter((t) => t.ok);
        const opts = ok.length ? ok : theirs;
        sum += (pool[k] * opts.reduce((a, t) => a + byM[t.m], 0)) / opts.length;
      }
      return sum / total;
    }
    const known = keep.length ? Math.max(...keep.map((id) => kindBest[kindOf(id)])) : 0;
    if (view.pile <= 0) return known;
    let sum = 0;
    for (let k = 0; k < KINDS; k++) if (pool[k]) sum += pool[k] * Math.max(known, kindBest[k]);
    return sum / total;
  }

  /**
   * Hard: what its own front can make of its next turn, with the fittings it keeps and one it may draw: the best
   * fitting's outcome (its length then, the Boiler's bonus, or what a vent or burst leaves), on average over the draw.
   * An opponent who faces the same cell and places before it decides first: their likely move counts instead.
   */
  lookahead(view: SeatView, p: Pos, i: number, keep: number[], pool: number[], horizon: number): number {
    const c = this.character;
    const order = view.order;
    const len = p.lens[i];
    const f = p.fronts[i];
    const sealed = (l: number) => l + (Math.floor(l * view.seal.factor) + view.seal.bonus - l) * c.seal;
    const outcome = (m: number) => {
      const o = aliveWith(p, i, m, true);
      const l = len + o.gain;
      if (o.end === "burst") return l - Math.floor(l / 2);
      if (o.end === "vented") return l;
      if (o.end === "sealed") return sealed(l);
      return this.runningValue(view, l, 0.75, o.cell, horizon, p.boiler) - (isRim(o.cell) ? c.rim : 0);
    };
    const byM = Array.from({ length: KINDS }, (_, m) => outcome(m));
    const kindBest = ROTATED.map((rots) => Math.max(...rots.map((m) => byM[m])));
    // Someone else at the same cell who comes first places there: on average over what they might hold.
    const myIdx = order.indexOf(view.seat);
    const turnIdx = order.indexOf(view.turn);
    const before = (x: number) => ((order.indexOf(x) - turnIdx + order.length) % order.length) < ((myIdx - turnIdx + order.length) % order.length) || myIdx === turnIdx;
    const rival = order.find((x, j) => j !== i && p.fronts[j].status === "running" && p.fronts[j].cell === f.cell && x !== view.seat && before(x));
    const total = pool.reduce((a, b) => a + b, 0) || 1;
    if (rival !== undefined) {
      // Their fittings are unknown: weigh every kind by how many are unseen, at its rotation that keeps them in play.
      let sum = 0;
      for (let k = 0; k < KINDS; k++) {
        if (!pool[k]) continue;
        const j = order.indexOf(rival);
        const theirs = ROTATED[k].map((m) => ({ m, ok: aliveWith(p, j, m, true).alive }));
        const ok = theirs.filter((t) => t.ok);
        const opts = ok.length ? ok : theirs;
        sum += (pool[k] * opts.reduce((a, t) => a + byM[t.m], 0)) / opts.length;
      }
      return sum / total;
    }
    const known = keep.length ? Math.max(...keep.map((id) => kindBest[kindOf(id)])) : -Infinity;
    if (view.pile <= 0) return Number.isFinite(known) ? known : len;
    let sum = 0;
    for (let k = 0; k < KINDS; k++) if (pool[k]) sum += pool[k] * Math.max(known, kindBest[k]);
    return sum / total;
  }
}

const cache = new Map<string, PipeAgent>();
/** The agent for an AI player's options; unknown values fall back to Cautious and Normal. */
export function agentFor(character: string, level: string): PipeAgent {
  const ch = CHARACTERS[character] ? character : "cautious";
  const lv = LEVELS[level] ? level : "normal";
  const key = `${lv}:${ch}`;
  let a = cache.get(key);
  if (!a) cache.set(key, (a = new PipeAgent(CHARACTERS[ch], LEVELS[lv], key)));
  return a;
}
/** The quick, steady move: for a player out of time and an AI player out of time (Normal, Cautious). */
export const quickAgent = () => agentFor("cautious", "normal");
