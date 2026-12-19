// Mahjong simulations (E-166): whole games of AI players on games-service's runtime, the one a table runs, through
// the real rules and each seat's own view (the runtime asks the game's ai() with view(seat), as a table does). For
// comparing the AI levels, the hands' length, the draw rate and the faan spread, and for finding odd games.
//
//   npm run sim:mahjong -- [--games 200] [--ai normal,easy] [--length east|hand|two|full] [--min 1] [--limit 10]
//                          [--payment shared|discarder] [--seed 1] [--solo 50] [--json out.json]
//
// --ai lists the AI players round the table (repeated to fill four seats); each game turns the line-up one seat on, so
// every level sits in every seat. --solo N also plays N solitaire deals per layout with the solo AI (it follows the
// hints) and checks that every one is cleared. Prints, per level: seats, win rate (a shared first place counts as a
// share), hands won, self-drawn, dealt in, average points; per game: hands, the draw rate, the hand's length in
// discards, the faan of winning hands; and every problem (a refused AI move, a stall, a log that does not replay).
// Exits 1 on any problem.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { seatEdges } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import type { Manifest } from "../.games-service/packages/protocol/src/index.ts";
import { LAYOUT_IDS } from "../games/mahjong/engine/solo.ts";

export interface SimOptions {
  games: number;
  ai: string[];
  length?: string;
  minFaan?: number;
  limit?: number;
  payment?: string;
  seed?: number;
}
export interface GameFacts {
  seed: number;
  levels: string[];
  share: number[];
  scores: number[];
  won: number[];
  selfDrawn: number[];
  dealtIn: number[];
  hands: number;
  draws: number;
  discards: number[];
  faan: number[];
}

const NAMES = ["Ann", "Ben", "Cleo", "Dev"];
/** The game as a table loads it (with `@game-table/sdk` mapped by the host's import hook). */
export async function loadMahjong() {
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  return (await loadGames(join(import.meta.dirname, "..", "games"))).get("mahjong")!;
}

/** One game of four AI players: its facts, or problems. */
export function playGame(game: { manifest: Manifest; def: GameDefinition<any> }, o: SimOptions, seed: number, rotate: number) {
  const edges = seatEdges(4);
  const seats: SeatInfo[] = Array.from({ length: 4 }, (_, i) => ({ seat: i, playerId: `p${i}`, name: NAMES[i]!, kind: "ai" as const, edge: edges[i]! }));
  const levels = seats.map((s) => o.ai[(s.seat + rotate) % o.ai.length]!);
  const aiOptions = Object.fromEntries(seats.map((s) => [s.seat, { level: levels[s.seat] }]));
  const settings = settingsWithDefaults(game.manifest, {
    length: o.length ?? "east",
    minFaan: String(o.minFaan ?? 1),
    limit: String(o.limit ?? 10),
    payment: o.payment ?? "shared",
    seed,
  });
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settings, seats, clock, { simulation: true, aiOptions });
  const rngs = seats.map((s) => createRng((seed * 7919 + s.seat * 104729 + 1) >>> 0));
  const problems: string[] = [];
  const discards: number[] = [];
  let handDiscards = 0;
  for (let steps = 0; !rt.over; steps++) {
    if (steps > 60000) {
      problems.push(`seed ${seed}: no end after ${steps} steps (a stall)`);
      break;
    }
    let acted = false;
    for (const s of seats) {
      if (rt.over) break;
      const m = rt.aiIntent(s.seat, rngs[s.seat]!) as { name: string; payload?: unknown } | null;
      if (!m) continue;
      const r = rt.submit(s.seat, m as never, "ai");
      if (!r.ok) problems.push(`seed ${seed}: ${levels[s.seat]} at seat ${s.seat}: ${m.name} refused (${r.reason})`);
      else {
        acted = true;
        if (m.name === "discard") handDiscards++;
      }
    }
    if (!acted && !rt.over) {
      const before = (rt.state as { hand: number }).hand;
      if (!clock.advance()) {
        problems.push(`seed ${seed}: waiting with no timer (a stall)`);
        break;
      }
      if ((rt.state as { hand: number }).hand !== before || rt.over) {
        discards.push(handDiscards);
        handDiscards = 0;
      }
    }
    if (problems.length > 5) break;
  }
  if (rt.over) {
    const end = rt.log.at(-1) as { t: string; stateHash?: string };
    if (end.t !== "end" || replay(game.manifest, game.def, rt.log) !== end.stateHash) problems.push(`seed ${seed}: the log does not replay`);
  }
  const st = rt.state as { players: Record<string, { score: number; stats: { won: number; selfDrawn: number; dealtIn: number } }>; results: { winner: number | null; faan: number }[] };
  const scores = seats.map((s) => st.players[s.seat]!.score);
  const top = Math.max(...scores);
  const firsts = scores.filter((x) => x === top).length;
  const facts: GameFacts = {
    seed,
    levels,
    share: scores.map((x) => (x === top ? 1 / firsts : 0)),
    scores,
    won: seats.map((s) => st.players[s.seat]!.stats.won),
    selfDrawn: seats.map((s) => st.players[s.seat]!.stats.selfDrawn),
    dealtIn: seats.map((s) => st.players[s.seat]!.stats.dealtIn),
    hands: st.results.length,
    draws: st.results.filter((r) => r.winner === null).length,
    discards,
    faan: st.results.filter((r) => r.winner !== null).map((r) => r.faan),
  };
  return { facts, problems, rt };
}

/** Solitaire deals played by the solo AI (it follows the hints): every one must be cleared. */
export function playSolo(game: { manifest: Manifest; def: GameDefinition<any> }, layout: string, seed: number) {
  const seats: SeatInfo[] = [{ seat: 0, playerId: "p0", name: "Ann", kind: "ai", edge: "south" }];
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, { layout, seed }), seats, clock, { simulation: true, aiOptions: { 0: {} } });
  const rng = createRng(seed);
  for (let k = 0; k < 1000 && !rt.over; k++) {
    const m = rt.aiIntent(0, rng);
    if (!m) break;
    rt.submit(0, m as never, "ai");
  }
  return (rt.state as { over: string | null }).over;
}

function args() {
  const a = process.argv.slice(2);
  const get = (k: string) => {
    const i = a.indexOf(`--${k}`);
    return i >= 0 ? a[i + 1] : undefined;
  };
  return {
    games: Number(get("games") ?? 200),
    ai: (get("ai") ?? "normal,easy").split(","),
    length: get("length"),
    minFaan: get("min") === undefined ? undefined : Number(get("min")),
    limit: get("limit") === undefined ? undefined : Number(get("limit")),
    payment: get("payment"),
    seed: Number(get("seed") ?? 1),
    solo: Number(get("solo") ?? 0),
    json: get("json"),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const o = args();
  const game = await loadMahjong();
  const all: GameFacts[] = [];
  const problems: string[] = [];
  const t0 = Date.now();
  for (let g = 0; g < o.games; g++) {
    const r = playGame(game, o, o.seed + g, g);
    all.push(r.facts);
    problems.push(...r.problems);
  }
  const levels = [...new Set(o.ai)];
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  console.log(`${o.games} games of four AI players (${o.ai.join(", ")}), ${o.length ?? "east"}, ${((Date.now() - t0) / o.games).toFixed(0)} ms a game`);
  for (const lv of levels) {
    const seatsOf = all.flatMap((f) => f.levels.map((l, i) => (l === lv ? { f, i } : null)).filter((x): x is { f: GameFacts; i: number } => !!x));
    const n = seatsOf.length;
    const hands = mean(all.map((f) => f.hands));
    console.log(
      `  ${lv.padEnd(7)} seats ${n}  first ${(100 * mean(seatsOf.map((x) => x.f.share[x.i]!))).toFixed(1)} %  ` +
        `hands won ${(100 * mean(seatsOf.map((x) => x.f.won[x.i]! / x.f.hands))).toFixed(1)} %  self-drawn ${mean(seatsOf.map((x) => x.f.selfDrawn[x.i]!)).toFixed(2)}/game  ` +
        `dealt in ${(100 * mean(seatsOf.map((x) => x.f.dealtIn[x.i]! / x.f.hands))).toFixed(1)} %  points ${mean(seatsOf.map((x) => x.f.scores[x.i]!)).toFixed(0)}  (${hands.toFixed(1)} hands a game)`,
    );
  }
  const hands = all.reduce((a, f) => a + f.hands, 0);
  const draws = all.reduce((a, f) => a + f.draws, 0);
  const faan = all.flatMap((f) => f.faan);
  const spread: Record<number, number> = {};
  for (const x of faan) spread[x] = (spread[x] ?? 0) + 1;
  console.log(`  hands ${hands}, draws ${draws} (${((100 * draws) / hands).toFixed(1)} %), discards a hand ${mean(all.flatMap((f) => f.discards)).toFixed(1)}, faan of wins ${mean(faan).toFixed(2)}`);
  console.log(`  faan spread ${Object.entries(spread).map(([k, v]) => `${k}:${v}`).join(" ")}`);
  if (o.solo) {
    for (const layout of LAYOUT_IDS) {
      let cleared = 0;
      for (let s = 1; s <= o.solo; s++) if (playSolo(game, layout, s) === "won") cleared++;
      console.log(`  solo ${layout}: ${cleared} of ${o.solo} deals cleared by following the hints`);
      if (cleared !== o.solo) problems.push(`solo ${layout}: ${o.solo - cleared} deals not cleared`);
    }
  }
  if (o.json) writeFileSync(o.json, JSON.stringify(all));
  for (const p of problems.slice(0, 30)) console.log(`PROBLEM ${p}`);
  if (problems.length) process.exit(1);
}
