// Copper Pipes: which AI character wins most at the same level (E-096, E-118), and what a level is worth (E-118)? Runs
// the simulation tool (pipes-sim.ts) over a matrix of tables, in parallel jobs, and prints for each AI player its win
// rate (a shared win counts as a share: 1/k to each of k winners) with its 95 % interval, the rate as a percentage of
// par (an even share, one in the number of players), its average score and its average finishing place.
//
//   node scripts/pipes-characters.ts [--study characters|levels] [--games 3000 | --games 4=24000,8=25200] [--jobs 4]
//        [--players 2,4,8] [--levels easy,normal,hard] [--variants scoring:on,scoring:off,survival:on,survival:off]
//        [--character longpipe] [--chunk 1200] [--out dir] [--json out.json]
//   npm run sim:characters -- --games 500
//
// --study characters (the default): at each level, the four characters around the table (two of each at 8 players).
// --study levels: one character (--character) against itself at different levels: a mixed table (4 players: Easy,
//   Normal, Hard and a second Normal; 8 players: three Easy, three Normal, two Hard) and each pair of levels head to
//   head (half the table at each).
// Seating (E-118): every game seats one of all the distinct orders of its players around the table (pipes-sim
// --orders), the game with seed S the ((S - 1) mod P)-th of P, and --games is rounded up to a multiple of P, so every
// order is played equally often: every player in every seat, every pair at every distance (4 players: the 24
// permutations; 8 players, two of each character: 2520). The rules draw the first player at random (E-098). (Before
// E-118 one line-up was turned a seat every game, which kept each character's neighbours the same; E-115's three
// line-ups at 2 players are now the 12 ordered pairs.)
// --variants: the ways to win with the Boiler on or off (mode:boiler). --chunk: games per job. --out: keep each job's
// results there and skip the jobs already done, so an interrupted run resumes (the default is a new temporary folder).
// Progress goes to stderr. Exits 1 if any game had a problem (a refused move, a deadlock, a crash, a game that does not
// replay); the problems are counted with the rest of the results, not thrown away.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { allOrders, summarise, type SimResult } from "./pipes-sim.ts";

export const CHARS = ["cautious", "longpipe", "boiler", "saboteur"];
export const LEVELS = ["easy", "normal", "hard"];

export interface Config {
  /** "characters" or "levels". */
  study: string;
  /** What sits at the table: a level (characters study), "mix" or "easy-hard" … (levels study). */
  table: string;
  players: number;
  mode: string;
  boiler: string;
  /** The pool of AI players (level:character), seated in all its orders. */
  pool: string[];
  games: number;
}

/** Games for this many players: "3000" for all, or "4=24000,8=25200". */
export function gamesFor(spec: string, players: number): number {
  if (!spec.includes("=")) return Number(spec);
  for (const part of spec.split(",")) {
    const [n, g] = part.split("=");
    if (Number(n) === players) return Number(g);
  }
  throw new Error(`--games ${spec}: no number of games for ${players} players`);
}
const roundUp = (g: number, p: number) => Math.ceil(g / p) * p;

/** The tables of a study. */
export function configs(o: { study: string; games: string; players: number[]; levels: string[]; variants: string[]; character: string }): Config[] {
  const out: Config[] = [];
  const add = (table: string, players: number, pool: string[]) => {
    const p = allOrders(pool, players).length;
    for (const v of o.variants) {
      const [mode, boiler] = v.split(":");
      out.push({ study: o.study, table, players, mode, boiler, pool, games: roundUp(gamesFor(o.games, players), p) });
    }
  };
  for (const n of o.players) {
    if (o.study === "characters")
      for (const level of o.levels)
        add(
          level,
          n,
          CHARS.map((c) => `${level}:${c}`),
        );
    else {
      const c = o.character;
      const mix = n <= 4 ? ["easy", "normal", "hard", "normal"].slice(0, n) : [...Array(3).fill("easy"), ...Array(3).fill("normal"), ...Array(n - 6).fill("hard")];
      add("mix", n, mix.map((l) => `${l}:${c}`));
      for (let i = 0; i < o.levels.length; i++)
        for (let j = i + 1; j < o.levels.length; j++) {
          const half = n / 2;
          add(`${o.levels[i]}-${o.levels[j]}`, n, [...Array(Math.ceil(half)).fill(`${o.levels[i]}:${c}`), ...Array(Math.floor(half)).fill(`${o.levels[j]}:${c}`)]);
        }
    }
  }
  return out;
}

export interface Row {
  study: string;
  table: string;
  players: number;
  mode: string;
  boiler: string;
  agent: string;
  games: number;
  seats: number;
  rate: number;
  low: number;
  high: number;
  par: number;
  /** Win rate ÷ par (1 = an even share). */
  ofPar: number;
  score: number;
  place: number;
  len: number;
  /** Share of the games with a shared win. */
  ties: number;
  problems: number;
}

/** Merge the results of a table and summarise them per AI player. */
export function rowsOf(c: Config, r: SimResult): Row[] {
  const ties = r.games.filter((g) => g.share.filter((x) => x > 0).length > 1).length / Math.max(1, r.games.length);
  const par = 1 / c.players;
  return summarise(r).map((x) => ({
    study: c.study,
    table: c.table,
    players: c.players,
    mode: c.mode,
    boiler: c.boiler,
    agent: x.agent,
    games: r.games.length,
    seats: x.seats,
    rate: x.rate,
    low: x.low,
    high: x.high,
    par,
    ofPar: x.rate / par,
    score: x.score,
    place: x.place,
    len: x.len,
    ties,
    problems: r.problems.length,
  }));
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(k);
    return i >= 0 ? args[i + 1] : d;
  };
  const study = arg("--study", "characters");
  const o = {
    study,
    games: arg("--games", "3000"),
    players: arg("--players", study === "levels" ? "4,8" : "2,4,8").split(",").map(Number),
    levels: arg("--levels", "easy,normal,hard").split(","),
    variants: arg("--variants", "scoring:on,scoring:off,survival:on,survival:off").split(","),
    character: arg("--character", "longpipe"),
  };
  const jobs = Number(arg("--jobs", "4"));
  const chunk = Number(arg("--chunk", "1200"));
  const dir = args.includes("--out") ? arg("--out", "") : mkdtempSync(join(tmpdir(), "pipes-characters-"));
  mkdirSync(dir, { recursive: true });

  interface Job {
    c: Config;
    seed: number;
    games: number;
    file: string;
  }
  const tables = configs(o);
  const jobList: Job[] = [];
  for (const c of tables)
    for (let s = 1; s <= c.games; s += chunk) {
      const g = Math.min(chunk, c.games - s + 1);
      jobList.push({ c, seed: s, games: g, file: join(dir, `${c.study}-${c.table}-${c.players}-${c.mode}-${c.boiler}-${s}.json`) });
    }
  const total = jobList.reduce((a, j) => a + j.games, 0);
  const todo = jobList.filter((j) => !existsSync(j.file));
  let done = total - todo.reduce((a, j) => a + j.games, 0);
  const t0 = Date.now();
  const done0 = done;
  console.error(`${tables.length} tables, ${total} games, ${done} already done (in ${dir}), ${jobs} jobs`);

  function go(j: Job): Promise<void> {
    const tmp = `${j.file}.part`;
    const a = ["scripts/pipes-sim.ts", "--players", String(j.c.players), "--games", String(j.games), "--mode", j.c.mode, "--ai", j.c.pool.join(","), "--orders", "--seed", String(j.seed), "--json", tmp];
    if (j.c.boiler === "off") a.push("--no-boiler");
    return new Promise((resolve, reject) => {
      const p = spawn(process.execPath, a, { stdio: ["ignore", "ignore", "inherit"] });
      // pipes-sim exits 1 when a game had a problem, after writing its results: they are counted below, with the rest.
      p.on("exit", (code) => {
        if (!((code === 0 || code === 1) && existsSync(tmp))) return reject(new Error(`${j.file}: exit ${code}`));
        renameSync(tmp, j.file);
        done += j.games;
        const s = (Date.now() - t0) / 1000;
        const eta = ((total - done) * s) / Math.max(1, done - done0);
        console.error(`${new Date().toISOString().slice(11, 19)} ${done}/${total} games (${((100 * done) / total).toFixed(1)} %), ${s.toFixed(0)} s, about ${(eta / 60).toFixed(0)} min left: ${j.c.study} ${j.c.table} ${j.c.players}p ${j.c.mode} ${j.c.boiler} from seed ${j.seed}${code ? " (with problems)" : ""}`);
        resolve();
      });
    });
  }
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) await go(j);
    }),
  );

  const pct = (x: number) => (100 * x).toFixed(1);
  const table: Row[] = [];
  let problems = 0;
  for (const c of tables) {
    const merged: SimResult = { games: [], problems: [] };
    for (const j of jobList.filter((x) => x.c === c)) {
      const r = JSON.parse(readFileSync(j.file, "utf8")) as SimResult;
      merged.games.push(...r.games);
      merged.problems.push(...r.problems);
    }
    problems += merged.problems.length;
    const rows = rowsOf(c, merged);
    table.push(...rows);
    const order = [...new Set(c.pool)];
    const line = order.map((a) => {
      const x = rows.find((r) => r.agent === a)!;
      return `${a} ${pct(x.rate)} (${pct(x.low)}–${pct(x.high)}) ${(100 * x.ofPar).toFixed(0)} % of par, score ${x.score.toFixed(1)}, place ${x.place.toFixed(2)}`;
    });
    console.log(`${c.table.padEnd(11)} ${c.players}p ${c.mode.padEnd(9)} boiler ${c.boiler.padEnd(3)} ${merged.games.length} games, par ${pct(1 / c.players)} %, ties ${pct(rows[0].ties)} %: ${line.join("; ")}`);
  }
  console.log(`${total} games, ${((Date.now() - t0) / 1000).toFixed(0)} s; ${problems ? `${problems} problems` : "no problems"}`);
  const json = args.indexOf("--json");
  if (json >= 0) writeFileSync(args[json + 1], JSON.stringify(table, null, 1));
  process.exit(problems ? 1 : 0);
}
