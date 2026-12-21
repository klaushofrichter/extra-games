// Nebula Express's AI study (E-121, E-122), as Copper Pipes' scripts/pipes-characters.ts (E-118): many games of
// scripts/nebula-sim.ts in parallel jobs, balanced seating (--orders: every AI in every seat, every pair at every
// distance), then tables in Markdown for docs/nebula-express-ai.md.
//
//   npm run sim:nebula-characters -- --study characters --players 4,8 --maps pocket,ring,spiral --games 4=480,8=504
//                                    [--levels easy,normal,hard] [--variant events:off,modules:off,toll:2,length:short]
//                                    [--jobs 4] [--out DIR] [--json all.json] [--seed 1]
//   npm run sim:nebula-characters -- --study levels --players 4,8 --maps ring --games 4=480,8=490 [--characters …]
//                                    [--pairs normal-hard,easy-normal,easy-hard]
//
// characters: per level, all five characters at one level, every four of them at 4 players (one each), two each of
// every four at 8 players, one each at 5, all five and each in turn twice at 6, and every ordered pair at 2 players; a
// character's win rate is over all its seats. levels: one character at a time, half the table at each of two levels
// (Easy–Normal, Normal–Hard, Easy–Hard); the higher half's share of the games won. --out keeps each job's result and
// skips jobs already done. --seed S: job n plays the seeds from S + 100,003 · n (default 1), so a second sweep with
// another S is a fresh sample.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { CHARACTER_NAMES, LEVEL_NAMES } from "../games/nebula-express/ai/agent.ts";
import { allOrders, arg, wilson, type GameFacts, type SimResult } from "./nebula-sim.ts";

interface Job {
  key: string;
  study: string;
  players: number;
  map: string;
  variant: string;
  pool: string[];
  games: number;
  seed: number;
  meta: Record<string, string>;
}

const variantArgs = (v: string) => {
  if (v === "default") return [];
  const [k, val] = v.split(":");
  if (k === "events" && val === "off") return ["--no-events"];
  if (k === "modules" && val === "off") return ["--no-modules"];
  if (k === "toll") return ["--toll", val];
  if (k === "length") return ["--length", val];
  throw new Error(`unknown variant ${v}`);
};
/** The pairs of levels the levels study plays, lower level first, in the report's order. */
const ALL_PAIRS = [["easy", "normal"], ["normal", "hard"], ["easy", "hard"]];
/** Round n up to a multiple of the number of distinct orders, so every order is played equally often. */
const roundUp = (n: number, m: number) => Math.max(m, Math.ceil(n / m) * m);

function plan(args: string[]): Job[] {
  const study = arg(args, "--study") ?? "characters";
  const players = (arg(args, "--players") ?? "4,8").split(",").map(Number);
  const maps = (arg(args, "--maps") ?? "pocket,ring,spiral").split(",");
  const variants = (arg(args, "--variant") ?? "default").split(",");
  const per = Object.fromEntries((arg(args, "--games") ?? "2=200,4=480,5=480,8=504").split(",").map((x) => x.split("=").map(Number)));
  const levels = (arg(args, "--levels") ?? LEVEL_NAMES.join(",")).split(",");
  const chars = (arg(args, "--characters") ?? CHARACTER_NAMES.join(",")).split(",");
  // levels: which pairs of levels (--pairs normal-hard,easy-normal); all three by default.
  const pairs = arg(args, "--pairs")?.split(",").map((x) => x.split("-")) ?? ALL_PAIRS;
  const jobs: Job[] = [];
  const base = Number(arg(args, "--seed") ?? 1);
  // Every job its own seeds: jobs that share seeds share the deals' luck, which then sticks to a position in the pool
  // (and so to the characters that sit there) instead of averaging out.
  const add = (j: Omit<Job, "key" | "seed">) => jobs.push({ ...j, key: `${j.study}-${j.players}-${j.map}-${j.variant}-${j.pool.join("+")}`.replace(/[:]/g, "_"), seed: base + jobs.length * 100003 });
  for (const map of maps)
    for (const variant of variants)
      for (const p of players) {
        const n = per[p] ?? 400;
        if (study === "characters")
          for (const lv of levels) {
            const pools: string[][] =
              p === 2
                ? chars.flatMap((a, i) => chars.slice(i + 1).map((b) => [a, b]))
                : p === 5
                  ? [chars]
                  : p === 6
                    ? chars.map((twice) => [...chars, twice])
                    : chars.map((_, skip) => chars.filter((__, k) => k !== skip));
            for (const pool of pools) {
              const full = p === 8 ? [...pool, ...pool] : pool;
              const orders = allOrders(full.map((c) => `${lv}:${c}`), p).length;
              add({ study, players: p, map, variant, pool: full.map((c) => `${lv}:${c}`), games: roundUp(Math.ceil(n / pools.length), orders <= 120 ? orders : 1), meta: { level: lv } });
            }
          }
        else
          for (const c of chars)
            for (const [a, b] of pairs) {
              const pool = Array.from({ length: p }, (_, k) => `${k < p / 2 ? a : b}:${c}`);
              const orders = allOrders(pool, p).length;
              add({ study, players: p, map, variant, pool, games: roundUp(Math.ceil(n / chars.length), orders <= 120 ? orders : 1), meta: { character: c, low: a, high: b } });
            }
      }
  return jobs;
}

function run(job: Job, out: string): Promise<SimResult & { ms: number }> {
  const file = join(out, `${job.key}.json`);
  if (existsSync(file)) return Promise.resolve(JSON.parse(readFileSync(file, "utf8")));
  const a = ["scripts/nebula-sim.ts", "--players", String(job.players), "--games", String(job.games), "--map", job.map, "--ai", job.pool.join(","), "--orders", "--seed", String(job.seed), "--json", file, ...variantArgs(job.variant)];
  return new Promise((resolve, reject) =>
    execFile("node", a, { cwd: join(import.meta.dirname, ".."), maxBuffer: 1 << 26 }, (err) => {
      if (!existsSync(file)) return reject(err ?? new Error(`no result for ${job.key}`));
      resolve(JSON.parse(readFileSync(file, "utf8")));
    }),
  );
}

/** Per agent label over a set of results: seats, share won, win rate interval, % of par, Smiles, place. */
function byAgent(results: SimResult[], label: (a: string) => string) {
  const by = new Map<string, { n: number; w: number; par: number; smiles: number; place: number }>();
  for (const r of results)
    for (const g of r.games as GameFacts[])
      g.agents.forEach((a, seat) => {
        const k = label(a);
        const e = by.get(k) ?? { n: 0, w: 0, par: 0, smiles: 0, place: 0 };
        e.n++;
        e.w += g.share[seat];
        e.par += 1 / g.agents.length;
        e.smiles += g.smiles[seat];
        e.place += g.place[seat];
        by.set(k, e);
      });
  return Object.fromEntries([...by.entries()].map(([k, e]) => [k, { seats: e.n, ...wilson(e.w, e.n), par: e.par / e.n, ofPar: e.w / e.n / (e.par / e.n), smiles: e.smiles / e.n, place: e.place / e.n }]));
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const out = arg(args, "--out") ?? join(tmpdir(), "nebula-study");
  mkdirSync(out, { recursive: true });
  const jobs = plan(args);
  const width = Number(arg(args, "--jobs") ?? cpus().length);
  const t0 = Date.now();
  const results = new Map<string, SimResult & { ms: number }>();
  let next = 0,
    done = 0;
  const games = jobs.reduce((a, j) => a + j.games, 0);
  console.error(`${jobs.length} jobs, ${games} games, ${width} at a time, results in ${out}`);
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (next < jobs.length) {
        const j = jobs[next++];
        results.set(j.key, await run(j, out));
        done++;
        if (done % 5 === 0 || done === jobs.length) console.error(`  ${done}/${jobs.length} jobs, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      }
    }),
  );
  const problems = [...results.values()].flatMap((r) => r.problems);
  const lines: string[] = [];
  const pct = (x: number) => (100 * x).toFixed(1);
  const cell = (r: { rate: number; low: number; high: number; ofPar: number; par: number }) => {
    const s = `${pct(r.rate)} ±${pct((r.high - r.low) / 2)} · ${Math.round(100 * r.ofPar)} %`;
    return r.low > r.par ? `**${s}**` : r.high < r.par ? `*${s}*` : s;
  };
  const study = arg(args, "--study") ?? "characters";
  const groups = new Map<string, Job[]>();
  for (const j of jobs) {
    const g = `${j.map}|${j.variant}|${j.players}|${study === "characters" ? j.meta.level : j.meta.character}`;
    groups.set(g, [...(groups.get(g) ?? []), j]);
  }
  const summary: any[] = [];
  if (study === "characters") {
    const chars = (arg(args, "--characters") ?? CHARACTER_NAMES.join(",")).split(",");
    lines.push(`| Map | Variant | Players | Level | Games | ${chars.join(" | ")} |`, `| --- | --- | --- | --- | --- | ${chars.map(() => "---").join(" | ")} |`);
    for (const [g, js] of groups) {
      const [map, variant, players, level] = g.split("|");
      const rs = js.map((j) => results.get(j.key)!);
      const by = byAgent(rs, (a) => a.split(":")[1]);
      summary.push({ map, variant, players: +players, level, games: rs.reduce((a, r) => a + r.games.length, 0), by });
      lines.push(`| ${map} | ${variant} | ${players} | ${level} | ${rs.reduce((a, r) => a + r.games.length, 0)} | ${chars.map((c) => (by[c] ? cell(by[c]) : "–")).join(" | ")} |`);
    }
  } else {
    lines.push("| Map | Variant | Players | Character | Normal's half v Easy | Hard's half v Normal | Hard's half v Easy |", "| --- | --- | --- | --- | --- | --- | --- |");
    for (const [g, js] of groups) {
      const [map, variant, players, character] = g.split("|");
      const cells: string[] = [];
      const row: any = { map, variant, players: +players, character };
      for (const [a, b] of ALL_PAIRS) {
        const j = js.find((x) => x.meta.low === a && x.meta.high === b);
        // A pair left out with --pairs: no cell.
        if (!j) {
          cells.push("–");
          continue;
        }
        const r = results.get(j.key)!;
        const won = r.games.reduce((s, x) => s + x.agents.reduce((t, ag, seat) => t + (ag.startsWith(b) ? x.share[seat] : 0), 0), 0);
        const w = wilson(won, r.games.length);
        row[`${b}-${a}`] = { games: r.games.length, ...w };
        cells.push(`${w.rate >= 0.6 ? "**" : ""}${pct(w.rate)} ±${pct((w.high - w.low) / 2)}${w.rate >= 0.6 ? "**" : ""}`);
      }
      summary.push(row);
      lines.push(`| ${map} | ${variant} | ${players} | ${character} | ${cells.join(" | ")} |`);
    }
  }
  console.log(lines.join("\n"));
  console.log(`\n${games} games in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${problems.length ? `${problems.length} problems:\n${problems.slice(0, 20).join("\n")}` : "no problems: every order legal, every game ended and replayed exactly"}`);
  const json = arg(args, "--json");
  if (json) writeFileSync(json, JSON.stringify({ study, games, ms: Date.now() - t0, problems: problems.length, summary }, null, 1));
  process.exit(problems.length ? 1 : 0);
}
