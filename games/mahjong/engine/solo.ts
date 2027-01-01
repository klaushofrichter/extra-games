// Mahjong solitaire (docs/mahjong-plan.md section 5): pure functions on a plain-JSON state. Layouts of layers, the
// free-tile rule, matching pairs, deals built backwards so that every deal can be cleared, Hint from a known way
// through (kept, re-paired or searched again after every move), unlimited Undo, Reset and a new deal by number.
import { LAYOUT_NAMES } from "../assets/kinds.js";
import { kindOf, KINDS, matchClass, rng, shuffle } from "./tiles.ts";
import { musicView, type Music } from "./music.ts";

/** A tile's place: x and y in half-tile units (a tile is 2 × 2), z its layer. */
export type Pos = [number, number, number];

function rect(z: number, x0: number, y0: number, w: number, h: number): Pos[] {
  const out: Pos[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([x0 + 2 * i, y0 + 2 * j, z]);
  return out;
}
const row = (z: number, y: number, x0: number, n: number) => rect(z, x0, y, n, 1);

export const LAYOUTS: Record<string, { name: string; pos: Pos[] }> = {
  turtle: {
    name: LAYOUT_NAMES.turtle,
    pos: [
      ...row(0, 0, 2, 12), ...row(0, 2, 6, 8), ...row(0, 4, 4, 10), ...row(0, 6, 2, 12),
      ...row(0, 8, 2, 12), ...row(0, 10, 4, 10), ...row(0, 12, 6, 8), ...row(0, 14, 2, 12),
      [0, 7, 0], [26, 7, 0], [28, 7, 0],
      ...rect(1, 8, 2, 6, 6), ...rect(2, 10, 4, 4, 4), ...rect(3, 12, 6, 2, 2), [13, 7, 4],
    ],
  },
  pyramid: {
    name: LAYOUT_NAMES.pyramid,
    pos: [...rect(0, 0, 0, 12, 6), ...rect(1, 2, 1, 10, 4), ...rect(2, 4, 3, 8, 2), ...rect(3, 6, 3, 4, 2), ...rect(4, 8, 4, 2, 1)],
  },
  fortress: {
    name: LAYOUT_NAMES.fortress,
    // A flat, wide wall with towers: long rows (the hardest shape for the deals), its proof's third layout.
    pos: [...rect(0, 0, 0, 16, 4), ...rect(1, 1, 1, 14, 3), ...rect(2, 3, 2, 12, 2), ...rect(3, 9, 3, 2, 1)],
  },
  pagoda: {
    name: LAYOUT_NAMES.pagoda,
    // A short game: 72 tiles in four storeys.
    pos: [...rect(0, 0, 0, 10, 4), ...rect(1, 2, 1, 8, 3), ...rect(2, 6, 2, 3, 2), ...rect(3, 6, 3, 2, 1)],
  },
  // Phase 2 (E-170). New layouts go at the end: a layout's place in this list is part of its deals' numbers.
  dragon: {
    name: LAYOUT_NAMES.dragon,
    // A long body with two humps rising in layers, legs below, a tail to the left and a horned head to the right.
    pos: [
      ...row(0, 6, 4, 14), ...row(0, 8, 4, 14), // the body
      ...row(0, 4, 8, 3), ...row(0, 4, 18, 3), [10, 2, 0], [20, 2, 0], // the humps
      ...row(0, 10, 8, 2), ...row(0, 10, 22, 2), [8, 12, 0], [24, 12, 0], // the legs
      [0, 9, 0], [2, 9, 0], // the tail
      ...rect(0, 32, 4, 3, 4), [34, 2, 0], [36, 2, 0], // the head and its horns
      ...rect(1, 6, 6, 12, 2), ...rect(1, 32, 6, 2, 2), // the back
      ...row(2, 7, 8, 10), // the ridge
      [10, 7, 3], [12, 7, 3], [20, 7, 3], [22, 7, 3], // the humps' tops
      [11, 7, 4], [21, 7, 4],
    ],
  },
  bridges: {
    name: LAYOUT_NAMES.bridges,
    // Two towers joined by three bridges, the middle one (two rows wide) built up.
    pos: [
      ...rect(0, 0, 0, 5, 6), ...rect(0, 26, 0, 5, 6), // the towers' feet
      ...row(0, 0, 10, 8), ...row(0, 4, 10, 8), ...row(0, 6, 10, 8), ...row(0, 10, 10, 8), // the bridges
      ...rect(1, 2, 2, 3, 4), ...rect(1, 28, 2, 3, 4), ...row(1, 5, 12, 6), // the towers, the middle bridge's rail
      ...rect(2, 3, 3, 2, 2), ...rect(2, 29, 3, 2, 2), [16, 5, 2], [18, 5, 2], // the towers' tops, the bridge's arch
      [4, 5, 3], [30, 5, 3],
    ],
  },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);

export interface Geometry {
  n: number;
  left: number[][];
  right: number[][];
  above: number[][];
  below: number[][];
  lines: number[][];
}

const geometries = new Map<string, Geometry>();
/** Which tiles lie beside, on and under each tile (computed once per layout). */
export function geometry(layout: string): Geometry {
  const hit = geometries.get(layout);
  if (hit) return hit;
  const pos = LAYOUTS[layout]!.pos;
  const n = pos.length;
  const left: number[][] = [], right: number[][] = [], above: number[][] = [], below: number[][] = [];
  for (let i = 0; i < n; i++) left.push([]), right.push([]), above.push([]), below.push([]);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const [xi, yi, zi] = pos[i]!, [xj, yj, zj] = pos[j]!;
      if (zi === zj && Math.abs(yi - yj) < 2) {
        if (xj === xi - 2) left[i]!.push(j);
        if (xj === xi + 2) right[i]!.push(j);
        if (Math.abs(xj - xi) < 2) throw new Error(`${layout}: overlapping tiles ${i} and ${j}`);
      }
      if (Math.abs(xi - xj) < 2 && Math.abs(yi - yj) < 2) {
        if (zj === zi + 1) above[i]!.push(j);
        if (zj === zi - 1) below[i]!.push(j);
      }
    }
  // Lines: tiles on one layer and row, joined left to right.
  const seg = new Array(n).fill(-1);
  const lines: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (seg[i] >= 0) continue;
    const id = lines.length, stack = [i], line: number[] = [];
    seg[i] = id;
    while (stack.length) {
      const k = stack.pop()!;
      line.push(k);
      for (const j of [...left[k]!, ...right[k]!]) if (seg[j] < 0 && pos[j]![1] === pos[k]![1]) (seg[j] = id), stack.push(j);
    }
    lines.push(line.sort((a, b) => pos[a]![0] - pos[b]![0]));
  }
  const g = { n, left, right, above, below, lines };
  geometries.set(layout, g);
  return g;
}

/** A tile is free when it is there, nothing lies on it, and its left or its right side is open. */
export const isFree = (g: Geometry, on: readonly boolean[], i: number) =>
  on[i]! && !g.above[i]!.some((j) => on[j]) && (!g.left[i]!.some((j) => on[j]) || !g.right[i]!.some((j) => on[j]));

// ---------------------------------------------------------------- solvable deals, built backwards

const placeable = (g: Geometry, on: boolean[], i: number) => !on[i] && g.below[i]!.every((j) => on[j]);

/** A stretch of a line's empty places closed at both ends: its last tile could never be placed free. */
function createsDead(g: Geometry, on: boolean[]) {
  for (const line of g.lines) {
    let k = 0;
    while (k < line.length) {
      if (on[line[k]!]) {
        k++;
        continue;
      }
      let m = k;
      while (m + 1 < line.length && !on[line[m + 1]!]) m++;
      if (g.left[line[k]!]!.some((j) => on[j]) && g.right[line[m]!]!.some((j) => on[j])) return true;
      k = m + 1;
    }
  }
  return false;
}

function pickPair(g: Geometry, on: boolean[], random: () => number): [number, number] | null {
  const cand: number[] = [];
  for (let i = 0; i < g.n; i++) if (placeable(g, on, i)) cand.push(i);
  shuffle(cand, random);
  for (const p of cand) {
    on[p] = true;
    if (!isFree(g, on, p) || createsDead(g, on)) {
      on[p] = false;
      continue;
    }
    const second: number[] = [];
    for (let i = 0; i < g.n; i++) if (placeable(g, on, i)) second.push(i);
    shuffle(second, random);
    for (const q of second) {
      on[q] = true;
      const ok = isFree(g, on, p) && isFree(g, on, q) && !createsDead(g, on);
      on[q] = false;
      if (ok) {
        on[p] = false;
        return [p, q];
      }
    }
    on[p] = false;
  }
  return null;
}

/** The tile pairs: two pairs of each kind, and the flowers and seasons paired among themselves. */
function tilePairs(random: () => number): [number, number][] {
  const pairs: [number, number][] = [];
  for (let k = 0; k < 34; k++) pairs.push([4 * k, 4 * k + 1], [4 * k + 2, 4 * k + 3]);
  pairs.push([136, 137], [138, 139], [140, 141], [142, 143]);
  return shuffle(pairs, random);
}

export const MAX_ATTEMPTS = 1000;

/** The deal with this number on this layout: the tile at each place, a way to clear it, and the tries it took. */
export function generate(layout: string, n: number): { tiles: number[]; solution: number[]; attempts: number } {
  const g = geometry(layout);
  const random = rng((n * 2654435761 + LAYOUT_IDS.indexOf(layout) * 97 + 1) >>> 0);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const on = new Array(g.n).fill(false);
    const order: [number, number][] = [];
    let ok = true;
    for (let k = 0; k < g.n / 2; k++) {
      const pair = pickPair(g, on, random);
      if (!pair) {
        ok = false;
        break;
      }
      on[pair[0]] = on[pair[1]] = true;
      order.push(pair);
    }
    if (!ok) continue;
    const pairs = tilePairs(random).slice(0, g.n / 2);
    const tiles = new Array(g.n).fill(-1);
    order.forEach(([a, b], k) => ((tiles[a] = pairs[k]![0]), (tiles[b] = pairs[k]![1])));
    return { tiles, solution: order.reverse().flat(), attempts: attempt };
  }
  throw new Error(`no deal for ${layout} #${n}`);
}

/** Replays a way through (places in pairs) from `on`: every pair free and matching when taken; the board empty. */
export function replays(layout: string, tiles: readonly number[], way: readonly number[], start?: readonly boolean[]): boolean {
  const g = geometry(layout);
  const on = start ? start.slice() : new Array(g.n).fill(true);
  for (let k = 0; k < way.length; k += 2) {
    const a = way[k]!, b = way[k + 1]!;
    if (!isFree(g, on, a) || !isFree(g, on, b) || a === b) return false;
    if (matchClass(kindOf(tiles[a]!)) !== matchClass(kindOf(tiles[b]!))) return false;
    on[a] = on[b] = false;
  }
  return on.every((x) => !x);
}

/**
 * Keeps a way through after another move: the places still on the board in the way's order, tiles of a class paired
 * again in that order (tiles of a kind are interchangeable); null when that no longer works.
 */
export function repair(layout: string, tiles: readonly number[], on: readonly boolean[], way: readonly number[]): number[] | null {
  const order = way.filter((i) => on[i]);
  const waiting = new Map<number, number>();
  const out: number[] = [];
  for (const i of order) {
    const c = matchClass(kindOf(tiles[i]!));
    if (waiting.has(c)) out.push(waiting.get(c)!, i), waiting.delete(c);
    else waiting.set(c, i);
  }
  if (waiting.size) return null;
  return replays(layout, tiles, out, on) ? out : null;
}

export const SOLVER_BUDGET = 20000;

/** A bounded search for a way through from `on` (deterministic: a budget of positions, not of time). */
export function solve(layout: string, tiles: readonly number[], start: readonly boolean[], budget = SOLVER_BUDGET): number[] | null {
  const g = geometry(layout);
  const pos = LAYOUTS[layout]!.pos;
  const on = start.slice();
  const weight = pos.map((p, i) => g.below[i]!.length * 4 + p[2] * 3 + (g.left[i]!.length === 0 || g.right[i]!.length === 0 ? 2 : 0));
  const cls = tiles.map((t) => matchClass(kindOf(t)));
  const dead = new Set<string>();
  const path: number[] = [];
  let nodes = 0;
  const rec = (): boolean => {
    if (++nodes > budget) throw new Error("budget");
    let key = "";
    for (let i = 0, bits = 0; i < g.n; i++) {
      bits = bits * 2 + (on[i] ? 1 : 0);
      if (i % 16 === 15 || i === g.n - 1) (key += String.fromCharCode(bits)), (bits = 0); // 16 places a character
    }
    if (dead.has(key)) return false;
    const remaining = new Uint8Array(KINDS + 8), free = new Map<number, number[]>();
    let left = 0;
    for (let i = 0; i < g.n; i++) {
      if (!on[i]) continue;
      left++;
      const c = cls[i]!;
      remaining[c]!++;
      if (!isFree(g, on, i)) continue;
      const same = free.get(c);
      if (same) same.push(i);
      else free.set(c, [i]);
    }
    if (left === 0) return true;
    // Safe: every remaining tile of a class is free: take them all, no choice involved.
    for (const [c, list] of free) {
      if (list.length === remaining[c] && list.length % 2 === 0) {
        for (const i of list) (on[i] = false), path.push(i);
        if (rec()) return true;
        for (const i of list) (on[i] = true), path.pop();
        dead.add(key);
        return false;
      }
    }
    const moves: [number, number][] = [];
    for (const list of free.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) moves.push([list[a]!, list[b]!]);
    moves.sort((m1, m2) => weight[m2[0]]! + weight[m2[1]]! - weight[m1[0]]! - weight[m1[1]]! || m1[0] - m2[0] || m1[1] - m2[1]);
    for (const [a, b] of moves) {
      on[a] = on[b] = false;
      path.push(a, b);
      if (rec()) return true;
      on[a] = on[b] = true;
      path.pop(), path.pop();
    }
    dead.add(key);
    return false;
  };
  try {
    return rec() ? path.slice() : null;
  } catch {
    return null;
  }
}

/** Free pairs that match, now. */
export function freePairs(layout: string, tiles: readonly number[], on: readonly boolean[]): [number, number][] {
  const g = geometry(layout);
  const free: number[] = [];
  for (let i = 0; i < g.n; i++) if (isFree(g, on, i)) free.push(i);
  const out: [number, number][] = [];
  for (let a = 0; a < free.length; a++)
    for (let b = a + 1; b < free.length; b++) if (matchClass(kindOf(tiles[free[a]!]!)) === matchClass(kindOf(tiles[free[b]!]!))) out.push([free[a]!, free[b]!]);
  return out;
}

// ---------------------------------------------------------------- the game's state

export interface Done {
  a: number;
  b: number;
  /** The way through before this move, when this move lost it (so Undo brings it back). */
  lost: number[] | null;
}

export interface SoloState {
  mode: "solo";
  v: number;
  /** The background drawn for this game (E-182), shown when the table's choice is Random; a new deal keeps it. */
  background?: string;
  /** The status at the board's north side is shown (E-185): off unless the player taps it on with the phone. */
  status?: boolean;
  /** Peek is on (E-188): the board lets the player lift a stack's top tile to see the tile beneath. Off at first. */
  peekMode?: boolean;
  /** How often the player peeked in this deal (E-188); absent: none. A tile counts once (E-191); a new deal starts
   *  from none again (E-199), like the hints, undos and resets. */
  peeks?: number;
  /** The tiles peeked at in this deal (E-191): another peek at one of them is not counted again. Undo and Reset keep
   *  it; a new deal starts without. Absent: none. */
  peeked?: number[];
  /** The background music (E-189): none until the phone or the table's board sets it; a new deal keeps it. */
  music?: Music;
  seat: number;
  name: string;
  layout: string;
  deal: number;
  tiles: number[];
  on: boolean[];
  solution: number[];
  /** A way through from here (places in pairs), or null when none is known. */
  plan: number[] | null;
  history: Done[];
  hint: [number, number] | null;
  /** Hint found no way: how many moves to undo to get back on a way that works. */
  noWay: number | null;
  /** The counts of this deal (E-199): a new deal starts them from 0, a reset keeps them. */
  moves: number;
  hints: number;
  undos: number;
  resets: number;
  /** The deals played before this one in the game (a new deal adds one); for the game, not shown as a deal's count. */
  deals: number;
  attempts: number;
  firstAt: number | null;
  lastAt: number;
  over: null | "won" | "gaveUp";
}

export function newDeal(base: Pick<SoloState, "seat" | "name"> & Partial<SoloState>, layout: string, n: number): SoloState {
  const d = generate(layout, n);
  return {
    mode: "solo", v: (base.v ?? 0) + 1, seat: base.seat, name: base.name, layout, deal: n,
    tiles: d.tiles, on: d.tiles.map(() => true), solution: d.solution, plan: d.solution, history: [], hint: null, noWay: null,
    // E-199 (Klaus: "when select 'new deal', the stats like peeks and undos should reset"): the deal's counts and its
    // clock start again; only `deals` runs on for the game.
    moves: 0, hints: 0, undos: 0, resets: 0, deals: (base.deals ?? 0) + (base.v ? 1 : 0), attempts: d.attempts,
    firstAt: null, lastAt: 0, over: null,
    ...(base.background ? { background: base.background } : {}),
    ...(base.status ? { status: true } : {}),
    ...(base.peekMode ? { peekMode: true } : {}),
    ...(base.music ? { music: base.music } : {}),
  };
}

type R = { state: SoloState; events: { name: string; data?: unknown }[] } | { reject: string };
const STALE = "The table moved on: try again";
const stale = (s: SoloState, p: Record<string, unknown> | undefined) => p && p.v !== undefined && p.v !== s.v;

export function onRemove(s0: SoloState, p: Record<string, unknown> | undefined, now: number): R {
  if (s0.over) return { reject: "This deal is over" };
  if (stale(s0, p)) return { reject: STALE };
  const a = Number(p?.a), b = Number(p?.b);
  const g = geometry(s0.layout);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || a < 0 || b < 0 || a >= g.n || b >= g.n) return { reject: "Pick two tiles" };
  if (!s0.on[a] || !s0.on[b]) return { reject: "That tile is gone already" };
  if (!isFree(g, s0.on, a) || !isFree(g, s0.on, b)) return { reject: "That tile is not free: it needs an open side and nothing on it" };
  if (matchClass(kindOf(s0.tiles[a]!)) !== matchClass(kindOf(s0.tiles[b]!))) return { reject: "Those tiles don't match" };
  const s = structuredClone(s0);
  s.on[a] = s.on[b] = false;
  let plan = s.plan ? repair(s.layout, s.tiles, s.on, s.plan) : null;
  if (!plan && s.on.some(Boolean)) plan = solve(s.layout, s.tiles, s.on);
  if (!s.on.some(Boolean)) plan = [];
  s.history.push({ a, b, lost: s.plan && !plan ? s.plan : null });
  s.plan = plan;
  s.hint = null;
  s.noWay = null;
  s.moves++;
  s.v++;
  s.firstAt ??= now;
  s.lastAt = now;
  const events: { name: string; data?: unknown }[] = [{ name: "match", data: { a, b } }];
  if (!s.on.some(Boolean)) {
    s.over = "won";
    events.push({ name: "solved" });
  }
  return { state: s, events };
}

export function onUndo(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (s0.over) return { reject: "This deal is over" };
  if (stale(s0, p)) return { reject: STALE };
  if (!s0.history.length) return { reject: "Nothing to undo" };
  const steps = Math.max(1, Math.min(s0.history.length, Math.floor(Number(p?.steps ?? 1)) || 1));
  const s = structuredClone(s0);
  // The pairs put back, the last taken first: the board plays them back one at a time (E-197).
  const pairs: [number, number][] = [];
  for (let k = 0; k < steps; k++) {
    const d = s.history.pop()!;
    s.on[d.a] = s.on[d.b] = true;
    pairs.push([d.a, d.b]);
    s.plan = s.plan ? [d.a, d.b, ...s.plan] : d.lost;
    s.undos++;
  }
  s.hint = null;
  s.noWay = null;
  s.v++;
  return { state: s, events: [{ name: "undo", data: { steps, pairs } }] };
}

export function onReset(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (s0.over) return { reject: "This deal is over" };
  if (stale(s0, p)) return { reject: STALE };
  if (!s0.history.length) return { reject: "The deal is at its start already" };
  const s = structuredClone(s0);
  s.on = s.tiles.map(() => true);
  s.plan = s.solution;
  s.history = [];
  s.hint = null;
  s.noWay = null;
  s.resets++;
  s.v++;
  return { state: s, events: [{ name: "reset" }] };
}

/** How many pairs to undo to get back to the last position that had a way through. */
function stepsBack(s: SoloState): number {
  let k = s.history.length - 1;
  while (k >= 0 && !s.history[k]!.lost) k--;
  return k >= 0 ? s.history.length - k : s.history.length;
}

export function onHint(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (s0.over) return { reject: "This deal is over" };
  if (stale(s0, p)) return { reject: STALE };
  const s = structuredClone(s0);
  s.hints++;
  s.v++;
  if (s.plan && s.plan.length >= 2) {
    s.hint = [s.plan[0]!, s.plan[1]!];
    s.noWay = null;
  } else {
    // No way known from here: back to the last position that had one.
    s.hint = null;
    s.noWay = stepsBack(s);
  }
  return { state: s, events: [{ name: "hint", data: { pair: s.hint, undo: s.noWay } }] };
}

/** How long the hint's halo stays (E-198, Klaus: "the halo should disappear after 10 seconds or when a move is made"). */
export const HINT_MS = 10_000;
/** The rules' timer that ends the hint's halo. */
export const HINT_TIMER = "hint";

/**
 * The hint's time is up (E-198): the halo goes. The step number stays, so a pair the player is picking is not refused
 * as stale; a hint already gone (a move took it) leaves the state as it is.
 */
export function onHintTimer(s0: SoloState): R {
  if (!s0.hint) return { state: s0, events: [] };
  const s = structuredClone(s0);
  s.hint = null;
  return { state: s, events: [] };
}

export function onGiveUp(s0: SoloState): R {
  if (s0.over) return { reject: "This deal is over" };
  const s = structuredClone(s0);
  s.over = "gaveUp";
  s.v++;
  return { state: s, events: [{ name: "gaveUp" }] };
}

export function onDeal(s0: SoloState, p: Record<string, unknown> | undefined): R {
  const n = Math.floor(Number(p?.n));
  if (!Number.isInteger(n) || n < 1 || n > 999999) return { reject: "A deal number is 1 to 999,999" };
  const layout = p?.layout === undefined ? s0.layout : String(p.layout);
  if (!LAYOUTS[layout]) return { reject: "No such layout" };
  if (s0.over === "won") return { reject: "This deal is solved: start a new game in the lobby" };
  const s = newDeal({ ...s0 }, layout, n);
  s.over = null;
  return { state: s, events: [{ name: "deal", data: { n, layout } }] };
}

/**
 * The status on the board on or off (E-185, Klaus: "toggle the status display on the north side on/off by tapping the
 * status box on the phone. Default should be 'off'"): `{ on }`, or no payload to turn it over. Any time, also after
 * the deal ends; not a move (a quiet intent), and the step number stays.
 */
export function onStatus(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (p?.on !== undefined && typeof p.on !== "boolean") return { reject: "The status is on or off" };
  const on = typeof p?.on === "boolean" ? p.on : !s0.status;
  const s = structuredClone(s0);
  if (on) s.status = true;
  else delete s.status;
  return { state: s, events: [] };
}

/**
 * Peek on or off (E-188, Klaus: "in solo game, on the phone, there is a 'peek' mode toggle, per default it is 'off'"):
 * `{ on }`, or no payload to turn it over. A quiet intent like the status (E-185); a new deal keeps it.
 */
export function onPeekMode(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (p?.on !== undefined && typeof p.on !== "boolean") return { reject: "Peek is on or off" };
  const on = typeof p?.on === "boolean" ? p.on : !s0.peekMode;
  const s = structuredClone(s0);
  if (on) s.peekMode = true;
  else delete s.peekMode;
  return { state: s, events: [] };
}

/** A tile that can be lifted to peek (E-188): there, nothing on it, and a tile directly beneath. */
export function peekable(g: Geometry, on: readonly boolean[], i: number) {
  return !!on[i] && !g.above[i]!.some((j) => on[j]) && g.below[i]!.some((j) => on[j]);
}

/**
 * A peek (E-188): the board lifted the top tile `i` of a stack aside, to see the tile beneath, and it glides back.
 * Counted when the drag begins; nothing on the board moves. A quiet intent from the board; the step number stays.
 * E-191 (Klaus: "When I peek twice the same tile, It counts as 1 and not as additional peek"): a tile peeked at before
 * in this deal may be lifted again, but counts no more.
 */
export function onPeek(s0: SoloState, p: Record<string, unknown> | undefined): R {
  if (!s0.peekMode) return { reject: "Peek is off: turn it on with your phone" };
  if (s0.over) return { reject: "This deal is over" };
  if (stale(s0, p)) return { reject: STALE };
  const i = Number(p?.i);
  const g = geometry(s0.layout);
  if (!Number.isInteger(i) || i < 0 || i >= g.n || !s0.on[i]) return { reject: "Pick a tile" };
  if (g.above[i]!.some((j) => s0.on[j])) return { reject: "Only the top tile of a stack can be lifted" };
  if (!g.below[i]!.some((j) => s0.on[j])) return { reject: "There is no tile under that one" };
  const s = structuredClone(s0);
  // A peek is a move as far as the hint goes (E-198): its halo goes, as after a pair taken or an undo.
  s.hint = null;
  if (s.peeked?.includes(i)) return { state: s, events: [] };
  s.peeks = (s.peeks ?? 0) + 1;
  s.peeked = [...(s.peeked ?? []), i];
  return { state: s, events: [] };
}

export function publicSolo(s: SoloState) {
  const g = geometry(s.layout);
  const free: number[] = [];
  for (let i = 0; i < g.n; i++) if (isFree(g, s.on, i)) free.push(i);
  const pairs = s.over ? [] : freePairs(s.layout, s.tiles, s.on);
  return {
    mode: "solo" as const,
    v: s.v,
    seat: s.seat,
    name: s.name,
    layout: s.layout,
    layoutName: LAYOUTS[s.layout]!.name,
    deal: s.deal,
    pos: LAYOUTS[s.layout]!.pos,
    tiles: s.tiles.map((t, i) => (s.on[i] ? t : null)),
    free,
    pairs: pairs.length,
    left: s.on.filter(Boolean).length,
    total: g.n,
    hint: s.hint,
    noWay: s.noWay,
    /** No way through from here (E-186): how many pairs to undo to get back on one; null while a way is known. */
    offWay: !s.over && s.on.some(Boolean) && !s.plan ? stepsBack(s) : null,
    moves: s.moves,
    hints: s.hints,
    undos: s.undos,
    canUndo: s.history.length > 0 && !s.over,
    stuck: !s.over && s.on.some(Boolean) && pairs.length === 0,
    firstAt: s.firstAt,
    lastAt: s.lastAt,
    over: s.over,
    /** The status shown on the board (E-185). */
    showStatus: !!s.status,
    /** Peek is on (E-188), how often the player peeked, and the tiles that can be lifted now (none when off). */
    peekMode: !!s.peekMode,
    peeks: s.peeks ?? 0,
    peekable: s.peekMode && !s.over ? s.on.flatMap((_, i) => (peekable(g, s.on, i) ? [i] : [])) : [],
    /** The background music (E-189), null until set in this game; with the style Random plays now (E-191). */
    music: musicView(s.music, s.deal),
  };
}
export type SoloView = ReturnType<typeof publicSolo>;
