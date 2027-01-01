// Nebula Express (E-121, E-122): the maps, setup, every order and its refusals (a refused intent leaves the state as
// it was), clashes in dispatch order, tolls, Change before the reveal, the time per round, pointing at a star, seat
// changes, private views, the end and its scoring, and whole games that replay exactly. On games-service's runtime.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatName } from "../.games-service/apps/table-host/public/shared/board-kit.js";
import { MAPS } from "../games/nebula-express/assets/maps.js";
import { starFits } from "../scripts/nebula-room.ts";
// @ts-ignore: a plain browser module of the game, with no types
import * as shared from "../games/nebula-express/assets/shared.js";
import { graphOf, hops, judgeTrip, MODULES, RULES, SPECIES, wishPossible } from "../games/nebula-express/engine/core.ts";
import { checkOrder, dealCards, DRAW_SHOW_MS, onPoint, onShow, onHide, publicView, seatNameOf, seatView, type State } from "../games/nebula-express/engine/game.ts";
import { loadGame, replaysExactly, ROOT, seats, start as startGame, type Game } from "./harness.ts";

/**
 * A game as the table starts it (E-128): people at the table choose who goes first on the board; these tests pick the
 * first company in playing order and press Start (the pick and start timers fired early, as the board does).
 */
function start(...a: Parameters<typeof startGame>) {
  const r = startGame(...a);
  const s = r.rt.state as State;
  if (s.phase === "starter") {
    r.rt.skipTimer(`pick${s.order[0]}`);
    r.rt.skipTimer("start");
  }
  return r;
}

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
/** The edges whose removal leaves the graph of n nodes in pieces. */
function bridges(n: number, edges: [number, number][]) {
  return edges.filter((_, k) => {
    const adj: number[][] = Array.from({ length: n }, () => []);
    edges.forEach(([a, b], j) => j !== k && (adj[a].push(b), adj[b].push(a)));
    const seen = new Set([0]), todo = [0];
    while (todo.length) for (const o of adj[todo.pop()!]) if (!seen.has(o)) (seen.add(o), todo.push(o));
    return seen.size < n;
  });
}
const lock = (rt: any, seat: number, order: unknown) => rt.submit(seat, { name: "lock", payload: { round: rt.state.round, order } }, "human");

describe("the maps", () => {
  it("are what scripts/nebula-maps.ts writes, and assets/art.js lists the art there is", () => {
    execFileSync("node", [join(ROOT, "scripts", "nebula-maps.ts"), "--check"]);
    execFileSync("node", [join(ROOT, "scripts", "nebula-art.ts"), "--check"]);
  }, 120_000); // fitting every map's cluster outlines takes a while (E-204)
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
      // Stars in the map's room, clear of the side panels, the plates and the platform's buttons (scripts/nebula-room.ts).
      for (const s of m.stars) expect(starFits(s.x, s.y), `${m.id} ${s.n}`).toBe(true);
      // No single way in (E-153): every cluster has at least two lanes to the rest of the map; on the second three
      // maps also no single lane cuts a star or a cluster off (no bridge in the star graph or in the clusters' graph),
      // and every home has two lanes at least.
      m.clusters.forEach((_, k) => expect(m.lanes.filter(([a, b]) => (m.stars[a].k === k) !== (m.stars[b].k === k)).length, `${m.id} cluster ${k}`).toBeGreaterThanOrEqual(2));
      if (["twin", "heart", "wheel", "trefoil"].includes(m.id)) {
        expect(bridges(m.stars.length, m.lanes.map(([a, b]) => [a, b] as [number, number])), `${m.id} star bridges`).toEqual([]);
        const between = [...new Set(m.lanes.map(([a, b]) => [m.stars[a].k, m.stars[b].k].sort((p, q) => p - q).join(",")).filter((x) => x.split(",")[0] !== x.split(",")[1]))];
        expect(bridges(m.clusters.length, between.map((x) => x.split(",").map(Number) as [number, number])), `${m.id} cluster bridges`).toEqual([]);
        for (const h of Object.values(m.homes)) expect(m.lanes.filter(([a, b]) => a === h || b === h).length, `${m.id} home ${m.stars[h].n}`).toBeGreaterThanOrEqual(2);
      }
    });
  it("the Trefoil Galaxy is the same from each arm (E-180): a turn by one arm keeps lanes, lengths, kinds, clusters, sights and the three homes", () => {
    const m = MAPS.trefoil;
    const arm = m.stars.length / 3; // the stars in arm order, each arm from the hub out
    const turn = (i: number) => (i + arm) % m.stars.length;
    const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
    const lanes = new Map(m.lanes.map(([a, b, l]) => [key(a, b), l]));
    for (const [a, b, l] of m.lanes) expect(lanes.get(key(turn(a), turn(b))), `${m.stars[a].n}–${m.stars[b].n}`).toBe(l);
    const cluster = (k: number) => (k === 0 ? 0 : k <= 3 ? 1 + (k % 3) : 4 + ((k - 3) % 3)); // the hub; ladders 1–3; rims 4–6
    m.stars.forEach((s, i) => {
      expect(m.stars[turn(i)].c, s.n).toBe(s.c);
      expect(m.stars[turn(i)].k, s.n).toBe(cluster(s.k));
    });
    const sights = new Set(m.sights.map((x) => x.star));
    for (const x of m.sights) expect(sights.has(turn(x.star))).toBe(true);
    expect([m.homes.west, m.homes.north, m.homes.south].map(turn)).toEqual([m.homes.north, m.homes.south, m.homes.west]);
  });
  it("real stars keep their real colour where the kinds allow (Antares and Betelgeuse Ember, Vega and Rigel Ice…)", () => {
    const real: Record<string, string> = { Antares: "red", Betelgeuse: "red", Aldebaran: "red", Arcturus: "red", Vega: "blue", Rigel: "blue", Sirius: "blue", Deneb: "blue", Spica: "blue", Capella: "yellow", Polaris: "yellow", Procyon: "yellow" };
    for (const m of Object.values(MAPS)) for (const s of m.stars) if (real[s.n]) expect(s.c, `${m.id} ${s.n}`).toBe(real[s.n]);
  });
  it("45 passengers, each once, with a portrait and a trait in words; the modules as the rules have them", () => {
    expect(new Set(shared.SPECIES_ID).size).toBe(45);
    for (const id of shared.SPECIES_ID) expect(existsSync(new URL(`../games/nebula-express/assets/alien-${id}.webp`, import.meta.url)), id).toBe(true);
    expect([...new Set(shared.SPECIES_INFO.map((x: any) => `${x.traitShort} | ${x.trait}`))].sort()).toMatchInlineSnapshot(`
      [
        "Avoids Ember | Avoids Ember stars: +2 Smiles",
        "Avoids Ice | Avoids Ice stars: +2 Smiles",
        "Avoids Sun | Avoids Sun stars: +2 Smiles",
        "Big tipper | Big tipper: +3¢",
        "Big tipper | Big tipper: +4¢",
        "Chatterbox | Chatterbox: +1 Smile for each other passenger",
        "Collector | Collector: three star kinds, +3 Smiles",
        "Easygoing | Easygoing: +1 Smile",
        "Group | Group: 2 cabins, fare ×2",
        "Homebody | Homebody: ends on your network, +3 Smiles",
        "In a hurry | In a hurry: at most 3 lanes, +3 Smiles",
        "Loves Ember | Loves Ember stars: +1 Smile each",
        "Loves Garden | Loves Garden stars: +1 Smile each",
        "Loves Ice | Loves Ice stars: +1 Smile each",
        "Loves Sun | Loves Sun stars: +1 Smile each",
        "Penny-pincher | Penny-pincher: no tolls, +2 Smiles",
        "Shy | Shy: only your own lanes, +3 Smiles",
        "Sightseer | Sightseer: past a sight, +3 Smiles",
        "Thrill-seeker | Thrill-seeker: a hyperlane, +3 Smiles",
      ]
    `);
    expect(shared.MODULE_INFO).toBe(MODULES);
  });
});

describe("setup", () => {
  it("homes by seat name (as the platform names seats), 8¢, three passengers, four at the Spaceport, a map by player count", () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const { rt } = start(game, n);
      const s = rt.state as State;
      expect(n <= 2 ? ["pocket", "twin"] : n === 3 ? ["trefoil"] : n <= 6 ? ["ring", "heart"] : ["spiral", "wheel"]).toContain(s.map);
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
    expect(s.cards).toHaveLength(SPECIES.length * RULES.copies); // 45 passengers, 2 trips each (E-129)
    expect(SPECIES).toHaveLength(45);
    for (const c of s.cards) {
      expect(c.d).toBe(g.dist[c.from][c.to]);
      expect(c.d).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("orders", () => {
  it("a second lane may hang on the first, and the phone's view offers it (Klaus, E-142)", () => {
    const { rt } = start(game, 4, { map: "ring" });
    const s = rt.state as State;
    const g = graphOf(s.map);
    const c = s.companies[0];
    const v = seatView(s, 0) as { buildable: { id: number }[]; chainable: { id: number; cost: number }[] };
    // A free lane touching the network, and a lane beyond it that touches only the first lane's far star.
    let pair: [number, number] | null = null;
    for (const b of v.buildable)
      for (const ch of v.chainable)
        if (!pair && g.lanes[b.id].slice(0, 2).some((x) => g.lanes[ch.id].slice(0, 2).includes(x)) && g.lanes[b.id][2] + g.lanes[ch.id][2] <= c.credits) pair = [b.id, ch.id];
    expect(pair).not.toBeNull();
    const [first, second] = pair!;
    expect(v.buildable.some((b) => b.id === second)).toBe(false);
    expect(checkOrder(s, 0, { kind: "build", lanes: [first, second] })).toBeNull();
    // In the other order the second lane touches nothing yet.
    expect(checkOrder(s, 0, { kind: "build", lanes: [second, first] })).toMatch(/touch your network/);
    // The phone offers it once the first is picked, and drops it when the first is unpicked.
    const deck = readFileSync(join(ROOT, "games", "nebula-express", "deck.js"), "utf8");
    expect(deck).toMatch(/view\.chainable/);
    expect(deck).toMatch(/pruneBuild\(\)/);
  });
  it("refuses bad orders and leaves the state as it was", () => {
    const { rt } = start(game, 4, { map: "ring" });
    const s = rt.state as State;
    const other = s.companies[1].hand[0];
    refused(rt, 0, { name: "lock", payload: { round: 99, order: { kind: "pass" } } }, /another round/);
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
    expect(lock(rt, 1, { kind: "pass" }).ok).toBe(true);
    const s = rt.state as State;
    // The next round's orders open at once; the board shows the last one meanwhile.
    expect(s.phase).toBe("orders");
    expect(s.round).toBe(2);
    expect(s.last!.round).toBe(1);
    expect(s.companies[0].modules).toEqual(["sails"]);
    // After the reveal nothing of that round can be changed.
    refused(rt, 0, { name: "unlock", payload: { round: 1 } });
    refused(rt, 0, { name: "lock", payload: { round: 1, order: { kind: "pass" } } }, /another round/);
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
        expect(lock(rt, seat, cands.length ? { kind: "build", lanes: [cands[0]] } : { kind: "pass" }).ok).toBe(true);
      }
      clock.advance();
    }
    throw new Error("no shared lane found");
  });

  it("a route may use only other companies' lanes when one end is a star the company serves (E-127)", () => {
    const { rt } = start(game, 2, { map: "pocket", events: false });
    const s = structuredClone(rt.state as State);
    const g = graphOf(s.map);
    const [a, b] = s.order;
    const home = s.companies[a].home;
    const [l1, n1] = g.adj[home][0];
    const [l2, n2] = g.adj[n1].find(([id, o]) => id !== l1 && o !== home)!;
    s.owner[l1] = b;
    s.owner[l2] = b;
    s.cards[s.companies[a].hand[0]] = { species: 15, from: home, to: n2, d: g.dist[home][n2], fare: 3 };
    s.cards[s.companies[a].hand[1]] = { species: 15, from: n1, to: n2, d: g.dist[n1][n2], fare: 3 };
    const v = seatView(s, a) as any;
    const [h0, h1] = v.hand;
    expect(h0.routes.map((r: any) => r.lanes)).toContainEqual([l1, l2]);
    expect(h0.routes[0].cost).toBe(2);
    // Neither end served by a: no route, though b's lane joins them.
    expect(h1.routes).toEqual([]);
  });

  it("the Spaceport's passengers carry their routes in the seat's view only (E-127)", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const v = seatView(s, s.order[0]) as any;
    expect(v.port.every((p: any) => p === null || Array.isArray(p.routes))).toBe(true);
    expect(JSON.stringify(publicView(s))).not.toContain('"routes"');
  });

  it("every passenger's wish can be met on its map: in a hurry is never more than 3 lanes (E-127)", () => {
    for (const id of Object.keys(MAPS)) {
      const g = graphOf(id);
      for (let seed = 1; seed <= 6; seed++) {
        let x = seed * 9301;
        const random = () => ((x = (x * 16807) % 2147483647) / 2147483647);
        for (const c of dealCards(g, random)) {
          const tr = SPECIES[c.species].trait;
          expect(wishPossible(g, tr, c.from, c.to), `${id} ${SPECIES[c.species].name} ${c.from}→${c.to}`).toBe(true);
          if (tr.t === "hurry") expect(hops(g)[c.from][c.to]).toBeLessThanOrEqual(tr.max);
        }
      }
    }
  });

  it("Suited to the players draws one of the maps for the player count, the same for the same game (E-153, E-180)", () => {
    for (const [n, pair] of [[2, ["pocket", "twin"]], [3, ["trefoil"]], [5, ["ring", "heart"]], [8, ["spiral", "wheel"]]] as [number, string[]][]) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 12; seed++) {
        const map = (startGame(game, n, {}, seed).rt.state as State).map;
        expect(pair).toContain(map);
        expect((startGame(game, n, {}, seed).rt.state as State).map).toBe(map);
        seen.add(map);
      }
      expect([...seen].sort()).toEqual([...pair].sort());
    }
    // A map chosen is the map played, at any number of players.
    for (const id of Object.keys(MAPS)) expect((start(game, 4, { map: id }).rt.state as State).map).toBe(id);
  });

  it("every value of the star map's picture choice has a picture that exists (E-127)", () => {
    const f = game.manifest.settings.find((x: any) => x.key === "map") as any;
    for (const v of f.values) {
      expect(f.pictures[v]?.image, v).toMatch(/^assets\/maps\/\w+\.svg$/);
      expect(readFileSync(join(ROOT, "games", "nebula-express", f.pictures[v].image), "utf8")).toContain("<svg");
    }
    // Each map's detail counts its stars and lanes as maps.js has them (E-155: Twin Moons and Star Wheel said less).
    for (const [id, m] of Object.entries(MAPS) as [string, any][])
      expect(f.pictures[id].detail, id).toMatch(new RegExp(`^${m.stars.length} stars · ${m.lanes.length} lanes · `));
  });

  it("the game length's labels say the rounds the rules play", () => {
    const f = game.manifest.settings.find((x: any) => x.key === "length") as any;
    for (const v of f.values) expect(f.labels[v]).toContain(`(${RULES.rounds[v]} rounds)`);
    for (const v of f.values) expect((start(game, 4, { length: v }).rt.state as State).rounds).toBe(RULES.rounds[v]);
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
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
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

  it("pointing at a trip may show its route: lanes of the map from start to end, else refused (E-127)", () => {
    const { rt } = start(game, 2, { map: "pocket", events: false });
    const g = graphOf((rt.state as State).map);
    const [l1, a, n1] = [g.adj[0][0][0], 0, g.adj[0][0][1]];
    const [l2, n2] = g.adj[n1].find(([id, o]) => id !== l1 && o !== a)!;
    refused(rt, 0, { name: "point", payload: { star: a, lanes: [l1] } }, /No such route/);
    refused(rt, 0, { name: "point", payload: { star: a, to: n2, lanes: [l1] } }, /No such route/);
    refused(rt, 0, { name: "point", payload: { star: a, to: n2, lanes: [l2, l1] } }, /No such route/);
    refused(rt, 0, { name: "point", payload: { star: a, to: n2, lanes: [l1, 9999] } }, /No such route/);
    refused(rt, 0, { name: "point", payload: { star: a, to: n2, lanes: [l1, g.lanes.length] } }, /No such route/);
    refused(rt, 0, { name: "point", payload: { star: a, to: n2, lanes: "1,2" } }, /No such route/);
    const r = onPoint(rt.state as State, 0, { star: a, to: n2, lanes: [l1, l2] }, 1_000_000);
    expect("events" in r && r.events).toEqual([{ name: "point", data: { seat: 0, star: a, to: n2, lanes: [l1, l2] } }]);
    expect(rt.submit(0, { name: "point", payload: { star: a, to: n2, lanes: [l1, l2] } }, "human").ok).toBe(true);
  });
});

describe("who goes first, the order of the round, Pass (E-128)", () => {
  it("the table chooses who goes first on the board: no order before Start, a plate's tap picks, again Random", () => {
    const { rt } = startGame(game, 3, { map: "pocket" });
    const s = rt.state as State;
    expect(s.phase).toBe("starter");
    refused(rt, s.order[0], { name: "lock", payload: { round: 0, order: { kind: "pass" } } }, /chooses who goes first/);
    refused(rt, s.order[0], { name: "select", payload: { order: { kind: "pass" } } }, /chooses who goes first/);
    rt.skipTimer(`pick${s.order[2]}`);
    expect((rt.state as State).starter.pick).toBe(s.order[2]);
    rt.skipTimer(`pick${s.order[2]}`);
    expect((rt.state as State).starter.pick).toBe(null);
    rt.skipTimer(`pick${s.order[1]}`);
    rt.skipTimer("start");
    const t = rt.state as State;
    expect(t.phase).toBe("orders");
    expect(t.round).toBe(1);
    expect(t.firstBeacon).toBe(s.order[1]);
    expect(t.order[t.beacon]).toBe(s.order[1]);
  });

  it("a random pick plays on the board first: round 1 opens after the light show; nobody orders meanwhile (E-133)", () => {
    const { rt, clock } = startGame(game, 3, { map: "pocket" });
    rt.skipTimer("start");
    const s = rt.state as State;
    expect(s.phase).toBe("drawing");
    expect(s.draw?.random).toBe(true);
    expect(s.firstBeacon).toBe(s.draw!.seat);
    refused(rt, s.order[0], { name: "lock", payload: { round: 0, order: { kind: "pass" } } }, /drawing who goes first/);
    clock.advance();
    const t = rt.state as State;
    expect(t.phase).toBe("orders");
    expect(t.round).toBe(1);
    expect(t.order[t.beacon]).toBe(s.draw!.seat);
  });

  it("the light show ends by 2.3 s on the company drawn, inside the rules' hold (E-133)", () => {
    for (let seed = 1; seed < 400; seed++)
      for (const order of [[0, 1], [2, 0, 1, 3], [0, 1, 2, 3, 4, 5, 6, 7]]) {
        const seat = order[seed % order.length];
        const steps = shared.drawSteps({ seat, seed, random: true }, order);
        expect(steps.at(-1).seat).toBe(seat);
        expect(steps.at(-1).final).toBe(true);
        expect(steps.at(-1).at).toBeLessThan(2300);
        expect(steps.at(-1).at + 900 / 3).toBeLessThan(DRAW_SHOW_MS);
      }
  });

  it("AI players alone start at once; the first company goes first again in round 2, then the marker moves clockwise (E-129)", () => {
    const { rt, clock } = startGame(game, 4, { map: "ring", roundSeconds: "10" }, 3, { seats: seats(4, "ai") });
    const s = rt.state as State;
    expect(s.phase).toBe("orders");
    const first = s.beacon;
    for (let r = 1; r <= 4; r++) {
      expect((rt.state as State).beacon).toBe((first + Math.max(0, r - 2)) % 4);
      clock.advance();
    }
  });

  it("orders are carried out by kind: Fly, then Recruit and Pass, then Build, then Refit; a clash goes to the earlier company", () => {
    const { rt } = start(game, 4, { map: "pocket", events: false });
    const s = structuredClone(rt.state as State);
    const g = graphOf(s.map);
    const d = [0, 1, 2, 3].map((i) => s.order[(s.beacon + i) % 4]);
    // The first company builds, the second passes, the third refits, the fourth builds the same lane as the first.
    const home = s.companies[d[0]].home;
    const lane = g.adj[home][0][0];
    const other = s.companies[d[3]];
    const [a, b] = g.lanes[lane];
    other.home = a === home ? b : a; // so the lane touches its network too
    (rt as any).state = s;
    expect(lock(rt, d[0], { kind: "build", lanes: [lane] }).ok).toBe(true);
    expect(lock(rt, d[1], { kind: "pass" }).ok).toBe(true);
    expect(lock(rt, d[2], { kind: "refit", module: "sails" }).ok).toBe(true);
    expect(lock(rt, d[3], { kind: "build", lanes: [lane] }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.last!.steps.map((x) => [x.seat, x.kind])).toEqual([[d[1], "pass"], [d[0], "build"], [d[3], "build"], [d[2], "refit"]]);
    expect(t.owner[lane]).toBe(d[0]);
    expect(t.last!.steps[2].lost).toEqual([lane]);
  });

  it("Pass is always legal (+1¢); Recruit needs a pick and room: booked out, Pass instead, also when the time runs out", () => {
    const { rt, clock } = start(game, 2, { map: "pocket", roundSeconds: "10", events: false });
    const s = structuredClone(rt.state as State);
    const [a, b] = s.order;
    refused(rt, a, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: [] } } }, /Pick a passenger/);
    s.companies[a].hand = [...s.companies[a].hand, ...s.deck.slice(0, 2)];
    s.deck = s.deck.slice(2);
    (rt as any).state = s;
    refused(rt, a, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: ["deck"] } } }, /Booked out \(5 of 5 passengers\)/);
    const credits = s.companies[b].credits;
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    clock.advance(); // a's time runs out: booked out, it passes
    const t = rt.state as State;
    expect(t.last!.orders[a]).toBe("pass");
    expect(t.companies[b].credits).toBe(credits + 1 + 1); // Pass 1, income 1
  });

  it("showing the company's network is a point: nothing else changes, at most every 3 s, nothing more in it", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    refused(rt, 0, { name: "point", payload: { network: true, star: 2 } }, /No such point/);
    refused(rt, 0, { name: "point", payload: { network: "yes" } }, /No such point/);
    const r = onPoint(rt.state as State, 0, { network: true }, 1_000_000);
    expect("events" in r && r.events).toEqual([{ name: "point", data: { seat: 0, network: true } }]);
    expect(rt.submit(0, { name: "point", payload: { network: true } }, "human").ok).toBe(true);
    refused(rt, 0, { name: "point", payload: { network: true } }, /Wait a moment/);
  });
});

describe("45 passengers, never two at once, perks, sending back (E-129)", () => {
  const inPlay = (s: State) => [...Object.values(s.companies).flatMap((c) => c.hand), ...s.port.filter((p): p is number => p !== null)].map((id) => s.cards[id].species);
  it("never has the same passenger twice in hands and at the Spaceport, at 8 players over many seeds and whole games", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { rt, clock } = startGame(game, 8, { roundSeconds: "10" }, seed, { seats: seats(8, "ai") });
      const s0 = rt.state as State;
      expect(new Set(inPlay(s0)).size).toBe(inPlay(s0).length);
      if (seed > 6) continue;
      for (let guard = 0; !rt.over && guard < 400; guard++) {
        const s = rt.state as State;
        const seat = s.order.find((x) => !s.locked[x]);
        if (seat === undefined || s.phase !== "orders") {
          clock.advance();
          continue;
        }
        const m = rt.aiIntent(seat, () => 0.5);
        if (m) rt.submit(seat, m, "ai");
        else clock.advance();
        const t = rt.state as State;
        expect(new Set(inPlay(t)).size, `seed ${seed} round ${t.round}`).toBe(inPlay(t).length);
      }
    }
  }, 120_000);

  it("the perks: Homebody ends on your network, Chatterbox counts the others in the Fly, Collector three kinds", () => {
    const { rt } = start(game, 2, { map: "pocket", events: false });
    const s = rt.state as State;
    const g = graphOf(s.map);
    const seat = s.order[0];
    const home = s.companies[seat].home;
    const [l1, n1] = g.adj[home][0];
    const owner = s.owner.map(() => -1);
    owner[l1] = seat;
    const fc = { g, owner, seat, served: g.map.stars.map((_, i) => i === home || i === n1), ev: { kind: "calm" as const }, modules: [], toll: 1 };
    const idOf = (id: string) => SPECIES.findIndex((x) => x.id === id);
    const card = (sp: string, from: number, to: number) => ({ species: idOf(sp), from, to, d: g.dist[from][to], fare: 2 });
    expect(judgeTrip(fc as any, card("snoozle", n1, home), { lanes: [l1] }).traitSmiles).toBe(3);
    expect(judgeTrip(fc as any, card("honkadoodles", home, n1), { lanes: [l1] }, 1).traitSmiles).toBe(1);
    expect(judgeTrip(fc as any, card("honkadoodles", home, n1), { lanes: [l1] }, 0).traitSmiles).toBe(0);
    const kinds = new Set([g.map.stars[home].c, g.map.stars[n1].c]).size;
    expect(judgeTrip(fc as any, card("frostine", home, n1), { lanes: [l1] }).traitSmiles).toBe(kinds >= 3 ? 3 : 0);
  });

  it("Recruit may first send passengers back to the bottom of the deck; only your own, each once", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    const mine = s.companies[a].hand;
    refused(rt, a, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: ["deck"], back: [s.companies[b].hand[0]] } } }, /your own passengers/);
    refused(rt, a, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: ["deck"], back: [mine[0], mine[0]] } } }, /your own passengers/);
    refused(rt, a, { name: "lock", payload: { round: 1, order: { kind: "recruit", take: ["deck", "deck", "deck"], back: [mine[0]] } } }, /Take up to 2/);
    expect(lock(rt, a, { kind: "recruit", take: ["deck", "deck"], back: [mine[0], mine[1]] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.companies[a].hand).toHaveLength(3);
    expect(t.companies[a].hand).not.toContain(mine[0]);
    expect(t.deck.slice(-2)).toEqual([mine[0], mine[1]]);
    expect(t.last!.steps.find((x) => x.seat === a)!.back).toBe(2);
  });
});

describe("a passenger shown on the board (E-129)", () => {
  it("shows one of your passengers or the Spaceport's, turned by the fling; nobody else's; at most every 3 s", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    refused(rt, a, { name: "show", payload: { card: s.companies[b].hand[0], turn: 0 } }, /not yours/);
    refused(rt, a, { name: "show", payload: { card: s.companies[a].hand[0], turn: 270 } }, /No such turn/);
    const r = onShow(s, a, { card: s.companies[a].hand[0], turn: -90 }, 1_000_000);
    const c = s.cards[s.companies[a].hand[0]];
    expect("events" in r && r.events).toEqual([{ name: "show", data: { seat: a, card: s.companies[a].hand[0], species: c.species, from: c.from, to: c.to, fare: c.fare, turn: -90 } }]);
    expect(rt.submit(a, { name: "show", payload: { card: s.port[0], turn: 45 } }, "human").ok).toBe(true);
    refused(rt, a, { name: "show", payload: { card: s.port[0], turn: 45 } }, /Wait a moment/);
  });
  it("one card on the board at a time; only the company that flung it takes it back (E-133)", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    refused(rt, a, { name: "hide", payload: {} }, /No card of yours/);
    const r1 = onShow(s, a, { card: s.companies[a].hand[0], turn: 0 }, 1_000_000);
    const s1 = (r1 as any).state as State;
    expect(s1.shown).toEqual({ seat: a, card: s.companies[a].hand[0] });
    expect((seatView(s1, b) as any).shown).toEqual({ seat: a, card: s.companies[a].hand[0] });
    const r2 = onShow(s1, b, { card: s.companies[b].hand[0], turn: 0 }, 1_000_100);
    const s2 = (r2 as any).state as State;
    expect(s2.shown).toEqual({ seat: b, card: s.companies[b].hand[0] });
    expect("reject" in onHide(s2, a, 1_010_000)).toBe(true);
    expect((onHide(s2, b, 1_001_000) as any).reject).toMatch(/Wait a moment/);
    const r3 = onHide(s2, b, 1_010_000) as any;
    expect(r3.state.shown).toBeNull();
    expect(r3.events).toEqual([{ name: "hide", data: { seat: b } }]);
  });
  it("a card on the board goes once its passenger leaves the flinger's hand and the Spaceport", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    const card = s.companies[a].hand[0];
    expect(rt.submit(a, { name: "show", payload: { card, turn: 0 } }, "human").ok).toBe(true);
    expect(lock(rt, a, { kind: "recruit", take: ["deck"], back: [card] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.companies[a].hand).not.toContain(card);
    expect(t.shown).toBeNull();
  });
});

describe("the Solar flare's Sun stars pointed at (E-134)", () => {
  it("only while a Solar flare is now or next; at most every 3 s; nothing else changes", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a] = s.order;
    const calm = { ...s, event: { kind: "calm" }, next: { kind: "calm" } } as State;
    expect((onPoint(calm, a, { flare: true }, 1_000_000) as any).reject).toMatch(/No Solar flare/);
    const flare = { ...s, event: { kind: "calm" }, next: { kind: "flare" } } as State;
    expect((onPoint(flare, a, { flare: true, star: 1 }, 1_000_000) as any).reject).toMatch(/No such point/);
    const r = onPoint(flare, a, { flare: true }, 1_000_000) as any;
    expect(r.events).toEqual([{ name: "point", data: { seat: a, flare: true } }]);
    expect((onPoint(r.state, a, { flare: true }, 1_001_000) as any).reject).toMatch(/Wait a moment/);
  });
});

describe("a passenger ready to fly (E-137)", () => {
  it("needs a route whose tolls the credits cover, the route chosen counting", () => {
    const h = { routes: [{ lanes: [1, 2], cost: 3, smiles: 4 }, { lanes: [5], cost: 1, smiles: 3 }] };
    expect(shared.flyable({ routes: [] }, 10)).toBe(false);
    expect(shared.flyable(h, 2)).toBe(false); // the first route: 3¢ of tolls, 2¢ on hand
    expect(shared.flyable(h, 3)).toBe(true);
    expect(shared.flyable(h, 2, 1)).toBe(true); // the second route is cheap enough
    expect(shared.flyable(h, 1, 3)).toBe(true); // wraps round to the second
    expect(shared.flyable(h, 0, 3)).toBe(false);
    expect(shared.flyable(h, 1, null)).toBe(true); // any route: the second fits
    expect(shared.flyable(h, 0, null)).toBe(false);
  });
  it("the Fly tile counts with it (deck.js uses flyable for 'k ready')", () => {
    const deck = readFileSync(new URL("../games/nebula-express/deck.js", import.meta.url), "utf8");
    expect(deck).toMatch(/const ready = view\.hand\.filter\(\(h\) => flyable\(h, mine\(\)\.credits, null\)\)\.length;/);
  });
});

describe("no space events (E-137)", () => {
  it("the views say so, and every event stays calm", () => {
    const { rt } = start(game, 2, { map: "pocket", events: false });
    const s = rt.state as State;
    expect((publicView(s) as any).eventsOn).toBe(false);
    expect((seatView(s, s.order[0]) as any).eventsOn).toBe(false);
    expect([s.event.kind, s.next.kind]).toEqual(["calm", "calm"]);
    const { rt: on } = start(game, 2, { map: "pocket" });
    expect((publicView(on.state as State) as any).eventsOn).toBe(true);
  });
});

describe("refit with three modules (E-144)", () => {
  it("is refused: no more room", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = structuredClone(rt.state as State);
    const a = s.order[0];
    s.companies[a].credits = 50;
    expect(checkOrder(s, a, { kind: "refit", module: "cabin" })).toBeNull();
    s.companies[a].modules = ["warp", "lounge", "sails"];
    expect(checkOrder(s, a, { kind: "refit", module: "cabin" })).toMatch(/At most 3 modules/);
  });
});

describe("two companies recruit the same Spaceport passenger (E-206)", () => {
  const both = (rt: any, a: number, b: number) => {
    expect(lock(rt, a, { kind: "recruit", take: [0] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "recruit", take: [0] }).ok).toBe(true);
  };
  it("the first company gets it; the other is told who was first, and draws another (never the same one)", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    const card = s.port[0]!;
    const species = s.cards[card].species;
    const handsBefore = { [a]: [...s.companies[a].hand], [b]: [...s.companies[b].hand] };
    both(rt, a, b);
    const t = rt.state as State;
    const steps = t.last!.steps.filter((x) => x.kind === "recruit");
    const [first, second] = steps;
    expect(first.took).toEqual([card]);
    expect(first.lostTo).toBeUndefined();
    expect(second.took).toEqual([]);
    expect(second.lostTo).toEqual([{ seat: first.seat, species }]);
    expect(second.blind).toBe(1);
    expect(second.short).toBeUndefined();
    const got = t.companies[second.seat].hand.filter((id) => !handsBefore[second.seat].includes(id));
    expect(got).toHaveLength(1);
    expect(got[0]).not.toBe(card);
    // No passenger is held twice, or held and shown at the Spaceport.
    const all = [...Object.values(t.companies).flatMap((c) => c.hand), ...t.port.filter((x): x is number => x !== null)];
    expect(new Set(all).size).toBe(all.length);
    const name = (seat: number) => ["Ann", "Bob"][seat] ?? `Seat ${seat}`;
    expect(shared.recruitLost(second, name)).toEqual([`lost ${shared.SPECIES_INFO[species].name} to ${name(first.seat)}`]);
    expect(shared.recruitText(second)).toBe("recruited 1");
  });
  it("with no passenger left in the deck, the other gets none, and is told so", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = structuredClone(rt.state as State);
    const [a, b] = s.order;
    s.deck = [];
    for (const c of Object.values(s.companies)) c.delivered = [];
    (rt as any).state = s;
    both(rt, a, b);
    const second = (rt.state as State).last!.steps.filter((x) => x.kind === "recruit")[1];
    expect(second.blind).toBe(0);
    expect(second.short).toBe(1);
    expect(second.lostTo).toHaveLength(1);
    expect(shared.recruitText(second)).toBe("recruited 0");
    expect(shared.recruitLost(second, String)).toEqual([`lost ${shared.SPECIES_INFO[second.lostTo![0].species].name} to ${second.lostTo![0].seat}`, "found no passenger left"]);
  });
});

describe("sending back alone, and delivered passengers travelling again (E-144)", () => {
  it("a Recruit may only send back (+1¢); refused when it neither takes nor sends back", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = rt.state as State;
    const [a, b] = s.order;
    const mine = [...s.companies[a].hand];
    expect(checkOrder(s, a, { kind: "recruit", take: [] })).toMatch(/send one back/);
    expect(checkOrder(s, a, { kind: "recruit", take: [], back: [mine[0]] })).toBeNull();
    const credits = s.companies[a].credits;
    expect(lock(rt, a, { kind: "recruit", take: [], back: [mine[0]] }).ok).toBe(true);
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.companies[a].hand).toEqual(mine.slice(1));
    expect(t.companies[a].credits).toBe(credits + 1 + 1); // Recruit's 1¢ and the round's income
    const st = t.last!.steps.find((x) => x.seat === a)!;
    expect(st.back).toBe(1);
    expect(shared.recruitText(st)).toBe("sent back 1");
    expect(shared.recruitText({ took: [1], blind: 1, back: 1 })).toBe("recruited 2, sent back 1");
  });
  it("when no card left may come, delivered passengers go back to the deck, oldest first, and fill the Spaceport", () => {
    const { rt } = start(game, 2, { map: "pocket" });
    const s = structuredClone(rt.state as State);
    const [a, b] = s.order;
    const busy = new Set([...s.companies[a].hand, ...s.companies[b].hand, ...s.port.filter((x): x is number => x !== null)].map((id) => s.cards[id].species));
    // Every card left in the deck is of a passenger in play; two others were delivered, one by each company.
    const free = s.cards.map((_, id) => id).filter((id) => !busy.has(s.cards[id].species));
    const first = free[0], second = free.find((id) => s.cards[id].species !== s.cards[first].species)!;
    s.deck = s.deck.filter((id) => busy.has(s.cards[id].species));
    s.companies[a].delivered = [first];
    s.companies[b].delivered = [second];
    const gone = s.port[0]!;
    s.port[0] = null;
    s.deck = s.deck.filter((id) => s.cards[id].species !== s.cards[gone].species); // (its twin would come)
    (rt as any).state = s;
    expect(lock(rt, a, { kind: "pass" }).ok).toBe(true);
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    const t = rt.state as State;
    expect(t.port[0]).toBe(first); // the oldest delivery: the first company's first
    expect(t.deck).toContain(second); // the other waits at the bottom of the deck
    expect(t.companies[a].delivered).toEqual([first]); // still in its delivered row
  });
});

describe("AI players' time to choose (E-147)", () => {
  it("is the same for the same round and seat, 0…1, and differs between seats", () => {
    const shares = Array.from({ length: 200 }, (_, i) => shared.aiThinkShare(i % 25, Math.floor(i / 25)));
    expect(shares.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(shared.aiThinkShare(3, 2)).toBe(shared.aiThinkShare(3, 2));
    expect(new Set(shares.map((x) => x.toFixed(6))).size).toBeGreaterThan(190);
    const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
  });
  it("is the board's: the rules draw no time and no chance for it", () => {
    const rules = readFileSync(new URL("../games/nebula-express/engine/game.ts", import.meta.url), "utf8");
    expect(rules).not.toMatch(/Math\.random|Date\.now|aiThink/);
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
  it("Eternity (32 rounds, E-147) runs to a proper end at 2 and 8 players: enough events, passengers that travel again", () => {
    for (const [n, map] of [[2, "pocket"], [8, "spiral"]] as [number, string][]) {
      const aiOptions = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level: ["normal", "hard", "easy"][i % 3], character: ["tycoon", "guide", "baron", "explorer", "shuttle"][i % 5] }]));
      const { rt, clock } = start(game, n, { map, length: "eternity" }, n * 31, { aiOptions, seats: seats(n, "ai") });
      const s0 = rt.state as State;
      expect(s0.rounds).toBe(32);
      expect(s0.bag.length).toBeGreaterThanOrEqual(32); // an event for every round
      for (let k = 0; k < 5000 && !rt.over; k++) {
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
      const t = rt.state as State;
      // To the last round, or earlier when the last lane went; never for want of passengers.
      expect(t.ending === "rounds" ? t.round : t.ending).toBe(t.ending === "rounds" ? 32 : "lanes");
      expect(t.port.every((x) => x !== null) || t.ending === "lanes").toBe(true);
      expect(replaysExactly(game, rt)).toBe(true);
      expect(game.def.isOver(t)!.text).toMatch(/wins? with/);
    }
    const { rt } = start(game, 2, { map: "pocket", length: "extralong" });
    expect((rt.state as State).rounds).toBe(24);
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
    expect(lock(rt, b, { kind: "pass" }).ok).toBe(true);
    // The end waits for the board to show the last round (E-138): no final score, no winner yet; the phones can't order.
    const e = rt.state as State;
    expect(e.phase).toBe("ending");
    for (const c of Object.values(e.companies)) expect(c.final).toBeNull();
    expect((seatView(e, a) as any).winners).toEqual([]);
    refused(rt, a, { name: "lock", payload: { round: e.round, order: { kind: "pass" } } }, /./);
    // The standings' outlook (E-161): the Smiles each company has once the final score is added.
    const outlook = Object.fromEntries(publicView(e).companies.map((c) => [c.seat, c.outlook]));
    // The board fires "over" early when it has shown the round (or the wait runs out).
    rt.skipTimer("over");
    const t = rt.state as State;
    expect(t.phase).toBe("over");
    expect(t.ending).toBe("lanes");
    for (const c of Object.values(t.companies)) expect(c.final).not.toBeNull();
    expect(t.companies[a].final!.penalty).toBe(t.companies[a].hand.length);
    for (const c of publicView(t).companies) expect([c.smiles, c.outlook]).toEqual([outlook[c.seat], outlook[c.seat]]);
  });
});

describe("a passenger that can never be flown is marked on the phone (E-207)", () => {
  const m = MAPS.pocket;
  const at = (star: number) => m.lanes.flatMap(([a, b], id) => (a === star || b === star ? [id] : []));
  const [from, to] = m.lanes[0];
  const others = (owner: number[], star: number) => at(star).forEach((id) => (owner[id] = 1));
  it("only when every lane at both its stars is another company's and neither is the home", () => {
    const home = m.stars.findIndex((_, i) => i !== from && i !== to);
    const owner = m.lanes.map(() => -1);
    expect(shared.stranded(m, owner, 0, home, from, to)).toBe(false); // free lanes: it may still be built
    others(owner, from);
    expect(shared.stranded(m, owner, 0, home, from, to)).toBe(false); // the other end is still open
    others(owner, to);
    expect(shared.stranded(m, owner, 0, home, from, to)).toBe(true);
    expect(shared.stranded(m, owner, 0, from, from, to)).toBe(false); // an end at the home is a stop
    owner[at(to)[0]] = 0;
    expect(shared.stranded(m, owner, 0, home, from, to)).toBe(false); // an own lane at an end
  });
  it("is shown light red on the phone's card", () => {
    expect(readFileSync(join(ROOT, "games/nebula-express/deck.css"), "utf8")).toMatch(/\.ned-card\.ned-portcard\.ned-linked\.ned-stranded \{ background: #F8E2DF; \}/);
    expect(readFileSync(join(ROOT, "games/nebula-express/deck.js"), "utf8")).toContain('stranded(m(), view.owner, view.me, mine().home, h.from, h.to) ? " ned-stranded"');
  });
});

describe("an event's two ends: one button on the phone for the board (E-208)", () => {
  it("the event's map sheet points at both ends at once, with the Comet's lane", () => {
    const deck = readFileSync(join(ROOT, "games/nebula-express/deck.js"), "utf8");
    expect(deck).toContain('stars.length === 2 ? (ev.kind === "wormhole" ? "↔" : "–") : null');
    // A lane chip (What happened to you: a lane claimed or lost) opens the same: one button for the lane.
    expect(deck).toContain('isLane ? [Number(t.dataset.laneOf)] : [], null, isLane ? "–" : "↔")');
    expect(deck).toMatch(/sheet\.pairSep && view\.phase !== "over" \? `<button type="button" class="ned-point" data-point="\$\{sheet\.stars\[0\]\}" data-to="\$\{sheet\.stars\[1\]\}"/);
  });
});
