// Mahjong's Hard AI player (E-181): it takes a win, claims a set worth having, reads an opponent who looks ready and
// plays safe, decides the same way from the same view without changing it, and plays whole games that replay exactly.
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { decide } from "../games/mahjong/ai/agent.ts";
import { table as read } from "../games/mahjong/ai/hard.ts";
import { onDiscard, seatHk, setupHk, type HkSettings, type HkState } from "../games/mahjong/engine/hk.ts";
import { isBonus, kindOf, parseKinds } from "../games/mahjong/engine/tiles.ts";
import { GameRuntime, loadGame, replaysExactly, seats, settingsWithDefaults, VirtualClock, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

const SETTINGS: HkSettings = { minFaan: 1, limit: 10, payment: "shared", claimMs: 5000, turnMs: 0, length: "east", autoDraw: false, showWaits: true, seed: 1 };
const SEATS = [
  { seat: 0, name: "Ann", kind: "ai", edge: "south" },
  { seat: 1, name: "Ben", kind: "ai", edge: "west" },
  { seat: 2, name: "Cleo", kind: "ai", edge: "north" },
  { seat: 3, name: "Dev", kind: "ai", edge: "east" },
];
// Turn order south → east → north → west: seats 0 → 3 → 2 → 1.

const ctx = { now: () => 0, setTimer: () => {}, clearTimer: () => {} };
const K = (t: string) => parseKinds(t)[0]!;

/** A table set by hand: hands, sets laid down and discard rows written as kinds ("123c 55z"). */
function table(t: { hands: Record<number, string>; melds?: Record<number, { type: "chow" | "pung"; kinds: string }[]>; discards?: Record<number, string>; turn?: number }): HkState {
  const s = setupHk(SEATS, SETTINGS);
  const used = new Set<number>();
  const take = (k: number) => {
    const id = [4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3].find((x) => !used.has(x));
    if (id === undefined) throw new Error(`no ${k} left`);
    used.add(id);
    return id;
  };
  s.dealer = 0;
  s.turn = t.turn ?? 0;
  s.hand = 1;
  s.phase = "turn";
  s.discards = 5;
  s.claimed = true;
  for (const [seat, text] of Object.entries(t.hands)) s.players[seat]!.hand = parseKinds(text).map(take);
  for (const [seat, ms] of Object.entries(t.melds ?? {}))
    s.players[seat]!.melds = ms.map((m) => {
      const kinds = parseKinds(m.kinds);
      return { type: m.type, kind: kinds[0]!, concealed: false, tiles: kinds.map(take), from: 1, claimed: null };
    });
  for (const [seat, text] of Object.entries(t.discards ?? {})) s.players[seat]!.discards = parseKinds(text).map(take);
  s.wall = Array.from({ length: 144 }, (_, id) => id).filter((id) => !used.has(id) && !isBonus(id)).slice(0, 40);
  return s;
}

const hard = (s: HkState, seat: number) => decide({ ...seatHk(s, seat), mode: "hk" } as never, seat, () => 0.5, { level: "hard" });

describe("the Hard AI player (E-181)", () => {
  it("takes a win offered on a discard", () => {
    // Ann discards 5b; Ben waits on it.
    const s = table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 1: "123c 456c 789c 111d 5b", 2: "19c 19d 19b 1234567z", 3: "2468c 2468d 2468b 5d" } });
    const r = onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, ctx as never);
    if ("reject" in r) throw new Error(r.reject);
    expect(hard(r.state, 1)).toEqual({ name: "claim", payload: { type: "win", v: r.state.v } });
  });

  it("claims a pung of a dragon that brings the hand close, and passes a pung that would break its ready hand", () => {
    // Ann discards the Red dragon: Cleo holds a pair of it, the rest one tile from ready.
    let s = table({ hands: { 0: "1234z 1234z 66z 77z 9d 5z", 2: "55z 789d 123c 456c 19b", 1: "2468c 2468d 2468b 5d", 3: "13579c 13579d 135b" } });
    let r = onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, ctx as never);
    if ("reject" in r) throw new Error(r.reject);
    expect(hard(r.state, 2)).toMatchObject({ name: "claim", payload: { type: "pung" } });
    // Ann discards 2d: Cleo is ready (on 5b) with 2d as her pair; a pung would take the pair away.
    s = table({ hands: { 0: "1234z 1234z 66z 77z 9d 2d", 2: "123c 456c 789c 22d 46b", 1: "2468c 2468d 2468b 5d", 3: "13579c 1357d 1357b" } });
    r = onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, ctx as never);
    if ("reject" in r) throw new Error(r.reject);
    expect(r.state.window!.options[2]!.map((o) => o.type)).toContain("pung");
    expect(hard(r.state, 2)).toEqual({ name: "pass", payload: { v: r.state.v } });
  });

  it("reads an opponent collecting one suit with three sets laid down: its suit is dangerous, its own discards are not", () => {
    const s = table({
      hands: { 0: "2c 5c 8c 3d 6d 9d 4b 1z 2z 3z 4z 6z 7z 5d", 1: "56b 9b 3b" },
      melds: { 1: [{ type: "pung", kinds: "111b" }, { type: "chow", kinds: "234b" }, { type: "pung", kinds: "777b" }] },
      discards: { 1: "1c 9c 2d 8d 5z 5z 1d 9d 3c 7c 6c 4c", 3: "2c 8c 1d", 2: "7d 4d 5c" },
    });
    const t = read({ ...seatHk(s, 0), mode: "hk" } as never);
    expect(t.dealIn[K("4b")]!).toBeGreaterThan(0.1);
    expect(t.dealIn[K("4b")]!).toBeGreaterThan(10 * t.dealIn[K("5d")]!);
    // Far from ready, Ann lets the bamboo be.
    const m = hard(s, 0) as { name: string; payload: { tile: number } };
    expect(m.name).toBe("discard");
    expect(kindOf(m.payload.tile)).not.toBe(K("4b"));
  });

  it("decides the same from the same view, and leaves the view as it was", () => {
    const clock = new VirtualClock();
    const rt = new GameRuntime(game.manifest, game.def, 7, settingsWithDefaults(game.manifest, { seed: 7 }), seats(4, "ai"), clock, { simulation: true, aiOptions: { 0: { level: "hard" }, 1: { level: "hard" }, 2: { level: "hard" }, 3: { level: "hard" } } });
    const rng = createRng(7);
    let checked = 0;
    for (let k = 0; k < 400 && !rt.over; k++) {
      let acted = false;
      for (const seat of rt.seats) {
        const view = game.def.view(rt.state as never, seat.seat) as Record<string, unknown>;
        const copy = structuredClone(view);
        const a = decide(view as never, seat.seat, () => 0.5, { level: "hard" });
        const b = decide(view as never, seat.seat, () => 0.5, { level: "hard" });
        expect(b).toEqual(a);
        expect(view).toEqual(copy);
        if (a) checked++;
        const m = rt.aiIntent(seat.seat, rng);
        if (m && rt.submit(seat.seat, m, "ai").ok) acted = true;
      }
      if (!acted && !clock.advance()) break;
    }
    expect(checked).toBeGreaterThan(50);
  });

  for (const [length, payment, levels] of [
    ["east", "shared", ["hard", "normal", "hard", "normal"]],
    ["east", "discarder", ["hard", "easy", "normal", "hard"]],
    ["hand", "shared", ["hard", "hard", "hard", "hard"]],
  ] as const)
    it(`plays ${length} (${payment}) against ${[...new Set(levels)].join(" and ")} to the end, and the game replays exactly`, () => {
      const clock = new VirtualClock();
      const aiOptions = Object.fromEntries(levels.map((level, seat) => [seat, { level }]));
      const rt = new GameRuntime(game.manifest, game.def, 41, settingsWithDefaults(game.manifest, { seed: 41, length, payment }), seats(4, "ai"), clock, { simulation: true, aiOptions });
      const rngs = [0, 1, 2, 3].map((s) => createRng(41 * 31 + s));
      for (let k = 0; k < 50000 && !rt.over; k++) {
        let acted = false;
        for (const s of rt.seats) {
          if (rt.over) break;
          const m = rt.aiIntent(s.seat, rngs[s.seat]!);
          if (!m) continue;
          const r = rt.submit(s.seat, m, "ai");
          if (!r.ok) throw new Error(`refused AI move ${JSON.stringify(m)}: ${r.reason}`);
          acted = true;
        }
        if (!acted && !rt.over && !clock.advance()) throw new Error("stalled");
      }
      expect(rt.over).toBe(true);
      const st = rt.state as HkState;
      expect(Object.values(st.players).reduce((a, p) => a + p.score, 0)).toBe(0);
      expect(replaysExactly(game, rt)).toBe(true);
    });

  it("is offered as a level", () => {
    const level = game.manifest.ai!.options!.find((o) => o.key === "level") as { values: string[]; labels: Record<string, string> };
    expect(level.values).toEqual(["easy", "normal", "hard"]);
    expect(level.labels.hard).toBe("Hard");
  });
});
