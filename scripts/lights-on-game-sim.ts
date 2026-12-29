// Lights On simulations (E-210, E-215): whole games of AI players on games-service's runtime, the one a table runs, through
// the real rules and each seat's own view. They answer whether a round is fair (the crew should win about 45 to 55 % of them at
// every table, and a stargazer should do as well as a crew member) and find odd games. The numbers are RULES in
// games/lights-on/engine/core.ts. The concept's rough simulation without the game is scripts/lights-on-sim.mjs.
//
//   npm run sim:lights-on -- [--games 200] [--players 3,4,5,6,7,8] [--ai normal,easy] [--rounds 1] [--seed 1]
//       to try other numbers than the game's:  [--lights 8] [--stars 2] [--cards 50] [--deck tee=6,corner=13]
//
// Prints per table: the crew's win rate with a 95 % interval, and by the number of stargazers dealt; then for a crew member
// and for a stargazer the points of a round, how often the favourite was as wished, and how often they had the most points
// (100 = an even share; ties shared); with several levels the same by level; turns and lines in a round, lights when the crew lost. Exits 1 on any problem (a refused
// move, a stall, a log that does not replay).
import { join } from "node:path";
import { seatEdges, type Manifest, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
import { createRng, type GameDefinition, type Intent, type SeatInfo } from "../.games-service/packages/sdk/src/index.ts";
import { GameRuntime, replay, VirtualClock } from "../.games-service/apps/table-host/src/runtime.ts";
import { settingsWithDefaults } from "../.games-service/apps/table-host/src/games.ts";
import { KIND_OF, KINDS, RULES, type Kind, type Role, type State } from "../games/lights-on/engine/core.ts";

const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"];
export interface RoundFacts { crew: boolean; stars: number; turns: number; lines: number; lights: number; points: number[]; roles: Role[]; levels: string[]; gains: { win: number; fav: number }[] }

/** An AI player as the command line names it: a level, or a level and a character (`hard:detective`, E-319). */
const player = (name: string) => { const [level, character] = name.split(":"); return { level, ...(character ? { character } : {}) }; };
export function playGame(game: { manifest: Manifest; def: GameDefinition<any> }, n: number, seed: number, o: { levels?: string[]; byRole?: Record<Role, string>; rounds?: number; check?: boolean } = {}): RoundFacts[] {
  const edges = seatEdges((n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as SeatLayout), levels = o.levels ?? ["normal"];
  const seats: SeatInfo[] = Array.from({ length: n }, (_, i) => ({ seat: i, playerId: `p${i}`, name: NAMES[i], kind: "ai", edge: edges[i] }));
  const aiOptions = Object.fromEntries(seats.map((s) => [s.seat, player(levels[(s.seat + seed) % levels.length])]));
  const clock = new VirtualClock(), rng = createRng(seed * 7919 + 3);
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, { rounds: o.rounds ?? 1 }), seats, clock, { simulation: true, aiOptions });
  // The level by role instead of by seat (E-224): known once the roles are dealt, so for one round only.
  if (o.byRole)
    for (const p of Object.values((rt.state as unknown as State).players)) rt.setAiOptions(p.seat, (aiOptions[p.seat] = player(o.byRole[p.role])));
  const out: RoundFacts[] = [];
  for (let guard = 0; !rt.over; guard++) {
    if (guard > 100 * (o.rounds ?? 1) + 300) throw new Error(`seed ${seed}: the game does not end`);
    const s = rt.state as unknown as State;
    if (s.phase !== "playing") {
      clock.advance();
      continue;
    }
    const move = rt.aiDecide(s.turn, rng) as Intent | null;
    const r = rt.submit(s.turn, move!, "ai");
    if (!r.ok) throw new Error(`seed ${seed}: refused ${JSON.stringify(move)}: ${r.reason}`);
    const e = rt.state as unknown as State;
    if (e.result && e.phase !== "playing") {
      const ps = e.order.map((x) => e.players[x]);
      out.push({ crew: e.result.crew, stars: ps.filter((p) => p.role === "stars").length, turns: e.past.length, lines: e.past.filter((p) => p.a === "lay").length, lights: e.result.lights, points: ps.map((p) => p.points), roles: ps.map((p) => p.role), levels: ps.map((p) => [aiOptions[p.seat].level, aiOptions[p.seat].character].filter(Boolean).join(":")), gains: e.order.map((x) => e.result!.gains[x]) });
    }
  }
  if (o.check !== false) {
    const end = rt.log.at(-1) as { stateHash?: string };
    if (replay(game.manifest, game.def, rt.log) !== end.stateHash) throw new Error(`seed ${seed}: the game does not replay`);
  }
  return out;
}

/** The game as a table loads it (with `@game-table/sdk` mapped by the host's import hook). */
export async function loadLightsOn() {
  const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
  return (await loadGames(join(import.meta.dirname, "..", "games"))).get("lights-on")!;
}

async function main() {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const games = Number(arg("games", "200")), seed0 = Number(arg("seed", "1")), levels = arg("ai", "normal").split(","), rounds = Number(arg("rounds", "1"));
  const game = await loadLightsOn();
  const real = Object.fromEntries(Object.entries(RULES.table).map(([n, t]) => [n, { ...t }]));
  if (arg("deck", "")) {
    for (const x of arg("deck", "").split(",")) RULES.deck[x.split("=")[0] as Kind] = Number(x.split("=")[1]);
    KIND_OF.splice(0, KIND_OF.length, ...KINDS.flatMap((k) => Array<Kind>(RULES.deck[k]).fill(k)));
  }
  let bad = 0;
  console.log(`${games} games of ${rounds} round(s) a table, AI players: ${levels.join(", ")}`);
  console.log("players  lights cards  crew wins    by stargazers dealt               points crew/star  favourite    first        turns  lines  lights lost");
  for (const n of arg("players", "3,4,5,6,7,8").split(",").map(Number)) {
    const t = Object.assign(RULES.table[n], real[n]);
    if (arg("lights", "")) t.lights = Number(arg("lights", ""));
    if (arg("cards", "")) t.cards = Number(arg("cards", ""));
    if (arg("stars", "")) [t.crew, t.stars] = [n - Number(arg("stars", "")), Number(arg("stars", ""))];
    const all: RoundFacts[] = [];
    for (let i = 0; i < games; i++) {
      try {
        all.push(...playGame(game, n, seed0 + i, { levels, rounds, check: i % 20 === 0 }));
      } catch (e) {
        bad++;
        console.error(String(e));
      }
    }
    const pct = (a: RoundFacts[]) => (100 * a.filter((x) => x.crew).length) / (a.length || 1), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const p = pct(all) / 100, w = 196 * Math.sqrt((p * (1 - p)) / all.length);
    const by = [0, 1, 2, 3, 4].map((k) => [k, all.filter((x) => x.stars === k)] as const).filter(([, a]) => a.length).map(([k, a]) => `${k}: ${pct(a).toFixed(0)}% of ${a.length}`).join(", ");
    /** Of everybody who had this role, a round's average of `f`. */
    const each = (role: Role, f: (r: RoundFacts, i: number) => number) => avg(all.flatMap((r) => r.roles.flatMap((x, i) => (x === role ? [f(r, i)] : []))));
    const both = (f: (r: RoundFacts, i: number) => number, digits: number) => `${each("crew", f).toFixed(digits)} / ${each("stars", f).toFixed(digits)}`;
    const got = (r: RoundFacts, i: number) => r.gains[i].win + r.gains[i].fav;
    const first = (r: RoundFacts, i: number) => {
      const own = r.gains.map((_, k) => got(r, k)), top = Math.max(...own);
      return own[i] === top ? (100 * n) / own.filter((x) => x === top).length : 0;
    };
    console.log(`${n}        ${String(t.lights).padStart(2)}     ${t.cards}   ${(p * 100).toFixed(0).padStart(3)} % ± ${w.toFixed(0).padEnd(2)}   ${by.padEnd(32)}  ${both(got, 1).padEnd(16)}  ${both((r, i) => (r.gains[i].fav ? 100 : 0), 0).padEnd(11)}  ${both(first, 0).padEnd(11)}  ${avg(all.map((x) => x.turns)).toFixed(0)}     ${avg(all.map((x) => x.lines)).toFixed(0)}     ${avg(all.filter((x) => !x.crew).map((x) => x.lights)).toFixed(1)}`);
    // Which level plays better, when several sit at the table: the points of a round and its first places, by role.
    if (new Set(levels).size > 1)
      for (const level of new Set(levels)) {
        const of = (role: Role | null, f: (r: RoundFacts, i: number) => number) => avg(all.flatMap((r) => r.levels.flatMap((l, i) => (l === level && (!role || r.roles[i] === role) ? [f(r, i)] : []))));
        const three = (f: (r: RoundFacts, i: number) => number, digits: number) => [null, "crew", "stars"].map((x) => of(x as Role | null, f).toFixed(digits)).join(" / ");
        console.log(`         ${level.padEnd(8)} points ${three(got, 2)}   won ${three((r, i) => (r.gains[i].win ? 100 : 0), 0)} %   first ${three(first, 0)}   (all / as crew / as stargazer)`);
      }
  }
  if (bad) process.exitCode = 1;
}
if (process.argv[1] === import.meta.filename) await main();
