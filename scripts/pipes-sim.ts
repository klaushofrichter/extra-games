// Copper Pipes simulations (E-087): whole games of AI players on games-service's runtime, the one a table runs, through
// the real rules and each seat's own view (the runtime asks the game's ai() with view(seat), as a table does). For
// comparing the AI players' characters and levels, and for finding odd games.
//
//   npm run sim -- --players 4 --games 2000 [--mode scoring|survival] [--teams] [--no-boiler] [--hand 2]
//                  [--ai hard:cautious,easy:saboteur,…] [--seed 1] [--json out.json]
//   npm run sim -- --players 4 --replay 1234 [same options]      one game by its seed, move by move
//
// --ai lists the AI players around the table (level:character, or just a level or a character; the list repeats to
// fill the seats). Each game turns the list one seat further, so every AI plays from every seat and turn position.
// With --teams, partners sit half the table apart: "hard,easy" at four seats is a Hard team against an Easy team.
// The game with seed S is the same game whenever it is played with the same options (--replay S plays it again).
//
// Prints, per AI player (level:character): games, win rate with a 95 % interval (a shared win counts as a share), the
// par (one in the number of sides), average score and pipe length, how its fronts ended (running at the end, vented,
// burst, sealed); game length in fittings; and every problem: a move the rules refused, an AI with no move on its
// turn, a game that stalled or ran too long, a crash, or a game that does not replay to the same state. Exits 1 on
// any problem.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import type { Manifest } from "../.games-service/packages/protocol/src/index.ts";
import { CHARACTER_NAMES, LEVEL_NAMES } from "../games/copper-pipes/ai/agent.ts";
import { kindOf } from "../games/copper-pipes/pipes.ts";

export interface SimOptions {
  players: number;
  games: number;
  mode?: "scoring" | "survival";
  teams?: boolean;
  /** The Boiler in the middle (default on; E-094). */
  boiler?: boolean;
  /** Fittings in each hand, 3 (default) or 2 (E-094). */
  hand?: number;
  /** AI players around the table, "level:character"; repeated to fill the seats. */
  ai?: string[];
  seed?: number;
  /** Called after every move with the runtime (for statistics during play, e.g. scripts/pipes-scale.ts). */
  onStep?: (rt: GameRuntime) => void;
}
export interface GameFacts {
  seed: number;
  /** The AI player in each seat, by seat number. */
  agents: string[];
  /** Each seat's share of the win (1 / winning sides, 0 for a loss). */
  share: number[];
  score: number[];
  len: number[];
  end: string[];
  fittings: number;
  sides: number;
  ending: string;
  /** The awards given at the end (ids). */
  awards: string[];
}
export interface SimResult {
  games: GameFacts[];
  problems: string[];
}

/** "hard:saboteur", "hard", "saboteur" → { level, character } (Normal and Cautious by default). */
export function parseAgent(s: string): { level: string; character: string; label: string } {
  let level = "normal",
    character = "cautious";
  for (const part of s.split(":").map((x) => x.trim().toLowerCase())) {
    if (LEVEL_NAMES.includes(part)) level = part;
    else if (CHARACTER_NAMES.includes(part)) character = part;
    else throw new Error(`unknown AI "${s}": levels ${LEVEL_NAMES.join(", ")}; characters ${CHARACTER_NAMES.join(", ")}`);
  }
  return { level, character, label: `${level}:${character}` };
}

/** Seats in playing order, as the rules order them (rules.ts tableOrder; the rules import the SDK, so not imported here). */
// Clockwise on the board (E-109): south, west, north, east, the higher seat number first along an edge.
const EDGE_ORDER = ["south", "west", "north", "east"];
const tableOrder = (seats: SeatInfo[]) => [...seats].sort((a, b) => EDGE_ORDER.indexOf(a.edge ?? "south") - EDGE_ORDER.indexOf(b.edge ?? "south") || b.seat - a.seat).map((s) => s.seat);

const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"];
function tableSeats(n: number): SeatInfo[] {
  const layout = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as SeatLayout;
  const edges = seatEdges(layout);
  return Array.from({ length: n }, (_, i) => ({ seat: i, playerId: `p${i}`, name: NAMES[i], kind: "ai" as const, edge: edges[i] }));
}

/** One game: its runtime (for its log and moves) and its facts, or a problem. */
export function playGame(game: { manifest: Manifest; def: GameDefinition<any> }, o: SimOptions, seed: number, rotate: number) {
  const seats = tableSeats(o.players);
  const order = tableOrder(seats);
  const lineup = (o.ai?.length ? o.ai : ["normal:cautious"]).map(parseAgent);
  // By position in playing order, turned by `rotate`.
  const agentAt = (pos: number) => lineup[(pos + rotate) % lineup.length];
  const aiOptions: Record<number, Record<string, unknown>> = {};
  const agents: string[] = [];
  order.forEach((seat, pos) => {
    const a = agentAt(pos);
    aiOptions[seat] = { level: a.level, character: a.character };
    agents[seat] = a.label;
  });
  const settings = settingsWithDefaults(game.manifest, { mode: o.mode ?? "scoring", teams: !!o.teams, boiler: o.boiler !== false, hand: o.hand ?? 3 });
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settings, seats, clock, { simulation: true, aiOptions });
  const aiRng = createRng((seed * 7919 + 1) >>> 0);
  const problems: string[] = [];
  let steps = 0;
  try {
    while (!rt.over) {
      if (++steps > 200) {
        problems.push(`seed ${seed}: no end after ${steps} moves`);
        break;
      }
      const st = rt.state as { turn: number; phase: string };
      // Only the player on turn has a move; everybody else must answer null.
      for (const s of seats) if (s.seat !== st.turn && rt.aiIntent(s.seat, aiRng)) problems.push(`seed ${seed}: ${agents[s.seat]} moved out of turn`);
      const m = rt.aiIntent(st.turn, aiRng);
      if (!m) {
        problems.push(`seed ${seed}: ${agents[st.turn]} found no move on its turn (deadlock)`);
        break;
      }
      const r = rt.submit(st.turn, m, "ai");
      if (!r.ok) {
        problems.push(`seed ${seed}: ${agents[st.turn]}'s move was refused: ${r.reason} (${JSON.stringify(m)})`);
        break;
      }
      o.onStep?.(rt);
    }
  } catch (e) {
    problems.push(`seed ${seed}: crashed: ${(e as Error).stack ?? e}`);
  }
  if (!rt.over) return { rt, problems: problems.length ? problems : [`seed ${seed}: did not end`] };
  const end = rt.log.at(-1) as { stateHash?: string };
  if (replay(game.manifest, game.def, rt.log) !== end.stateHash) problems.push(`seed ${seed}: the log does not replay to the same state`);
  const s = rt.state as any;
  const sideOf = (x: number) => s.players[x].team;
  const winningSides = new Set((s.winners as number[]).map(sideOf));
  const sides = new Set(order.map(sideOf)).size;
  const facts: GameFacts = {
    seed,
    agents,
    share: seats.map((x) => (winningSides.has(sideOf(x.seat)) ? 1 / winningSides.size : 0)),
    score: seats.map((x) => (rt.boardView() as any).scores[x.seat]),
    len: seats.map((x) => s.fronts[x.seat].len),
    end: seats.map((x) => s.fronts[x.seat].status),
    fittings: s.moveNo,
    sides,
    ending: s.ending,
    awards: ((game.def.isOver(s) as { awards?: { id: string }[] } | null)?.awards ?? []).map((a) => a.id),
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

export interface AgentRow {
  agent: string;
  seats: number;
  wins: number;
  rate: number;
  low: number;
  high: number;
  score: number;
  len: number;
  ends: Record<string, number>;
}
/** Per AI player: seats played, wins (shares), win rate with a 95 % Wilson interval, averages and how fronts ended. */
export function summarise(r: SimResult): AgentRow[] {
  const by = new Map<string, { n: number; w: number; score: number; len: number; ends: Record<string, number> }>();
  for (const g of r.games)
    g.agents.forEach((a, seat) => {
      const e = by.get(a) ?? { n: 0, w: 0, score: 0, len: 0, ends: {} };
      e.n++;
      e.w += g.share[seat];
      e.score += g.score[seat];
      e.len += g.len[seat];
      e.ends[g.end[seat]] = (e.ends[g.end[seat]] ?? 0) + 1;
      by.set(a, e);
    });
  return [...by.entries()]
    .map(([agent, e]) => {
      const p = e.w / e.n;
      const z = 1.96,
        d = 1 + (z * z) / e.n;
      const mid = (p + (z * z) / (2 * e.n)) / d;
      const half = (z * Math.sqrt((p * (1 - p)) / e.n + (z * z) / (4 * e.n * e.n))) / d;
      return { agent, seats: e.n, wins: e.w, rate: p, low: Math.max(0, mid - half), high: Math.min(1, mid + half), score: e.score / e.n, len: e.len / e.n, ends: e.ends };
    })
    .sort((a, b) => b.rate - a.rate);
}

export function report(o: SimOptions, r: SimResult, ms: number): string {
  const lines: string[] = [];
  const pct = (x: number) => `${(100 * x).toFixed(1)} %`;
  const g = r.games;
  const sides = g[0]?.sides ?? o.players;
  lines.push(`${g.length} games, ${o.players} players, ${o.mode ?? "scoring"}${o.teams ? ", teams" : ""}${o.boiler === false ? ", no Boiler" : ""}${o.hand === 2 ? ", hands of 2" : ""}, seeds ${o.seed ?? 1}–${(o.seed ?? 1) + o.games - 1}, ${(ms / 1000).toFixed(1)} s`);
  lines.push(`par (one win in ${sides} sides): ${pct(1 / sides)}`);
  lines.push("");
  lines.push(`${"AI player".padEnd(18)}${"seats".padStart(7)}${"win rate".padStart(10)}${"95 % interval".padStart(17)}${"score".padStart(8)}${"pipe".padStart(7)}   ends: running / vented / burst / sealed`);
  for (const row of summarise(r)) {
    const e = (k: string) => pct((row.ends[k] ?? 0) / row.seats).padStart(7);
    lines.push(
      `${row.agent.padEnd(18)}${String(row.seats).padStart(7)}${pct(row.rate).padStart(10)}${`${pct(row.low)}–${pct(row.high)}`.padStart(17)}${row.score.toFixed(1).padStart(8)}${row.len.toFixed(1).padStart(7)}   ${e("running")} ${e("vented")} ${e("burst")} ${e("sealed")}`,
    );
  }
  const fit = g.map((x) => x.fittings);
  const endings: Record<string, number> = {};
  for (const x of g) endings[x.ending] = (endings[x.ending] ?? 0) + 1;
  lines.push("");
  if (fit.length) lines.push(`fittings placed per game: average ${(fit.reduce((a, b) => a + b, 0) / fit.length).toFixed(1)}, fewest ${Math.min(...fit)}, most ${Math.max(...fit)}`);
  const awards: Record<string, number> = {};
  for (const x of g) for (const a of x.awards) awards[a] = (awards[a] ?? 0) + 1;
  lines.push(`awards (share of games): ${Object.entries(awards).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n / g.length)}`).join(", ")}`);
  lines.push(`how games ended: ${Object.entries(endings).map(([k, n]) => `${k} ${pct(n / g.length)}`).join(", ")}`);
  lines.push(r.problems.length ? `\n${r.problems.length} problems:\n${r.problems.slice(0, 20).map((p) => `  ${p}`).join("\n")}` : "no problems: every move legal, every game ended and replayed exactly");
  return lines.join("\n");
}

/** One game's moves, in words. */
export function movesOf(rt: GameRuntime, agents: string[]): string {
  const out: string[] = [];
  for (const rec of rt.log as any[]) {
    if (rec.t !== "intent") continue;
    const after = rec.events as { name: string; data: any }[] | undefined;
    const placed = after?.find((e) => e.name === "placed")?.data;
    const flowed = after?.find((e) => e.name === "flowed")?.data;
    if (!placed) {
      out.push(`  seat ${rec.seat}: refused ${JSON.stringify(rec.intent)}`);
      continue;
    }
    const fl = (flowed?.moves ?? []).map((m: any) => `${NAMES[m.seat]} ${m.path.length}${m.end === "running" ? "" : ` ${m.end}`}`).join(", ");
    out.push(`  ${String(placed.cell).padStart(2)} ← fitting ${placed.id} (kind ${kindOf(placed.id)}, turned ${placed.rot})  by ${NAMES[rec.seat]} (${agents[rec.seat]})   ${fl}`);
  }
  return out.join("\n");
}

function arg(args: string[], k: string) {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  const game = (await loadGames(join(import.meta.dirname, "..", "games"))).get("copper-pipes")!;
  const o: SimOptions = {
    players: Number(arg(args, "--players") ?? 4),
    games: Number(arg(args, "--games") ?? 200),
    mode: (arg(args, "--mode") ?? "scoring") as SimOptions["mode"],
    teams: args.includes("--teams"),
    boiler: !args.includes("--no-boiler"),
    hand: Number(arg(args, "--hand") ?? 3),
    ai: (arg(args, "--ai") ?? "normal:cautious,normal:longpipe,normal:boiler,normal:saboteur").split(","),
    seed: Number(arg(args, "--seed") ?? 1),
  };
  const one = arg(args, "--replay");
  if (one !== undefined) {
    const seed = Number(one);
    // The same seat order the run gave this seed.
    const k = seed - (o.seed ?? 1);
    const { rt, facts, problems } = playGame(game, o, seed, ((k % o.ai!.length) + o.ai!.length) % o.ai!.length);
    console.log(`game ${seed}: ${facts?.agents.map((a, i) => `${NAMES[i]} ${a}`).join(", ")}`);
    console.log(movesOf(rt, facts?.agents ?? []));
    console.log((rt.over as any)?.text ?? "not over");
    if (problems.length) console.log(problems.join("\n"));
    process.exit(problems.length ? 1 : 0);
  }
  const t0 = Date.now();
  const r = simulate(game, o);
  console.log(report(o, r, Date.now() - t0));
  const json = arg(args, "--json");
  if (json) writeFileSync(json, JSON.stringify({ options: o, ...r }, null, 1));
  process.exit(r.problems.length ? 1 : 0);
}
