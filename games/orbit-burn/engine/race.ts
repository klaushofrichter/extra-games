// One race, as pure functions on a plain-JSON state. Everybody picks a movement card at once; then the ships move one
// at a time in race order. Randomness comes only from the `random` that is passed in.
import type { Track } from "./track.ts";

export const MODS = ["gravity-well", "hyper-jump", "sidestep", "extra-tank", "shield", "slipstream", "brake", "early-ignition", "computer-reset"] as const;
export type Mod = (typeof MODS)[number];
/**
 * How strong the modifiers are: tuned with scripts/orbit-burn-sim.ts so that none wins much more often than another (E-258).
 * `jumpCost`: spaces a jump takes off the card; `shieldMax`: how far a blocked ship pushes on.
 */
export const TUNE = { slipstream: 2, slipRange: 2, pull: 1, tow: 1, sidestep: 1, jumpCost: 1, shieldMax: 2 };
/** The start push by number of ships, for the last ship on the grid, the last but one and so on (E-259, E-274). */
export const PUSH: Record<number, number[]> = { 4: [2, 1], 5: [1, 1], 6: [2, 1, 1], 7: [2, 1, 1], 8: [3, 2, 2, 1] };
/** The start push on a track: on a larger one than the ships need, a smaller push does for four and for six ships (E-260). */
export const startPush = (t: Track, ships: number): number[] => (t.ships >= ships + 2 ? ({ 4: [1], 6: [1, 1] } as typeof PUSH)[ships] : undefined) ?? PUSH[ships] ?? [];
export interface Rules {
  laps: number;
  /** Movement cards per ship. */
  cards: number;
  /** House rule: out of cards, a ship still moves 1 space a round. */
  thrusters: boolean;
  /** Who moves first in a round. */
  order: "leader" | "last";
  /** Refuelling: only by an exact move, or a ship may stop at the station early (and never flies past its last chance). */
  dock: "exact" | "stop";
  /** The start push: with four ships or more, those at the back of the grid fly further in the first round. */
  push?: boolean;
  /** House rule: a blocked ship may swap one card, whichever, before it picks again. */
  swap: boolean;
  /** Option: whoever used their modifier gets another one by chance when the round is over (E-262). */
  replenish?: boolean;
}
export interface Pick { card: number; mod?: Mod; target?: number }
export interface Ship {
  space: number;
  /** Times the line was crossed: 0 on the grid, `laps` + 1 is the finish. */
  line: number;
  fueled: boolean;
  hand: number[]; draw: number[]; played: number[];
  mod: Mod | null; used: boolean;
  /** Replenished: the modifier that the present one replaced, and how many times that happened. */
  renewed?: { from: Mod; n: number };
  pick: Pick | null;
  /** Was blocked and may swap a card (the house rule). */
  maySwap: boolean;
  /** Finishing place from 1, 0 while racing, -1 out of the race. */
  place: number;
  blocked: number; moves: number; wasted: number;
}
export interface Race { round: number; rules: Rules; ships: Ship[]; queue: number[]; dragged: number[]; behind: number[]; finished: number; /** How many were over the line before this round. */ home?: number; /** Moved with Early Ignition this round: they move first in the next one, whatever their position. */ first?: number[]; /** Each ship's start push. */ push?: number[] }
export type Random = () => number;
/** Where a move can end. */
export interface Option { to: number; crossed: boolean; finish: boolean; jumped: boolean; side: number }

/** The deck: as many of each card as possible, the rest in pairs that keep the average at 3½. */
export function deck(cards: number): number[] {
  const out: number[] = [];
  while (cards - out.length >= 6) out.push(1, 2, 3, 4, 5, 6);
  return [...out, ...[3, 4, 2, 5].slice(0, cards - out.length)];
}
/** Cards for a map: the shortest way with one stop, and a part to spare. */
export const cardsFor = (t: Track, laps: number, spare = 0.15) => 2 * Math.round(((t.lap * laps + t.detour + 1) * (1 + spare)) / 7);

export function shuffle<T>(a: T[], random: Random): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function startRace(t: Track, rules: Rules, mods: (Mod | null)[], random: Random, grid = shuffle(mods.map((_, i) => i), random)): Race {
  const ships = mods.map((mod): Ship => {
    const draw = shuffle(deck(rules.cards), random);
    return { space: 0, line: 0, fueled: false, hand: draw.splice(0, 3), draw, played: [], mod, used: false, pick: null, maySwap: false, place: 0, blocked: 0, moves: 0, wasted: 0 };
  });
  grid.forEach((ship, i) => (ships[ship].space = t.grid[i]));
  const r: Race = { round: 1, rules, ships, queue: [], dragged: [], behind: [], finished: 0 };
  // The last on the grid moves last, when the good spaces are taken (E-246).
  const push = rules.push ? startPush(t, grid.length) : [];
  if (push.length) { r.push = ships.map(() => 0); push.forEach((n, k) => (r.push![grid.at(-1 - k)!] = n)); }
  tidyLeader(t, r, random);
  return r;
}

const racing = (s: Ship) => s.place === 0;
export const progress = (t: Track, s: Ship) => s.line + t.spaces[s.space].at;
/** The ships in race order; side by side, the inside lane is first. */
export function raceOrder(t: Track, r: Race): number[] {
  return r.ships.map((_, i) => i).filter((i) => racing(r.ships[i])).sort((a, b) => {
    const d = progress(t, r.ships[b]) - progress(t, r.ships[a]);
    return Math.abs(d) > 1e-9 ? d : t.spaces[r.ships[a].space].lane - t.spaces[r.ships[b].space].lane;
  });
}
/** Who moves when in a round: the leader first, but before everybody those with Early Ignition, in race order among themselves. */
export function turnOrder(t: Track, r: Race): number[] {
  const race = raceOrder(t, r), o = r.rules.order === "leader" ? race : race.reverse(), early = r.first ?? [];
  return [...o.filter((i) => early.includes(i)), ...o.filter((i) => !early.includes(i))];
}
export function leaders(t: Track, r: Race): number[] {
  const o = raceOrder(t, r);
  return o.filter((i) => progress(t, r.ships[o[0]]) - progress(t, r.ships[i]) < 1e-9);
}
/** The cards a ship may pick: the leader may not play a 6. Out of cards, the thrusters count as a 1 (card 0). */
export function choices(t: Track, r: Race, ship: number): number[] {
  const s = r.ships[ship], lead = leaders(t, r).includes(ship);
  const all = [...new Set(s.hand)], may = lead ? all.filter((c) => c < 6) : all;
  return may.length ? may : all.length ? all : [0]; // nothing but 6s left at all: then a 6 is fine
}
export const mayUse = (t: Track, r: Race, ship: number, mod: Mod) => {
  const s = r.ships[ship];
  if (s.used || s.mod !== mod) return false;
  switch (mod) {
    case "gravity-well": return !leaders(t, r).includes(ship);
    case "slipstream": {
      for (let k = 0, at = s.space; k < TUNE.slipRange; k++) { at = t.spaces[at].ahead; if (r.ships.some((o) => racing(o) && o.space === at)) return true; }
      return false;
    }
    case "computer-reset": return s.hand.length > 0 && s.draw.length > 0;
    case "extra-tank": return !s.fueled;
    case "shield": return false; // when blocked, see turnPicks; and Gravity Well never works on it
    default: return s.hand.length > 0;
  }
};
/** Modifiers that take effect while picking. The hand never holds more than 3 cards. */
export function useNow(r: Race, ship: number, mod: Mod, random: Random): void {
  const s = r.ships[ship];
  s.used = true;
  if (mod === "extra-tank") s.fueled = true;
  if (mod === "computer-reset") {
    // Others first, then the old cards go into the pile, so that none of them comes straight back unless the pile is short.
    // The lowest of them is thrown away for good: what is left to fly gets better on average.
    const old = s.hand, n = old.length;
    s.hand = s.draw.splice(-n);
    s.played.push(...old.splice(old.indexOf(Math.min(...old)), 1));
    s.draw.push(...old);
    shuffle(s.draw, random);
    while (s.hand.length < n && s.draw.length) s.hand.push(s.draw.pop()!);
  }
}

/** The house rule for a blocked ship: one card of the hand back into the pile, shuffled, and one drawn (maybe the same). */
export function swapCard(r: Race, ship: number, card: number, random: Random): void {
  const s = r.ships[ship];
  s.maySwap = false;
  s.hand.splice(s.hand.indexOf(card), 1);
  s.draw.push(card);
  shuffle(s.draw, random);
  s.hand.push(s.draw.pop()!);
}

/** The race as one ship's player knows it: no cards or secret modifiers of the others, and no order of the own pile. */
export const viewOf = (r: Race, ship: number): Race => ({ ...r, ships: r.ships.map((s, i) => (i === ship ? { ...s, hand: [...s.hand], draw: [...s.draw].sort() } : { ...s, hand: [], draw: [], pick: null, mod: s.used ? s.mod : null })) });

/** Every space a ship can reach with exactly `n` moves past the others. */
export function reachable(t: Track, taken: Uint8Array | boolean[], from: number, n: number, last: boolean, jump = false, side = -1, dock?: Option[]): Option[] {
  let layer = new Map<number, Option>([[from * 4, { to: from, crossed: false, finish: false, jumped: false, side }]]);
  let landing = new Map<number, Option>(); // jumps land a move later: the space jumped over counts
  for (let k = 0; k < n; k++) {
    const next = landing;
    landing = new Map();
    const add = (o: Option, to: number, crossed: boolean, jumped: boolean, next: Map<number, Option>) => { const key = to * 4 + (crossed ? 1 : 0) + (jumped ? 2 : 0); if (!next.has(key)) next.set(key, { to, crossed, finish: false, jumped, side: o.side }); };
    for (const o of layer.values()) {
      const s = t.spaces[o.to];
      if (s.last && last) return [{ to: -1, crossed: true, finish: true, jumped: o.jumped, side: o.side }];
      for (const to of s.next) {
        const crossed = o.crossed || s.last;
        if (!taken[to]) add(o, to, crossed, o.jumped, next);
        else if (jump && !o.jumped && k + 2 <= n) {
          const over = t.spaces[to];
          if (over.last && last) return [{ to: -1, crossed: true, finish: true, jumped: true, side: o.side }];
          for (const land of over.next) if (!taken[land]) add(o, land, crossed || over.last, true, landing);
        }
      }
    }
    layer = next;
    if (dock && k < n - 1) for (const o of layer.values()) if (t.spaces[o.to].station) dock.push(o);
  }
  return [...layer.values()];
}
/** The spaces a move passes, its end last, for the board to fly along. A jump leaves out the space jumped over. */
export function pathOf(t: Track, taken: Uint8Array | boolean[], from: number, n: number, o: Option): number[] {
  const go = (at: number, left: number, jumped: boolean, crossed: boolean): number[] | null => {
    if (at === o.to && crossed === o.crossed && jumped === o.jumped && (left === 0 || t.spaces[at].station)) return [];
    if (left <= 0) return null;
    if (o.finish && t.spaces[at].last && jumped === o.jumped) return [];
    for (const to of t.spaces[at].next) {
      const over = crossed || t.spaces[at].last;
      if (!taken[to]) { const r = go(to, left - 1, jumped, over); if (r) return [to, ...r]; }
      else if (o.jumped && !jumped && left >= 2) {
        if (o.finish && t.spaces[to].last) return [];
        for (const land of t.spaces[to].next) if (!taken[land]) { const r = go(land, left - 2, true, over || t.spaces[to].last); if (r) return [land, ...r]; }
      }
    }
    return null;
  };
  const start = o.side >= 0 ? o.side : from, way = go(start, n, false, false) ?? (o.finish ? [] : [o.to]);
  return o.side >= 0 ? [start, ...way] : way;
}
export function occupied(t: Track, r: Race, but = -1): Uint8Array {
  const o = new Uint8Array(t.spaces.length);
  r.ships.forEach((s, i) => { if (racing(s) && i !== but) o[s.space] = 1; });
  return o;
}
/** The start push a ship has now: in the first round only. */
export const pushOf = (r: Race, ship: number) => (r.round === 1 ? (r.push?.[ship] ?? 0) : 0);
/** How far a ship goes with a pick, all told. */
export function power(r: Race, ship: number, p: Pick): number {
  const more = p.mod === "slipstream" ? TUNE.slipstream : p.mod === "sidestep" ? TUNE.sidestep : p.mod === "gravity-well" ? TUNE.tow : p.mod === "brake" ? -1 : 0;
  const n = Math.max(1, p.card) + more + pushOf(r, ship);
  return r.dragged.includes(ship) && n > 0 ? Math.max(1, n - TUNE.pull) : n; // 0: a 1 with the brake on, the ship stands still (E-275)
}
/** How far it goes to an option: a jump takes a space off. */
export const reach = (r: Race, ship: number, p: Pick, o: Option) => power(r, ship, p) - (o.jumped ? TUNE.jumpCost : 0);
export function options(t: Track, r: Race, ship: number, p: Pick): Option[] {
  const s = r.ships[ship], taken = occupied(t, r, ship), n = power(r, ship, p), last = s.line === r.rules.laps;
  // Deflector Shield: a blocked ship pushes on a little, as far as the track is free.
  if (p.mod === "shield") {
    for (let k = Math.min(n - 1, TUNE.shieldMax); k > 0; k--) { const o = options(t, { ...r, dragged: [], ships: r.ships }, ship, { card: k }); if (o.length) return o; }
    return [];
  }
  const dock: Option[] | undefined = r.rules.dock === "stop" && !s.fueled ? [] : undefined;
  const all = p.mod === "sidestep" ? t.spaces[s.space].beside.filter((b) => !taken[b]).flatMap((b) => reachable(t, taken, b, n, last, false, b, dock)) : reachable(t, taken, s.space, n, last, false, -1, dock);
  if (p.mod === "hyper-jump") {
    const early: Option[] | undefined = dock && [];
    all.push(...[...reachable(t, taken, s.space, n - TUNE.jumpCost, last, true, -1, early), ...(early ?? [])].filter((o) => o.jumped));
  }
  if (!dock) return all;
  const out = [...dock, ...all];
  return s.mod === "extra-tank" && !s.used ? out : out.filter((o) => t.spaces[o.to].station || !lastChanceGone(t, r, { ...s, space: o.to, line: s.line + (o.crossed ? 1 : 0) }));
}

/** Sidestep, Emergency Brake and a blocked ship's Deflector Shield may wait until it is the ship's turn: the picks to choose between then. */
export const turnPicks = (t: Track, r: Race, ship: number): Pick[] => {
  const s = r.ships[ship], p = s.pick!;
  const blocked = () => !options(t, r, ship, p).length;
  // A blocked ship stands still anyway, and keeps its 1 and its brake.
  const may = s.mod === "sidestep" || (s.mod === "brake" && (p.card > 1 || !blocked())) || (s.mod === "shield" && blocked());
  return !p.mod && p.card > (s.mod === "shield" ? 1 : 0) && may && !s.used ? [p, { ...p, mod: s.mod! }] : [p];
};
/** All have picked: reveal, and set who moves when. */
export function reveal(t: Track, r: Race): void {
  for (const s of r.ships) s.maySwap = false; // only before the next pick
  const o = raceOrder(t, r);
  r.dragged = [];
  for (const i of o) {
    const p = r.ships[i].pick;
    if (p?.mod !== "gravity-well") continue;
    const target = p.target ?? o[0], s = r.ships[target];
    r.ships[i].used = true;
    if (s.mod !== "shield" && !r.dragged.includes(target)) r.dragged.push(target); // the shield holds all race
  }
  r.home = r.finished;
  r.queue = turnOrder(t, r);
  delete r.first;
}
/** The next ship moves to `option`, or stays put when null (blocked: the card goes back into the hand). */
export function move(t: Track, r: Race, option: Option | null): void {
  const ship = r.queue.shift()!, s = r.ships[ship], p = s.pick!;
  s.pick = null;
  if (!option) { s.blocked++; s.maySwap = r.rules.swap && s.draw.length > 0; return; }
  const before = s.line * t.lap - t.spaces[s.space].toLine;
  if (p.mod && p.mod !== "gravity-well" && (p.mod !== "hyper-jump" || option.jumped)) s.used = true;
  if (p.mod === "early-ignition") (r.first ??= []).push(ship);
  if (p.card > 0) {
    s.hand.splice(s.hand.indexOf(p.card), 1);
    s.played.push(p.card);
    while (s.draw.length && s.hand.length < 3) s.hand.push(s.draw.pop()!);
  }
  s.moves++;
  // Everybody who crosses the line in the same round shares the place (E-249).
  if (option.finish) { r.finished++; s.place = (r.home ?? 0) + 1; s.line++; return; }
  const ahead = t.toStation[s.space] !== Infinity; // the station still lay ahead in this lap
  s.space = option.to;
  if (option.crossed) s.line++;
  s.wasted += Math.max(0, reach(r, ship, p, option) - (s.line * t.lap - t.spaces[s.space].toLine - before));
  if (t.spaces[s.space].station) s.fueled = true;
  // Where used modifiers are replaced, the spare tank opens as soon as the station is behind, so that nobody is stuck with it (E-272).
  if (r.rules.replenish && s.mod === "extra-tank" && !s.used && !t.spaces[s.space].station && ahead && (option.crossed || t.toStation[s.space] === Infinity)) s.used = s.fueled = true;
  // The last chance to refuel is gone: the spare tank opens by itself, any other ship drifts out.
  if (!s.fueled && lastChanceGone(t, r, s)) {
    if (s.mod === "extra-tank" && !s.used) s.used = s.fueled = true;
    else s.place = -1;
  }
}
export const lastChanceGone = (t: Track, r: Race, s: Ship) => s.line >= r.rules.laps || (s.line === r.rules.laps - 1 && !t.spaces[s.space].station && t.toStation[s.space] === Infinity);
/** After the last move of a round. Returns true when the race is over. */
export function endRound(t: Track, r: Race, random: Random): boolean {
  r.round++;
  r.dragged = [];
  for (const s of r.ships) if (racing(s) && !r.rules.thrusters && !s.hand.length) s.place = -1;
  const left = r.ships.filter(racing);
  if (left.length <= 1) { for (const s of left) s.place = ++r.finished; return true; }
  if (r.rules.replenish) for (const s of r.ships) if (racing(s) && s.mod && s.used) {
    // Another one than the one just used, and no spare tank for a ship that needs none.
    const may = MODS.filter((m) => m !== s.mod && !(m === "extra-tank" && s.fueled));
    s.renewed = { from: s.mod, n: (s.renewed?.n ?? 0) + 1 };
    s.mod = may[Math.floor(random() * may.length)];
    s.used = false;
  }
  tidyLeader(t, r, random);
  return false;
}
/** A leader with nothing but 6s changes one of them. */
function tidyLeader(t: Track, r: Race, random: Random): void {
  for (const i of leaders(t, r)) {
    const s = r.ships[i];
    if (!s.hand.length || s.hand.some((c) => c < 6)) continue;
    const k = s.draw.findIndex((c) => c < 6);
    if (k >= 0) { [s.hand[0], s.draw[k]] = [s.draw[k], s.hand[0]]; shuffle(s.draw, random); }
  }
}
const POINTS: Record<number, number[]> = { 7: [8, 6, 5, 4, 3, 2, 1], 8: [10, 8, 6, 5, 4, 3, 2, 1] };
export const pointsFor = (place: number, ships: number) => (place < 1 ? 0 : ((POINTS[ships] ?? [6, 4, 3, 2, 1, 0])[place - 1] ?? 0));
/** The fuel gauge, 0 to 1: a first tank is empty at the station's last allowed pass. */
export function gauge(t: Track, r: Race, s: Ship): number {
  if (s.fueled) return 1;
  const end = r.rules.laps - 1 + t.exit, start = t.spaces[t.grid[t.grid.length - 1]].at;
  return Math.max(0, Math.min(1, (end - progress(t, s)) / (end - start)));
}
