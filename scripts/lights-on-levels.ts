// Lights On: the AI levels compared at every number of players (E-224, with Hard E-229). Two studies, one round a game, on the runtime a table
// runs, through the real rules and each seat's own view:
//   1. teams: the whole crew at one level, all stargazers at one level, all nine combinations. Who wins the round?
//   2. mixed: the levels sit in turn round the table and the roles fall as they fall. What does a level earn?
// Results in docs/lights-on-ai.md; the picture is made from the JSON by scripts/lights-on-levels-picture.py.
//
//   npm run sim:lights-on-levels -- [--games 5000] [--players 3,4,5,6,7,8] [--seed 500000001] [--jobs 4] [--out levels.json]
//
// Every table plays its own seeds; every 50th game is replayed from its log. Exits 1 on any problem.
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { loadLightsOn, playGame, type RoundFacts } from "./lights-on-game-sim.ts";

const LEVELS = ["easy", "normal", "hard"] as const;
type Level = (typeof LEVELS)[number];
interface Job { n: number; study: "teams" | "mixed"; crew: Level; stars: Level; games: number; seed: number }
/** Sums, so that the parts of a table add up. `by`: study 2's level-role pairs. */
interface Part { games: number; crewWins: number; turns: number; lights: number; bad: number; by: Record<string, { seats: number; points: number; won: number; fav: number; first: number }> }

const empty = (): Part => ({ games: 0, crewWins: 0, turns: 0, lights: 0, bad: 0, by: {} });
function count(p: Part, r: RoundFacts) {
  p.games++;
  p.crewWins += Number(r.crew);
  p.turns += r.turns;
  p.lights += r.lights;
  const got = r.gains.map((g) => g.win + g.fav), top = Math.max(...got), k = got.filter((x) => x === top).length;
  r.roles.forEach((role, i) => {
    const b = (p.by[`${r.levels[i]} ${role}`] ??= { seats: 0, points: 0, won: 0, fav: 0, first: 0 });
    b.seats++, (b.points += got[i]), (b.won += Number(r.gains[i].win > 0)), (b.fav += Number(r.gains[i].fav > 0)), (b.first += got[i] === top ? 1 / k : 0);
  });
}
function add(a: Part, b: Part) {
  for (const k of ["games", "crewWins", "turns", "lights", "bad"] as const) a[k] += b[k];
  for (const [k, v] of Object.entries(b.by)) {
    const x = (a.by[k] ??= { seats: 0, points: 0, won: 0, fav: 0, first: 0 });
    for (const f of ["seats", "points", "won", "fav", "first"] as const) x[f] += v[f];
  }
}

if (process.send) {
  const game = await loadLightsOn();
  process.on("message", (j: Job) => {
    const p = empty();
    for (let i = 0; i < j.games; i++) {
      try {
        const o = j.study === "teams" ? { byRole: { crew: j.crew, stars: j.stars } } : { levels: [...LEVELS] };
        for (const r of playGame(game, j.n, j.seed + i, { ...o, check: i % 50 === 0 })) count(p, r);
      } catch (e) {
        p.bad++;
        console.error(String(e));
      }
    }
    process.send!(p);
  });
  process.send("ready");
} else {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const games = Number(arg("games", "5000")), players = arg("players", "3,4,5,6,7,8").split(",").map(Number), seed = Number(arg("seed", "500000001")), PART = 250;
  const tables = players.flatMap((n) => [
    ...LEVELS.flatMap((crew) => LEVELS.map((stars) => ({ n, study: "teams" as const, crew, stars, total: empty() }))),
    { n, study: "mixed" as const, crew: "easy" as Level, stars: "easy" as Level, total: empty() },
  ]);
  const queue = tables.flatMap((t, k) => Array.from({ length: Math.ceil(games / PART) }, (_, i) => ({ t, job: { n: t.n, study: t.study, crew: t.crew, stars: t.stars, games: Math.min(PART, games - i * PART), seed: seed + k * 1_000_003 + i * PART } })));
  const start = Date.now();
  await Promise.all(Array.from({ length: Number(arg("jobs", "4")) }, () => new Promise<void>((done, fail) => {
    const w = fork(import.meta.filename);
    let now: (typeof queue)[number] | undefined;
    w.on("message", (m: Part | "ready") => {
      if (m !== "ready") add(now!.t.total, m);
      now = queue.shift();
      if (now) w.send(now.job);
      else w.kill(), done();
    });
    w.on("exit", (code) => code && fail(new Error(`a job ended with ${code}`)));
  })));
  const pct = (a: number, b: number) => `${((100 * a) / b).toFixed(1)} %`;
  for (const t of tables) {
    const p = t.total;
    if (t.study === "teams") console.log(`${t.n} players  crew ${t.crew.padEnd(6)} stars ${t.stars.padEnd(6)}  crew wins ${pct(p.crewWins, p.games)} of ${p.games}  (${(p.turns / p.games).toFixed(0)} turns)`);
    else
      for (const l of LEVELS) {
        const c = p.by[`${l} crew`], s = p.by[`${l} stars`];
        console.log(`${t.n} players  mixed ${l.padEnd(6)}  points ${((c.points + s.points) / (c.seats + s.seats)).toFixed(2)} (crew ${(c.points / c.seats).toFixed(2)}, stars ${(s.points / s.seats).toFixed(2)})  first ${((100 * t.n * (c.first + s.first)) / (c.seats + s.seats)).toFixed(0)} % of an even share`);
      }
  }
  const all = empty();
  for (const t of tables) add(all, t.total);
  console.log(`${all.games} rounds, ${all.bad} problems, ${((Date.now() - start) / 60000).toFixed(1)} min`);
  if (arg("out", "")) writeFileSync(arg("out", ""), JSON.stringify({ games: all.games, seed, tables }, null, 1));
  if (all.bad) process.exitCode = 1;
}
