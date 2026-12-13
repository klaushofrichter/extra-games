// Copper Pipes: how far the board's player scales must reach (E-107). Runs the simulation tool (pipes-sim.ts) over
// 1 to 8 players, "Longest pipe (points)" with the Boiler on and off, alone and in teams, and "Last front running", and
// prints the distribution of what the scales show: the highest score (with teams the highest team score) and, in Last
// front running, the longest pipe, at the end of each game and at its peak during play (a burst halves a score, so the
// peak can be above the end), with the 95th and 99th percentiles and the maximum. In parallel jobs.
//
//   node scripts/pipes-scale.ts [--games 2000] [--jobs 4] [--players 1,2,3,4,5,6,7,8] [--hand 3] [--json out.json]
//   npm run sim:scale -- --games 500
//
// AI players: a mix of levels and characters around the table (as tables mix people and AI players), turned a seat
// every game.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { playGame, type SimOptions } from "./pipes-sim.ts";

const args = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const LINEUP = ["hard:longpipe", "normal:cautious", "hard:boiler", "normal:saboteur", "easy:longpipe", "hard:cautious", "normal:boiler", "hard:saboteur"];

/** What one table shows: per game, the highest value at the end and at its peak during play. */
interface Cell {
  key: string;
  players: number;
  what: "points" | "points, no Boiler" | "team points" | "team points, no Boiler" | "pipe (last front running)";
  ends: number[];
  peaks: number[];
}

/** One cell, in this process: games with seeds 1…games. */
async function runCell(players: number, what: Cell["what"], games: number, hand: number): Promise<Cell> {
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  const game = (await loadGames(join(import.meta.dirname, "..", "games"))).get("copper-pipes")!;
  const survival = what.startsWith("pipe");
  const teams = what.startsWith("team");
  const shown = (v: any) => Math.max(...(v.order as number[]).map((x) => (survival ? v.fronts[x].len : teams ? v.sideScores[x] : v.scores[x])));
  let peak = 0;
  const o: SimOptions = {
    players,
    games,
    mode: survival ? "survival" : "scoring",
    teams,
    boiler: !what.includes("no Boiler"),
    hand,
    ai: LINEUP,
    onStep: (rt) => (peak = Math.max(peak, shown(rt.boardView()))),
  };
  const cell: Cell = { key: `${players}:${what}`, players, what, ends: [], peaks: [] };
  for (let k = 0; k < games; k++) {
    peak = 0;
    const r = playGame(game, o, 1 + k, k % LINEUP.length);
    if (!r.facts) continue;
    cell.ends.push(shown(r.rt.boardView()));
    cell.peaks.push(Math.max(peak, cell.ends.at(-1)!));
  }
  return cell;
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

if (import.meta.main) {
  const one = arg("--cell", "");
  if (one) {
    const [p, what, g, h, out] = one.split("|");
    writeFileSync(out, JSON.stringify(await runCell(Number(p), what as Cell["what"], Number(g), Number(h))));
    process.exit(0);
  }
  const games = Number(arg("--games", "2000"));
  const jobs = Number(arg("--jobs", "4"));
  const hand = Number(arg("--hand", "3"));
  const players = arg("--players", "1,2,3,4,5,6,7,8").split(",").map(Number);
  const dir = mkdtempSync(join(tmpdir(), "pipes-scale-"));
  const todo: { players: number; what: Cell["what"]; file: string }[] = [];
  for (const n of players)
    for (const what of ["points", "points, no Boiler", "team points", "team points, no Boiler", "pipe (last front running)"] as Cell["what"][]) {
      if (what.startsWith("team") && !(n >= 4 && n % 2 === 0)) continue;
      if (what.startsWith("pipe") && n < 2) continue;
      todo.push({ players: n, what, file: join(dir, `${todo.length}.json`) });
    }
  const t0 = Date.now();
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const t = todo[next++];
      await new Promise<void>((res, rej) => {
        const c = spawn(process.execPath, [import.meta.filename, "--cell", `${t.players}|${t.what}|${games}|${hand}|${t.file}`], { stdio: "inherit" });
        c.on("exit", (code) => (code ? rej(new Error(`${t.players} ${t.what}: exit ${code}`)) : res()));
      });
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  const cells: Cell[] = todo.map((t) => JSON.parse(readFileSync(t.file, "utf8")));
  console.log(`${games} games per line, hands of ${hand}, ${((Date.now() - t0) / 1000).toFixed(0)} s. "end": the highest value shown at the end of a game; "peak": the highest during play.`);
  console.log(`${"players".padEnd(8)}${"shows".padEnd(28)}${"end: mean".padStart(10)}${"p95".padStart(6)}${"p99".padStart(6)}${"max".padStart(6)}${"peak: p95".padStart(11)}${"p99".padStart(6)}${"max".padStart(6)}`);
  for (const c of cells)
    console.log(`${String(c.players).padEnd(8)}${c.what.padEnd(28)}${mean(c.ends).toFixed(1).padStart(10)}${String(pct(c.ends, 95)).padStart(6)}${String(pct(c.ends, 99)).padStart(6)}${String(Math.max(...c.ends)).padStart(6)}${String(pct(c.peaks, 95)).padStart(11)}${String(pct(c.peaks, 99)).padStart(6)}${String(Math.max(...c.peaks)).padStart(6)}`);
  const json = arg("--json", "");
  if (json) writeFileSync(json, JSON.stringify(cells.map((c) => ({ ...c, ends: undefined, peaks: undefined, hist: hist(c.peaks), endHist: hist(c.ends) }))));
}
function hist(xs: number[]) {
  const h: Record<number, number> = {};
  for (const x of xs) h[x] = (h[x] ?? 0) + 1;
  return h;
}
