// How alike Nebula Express's AI players choose (E-175): whole games of AI players (scripts/nebula-sim.ts), and per
// round how many companies gave the same kind of order (Fly, Build, Recruit, Pass, Refit). Klaus saw an 8-player
// Eternity table of random characters build together and recruit together; this counts it.
//
//   node scripts/nebula-sync.ts [--games 30] [--players 8] [--length eternity] [--level normal] [--character tycoon]
//
// Without --character every seat gets a character drawn from the five (the same draw for the same --games); with it,
// every seat plays that one. Prints, for each quarter of the game and the whole: the share of rounds in which all
// companies gave the same kind of order, or all but one, the average largest group, and the mix of kinds; then each
// character's mix in round 1 and per quarter.
import { CHARACTER_NAMES } from "../games/nebula-express/ai/agent.ts";
import { RULES } from "../games/nebula-express/engine/core.ts";
import { arg, loadNebula, playGame, type SimOptions } from "./nebula-sim.ts";

const args = process.argv.slice(2);
const games = Number(arg(args, "--games") ?? 30);
const players = Number(arg(args, "--players") ?? 8);
const length = arg(args, "--length") ?? "eternity";
const level = arg(args, "--level") ?? "normal";
const only = arg(args, "--character");
const rounds = RULES.rounds[length];
const game = await loadNebula();
let seed = 12345;
const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const quarter = (r: number) => Math.min(3, Math.floor(((r - 1) * 4) / rounds));
const quarters = [0, 1, 2, 3].map((q) => [Math.floor((q * rounds) / 4) + 1, Math.floor(((q + 1) * rounds) / 4)]);
const played: { round: number; kinds: string[] }[] = [];
const byCharacter: Record<string, Record<string, number>[]> = {};
const first: Record<string, Record<string, number>> = {};
for (let g = 1; g <= games; g++) {
  const ai = Array.from({ length: players }, () => `${level}:${only ?? CHARACTER_NAMES[Math.floor(draw() * CHARACTER_NAMES.length)]}`);
  const per: Record<number, string[]> = {};
  playGame(game, { players, games: 1, length, ai } as SimOptions, g, 0, (line) => {
    const m = line.match(/round (\d+): .*?\(([^)]*)\) (\{.*\})$/);
    if (!m) return;
    const round = +m[1],
      kind = JSON.parse(m[3]).kind as string;
    (per[round] ??= []).push(kind);
    const mix = ((byCharacter[m[2].split(":").pop()!] ??= [{}, {}, {}, {}])[quarter(round)] ??= {});
    mix[kind] = (mix[kind] ?? 0) + 1;
    if (round === 1) (first[m[2].split(":").pop()!] ??= {})[kind] = (first[m[2].split(":").pop()!][kind] ?? 0) + 1;
  });
  for (const [round, kinds] of Object.entries(per)) played.push({ round: +round, kinds });
}
const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0} %`;
const line = (lo: number, hi: number) => {
  // Rounds that most companies played (a game that ends early leaves none).
  const rs = played.filter((x) => x.round >= lo && x.round <= hi && x.kinds.length >= players - 2);
  const largest = rs.map((x) => Math.max(...Object.values(x.kinds.reduce((a: Record<string, number>, k) => ((a[k] = (a[k] ?? 0) + 1), a), {}))));
  const mix: Record<string, number> = {};
  for (const x of rs) for (const k of x.kinds) mix[k] = (mix[k] ?? 0) + 1;
  const n = rs.reduce((a, x) => a + x.kinds.length, 0);
  return `| ${lo}–${hi} | ${rs.length} | ${pct(rs.filter((x) => new Set(x.kinds).size === 1).length, rs.length)} | ${pct(largest.filter((t) => t >= players - 1).length, rs.length)} | ${(largest.reduce((a, b) => a + b, 0) / (largest.length || 1)).toFixed(1)} | ${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, n)}`).join(", ")} |`;
};
console.log(`${games} games, ${players} players, ${length} (${rounds} rounds), ${level}, ${only ?? "random characters"}\n`);
console.log(`| Rounds | Rounds counted | All alike | All but one alike | Largest group (of ${players}) | Orders |\n| --- | --- | --- | --- | --- | --- |`);
for (const [lo, hi] of [...quarters, [1, rounds]]) console.log(line(lo, hi));
const mixOf = (mix: Record<string, number> = {}) => {
  const n = Object.values(mix).reduce((a, b) => a + b, 0);
  return Object.entries(mix).sort().map(([k, v]) => `${k} ${pct(v, n)}`).join(", ");
};
console.log(`\n| Character | Round 1 | ${quarters.map(([lo, hi]) => `${lo}–${hi}`).join(" | ")} |\n| --- |${" --- |".repeat(5)}`);
for (const [c, qs] of Object.entries(byCharacter).sort())
  console.log(`| ${c} | ${mixOf(first[c])} | ${qs.map(mixOf).join(" | ")} |`);
