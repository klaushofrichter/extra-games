// The phone shows a swap of the two tiles before the table has answered (E-304).
import { expect, it } from "vitest";
import { swapAhead, swappedView } from "../games/leeward/assets/ahead.js";
import { choose } from "../games/leeward/ai/agent.ts";
import { loadGame, seats, start } from "./harness.ts";

const game = await loadGame("leeward");
const base = { myTurn: true, phase: "lay", turn: 1, moves: 5, tile: "a", other: "b", places: [{ x: 0, y: 1, turns: [0, 2] }, { x: 3, y: 1, turns: [1] }], otherPlaces: [{ x: 2, y: 2, turns: [3, 1] }], aim: null, ends: false };
const tick = () => new Promise((ok) => setTimeout(ok, 0));

it("is the view the rules make of a swap", () => {
  let looked = 0;
  for (const seed of [1, 2, 3]) {
    const { rt, clock } = start(game, 2, {}, seed, { seats: seats(2, "human") });
    clock.advance();
    for (let k = 0; k < 80 && (rt.state as any).phase !== "over"; k++) {
      const s = rt.state as any, seat = s.houses[s.turn].seat, v = rt.view(seat) as any;
      if (v.phase === "lay" && v.other && v.otherPlaces.length && k % 3 === 0) {
        rt.submit(seat, { name: "swap", payload: null }, "human");
        const after = rt.view(seat) as any;
        expect({ ...swappedView(v), moves: after.moves, ends: after.ends }).toEqual(after);
        looked++;
      }
      rt.submit(seat, choose(rt.view(seat) as any, seat, () => 0.4, "easy") as any, "ai");
    }
  }
  expect(looked).toBeGreaterThan(10);
});

it("shows it at once, asks the table once, and keeps to what the table says", async () => {
  const shown: string[] = [], answers: ((ok: boolean) => void)[] = [];
  const a = swapAhead({ show: (v) => shown.push(v.tile), send: () => new Promise((ok) => answers.push(ok)), late: 30 });
  expect(a.table(base).tile).toBe("a");
  expect(a.swap()).toBe(true);
  expect(shown).toEqual(["b"]);
  // Another view of the old state arrives meanwhile: the swap stays in sight.
  expect(a.table({ ...base }).tile).toBe("b");
  let free = false;
  void a.settled().then(() => (free = true));
  await tick();
  expect(free).toBe(false);
  answers[0]!(true);
  const now = { ...swappedView(base), moves: 6 };
  expect(a.table(now).tile).toBe("b");
  await tick(); await tick();
  expect([free, answers.length]).toEqual([true, 1]);
  // Refused: back to what the table has.
  a.swap(); answers[1]!(false); await tick(); await tick();
  expect(shown.at(-1)).toBe("b");
});

it("two quick taps are two swaps, and a turn that ends meanwhile wins", async () => {
  const shown: string[] = [], answers: ((ok: boolean) => void)[] = [];
  const a = swapAhead({ show: (v) => shown.push(v.tile), send: () => new Promise((ok) => answers.push(ok)), late: 30 });
  a.table(base); a.swap(); a.swap();
  expect(shown).toEqual(["b", "a"]);
  const once = { ...swappedView(base), moves: 6 };
  answers[0]!(true);
  expect(a.table(once).tile).toBe("a"); // the second is on its way
  await tick(); await tick();
  answers[1]!(true);
  expect(a.table({ ...base, moves: 7 }).tile).toBe("a");
  await a.settled();
  expect(answers.length).toBe(2);
  a.swap();
  expect(a.table({ ...base, moves: 9, turn: 2, myTurn: false, tile: "c", other: "b" }).tile).toBe("c");
  answers[2]!(false);
  await a.settled();
  expect(a.swap()).toBe(false);
});
