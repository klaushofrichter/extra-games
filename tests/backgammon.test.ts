// Backgammon rules: the dice rules (both dice, the larger die, the bar, bearing off), whole turns with Undo and Done,
// hitting, gammons and backgammons, the doubling cube with the Crawford rule, the match, the turn timer, the stand-in (old logs),
// the AI's levels, the move list and exact replays on games-service's own runtime.
import { describe, expect, it } from "vitest";
import {
  absolute,
  apply as applySub,
  diceOf,
  flip,
  key,
  legalNow,
  path,
  persp,
  pips,
  playText,
  plays,
  reach,
  startBoard,
  turnRule,
  winKind,
  type Board,
  type Color,
  type Sub,
} from "../games/backgammon/bg.ts";
import { ROLLS, choosePlay, evaluate, shouldDouble, shouldTake } from "../games/backgammon/ai.ts";
import def, { AUTO_ROLL_MS, aiIntent, canDouble, NEXT_MS, type State, type View } from "../games/backgammon/rules.ts";
import { loadGame, replaysExactly, seats, start } from "./harness.ts";

/** A board from absolute points: white and black counts by point, and the bar and borne-off counts. */
function board(white: Record<number, number>, black: Record<number, number>, o: { bar?: [number, number]; off?: [number, number] } = {}): Board {
  const pts = new Array(25).fill(0);
  for (const [p, n] of Object.entries(white)) pts[Number(p)] += n;
  for (const [p, n] of Object.entries(black)) pts[Number(p)] -= n;
  const bar = o.bar ?? [0, 0];
  const count = (c: Color) => Object.values(c ? black : white).reduce((a, b) => a + b, 0) + bar[c];
  const off: [number, number] = o.off ?? [15 - count(0), 15 - count(1)];
  return { pts, bar, off };
}

/** A single move by hand, from and to in the mover's numbering. */
function apply1(p: ReturnType<typeof persp>, from: number, to: number) {
  return applySub(p, { from, to, die: from - to, hit: p.o[to] === 1 });
}
const texts = (subs: Sub[]) => subs.map((s) => `${s.from}/${s.to}`).sort();

/** A context for calling the rules directly: dice come from a script, timers are recorded. */
function fakeCtx(dice: number[] = []) {
  const timers = new Map<string, number>();
  let t = 0;
  return {
    timers,
    dice,
    random: () => 0.5,
    randomInt: (min: number, max: number) => {
      const d = dice.shift();
      if (d === undefined) return min;
      if (d < min || d > max) throw new Error(`scripted ${d} outside ${min}..${max}`);
      return d;
    },
    setTimer: (id: string, ms: number) => void timers.set(id, ms),
    clearTimer: (id: string) => void timers.delete(id),
    now: () => (t += 10),
    seats: seats(2),
  };
}

/** A match set up by the rules, with the opening roll scripted (white's die, then black's). */
function newMatch(settings: Record<string, unknown> = {}, opening = [3, 1]) {
  const ctx = fakeCtx([...opening]);
  const s = def.setup(ctx as never, { matchLength: 3, cube: true, turnSeconds: 0, ...settings });
  return { s, ctx };
}
function step(s: State, seat: number, name: string, payload?: unknown, ctx = fakeCtx()) {
  const r = def.onIntent(s, seat, { name, payload }, ctx as never);
  if ("reject" in r) throw new Error(`${name} refused: ${r.reject}`);
  return { s: r.state, events: r.events ?? [] };
}
function refuse(s: State, seat: number, name: string, payload?: unknown) {
  const r = def.onIntent(s, seat, { name, payload }, fakeCtx() as never);
  expect("reject" in r, name).toBe(true);
  return (r as { reject: string }).reject;
}
/** A state in the middle of a game: this board, `turn` to roll. */
function at(b: Board, turn: Color, more: Partial<State> = {}): State {
  const { s } = newMatch();
  return { ...s, board: b, turn, phase: "roll", dice: null, remaining: [], played: 0, turnMoves: [], undo: [], opening: null, plays: [], ...more };
}

describe("positions and moves", () => {
  it("sets up 15 checkers each, 167 pips, and both views agree", () => {
    const b = startBoard();
    expect(b.pts.filter((v) => v > 0).reduce((a, v) => a + v, 0)).toBe(15);
    expect(b.pts.filter((v) => v < 0).reduce((a, v) => a - v, 0)).toBe(15);
    expect(pips(persp(b, 0))).toBe(167);
    expect(pips(persp(b, 1))).toBe(167);
    for (const c of [0, 1] as Color[]) expect(absolute(persp(b, c), c)).toEqual(b);
  });

  it("opening 3-1 can make the 5-point, among 16 distinct plays; 6-6 has 11", () => {
    const p = persp(startBoard(), 0);
    const ps = plays(p, diceOf(3, 1));
    expect(ps).toHaveLength(16);
    expect(ps.map((x) => playText(x.moves))).toContain("8/5 6/5");
    expect(plays(p, diceOf(6, 6))).toHaveLength(11);
    // Black is the same game from the other side.
    expect(plays(persp(startBoard(), 1), diceOf(3, 1))).toHaveLength(16);
  });

  it("must play both dice when it can: a 6 that only works after the 1 is still forced", () => {
    // White: one checker on 8, the rest on 3. Black holds the 2-point, so 8/2 and 3/2 are blocked.
    const p = persp(board({ 8: 1, 3: 14 }, { 2: 2, 24: 13 }), 0);
    const rule = turnRule(p, [6, 1]);
    expect(rule.max).toBe(2);
    // The 6 can only be played as 7/1 after 8/7, so the 1 must go first, from 8.
    expect(texts(legalNow(p, [6, 1], rule, 0))).toEqual(["8/7"]);
    const after = apply1(p, 8, 7);
    expect(texts(legalNow(after, [6], rule, 1))).toEqual(["7/1"]);
  });

  it("with only one die playable, it must be the larger one", () => {
    // White on 13 alone (the rest borne off); Black holds the 5-point, where 13/8/5 and 13/10/5 would both land.
    const p = persp(board({ 13: 1 }, { 5: 2, 24: 13 }), 0);
    const rule = turnRule(p, [5, 3]);
    expect(rule).toEqual({ max: 1, larger: 5 });
    expect(texts(legalNow(p, [5, 3], rule, 0))).toEqual(["13/8"]);
  });

  it("a checker on the bar comes in first; a closed board means no move at all", () => {
    const p = persp(board({ 13: 14 }, { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 24: 5 }, { bar: [1, 0] }), 0);
    // White enters in Black's home (its 19–24): a 6 enters on its 19, Black's 6-point, which is open.
    // Only coming in is offered, never a move from the 13.
    expect(texts(legalNow(p, [6, 5], turnRule(p, [6, 5]), 0))).toEqual(["25/19", "25/20"]);
    const closed = persp(board({ 13: 14 }, { 19: 2, 20: 2, 21: 2, 22: 2, 23: 2, 24: 2, 1: 3 }, { bar: [1, 0] }), 0);
    expect(turnRule(closed, [6, 5]).max).toBe(0);
    expect(plays(closed, [6, 5])).toEqual([{ moves: [], pos: closed }]);
  });

  it("plays() gives the plays a turn built from legalNow's steps would, in the same order, for every roll", () => {
    // The reference: each step one of the moves legalNow allows (as the board and phones offer them), first move list
    // for each position kept. plays() walks the single moves once instead (E-067); the AI's choice depends on the order.
    const reference = (p: ReturnType<typeof persp>, dice: number[]) => {
      const rule = turnRule(p, dice);
      if (rule.max === 0) return [{ moves: [] as Sub[], pos: p }];
      const out = new Map<string, { moves: Sub[]; pos: typeof p }>();
      const walk = (q: typeof p, rem: number[], moves: Sub[]) => {
        if (moves.length === rule.max) {
          if (!out.has(key(q))) out.set(key(q), { moves, pos: q });
          return;
        }
        for (const s of legalNow(q, rem, rule, moves.length)) {
          const i = rem.indexOf(s.die);
          walk(applySub(q, s), [...rem.slice(0, i), ...rem.slice(i + 1)], [...moves, s]);
        }
      };
      walk(p, dice, []);
      return [...out.values()];
    };
    // Positions from random games (a fixed seed), from the opening to bearing off.
    let r = 1;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const positions: ReturnType<typeof persp>[] = [];
    for (let game = 0; game < 4; game++) {
      let p = persp(startBoard(), 0);
      for (let i = 0; i < 120; i++) {
        const ps = plays(p, diceOf(1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)));
        const q = ps[Math.floor(rnd() * ps.length)].pos;
        if (q.m[0] === 15) break;
        p = flip(q);
        positions.push(p);
      }
    }
    expect(positions.length).toBeGreaterThan(150);
    for (const p of positions)
      for (let a = 1; a <= 6; a++)
        for (let b = a; b <= 6; b++)
          for (const dice of a === b ? [diceOf(a, b)] : [[a, b], [b, a]]) expect(plays(p, dice)).toEqual(reference(p, dice));
  });

  it("bears off exactly, or with a larger die from the highest point only, and not with a checker outside", () => {
    const p = persp(board({ 5: 1, 3: 2 }, { 24: 15 }), 0);
    const rule = turnRule(p, [6, 2]);
    // 6 bears off the 5 (the highest); 2 moves 5/3 or 3/1, or bears nothing off.
    expect(texts(legalNow(p, [6, 2], rule, 0))).toEqual(["3/1", "5/0", "5/3"]);
    const q = persp(board({ 5: 1, 3: 2 }, { 24: 15 }), 0);
    expect(texts(legalNow(q, [4], turnRule(q, [4]), 0))).toEqual(["5/1"]); // 4 can't bear off the 3 while the 5 is there
    const out = persp(board({ 7: 1, 3: 2 }, { 24: 15 }), 0);
    expect(legalNow(out, [3], turnRule(out, [3]), 0).some((s) => s.to === 0)).toBe(false);
  });

  it("finds a checker's way over several dice, through open points only, and the spots it can reach", () => {
    const p = persp(startBoard(), 0);
    const rule = turnRule(p, [6, 5]);
    expect(path(p, [6, 5], rule, 0, 24, 13)?.map((s) => s.die)).toHaveLength(2); // lover's leap
    const r = reach(p, [6, 5], rule, 0, 24);
    expect([...r.entries()].sort()).toEqual([[13, 2], [18, 1]]); // 24/19 lands on Black's 6-point: blocked, so only 24/18/13
    // Black's 6-point (White's 19) is closed, so 24 → 13 must go by the 6 first.
    expect(path(p, [6, 5], rule, 0, 24, 13)!.map((s) => s.to)).toEqual([18, 13]);
  });

  it("writes plays in notation: joined steps, hits, repeats", () => {
    const sub = (from: number, to: number, hit = false): Sub => ({ from, to, die: from - to, hit });
    expect(playText([sub(13, 7), sub(13, 7), sub(13, 10), sub(10, 7)])).toBe("13/7(3)");
    expect(playText([sub(24, 18), sub(18, 13)])).toBe("24/13");
    expect(playText([sub(13, 7, true), sub(7, 5)])).toBe("13/7*/5");
    expect(playText([{ from: 25, to: 22, die: 3, hit: false }, { from: 6, to: 0, die: 6, hit: false }])).toBe("bar/22 6/off");
    expect(playText([])).toBe("(no move)");
  });

  it("counts gammons and backgammons", () => {
    expect(winKind(persp(board({}, { 24: 14 }, { off: [15, 1] }), 0))).toBe(1);
    expect(winKind(persp(board({}, { 24: 15 }, { off: [15, 0] }), 0))).toBe(2);
    expect(winKind(persp(board({}, { 2: 1, 24: 14 }, { off: [15, 0] }), 0))).toBe(3); // Black still in White's home
    expect(winKind(persp(board({}, { 24: 14 }, { bar: [0, 1], off: [15, 0] }), 0))).toBe(3);
  });
});

describe("a turn", () => {
  it("opens with the higher die moving, both numbers", () => {
    const { s } = newMatch({}, [6, 6, 2, 5]); // a tie is rolled again
    expect(s.opening).toEqual([2, 5]);
    expect(s.turn).toBe(1);
    expect(s.phase).toBe("move");
    expect(s.remaining.sort()).toEqual([2, 5]);
  });

  it("move, undo, move again, done; refusals say why", () => {
    let { s } = newMatch(); // White 3, Black 1: White plays 3-1
    const w = s.seats[0];
    const b = s.seats[1];
    expect(refuse(s, b, "move", { from: 1, to: 2 })).toMatch(/not your turn/);
    expect(refuse(s, w, "roll")).toMatch(/rolled already/);
    expect(refuse(s, w, "done")).toMatch(/Play your dice first/);
    expect(refuse(s, w, "move", { from: 8, to: 2 })).toMatch(/isn't legal/); // 8/2 needs a 6
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    expect(s.remaining).toEqual([1]);
    ({ s } = step(s, w, "undo"));
    expect(s.board).toEqual(startBoard());
    expect(s.remaining.sort()).toEqual([1, 3]);
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    ({ s } = step(s, w, "move", { from: 6, to: 5 }));
    expect(s.board.pts[5]).toBe(2);
    expect(refuse(s, w, "move", { from: 6, to: 5 })).toMatch(/tap Done/);
    const d = step(s, w, "done");
    expect(d.s).toMatchObject({ phase: "roll", turn: 1 });
    expect(d.s.plays.at(-1)).toMatchObject({ color: 0, dice: [3, 1], text: "8/5 6/5", opening: true });
    expect(refuse(d.s, b, "move", { from: 1, to: 2 })).toBe("Roll first");
  });

  it("a move over two dice in one tap, and a hit sends the checker to the bar", () => {
    let { s } = newMatch({}, [6, 5]);
    const w = s.seats[0];
    ({ s } = step(s, w, "move", { from: 24, to: 13 }));
    expect(s.turnMoves).toHaveLength(2);
    expect(s.played).toBe(2);
    // Now a hit: Black blot on White's 9 (abs 9), White rolls 4-2 from 13.
    s = at(board({ 13: 5, 6: 5, 8: 5 }, { 9: 1, 19: 14 }), 0);
    const ctx = fakeCtx([4, 2]);
    ({ s } = step(s, w, "roll", undefined, ctx));
    const r = step(s, w, "move", { from: 13, to: 9 });
    expect(r.s.board.bar[1]).toBe(1);
    expect(r.s.board.pts[9]).toBe(1);
    expect(r.s.stats[0].hits).toBe(1);
    expect(r.events).toContainEqual({ name: "moved", data: { color: 0, from: 13, to: 9, die: 4, hit: true, auto: false } });
  });

  it("Undo takes back a move's hit and entry in the statistics too (E-049)", () => {
    // White enters from the bar with the 3 onto Black's blot on 22, undoes, and enters again.
    let s = at(board({ 13: 5, 6: 5, 8: 4 }, { 22: 1, 19: 14 }, { bar: [1, 0] }), 0);
    const w = s.seats[0];
    ({ s } = step(s, w, "roll", undefined, fakeCtx([3, 1])));
    const rolls = s.stats[0].rolls;
    for (let k = 0; k < 3; k++) {
      ({ s } = step(s, w, "move", { from: "bar", to: 22, die: 3 }));
      expect(s.stats[0]).toMatchObject({ hits: 1, entered: 1 });
      ({ s } = step(s, w, "undo"));
      expect(s.stats[0]).toMatchObject({ hits: 0, entered: 0, rolls });
      expect(s.board.bar).toEqual([1, 0]);
    }
    ({ s } = step(s, w, "move", { from: "bar", to: 22, die: 3 }));
    ({ s } = step(s, w, "move", { from: 22, to: 21 }));
    ({ s } = step(s, w, "undo"));
    expect(s.stats[0]).toMatchObject({ hits: 1, entered: 1 }); // the second move's undo keeps the first's
    // A state saved before E-049 has undo records without the counts: Undo still works and leaves them.
    const old = { ...s, undo: s.undo.map(({ hits, entered, ...u }) => u) };
    expect(step(old, w, "undo").s.stats[0]).toMatchObject({ hits: 1, entered: 1 });
  });

  it("with no legal move the turn passes by itself after a moment", () => {
    let s = at(board({ 13: 14 }, { 19: 2, 20: 2, 21: 2, 22: 2, 23: 2, 24: 2, 1: 3 }, { bar: [1, 0] }), 0);
    const ctx = fakeCtx([6, 5]);
    ({ s } = step(s, s.seats[0], "roll", undefined, ctx));
    expect(s.rule.max).toBe(0);
    expect(ctx.timers.has("pass")).toBe(true);
    // An AI there sends nothing, not Done: the pass timer ends its turn too, so its throw stays on the board (E-037).
    expect(aiIntent(def.view(s, s.seats[0]) as View, "strong", () => 0.5)).toBeNull();
    const r = def.onTimer!(s, "pass", fakeCtx() as never);
    expect("state" in r && r.state).toMatchObject({ phase: "roll", turn: 1 });
  });

  it("bearing off the last checker ends the game at once, as a gammon when the other side has none off", () => {
    let s = at(board({ 2: 1 }, { 24: 15 }), 0, { cube: { enabled: true, value: 2, owner: 0 } });
    ({ s } = step(s, s.seats[0], "roll", undefined, fakeCtx([4, 3])));
    const r = step(s, s.seats[0], "move", { from: 2, to: "off" });
    expect(r.s.games.at(-1)).toMatchObject({ winner: 0, kind: "gammon", points: 4, cube: 2 });
    // Four points in a match to three: the score stops at three and the match is won.
    expect(r.s.match.score).toEqual([3, 0]);
    expect(r.s.phase).toBe("over");
  });
});

describe("the doubling cube and the match", () => {
  it("double, take: the cube doubles and changes sides; only its owner may double again", () => {
    let s = at(startBoard(), 0);
    const [w, b] = s.seats;
    expect(canDouble(s)).toBe(true);
    expect(refuse(s, b, "double")).toMatch(/only on your turn/);
    ({ s } = step(s, w, "double"));
    expect(s.phase).toBe("double");
    expect(refuse(s, w, "roll")).toMatch(/Wait for the answer/);
    expect(refuse(s, w, "take")).toMatch(/no double to answer/);
    ({ s } = step(s, b, "take"));
    expect(s.cube).toMatchObject({ value: 2, owner: 1 });
    expect(s).toMatchObject({ phase: "roll", turn: 0 });
    expect(refuse(s, w, "double")).toMatch(/other side/);
    expect(canDouble({ ...s, turn: 1 })).toBe(true);
  });

  it("pass: the doubler wins the game at the cube's value before the double", () => {
    let s = at(startBoard(), 0, { cube: { enabled: true, value: 2, owner: 0 } });
    ({ s } = step(s, s.seats[0], "double"));
    const r = step(s, s.seats[1], "pass");
    expect(r.s.games.at(-1)).toMatchObject({ winner: 0, points: 2, kind: "pass" });
    expect(r.s.match.score).toEqual([2, 0]);
  });

  it("the Crawford game has no cube; after it, doubling is back; a dead cube is not offered", () => {
    // White wins a game to reach 2 of 3: the next game is the Crawford game.
    let s = at(board({ 1: 1 }, { 24: 14 }, { off: [14, 1] }), 0);
    ({ s } = step(s, s.seats[0], "roll", undefined, fakeCtx([1, 2])));
    let r = step(s, s.seats[0], "move", { from: 1, to: "off" });
    expect(r.s.match).toMatchObject({ score: [1, 0], crawford: false });
    s = { ...r.s, match: { ...r.s.match, score: [1, 0] } };
    s = at(board({ 1: 1 }, { 24: 14 }, { off: [14, 1] }), 0, { match: s.match });
    ({ s } = step(s, s.seats[0], "roll", undefined, fakeCtx([1, 2])));
    r = step(s, s.seats[0], "move", { from: 1, to: "off" });
    expect(r.s.match).toMatchObject({ score: [2, 0], crawford: true });
    // The next game starts after the pause; the board may skip it.
    const ctx = fakeCtx([4, 2]);
    expect(def.onTimer!(r.s, "next", ctx as never)).toMatchObject({ state: { phase: "move", match: { game: r.s.match.game + 1, crawford: true } } });
    const crawford = at(startBoard(), 1, { match: { ...r.s.match, game: 3 } });
    expect(canDouble(crawford)).toBe(false);
    expect(refuse(crawford, crawford.seats[1], "double")).toMatch(/Crawford/);
    // After the Crawford game: Black (trailing) may double, White (at 2 of 3) has a dead cube.
    const post = at(startBoard(), 1, { match: { ...r.s.match, crawford: false, postCrawford: true } });
    expect(canDouble(post)).toBe(true);
    expect(canDouble({ ...post, turn: 0 })).toBe(false);
  });

  it("the match ends when a player reaches the points, with the result, the table and awards", () => {
    let s = at(board({ 1: 1 }, { 24: 14 }, { off: [14, 1] }), 0, { match: { length: 3, score: [2, 1], game: 4, crawford: false, postCrawford: true } });
    s = { ...s, stats: [{ hits: 3, doubles: 2, pipsRolled: 300, rolls: 30, entered: 1, gamesWon: 2, gammons: 0, cubes: 1 }, { hits: 1, doubles: 2, pipsRolled: 280, rolls: 29, entered: 3, gamesWon: 1, gammons: 0, cubes: 0 }] };
    ({ s } = step(s, s.seats[0], "roll", undefined, fakeCtx([1, 2])));
    const r = step(s, s.seats[0], "move", { from: 1, to: "off" });
    expect(r.s.phase).toBe("over");
    expect(r.events.map((e) => e.name)).toEqual(["moved", "gameWon", "matchWon"]);
    const sum = def.isOver(r.s)!;
    expect(sum.text).toBe("Ann wins the match 3–1 after one game.");
    // Four columns, so the table fits the phones' summary at 320 px.
    expect(sum.table!.columns).toEqual(["Player", "Points", "Games", "Hits"]);
    expect(sum.table!.rows[0]).toEqual(["Ann", 3, 3, 3]);
    const ids = (sum as { awards: { id: string; seats: number[] }[] }).awards.map((a) => a.id);
    expect(ids).toContain("hitman");
    expect(ids).toContain("comeback");
    expect(ids).not.toContain("doubles"); // a tie is no award
    expect(refuse(r.s, s.seats[1], "roll")).toMatch(/match is over/);
  });

  it("counts takes, 6-6 and rolls without a move, and awards them with the biggest win (E-048)", () => {
    let s = at(startBoard(), 0);
    const [w, b] = s.seats;
    ({ s } = step(s, w, "double"));
    ({ s } = step(s, b, "take"));
    expect(s.stats[1].takes).toBe(1);
    ({ s } = step(s, w, "roll", undefined, fakeCtx([6, 6])));
    expect(s.stats[0]).toMatchObject({ boxcars: 1, doubles: 1 });
    // White on the bar against Black's closed home board: the roll has no move.
    const closed = at(board({ 1: 14 }, { 19: 2, 20: 2, 21: 2, 22: 2, 23: 2, 24: 2 }, { bar: [1, 0] }), 0);
    const r = step(closed, w, "roll", undefined, fakeCtx([3, 1]));
    expect(r.events.map((e) => e.name)).toContain("blocked");
    expect(r.s.stats[0].danced).toBe(1);
    // Stats saved before E-048 lack the new fields: they count from 0.
    const old = { hits: 0, doubles: 0, pipsRolled: 0, rolls: 0, entered: 0, gamesWon: 0, gammons: 0, cubes: 0 };
    expect(step({ ...closed, stats: [old, old] }, w, "roll", undefined, fakeCtx([3, 1])).s.stats[0].danced).toBe(1);

    let end = at(board({ 1: 1 }, { 24: 14 }, { off: [14, 1] }), 0, { match: { length: 5, score: [4, 4], game: 4, crawford: false, postCrawford: true } });
    const zero = { ...old, takes: 0, danced: 0, boxcars: 0 };
    end = {
      ...end,
      stats: [{ ...zero, takes: 2, boxcars: 1 }, { ...zero, danced: 3 }],
      games: [{ game: 1, winner: 1, points: 4, kind: "gammon", cube: 2, score: [0, 4] }, { game: 2, winner: 0, points: 2, kind: "single", cube: 2, score: [2, 4] }, { game: 3, winner: 0, points: 2, kind: "gammon", cube: 1, score: [4, 4] }],
    };
    ({ s: end } = step(end, w, "roll", undefined, fakeCtx([1, 2])));
    end = step(end, w, "move", { from: 1, to: "off" }).s;
    expect(end.phase).toBe("over");
    const awards = Object.fromEntries((def.isOver(end) as { awards: { id: string; seats: number[]; value: string }[] }).awards.map((a) => [a.id, a]));
    expect(awards.brave).toMatchObject({ seats: [w], value: "two takes" });
    expect(awards.dancer).toMatchObject({ seats: [b], value: "three rolls" });
    expect(awards.boxcars).toMatchObject({ seats: [w], value: "one time" });
    expect(awards["big-game"]).toMatchObject({ seats: [b], value: "four points" }); // Black's doubled gammon beats White's 2
  });

  it("a one-point match has no cube to offer and ends after one game", () => {
    const { s } = newMatch({ matchLength: 1 }, [2, 1]);
    expect(canDouble({ ...s, phase: "roll" })).toBe(false);
  });

  it("plays matches as long as the settings offer, up to 100 points (E-015)", () => {
    expect(newMatch({ matchLength: 51 }).s.match.length).toBe(51);
    expect(newMatch({ matchLength: 100 }).s.match.length).toBe(100);
    expect(newMatch({ matchLength: 250 }).s.match.length).toBe(100);
    expect(newMatch({ matchLength: 0 }).s.match.length).toBe(3);
  });
});

describe("timers, the stand-in and the AI", () => {
  it("the turn timer plays the whole turn for a slow player", () => {
    const { s } = newMatch({ turnSeconds: 30 }, [6, 1]);
    const ctx = fakeCtx();
    const r = def.onTimer!(s, "turn", ctx as never) as { state: State; events: { name: string }[] };
    expect(r.state).toMatchObject({ phase: "roll", turn: 1 });
    expect(r.state.plays.at(-1)!.text).toBe("13/7 8/7"); // the evaluation makes the bar-point with 6-1
    expect(r.events[0].name).toBe("timeout");
    expect(ctx.timers.has("turn")).toBe(true); // the next player's turn has its own limit
  });

  it("the turn timer takes a double for a slow player, even a hopeless one, and never doubles for them (E-013)", () => {
    const lost = at(board({ 1: 2 }, { 13: 13, 6: 2 }, { off: [13, 0] }), 0, { phase: "double", turnMs: 30_000 });
    expect(shouldTake(persp(lost.board, 1), "average", { need: [3, 3], value: 1, freeDrop: false })).toBe(false); // the AI would pass
    const r = def.onTimer!(lost, "turn", fakeCtx() as never) as { state: State; events: { name: string }[] };
    expect(r.events.map((e) => e.name)).toEqual(["timeout", "took"]);
    expect(r.state).toMatchObject({ phase: "roll", turn: 0, cube: { value: 2, owner: 1 } });
    // On their own roll the timer rolls, with no double, however good their position.
    const won = at(board({ 1: 2 }, { 13: 13, 6: 2 }, { off: [13, 0] }), 0, { turnMs: 30_000 });
    expect(canDouble(won)).toBe(true);
    const roll = def.onTimer!(won, "turn", fakeCtx([1, 1]) as never) as { state: State; events: { name: string }[] };
    expect(roll.events.map((e) => e.name)).not.toContain("doubled");
    expect(roll.state.cube.value).toBe(1);
  });

  it("the stand-in plays a player who left, step by step, until someone takes the seat (logs from before games-service D-159)", () => {
    let { s } = newMatch({}, [3, 1]);
    const ctx = fakeCtx([2, 2]);
    let r = def.onSeatLeft!(s, s.seats[0], ctx as never) as { state: State };
    s = r.state;
    expect(s.standIn).toEqual([s.seats[0]]);
    expect(ctx.timers.has("standin")).toBe(true);
    for (let k = 0; k < 3 && s.turn === 0; k++) s = (def.onTimer!(s, "standin", ctx as never) as { state: State }).state;
    expect(s.turn).toBe(1);
    expect(s.plays[0].text).toBe("8/5 6/5");
    r = def.onSeatJoined!(s, { seat: s.seats[0], playerId: "x", name: "Zoe", kind: "human" }, ctx as never) as { state: State };
    expect(r.state.standIn).toEqual([]);
    expect(r.state.names[s.seats[0]]).toBe("Zoe");
  });

  it("the AI moves one checker at a time, then ends its turn; it takes a fair double and passes a lost one", () => {
    const { s } = newMatch({}, [6, 1]);
    const view = (st: State, seat: number) => def.view(st, seat) as View;
    const first = aiIntent(view(s, s.seats[0]), "average", () => 0.5);
    expect(first).toMatchObject({ name: "move", payload: { die: expect.any(Number) } });
    expect(aiIntent(view(s, s.seats[1]), "average", () => 0.5)).toBeNull();
    const lost = at(board({ 1: 2 }, { 1: 0, 24: 0, 13: 13, 6: 2 }, { off: [13, 0] }), 0);
    const p = persp(lost.board, 1);
    expect(shouldTake(p, "average", { need: [3, 3], value: 1, freeDrop: false })).toBe(false);
    expect(shouldTake(p, "beginner", { need: [3, 3], value: 1, freeDrop: false })).toBe(true);
    expect(shouldTake(persp(startBoard(), 1), "average", { need: [3, 3], value: 1, freeDrop: false })).toBe(true);
    expect(shouldDouble(persp(startBoard(), 0), "average", { need: [3, 3], value: 1, freeDrop: false })).toBe(false);
    expect(shouldDouble(persp(startBoard(), 0), "average", { need: [3, 1], value: 1, freeDrop: true })).toBe(true);
  });

  it("the evaluation prefers safe points to blots, and the levels choose legal plays", () => {
    const p = persp(startBoard(), 0);
    const make = plays(p, diceOf(3, 1)).find((x) => playText(x.moves) === "8/5 6/5")!;
    const loose = plays(p, diceOf(3, 1)).find((x) => playText(x.moves) === "13/10 6/5")!;
    expect(evaluate(make.pos)).toBeGreaterThan(evaluate(loose.pos));
    for (const level of ["beginner", "average", "strong"] as const) {
      const c = choosePlay(p, diceOf(4, 2), level, () => 0.3);
      expect(plays(p, diceOf(4, 2)).some((x) => playText(x.moves) === playText(c.play.moves)), level).toBe(true);
    }
  });
});

describe("options: Undo all or none, and Roll for me (E-031)", () => {
  it("Undo takes back every move of the turn, one at a time, back to the roll", () => {
    let { s } = newMatch(); // White plays the opening 3-1
    const w = s.seats[0];
    expect(s.options).toBeUndefined(); // the defaults stay out of the state (and out of old logs' replay hashes)
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    ({ s } = step(s, w, "move", { from: 6, to: 5 }));
    expect((def.view(s, w) as View).canUndo).toBe(true);
    ({ s } = step(s, w, "undo"));
    ({ s } = step(s, w, "undo"));
    expect(s.board).toEqual(startBoard());
    expect(s.remaining.sort()).toEqual([1, 3]);
    expect((def.view(s, w) as View).canUndo).toBe(false);
    expect(refuse(s, w, "undo")).toMatch(/Nothing to take back/);
  });

  it("with Undo off the turn ends by itself once the dice are played, and Undo is refused", () => {
    let { s } = newMatch({ undo: "none" });
    const w = s.seats[0];
    expect(s.options).toEqual([{ undo: "none", autoRoll: false }, { undo: "none", autoRoll: false }]);
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    expect((def.view(s, w) as View).canUndo).toBe(false);
    expect(refuse(s, w, "undo")).toMatch(/Undo is off/);
    const r = step(s, w, "move", { from: 6, to: 5 });
    expect(r.s).toMatchObject({ phase: "roll", turn: 1 });
    expect(r.events.map((e) => e.name)).toEqual(["moved", "turn"]);
    expect(r.s.plays.at(-1)).toMatchObject({ color: 0, text: "8/5 6/5" });
  });

  it("a player changes their own options during the match; turning Undo off after the last move ends the turn", () => {
    let { s } = newMatch();
    const [w, b] = s.seats;
    ({ s } = step(s, b, "options", { autoRoll: true })); // any time, also on the other player's turn
    expect(s.options).toEqual([{ undo: "all", autoRoll: false }, { undo: "all", autoRoll: true }]);
    expect(refuse(s, w, "options", { undo: "some" })).toMatch(/all or none/);
    expect(refuse(s, w, "options", { autoRoll: "yes" })).toMatch(/on or off/);
    expect(refuse(s, 99, "options", { undo: "none" })).toMatch(/not playing/);
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    ({ s } = step(s, w, "move", { from: 6, to: 5 }));
    const r = step(s, w, "options", { undo: "none" });
    expect(r.s).toMatchObject({ phase: "roll", turn: 1 }); // Black could double, so no roll for them
    expect((def.view(r.s, w) as View).options[0]).toEqual({ undo: "none", autoRoll: false });
  });

  it("Roll for me rolls as the turn begins, and after a pause when the player could double first", () => {
    // Without the cube nobody can double: Black's dice are rolled as White ends the turn.
    let { s } = newMatch({ cube: false, autoRoll: true });
    const w = s.seats[0];
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    ({ s } = step(s, w, "move", { from: 6, to: 5 }));
    const r = step(s, w, "done", undefined, fakeCtx([4, 2]));
    expect(r.s).toMatchObject({ phase: "move", turn: 1, dice: [4, 2] });
    expect(r.events.find((e) => e.name === "rolled")?.data).toMatchObject({ color: 1, dice: [4, 2], auto: true });
    const text = def.describe!({ kind: "intent", seat: w, intent: { name: "done" }, accepted: true, events: r.events, names: {}, before: s, after: r.s } as never);
    expect(text?.text).toMatch(/rolls 4-2 \(auto-roll\)/);
    // With the cube in the middle Black may double: the roll waits AUTO_ROLL_MS for that (E-032), then comes.
    let m = newMatch({ autoRoll: true }).s;
    ({ s: m } = step(m, w, "move", { from: 8, to: 5 }));
    ({ s: m } = step(m, w, "move", { from: 6, to: 5 }));
    const ctx = fakeCtx([5, 2]);
    const waiting = step(m, w, "done", undefined, ctx).s;
    expect(waiting).toMatchObject({ phase: "roll", turn: 1 });
    expect(ctx.timers.get("autoroll")).toBe(AUTO_ROLL_MS);
    const t = def.onTimer!(waiting, "autoroll", ctx as never) as { state: State; events?: { name: string; data?: unknown }[] };
    expect(t.state).toMatchObject({ phase: "move", turn: 1, dice: [5, 2] });
    expect(t.events?.find((e) => e.name === "rolled")?.data).toMatchObject({ auto: true });
    // A double in the pause stops it.
    const ctx2 = fakeCtx();
    const waiting2 = step(m, w, "done", undefined, ctx2).s;
    const doubled = step(waiting2, waiting2.seats[1], "double", undefined, ctx2).s;
    expect(ctx2.timers.has("autoroll")).toBe(false);
    expect(doubled.phase).toBe("double");
    expect((def.onTimer!(doubled, "autoroll", fakeCtx() as never) as { state: State }).state).toBe(doubled); // a late timer does nothing
  });

  it("Undo is one setting for the match: either player turns it on or off for both (E-032)", () => {
    let { s } = newMatch();
    const [w, b] = s.seats;
    ({ s } = step(s, b, "undoMode", { undo: "none" })); // also on the other player's turn
    expect(s.options?.map((o) => o.undo)).toEqual(["none", "none"]);
    expect((def.view(s, w) as View).undoMode).toBe("none");
    expect(refuse(s, w, "undoMode", { undo: "maybe" })).toMatch(/all or none/);
    expect(refuse(s, w, "undo")).toMatch(/Undo is off/);
    const r = step(s, w, "move", { from: 8, to: 5 });
    const end = step(r.s, w, "move", { from: 6, to: 5 });
    expect(end.s).toMatchObject({ phase: "roll", turn: 1 }); // the turn passes by itself
    ({ s } = step(end.s, w, "undoMode", { undo: "all" }));
    expect((def.view(s, w) as View).undoMode).toBe("all");
  });

  it("turning Roll for me on while it is your roll rolls at once", () => {
    let s = at(board({ 13: 5, 6: 5, 8: 5 }, { 12: 5, 19: 10 }), 1, { cube: { enabled: false, value: 1, owner: null } });
    const b = s.seats[1];
    const r = step(s, b, "options", { autoRoll: true }, fakeCtx([5, 3]));
    expect(r.s).toMatchObject({ phase: "move", turn: 1, dice: [5, 3] });
    expect(r.events.map((e) => e.name)).toEqual(["options", "rolled"]);
  });
});

describe("withdrawing a double (E-034)", () => {
  it("the doubler takes an unanswered double back: the roll is theirs again, the cube as it was", () => {
    let s = at(board({ 13: 5, 6: 5, 8: 5 }, { 12: 5, 19: 10 }), 0);
    const [w, b] = s.seats;
    ({ s } = step(s, w, "double"));
    expect(s.phase).toBe("double");
    expect(refuse(s, b, "withdraw")).toMatch(/no double of yours/);
    const r = step(s, w, "withdraw");
    expect(r.s).toMatchObject({ phase: "roll", turn: 0, cube: { value: 1, owner: null } });
    expect(r.events).toEqual([{ name: "withdrawn", data: { by: 0, value: 2 } }]);
    expect(r.s.stats[0].cubes).toBe(0); // the double doesn't count
    expect(refuse(r.s, w, "withdraw")).toMatch(/no double of yours/);
    expect(refuse(r.s, b, "take")).toMatch(/no double/);
    // and it can double again
    expect(step(r.s, w, "double").s.phase).toBe("double");
  });
});

describe("Roll for me after the cube (E-049)", () => {
  it("rolls after the doubler withdraws a double", () => {
    let s = at(board({ 13: 5, 6: 5, 8: 5 }, { 12: 5, 19: 10 }), 0, { options: [{ undo: "all", autoRoll: true }, { undo: "all", autoRoll: false }] });
    const w = s.seats[0];
    ({ s } = step(s, w, "double"));
    const ctx = fakeCtx();
    const r = step(s, w, "withdraw", undefined, ctx);
    // White could double again, so the roll waits for that, as at the start of a turn (E-032).
    expect(r.s).toMatchObject({ phase: "roll", turn: 0 });
    expect(ctx.timers.get("autoroll")).toBe(AUTO_ROLL_MS);
  });

  it("rolls for the doubler after the turn timer took the double", () => {
    const s = at(board({ 13: 5, 6: 5, 8: 5 }, { 12: 5, 19: 10 }), 0, { phase: "double", turnMs: 30_000, options: [{ undo: "all", autoRoll: true }, { undo: "all", autoRoll: false }] });
    const r = def.onTimer!(s, "turn", fakeCtx([5, 2]) as never) as { state: State; events: { name: string; data?: unknown }[] };
    expect(r.state).toMatchObject({ phase: "move", turn: 0, dice: [5, 2], cube: { value: 2, owner: 1 } });
    expect(r.events.map((e) => e.name)).toEqual(["timeout", "took", "rolled"]);
    expect(r.events.at(-1)!.data).toMatchObject({ auto: true });
  });
});

describe("on the runtime", () => {
  it("a whole match of AI players finishes and replays exactly, with a move list", async () => {
    const game = await loadGame("backgammon");
    const { rt, clock } = start(game, 2, { matchLength: 3 }, 5, { seats: seats(2, "ai"), aiOptions: { 0: { level: "average" }, 1: { level: "beginner" } } });
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 6000 && !rt.over; k++) {
      const st = rt.state as State;
      const who = st.phase === "double" ? st.seats[st.turn ^ 1] : st.phase === "roll" || st.phase === "move" ? st.seats[st.turn] : null;
      const intent = who === null ? null : rt.aiIntent(who, rng);
      if (intent) expect(rt.submit(who!, intent, "ai")).toEqual({ ok: true });
      else clock.advance(); // the pause between games, or a turn with no move
    }
    expect(rt.over).toBe(true);
    expect(replaysExactly(game, rt)).toBe(true);
    const st = rt.state as State;
    expect(Math.max(...st.match.score)).toBe(3);
    // Every turn of the last game is in the list, in notation.
    expect(st.plays.length).toBeGreaterThan(5);
    // One token per checker path ("13/8*", "6/off(2)"); token by token, so the pattern cannot backtrack (CodeQL js/redos).
    for (const p of st.plays) {
      if (p.text === "(no move)") continue;
      for (const tok of p.text.split(" ")) expect(tok).toMatch(/^(bar|\d+)(\/(\d+|off)\*?)+(\(\d\))?$/);
    }
  });

  it("describes steps for the Game Viewer", () => {
    let { s } = newMatch({}, [3, 1]);
    const w = s.seats[0];
    const before = s;
    ({ s } = step(s, w, "move", { from: 8, to: 5 }));
    const d = def.describe!({ kind: "intent", seat: w, intent: { name: "move", payload: { from: 8, to: 5 } }, accepted: true, events: [], names: {}, before, after: s } as never);
    expect(d).toMatchObject({ text: "moves 8/5", columns: { dice: "3-1", score: "0–0" } });
  });
});

describe("the cube's chances (E-038)", () => {
  it("nobody doubles on their second turn: after every opening move and every reply", () => {
    // Uncalibrated, 98 of these 315 positions were doubled and 40 of those passed: a game decided after two rolls.
    const cube = { need: [7, 7] as [number, number], value: 1, freeDrop: false };
    const doubled: string[] = [];
    for (let a = 2; a <= 6; a++)
      for (let b = 1; b < a; b++) {
        const opening = absolute(choosePlay(persp(startBoard(), 0), [a, b], "average", () => 0.5).play.pos, 0);
        for (const r of ROLLS) {
          const reply = choosePlay(persp(opening, 1), diceOf(r.a, r.b), "average", () => 0.5).play;
          const white = persp(absolute(reply.pos, 1), 0); // White to roll, their second turn
          if (shouldDouble(white, "average", cube)) doubled.push(`${a}-${b} then ${r.a}-${r.b}`);
        }
      }
    expect(doubled).toEqual([]);
  });
});
