// Skat AI benchmark (E-056): AI-only hands on games-service's own runtime, one agent per seat, and what came of them:
// the declarer's win rate per game type, Seeger-Fabian points per seat and per agent, how often a hand is passed in,
// the average bid, and the time each decision takes. The harness to compare a new AI (planned: PIMC) with the
// heuristic one: give the seats different agents and rotate them so every agent sits in every place.
//
// Usage: node scripts/skat-bench.ts [--hands 2000] [--players 3|4] [--agents heuristic,heuristic,heuristic] [--seed 1]
// Not part of CI; `npm test` keeps to short games.
import { join } from "node:path";
import { loadGames } from "../.games-service/apps/table-host/src/games.ts";
import { GameRuntime, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { seatEdges } from "../.games-service/packages/protocol/src/index.ts";
import { AGENTS } from "../games/skat/ai/agent.ts";
import type { SeatView } from "../games/skat/skat.ts";

const arg = (name: string, d: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const hands = Number(arg("hands", "2000"));
const players = Number(arg("players", "3"));
const agents = arg("agents", Array(players).fill("heuristic").join(",")).split(",");
const seed0 = Number(arg("seed", "1"));
if (agents.length !== players || agents.some((a) => !AGENTS[a])) {
  console.error(`--agents needs ${players} of: ${Object.keys(AGENTS).join(", ")}`);
  process.exit(1);
}

const game = (await loadGames(join(import.meta.dirname, "..", "games"))).get("skat")!;
const perGame = 36;
const kinds: Record<string, { won: number; lost: number }> = {};
const byAgent: Record<string, { points: number; hands: number; declared: number; won: number }> = {};
const bySeat: number[] = Array(players).fill(0);
let played = 0, passedIn = 0, bidSum = 0, games = 0;
const timing: Record<string, { n: number; ms: number; max: number }> = {};

for (let g = 0; played < hands; g++) {
  // Rotate the agents round the seats from game to game, so each plays every position.
  const seatAgents = agents.map((_, i) => agents[(i + g) % players]);
  const edges = seatEdges(4);
  const seats = Array.from({ length: players }, (_, i) => ({ seat: i, playerId: `p${i}`, name: `${seatAgents[i]}-${i}`, kind: "ai" as const, edge: edges[i] }));
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed0 * 100000 + g, settingsWithDefaults(game.manifest, { hands: String(perGame), seed: (seed0 * 1000 + g) % 1000000 }), seats, clock, { aiOptions: {} });
  const rng = { random: createRng(seed0 * 7919 + g) };
  for (let guard = 0; !rt.over && guard < 100000; guard++) {
    const s = rt.state as { turn: number | null; phase: string };
    if (s.turn === null) {
      clock.advance();
      continue;
    }
    const view = rt.view(s.turn) as unknown as SeatView;
    const t0 = performance.now();
    const m = AGENTS[seatAgents[s.turn]].choose(view, rng);
    const ms = performance.now() - t0;
    const k = `${seatAgents[s.turn]} ${s.phase}`;
    const t = (timing[k] ??= { n: 0, ms: 0, max: 0 });
    t.n++, (t.ms += ms), (t.max = Math.max(t.max, ms));
    const r = rt.submit(s.turn, m as never, "ai") as { ok?: boolean; reason?: string } | undefined;
    if (r && r.ok === false) throw new Error(`refused: ${r.reason} for ${JSON.stringify(m)}`);
  }
  games++;
  const st = rt.state as { list: { passedIn: boolean; declarer: number | null; won: boolean; bid: number; contract: { game: string; hand: boolean; ouvert: boolean } | null; scores: Record<number, number> }[] };
  for (const e of st.list) {
    if (played >= hands) break;
    played++;
    for (let i = 0; i < players; i++) {
      bySeat[i] += e.scores[i];
      const a = (byAgent[seatAgents[i]] ??= { points: 0, hands: 0, declared: 0, won: 0 });
      a.points += e.scores[i];
      a.hands++;
    }
    if (e.passedIn) {
      passedIn++;
      continue;
    }
    bidSum += e.bid;
    const c = e.contract!;
    const kind = `${c.game.length === 1 ? "Suit" : c.game === "grand" ? "Grand" : "Null"}${c.ouvert ? " Ouvert" : ""}${c.hand ? " Hand" : ""}`;
    const kk = (kinds[kind] ??= { won: 0, lost: 0 });
    e.won ? kk.won++ : kk.lost++;
    const a = byAgent[seatAgents[e.declarer!]];
    a.declared++;
    if (e.won) a.won++;
  }
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");
const games_ = played - passedIn;
const won = Object.values(kinds).reduce((n, k) => n + k.won, 0);
console.log(`Skat AI benchmark: ${played} hands (${games} lists of up to ${perGame}), ${players} players, agents ${agents.join(", ")}, seed ${seed0}`);
console.log(`passed in ${passedIn} (${pct(passedIn, played)}); games ${games_}; declarer won ${won} (${pct(won, games_)}); average bid ${(bidSum / Math.max(1, games_)).toFixed(1)}`);
console.log("by game:");
for (const [k, v] of Object.entries(kinds).sort((a, b) => b[1].won + b[1].lost - (a[1].won + a[1].lost)))
  console.log(`  ${k.padEnd(18)} ${String(v.won + v.lost).padStart(5)} games (${pct(v.won + v.lost, games_).padStart(6)}), won ${pct(v.won, v.won + v.lost)}`);
console.log("Seeger-Fabian per hand, by seat: " + bySeat.map((p, i) => `seat ${i} ${(p / played).toFixed(1)}`).join(", "));
console.log("by agent:");
for (const [k, v] of Object.entries(byAgent)) console.log(`  ${k.padEnd(12)} ${(v.points / v.hands).toFixed(1)} points per hand, declared ${v.declared}, won ${pct(v.won, v.declared)}`);
console.log("time per decision:");
for (const [k, v] of Object.entries(timing)) console.log(`  ${k.padEnd(22)} ${String(v.n).padStart(7)} × ${(v.ms / v.n).toFixed(3)} ms (max ${v.max.toFixed(1)} ms)`);
