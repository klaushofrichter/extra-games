// Skat AI benchmark (E-056, E-057, E-064): AI-only hands on games-service's own runtime, one agent per seat, and what
// came of them: Seeger-Fabian points per hand per agent, the declarer's win rate per game type and agent, how often a
// hand is passed in, the bids, and the time and search nodes each decision takes (mean, p95, max).
//
// Duplicate style: every list of hands (36 by default) is played once per rotation of the agents round the seats,
// with the same deals (the deals' seed is a setting), so each agent holds every seat's cards. --jobs splits the lists
// over that many processes.
//
// Usage: node scripts/skat-bench.ts [--hands 2000] [--agents strong,basic,basic] [--seed 1] [--jobs 4] [--per 36]
//        SKAT_TUNING='{"bidMargin":-20}' node scripts/skat-bench.ts …   (other knobs of the strong player)
//        SKAT_EXPERT='{"playNodes":400000}' node scripts/skat-bench.ts --agents expert,strong,strong …   (the expert's)
// Not part of CI; `npm test` runs a few hands of it (tests/skat-ai.test.ts).
import { spawn } from "node:child_process";
import { join } from "node:path";
import { loadGames, settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import { GameRuntime, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { seatEdges } from "../.games-service/packages/protocol/src/index.ts";
import { AGENTS } from "../games/skat/ai/agent.ts";
import { EXPERT, searchNodes, TUNING } from "../games/skat/ai/pimc.ts";
import type { SeatView } from "../games/skat/skat.ts";

// SKAT_TUNING='{"bidMargin":-20}' tries other knobs of the strong player (pimc.ts TUNING) without editing it.
// SKAT_EXPERT='{…}' does the same for the expert player (EXPERT, E-064).
if (process.env.SKAT_TUNING) Object.assign(TUNING, JSON.parse(process.env.SKAT_TUNING));
if (process.env.SKAT_EXPERT) Object.assign(EXPERT, JSON.parse(process.env.SKAT_EXPERT));

const arg = (name: string, d: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : d;
};

export interface BenchResult {
  hands: number;
  passedIn: number;
  lists: number;
  /** Per agent: points, hands, games declared, won, bid sum; per game kind: declared and won. */
  agents: Record<string, { points: number; hands: number; declared: number; won: number; bids: number; kinds: Record<string, { n: number; won: number }> }>;
  /** Per agent and phase: every decision's time in ms, and its search nodes (the same on every machine). */
  times: Record<string, number[]>;
  nodes: Record<string, number[]>;
}

/** Plays `lists` lists (of `per` hands) for the given agents, rotating them round the seats; returns the tallies. */
export async function bench(o: { agents: string[]; lists: number[]; per: number; seed: number; hands?: number }): Promise<BenchResult> {
  const players = o.agents.length;
  const game = (await loadGames(join(import.meta.dirname, "..", "games"))).get("skat")!;
  const out: BenchResult = { hands: 0, passedIn: 0, lists: 0, agents: {}, times: {}, nodes: {} };
  for (const g of o.lists) {
    const deals = Math.floor(g / players), rot = g % players;
    const seatAgents = o.agents.map((_, i) => o.agents[(i + rot) % players]);
    const edges = seatEdges(4);
    const seats = Array.from({ length: players }, (_, i) => ({ seat: i, playerId: `p${i}`, name: `${seatAgents[i]}-${i}`, kind: "ai" as const, edge: edges[i] }));
    const clock = new VirtualClock();
    const settings = settingsWithDefaults(game.manifest, { hands: String(o.per), seed: (o.seed * 1000 + deals) % 1000000 });
    const rt = new GameRuntime(game.manifest, game.def, o.seed * 100000 + deals, settings, seats, clock, { aiOptions: {} });
    const rng = { random: createRng(o.seed * 7919 + g) };
    let handsLeft = o.hands ?? Infinity;
    for (let guard = 0; !rt.over && guard < 100000; guard++) {
      const s = rt.state as { turn: number | null; phase: string; list: unknown[] };
      if (s.list.length >= handsLeft) break;
      if (s.turn === null) {
        clock.advance();
        continue;
      }
      const view = rt.view(s.turn) as unknown as SeatView;
      const n0 = searchNodes();
      const t0 = performance.now();
      const m = AGENTS[seatAgents[s.turn]].choose(view, rng);
      const ms = performance.now() - t0;
      (out.times[`${seatAgents[s.turn]} ${s.phase}`] ??= []).push(ms);
      (out.nodes[`${seatAgents[s.turn]} ${s.phase}`] ??= []).push(searchNodes() - n0);
      const r = rt.submit(s.turn, m as never, "ai") as { ok?: boolean; reason?: string } | undefined;
      if (r && r.ok === false) throw new Error(`refused: ${r.reason} for ${JSON.stringify(m)}`);
    }
    out.lists++;
    const st = rt.state as { list: { passedIn: boolean; declarer: number | null; won: boolean; bid: number; contract: { game: string; hand: boolean; ouvert: boolean } | null; scores: Record<number, number> }[] };
    for (const e of st.list) {
      out.hands++;
      for (let i = 0; i < players; i++) {
        const a = (out.agents[seatAgents[i]] ??= { points: 0, hands: 0, declared: 0, won: 0, bids: 0, kinds: {} });
        a.points += e.scores[i];
        a.hands++;
      }
      if (e.passedIn) {
        out.passedIn++;
        continue;
      }
      const c = e.contract!;
      const kind = `${c.game.length === 1 ? "Suit" : c.game === "grand" ? "Grand" : "Null"}${c.ouvert ? " Ouvert" : ""}${c.hand ? " Hand" : ""}`;
      const a = out.agents[seatAgents[e.declarer!]];
      a.declared++;
      a.bids += e.bid;
      if (e.won) a.won++;
      const k = (a.kinds[kind] ??= { n: 0, won: 0 });
      k.n++;
      if (e.won) k.won++;
    }
  }
  return out;
}

function merge(rs: BenchResult[]): BenchResult {
  const out: BenchResult = { hands: 0, passedIn: 0, lists: 0, agents: {}, times: {}, nodes: {} };
  for (const r of rs) {
    out.hands += r.hands;
    out.passedIn += r.passedIn;
    out.lists += r.lists;
    for (const [k, v] of Object.entries(r.times)) (out.times[k] ??= []).push(...v);
    for (const [k, v] of Object.entries(r.nodes)) (out.nodes[k] ??= []).push(...v);
    for (const [k, v] of Object.entries(r.agents)) {
      const a = (out.agents[k] ??= { points: 0, hands: 0, declared: 0, won: 0, bids: 0, kinds: {} });
      a.points += v.points;
      a.hands += v.hands;
      a.declared += v.declared;
      a.won += v.won;
      a.bids += v.bids;
      for (const [kk, kv] of Object.entries(v.kinds)) {
        const x = (a.kinds[kk] ??= { n: 0, won: 0 });
        x.n += kv.n;
        x.won += kv.won;
      }
    }
  }
  return out;
}

export function report(r: BenchResult, title: string): string {
  const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");
  const lines = [title, `${r.hands} hands in ${r.lists} lists; passed in ${r.passedIn} (${pct(r.passedIn, r.hands)})`];
  lines.push("agent      SF/hand  declared  won     avg bid");
  for (const [k, a] of Object.entries(r.agents))
    lines.push(`${k.padEnd(10)} ${(a.points / a.hands).toFixed(1).padStart(7)}  ${pct(a.declared, a.hands).padStart(7)}  ${pct(a.won, a.declared).padStart(6)}  ${(a.bids / Math.max(1, a.declared)).toFixed(1).padStart(6)}`);
  lines.push("declarer's games by kind (games, won):");
  for (const [k, a] of Object.entries(r.agents))
    lines.push(`  ${k}: ` + Object.entries(a.kinds).sort((x, y) => y[1].n - x[1].n).map(([kk, v]) => `${kk} ${v.n} ${pct(v.won, v.n)}`).join(", "));
  lines.push("time per decision (ms): n, mean, p95, max; search nodes (millions): mean, p95, max");
  const stats = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    return { n: s.length, mean: s.reduce((a, b) => a + b, 0) / s.length, p95: s[Math.floor(s.length * 0.95)], max: s.at(-1)! };
  };
  for (const [k, v] of Object.entries(r.times).sort()) {
    const t = stats(v), n = stats(r.nodes[k] ?? [0]);
    const m = (x: number) => (x / 1e6).toFixed(2).padStart(6);
    lines.push(`  ${k.padEnd(18)} ${String(t.n).padStart(7)} ${t.mean.toFixed(1).padStart(7)} ${t.p95.toFixed(1).padStart(7)} ${t.max.toFixed(1).padStart(7)}   ${m(n.mean)} ${m(n.p95)} ${m(n.max)}`);
  }
  return lines.join("\n");
}

if (import.meta.main) {
  const agents = arg("agents", "strong,basic,basic").split(",");
  const per = Number(arg("per", "36"));
  const seed = Number(arg("seed", "1"));
  const hands = Number(arg("hands", "2000"));
  const jobs = Number(arg("jobs", "1"));
  if (agents.length !== 3 || agents.some((a) => !AGENTS[a])) {
    console.error(`--agents needs 3 of: ${Object.keys(AGENTS).join(", ")}`);
    process.exit(1);
  }
  // Whole rotations: lists come in groups of three with the same deals.
  const nLists = Math.ceil(hands / per / 3) * 3;
  const part = arg("part", "");
  if (part) {
    const [i, n] = part.split("/").map(Number);
    const lists = Array.from({ length: nLists }, (_, g) => g).filter((g) => Math.floor(g / 3) % n === i);
    process.stdout.write(JSON.stringify(await bench({ agents, lists, per, seed })));
  } else if (jobs > 1) {
    const runs = Array.from({ length: jobs }, (_, i) =>
      new Promise<BenchResult>((resolve, reject) => {
        const p = spawn(process.execPath, [process.argv[1], ...process.argv.slice(2), "--part", `${i}/${jobs}`], { stdio: ["ignore", "pipe", "inherit"] });
        let text = "";
        p.stdout.on("data", (d) => (text += d));
        p.on("exit", (code) => (code === 0 ? resolve(JSON.parse(text)) : reject(new Error(`part ${i} failed`))));
      }),
    );
    console.log(report(merge(await Promise.all(runs)), `Skat AI benchmark: agents ${agents.join(", ")}, seed ${seed}, lists of ${per}, ${jobs} jobs`));
  } else {
    const lists = Array.from({ length: nLists }, (_, g) => g);
    console.log(report(await bench({ agents, lists, per, seed }), `Skat AI benchmark: agents ${agents.join(", ")}, seed ${seed}, lists of ${per}`));
  }
}
