// The scoring measured over many AI games: node scripts/leeward-run.ts balance.ts <games> <players> '{"meadow":2}'
// How the points spread over the four kinds of places, how close games are, whether the first house gains, how much is
// only counted at the end, how often the lead changes, and how strong the clever player is against the easy one.
import { choose, type Level } from "../games/leeward/ai/agent.ts";
import { PAY } from "../games/leeward/engine/land.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";

const games = Number(process.argv[2] ?? 40), n = Number(process.argv[3] ?? 3), { settings = {}, ...change } = JSON.parse(process.argv[4] ?? "{}");
Object.assign(PAY, change);
const game = await loadGame("leeward"), by: Record<string, number> = {}, used: Record<string, number> = {};
let total = 0, late = 0, margin = 0, first = 0, leads = 0, empty = 0, moves = 0, clever = 0;
for (let g = 0; g < games * 2; g++) {
  const skill = g >= games, { rt } = start(game, n, settings, 500 + g, { seats: seats(n, "ai") }), random = createRng(g + 1);
  const level = (seat: number): Level => (skill && seat !== g % n ? "easy" : "clever");
  const opener = (rt.state as State).turn;
  let leader = -1, before = 0;
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!, m = choose(rt.view(h.seat) as never, h.seat, random, level(h.seat))!;
    before = s.houses.reduce((a, x) => a + x.score, 0);
    if (!skill) { moves++; if (!h.left) empty++; if (m.name === "plant") { const t = s.choices.find((c) => c.part === m.payload.part)!.kind; used[t] = (used[t] ?? 0) + 1; } }
    if (!rt.submit(h.seat, m as never, "ai").ok) throw new Error("refused");
    const now = [...(rt.state as State).houses].sort((a, b) => b.score - a.score);
    if (now[0]!.score > now[1]!.score && now[0]!.seat !== leader) { if (!skill) leads++; leader = now[0]!.seat; }
  }
  const s = rt.state as State, rank = [...s.houses].sort((a, b) => b.score - a.score);
  if (skill) { if (rank[0]!.seat === g % n) clever++; continue; }
  const sum = s.houses.reduce((a, h) => a + h.score, 0);
  total += sum; late += sum - before; margin += (rank[0]!.score - rank[1]!.score) / rank[0]!.score;
  if (rank[0]!.seat === s.houses[opener]!.seat) first++;
  for (const h of s.houses) for (const [k, v] of Object.entries(h.by)) by[k] = (by[k] ?? 0) + v;
}
const pc = (a: number, b: number) => `${Math.round((100 * a) / b)}%`, planted = Object.values(used).reduce((a, b) => a + b, 0);
console.log(`${n} players ${JSON.stringify({ ...change, ...settings })}: ${Math.round(total / games / n)} points a house | ${["town", "road", "tower", "meadow", "joined"].map((k) => `${k} ${pc(by[k] ?? 0, total)}`).join(" ")} | banners on ${["town", "road", "tower", "meadow"].map((k) => `${k} ${pc(used[k] ?? 0, planted)}`).join(" ")} | at the end ${pc(late, total)} | margin ${pc(margin, games)} | opener wins ${pc(first, games)} (fair ${pc(1, n)}) | leads change ${(leads / games).toFixed(1)} | no banner left ${pc(empty, moves)} | clever wins ${pc(clever, games)}`);
