// temporary: fishing while the current is laid
import { choose } from "../games/leeward/ai/agent.ts";
import type { State } from "../games/leeward/rules.ts";
import { TILES } from "../games/leeward/engine/tiles.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { loadGame, seats, start } from "../tests/harness.ts";
const n = Number(process.argv[2]), from = Number(process.argv[3]), ms = Number(process.argv[4]);
const game = await loadGame("leeward"), wins = Array(n).fill(0), until = Date.now() + ms;
let games = 0, planted = 0, plantedWins = 0, bySeat = Array(n).fill(0), fish = 0, all = 0, big = 0, plantPts = 0, spread = 0;
for (let g = from; Date.now() < until; g++) {
  const { rt } = start(game, n, { river: true }, g * 7919, { seats: seats(n, "ai") }), random = createRng(g + 1), first = (rt.state as State).turn;
  let who = -1, tile = "";
  while (!rt.over) {
    const s = rt.state as State, h = s.houses[s.turn]!, before = s.banners.length, m = choose(rt.view(h.seat) as never, h.seat, random, "clever")!;
    if (!rt.submit(h.seat, m as never, "ai").ok) throw new Error("refused");
    if (who < 0 && m.name === "plant") {
      const b = (rt.state as State).banners.at(-1);
      if (b && (rt.state as State).banners.length > 0 && b.part !== "tower") { const t = (rt.state as State).map.find((q) => `${q.x},${q.y}` === b.tile)!, parts = TILES.get(t.id)!.parts; if (parts[b.part as number]!.kind === "meadow" && parts.some((p) => p.kind === "river")) { who = h.seat; tile = b.tile; } }
    }
  }
  const s = rt.state as State, top = Math.max(...s.houses.map((h) => h.score)), tied = s.houses.filter((h) => h.score === top);
  games++;
  s.houses.forEach((h, i) => { all += h.score; if (tied.includes(h)) wins[(i - first + n) % n] += 1 / tied.length; });
  spread += top - Math.min(...s.houses.map((h) => h.score));
  const f = s.log.filter((l: any) => l.source === "meadow"); for (const l of f as any[]) fish += l.points;
  big += Math.max(0, ...(f as any[]).map((l) => l.points));
  if (who >= 0) { planted++; bySeat[(s.houses.findIndex((h) => h.seat === who) - first + n) % n]++; if (tied.some((h) => h.seat === who)) plantedWins += 1 / tied.length;
    const mine = (f as any[]).find((l) => l.seat === who && (l.tiles ?? []).includes(tile)); plantPts += mine?.points ?? 0; }
}
console.log(JSON.stringify({ n, fish: process.env.FISH, games, wins, planted, plantedWins, bySeat, fishPts: fish, all, big, plantPts, spread }));
