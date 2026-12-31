// The sums of scripts/leeward-points.ts, and how they are told. Several runs with JSON=1, one line each, are added up by
//   cat runs.txt | node scripts/leeward-points-sum.ts
import { fileURLToPath } from "node:url";

export const KINDS = ["town", "tower", "road", "meadow"] as const;
const NAME: Record<string, string> = { town: "islands", tower: "lighthouses", road: "bridges", meadow: "fishing" };
type Four = Record<string, number>;
interface Group { n: number; score: number; full: number; points: Four; flags: Four }
export interface Sums { players: number; games: number; all: Group; winners: Group; others: Group; /** How often who has the most points of a kind wins, a shared most or win as a part of one. */ most: Four }
const four = (): Four => Object.fromEntries(KINDS.map((k) => [k, 0]));
const group = (): Group => ({ n: 0, score: 0, full: 0, points: four(), flags: four() });
export const sums = (players: number): Sums => ({ players, games: 0, all: group(), winners: group(), others: group(), most: four() });

export function add(s: Sums, players: { score: number; win: number; full: number; points: Four; flags: Four }[]) {
  s.games++;
  for (const p of players) for (const g of [s.all, p.win ? s.winners : s.others]) {
    g.n++; g.score += p.score; g.full += p.full;
    for (const k of KINDS) { g.points[k]! += p.points[k]!; g.flags[k]! += p.flags[k]!; }
  }
  for (const k of KINDS) { const top = Math.max(...players.map((p) => p.points[k]!)), at = players.filter((p) => p.points[k] === top); s.most[k]! += at.reduce((a, p) => a + p.win, 0) / at.length; }
}
export function report(s: Sums): string {
  const line = (g: Group) => `${(g.score / g.n).toFixed(1)} points: ${KINDS.map((k) => `${NAME[k]} ${(g.points[k]! / g.n).toFixed(1)} (${Math.round((100 * g.points[k]!) / g.score)}%, ${(g.flags[k]! / g.n).toFixed(2)} flags, ${(g.points[k]! / g.flags[k]!).toFixed(1)} each)`).join(", ")}; complete lighthouses ${(g.full / g.n).toFixed(2)}`;
  return [`${s.players} players, ${s.games} games`, `  everybody  ${line(s.all)}`, `  winners    ${line(s.winners)}`, `  the others ${line(s.others)}`,
    `  who has the most points of a kind wins: ${KINDS.map((k) => `${NAME[k]} ${Math.round((100 * s.most[k]!) / s.games)}%`).join(", ")} (even: ${Math.round(100 / s.players)}%)`].join("\n");
}

/** The numbers as the picture has them (scripts/leeward-points.html), each in the order of KINDS. */
export function told(s: Sums) {
  const of = (f: (k: string) => number, d = 1) => KINDS.map((k) => Number(f(k).toFixed(d))), g = (x: Group) => ({ score: Number((x.score / x.n).toFixed(1)), points: of((k) => x.points[k]! / x.n), flags: of((k) => x.flags[k]! / x.n), each: of((k) => x.points[k]! / x.flags[k]!) });
  return { games: s.games, all: g(s.all), winners: g(s.winners), others: g(s.others), most: of((k) => (100 * s.most[k]!) / s.games, 0) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { stdin } = process, by = new Map<number, Sums>();
  let text = "";
  for await (const part of stdin) text += part;
  const put = (a: any, b: any) => { for (const k in b) if (k !== "players") { if (typeof b[k] === "object") put(a[k], b[k]); else a[k] += b[k]; } };
  for (const l of text.split("\n").filter(Boolean)) { const s = JSON.parse(l) as Sums; if (!by.has(s.players)) by.set(s.players, sums(s.players)); put(by.get(s.players), s); }
  const all = [...by.values()].sort((a, b) => a.players - b.players);
  console.log(process.env.JSON ? JSON.stringify(Object.fromEntries(all.map((s) => [s.players, told(s)]))) : all.map(report).join("\n"));
}
