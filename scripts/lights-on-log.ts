// What was thrown away in a Lights On game, and what else the player could have done: from a table's log.
//   node scripts/lights-on-log.ts <log.zip | game-001.jsonl>
import { readFile } from "node:fs/promises";
import { LogStore } from "../.games-service/apps/table-host/src/logs.ts";
import { feedInput, GameRuntime, VirtualClock, type LogRecord } from "../.games-service/apps/table-host/src/runtime.ts";
import { DISTRICTS, power, maskOf } from "../games/lights-on/assets/grid.js";
import { loadLightsOn } from "./lights-on-game-sim.ts";

type Card = { id: number; kind: string; fits: number[][] | null };
type View = { hand: Card[]; grid: ({ kind: string; rot: number } | null)[]; blown: boolean; role: string; left: number; need: number; past: { a: string }[]; round: number; players: Record<number, { name: string }> };
export interface Toss { round: number; turn: number; name: string; ai: boolean; role: string; blown: boolean; left: number; card: string; hand: string[]; could: string[]; lights: number; need: number }

/** Every card thrown away in a game, with the hand it came from and the lines of that hand that had a place. */
export function tosses(game: { manifest: never; def: never }, log: LogRecord[]): { tosses: Toss[]; turns: number } {
  const start = log[0] as Extract<LogRecord, { t: "start" }>, out: Toss[] = [];
  const rt = new GameRuntime(game.manifest, game.def, start.seed, start.settings, start.seats, new VirtualClock(), { replay: true, aiOptions: start.aiOptions });
  let turns = 0;
  for (const r of log.slice(1)) {
    if (r.t === "end") break;
    if (r.t === "intent" && !("rejected" in r && r.rejected) && ["toss", "lay", "play"].includes(r.intent.name)) {
      const v = rt.view(r.seat) as unknown as View, before = v.past.length;
      feedInput(rt, r);
      if ((rt.view(r.seat) as unknown as View).past.length === before && (rt.state as { phase: string }).phase === "playing") continue; // refused
      turns++;
      if (r.intent.name !== "toss") continue;
      const id = (r.intent.payload as { card: number }).card, live = power(maskOf(v.grid as never)).live;
      const could = v.blown ? [] : v.hand.filter((c) => c.fits?.some((f) => f.length)).map((c) => `${c.kind} (${new Set(c.fits!.flat()).size} places)`);
      out.push({ round: v.round, turn: before + 1, name: v.players[r.seat].name, ai: r.by === "ai", role: v.role, blown: v.blown, left: v.left, card: v.hand.find((c) => c.id === id)?.kind ?? "?", hand: v.hand.map((c) => c.kind), could, lights: DISTRICTS.reduce((a: number, d: { cell: number; lights: number }) => a + (live[d.cell] ? d.lights : 0), 0), need: v.need });
    } else feedInput(rt, r);
  }
  return { tosses: out, turns };
}

if (process.argv[1]?.endsWith("lights-on-log.ts")) {
  const file = process.argv[2], buf = await readFile(file), game = (await loadLightsOn()) as never;
  const games = file.endsWith(".zip") ? (await LogStore.unzip(buf)).games : [buf.toString("utf8").trim().split("\n").map((l) => JSON.parse(l) as LogRecord)];
  for (const log of games) {
    const r = tosses(game, log), by = new Map<string, number>();
    console.log(`${r.tosses.length} of ${r.turns} turns threw a card away`);
    for (const t of r.tosses) {
      by.set(t.card, (by.get(t.card) ?? 0) + 1);
      console.log(`round ${t.round} turn ${String(t.turn).padStart(2)}  ${t.name.padEnd(12)} ${t.role.padEnd(5)} ${t.blown ? "BLOWN" : "     "} threw ${t.card.padEnd(8)} from [${t.hand.join(", ")}]  ${t.lights}/${t.need} lights, ${t.left} cards left${t.could.length ? `; had a place for: ${t.could.join(", ")}` : ""}`);
    }
    console.log([...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
  }
}
