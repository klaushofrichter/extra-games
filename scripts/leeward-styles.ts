// Which way of playing wins? node scripts/leeward-run.ts styles.ts <games> <players> <style> [points as JSON]
// One player with a style against balanced ones, all clever: how often it wins and where its points come from.
import { choose, type Style } from "../games/leeward/ai/agent.ts";
import { PAY } from "../games/leeward/engine/land.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";

const games = Number(process.argv[2] ?? 60), n = Number(process.argv[3] ?? 4), change = JSON.parse(process.argv[5] ?? "{}"), game = await loadGame("leeward");
Object.assign(PAY, change);
for (const style of (process.argv[4] ?? "balanced").split(",") as Style[]) {
  let wins = 0, mine = 0, others = 0;
  const by: Record<string, number> = {};
  for (let g = 0; g < games; g++) {
    const me = g % n, { rt } = start(game, n, {}, 4000 + g, { seats: seats(n, "ai") }), random = createRng(g + 1);
    while (!rt.over) {
      const s = rt.state as State, h = s.houses[s.turn]!;
      if (!rt.submit(h.seat, choose(rt.view(h.seat) as never, h.seat, random, "clever", h.seat === me ? style : "balanced") as never, "ai").ok) throw new Error("refused");
    }
    const h = (rt.state as State).houses, best = Math.max(...h.map((x) => x.score)), top = h.filter((x) => x.score === best);
    for (const x of h) if (x.seat === me) { mine += x.score; if (top.includes(x)) wins += 1 / top.length; for (const [k, v] of Object.entries(x.by)) by[k] = (by[k] ?? 0) + v; } else others += x.score / (n - 1);
  }
  console.log(`${n} players ${JSON.stringify(change)} ${style.padEnd(9)} wins ${Math.round((100 * wins) / games)}% (fair ${Math.round(100 / n)} ±${Math.round(100 * Math.sqrt((1 / n) * (1 - 1 / n) / games))}) | ${(mine / games).toFixed(1)} points, the others ${(others / games).toFixed(1)} | ${Object.entries(by).map(([k, v]) => `${k} ${Math.round((100 * v) / mine)}%`).join(" ")}`);
}
