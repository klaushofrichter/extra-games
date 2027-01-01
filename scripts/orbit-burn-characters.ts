// Orbit Burn's AI characters compared (E-319): all five in one race, turned round the seats, modifiers dealt as at a table.
//   node scripts/orbit-burn-characters.ts [races] [easy|normal] [ships 5-8]
// Prints how often each wins (a shared win counts as a share of one) as a percentage of an even share, and its points a race.
import { styleOf } from "../games/orbit-burn/ai/agent.ts";
import { cardsFor, MODS, pointsFor, type Mod, type Rules } from "../games/orbit-burn/engine/race.ts";
import { buildTrack, mapOf, MAPS } from "../games/orbit-burn/engine/track.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { race } from "./orbit-burn-sim.ts";

const [races, level, n] = [Number(process.argv[2] ?? 1000), process.argv[3] ?? "normal", Number(process.argv[4] ?? 5)], names = ["steady", "bully", "saver", "early", "late"];
const map = MAPS.find((m) => m.ships >= n)!, tracks = [buildTrack(mapOf(map.id)), buildTrack(mapOf(`${map.id}-ccw`))], by = Object.fromEntries(names.map((c) => [c, { seats: 0, wins: 0, points: 0 }]));
for (let k = 0; k < races; k++) {
  const t = tracks[k % 2]!, random = createRng(k * 104729 + n), pile: Mod[] = [...MODS];
  for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pile[i], pile[j]] = [pile[j]!, pile[i]!]; }
  const rules: Rules = { laps: 3, cards: cardsFor(t, 3), thrusters: true, order: "leader", dock: "stop", swap: false, push: true };
  const who = Array.from({ length: n }, (_, i) => names[(i + k) % names.length]!), { r } = race(t, rules, who.map((c) => styleOf(level, c)), pile.slice(0, n), k * 7919 + n), won = r.ships.filter((s) => s.place === 1).length;
  r.ships.forEach((s, i) => { const d = by[who[i]!]!; d.seats++; d.points += pointsFor(s.place, n); if (s.place === 1) d.wins += 1 / won; });
}
console.log(`${level}, ${n} ships, ${races} races: ${names.map((c) => { const d = by[c]!; return `${c} ${Math.round((100 * n * d.wins) / d.seats)}% (${(d.points / d.seats).toFixed(2)})`; }).join(", ")}`);
