import { describe, expect, it } from "vitest";
import { loadGame, replaysExactly, start } from "./harness.ts";
import { startFacts, wasBlocked } from "../games/orbit-burn/assets/parts.js";

const game = await loadGame("orbit-burn");
const orbit = (n: number, settings: Record<string, unknown> = {}, seed = 1) => { const r = start(game, n, settings, seed); return { ...r, go: () => r.clock.advance() }; };
/** Every seat plays what the game's own AI player says, until the game ends. */
function play(n: number, settings: Record<string, unknown>, seed: number, look?: (rt: any) => void) {
  const { rt, clock } = orbit(n, settings, seed);
  let k = seed;
  const random = () => ((k = (k * 1103515245 + 12345) % 2147483648) / 2147483648), ctx = { random } as any;
  for (let guard = 0; !rt.over && guard < 20000; guard++) {
    look?.(rt);
    const phase = (rt.state as any).phase;
    if (phase === "grid" || phase === "result") { clock.advance(); continue; }
    let moved = false;
    for (let seat = 0; seat < n && !rt.over; seat++) {
      const m = game.def.ai!(rt.view(seat), seat, ctx, { level: seat % 2 ? "easy" : "normal" }) as any;
      if (!m) continue;
      const r = rt.submit(seat, m, "ai") as any;
      if (r?.ok === false) throw new Error(`${JSON.stringify(m)}: ${r.reason}`);
      moved = true;
    }
    if (!moved) throw new Error(`nobody can move in ${phase}`);
  }
  return rt;
}

describe("Orbit Burn at the table", () => {
  it.each([[2, { laps: "2" }], [3, { direction: "counterclockwise", races: "3", laps: "2" }], [5, { modifiers: "off" }], [6, { direction: "random", laps: "4", blockedSwap: true }], [8, { races: "3", thrusters: false }], [8, { direction: "counterclockwise", laps: "2", modifiers: "pick" }]] as const)("%i players, %o: a whole game that replays exactly", (n, settings) => {
    const rt = play(n, settings, n * 7);
    expect(rt.over).toBeTruthy();
    expect(replaysExactly(game, rt)).toBe(true);
    const end = game.def.isOver(rt.state as any) as any;
    expect(end.table.rows).toHaveLength(n);
    expect(end.text).toMatch(/win/);
  });
  it("names no winner when every ship dropped out with nothing", () => {
    const rt = play(2, { laps: "2" }, 14);
    const out = structuredClone(rt.state as any);
    for (const p of out.pilots) p.points = 0;
    for (const ship of out.race.ships) ship.place = -1;
    const end = game.def.isOver(out) as any;
    expect(end.highlights.winners).toEqual([]);
    expect(end.text).toMatch(/^Nobody wins: every ship dropped out after \d+ rounds?\.$/);
    expect(end.table.rows.map((r: unknown[]) => r[2])).toEqual(["out", "out"]);
  });
  it("flies with a modifier when the ship is dragged on the board to a space only that reaches, and the board never says so before", () => {
    const used = new Set<string>();
    for (let seed = 1; seed < 12 && used.size < 3; seed++) play(4, { laps: "2" }, seed, (rt) => {
      const s = rt.state as any, ship = s.phase === "move" ? s.race.queue[0] : -1;
      if (ship < 0) return;
      const board = rt.boardView() as any, [plain, extra] = (rt.view(s.pilots[ship].seat) as any).turn, to = extra?.targets.find((x: number) => !plain.targets.includes(x));
      expect(board.targets).toEqual(plain.targets);
      if (to === undefined || used.has(extra.mod)) return;
      expect(JSON.stringify(board)).not.toContain(`"mod":"${extra.mod}","position`);
      used.add(extra.mod);
      expect(rt.submit(s.pilots[ship].seat, { name: "go", payload: { to: 9999 } } as any, "human")).toMatchObject({ ok: false });
      expect(rt.submit(s.pilots[ship].seat, { name: "go", payload: { to } } as any, "human")).toMatchObject({ ok: true });
      const now = rt.state as any;
      expect(now.past.some((x: any) => x.ship === ship && x.mod === extra.mod) || now.phase !== "move").toBe(true);
    });
    expect([...used].sort()).toEqual(["brake", "shield", "sidestep"]);
  });
  it("waits when only a modifier reaches the finish, and flies over the line with it (E-333)", () => {
    let won = 0;
    for (let seed = 160; seed < 600 && !won; seed++) play(4, { laps: "2", ...(seed % 2 ? { modifiers: "pick" } : {}) }, seed, (rt) => { // (about one game in a hundred)
      const s = rt.state as any, ship = s.phase === "move" ? s.race.queue[0] : -1;
      if (ship < 0 || won) return;
      const seat = s.pilots[ship].seat, [plain, ...more] = (rt.view(seat) as any).turn, home = more.find((c: any) => c.targets.includes(-1));
      expect(plain.targets).not.toContain(-1); // the rules fly that by themselves
      if (!home) return;
      expect(home.mod).toBeTruthy();
      expect(rt.submit(seat, { name: "go", payload: { to: -1, mod: home.mod } } as any, "human")).toMatchObject({ ok: true });
      expect((rt.state as any).past.some((x: any) => x.ship === ship && x.mod === home.mod && x.note === "finished")).toBe(true);
      won++;
    });
    expect(won).toBe(1);
  });
  it("hides cards, choices and unused modifiers from the others and the board", () => {
    play(4, { laps: "2" }, 5, (rt) => {
      const s = rt.state as any, board = rt.boardView() as any;
      expect(JSON.stringify(board)).not.toMatch(/"hand"|"draw"|"race"/);
      for (let seat = 0; seat < 4; seat++) {
        const v = rt.view(seat) as any;
        v.race.ships.forEach((x: any, i: number) => { if (i !== v.me) expect([x.hand, x.draw, x.pick, x.mod === null || s.race.ships[i].used]).toEqual([[], [], null, true]); });
        v.ships.forEach((x: any, i: number) => { if (!s.race.ships[i].used) expect(x.mod).toBeNull(); if (s.phase === "pick") expect(x.card).toBeNull(); });
      }
    });
  });
  it("refuses what the rules forbid, with a reason, and lets a card be taken back", () => {
    const { rt, go } = orbit(2, { modifiers: "off" }), send = (seat: number, name: string, payload?: unknown) => rt.submit(seat, { name, payload } as any, "human") as any;
    expect(send(0, "pick", { card: 1 })).toMatchObject({ ok: false, reason: "The race is not on" });
    go();
    const v = rt.view(0) as any, other = [1, 2, 3, 4, 5, 6].find((c) => !v.hand.includes(c));
    expect(send(0, "pick", { card: other })).toMatchObject({ ok: false, reason: "You don't have that card" });
    expect(send(0, "go", { to: 3 }).ok).toBe(false);
    expect(send(0, "swap", { card: v.hand[0] }).ok).toBe(false);
    expect(send(0, "pick", { card: v.playable[0], mod: "slipstream" }).ok).toBe(false);
    expect(send(0, "pick", { card: v.playable[0] }).ok).toBe(true);
    expect(send(0, "pick", { card: v.playable[0] })).toMatchObject({ ok: false });
    expect(send(0, "back").ok).toBe(true);
    expect((rt.view(0) as any).picking).toBe(true);
  });
  it("a swap: the log says so, and only the pilot's phone says which card for which, the same one included", () => {
    let seen = 0, same = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { rt, go } = orbit(2, { modifiers: "off", blockedSwap: true }, seed);
      go();
      (rt.state as any).race.ships[0].maySwap = true;
      const before = [...(rt.view(0) as any).hand];
      expect(rt.submit(0, { name: "swap", payload: { card: before[0] } } as any, "human")).toMatchObject({ ok: true });
      const mine = rt.view(0) as any, x = mine.swapped;
      expect(x).toMatchObject({ gave: [before[0]], n: 1 });
      expect([...mine.hand].sort()).toEqual([before[1], before[2], x.got[0]].sort());
      expect(mine.past.at(-1)).toEqual({ round: 1, ship: 0, card: 0, note: "swapped" });
      expect((rt.view(1) as any).swapped).toBeNull();
      expect(JSON.stringify(rt.boardView())).not.toContain("gave");
      seen++;
      if (x.gave[0] === x.got[0]) same++;
    }
    expect(seen).toBe(60);
    expect(same).toBeGreaterThan(0);
  });
  it("tells the board every modifier that is played, by whom, and a Gravity Well before anybody moves, with its target", () => {
    let wells = 0, held = 0, tanks = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const rt = play(6, { laps: "2", replenish: false }, seed), end = rt.state as any, events = rt.log.flatMap((x: any) => x.events ?? []), mods = end.race.ships.map((x: any) => x.mod);
      for (const e of events.filter((x: any) => x.name === "reveal")) for (const w of e.data.wells) {
        expect(w.target).not.toBe(w.ship);
        expect(e.data.picks[w.ship].mod).toBe("gravity-well");
        expect(w.held).toBe(mods[w.target] === "shield");
        // and the log tells it with the move, if the ship did move or was blocked
        const line = events.find((x: any) => x.name === "move" && x.data.ship === w.ship && x.data.mod === "gravity-well");
        expect(line.data).toMatchObject({ on: w.target, held: w.held });
        wells++;
        if (w.held) held++;
      }
      // A ship that has used its card has told so exactly once.
      end.race.ships.forEach((x: any, ship: number) => {
        const said = events.filter((e: any) => (e.name === "move" || e.name === "swap") && e.data.ship === ship && e.data.mod).length + (x.mod === "gravity-well" ? events.filter((e: any) => e.name === "reveal" && e.data.wells.some((w: any) => w.ship === ship)).length : 0);
        if (x.mod === "gravity-well") return;
        expect(said, x.mod).toBe(x.used ? 1 : 0);
        if (x.mod === "extra-tank" && x.used) tanks++;
      });
    }
    expect(Math.min(wells, held, tanks)).toBeGreaterThan(0);
  });
  it("lets whoever flew with Early Ignition move first in the next round, and tells everybody before they choose", () => {
    let seen = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const events = play(6, { laps: "2", replenish: false }, seed).log.flatMap((x: any) => x.events ?? []);
      events.forEach((e: any, i: number) => {
        if (e.name !== "move" || e.data.mod !== "early-ignition") return;
        const next = events.slice(i).find((x: any) => x.name === "reveal" || x.name === "race");
        if (next?.name !== "reveal" || e.data.finish || e.data.out) return;
        expect(next.data.order[0]).toBe(e.data.ship);
        seen++;
      });
    }
    expect(seen).toBeGreaterThan(5);
  });
  it("Computer Reset: once, before choosing; only the own phone learns the cards", () => {
    const { rt, go } = orbit(2, { modifiers: "pick" }), send = (seat: number, name: string, payload: unknown) => rt.submit(seat, { name, payload } as any, "human").ok;
    go();
    send(0, "fit", { mod: "computer-reset" }); send(1, "fit", { mod: "brake" });
    const before = [...(rt.view(0) as any).hand];
    expect(send(1, "swap", { mod: "computer-reset" })).toBe(false);
    expect(send(0, "swap", { mod: "computer-reset" })).toBe(true);
    const mine = rt.view(0) as any;
    expect(mine.swapped).toEqual({ gave: before, got: mine.hand, n: 1 });
    expect(mine).toMatchObject({ picking: true, used: true, usable: false });
    expect(mine.past.at(-1)).toEqual({ round: 1, ship: 0, card: 0, mod: "computer-reset", note: "swapped" });
    expect(JSON.stringify([rt.boardView(), (rt.view(1) as any).swapped])).not.toContain("gave");
    expect(send(0, "swap", { mod: "computer-reset" })).toBe(false);
  });
  it("tells everybody the starting conditions, all race", () => {
    const { rt, go } = orbit(4, { map: "iron-ring", laps: "2", modifiers: "off", thrusters: false }), v = rt.boardView() as any;
    expect(v.start).toMatchObject({ mods: "off", thrusters: false, swap: false, cards: v.ships[0].cards });
    expect(v.start.push).toEqual(v.ships.map((_: any, i: number) => (i === v.grid[3] ? 1 : 0)));
    expect(startFacts(v).slice(0, 4)).toEqual([["Track", "Iron Ring"], ["Direction", "clockwise"], ["Laps", `2, with ${v.start.cards} cards`], ["Refuel", "by the end of lap 1"]]);
    go();
    expect((rt.view(1) as any).start).toEqual(v.start);
  });
  it("remembers for one round who was blocked, so that board and phone can say why somebody chooses again", () => {
    const v = { round: 4, past: [{ round: 2, ship: 1, note: "blocked" }, { round: 3, ship: 0, note: "blocked" }, { round: 3, ship: 1, note: "" }] };
    expect([0, 1].map((i) => wasBlocked(v, i))).toEqual([true, false]);
  });
  it("replenish: always one modifier; the phone learns the next one, the others don't", () => {
    let fresh = 0;
    const rt = play(4, { laps: "2", replenish: true }, 3, (g: any) => { for (let i = 0; i < 4; i++) { const v = g.view(i); if (v.phase !== "pick" || v.ships[i].place) continue; expect(v.used && v.renewed === null && v.round > 2).toBe(false); fresh = Math.max(fresh, v.renewed?.n ?? 0); expect(g.boardView().ships[i].mod === null || v.used).toBe(true); expect(g.boardView().ships[i].lastMod).toBe(v.renewed?.from ?? null); } });
    expect(rt.over).toBeTruthy();
    expect(fresh).toBeGreaterThan(1);
  });
  it("keeps the points of every race for the winner's announcement", () => {
    const rt = play(4, { laps: "2", races: "3" }, 5), v = rt.boardView() as any;
    expect(v.results.length).toBe(3);
    expect(v.ships.map((x: any) => x.points)).toEqual(v.ships.map((_: any, i: number) => v.results.reduce((a: number, r: number[]) => a + r[i], 0)));
    expect(v.results.at(-1)).toEqual(v.won);
  });
  it("gives everybody another ship, and lets a player change it until the first move", () => {
    const { rt } = orbit(8), designs = () => (rt.boardView() as any).ships.map((s: any) => s.design);
    expect(new Set(designs()).size).toBe(8);
    expect(rt.submit(3, { name: "ship", payload: { design: 9 } } as any, "human")).toMatchObject({ ok: true });
    expect(designs()[3]).toBe(9);
    for (const design of [10, -1, 1.5, "x", null]) expect(rt.submit(3, { name: "ship", payload: { design } } as any, "human")).toMatchObject({ ok: false });
    const { rt: on, go } = orbit(2, { modifiers: "off" }), ship = (design: number) => (on.submit(0, { name: "ship", payload: { design } } as any, "human") as any).ok, change = () => (on.view(0) as any).changeShip;
    go();
    expect([change(), ship(3)]).toEqual([true, true]); // the first cards are being chosen
    for (const seat of [0, 1]) on.submit(seat, { name: "pick", payload: { card: (on.view(seat) as any).playable[0] } } as any, "human");
    expect([change(), ship(4)]).toEqual([false, false]);
  });
  it("draws the grid by chance: over many games everybody starts everywhere about as often", () => {
    const n = 4, games = 400, count = Array.from({ length: n }, () => Array(n).fill(0));
    for (let seed = 1; seed <= games; seed++) (orbit(n, {}, seed * 7717).rt.boardView() as any).grid.forEach((ship: number, place: number) => count[ship][place]++);
    for (const row of count) for (const c of row) expect(c).toBeGreaterThan(games / n / 1.5), expect(c).toBeLessThan((games / n) * 1.5);
  });
  it("tells the moves of the last rounds, each with its round", () => {
    const rt = play(3, { laps: "2" }, 4), past = (rt.boardView() as any).past;
    expect(past.length).toBeGreaterThan(24);
    expect(past.every((p: any, i: number) => i === 0 || p.round === past[i - 1].round || p.round === past[i - 1].round + 1)).toBe(true);
  });
  it("lets a player give a dealt modifier back once, or pick one, before the race", () => {
    const send = (rt: any, seat: number, payload: unknown) => rt.submit(seat, { name: "fit", payload }, "human");
    const { rt, go } = orbit(8);
    go();
    const mods = () => (rt.state as any).race.ships.map((x: any) => x.mod), was = mods();
    expect(rt.view(2) as any).toMatchObject({ fitting: true, myTurn: true, mod: was[2] });
    expect(send(rt, 2, { back: true })).toMatchObject({ ok: true });
    expect(mods()[2]).not.toBe(was[2]);
    expect(new Set(mods()).size).toBe(8);
    expect(send(rt, 2, { back: true })).toMatchObject({ ok: false });
    expect((rt.state as any).phase).toBe("fit");
    for (const seat of [0, 1, 3, 4, 5, 6, 7]) send(rt, seat, { back: false });
    expect([(rt.state as any).phase, mods()[0]]).toEqual(["pick", was[0]]);
    const own = orbit(2, { modifiers: "pick" });
    own.go();
    expect((own.rt.view(0) as any).mod).toBeNull();
    expect(send(own.rt, 0, { mod: "reserve" })).toMatchObject({ ok: false });
    expect([send(own.rt, 0, { mod: "shield" }).ok, send(own.rt, 1, { mod: "shield" }).ok]).toEqual([true, true]);
    expect((own.rt.state as any).race.ships.map((x: any) => x.mod)).toEqual(["shield", "shield"]);
    expect(JSON.stringify(own.rt.boardView())).not.toContain("shield");
  });
  it("moves a ship from the board as its card was chosen, also with a modifier", () => {
    let done = 0;
    for (let seed = 1; seed < 60 && !done; seed++) {
      const { rt, go } = orbit(2, {}, seed), st = () => rt.state as any;
      go();
      for (const seat of [0, 1]) rt.submit(seat, { name: "fit", payload: { back: false } } as any, "human");
      const me = st().race.ships.findIndex((x: any) => x.mod === "early-ignition");
      if (me < 0) continue;
      const pick = (i: number, mod?: string) => rt.submit(i, { name: "pick", payload: { card: (rt.view(i) as any).playable[0], ...(mod ? { mod } : {}) } } as any, "human");
      expect(pick(me, "early-ignition")).toMatchObject({ ok: true });
      pick(1 - me);
      while (st().phase === "move" && st().race.queue[0] !== me) rt.submit(1 - me, { name: "go", payload: { to: (rt.boardView() as any).targets[0] } } as any, "human");
      if (st().phase !== "move") continue;
      expect(rt.submit(me, { name: "go", payload: { to: (rt.boardView() as any).targets[0] } } as any, "human")).toMatchObject({ ok: true });
      done++;
    }
    expect(done).toBe(1);
  });
  it("takes a larger track when the chosen one is too small, and another name after an exchange", () => {
    const { rt } = orbit(5, { map: "broken-moon" });
    expect((rt.boardView() as any).map).toBe("iron-ring");
    rt.seatChanged({ seat: 1, playerId: "x", name: "Zoe", kind: "human", edge: "north" } as any);
    expect((rt.boardView() as any).ships[1].name).toBe("Zoe");
  });
});
