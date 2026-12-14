// Copper Pipes (E-085, E-086): the board and fittings, how fronts follow the pipes (waiting, venting at the rim,
// bursting in a pipe and at a port, sealing in the Boiler), placing and refusing, the pile and hands to the end,
// scoring and survival, teams, privacy, the turn timer, seats changing hands, the awards, and whole games that replay
// exactly. Everything runs on games-service's own runtime (tests/harness.ts).
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { frontScore, sideScore, TEAMS_OFF, utilization, type State } from "../games/copper-pipes/rules.ts";
import {
  BOILER,
  CELLS,
  cellAt,
  inlets,
  isRim,
  kindOf,
  MATCHINGS,
  NEIGHBOURS,
  opp,
  resolve,
  RIM_PORTS,
  ROTATED,
  TILE_COUNT,
  crossings,
  type Board,
  type FrontPos,
} from "../games/copper-pipes/pipes.ts";
import { loadGame, replaysExactly, start as startGame, type Game } from "./harness.ts";
import { seatEdges } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module of the game, with no types
import * as ui from "../games/copper-pipes/assets/geometry.js";

let game: Game;
/**
 * A game begun as the table begins it (E-098): with people at the table the board picks the first player in playing
 * order and presses Start (its pick and start timers fired early, as the board does), so these tests start as before.
 */
function start(...a: Parameters<typeof startGame>) {
  const r = startGame(...a);
  const s = r.state();
  if (s.phase === "starter") {
    r.rt.skipTimer(`pick${s.order[0]}`);
    r.rt.skipTimer("start");
  }
  return r;
}
beforeAll(async () => {
  game = await loadGame("copper-pipes");
});

/** The matching index of a fitting given as pairs of sides. */
function matching(pairs: [number, number][]): number {
  const m = [0, 0, 0, 0, 0, 0];
  for (const [a, b] of pairs) {
    m[a] = b;
    m[b] = a;
  }
  const i = MATCHINGS.findIndex((x) => x.join("") === m.join(""));
  if (i < 0) throw new Error(`not a matching: ${JSON.stringify(pairs)}`);
  return i;
}
/** A placed fitting with that matching (kind k turned 0 is matching k). */
const fit = (pairs: [number, number][], seat = 0) => ({ id: matching(pairs) * 4, rot: 0, seat });
const empty = (): Board => Array.from({ length: CELLS.length }, () => null);
const run = (cell: number, side: number): FrontPos => ({ cell, side, status: "running" });
/** Any pairs for the other four sides, given one pair. */
function withPair(a: number, b: number): [number, number][] {
  const rest = [0, 1, 2, 3, 4, 5].filter((x) => x !== a && x !== b);
  return [
    [a, b],
    [rest[0], rest[1]],
    [rest[2], rest[3]],
  ];
}

describe("the board and the fittings", () => {
  it("has 61 cells with the Boiler in the middle, 54 ports on the rim", () => {
    expect(CELLS).toHaveLength(61);
    expect(CELLS[BOILER]).toEqual([0, 0]);
    expect(new Set(CELLS.map((c) => c.join())).size).toBe(61);
    expect(RIM_PORTS).toHaveLength(54);
    expect(CELLS.filter((_, i) => isRim(i))).toHaveLength(24);
    // Neighbours are mutual, on opposite sides.
    CELLS.forEach((_, c) => NEIGHBOURS[c].forEach((n, d) => n >= 0 && expect(NEIGHBOURS[n][opp(d)]).toBe(c)));
  });

  it("has all 15 matchings, four of each: 60 fittings, one for each open cell", () => {
    expect(MATCHINGS).toHaveLength(15);
    expect(TILE_COUNT).toBe(60);
    expect(TILE_COUNT).toBe(CELLS.length - 1);
    for (const m of MATCHINGS) for (let a = 0; a < 6; a++) expect(m[m[a]]).toBe(a);
    // Turning gives five shapes: the straight one, two kinds of three bends, and two of six.
    const shapes = new Set(ROTATED.map((r) => [...new Set(r)].sort((a, b) => a - b).join()));
    expect([...shapes].map((s) => s.split(",").length).sort()).toEqual([1, 2, 3, 3, 6]);
    expect(crossings(MATCHINGS[matching([[0, 3], [1, 4], [2, 5]])])).toBe(3);
    expect(crossings(MATCHINGS[matching([[0, 1], [2, 3], [4, 5]])])).toBe(0);
  });

  it("spaces the inlets evenly around the rim, on distinct ports", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const ports = inlets(n, 90);
      expect(new Set(ports.map((p) => `${p.cell}:${p.side}`)).size).toBe(n);
      for (const p of ports) expect(NEIGHBOURS[p.cell][p.side]).toBe(-1);
    }
    // Two fronts start opposite each other.
    const [a, b] = inlets(2, 90);
    expect(CELLS[a.cell].map((x) => -x)).toEqual(CELLS[b.cell].map((x) => x || 0));
  });
});

describe("the board's and phone's copy of the geometry (assets/geometry.js)", () => {
  it("is the rules' own: cells, neighbours, matchings and turned fittings", () => {
    expect(ui.CELLS).toEqual(CELLS.map((c) => [...c]));
    expect(ui.NEIGHBOURS).toEqual(NEIGHBOURS.map((n) => [...n]));
    expect(ui.MATCHINGS).toEqual(MATCHINGS.map((m) => [...m]));
    for (let id = 0; id < 60; id++)
      for (let rot = 0; rot < 6; rot++) expect(ui.matchingFor(id, rot)).toEqual([...MATCHINGS[ROTATED[kindOf(id)][rot]]]);
  });

  it("draws every fitting as SVG with three pipes", () => {
    for (const m of ui.MATCHINGS) {
      const svg = ui.fittingSVG(m, 50);
      expect(svg.match(/class="cp-pipe"/g)).toHaveLength(3);
      expect(svg).not.toMatch(/NaN/);
    }
  });
});

describe("following the pipes", () => {
  it("a front passes through a fitting and waits at the next empty cell", () => {
    const c = cellAt(0, 2);
    const board = empty();
    board[c] = fit([[3, 0], [1, 4], [2, 5]]);
    const r = resolve(board, [run(c, 3)], c);
    expect(r.fronts[0]).toEqual({ cell: cellAt(1, 2), side: 3, status: "running" });
    expect(r.moves[0]).toMatchObject({ path: [[c, 3, 0]], end: "running" });
  });

  it("follows several fittings in one move, and vents at the rim", () => {
    const a = cellAt(0, 2),
      b = cellAt(1, 2),
      rim = cellAt(2, 2);
    const board = empty();
    board[a] = fit([[3, 0], [1, 4], [2, 5]]);
    board[b] = fit([[3, 0], [1, 4], [2, 5]]);
    board[rim] = fit(withPair(3, 1));
    expect(isRim(rim)).toBe(true);
    expect(NEIGHBOURS[rim][1]).toBe(-1);
    const r = resolve(board, [run(a, 3)], a);
    expect(r.fronts[0].status).toBe("vented");
    expect(r.moves[0].path.map((s) => s[0])).toEqual([a, b, rim]);
  });

  it("is sealed in the Boiler", () => {
    const c = cellAt(-1, 0); // west of the Boiler
    const board = empty();
    board[c] = fit(withPair(3, 0));
    const r = resolve(board, [run(c, 3)], c);
    expect(r.fronts[0]).toMatchObject({ cell: BOILER, status: "sealed" });
    expect(r.moves[0].path).toHaveLength(1);
  });

  it("two fronts in the same pipe from both ends burst", () => {
    const c = cellAt(1, 1);
    const board = empty();
    board[c] = fit(withPair(2, 4));
    const r = resolve(board, [run(c, 2), run(c, 4), run(cellAt(-2, 0), 3)], c);
    expect(r.fronts.map((f) => f.status)).toEqual(["burst", "burst", "running"]);
    expect(r.moves.find((m) => m.front === 0)).toMatchObject({ end: "burst", with: 1 });
  });

  it("two fronts that meet at a port on the way burst", () => {
    // X with Y east of it and W south-east of it: A goes X→Y→W and B goes X→W→Y; they meet between Y and W.
    const x = cellAt(0, -3),
      y = cellAt(1, -3),
      w = cellAt(0, -2);
    expect([NEIGHBOURS[x][0], NEIGHBOURS[x][1], NEIGHBOURS[y][2]]).toEqual([y, w, w]);
    const board = empty();
    board[x] = fit([[3, 0], [4, 1], [2, 5]]);
    board[y] = fit([[3, 2], [0, 1], [4, 5]]);
    board[w] = fit([[4, 5], [0, 1], [2, 3]]);
    const r = resolve(board, [run(x, 3), run(x, 4)], x);
    expect(r.fronts.map((f) => f.status)).toEqual(["burst", "burst"]);
    expect(r.moves.map((m) => m.path.length)).toEqual([2, 2]);
  });

  it("moves only the fronts at the cell that got a fitting; two fronts at one cell may both go on", () => {
    const c = cellAt(0, 1);
    const board = empty();
    board[c] = fit([[0, 3], [1, 4], [2, 5]]);
    const other = run(cellAt(2, -2), 1);
    const r = resolve(board, [run(c, 3), run(c, 1), other], c);
    expect(r.fronts[0]).toMatchObject({ cell: cellAt(1, 1), status: "running" });
    expect(r.fronts[1]).toMatchObject({ cell: BOILER, status: "sealed" });
    expect(r.fronts[2]).toEqual(other);
  });
});

// ---------- the rules on the runtime ----------

const quiet = { turnSeconds: 0 };
const aiOpts = (n: number, level = "normal") => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level, character: ["cautious", "longpipe", "boiler", "saboteur"][i % 4] }]));
function playOut(rt: any, seed = 1) {
  const rng = createRng(seed);
  for (let g = 0; !rt.over && g < 200; g++) {
    const st = rt.state as State;
    const m = rt.aiIntent(st.turn, rng);
    if (!m) throw new Error("no move");
    const r = rt.submit(st.turn, m, "ai");
    if (!r.ok) throw new Error(r.reason);
  }
}
/** Every fitting is in exactly one place: the board, a hand or the pile. */
function accounted(s: State) {
  const all = [...s.board.filter(Boolean).map((p) => p!.id), ...s.pile, ...s.order.flatMap((x) => s.players[x].hand)];
  expect(all.length).toBe(TILE_COUNT);
  expect(new Set(all).size).toBe(TILE_COUNT);
}

describe("setting up", () => {
  it("deals three fittings each, puts every front at its own inlet, and starts with the first seat in playing order", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { state } = start(game, n, quiet, n);
      const s: State = state();
      expect(s.order).toHaveLength(n);
      for (const x of s.order) expect(s.players[x].hand).toHaveLength(3);
      expect(s.pile).toHaveLength(60 - 3 * n);
      accounted(s);
      const ports = s.order.map((x) => `${s.fronts[x].cell}:${s.fronts[x].side}`);
      expect(new Set(ports).size).toBe(n);
      expect(s.turn).toBe(s.order[0]);
    }
  });

  it("shuffles from the game's seed: the same seed deals the same, another seed differently", () => {
    const a = start(game, 4, quiet, 7).state().pile;
    expect(start(game, 4, quiet, 7).state().pile).toEqual(a);
    expect(start(game, 4, quiet, 8).state().pile).not.toEqual(a);
  });

  it("forms teams of partners opposite in playing order with 4, 6 or 8 players only", () => {
    for (const n of [4, 6, 8]) {
      const s: State = start(game, n, { ...quiet, teams: true }).state();
      expect(s.teams).toBe(true);
      s.order.forEach((x, i) => expect(s.players[x].team).toBe(s.players[s.order[(i + n / 2) % n]].team));
      expect(new Set(s.order.map((x) => s.players[x].team)).size).toBe(n / 2);
    }
    for (const n of [2, 3, 5]) expect(start(game, n, { ...quiet, teams: true }).state().teams).toBe(false);
  });

  it("plays clockwise round the table as the board shows it, each front's inlet by its player, partners opposite (E-109)", () => {
    // The seat plates' places (games-service's seatPositions): clockwise on the picture is increasing angle (y down).
    const angleOf = (x: number, y: number) => ((Math.atan2(y - 540, x - 960) * 180) / Math.PI + 360) % 360;
    const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    expect(start(game, 4, quiet).state().order).toEqual([0, 1, 2, 3]); // south, west, north, east
    expect(start(game, 8, quiet).state().order).toEqual([2, 1, 0, 7, 5, 4, 3, 6]); // the south edge right to left first
    expect(start(game, 6, quiet).state().order).toEqual([1, 0, 5, 3, 2, 4]);
    for (const n of [2, 3, 4, 5, 6, 7, 8])
      for (const teams of [false, true]) {
        const layout = (n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as 2 | 4 | 6 | 8;
        const pos = seatPositions(seatEdges(layout));
        const s: State = start(game, n, { ...quiet, teams }).state();
        const ang = s.order.map((x) => angleOf(pos[x].x, pos[x].y));
        // Each next player is further round clockwise (less than a full turn in all).
        let total = 0;
        for (let i = 1; i < n; i++) total += (ang[i] - ang[i - 1] + 360) % 360;
        expect(total, `${n} players`).toBeLessThan(360);
        // Each front's inlet sits on the rim towards its player.
        s.order.forEach((x, i) => {
          const [cx, cy] = ui.cellXY(s.fronts[x].cell, 52), [px, py] = ui.portXY(s.fronts[x].side, 52);
          expect(gap(angleOf(960 + cx + px, 540 + cy + py), ang[i]), `${n} players, seat ${x}`).toBeLessThan(60);
        });
        if (s.teams) s.order.forEach((x, i) => expect(gap(ang[i], ang[(i + n / 2) % n]), `${n} players: partners opposite`).toBeGreaterThan(100));
      }
  });

  it("plays one player always for points", () => {
    expect(start(game, 1, { mode: "survival" }).state().mode).toBe("scoring");
  });
});

describe("placing a fitting", () => {
  it("places on the cell the front faces, moves it, and the player draws one", () => {
    const { rt, state } = start(game, 2, quiet, 3);
    const s: State = state();
    const seat = s.turn;
    const id = s.players[seat].hand[0];
    const cell = s.fronts[seat].cell;
    expect(rt.submit(seat, { name: "place", payload: { id, rot: 2, move: 0 } }, "human")).toEqual({ ok: true });
    const t: State = state();
    expect(t.board[cell]).toEqual({ id, rot: 2, seat });
    expect(t.moveNo).toBe(1);
    expect(t.fronts[seat].len).toBeGreaterThanOrEqual(1);
    if (t.fronts[seat].status === "running") expect(t.players[seat].hand).toHaveLength(3);
    expect(t.turn).toBe(t.fronts[s.order[1]].status === "running" ? s.order[1] : seat);
    accounted(t);
  });

  it("refuses a move out of turn, a fitting not in the hand, a bad position or a stale board, leaving the state as it was", () => {
    const { rt, state } = start(game, 3, quiet, 5);
    const s: State = state();
    const before = JSON.stringify(s);
    const other = s.order[1];
    const tries: [number, unknown, RegExp][] = [
      [other, { id: s.players[other].hand[0], rot: 0 }, /Wait for your turn/],
      [s.turn, { id: s.players[other].hand[0], rot: 0 }, /not in your hand/],
      [s.turn, { id: s.players[s.turn].hand[0], rot: 6 }, /six positions/],
      [s.turn, { id: s.players[s.turn].hand[0], rot: 1.5 }, /six positions/],
      [s.turn, { id: "3", rot: 0 }, /not in your hand/],
      [s.turn, { id: s.players[s.turn].hand[0], rot: 0, move: 4 }, /board changed/],
      [s.turn, null, /not in your hand/],
    ];
    for (const [seat, payload, why] of tries) {
      const r = rt.submit(seat, { name: "place", payload: payload as any }, "human") as any;
      expect(r.ok).toBe(false);
      expect(r.reason).toMatch(why);
      expect(JSON.stringify(state())).toBe(before);
    }
    expect((rt.submit(s.turn, { name: "dance", payload: null }, "human") as any).ok).toBe(false);
    expect(JSON.stringify(state())).toBe(before);
  });

  it("a front put out of play returns its fittings to the pile, and its player takes no more turns", () => {
    const { rt, state } = start(game, 2, quiet, 9);
    const s: State = state();
    const seat = s.turn;
    // Find a fitting and position that vents at once (back out at the rim).
    const view: any = rt.view(seat);
    const out = view.previews.find((p: any) => p.moves.find((m: any) => m.seat === seat)?.end === "vented");
    expect(out).toBeTruthy();
    rt.submit(seat, { name: "place", payload: { id: out.id, rot: out.rot } }, "human");
    const t: State = state();
    expect(t.fronts[seat]).toMatchObject({ status: "vented", outAt: 1 });
    expect(t.players[seat].hand).toEqual([]);
    expect(t.pile).toHaveLength(60 - 6 + 2);
    accounted(t);
    // Scoring goes on until the other front is out too; the turn stays with it.
    expect(t.phase).toBe("playing");
    expect(t.turn).toBe(s.order[1]);
    playOut(rt);
    expect(state().fronts[s.order[1]].status).not.toBe("running");
  });

  it("when the pile runs out hands shrink; a player without a fitting is passed; the game ends when nobody running can place", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { rt, state } = start(game, 8, quiet, seed, { aiOptions: aiOpts(8) });
      playOut(rt, seed);
      const s: State = state();
      expect(rt.over).toBeTruthy();
      const live = s.order.filter((x) => s.fronts[x].status === "running");
      if (s.ending === "noFittings") expect(live.every((x) => s.players[x].hand.length === 0)).toBe(true);
      else expect(live).toHaveLength(0);
      expect(s.board.filter(Boolean).length).toBe(s.moveNo);
    }
  });
});

describe("scoring and the end", () => {
  it("scores the pipe's length, doubled in the Boiler, half lost (rounded down) in a burst", () => {
    expect(frontScore({ len: 9, status: "vented" })).toBe(9);
    expect(frontScore({ len: 9, status: "running" })).toBe(9);
    expect(frontScore({ len: 9, status: "sealed" })).toBe(18);
    expect(frontScore({ len: 9, status: "burst" })).toBe(5);
    expect(frontScore({ len: 1, status: "burst" })).toBe(1);
  });

  it("ends when no front runs; the highest score wins, and everyone who shares it wins too (E-094)", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { rt, state } = start(game, 4, quiet, seed, { aiOptions: aiOpts(4) });
      playOut(rt, seed);
      const s: State = state();
      const best = Math.max(...s.order.map((x) => frontScore(s.fronts[x])));
      for (const w of s.winners) expect(frontScore(s.fronts[w])).toBe(best);
      const tied = s.order.filter((x) => frontScore(s.fronts[x]) === best);
      expect(s.winners.sort()).toEqual(tied.sort());
      const sum: any = game.def.isOver(s);
      expect(sum.text).toMatch(/wins? with \d+ points?/);
      expect(sum.table.columns[0]).toBe("Player");
    }
  });

  it("Last front running: ends when one front is left, which wins; if the last ones go out together they share", () => {
    let lastRunning = 0,
      allOut = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { rt, state } = start(game, 3, { ...quiet, mode: "survival" }, seed, { aiOptions: aiOpts(3) });
      playOut(rt, seed);
      const s: State = state();
      const live = s.order.filter((x) => s.fronts[x].status === "running");
      if (s.ending === "lastRunning") {
        lastRunning++;
        expect(live).toHaveLength(1);
        expect(s.winners).toEqual(live);
      } else if (s.ending === "allOut") {
        allOut++;
        const lastOut = Math.max(...s.order.map((x) => s.fronts[x].outAt!));
        expect(s.winners.sort()).toEqual(s.order.filter((x) => s.fronts[x].outAt === lastOut).sort());
      }
    }
    expect(lastRunning).toBeGreaterThan(0);
    expect(lastRunning + allOut).toBeGreaterThan(30);
  });

  it("teams score together and win together; in survival a team wins with one front left", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { rt, state } = start(game, 4, { ...quiet, teams: true }, seed, { aiOptions: aiOpts(4) });
      playOut(rt, seed);
      const s: State = state();
      const [a, b] = [s.order[0], s.order[2]];
      expect(sideScore(s, a)).toBe(frontScore(s.fronts[a]) + frontScore(s.fronts[b]));
      expect(s.winners.length % 2).toBe(0);
      for (const w of s.winners) expect(s.winners).toContain(s.order[(s.order.indexOf(w) + 2) % 4]);
      expect((game.def.isOver(s) as any).table.columns).toContain("Team");
    }
    for (let seed = 1; seed <= 10; seed++) {
      const { rt, state } = start(game, 4, { ...quiet, teams: true, mode: "survival" }, seed, { aiOptions: aiOpts(4) });
      playOut(rt, seed);
      const s: State = state();
      const live = s.order.filter((x) => s.fronts[x].status === "running");
      expect(new Set(live.map((x) => s.players[x].team)).size).toBeLessThanOrEqual(s.ending === "noFittings" ? 2 : 1);
    }
  });
});

describe("privacy", () => {
  it("a phone sees its own fittings only, and the board sees no hand and not the pile's order", () => {
    const { rt, state } = start(game, 4, quiet, 11);
    const s: State = state();
    for (const seat of s.order) {
      const v: any = rt.view(seat);
      expect(v.hand).toEqual(s.players[seat].hand);
      expect(Object.keys(v)).not.toContain("players");
      expect(v.pile).toBe(s.pile.length);
      // The view is the same whatever the others hold: swap their hands with the pile's fittings.
      const swapped = structuredClone(s);
      let k = 0;
      for (const x of s.order) if (x !== seat) swapped.players[x].hand = swapped.players[x].hand.map(() => s.pile[k++]);
      expect(game.def.view(swapped, seat)).toEqual(v);
    }
    const board: any = rt.boardView();
    expect(board.hand).toBeUndefined();
    expect(typeof board.pile).toBe("number");
    const swapped = structuredClone(s);
    swapped.players[s.order[0]].hand = s.pile.slice(0, 3);
    expect(game.def.boardView(swapped)).toEqual(board);
  });

  it("previews for every running player's own fittings, also before their turn (E-102), and none on the board", () => {
    const { rt, state } = start(game, 3, quiet, 2);
    const s: State = state();
    for (const x of s.order) {
      const v: any = rt.view(x);
      expect(v.myTurn).toBe(x === s.turn);
      expect(v.previews).toHaveLength(18);
      for (const p of v.previews) expect(s.players[x].hand).toContain(p.id);
    }
    expect((rt.boardView() as any).previews).toBeUndefined();
  });
});

describe("the table", () => {
  it("places for a slow player when the turn's time runs out", () => {
    const { rt, state, clock } = start(game, 2, { turnSeconds: 10 }, 4);
    const seat = state().turn;
    clock.advance();
    expect(state().moveNo).toBe(1);
    expect(state().board[state().last.cell].seat).toBe(seat);
    expect(rt).toBeTruthy();
  });

  it("keeps the hand and front when another player takes the seat, and uses the new name", () => {
    const { state } = start(game, 3, quiet);
    const s: State = state();
    const r: any = game.def.onSeatChanged!(s, { seat: 1, playerId: "x", name: "Zoe", kind: "human" } as any, {} as any);
    expect(r.state.players[1]).toMatchObject({ name: "Zoe", hand: s.players[1].hand });
    expect(r.state.fronts[1]).toEqual(s.fronts[1]);
  });
});

describe("whole games", () => {
  it("finish and replay exactly at every player count, in both modes and with teams", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8])
      for (const mode of ["scoring", "survival"])
        for (const teams of n >= 4 && n % 2 === 0 ? [false, true] : [false]) {
          const { rt, state } = start(game, n, { ...quiet, mode, teams }, n * 31 + (teams ? 7 : 0), { aiOptions: aiOpts(n, n % 2 ? "hard" : "easy") });
          playOut(rt, n);
          expect(rt.over, `${n} ${mode} ${teams}`).toBeTruthy();
          expect(replaysExactly(game, rt)).toBe(true);
          accounted(state());
        }
  });

  it("ends with awards: at least 12 kinds with unique ids, none a platform id, each with an icon, title and blurb", () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { rt } = start(game, seed % 2 ? 4 : 8, { ...quiet, teams: seed % 4 === 0 }, seed, { aiOptions: aiOpts(seed % 2 ? 4 : 8) });
      playOut(rt, seed);
      const awards = (game.def.isOver(rt.state) as any).awards as any[];
      const here = awards.map((a) => a.id);
      expect(new Set(here).size).toBe(here.length);
      for (const a of awards) {
        expect(a.icon && a.title && a.blurb).toBeTruthy();
        expect(a.seats.length).toBeGreaterThan(0);
        ids.add(a.id);
      }
    }
    expect(ids.has("quick-draw") || ids.has("deep-thinker")).toBe(false);
    expect(ids.size).toBeGreaterThanOrEqual(12);
  });

  it("kinds of fittings: ids map to 15 kinds, four each", () => {
    const kinds = Array.from({ length: 60 }, (_, i) => kindOf(i));
    for (let k = 0; k < 15; k++) expect(kinds.filter((x) => x === k)).toHaveLength(4);
  });
});

describe("teams on the phone and the board (E-092)", () => {
  it("each phone names its partner, and partners share a team mark that no other team has, at 4, 6 and 8 players", () => {
    for (const n of [4, 6, 8]) {
      const { rt, state } = start(game, n, { ...quiet, teams: true });
      const s: State = state();
      const b: any = rt.boardView();
      expect(b.notice).toBe("");
      const marks = s.order.map((x) => b.teamMark[x]);
      expect(new Set(marks).size).toBe(n / 2);
      expect([...new Set(marks)].sort()).toEqual(["A", "B", "C", "D"].slice(0, n / 2));
      s.order.forEach((x, i) => {
        const partner = s.order[(i + n / 2) % n];
        const v: any = rt.view(x);
        expect(v.partner).toBe(partner);
        expect(v.names[v.partner]).toBe(s.players[partner].name);
        expect(b.teamMark[x]).toBe(b.teamMark[partner]);
      });
    }
  });

  it("without teams there is no partner and no team mark", () => {
    const { rt } = start(game, 4, quiet);
    expect((rt.view(0) as any).partner).toBeNull();
    expect((rt.boardView() as any).teamMark).toEqual({});
  });

  it("with Teams ticked and 1, 2, 3, 5 or 7 players, everyone plays alone and the board and phones are told", () => {
    for (const n of [1, 2, 3, 5, 7]) {
      const { rt, state } = start(game, n, { ...quiet, teams: true });
      const s: State = state();
      expect(s.teams).toBe(false);
      expect(new Set(s.order.map((x) => s.players[x].team)).size).toBe(n);
      expect((rt.boardView() as any).notice).toBe(TEAMS_OFF);
      expect((rt.view(s.order[0]) as any).notice).toBe(TEAMS_OFF);
      expect((rt.view(s.order[0]) as any).partner).toBeNull();
    }
    // Not ticked: nothing to say.
    expect((start(game, 7, quiet).rt.boardView() as any).notice).toBe("");
    expect(TEAMS_OFF).toBe("Teams need 4, 6 or 8 players: everyone plays alone");
  });

  it("the result table names each player's team mark and the team's points", () => {
    const { rt, state } = start(game, 4, { ...quiet, teams: true }, 3, { aiOptions: aiOpts(4) });
    playOut(rt, 3);
    const t: any = (game.def.isOver(state()) as any).table;
    expect(t.columns.slice(0, 3)).toEqual(["Player", "Team", "Team points"]);
    for (const row of t.rows) expect(["A", "B"]).toContain(row[1]);
  });
});

describe("utilization at the end (E-111)", () => {
  it("counts each used pipe of the placed fittings once, from every front, over three pipes per fitting", () => {
    const fit = { id: 0, rot: 0 };
    const board: any[] = Array.from({ length: 61 }, () => null);
    for (const c of [5, 6, 7, 8]) board[c] = fit; // four fittings: twelve pipes
    const s = {
      board,
      order: [0, 1],
      fronts: {
        // Front 0 passes two pipes of cell 5 and one of cell 6; front 1 passes cell 6's pipe again (the other way round)
        // and one of cell 7; cell 3 has no fitting (a stray segment is not counted).
        0: { trail: [[5, 0, 3], [5, 1, 4], [6, 2, 5]] },
        1: { trail: [[6, 5, 2], [7, 0, 1], [3, 0, 3]] },
      },
    } as any;
    expect(utilization(s)).toBe(33.3); // 4 of 12
    s.fronts[1].trail.push([8, 0, 3], [8, 1, 2], [8, 4, 5], [7, 2, 3]);
    expect(utilization(s)).toBe(66.7); // 8 of 12
    expect(utilization({ ...s, board: Array(61).fill(null) })).toBeNull();
  });

  it("is in the board view at the end only, the same after replay, and changes no score or winner", () => {
    const { rt, state } = start(game, 4, quiet, 9, { aiOptions: aiOpts(4, "normal") });
    expect((rt.boardView() as any).utilization).toBeNull();
    playOut(rt, 4);
    const v: any = rt.boardView();
    expect(v.utilization).toBeGreaterThan(0);
    expect(v.utilization).toBeLessThan(100);
    expect(v.utilization).toBe(utilization(state()));
    expect(Math.round(v.utilization * 10)).toBe(v.utilization * 10);
    // Replayed from the log: the same final state, so the same value.
    expect(replaysExactly(game, rt)).toBe(true);
    const again = start(game, 4, quiet, 9, { aiOptions: aiOpts(4, "normal") });
    playOut(again.rt, 4);
    expect((again.rt.boardView() as any).utilization).toBe(v.utilization);
  });

  it("stays between 0 and 100 over simulated games: used pipes over three per fitting placed, one decimal", () => {
    let games = 0;
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8])
      for (const mode of ["scoring", "survival"])
        for (const boiler of [true, false])
          for (const seed of [1, 2, 3]) {
            const { rt, state } = start(game, n, { ...quiet, mode, boiler }, seed * 101 + n, { aiOptions: aiOpts(n, ["easy", "normal", "hard"][seed % 3]) });
            playOut(rt, seed + n);
            const s: State = state();
            const u = (rt.boardView() as any).utilization;
            const placed = s.board.filter(Boolean).length;
            expect(u, `${n} ${mode} ${boiler} ${seed}`).toBeGreaterThanOrEqual(0);
            expect(u).toBeLessThanOrEqual(100);
            expect(Math.round(u * 10)).toBe(u * 10);
            // The formula itself: distinct used pipes of placed fittings ÷ (placed × 3) × 100.
            const used = new Set(s.order.flatMap((x) => s.fronts[x].trail.filter(([c]) => s.board[c]).map(([c, a, b]) => `${c}:${Math.min(a, b)}-${Math.max(a, b)}`)));
            expect(u).toBe(Math.round((1000 * used.size) / (3 * placed)) / 10);
            games++;
          }
    expect(games).toBe(96);
  });
});
