// Hands as counts over the 34 playing kinds (docs/mahjong-plan.md 3.5): every split of the concealed tiles into sets
// and a pair, Thirteen orphans, the tiles a hand waits for, and how far a hand is from ready (shanten, for the AI).
import { KINDS, ORPHANS } from "./tiles.ts";

export interface Set {
  type: "pung" | "chow";
  /** The kind of the pung, or the lowest kind of the chow. */
  kind: number;
}
export interface Split {
  pair: number;
  sets: Set[];
}

/** Every way to split concealed `counts` into `sets` sets and one pair. */
export function splits(counts: readonly number[], sets: number): Split[] {
  const out: Split[] = [];
  const c = counts.slice();
  const total = c.reduce((a, b) => a + b, 0);
  if (total !== sets * 3 + 2) return out;
  for (let p = 0; p < KINDS; p++) {
    if (c[p]! < 2) continue;
    c[p]! -= 2;
    walk(c, 0, [], (s) => out.push({ pair: p, sets: s }));
    c[p]! += 2;
  }
  return out;
}

function walk(c: number[], i: number, sets: Set[], done: (s: Set[]) => void) {
  while (i < KINDS && c[i] === 0) i++;
  if (i === KINDS) return done(sets.slice());
  if (c[i]! >= 3) {
    c[i]! -= 3;
    sets.push({ type: "pung", kind: i });
    walk(c, i, sets, done);
    sets.pop();
    c[i]! += 3;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1]! > 0 && c[i + 2]! > 0) {
    c[i]!--, c[i + 1]!--, c[i + 2]!--;
    sets.push({ type: "chow", kind: i });
    walk(c, i, sets, done);
    sets.pop();
    c[i]!++, c[i + 1]!++, c[i + 2]!++;
  }
}

/** Thirteen orphans: one of each terminal and honour and a second of one of them (a fully concealed hand). */
export function isThirteenOrphans(counts: readonly number[]): boolean {
  let total = 0;
  for (let k = 0; k < KINDS; k++) total += counts[k]!;
  return total === 14 && ORPHANS.every((k) => counts[k]! >= 1) && ORPHANS.some((k) => counts[k] === 2);
}

/** Is it a winning shape, with `exposed` sets already laid down (claimed sets and kongs)? */
export function isWinningShape(counts: readonly number[], exposed = 0): boolean {
  return (exposed === 0 && isThirteenOrphans(counts)) || splits(counts, 4 - exposed).length > 0;
}

/** The kinds that would complete a hand of 13 − 3·exposed tiles: what it waits for. */
export function waits(counts: readonly number[], exposed = 0): number[] {
  const c = counts.slice();
  const out: number[] = [];
  for (let k = 0; k < KINDS; k++) {
    if (c[k]! >= 4) continue;
    c[k]!++;
    if (isWinningShape(c, exposed)) out.push(k);
    c[k]!--;
  }
  return out;
}

/**
 * How many tiles a hand is from ready (0: it waits for a tile; −1: it is complete), for the regular shape with
 * `exposed` sets laid down, or Thirteen orphans when nothing is. Counts of 13 − 3·exposed (or 14 − …) tiles.
 */
export function shanten(counts: readonly number[], exposed = 0): number {
  const regular = regularShanten(counts, exposed);
  return exposed === 0 ? Math.min(regular, orphansShanten(counts)) : regular;
}

export function orphansShanten(counts: readonly number[]): number {
  let kinds = 0, pair = 0;
  for (const k of ORPHANS) {
    if (counts[k]! > 0) kinds++;
    if (counts[k]! > 1) pair = 1;
  }
  return 13 - kinds - pair;
}

/** The [sets, partial sets, pair] of these leaves (m·100 + t·10 + p) that no other reaches more of each of. */
export function bestBlocks(leaves: Iterable<number>): number[][] {
  const found = [...leaves].map((x) => [Math.floor(x / 100), Math.floor(x / 10) % 10, x % 10]);
  return found.filter((x) => !found.some((y) => y !== x && y[0]! >= x[0]! && y[1]! >= x[1]! && y[2]! >= x[2]! && (y[0]! > x[0]! || y[1]! > x[1]! || y[2]! > x[2]!)));
}

/**
 * The blocks one suit's tiles (9 counts) can make: every [sets, partial sets, pair] a split reaches, kept when no
 * other reaches more of each. Remembered per suit pattern: the same patterns come again and again.
 */
const suitMemo = new Map<string, number[][]>();
function suitBlocks(c: number[], from: number): number[][] {
  const key = c.slice(from, from + 9).join("");
  const hit = suitMemo.get(key);
  if (hit) return hit;
  // Leaves as keys m·100 + t·10 + p: a hand of one suit reaches the same few many times over.
  const leaves = new Set<number>();
  const d = c.slice(from, from + 9);
  const walk = (i: number, m: number, t: number, p: number) => {
    while (i < 9 && d[i] === 0) i++;
    if (i === 9) return void leaves.add(m * 100 + t * 10 + p);
    if (d[i]! >= 3) (d[i]! -= 3), walk(i, m + 1, t, p), (d[i]! += 3);
    if (i <= 6 && d[i + 1]! > 0 && d[i + 2]! > 0) d[i]!--, d[i + 1]!--, d[i + 2]!--, walk(i, m + 1, t, p), d[i]!++, d[i + 1]!++, d[i + 2]!++;
    if (d[i]! >= 2) {
      d[i]! -= 2;
      if (!p) walk(i, m, t, 1);
      walk(i, m, t + 1, p);
      d[i]! += 2;
    }
    if (i <= 7 && d[i + 1]! > 0) d[i]!--, d[i + 1]!--, walk(i, m, t + 1, p), d[i]!++, d[i + 1]!++;
    if (i <= 6 && d[i + 2]! > 0) d[i]!--, d[i + 2]!--, walk(i, m, t + 1, p), d[i]!++, d[i + 2]!++;
    d[i]!--, walk(i + 0, m, t, p), d[i]!++;
  };
  walk(0, 0, 0, 0);
  const best = bestBlocks(leaves);
  suitMemo.set(key, best);
  return best;
}

function regularShanten(counts: readonly number[], exposed: number): number {
  const need = 4 - exposed;
  const c = counts as number[];
  // Honours: a pung is a set, a pair a pair or a partial set, a single nothing.
  let hm = 0, hpairs = 0;
  for (let k = 27; k < KINDS; k++) {
    if (c[k]! >= 3) hm++;
    else if (c[k] === 2) hpairs++;
  }
  const honours: number[][] = [[hm, hpairs, 0]];
  if (hpairs) honours.push([hm, hpairs - 1, 1]);
  let best = 2 * need;
  for (const a of suitBlocks(c, 0))
    for (const b of suitBlocks(c, 9))
      for (const d of suitBlocks(c, 18))
        for (const h of honours) {
          const p = a[2]! + b[2]! + d[2]! + h[2]!;
          if (p > 1) continue;
          const m = Math.min(need, a[0]! + b[0]! + d[0]! + h[0]!);
          const t = Math.min(a[1]! + b[1]! + d[1]! + h[1]!, need - m);
          const s = 2 * need - 2 * m - t - p;
          if (s < best) best = s;
        }
  return best;
}
