// Mahjong solitaire's hint halo (E-198, Klaus: "when giving a hint, the halo should disappear after 10 seconds or when a
// move is made"): the rules end the hint after 10 s by a timer, without a new step number (a pair being picked is not
// refused as stale); a pair taken, an undo, a reset, a new deal or a peek before that end it at once; a newer hint
// starts its 10 s again; the timer after a hint that is already gone changes nothing. Board and phone agree throughout.
import { beforeAll, describe, expect, it } from "vitest";
import { HINT_MS, type SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

type View = { hint: [number, number] | null; v: number; peekable: number[] };
const board = (rt: { state: unknown }) => game.def.boardView!(rt.state as never) as unknown as View;
const phone = (rt: { state: unknown }) => game.def.view(rt.state as never, 0) as unknown as View;
const st = (rt: { state: unknown }) => rt.state as SoloState;

function fresh() {
  const x = start(game, 1, { layout: "pagoda", seed: 4321 });
  const hint = () => expect(x.rt.submit(0, { name: "hint", payload: { v: st(x.rt).v } }, "human").ok).toBe(true);
  return { ...x, hint };
}

describe("the hint's halo (E-198)", () => {
  it("goes after 10 s by the rules' timer, keeping the step number", () => {
    const { rt, clock, hint } = fresh();
    hint();
    expect(board(rt).hint).not.toBeNull();
    expect(phone(rt).hint).toEqual(board(rt).hint);
    const v = st(rt).v;
    const at = clock.now();
    expect(clock.advance()).toBe(true);
    expect(clock.now() - at).toBe(HINT_MS);
    expect(HINT_MS).toBe(10_000);
    expect(board(rt).hint).toBeNull();
    expect(phone(rt).hint).toBeNull();
    expect(st(rt).v).toBe(v);
  });

  it("goes at once with a pair taken, an undo, a reset, a new deal or a peek; the late timer then changes nothing", () => {
    const moves: [string, (rt: ReturnType<typeof fresh>["rt"]) => void][] = [
      ["a pair taken", (rt) => {
        const [a, b] = st(rt).hint!;
        expect(rt.submit(0, { name: "remove", payload: { a, b, v: st(rt).v } }, "board").ok).toBe(true);
      }],
      ["an undo", (rt) => expect(rt.submit(0, { name: "undo", payload: { v: st(rt).v } }, "human").ok).toBe(true)],
      ["a reset", (rt) => expect(rt.submit(0, { name: "reset", payload: { v: st(rt).v } }, "human").ok).toBe(true)],
      ["a new deal", (rt) => expect(rt.submit(0, { name: "deal", payload: { n: 77, layout: "pagoda", v: st(rt).v } }, "human").ok).toBe(true)],
      ["a peek", (rt) => {
        expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
        expect(rt.submit(0, { name: "peek", payload: { i: board(rt).peekable[0], v: st(rt).v } }, "board").ok).toBe(true);
      }],
    ];
    for (const [what, move] of moves) {
      const { rt, clock, hint } = fresh();
      // A pair taken first, so that undo and reset have something to take back.
      const way = st(rt).solution;
      expect(rt.submit(0, { name: "remove", payload: { a: way[0], b: way[1] } }, "board").ok).toBe(true);
      hint();
      expect(board(rt).hint, what).not.toBeNull();
      move(rt);
      expect(board(rt).hint, what).toBeNull();
      expect(phone(rt).hint, what).toBeNull();
      const before = structuredClone(rt.state);
      while (clock.advance());
      expect(rt.state, what).toEqual(before);
    }
  });

  it("a newer hint starts its 10 s again", () => {
    const { rt, clock, hint } = fresh();
    hint();
    clock.setTimeout(() => {}, 6000); // (a marker at 6 s)
    clock.advance();
    expect(board(rt).hint).not.toBeNull();
    hint(); // at 6 s: the halo now lasts to 16 s
    clock.setTimeout(() => {}, 9000);
    clock.advance(); // 15 s
    expect(clock.now()).toBe(15_000);
    expect(board(rt).hint).not.toBeNull();
    clock.advance(); // 16 s
    expect(clock.now()).toBe(16_000);
    expect(board(rt).hint).toBeNull();
  });
});
