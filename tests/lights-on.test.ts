// Lights On (E-209, E-210): the grid's matching and power, the cards, the round's end, secrets, settings, a card on its
// way, exchanges, replay and whole games of AI players through the runtime.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { binStack, CELLS, CORNERS, DISTRICTS, drawSteps, fedSides, fits, leanOf, maskOf, misfit, PLANT, power, sides, W, type Line, type LineKind } from "../games/lights-on/assets/grid.js";
import { recall, remember } from "../games/lights-on/assets/portraits.js";
import { CHARACTERS, decide } from "../games/lights-on/ai/agent.ts";
import { CALLED, calledOn, CHANCES, nextFlyer, santaChance } from "../games/lights-on/assets/flyers.js";
import { DRAW_SHOW_MS, KIND_OF, RULES, type Kind, type State } from "../games/lights-on/engine/core.ts";
import { dealFaces, facesFor } from "../games/lights-on/engine/faces.ts";
import { onAim, onBack, onFling, onLay, onPlay, onSeat, onToss, publicView, seatView, tableOrder } from "../games/lights-on/engine/game.ts";
import { playGame } from "../scripts/lights-on-game-sim.ts";
import { GAMES_DIR, loadGame, playOut, replaysExactly, start as table } from "./harness.ts";
import { begun as start } from "./lights-on-kit.ts";
import * as way from "../games/lights-on/assets/grid.js";
import { decide as wayDecide } from "../games/lights-on/ai/agent.ts";

const game = await loadGame("lights-on");
const clock = { now: () => 0, setTimer() {}, clearTimer() {} };
const at = (x: number, y: number) => y * W + x;
const empty = (): (Line | null)[] => Array(CELLS).fill(null);
const ids = (k: Kind) => KIND_OF.flatMap((x, i) => (x === k ? [i] : []));
/** A running round whose player on turn holds `hand`, with the plan drawn on the board. */
function scene(hand: Kind[], o: { n?: number; lines?: [number, LineKind, number][]; faulty?: number } = {}): State {
  const s = structuredClone(start(game, o.n ?? 3).rt.state) as unknown as State;
  s.faulty = o.faulty ?? CORNERS[3];
  s.order.forEach((x) => { s.players[x].fav = 33; });
  s.players[s.turn].hand = hand.map((k, i) => ids(k)[i]);
  for (const [cell, kind, rot] of o.lines ?? []) s.grid[cell] = { id: 0, kind, rot, seat: 0 };
  return s;
}
const ok = (r: ReturnType<typeof onLay>) => {
  if ("reject" in r) throw new Error(r.reject);
  return r;
};
const why = (r: ReturnType<typeof onLay>) => ("reject" in r ? r.reject : null);
/** Straights from the plant east to the Theatre's door. */
const EAST: [number, LineKind, number][] = [6, 7, 8, 9].map((x) => [at(x, 3), "straight", 1]);

describe("the grid", () => {
  it("has the plant in the middle, six districts, and turns cards clockwise", () => {
    expect(PLANT).toBe(at(5, 3));
    expect(DISTRICTS.map((d) => [d.cell, d.lights])).toEqual([[at(0, 0), 3], [at(10, 0), 3], [at(0, 3), 1], [at(10, 3), 1], [at(0, 6), 3], [at(10, 6), 3]]);
    expect([0, 1, 2, 3].map((r) => sides("dead", r))).toEqual([1, 2, 4, 8]);
    expect([0, 1, 2, 3].map((r) => sides("corner", r))).toEqual([3, 6, 12, 9]);
    expect(sides("straight", 2)).toBe(5);
  });
  it("lets a line lie only where it meets power and matches every line it touches", () => {
    const g = empty();
    let m = maskOf(g), { live } = power(m);
    const fit = (x: number, y: number, k: LineKind, r: number) => misfit(m, live, at(x, y), sides(k, r));
    expect(fit(6, 3, "straight", 1)).toBeNull();
    expect(fit(6, 3, "straight", 0)).toMatch(/match/); // a blank side against the plant
    expect(fit(8, 3, "straight", 1)).toMatch(/connect/);
    expect(fit(5, 3, "cross", 0)).toMatch(/street/);
    expect(fit(0, 0, "cross", 0)).toMatch(/street/);
    g[at(6, 3)] = { kind: "dead", rot: 3 }; // a dead end facing the plant
    m = maskOf(g);
    live = power(m).live;
    expect(fit(7, 3, "straight", 1)).toMatch(/match/); // its cable meets the dead end's blank side
    expect(fit(6, 3, "straight", 1)).toMatch(/already/);
    // A line that is dark blocks and must match, but gives no power.
    g[at(8, 3)] = { kind: "straight", rot: 1 };
    m = maskOf(g);
    live = power(m).live;
    expect(live[at(8, 3)]).toBe(0);
    expect(fit(7, 3, "dead", 0)).toMatch(/match/);
  });
  it("lets a cable point off the board and a blank side lie next to a district", () => {
    const g = empty();
    for (const [x, y] of [[5, 2], [5, 1]] as const) g[at(x, y)] = { kind: "straight", rot: 0 };
    let m = maskOf(g);
    expect(misfit(m, power(m).live, at(5, 0), sides("cross", 0))).toBeNull(); // north, off the board
    for (const x of [6, 7, 8]) g[at(x, 3)] = { kind: "straight", rot: 1 };
    m = maskOf(g);
    expect(misfit(m, power(m).live, at(9, 3), sides("dead", 3))).toBeNull(); // blank toward the Theatre
  });
  it("powers what is connected on both sides, and districts pass nothing on", () => {
    const g = empty();
    for (const [c, k, r] of EAST) g[c] = { kind: k, rot: r };
    const p = power(maskOf(g));
    expect(p.lit).toEqual([at(10, 3)]);
    expect(p.dist[at(10, 3)]).toBe(5);
    g[at(10, 2)] = { kind: "straight", rot: 0 };
    expect(power(maskOf(g)).live[at(10, 2)]).toBe(0);
    g[at(7, 3)] = null;
    const cut = power(maskOf(g));
    expect(cut.lit).toEqual([]);
    expect([cut.live[at(6, 3)], cut.live[at(8, 3)]]).toEqual([1, 0]);
  });
  it("lists for every turn exactly the squares that fit", () => {
    const g = empty();
    for (const [c, k, r] of EAST.slice(0, 2)) g[c] = { kind: k, rot: r };
    g[at(5, 2)] = { kind: "tee", rot: 0 };
    const m = maskOf(g), { live } = power(m);
    for (const k of ["straight", "corner", "tee", "cross", "dead"] as const) {
      const f = fits(m, live, k);
      for (let r = 0; r < 4; r++) expect(f[r]).toEqual([...Array(CELLS).keys()].filter((c) => !misfit(m, live, c, sides(k, r))));
    }
  });
});

describe("a round", () => {
  it("deals the round's cards, the roles, and a favourite that works: a far corner for stargazers", () => {
    expect(KIND_OF).toHaveLength(60);
    for (let n = 3; n <= 8; n++)
      for (let seed = 1; seed < 6; seed++) {
        const s = start(game, n, {}, seed).rt.state as unknown as State, t = RULES.table[n];
        expect(t.crew + t.stars).toBe(n);
        expect(s.order.filter((x) => s.players[x].role === "stars")).toHaveLength(t.stars);
        const all = [...s.deck, ...s.order.flatMap((x) => s.players[x].hand)];
        expect(all).toHaveLength(t.cards);
        expect(new Set(all).size).toBe(t.cards);
        expect(publicView(s)).toMatchObject({ left: t.cards, total: t.cards, roles: { crew: t.crew, stars: t.stars } });
        for (const x of s.order) {
          expect(s.players[x].hand).toHaveLength(5);
          expect(s.players[x].fav).not.toBe(s.faulty);
          if (s.players[x].role === "stars") expect(CORNERS).toContain(s.players[x].fav);
        }
        expect(s.need).toBe(t.lights);
      }
  });
  it("goes round clockwise, whatever the seats' numbers", () => {
    const e = ["south", "south", "north", "north", "east", "west"];
    expect(tableOrder(e.map((edge, seat) => ({ seat, name: "", kind: "human", edge })))).toEqual([1, 0, 5, 3, 2, 4]);
  });
  it("lays a line, draws a card and goes on; the wrong turn, card or square is refused", () => {
    const s = scene(["straight", "corner", "cut", "look", "dead"]), seat = s.turn, card = s.players[seat].hand[0];
    const frozen = JSON.stringify(s);
    expect(why(onLay(s, s.order.find((x) => x !== seat)!, { card, cell: at(6, 3), rot: 1 }, clock))).toMatch(/turn/);
    expect(why(onLay(s, seat, { card: 29, cell: at(6, 3), rot: 1 }, clock))).toMatch(/hand/);
    expect(why(onLay(s, seat, { card, cell: at(6, 3), rot: 0 }, clock))).toMatch(/match/);
    for (const cell of [-1, 99, "x", null, undefined, 1.5]) expect(why(onLay(s, seat, { card, cell, rot: 1 }, clock))).toBeTruthy();
    expect(why(onLay(s, seat, { card: s.players[seat].hand[2], cell: at(6, 3), rot: 1 }, clock))).toMatch(/not a line/);
    const r = ok(onLay(s, seat, { card, cell: at(6, 3), rot: 1 }, clock)).state;
    expect(JSON.stringify(s)).toBe(frozen);
    expect(r.players[seat].hand).toHaveLength(5);
    expect(r.players[seat].hand).not.toContain(card);
    expect(r.deck).toHaveLength(s.deck.length - 1);
    expect(r.turn).toBe(s.order[(s.order.indexOf(seat) + 1) % 3]);
  });
  it("lights a district, and keeps the faulty one dark but shows it to everybody", () => {
    const corner = at(10, 0);
    const up: [number, LineKind, number][] = [...EAST, [at(9, 3), "corner", 3], [at(9, 2), "straight", 0], [at(9, 1), "straight", 0]];
    for (const faulty of [corner, 0]) {
      const s = scene(["corner"], { lines: up, faulty });
      const r = ok(onLay(s, s.turn, { card: s.players[s.turn].hand[0], cell: at(9, 0), rot: 1 }, clock));
      const v = publicView(r.state);
      expect(v.lights).toBe(faulty === corner ? 0 : 3);
      expect(v.faulty).toBe(faulty === corner ? corner : null);
      expect(r.events!.some((e) => e.name === "faulty")).toBe(faulty === corner);
      expect(v.proven).toEqual(faulty === corner ? [] : [corner]);
    }
  });
  it("a blown fuse stops lines but not other cards, until it is repaired", () => {
    const s = scene(["blow", "straight"]), a = s.turn, b = s.order[(s.order.indexOf(a) + 1) % 3];
    const blow = s.players[a].hand[0];
    expect(why(onPlay(s, a, { card: blow, to: a }, clock))).toMatch(/another/);
    const r = ok(onPlay(s, a, { card: blow, to: b }, clock)).state;
    r.players[b].hand = [ids("straight")[2], ids("fix")[0]];
    expect(why(onLay(r, b, { card: r.players[b].hand[0], cell: at(6, 3), rot: 1 }, clock))).toMatch(/fuse/);
    expect(why(onFling(r, b, { card: r.players[b].hand[0] }))).toMatch(/fuse/);
    expect(why(onPlay(r, b, { card: r.players[b].hand[1], to: a }, clock))).toMatch(/fine/);
    expect(ok(onPlay(r, b, { card: r.players[b].hand[1], to: b }, clock)).state.players[b].blown).toBe(false);
  });
  it("a stargazer repairs its own fuse at every level", () => {
    const s = scene(["straight", "fix"]), me = s.turn;
    Object.assign(s.players[me], { role: "stars", blown: true });
    for (const level of ["easy", "normal", "hard"] as const)
      for (const random of [0, 0.5, 0.99]) expect(decide(seatView(s, me), () => random, { level })).toMatchObject({ name: "play", payload: { to: me } });
  });
  it("Hard's stargazer saves the cutter until a place goes dark, and cuts where the gap is hardest to mend (E-229)", () => {
    const at3 = (lines: [number, LineKind, number][]) => {
      const s = scene(["cut", "straight"], { lines }), me = s.turn;
      Object.assign(s.players[me], { role: "stars", fav: DISTRICTS.find((d) => d.id === "theatre")!.cell });
      return decide(seatView(s, me), () => 0.5, { level: "hard" })!;
    };
    expect(at3(EAST.slice(0, 2)).name).not.toBe("play"); // no place is lit yet
    // The same line with a crossing in it: only a crossing or a T-junction fits back there beside a second branch.
    const cross: [number, LineKind, number][] = [...EAST.filter(([c]) => c !== at(8, 3)), [at(8, 3), "cross", 0], [at(8, 2), "straight", 0], [at(8, 4), "straight", 0]];
    expect(at3(cross)).toMatchObject({ name: "play", payload: { cell: at(8, 3) } });
  });
  it("the cutter darkens what is behind the cut; it never takes the plant or a district", () => {
    const s = scene(["cut", "straight"], { lines: EAST }), a = s.turn, card = s.players[a].hand[0];
    expect(publicView(s).lights).toBe(1);
    for (const cell of [PLANT, at(10, 3), at(5, 5)]) expect(why(onPlay(s, a, { card, cell }, clock))).toMatch(/line/);
    const r = ok(onPlay(s, a, { card, cell: at(7, 3) }, clock));
    expect(publicView(r.state).lights).toBe(0);
    expect(r.events![0].data!.out).toEqual([at(10, 3)]);
    expect(r.state.grid[at(8, 3)]).not.toBeNull();
    // Mended: everything behind it lives again.
    const b = r.state.turn;
    r.state.players[b].hand = [ids("straight")[3]];
    expect(publicView(ok(onLay(r.state, b, { card: ids("straight")[3], cell: at(7, 3), rot: 1 }, clock)).state).lights).toBe(1);
  });
  it("the telescope tells only the player who looks", () => {
    const s = scene(["look", "straight"]), a = s.turn, card = s.players[a].hand[0];
    expect(why(onPlay(s, a, { card, cell: at(0, 3) }, clock))).toMatch(/corner/);
    const r = ok(onPlay(s, a, { card, cell: s.faulty }, clock));
    expect(seatView(r.state, a).known).toEqual({ [s.faulty]: true });
    for (const x of s.order.filter((x) => x !== a)) expect(seatView(r.state, x).known).toEqual({});
    expect(r.events!.find((e) => e.name === "look")!.data).toEqual({ seat: a, cell: s.faulty });
    expect(publicView(r.state).faulty).toBeNull();
  });
  it("skips seats without cards and ends at dawn; the crew wins at once with enough lights", () => {
    const s = scene(["straight"]), a = s.turn, i = s.order.indexOf(a);
    s.deck = [];
    s.players[s.order[(i + 1) % 3]].hand = [];
    const r = ok(onToss(s, a, { card: s.players[a].hand[0] }, clock)).state;
    expect(r.turn).toBe(s.order[(i + 2) % 3]);
    r.players[r.turn].hand = [ids("dead")[0]];
    s.order.forEach((x) => { r.players[x].role = "crew"; });
    r.players[a].role = "stars";
    const end = ok(onToss(r, r.turn, { card: ids("dead")[0] }, clock)).state;
    expect(end.phase).toBe("over");
    expect(end.result).toMatchObject({ crew: false, lights: 0 });
    expect(end.players[a].points).toBe(5); // dark city 3, dark favourite 2
    expect(end.players[r.turn].points).toBe(0);

    const w = scene(["straight"], { lines: EAST.slice(0, 3) });
    w.need = 1;
    w.players[w.turn].role = "crew";
    w.players[w.turn].fav = at(10, 3);
    const won = ok(onLay(w, w.turn, { card: w.players[w.turn].hand[0], cell: at(9, 3), rot: 1 }, clock)).state;
    expect(won.result).toMatchObject({ crew: true, lights: 1 });
    expect(won.players[w.turn].points).toBe(5);
    expect(why(onToss(won, won.turn, { card: won.players[won.turn].hand[0] }, clock))).toMatch(/over/);
  });
  it("plays the number of rounds in the settings, each with a fresh deal", () => {
    const { rt, clock: time } = start(game, 4, { rounds: 3 }, 5);
    playOut(rt, time, (v) => decide(v, () => 0.5));
    expect((rt.state as unknown as State).round).toBe(3);
    expect(rt.over).toBeTruthy();
    expect(replaysExactly(game, rt)).toBe(true);
    expect(start(game, 4).rt.boardView()).toMatchObject({ rounds: 1 });
  });
});

describe("several rounds (E-214)", () => {
  const S = (rt: any) => rt.state as State;
  it("offers 1, 2, 3, 5 or 7 rounds; a number kept from before still counts", () => {
    for (const [given, want] of [[undefined, 1], [2, 2], ["3", 3], ["5", 5], ["7", 7]] as const) expect(S(table(game, 3, given === undefined ? {} : { rounds: given }).rt).rounds).toBe(want);
    for (const bad of [4, 6, 8, "x"]) expect(() => table(game, 3, { rounds: bad })).toThrow(/Rounds/);
  });
  it("adds up seven rounds with 3 and with 8 players: the first player passes on, points, roles and favourites count", () => {
    for (const n of [3, 8]) {
      const { rt, clock: time } = start(game, n, { rounds: "7" }, 11), firsts: number[] = [], points: Record<number, number> = {};
      let round = 0;
      while (!rt.over) {
        const s = S(rt);
        if (s.phase !== "playing") { time.advance(); continue; }
        if (s.round !== round) (round = s.round), firsts.push(s.turn), expect(rt.boardView()).toMatchObject({ round, rounds: 7, turn: s.turn });
        rt.submit(s.turn, decide(rt.view(s.turn) as any, () => 0.5) as any, "ai");
        const e = S(rt);
        if (e.phase !== "playing") for (const x of e.order) points[x] = (points[x] ?? 0) + e.result!.gains[x].win + e.result!.gains[x].fav;
      }
      const s = S(rt), from = s.order.indexOf(firsts[0]);
      expect(firsts).toEqual(Array.from({ length: 7 }, (_, i) => s.order[(from + i) % n]));
      for (const x of s.order) {
        expect(s.players[x].points).toBe(points[x]);
        expect(s.players[x].stats.crew + s.players[x].stats.stars).toBe(7);
      }
      const o = game.def.isOver(rt.state) as any, best = Math.max(...Object.values(points));
      expect(o.table.columns).toEqual(["Player", "Points", "Crew", "Stargazer", "Favourites"]);
      expect(o.highlights.winners).toEqual(s.order.filter((x) => points[x] === best).map((x) => s.players[x].name));
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });
  it("tells at the end how often each role came; one round names the role and the favourite", () => {
    const { rt, clock: time } = start(game, 5, { rounds: 3 }, 3);
    playOut(rt, time, (v) => decide(v, () => 0.5));
    const t = (game.def.isOver(rt.state) as any).table;
    for (const row of t.rows) expect(row[2] + row[3]).toBe(3), expect(row[4]).toBeLessThanOrEqual(3);
    const one = start(game, 5, {}, 3);
    playOut(one.rt, one.clock, (v) => decide(v, () => 0.5));
    const u = (game.def.isOver(one.rt.state) as any).table;
    expect(u.columns.slice(2, 4)).toEqual(["Role", "Favourite"]);
    for (const row of u.rows) expect(["Crew", "Stargazer"]).toContain(row[2]);
  });
  /** A game of two rounds whose first has just ended. */
  function between(seed = 6) {
    const r = start(game, 3, { rounds: 2 }, seed);
    while (S(r.rt).phase === "playing") r.rt.submit(S(r.rt).turn, decide(r.rt.view(S(r.rt).turn) as any, () => 0.5) as any, "ai");
    return r;
  }
  it("counts down to the next round, which comes by itself or at once from the board", () => {
    const a = between();
    expect(S(a.rt).phase).toBe("roundEnd");
    expect(a.rt.boardView()).toMatchObject({ pause: { left: null, stopped: false } });
    const t = a.clock.now();
    a.clock.advance();
    expect(a.clock.now() - t).toBe(45000);
    expect(S(a.rt)).toMatchObject({ phase: "playing", round: 2, pause: null });
    const b = between();
    expect(b.rt.skipTimer("next")).toBe(true);
    expect(S(b.rt).round).toBe(2);
  });
  it("stops for good, quietly: then only the button goes on", () => {
    const { rt, clock: time } = between(), moves = S(rt).moveNo;
    expect(rt.submit(1, { name: "stop", payload: {} }, "board" as any).ok).toBe(true);
    expect(rt.submit(1, { name: "stop", payload: {} }, "board" as any).ok).toBe(false);
    expect(rt.boardView()).toMatchObject({ phase: "roundEnd", pause: { left: null, stopped: true } });
    expect(S(rt).moveNo).toBe(moves);
    // Starview comes and goes: it stays stopped.
    expect(rt.submit(1, { name: "watch", payload: {} }, "board" as any).ok).toBe(true);
    rt.skipTimer("watch");
    expect(rt.boardView()).toMatchObject({ phase: "roundEnd", sky: { watch: false }, pause: { stopped: true } });
    rt.skipTimer("next");
    expect(S(rt)).toMatchObject({ round: 2, phase: "playing" });
    playOut(rt, time, (v) => decide(v, () => 0.5));
    expect(rt.submit(1, { name: "stop", payload: {} }, "board" as any).ok).toBe(false);
    expect(replaysExactly(game, rt)).toBe(true);
  });
  it("stands still during Starview and goes on with what was left", () => {
    const { rt, clock: time } = between();
    (time as any).advanceBy?.(0);
    expect(rt.submit(1, { name: "watch", payload: {} }, "board" as any).ok).toBe(true);
    const left = (rt.boardView() as any).pause.left;
    expect(left).toBeGreaterThan(44000);
    rt.skipTimer("next"); // held: the next round can't begin behind the sky
    expect(S(rt)).toMatchObject({ phase: "roundEnd", sky: { watch: true } });
    time.advance(); // two minutes without a tap
    expect(rt.boardView()).toMatchObject({ phase: "roundEnd", sky: { watch: false }, pause: { left: null, stopped: false } });
    const t = time.now();
    time.advance();
    expect(time.now() - t).toBe(left);
    expect(S(rt).round).toBe(2);
    playOut(rt, time, (v) => decide(v, () => 0.5));
    expect(replaysExactly(game, rt)).toBe(true);
  });
});

describe("a game from before (E-214)", () => {
  it("whose state knows neither the draw nor the countdown goes on to its end", () => {
    const { rt, clock: time } = start(game, 3), s = rt.state as any;
    delete s.starter;
    delete s.pause;
    delete s.cards;
    s.unseen = null;
    for (const x of s.order) (delete s.players[x].stats.crew), delete s.players[x].stats.stars;
    expect((rt.boardView() as any).starter).toEqual({ pick: null, draw: null });
    playOut(rt, time, (v) => decide(v, () => 0.5));
    expect((rt.boardView() as any).reveal.times[s.order[0]]).toMatchObject({ crew: expect.any(Number), stars: expect.any(Number) });
  });
});

describe("who begins (E-214)", () => {
  const S = (rt: any) => rt.state as State;
  it("a player picked on the board, tapped again nobody; nobody moves before, and phones are not told during the draw", () => {
    const { rt, clock: time } = table(game, 4), card = S(rt).players[0].hand[0];
    expect(rt.boardView()).toMatchObject({ phase: "starter", turn: -1, reveal: null });
    expect(rt.submit(0, { name: "toss", payload: { card } }, "human")).toMatchObject({ ok: false, reason: expect.stringMatching(/begins/) });
    expect(rt.submit(0, { name: "watch", payload: {} }, "board" as any).ok).toBe(false);
    expect(rt.submit(0, { name: "pick", payload: { seat: 2 } }, "board" as any).ok).toBe(true);
    expect(S(rt).starter.pick).toBe(2);
    expect(rt.submit(0, { name: "pick", payload: { seat: 2 } }, "board" as any).ok).toBe(true);
    expect(S(rt).starter.pick).toBeNull();
    for (const seat of [9, "1", undefined]) expect(rt.submit(0, { name: "pick", payload: { seat } }, "board" as any).ok).toBe(false);
    rt.skipTimer("start");
    expect(S(rt).phase).toBe("drawing");
    expect(rt.submit(0, { name: "pick", payload: { seat: 1 } }, "board" as any).ok).toBe(false);
    expect((rt.boardView() as any).starter.draw.seat).toBe(S(rt).turn);
    expect((rt.view(0) as any).starter.draw).toBeNull();
    expect((rt.view(0) as any).turn).toBe(-1);
    time.advance();
    expect(S(rt).phase).toBe("playing");
    const b = table(game, 4).rt;
    b.submit(1, { name: "pick", payload: { seat: 3 } }, "board" as any);
    b.skipTimer("start");
    expect(S(b)).toMatchObject({ phase: "playing", turn: 3, starter: { pick: 3, draw: { seat: 3, random: false } } });
  });
  it("by itself after five minutes, at once with AI players alone, and when the last person leaves", () => {
    const { rt, clock: time } = table(game, 3);
    time.advance();
    expect(time.now()).toBe(300000);
    expect(S(rt).phase).toBe("drawing");
    const all = table(game, 3).rt;
    for (const seat of [0, 1, 2]) all.seatChanged({ seat, playerId: `x${seat}`, name: "Bot", kind: "ai", edge: "south" } as any);
    expect(S(all).phase).toBe("playing");
  });
  it("the light ends on the player drawn, inside the time the rules wait", () => {
    for (let seed = 1; seed < 200; seed++) {
      const order = [0, 1, 2, 3, 4, 5, 6, 7].slice(0, 3 + (seed % 6)), steps = drawSteps({ seat: seed % order.length, seed, random: true }, order);
      expect(steps.at(-1)).toMatchObject({ seat: seed % order.length, final: true });
      expect(steps.at(-1)!.at).toBeLessThan(DRAW_SHOW_MS);
      steps.slice(1).forEach((x, i) => expect(x.seat).not.toBe(steps[i].seat));
    }
    const seen = new Set(Array.from({ length: 40 }, (_, i) => S(start(game, 4, {}, i).rt).turn));
    expect(seen.size).toBe(4);
  });
});

describe("a card on its way", () => {
  it("is flung, moved, turned and taken back without being played, and stays in the hand", () => {
    const s = scene(["straight", "cut"]), a = s.turn, card = s.players[a].hand[0];
    const f = ok(onFling(s, a, { card })).state;
    expect(publicView(f).held).toMatchObject({ seat: a, kind: "straight", ok: false });
    expect(f.players[a].hand).toContain(card);
    const bad = ok(onAim(f, a, { cell: at(6, 3), rot: 0 })).state;
    expect(publicView(bad).held).toMatchObject({ ok: false, why: expect.stringMatching(/match/) });
    const good = ok(onAim(bad, a, { cell: at(6, 3), rot: 1 })).state;
    expect(publicView(good).held).toMatchObject({ ok: true, cell: at(6, 3), rot: 1 });
    expect(why(onAim(good, s.order.find((x) => x !== a)!, { rot: 2 }))).toBeTruthy();
    expect(why(onAim(good, a, { cell: 400 }))).toBeTruthy();
    expect(ok(onBack(good, a)).state).toEqual(s);
  });
  it("can be put on a square or a player's box at once from the phone, and leans wherever it can't be played", () => {
    const s = scene(["straight", "fix", "blow"]), a = s.turn, b = s.order[(s.order.indexOf(a) + 1) % 3], [line, fix, blow] = s.players[a].hand;
    expect(publicView(ok(onFling(s, a, { card: line, cell: at(6, 3), rot: 1 })).state).held).toMatchObject({ cell: at(6, 3), rot: 1, ok: true });
    for (const cell of [at(2, 2), PLANT, 0]) expect(publicView(ok(onFling(s, a, { card: line, cell, rot: 1 })).state).held).toMatchObject({ cell, ok: false });
    expect(publicView(ok(onFling(s, a, { card: blow, to: b })).state).held).toMatchObject({ to: b, cell: null, ok: true });
    // A new fuse for oneself needs a blown one.
    expect(publicView(ok(onFling(s, a, { card: fix, to: a })).state).held).toMatchObject({ to: a, ok: false });
    s.players[a].blown = true;
    expect(publicView(ok(onFling(s, a, { card: fix, to: a })).state).held).toMatchObject({ to: a, ok: true });
    for (const bad of [{ cell: 77 }, { cell: 1.5 }, { to: 9 }, { to: "x" }]) expect(why(onFling(s, a, { card: blow, ...bad }))).toBeTruthy();
  });
  it("leaves the hand's count, the log of moves and the pile alone", () => {
    const { rt } = start(game, 3), s = () => rt.state as unknown as State, a = s().turn, before = publicView(s());
    const card = s().players[a].hand.find((c) => KIND_OF[c] === "straight" || KIND_OF[c] === "corner" || KIND_OF[c] === "tee") ?? s().players[a].hand[0];
    rt.submit(a, { name: "fling", payload: { card } }, "human");
    for (let i = 0; i < 30; i++) expect(rt.submit(a, { name: "aim", payload: { cell: i, rot: i % 4 } }, "board" as any).ok).toBe(true);
    // One record for a whole drag, and none of it a move.
    expect(rt.log.filter((r: any) => r.t === "intent" && r.intent.name === "aim").length).toBeLessThanOrEqual(2);
    expect(rt.log.filter((r: any) => r.t === "intent").every((r: any) => r.quiet)).toBe(true);
    rt.submit(a, { name: "back", payload: {} }, "human");
    expect(publicView(s())).toEqual(before);
  });
  it("goes back to the hand when the player is exchanged", () => {
    const { rt } = start(game, 3), a = (rt.state as unknown as State).turn;
    const lines = (rt.state as unknown as State).players[a].hand;
    expect(rt.submit(a, { name: "fling", payload: { card: lines[0] } }, "human").ok).toBe(true);
    rt.seatChanged({ seat: a, playerId: "new", name: "Zoe", kind: "ai", edge: "south" });
    const s = rt.state as unknown as State;
    expect(s.held).toBeNull();
    expect(s.players[a].hand).toEqual(lines);
    expect((rt.boardView() as any).players[a].name).toBe("Zoe");
    expect(onSeat(s, { seat: 77, name: "x", kind: "ai" }, { random: () => 0, ...clock })).toEqual({ state: s });
  });
});

describe("secrets", () => {
  /** Two states that differ only in what `seat` may not know must look the same to that seat (or to the board). */
  function scrambled(s: State, keep: number | null): State {
    const o = structuredClone(s), flip = (r: string) => (r === "crew" ? "stars" : "crew") as "crew";
    const others = o.order.filter((x) => x !== keep);
    const pool = [...o.deck, ...others.flatMap((x) => o.players[x].hand)].reverse();
    for (const x of others) {
      o.players[x].role = flip(o.players[x].role);
      o.players[x].fav = o.players[x].fav === 33 ? 43 : 33;
      o.players[x].known = { 0: true, 10: false };
      o.players[x].hand = pool.splice(0, o.players[x].hand.length);
    }
    o.deck = pool;
    if (!o.faultyShown) o.faulty = CORNERS.find((c) => c !== o.faulty && !o.proven.includes(c))!;
    return o;
  }
  it("roles, hands, favourites and the faulty district reach nobody else until the round ends", () => {
    for (const seed of [1, 2, 3]) {
      const { rt } = start(game, 5, {}, seed);
      let checked = 0;
      for (let i = 0; i < 100 && !rt.over; i++) {
        const s = rt.state as unknown as State;
        if (s.phase === "playing") {
          checked++;
          expect(publicView(scrambled(s, null))).toEqual(publicView(s));
          for (const x of s.order) expect(seatView(scrambled(s, x), x), `seat ${x}`).toEqual(seatView(s, x));
          expect(publicView(s).reveal).toBeNull();
          expect(JSON.stringify(publicView(s))).not.toMatch(/"(hand|role|fav|known)"/);
        }
        const n = rt.log.length;
        rt.submit(s.turn, decide(rt.view(s.turn) as any, () => 0.3) as any, "ai");
        // Events go to everybody: a thrown card, a drawn card and what a telescope showed are not in them.
        for (const e of (rt.log.slice(n).flatMap((r: any) => r.events ?? []) as { name: string; data: any }[]))
          if (["toss", "drew"].includes(e.name)) expect(Object.keys(e.data)).toEqual(["seat"]);
      }
      expect(checked).toBeGreaterThan(20);
      expect((rt.boardView() as any).reveal.roles).toBeTruthy();
    }
  });
});

describe("whole games", () => {
  it("AI players of every character play to the end with legal moves, and the all-rounder is the player without one (E-319)", () => {
    const options = game.manifest.ai.options.find((o) => o.key === "character")!;
    expect(options.values).toEqual(Object.keys(CHARACTERS));
    for (const level of ["easy", "normal", "hard"]) for (const n of [4, 7]) expect(playGame(game, n, 77 + n, { levels: options.values!.map((c) => `${level}:${c}`), check: true })).toHaveLength(1);
    expect(playGame(game, 5, 9, { levels: ["hard:allrounder"] })[0]!.gains).toEqual(playGame(game, 5, 9, { levels: ["hard"] })[0]!.gains);
  });
  it("AI players at every level play 3 to 8 players to the end with legal moves, and every game replays", () => {
    for (let n = 3; n <= 8; n++)
      for (let seed = 1; seed <= 4; seed++) expect(playGame(game, n, seed * 31 + n, { levels: ["normal", "easy", "hard"], rounds: seed === 1 ? 2 : 1 }).length).toBe(seed === 1 ? 2 : 1);
  });
  it("a seven-round game of AI players ends and replays, with 3 and with 8", () => {
    for (const n of [3, 8]) expect(playGame(game, n, 5, { rounds: 7 })).toHaveLength(7);
  });
  it("random intents never break a game: refused ones leave the state as it was", () => {
    const { rt } = start(game, 4, {}, 9);
    let r = 12345;
    const rnd = (n: number) => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0), (r >>> 8) % n);
    let moved = 0;
    for (let i = 0; i < 4000 && !rt.over; i++) {
      const s = rt.state as unknown as State, seat = rnd(5) ? s.turn : rnd(4), hand = s.players[seat].hand;
      const before = JSON.stringify(s);
      const name = ["lay", "lay", "play", "play", "toss", "fling", "aim", "back", "nonsense"][rnd(i % 7 ? 4 : 9)];
      const payload = [undefined, { card: "x" }][rnd(12)] ?? { card: hand[rnd(hand.length + 1)], cell: rnd(80) - 1, rot: rnd(5), to: rnd(5) };
      const res = rt.submit(seat, { name, payload } as any, "human");
      if (res.ok) moved++;
      else {
        expect(JSON.stringify(rt.state)).toBe(before);
        expect(res.reason).toMatch(/^[A-Z].{5,}/);
      }
    }
    expect(moved).toBeGreaterThan(50);
  });
  it("sums up the end with a table, names first, and awards", () => {
    const { rt, clock: time } = start(game, 6, {}, 4);
    playOut(rt, time, (v) => decide(v, () => 0.4));
    const o = game.def.isOver(rt.state) as any;
    expect(o.text).toMatch(/city/);
    expect(o.table.rows).toHaveLength(6);
    expect(o.table.rows[0][0]).toBe((rt.state as unknown as State).players[(rt.state as unknown as State).order[0]].name);
    expect(o.awards.length).toBeGreaterThan(3);
  });
});

describe("the portraits", () => {
  const set = (name: string) => { const f = facesFor(name); return f.length === 16 ? "any" : f[0] === 0 ? "w" : "m"; };
  it("go with common names, whatever the case and accents, and say nothing about others", () => {
    for (const n of "Anna Bea Cleo Emma Ida Lena Lisa Mia Nora Rosa Sara Zoe".split(" ")) expect(set(`${n} (AI)`), n).toBe("w");
    for (const n of "Ben Bob Finn Jack Leo Max Noah Otto Paul Sam Tom Theo".split(" ")) expect(set(`${n} (AI)`), n).toBe("m");
    for (const n of ["Katharina", "HÉLÈNE", "maría josé", "Zoë", "Anne-Marie"]) expect(set(n), n).toBe("w");
    for (const n of ["Klaus", "josé maria", "FRANÇOIS", "Jörg", "Günther M."]) expect(set(n), n).toBe("m");
    for (const n of ["Alex", "Andrea", "Jean", "Kim", "Robin", "Sam", "K", "J.B.", "Player 3", "Schnuffi", "", "王"]) expect(set(n), n).toBe("any");
  });
  it("are different at every table; eight of a set fit, and a ninth name of it takes another", () => {
    let k = 0;
    const c = { random: () => ((k = (k * 16807 + 11) % 2147483647), k / 2147483647) };
    const deal = (names: string[]) => names.map((_, i) => dealFaces(names.map((name, seat) => ({ seat, name })), c)[i]);
    for (let i = 0; i < 30; i++) {
      const w = deal(["Eva", "Ruth", "Mary", "Laura", "Olga", "Nina", "Alice", "Petra"]);
      const mixed = dealFaces(["Alex", "Sam", "Klaus", "Eva", "Kim", "Otto", "Xq", "Ana"].map((name, seat) => ({ seat, name })), c);
      expect(new Set(Object.values(mixed)).size).toBe(8);
      expect([mixed[2] >= 8, mixed[5] >= 8, mixed[3] < 8, mixed[7] < 8]).toEqual([true, true, true, true]);
      expect(Math.max(...w)).toBeLessThan(16);
    }
    const nine = dealFaces("Eva Ruth Mary Laura Olga Nina Alice Petra Karin".split(" ").map((name, seat) => ({ seat, name })), c);
    expect(Object.values(nine).filter((f) => f < 8)).toHaveLength(8);
    expect(new Set(Object.values(nine)).size).toBe(9);
  });
  it("can be changed by their player at any time, and the choice stays with the seat", () => {
    const { rt } = start(game, 3), faces = () => (rt.boardView() as any).order.map((x: number) => (rt.boardView() as any).players[x].face), s = () => rt.state as unknown as State;
    const other = s().players[1].face, free = [...Array(16).keys()].find((f) => !faces().includes(f))!;
    for (const face of [other, 16, -1, 2.5, "x", undefined]) expect(rt.submit(0, { name: "face", payload: { face } } as any, "human").ok).toBe(false);
    expect(rt.submit(0, { name: "face", payload: { face: free } }, "human").ok).toBe(true);
    expect(s().players[0].face).toBe(free);
    expect((rt.log.at(-1) as any).quiet).toBe(true);
    rt.seatChanged({ seat: 0, playerId: "n", name: "Eva", kind: "human", edge: "south" });
    expect(s().players[0].face).toBe(free); // chosen by hand, and hers to change
    expect((rt.view(0) as any).facePicked).toBe(false);
    rt.seatChanged({ seat: 1, playerId: "m", name: "Otto (AI)", kind: "ai", edge: "west" });
    expect(s().players[1].face).toBeGreaterThanOrEqual(8);
    expect(new Set(faces()).size).toBe(3);
  });
});

describe("remembered portraits", () => {
  it("win over a match by name, but not over somebody's own choice; nobody ever shares one", () => {
    const { rt } = start(game, 4), s = () => rt.state as unknown as State, faces = () => s().order.map((x) => s().players[x].face);
    const his = s().players[2].face; // only matched: it gives way
    expect(rt.submit(0, { name: "face", payload: { face: his, remembered: true } }, "human").ok).toBe(true);
    expect(s().players[0]).toMatchObject({ face: his, facePicked: true });
    expect(s().players[2].face).not.toBe(his);
    const before = faces();
    // Chosen by the first player: the second one's phone remembers the same, and nothing happens, without a complaint.
    expect(rt.submit(1, { name: "face", payload: { face: his, remembered: true } }, "human").ok).toBe(true);
    // Who has chosen in this game is not asked again.
    expect(rt.submit(0, { name: "face", payload: { face: before[1], remembered: true } }, "human").ok).toBe(true);
    expect(faces()).toEqual(before);
    expect(new Set(faces()).size).toBe(4);
    playOut(rt, start(game, 4).clock, (v) => decide(v, () => 0.5));
    expect(replaysExactly(game, rt)).toBe(true);
  });
  it("are kept by name, at most 100, the one used longest ago dropped first", () => {
    let kept: unknown = "something else";
    kept = remember(kept, "  Zoë  Maria ", 3);
    expect(kept).toEqual([["zoe maria", 3]]);
    expect(recall(kept, "ZOE MARIA")).toBe(3);
    expect(recall(kept, "Zoe")).toBeNull();
    for (let i = 0; i < 99; i++) kept = remember(kept, `P${i}`, i % 16);
    kept = remember(kept, "zoe maria", 5); // used again: the newest
    kept = remember(kept, "New", 1);
    expect(kept).toHaveLength(100);
    expect([recall(kept, "P0"), recall(kept, "P1"), recall(kept, "Zoë Maria")]).toEqual([null, 1, 5]);
    expect(JSON.stringify(kept).length).toBeLessThan(48_000);
    expect([recall([["a", 99], ["b"], 7, null], "a"), recall(undefined, "a"), remember([], "  ", 2)]).toEqual([null, null, []]);
  });
});

describe("the pile in the bin", () => {
  it("shows at most ten cards, and a new one goes on top without moving the others", () => {
    expect(binStack(0)).toEqual([]);
    expect(binStack(3)).toHaveLength(3);
    for (let n = 1; n < 40; n++) {
      const a = binStack(n), b = binStack(n + 1);
      expect(b).toHaveLength(Math.min(10, n + 1));
      // The same cards by their angles, one more on top, the bottom one gone from the eleventh on.
      expect(b.slice(0, -1).map((c) => c[2])).toEqual(a.slice(n >= 10 ? 1 : 0).map((c) => c[2]));
    }
    for (let c = 0; c < 60; c++) expect(Math.abs(leanOf(c))).toBeGreaterThanOrEqual(9);
  });
});

describe("the game's files", () => {
  const dir = join(GAMES_DIR, "lights-on");
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
  it("stay small: few files, under 3 MB, every sound under 27 KB", () => {
    expect(files.length).toBeLessThanOrEqual(60);
    expect(files.reduce((a, f) => a + statSync(f).size, 0)).toBeLessThan(3e6);
    for (const f of files.filter((x) => x.endsWith(".mp3"))) expect(statSync(f).size, f).toBeLessThan(27_000);
  });
  it("a district has power only on the sides where a cable brings it, and passes none on (E-228)", () => {
    // West from the plant to the Market, and a corner that would lead on from the Market's south side.
    const lines: ({ kind: "straight" | "corner" | "tee"; rot: number } | null)[] = Array.from({ length: CELLS }, () => null), market = 3 * 11, bend = 4 * 11;
    for (let c = market + 1; c < PLANT; c++) lines[c] = { kind: "straight", rot: 1 };
    lines[bend] = { kind: "corner", rot: 0 }; // north and east
    let mask = maskOf(lines), pw = power(mask);
    expect([pw.live[market], pw.live[bend], fedSides(mask, pw.live, market)]).toEqual([1, 0, 2]);
    // A branch reaches the bend from the street: now power comes in from the south as well.
    lines[market + 1] = { kind: "tee", rot: 1 }; // east, south, west
    lines[bend + 1] = { kind: "corner", rot: 3 }; // north and west
    mask = maskOf(lines);
    pw = power(mask);
    expect([pw.live[bend], fedSides(mask, pw.live, market)]).toEqual([1, 6]);
    expect(fedSides(mask, pw.live, 0)).toBe(0);
  });
  it("every sound has a gain and a file", () => {
    const src = readFileSync(join(dir, "assets/sounds.js"), "utf8"), gains = /GAINS = \{([\s\S]*?)\n\};/.exec(src)![1];
    const made = [.../MADE = \[(.*?)\]/.exec(src)![1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
    for (const kind of CALLED) expect(made).toContain(kind);
    const cues = [...gains.matchAll(/^\s+(\w+):/gm)].map((m) => m[1]).filter((c) => !made.includes(c));
    expect(cues.length).toBeGreaterThan(8);
    for (const c of [...cues, "hum"]) expect(files, c).toContain(join(dir, `assets/sounds/${c}.mp3`));
  });
  it("what crosses the sky: a comet most often, then satellites, Sputnik and, the rarest, the saucer; none is told", () => {
    const p = Object.fromEntries(CHANCES), n = 100_000, seen: Record<string, number> = {};
    expect(p.comet > p.pearls && p.pearls > p.sputnik && p.sputnik > p.ufo).toBe(true);
    for (let i = 0; i < n; i++) seen[nextFlyer(i / n, new Date(2026, 6, 1))] = (seen[nextFlyer(i / n, new Date(2026, 6, 1))] ?? 0) + 1;
    for (const [kind, share] of CHANCES) expect(seen[kind] / n).toBeCloseTo(share, 3);
    expect(seen.meteor / n).toBeGreaterThan(0.85);
    expect(Object.keys(p).sort()).toEqual(calledOn(new Date(2026, 6, 1)).sort());
    expect(readFileSync(join(dir, "how-to-play.md"), "utf8")).not.toMatch(/comet|saucer|ufo|sputnik|satellite|santa|christmas/i);
  });
  it("Santa Claus: only in December, 1 in 90, and on the 24th and 25th a third as often as the shooting stars (E-226, E-280)", () => {
    const share = (now: Date) => {
      const n = 100_000, seen: Record<string, number> = {};
      for (let i = 0; i < n; i++) seen[nextFlyer(i / n, now)] = (seen[nextFlyer(i / n, now)] ?? 0) + 1;
      return { santa: (seen.santa ?? 0) / n, meteor: seen.meteor / n, comet: seen.comet / n };
    };
    for (const now of [new Date(2026, 10, 30, 23, 59), new Date(2027, 0, 1), new Date(2026, 6, 24)]) expect([santaChance(now), share(now).santa, calledOn(now).includes("santa")]).toEqual([0, 0, false]);
    for (const now of [new Date(2026, 11, 1), new Date(2026, 11, 23, 23, 59), new Date(2026, 11, 26), new Date(2026, 11, 31, 23, 59)]) expect(share(now).santa).toBeCloseTo(1 / 90, 3);
    for (const day of [new Date(2026, 11, 24, 18), new Date(2026, 11, 25), new Date(2026, 11, 25, 23, 59)]) {
      const eve = share(day);
      expect(eve.santa / eve.meteor).toBeCloseTo(1 / 3, 2);
      expect(eve.comet).toBeCloseTo(1 / 15, 3);
    }
    expect(calledOn(new Date(2026, 11, 24))).toEqual(CALLED);
  });
  it("the rules for players and the design give the table's numbers", () => {
    const rules = readFileSync(join(dir, "how-to-play.md"), "utf8"), design = readFileSync(join(GAMES_DIR, "../docs/lights-on-design.md"), "utf8");
    const row = (f: (t: (typeof RULES.table)[number]) => number) => [3, 4, 5, 6, 7, 8].map((n) => f(RULES.table[n])).join(" | ");
    for (const text of [rules, design]) for (const f of [(t: any) => t.crew, (t: any) => t.stars, (t: any) => t.lights, (t: any) => t.cards]) expect(text).toContain(`| ${row(f)} |`);
  });
});

describe("Lights On's AI players find a way round (E-268)", () => {
  // Klaus's game of 24 Dec 2026: 7 of 8 lights, three straight lines short of the Theatre, and the crew held six corners, just enough
  // for a zigzag to the Station. They threw them all away.
  const rows: Record<string, string> = { "1,0": "UD", "2,0": "UR", "2,1": "LR", "2,2": "LD", "3,1": "LR", "3,2": "URDL", "3,3": "URDL", "3,4": "URDL", "3,6": "LRD", "4,1": "RD", "4,2": "URDL", "4,5": "UR", "5,1": "UD", "5,2": "URD", "6,1": "UL", "6,2": "UD" };
  const city = () => {
    const grid: ({ kind: string; rot: number } | null)[] = Array(77).fill(null);
    for (const [at, open] of Object.entries(rows)) {
      const m = [...open].reduce((a, d) => a | { U: 1, R: 2, D: 4, L: 8 }[d]!, 0), [y, x] = at.split(",").map(Number);
      grid[y * 11 + x] = ["straight", "corner", "tee", "cross"].flatMap((kind) => [0, 1, 2, 3].map((rot) => ({ kind, rot }))).find((l) => way.sides(l.kind as never, l.rot) === m)!;
    }
    return grid;
  };
  const ask = (grid: ReturnType<typeof city>, kinds: string[], level: string, more = {}) => {
    const mask = way.maskOf(grid as never), live = way.power(mask).live;
    const hand = kinds.map((kind, id) => ({ id, kind, fits: way.isLine(kind) ? way.fits(mask, live, kind as never) : null, cells: [], seats: [] }));
    return wayDecide({ me: 0, myTurn: true, role: "crew", faulty: null, known: {}, proven: [0, 66], fav: 33, grid, hand, blown: false, order: [0, 1, 2, 3, 4, 5], past: [], left: 21, total: 57, need: 8, roles: { stars: 2 }, ...more } as never, () => 0.5, { level })!;
  };
  for (const level of ["hard"])
    it(`${level}: six corners in the crew's hands reach the Station`, () => {
      const grid = city();
      for (let k = 0; k < 6; k++) {
        const m = ask(grid, ["corner", "dead"], level) as { name: string; payload: { cell: number; rot: number } };
        expect(m.name, `corner ${k + 1}`).toBe("lay");
        grid[m.payload.cell] = { kind: "corner", rot: m.payload.rot };
      }
      const { live } = way.power(way.maskOf(grid as never));
      expect(way.DISTRICTS.filter((d) => live[d.cell]).reduce((a, d) => a + d.lights, 0)).toBeGreaterThanOrEqual(8);
    });
  it("the straight way comes first for who holds a straight line, and a dead end is still thrown away", () => {
    expect(ask(city(), ["corner", "straight"], "hard")).toMatchObject({ name: "lay", payload: { card: 1, cell: 3 * 11 + 7 } });
    expect(ask(city(), ["dead"], "hard").name).toBe("toss");
    expect(ask(city(), ["corner"], "hard", { blown: true }).name).toBe("toss");
  });
});

