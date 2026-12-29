// Does the better AI player win? node scripts/leeward-run.ts skill.ts <players> <seconds> [settings as JSON]
// One clever player among easy ones, and one easy player among clever ones, each seat in turn, for so many seconds:
// how often that one wins (a shared win counts as a share of one), and by how many points it is ahead of the others.
import { choose, type Level } from "../games/leeward/ai/agent.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";

const n = Number(process.argv[2] ?? 3), seconds = Number(process.argv[3] ?? 60), settings = JSON.parse(process.argv[4] ?? "{}"), from = Number(process.env.SEED ?? 20000);
const game = await loadGame("leeward"), until = Date.now() + seconds * 1000;
const sum = { clever: { games: 0, wins: 0, ahead: 0 }, easy: { games: 0, wins: 0, ahead: 0 } };
for (let g = 0; Date.now() < until; g++) {
  const one: Level = g % 2 ? "easy" : "clever", others: Level = g % 2 ? "clever" : "easy", at = (g >> 1) % n;
  const { rt } = start(game, n, settings, from + g, { seats: seats(n, "ai") }), random = createRng(g + 1);
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!;
    if (!rt.submit(h.seat, choose(rt.view(h.seat) as never, h.seat, random, s.turn === at ? one : others) as never, "ai").ok) throw new Error("refused");
  }
  const { houses } = rt.state as State, top = Math.max(...houses.map((h) => h.score)), tied = houses.filter((h) => h.score === top), mine = houses[at]!, t = sum[one];
  t.games++; t.wins += tied.includes(mine) ? 1 / tied.length : 0;
  t.ahead += mine.score - houses.filter((h) => h !== mine).reduce((a, h) => a + h.score, 0) / (n - 1);
}
for (const [level, t] of Object.entries(sum)) {
  const p = t.wins / t.games, pc = (x: number) => `${(100 * x).toFixed(1)}%`;
  console.log(`${n} players, one ${level} among the others, ${t.games} games: wins ${pc(p)} ± ${(100 * Math.sqrt((p * (1 - p)) / t.games)).toFixed(1)} (fair ${pc(1 / n)}), ${(t.ahead / t.games).toFixed(1)} points ahead of the others' average`);
}
