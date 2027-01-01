// Orbit Burn: the study of its AI players and modifiers (E-273), for docs/orbit-burn-ai.md and its picture.
//   node scripts/orbit-burn-study.ts <races a cell> <out.json> [processes, default 3]
// Two parts for every number of ships, 2 to 8, on the track the table takes for them, 3 laps, both directions half of the time,
// every ship dealt another modifier for one use: `levels`, where Easy and Normal pilots take turns round the grid, and `normal`, where
// all are Normal: what each place on the grid and each modifier won, how many shared the win, how long a race is.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { STYLES } from "../games/orbit-burn/ai/agent.ts";
import { cardsFor, MODS, pointsFor, type Mod, type Rules } from "../games/orbit-burn/engine/race.ts";
import { buildTrack, mapOf, MAPS } from "../games/orbit-burn/engine/track.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { race } from "./orbit-burn-sim.ts";

export interface Sum { seats: number; wins: number; points: number; blocked: number; used: number }
export interface Cell { part: "levels" | "normal"; n: number; map: string; races: number; rounds: number; winners: number[]; by: Record<string, Sum> }
const zero = (): Sum => ({ seats: 0, wins: 0, points: 0, blocked: 0, used: 0 });

export function cell(part: Cell["part"], n: number, races: number, from = 0): Cell {
  const map = MAPS.find((m) => m.ships >= n)!, tracks = [buildTrack(mapOf(map.id)), buildTrack(mapOf(`${map.id}-ccw`))];
  const out: Cell = { part, n, map: map.name, races, rounds: 0, winners: Array(n + 1).fill(0), by: {} };
  for (let k = from; k < from + races; k++) {
    const t = tracks[k % 2], random = createRng(k * 104729 + n * 13 + (part === "levels" ? 5 : 0)), pile: Mod[] = [...MODS];
    const rules: Rules = { laps: 3, cards: cardsFor(t, 3), thrusters: true, order: "leader", dock: "stop", swap: false, push: true };
    for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
    const has = pile.splice(0, n), level = has.map((_, i) => (part === "levels" && (i + (k >> 1)) % 2 ? "easy" : "normal"));
    // As at a table: an AI player gives an Emergency Brake back half of the time, for one that nobody has.
    has.forEach((m, i) => { if (m === "brake" && pile.length && random() < 0.5) (has[i] = pile.splice(Math.floor(random() * pile.length), 1)[0]), pile.push(m); });
    const x = race(t, rules, level.map((l) => (l === "easy" ? STYLES.casual : STYLES.steady)), has, k * 7919 + n), won = x.r.ships.filter((s) => s.place === 1).length;
    out.rounds += x.r.round - 1;
    out.winners[won]++;
    x.r.ships.forEach((s, i) => {
      for (const key of part === "levels" ? [level[i]] : [`grid ${x.grid.indexOf(i) + 1}`, has[i]]) {
        const d = (out.by[key] ??= zero());
        d.seats++; d.points += pointsFor(s.place, n); d.blocked += s.blocked;
        if (s.place === 1) d.wins += 1 / won; // a shared win is a share of one
        if (s.used) d.used++;
      }
    });
  }
  return out;
}

async function main() {
  const [, , racesArg, file, procs = "3", part, n, from] = process.argv;
  const races = Number(racesArg);
  if (part) return writeFileSync(file, JSON.stringify(cell(part as Cell["part"], Number(n), races, Number(from))));
  // In pieces, one process each, a few at a time.
  const dir = mkdtempSync(join(tmpdir(), "orbit-study-")), size = 1000, jobs: { part: Cell["part"]; n: number; from: number; races: number; file: string }[] = [];
  for (const p of ["levels", "normal"] as const) for (let k = 8; k >= 2; k--) for (let f = 0; f < races; f += size) jobs.push({ part: p, n: k, from: f, races: Math.min(size, races - f), file: join(dir, `${p}-${k}-${f}.json`) });
  const todo = [...jobs];
  const work = async () => {
    for (let j = todo.shift(); j; j = todo.shift()) {
      const { part: p, n: k, from: f, races: r, file: out } = j;
      await new Promise<void>((done, fail) => spawn(process.execPath, [import.meta.filename, String(r), out, "1", p, String(k), String(f)], { stdio: "inherit" }).on("exit", (c) => (c ? fail(new Error(`${out}: ${c}`)) : done())));
      if (todo.length % 14 === 0) console.log(`${jobs.length - todo.length} of ${jobs.length}`);
    }
  };
  await Promise.all(Array.from({ length: Number(procs) }, work));
  const cells = new Map<string, Cell>();
  for (const j of jobs) {
    const c = JSON.parse(readFileSync(j.file, "utf8")) as Cell, key = `${c.part} ${c.n}`, all = cells.get(key);
    if (!all) { cells.set(key, c); continue; }
    all.races += c.races; all.rounds += c.rounds;
    c.winners.forEach((w, i) => (all.winners[i] += w));
    for (const [k, d] of Object.entries(c.by)) { const a = (all.by[k] ??= zero()); for (const f of Object.keys(a) as (keyof Sum)[]) a[f] += d[f]; }
  }
  const list = [...cells.values()].sort((a, b) => a.part.localeCompare(b.part) || a.n - b.n);
  const version = JSON.parse(readFileSync(join(import.meta.dirname, "..", "games", "orbit-burn", "manifest.json"), "utf8")).version;
  writeFileSync(file, JSON.stringify({ version, races: list.reduce((a, c) => a + c.races, 0), cells: list }, null, 1) + "\n");
  // What a table shows: wins against an even share (100), and points a race.
  for (const c of list) console.log(c.part, c.n, `${(c.rounds / c.races).toFixed(1)} rounds, winners ${c.winners.slice(1).map((w) => `${((100 * w) / c.races).toFixed(1)}%`).join(" ")}`, Object.entries(c.by).sort().map(([k, d]) => `${k} ${Math.round((100 * c.n * d.wins) / d.seats)}`).join(", "));
}
if (process.argv[1] === import.meta.filename) await main();
