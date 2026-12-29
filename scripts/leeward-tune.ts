// Finds the expert's weights by play: node scripts/leeward-run.ts tune.ts <minutes> <processes> [state file]
// The cross-entropy method: every round a dozen variations of the weights play the same games against clever players, with two,
// three and four at the table; the best third becomes the centre of the next round. The state file keeps it between runs.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { WEIGHTS, type Weights } from "../games/leeward/ai/expert.ts";
const minutes = Number(process.argv[2] ?? 10), procs = Number(process.argv[3] ?? 3), file = process.argv[4] ?? "tune.json", runner = new URL("leeward-run.ts", import.meta.url).pathname;
const keys = Object.keys(WEIGHTS) as (keyof Weights)[], POP = 12, BEST = 4;
type State = { round: number; mean: number[]; sd: number[]; log: string[] };
const s: State = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { round: 0, mean: keys.map((k) => Math.log(WEIGHTS[k])), sd: keys.map(() => 0.4), log: [] };
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const named = (x: number[]) => Object.fromEntries(keys.map((k, i) => [k, +Math.exp(x[i]!).toFixed(4)]));
const run = (n: number, x: number[], games: number, seed: number) => new Promise<number>((ok, no) => {
  const c = spawn(process.execPath, [runner, "expert.ts", String(n), "3600", JSON.stringify(named(x))], { env: { ...process.env, GAMES: String(games), SEED: String(seed) }, stdio: ["ignore", "pipe", "inherit"] });
  let out = "";
  c.stdout.on("data", (d) => (out += d));
  c.on("close", (code) => (code ? no(new Error(`exit ${code}`)) : ok(JSON.parse(out).ahead)));
});
for (const until = Date.now() + minutes * 60_000; Date.now() < until; ) {
  // (the centre itself plays along, unvaried)
  const all = Array.from({ length: POP }, (_, i) => ({ x: s.mean.map((m, k) => (i ? m + s.sd[k]! * normal() : m)), score: 0 })), jobs = all.flatMap((c) => [2, 3, 4].map((n) => ({ c, n }))), seed = 100_000 + s.round * 1000, games = s.round < 6 ? 14 : 24;
  await Promise.all(Array.from({ length: procs }, async () => { for (let j; (j = jobs.shift()); ) j.c.score += (await run(j.n, j.c.x, games, seed)) / 3; }));
  const centre = all[0]!.score, top = [...all].sort((a, b) => b.score - a.score).slice(0, BEST);
  s.mean = s.mean.map((m, k) => 0.3 * m + 0.7 * (top.reduce((a, c) => a + c.x[k]!, 0) / BEST));
  s.sd = s.sd.map((d, k) => { const m = top.reduce((a, c) => a + c.x[k]!, 0) / BEST; return Math.max(0.07, 0.6 * d + 0.4 * Math.sqrt(top.reduce((a, c) => a + (c.x[k]! - m) ** 2, 0) / BEST)); });
  s.round++;
  s.log.push(`${s.round}: centre ${centre.toFixed(1)}, best ${top.map((c) => c.score.toFixed(1)).join(" ")} | ${JSON.stringify(named(s.mean))}`);
  console.log(s.log.at(-1));
  writeFileSync(file, JSON.stringify(s));
}
