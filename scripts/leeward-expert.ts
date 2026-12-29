// The expert against clever players: node scripts/leeward-run.ts expert.ts <players> <seconds> [weights as JSON]
// LOOK={"draws":6} lets it look ahead; AGAINST=expert|easy: whom it meets.
import { choose } from "../games/leeward/ai/agent.ts";
import { expert, WEIGHTS } from "../games/leeward/ai/expert.ts";
import { DEPTH, search } from "../games/leeward/ai/search.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";
const n = Number(process.argv[2] ?? 3), seconds = Number(process.argv[3] ?? 60), w = { ...WEIGHTS, ...JSON.parse(process.argv[4] ?? "{}") }, from = Number(process.env.SEED ?? 40000), most = Number(process.env.GAMES ?? 1e9);
const look = process.env.LOOK ? { ...DEPTH, ...JSON.parse(process.env.LOOK) } : null, against = process.env.AGAINST ?? "clever";
const game = await loadGame("leeward"), until = Date.now() + seconds * 1000;
let games = 0, wins = 0, ahead = 0, sq = 0, ms = 0, moves = 0, slow = 0;
for (let g = 0; g < most && Date.now() < until; g++) {
  const me = g % n, { rt } = start(game, n, {}, from + g, { seats: seats(n, "ai") }), random = createRng(g + 1);
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!, v = rt.view(h.seat) as never, t = performance.now();
    const m = s.turn === me ? (look ? search(v, h.seat, random, look, w) : expert(v, h.seat, random, w)) : against === "expert" ? expert(v, h.seat, random, w) : choose(v, h.seat, random, against as "clever");
    if (s.turn === me) { const d = performance.now() - t; ms += d; moves++; slow = Math.max(slow, d); }
    if (!rt.submit(h.seat, m as never, "ai").ok) throw new Error(`refused ${JSON.stringify(m)}`);
  }
  const { houses } = rt.state as State, top = Math.max(...houses.map((h) => h.score)), tied = houses.filter((h) => h.score === top), x = houses[me]!.score - houses.reduce((a, h) => a + h.score, -houses[me]!.score) / (n - 1);
  games++; wins += tied.includes(houses[me]!) ? 1 / tied.length : 0; ahead += x; sq += x * x;
}
const p = wins / games, mean = ahead / games;
console.log(JSON.stringify({ n, games, wins: +(100 * p).toFixed(1), se: +(100 * Math.sqrt((p * (1 - p)) / games)).toFixed(1), fair: +(100 / n).toFixed(1), ahead: +mean.toFixed(2), aheadSe: +(Math.sqrt((sq / games - mean * mean) / games)).toFixed(2), ms: +(ms / moves).toFixed(1), slowest: +slow.toFixed(0) }));
