// Mahjong's AI players (docs/mahjong-plan.md section 8). They read only their seat's view: their own hand, the
// public table (discards, melds, flowers) and the legal actions the view lists. Easy brings its hand closer to a win
// (fewest tiles from ready, shanten) and claims what helps, missing a chance now and then; Normal also counts the
// tiles still unseen and aims for a hand that reaches the faan needed to win; Hard (ai/hard.ts, E-181) weighs every
// choice by the hand's chance to win against what a win brings toward finishing first, and plays safe against
// opponents who look ready. In a claim window they answer at once; the rules count their answer only when the window
// closes, so their speed never beats a person (E-163).
// Solo (only in simulations: the lobby seats no AI at a one-player table) follows the hints.
import { shanten } from "../engine/hand.ts";
import type { HkSeatView, Opt } from "../engine/hk.ts";
import type { SoloView } from "../engine/solo.ts";
import { hard } from "./hard.ts";
import { isDragon, isHonour, isTerminal, kindOf, KINDS, suitOf } from "../engine/tiles.ts";

export interface AiOptions {
  level?: "easy" | "normal" | "hard";
}
export const LEVEL_NAMES = ["easy", "normal", "hard"];
type Intent = { name: string; payload?: Record<string, unknown> };

export function decide(view: (HkSeatView & { mode: "hk" }) | (SoloView & { mode: "solo" }), seat: number, random: () => number, options: AiOptions): Intent | null {
  if (!view) return null;
  if (view.mode === "solo") return solo(view as SoloView);
  // Hard is the default level (E-182): a missing or unknown level plays Hard, as the manifest's default does.
  if (options.level === "easy" || options.level === "normal") return hk(view as HkSeatView, random, options.level);
  return hard(view as HkSeatView);
}

// ---------------------------------------------------------------- solo

function solo(v: SoloView): Intent | null {
  if (v.over) return null;
  if (v.hint) return { name: "remove", payload: { a: v.hint[0], b: v.hint[1], v: v.v } };
  if (v.noWay !== null) return v.noWay > 0 && v.canUndo ? { name: "undo", payload: { steps: v.noWay, v: v.v } } : { name: "giveUp" };
  return { name: "hint", payload: { v: v.v } };
}

// ---------------------------------------------------------------- the four-player game

const countsOf = (ids: number[]) => {
  const c = new Array(KINDS).fill(0);
  for (const id of ids) {
    const k = kindOf(id);
    if (k < KINDS) c[k]++;
  }
  return c;
};

/** Tiles of each kind not seen from this seat: four less the own hand, every discard row and every meld. */
export function unseen(v: HkSeatView): number[] {
  const seen = countsOf(v.me!.hand);
  for (const p of Object.values(v.players)) {
    for (const t of p.discards) seen[kindOf(t)]++;
    for (const m of p.melds) for (const t of m.tiles) seen[kindOf(t)]++;
  }
  return seen.map((n) => Math.max(0, 4 - n));
}

/** How many unseen tiles would bring the hand one step closer (it has 13 − 3·exposed tiles). */
function ukeire(c: number[], exposed: number, base: number, left: number[]): number {
  let n = 0;
  for (let k = 0; k < KINDS; k++) {
    if (!left[k]) continue;
    // Only tiles near the hand can help.
    const near = c[k]! > 0 || (k < 27 && [-2, -1, 1, 2].some((d) => k + d >= 0 && k + d < 27 && suitOf(k + d) === suitOf(k) && c[k + d]! > 0));
    if (!near) continue;
    c[k]!++;
    if (shanten(c, exposed) < base) n += left[k]!;
    c[k]!--;
  }
  return n;
}

const valuableKinds = (v: HkSeatView) => new Set([31, 32, 33, 27 + v.me!.wind, 27 + v.prevailing]);

/** The suit a hand might collect for Mixed or Pure one suit (Normal), or -1. */
function flushSuit(c: number[], melds: { kind: number; type: string }[]): number {
  const per = [0, 0, 0];
  for (let k = 0; k < 27; k++) per[suitOf(k)]! += c[k]!;
  for (const m of melds) if (m.kind < 27) per[suitOf(m.kind)]! += 3;
  const best = per.indexOf(Math.max(...per));
  const total = per.reduce((a, b) => a + b, 0);
  return per[best]! >= 8 && per[best]! >= total - 3 ? best : -1;
}

/** Whether the hand has a way to the faan needed (Normal claims only then, when faan are needed at all). */
function hasValue(v: HkSeatView, c: number[]): boolean {
  if (v.minFaan === 0) return true;
  const val = valuableKinds(v);
  const me = v.players[v.seat]!;
  if (me.melds.some((m) => m.type !== "chow" && val.has(m.kind))) return true;
  if ([...val].some((k) => c[k]! >= 2)) return true;
  if (flushSuit(c, me.melds) >= 0) return true;
  // All pungs: many pairs and pungs, no chows laid down.
  const pairs = c.filter((n) => n >= 2).length;
  return me.melds.every((m) => m.type !== "chow") && pairs + me.melds.length >= 4;
}

/** The tile to discard: fewest from ready, then (Normal) most useful tiles unseen and the hand's plan. */
function chooseDiscard(v: HkSeatView, random: () => number, level: "easy" | "normal"): number {
  const hand = v.me!.hand;
  const exposed = v.players[v.seat]!.melds.length;
  const c = countsOf(hand);
  const kinds = [...new Set(hand.map(kindOf))];
  const left = unseen(v);
  const val = valuableKinds(v);
  const flush = level === "normal" ? flushSuit(c, v.players[v.seat]!.melds) : -1;
  const options = kinds.map((k) => {
    c[k]!--;
    const s = shanten(c, exposed);
    c[k]!++;
    return { k, s };
  });
  const best = Math.min(...options.map((o) => o.s));
  let pool = options.filter((o) => o.s === best);
  if (level === "easy") {
    // Now and then Easy slips: any tile that keeps the hand as close.
    const keep = (k: number) => (isHonour(k) ? (val.has(k) ? 2 : 0) : isTerminal(k) ? 1 : 2);
    pool.sort((a, b) => keep(a.k) - keep(b.k) || a.k - b.k);
    const pick = random() < 0.15 ? pool[Math.floor(random() * pool.length)]! : pool[0]!;
    return hand.filter((t) => kindOf(t) === pick.k).at(-1)!;
  }
  const scored = pool.map((o) => {
    c[o.k]!--;
    const u = ukeire(c, exposed, o.s, left);
    c[o.k]!++;
    // What the tile is worth keeping: valuable honours in pairs, the suit being collected; lonely honours least.
    let keep = isHonour(o.k) ? (val.has(o.k) ? (c[o.k]! >= 2 ? 6 : 1.5) : c[o.k]! >= 2 ? 2 : -1 + (4 - left[o.k]!) * -0.3) : isTerminal(o.k) ? 1 : 2;
    if (flush >= 0 && o.k < 27) keep += suitOf(o.k) === flush ? 3 : -3;
    if (flush >= 0 && isHonour(o.k) && c[o.k]! >= 2) keep += 2;
    // (the tile to let go: the hand keeps the most useful tiles after it, and the least worth keeping goes)
    return { k: o.k, score: keep * 3 - u * 2 };
  });
  scored.sort((a, b) => a.score - b.score || a.k - b.k);
  return hand.filter((t) => kindOf(t) === scored[0]!.k).at(-1)!;
}

/** Shanten after a claim and the best discard that follows. */
function afterClaim(c: number[], exposed: number, remove: number[]): number {
  const d = c.slice();
  for (const k of remove) d[k]!--;
  let best = 99;
  for (let k = 0; k < KINDS; k++) {
    if (!d[k]) continue;
    d[k]!--;
    best = Math.min(best, shanten(d, exposed + 1));
    d[k]!++;
  }
  return best;
}

function answerClaim(v: HkSeatView, random: () => number, level: "easy" | "normal"): Intent {
  const cl = v.me!.claim!;
  const opts = cl.options as Opt[];
  const pass = { name: "pass", payload: { v: v.v } };
  if (opts.some((o) => o.type === "win")) return { name: "claim", payload: { type: "win", v: v.v } };
  const k = kindOf(cl.tile);
  const c = countsOf(v.me!.hand);
  const exposed = v.players[v.seat]!.melds.length;
  const now = shanten(c, exposed);
  const val = valuableKinds(v);
  if (level === "easy" && random() < 0.2) return pass;
  const choices: { intent: Intent; s: number; valuable: boolean }[] = [];
  for (const o of opts) {
    if (o.type === "pung") choices.push({ intent: { name: "claim", payload: { type: "pung", v: v.v } }, s: afterClaim(c, exposed, [k, k]), valuable: val.has(k) });
    if (o.type === "kong") {
      const d = c.slice();
      d[k]! -= 3;
      choices.push({ intent: { name: "claim", payload: { type: "kong", v: v.v } }, s: shanten(d, exposed + 1), valuable: val.has(k) });
    }
    if (o.type === "chow")
      for (const run of o.runs) choices.push({ intent: { name: "claim", payload: { type: "chow", run, v: v.v } }, s: afterClaim(c, exposed, [run, run + 1, run + 2].filter((x) => x !== k)), valuable: false });
  }
  if (!choices.length) return pass;
  choices.sort((a, b) => a.s - b.s || Number(b.valuable) - Number(a.valuable));
  const best = choices[0]!;
  if (level === "easy") return best.s < now ? best.intent : pass;
  // Normal: a pung of a valuable tile is always worth it; otherwise only a step closer with a hand worth enough.
  if (best.valuable && best.s <= now) return best.intent;
  if (best.s >= now) return pass;
  const after = c.slice();
  if (isDragon(k) || val.has(k)) return best.intent;
  return hasValue(v, after) ? best.intent : pass;
}

function hk(v: HkSeatView, random: () => number, level: "easy" | "normal"): Intent | null {
  const me = v.me;
  if (!me || v.phase === "over" || v.phase === "handOver") return null;
  if (me.claim) return me.claim.answer === null ? answerClaim(v, random, level) : null;
  if (v.phase !== "turn" || v.turn !== v.seat) return null;
  if (me.canDraw) return { name: "draw", payload: { v: v.v } };
  if (me.win) return { name: "win", payload: { v: v.v } };
  if (me.kongs.length) {
    // A kong costs nothing to the hand's shape: four of a kind become one set.
    const exposed = v.players[v.seat]!.melds.length;
    const c = countsOf(me.hand);
    const now = shanten(c, exposed);
    for (const o of me.kongs) {
      const d = c.slice();
      d[o.kind]! -= o.how === "concealed" ? 4 : 1;
      if (shanten(d, exposed + (o.how === "concealed" ? 1 : 0)) <= now) return { name: "kong", payload: { kind: o.kind, v: v.v } };
    }
  }
  if (me.canDiscard) return { name: "discard", payload: { tile: chooseDiscard(v, random, level), v: v.v } };
  return null;
}
