// Skat's AI players (E-056, E-057): over many seeded deals they only ever send moves the rules accept, in every phase; they
// get nothing but the seat's view; the same view gives the same move; and their choices make sense for clear hands.
// Long comparisons between agents live in scripts/skat-bench.ts, not here.
import { createRng } from "@game-table/sdk";
import { beforeAll, describe, expect, it } from "vitest";
import { AGENTS, bidLimit, declareHand, declareWithSkat, nullRisk, plans, wantsHand } from "../games/skat/ai/agent.ts";
import { cardScores, EXPERT, strong, strongLimit, TUNING, valueHand } from "../games/skat/ai/pimc.ts";
import type { State } from "../games/skat/rules.ts";
import { BID_VALUES, cardPoints, deck, legalCards, nullValue, rankOf, trickWinner, type Card, type Contract, type GameType, type Played, type SeatView } from "../games/skat/skat.ts";
import { bench, report } from "../scripts/skat-bench.ts";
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

  // A code review's hand: a Null with one risky card, at a bid of 50 that no Suit or Grand game reaches either.
  const REVIEW_HAND: Card[] = ["c7", "dK", "h7", "d7", "h8", "dJ", "sJ", "s9", "c9", "s8", "sQ", "h9"];

  it("never announces a Null worth less than the bid (the rules refuse it, E-073)", () => {
    for (const bid of [24, 35, 46, 50, 59, 72]) {
      const d = declareWithSkat(REVIEW_HAND, bid);
      if (d.game === "null") expect(nullValue(false, !!d.ouvert)).toBeGreaterThanOrEqual(bid);
    }
    expect(declareWithSkat(REVIEW_HAND, 50).game).not.toBe("null");
    // Many random twelve-card hands at every bid: a Null is always worth the bid.
    const r = createRng(73);
    for (let i = 0; i < 3000; i++) {
      const cards = deck().sort(() => r() - 0.5).slice(0, 12);
      const bid = BID_VALUES[Math.floor(r() * BID_VALUES.length)];
      const d = declareWithSkat(cards, bid);
      if (d.game === "null") expect(nullValue(false, !!d.ouvert), `${cards} at ${bid}`).toBeGreaterThanOrEqual(bid);
    }
  });

  it("moves for a player out of time with a declaration the rules take, at any bid (E-073)", async () => {
    const game = await loadGame("skat");
    const { rt, state, clock }: any = start(game, 3, { turnSeconds: 30 }, 4);
    const [fh, mh, rh] = state().deal.active;
    // Forehand wins the bidding at 50 and takes the skat; then the clock runs out.
    rt.state = { ...state(), phase: "declare", turn: fh, deal: { ...state().deal, declarer: fh, tookSkat: true, hands: { ...state().deal.hands, [fh]: REVIEW_HAND }, bidding: { ...state().deal.bidding, bid: 50, passed: [mh, rh] } } };
    clock.advance();
    expect(state().phase).toBe("playing");
    expect(state().deal.contract.game).not.toBe("null");
  });
});

// ---------- the strong player (E-057) ----------

/** A seeded random stream for an agent. */
function seeded(seed: number) {
  return { random: createRng(seed) };
}

/** A legal play history of `played` (three hands' cards, forehand leading) that ends with the declarer to lead. */
function history(played: Card[][], rest: Card[][], game: GameType, decl: number, lo: number, hi: number): Played[] {
  const out: Played[] = [];
  const h = played.map((x) => [...x]);
  const go = (leader: number, trick: Card[], pts: number): boolean => {
    if (!h[0].length && !trick.length) return leader === decl && pts >= lo && pts <= hi;
    if (trick.length === 3) {
      const w = (leader + trickWinner(trick, game)) % 3;
      return go(w, [], pts + (w === decl ? cardPoints(trick) : 0));
    }
    const p = (leader + trick.length) % 3;
    for (const c of legalCards([...h[p], ...rest[p]], trick, game).filter((x) => h[p].includes(x))) {
      h[p] = h[p].filter((x) => x !== c);
      out.push({ seat: p, card: c });
      if (go(leader, [...trick, c], pts)) return true;
      out.pop();
      h[p].push(c);
    }
    return false;
  };
  if (!go(0, [], 0)) throw new Error("no history");
  return out;
}

/** Seat `seat`'s view in the card play (seats 0, 1, 2 are forehand, middlehand, rearhand; three players). */
function playView(o: { seat: number; hand: Card[]; declarer: number; contract: Contract; bid: number; played?: Played[]; skat?: Card[] | null; open?: Card[] | null }): SeatView {
  const played = o.played ?? [];
  const game = o.contract.game;
  const done = played.length - (played.length % 3);
  let leader = 0;
  const tricks: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  for (let i = 0; i < done; i += 3) {
    const t = played.slice(i, i + 3);
    leader = t[trickWinner(t.map((x) => x.card), game)].seat;
    tricks[leader]++;
  }
  const trick = played.slice(done);
  const turn = (leader + trick.length) % 3;
  return {
    seat: o.seat, phase: "playing", handNo: 1, hands: 12, order: [0, 1, 2], active: [0, 1, 2], dealer: 2, out: null, names: { 0: "A", 1: "B", 2: "C" }, totals: { 0: 0, 1: 0, 2: 0 },
    turn, myTurn: turn === o.seat, role: (["forehand", "middlehand", "rearhand"] as const)[o.seat], hand: o.hand,
    bidding: { stage: 2, speaker: 2, listener: o.declarer, awaiting: "say", bid: o.bid, calls: [{ seat: o.declarer, said: o.bid }], passed: [] }, nextBid: null,
    declarer: o.declarer, bid: o.bid, tookSkat: !o.contract.hand, contract: o.contract, skat: o.skat ?? null, open: o.open ?? null,
    trick, leader, played, lastTrick: null, tricks, legal: turn === o.seat ? legalCards(o.hand, trick.map((t) => t.card), game) : [], last: null, list: [], winners: [], resultMs: 30000, seed: 1,
  };
}
const contractOf = (game: GameType, o: Partial<Contract> = {}): Contract => ({ game, hand: false, ouvert: false, schneider: false, schwarz: false, ...o });
const played = (v: SeatView) => (strong.choose(v, seeded(3)) as { payload: { card: Card } }).payload.card;

describe("the strong player", () => {
  it("sends only moves the rules accept in every phase, beside the basic player, at three and four players", () => {
    const saved = { ...TUNING };
    // fewer deals keep the test quick; the moves are as legal as with the full counts
    Object.assign(TUNING, { playSamples: TUNING.playSamples.map((n) => Math.ceil(n / 4)), bidSamples: 4, declareSamples: 4 });
    try {
      const phases: Record<string, number> = {};
      for (let seed = 1; seed <= 6; seed++) {
        const n = seed % 3 === 0 ? 4 : 3;
        const { rt, clock, state }: any = start(game, n, { hands: "12" }, 40 + seed);
        const style = (x: number) => (x % 2 === seed % 2 ? AGENTS.strong : AGENTS.basic);
        const ctx = seeded(seed);
        for (let guard = 0; state().list.length < 3 && guard < 5000; guard++) {
          const s: State = state();
          if (s.turn === null) {
            clock.advance();
            continue;
          }
          for (const x of s.order) if (x !== s.turn) expect(AGENTS.strong.choose(rt.view(x), ctx)).toBeNull();
          const view = rt.view(s.turn);
          const before = JSON.stringify(view);
          const m = style(s.turn).choose(view, ctx) as any;
          expect(JSON.stringify(view)).toBe(before);
          const r = rt.submit(s.turn, m, "ai");
          expect(r, `${s.phase}: ${JSON.stringify(m)}`).not.toMatchObject({ ok: false });
          if (style(s.turn) === AGENTS.strong) phases[`${s.phase}:${m.name}`] = (phases[`${s.phase}:${m.name}`] ?? 0) + 1;
        }
      }
      for (const k of ["bidding:pass", "declare:declare", "playing:play"]) expect(phases[k], k).toBeGreaterThan(0);
    } finally {
      Object.assign(TUNING, saved);
    }
  });

  it("decides from the view alone and the same way for the same random numbers", () => {
    const { rt, clock, state }: any = start(game, 3, {}, 9);
    // play on to the card play with the basic player, then ask the strong one
    for (let guard = 0; state().phase !== "playing" && guard < 100; guard++) {
      const s: State = state();
      if (s.turn === null) clock.advance();
      else rt.submit(s.turn, AGENTS.basic.choose(rt.view(s.turn), rng) as any, "ai");
    }
    const seat = state().turn;
    const view: SeatView = rt.view(seat);
    const a = AGENTS.strong.choose(structuredClone(view), seeded(5));
    expect(AGENTS.strong.choose(structuredClone(view), seeded(5))).toEqual(a);
    // other hidden cards behind the same view: the same move
    const d = state().deal;
    const others = d.active.filter((x: number) => x !== seat);
    rt.state = { ...state(), deal: { ...d, hands: { ...d.hands, [others[0]]: d.hands[others[1]], [others[1]]: d.hands[others[0]] } } };
    expect(AGENTS.strong.choose(rt.view(seat), seeded(5))).toEqual(a);
    // and the bidding's valuation is a function of the hand and its place
    const hand = ["cJ", "sJ", "hA", "hT", "hK", "h9", "cA", "sA", "d7", "s8"];
    expect(valueHand(hand, 1)).toEqual(valueHand([...hand].reverse(), 1));
  });

  it("as declarer, draws the last trump before cashing the clubs", () => {
    // Hearts. Left: the declarer hA cA cT, middlehand h7 s7 s8 (no clubs), rearhand c7 c8 c9; a club first is ruffed.
    const rest = [["hA", "cA", "cT"], ["h7", "s7", "s8"], ["c7", "c8", "c9"]];
    const hist = history([["cJ", "sJ", "hJ", "sA", "sT", "dT", "dK"], ["dJ", "hK", "hT", "sK", "sQ", "s9", "cQ"], ["hQ", "h9", "h8", "dA", "dQ", "d9", "cK"]], rest, "h", 0, 29, 38);
    const v = playView({ seat: 0, hand: rest[0], declarer: 0, contract: contractOf("h"), bid: 18, played: hist, skat: ["d8", "d7"] });
    const { scores } = cardScores(v, seeded(1).random);
    expect(scores.get("hA")!).toBeGreaterThan(scores.get("cA")!);
    expect(played(v)).toBe("hA");
  });

  it("as a defender, smears the ten on the partner's ace", () => {
    // The declarer (forehand) leads the king of spades, the partner takes it with the ace: the ten goes on it.
    const v = playView({
      seat: 2, hand: ["sT", "s7", "d7", "d8", "d9", "c7", "c8", "h7", "h8", "hQ"], declarer: 0, contract: contractOf("c"), bid: 18,
      played: [{ seat: 0, card: "sK" }, { seat: 1, card: "sA" }],
    });
    expect(played(v)).toBe("sT");
  });

  it("in Null, plays under the card led", () => {
    // The declarer (middlehand) holds the 7 and the king of hearts; forehand leads the 9: the 7 goes under it.
    const v = playView({
      seat: 1, hand: ["h7", "hK", "c7", "c8", "s7", "s9", "d7", "d8", "dT", "sJ"], declarer: 1, contract: contractOf("null"), bid: 23,
      played: [{ seat: 0, card: "h9" }], skat: ["cA", "sA"],
    });
    expect(played(v)).toBe("h7");
  });

  it("bids up a strong hand, passes a weak one, and plays Null with a safe Null hand", () => {
    expect(strongLimit(["cJ", "sJ", "hJ", "dJ", "hA", "hT", "hK", "h9", "cA", "sA"], 0)).toBeGreaterThanOrEqual(48);
    expect(strongLimit(["c7", "s8", "h9", "dQ", "cK", "s9", "hQ", "d8", "cQ", "sK"], 1)).toBe(0);
    const zero = ["c7", "c9", "s7", "s8", "h7", "h9", "hJ", "d7", "d8", "d9"];
    expect(strongLimit(zero, 2)).toBeGreaterThanOrEqual(23);
  });

  it("runs the benchmark (a few hands, strong against basic)", async () => {
    const saved = { ...TUNING };
    Object.assign(TUNING, { playSamples: TUNING.playSamples.map((n) => Math.ceil(n / 4)), bidSamples: 4, declareSamples: 4 });
    try {
      const r = await bench({ agents: ["strong", "basic", "basic"], lists: [0, 1, 2], per: 12, seed: 3, hands: 2 });
      expect(r.hands).toBe(6);
      expect(Object.keys(r.agents).sort()).toEqual(["basic", "strong"]);
      expect(report(r, "smoke")).toContain("SF/hand");
    } finally {
      Object.assign(TUNING, saved);
    }
  });
});

// ---------- the expert player (E-064) ----------

/** Runs `f` with the expert's counts cut down (the moves are as legal, the code paths the same). */
async function quickExpert<T>(f: () => T | Promise<T>): Promise<T> {
  const saved = { ...EXPERT };
  const cut = (a: number[]) => a.map((n) => Math.ceil(n / 10));
  Object.assign(EXPERT, { playSamples: cut(EXPERT.playSamples), bidSamples: 4, declareSamples: 7 });
  try {
    return await f();
  } finally {
    Object.assign(EXPERT, saved);
  }
}

describe("the expert player", () => {
  it("is the strong player with more thinking: more deals, larger node limits, more candidates, a node budget", () => {
    for (let n = 1; n <= 10; n++) expect(EXPERT.playSamples[n]).toBeGreaterThanOrEqual(3 * TUNING.playSamples[n]);
    expect(EXPERT.playNodes).toBeGreaterThan(TUNING.playNodes);
    expect(EXPERT.bidSamples).toBeGreaterThan(TUNING.bidSamples);
    expect(EXPERT.declareSamples).toBeGreaterThan(TUNING.declareSamples);
    expect(EXPERT.bidNodes).toBeGreaterThan(TUNING.bidNodes);
    expect(EXPERT.declareGames * EXPERT.declareAway).toBeGreaterThan(TUNING.declareGames * TUNING.declareAway);
    // the worst case is bounded by nodes (deterministic), not by the clock; the strong player has no budget
    expect(Number.isFinite(EXPERT.playBudget) && Number.isFinite(EXPERT.bidBudget)).toBe(true);
    expect(TUNING.playBudget).toBe(Infinity);
    expect(AGENTS.expert.id).toBe("expert");
  });

  it("sends only moves the rules accept in every phase, beside strong and basic, at three and four players", async () => {
    await quickExpert(() => {
      const saved = { ...TUNING };
      Object.assign(TUNING, { playSamples: TUNING.playSamples.map((n) => Math.ceil(n / 4)), bidSamples: 4, declareSamples: 4 });
      try {
        const phases: Record<string, number> = {};
        for (let seed = 1; seed <= 4; seed++) {
          const n = seed % 3 === 0 ? 4 : 3;
          const { rt, clock, state }: any = start(game, n, { hands: "12" }, 70 + seed);
          const style = (x: number) => (x % 3 === seed % 3 ? AGENTS.basic : x % 2 ? AGENTS.strong : AGENTS.expert);
          const ctx = seeded(seed);
          for (let guard = 0; state().list.length < 2 && guard < 5000; guard++) {
            const s: State = state();
            if (s.turn === null) {
              clock.advance();
              continue;
            }
            for (const x of s.order) if (x !== s.turn) expect(AGENTS.expert.choose(rt.view(x), ctx)).toBeNull();
            const view = rt.view(s.turn);
            const before = JSON.stringify(view);
            const m = style(s.turn).choose(view, ctx) as any;
            expect(JSON.stringify(view)).toBe(before);
            const r = rt.submit(s.turn, m, "ai");
            expect(r, `${s.phase}: ${JSON.stringify(m)}`).not.toMatchObject({ ok: false });
            if (style(s.turn) === AGENTS.expert) phases[`${s.phase}:${m.name}`] = (phases[`${s.phase}:${m.name}`] ?? 0) + 1;
          }
        }
        for (const k of ["bidding:pass", "declare:declare", "playing:play"]) expect(phases[k], k).toBeGreaterThan(0);
      } finally {
        Object.assign(TUNING, saved);
      }
    });
  });

  it("decides the same way for the same view and random numbers, and plays the clear card", async () => {
    // drawing the last trump before cashing the clubs (as the strong player does), at full counts
    const rest = [["hA", "cA", "cT"], ["h7", "s7", "s8"], ["c7", "c8", "c9"]];
    const hist = history([["cJ", "sJ", "hJ", "sA", "sT", "dT", "dK"], ["dJ", "hK", "hT", "sK", "sQ", "s9", "cQ"], ["hQ", "h9", "h8", "dA", "dQ", "d9", "cK"]], rest, "h", 0, 29, 38);
    const v = playView({ seat: 0, hand: rest[0], declarer: 0, contract: contractOf("h"), bid: 18, played: hist, skat: ["d8", "d7"] });
    const a = AGENTS.expert.choose(structuredClone(v), seeded(8));
    expect(a).toEqual({ name: "play", payload: { card: "hA" } });
    expect(AGENTS.expert.choose(structuredClone(v), seeded(8))).toEqual(a);
    // a node budget used up after the first deal: still a decision, from that one deal
    const { solved } = cardScores(v, seeded(8).random, { ...EXPERT, playBudget: 1 });
    expect(solved).toBe(1);
    await quickExpert(() => {
      const { rt, clock, state }: any = start(game, 3, {}, 11);
      for (let guard = 0; state().phase !== "playing" && guard < 100; guard++) {
        const s: State = state();
        if (s.turn === null) clock.advance();
        else rt.submit(s.turn, AGENTS.basic.choose(rt.view(s.turn), rng) as any, "ai");
      }
      const view: SeatView = rt.view(state().turn);
      expect(AGENTS.expert.choose(structuredClone(view), seeded(2))).toEqual(AGENTS.expert.choose(structuredClone(view), seeded(2)));
      const hand = ["cJ", "sJ", "hA", "hT", "hK", "h9", "cA", "sA", "d7", "s8"];
      expect(valueHand(hand, 1, EXPERT)).toEqual(valueHand([...hand].reverse(), 1, EXPERT));
    });
  });

  it("runs the benchmark (a few hands, expert against strong)", async () => {
    await quickExpert(async () => {
      const saved = { ...TUNING };
      Object.assign(TUNING, { playSamples: TUNING.playSamples.map((n) => Math.ceil(n / 4)), bidSamples: 4, declareSamples: 4 });
      try {
        const r = await bench({ agents: ["expert", "strong", "strong"], lists: [0, 1, 2], per: 12, seed: 3, hands: 1 });
        expect(r.hands).toBe(3);
        expect(Object.keys(r.agents).sort()).toEqual(["expert", "strong"]);
        expect(report(r, "smoke")).toContain("expert");
      } finally {
        Object.assign(TUNING, saved);
      }
    });
  });
});

it("a basic defender sees that an open hand beats its card (E-333)", () => {
  const hand = ["sT", "s8", "d7", "d8", "d9", "dQ", "c7", "c8", "c9"];
  const view = (open: string[]) => ({
    seat: 1, phase: "playing", myTurn: true, turn: 1, active: [0, 1, 2], order: [0, 1, 2], declarer: 0, hand, legal: hand, trick: [], skat: null, tookSkat: false, open,
    contract: { game: "h", hand: true, ouvert: true, schneider: true, schwarz: true }, played: [{ seat: 0, card: "cA" }, { seat: 1, card: "cT" }, { seat: 2, card: "cK" }],
  }) as any;
  const lead = (open: string[]) => (AGENTS.basic.choose(view(open), { random: () => 0.5 })!.payload as { card: string }).card;
  expect(lead(["cJ", "sJ", "hJ", "dJ", "hA", "hT", "hK", "hQ", "sA"])).not.toBe("sT");
});
