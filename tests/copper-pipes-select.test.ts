// Copper Pipes: the phone's selection (E-113). `select { id, rot }` is a quiet intent (games-service D-403): the rules
// keep each player's last pick and turn, privately, and when a person's time runs out the table places it (or the
// phone's default, the first fitting unturned). Selections are no moves in the statistics, and replay exactly.
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { withStatistics } from "../.games-service/apps/table-host/src/stats.ts";
import type { LogRecord } from "../.games-service/apps/table-host/src/runtime.ts";
import { timeoutChoice, type State } from "../games/copper-pipes/rules.ts";
import { quickAgent } from "../games/copper-pipes/ai/agent.ts";
import { loadGame, replaysExactly, seats, start as startGame, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("copper-pipes");
});

/** A game begun as the table begins it: the board picks the first player in playing order and presses Start. */
function start(...a: Parameters<typeof startGame>) {
  const r = startGame(...a);
  const s = r.state();
  if (s.phase === "starter") {
    r.rt.skipTimer(`pick${s.order[0]}`);
    r.rt.skipTimer("start");
  }
  return r;
}
const select = (rt: ReturnType<typeof start>["rt"], seat: number, payload: unknown) => rt.submit(seat, { name: "select", payload: payload as any }, "human") as { ok: boolean; reason?: string };
/** Let virtual time pass (in a game with no turn timer: only the log's settling of quiet records fires meanwhile). */
function wait(clock: ReturnType<typeof start>["clock"], ms: number) {
  const until = clock.now() + ms;
  clock.setTimeout(() => {}, ms);
  while (clock.now() < until && clock.advance());
}

describe("select (a quiet intent)", () => {
  it("is declared quiet in the manifest", () => {
    expect(game.manifest.quietIntents).toEqual(["select"]);
  });

  it("is accepted from any running player, also before their turn, and the last one wins", () => {
    const { rt, state } = start(game, 3, {}, 5);
    const s: State = state();
    const other = s.order[1];
    const [a, b] = s.players[other].hand;
    expect(select(rt, other, { id: a, rot: 4 }).ok).toBe(true);
    expect(state().selected[other]).toEqual({ id: a, rot: 4 });
    expect(select(rt, other, { id: b, rot: 1 }).ok).toBe(true);
    expect(select(rt, other, { id: b, rot: 2 }).ok).toBe(true);
    expect(state().selected).toEqual({ [other]: { id: b, rot: 2 } });
    expect(state().moveNo).toBe(0);
    expect(state().turn).toBe(s.turn);
    // Logged as quiet: not a move.
    const rec = rt.log.filter((r: LogRecord) => r.t === "intent").at(-1) as any;
    expect(rec).toMatchObject({ quiet: true, accepted: true, intent: { name: "select" } });
  });

  it("is refused, leaving the state as it was: another's fitting, a bad position, a bad payload, no seat, before the start", () => {
    const { rt, state } = start(game, 3, {}, 7);
    const s: State = state();
    const seat = s.order[0], other = s.order[1];
    select(rt, seat, { id: s.players[seat].hand[1], rot: 3 });
    const before = JSON.stringify(state());
    const tries: [number, unknown, RegExp][] = [
      [seat, { id: s.players[other].hand[0], rot: 0 }, /not in your hand/],
      [seat, { id: s.players[seat].hand[0], rot: 6 }, /six positions/],
      [seat, { id: s.players[seat].hand[0], rot: -1 }, /six positions/],
      [seat, { id: s.players[seat].hand[0], rot: 1.5 }, /six positions/],
      [seat, { id: s.players[seat].hand[0] }, /six positions/],
      [seat, { id: String(s.players[seat].hand[0]), rot: 0 }, /not in your hand/],
      [seat, null, /not in your hand/],
      [7, { id: s.players[seat].hand[0], rot: 0 }, /no seat/],
    ];
    for (const [x, payload, why] of tries) {
      const r = select(rt, x, payload);
      expect(r.ok, JSON.stringify(payload)).toBe(false);
      expect(r.reason).toMatch(why);
      expect(JSON.stringify(state())).toBe(before);
    }
    // Before the game begins (who starts is still being chosen): refused too.
    const fresh = startGame(game, 2, {}, 3);
    const s0 = fresh.state();
    expect(s0.phase).toBe("starter");
    const b0 = JSON.stringify(s0);
    expect(select(fresh.rt, 0, { id: s0.players[0].hand[0], rot: 0 }).reason).toMatch(/not begun/);
    expect(JSON.stringify(fresh.state())).toBe(b0);
  });

  it("is cleared when the player places, and a placement keeps the others' selections", () => {
    const { rt, state } = start(game, 3, {}, 11);
    const s: State = state();
    const [seat, other] = s.order;
    select(rt, seat, { id: s.players[seat].hand[2], rot: 5 });
    select(rt, other, { id: s.players[other].hand[1], rot: 2 });
    expect(rt.submit(seat, { name: "place", payload: { id: s.players[seat].hand[0], rot: 1 } }, "human")).toEqual({ ok: true });
    expect(state().selected[seat]).toBeUndefined();
    expect(state().selected[other]).toEqual({ id: s.players[other].hand[1], rot: 2 });
  });

  it("is private: the player's own view has it, no other phone and not the board", () => {
    const { rt, state } = start(game, 3, {}, 13);
    const s: State = state();
    const [seat, ...others] = s.order;
    const views = others.map((x) => JSON.stringify(rt.view(x)));
    const board = JSON.stringify(rt.boardView());
    expect((rt.view(seat) as any).selected).toBeNull();
    select(rt, seat, { id: s.players[seat].hand[1], rot: 3 });
    expect((rt.view(seat) as any).selected).toEqual({ id: s.players[seat].hand[1], rot: 3 });
    expect(others.map((x) => JSON.stringify(rt.view(x)))).toEqual(views);
    expect(JSON.stringify(rt.boardView())).toBe(board);
    // The move list says only that a fitting was picked or turned.
    const d = game.def.describe!({ kind: "intent", seat, accepted: true, intent: { name: "select", payload: { id: 1, rot: 3 } }, before: s, after: state() } as any) as { text: string };
    expect(d.text).not.toMatch(/\d/);
  });
});

describe("when the time runs out (E-113)", () => {
  it("places the player's own selection, turned as they left it, and the turn timer is untouched", () => {
    const { rt, clock, state } = start(game, 2, { turnSeconds: 10 }, 4);
    const s: State = state();
    const seat = s.turn;
    const deadline = rt.timerDeadlines().turn;
    wait(clock, 3000);
    const id = s.players[seat].hand[1];
    select(rt, seat, { id, rot: 1 });
    select(rt, seat, { id, rot: 2 });
    expect(rt.timerDeadlines().turn).toBe(deadline);
    while (state().moveNo === 0 && clock.advance());
    expect(clock.now()).toBe(10_000);
    expect(state().board[s.fronts[seat].cell]).toEqual({ id, rot: 2, seat });
    expect(state().selected[seat]).toBeUndefined();
  });

  it("places the phone's default with no selection: the first fitting in the hand, unturned", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { clock, state } = start(game, 3, { turnSeconds: 5 }, seed);
      const s: State = state();
      while (state().moveNo === 0 && clock.advance());
      expect(state().board[s.fronts[s.turn].cell]).toEqual({ id: s.players[s.turn].hand[0], rot: 0, seat: s.turn });
    }
  });

  it("places the default when the selection is no longer valid (the fitting left the hand)", () => {
    const { state } = start(game, 2, {}, 6);
    const s: State = state();
    const seat = s.turn;
    const gone = { ...s, selected: { [seat]: { id: s.players[s.order[1]].hand[0], rot: 4 } } };
    expect(timeoutChoice(gone, seat)).toEqual({ id: s.players[seat].hand[0], rot: 0 });
    const ok = { ...s, selected: { [seat]: { id: s.players[seat].hand[2], rot: 4 } } };
    expect(timeoutChoice(ok, seat)).toEqual({ id: s.players[seat].hand[2], rot: 4 });
  });

  it("a selection goes when its player's front goes out, and only valid selections are ever kept", () => {
    let dropped = 0;
    for (let seed = 1; seed <= 30 && dropped < 3; seed++) {
      const { rt, state } = start(game, 4, {}, seed);
      const rng = createRng(seed * 7);
      for (let guard = 0; !rt.over && guard < 400; guard++) {
        const s: State = state();
        // Everyone not on turn picks and turns something.
        for (const x of s.order) if (x !== s.turn && s.fronts[x].status === "running" && s.players[x].hand.length) select(rt, x, { id: s.players[x].hand[Math.floor(rng() * s.players[x].hand.length)], rot: Math.floor(rng() * 6) });
        const had = { ...state().selected };
        const m = quickAgent().choose(rt.view(s.turn) as any, { random: rng });
        expect(rt.submit(s.turn, m as any, "ai")).toEqual({ ok: true });
        const t: State = state();
        for (const [k, sel] of Object.entries(t.selected)) {
          expect(t.fronts[Number(k)].status).toBe("running");
          expect(t.players[Number(k)].hand).toContain(sel.id);
        }
        for (const k of Object.keys(had)) if (Number(k) !== s.turn && !t.selected[Number(k)] && t.fronts[Number(k)].status !== "running") dropped++;
      }
      expect(replaysExactly(game, rt)).toBe(true);
    }
    expect(dropped).toBeGreaterThan(0);
  });

  it("an AI player whose time runs out still gets the quick AI choice", () => {
    const { rt, clock, state } = startGame(game, 2, { turnSeconds: 5 }, 8, { seats: seats(2, "ai") });
    expect(state().phase).toBe("playing");
    const s: State = state();
    const m = quickAgent().choose(rt.view(s.turn) as any, { random: createRng(1) })!.payload as { id: number; rot: number };
    while (state().moveNo === 0 && clock.advance());
    expect(state().board[s.fronts[s.turn].cell]).toEqual({ id: m.id, rot: m.rot, seat: s.turn });
  });
});

describe("selections are no moves (games-service D-403, through Copper Pipes)", () => {
  it("are not counted in the statistics, and a move's time runs from the previous real step", () => {
    const { rt, clock, state } = start(game, 2, {}, 21);
    const s: State = state();
    const [a, b] = s.order;
    const t0 = clock.now();
    wait(clock, 1000);
    rt.submit(a, { name: "place", payload: { id: s.players[a].hand[0], rot: 0 } }, "human");
    const s1: State = state();
    expect(s1.turn).toBe(b);
    // Ben picks and turns for six seconds, then places at 9 s: his move took 8 s, from Ann's.
    for (let k = 0; k < 6; k++) {
      wait(clock, 1000);
      select(rt, b, { id: s1.players[b].hand[k % 3], rot: k % 6 });
    }
    // Ann turns hers meanwhile too, before her turn (E-102).
    select(rt, a, { id: s1.players[a].hand[1], rot: 3 });
    wait(clock, 2000);
    rt.submit(b, { name: "place", payload: { id: s1.players[b].hand[0], rot: 0 } }, "human");
    expect(clock.now() - t0).toBe(9000);
    const log = rt.log as LogRecord[];
    expect(log.filter((r) => r.t === "intent" && (r as any).quiet).length).toBeGreaterThan(0);
    const play = withStatistics({ text: "t", highlights: {} }, log)!.play!;
    const row = (seat: number) => play.rows.find((r) => r[0] === s.players[seat].name)!;
    expect(row(a).slice(1)).toEqual([1, "1.0 s", "1.0 s"]);
    expect(row(b).slice(1)).toEqual([1, "8.0 s", "8.0 s"]);
  });

  it("a game with selections and timeouts replays exactly", () => {
    for (const seed of [3, 9]) {
      const { rt, clock, state } = start(game, 3, { turnSeconds: 5 }, seed);
      const rng = createRng(seed);
      for (let guard = 0; !rt.over && guard < 2000; guard++) {
        const s: State = state();
        for (const x of s.order) if (s.fronts[x].status === "running" && s.players[x].hand.length && rng() < 0.6) select(rt, x, { id: s.players[x].hand[Math.floor(rng() * s.players[x].hand.length)], rot: Math.floor(rng() * 6) });
        // Every other turn runs out; the rest are placed by a quick AI choice.
        if (rng() < 0.5) clock.advance();
        else rt.submit(s.turn, quickAgent().choose(rt.view(s.turn) as any, { random: rng }) as any, "human");
      }
      expect(rt.over).toBe(true);
      const timers = rt.log.filter((r: LogRecord) => r.t === "timer").length;
      expect(timers).toBeGreaterThan(3);
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });
});
