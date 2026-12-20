// Nebula Express's map fairness (E-153): AI-only games on one map at one number of players (Normal AI players, every
// character in every seat by --orders), and per seat (its home) the share of the games won against par; the first
// company's share; rounds, how games end, lanes left, deliveries.
//
//   node scripts/nebula-fair.ts --map wheel --players 8 --games 400 [--seed 1] [--ai normal:tycoon,…] [--json out.json]
//                               [--edges south,north,east]   the seats' edges in seat-number order (E-180), if not
//                                                            the layout's first seats
import { writeFileSync } from "node:fs";
import { MAPS } from "../games/nebula-express/assets/maps.js";
import { seatNameOf } from "../games/nebula-express/engine/game.ts";
import { arg as argOf, gameStats, loadNebula, simulate, tableSeats, wilson } from "./nebula-sim.ts";

const args = process.argv.slice(2);
const arg = (k: string) => argOf(args, k);
const map = arg("--map") ?? "twin";
const players = Number(arg("--players") ?? 2);
const games = Number(arg("--games") ?? 200);
const seed = Number(arg("--seed") ?? 1);
const ai = (arg("--ai") ?? "normal:tycoon,normal:guide,normal:baron,normal:explorer,normal:shuttle").split(",");
const edges = arg("--edges")?.split(",");
const game = await loadNebula();
const r = simulate(game, { players, games, map, ai, orders: true, seed, edges });
const seatsIn = tableSeats(players, edges);
const homes = seatsIn.map((s) => seatNameOf(seatsIn, s.seat));
const n = r.games.length;
const bySeat = homes.map((home, i) => {
  const w = r.games.reduce((a, g) => a + g.share[i], 0);
  const wl = wilson(w, n);
  return { home, ofPar: (w / n) * players, lo: wl.low * players, hi: wl.high * players, smiles: r.games.reduce((a, g) => a + g.smiles[i], 0) / n };
});
const total = MAPS[map].lanes.length;
const lanesLeft = r.games.reduce((a, g) => a + total - g.lanes.reduce((x, y) => x + y, 0), 0) / n;
const st = gameStats(r);
const out = { map, players, edges: seatsIn.map((s) => s.edge), games: n, problems: r.problems.length, bySeat, spread: Math.max(...bySeat.map((b) => b.ofPar)) - Math.min(...bySeat.map((b) => b.ofPar)), first: st.first, rounds: st.rounds, endings: st.endings, ties: st.ties, lanesLeft, lanesTotal: total, delivered: st.delivered, smiles: st.smiles, tollShare: st.tollShare, clashesPerRound: st.clashesPerRound };
const json = arg("--json");
if (json) writeFileSync(json, JSON.stringify(out, null, 1));
console.log(`${map} ${players}p, ${n} games, ${r.problems.length} problems: ${bySeat.map((b) => `${b.home} ${(b.ofPar * 100).toFixed(0)}%`).join(" · ")}; first ${(st.first.ofPar * 100).toFixed(0)}% (${(st.first.low / st.first.par * 100).toFixed(0)}–${(st.first.high / st.first.par * 100).toFixed(0)}); rounds ${st.rounds.toFixed(1)}; lanes left ${lanesLeft.toFixed(1)}/${total}; delivered ${st.delivered.toFixed(1)}; smiles ${st.smiles.toFixed(0)}; tolls ${(st.tollShare * 100).toFixed(0)}%`);
if (r.problems.length) console.log(r.problems.slice(0, 5).join("\n"));
