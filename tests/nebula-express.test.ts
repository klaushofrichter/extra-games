// Nebula Express (E-121, E-122): the maps, setup, every order and its refusals (a refused intent leaves the state as
// it was), clashes in dispatch order, tolls, Change before the reveal, the time per round, pointing at a star, seat
// changes, private views, the end and its scoring, and whole games that replay exactly. On games-service's runtime.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatName } from "../.games-service/apps/table-host/public/shared/board-kit.js";
import { MAPS } from "../games/nebula-express/assets/maps.js";
// @ts-ignore: a plain browser module of the game, with no types
import * as shared from "../games/nebula-express/assets/shared.js";
import { graphOf, MODULES, SPECIES, traitText } from "../games/nebula-express/engine/core.ts";
import { checkOrder, onPoint, seatNameOf, type State } from "../games/nebula-express/engine/game.ts";
import { loadGame, replaysExactly, ROOT, seats, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("nebula-express");
});

const hashOf = (x: unknown) => JSON.stringify(x);
/** Submit and expect a refusal that leaves the state exactly as it was. */
function refused(rt: any, seat: number, intent: { name: string; payload?: unknown }, why?: RegExp) {
  const before = hashOf(rt.state);
  const r = rt.submit(seat, intent, "human");
  expect(r.ok, JSON.stringify(intent)).toBe(false);
  if (why) expect(r.reason).toMatch(why);
  expect(hashOf(rt.state)).toBe(before);
}
const lock = (rt: any, seat: number, order: unknown) => rt.submit(seat, { name: "lock", payload: { round: rt.state.round, order } }, "human");

describe("the maps", () => {
  it("are what scripts/nebula-maps.ts writes, and assets/art.js lists the art there is", () => {
    execFileSync("node", [join(ROOT, "scripts", "nebula-maps.ts"), "--check"]);
    execFileSync("node", [join(ROOT, "scripts", "nebula-art.ts"), "--check"]);
  });
  for (const m of Object.values(MAPS))
    it(`${m.name}: connected, no crossing lanes, stars apart, eight homes, names easy to tell apart`, () => {
      const g = graphOf(m.id);
      for (let i = 0; i < g.n; i++) for (let j = 0; j < g.n; j++) expect(g.dist[i][j]).toBeLessThan(Infinity);
      const cross = (p: number[], q: number[]) => {
        const [a, b] = [m.stars[p[0]], m.stars[p[1]]], [c, d] = [m.stars[q[0]], m.stars[q[1]]];
        if (p.some((x) => q.includes(x))) return false;
        const o = (u: any, v: any, w: any) => Math.sign((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x));
        return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
      };
      for (let i = 0; i < m.lanes.length; i++) for (let j = i + 1; j < m.lanes.length; j++) expect(cross(m.lanes[i], m.lanes[j]), `${i} × ${j}`).toBe(false);
      for (let i = 0; i < g.n; i++) for (let j = i + 1; j < g.n; j++) expect(Math.hypot(m.stars[i].x - m.stars[j].x, m.stars[i].y - m.stars[j].y)).toBeGreaterThanOrEqual(82);
      expect(new Set(Object.values(m.homes)).size).toBe(8);
      expect(Object.keys(m.homes).sort()).toEqual(["east", "north", "northeast", "northwest", "south", "southeast", "southwest", "west"]);
      const names = m.stars.map((s) => s.n);
      expect(new Set(names.map((n) => n.slice(0, 3).toLowerCase())).size).toBe(names.length);
      // Every cluster is named after one of its own stars.
      m.clusters.forEach((c, k) => expect(m.stars.some((s) => s.k === k && c.name.startsWith(s.n))).toBe(true));
      // Stars in the map area, clear of the side panels (x 205–425 and 1495–1715).
      for (const s of m.stars) expect(s.x > 440 && s.x < 1480 && s.y > 200 && s.y < 880).toBe(true);
    });
  it("real stars keep their real colour where the kinds allow (Antares and Betelgeuse Ember, Vega and Rigel Ice…)", () => {
    const real: Record<string, string> = { Antares: "red", Betelgeuse: "red", Aldebaran: "red", Arcturus: "red", Vega: "blue", Rigel: "blue", Sirius: "blue", Deneb: "blue", Spica: "blue", Capella: "yellow", Polaris: "yellow", Procyon: "yellow" };
    for (const m of Object.values(MAPS)) for (const s of m.stars) if (real[s.n]) expect(s.c, `${m.id} ${s.n}`).toBe(real[s.n]);
  });
  it("the phone's and board's words for the aliens and modules match the rules", () => {
    expect(shared.SPECIES_INFO.map((x: any) => x.name)).toEqual(SPECIES.map((x) => x.name));
    expect(shared.SPECIES_ID).toEqual(SPECIES.map((x) => x.id));
    SPECIES.forEach((sp, i) => expect(shared.SPECIES_INFO[i].trait).toBe(traitText(sp.trait)));
    expect(Object.keys(shared.MODULE_INFO)).toEqual(Object.keys(MODULES));
  });
});

describe("setup", () => {
  it("homes by seat name (as the platform names seats), 8¢, three passengers, four at the Spaceport, a map by player count", () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const { rt } = start(game, n);
      const s = rt.state as State;
      expect(s.map).toBe(n <= 3 ? "pocket" : n <= 6 ? "ring" : "spiral");
      const layout = (n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : 8) as SeatLayout;
      const edges = seatEdges(layout);
      for (const c of Object.values(s.companies)) {
        expect(c.credits).toBe(8);
        expect(c.hand).toHaveLength(3);
        if (n === layout) expect(seatNameOf(seats(n), c.seat)).toBe(seatName(edges, c.seat));
        expect(c.home).toBe(MAPS[s.map].homes[seatNameOf(seats(n), c.seat)]);
      }
      expect(s.port.every((p) => p !== null)).toBe(true);
      expect(new Set(Object.values(s.companies).map((c) => c.home)).size).toBe(n);
    }
  });
  it("deals trips whose fare follows their distance on the whole map", () => {
    const { rt } = start(game, 4, { map: "spiral" });
    const s = rt.state as State;
    const g = graphOf(s.map);
    expect(s.cards).toHaveLength(64);
    for (const c of s.cards) {
      expect(c.d).toBe(g.dist[c.from][c.to]);
      expect(c.d).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("orders", () => {
  it("refuses bad orders and leaves the state as it was", () => {
    const { rt } = start(game, 4, { map: "ring" });
    const s = rt.state as State;
    const other = s.companies[1].hand[0];
    refused(rt, 0, { name: "lock", payload: { round: 99, order: { kind: "recruit", take: [] } } }, /another round/);
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "dance" } } });
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "fly", trips: [{ card: other, lanes: [] }] } } }, /not on your phone/);
    const g = graphOf(s.map);
    const far = g.lanes.findIndex(([a, b]) => g.dist[a][s.companies[0].home] > 3 && g.dist[b][s.companies[0].home] > 3);
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "build", lanes: [far] } } }, /touch your network/);
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "build", lanes: [9999] } } });
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: [7] } } });
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "refit", module: "jetpack" } } });
    refused(rt, 0, { name: "unlock", payload: { round: 1 } }, /not locked in/);
    refused(rt, 0, { name: "select", payload: { order: { kind: "x" } } });
    refused(rt, 0, { name: "point", payload: { star: 999 } });
    refused(rt, 0, { name: "dance" });
  });

  it("reveals when the last company locks in; Change takes a Lock in back until then", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    expect(lock(rt, 0, { kind: "recruit", take: ["deck"] }).ok).toBe(true);
    expect((rt.state as State).locked[0]).not.toBeNull();
    expect(rt.submit(0, { name: "unlock", payload: { round: 1 } }, "human").ok).toBe(true);
    expect((rt.state as State).locked[0]).toBeNull();
    expect(lock(rt, 0, { kind: "refit", module: "sails" }).ok).toBe(true);
    expect(lock(rt, 1, { kind: "recruit", take: [] }).ok).toBe(true);
    const s = rt.state as State;
    // The next round's orders open at once; the board shows the last one meanwhile.
    expect(s.phase).toBe("orders");
    expect(s.round).toBe(2);
    expect(s.last!.round).toBe(1);
    expect(s.companies[0].modules).toEqual(["sails"]);
    // After the reveal nothing of that round can be changed.
    refused(rt, 0, { name: "unlock", payload: { round: 1 } });
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: [] } } }, /another round/);
  });

  it("a lane claimed by two: the earlier company in dispatch order gets it, the later its ¢ back and 1¢ more", () => {
    // Find a seed where two companies' networks share a free lane next to both homes after a lane each.
    const { rt, clock } = start(game, 2, { map: "pocket" });
    let s = rt.state as State;
    const g = graphOf(s.map);
    const [a, b] = s.order;
    // Walk both companies towards each other along the shortest route, a lane at a time, until one lane is legal for both.
    for (let r = 0; r < 12; r++) {
      s = rt.state as State;
      const both = g.lanes.findIndex((_, id) => !checkOrder(s, a, { kind: "build", lanes: [id] }) && !checkOrder(s, b, { kind: "build", lanes: [id] }));
      if (both >= 0) {
        const first = s.order[s.beacon], second = first === a ? b : a;
        const credits = s.companies[second].credits;
        expect(lock(rt, first, { kind: "build", lanes: [both] }).ok).toBe(true);
        expect(lock(rt, second, { kind: "build", lanes: [both] }).ok).toBe(true);
        const t = rt.state as State;
        expect(t.owner[both]).toBe(first);
        expect(t.companies[second].credits).toBe(credits + 1 + 1); // apology + income
        expect(t.last!.steps.find((x) => x.seat === second)!.lost).toEqual([both]);
        return;
      }
      for (const seat of [a, b]) {
        const toward = seat === a ? s.companies[b].home : s.companies[a].home;
        const cands = g.lanes.map((_, id) => id).filter((id) => !checkOrder(s, seat, { kind: "build", lanes: [id] }));
        cands.sort((x, y) => Math.min(...g.lanes[x].slice(0, 2).map((p) => g.dist[p][toward])) - Math.min(...g.lanes[y].slice(0, 2).map((p) => g.dist[p][toward])));
        expect(lock(rt, seat, cands.length ? { kind: "build", lanes: [cands[0]] } : { kind: "recruit", take: [] }).ok).toBe(true);
      }
      clock.advance();
    }
    throw new Error("no shared lane found");
  });

  it("tolls go to the lanes' owners; a flight uses the lanes as the round began", () => {
    const { rt } = start(game, 2, { map: "pocket", events: false });
    const s = structuredClone(rt.state as State);
    const g = graphOf(s.map);
    const [a, b] = s.order;
    // Give b a lane and a, a lane on to it, and a passenger along both.
    const home = s.companies[a].home;
    const [l1, n1] = g.adj[home][0];
    const [l2, n2] = g.adj[n1].find(([id]) => id !== l1)!;
    s.owner[l1] = a;
    s.owner[l2] = b;
    s.cards[s.companies[a].hand[0]] = { species: 15, from: home, to: n2, d: g.dist[home][n2], fare: 3 };
    (rt as any).state = s;
    const before = { a: s.companies[a].credits, b: s.companies[b].credits };
    expect(lock(rt, a, { kind: "fly", trips: [{ card: s.companies[a].hand[0], lanes: [l1, l2] }] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "recruit", take: [] }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.companies[a].credits).toBe(before.a - 1 + 1); // toll 1, income 1
    expect(t.companies[b].credits).toBe(before.b + 1 + 1 + 1); // toll 1, recruit 1, income 1
    // fare 3 + 1 own lane + Easygoing 1
    expect(t.companies[a].smiles).toBe(5);
  });

  it("when the time runs out a company plays its last legal selection, or else Recruit", () => {
    const { rt, clock } = start(game, 3, { map: "pocket", roundSeconds: "10" });
    const s = rt.state as State;
    expect(rt.submit(s.order[0], { name: "select", payload: { order: { kind: "refit", module: "sails" } } }, "human").ok).toBe(true);
    expect(rt.submit(s.order[1], { name: "select", payload: { order: { kind: "build", lanes: [9999] } } }, "human").ok).toBe(true);
    expect(lock(rt, s.order[2], { kind: "refit", module: "shield" }).ok).toBe(true);
    clock.advance(); // the round's timer
    const t = rt.state as State;
    expect(t.last!.timedOut.sort()).toEqual([s.order[0], s.order[1]].sort());
    expect(t.companies[s.order[0]].modules).toEqual(["sails"]);
    expect(t.last!.orders[s.order[1]]).toBe("recruit");
  });

  it("pointing at a star changes nothing but the pointer's time, at most every 3 s", () => {
    const { rt, clock } = start(game, 2);
    const before = structuredClone(rt.state as State);
    const r = rt.submit(0, { name: "point", payload: { star: 3 } }, "human");
    expect(r.ok).toBe(true);
    const after = structuredClone(rt.state as State);
    expect({ ...after, lastPoint: {} }).toEqual({ ...before, lastPoint: {} });
    refused(rt, 0, { name: "point", payload: { star: 4 } }, /Wait a moment/);
    void clock;
  });

  it("pointing at a passenger's trip shows its start and end together; a wrong end is refused (E-126)", () => {
    const { rt } = start(game, 2);
    refused(rt, 0, { name: "point", payload: { star: 3, to: 3 } }, /No such star/);
    refused(rt, 0, { name: "point", payload: { star: 3, to: 999 } }, /No such star/);
    refused(rt, 0, { name: "point", payload: { star: 3, to: "5" } }, /No such star/);
    const s = rt.state as State;
    const r = onPoint(s, 0, { star: 3, to: 5 }, 1_000_000);
    expect("events" in r && r.events).toEqual([{ name: "point", data: { seat: 0, star: 3, to: 5 } }]);
    const before = structuredClone(s);
    expect({ ...(r as { state: State }).state, lastPoint: {} }).toEqual({ ...before, lastPoint: {} });
    expect(rt.submit(0, { name: "point", payload: { star: 3, to: 5 } }, "human").ok).toBe(true);
  });
});

describe("players and privacy", () => {
  it("no seat sees another hand, selection or unrevealed order; the board sees no hand", () => {
    const { rt } = start(game, 4);
    const s = rt.state as State;
    rt.submit(1, { name: "select", payload: { order: { kind: "refit", module: "sails" } } }, "human");
    lock(rt, 2, { kind: "refit", module: "lounge" });
    const v0 = rt.view(0) as any;
    const text = JSON.stringify(v0);
    for (const seat of [1, 2, 3]) for (const id of (rt.state as State).companies[seat].hand) expect(v0.hand.some((h: any) => h.id === id)).toBe(false);
    expect(text).not.toContain('"module":"lounge"');
    expect(text).not.toContain('"module":"sails"');
    expect(v0.companies.every((c: any) => typeof c.hand === "number")).toBe(true);
    const b = rt.boardView() as any;
    expect(b.hand).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain('"module":"lounge"');
    void s;
  });
  it("a seat that changes hands keeps its company; an AI player then gives its order", () => {
    const { rt } = start(game, 2);
    rt.seatChanged({ seat: 1, playerId: "x", name: "Robo", kind: "ai", edge: "north" }, { level: "normal", character: "baron" });
    const s = rt.state as State;
    expect(s.companies[1].name).toBe("Robo");
    expect(s.companies[1].ai).toBe(true);
    expect(s.companies[1].hand).toHaveLength(3);
    const m = rt.aiIntent(1, () => 0.5);
    expect(m?.name).toBe("lock");
  });
});

describe("whole games", () => {
  it("AI players play to the end on every map at 2, 5 and 8 players, and the logs replay exactly", () => {
    for (const [n, map] of [[2, "pocket"], [5, "ring"], [8, "spiral"], [4, "spiral"]] as [number, string][]) {
      const aiOptions = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level: ["easy", "normal", "hard"][i % 3], character: ["tycoon", "guide", "baron", "explorer", "shuttle"][i % 5] }]));
      const { rt, clock } = start(game, n, { map }, n * 13, { aiOptions, seats: seats(n, "ai") });
      for (let k = 0; k < 2000 && !rt.over; k++) {
        const s = rt.state as State;
        if (s.phase !== "orders") {
          clock.advance();
          continue;
        }
        for (let seat = 0; seat < n; seat++) {
          if ((rt.state as State).phase !== "orders") break;
          const m = rt.aiIntent(seat, () => 0.37);
          if (m) expect(rt.submit(seat, m, "ai").ok).toBe(true);
        }
      }
      expect(rt.over).toBeTruthy();
      expect(replaysExactly(game, rt)).toBe(true);
      const sum = game.def.isOver(rt.state);
      expect(sum!.text).toMatch(/wins? with/);
      expect((sum!.awards ?? []).length).toBeGreaterThan(4);
    }
  });
  it("ends when the last lane is claimed, with the final scoring", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = structuredClone(rt.state as State);
    const [a, b] = s.order;
    const g = graphOf(s.map);
    const last = g.adj[s.companies[a].home][0][0];
    s.owner = s.owner.map((_, id) => (id === last ? -1 : b));
    (rt as any).state = s;
    expect(lock(rt, a, { kind: "build", lanes: [last] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "recruit", take: [] }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.phase).toBe("over");
    expect(t.ending).toBe("lanes");
    for (const c of Object.values(t.companies)) expect(c.final).not.toBeNull();
    expect(t.companies[a].final!.penalty).toBe(t.companies[a].hand.length);
  });
});
