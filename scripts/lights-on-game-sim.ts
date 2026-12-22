// Lights On simulations (E-210): whole games of AI players on games-service's runtime, the one a table runs, through the
// real rules and each seat's own view. For the balance (the crew should win about 45 to 65 % of the rounds at every
// table; the numbers are RULES in games/lights-on/engine/core.ts) and for finding odd games. The concept's rough
// simulation without the game is scripts/lights-on-sim.mjs.
//
//   npm run sim:lights-on -- [--games 200] [--players 2,3,4,5,6,7,8] [--ai normal,easy] [--rounds 1] [--seed 1]
//                            [--lights 8] [--roles 4,2]      (tries other numbers than the table's)
//
// Prints per table: the crew's win rate with a 95 % interval, and by the number of stargazers dealt; turns and lines in
// a round, lights when the crew lost, average points. Exits 1 on any problem (a refused move, a stall, a log that does
// not replay).
import { join } from "node:path";
import { seatEdges, type Manifest, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type Intent, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import { RULES, type State } from "../games/lights-on/engine/core.ts";

const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"];
export interface RoundFacts { crew: boolean; stars: number; turns: number; lines: number; lights: number; points: number[] }

export function playGame(game: { manifest: Manifest; def: GameDefinition<any> }, n: number, seed: number, o: { levels?: string[]; rounds?: number; check?: boolean } = {}): RoundFacts[] {
  const edges = seatEdges((n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as SeatLayout), levels = o.levels ?? ["normal"];
  const seats: SeatInfo[] = Array.from({ length: n }, (_, i) => ({ seat: i, playerId: `p${i}`, name: NAMES[i], kind: "ai", edge: edges[i] }));
  const aiOptions = Object.fromEntries(seats.map((s) => [s.seat, { level: levels[(s.seat + seed) % levels.length] }]));
  const clock = new VirtualClock(), rng = createRng(seed * 7919 + 3);
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, { rounds: o.rounds ?? 1 }), seats, clock, { simulation: true, aiOptions });
  const out: RoundFacts[] = [];
  for (let guard = 0; !rt.over; guard++) {
    if (guard > 100 * (o.rounds ?? 1) + 300) throw new Error(`seed ${seed}: the game does not end`);
    const s = rt.state as unknown as State;
    if (s.phase !== "playing") {
      clock.advance();
      continue;
    }
    const move = rt.aiDecide(s.turn, rng) as Intent | null;
    const r = rt.submit(s.turn, move!, "ai");
    if (!r.ok) throw new Error(`seed ${seed}: refused ${JSON.stringify(move)}: ${r.reason}`);
    const e = rt.state as unknown as State;
    if (e.result && e.phase !== "playing") {
      const ps = e.order.map((x) => e.players[x]);
      out.push({ crew: e.result.crew, stars: ps.filter((p) => p.role === "stars").length, turns: e.past.length, lines: e.past.filter((p) => p.a === "lay").length, lights: e.result.lights, points: ps.map((p) => p.points) });
    }
  }
  if (o.check !== false) {
    const end = rt.log.at(-1) as { stateHash?: string };
    if (replay(game.manifest, game.def, rt.log) !== end.stateHash) throw new Error(`seed ${seed}: the game does not replay`);
  }
  return out;
}

/** The game as a table loads it (with `@game-table/sdk` mapped by the host's import hook). */
export async function loadLightsOn() {
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  return (await loadGames(join(import.meta.dirname, "..", "games"))).get("lights-on")!;
}

async function main() {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const games = Number(arg("games", "200")), seed0 = Number(arg("seed", "1")), levels = arg("ai", "normal").split(","), rounds = Number(arg("rounds", "1"));
  const game = await loadLightsOn();
  let bad = 0;
  console.log("players  need  crew wins            by stargazers dealt               turns  lines  lights lost  points");
  for (const n of arg("players", "2,3,4,5,6,7,8").split(",").map(Number)) {
    const t = RULES.table[n];
    if (arg("lights", "")) t.lights = Number(arg("lights", ""));
    if (arg("roles", "")) [t.crew, t.stars] = arg("roles", "").split(",").map(Number);
    const all: RoundFacts[] = [];
    for (let i = 0; i < games; i++) {
      try {
        all.push(...playGame(game, n, seed0 + i, { levels, rounds, check: i % 20 === 0 }));
      } catch (e) {
        bad++;
        console.error(String(e));
      }
    }
    const pct = (a: RoundFacts[]) => (100 * a.filter((x) => x.crew).length) / (a.length || 1), avg = (a: number[]) => (a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(1);
    const p = pct(all) / 100, w = 196 * Math.sqrt((p * (1 - p)) / all.length);
    const by = [0, 1, 2, 3, 4].map((k) => [k, all.filter((x) => x.stars === k)] as const).filter(([, a]) => a.length).map(([k, a]) => `${k}: ${pct(a).toFixed(0)}% of ${a.length}`).join(", ");
    console.log(`${n}        ${String(t.lights).padStart(2)}    ${(p * 100).toFixed(0).padStart(3)} % ± ${w.toFixed(0)}   ${by.padEnd(42)}  ${avg(all.map((x) => x.turns))}   ${avg(all.map((x) => x.lines))}   ${avg(all.filter((x) => !x.crew).map((x) => x.lights))}   ${avg(all.flatMap((x) => x.points))}`);
  }
  if (bad) process.exitCode = 1;
}
if (process.argv[1] === import.meta.filename) await main();
