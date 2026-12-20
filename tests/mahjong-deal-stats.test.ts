// Mahjong solitaire (E-199): a new deal starts its counts (pairs taken, hints, undos, resets, peeks) and its clock from
// 0; a reset (the same deal again) keeps them; the awards and the summary describe the deal that ended.
import { beforeAll, describe, expect, it } from "vitest";
import type { SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, replaysExactly, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

type View = { moves: number; hints: number; undos: number; peeks: number; peekable: number[]; firstAt: number | null; deal: number };
const phone = (rt: { state: unknown }) => game.def.view(rt.state as never, 0) as unknown as View;
const board = (rt: { state: unknown }) => game.def.boardView!(rt.state as never) as unknown as View;
const state = (rt: { state: unknown }) => rt.state as SoloState;
type Rt = ReturnType<typeof start>["rt"];

/** Takes one pair off the way, asks a hint, undoes the pair, takes it again, resets, and peeks once. */
function useEverything(rt: Rt) {
  const way = state(rt).solution;
  const take = () => expect(rt.submit(0, { name: "remove", payload: { a: way[0], b: way[1] } }, "board").ok).toBe(true);
  take();
  expect(rt.submit(0, { name: "hint" }, "human").ok).toBe(true);
  expect(rt.submit(0, { name: "undo" }, "human").ok).toBe(true);
  take();
  expect(rt.submit(0, { name: "reset" }, "human").ok).toBe(true);
  expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
  expect(rt.submit(0, { name: "peek", payload: { i: board(rt).peekable[0] } }, "board").ok).toBe(true);
}

/** Clears the deal along its way through, without a hint or an undo. */
function finish(rt: Rt) {
  const way = state(rt).solution;
  for (let k = 0; k < way.length; k += 2) expect(rt.submit(0, { name: "remove", payload: { a: way[k], b: way[k + 1] } }, "board").ok).toBe(true);
  expect(rt.over).toBe(true);
}

describe("a new deal starts its counts from 0 (E-199)", () => {
  it("a reset keeps the counts; a new deal starts them, and the clock, from 0; the deals played run on", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    useEverything(rt);
    // The reset kept what came before it in this deal.
    const s = state(rt);
    expect([s.moves, s.hints, s.undos, s.resets, s.peeks]).toEqual([2, 1, 1, 1, 1]);
    expect(s.firstAt).not.toBeNull();
    for (const v of [phone(rt), board(rt)]) expect([v.moves, v.hints, v.undos, v.peeks]).toEqual([2, 1, 1, 1]);
    expect(rt.submit(0, { name: "deal", payload: { n: 13 } }, "human").ok).toBe(true);
    const n = state(rt);
    expect([n.moves, n.hints, n.undos, n.resets, n.peeks ?? 0, n.peeked ?? []]).toEqual([0, 0, 0, 0, 0, []]);
    expect(n.firstAt).toBeNull();
    expect(n.deals).toBe(s.deals + 1);
    for (const v of [phone(rt), board(rt)]) {
      expect([v.moves, v.hints, v.undos, v.peeks, v.firstAt, v.deal]).toEqual([0, 0, 0, 0, null, 13]);
      expect(JSON.stringify(v)).not.toMatch(/"deals"/);
    }
    // Peek stays on (E-188): a switch, not a count.
    expect(n.peekMode).toBe(true);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("the awards follow the deal cleared: Purist and no Cheater after a deal with everything used", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    useEverything(rt);
    expect(rt.submit(0, { name: "deal", payload: { n: 13 } }, "human").ok).toBe(true);
    finish(rt);
    const sum = rt.summary as unknown as { text: string; awards: { id: string }[]; highlights: { hints: number; undos: number; peeks: number } };
    const ids = sum.awards.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["solved", "no-hint", "no-undo", "purist"]));
    expect(ids).not.toContain("cheater");
    expect(ids).not.toContain("fresh-start");
    expect(sum.highlights).toMatchObject({ hints: 0, undos: 0, peeks: 0 });
    expect(sum.text).toMatch(/with no hints and no undos\.$/);
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("a deal with a peek, then a reset, still earns Cheater and loses Purist when cleared", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    useEverything(rt);
    finish(rt);
    const ids = (rt.summary as { awards: { id: string }[] }).awards.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["solved", "cheater", "fresh-start"]));
    expect(ids).not.toContain("purist");
    expect(ids).not.toContain("no-hint");
    expect(ids).not.toContain("no-undo");
  });

  it("peeks in an earlier deal, then a deal given up: no Cheater", () => {
    const { rt } = start(game, 1, { layout: "turtle", seed: 12 });
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    expect(rt.submit(0, { name: "peek", payload: { i: board(rt).peekable[0] } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "deal", payload: { n: 77 } }, "human").ok).toBe(true);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    const sum = rt.summary as { text: string; awards: { id: string }[] };
    expect(sum.awards.map((a) => a.id)).not.toContain("cheater");
    expect(sum.text).not.toMatch(/peek/);
  });
});
