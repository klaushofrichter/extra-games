// Skat's AI players (E-056): over many seeded deals they only ever send moves the rules accept, in every phase; they
// get nothing but the seat's view; the same view gives the same move; and their choices make sense for clear hands.
// Long comparisons between agents live in scripts/skat-bench.ts, not here.
import { beforeAll, describe, expect, it } from "vitest";
import { AGENTS, bidLimit, declareHand, declareWithSkat, nullRisk, plans, wantsHand } from "../games/skat/ai/agent.ts";
import type { State } from "../games/skat/rules.ts";
import { rankOf, type SeatView } from "../games/skat/skat.ts";
import { loadGame, start as startGame, type Game } from "./harness.ts";

let game: Game;
/** A game whose deals come from the test's seed too (the deals' own seed is a setting, E-056). */
const start = (g: Game, n: number, settings: Record<string, unknown> = {}, seed = 1) => startGame(g, n, { seed, ...settings }, seed);
beforeAll(async () => {
  game = await loadGame("skat");
});

const rng = { random: () => 0.37 };

describe("the AI at the table", () => {
  it("sends only moves the rules accept, in every phase, over many seeded deals at three and four players", () => {
    const phases: Record<string, number> = {};
    for (let seed = 1; seed <= 30; seed++) {
      const n = seed % 3 === 0 ? 4 : 3;
      const { rt, clock, state }: any = start(game, n, { hands: "12" }, seed);
      for (let guard = 0; !rt.over && guard < 5000; guard++) {
        const s: State = state();
        if (s.turn === null) {
          clock.advance();
          continue;
        }
        // Every seat is asked; only the one on turn answers.
        for (const x of s.order) if (x !== s.turn) expect(AGENTS.heuristic.choose(rt.view(x), rng)).toBeNull();
        const view = rt.view(s.turn);
        const m = AGENTS.heuristic.choose(view, rng) as any;
        expect(m, `${s.phase}`).toBeTruthy();
        const before = JSON.stringify(view);
        const r = rt.submit(s.turn, m, "ai");
        expect(r, `${s.phase}: ${JSON.stringify(m)}`).not.toMatchObject({ ok: false });
        // The agent does not change the view it was given.
        expect(JSON.stringify(view)).toBe(before);
        phases[`${s.phase}:${m.name}`] = (phases[`${s.phase}:${m.name}`] ?? 0) + 1;
        if (m.name === "declare" && view.tookSkat) {
          expect(m.payload.discard).toHaveLength(2);
          if (m.payload.game !== "null") expect(m.payload.discard.some((c: string) => rankOf(c) === "J")).toBe(false);
        }
      }
      expect(rt.over, `seed ${seed}`).toBeTruthy();
    }
    for (const k of ["bidding:bid", "bidding:hold", "bidding:pass", "skat:pickup", "skat:hand", "declare:declare", "playing:play"]) expect(phases[k], k).toBeGreaterThan(0);
  });

  it("decides from the view alone: the same view gives the same move, whatever else is in the game", () => {
    const { rt, state }: any = start(game, 3, {}, 4);
    const seat = state().turn;
    const view: SeatView = rt.view(seat);
    const a = AGENTS.heuristic.choose(structuredClone(view), rng);
    // The same view, from a game whose other hands and skat are different: the same answer.
    const other = { ...state(), deal: { ...state().deal, skat: ["c7", "c8"] } };
    rt.state = other;
    expect(AGENTS.heuristic.choose(rt.view(seat), { random: () => 0.9 })).toEqual(a);
    // A view holds no other hand and no skat.
    const json = JSON.stringify(view);
    for (const x of state().deal.active.filter((s: number) => s !== seat)) for (const c of state().deal.hands[x]) expect(json).not.toContain(`"${c}"`);
  });
});

describe("the AI's choices", () => {
  it("bids high with all four jacks and long trumps, takes the skat or plays Hand, and declares", () => {
    const hand = ["cJ", "sJ", "hJ", "dJ", "hA", "hT", "hK", "h9", "cA", "sA"];
    expect(bidLimit(hand)).toBeGreaterThanOrEqual(60); // hearts with 4: at least 5 × 10 … Grand with 4 is far more
    expect(plans(hand).some((p) => p.game === "grand")).toBe(true);
    expect(declareHand(hand, 48).game).not.toBe("null");
    expect(typeof wantsHand(hand, 18)).toBe("boolean");
  });

  it("passes a weak hand at once", () => {
    const weak = ["c7", "s8", "h9", "dQ", "cK", "s9", "hQ", "d8", "cQ", "sK"];
    expect(bidLimit(weak)).toBe(0);
  });

  it("sees a near-perfect Null hand and can choose Null", () => {
    const zero = ["c7", "c9", "s7", "s8", "h7", "h9", "hJ", "d7", "d8", "d9"];
    expect(nullRisk(zero)).toBe(0);
    expect(plans(zero).filter((p) => p.game === "null").map((p) => p.limit)).toContain(59);
    expect(declareHand(zero, 59)).toEqual({ game: "null", ouvert: true });
    // With the skat taken: twelve cards, two dangerous ones put away, a Null.
    const twelve = [...zero, "cA", "sA"];
    const d = declareWithSkat(twelve, 23);
    expect(d.game).toBe("null");
    expect([...d.discard!].sort()).toEqual(["cA", "sA"]);
  });

  it("puts away two cards and never a jack in a Suit or Grand game", () => {
    const twelve = ["cJ", "sJ", "hJ", "hA", "hT", "h9", "h8", "cA", "sT", "s7", "d7", "dK"];
    const d = declareWithSkat(twelve, 18);
    expect(d.game).not.toBe("null");
    expect(d.discard).toHaveLength(2);
    expect(d.discard!.every((c) => twelve.includes(c) && rankOf(c) !== "J")).toBe(true);
    // A game worth at least the bid when one exists: hearts with 3 is 40.
    expect(declareWithSkat(twelve, 40).game).toBe("h");
  });
});
