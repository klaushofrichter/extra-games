// Copper Pipes: AI players are forced at the timeout, as people are (E-117). An AI player's turn has the same turn timer
// as a person's: when it runs out the table places the quick AI choice for it, at the deadline, and nothing lets an AI
// player run over its time (the rules arm the timer for every player, and on a table any change, the timer's placement
// too, replaces an AI player's move in the making, so an answer for the old turn never arrives).
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { testHost, until } from "../.games-service/tests/helpers.ts";
import { LogStore } from "../.games-service/apps/table-host/src/logs.ts";
import { MIN_TURN_SECONDS, type State } from "../games/copper-pipes/rules.ts";
import { quickAgent } from "../games/copper-pipes/ai/agent.ts";
import { GAMES_DIR, loadGame, seats, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("copper-pipes");
});

describe("an AI player whose time runs out (E-113, E-117)", () => {
  it("is placed for at its deadline, the shortest time per turn exactly, with the quick AI choice", () => {
    expect(MIN_TURN_SECONDS).toBe(7);
    const { rt, clock, state } = start(game, 2, { turnSeconds: String(MIN_TURN_SECONDS) }, 8, { seats: seats(2, "ai") });
    const s: State = state();
    expect(s.phase).toBe("playing");
    expect(rt.timerDeadlines().turn).toBe(7000);
    const m = quickAgent().choose(rt.view(s.turn) as any, { random: createRng(1) })!.payload as { id: number; rot: number };
    while (state().moveNo === 0 && clock.advance());
    expect(clock.now()).toBe(7000);
    expect(state().board[s.fronts[s.turn].cell]).toEqual({ id: m.id, rot: m.rot, seat: s.turn });
    // The next player's turn timer starts with that placement: every AI turn has its full 7 s, and no more.
    if (state().phase === "playing") expect(rt.timerDeadlines().turn).toBe(14000);
  });

  it("on a table: an AI player that has not answered by the deadline is placed for then by the table, as a person is", async () => {
    // AI players that would wait 60 s before answering: only the turn timer can move the game on.
    const t = await testHost({ gamesDir: GAMES_DIR, aiDelayMs: 60_000, allowNoLocalPlayer: true });
    try {
      await t.ok("POST", "/ai", {});
      await t.ok("POST", "/ai", {});
      await t.ok("POST", "/game/select", { gameId: "copper-pipes", settings: { turnSeconds: "7" } });
      const t0 = Date.now();
      await t.ok("POST", "/game/start");
      // AI players alone begin at once (E-098); the first placement is the table's, at 7 s. Let 8 s pass.
      await new Promise((r) => setTimeout(r, 8000));
      expect(Date.now() - t0).toBeGreaterThanOrEqual(8000);
      await t.ok("POST", "/game/end");
      const id = (await until(async () => ((await t.ok("GET", "/logs")) as { id: string }[]).find((l) => l.id.includes("copper-pipes")), 10_000)).id;
      const { games } = await LogStore.unzip((await t.api("GET", `/logs/${id}.zip`)).body as Buffer);
      const inputs = (games[0] as any[]).filter((r) => r.t === "intent" || r.t === "timer");
      const first = inputs[0];
      expect(first).toMatchObject({ t: "timer", id: "turn" });
      expect(first.gt).toBeGreaterThanOrEqual(7000);
      expect(first.gt).toBeLessThan(7500);
      // No AI move at all: the AI players were still waiting when the table placed for them.
      expect(inputs.filter((r) => r.t === "intent" && r.by === "ai")).toEqual([]);
    } finally {
      await t.close();
    }
  }, 30_000);
});
