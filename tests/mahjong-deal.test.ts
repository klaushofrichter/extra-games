// The deal shown on the board and the phones (E-194): the schedule in assets/deal-hk.js follows the engine's deal
// (who takes how many tiles, in which order, the flowers and their replacements from the dead end), fits the deal
// timer the rules start; while it runs the AI players wait, and nothing else of the rules changes for it.
import { beforeAll, describe, expect, it } from "vitest";
// @ts-ignore: a plain browser module of the game, with no types
import { DEAL_GRACE_MS, DEAL_MS as SHOWN_MS, DEAL_REDUCED_MS, dealElapsed, dealSchedule, dealSig, freshDeal, fromDealer, revealedAt, shortened, shownAt } from "../games/mahjong/assets/deal-hk.js";
import { DEAL_MS, deal, onDealTimer, onDiscard, onHandTimer, publicHk, seatHk, setupHk, type HkSettings, type HkState } from "../games/mahjong/engine/hk.ts";
import { loadGame, start, type Game } from "./harness.ts";

const SETTINGS: HkSettings = { minFaan: 1, limit: 10, payment: "shared", claimMs: 5000, turnMs: 0, length: "east", autoDraw: false, showWaits: true, seed: 1 };
const SEATS = [
  { seat: 0, name: "Ann", kind: "human", edge: "south" },
  { seat: 1, name: "Ben", kind: "human", edge: "west" },
  { seat: 2, name: "Cleo", kind: "human", edge: "north" },
  { seat: 3, name: "Dev", kind: "human", edge: "east" },
];

function fake() {
  const timers: Record<string, number> = {};
  return { timers, ctx: { now: () => 0, setTimer: (id: string, ms: number) => void (timers[id] = ms), clearTimer: (id: string) => void delete timers[id] } as never };
}

/** A dealt hand with its events, the deal number `seed`. */
function dealt(seed: number, turnMs = 0) {
  const f = fake();
  const s = setupHk(SEATS, { ...SETTINGS, seed, turnMs });
  const events: { name: string; data?: any }[] = [];
  deal(s, events, f.ctx);
  return { s, events, timers: f.timers };
}

const scheduleOf = (s: HkState) => {
  const v = publicHk(s);
  return dealSchedule({ order: v.order, dealer: v.dealer, bonus: Object.fromEntries(v.order.map((x) => [x, v.players[x]!.bonus.length])) });
};

describe("the deal's schedule (E-194)", () => {
  it("lasts as long as the rules' deal timer at most, and the two agree", () => {
    expect(SHOWN_MS).toBe(DEAL_MS);
    for (let seed = 1; seed <= 300; seed++) {
      const { s } = dealt(seed);
      if (s.phase !== "turn") continue;
      const sc = scheduleOf(s);
      expect(sc.end).toBeLessThanOrEqual(DEAL_MS);
      expect(sc.end).toBeGreaterThanOrEqual(6000);
    }
  });

  it("follows the engine: from the dealer in turn order, three rounds of four, one each, the dealer's extra last", () => {
    const { s } = dealt(7);
    const sc = scheduleOf(s);
    const seats = fromDealer(s.order, s.dealer);
    expect(seats[0]).toBe(s.dealer);
    // The engine's turn order is the order of the rounds.
    expect(seats).toEqual([0, 1, 2, 3].map((k) => s.order[(s.order.indexOf(s.dealer) + k) % 4]));
    const blocks = sc.steps.filter((x: any) => x.kind === "block");
    expect(blocks.map((x: any) => x.seat)).toEqual([...seats, ...seats, ...seats]);
    expect(blocks.every((x: any) => x.n === 4)).toBe(true);
    const singles = sc.steps.filter((x: any) => x.kind === "single");
    expect(singles.map((x: any) => x.seat)).toEqual([...seats, s.dealer]);
    expect(singles.at(-1).extra).toBe(true);
    // In time order, and the live end counts on one tile after the other up to 53.
    const live = sc.steps.filter((x: any) => x.kind === "block" || x.kind === "single");
    for (let k = 1; k < live.length; k++) expect(live[k].at).toBeGreaterThan(live[k - 1].at);
    expect(live.at(-1).live).toBe(4 * 13 + 1);
  });

  it("gives every seat what the engine dealt it, the flowers in the engine's order, replaced from the dead end", () => {
    let flowers = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { s, events } = dealt(seed);
      if (s.phase !== "turn") continue;
      const sc = scheduleOf(s);
      // The engine's first 53 tiles: tile i of the first 52 to the i-th seat from the dealer, the 53rd to the dealer.
      const seats = fromDealer(s.order, s.dealer);
      const engine: Record<number, number> = {};
      for (let i = 0; i < 53; i++) {
        const seat = i < 52 ? seats[i % 4]! : s.dealer;
        engine[seat] = (engine[seat] ?? 0) + 1;
      }
      for (const seat of s.order) {
        const p = s.players[seat]!;
        const got = sc.steps.filter((x: any) => x.seat === seat && (x.kind === "block" || x.kind === "single")).reduce((n: number, x: any) => n + x.n, 0);
        expect(got).toBe(engine[seat]);
        expect(got).toBe(seat === s.dealer ? 14 : 13);
        // Blocks and replacements together: the hand and the flowers the seat ends with.
        const replaced = sc.steps.filter((x: any) => x.seat === seat && x.kind === "replace").length;
        expect(got + replaced).toBe(p.hand.length + p.bonus.length);
      }
      // The flowers go out in the engine's order (its events), each with its replacement from the dead end.
      const shown = sc.steps.filter((x: any) => x.kind === "flower").map((x: any) => [x.seat, s.players[x.seat]!.bonus[x.i]]);
      const fromEngine = events.filter((e) => e.name === "flower").map((e) => [e.data.seat, e.data.tile]);
      expect(shown).toEqual(fromEngine);
      flowers += shown.length;
      expect(sc.steps.filter((x: any) => x.kind === "replace").length).toBe(s.dead);
      // At the end the board shows what the view says.
      const end = shownAt(sc, sc.end);
      const v = publicHk(s);
      expect(end.live).toBe(144 - v.wall - v.dead);
      expect(end.dead).toBe(v.dead);
      for (const seat of s.order) {
        expect(end.count[seat]).toBe(v.players[seat]!.count);
        expect(end.bonus[seat]).toBe(v.players[seat]!.bonus.length);
        expect(revealedAt(sc, seat, sc.end)).toEqual({ tiles: v.players[seat]!.count, bonus: v.players[seat]!.bonus.length });
      }
    }
    expect(flowers).toBeGreaterThan(100);
  });

  it("empties the wall and fills the seats step by step: the dice, the break, then the blocks", () => {
    const { s } = dealt(11);
    const sc = scheduleOf(s);
    let last = shownAt(sc, 0);
    expect(last.rolling).toBe(true);
    expect(last.live).toBe(0);
    expect(Object.values(last.count).every((n) => n === 0)).toBe(true);
    expect(shownAt(sc, 1000).breakLit).toBe(true);
    for (let t = 0; t <= sc.end; t += 50) {
      const now = shownAt(sc, t);
      expect(now.live).toBeGreaterThanOrEqual(last.live);
      expect(now.dead).toBeGreaterThanOrEqual(last.dead);
      last = now;
    }
    // The phone: its tiles four at a time, never more than the seat has on the board.
    const seat = s.order.find((x) => x !== s.dealer)!;
    const seen = new Set<number>();
    for (let t = 0; t <= sc.end; t += 20) {
      const r = revealedAt(sc, seat, t);
      seen.add(r.tiles);
      // (never ahead of the board: its hidden tiles there, with the flowers on their way out)
      const out = sc.steps.filter((x: any) => x.kind === "flower" && x.seat === seat && x.at <= t).length;
      expect(r.tiles).toBeLessThanOrEqual(shownAt(sc, t).count[seat] + out);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 4, 8, 12, 13]);
  });

  it("with reduced motion: the same steps in a second", () => {
    const { s } = dealt(5);
    const sc = scheduleOf(s), short = shortened(sc);
    expect(short.end).toBeCloseTo(DEAL_REDUCED_MS, 6);
    expect(short.steps.map((x: any) => x.kind)).toEqual(sc.steps.map((x: any) => x.kind));
    expect(shownAt(short, short.end)).toEqual(shownAt(sc, sc.end));
  });

  it("is played only for a fresh deal seen within a moment of its start", () => {
    const { s } = dealt(3);
    const v = publicHk(s);
    expect(freshDeal(v)).toBe(true);
    expect(dealElapsed(v, DEAL_MS)).toBe(0);
    expect(dealElapsed(v, DEAL_MS - 400)).toBe(400);
    expect(dealElapsed(v, DEAL_MS - DEAL_GRACE_MS - 1)).toBeNull(); // a board loaded mid-deal: shown dealt
    expect(dealElapsed(v, null)).toBeNull();
    expect(dealElapsed(v, 0)).toBeNull();
    const moved = { ...v, wall: v.wall - 1, players: { ...v.players, [s.dealer]: { ...v.players[s.dealer]!, discards: [1] } } };
    expect(freshDeal(moved)).toBe(false);
    expect(dealSig(moved)).not.toBe(dealSig(v));
    // A tile moved within a hand changes nothing the deal looks at.
    expect(dealSig({ ...v, v: v.v + 1 })).toBe(dealSig(v));
  });
});

describe("the rules for the deal (E-194)", () => {
  let game: Game;
  beforeAll(async () => {
    game = await loadGame("mahjong");
  });

  it("start the deal timer with every deal, and the dealer's turn time after it", () => {
    const { timers } = dealt(9);
    expect(timers.deal).toBe(DEAL_MS);
    expect(timers.turn).toBeUndefined();
    expect(dealt(9, 15000).timers.turn).toBe(15000 + DEAL_MS);
    // The next hand's deal too.
    const { s } = dealt(9);
    s.phase = "handOver";
    const f = fake();
    const r = onHandTimer(s, f.ctx);
    expect(("state" in r ? (r.state as HkState) : null)?.phase).toBe("turn");
    expect(f.timers.deal).toBe(DEAL_MS);
  });

  it("let the AI players wait for the deal, and change nothing else when its timer runs out", () => {
    const { rt, clock } = start(game, 4, { seed: 21 }, 1, { seats: [0, 1, 2, 3].map((seat) => ({ seat, name: `AI ${seat}`, kind: "ai", edge: ["south", "west", "north", "east"][seat]! })) as never });
    const s0 = rt.state as HkState;
    expect(s0.dealing).toBe(true);
    expect(publicHk(s0).dealing).toBe(true);
    expect(rt.timerDeadlines().deal).toBeGreaterThan(0);
    // Every AI player, the dealer too, waits.
    for (const seat of s0.order) expect(rt.aiIntent(seat, () => 0.5)).toBeNull();
    const before = { ...structuredClone(s0), dealing: false };
    clock.advance();
    expect(rt.timerDeadlines().deal).toBeUndefined();
    expect(rt.state).toEqual(before);
    expect(rt.aiIntent(s0.dealer, () => 0.5)).not.toBeNull();
  });

  it("let the AI players answer at once once the dealer has discarded during the deal", () => {
    const { s } = dealt(4);
    const f = fake();
    const r = onDiscard(s, s.dealer, { tile: s.players[s.dealer]!.hand[0], v: s.v }, f.ctx);
    const n = ("state" in r ? r.state : null) as HkState;
    expect(n.dealing).toBe(false);
    expect(seatHk(n, s.order[1]!).dealing).toBe(false);
    // The deal timer afterwards changes nothing.
    const again = onDealTimer(n);
    expect("state" in again ? again.state : null).toBe(n);
  });
});
