// Where do the points come from, and what do winners have more of? npm run sim:leeward-points <games> <players> [level]
// Every point of a finished game stands in its story, with the kind of place that paid it. SEED sets the first game's
// chance; with JSON=1 only the sums are printed, so that several runs can be added up (scripts/leeward-points-sum.ts).
import { choose, type Level } from "../games/leeward/ai/agent.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";
import { add, KINDS, report, sums } from "./leeward-points-sum.ts";

const from = Number(process.env.SEED ?? 50_000), games = Number(process.argv[2] ?? 60), n = Number(process.argv[3] ?? 4), level = (process.argv[4] ?? "clever") as Level;
const game = await loadGame("leeward"), all = sums(n);
for (let g = 0; g < games; g++) {
  const { rt } = start(game, n, {}, from + g, { seats: seats(n, "ai") }), random = createRng(from + g + 1);
  while (!rt.over) {
    const s = rt.state as State, seat = s.houses[s.turn]!.seat;
    if (!rt.submit(seat, choose(rt.view(seat) as never, seat, random, level) as never, "ai").ok) throw new Error("refused");
  }
  const s = rt.state as State, best = Math.max(...s.houses.map((h) => h.score)), winners = s.houses.filter((h) => h.score === best).length;
  const players = s.houses.map((h) => {
    const mine = s.log.filter((p) => p.seat === h.seat), points = Object.fromEntries(KINDS.map((k) => [k, h.by[k]])), flags = Object.fromEntries(KINDS.map((k) => [k, 0]));
    for (const p of mine) if (p.points === undefined) flags[p.why.includes("lighthouse") ? "tower" : p.why.includes("fishing") ? "meadow" : p.why.includes("island") ? "town" : "road"]!++;
    if (mine.reduce((a, p) => a + (p.points ?? 0), 0) !== h.score) throw new Error("the story doesn't explain the score");
    return { score: h.score, win: h.score === best ? 1 / winners : 0, points, flags, full: mine.filter((p) => p.source === "tower" && p.points === 16).length };
  });
  add(all, players);
}
console.log(process.env.JSON ? JSON.stringify(all) : report(all));
