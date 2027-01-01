// What Mahjong's tests share: games of four AI players on the table's runtime.
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { type Game, GameRuntime, seats, settingsWithDefaults, VirtualClock } from "./harness.ts";

/** A game of four AI players as a simulation runs it (the runtime's quicker mode, no staging). */
export function aiGame(game: Game, settings: Record<string, unknown>, seed: number, aiOptions: Record<number, Record<string, unknown>> = {}) {
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, settings), seats(4, "ai"), clock, { simulation: true, aiOptions });
  return { rt, clock };
}

/** AI moves for every AI seat, timers when nobody moves, until the end (or `max` steps). */
export function playOn(rt: GameRuntime, clock: VirtualClock, seed: number, max = 50000, each?: (k: number) => void) {
  const rngs = [0, 1, 2, 3].map((s) => createRng(seed * 31 + s));
  for (let k = 0; k < max && !rt.over; k++) {
    each?.(k);
    let acted = false;
    for (const s of rt.seats) {
      if (rt.over) break;
      const m = rt.aiIntent(s.seat, rngs[s.seat]!);
      if (!m) continue;
      const r = rt.submit(s.seat, m, "ai");
      if (!r.ok) throw new Error(`refused AI move ${JSON.stringify(m)}: ${r.reason}`);
      acted = true;
    }
    if (!acted && !rt.over && !clock.advance()) throw new Error("stalled");
  }
}
