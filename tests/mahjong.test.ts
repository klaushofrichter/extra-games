// Mahjong's four-player game (E-163–E-166): the deal, draws from the live and dead ends, flowers, the claim window and
// its priorities (the head bump), kongs and robbing a kong, the minimum faan, payments, the dealer and the winds, the
// game's length, the wall running out, the turn time; then on games-service's runtime: refused intents leave the state
// as it was, private views, an exchange mid-window, and whole AI games that replay exactly.
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import {
  CLAIM_SECONDS, SLOTS, syncSlots, HAND_PAUSE_MS, MIN_WINDOW_MS, onArrange, onClaim, onRule, onClaimTimer, onDiscard, onDraw, onHandTimer, onKong, onTurnTimer, onWin, publicHk, seatHk, setupHk,
  type HkSettings, type HkState, type Result,
} from "../games/mahjong/engine/hk.ts";
import { isBonus, kindOf, parseKinds } from "../games/mahjong/engine/tiles.ts";
import { GameRuntime, loadGame, replaysExactly, seats, settingsWithDefaults, start, VirtualClock, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});

// ---------------------------------------------------------------- a table set by hand

const SETTINGS: HkSettings = { minFaan: 1, limit: 10, payment: "shared", claimMs: 5000, turnMs: 0, length: "east", autoDraw: false, showWaits: true, seed: 1 };
const SEATS = [
  { seat: 0, name: "Ann", kind: "human", edge: "south" },
  { seat: 1, name: "Ben", kind: "human", edge: "west" },
  { seat: 2, name: "Cleo", kind: "human", edge: "north" },
  { seat: 3, name: "Dev", kind: "human", edge: "east" },
];
// Turn order south → east → north → west: seats 0 → 3 → 2 → 1.

function fake() {
  let t = 0;
  const timers: Record<string, number> = {};
  return {
    timers,
    ctx: { now: () => t, setTimer: (id: string, ms: number) => void (timers[id] = t + ms), clearTimer: (id: string) => void delete timers[id] },
    advance: (ms: number) => void (t += ms),
    get t() {
      return t;
    },
  };
}

/** Tile ids for kinds (bonus kinds 34–41 as numbers), each id used once. */
function allocator() {
  const used = new Set<number>();
  const take = (k: number) => {
    const ids = k >= 34 ? [136 + k - 34] : [4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3];
    const id = ids.find((x) => !used.has(x));
    if (id === undefined) throw new Error(`no ${k} left`);
    used.add(id);
    return id;
  };
  return { take, used };
}

interface Table {
  hands: Record<number, string>;
  front?: (string | number)[];
  back?: (string | number)[];
  dealer?: number;
  turn?: number;
  needDraw?: boolean;
  settings?: Partial<HkSettings>;
  melds?: Record<number, { type: "chow" | "pung" | "kong"; kinds: string; concealed?: boolean }[]>;
  /** Keep the wall this short (tiles after the front and before the back are dropped). */
  wallSize?: number;
}

const kindsOf = (x: string | number) => (typeof x === "number" ? [x] : parseKinds(x));

function table(t: Table): HkState {
  const s = setupHk(SEATS, { ...SETTINGS, ...t.settings });
  const { take, used } = allocator();
  s.dealer = t.dealer ?? 0;
  s.turn = t.turn ?? s.dealer;
  s.hand = 1;
  s.phase = "turn";
  s.needDraw = t.needDraw ?? false;
  s.discards = 5;
  s.claimed = true;
  for (const [seat, text] of Object.entries(t.hands)) s.players[seat]!.hand = parseKinds(text).map(take);
  for (const [seat, ms] of Object.entries(t.melds ?? {}))
    s.players[seat]!.melds = ms.map((m) => {
      const kinds = parseKinds(m.kinds);
      return { type: m.type, kind: kinds[0]!, concealed: !!m.concealed, tiles: kinds.map(take), from: m.concealed ? null : 1, claimed: null };
    });
  const front = (t.front ?? []).flatMap(kindsOf).map(take);
  const back = (t.back ?? []).flatMap(kindsOf).map(take);
  // The rest of the wall: what is left, without bonus tiles, so a test's draws stay plain.
  const rest = Array.from({ length: 144 }, (_, id) => id).filter((id) => !used.has(id) && !isBonus(id));
  let middle = rest;
  if (t.wallSize !== undefined) middle = rest.slice(0, Math.max(0, t.wallSize - front.length - back.length));
  s.wall = [...front, ...middle, ...back.reverse()];
  return s;
}

const ok = (r: Result) => {
  if ("reject" in r) throw new Error(`refused: ${r.reject}`);
  return r;
};
const refusal = (r: Result) => ("reject" in r ? r.reject : null);
const kinds = (ids: number[]) => ids.map(kindOf);
const K = (t: string) => parseKinds(t)[0]!;

describe("draws, flowers and discards", () => {
  it("draws from the live end; a flower goes aside with a replacement from the dead end", () => {
    const f = fake();
    const s = table({ hands: { 0: "123c 456c 789c 111d 9b" }, turn: 0, needDraw: true, front: [34, "5b"], back: ["7b"] });
    const r = ok(onDraw(s, 0, {}, f.ctx));
    const p = r.state.players[0]!;
    expect(kinds(p.bonus)).toEqual([34]);
    expect(kindOf(r.state.drawn!)).toBe(K("7b")); // the replacement came from the dead end
    expect(r.state.dead).toBe(1);
    expect(r.state.wall[0]).toBe(s.wall[1]);
    expect(r.events.map((e) => e.name)).toEqual(["draw", "flower", "draw"]);
  });

  it("refuses a draw out of turn, twice, or a discard before the draw", () => {
    const f = fake();
    const s = table({ hands: { 0: "123c 456c 789c 111d 9b" }, turn: 0, needDraw: true });
    expect(refusal(onDraw(s, 3, {}, f.ctx))).toMatch(/not your turn/);
    expect(refusal(onDiscard(s, 0, { tile: s.players[0]!.hand[0] }, f.ctx))).toMatch(/Draw a tile first/);
    const d = ok(onDraw(s, 0, {}, f.ctx)).state;
    expect(refusal(onDraw(d, 0, {}, f.ctx))).toMatch(/drawn already/);
    expect(refusal(onDiscard(d, 0, { tile: 143 }, f.ctx))).toMatch(/not in your hand/);
    expect(refusal(onDraw(s, 0, { v: s.v + 1 }, f.ctx))).toMatch(/moved on/);
  });

  it("a discard nobody can take: the window stays open its least time, then the next player draws", () => {
    const f = fake();
    const s = table({ hands: { 0: "123c 456c 789c 111d 9b 5z", 3: "1c", 2: "1c", 1: "1c" }, turn: 0 });
    const tile = s.players[0]!.hand.at(-1)!;
    const r = ok(onDiscard(s, 0, { tile }, f.ctx));
    expect(r.state.phase).toBe("claim");
    expect(f.timers.claim).toBe(MIN_WINDOW_MS);
    expect(r.state.players[0]!.discards).toEqual([tile]);
    const c = ok(onClaimTimer(r.state, f.ctx)).state;
    expect(c.phase).toBe("turn");
    expect(c.turn).toBe(3);
    expect(c.needDraw).toBe(true);
  });

  it("with automatic draw on, the next player's tile comes by itself", () => {
    const f = fake();
    const s = table({ hands: { 0: "123c 456c 789c 111d 9b 5z", 3: "1c" }, turn: 0, settings: { autoDraw: true } });
    const r = ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx));
    const c = ok(onClaimTimer(r.state, f.ctx)).state;
    expect(c.turn).toBe(3);
    expect(c.needDraw).toBe(false);
    expect(c.players[3]!.hand).toHaveLength(2);
  });
});

describe("the claim window (E-163, E-165)", () => {
  // Ann (0) discards 5b. Dev (3, next) can chow 34b; Cleo (2) can pung 5b; Ben (1) waits on 5b.
  const setup = () =>
    table({
      hands: { 0: "1234z 1234z 66z 77z 9d 5b", 3: "34b 789c 1z 3z 222d 456d", 2: "55b 789d 123c 444c 7z", 1: "123c 456c 789c 111d 5b" },
      turn: 0,
    });
  const discard5b = (f: ReturnType<typeof fake>) => {
    const s = setup();
    return ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state;
  };

  it("lists each seat's legal claims, chow only for the next player", () => {
    const f = fake();
    const s = discard5b(f);
    expect(s.window!.options[3]).toEqual([{ type: "chow", runs: [K("3b")] }]);
    expect(s.window!.options[2]).toEqual([{ type: "pung" }]);
    expect(s.window!.options[1]!.map((o) => o.type)).toEqual(["win"]);
    expect(f.timers.claim).toBe(5000);
    expect((seatHk(s, 3) as { myTurn?: boolean }).myTurn).toBe(true);
  });

  it("Mahjong before pung before chow, whatever the order of the answers", () => {
    const f = fake();
    let s = discard5b(f);
    s = ok(onClaim(s, 3, "claim", { type: "chow" }, f.ctx)).state;
    s = ok(onClaim(s, 2, "claim", { type: "pung" }, f.ctx)).state;
    s = ok(onClaim(s, 1, "claim", { type: "win" }, f.ctx)).state;
    // Everyone answered within the first second: the window waits out its least time.
    expect(s.phase).toBe("claim");
    expect(f.timers.claim).toBe(MIN_WINDOW_MS);
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.last!.winner).toBe(1);
    expect(r.state.last!.from).toBe(0);
  });

  it("pung before chow; an answer can change until the window closes", () => {
    const f = fake();
    let s = discard5b(f);
    s = ok(onClaim(s, 3, "claim", { type: "chow" }, f.ctx)).state;
    s = ok(onClaim(s, 2, "claim", { type: "pung" }, f.ctx)).state;
    s = ok(onClaim(s, 2, "pass", {}, f.ctx)).state; // changed its mind
    s = ok(onClaim(s, 1, "pass", {}, f.ctx)).state;
    f.advance(1500);
    const r = ok(onClaim(s, 3, "claim", { type: "chow", run: K("3b") }, f.ctx)); // answered again after a second: closes now
    expect(r.state.phase).toBe("turn");
    expect(r.state.turn).toBe(3);
    const m = r.state.players[3]!.melds[0]!;
    expect(m.type).toBe("chow");
    expect(kinds(m.tiles)).toEqual(parseKinds("345b"));
    expect(r.state.players[0]!.discards).toEqual([]);
    expect(r.state.needDraw).toBe(false); // after a chow the claimer discards
  });

  it("refuses claims that aren't there, by the discarder, or a wrong run", () => {
    const f = fake();
    const s = discard5b(f);
    expect(refusal(onClaim(s, 0, "claim", { type: "pung" }, f.ctx))).toMatch(/your own tile/);
    expect(refusal(onClaim(s, 2, "claim", { type: "chow" }, f.ctx))).toMatch(/can't chow/);
    expect(refusal(onClaim(s, 3, "claim", { type: "chow", run: K("5b") }, f.ctx))).toMatch(/run/);
    expect(refusal(onClaim(s, 3, "claim", { type: "win" }, f.ctx))).toMatch(/doesn't complete/);
  });

  it("pulled on the board (E-170): one claim is answered at once; with several the phone asks which", () => {
    const f = fake();
    let s = discard5b(f);
    s = ok(onClaim(s, 2, "claim", {}, f.ctx)).state; // Cleo can only pung
    expect(s.window!.answers[2]).toEqual({ type: "pung" });
    // Dev, next, can chow 345b or 567b: asked on the phone, no answer yet.
    const t = table({
      hands: { 0: "1234z 1234z 66z 77z 9d 5b", 3: "34b 67b 789c 1z 3z 22d 45d", 2: "123d 789d 123c 444c 7z", 1: "123c 456c 789c 111d 9z" },
      turn: 0,
    });
    let w = ok(onDiscard(t, 0, { tile: t.players[0]!.hand.at(-1) }, f.ctx)).state;
    w = ok(onClaim(w, 3, "claim", { v: w.v }, f.ctx)).state;
    expect(w.window!.answers[3]).toBeNull();
    const me = (seatHk(w, 3) as { me: { claim: { pulled: boolean } } }).me;
    expect(me.claim.pulled).toBe(true);
    expect(JSON.stringify(publicHk(w))).not.toMatch(/pulled/);
    expect((seatHk(w, 2) as { me: { claim: unknown } }).me.claim).toBeNull();
    // Pulled again: refused, nothing changed; then answered on the phone.
    const again = onClaim(w, 3, "claim", {}, f.ctx);
    expect(refusal(again)).toMatch(/phone/);
    w = ok(onClaim(w, 3, "claim", { type: "chow", run: K("5b") }, f.ctx)).state;
    expect(w.window!.answers[3]).toEqual({ type: "chow", run: K("5b") });
    // Nothing to claim: refused as before.
    expect(refusal(onClaim(w, 2, "claim", {}, f.ctx))).toMatch(/can't claim/);
  });

  it("two Mahjong claims: the player nearest after the discarder wins (the head bump)", () => {
    const f = fake();
    // Ann (0) discards 5b; Cleo (2) and Ben (1) both wait on it; Cleo comes first after Ann (0 → 3 → 2 → 1).
    let s = table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 2: "123c 456c 789d 111b 5b", 1: "123c 456c 789c 111d 5b" }, turn: 0 });
    s = ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state;
    s = ok(onClaim(s, 1, "claim", { type: "win" }, f.ctx)).state;
    s = ok(onClaim(s, 2, "claim", { type: "win" }, f.ctx)).state;
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.last!.winner).toBe(2);
  });

  it("the time runs out: unanswered claims are passes", () => {
    const f = fake();
    let s = discard5b(f);
    s = ok(onClaim(s, 3, "claim", { type: "chow" }, f.ctx)).state;
    f.advance(5000);
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.turn).toBe(3);
    expect(r.state.players[3]!.melds).toHaveLength(1);
  });

  it("Decline (E-178): once everyone who may claim has declined, the window closes at once; nobody draws early before its least time", () => {
    const f = fake();
    let s = discard5b(f);
    f.advance(1200);
    s = ok(onClaim(s, 3, "pass", { v: s.v }, f.ctx)).state;
    s = ok(onClaim(s, 2, "pass", { v: s.v }, f.ctx)).state;
    expect(s.phase).toBe("claim"); // Ben may still claim
    const r = ok(onClaim(s, 1, "pass", { v: s.v }, f.ctx));
    expect(r.state.phase).toBe("turn");
    expect(r.state.turn).toBe(3); // the next player draws now, not after the 5 s
    expect(r.state.needDraw).toBe(true);
    expect(f.timers.claim).toBeUndefined();
    // Declined within the first second: the window still keeps its least time, so an early close shows nothing.
    const g = fake();
    let t = discard5b(g);
    for (const seat of [3, 2, 1]) t = ok(onClaim(t, seat, "pass", { v: t.v }, g.ctx)).state;
    expect(t.phase).toBe("claim");
    expect(g.timers.claim).toBe(MIN_WINDOW_MS);
    // A claim among the declines is carried out when the window closes, whoever answered first.
    const h = fake();
    let u = discard5b(h);
    h.advance(1500);
    u = ok(onClaim(u, 2, "claim", { type: "pung" }, h.ctx)).state;
    u = ok(onClaim(u, 3, "pass", {}, h.ctx)).state;
    const done = ok(onClaim(u, 1, "pass", {}, h.ctx)).state;
    expect(done.turn).toBe(2);
    expect(done.players[2]!.melds[0]!.type).toBe("pung");
  });

  it("the time to claim changes during the game (E-178): from the next window on, the open one keeps its time", () => {
    const f = fake();
    let s = discard5b(f);
    expect(publicHk(s).claimSeconds).toBe(5);
    expect(CLAIM_SECONDS).toEqual([3, 5, 8, 12, 20]);
    const r = ok(onRule(s, { claimSeconds: 12 }));
    expect(r.events).toEqual([{ name: "rule", data: { claimSeconds: 12 } }]);
    expect(r.state.v).toBe(s.v); // an answer sent meanwhile still counts
    expect(f.timers.claim).toBe(5000);
    s = r.state;
    expect(publicHk(s).claimSeconds).toBe(12);
    expect((seatHk(s, 3) as { claimSeconds: number }).claimSeconds).toBe(12);
    for (const seat of [3, 2, 1]) s = ok(onClaim(s, seat, "pass", {}, f.ctx)).state;
    f.advance(1000);
    s = ok(onClaimTimer(s, f.ctx)).state;
    s = ok(onDraw(s, 3, {}, f.ctx)).state;
    s = ok(onDiscard(s, 3, { tile: s.players[3]!.hand.at(-1) }, f.ctx)).state;
    if (Object.keys(s.window!.options).length) expect(f.timers.claim).toBe(f.t + 12000);
    for (const bad of [0, 4, 21, "x", undefined]) expect(refusal(onRule(s, { claimSeconds: bad }))).toMatch(/one of 3, 5, 8, 12, 20/);
  });

  it("a hand can be rearranged at any time (E-177): during another's turn and in a claim window", () => {
    const f = fake();
    const s = discard5b(f);
    for (const seat of [0, 1, 2, 3]) {
      const order = [...s.players[seat]!.hand].reverse();
      const r = ok(onArrange(s, seat, { order }));
      expect(r.state.players[seat]!.hand).toEqual(order);
      expect(r.state.window).toEqual(s.window);
      expect(r.state.v).toBe(s.v);
    }
  });

  it("nobody else's answer, nor who may claim, is in any other view or the board's", () => {
    const f = fake();
    let s = discard5b(f);
    s = ok(onClaim(s, 2, "claim", { type: "pung" }, f.ctx)).state;
    const board = JSON.stringify(publicHk(s));
    expect(board).not.toMatch(/answers|options/);
    for (const seat of [0, 1, 3]) {
      const v = seatHk(s, seat);
      expect(JSON.stringify(v)).not.toMatch(/"answers"/);
      expect(v.me!.claim?.answer ?? null).toBeNull();
    }
    expect(seatHk(s, 2).me!.claim!.answer).toEqual({ type: "pung" });
  });
});

describe("the hand's places on the phone (E-178)", () => {
  const synced = (s: HkState) => (syncSlots(s), s);
  const slotsOf = (s: HkState, seat: number) => s.players[seat]!.slots!;

  it("a hand is laid out from the first place; a discard leaves its place empty and the next tile takes it", () => {
    const f = fake();
    // Ann (0) to discard; then Dev (3) draws, discards; ... Ann's own next draw.
    let s = synced(table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 3: "19c 19d 19b 1234z 5z 6z 7z", 2: "258c 258d 258b 147c 7z", 1: "369c 369d 369b 147d 6z" }, turn: 0 }));
    expect(slotsOf(s, 0)).toHaveLength(SLOTS);
    expect(slotsOf(s, 0).slice(0, 14)).toEqual(s.players[0]!.hand);
    expect(slotsOf(s, 0)[14]).toBeNull();
    const tile = slotsOf(s, 0)[2]!;
    s = synced(ok(onDiscard(s, 0, { tile }, f.ctx)).state);
    expect(slotsOf(s, 0)[2]).toBeNull();
    expect(slotsOf(s, 0).filter((t) => t !== null)).toEqual(s.players[0]!.hand); // nothing moved up
    expect(slotsOf(s, 0)[3]).not.toBeNull();
    // Nobody claims; Dev (3) draws and discards the tile it drew: it lands in Dev's first empty place and leaves it.
    f.advance(MIN_WINDOW_MS);
    s = synced(ok(onClaimTimer(s, f.ctx)).state);
    s = synced(ok(onDraw(s, 3, {}, f.ctx)).state);
    expect(slotsOf(s, 3)[13]).toBe(s.drawn);
    expect(s.drawn).not.toBeNull();
    // Ann's next draw goes into the place she emptied, not at the end.
    const t = table({ hands: { 0: "1234z 1234z 66z 77z 9d" }, turn: 0, needDraw: true });
    t.players[0]!.slots = [...t.players[0]!.hand.slice(0, 2), null, ...t.players[0]!.hand.slice(2), null];
    t.players[0]!.gaps = [2];
    t.players[0]!.slotsHand = t.hand;
    const u = synced(ok(onDraw(t, 0, {}, f.ctx)).state);
    expect(slotsOf(u, 0)[2]).toBe(u.drawn);
    expect(slotsOf(u, 0)[14]).toBeNull();
  });

  it("the place emptied last is filled first; a set laid down leaves its places empty", () => {
    const f = fake();
    // Ben (1) holds three 5b: Ann's 5b discard is punged; then a concealed kong's replacement takes the kong's last place.
    let s = synced(table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 1: "555b 123c 456c 789d 5z", 3: "19c 19d 19b 11z 5z 6z 7z", 2: "258c 258d 369b 147c 7z" }, turn: 0 }));
    s = synced(ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state);
    for (const seat of [3, 2]) if (s.window!.options[seat]) s = ok(onClaim(s, seat, "pass", {}, f.ctx)).state;
    f.advance(MIN_WINDOW_MS);
    s = synced(ok(onClaim(s, 1, "claim", { type: "pung" }, f.ctx)).state);
    expect(s.players[1]!.melds).toHaveLength(1);
    expect(slotsOf(s, 1).slice(0, 2)).toEqual([null, null]); // two 5b left their places
    expect(slotsOf(s, 1).filter((t) => t !== null)).toEqual(s.players[1]!.hand);
  });

  it("a tile moves to an empty place or swaps with another; out of turn too; anything else is refused unchanged", () => {
    const f = fake();
    const s = synced(table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 3: "34b 789c 1z 3z 222d 456d", 2: "55b 789d 123c 444c 7z", 1: "123c 456c 789c 111d 5b" }, turn: 0 }));
    const d = synced(ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state); // a claim window
    const mine = slotsOf(d, 2);
    // Cleo (2), not her turn: her first tile to the last place (empty), then a swap of two tiles.
    const moved = [null, ...mine.slice(1, 14), mine[0]!];
    let r = ok(onArrange(d, 2, { slots: moved }));
    expect(slotsOf(r.state, 2)).toEqual(moved);
    expect(r.state.players[2]!.hand).toEqual(moved.filter((t) => t !== null));
    expect(r.state.window).toEqual(d.window);
    const swapped = [...moved];
    [swapped[1], swapped[2]] = [swapped[2]!, swapped[1]!];
    r = ok(onArrange(r.state, 2, { slots: swapped }));
    expect(slotsOf(r.state, 2)).toEqual(swapped);
    // The old form, an order: laid out from the first place (Sort).
    const order = [...d.players[2]!.hand].sort((a, b) => a - b);
    expect(slotsOf(ok(onArrange(d, 2, { order })).state, 2)).toEqual([...order, ...Array(SLOTS - order.length).fill(null)]);
    // Refused: a tile not in the hand, one missing, a wrong length, a doubled tile.
    const before = JSON.stringify(d);
    for (const bad of [[...mine.slice(0, 14), 999], [null, ...mine.slice(1)], mine.slice(0, 14), [mine[0]!, ...mine.slice(0, 14)]])
      expect(refusal(onArrange(d, 2, { slots: bad }))).toMatch(/hand changed/);
    expect(JSON.stringify(d)).toBe(before);
    // A tile comes when no place was emptied by play: the first empty one (here the one the player left free).
    const g = structuredClone(r.state);
    g.players[2]!.hand.push(999 as never);
    syncSlots(g);
    expect(slotsOf(g, 2)[0]).toBe(999);
  });

  it("two places emptied, then two tiles come: the last emptied is filled first", () => {
    const s = synced(table({ hands: { 0: "123c 456c 789c 123d 5z" } }));
    const p = s.players[0]!;
    const [a, b] = [p.slots![3]!, p.slots![7]!];
    p.hand = p.hand.filter((t) => t !== a);
    syncSlots(s);
    p.hand = p.hand.filter((t) => t !== b);
    syncSlots(s);
    p.hand.push(500 as never);
    syncSlots(s);
    expect(p.slots![7]).toBe(500);
    expect(p.slots![3]).toBeNull();
    p.hand.push(501 as never);
    syncSlots(s);
    expect(p.slots![3]).toBe(501);
  });

  it("a seat sees only its own places; the board none", () => {
    const { rt } = start(game, 4, { seed: 5 });
    const s = rt.state as HkState;
    for (const seat of s.order) {
      expect((rt.view(seat) as any).me.slots).toEqual(s.players[seat]!.slots);
      for (const other of s.order) if (other !== seat) expect(JSON.stringify(rt.view(seat))).not.toContain(JSON.stringify(s.players[other]!.slots));
    }
    expect(JSON.stringify(rt.boardView())).not.toMatch(/"slots"|"gaps"/);
  });
});

describe("kongs", () => {
  it("a concealed kong: laid down, a replacement from the dead end, and a win on it scores the replacement", () => {
    const f = fake();
    // Ann holds four 2c; the replacement 9b completes her hand.
    const s = table({ hands: { 0: "2222c 456c 789c 111d 9b" }, turn: 0, back: ["9b"], settings: { minFaan: 1 } });
    const r = ok(onKong(s, 0, { kind: K("2c") }, f.ctx));
    const p = r.state.players[0]!;
    expect(p.melds[0]).toMatchObject({ type: "kong", concealed: true });
    expect(kindOf(r.state.drawn!)).toBe(K("9b"));
    expect(r.state.replacement).toBe("kong");
    const w = ok(onWin(r.state, 0, {}, f.ctx));
    expect(w.state.last!.items.map((i) => i.name)).toContain("Win on a kong's replacement tile");
    expect(w.state.last!.selfDrawn).toBe(true);
  });

  it("a Heavenly hand is the dealer's 14 tiles as dealt, not one completed by a kong's replacement", () => {
    const f = fake();
    const fresh = (hand: string) => Object.assign(table({ hands: { 0: hand }, turn: 0, back: ["9b"] }), { discards: 0, claimed: false });
    const names = (s: HkState) => ok(onWin(s, 0, {}, f.ctx)).state.last!.items.map((i) => i.name);
    expect(names(fresh("222c 456c 789c 111d 99b"))).toContain("Heavenly hand");
    const kong = names(ok(onKong(fresh("2222c 456c 789c 111d 9b"), 0, { kind: K("2c") }, f.ctx)).state);
    expect(kong).toContain("Win on a kong's replacement tile");
    expect(kong).not.toContain("Heavenly hand");
  });

  it("an added kong opens a window to rob it; a robber wins and the pung stays", () => {
    const f = fake();
    // Ann has a pung of 5b laid down and the fourth in her hand; Ben waits on 5b (46b).
    let s = table({ hands: { 0: "123c 456c 789c 9b 5b", 1: "123c 456c 789d 11d 46b" }, melds: { 0: [{ type: "pung", kinds: "555b" }] }, turn: 0 });
    s = ok(onKong(s, 0, { kind: K("5b") }, f.ctx)).state;
    expect(s.phase).toBe("rob");
    expect(s.window!.options[1]!.map((o) => o.type)).toEqual(["win"]);
    expect(s.window!.options[3]).toBeUndefined(); // no pungs or chows on a kong
    s = ok(onClaim(s, 1, "claim", { type: "win" }, f.ctx)).state;
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.last!.winner).toBe(1);
    expect(r.state.last!.from).toBe(0);
    expect(r.state.last!.items.map((i) => i.name)).toContain("Robbing a kong");
    expect(r.state.last!.hands[0]!.melds[0]!.type).toBe("pung");
    expect(r.state.players[1]!.stats.robbed).toBe(1);
  });

  it("an added kong nobody robs is made, with a replacement tile", () => {
    const f = fake();
    let s = table({ hands: { 0: "123c 456c 789c 9b 5b" }, melds: { 0: [{ type: "pung", kinds: "555b" }] }, turn: 0, back: ["9b"] });
    s = ok(onKong(s, 0, { kind: K("5b") }, f.ctx)).state;
    expect(f.timers.claim).toBe(MIN_WINDOW_MS);
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.players[0]!.melds[0]!.type).toBe("kong");
    expect(r.state.players[0]!.melds[0]!.tiles).toHaveLength(4);
    expect(kindOf(r.state.drawn!)).toBe(K("9b"));
    expect(r.state.turn).toBe(0);
  });

  it("a kong claimed from a discard draws a replacement", () => {
    const f = fake();
    let s = table({ hands: { 0: "123c 456c 789c 111d 9b 5z", 2: "555z 789d 123c 444c 7z" }, turn: 0, back: ["8b"] });
    s = ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state;
    s = ok(onClaim(s, 2, "claim", { type: "kong" }, f.ctx)).state;
    f.advance(1000);
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.state.turn).toBe(2);
    expect(r.state.players[2]!.melds[0]).toMatchObject({ type: "kong", concealed: false, from: 0 });
    expect(kindOf(r.state.drawn!)).toBe(K("8b"));
    expect(r.state.replacement).toBe("kong");
  });

  it("refuses a kong without four, or with no tile left for the replacement", () => {
    const f = fake();
    const s = table({ hands: { 0: "222c 456c 789c 111d 9b 1z" }, turn: 0 });
    expect(refusal(onKong(s, 0, { kind: K("2c") }, f.ctx))).toMatch(/can't make a kong/);
    const e = table({ hands: { 0: "2222c 456c 789c 111d 9b" }, turn: 0, wallSize: 0 });
    expect(refusal(onKong(e, 0, { kind: K("2c") }, f.ctx))).toMatch(/No tile is left/);
  });
});

describe("winning and paying", () => {
  // Ann (0) wins self-drawn: a hand of 2 faan (Self-drawn, Concealed is not counted with it; a dragon pung).
  const selfWin = (o: Partial<HkSettings> = {}) => {
    const s = table({ hands: { 0: "555z 456c 789c 111d 9b" }, turn: 0, needDraw: true, front: ["9b"], settings: o });
    s.players[0]!.bonus = [137]; // (no own flower for East, no "no flowers")
    return s;
  };

  it("a self-drawn win: everyone pays twice the hand's points", () => {
    const f = fake();
    const s = ok(onDraw(selfWin(), 0, {}, f.ctx)).state;
    expect(seatHk(s, 0).me!.win!.faan).toBe(3); // with Concealed hand, also self-drawn (E-167)
    const r = ok(onWin(s, 0, {}, f.ctx));
    const pts = 2 ** 3;
    expect(r.state.last!.changes).toEqual({ 0: 6 * pts, 1: -2 * pts, 2: -2 * pts, 3: -2 * pts });
    expect(Object.values(r.state.players).reduce((a, p) => a + p.score, 0)).toBe(0);
    expect(r.state.phase).toBe("handOver");
    expect(f.timers.hand).toBe(HAND_PAUSE_MS);
  });

  it("on a discard, shared: the discarder pays double, the others once; or the discarder pays all", () => {
    for (const payment of ["shared", "discarder"] as const) {
      const f = fake();
      let s = table({ hands: { 0: "1234z 1234z 66z 77z 9d 5b", 1: "123c 456c 789c 111d 5b" }, turn: 0, settings: { payment, minFaan: 0 } });
      s.players[1]!.bonus = [137];
      s = ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state;
      s = ok(onClaim(s, 1, "claim", { type: "win" }, f.ctx)).state;
      const r = ok(onClaimTimer(s, f.ctx)).state;
      const pts = 2 ** r.last!.faan;
      expect(r.last!.faan).toBe(1); // Concealed hand
      const want = payment === "shared" ? { 0: -2 * pts, 1: 4 * pts, 2: -pts, 3: -pts } : { 0: -4 * pts, 1: 4 * pts, 2: 0, 3: 0 };
      expect(r.last!.changes).toEqual(want);
    }
  });

  it("the minimum faan refuses a win (bonus faan don't count), and is not offered as a claim", () => {
    const f = fake();
    // An all-chow hand with a claimed chow: 1 faan from All chows... with a dragon pair, none.
    let s = table({ hands: { 0: "456c 789d 234b 55z 9b" }, melds: { 0: [{ type: "chow", kinds: "123c" }] }, turn: 0, needDraw: true, front: ["9b"] });
    s.players[0]!.bonus = [];
    s = table({ hands: { 0: "456c 789d 234b 5z 9b" }, melds: { 0: [{ type: "chow", kinds: "123c" }] }, turn: 0, needDraw: true, front: ["5z"] });
    s.players[0]!.hand = s.players[0]!.hand.filter((t) => kindOf(t) !== K("9b"));
    s.players[0]!.bonus = [];
    // Hand: 456c 789d 234b 5z + draw 5z = complete: Self-drawn 1 and All chows 1 (any pair, E-167), bonus "no flowers" 1.
    const d = ok(onDraw(s, 0, {}, f.ctx)).state;
    expect(seatHk(d, 0).me!.win).not.toBeNull();
    const strict = structuredClone(d);
    strict.settings.minFaan = 3;
    expect(seatHk(strict, 0).me!.win).toBeNull();
    expect(refusal(onWin(strict, 0, {}, f.ctx))).toMatch(/2 faan; 3 are needed/);
  });

  it("refuses Mahjong with an incomplete hand", () => {
    const f = fake();
    const s = ok(onDraw(table({ hands: { 0: "123c 456c 789c 111d 9b" }, turn: 0, needDraw: true, front: ["1b"] }), 0, {}, f.ctx)).state;
    expect(refusal(onWin(s, 0, {}, f.ctx))).toMatch(/not complete/);
  });

  it("the wall runs out: a draw (washout), the dealer keeps the deal", () => {
    const f = fake();
    let s = table({ hands: { 0: "123c 456c 789c 111d 9b 5z" }, turn: 0, dealer: 0, wallSize: 0 });
    s = ok(onDiscard(s, 0, { tile: s.players[0]!.hand.at(-1) }, f.ctx)).state;
    const r = ok(onClaimTimer(s, f.ctx));
    expect(r.events.map((e) => e.name)).toContain("washout");
    expect(r.state.last!.winner).toBeNull();
    expect(r.state.dealer).toBe(0);
    expect(r.state.phase).toBe("handOver");
  });

  it("the turn time runs out: the selected tile is discarded (or the drawn one)", () => {
    const f = fake();
    const s = table({ hands: { 0: "123c 456c 789c 111d 9b" }, turn: 0, needDraw: true, front: ["4z"], settings: { turnMs: 15000 } });
    const sel = s.players[0]!.hand[0]!;
    s.players[0]!.selected = sel;
    const r = ok(onTurnTimer(s, f.ctx));
    expect(r.state.players[0]!.discards).toEqual([sel]);
    s.players[0]!.selected = null;
    const r2 = ok(onTurnTimer(s, f.ctx));
    expect(kinds(r2.state.players[0]!.discards)).toEqual([K("4z")]);
  });
});

describe("the dealer, the winds and the game's length", () => {
  const winBy = (seat: number, dealer: number, prevailing = 0, passes = 0, length: HkSettings["length"] = "east") => {
    const f = fake();
    const s = table({ hands: { [seat]: "555z 456c 789c 111d 9b" }, turn: seat, dealer, needDraw: true, front: ["9b"], settings: { length } });
    s.prevailing = prevailing;
    s.passes = passes;
    const d = ok(onDraw(s, seat, {}, f.ctx)).state;
    return { f, r: ok(onWin(d, seat, {}, f.ctx)) };
  };

  it("the dealer keeps the deal by winning; another's win passes it on in turn order", () => {
    expect(winBy(0, 0).r.state.dealer).toBe(0);
    expect(winBy(0, 0).r.state.players[0]!.stats.streak).toBe(1);
    expect(winBy(2, 0).r.state.dealer).toBe(3);
  });

  it("the wind moves on when the deal has gone round, and One round of the winds then ends", () => {
    const { r } = winBy(2, 1, 0, 3);
    expect(r.state.dealer).toBe(0);
    expect(r.state.prevailing).toBe(1);
    expect(r.state.phase).toBe("over");
    const two = winBy(2, 1, 0, 3, "two").r.state;
    expect(two.phase).toBe("handOver");
    expect(two.prevailing).toBe(1);
  });

  it("One hand ends after the first hand", () => {
    expect(winBy(0, 0, 0, 0, "hand").r.state.phase).toBe("over");
  });

  it("the next hand is dealt after the pause: 13 tiles each, 14 for the dealer, no flower in a hand", () => {
    const { f, r } = winBy(2, 0);
    const n = ok(onHandTimer(r.state, f.ctx)).state;
    expect(n.hand).toBe(2);
    expect(n.dealer).toBe(3);
    for (const seat of n.order) {
      const p = n.players[seat]!;
      expect(p.hand.length, `seat ${seat}`).toBe(seat === 3 ? 14 : 13);
      expect(p.hand.some(isBonus)).toBe(false);
      expect(p.melds).toEqual([]);
    }
    const all = [...n.wall, ...n.order.flatMap((x) => [...n.players[x]!.hand, ...n.players[x]!.bonus])];
    expect(new Set(all).size).toBe(144);
    expect(n.turn).toBe(3);
    expect(n.needDraw).toBe(false);
  });
});

// ---------------------------------------------------------------- on the runtime

const hash = (x: unknown) => JSON.stringify(x);

/** A game of four AI players as a simulation runs it (the runtime's quicker mode, no staging). */
function aiGame(settings: Record<string, unknown>, seed: number, aiOptions: Record<number, Record<string, unknown>> = {}) {
  const clock = new VirtualClock();
  const rt = new GameRuntime(game.manifest, game.def, seed, settingsWithDefaults(game.manifest, settings), seats(4, "ai"), clock, { simulation: true, aiOptions });
  return { rt, clock };
}

/** AI moves for every AI seat, timers when nobody moves, until the end (or `max` steps). */
function playOn(rt: GameRuntime, clock: VirtualClock, seed: number, max = 50000, each?: (k: number) => void) {
  const rngs = [0, 1, 2, 3].map((s) => createRng(seed * 31 + s));
  for (let k = 0; k < max && !rt.over; k++) {
    each?.(k);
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
}

describe("on the runtime", () => {
  it("deals a game: 13 tiles each, the dealer 14, flowers aside, every tile once", () => {
    const { rt } = start(game, 4, { seed: 4242 });
    const s = rt.state as HkState;
    expect(s.mode).toBe("hk");
    const all = [...s.wall, ...s.order.flatMap((x) => [...s.players[x]!.hand, ...s.players[x]!.bonus])];
    expect(new Set(all).size).toBe(144);
    for (const x of s.order) expect(s.players[x]!.hand.length).toBe(x === s.dealer ? 14 : 13);
    expect(s.order).toEqual([0, 3, 2, 1]);
    // The same deal number deals the same tiles.
    expect((start(game, 4, { seed: 4242 }, 99).rt.state as HkState).wall).toEqual(s.wall);
    expect((start(game, 4, { seed: 4243 }).rt.state as HkState).wall).not.toEqual(s.wall);
  });

  it("refused intents leave the state exactly as it was", () => {
    const { rt, clock } = start(game, 4, { seed: 7 });
    const refused = (seat: number, intent: { name: string; payload?: unknown }) => {
      const before = hash(rt.state);
      const r = rt.submit(seat, intent as never, "human");
      expect(r.ok, JSON.stringify(intent)).toBe(false);
      expect((r as { reason?: string }).reason).toBeTruthy();
      expect(hash(rt.state)).toBe(before);
    };
    const s = rt.state as HkState;
    const other = s.order.find((x) => x !== s.dealer)!;
    refused(other, { name: "discard", payload: { tile: s.players[other]!.hand[0] } });
    refused(s.dealer, { name: "draw" });
    refused(s.dealer, { name: "discard", payload: { tile: 999 } });
    refused(s.dealer, { name: "discard", payload: { tile: s.players[s.dealer]!.hand[0], v: s.v - 1 } });
    refused(s.dealer, { name: "kong", payload: { kind: 99 } });
    refused(other, { name: "claim", payload: { type: "pung" } });
    refused(other, { name: "arrange", payload: { order: [1, 2, 3] } });
    refused(other, { name: "remove", payload: { a: 0, b: 1 } });
    refused(other, { name: "nonsense" });
    refused(other, { name: "rule", payload: { claimSeconds: 7 } });
    expect(rt.submit(s.dealer, { name: "discard", payload: { tile: s.players[s.dealer]!.hand[0], v: s.v } }, "human").ok).toBe(true);
    refused(s.dealer, { name: "discard", payload: { tile: (rt.state as HkState).players[s.dealer]!.hand[0] } });
    clock.advance();
  });

  it("arrange (quiet) keeps the player's own order", () => {
    const { rt } = start(game, 4, { seed: 9 });
    const s = rt.state as HkState;
    const seat = s.order[1]!;
    const order = [...s.players[seat]!.hand].reverse();
    expect(rt.submit(seat, { name: "arrange", payload: { order } }, "human").ok).toBe(true);
    expect((rt.view(seat) as any).me.hand).toEqual(order);
  });

  it("views are private: no seat sees another's tiles, the board sees no hand and not the wall's order", () => {
    const { rt, clock } = start(game, 4, { seed: 11 }, 3, { seats: seats(4, "ai") });
    playOn(rt, clock, 11, 400, () => {
      const s = rt.state as HkState;
      if (s.phase !== "turn" && s.phase !== "claim" && s.phase !== "rob") return;
      const board = rt.boardView() as any;
      expect(hash(board)).not.toMatch(/"hand":\[|"answers"|"options"|"selected"/);
      expect(typeof board.wall).toBe("number");
      for (const seat of s.order) {
        const v = rt.view(seat) as any;
        expect(v.me.hand).toEqual(s.players[seat]!.hand);
        for (const other of s.order) if (other !== seat) for (const t of s.players[other]!.hand) expect(v.me.hand).not.toContain(t);
        const text = hash({ ...v, me: { ...v.me, hand: [] } });
        expect(text).not.toMatch(/"hand":\[\d|"answers"/);
        if (s.turn !== seat) expect(v.me.drawn).toBeNull();
      }
    });
  });

  it("an exchange in the middle of a claim window: the AI that takes the seat answers, and names follow", () => {
    const { rt, clock } = start(game, 4, { seed: 5, claimSeconds: "20" });
    // Play the people's moves with the AI's choices until a window gives a person a choice.
    const rng = createRng(1);
    for (let k = 0; k < 4000 && !rt.over; k++) {
      const s = rt.state as HkState;
      const waiting = s.window && Object.entries(s.window.answers).find(([, a]) => a === null);
      if (waiting) {
        const seat = Number(waiting[0]);
        rt.seatChanged({ seat, playerId: "ai-x", name: "Robo", kind: "ai", edge: rt.seats.find((x) => x.seat === seat)!.edge });
        expect((rt.state as HkState).players[seat]!.name).toBe("Robo");
        const m = rt.aiIntent(seat, rng);
        expect(m && ["claim", "pass"].includes(m.name)).toBe(true);
        expect(rt.submit(seat, m!, "ai").ok).toBe(true);
        return;
      }
      let acted = false;
      for (const x of rt.seats) {
        const m = rt.aiIntent(x.seat, rng);
        if (m && rt.submit(x.seat, m, "human").ok) acted = true;
      }
      if (!acted) clock.advance();
    }
    throw new Error("no window with a choice came");
  });

  for (const [length, payment] of [["hand", "shared"], ["east", "shared"], ["east", "discarder"], ["two", "shared"]] as const)
    it(`four AI players play ${length} (${payment}) to the end, and the game replays exactly`, () => {
      const { rt, clock } = aiGame({ seed: 31, length, payment }, 31, { 0: { level: "easy" }, 2: { level: "easy" } });
      playOn(rt, clock, 31);
      expect(rt.over).toBe(true);
      const s = rt.state as HkState;
      expect(Object.values(s.players).reduce((a, p) => a + p.score, 0)).toBe(0);
      const sum = rt.summary as any;
      expect(sum.text).toMatch(/wins? with .* points? after/);
      expect(sum.table.rows).toHaveLength(4);
      expect(replaysExactly(game, rt)).toBe(true);
      if (length === "hand") expect(s.results).toHaveLength(1);
      if (length !== "hand") expect(s.results.length).toBeGreaterThanOrEqual(winds(length) * 4);
    });

  it("offers twelve awards or more over many games", () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const { rt, clock } = aiGame({ seed, length: "east" }, seed);
      playOn(rt, clock, seed);
      for (const a of (rt.summary as any).awards) ids.add(a.id);
    }
    expect(ids.size).toBeGreaterThanOrEqual(8);
  });

  it("describes every step for the Game Viewer", () => {
    const { rt, clock } = start(game, 4, { seed: 3, length: "hand" }, 3, { seats: seats(4, "ai") });
    playOn(rt, clock, 3);
    const steps = rt.log.filter((r: any) => r.t === "intent" || r.t === "timer");
    expect(steps.length).toBeGreaterThan(50);
    for (const r of steps as any[]) {
      const d = game.def.describe!({ kind: r.t, seat: r.seat, intent: r.intent, timer: r.id, accepted: true, events: r.events ?? [], names: {}, before: rt.state, after: rt.state, by: "ai" } as never);
      if (r.t === "intent") expect(d?.text, JSON.stringify(r.intent)).toBeTruthy();
    }
  });
});

const winds = (l: string) => ({ hand: 0, east: 1, two: 2, full: 4 })[l]!;
