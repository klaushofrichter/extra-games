// Nebula Express (E-195): the clusters' outlines for the board's highlight, the passengers' home stars, the star
// panel's data, and the trips counted through each star.
import { beforeAll, describe, expect, it } from "vitest";
import { MAPS } from "../games/nebula-express/assets/maps.js";
// @ts-ignore: a plain browser module of the game, with no types
import * as shared from "../games/nebula-express/assets/shared.js";
import { graphOf, hops, SPECIES, laneEnds, linkedRoute } from "../games/nebula-express/engine/core.ts";
import { publicView, type State } from "../games/nebula-express/engine/game.ts";
import { loadGame, seats, start as startGame, type Game } from "./harness.ts";
import { clusterShape } from "../scripts/nebula-shapes.ts";

type Pt = { x: number; y: number };
const loops = (flat: number[][]) => flat.map((l) => Array.from({ length: l.length / 2 }, (_, i) => ({ x: l[2 * i], y: l[2 * i + 1] })));
/** Even-odd: inside an odd number of the loops (an outer loop, not a hole in it). */
function inside(ls: Pt[][], p: Pt) {
  let n = 0;
  for (const l of ls)
    for (let i = 0, j = l.length - 1; i < l.length; j = i++)
      if (l[i].y > p.y !== l[j].y > p.y && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) n++;
  return n % 2 === 1;
}
const edgeDist = (ls: Pt[][], p: Pt) => {
  let best = Infinity;
  for (const l of ls)
    for (let i = 0; i < l.length; i++) {
      const a = l[i], b = l[(i + 1) % l.length], dx = b.x - a.x, dy = b.y - a.y, q = dx * dx + dy * dy;
      const t = q ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / q)) : 0;
      best = Math.min(best, Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y));
    }
  return best;
};

describe("the clusters' outlines (E-195)", () => {
  for (const m of Object.values(MAPS))
    it(`${m.name}: every cluster's outline holds its own stars and no other cluster's star, and is a valid path`, () => {
      const overlaps: string[] = [];
      m.clusters.forEach((c, k) => {
        expect(c.shape.out.length).toBeGreaterThan(0);
        expect(c.shape.fade).toBeGreaterThanOrEqual(12);
        for (const l of [...c.shape.out, ...c.shape.inner]) {
          expect(l.length % 2).toBe(0);
          expect(l.length / 2).toBeGreaterThanOrEqual(4);
          expect(l.every(Number.isInteger)).toBe(true);
          expect(shared.smoothPath(l)).toMatch(/^M-?\d+,-?\d+(C(-?[\d.]+,-?[\d.]+ ){2}-?\d+,-?\d+)+Z$/);
        }
        const out = loops(c.shape.out);
        m.stars.forEach((s, i) => {
          if (s.k === k) {
            expect(inside(out, s), `${s.n} in ${c.name}`).toBe(true);
            expect(edgeDist(out, s), `${s.n}'s picture inside ${c.name}`).toBeGreaterThan(26);
          } else if (inside(out, s) || edgeDist(out, s) < 30) overlaps.push(`${s.n} (${m.clusters[s.k].name}) in or near ${c.name}`);
        });
        // The inset lies inside the outline.
        for (const p of loops(c.shape.inner).flat()) expect(inside(out, p)).toBe(true);
        // Two clusters' outlines never overlap.
        m.clusters.forEach((d, j) => {
          if (j === k) return;
          for (const p of loops(d.shape.out).flat()) if (inside(out, p)) overlaps.push(`${d.name}'s outline enters ${c.name}`);
        });
      });
      expect(overlaps).toEqual([]);
    });
});

/** A loop's Catmull-Rom curve as the board draws it (smoothPath), sampled ten times per piece. */
function curve(l: Pt[]) {
  const out: Pt[] = [];
  for (let i = 0, n = l.length; i < n; i++) {
    const a = l[(i - 1 + n) % n], b = l[i], c = l[(i + 1) % n], e = l[(i + 2) % n];
    const c1 = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 }, c2 = { x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 };
    for (let t = 0; t < 1; t += 0.1) {
      const u = 1 - t;
      out.push({ x: u * u * u * b.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * c.x, y: u * u * u * b.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * c.y });
    }
  }
  return out;
}
const signedArea = (l: Pt[]) => l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p.x * q.y - q.x * p.y; }, 0) / 2;

describe("joined, fitted outlines on the Trefoil Galaxy (E-201)", () => {
  const m = MAPS.trefoil;
  const drawn = m.clusters.map((c) => loops(c.shape.out).map(curve));
  it("one area per cluster, holding its own stars, with every other cluster's star outside", () => {
    m.clusters.forEach((c, k) => {
      const ls = drawn[k], big = ls.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));
      expect(ls.filter((l) => Math.sign(signedArea(l)) === Math.sign(signedArea(big))).length, c.name).toBe(1);
      m.stars.forEach((s) => {
        if (s.k === k) expect(inside(ls, s) && edgeDist(ls, s) > 26, `${s.n} in ${c.name}`).toBe(true);
        else expect(!inside(ls, s) && edgeDist(ls, s) >= 30, `${s.n} outside ${c.name}`).toBe(true);
      });
    });
  });
  it("no two clusters overlap, and at least 6 px lie between them (the curves as drawn)", () => {
    let gap = Infinity;
    m.clusters.forEach((c, k) =>
      m.clusters.forEach((d, j) => {
        if (j === k) return;
        for (const p of drawn[j].flat()) {
          expect(inside(drawn[k], p), `${d.name} enters ${c.name}`).toBe(false);
          gap = Math.min(gap, edgeDist(drawn[k], p));
        }
      }),
    );
    expect(gap).toBeGreaterThanOrEqual(6);
  });
  it("the other maps keep E-195's outlines", () => {
    for (const o of Object.values(MAPS)) if (o.id !== "trefoil") o.clusters.forEach((c, k) => expect(c.shape, `${o.name}: ${c.name}`).toEqual(clusterShape(o.stars, k)));
  });
});

describe("the passengers' home stars (E-195)", () => {
  const ids = new Set(SPECIES.map((s) => s.id));
  for (const m of Object.values(MAPS))
    it(`${m.name}: at most one kind of passenger per star, at most two stars each, matched to their wishes`, () => {
      const homes = m.stars.filter((s) => s.h);
      expect(homes.length).toBeGreaterThan(m.stars.length / 3);
      expect(homes.length).toBeLessThan(m.stars.length); // some stars have nobody
      for (const s of homes) expect(ids.has(s.h!)).toBe(true);
      const count = new Map<string, number>();
      for (const s of homes) count.set(s.h!, (count.get(s.h!) ?? 0) + 1);
      for (const n of count.values()) expect(n).toBeLessThanOrEqual(2);
      expect(count.size).toBeLessThan(SPECIES.length); // some passengers are wanderers here
      for (const [i, s] of m.stars.entries()) {
        if (!s.h) continue;
        const tr = SPECIES.find((x) => x.id === s.h)!.trait;
        if (tr.t === "loves") expect(s.c, `${s.n}: ${s.h} loves ${tr.kind}`).toBe(tr.kind);
        if (tr.t === "avoids") expect(s.c).not.toBe(tr.kind);
        if (tr.t === "sight") expect(m.sights.some((x) => x.star === i)).toBe(true);
        if (tr.t === "penny") throw new Error("penny-pinchers never pay rent");
      }
    });
  it("a passenger card names its home stars on the map, or calls it a wanderer", () => {
    const m = MAPS.pocket;
    const kai = SPECIES.findIndex((s) => s.id === "kai");
    const at = m.stars.flatMap((s, i) => (s.h === "kai" ? [i] : []));
    expect(shared.homeStars(m, kai)).toEqual(at);
    expect(shared.homeText(m, kai)).toBe(at.length ? `Home: ${at.map((i) => m.stars[i].n).join(", ")}` : "A wanderer");
    const scrimpy = SPECIES.findIndex((s) => s.id === "scrimpy"); // a Penny-pincher: never a home
    expect(shared.homeText(m, scrimpy)).toBe("A wanderer");
    for (const [i, s] of m.stars.entries()) if (s.h) expect(shared.homeLore(m, i)).toContain(SPECIES.find((x) => x.id === s.h)!.name);
  });
});

describe("the star panel and the trips through each star (E-195)", () => {
  let game: Game;
  beforeAll(async () => {
    game = await loadGame("nebula-express");
  });
  it("counts every delivered trip's middle stars, and the panel adds the starts and ends from the delivered rows", () => {
    for (const [n, map] of [[3, "trefoil"], [4, "heart"]] as [number, string][]) {
      const aiOptions = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level: "normal" }]));
      const { rt, clock } = startGame(game, n, { map }, 7 * n, { aiOptions, seats: seats(n, "ai") });
      const g = graphOf(map);
      const expected = new Array(g.n).fill(0);
      let seen: unknown = null;
      for (let k = 0; k < 2000 && !rt.over; k++) {
        const s = rt.state as State;
        if (s.last && s.last !== seen && JSON.stringify(s.last) !== JSON.stringify(seen)) {
          seen = structuredClone(s.last);
          for (const st of s.last.steps)
            for (const t of st.trips ?? []) {
              let at = s.cards[t.card].from;
              t.lanes.forEach((id, j) => {
                const [a, b] = laneEnds(g, s.last!.event, id);
                at = a === at ? b : a;
                if (j < t.lanes.length - 1) expected[at]++;
              });
            }
        }
        if (s.phase !== "orders") {
          clock.advance();
          continue;
        }
        for (let seat = 0; seat < n; seat++) {
          if ((rt.state as State).phase !== "orders") break;
          const mv = rt.aiIntent(seat, () => 0.37);
          if (mv) expect(rt.submit(seat, mv, "ai").ok).toBe(true);
        }
      }
      const s = rt.state as State;
      expect(s.through).toEqual(expected);
      expect(expected.some((x) => x > 0)).toBe(true);
      const view = publicView(s);
      expect(view.through).toEqual(expected);
      const m = MAPS[map];
      const delivered = Object.values(s.companies).flatMap((c) => c.delivered.map((id) => s.cards[id]));
      for (let i = 0; i < g.n; i++) {
        const p = shared.starInfo(m, view, i);
        const started = delivered.filter((d) => d.from === i).length, ended = delivered.filter((d) => d.to === i).length;
        expect(p.travels).toEqual({ total: started + ended + expected[i], started, ended, through: expected[i] });
        expect(p.departed).toBe(started);
        expect(p.arrived).toBe(ended);
        expect(p.lanes.length).toBe(g.adj[i].length);
        for (const l of p.lanes) expect(l.owner).toBe(s.owner[l.id] >= 0 ? s.owner[l.id] : null);
        expect(p.cluster.name).toBe(m.clusters[m.stars[i].k].name);
        expect(p.homes).toEqual(Object.values(s.companies).filter((c) => c.home === i).map((c) => c.seat));
      }
    }
  });
  it("shows only what everyone sees: the Spaceport's passengers, never a hand", () => {
    const m = MAPS.pocket;
    const star = m.stars.findIndex((s) => s.h);
    const sp = SPECIES.findIndex((s) => s.id === m.stars[star].h);
    const other = (star + 1) % m.stars.length;
    const view = {
      owner: m.lanes.map(() => -1),
      port: [{ id: 1, species: sp, from: star, to: other }, { id: 2, species: 3, from: other, to: star }, null, null],
      companies: [{ seat: 0, home: star, delivered: [{ id: 5, species: 9, from: other, to: star }] }],
      event: { kind: "calm" },
      through: m.stars.map(() => 2),
      // a hand is never in the public view; even if it were, the panel would not read it
      hand: [{ id: 9, species: 4, from: star, to: other }],
    };
    const p = shared.starInfo(m, view, star);
    expect(p.waiting).toEqual([sp]);
    expect(p.wanting).toEqual([3]);
    expect(p.arrived).toBe(1);
    expect(p.departed).toBe(0);
    expect(p.travels).toEqual({ total: 3, started: 0, ended: 1, through: 2 });
    expect(p.homes).toEqual([0]);
    expect(p.lanes.every((l: { owner: number | null }) => l.owner === null)).toBe(true);
    expect(p.species).toMatchObject({ index: sp, waiting: true, delivered: false });
    expect(p.species.lore.length).toBeGreaterThan(10);
    const plain = m.stars.findIndex((s) => !s.h);
    expect(shared.starInfo(m, view, plain).species).toBeNull();
  });
});

describe("Spaceport passengers whose start and end are joined, as they wish (E-195)", () => {
  const g = graphOf("pocket");
  const m = g.map;
  const sp = (id: string) => SPECIES.findIndex((s) => s.id === id);
  const card = (id: string, from: number, to: number) => ({ species: sp(id), from, to, d: g.dist[from][to], fare: 1 });
  /** Every simple path of `n` lanes, as [stars, lanes]. */
  function paths(n: number): [number[], number[]][] {
    const out: [number[], number[]][] = [];
    const walk = (stars: number[], lanes: number[]) => {
      if (lanes.length === n) return void out.push([stars, lanes]);
      for (const [id, o] of g.adj[stars[stars.length - 1]]) if (!stars.includes(o)) walk([...stars, o], [...lanes, id]);
    };
    for (let s = 0; s < g.n; s++) walk([s], []);
    return out;
  }
  /** These lanes claimed, by companies in turn (whoever claimed them does not matter). */
  const claimed = (lanes: number[]) => g.lanes.map((_, id) => (lanes.includes(id) ? lanes.indexOf(id) % 3 : -1));
  const twoLanes = () => paths(2).filter(([st]) => !g.adj[st[0]].some(([, o]) => o === st[2]));

  it("joined by anyone's lanes: any passenger without a condition, Shy, Penny-pincher and Homebody too", () => {
    const [stars, lanes] = twoLanes()[0];
    for (const id of ["squidge", "moxxi", "bonk", "snoozle", "kai", "rumblebelly", "blorbs", "honkadoodles"])
      expect(linkedRoute(g, claimed(lanes), card(id, stars[0], stars[2])), id).toEqual(lanes);
    expect(linkedRoute(g, claimed(lanes.slice(0, 1)), card("squidge", stars[0], stars[2]))).toBeNull(); // not joined
    expect(linkedRoute(g, g.lanes.map(() => -1), card("squidge", stars[0], stars[2]))).toBeNull(); // nothing claimed
  });
  it("in a hurry: at most 3 lanes", () => {
    const [stars, lanes] = paths(4).find(([st]) => hops(g)[st[0]][st[4]] === 4)!;
    expect(linkedRoute(g, claimed(lanes), card("zippa", stars[0], stars[4]))).toBeNull();
    expect(linkedRoute(g, claimed(lanes), card("squidge", stars[0], stars[4]))).toEqual(lanes);
    const [s3, l3] = paths(3)[0];
    expect(linkedRoute(g, claimed(l3), card("zippa", s3[0], s3[3]))).not.toBeNull();
  });
  it("Thrill-seeker: a hyperlane on the way", () => {
    const hyper = g.lanes.findIndex(([, , l]) => l === 3);
    const short = g.lanes.findIndex(([, , l]) => l === 1);
    const [a, b] = g.lanes[hyper], [c, d] = g.lanes[short];
    expect(linkedRoute(g, claimed([hyper]), card("lulu", a, b))).toEqual([hyper]);
    expect(linkedRoute(g, claimed([short]), card("lulu", c, d))).toBeNull();
  });
  it("avoids a kind: no such star between the ends", () => {
    const via = (kind: string, not: boolean) => twoLanes().find(([st]) => (m.stars[st[1]].c === kind) !== not)!;
    const [s1, l1] = via("yellow", false), [s2, l2] = via("yellow", true);
    expect(linkedRoute(g, claimed(l1), card("yorvi", s1[0], s1[2]))).toBeNull();
    expect(linkedRoute(g, claimed(l2), card("yorvi", s2[0], s2[2]))).toEqual(l2);
  });
  it("Sightseer: past a sight", () => {
    const sight = new Set(m.sights.map((x) => x.star));
    const plain = g.lanes.findIndex(([a, b]) => !sight.has(a) && !sight.has(b));
    const seen = g.lanes.findIndex(([a, b]) => sight.has(a) !== sight.has(b));
    const [a, b] = g.lanes[plain], [c, d] = g.lanes[seen];
    expect(linkedRoute(g, claimed([plain]), card("nana", a, b))).toBeNull();
    expect(linkedRoute(g, claimed([seen]), card("nana", c, d))).toEqual([seen]);
  });
  it("Collector: three kinds of star on the way", () => {
    const three = twoLanes().find(([st]) => new Set(st.map((x) => m.stars[x].c)).size === 3)!;
    const two = twoLanes().find(([st]) => new Set(st.map((x) => m.stars[x].c)).size < 3)!;
    expect(linkedRoute(g, claimed(three[1]), card("frostine", three[0][0], three[0][2]))).toEqual(three[1]);
    expect(linkedRoute(g, claimed(two[1]), card("frostine", two[0][0], two[0][2]))).toBeNull();
  });
  it("the public view marks the Spaceport passengers that are joined", async () => {
    const game = await loadGame("nebula-express");
    const { rt } = startGame(game, 2, { map: "pocket" }, 3, { seats: seats(2, "ai") });
    const s = structuredClone(rt.state as State);
    const [a, b] = g.lanes[0];
    const id = s.port.find((x) => x !== null)!;
    s.cards[id] = card("squidge", a, b);
    s.owner = g.lanes.map(() => -1);
    expect(publicView(s).port.find((p) => p?.id === id)!.linked).toBe(false);
    s.owner[0] = s.order[1]; // claimed by any company
    expect(publicView(s).port.find((p) => p?.id === id)!.linked).toBe(true);
  });
});
