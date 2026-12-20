// Nebula Express simulations (E-121, E-122): whole games of AI players on games-service's runtime, the one a table runs,
// through the real rules and each seat's own view (the runtime asks the game's ai() with view(seat), as a table does).
// For comparing the AI players' characters and levels, tuning the game's numbers, and finding odd games.
//
//   npm run sim:nebula -- --players 4 --games 500 [--map auto|pocket|ring|spiral] [--length short|standard|long]
//                         [--no-events] [--no-modules] [--toll 2] [--ai hard:baron,easy,…] [--orders]
//                         [--timeouts 0.1] [--change 0.1] [--seed 1] [--json out.json]
//   npm run sim:nebula -- --players 4 --replay 12 [same options]     one game by its seed, round by round
//
// --ai lists the AI players around the table (level:character, or just one of them; the list repeats to fill the
// seats); each game turns it one seat further. With --orders the list is a pool: the game with seed S seats the
// ((S - 1) mod P)-th of all P distinct orders of it (every AI in every seat, every pair at every distance, as
// Copper Pipes' E-118). --timeouts p: each round a share p of the seats never locks in, so the time per round runs out
// and the table plays their selection or Recruit; --change p: a share p of Lock ins is taken back (the quiet `unlock`)
// and made again. Game seed S is the same game whenever it is played with the same options.
//
// Prints per AI player: seats, win rate with a 95 % Wilson interval (a shared win counts as a share), % of par, average
// Smiles and their sources, place, deliveries, trip length, tolls paid and earned, lanes, clashes, modules, the order
// mix and decision times; per game: rounds, how it ended, ties, the first beacon holder's win rate, tolls as a share
// of all ¢ earned; and every problem (a refused order, an AI that never locks in, a stall, a crash, a log that does
// not replay). Exits 1 on any problem.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import type { Manifest } from "../.games-service/packages/protocol/src/index.ts";
import { CHARACTER_NAMES, LEVEL_NAMES } from "../games/nebula-express/ai/agent.ts";
import { tableOrder } from "../games/nebula-express/engine/game.ts";

export interface SimOptions {
  players: number;
  games: number;
  map?: string;
  length?: string;
  events?: boolean;
  modules?: boolean;
  toll?: number;
  ai?: string[];
  orders?: boolean;
  timeouts?: number;
  change?: number;
  seed?: number;
  /** The seats' edges, if not the layout's first seats (E-180: three players at other seats, e.g. south, north, east). */
  edges?: string[];
}
export interface GameFacts {
  seed: number;
  agents: string[];
  share: number[];
  smiles: number[];
  place: number[];
  delivered: number[];
  trip: number[];
  fares: number[];
  traits: number[];
  own: number[];
  endBonus: number[];
  tollsIn: number[];
  tollsOut: number[];
  earned: number[];
  lanes: number[];
  clashWon: number[];
  clashLost: number[];
  modules: string[][];
  orders: Record<string, number>[];
  rounds: number;
  ending: string;
  first: number;
  winners: number;
  map: string;
  awards: string[];
  ms: number[];
  decisions: number[];
}
export interface SimResult {
  games: GameFacts[];
  problems: string[];
}

export function parseAgent(s: string): { level: string; character: string; label: string } {
  let level = "normal",
    character = "tycoon";
  for (const part of s.split(":").map((x) => x.trim().toLowerCase())) {
    if (LEVEL_NAMES.includes(part)) level = part;
    else if (CHARACTER_NAMES.includes(part)) character = part;
    else throw new Error(`unknown AI "${s}": levels ${LEVEL_NAMES.join(", ")}; characters ${CHARACTER_NAMES.join(", ")}`);
  }
  return { level, character, label: `${level}:${character}` };
}

const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"];
/** The table's seat layout for n players: the smallest that seats them. */
export const layoutOf = (n: number) => (n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as SeatLayout;
/** n AI players around the table, in the layout's first seats, or on the given edges (in seat-number order). */
export function tableSeats(n: number, on?: string[]): SeatInfo[] {
  const edges = (on ?? seatEdges(layoutOf(n))) as SeatInfo["edge"][];
  return Array.from({ length: n }, (_, i) => ({ seat: i, playerId: `p${i}`, name: NAMES[i], kind: "ai" as const, edge: edges[i] }));
}

/** Every distinct sequence of n items drawn from the pool (repeated to fill n when shorter), in a fixed order. */
export function allOrders(pool: string[], n: number): string[][] {
  const full = [...pool];
  while (full.length < n) full.push(...pool);
  const kinds = [...new Set(full)];
  const left = kinds.map((k) => full.filter((x) => x === k).length);
  const out: string[][] = [];
  const seq: string[] = [];
  const step = () => {
    if (seq.length === n) return void out.push([...seq]);
    kinds.forEach((k, i) => {
      if (!left[i]) return;
      left[i]--;
      seq.push(k);
      step();
      seq.pop();
      left[i]++;
    });
  };
  step();
  return out;
}
const ordersCache = new Map<string, string[][]>();
export function orderFor(pool: string[], n: number, seed: number): string[] {
  const key = `${n}|${pool.join(",")}`;
  if (!ordersCache.has(key)) ordersCache.set(key, allOrders(pool, n));
  const all = ordersCache.get(key)!;
  // A stride coprime to the number of orders spreads any run of seeds over all of them (2520 orders at 8 players).
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const k = gcd(1009, all.length) === 1 ? 1009 : 1;
  return all[(((seed - 1) * k) % all.length + all.length) % all.length];
}
export function placesOf(values: number[]): number[] {
  return values.map((v) => values.filter((w) => w > v).length + (values.filter((w) => w === v).length + 1) / 2);
}

export function settingsOf(game: { manifest: Manifest }, o: SimOptions) {
  return settingsWithDefaults(game.manifest, {
    map: o.map ?? "auto",
    length: o.length ?? "standard",
    events: o.events !== false,
    modules: o.modules !== false,
    toll: String(o.toll ?? 1),
    roundSeconds: o.timeouts ? "30" : "0",
  });
}

/** One game: its runtime and its facts, or problems. */
export function playGame(game: { manifest: Manifest; def: GameDefinition<any> }, o: SimOptions, seed: number, rotate: number, trace?: (line: string) => void) {
  const seats = tableSeats(o.players, o.edges);
  const order = tableOrder(seats);
  const pool = o.ai?.length ? o.ai : ["normal:tycoon"];
  const lineup = (o.orders ? orderFor(pool, o.players, seed) : pool).map(parseAgent);
  const agentAt = (pos: number) => lineup[(pos + (o.orders ? 0 : rotate)) % lineup.length];
  const aiOptions: Record<number, Record<string, unknown>> = {};
  const agents: string[] = [];
  order.forEach((seat, pos) => {
    const a = agentAt(pos);
    aiOptions[seat] = { level: a.level, character: a.character };
    agents[seat] = a.label;
  });
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsOf(game, o), seats, clock, { simulation: true, aiOptions });
  const rngs = seats.map((s) => createRng((seed * 7919 + s.seat * 104729 + 1) >>> 0));
  const chaos = createRng((seed * 31337 + 7) >>> 0);
  const problems: string[] = [];
  const ms = seats.map(() => 0),
    decisions = seats.map(() => 0);
  let steps = 0;
  let silent = new Set<number>();
  let silentRound = -1;
  try {
    while (!rt.over) {
      if (++steps > 4000) {
        problems.push(`seed ${seed}: no end after ${steps} steps (a stall)`);
        break;
      }
      const st = rt.state as { phase: string; round: number; locked: Record<number, unknown> };
      if (st.phase !== "orders") {
        if (!clock.advance()) {
          problems.push(`seed ${seed}: waiting with no timer (a stall)`);
          break;
        }
        continue;
      }
      if (silentRound !== st.round) {
        silentRound = st.round;
        silent = new Set(o.timeouts ? seats.filter(() => chaos() < o.timeouts!).map((s) => s.seat) : []);
      }
      let acted = false;
      for (const s of seats) {
        const now = rt.state as typeof st;
        if (rt.over || now.phase !== "orders" || now.round !== st.round) break;
        const t0 = performance.now();
        const m = rt.aiIntent(s.seat, rngs[s.seat]);
        const took = performance.now() - t0;
        if (now.locked[s.seat]) {
          if (m) problems.push(`seed ${seed}: ${agents[s.seat]} moved after locking in`);
          continue;
        }
        ms[s.seat] += took;
        decisions[s.seat]++;
        if (!m) {
          problems.push(`seed ${seed}: ${agents[s.seat]} has no order in round ${st.round} (a deadlock)`);
          continue;
        }
        if (silent.has(s.seat)) continue;
        const r = rt.submit(s.seat, m, "ai");
        if (!r.ok) {
          problems.push(`seed ${seed}: ${agents[s.seat]}'s order was refused: ${r.reason} (${JSON.stringify(m)})`);
          continue;
        }
        acted = true;
        trace?.(`  round ${st.round}: ${NAMES[s.seat]} (${agents[s.seat]}) ${JSON.stringify((m.payload as any).order)}`);
        // Take the Lock in back now and then, and lock in again (the quiet unlock, then a fresh decision).
        const after = rt.state as typeof st;
        if (o.change && after.phase === "orders" && after.locked[s.seat] && chaos() < o.change) {
          const u = rt.submit(s.seat, { name: "unlock", payload: { round: after.round } }, "ai");
          if (!u.ok) problems.push(`seed ${seed}: unlock refused: ${u.reason}`);
          const m2 = rt.aiIntent(s.seat, rngs[s.seat]);
          if (!m2) problems.push(`seed ${seed}: no order after unlocking`);
          else if (!rt.submit(s.seat, m2, "ai").ok) problems.push(`seed ${seed}: the order after unlocking was refused`);
        }
      }
      const now = rt.state as typeof st;
      if (!rt.over && now.phase === "orders" && now.round === st.round && !acted) {
        if (!silent.size || !clock.advance()) {
          problems.push(`seed ${seed}: round ${st.round} does not move on (a deadlock)`);
          break;
        }
      }
      if (problems.length > 20) break;
    }
  } catch (e) {
    problems.push(`seed ${seed}: crashed: ${(e as Error).stack ?? e}`);
  }
  if (!rt.over) return { rt, problems: problems.length ? problems : [`seed ${seed}: did not end`] };
  const end = rt.log.at(-1) as { stateHash?: string };
  if (replay(game.manifest, game.def, rt.log) !== end.stateHash) problems.push(`seed ${seed}: the log does not replay to the same state`);
  const s = rt.state as any;
  const co = (x: number) => s.companies[x];
  const winners = s.winners as number[];
  const facts: GameFacts = {
    seed,
    agents,
    share: seats.map((x) => (winners.includes(x.seat) ? 1 / winners.length : 0)),
    smiles: seats.map((x) => co(x.seat).smiles),
    place: placesOf(seats.map((x) => co(x.seat).smiles)),
    delivered: seats.map((x) => co(x.seat).delivered.length),
    trip: seats.map((x) => {
      const d = co(x.seat).delivered as number[];
      return d.length ? d.reduce((a, id) => a + s.cards[id].d, 0) / d.length : 0;
    }),
    fares: seats.map((x) => co(x.seat).stats.fares),
    traits: seats.map((x) => co(x.seat).stats.traits),
    own: seats.map((x) => co(x.seat).stats.ownSmiles),
    endBonus: seats.map((x) => (co(x.seat).final ? co(x.seat).final.credits + co(x.seat).final.grand - co(x.seat).final.penalty : 0)),
    tollsIn: seats.map((x) => co(x.seat).stats.tollsIn),
    tollsOut: seats.map((x) => co(x.seat).stats.tollsOut),
    earned: seats.map((x) => co(x.seat).stats.earned),
    lanes: seats.map((x) => co(x.seat).stats.lanes),
    clashWon: seats.map((x) => co(x.seat).stats.clashWon),
    clashLost: seats.map((x) => co(x.seat).stats.clashLost),
    modules: seats.map((x) => co(x.seat).modules),
    orders: seats.map((x) => co(x.seat).stats.orders),
    rounds: s.round,
    ending: s.ending,
    first: s.firstBeacon,
    winners: winners.length,
    map: s.map,
    awards: ((game.def.isOver(s) as { awards?: { id: string }[] } | null)?.awards ?? []).map((a) => a.id),
    ms,
    decisions,
  };
  return { rt, facts, problems };
}

export function simulate(game: { manifest: Manifest; def: GameDefinition<any> }, o: SimOptions): SimResult {
  const out: SimResult = { games: [], problems: [] };
  const seed0 = o.seed ?? 1;
  for (let k = 0; k < o.games; k++) {
    const r = playGame(game, o, seed0 + k, k);
    out.problems.push(...r.problems);
    if (r.facts) out.games.push(r.facts);
  }
  return out;
}

export function wilson(w: number, n: number) {
  const p = n ? w / n : 0;
  const z = 1.96,
    d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { rate: p, low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

export interface AgentRow {
  agent: string;
  seats: number;
  wins: number;
  rate: number;
  low: number;
  high: number;
  par: number;
  smiles: number;
  place: number;
  delivered: number;
  trip: number;
  fares: number;
  traits: number;
  own: number;
  endBonus: number;
  tollsIn: number;
  tollsOut: number;
  lanes: number;
  clashLost: number;
  orders: Record<string, number>;
  modules: Record<string, number>;
  ms: number;
}
export function summarise(r: SimResult): AgentRow[] {
  const by = new Map<string, any>();
  for (const g of r.games)
    g.agents.forEach((a, seat) => {
      const e = by.get(a) ?? { n: 0, w: 0, par: 0, smiles: 0, place: 0, delivered: 0, trip: 0, fares: 0, traits: 0, own: 0, endBonus: 0, tollsIn: 0, tollsOut: 0, lanes: 0, clashLost: 0, orders: {}, modules: {}, ms: 0, dec: 0 };
      e.n++;
      e.w += g.share[seat];
      e.par += 1 / g.agents.length;
      for (const k of ["smiles", "place", "delivered", "trip", "fares", "traits", "own", "endBonus", "tollsIn", "tollsOut", "lanes", "clashLost"] as const) e[k] += (g as any)[k][seat];
      for (const [k, v] of Object.entries(g.orders[seat])) e.orders[k] = (e.orders[k] ?? 0) + v;
      for (const m of g.modules[seat]) e.modules[m] = (e.modules[m] ?? 0) + 1;
      e.ms += g.ms[seat];
      e.dec += g.decisions[seat];
      by.set(a, e);
    });
  return [...by.entries()]
    .map(([agent, e]) => {
      const wl = wilson(e.w, e.n);
      const avg = (k: string) => e[k] / e.n;
      return { agent, seats: e.n, wins: e.w, ...wl, par: e.par / e.n, smiles: avg("smiles"), place: avg("place"), delivered: avg("delivered"), trip: avg("trip"), fares: avg("fares"), traits: avg("traits"), own: avg("own"), endBonus: avg("endBonus"), tollsIn: avg("tollsIn"), tollsOut: avg("tollsOut"), lanes: avg("lanes"), clashLost: avg("clashLost"), orders: e.orders, modules: e.modules, ms: e.ms / Math.max(1, e.dec) };
    })
    .sort((a, b) => b.rate - a.rate);
}
export function gameStats(r: SimResult) {
  const g = r.games;
  const n = g.length || 1;
  const sum = (f: (x: GameFacts) => number) => g.reduce((a, x) => a + f(x), 0);
  const firstShare = sum((x) => x.share[x.first]) / n;
  const par = sum((x) => 1 / x.agents.length) / n;
  const endings: Record<string, number> = {};
  for (const x of g) endings[x.ending] = (endings[x.ending] ?? 0) + 1;
  const tolls = sum((x) => x.tollsIn.reduce((a, b) => a + b, 0)),
    earned = sum((x) => x.earned.reduce((a, b) => a + b, 0));
  const orders: Record<string, number> = {};
  for (const x of g) for (const o of x.orders) for (const [k, v] of Object.entries(o)) orders[k] = (orders[k] ?? 0) + v;
  const totalOrders = Object.values(orders).reduce((a, b) => a + b, 0) || 1;
  const clashes = sum((x) => x.clashLost.reduce((a, b) => a + b, 0)) / Math.max(1, sum((x) => x.rounds));
  const delivered = sum((x) => x.delivered.reduce((a, b) => a + b, 0)) / Math.max(1, sum((x) => x.agents.length));
  const penalty = 0;
  return {
    games: g.length,
    rounds: sum((x) => x.rounds) / n,
    endings: Object.fromEntries(Object.entries(endings).map(([k, v]) => [k, v / n])),
    ties: g.filter((x) => x.winners > 1).length / n,
    first: { share: firstShare, par, ofPar: firstShare / par, ...wilson(sum((x) => x.share[x.first]), n) },
    tollShare: earned ? tolls / earned : 0,
    orderMix: Object.fromEntries(Object.entries(orders).map(([k, v]) => [k, v / totalOrders])),
    clashesPerRound: clashes,
    delivered,
    smiles: sum((x) => x.smiles.reduce((a, b) => a + b, 0)) / Math.max(1, sum((x) => x.agents.length)),
    penalty,
  };
}

export function report(o: SimOptions, r: SimResult, ms: number): string {
  const lines: string[] = [];
  const pct = (x: number) => `${(100 * x).toFixed(1)} %`;
  const gs = gameStats(r);
  lines.push(`${r.games.length} games, ${o.players} players, map ${o.map ?? "auto"}, ${o.length ?? "standard"}${o.events === false ? ", no events" : ""}${o.modules === false ? ", no modules" : ""}${o.toll === 2 ? ", toll 2" : ""}, seeds ${o.seed ?? 1}–${(o.seed ?? 1) + o.games - 1}, ${(ms / 1000).toFixed(1)} s`);
  lines.push("");
  lines.push(`${"AI player".padEnd(17)}${"seats".padStart(6)}${"win".padStart(8)}${"95 %".padStart(14)}${"of par".padStart(8)}${"Smiles".padStart(8)}${"place".padStart(6)}${"deliv".padStart(6)}${"trip".padStart(5)}${"fare".padStart(6)}${"trait".padStart(6)}${"own".padStart(5)}${"end".padStart(5)}${"tollIn".padStart(7)}${"tollOut".padStart(8)}${"lanes".padStart(6)}${"lost".padStart(5)}${"ms".padStart(6)}  orders: fly build recruit refit`);
  for (const a of summarise(r)) {
    const tot = Object.values(a.orders).reduce((x, y) => x + y, 0) || 1;
    lines.push(
      `${a.agent.padEnd(17)}${String(a.seats).padStart(6)}${pct(a.rate).padStart(8)}${`${(100 * a.low).toFixed(1)}–${(100 * a.high).toFixed(1)}`.padStart(14)}${`${Math.round((100 * a.rate) / a.par)} %`.padStart(8)}${a.smiles.toFixed(1).padStart(8)}${a.place.toFixed(2).padStart(6)}${a.delivered.toFixed(1).padStart(6)}${a.trip.toFixed(1).padStart(5)}${a.fares.toFixed(1).padStart(6)}${a.traits.toFixed(1).padStart(6)}${a.own.toFixed(1).padStart(5)}${a.endBonus.toFixed(1).padStart(5)}${a.tollsIn.toFixed(1).padStart(7)}${a.tollsOut.toFixed(1).padStart(8)}${a.lanes.toFixed(1).padStart(6)}${a.clashLost.toFixed(2).padStart(5)}${a.ms.toFixed(1).padStart(6)}  ${["fly", "build", "recruit", "refit"].map((k) => String(Math.round((100 * (a.orders[k] ?? 0)) / tot))).join("/")}`,
    );
  }
  lines.push("");
  lines.push(`rounds ${gs.rounds.toFixed(1)}; ended by ${Object.entries(gs.endings).map(([k, v]) => `${k} ${pct(v)}`).join(", ")}; ties ${pct(gs.ties)}`);
  lines.push(`first beacon holder wins ${pct(gs.first.share)} (par ${pct(gs.first.par)}, ${Math.round(100 * gs.first.ofPar)} % of par)`);
  lines.push(`tolls ${pct(gs.tollShare)} of all ¢ earned; clashes lost per round ${gs.clashesPerRound.toFixed(2)}; deliveries per company ${gs.delivered.toFixed(1)}; Smiles per company ${gs.smiles.toFixed(1)}`);
  lines.push(`orders: ${Object.entries(gs.orderMix).map(([k, v]) => `${k} ${pct(v)}`).join(", ")}`);
  const awards: Record<string, number> = {};
  for (const x of r.games) for (const a of x.awards) awards[a] = (awards[a] ?? 0) + 1;
  lines.push(`awards (share of games): ${Object.entries(awards).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n / r.games.length)}`).join(", ")}`);
  lines.push(r.problems.length ? `\n${r.problems.length} problems:\n${r.problems.slice(0, 20).map((p) => `  ${p}`).join("\n")}` : "no problems: every order legal, every game ended and replayed exactly");
  return lines.join("\n");
}

export function arg(args: string[], k: string) {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
}
export function optionsFrom(args: string[]): SimOptions {
  return {
    players: Number(arg(args, "--players") ?? 4),
    games: Number(arg(args, "--games") ?? 200),
    map: arg(args, "--map") ?? "auto",
    length: arg(args, "--length") ?? "standard",
    events: !args.includes("--no-events"),
    modules: !args.includes("--no-modules"),
    toll: Number(arg(args, "--toll") ?? 1),
    ai: (arg(args, "--ai") ?? "normal:tycoon,normal:guide,normal:baron,normal:explorer,normal:shuttle").split(","),
    orders: args.includes("--orders"),
    timeouts: Number(arg(args, "--timeouts") ?? 0),
    change: Number(arg(args, "--change") ?? 0),
    seed: Number(arg(args, "--seed") ?? 1),
  };
}
export async function loadNebula() {
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  return (await loadGames(join(import.meta.dirname, "..", "games"))).get("nebula-express")!;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const game = await loadNebula();
  const o = optionsFrom(args);
  const one = arg(args, "--replay");
  if (one !== undefined) {
    const seed = Number(one);
    const k = seed - (o.seed ?? 1);
    const lines: string[] = [];
    const { rt, facts, problems } = playGame(game, o, seed, ((k % o.ai!.length) + o.ai!.length) % o.ai!.length, (l) => lines.push(l));
    console.log(`game ${seed}: ${facts?.agents.map((a, i) => `${NAMES[i]} ${a}`).join(", ")}`);
    console.log(lines.join("\n"));
    console.log((rt.summary as any)?.text ?? "not over");
    if (problems.length) console.log(problems.join("\n"));
    process.exit(problems.length ? 1 : 0);
  }
  const t0 = Date.now();
  const r = simulate(game, o);
  console.log(report(o, r, Date.now() - t0));
  const json = arg(args, "--json");
  if (json) writeFileSync(json, JSON.stringify({ options: o, ms: Date.now() - t0, ...r }));
  process.exit(r.problems.length ? 1 : 0);
}
