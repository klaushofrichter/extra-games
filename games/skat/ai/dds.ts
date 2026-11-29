// A double-dummy solver for Skat (E-057): every hand open, the declarer (max) against both defenders as one team
// (min), the exact result of the card play from any position. Suit and Grand: the declarer's card points (or tricks,
// for Schwarz); Null: whether the declarer takes no further trick. The strong AI player (pimc.ts) solves many sampled
// deals with it.
//
// Ported to TypeScript from skatdds (https://github.com/hsperr/skat-dds, src/skatdds.cpp), with its design: fail-soft
// alpha-beta with principal variation search, cards renumbered per game so each effective suit is a contiguous bit
// range ordered by power, equal cards searched once, a transposition table at trick starts with a normalized key,
// sure-points and top-trump-run bounds, quasi-symmetry bounds between rank neighbours, move ordering heuristics with
// a history heuristic, lean alpha-beta for the last three tricks, and a root cache so several thresholds on one
// position reuse each other. Changes here: 64-bit keys as two 32-bit lanes, an optional node limit (a solve that
// reaches it throws `NodeLimit`), no threads, no ablation flags.
//
// skatdds is under the MIT License:
//
//   MIT License
//
//   Copyright (c) 2026 Henning Sperr
//
//   Permission is hereby granted, free of charge, to any person obtaining a copy
//   of this software and associated documentation files (the "Software"), to deal
//   in the Software without restriction, including without limitation the rights
//   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
//   copies of the Software, and to permit persons to whom the Software is
//   furnished to do so, subject to the following conditions:
//
//   The above copyright notice and this permission notice shall be included in all
//   copies or substantial portions of the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
//   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
//   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
//   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
//   SOFTWARE.
//
// Card encoding (as skatdds): card = suit * 8 + rank, suits 0 diamonds, 1 hearts, 2 spades, 3 clubs; ranks 0 '7',
// 1 '8', 2 '9', 3 '10', 4 'J', 5 'Q', 6 'K', 7 'A'. Players 0, 1, 2 in playing order (forehand, middlehand,
// rearhand). Games: 0..3 a Suit game with that trump suit, 4 Grand, 5 Null.
import type { Card, GameType } from "../skat.ts";

export const GRAND = 4;
export const NULLG = 5;
const TRUMP = 4;
export const OBJ_POINTS = 0;
export const OBJ_TRICKS = 1;

const SUIT_INDEX: Record<string, number> = { d: 0, h: 1, s: 2, c: 3 };
const RANK_INDEX: Record<string, number> = { "7": 0, "8": 1, "9": 2, T: 3, J: 4, Q: 5, K: 6, A: 7 };
const SUIT_LETTER = "dhsc";
const RANK_LETTER = "789TJQKA";
/** The solver's number of a card ("cJ" → 28). */
export const cardIndex = (c: Card) => SUIT_INDEX[c[0]] * 8 + RANK_INDEX[c[1]];
export const cardOf = (i: number): Card => SUIT_LETTER[i >> 3] + RANK_LETTER[i & 7];
export const maskOf = (cards: Card[]) => cards.reduce((m, c) => m | (1 << cardIndex(c)), 0);
export const cardsOf = (m: number): Card[] => {
  const out: Card[] = [];
  for (let x = m; x; x &= x - 1) out.push(cardOf(lsb(x)));
  return out;
};
/** The solver's number of a game. */
export const gameIndex = (g: GameType) => (g === "grand" ? GRAND : g === "null" ? NULLG : SUIT_INDEX[g]);

export function popc(x: number): number {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24);
}
export const lsb = (x: number) => 31 - Math.clz32(x & -x);
const msb = (x: number) => 31 - Math.clz32(x);
/** Bits strictly above c. */
const above = (c: number) => ~((2 << c) - 1);

const POINTS = [0, 0, 0, 10, 2, 3, 4, 11];

interface GameTables {
  toOrd: Uint8Array;
  toOrig: Uint8Array;
  esuit: Uint8Array;
  smask: Int32Array;
  pts: Int8Array;
}

function buildTables(g: number): GameTables {
  const t: GameTables = { toOrd: new Uint8Array(32), toOrig: new Uint8Array(32), esuit: new Uint8Array(32), smask: new Int32Array(5), pts: new Int8Array(32) };
  const plain = [0, 1, 2, 5, 6, 3, 7]; // 7 8 9 Q K T A
  const nul = [0, 1, 2, 3, 4, 5, 6, 7]; // 7 8 9 T J Q K A
  let idx = 0;
  const add = (card: number, es: number) => {
    t.toOrd[card] = idx;
    t.toOrig[idx] = card;
    t.esuit[idx] = es;
    t.smask[es] |= 1 << idx;
    t.pts[idx] = POINTS[card % 8];
    idx++;
  };
  if (g === NULLG) {
    for (let s = 0; s < 4; s++) for (const r of nul) add(s * 8 + r, s);
  } else {
    for (let s = 0; s < 4; s++) if (s !== g) for (const r of plain) add(s * 8 + r, s);
    if (g < 4) for (const r of plain) add(g * 8 + r, TRUMP);
    for (let s = 0; s < 4; s++) add(s * 8 + 4, TRUMP); // jacks D H S C
  }
  return t;
}
const TABLES = Array.from({ length: 6 }, (_, g) => buildTables(g));

// ---------- hashing (two 32-bit lanes for skatdds' 64-bit keys) ----------

function fmix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}
let seedState = 12345;
const nextRand = () => {
  seedState = (seedState + 0x9e3779b9) | 0;
  return fmix(seedState);
};
const ZLEAD_LO = Int32Array.from({ length: 3 }, nextRand), ZLEAD_HI = Int32Array.from({ length: 3 }, nextRand);
const ZGAME_LO = Int32Array.from({ length: 6 * 3 * 2 }, nextRand), ZGAME_HI = Int32Array.from({ length: 6 * 3 * 2 }, nextRand);

/** compress(x, m) for 6 bits: the bits of x at the set positions of m, packed. */
const CTAB = new Uint8Array(64 * 64);
for (let m = 0; m < 64; m++)
  for (let x = 0; x < 64; x++) {
    let out = 0, k = 0;
    for (let b = 0; b < 6; b++) if ((m >> b) & 1) out |= ((x >> b) & 1) << k++;
    CTAB[m * 64 + x] = out;
  }
const compress11 = (x: number, m: number) => CTAB[(m & 63) * 64 + (x & 63)] | (CTAB[((m >> 6) & 63) * 64 + ((x >> 6) & 63)] << popc(m & 63));

/** Per game, objective and effective suit: a hash of the point sequence of the live cards (by live mask in the suit). */
const SEQ_LO: Int32Array[][][] = [], SEQ_HI: Int32Array[][][] = [];
for (let g = 0; g < 6; g++) {
  SEQ_LO.push([]), SEQ_HI.push([]);
  for (let o = 0; o < 2; o++) {
    SEQ_LO[g].push([]), SEQ_HI[g].push([]);
    for (let e = 0; e < 5; e++) {
      const sm = TABLES[g].smask[e];
      const len = popc(sm), lo = sm ? lsb(sm) : 0;
      const a = new Int32Array(1 << len), b = new Int32Array(1 << len);
      for (let m = 0; m < 1 << len; m++) {
        let h1 = 0x1234567 + e, h2 = 0x7654321 + e * 31;
        let pos = 0;
        for (let bit = 0; bit < len; bit++)
          if ((m >> bit) & 1) {
            const pts = o === 0 && g !== NULLG ? TABLES[g].pts[lo + bit] : 0;
            const v = ((pts + 1) << 8) | pos++;
            h1 = fmix(h1 ^ v);
            h2 = fmix((h2 + Math.imul(v, 0x27d4eb2d)) | 0);
          }
        a[m] = h1, (b[m] = h2);
      }
      SEQ_LO[g][o].push(a), SEQ_HI[g][o].push(b);
    }
  }
}

/** Card values per game and objective (points, or 0 for the tricks objective and Null), and their sums per byte. */
const CVAL: Int8Array[] = [], BPTS: Uint8Array[] = [];
for (let g = 0; g < 6; g++)
  for (let o = 0; o < 2; o++) {
    const cv = new Int8Array(32);
    for (let i = 0; i < 32; i++) cv[i] = o === OBJ_POINTS && g !== NULLG ? TABLES[g].pts[i] : 0;
    const bp = new Uint8Array(4 * 256);
    for (let k = 0; k < 4; k++)
      for (let b = 0; b < 256; b++) {
        let s = 0;
        for (let j = 0; j < 8; j++) if ((b >> j) & 1) s += cv[8 * k + j];
        bp[k * 256 + b] = s;
      }
    CVAL.push(cv), BPTS.push(bp);
  }

/** Thrown when a solve reaches the node limit. */
export class NodeLimit extends Error {
  constructor() {
    super("node limit reached");
  }
}

export interface Position {
  /** Card masks (solver encoding) of players 0, 1, 2: the cards still in hand. */
  hands: [number, number, number];
  /** Cards already played to the current trick, in order (solver encoding). */
  trick?: number[];
  /** Who led the current trick (or leads next). */
  leader: number;
  declarer: number;
  game: number;
  /** What the declarer has already: card points (skat and tricks), or tricks for the tricks objective. */
  base?: number;
  objective?: number;
}

const MAXPLY = 32;

/**
 * One solver with its transposition table. Results never depend on what the table holds, so the table may be kept
 * between solves; with a node limit, clear it (`reset`) before a series that must repeat exactly.
 */
export class Solver {
  private gt: GameTables = TABLES[0];
  private cval: Int8Array = CVAL[0];
  private bp: Uint8Array = BPTS[0];
  private game = 0;
  private decl = 0;
  private obj = OBJ_POINTS;
  private isNull = false;
  private zgLo = 0;
  private zgHi = 0;
  private hand = new Int32Array(3);
  private leader = 0;
  private toAct = 0;
  private tbl = new Int32Array(3);
  private ntbl = 0;
  private tblmask = 0;
  private rem = 0;
  private shLo = new Int32Array(5);
  private shHi = new Int32Array(5);
  private slo = new Int32Array(5);
  private smaskn = new Int32Array(5);
  private seqLo: Int32Array[] = [];
  private seqHi: Int32Array[] = [];
  private dirty = 31;
  // transposition table: 4-way buckets
  private ttMask: number;
  private tKeyLo: Int32Array;
  private tKeyHi: Int32Array;
  private tLb: Int8Array;
  private tUb: Int8Array;
  private tBest: Int8Array;
  private tDepth: Uint8Array;
  private tGen: Uint32Array;
  private gen = 1;
  nodes = 0;
  /** Stop a solve (throw NodeLimit) after this many nodes in total; Infinity for none. */
  nodeLimit = Infinity;
  private hist = new Uint32Array(3 * 2 * 32);
  private ttMinCards = 2;
  private ply = 0;
  private mvCard = new Int32Array(MAXPLY * 12);
  private mvScore = new Int32Array(MAXPLY * 12);
  private qlb = new Int8Array(MAXPLY * 32);
  private qub = new Int8Array(MAXPLY * 32);
  private vtmp = new Int32Array(12);
  private r3 = new Int32Array(3);

  constructor(log2Buckets = 15) {
    const n = 1 << (log2Buckets + 2);
    this.ttMask = (1 << log2Buckets) - 1;
    this.tKeyLo = new Int32Array(n);
    this.tKeyHi = new Int32Array(n);
    this.tLb = new Int8Array(n);
    this.tUb = new Int8Array(n);
    this.tBest = new Int8Array(n);
    this.tDepth = new Uint8Array(n);
    this.tGen = new Uint32Array(n);
  }

  /** Empty the transposition table. */
  reset() {
    this.tKeyLo.fill(0);
    this.tKeyHi.fill(0);
    this.gen = 1;
  }

  private setup(pos: Position) {
    const g = pos.game;
    this.game = g;
    this.isNull = g === NULLG;
    this.decl = pos.declarer;
    this.obj = this.isNull ? OBJ_TRICKS : (pos.objective ?? OBJ_POINTS);
    this.gt = TABLES[g];
    this.cval = CVAL[g * 2 + this.obj];
    this.bp = BPTS[g * 2 + this.obj];
    this.dirty = 31;
    for (let e = 0; e < 5; e++) {
      const sm = this.gt.smask[e];
      this.slo[e] = sm ? lsb(sm) : 0;
      this.smaskn[e] = (1 << popc(sm)) - 1;
    }
    this.seqLo = SEQ_LO[g][this.obj];
    this.seqHi = SEQ_HI[g][this.obj];
    const zi = (g * 3 + this.decl) * 2 + this.obj;
    this.zgLo = ZGAME_LO[zi];
    this.zgHi = ZGAME_HI[zi];
    this.rem = 0;
    for (let p = 0; p < 3; p++) {
      let h = 0;
      for (let m = pos.hands[p]; m; m &= m - 1) {
        const o = this.gt.toOrd[lsb(m)];
        h |= 1 << o;
        this.rem += this.cval[o];
      }
      this.hand[p] = h;
    }
    this.leader = pos.leader;
    this.ntbl = 0;
    this.tblmask = 0;
    for (const c of pos.trick ?? []) {
      const o = this.gt.toOrd[c];
      this.tbl[this.ntbl++] = o;
      this.tblmask |= 1 << o;
    }
    this.toAct = (this.leader + this.ntbl) % 3;
    this.gen++;
    this.hist.fill(0);
    this.ply = 0;
  }

  private trickVal() {
    if (this.obj === OBJ_TRICKS) return 1;
    return this.cval[this.tbl[0]] + this.cval[this.tbl[1]] + this.cval[this.tbl[2]];
  }
  private upperRem() {
    if (this.isNull) return 1;
    if (this.obj === OBJ_TRICKS) return popc(this.hand[0]);
    return this.rem;
  }
  private beats(a: number, w: number) {
    const ea = this.gt.esuit[a], ew = this.gt.esuit[w];
    if (ea === ew) return a > w;
    return ea === TRUMP;
  }
  private winnerIdx() {
    let w = 0;
    for (let i = 1; i < this.ntbl; i++) if (this.beats(this.tbl[i], this.tbl[w])) w = i;
    return w;
  }
  private legal(p: number) {
    if (this.ntbl === 0) return this.hand[p];
    const f = this.hand[p] & this.gt.smask[this.gt.esuit[this.tbl[0]]];
    return f ? f : this.hand[p];
  }
  /** Can player q (following lead suit L) beat card w? */
  private canBeat(q: number, w: number, L: number) {
    const f = this.hand[q] & this.gt.smask[L];
    const ew = this.gt.esuit[w];
    if (f) {
      if (ew !== L) return false;
      return (f & ~((2 << w) - 1)) !== 0;
    }
    const tr = this.hand[q] & this.gt.smask[TRUMP];
    if (ew === TRUMP) return (tr & ~((2 << w) - 1)) !== 0;
    return tr !== 0;
  }

  /** Legal moves of p into the move list at `base`, equal cards merged (the lowest of a run stands for it). */
  private genMoves(p: number, base: number, L: number) {
    let n = 0;
    const live = this.hand[0] | this.hand[1] | this.hand[2] | this.tblmask;
    for (let m = L; m; m &= m - 1) {
      const c = lsb(m);
      const lower = live & this.gt.smask[this.gt.esuit[c]] & ((1 << c) - 1);
      if (lower) {
        const d = msb(lower);
        if ((this.hand[p] >> d) & 1 && this.cval[d] === this.cval[c]) continue;
      }
      this.mvCard[base + n] = c;
      this.mvScore[base + n] = 0;
      n++;
    }
    return n;
  }

  private side(p: number) {
    return p === this.decl ? 0 : 1;
  }

  // trick context for the ordering heuristics of one node
  private tcL = 0;
  private tcW = 0;
  private tcNx = 0;
  private tcMine = false;
  private tcNxPartner = false;
  private tcNxBeatsW = false;

  private orderMoves(p: number, base: number, n: number, ttbest: number) {
    if (n <= 1) return;
    const live = this.hand[0] | this.hand[1] | this.hand[2] | this.tblmask;
    if (!this.isNull && this.ntbl > 0) {
      this.tcL = this.gt.esuit[this.tbl[0]];
      const wi = this.winnerIdx();
      this.tcW = this.tbl[wi];
      this.tcMine = this.side((this.leader + wi) % 3) === this.side(p);
      this.tcNx = (p + 1) % 3;
      this.tcNxPartner = this.side(this.tcNx) === this.side(p);
      this.tcNxBeatsW = this.ntbl === 1 && this.canBeat(this.tcNx, this.tcW, this.tcL);
    }
    const sp = this.side(p);
    for (let i = 0; i < n; i++) {
      const c = this.mvCard[base + i];
      let s = this.isNull ? -(c & 7) : this.heurPts(p, c, live);
      if (this.ntbl === 0) {
        const h = this.hist[sp * 32 + c];
        s = Math.min(h, 100000) * 256 + s * 4096 + Math.min(h, 4095) + (128 << 12);
      } else s = s * 4096 + Math.min(this.hist[(this.ntbl * 2 + sp) * 32 + c], 4095);
      if (c === ttbest) s = 1 << 30;
      this.mvScore[base + i] = s;
    }
    for (let i = 1; i < n; i++) {
      const xc = this.mvCard[base + i], xs = this.mvScore[base + i];
      let j = i - 1;
      while (j >= 0 && this.mvScore[base + j] < xs) {
        this.mvCard[base + j + 1] = this.mvCard[base + j];
        this.mvScore[base + j + 1] = this.mvScore[base + j];
        j--;
      }
      this.mvCard[base + j + 1] = xc;
      this.mvScore[base + j + 1] = xs;
    }
  }

  private heurPts(p: number, c: number, live: number): number {
    const sp = this.side(p);
    const gt = this.gt;
    const e = gt.esuit[c];
    const v = this.cval[c];
    if (this.ntbl === 0) {
      const top = (live & gt.smask[e] & above(c) & ~this.hand[p]) === 0;
      if (top) {
        let ruff = false;
        if (e !== TRUMP) for (let q = 0; q < 3; q++) if (this.side(q) !== sp && !(this.hand[q] & gt.smask[e]) && this.hand[q] & gt.smask[TRUMP]) ruff = true;
        if (!ruff) return 60 + v;
        return 10 - v;
      }
      if (sp === 0 && e === TRUMP) return 20 - v;
      if (sp === 1) {
        const partner = 3 - p - this.decl;
        const sLive = live & gt.smask[e];
        const ruff = e !== TRUMP && !(this.hand[this.decl] & gt.smask[e]) && (this.hand[this.decl] & gt.smask[TRUMP]) !== 0;
        if ((this.hand[partner] >> msb(sLive)) & 1 && !ruff) return 40 - v;
      }
      return 20 - 2 * v - (c & 7);
    }
    const b = this.beats(c, this.tcW);
    if (this.ntbl === 2) {
      if (b) return this.tcMine ? 40 + v - 8 : 60 + v;
      if (this.tcMine) return 50 + v;
      return -2 * v - (c & 7);
    }
    if (b) {
      if (this.tcNxPartner || !this.canBeat(this.tcNx, c, this.tcL)) return 55 + v;
      return 5 - v;
    }
    if (this.tcNxPartner) return this.tcNxBeatsW ? 35 + v : -2 * v - (c & 7);
    if (this.tcMine && !this.tcNxBeatsW) return 45 + v;
    return -2 * v - (c & 7);
  }

  private ptsOf(m: number) {
    const bp = this.bp;
    return bp[m & 255] + bp[256 + ((m >>> 8) & 255)] + bp[512 + ((m >>> 16) & 255)] + bp[768 + (m >>> 24)];
  }

  /** Cheap upper limit of surePoints(L): the leader's cards plus the opponents' trumps. */
  private sureCap(L: number) {
    const opp = L === this.decl ? (this.hand[0] | this.hand[1] | this.hand[2]) & ~this.hand[L] : this.hand[this.decl];
    return this.ptsOf(this.hand[L] | (opp & this.gt.smask[TRUMP]));
  }

  private runSide = -1;
  /** Points of the top trump run: the highest live trumps that all belong to one side (sets runSide: 0 decl, 1 def). */
  private trumpRun() {
    const T = (this.hand[0] | this.hand[1] | this.hand[2]) & this.gt.smask[TRUMP];
    this.runSide = -1;
    if (!T) return 0;
    const d = this.hand[this.decl] & T, other = T & ~d;
    if ((d >> msb(T)) & 1) {
      this.runSide = 0;
      return this.ptsOf(other ? d & ~((2 << msb(other)) - 1) : d);
    }
    this.runSide = 1;
    return this.ptsOf(d ? other & ~((2 << msb(d)) - 1) : other);
  }

  /** Points the leader's side surely wins from now on (trick start, leader L). */
  private surePoints(L: number) {
    const T = this.gt.smask[TRUMP];
    const mine = this.hand[L];
    const live = this.hand[0] | this.hand[1] | this.hand[2];
    const topSeq = (suit: number) => {
      const others = live & suit & ~mine;
      const m = mine & suit;
      if (!others) return m;
      return m & ~((2 << msb(others)) - 1);
    };
    const st = topSeq(T);
    const k1 = popc(st);
    let pts = this.ptsOf(st);
    let stripped = true;
    const v = this.vtmp;
    for (let q = 0; q < 3; q++) {
      if (q === L || this.side(q) === this.side(L)) continue;
      const tq = this.hand[q] & T;
      const n = popc(tq);
      if (n > k1) stripped = false;
      const need = Math.min(k1, n);
      if (need) {
        let cnt = 0;
        for (let m = tq; m; m &= m - 1) {
          const x = this.cval[lsb(m)];
          let j = cnt++;
          while (j > 0 && v[j - 1] > x) (v[j] = v[j - 1]), j--;
          v[j] = x;
        }
        for (let i = 0; i < need; i++) pts += v[i];
      }
    }
    if (stripped) for (let e = 0; e < 4; e++) pts += this.ptsOf(topSeq(this.gt.smask[e]));
    return pts;
  }

  // ---------- transposition table ----------

  private keyLo = 0;
  private keyHi = 0;
  /** The normalized key: per effective suit, the (owner, value) sequence of the live cards in power order. */
  private normKey() {
    const h1 = this.hand[1], h2 = this.hand[2], live = this.hand[0] | h1 | h2;
    for (let d = this.dirty; d; d &= d - 1) {
      const e = lsb(d);
      const lo = this.slo[e];
      const lm = this.smaskn[e];
      const m = (live >>> lo) & lm;
      const c1 = compress11((h1 >>> lo) & lm, m), c2 = compress11((h2 >>> lo) & lm, m);
      const x = c1 | (c2 << 11) | (e << 22);
      this.shLo[e] = fmix(this.seqLo[e][m] ^ Math.imul(x, 0x9e3779b1));
      this.shHi[e] = fmix(this.seqHi[e][m] ^ Math.imul(x ^ 0x5bd1e995, 0x27d4eb2f));
    }
    this.dirty = 0;
    const s = this.shLo, t = this.shHi;
    this.keyLo = s[0] ^ s[1] ^ s[2] ^ s[3] ^ s[4] ^ ZLEAD_LO[this.leader] ^ this.zgLo;
    this.keyHi = t[0] ^ t[1] ^ t[2] ^ t[3] ^ t[4] ^ ZLEAD_HI[this.leader] ^ this.zgHi;
    if (this.keyLo === 0 && this.keyHi === 0) this.keyLo = 1;
  }

  private probe(lo: number, hi: number) {
    const b = (lo & this.ttMask) << 2;
    for (let i = b; i < b + 4; i++) if (this.tKeyLo[i] === lo && this.tKeyHi[i] === hi) return i;
    return -1;
  }
  private store(lo: number, hi: number, lb: number, ub: number, best: number, depth: number) {
    const b = (lo & this.ttMask) << 2;
    let victim = b, vscore = 1 << 30;
    for (let i = b; i < b + 4; i++) {
      if (this.tKeyLo[i] === lo && this.tKeyHi[i] === hi) {
        if (lb > this.tLb[i]) this.tLb[i] = lb;
        if (ub < this.tUb[i]) this.tUb[i] = ub;
        if (best >= 0) this.tBest[i] = best;
        this.tGen[i] = this.gen;
        return;
      }
      const s = this.tKeyLo[i] === 0 && this.tKeyHi[i] === 0 ? -1 : (this.tGen[i] === this.gen ? 64 : 0) + this.tDepth[i];
      if (s < vscore) (vscore = s), (victim = i);
    }
    this.tKeyLo[victim] = lo;
    this.tKeyHi[victim] = hi;
    this.tLb[victim] = lb;
    this.tUb[victim] = ub;
    this.tBest[victim] = best;
    this.tDepth[victim] = depth;
    this.tGen[victim] = this.gen;
  }

  // ---------- search ----------

  private lastTrick() {
    const l = this.leader;
    this.tbl[0] = lsb(this.hand[l]);
    this.tbl[1] = lsb(this.hand[(l + 1) % 3]);
    this.tbl[2] = lsb(this.hand[(l + 2) % 3]);
    this.ntbl = 3;
    const wi = this.winnerIdx();
    this.ntbl = 0;
    const wp = (l + wi) % 3;
    if (this.isNull) return wp === this.decl ? 0 : 1;
    if (wp !== this.decl) return 0;
    if (this.obj === OBJ_TRICKS) return 1;
    return this.cval[this.tbl[0]] + this.cval[this.tbl[1]] + this.cval[this.tbl[2]];
  }

  /** Fail-soft alpha-beta over the last three tricks (three cards per hand, trick start). */
  private lastThreeAb(alpha: number, beta: number) {
    const l = this.leader, hand = this.hand, gt = this.gt, decl = this.decl, cval = this.cval;
    const p0 = l, p1 = (l + 1) % 3, p2 = (l + 2) % 3;
    const h0 = hand[p0], h1 = hand[p1], h2 = hand[p2];
    const max0 = p0 === decl, max1 = p1 === decl, max2 = p2 === decl;
    let best0 = max0 ? -1000 : 1000, a0 = alpha, b0 = beta;
    for (let m0 = h0; m0; m0 &= m0 - 1) {
      const c0 = lsb(m0);
      const L = gt.smask[gt.esuit[c0]];
      const f1 = h1 & L ? h1 & L : h1;
      let best1 = max1 ? -1000 : 1000, a1 = a0, b1 = b0;
      for (let m1 = f1; m1; m1 &= m1 - 1) {
        const c1 = lsb(m1);
        const f2 = h2 & L ? h2 & L : h2;
        let best2 = max2 ? -1000 : 1000, a2 = a1, b2 = b1;
        const w01 = this.beats(c1, c0) ? 1 : 0;
        const cw = w01 ? c1 : c0;
        for (let m2 = f2; m2; m2 &= m2 - 1) {
          const c2 = lsb(m2);
          const w = this.beats(c2, cw) ? 2 : w01;
          const wp = w === 0 ? p0 : w === 1 ? p1 : p2;
          let v: number;
          if (this.isNull && wp === decl) v = 0;
          else {
            const add = wp !== decl ? 0 : this.obj === OBJ_TRICKS ? 1 : cval[c0] + cval[c1] + cval[c2];
            hand[p0] = h0 ^ (1 << c0);
            hand[p1] = h1 ^ (1 << c1);
            hand[p2] = h2 ^ (1 << c2);
            this.leader = wp;
            v = add + this.lastTwoAb(a2 - add, b2 - add);
          }
          if (max2) {
            if (v > best2) (best2 = v), (a2 = Math.max(a2, v));
          } else if (v < best2) (best2 = v), (b2 = Math.min(b2, v));
          if (a2 >= b2) break;
        }
        if (max1) {
          if (best2 > best1) (best1 = best2), (a1 = Math.max(a1, best2));
        } else if (best2 < best1) (best1 = best2), (b1 = Math.min(b1, best2));
        if (a1 >= b1) break;
      }
      if (max0) {
        if (best1 > best0) (best0 = best1), (a0 = Math.max(a0, best1));
      } else if (best1 < best0) (best0 = best1), (b0 = Math.min(b0, best1));
      if (a0 >= b0) break;
    }
    hand[p0] = h0, (hand[p1] = h1), (hand[p2] = h2);
    this.leader = l;
    return best0;
  }

  /** The last two tricks with fail-soft alpha-beta cutoffs (the last trick is forced). */
  private lastTwoAb(alpha: number, beta: number) {
    const l = this.leader, hand = this.hand, gt = this.gt, decl = this.decl, cval = this.cval;
    const pl0 = l, pl1 = (l + 1) % 3, pl2 = (l + 2) % 3;
    const h0 = hand[pl0], h1 = hand[pl1], h2 = hand[pl2];
    const max0 = pl0 === decl, max1 = pl1 === decl, max2 = pl2 === decl;
    let best0 = max0 ? -1000 : 1000, a0 = alpha, b0 = beta;
    for (let m0 = h0; m0; m0 &= m0 - 1) {
      const c0 = lsb(m0);
      const L = gt.smask[gt.esuit[c0]];
      const f1 = h1 & L ? h1 & L : h1;
      const r0 = lsb(h0 ^ (1 << c0));
      let best1 = max1 ? -1000 : 1000, a1 = a0, b1 = b0;
      for (let m1 = f1; m1; m1 &= m1 - 1) {
        const c1 = lsb(m1);
        const f2 = h2 & L ? h2 & L : h2;
        const r1 = lsb(h1 ^ (1 << c1));
        const w01 = this.beats(c1, c0) ? 1 : 0;
        const cw = w01 ? c1 : c0;
        let best2 = max2 ? -1000 : 1000, a2 = a1, b2 = b1;
        for (let m2 = f2; m2; m2 &= m2 - 1) {
          const c2 = lsb(m2);
          const w = this.beats(c2, cw) ? 2 : w01;
          const r2 = lsb(h2 ^ (1 << c2));
          // the last trick: led by the winner of this one
          const r = this.r3;
          r[0] = r0, (r[1] = r1), (r[2] = r2);
          let w2 = w;
          if (this.beats(r[(w + 1) % 3], r[w2])) w2 = (w + 1) % 3;
          if (this.beats(r[(w + 2) % 3], r[w2])) w2 = (w + 2) % 3;
          const d1 = (w === 0 ? pl0 : w === 1 ? pl1 : pl2) === decl, d2 = (w2 === 0 ? pl0 : w2 === 1 ? pl1 : pl2) === decl;
          let v: number;
          if (this.isNull) v = d1 || d2 ? 0 : 1;
          else if (this.obj === OBJ_TRICKS) v = (d1 ? 1 : 0) + (d2 ? 1 : 0);
          else v = (d1 ? cval[c0] + cval[c1] + cval[c2] : 0) + (d2 ? cval[r0] + cval[r1] + cval[r2] : 0);
          if (max2) {
            if (v > best2) (best2 = v), (a2 = Math.max(a2, v));
          } else if (v < best2) (best2 = v), (b2 = Math.min(b2, v));
          if (a2 >= b2) break;
        }
        if (max1) {
          if (best2 > best1) (best1 = best2), (a1 = Math.max(a1, best2));
        } else if (best2 < best1) (best1 = best2), (b1 = Math.min(b1, best2));
        if (a1 >= b1) break;
      }
      if (max0) {
        if (best1 > best0) (best0 = best1), (a0 = Math.max(a0, best1));
      } else if (best1 < best0) (best0 = best1), (b0 = Math.min(b0, best1));
      if (a0 >= b0) break;
    }
    return best0;
  }

  /** The value after the player to act plays c. */
  private play(c: number, alpha: number, beta: number): number {
    const p = this.toAct;
    const bit = 1 << c;
    const es = this.gt.esuit[c];
    this.hand[p] ^= bit;
    this.rem -= this.cval[c];
    this.dirty |= 1 << es;
    this.tbl[this.ntbl++] = c;
    this.tblmask |= bit;
    this.ply++;
    let v: number;
    if (this.ntbl < 3) {
      this.toAct = (p + 1) % 3;
      v = this.ab(alpha, beta);
      this.toAct = p;
    } else {
      const wi = this.winnerIdx();
      const wp = (this.leader + wi) % 3;
      const t0 = this.tbl[0], t1 = this.tbl[1], t2 = this.tbl[2];
      const add = wp === this.decl ? this.trickVal() : 0;
      let quick = false;
      v = 0;
      if (!this.isNull) {
        // exits at the next trick start, without entering it
        let ub: number;
        if (this.hand[wp] === 0) (v = add), (quick = true);
        else if ((ub = this.upperRem()) <= alpha - add) (v = add + ub), (quick = true);
        else if (beta - add <= 0) (v = add), (quick = true);
        if (quick) this.nodes++;
      }
      if (!quick) {
        const oldLeader = this.leader, oldMask = this.tblmask;
        this.ntbl = 0;
        this.tblmask = 0;
        this.leader = this.toAct = wp;
        if (this.isNull) v = wp === this.decl ? 0 : this.ab(alpha, beta);
        else v = add + this.ab(alpha - add, beta - add);
        this.leader = oldLeader;
        this.toAct = p;
        this.tblmask = oldMask;
        this.tbl[0] = t0, (this.tbl[1] = t1), (this.tbl[2] = t2);
        this.ntbl = 3;
      }
    }
    this.ply--;
    this.ntbl--;
    this.tblmask ^= bit;
    this.rem += this.cval[c];
    this.hand[p] ^= bit;
    this.dirty |= 1 << es;
    return v;
  }

  /** Cards of p's hand rank-interchangeable with c: live neighbours of c's suit, as far as all are p's. */
  private qsymRun(p: number, c: number, live: number) {
    const sm = this.gt.smask[this.gt.esuit[c]] & live;
    let run = 0;
    for (let m = sm & ((1 << c) - 1); m; ) {
      const d = msb(m);
      if (!((this.hand[p] >> d) & 1)) break;
      run |= 1 << d;
      m ^= 1 << d;
    }
    for (let m = sm & above(c); m; m &= m - 1) {
      const d = lsb(m);
      if (!((this.hand[p] >> d) & 1)) break;
      run |= 1 << d;
    }
    return run;
  }

  private ab(alpha: number, beta: number): number {
    if (++this.nodes > this.nodeLimit) throw new NodeLimit();
    const p = this.toAct;
    const hand = this.hand;
    let ttbest = -1;
    const atStart = this.ntbl === 0;
    let useTt = atStart;
    let kLo = 0, kHi = 0;
    if (atStart) {
      if (hand[p] === 0) return this.isNull ? 1 : 0;
      const ub = this.upperRem();
      if (ub <= alpha) return ub;
      if (beta <= 0) return 0;
      if ((hand[p] & (hand[p] - 1)) === 0) return this.lastTrick();
      const np = popc(hand[p]);
      if (np === 2) return this.lastTwoAb(alpha, beta);
      useTt = np >= this.ttMinCards;
      if (useTt) {
        this.normKey();
        (kLo = this.keyLo), (kHi = this.keyHi);
      }
      if (!this.isNull && this.obj === OBJ_POINTS) {
        let lb = 0, dsure = 0;
        const run = this.trumpRun();
        if (this.runSide === 0) lb = run;
        else dsure = run;
        if (p === this.decl) {
          if (this.sureCap(p) >= beta) lb = Math.max(lb, this.surePoints(p));
        } else if (ub - this.sureCap(p) <= alpha) dsure = Math.max(dsure, this.surePoints(p));
        if (lb >= beta) return lb;
        if (ub - dsure <= alpha) return ub - dsure;
      }
      if (useTt) {
        const e = this.probe(kLo, kHi);
        if (e >= 0) {
          const elb = this.tLb[e], eub = this.tUb[e];
          if (elb >= beta) return elb;
          if (eub <= alpha || elb === eub) return eub;
          if (elb > alpha) alpha = elb;
          if (eub < beta) beta = eub;
          const eb = this.tBest[e];
          if (eb >= 0) {
            let live = hand[0] | hand[1] | hand[2];
            for (let r = eb; r > 0 && live; r--) live &= live - 1;
            if (live) ttbest = lsb(live);
          }
        }
      }
      if (np === 3) {
        const v = this.lastThreeAb(alpha, beta);
        if (useTt) this.store(kLo, kHi, v > alpha ? v : 0, v < beta ? v : 127, -1, 3);
        return v;
      }
    }
    const base = this.ply * 12;
    const n = this.genMoves(p, base, this.legal(p));
    this.orderMoves(p, base, n, ttbest);
    const maxn = p === this.decl;
    let best = maxn ? -1000 : 1000, bestc = -1;
    let a = alpha, b = beta;
    const qsym = !this.isNull && this.obj === OBJ_POINTS && n > 1;
    let qdone = 0;
    const qlive = hand[0] | hand[1] | hand[2] | this.tblmask;
    const qb = this.ply * 32;
    for (let i = 0; i < n; i++) {
      const c = this.mvCard[base + i];
      let v = 0;
      if (qsym) {
        // quasi-symmetry: a rank neighbour d of c in the same hand gives the same tricks; values differ by at most
        // their point difference
        const run = this.qsymRun(p, c, qlive);
        let skip = false;
        for (let m = run & qdone; m; m &= m - 1) {
          const d = lsb(m);
          const diff = Math.abs(this.cval[c] - this.cval[d]);
          if (maxn) {
            const u = this.qub[qb + d] + diff;
            if (u <= a) (skip = true), (v = u);
          } else {
            const l = this.qlb[qb + d] - diff;
            if (l >= b) (skip = true), (v = l);
          }
          if (skip) break;
        }
        if (skip) {
          if (maxn ? v > best : v < best) best = v;
          continue;
        }
      }
      let loW: number, hiW: number;
      if (i === 0 || b - a <= 1) v = this.play(c, (loW = a), (hiW = b));
      else if (maxn) {
        v = this.play(c, (loW = a), (hiW = a + 1));
        if (v > a && v < b) v = this.play(c, (loW = v - 1), (hiW = b));
      } else {
        v = this.play(c, (loW = b - 1), (hiW = b));
        if (v < b && v > a) v = this.play(c, (loW = a), (hiW = v + 1));
      }
      if (qsym) {
        qdone |= 1 << c;
        this.qlb[qb + c] = v > loW ? v : 0;
        this.qub[qb + c] = v < hiW ? v : 127;
      }
      if (maxn) {
        if (v > best) {
          best = v;
          bestc = c;
          if (v > a) a = v;
        }
      } else if (v < best) {
        best = v;
        bestc = c;
        if (v < b) b = v;
      }
      if (a >= b) {
        if (i > 0) {
          const k = popc(hand[p]);
          this.hist[(this.ntbl * 2 + this.side(p)) * 32 + c] += k * k;
        }
        break;
      }
    }
    if (useTt) {
      let lb = 0, ub = 127;
      if (best <= alpha) ub = best;
      else if (best >= beta) lb = best;
      else lb = ub = best;
      const rank = bestc < 0 ? -1 : popc((hand[0] | hand[1] | hand[2] | (1 << bestc)) & ((1 << bestc) - 1));
      this.store(kLo, kHi, lb, ub, rank, popc(hand[p]));
    }
    return best;
  }

  /** The most the declarer can still get from the current node. */
  private upperNow() {
    if (this.isNull) return 1;
    if (this.obj === OBJ_TRICKS) return Math.floor(popc(this.hand[0] | this.hand[1] | this.hand[2]) / 3) + (this.ntbl ? 1 : 0);
    let s = this.rem;
    for (let i = 0; i < this.ntbl; i++) s += this.cval[this.tbl[i]];
    return s;
  }

  // ---------- the questions ----------

  /** The exact result: the declarer's final points (base included), tricks, or for Null 1 (no trick) / 0. */
  solve(pos: Position): number {
    this.setup(pos);
    if (this.isNull) return this.ab(0, 1);
    return (pos.base ?? 0) + this.ab(-1, this.upperNow() + 1);
  }

  /** Does the declarer reach `target` (final, base included; Null: target 1 = no trick)? One null-window search. */
  reaches(pos: Position, target: number): boolean {
    this.setup(pos);
    if (this.isNull) return this.ab(0, 1) >= target;
    const t = target - (pos.base ?? 0);
    if (t <= 0) return true;
    if (t > this.upperNow()) return false;
    return this.ab(t - 1, t) >= t;
  }

  /**
   * The value of each legal card of the player to act: a map from card (solver encoding) to the exact final result
   * (as `solve`), cards equal to a searched one sharing its value.
   */
  moveValues(pos: Position): Map<number, number> {
    this.setup(pos);
    const base = this.isNull ? 0 : (pos.base ?? 0);
    const p = this.toAct;
    const L = this.legal(p);
    const n = this.genMoves(p, 0, L);
    this.orderMoves(p, 0, n, -1);
    const hi = this.upperNow();
    const cards = Array.from(this.mvCard.subarray(0, n));
    const out = new Int32Array(32).fill(-1);
    this.ply = 1;
    for (const c of cards) out[c] = this.isNull ? this.play(c, 0, 1) : this.play(c, -1, hi + 1);
    return this.expand(L, out, base);
  }

  /**
   * For each legal card: does the declarer reach each of `targets` (final values, base included) after it? One
   * null-window search per card and target, skipped where earlier answers or a rank neighbour decide it. Returns
   * card → array of 0/1 per target.
   */
  moveThresholds(pos: Position, targets: number[]): Map<number, number[]> {
    this.setup(pos);
    const base = this.isNull ? 0 : (pos.base ?? 0);
    const p = this.toAct;
    const L = this.legal(p);
    const n = this.genMoves(p, 0, L);
    this.orderMoves(p, 0, n, -1);
    const hi = this.upperNow();
    const cards = Array.from(this.mvCard.subarray(0, n));
    const lb = new Int32Array(32), ub = new Int32Array(32).fill(1000);
    const res = new Map<number, number[]>();
    const live = this.hand[0] | this.hand[1] | this.hand[2] | this.tblmask;
    this.ply = 1;
    for (const c of cards) {
      const r: number[] = [];
      for (const target of targets) {
        if (this.isNull) {
          if (lb[c] === 0 && ub[c] === 1000) {
            const v = this.play(c, 0, 1);
            lb[c] = ub[c] = v;
          }
          r.push(lb[c] >= target ? 1 : 0);
          continue;
        }
        const thr = target - base;
        for (let m = this.qsymRun(p, c, live); m; m &= m - 1) {
          const d = lsb(m);
          if (!res.has(d)) continue;
          const diff = Math.abs(this.cval[c] - this.cval[d]);
          lb[c] = Math.max(lb[c], lb[d] - diff);
          ub[c] = Math.min(ub[c], ub[d] + diff);
        }
        let ok: number;
        if (thr <= 0 || lb[c] >= thr) ok = 1;
        else if (thr > hi || ub[c] < thr) ok = 0;
        else {
          const v = this.play(c, thr - 1, thr);
          if (v > thr - 1) lb[c] = Math.max(lb[c], v);
          if (v < thr) ub[c] = Math.min(ub[c], v);
          ok = v >= thr ? 1 : 0;
        }
        r.push(ok);
      }
      res.set(c, r);
    }
    // merged cards take the answers of the next lower live card of their run
    const out = new Map<number, number[]>();
    for (let m = L; m; m &= m - 1) {
      const c = lsb(m);
      let x = c;
      while (!res.has(x)) x = msb(live & this.gt.smask[this.gt.esuit[x]] & ((1 << x) - 1));
      out.set(this.gt.toOrig[c], res.get(x)!);
    }
    return out;
  }

  private expand(L: number, out: Int32Array, base: number) {
    const live = this.hand[0] | this.hand[1] | this.hand[2] | this.tblmask;
    const res = new Map<number, number>();
    for (let m = L; m; m &= m - 1) {
      const c = lsb(m);
      let x = c;
      while (out[x] < 0) x = msb(live & this.gt.smask[this.gt.esuit[x]] & ((1 << x) - 1));
      res.set(this.gt.toOrig[c], base + out[x]);
    }
    return res;
  }

  /** The legal cards (solver encoding, as a mask) of the player to act. */
  legalMask(pos: Position): number {
    this.setup(pos);
    let out = 0;
    for (let m = this.legal(this.toAct); m; m &= m - 1) out |= 1 << this.gt.toOrig[lsb(m)];
    return out;
  }
}
