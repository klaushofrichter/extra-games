// Is the game fair? node scripts/leeward-run.ts fairness.ts <games> <players> [rule changes as JSON]
// How often each place in the turn order wins, what it scores, and how much luck and lead there is, with clever players.
import { choose } from "../games/leeward/ai/agent.ts";
import { PAY } from "../games/leeward/engine/land.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";

const from = Number(process.env.SEED ?? 9000), games = Number(process.argv[2] ?? 60), n = Number(process.argv[3] ?? 3), { settings = {}, ...change } = JSON.parse(process.argv[4] ?? "{}");
Object.assign(PAY, change);
const game = await loadGame(process.env.GAME ?? "leeward"), wins = Array(n).fill(0), points = Array(n).fill(0), turns = Array(n).fill(0);
let spread = 0, close = 0, halfway = 0, total = 0, last = 0;
for (let g = 0; g < games; g++) {
  const { rt } = start(game, n, settings, from + g, { seats: seats(n, "ai") }), random = createRng(g + 1), first = (rt.state as State).turn, all = (rt.state as State).pile.length;
  let lead = -1, before = 0;
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!;
    before = s.houses.reduce((a, x) => a + x.score, 0);
    const m = choose(rt.view(h.seat) as never, h.seat, random, "clever")!;
    if (m.name === "lay") turns[(s.turn - first + n) % n]++;
    if (lead < 0 && s.pile.length <= all / 2) lead = [...s.houses].sort((a, b) => b.score - a.score)[0]!.seat;
    if (!rt.submit(h.seat, m as never, "ai").ok) throw new Error("refused");
  }
  const s = rt.state as State, rank = [...s.houses].sort((a, b) => b.score - a.score), tied = rank.filter((h) => h.score === rank[0]!.score);
  s.houses.forEach((h, i) => { const k = (i - first + n) % n; points[k] += h.score; if (tied.includes(h)) wins[k] += 1 / tied.length; });
  const sum = s.houses.reduce((a, h) => a + h.score, 0);
  total += sum; last += sum - before;
  spread += rank[0]!.score - rank.at(-1)!.score; close += rank[0]!.score - rank[1]!.score <= 5 ? 1 : 0; halfway += rank[0]!.seat === lead ? 1 : 0;
}
const pc = (x: number) => `${Math.round((100 * x) / games)}%`, err = Math.round(100 * Math.sqrt((1 / n) * (1 - 1 / n) / games));
console.log(`${n} players, ${games} games ${JSON.stringify({ ...change, settings })}: wins by turn order ${wins.map(pc).join(" ")} (fair ${pc(games / n)} ±${err}) | points ${points.map((p) => (p / games).toFixed(1)).join(" ")} | tiles laid ${turns.map((t) => (t / games).toFixed(1)).join(" ")} | first to last ${(spread / games).toFixed(0)} | decided by 5 or less ${pc(close)} | leader at half time wins ${pc(halfway)} | points at the last count ${Math.round((100 * last) / total)}%`);
