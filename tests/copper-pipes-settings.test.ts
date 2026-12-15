// Copper Pipes after Klaus's third round (E-094, E-095): shared wins on a tie (also with teams and in Last front
// running), the settings *Fittings in each hand* (3 or 2) and *Boiler in the middle* (on or off), the rule behind a
// short hand (the pile is empty), and that the board and phone draw every player in the colour they chose.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { frontScore, sideScore, winnersOf, type State } from "../games/copper-pipes/rules.ts";
import { BOILER, cellAt, MATCHINGS, resolve, type Board, type FrontPos } from "../games/copper-pipes/pipes.ts";
import { loadGame, replaysExactly, start as startGame, type Game } from "./harness.ts";
import { playGame } from "../scripts/pipes-sim.ts";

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

const quiet = { turnSeconds: 0 };
const CHARS = ["cautious", "longpipe", "boiler", "saboteur"];
const aiOpts = (n: number, level = "normal") => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level, character: CHARS[i % 4] }]));
function playOut(rt: any, seed = 1, check?: (s: State) => void) {
  const rng = createRng(seed);
  for (let g = 0; !rt.over && g < 200; g++) {
    const st = rt.state as State;
    check?.(st);
    const m = rt.aiIntent(st.turn, rng);
    if (!m) throw new Error("no move");
    const r = rt.submit(st.turn, m, "ai");
    if (!r.ok) throw new Error(r.reason);
  }
  check?.(rt.state);
}
/** A finished game's state with the given fronts' lengths and ends (to make ties on purpose). */
function ended(n: number, settings: Record<string, unknown>, fronts: [number, FrontPos["status"]][]): State {
  const { rt, state } = start(game, n, { ...quiet, ...settings }, 5, { aiOptions: aiOpts(n) });
  playOut(rt, 5);
  const s: State = structuredClone(state());
  s.order.forEach((x, i) => {
    const [len, status] = fronts[i];
    s.fronts[x] = { ...s.fronts[x], len, status, outAt: status === "running" ? null : 10 + i };
  });
  return s;
}

describe("a tie: everyone with the highest score wins (E-094)", () => {
  it("two or three players level at the top all win, and the result says so", () => {
    const s = ended(4, {}, [[12, "vented"], [12, "running"], [9, "vented"], [5, "burst"]]);
    s.winners = winnersOf(s, []);
    expect(s.winners).toEqual([s.order[0], s.order[1]]);
    const sum: any = game.def.isOver({ ...s, phase: "over" });
    const nm = (x: number) => s.players[x].name;
    expect(sum.text).toMatch(new RegExp(`^${nm(s.order[0])} and ${nm(s.order[1])} win with 12 points after`));
    expect(sum.highlights.winners).toEqual([nm(s.order[0]), nm(s.order[1])]);
    const t = ended(4, {}, [[8, "sealed"], [16, "vented"], [16, "running"], [3, "vented"]]);
    t.winners = winnersOf(t, []);
    expect(t.winners).toEqual(t.order.slice(0, 3));
    const [a, b, c] = t.order.map((x) => t.players[x].name);
    expect((game.def.isOver({ ...t, phase: "over" }) as any).text).toMatch(new RegExp(`^${a}, ${b} and ${c} win with 16 points`));
  });

  it("before E-094 a tie went to who stayed in play longer; now the front that went out first shares the win", () => {
    const s = ended(2, {}, [[10, "vented"], [10, "running"]]);
    expect(frontScore(s.fronts[s.order[0]])).toBe(frontScore(s.fronts[s.order[1]]));
    expect(winnersOf(s, [s.order[1]])).toEqual(s.order);
  });

  it("with teams, two teams level at the top both win (all four partners)", () => {
    const s = ended(4, { teams: true }, [[10, "vented"], [6, "vented"], [4, "vented"], [8, "vented"]]);
    expect(sideScore(s, s.order[0])).toBe(sideScore(s, s.order[1]));
    s.winners = winnersOf(s, []);
    expect(s.winners.sort()).toEqual([...s.order].sort());
    expect((game.def.isOver({ ...s, phase: "over" }) as any).text).toMatch(/^\w+, \w+, \w+ and \w+ win with 14 points/);
  });

  it("in Last front running, fronts that go out together last share the win (with and without teams)", () => {
    const s = ended(3, { mode: "survival" }, [[3, "vented"], [5, "burst"], [5, "burst"]]);
    s.fronts[s.order[1]].outAt = s.fronts[s.order[2]].outAt = 30;
    expect(winnersOf(s, [])).toEqual([s.order[1], s.order[2]]);
    s.winners = winnersOf(s, []);
    const [b, c] = [s.order[1], s.order[2]].map((x) => s.players[x].name);
    expect((game.def.isOver({ ...s, phase: "over", ending: "allOut" }) as any).text).toMatch(new RegExp(`${b} and ${c} lasted longest and win`));
  });

  it("whole games: the winners are exactly the sides with the best score, and awards and statistics take several winners", () => {
    let shared = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const n = [2, 4, 8][seed % 3];
      const { rt, state } = start(game, n, quiet, seed, { aiOptions: aiOpts(n, "easy") });
      playOut(rt, seed);
      const s: State = state();
      const best = Math.max(...s.order.map((x) => sideScore(s, x)));
      expect(s.winners.sort()).toEqual(s.order.filter((x) => sideScore(s, x) === best).sort());
      if (s.winners.length > 1) {
        shared++;
        const sum: any = game.def.isOver(s);
        expect(sum.highlights.winners).toHaveLength(s.winners.length);
        expect(sum.text).toMatch(/ win with /);
      }
    }
    expect(shared).toBeGreaterThan(0);
  });
});

describe("Fittings in each hand: 3 or 2 (E-094)", () => {
  it("deals and keeps hands of 2, and whole games end and replay at every player count; the AI copes", () => {
    for (const n of [1, 2, 4, 8]) {
      const { rt, state } = start(game, n, { ...quiet, hand: "2" }, n, { aiOptions: aiOpts(n, n % 2 ? "hard" : "normal") });
      const s: State = state();
      expect(s.handSize).toBe(2);
      for (const x of s.order) expect(s.players[x].hand).toHaveLength(2);
      expect(s.pile).toHaveLength(60 - 2 * n);
      expect((rt.view(s.turn) as any).previews.length).toBe(12);
      expect((rt.boardView() as any).handSize).toBe(2);
      playOut(rt, n, (t) => {
        for (const x of t.order) expect(t.players[x].hand.length).toBeLessThanOrEqual(2);
      });
      expect(rt.over).toBeTruthy();
      expect(replaysExactly(game, rt)).toBe(true);
    }
    expect(start(game, 3, quiet).state().handSize).toBe(3);
    // A table that remembered the old whole-number setting (3 or 2) still starts with it.
    expect(start(game, 3, { ...quiet, hand: 2 }).state().handSize).toBe(2);
    expect(start(game, 3, { ...quiet, hand: 3 }).state().handSize).toBe(3);
    expect(game.manifest.settings.find((x) => x.key === "hand")).toMatchObject({ type: "enum", values: ["3", "2"], default: "3" });
  });

  it("a running player holds fewer than the hand size only while the pile is empty (the 2-fitting hand Klaus saw is a rule)", () => {
    let short = 0;
    for (const hand of [3, 2])
      for (const n of [4, 8])
        for (let seed = 1; seed <= 12; seed++) {
          const { rt } = start(game, n, { ...quiet, hand }, seed, { aiOptions: aiOpts(n, "easy") });
          playOut(rt, seed, (s) => {
            if (s.phase !== "playing") return;
            for (const x of s.order)
              if (s.fronts[x].status === "running" && s.players[x].hand.length < hand) {
                expect(s.pile, `seed ${seed}: a short hand with fittings in the pile`).toHaveLength(0);
                short++;
                // What the phone says it from: an empty pile, a hand below the hand size.
                const v: any = game.def.view(s, x);
                expect(v.pile).toBe(0);
                expect(v.hand.length).toBeLessThan(v.handSize);
              }
          });
        }
    expect(short).toBeGreaterThan(0);
  });

  it("fittings come back to the pile when a front goes out, and every running player draws up again", () => {
    // At the end of an 8-player game the pile can hold fittings again (Klaus saw "6 fittings in the pile"): they are
    // the hands of the fronts that went out after the pile had run dry.
    let refilled = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const { rt } = start(game, 8, quiet, seed, { aiOptions: aiOpts(8, "easy") });
      let dry = false;
      playOut(rt, seed, (s) => {
        if (s.pile.length === 0) dry = true;
        else if (dry) {
          refilled++;
          for (const x of s.order) if (s.fronts[x].status === "running" && s.phase === "playing") expect(s.players[x].hand).toHaveLength(Math.min(3, s.players[x].hand.length + s.pile.length));
        }
      });
    }
    expect(refilled).toBeGreaterThan(0);
  });
});

describe("Boiler in the middle: off (E-094)", () => {
  const empty = (): Board => Array.from({ length: 61 }, () => null);
  const straight = MATCHINGS.findIndex((m) => m.join("") === "345012");
  it("the middle is an ordinary cell: a front passes through it, nothing seals", () => {
    const c = cellAt(-1, 0); // west of the middle
    const board = empty();
    board[c] = { id: straight * 4, rot: 0, seat: 0 };
    const front: FrontPos = { cell: c, side: 3, status: "running" };
    expect(resolve(board, [front], c).fronts[0]).toMatchObject({ cell: BOILER, status: "sealed" });
    expect(resolve(board, [front], c, false).fronts[0]).toEqual({ cell: BOILER, side: 3, status: "running" });
    board[BOILER] = { id: straight * 4, rot: 0, seat: 0 };
    expect(resolve(board, [front], c, false).fronts[0]).toEqual({ cell: cellAt(1, 0), side: 3, status: "running" });
  });

  it("whole games never seal, give no Boiler award, say nothing of the Boiler, and the AI players (the Boiler-runner too) play them", () => {
    const ids = new Set<string>();
    let centre = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const n = [2, 4, 8, 1][seed % 4];
      const mode = seed % 5 === 0 ? "survival" : "scoring";
      const { rt, state } = start(game, n, { ...quiet, boiler: false, mode }, seed, { aiOptions: aiOpts(n, ["easy", "normal", "hard"][seed % 3]) });
      expect((rt.boardView() as any).boiler).toBe(false);
      playOut(rt, seed);
      const s: State = state();
      expect(replaysExactly(game, rt)).toBe(true);
      for (const x of s.order) expect(s.fronts[x].status).not.toBe("sealed");
      if (s.board[BOILER]) centre++;
      const sum: any = game.def.isOver(s);
      expect(sum.text).not.toMatch(/Boiler/);
      for (const a of sum.awards) {
        ids.add(a.id);
        expect(`${a.title} ${a.blurb}`).not.toMatch(/Boiler/);
      }
      for (const row of sum.table.rows) expect(String(row.at(-1))).not.toMatch(/Boiler/);
    }
    for (const id of ["boiler-hero", "pressure-valve", "near-miss"]) expect(ids.has(id)).toBe(false);
    expect(centre).toBeGreaterThan(0);
  });

  it("the simulation tool plays every character without a Boiler, with no problem", async () => {
    const { loadGames } = await import("../.games-service/apps/table-host/src/games.ts");
    const g = (await loadGames(new URL("../games", import.meta.url).pathname)).get("copper-pipes")!;
    for (let seed = 1; seed <= 12; seed++) {
      const r = playGame(g, { players: 4, games: 1, boiler: false, ai: ["hard:boiler", "normal:cautious", "easy:longpipe", "hard:saboteur"] } as any, seed, seed);
      expect(r.problems).toEqual([]);
      expect(r.facts!.end).not.toContain("sealed");
    }
  });
});

describe("the players' chosen colours (E-095)", () => {
  const deck = readFileSync(new URL("../games/copper-pipes/deck.js", import.meta.url), "utf8");
  const board = readFileSync(new URL("../games/copper-pipes/board.js", import.meta.url), "utf8");
  it("board and phone take every player's colour from the platform's playerColor (the lobby's choice), never a seat's default", () => {
    for (const src of [deck, board]) {
      expect(src).toMatch(/playerColor\(info, seat\)/);
      expect(src).not.toMatch(/SEAT_COLORS|seatColor\(|seatColors/);
    }
    // The phone's own route is drawn in the player's colour (Klaus saw it yellow, the old fixed route colour).
    expect(deck).toMatch(/class="cpd-route mine[^"]*" d="\$\{routePath\(mine\.path, R\)\}" style="--c:\$\{colorOf\(v\.seat\)\}"/);
    expect(deck).not.toMatch(/\?\? "#ffd27a"/);
  });
});

describe("Seconds per turn: 0, or at least 7 (E-102, E-110, E-117)", () => {
  it("plays 0 as no limit and anything from 1 to 7 (typed, or a remembered 5 from before) as 7 s; the AI's time is not the rules'", async () => {
    const { turnMsOf, MIN_TURN_SECONDS } = await import("../games/copper-pipes/rules.ts");
    expect(MIN_TURN_SECONDS).toBe(7);
    expect([0, 1, 3, 4, 5, "5", 6, 7, 8, 10, 25, 30, "45", 120, 200, -2, "x", undefined].map(turnMsOf)).toEqual([
      0, 7000, 7000, 7000, 7000, 7000, 7000, 7000, 10000, 10000, 30000, 30000, 45000, 120000, 120000, 0, 0, 0,
    ]);
    expect(start(game, 2, { turnSeconds: "10" }).state().turnMs).toBe(10000);
    expect(start(game, 2, { turnSeconds: "7" }).state().turnMs).toBe(7000);
    // A choice since E-110: nothing under 7 s can be picked (E-117), "No limit" by default.
    const t = game.manifest.settings.find((x) => x.key === "turnSeconds")!;
    expect(t).toMatchObject({ type: "enum", default: "0", label: "Time per turn" });
    expect(t.values).toEqual(["0", "7", "10", "15", "20", "30", "45", "60", "90", "120"]);
    expect((t as any).labels["0"]).toBe("No limit");
    expect((t as any).labels["7"]).toBe("7 seconds");
    expect((t as any).labels["5"]).toBeUndefined();
    // A remembered 5 is no longer a choice: the platform refuses it (and the table opens the window with the defaults).
    expect(() => start(game, 2, { turnSeconds: 2 })).toThrow(/Time per turn must be one of/);
    expect(() => start(game, 2, { turnSeconds: "5" })).toThrow(/Time per turn must be one of/);
  });
});
