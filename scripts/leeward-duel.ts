// AI players against each other: node scripts/leeward-run.ts duel.ts [games]
import { choose, type Level } from "../games/leeward/ai/agent.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";
import type { State } from "../games/leeward/rules.ts";

const game = await loadGame("leeward"), games = Number(process.argv[2] ?? 30);
for (const table of [["clever", "easy"], ["clever", "clever"], ["clever", "easy", "clever", "easy"], ["clever", "clever", "clever", "clever", "clever"]] as Level[][]) {
  const wins: Record<string, number> = {}, points: Record<string, number[]> = {}, by: Record<string, number> = {};
  let slow = 0, moves = 0, time = 0, idle = 0;
  for (let g = 0; g < games; g++) {
    const levels = g % 2 ? [...table].reverse() : table, { rt } = start(game, table.length, {}, 1000 + g, { seats: seats(table.length, "ai") }), random = createRng(g + 1);
    while (!rt.over) {
      const s = rt.state as State, h = s.houses[s.turn]!, t0 = performance.now(), m = choose(rt.view(h.seat) as any, h.seat, random, levels[h.seat]!);
      const ms = performance.now() - t0; slow = Math.max(slow, ms); time += ms; moves++;
      const r = rt.submit(h.seat, m as any, "ai"); if (!r.ok) throw new Error(`${r.reason} ${JSON.stringify(m)}`);
      if ((rt.state as State).houses.some((x) => x.left === 0)) idle++;
    }
    const s = rt.state as State, best = Math.max(...s.houses.map((h) => h.score));
    for (const h of s.houses) { const l = levels[h.seat]!; (points[l] ??= []).push(h.score); if (h.score === best) wins[l] = (wins[l] ?? 0) + 1; for (const [k, n] of Object.entries(h.by)) by[k] = (by[k] ?? 0) + n; }
  }
  const all = Object.values(by).reduce((a, b) => a + b, 0);
  console.log(`${table.join(" ")}: ${Object.entries(points).map(([l, p]) => `${l} ${Math.round(p.reduce((a, b) => a + b, 0) / p.length)} points, ${wins[l] ?? 0} wins`).join(" · ")} · ${Object.entries(by).map(([k, n]) => `${k} ${Math.round((100 * n) / all)}%`).join(" ")} · ${(time / moves).toFixed(0)} ms a move, longest ${slow.toFixed(0)}`);
}
