// Nebula Express's map fairness (E-153): AI-only games on one map at one number of players (Normal AI players, every
// character in every seat by --orders), and per seat (its home) the share of the games won against par; the first
// company's share; rounds, how games end, lanes left, deliveries.
//
//   node scripts/nebula-fair.ts --map wheel --players 8 --games 400 [--seed 1] [--ai normal:tycoon,…] [--json out.json]
import { writeFileSync } from "node:fs";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
import { MAPS } from "../games/nebula-express/assets/maps.js";
import { seatNameOf } from "../games/nebula-express/engine/game.ts";
import { gameStats, loadNebula, simulate, wilson } from "./nebula-sim.ts";

const args = process.argv.slice(2);
const arg = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const map = arg("--map") ?? "twin";
const players = Number(arg("--players") ?? 2);
const games = Number(arg("--games") ?? 200);
const seed = Number(arg("--seed") ?? 1);
const ai = (arg("--ai") ?? "normal:tycoon,normal:guide,normal:baron,normal:explorer,normal:shuttle").split(",");
const game = await loadNebula();
const r = simulate(game, { players, games, map, ai, orders: true, seed });
const layout = (players <= 2 ? 2 : players <= 4 ? 4 : players <= 6 ? 6 : 8) as SeatLayout;
const edges = seatEdges(layout);
const seatsIn = Array.from({ length: players }, (_, i) => ({ seat: i, edge: edges[i] }));
const homes = seatsIn.map((s) => seatNameOf(seatsIn as any, s.seat));
const n = r.games.length;
const bySeat = homes.map((home, i) => {
  const w = r.games.reduce((a, g) => a + g.share[i], 0);
  const wl = wilson(w, n);
  return { home, ofPar: (w / n) * players, lo: wl.low * players, hi: wl.high * players, smiles: r.games.reduce((a, g) => a + g.smiles[i], 0) / n };
});
const total = MAPS[map].lanes.length;
const lanesLeft = r.games.reduce((a, g) => a + total - g.lanes.reduce((x, y) => x + y, 0), 0) / n;
const st = gameStats(r);
const out = { map, players, games: n, problems: r.problems.length, bySeat, spread: Math.max(...bySeat.map((b) => b.ofPar)) - Math.min(...bySeat.map((b) => b.ofPar)), first: st.first, rounds: st.rounds, endings: st.endings, ties: st.ties, lanesLeft, lanesTotal: total, delivered: st.delivered, smiles: st.smiles, tollShare: st.tollShare, clashesPerRound: st.clashesPerRound };
const json = arg("--json");
if (json) writeFileSync(json, JSON.stringify(out, null, 1));
console.log(`${map} ${players}p, ${n} games, ${r.problems.length} problems: ${bySeat.map((b) => `${b.home} ${(b.ofPar * 100).toFixed(0)}%`).join(" · ")}; first ${(st.first.ofPar * 100).toFixed(0)}% (${(st.first.low / st.first.par * 100).toFixed(0)}–${(st.first.high / st.first.par * 100).toFixed(0)}); rounds ${st.rounds.toFixed(1)}; lanes left ${lanesLeft.toFixed(1)}/${total}; delivered ${st.delivered.toFixed(1)}; smiles ${st.smiles.toFixed(0)}; tolls ${(st.tollShare * 100).toFixed(0)}%`);
if (r.problems.length) console.log(r.problems.slice(0, 5).join("\n"));
