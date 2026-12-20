// Mahjong's Hard AI player (E-181, docs/mahjong-plan.md section 8). Like Easy and Normal it reads only its seat's
// view: its own hand, the public table (discards, sets laid down, flowers, scores) and the legal actions the view
// lists. It draws no random numbers: the same view brings the same move.
//
// Every choice is an estimate of what the hand is worth from here: its chance to win times what a win brings.
// - *Speed:* the chance to win this hand from how many tiles the hand is from ready (shanten), how many unseen tiles
//   bring it closer and how many tiles are left in the wall (logistic fits to simulated games, `chance`). A discard that
//   takes the hand a step back must be worth much more.
// - *Value:* a ready hand is scored exactly, wait by wait, with the faan table (a wait that scores too little on a
//   discard counts only as self-drawn); a hand further away by the plans it can still follow: any shape, one suit
//   (Mixed or Pure one suit), all pungs and all chows, each with its own distance, and the pungs of dragons, the own and
//   the prevailing wind, the concealed hand and its flowers.
// - *Stakes:* what a win of so many faan brings is the rise in the chance of finishing first, from the scores and the
//   hands still to come, with a little for the points: a small win that takes the lead late in the game is worth more
//   than a big one that doesn't, and a player far behind looks for value.
// - *Defence:* each opponent's chance of being ready comes from its sets laid down and its discard row (measured in
//   simulations), and each tile's chance of being what it waits for from the unseen tiles that could make that wait,
//   higher in a suit it collects, lower for tiles it discarded itself or let pass. A discard's worth is reduced by the
//   chance of dealing in times its cost (only what paying for that win adds to a win the opponent would often make
//   anyway); far from ready against a likely ready hand, this folds by itself.
// - *Claims* compare the hand's worth after the claim and its best discard with the worth of waiting; a win is always
//   taken; a kong when the hand is worth as much after it.
import { shanten, waits as waitsOf } from "../engine/hand.ts";
import { bonusItems, score, type Meld } from "../engine/faan.ts";
import type { HkSeatView, Opt } from "../engine/hk.ts";
import { isDragon, isHonour, KINDS, kindOf, suitOf } from "../engine/tiles.ts";

type Intent = { name: string; payload?: Record<string, unknown> };

/** The numbers Hard plays by (tuned with `npm run sim:mahjong`, E-181). */
export const HARD = {
  /** Of a ready hand's wins, the share drawn by itself (the rest come from discards). */
  selfShare: 0.4,
  /** How the chance of one suit, all pungs and all chows compares with any shape's at the same distance. */
  flushPace: 0.4,
  pungPace: 0.4,
  chowPace: 0.9,
  /** A discard that takes the hand a step further from ready must be worth this many times more (each step). */
  stepBack: 4,
  /** A pair of a valuable honour becomes its pung this often. */
  honourPair: 0.45,
  /** The usual number of kinds a ready hand waits for. */
  waitKinds: 1.7,
  /** How far one hand moves a player's score against another's (points), for the chance of finishing first. */
  handSpread: 25,
  /** Hands in a game of each length (an estimate: the view doesn't say how often the deal has passed). */
  gameHands: { hand: 1, east: 5.5, two: 11, full: 22 } as Record<string, number>,
  /** Points count beside the chance of finishing first: this much for 100 points. */
  pointWeight: 0.3,
  /** How often a ready opponent's win comes anyway when it isn't my tile (dealing in costs only the difference). */
  winsAnyway: 0.5,
  /** A claim must make the hand worth this much more than waiting. */
  claimMargin: 1.02,
};

const countsOf = (ids: number[]) => {
  const c = new Array(KINDS).fill(0);
  for (const id of ids) {
    const k = kindOf(id);
    if (k < KINDS) c[k]++;
  }
  return c;
};

interface Table {
  v: HkSeatView;
  seat: number;
  /** Unseen tiles of each kind, and their sum. */
  left: number[];
  unseen: number;
  bonus: number[];
  bonusFaan: number;
  seatWind: number;
  prevailing: number;
  /** Faan a pung of each honour brings (dragons, own and prevailing wind). */
  honourFaan: number[];
  /** The chance that discarding a kind deals in, and what that is expected to cost. */
  dealIn: number[];
  danger: number[];
  /** What a win of `faan` brings: the rise in the chance of finishing first, and a little for the points. */
  gain: (faan: number, selfDrawn: boolean) => number;
  /** What paying for opponent o's win of `faan` from my discard costs, in the same measure. */
  loss: (o: number, faan: number) => number;
}

const erf = (x: number) => {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-a * a));
};
const phi = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));

/** Hands still to come after this one (an estimate from the game's length and the hand's number). */
function handsAfter(v: HkSeatView): number {
  if (v.length === "hand") return 0;
  return Math.max(0.5, (HARD.gameHands[v.length] ?? 5.5) - v.handNo);
}

/**
 * The stakes: what the game is played for is finishing first. The chance of that, from the scores and the hands still
 * to come (each opponent's lead against a spread that grows with the hands left), tells what a win of so many faan
 * brings now and what dealing in costs: late in the game a small win that takes the lead is worth more than a big one
 * that doesn't, and a leader risks less. Points count a little beside it.
 */
function stakes(v: HkSeatView): { gain: Table["gain"]; loss: Table["loss"] } {
  const limit = v.limit;
  const pts = (f: number) => 2 ** Math.min(limit, f);
  const seats = v.order;
  const score: Record<number, number> = {};
  for (const x of seats) score[x] = v.players[x]!.score;
  const sd = HARD.handSpread * Math.sqrt(2 * handsAfter(v)) + 4;
  const first = (sc: Record<number, number>) => {
    let p = 1;
    for (const x of seats) if (x !== v.seat) p *= phi((sc[v.seat]! - sc[x]!) / sd);
    return p;
  };
  const now = first(score);
  const memo = new Map<string, number>();
  const gain = (f: number, self: boolean) => {
    const key = `${f} ${self}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const p = pts(f);
    let g = 0;
    if (self) {
      const sc = { ...score };
      for (const x of seats) if (x !== v.seat) (sc[x]! -= 2 * p), (sc[v.seat]! += 2 * p);
      g = first(sc) - now;
    } else {
      // the discarder is one of the three, alike
      for (const d of seats) {
        if (d === v.seat) continue;
        const sc = { ...score };
        for (const x of seats) if (x !== v.seat) { const pay = x === d ? 2 * p : p; sc[x]! -= pay; sc[v.seat]! += pay; }
        g += (first(sc) - now) / 3;
      }
    }
    g += (HARD.pointWeight * (self ? 6 : 4) * p) / 100;
    memo.set(key, g);
    return g;
  };
  // Opponent o wins on a discard of d's: what it does to the chance of finishing first.
  const paid = (o: number, d: number, p: number) => {
    const sc = { ...score };
    for (const x of seats) if (x !== o) { const pay = x === d ? 2 * p : p; sc[x]! -= pay; sc[o]! += pay; }
    return now - first(sc);
  };
  // Dealing in, less what o's win would have cost anyway (a ready opponent often wins from another's tile).
  const loss = (o: number, f: number) => {
    const p = pts(f);
    const others = seats.filter((x) => x !== o && x !== v.seat);
    const anyway = others.reduce((a, d) => a + paid(o, d, p), 0) / others.length;
    return Math.max(0, paid(o, v.seat, p) - HARD.winsAnyway * anyway) + (HARD.pointWeight * (2 - HARD.winsAnyway) * p) / 100;
  };
  return { gain, loss };
}

export function table(v: HkSeatView): Table {
  const me = v.me!;
  const seen = countsOf(me.hand);
  for (const p of Object.values(v.players)) {
    for (const t of p.discards) seen[kindOf(t)]++;
    for (const m of p.melds) for (const t of m.tiles) seen[kindOf(t)]++;
  }
  const left = seen.map((n) => Math.max(0, 4 - n));
  const unseen = Math.max(1, left.reduce((a, b) => a + b, 0));
  const mine = v.players[v.seat]!;
  const honourFaan = new Array(KINDS).fill(0);
  for (let k = 27; k < 34; k++) honourFaan[k] = (isDragon(k) ? 1 : 0) + (k === 27 + me.wind ? 1 : 0) + (k === 27 + v.prevailing ? 1 : 0);
  const bonus = mine.bonus.map(kindOf);
  const t: Table = {
    v,
    seat: v.seat,
    left,
    unseen,
    bonus,
    bonusFaan: bonusItems(bonus, me.wind).reduce((a, b) => a + b.faan, 0),
    seatWind: me.wind,
    prevailing: v.prevailing,
    honourFaan,
    dealIn: new Array(KINDS).fill(0),
    danger: new Array(KINDS).fill(0),
    ...stakes(v),
  };
  reads(t);
  return t;
}

// ---------------------------------------------------------------- reading the opponents

/**
 * The chance that an opponent is ready, by its sets laid down (rows) and the length of its discard row (columns of
 * three): the share of ready hands in 150 simulated games of Normal players.
 */
const READY = [
  [0, 0.03, 0.11, 0.23, 0.34, 0.43, 0.46, 0.5, 0.5],
  [0.02, 0.09, 0.22, 0.37, 0.58, 0.76, 0.83, 0.9, 0.9],
  [0.07, 0.25, 0.45, 0.62, 0.76, 0.85, 0.88, 0.9, 0.9],
  [0.4, 0.63, 0.76, 0.89, 0.92, 0.95, 0.95, 0.95, 0.95],
  [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95],
];
export function readyChance(open: number, discards: number): number {
  const row = READY[Math.min(4, open)]!;
  const x = Math.min(24, discards) / 3;
  const i = Math.min(7, Math.floor(x));
  return row[i]! + (row[i + 1]! - row[i]!) * (x - i);
}

/** Weights of the waits an opponent's hand could have on kind k, from the unseen tiles that could make them. */
function waitWeight(left: number[], k: number): number {
  const n = left[k]!;
  // A single wait on k (one held), or a pair of it waiting with another pair (two held).
  let w = 0.35 * n + 0.6 * ((n * (n - 1)) / 2);
  if (k < 27) {
    const r = k % 9;
    const at = (d: number) => (r + d >= 0 && r + d < 9 ? left[k + d]! : 0);
    // Runs: two-sided (and edge) waits, and the middle wait.
    if (r <= 6) w += at(1) * at(2) * (r === 6 ? 0.5 : 1);
    if (r >= 2) w += at(-1) * at(-2) * (r === 2 ? 0.5 : 1);
    if (r >= 1 && r <= 7) w += 0.6 * at(-1) * at(1);
  }
  return w;
}

function reads(t: Table) {
  const v = t.v;
  const order = v.order;
  const mine = order.indexOf(t.seat);
  const base = new Array(KINDS).fill(0);
  let total = 0;
  for (let k = 0; k < KINDS; k++) total += base[k] = waitWeight(t.left, k);
  for (const o of order) {
    if (o === t.seat) continue;
    const p = v.players[o]!;
    const open = p.melds.filter((m) => !m.concealed).length;
    const ready = readyChance(open, p.discards.length);
    // What its hand is likely worth: valuable pungs laid down, a suit collected.
    let faan = 1.6;
    const suits = new Set<number>();
    for (const m of p.melds) {
      if (isHonour(m.kind)) faan += (isDragon(m.kind) ? 1 : 0) + (m.kind === 27 + p.wind ? 1 : 0) + (m.kind === 27 + v.prevailing ? 1 : 0);
      else suits.add(suitOf(m.kind));
    }
    // A suit collected: its sets are of one suit, and it discards (almost) none of that suit.
    let flush = -1;
    if (p.melds.length >= 1 && suits.size === 1) {
      const s = [...suits][0]!;
      const of = p.discards.filter((x) => suitOf(kindOf(x)) === s).length;
      if ((p.melds.length >= 2 && of <= 2) || (p.discards.length >= 6 && of === 0)) flush = s;
    }
    if (flush >= 0) faan += 3;
    const cost = t.loss(o, faan);
    // Tiles it discarded itself, and those let pass after its last discard, are less likely what it waits for.
    const own = new Set(p.discards.map(kindOf));
    const passed = new Set<number>();
    const pos = order.indexOf(o);
    for (let i = (pos + 1) % order.length; i !== mine; i = (i + 1) % order.length) {
      const d = v.players[order[i]!]!.discards;
      if (d.length) passed.add(kindOf(d.at(-1)!));
    }
    for (let k = 0; k < KINDS; k++) {
      let w = base[k]! / total;
      if (flush >= 0) w *= k < 27 ? (suitOf(k) === flush ? 3 : 0.1) : 1.5;
      if (own.has(k)) w *= 0.4;
      if (passed.has(k)) w *= 0.2;
      const hit = Math.min(0.9, HARD.waitKinds * w);
      t.dealIn[k]! += ready * hit;
      t.danger[k]! += ready * hit * cost;
    }
  }
}

// ---------------------------------------------------------------- the hand's worth

/**
 * The chance that a hand of shanten s with u useful tiles unseen wins this hand, with `wall` tiles left: logistic fits
 * per shanten (intercept, wall/16, ln(u + 1), a set laid down) to every discard in 200 simulated games of Normal
 * players (E-181). A ready hand counts the tiles it waits for.
 */
const FIT = [
  [-3.72, 0.36, 1.6, 0],
  [-5.75, 0.62, 0.88, 0],
  [-7.2, 0.92, 0.52, 0.24],
  [-6.75, 0.92, 0.2, 0.32],
  [-14.74, 1.16, 1.64, 0.68],
];
export function chance(s: number, u: number, wall: number, open: boolean): number {
  const f = FIT[Math.min(4, Math.max(0, s))]!;
  const z = f[0]! + (f[1]! * wall) / 16 + f[2]! * Math.log(u + 1) + (open ? f[3]! : 0) - Math.max(0, s - 4) * 0.6;
  return 1 / (1 + Math.exp(-z));
}

function readyWorth(t: Table, c: number[], melds: Meld[]): number {
  const exposed = melds.length;
  const kinds: number[] = [];
  for (let k = 0; k < KINDS; k++) for (let i = 0; i < c[k]!; i++) kinds.push(k);
  let tiles = 0;
  let value = 0;
  const v = t.v;
  for (const w of waitsOf(c, exposed)) {
    const n = t.left[w]!;
    if (!n) continue;
    const ctx = { concealed: [...kinds, w], melds, bonus: t.bonus, seatWind: t.seatWind, prevailing: t.prevailing, winKind: w, selfDrawn: false, lastTile: false };
    const d = score(ctx, v.limit);
    const s = score({ ...ctx, selfDrawn: true }, v.limit);
    const vd = d && d.base >= v.minFaan ? t.gain(d.faan, false) : 0;
    const vs = s && s.base >= v.minFaan ? t.gain(s.faan, true) : 0;
    // A wait that can't be won from a discard only comes by the own draws.
    const share = vd ? 1 - HARD.selfShare : 0;
    tiles += n * (HARD.selfShare + share);
    value += n * (HARD.selfShare * vs + share * vd);
  }
  if (!tiles) return 0;
  return chance(0, tiles, v.wall, false) * (value / tiles);
}

/** Unseen tiles that bring a hand of shanten `s` closer (only `allowed` kinds). */
function improving(t: Table, c: number[], exposed: number, s: number, allowed: (k: number) => boolean, sh: (c: number[]) => number): number {
  let n = 0;
  for (let k = 0; k < KINDS; k++) {
    if (!t.left[k] || !allowed(k)) continue;
    const near = c[k]! > 0 || (k < 27 && [-2, -1, 1, 2].some((d) => { const j = k + d; return j >= 0 && j < 27 && suitOf(j) === suitOf(k) && c[j]! > 0; }));
    if (!near) continue;
    c[k]!++;
    if (sh(c) < s) n += t.left[k]!;
    c[k]!--;
  }
  return n;
}

/** Shanten for all pungs: sets of three alike and a pair. */
function pungShanten(c: number[], melds: Meld[]): number {
  let sets = melds.length, pairs = 0;
  for (let k = 0; k < KINDS; k++) {
    if (c[k]! >= 3) sets++;
    else if (c[k] === 2) pairs++;
  }
  return 8 - 2 * sets - Math.min(pairs, 5 - sets);
}

/** Shanten for all chows: runs only, and a pair of anything. */
const chowMemo = new Map<string, number[][]>();
function chowBlocks(c: number[], from: number): number[][] {
  const key = c.slice(from, from + 9).join("");
  const hit = chowMemo.get(key);
  if (hit) return hit;
  const d = c.slice(from, from + 9);
  const leaves = new Set<number>();
  const walk = (i: number, m: number, t: number, p: number) => {
    while (i < 9 && d[i] === 0) i++;
    if (i === 9) return void leaves.add(m * 100 + t * 10 + p);
    if (i <= 6 && d[i + 1]! > 0 && d[i + 2]! > 0) d[i]!--, d[i + 1]!--, d[i + 2]!--, walk(i, m + 1, t, p), d[i]!++, d[i + 1]!++, d[i + 2]!++;
    if (d[i]! >= 2 && !p) (d[i]! -= 2), walk(i, m, t, 1), (d[i]! += 2);
    if (i <= 7 && d[i + 1]! > 0) d[i]!--, d[i + 1]!--, walk(i, m, t + 1, p), d[i]!++, d[i + 1]!++;
    if (i <= 6 && d[i + 2]! > 0) d[i]!--, d[i + 2]!--, walk(i, m, t + 1, p), d[i]!++, d[i + 2]!++;
    d[i]!--, walk(i, m, t, p), d[i]!++;
  };
  walk(0, 0, 0, 0);
  const found = [...leaves].map((x) => [Math.floor(x / 100), Math.floor(x / 10) % 10, x % 10]);
  const best = found.filter((x) => !found.some((y) => y !== x && y[0]! >= x[0]! && y[1]! >= x[1]! && y[2]! >= x[2]! && (y[0]! > x[0]! || y[1]! > x[1]! || y[2]! > x[2]!)));
  chowMemo.set(key, best);
  return best;
}
function chowShanten(c: number[], exposed: number): number {
  const need = 4 - exposed;
  const hp = c.slice(27).some((n) => n >= 2) ? 1 : 0;
  let best = 2 * need + 1;
  for (const a of chowBlocks(c, 0))
    for (const b of chowBlocks(c, 9))
      for (const e of chowBlocks(c, 18))
        for (const h of [0, hp]) {
          const p = a[2]! + b[2]! + e[2]! + h;
          if (p > 1) continue;
          const m = Math.min(need, a[0]! + b[0]! + e[0]!);
          const tt = Math.min(a[1]! + b[1]! + e[1]!, need - m);
          best = Math.min(best, 2 * need - 2 * m - tt - p);
        }
  return best;
}

/** Faan a plan is sure of, and what it may add (valuable honour pairs). */
function planFaan(t: Table, c: number[], melds: Meld[], extra: number, plan: "any" | "pungs" | "chows"): { sure: number; maybe: number } {
  const pungs = plan === "pungs";
  let sure = extra;
  let maybe = 0;
  if (!melds.some((m) => !m.concealed)) sure += 1;
  if (plan === "chows") return { sure, maybe };
  for (const m of melds) if (m.type !== "chow") sure += t.honourFaan[m.kind]! ?? 0;
  for (let k = 27; k < 34; k++) {
    const f = t.honourFaan[k]!;
    if (!f) continue;
    if (c[k]! >= 3) sure += f;
    else if (c[k] === 2 && t.left[k]) maybe += f * (pungs ? 0.75 : HARD.honourPair);
  }
  return { sure, maybe };
}

function planWorth(t: Table, f: { sure: number; maybe: number }): number {
  const v = t.v;
  const base = f.sure + f.maybe;
  const okD = f.sure >= v.minFaan ? 1 : base >= v.minFaan ? 0.5 : 0;
  const okS = f.sure + 1 >= v.minFaan ? 1 : base + 1 >= v.minFaan ? 0.5 : 0;
  return HARD.selfShare * okS * t.gain(base + 1 + t.bonusFaan, true) + (1 - HARD.selfShare) * okD * t.gain(base + t.bonusFaan, false);
}

/** What a hand of 13 − 3·sets tiles is worth now: its chance to win times what a win brings (the stakes). */
export function worth(t: Table, c: number[], melds: Meld[]): number {
  const exposed = melds.length;
  const s = shanten(c, exposed);
  if (s <= 0) return readyWorth(t, c, melds);
  // Any shape.
  const open = melds.some((m) => !m.concealed);
  const wall = t.v.wall;
  const u = improving(t, c, exposed, s, () => true, (d) => shanten(d, exposed));
  let best = chance(s, u, wall, open) * planWorth(t, planFaan(t, c, melds, 0, "any"));
  // One suit: the suit with most tiles, when the sets laid down allow it.
  const per = [0, 0, 0];
  for (let k = 0; k < 27; k++) per[suitOf(k)]! += c[k]!;
  for (const m of melds) if (m.kind < 27) per[suitOf(m.kind)]! += 3;
  const suit = per.indexOf(Math.max(...per));
  const honours = c.slice(27).some((n) => n > 0) || melds.some((m) => m.kind >= 27);
  if (per[suit]! >= 5 && melds.every((m) => m.kind >= 27 || suitOf(m.kind) === suit)) {
    const d = c.map((n, k) => (k < 27 && suitOf(k) !== suit ? 0 : n));
    const sf = shanten(d, exposed);
    const inSuit = (k: number) => k >= 27 || suitOf(k) === suit;
    const uf = improving(t, d, exposed, sf, inSuit, (e) => shanten(e, exposed));
    const f = planFaan(t, d, melds, honours ? 3 : 7, "any");
    best = Math.max(best, HARD.flushPace * chance(Math.max(1, sf), uf, wall, open) * planWorth(t, f));
  }
  // All pungs: no chow laid down.
  if (melds.every((m) => m.type !== "chow")) {
    const sp = pungShanten(c, melds);
    if (sp <= 4) {
      const up = improving(t, c, exposed, sp, (k) => c[k]! > 0, (e) => pungShanten(e, melds));
      const f = planFaan(t, c, melds, 3, "pungs");
      best = Math.max(best, HARD.pungPace * chance(Math.max(1, sp), up, wall, open) * planWorth(t, f));
    }
  }
  // All chows: no pung laid down; worth a faan, which an open hand may need.
  if (melds.every((m) => m.type === "chow")) {
    const sc = chowShanten(c, exposed);
    if (sc <= s + 1) {
      const uc = improving(t, c, exposed, sc, () => true, (e) => chowShanten(e, exposed));
      best = Math.max(best, HARD.chowPace * chance(Math.max(1, sc), uc, wall, open) * planWorth(t, planFaan(t, c, melds, 1, "chows")));
    }
  }
  return best;
}

// ---------------------------------------------------------------- choices

const myMelds = (v: HkSeatView): Meld[] => v.players[v.seat]!.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed }));

/**
 * The best discard of a hand of 14 − 3·sets tiles: its worth after the discard (a step back from ready only when worth
 * `stepBack` times more), less what dealing in may cost; a tile that may deal in also ends the hand's own chance.
 */
function bestDiscard(t: Table, c: number[], melds: Meld[]): { k: number; value: number } {
  const exposed = melds.length;
  const s = new Array(KINDS).fill(99);
  for (let k = 0; k < KINDS; k++) {
    if (!c[k]) continue;
    c[k]!--;
    s[k] = shanten(c, exposed);
    c[k]!++;
  }
  const fastest = Math.min(...s);
  let best = { k: -1, value: -Infinity };
  for (let k = 0; k < KINDS; k++) {
    if (!c[k]) continue;
    c[k]!--;
    const w = worth(t, c, melds) / HARD.stepBack ** (s[k]! - fastest);
    c[k]!++;
    const value = w * (1 - Math.min(1, t.dealIn[k]!)) - t.danger[k]!;
    if (value > best.value + 1e-12) best = { k, value };
  }
  return best;
}

function answerClaim(v: HkSeatView, t: Table): Intent {
  const cl = v.me!.claim!;
  const opts = cl.options as Opt[];
  const pass = { name: "pass", payload: { v: v.v } };
  if (opts.some((o) => o.type === "win")) return { name: "claim", payload: { type: "win", v: v.v } };
  const k = kindOf(cl.tile);
  const c = countsOf(v.me!.hand);
  const melds = myMelds(v);
  const now = worth(t, c, melds);
  let best: { intent: Intent; value: number } | null = null;
  const consider = (intent: Intent, value: number) => {
    if (!best || value > best.value) best = { intent, value };
  };
  for (const o of opts) {
    if (o.type === "pung") {
      const d = c.slice();
      d[k]! -= 2;
      consider({ name: "claim", payload: { type: "pung", v: v.v } }, bestDiscard(t, d, [...melds, { type: "pung", kind: k, concealed: false }]).value);
    }
    if (o.type === "kong") {
      const d = c.slice();
      d[k]! -= 3;
      consider({ name: "claim", payload: { type: "kong", v: v.v } }, worth(t, d, [...melds, { type: "kong", kind: k, concealed: false }]));
    }
    if (o.type === "chow")
      for (const run of o.runs) {
        const d = c.slice();
        for (const x of [run, run + 1, run + 2]) if (x !== k) d[x]!--;
        consider({ name: "claim", payload: { type: "chow", run, v: v.v } }, bestDiscard(t, d, [...melds, { type: "chow", kind: run, concealed: false }]).value);
      }
  }
  const b = best as { intent: Intent; value: number } | null;
  return b && b.value > now * HARD.claimMargin + 1e-9 ? b.intent : pass;
}

export function hard(v: HkSeatView): Intent | null {
  const me = v.me;
  if (!me || v.phase === "over" || v.phase === "handOver") return null;
  if (me.claim) return me.claim.answer === null ? answerClaim(v, table(v)) : null;
  if (v.phase !== "turn" || v.turn !== v.seat) return null;
  if (me.canDraw) return { name: "draw", payload: { v: v.v } };
  if (me.win) return { name: "win", payload: { v: v.v } };
  const t = table(v);
  const c = countsOf(me.hand);
  const melds = myMelds(v);
  const pick = me.canDiscard ? bestDiscard(t, c, melds) : null;
  if (me.kongs.length) {
    // A kong when the hand is worth as much after it (four of a kind become one set, and a tile comes to replace).
    for (const o of me.kongs) {
      const d = c.slice();
      const m = melds.slice();
      if (o.how === "concealed") {
        d[o.kind]! -= 4;
        m.push({ type: "kong", kind: o.kind, concealed: true });
      } else {
        d[o.kind]! -= 1;
        const i = m.findIndex((x) => x.type === "pung" && x.kind === o.kind);
        m[i] = { ...m[i]!, type: "kong" };
      }
      const exposed = melds.length;
      if (shanten(d, m.length) <= shanten(c, exposed) && (!pick || worth(t, d, m) >= pick.value * 0.9)) return { name: "kong", payload: { kind: o.kind, v: v.v } };
    }
  }
  if (pick && pick.k >= 0) return { name: "discard", payload: { tile: me.hand.filter((x) => kindOf(x) === pick.k).at(-1)!, v: v.v } };
  return null;
}
