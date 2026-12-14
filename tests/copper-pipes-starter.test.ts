// Copper Pipes: who starts (E-098). The game begins in a starter phase: the board picks a player by a tap on their
// plate (the board fires that seat's pick timer early) or leaves it on Random, and Start (the start timer, fired early)
// begins with the pick or a player drawn with the game's random numbers. AI players alone begin at once; nobody pressing
// Start draws after 5 minutes; the last person exchanged for an AI player starts it at once. The phase is made of
// timer steps, so it counts toward nobody's time per move.
import { beforeAll, describe, expect, it } from "vitest";
import { withStatistics } from "../.games-service/apps/table-host/src/stats.ts";
import { AUTO_START_MS, DRAW_SHOW_MS, type State } from "../games/copper-pipes/rules.ts";
// @ts-ignore: a plain browser module of the game, with no types
import { drawSteps } from "../games/copper-pipes/assets/geometry.js";
import { GameRuntime, loadGame, replaysExactly, seats, settingsWithDefaults, VirtualClock, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("copper-pipes");
});

/** A clock whose time can also just pass, without firing anything. */
class Clock extends VirtualClock {
  pass(ms: number) {
    (this as any).t += ms;
  }
}
function table(n: number, settings: Record<string, unknown> = {}, seed = 1, kinds?: ("human" | "ai")[]) {
  const clock = new Clock();
  const ss = seats(n).map((s, i) => ({ ...s, kind: kinds?.[i] ?? ("human" as const) }));
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, { turnSeconds: 0, ...settings }), ss, clock, { aiOptions: {} });
  return { rt, clock, state: () => rt.state as State };
}

describe("who starts (E-098)", () => {
  it("with people at the table the game waits: no move, no AI move, no turn timer; a placement is refused and changes nothing", () => {
    const { rt, state } = table(4, { turnSeconds: 30 });
    const s = state();
    expect(s.phase).toBe("starter");
    expect(s.starter).toEqual({ pick: null, draw: null });
    for (const x of s.order) {
      const v: any = rt.view(x);
      expect(v.myTurn).toBe(false);
      expect(v.previews).toEqual([]);
      expect(game.def.ai!(v, x, { random: () => 0.5 } as any, {})).toBeNull();
    }
    const before = JSON.stringify(s);
    const r: any = rt.submit(s.order[0], { name: "place", payload: { id: s.players[s.order[0]].hand[0], rot: 0, move: 0 } }, "human");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/press Start on the board/);
    expect(JSON.stringify(state())).toBe(before);
    expect(game.manifest.skipTimers).toEqual(["start", ...[0, 1, 2, 3, 4, 5, 6, 7].map((x) => `pick${x}`)]);
  });

  it("a tapped plate picks that player, a second tap goes back to Random; Start begins with the pick", () => {
    const { rt, state } = table(4, {}, 3);
    const s = state();
    const third = s.order[2];
    expect(rt.skipTimer(`pick${third}`)).toBe(true);
    expect(state().starter.pick).toBe(third);
    rt.skipTimer(`pick${third}`);
    expect(state().starter.pick).toBeNull();
    rt.skipTimer(`pick${third}`);
    rt.skipTimer("start");
    const t = state();
    expect(t.phase).toBe("playing");
    expect(t.turn).toBe(third);
    expect(t.starter.draw).toEqual({ seat: third, seed: 0, random: false });
    expect((rt.view(third) as any).myTurn).toBe(true);
    // Play goes on in playing order from the starter.
    const id = t.players[third].hand[0];
    rt.submit(third, { name: "place", payload: { id, rot: 0, move: 0 } }, "human");
    const u = state();
    if (u.fronts[third].status === "running" && u.fronts[t.order[3]].status === "running") expect(u.turn).toBe(t.order[3]);
    expect(rt.skipTimer(`pick${t.order[0]}`)).toBe(false); // no picking once the game runs
  });

  it("Random draws the first player with the game's random numbers: the same seed the same player, every seat now and then, and a seed for the light show", () => {
    const first = new Map<number, number>();
    for (let seed = 1; seed <= 80; seed++) {
      const { rt, state } = table(4, {}, seed);
      rt.skipTimer("start");
      const s = state();
      expect(s.starter.draw!.random).toBe(true);
      expect(s.starter.draw!.seat).toBe(s.turn);
      expect(s.starter.draw!.seed).toBeGreaterThan(0);
      first.set(s.turn, (first.get(s.turn) ?? 0) + 1);
      const again = table(4, {}, seed);
      again.rt.skipTimer("start");
      expect(again.state().turn).toBe(s.turn);
      expect(again.state().starter.draw).toEqual(s.starter.draw);
    }
    expect(first.size).toBe(4);
    for (const n of first.values()) expect(n).toBeGreaterThan(8);
  });

  it("in teams a pick is a player (their team with them), and Random draws among all players", () => {
    const { rt, state } = table(4, { teams: true }, 2);
    const p = state().order[1];
    rt.skipTimer(`pick${p}`);
    rt.skipTimer("start");
    expect(state().turn).toBe(p);
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const t = table(4, { teams: true }, seed);
      t.rt.skipTimer("start");
      seen.add(t.state().turn);
    }
    expect(seen.size).toBe(4);
  });

  it("AI players alone begin at once with a Random draw (and the same light show)", () => {
    const { rt, state } = table(4, {}, 5, ["ai", "ai", "ai", "ai"]);
    const s = state();
    expect(s.phase).toBe("playing");
    expect(s.starter.draw).toMatchObject({ seat: s.turn, random: true });
    expect(game.def.ai!(rt.view(s.turn) as any, s.turn, { random: () => 0.3 } as any, {})).toBeTruthy();
  });

  it("nobody presses Start: after 5 minutes the table draws and begins", () => {
    const { clock, state } = table(3, {}, 9);
    clock.advance();
    expect(state().phase).toBe("drawing");
    expect(clock.now()).toBe(AUTO_START_MS);
    clock.advance();
    expect(state().phase).toBe("playing");
    expect(clock.now()).toBe(AUTO_START_MS + DRAW_SHOW_MS);
  });

  it("the last person exchanged for an AI player while the table chooses: it begins at once, with the pick if there was one", () => {
    const a = table(2, {}, 4, ["human", "ai"]);
    a.rt.seatChanged({ seat: 0, playerId: "x", name: "Zoe", kind: "ai" } as any, {});
    expect(a.state().phase).toBe("playing");
    expect(a.state().starter.draw!.random).toBe(true);
    const b = table(2, {}, 4, ["human", "ai"]);
    b.rt.skipTimer("pick1");
    b.rt.seatChanged({ seat: 0, playerId: "x", name: "Zoe", kind: "ai" } as any, {});
    expect(b.state()).toMatchObject({ phase: "playing", turn: 1 });
    // A person for a person changes nothing: the table still chooses.
    const c = table(2, {}, 4, ["human", "ai"]);
    c.rt.seatChanged({ seat: 0, playerId: "y", name: "Max", kind: "human" } as any);
    expect(c.state().phase).toBe("starter");
  });

  it("the time spent choosing counts toward nobody's move: the first move is timed from Start", () => {
    const { rt, clock, state } = table(2, {}, 6, ["human", "human"]);
    clock.pass(200_000); // the table talks it over
    rt.skipTimer(`pick${state().order[1]}`);
    clock.pass(40_000);
    rt.skipTimer("start");
    clock.pass(3_000);
    const s = state();
    rt.submit(s.turn, { name: "place", payload: { id: s.players[s.turn].hand[0], rot: 0, move: 0 } }, "human");
    const sum = withStatistics({ text: "", highlights: {} } as any, rt.log as any)!;
    const row = (sum as any).play.rows.find((r: any[]) => r[0] === s.players[s.turn].name);
    expect(row).toEqual([s.players[s.turn].name, 1, "3.0 s", "3.0 s"]);
    expect((sum as any).play.rows).toHaveLength(1);
  });

  it("games with a starter phase replay exactly", () => {
    for (const seed of [1, 2, 3]) {
      const { rt, clock, state } = table(4, {}, seed);
      rt.skipTimer(`pick${state().order[seed % 4]}`);
      rt.skipTimer("start");
      let g = 0;
      while (!rt.over && g++ < 200) {
        const s = state();
        const m = game.def.ai!(rt.view(s.turn) as any, s.turn, { random: () => 0.4 } as any, {}) as any;
        rt.submit(s.turn, m, "human");
      }
      void clock;
      expect(rt.over).toBeTruthy();
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });
});

describe("the draw plays on the board before anyone learns who starts (E-101)", () => {
  it("after Start with Random: the phones and AI players see nobody drawn, nobody may place, no turn time runs; after the show the drawn player places", () => {
    const { rt, clock, state } = table(4, { turnSeconds: 20 }, 11, ["human", "ai", "human", "ai"]);
    rt.skipTimer("start");
    const s = state();
    expect(s.phase).toBe("drawing");
    const drawn = s.starter.draw!.seat;
    // The board's view has the draw (it plays the show from its seed); no seat's view names the player.
    expect((rt.boardView() as any).starter.draw.seat).toBe(drawn);
    for (const x of s.order) {
      const v: any = rt.view(x);
      expect(v.phase).toBe("drawing");
      expect(v.turn).toBe(-1);
      expect(v.starter).toEqual({ pick: null, draw: null });
      expect(v.myTurn).toBe(false);
      expect(v.previews).toEqual([]);
      expect(game.def.ai!(v, x, { random: () => 0.5 } as any, {})).toBeNull();
    }
    const before = JSON.stringify(state());
    const r: any = rt.submit(drawn, { name: "place", payload: { id: s.players[drawn].hand[0], rot: 0, move: 0 } }, "human");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/drawing who starts/);
    expect(JSON.stringify(state())).toBe(before);
    // The next thing to happen is the end of the show, not a turn timer.
    clock.advance();
    expect(clock.now()).toBe(DRAW_SHOW_MS);
    expect(state()).toMatchObject({ phase: "playing", turn: drawn });
    expect((rt.view(drawn) as any).myTurn).toBe(true);
    // The turn's time starts now: it runs out 20 s after the show, not after Start.
    clock.advance();
    expect(clock.now()).toBe(DRAW_SHOW_MS + 20000);
    expect(state().moveNo).toBe(1);
  });

  it("a picked player needs no show and starts at once; AI players alone and the last person exchanged begin as before", () => {
    const a = table(3, {}, 2);
    a.rt.skipTimer(`pick${a.state().order[1]}`);
    a.rt.skipTimer("start");
    expect(a.state().phase).toBe("playing");
    expect(table(3, {}, 2, ["ai", "ai", "ai"]).state().phase).toBe("playing");
  });

  it("the board's show of any draw ends on the player drawn, inside the time the rules hold the turn", () => {
    for (let seed = 1; seed <= 2000; seed += 7)
      for (const order of [[0, 1], [0, 3, 2, 1], [0, 1, 2, 6, 5, 4, 3, 7]]) {
        const seat = order[seed % order.length];
        const steps = drawSteps({ seat, seed, random: true }, order);
        expect(steps.at(-1).seat).toBe(seat);
        expect(steps.at(-1).final).toBe(true);
        expect(steps.at(-1).at).toBeLessThan(DRAW_SHOW_MS - 300);
        expect(steps.length).toBeGreaterThanOrEqual(8);
      }
  });

  it("the show's time counts toward nobody's move: the first move is timed from the end of the show", () => {
    const { rt, clock, state } = table(2, {}, 6, ["human", "human"]);
    clock.pass(50_000);
    rt.skipTimer("start");
    clock.advance(); // the show ends
    clock.pass(2_000);
    const s = state();
    rt.submit(s.turn, { name: "place", payload: { id: s.players[s.turn].hand[0], rot: 0, move: 0 } }, "human");
    const sum: any = withStatistics({ text: "", highlights: {} } as any, rt.log as any)!;
    expect(sum.play.rows).toEqual([[s.players[s.turn].name, 1, "2.0 s", "2.0 s"]]);
  });
});

describe("one player (E-111)", () => {
  it("begins at once: no Who starts?, no draw and no light show, the player's turn, the turn timer running", () => {
    for (const kind of ["human", "ai"] as const) {
      const { rt, clock, state } = table(1, { turnSeconds: 10 }, 3, [kind]);
      const s = state();
      expect(s.phase).toBe("playing");
      expect(s.turn).toBe(s.order[0]);
      expect(s.starter.draw).toEqual({ seat: s.order[0], seed: 0, random: false });
      expect((rt.view(s.order[0]) as any).myTurn).toBe(true);
      // No Start or pick timers to wait for; the turn's time runs out into a placement.
      clock.advance();
      expect(state().moveNo).toBe(1);
    }
  });
});
