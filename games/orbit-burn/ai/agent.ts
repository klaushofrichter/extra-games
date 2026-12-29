// The AI players: which card (and modifier) to pick, and where to go with it. They see only what a player sees
// (`viewOf`): where the ships are and their own cards.
import { choices, lastChanceGone, leaders, mayUse, occupied, options, progress, reachable, turnOrder, turnPicks, type Mod, type Option, type Pick, type Race, type Random, type Ship } from "../engine/race.ts";
import type { Track } from "../engine/track.ts";

export interface Style {
  /** When to refuel: at the first pass, when a stop comes cheap, or at the last pass allowed. */
  station: "early" | "any" | "late";
  /** How much standing in others' way is worth. */
  block: number;
  /** How dear a card's points are: high saves cards. */
  thrift: number;
  /** How many ways the others may move are tried; 0 looks at the track as it stands. */
  tries: number;
  /** Chance of a careless pick. */
  slip: number;
}
export const STYLES: Record<string, Style> = {
  steady: { station: "any", block: 1.2, thrift: 0.25, tries: 6, slip: 0 },
  early: { station: "early", block: 1.2, thrift: 0.25, tries: 6, slip: 0 },
  late: { station: "late", block: 1.2, thrift: 0.25, tries: 6, slip: 0 },
  passive: { station: "any", block: 0, thrift: 0.25, tries: 6, slip: 0 },
  bully: { station: "any", block: 2.5, thrift: 0.25, tries: 6, slip: 0 },
  saver: { station: "any", block: 1.2, thrift: 0.7, tries: 6, slip: 0 },
  casual: { station: "any", block: 1.2, thrift: 0.25, tries: 0, slip: 0.15 },
};
/** An AI player's options (E-319): its character is one of the styles above (steady, bully, saver, early, late), and Easy looks no further and is careless. */
export function styleOf(level?: string, character?: string): Style {
  const style = Object.hasOwn(STYLES, character ?? "") ? STYLES[character!] : STYLES.steady;
  return level === "easy" ? { ...style, tries: STYLES.casual.tries, slip: STYLES.casual.slip } : style;
}

/**
 * How much better a move must be with a modifier before it is spent, in spaces: at the end of the race, and what is added at
 * its start (waiting for a better moment is worth more then). Computer Reset: how far the hand is below the pile's average.
 */
export const WAIT: Partial<Record<Mod, [end: number, start: number]>> & { other: [number, number] } = { other: [0.6, 2.2], sidestep: [0.6, 2], brake: [0.6, 2], shield: [0.6, 2], "computer-reset": [1.3, 0] };
/** With replenished modifiers there is always a next one: hardly any reason to wait. */
export const EAGER = { share: 0.3 };
const wait = (r: Race, mod: Mod, frac: number) => { const [end, start] = WAIT[mod] ?? WAIT.other; return (end + start * frac) * (r.rules.replenish ? EAGER.share : 1); };

const spareTank = (s: Ship) => s.mod === "extra-tank" && !s.used;
/** Fewest moves to the end of the race, the stop included. */
export const toGo = (t: Track, laps: number, space: number, line: number, fueled: boolean) => t.spaces[space].toLine + t.lap * (laps - line) + (fueled ? 0 : t.detour);

/** What it is worth to stand on a space, in spaces won. */
function worth(t: Track, r: Race, me: number, o: Option, hand: number[], style: Style): number {
  const s = r.ships[me];
  if (o.finish) return 60;
  const sp = t.spaces[o.to], line = s.line + (o.crossed ? 1 : 0), fueled = s.fueled || spareTank(s) || sp.station;
  let v = -toGo(t, r.rules.laps, o.to, line, fueled);
  if (!s.fueled && !spareTank(s)) {
    const last = line === r.rules.laps - 1, aim = last || style.station === "early";
    if (sp.station) v += last ? 12 : style.station === "late" ? 0 : style.station === "early" ? 6 : 2;
    else if (lastChanceGone(t, r, { ...s, space: o.to, line })) return -300;
    else if (aim && line >= 1) {
      const d = t.toStation[o.to], n = t.spaces.filter((x) => x.station).length;
      if (d < 7) {
        const fits = hand.filter((c) => c >= d && (r.rules.dock === "stop" || c < d + n)).length, small = hand.some((c) => c < d);
        v += fits ? 1 + 0.5 * fits : small ? -2 : last ? -25 : -3;
      }
    }
  }
  if (style.block) {
    // Rivals close behind that have to get past here.
    const mine = line + sp.at;
    const near = r.ships.filter((x, i) => i !== me && x.place === 0 && mine > progress(t, x) && mine - progress(t, x) < 6 / t.lap).length;
    v += style.block * near * (sp.narrow && !sp.station ? 1 : 0.25);
  }
  return v;
}
export function chooseMove(t: Track, r: Race, me: number, opts: Option[], hand: number[], style: Style): Option | null {
  let best: Option | null = null, top = -Infinity;
  for (const o of opts) { const v = worth(t, r, me, o, hand, style); if (v > top) { top = v; best = o; } }
  return best;
}

export function choosePick(t: Track, r: Race, me: number, style: Style, random: Random): Pick {
  const s = r.ships[me], cards = choices(t, r, me);
  if (random() < style.slip) return { card: cards[Math.floor(random() * cards.length)] };
  const before = turnOrder(t, r), ahead = before.slice(0, before.indexOf(me));
  const lead = leaders(t, r), fueled = s.fueled || spareTank(s), now = toGo(t, r.rules.laps, s.space, s.line, fueled), whole = t.lap * r.rules.laps;
  const points = [...s.hand, ...s.draw].reduce((a, c) => a + c, 0), tight = points - now < 6 ? 0.35 : 0, frac = now / whole;
  const mods: (Mod | undefined)[] = [undefined];
  if (s.mod && ["hyper-jump", "slipstream", "gravity-well"].includes(s.mod) && mayUse(t, r, me, s.mod)) mods.push(s.mod);
  const plans = cards.flatMap((card) => mods.map((mod) => ({ pick: { card, mod } as Pick, sum: 0 })));
  const tries = Math.max(1, style.tries);
  for (let k = 0; k < tries; k++) {
    const spaces = r.ships.map((x) => x.space);
    if (style.tries) {
      const taken = occupied(t, r);
      for (const j of ahead) {
        const x = r.ships[j], n = 1 + Math.floor(random() * (lead.includes(j) ? 5 : 6));
        const opts = reachable(t, taken, x.space, n, x.line === r.rules.laps);
        if (!opts.length) continue;
        let o = opts[0], far = Infinity;
        for (const q of opts) { const d = q.finish ? -1 : toGo(t, r.rules.laps, q.to, x.line + (q.crossed ? 1 : 0), true) + random() * 1.5; if (d < far) { far = d; o = q; } }
        taken[x.space] = 0;
        if (!o.finish) taken[o.to] = 1;
        spaces[j] = o.finish ? -1 : o.to;
      }
    }
    // The track as it may look at my turn.
    const guess: Race = { ...r, ships: r.ships.map((x, i) => (spaces[i] === x.space ? x : { ...x, space: Math.max(0, spaces[i]), place: spaces[i] < 0 ? 99 : x.place })) };
    for (const p of plans) {
      const hand = [...s.hand];
      hand.splice(hand.indexOf(p.pick.card), 1);
      const o = chooseMove(t, guess, me, options(t, guess, me, p.pick), hand, style);
      const v = o ? worth(t, guess, me, o, hand, style) + now : -1.5;
      p.sum += o ? v - (style.thrift + tight) * p.pick.card : v;
    }
  }
  let plain = plans[0], best = plans[0];
  for (const p of plans) { if (!p.pick.mod && p.sum > plain.sum) plain = p; if (p.sum > best.sum) best = p; }
  // A modifier is worth waiting for a good moment, less so towards the end.
  if (best.pick.mod && (best.sum - plain.sum) / tries < wait(r, best.pick.mod, frac)) best = plain;
  // Early Ignition pays in the crowd: right after the start, or when the field is close together (scripts/orbit-burn-sim.ts).
  if (!best.pick.mod && mayUse(t, r, me, "early-ignition")) {
    const others = r.ships.filter((x, i) => i !== me && x.place === 0), close = others.filter((x) => { const d = (progress(t, x) - progress(t, s)) * t.lap; return d >= -3 && d <= 4; }).length;
    if (close >= Math.min(3, others.length)) return { ...best.pick, mod: "early-ignition" };
  }
  return best.pick;
}
/** My turn: where to go, and whether Sidestep or the brake helps enough. `r` holds my pick. */
export function chooseTurn(t: Track, r: Race, me: number, style: Style): { pick: Pick; option: Option | null } {
  const s = r.ships[me], hand = [...s.hand], card = s.pick!.card, base = -toGo(t, r.rules.laps, s.space, s.line, s.fueled || spareTank(s));
  if (hand.includes(card)) hand.splice(hand.indexOf(card), 1);
  const [plain, extra] = turnPicks(t, r, me).map((pick) => {
    const option = chooseMove(t, r, me, options(t, r, me, pick), hand, style);
    return { pick, option, v: option && option.to !== s.space ? worth(t, r, me, option, hand, style) : base - 1.5 }; // standing still is no better than being blocked
  });
  return extra && extra.v - plain.v > wait(r, s.mod!, -base / (t.lap * r.rules.laps)) ? extra : plain;
}
/** Blocked, with the house rule: which card to swap, if any: the lowest, when the pile is likely to give a better one. */
export function swapFirst(_t: Track, r: Race, me: number): number | null {
  const s = r.ships[me], low = Math.min(...s.hand);
  return s.maySwap && low < s.draw.reduce((a, c) => a + c, low) / (s.draw.length + 1) - 0.5 ? low : null;
}
/** Modifiers used before picking: other cards for a bad hand. */
export function useFirst(t: Track, r: Race, me: number): Mod | null {
  const s = r.ships[me];
  if (s.mod === "computer-reset" && mayUse(t, r, me, s.mod)) {
    const mean = (a: number[]) => a.reduce((x, c) => x + c, 0) / a.length;
    if (mean(s.hand) < mean(s.draw) - wait(r, s.mod, toGo(t, r.rules.laps, s.space, s.line, s.fueled) / (t.lap * r.rules.laps))) return s.mod;
  }
  return null;
}
