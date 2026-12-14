// Copper Pipes: which AI character wins most at the same level (E-096)? Runs the simulation tool (pipes-sim.ts) over a
// matrix of tables, in parallel jobs, with all four characters at one level around the table, and prints each
// character's win rate (a shared win counts as a share) with its 95 % interval against par.
//
//   node scripts/pipes-characters.ts [--games 3000] [--jobs 4] [--levels easy,normal,hard] [--players 2,4,8]
//                                    [--modes scoring,survival] [--boiler on,off] [--json out.json]
//   npm run sim:characters -- --games 500
//
// Seating: every game turns the line-up one seat further (pipes-sim), so each character plays from every seat and
// turn position. With two players, the three line-ups that go round the four characters in different orders take turns
// (Cautious, Long-pipe, Boiler-runner, Saboteur; Cautious, Boiler-runner, Long-pipe, Saboteur; Cautious, Long-pipe,
// Saboteur, Boiler-runner): together they seat every pair of characters next to each other twice, so every pair meets
// equally often (two line-ups, until E-115, met two pairs twice as often as the other four).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { summarise, type SimResult } from "./pipes-sim.ts";

const args = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const games = Number(arg("--games", "3000"));
const jobs = Number(arg("--jobs", "4"));
const levels = arg("--levels", "easy,normal,hard").split(",");
const players = arg("--players", "2,4,8").split(",").map(Number);
const modes = arg("--modes", "scoring,survival").split(",");
const boilers = arg("--boiler", "on,off").split(",");
const CHARS = ["cautious", "longpipe", "boiler", "saboteur"];
const LINEUPS = [CHARS, ["cautious", "boiler", "longpipe", "saboteur"], ["cautious", "longpipe", "saboteur", "boiler"]];

interface Run {
  level: string;
  players: number;
  mode: string;
  boiler: string;
  lineup: number;
  games: number;
  seed: number;
  file: string;
}
const dir = mkdtempSync(join(tmpdir(), "pipes-characters-"));
const runs: Run[] = [];
for (const level of levels)
  for (const n of players)
    for (const mode of modes)
      for (const boiler of boilers) {
        const parts = n === 2 ? LINEUPS.length : 1;
        for (let k = 0; k < parts; k++) {
          const g = Math.round(games / parts);
          runs.push({ level, players: n, mode, boiler, lineup: k, games: g, seed: 1 + k * g, file: join(dir, `${level}-${n}-${mode}-${boiler}-${k}.json`) });
        }
      }

function go(r: Run): Promise<void> {
  const ai = LINEUPS[r.lineup].map((c) => `${r.level}:${c}`).join(",");
  const a = ["scripts/pipes-sim.ts", "--players", String(r.players), "--games", String(r.games), "--mode", r.mode, "--ai", ai, "--seed", String(r.seed), "--json", r.file];
  if (r.boiler === "off") a.push("--no-boiler");
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, a, { stdio: ["ignore", "ignore", "inherit"] });
    // pipes-sim exits 1 when a game had a problem, after writing its results: they are counted below, with the rest.
    p.on("exit", (code) => (code === 0 || (code === 1 && existsSync(r.file)) ? resolve() : reject(new Error(`${r.file}: exit ${code}`))));
  });
}
const t0 = Date.now();
const queue = [...runs];
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let r = queue.shift(); r; r = queue.shift()) await go(r);
  }),
);

const pct = (x: number) => `${(100 * x).toFixed(1)}`;
const table: Record<string, unknown>[] = [];
const out: string[] = [];
let problems = 0;
for (const level of levels)
  for (const n of players)
    for (const mode of modes)
      for (const boiler of boilers) {
        const merged: SimResult = { games: [], problems: [] };
        for (const r of runs.filter((x) => x.level === level && x.players === n && x.mode === mode && x.boiler === boiler)) {
          const j = JSON.parse(readFileSync(r.file, "utf8")) as SimResult;
          merged.games.push(...j.games);
          merged.problems.push(...j.problems);
        }
        problems += merged.problems.length;
        const rows = summarise(merged);
        const par = 1 / n;
        const line = CHARS.map((c) => {
          const row = rows.find((x) => x.agent === `${level}:${c}`)!;
          table.push({ level, players: n, mode, boiler, character: c, seats: row.seats, rate: row.rate, low: row.low, high: row.high, par });
          return `${c} ${pct(row.rate)} (${pct(row.low)}–${pct(row.high)})`;
        });
        out.push(`${level.padEnd(7)} ${String(n)}p ${mode.padEnd(9)} boiler ${boiler.padEnd(3)} ${merged.games.length} games, par ${pct(par)} %: ${line.join(", ")}`);
      }
console.log(out.join("\n"));
console.log(`${runs.reduce((a, r) => a + r.games, 0)} games in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${problems ? `${problems} problems` : "no problems"}`);
const json = args.indexOf("--json");
if (json >= 0) writeFileSync(args[json + 1], JSON.stringify(table, null, 1));
process.exit(problems ? 1 : 0);
