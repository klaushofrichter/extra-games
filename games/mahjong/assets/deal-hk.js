// The deal, shown (E-194, Klaus): at the start of every hand of the four-player game the board plays the classic Hong
// Kong deal and the phones reveal their hands in step with it. Presentation only: the rules have dealt already
// (engine/hk.ts `deal`), and this file only says when each part of it is shown, the same on the board and the phones.
//
// The order is the engine's: from the break the dice make, the dealer first, then the others in turn order, each takes
// four tiles (two stacks) at a time, three rounds; then one tile each, the dealer first, and the dealer's extra tile
// last (the "jump"); then, from the dealer round in turn order, each player's flowers and seasons go out to the bonus
// row one by one, each replaced from the dead end at once (a replacement that is a flower again goes out before the
// next player's, as in the engine). Times are milliseconds from the deal; the rules start a "deal" timer of DEAL_MS
// with every deal (engine/hk.ts, the same value; tests/mahjong-deal.test.ts keeps the two equal), and its deadline in
// `info.timers` is the one clock the board and every phone time the deal from.

/** The deal timer's length, and the most the deal takes (engine/hk.ts DEAL_MS is the same). */
export const DEAL_MS = 8000;
/** A deal first seen later than this after it began (a board or phone loaded mid-deal) is shown as dealt, at once. */
export const DEAL_GRACE_MS = 1500;
/** With reduced motion: the whole deal in about a second, nothing flying. */
export const DEAL_REDUCED_MS = 1000;
/** The pace: the dice roll, the first block, the gaps between blocks and single tiles, the flowers, a flight. */
export const PACE = { roll: 800, first: 1400, block: 320, single: 220, flower: 300, flowers: 900, flip: 300, replace: 150, fly: 400 };

/** The seats from the dealer in turn order. */
export function fromDealer(order, dealer) {
  const k = Math.max(0, order.indexOf(dealer));
  return order.map((_, i) => order[(k + i) % order.length]);
}

/**
 * The deal as steps `{ kind, seat?, n?, at, land, live?, dead? }`: `at` when it starts (the tiles leave the wall, a
 * flower leaves the hand), `land` when it arrives; `live` and `dead` how many tiles have left the wall's live and dead
 * ends once it started. Kinds: dice, break, block (4 tiles), single (1; `extra` for the dealer's 14th), flower (one of
 * the seat's bonus tiles, `i`), replace (1 from the dead end). `bonus` gives each seat's flowers and seasons after the
 * deal (the board view's `players[seat].bonus.length`).
 */
export function dealSchedule({ order, dealer, bonus = {} }) {
  const seats = fromDealer(order, dealer);
  const P = PACE;
  const steps = [{ kind: "dice", at: 0, land: P.roll }, { kind: "break", at: P.roll, land: P.first }];
  let live = 0, dead = 0, at = P.first;
  for (let round = 0; round < 3; round++)
    for (const seat of seats) {
      live += 4;
      steps.push({ kind: "block", seat, n: 4, at, land: at + P.fly, live, dead });
      at += P.block;
    }
  for (const seat of [...seats, seats[0]]) {
    live += 1;
    steps.push({ kind: "single", seat, n: 1, at, land: at + P.fly, live, dead, ...(live === 4 * 13 + 1 ? { extra: true } : {}) });
    at += P.single;
  }
  const total = seats.reduce((n, s) => n + (Number(bonus[s]) || 0), 0);
  const gap = total ? Math.min(P.flower, P.flowers / total) : 0;
  const later = Math.min(P.replace, gap / 2);
  at += 60;
  for (const seat of seats)
    for (let i = 0; i < (Number(bonus[seat]) || 0); i++) {
      steps.push({ kind: "flower", seat, i, at, land: at + P.flip, live, dead });
      dead += 1;
      steps.push({ kind: "replace", seat, n: 1, at: at + later, land: at + later + P.fly, live, dead });
      at += gap;
    }
  const end = Math.max(...steps.map((s) => s.land));
  return { seats, steps, end };
}

/** The same deal in `ms` (reduced motion): every time scaled, so the order stays. */
export function shortened(sched, ms = DEAL_REDUCED_MS) {
  const k = ms / sched.end;
  const steps = sched.steps.map((s) => ({ ...s, at: s.at * k, land: s.land * k }));
  return { ...sched, end: Math.max(...steps.map((s) => s.land)), short: true, steps };
}

/**
 * What the board shows `t` ms into the deal: how many tiles have left each end of the wall, each seat's hidden tiles
 * and flowers, the dice rolling, the break lit.
 */
export function shownAt(sched, t) {
  let live = 0, dead = 0;
  const count = {}, bonus = {};
  for (const s of sched.seats) (count[s] = 0), (bonus[s] = 0);
  for (const s of sched.steps) {
    if (s.at <= t && s.live !== undefined) (live = Math.max(live, s.live)), (dead = Math.max(dead, s.dead));
    if (s.kind === "flower") {
      if (s.at <= t) count[s.seat] -= 1;
      if (s.land <= t) bonus[s.seat] += 1;
    } else if (s.n && s.land <= t) count[s.seat] += s.n;
  }
  const first = sched.steps.find((s) => s.kind === "block");
  return { live, dead, count, bonus, rolling: t < sched.steps[0].land, breakLit: t >= sched.steps[0].land && t < first.at };
}

/**
 * What a phone shows `t` ms into the deal: how many of its tiles (in the order of its places) and of its flowers. The
 * phone knows only its hand after the deal (flowers already replaced), so it counts the blocks and single tiles to 13
 * or 14, and shows each flower when it goes out on the board.
 */
export function revealedAt(sched, seat, t) {
  let tiles = 0, bonus = 0;
  for (const s of sched.steps) {
    if (s.seat !== seat) continue;
    if ((s.kind === "block" || s.kind === "single") && s.land <= t) tiles += s.n;
    if (s.kind === "flower" && s.land <= t) bonus += 1;
  }
  return { tiles, bonus };
}

/** A view right after a deal: the dealer's turn, nothing discarded or melded, 53 tiles from the live end. */
export function freshDeal(v) {
  if (!v || v.mode !== "hk" || v.phase !== "turn" || v.turn !== v.dealer || v.needDraw) return false;
  const ps = v.order.map((s) => v.players[s]);
  return ps.every((p) => p && !p.discards.length && !p.melds.length) && 144 - v.wall - v.dead === 4 * 13 + 1;
}

/** What changes when the game moves on (a discard, a draw, a claim, a new hand), and not with a tile moved in a hand. */
export const dealSig = (v) => [v.handNo, v.phase, v.turn, v.wall, v.dead, v.order.map((s) => `${v.players[s].discards.length}.${v.players[s].melds.length}`).join(",")].join("|");

/**
 * How far into this hand's deal we are (ms), or null when there is nothing to show: no fresh deal, no deal timer, or
 * first seen too late (`remaining`: the deal timer's time left, from the board kit's remainingMs).
 */
export function dealElapsed(v, remaining) {
  if (!freshDeal(v) || remaining === null || remaining === undefined || !(remaining > 0)) return null;
  const elapsed = Math.max(0, DEAL_MS - remaining);
  return elapsed <= DEAL_GRACE_MS ? elapsed : null;
}

/** The deal of this view, `elapsed` ms into it, as the board and the phones play it: its schedule and when it began. */
export function dealClock(v, elapsed) {
  const bonus = Object.fromEntries(v.order.map((s) => [s, v.players[s]?.bonus?.length ?? 0]));
  const full = dealSchedule({ order: v.order, dealer: v.dealer, bonus }), short = reducedMotion();
  return { sched: short ? shortened(full) : full, short, t0: performance.now() - (short ? 0 : elapsed) };
}
export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
