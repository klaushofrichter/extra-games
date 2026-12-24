// Orbit Burn: thousands of races between AI players, for tuning the maps, the decks and the modifiers.
//   node scripts/orbit-burn-sim.ts [races per row] [maps|dock|swap|order|spare|styles|mods|dealt|all] [map 0-5: each map, then the same the other way round]
import { choosePick, chooseTurn, STYLES, swapFirst, useFirst, type Style } from "../games/orbit-burn/ai/agent.ts";
import { cardsFor, endRound, MODS, move, pointsFor, reveal, startRace, swapCard, useNow, viewOf, type Mod, type Race, type Rules } from "../games/orbit-burn/engine/race.ts";
import { buildTrack, mapOf, MAPS, type Track } from "../games/orbit-burn/engine/track.ts";

export function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
export function race(t: Track, rules: Rules, styles: Style[], mods: (Mod | null)[], seed: number) {
  const random = rng(seed), grid = styles.map((_, i) => i);
  for (let i = grid.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [grid[i], grid[j]] = [grid[j], grid[i]]; }
  const r = startRace(t, rules, mods, random, grid);
  let over = false, lead = -1, changes = 0, swaps = 0, dry = new Set<number>();
  while (!over && r.round < 300) {
    r.ships.forEach((s, i) => {
      if (s.place) return;
      let v = viewOf(r, i);
      const c = swapFirst(t, v, i);
      if (c !== null) { swapCard(r, i, c, random); swaps++; v = viewOf(r, i); }
      const u = useFirst(t, v, i);
      if (u) { useNow(r, i, u.mod, random, u.give); v = viewOf(r, i); }
      if (!s.hand.length) dry.add(i);
      s.pick = choosePick(t, v, i, styles[i], random);
    });
    reveal(t, r);
    while (r.queue.length) {
      const i = r.queue[0], v = viewOf(r, i);
      v.ships[i].pick = r.ships[i].pick;
      const { pick, option } = chooseTurn(t, v, i, styles[i]);
      r.ships[i].pick = pick;
      move(t, r, option);
    }
    over = endRound(t, r, random);
    const first = r.ships.reduce((b, s, i) => (s.place === 0 && (b < 0 || s.line + t.spaces[s.space].at > r.ships[b].line + t.spaces[r.ships[b].space].at) ? i : b), -1);
    if (r.finished === 0 && first !== lead) { if (lead >= 0) changes++; lead = first; }
  }
  return { r, grid, changes, dry, swaps };
}
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
const N = Number(process.argv[2] ?? 1000), S = STYLES;

function summary(t: Track, rules: Rules, n: number, players = t.ships, mods = false, style = S.steady) {
  let swaps = 0, rounds = 0, blocked = 0, moves = 0, drift = 0, dry = 0, changes = 0, left = 0, ships = 0; const pole = Array(players).fill(0);
  for (let k = 0; k < n; k++) {
    const rand = rng(k + 7), m = Array.from({ length: players }, () => (mods ? MODS[Math.floor(rand() * MODS.length)] : null)), x = race(t, rules, Array(players).fill(style), m, k * 7919 + 1);
    rounds += x.r.round - 1; changes += x.changes; swaps += x.swaps; dry += x.dry.size;
    x.r.ships.forEach((s, i) => { ships++; blocked += s.blocked; moves += s.moves; if (s.place < 0) drift++; left += s.hand.length + s.draw.length; if (s.place === 1) pole[x.grid.indexOf(i)]++; });
  }
  return { rounds: (rounds / n).toFixed(1), blocked: pct(blocked, blocked + moves), swaps: (swaps / n).toFixed(1), outOfRace: pct(drift, ships), ranDry: pct(dry, ships), leadChanges: (changes / n).toFixed(1), cardsLeft: (left / ships).toFixed(1), winByGrid: pole.map((p) => Math.round((100 * p) / n)).join("/") };
}
/** The strongest AI player found so far (E-242): blocks more and saves cards a little more than the game's Normal. */
export const STRONG: Style = { ...S.steady, block: 2.2, thrift: 0.35, tries: 12 };
export interface Dealt { n: number; wins: number; points: number; used: number }
/**
 * Races as a table plays them with modifiers dealt: every ship has a different one, and a ship for which `back` says so
 * gives it back once for one that nobody has. What each modifier (as raced with) and each place on the grid brought.
 */
export function dealt(t: Track, rules: Rules, styles: Style[], n: number, back: (mod: Mod, ship: number) => boolean = () => false, from = 0) {
  const zero = (): Dealt => ({ n: 0, wins: 0, points: 0, used: 0 }), mods = Object.fromEntries(MODS.map((m) => [m, zero()])) as Record<Mod, Dealt>;
  const grid = styles.map(zero), ships = styles.map(zero);
  for (let k = from; k < from + n; k++) {
    const random = rng(k * 104729 + 11), pile = [...MODS];
    for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
    const has = pile.splice(0, styles.length);
    has.forEach((m, i) => { if (back(m, i)) { has[i] = pile.splice(Math.floor(random() * pile.length), 1)[0]; pile.push(m); } });
    const x = race(t, rules, styles, has, k * 7919 + 1);
    const shared = x.r.ships.filter((s) => s.place === 1).length; // a shared win is a share of one
    x.r.ships.forEach((s, i) => { for (const d of [mods[has[i]], grid[x.grid.indexOf(i)], ships[i]]) { d.n++; if (s.place === 1) d.wins += 1 / shared; d.points += pointsFor(s.place, styles.length); if (s.used) d.used++; } });
  }
  return { mods, grid, ships };
}
if (process.argv[1]?.endsWith("orbit-burn-sim.ts")) {
  const tracks = MAPS.flatMap((m) => [m, mapOf(`${m.id}-ccw`)]).map((m) => buildTrack(m)).filter((_, i) => !process.argv[4] || i === Number(process.argv[4])), only = process.argv[3] ?? "all";
  const base = (t: Track, laps = 3, spare = 0.15): Rules => ({ laps, cards: cardsFor(t, laps, spare), thrusters: true, order: "leader", dock: "stop", swap: false, push: true });
  if (only === "all" || only === "maps") {
    console.log("Maps, by laps");
    console.table(tracks.flatMap((t) => [2, 3, 4].map((laps) => ({ map: t.id, lap: t.lap, detour: t.detour, laps, cards: base(t, laps).cards, ...summary(t, base(t, laps), N) }))));
  }
  if (only === "all" || only === "dock") {
    console.log("Docking at the station");
    console.table(tracks.flatMap((t) => [2, 3].flatMap((laps) => (["exact", "stop"] as const).map((dock) => ({ map: t.id, laps, dock, ...summary(t, { ...base(t, laps), dock }, N) })))));
  }
  if (only === "all" || only === "swap") {
    console.log("A blocked ship may swap a card");
    console.table(tracks.flatMap((t) => [false, true].map((swap) => ({ map: t.id, swap, ...summary(t, { ...base(t), swap }, N) }))));
  }
  if (only === "all" || only === "order") {
    console.log("Who moves first");
    console.table(tracks.flatMap((t) => (["leader", "last"] as const).map((order) => ({ map: t.id, order, ...summary(t, { ...base(t), order }, N) }))));
  }
  if (only === "all" || only === "spare") {
    console.log("Spare cards");
    console.table(tracks.flatMap((t) => ["steady", "casual"].flatMap((style) => [0, 0.05, 0.15, 0.25].map((spare) => ({ map: t.id, style, spare, cards: base(t, 3, spare).cards, ...summary(t, base(t, 3, spare), N, t.ships, false, S[style]) })))));
  }
  if (only === "all" || only === "styles") {
    console.log("One ship with another style among steady ones: wins, and average points (a fair share in brackets)");
    console.table(tracks.map((t) => { const row: Record<string, string> = { map: t.id, fair: pct(1, t.ships) };
      for (const [name, st] of Object.entries(S)) { let w = 0, p = 0; for (let k = 0; k < N; k++) { const x = race(t, base(t), [st, ...Array(t.ships - 1).fill(S.steady)], Array(t.ships).fill(null), k * 7919 + 3); if (x.r.ships[0].place === 1) w++; p += pointsFor(x.r.ships[0].place, t.ships); } row[name] = `${pct(w, N)} ${(p / N).toFixed(2)}`; } return row; }));
  }
  if (only === "all" || only === "dealt") {
    console.log("Four of the strongest AI players, each dealt another modifier: wins (a fair share is 25 %)");
    for (const laps of [2, 3, 4]) console.table(tracks.map((t) => { const x = dealt(t, base(t, laps), Array(4).fill(STRONG), N); return { map: t.id, laps, ...Object.fromEntries(Object.entries(x.mods).map(([m, d]) => [m, pct(d.wins, d.n)])), grid: x.grid.map((d) => Math.round((100 * d.wins) / d.n)).join("/") }; }));
  }
  if (only === "all" || only === "mods") {
    console.log("One ship with a modifier among ships without: wins, and how often it was used");
    const half = process.argv[5];
    console.table([null, ...MODS].filter((_, i) => !half || (i % 2) === Number(half)).map((mod) => { const row: Record<string, string> = { modifier: mod ?? "none" };
      for (const t of tracks) { let w = 0, u = 0; for (let k = 0; k < N; k++) { const others = mod === "shield" ? ["gravity-well", "gravity-well"] as Mod[] : []; const x = race(t, base(t), Array(t.ships).fill(S.steady), [mod, ...Array.from({ length: t.ships - 1 }, (_, i) => others[i] ?? null)], k * 7919 + 5); if (x.r.ships[0].place === 1) w++; if (x.r.ships[0].used) u++; } row[t.id] = `${pct(w, N)} (${pct(u, N)})`; } return row; }));
  }
}
export type { Race };
