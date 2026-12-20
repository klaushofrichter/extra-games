// Mahjong solitaire's Peek (E-188): a switch on the phone, off at first and kept by a new deal; with it on, the board
// may lift the top tile of a stack (nothing on it, a tile beneath) to see the tile beneath, counted by a quiet intent;
// refused when Peek is off, for a tile with something on it or nothing beneath, leaving the state unchanged. A peek
// costs No Second Thoughts and Purist and earns Cheater; the summary says how many.
import { beforeAll, describe, expect, it } from "vitest";
import { geometry, type SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, replaysExactly, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

type View = { peekMode: boolean; peeks: number; peekable: number[]; v: number };
const board = (rt: { state: unknown }) => game.def.boardView!(rt.state as never) as unknown as View;
const phone = (rt: { state: unknown }) => game.def.view(rt.state as never, 0) as unknown as View;

/** A tile with nothing on it and a tile beneath; one with something on it; one with nothing beneath. */
function tiles(s: SoloState) {
  const g = geometry(s.layout);
  const all = [...Array(g.n).keys()];
  const top = all.find((i) => g.below[i]!.length > 0 && g.above[i]!.length === 0)!;
  const covered = all.find((i) => g.above[i]!.length > 0 && g.below[i]!.length > 0)!;
  const ground = all.find((i) => g.below[i]!.length === 0 && g.above[i]!.length === 0)!;
  return { top, covered, ground };
}

/** Clears the deal along its way through, without a hint or an undo. */
function finish(rt: ReturnType<typeof start>["rt"]) {
  const way = (rt.state as SoloState).solution;
  for (let k = 0; k < way.length; k += 2) expect(rt.submit(0, { name: "remove", payload: { a: way[k], b: way[k + 1] } }, "board").ok).toBe(true);
  expect(rt.over).toBe(true);
}

describe("Peek (E-188)", () => {
  it("is off at first; the phone turns it on and off; a new deal keeps it; a wrong payload changes nothing", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    expect(board(rt).peekMode).toBe(false);
    expect(phone(rt).peekMode).toBe(false);
    expect(board(rt).peekable).toEqual([]);
    const v = (rt.state as SoloState).v;
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    expect(board(rt).peekMode).toBe(true);
    expect(phone(rt).peekMode).toBe(true);
    expect((rt.state as SoloState).v).toBe(v);
    expect(rt.submit(0, { name: "deal", payload: { n: 77, layout: "pagoda" } }, "human").ok).toBe(true);
    expect(board(rt).peekMode).toBe(true);
    const before = structuredClone(rt.state);
    expect(rt.submit(0, { name: "peekMode", payload: { on: "yes" } }, "human").ok).toBe(false);
    expect(rt.state).toEqual(before);
    expect(rt.submit(0, { name: "peekMode" }, "human").ok).toBe(true);
    expect(board(rt).peekMode).toBe(false);
    expect(game.manifest.quietIntents).toEqual(expect.arrayContaining(["peekMode", "peek"]));
    expect(game.manifest.boardIntents).toContain("peek");
    expect(game.manifest.settings!.some((s) => /peek/i.test(s.key))).toBe(false);
  });

  it("counts a peek at a stack's top tile; refuses one with Peek off, under a covered tile or with nothing beneath", () => {
    const { rt } = start(game, 1, { layout: "turtle", seed: 12 });
    const s = rt.state as SoloState;
    const { top, covered, ground } = tiles(s);
    const refused = (payload: Record<string, unknown>) => {
      const before = structuredClone(rt.state);
      expect(rt.submit(0, { name: "peek", payload }, "board").ok).toBe(false);
      expect(rt.state).toEqual(before);
    };
    refused({ i: top }); // Peek is off
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    const view = board(rt);
    expect(view.peekable).toContain(top);
    expect(view.peekable).not.toContain(covered);
    expect(view.peekable).not.toContain(ground);
    refused({ i: covered });
    refused({ i: ground });
    refused({ i: -1 });
    refused({ i: "x" });
    refused({ i: top, v: view.v + 5 });
    const v = (rt.state as SoloState).v;
    const other = view.peekable.find((x) => x !== top)!;
    expect(rt.submit(0, { name: "peek", payload: { i: top, v } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "peek", payload: { i: other } }, "board").ok).toBe(true);
    expect(board(rt).peeks).toBe(2);
    expect(phone(rt).peeks).toBe(2);
    // Nothing moved: a peek is not a move.
    expect((rt.state as SoloState).v).toBe(v);
    expect((rt.state as SoloState).on.every(Boolean)).toBe(true);
    // The count stays when Peek goes off again; a new deal starts it from none (E-199).
    expect(rt.submit(0, { name: "peekMode", payload: { on: false } }, "human").ok).toBe(true);
    expect((rt.state as SoloState).peeks).toBe(2);
    expect(rt.submit(0, { name: "deal", payload: { n: 13 } }, "human").ok).toBe(true);
    expect((rt.state as SoloState).peeks ?? 0).toBe(0);
    expect(phone(rt).peeks).toBe(0);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("a peek costs No Second Thoughts and Purist and earns Cheater; the summary says how many", () => {
    const clean = start(game, 1, { layout: "pagoda", seed: 4321 }).rt;
    expect(clean.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true); // on, never used
    finish(clean);
    const ids = (clean.summary as { awards: { id: string }[] }).awards.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["solved", "no-undo", "purist", "no-hint"]));
    expect(ids).not.toContain("cheater");
    expect((clean.summary as { text: string }).text).not.toMatch(/peek/);

    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    const tops = board(rt).peekable.slice(0, 3);
    expect(tops).toHaveLength(3);
    for (const i of tops) expect(rt.submit(0, { name: "peek", payload: { i } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "peek", payload: { i: tops[0] } }, "board").ok).toBe(true); // again: not counted (E-191)
    finish(rt);
    const sum = rt.summary as unknown as { text: string; awards: { id: string; blurb: string; value?: string }[]; highlights: { peeks: number } };
    const got = sum.awards.map((a) => a.id);
    expect(got).toContain("solved");
    expect(got).not.toContain("no-undo");
    expect(got).not.toContain("purist");
    const cheater = sum.awards.find((a) => a.id === "cheater")!;
    expect(cheater.blurb).toMatch(/3 times/);
    expect(cheater.value).toBe("three peeks");
    expect(sum.text).toMatch(/and three peeks\.$/);
    expect(sum.highlights.peeks).toBe(3);
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("Cheater also when the deal is given up; no peek after the end", () => {
    const { rt } = start(game, 1, { layout: "turtle", seed: 12 });
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    const top = board(rt).peekable[0]!;
    expect(rt.submit(0, { name: "peek", payload: { i: top } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    const sum = rt.summary as { text: string; awards: { id: string; blurb: string }[] };
    expect(sum.awards.find((a) => a.id === "cheater")?.blurb).toMatch(/once/);
    expect(sum.text).toMatch(/after one peek\.$/);
  });

  it("E-191: a tile peeked at again in the same deal counts once, also after Undo and Reset; a new deal counts afresh", () => {
    const { rt } = start(game, 1, { layout: "turtle", seed: 12 });
    expect(rt.submit(0, { name: "peekMode", payload: { on: true } }, "human").ok).toBe(true);
    const [a, b] = board(rt).peekable;
    const peek = (i: number) => expect(rt.submit(0, { name: "peek", payload: { i } }, "board").ok).toBe(true);
    peek(a!);
    peek(a!); // allowed, not counted
    expect(board(rt).peeks).toBe(1);
    expect((rt.state as SoloState).peeked).toEqual([a]);
    peek(b!);
    expect(phone(rt).peeks).toBe(2);
    // Undo and Reset keep the deal's list.
    const way = (rt.state as SoloState).solution;
    expect(rt.submit(0, { name: "remove", payload: { a: way[0], b: way[1] } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "undo" }, "human").ok).toBe(true);
    peek(a!);
    expect(rt.submit(0, { name: "remove", payload: { a: way[0], b: way[1] } }, "board").ok).toBe(true);
    expect(rt.submit(0, { name: "reset" }, "human").ok).toBe(true);
    peek(b!);
    expect(board(rt).peeks).toBe(2);
    // A refused peek leaves the list as it was.
    const before = structuredClone(rt.state);
    expect(rt.submit(0, { name: "peek", payload: { i: -3 } }, "board").ok).toBe(false);
    expect(rt.state).toEqual(before);
    // A new deal of the same layout and number: its tiles count again, from none (E-199).
    expect(rt.submit(0, { name: "deal", payload: { n: 12 } }, "human").ok).toBe(true);
    expect((rt.state as SoloState).peeked).toBeUndefined();
    expect(board(rt).peeks).toBe(0);
    peek(a!);
    peek(a!);
    expect(board(rt).peeks).toBe(1);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    expect((rt.summary as { text: string }).text).toMatch(/after one peek\.$/);
    expect(replaysExactly(game, rt)).toBe(true);
  });
});
