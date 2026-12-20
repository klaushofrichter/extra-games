// Mahjong simulations (E-166, E-181): whole games of AI players on games-service's runtime, the one a table runs,
// through the real rules and each seat's own view (the runtime asks the game's ai() with view(seat), as a table does).
// For comparing the AI levels, the hands' length, the draw rate and the faan spread, and for finding odd games.
//
//   npm run sim:mahjong -- [--games 200] [--ai normal,easy] [--length east|hand|two|full] [--min 1] [--limit 10]
//                          [--payment shared|discarder] [--seed 1] [--workers 4] [--rerun 10] [--solo 50]
//                          [--json out.json]
//
// --ai lists the AI players round the table (repeated to fill four seats); each game turns the line-up one seat on, so
// every level sits in every seat (hard,normal,normal,normal: one Hard player against three Normal ones). --workers
// plays the games in that many processes (the results don't depend on it: every game has its own seed). --rerun N plays
// the first N games again and checks that they end the same (the AI players decide only from the view and their
// random numbers). --solo N also plays N solitaire deals per layout with the solo AI (it follows the hints) and checks
// that every one is cleared. Prints, per level: seats, first places (a shared first place counts as a share) with a 95 %
// interval over the games, hands won, self-drawn, dealt in, points (mean with its interval, and the median); per seat,
// in turn order, the first places (an even share is 25 %); per game: hands, the draw rate, the hand's length in
// discards, the faan of winning hands; and every problem (a refused AI move, a stall, a log that does not replay, a
// game that ends differently when played again). Exits 1 on any problem.
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { seatEdges } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, stateHash, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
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
  /** The final state's hash (for --rerun). */
  hash: string;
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
    hash: stateHash(rt.state),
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
    workers: Math.max(1, Number(get("workers") ?? Math.min(4, availableParallelism()))),
    rerun: Number(get("rerun") ?? 10),
    solo: Number(get("solo") ?? 0),
    json: get("json"),
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** A mean and the half width of its 95 % interval (normal approximation over independent games). */
export function interval(xs: number[]) {
  const m = mean(xs);
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, xs.length - 1));
  return { mean: m, half: (1.96 * sd) / Math.sqrt(Math.max(1, xs.length)) };
}
const median = (xs: number[]) => {
  const a = xs.slice().sort((x, y) => x - y);
  return a.length ? (a.length % 2 ? a[(a.length - 1) / 2]! : (a[a.length / 2 - 1]! + a[a.length / 2]!) / 2) : 0;
};

/** Per level: every game's mean over the level's seats (first share, points, …), so that games are the samples. */
export function levelStats(all: GameFacts[], level: string) {
  const per = all
    .map((f) => {
      const ix = f.levels.map((l, i) => (l === level ? i : -1)).filter((i) => i >= 0);
      if (!ix.length) return null;
      const of = (xs: number[]) => mean(ix.map((i) => xs[i]!));
      return { seats: ix.length, share: of(f.share), points: of(f.scores), won: of(f.won.map((w) => w / f.hands)), selfDrawn: of(f.selfDrawn), dealtIn: of(f.dealtIn.map((d) => d / f.hands)), scores: ix.map((i) => f.scores[i]!) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  return {
    seats: per.reduce((a, x) => a + x.seats, 0),
    first: interval(per.map((x) => x.share)),
    points: interval(per.map((x) => x.points)),
    median: median(per.flatMap((x) => x.scores)),
    won: mean(per.map((x) => x.won)),
    selfDrawn: mean(per.map((x) => x.selfDrawn)),
    dealtIn: mean(per.map((x) => x.dealtIn)),
  };
}

/** Per seat, in turn order (the seats' edges): the share of first places over all games, whoever sat there. */
export function seatStats(all: GameFacts[]) {
  const edges = seatEdges(4);
  const order = ["south", "east", "north", "west"].map((e) => edges.indexOf(e as never)).filter((i) => i >= 0);
  return order.map((seat) => ({ seat, edge: edges[seat]!, first: interval(all.map((f) => f.share[seat]!)) }));
}

/** The games g ≡ part (mod parts), as one worker plays them. */
function playPart(game: Awaited<ReturnType<typeof loadMahjong>>, o: ReturnType<typeof args>, part: number, parts: number) {
  const facts: GameFacts[] = [];
  const problems: string[] = [];
  for (let g = part; g < o.games; g += parts) {
    const r = playGame(game, o, o.seed + g, g);
    facts.push(r.facts);
    problems.push(...r.problems);
    if (g < o.rerun) {
      const again = playGame(game, o, o.seed + g, g);
      if (again.facts.hash !== r.facts.hash) problems.push(`seed ${o.seed + g}: played again, the game ends differently`);
    }
  }
  return { facts, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const o = args();
  const game = await loadMahjong();
  const part = process.env.MAHJONG_SIM_PART;
  if (part) {
    const [i, n] = part.split("/").map(Number);
    process.send!(playPart(game, o, i!, n!));
  } else {
    const t0 = Date.now();
    const parts = o.workers === 1
      ? [playPart(game, o, 0, 1)]
      : await Promise.all(
          Array.from({ length: o.workers }, (_, i) =>
            new Promise<{ facts: GameFacts[]; problems: string[] }>((resolve, reject) => {
              const child = fork(process.argv[1]!, process.argv.slice(2), { env: { ...process.env, MAHJONG_SIM_PART: `${i}/${o.workers}` } });
              child.on("message", (m) => resolve(m as never));
              child.on("exit", (code) => code && reject(new Error(`worker ${i} exited with ${code}`)));
            }),
          ),
        );
    const all = parts.flatMap((p) => p.facts).sort((a, b) => a.seed - b.seed);
    const problems = parts.flatMap((p) => p.problems);
    const levels = [...new Set(o.ai)];
    const pct = (x: { mean: number; half: number }) => `${(100 * x.mean).toFixed(1)} % ±${(100 * x.half).toFixed(1)}`;
    console.log(`${o.games} games of four AI players (${o.ai.join(", ")}), ${o.length ?? "east"}, ${((Date.now() - t0) / o.games).toFixed(0)} ms a game (${o.workers} worker${o.workers > 1 ? "s" : ""})`);
    for (const lv of levels) {
      const st = levelStats(all, lv);
      console.log(
        `  ${lv.padEnd(7)} seats ${st.seats}  first ${pct(st.first)}  hands won ${(100 * st.won).toFixed(1)} %  self-drawn ${st.selfDrawn.toFixed(2)}/game  ` +
          `dealt in ${(100 * st.dealtIn).toFixed(1)} %  points ${st.points.mean.toFixed(1)} ±${st.points.half.toFixed(1)} (median ${st.median.toFixed(0)})`,
      );
    }
    console.log(`  by seat, in turn order: ${seatStats(all).map((x) => `${x.edge} ${pct(x.first)}`).join(" · ")}`);
    const hands = all.reduce((a, f) => a + f.hands, 0);
    const draws = all.reduce((a, f) => a + f.draws, 0);
    const faan = all.flatMap((f) => f.faan);
    const spread: Record<number, number> = {};
    for (const x of faan) spread[x] = (spread[x] ?? 0) + 1;
    console.log(`  hands ${hands} (${(hands / all.length).toFixed(1)} a game), draws ${draws} (${((100 * draws) / hands).toFixed(1)} %), discards a hand ${mean(all.flatMap((f) => f.discards)).toFixed(1)}, faan of wins ${mean(faan).toFixed(2)}`);
    console.log(`  faan spread ${Object.entries(spread).map(([k, v]) => `${k}:${v}`).join(" ")}`);
    console.log(`  every game ended and replayed exactly${o.rerun ? `; ${Math.min(o.rerun, o.games)} played again ended the same` : ""}${problems.length ? " — except the problems below" : ""}`);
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
}
