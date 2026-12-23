import { describe, expect, it } from "vitest";
import { loadGame, replaysExactly, start } from "./harness.ts";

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
  it.each([[2, { laps: "2" }], [3, { direction: "counterclockwise", races: "3", laps: "2" }], [5, { modifiers: false }], [6, { direction: "random", laps: "4" }], [8, { races: "3", thrusters: false }], [8, { direction: "counterclockwise", laps: "2" }]] as const)("%i players, %o: a whole game that replays exactly", (n, settings) => {
    const rt = play(n, settings, n * 7);
    expect(rt.over).toBeTruthy();
    expect(replaysExactly(game, rt)).toBe(true);
    const end = game.def.isOver(rt.state as any) as any;
    expect(end.table.rows).toHaveLength(n);
    expect(end.text).toMatch(/win/);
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
    const { rt, go } = orbit(2, { modifiers: false }), send = (seat: number, name: string, payload?: unknown) => rt.submit(seat, { name, payload } as any, "human") as any;
    expect(send(0, "pick", { card: 1 })).toMatchObject({ ok: false, reason: "The race is not on" });
    go();
    const v = rt.view(0) as any, other = [1, 2, 3, 4, 5, 6].find((c) => !v.hand.includes(c));
    expect(send(0, "pick", { card: other })).toMatchObject({ ok: false, reason: "You don't have that card" });
    expect(send(0, "go", { to: 3 }).ok).toBe(false);
    expect(send(0, "swap", { card: v.hand[0] }).ok).toBe(false);
    expect(send(0, "pick", { card: v.playable[0], mod: "afterburner" }).ok).toBe(false);
    expect(send(0, "pick", { card: v.playable[0] }).ok).toBe(true);
    expect(send(0, "pick", { card: v.playable[0] })).toMatchObject({ ok: false });
    expect(send(0, "back").ok).toBe(true);
    expect((rt.view(0) as any).picking).toBe(true);
  });
  it("takes a larger track when the chosen one is too small, and another name after an exchange", () => {
    const { rt } = orbit(5, { map: "broken-moon" });
    expect((rt.boardView() as any).map).toBe("iron-ring");
    rt.seatChanged({ seat: 1, playerId: "x", name: "Zoe", kind: "human", edge: "north" } as any);
    expect((rt.boardView() as any).ships[1].name).toBe("Zoe");
  });
});
