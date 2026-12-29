// How strong are the AI levels and styles? node scripts/leeward-run.ts levels.ts <players> <seconds> <one> <the others>
//   e.g. levels.ts 3 60 expert clever          or, with a style: levels.ts 3 60 clever:fisher clever
// One AI player among others, each seat in turn: how often it wins (a shared win counts as a share of one), by how many
// points it is ahead of the others' average, where its points come from, and how long it thinks. SEED, GAMES: from the
// environment, and THINK: the milliseconds an expert may take for a move (as on a slow table; without it, as long as it likes).
import { choose, type Level, type Seen, type Style } from "../games/leeward/ai/agent.ts";
import { expert } from "../games/leeward/ai/expert.ts";
import type { State } from "../games/leeward/rules.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";

const [n, seconds] = [Number(process.argv[2] ?? 3), Number(process.argv[3] ?? 60)], from = Number(process.env.SEED ?? 20000), most = Number(process.env.GAMES ?? Infinity), think = Number(process.env.THINK ?? Infinity);
const [one, others] = [process.argv[4] ?? "expert", process.argv[5] ?? "clever"].map((x) => { const [level, style = "balanced"] = x.split(":"); return { level: level as Level, style: style as Style }; }) as [Player, Player];
type Player = { level: Level; style: Style };
const move = (p: Player, v: Seen, seat: number, random: () => number) => (p.level === "expert" ? expert(v, seat, random, p.style, Date.now() + think) : choose(v, seat, random, p.level, p.style));
const game = await loadGame("leeward"), until = Date.now() + seconds * 1000, by: Record<string, number> = {};
let games = 0, wins = 0, ahead = 0, squares = 0, points = 0, ms = 0, moves = 0, slowest = 0;
for (let g = 0; g < most && Date.now() < until; g++) {
  const at = g % n, { rt } = start(game, n, {}, from + g, { seats: seats(n, "ai") }), random = createRng(from + g + 1);
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!, mine = s.turn === at, v = rt.view(h.seat) as never as Seen, t = performance.now();
    const m = move(mine ? one : others, v, h.seat, random), took = performance.now() - t;
    if (mine) { ms += took; moves++; slowest = Math.max(slowest, took); }
    if (!rt.submit(h.seat, m as never, "ai").ok) throw new Error(`refused ${JSON.stringify(m)}`);
  }
  const { houses } = rt.state as State, top = Math.max(...houses.map((h) => h.score)), tied = houses.filter((h) => h.score === top), me = houses[at]!;
  const lead = me.score - houses.filter((h) => h !== me).reduce((a, h) => a + h.score, 0) / (n - 1);
  games++; wins += tied.includes(me) ? 1 / tied.length : 0; ahead += lead; squares += lead * lead; points += me.score;
  for (const [k, x] of Object.entries(me.by)) by[k] = (by[k] ?? 0) + x;
}
const p = wins / games, a = ahead / games, r = (x: number) => +x.toFixed(1);
console.log(JSON.stringify({ players: n, one: process.argv[4], others: process.argv[5], games, wins: r(100 * p), error: r(100 * Math.sqrt((p * (1 - p)) / games)), fair: r(100 / n), ahead: r(a), aheadError: r(Math.sqrt((squares / games - a * a) / games)), points: r(points / games), from: Object.fromEntries(Object.entries(by).map(([k, x]) => [k, Math.round((100 * x) / points)])), ms: r(ms / moves), slowest: Math.round(slowest) }));
