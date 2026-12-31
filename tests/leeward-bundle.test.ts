// What reaches a table: the game's files load, only served places are asked for, and the drawings are complete.
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ATLAS } from "../games/leeward/assets/atlas.js";
import { airAt, airWay, flight, flock, inSwing, CUES, FLOCKS, inTurn, inView, LARGE, largeClock, leapOver, LEAPERS, placesOf, stays, swim, SURPRISES, SWIMMERS, visitor, waterOnly, wayOf } from "../games/leeward/assets/guests.js";
import { often, partsOf } from "../games/leeward/assets/about.js";
import { anchors, holdings, place, ways } from "../games/leeward/assets/shape.js";
import { complete, landOf, rimOf } from "../games/leeward/assets/finale.js";
import { whole } from "../games/leeward/assets/fit.js";
import { regions } from "../games/leeward/engine/map.ts";
import { TILES } from "../games/leeward/engine/tiles.ts";
import { testHost } from "../.games-service/tests/helpers.ts";
import { grow } from "../scripts/leeward-grow.ts";
import { GAMES_DIR } from "./harness.ts";

const dir = new URL("../games/leeward/", import.meta.url), read = (f: string) => readFileSync(new URL(f, dir), "utf8");
it("a table serves everything the board and the phones ask for", async () => {
  const t = await testHost({ gamesDir: GAMES_DIR });
  try {
    const files = new Set(["board.js", "deck.js", "how-to-play.md", "assets/turn.webp", "assets/cover.webp", "assets/atlas.webp", "assets/sand.webp", "assets/green.webp", "assets/chart.webp", "assets/teak.webp", ...[...TILES.keys()].filter((id) => !id.startsWith("any-")).map((id) => `assets/tiles/${id}.webp`), ...readdirSync(new URL("assets/sounds/", dir)).map((f) => `assets/sounds/${f}`)]);
    for (const f of ["board.js", "deck.js", ...readdirSync(new URL("assets/", dir)).filter((x) => x.endsWith(".js")).map((x) => `assets/${x}`)]) {
      const at = f.startsWith("assets/") ? "assets/" : "";
      for (const m of read(f).matchAll(/(?:from |useStyles\()"(\.\/|\/games\/leeward\/)([^"]+)"/g)) files.add(m[1] === "./" ? at + m[2]! : m[2]!);
    }
    for (const f of files) expect((await fetch(`${t.base}/games/leeward/${f}`)).status, f).toBe(200);
    expect(files.size).toBeGreaterThan(9);
  } finally {
    await t.close();
  }
});
it("every part of a tile has a spot for a flag inside it", () => {
  for (const [id, tile] of [...TILES].filter(([k]) => !k.startsWith("any-"))) {
    const spots = anchors(id);
    tile.parts.forEach((_, i) => { for (const v of spots[i]!) expect(v > 5 && v < 115, `${id} ${i}`).toBe(true); });
  }
});
it("the pictures join and finish the same places as the rules", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { map } = grow(seed, "typical"), seen = holdings(map), names = new Map<string, number>();
    regions(map).forEach((r, n) => {
      for (const p of r.parts) {
        const h = seen.get(p.tile)![p.part]!;
        expect(h.open, `${p.tile} ${p.part}`).toBe(r.open > 0);
        expect(names.get(h.id) ?? n).toBe(n);
        names.set(h.id, n);
      }
    });
  }
});
it("at the end the sea is complete: every place is filled and every side matches", () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { map } = grow(seed, "typical");
    const fill = complete(map, 3.3), all = new Map([...map, ...fill].map((t) => [`${t.x},${t.y}`, t]));
    for (const t of map) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dy) < 3.3) expect(all.has(`${t.x + dx},${t.y + dy}`)).toBe(true);
    expect(fill.filter((t) => TILES.get(t.id)!.parts.some((p) => p.kind === "town")).length / fill.length).toBeLessThan(0.35); // mostly sea
    expect(complete(map, 3.3)).toEqual(fill);
    const side = (t: { id: string; turn: number }, s: number) => TILES.get(t.id)!.parts.find((p) => p.slots.includes(((3 * s + 1 - 3 * t.turn) % 12 + 12) % 12))!.kind;
    for (const t of all.values()) for (const [s, dx, dy] of [[1, 1, 0], [2, 0, 1]] as const) { const n = all.get(`${t.x + dx},${t.y + dy}`); if (n) expect(side(t, s), `${t.x},${t.y}`).toBe(side(n, s + 2 === 4 ? 0 : 3)); else expect(side(t, s)).toBe("meadow"); }
    for (const [, parts] of holdings([...all.values()])) expect(parts.length).toBeGreaterThan(0);
  }
});
it("bridges and the current go on from tile to tile", () => {
  const { map } = grow(3, "typical"), ends = new Map<string, number>();
  const half = (v: number) => Math.round(v * 2) / 2;
  for (const t of map) ways(t.id).lines.forEach((l: number[][] | null, i: number) => {
    if (!l) return;
    for (const p of TILES.get(t.id)!.parts[i]!.slots.length > 1 ? [l[0]!, l.at(-1)!] : [l[0]!]) { const [x, y] = place(t, p as [number, number]); ends.set(`${half(x!)},${half(y!)}`, (ends.get(`${half(x!)},${half(y!)}`) ?? 0) + 1); }
  });
  const here = new Set(map.map((t) => `${t.x},${t.y}`));
  for (const [k, n] of ends) { const [x, y] = k.split(",").map(Number) as [number, number], both = Number.isInteger(x) ? here.has(`${x},${y - 0.5}`) && here.has(`${x},${y + 0.5}`) : here.has(`${x - 0.5},${y}`) && here.has(`${x + 0.5},${y}`); expect(n, k).toBe(both ? 2 : 1); }
});

it("always has a picture for the sea's next visitor, never the same one twice running", () => {
  for (const last of [undefined, "dolphin", "whale", "turtle", "manta", "shark"])
    for (let roll = 0; roll < 1; roll += 0.01) {
      expect(ATLAS, `after ${last}`).toHaveProperty(visitor(last, roll));
      expect(visitor(last, roll)).not.toBe(last);
    }
});

it("has a picture for every bird and every guest, and no flock twice running", () => {
  for (const f of FLOCKS) expect(ATLAS).toHaveProperty(f.bird);
  for (const w of [...SWIMMERS, "sub", "scope", "kraken", "arm", "nessie", "hump", "pirates", "lizard", "saucer", "whirl"]) expect(ATLAS).toHaveProperty(w);
  for (const last of [null, ...FLOCKS]) for (let roll = 0; roll < 1; roll += 0.03) expect(flock(last, roll)).not.toBe(last);
});

it("shows the whole picture at the end: every island and bridge inside the room between the panels", () => {
  const room = { width: 1500, height: 832 };
  for (let seed = 1; seed <= 12; seed++) {
    const map = grow(seed, "typical").map.map((t) => ({ ...t }));
    for (const quarter of [0, 1]) {
      const fill = complete(map, 3.3, rimOf(map, quarter)), b = landOf(map, fill), size = whole(b, room, quarter), [w, h] = [b.x1 - b.x0 + 1, b.y1 - b.y0 + 1];
      expect((quarter ? h : w) * size, `${seed}`).toBeLessThanOrEqual(room.width);
      expect((quarter ? w : h) * size, `${seed}`).toBeLessThanOrEqual(room.height);
      expect(size).toBeGreaterThan(30);
    }
  }
});

it("the large guests stay on tiles that are water only, the submarine straight from one to the next (E-286)", () => {
  // ("any-…": what grows round the land at the end, finale.js)
  expect([...TILES.values()].filter((t) => waterOnly(t) && !t.id.startsWith("any-")).map((t) => t.id).sort()).toEqual(["lake", "orchard", "reach", "reach-orchard", "river-bend", "spring"]);
  const rolls = [0, 0.3, 0.6, 0.99], at = (x: number, y: number, less = 0) => ({ x, y, less });
  for (const r of rolls) {
    // Diagonal places are no way; of two ways the one without flags and fish.
    expect(wayOf("sub", [at(0, 0), at(1, 1), at(4, 0)], () => r)).toBeNull();
    const [x, y, h] = wayOf("sub", [at(0, 0, 4), at(0, 1), at(5, 5), at(6, 5)], () => r)!;
    expect(y).toBe(5);
    expect(Math.round(x + Math.cos(h))).toBe(x === 5 ? 6 : 5);
    expect(wayOf("kraken", [at(0, 0, 2), at(3, 3)], () => r)!.slice(0, 2)).toEqual([3, 3]);
  }
  expect(wayOf("kraken", [], () => 0)).toBeNull();
  // The saucer rises from the whirlpool, else from any of them.
  expect(wayOf("saucer", [at(0, 0), { ...at(3, 3, 5), pool: [3.1, 2.9] }], () => 0)!.slice(0, 2)).toEqual([3.1, 2.9]);
  expect(wayOf("saucer", [at(0, 0)], () => 0)!.slice(0, 2)).toEqual([0, 0]);
  // With the current every map has a way, from its first twelve tiles on.
  for (let seed = 1; seed <= 30; seed++) expect(wayOf("sub", grow(seed, "typical").map.slice(0, 12).filter((t) => waterOnly(TILES.get(t.id)!)).map((t) => at(t.x, t.y)), () => 0), `map ${seed}`).not.toBeNull();
});

it("the birds come out of the mist before the land and are gone soon after it (E-286)", () => {
  const clear = (x: number, y: number) => (Math.hypot(x, y) < 2 ? 1 : 0);
  for (const kind of FLOCKS) {
    const { first, last } = flight(kind, { x: 0, y: 0 }, 0.7, clear, 9);
    expect(first).toBeGreaterThan(-2.6);
    expect(first).toBeLessThan(-2);
    expect(last).toBeGreaterThan(2);
    expect(last, kind.bird).toBeLessThan(5); // (a long row has its last bird some way behind)
  }
});

it("a tap finds the large guests on one place or two, and each has a sign and its sounds (E-292)", () => {
  const sounds = readdirSync(new URL("../games/leeward/assets/sounds/", import.meta.url));
  expect(placesOf("sub", 5, [2, 3, Math.PI / 2])).toEqual([[2, 3], [2, 4]]);
  expect(placesOf("kraken", 5, [2, 3, 1])).toEqual([[2, 3]]);
  expect(placesOf("saucer", 5, [2.1, 2.9, 1])).toEqual([[2, 3]]);
  expect(placesOf("saucer", 16, [2, 3, 1])).toEqual([]); // (it is off)
  for (const w of SURPRISES) {
    const g = LARGE[w]!;
    if (!g.air) {
      expect(placesOf(w, 0, [0, 0, 0]), w).toEqual([]);
      expect(placesOf(w, stays(w), [0, 0, 0]), w).toEqual([]);
    }
    // Its sign: a name and a sentence or two. Its sounds: ones the game has, while it is there.
    expect(g.sign[0].length, w).toBeGreaterThan(3);
    expect(g.sign[1].length, w).toBeGreaterThan(60);
    expect(g.sign[1].length, w).toBeLessThan(160);
    for (const [name, at] of g.cues) {
      expect(sounds, `${w}: ${name}`).toContain(`${name}.mp3`);
      expect(at, `${w}: ${name}`).toBeLessThan(g.lasts);
    }
    expect(ATLAS, w).toHaveProperty(w);
  }
  for (const [name] of Object.values(CUES).flat()) expect(sounds).toContain(`${name}.mp3`);
});

it("those in the air fly from mist to mist, each at its own pace, and only when the game is in full swing (E-324)", () => {
  const clear = (x: number, y: number) => (Math.hypot(x, y) < 3 ? 1 : 0), air = SURPRISES.filter((w) => LARGE[w]!.air), took: Record<string, number> = {};
  expect(air).toEqual(["zeppelin", "concorde", "dragon"]);
  for (const w of air) {
    const way = airWay(w, { x: 0, y: 0 }, 0.7, clear, 12), [, , , path] = way;
    took[w] = path.lasts;
    // Out of sight before and after, over the middle in between; a tap finds it there.
    expect(clear(...airAt(w, 0, way)), w).toBe(0);
    expect(clear(...airAt(w, path.lasts, way)), w).toBe(0);
    const mid = LARGE[w]!.lead! - path.first / LARGE[w]!.pace!;
    expect(Math.hypot(...airAt(w, mid, way)), w).toBeLessThan(0.01);
    expect(placesOf(w, mid, way).map((p) => p.map((v) => v + 0)), w).toEqual([[0, 0]]);
    expect(placesOf(w, 0, way), w).toEqual([]);
  }
  expect(took.zeppelin!).toBeGreaterThan(1.8 * took.dragon!);
  expect(took.dragon!).toBeGreaterThan(1.8 * took.concorde!);
  // Not while the current is laid, nor right after it; not at the very beginning of a sea without one.
  const river = ["spring", ...Array<string>(10).fill("reach"), "lake"].map((id) => ({ id })), land = (n: number) => Array.from({ length: n }, () => ({ id: "way" }));
  for (const [map, on] of [[river.slice(0, 11), false], [river, false], [[...river, ...land(5)], false], [[...river, ...land(6)], true], [land(5), false], [land(6), true], [[...river.slice(0, 11), ...land(9)], false]] as const) expect(inSwing([...map])).toBe(on);
});

it("says in words what every tile is (E-296)", () => {
  for (const t of TILES.values()) {
    if (t.id.startsWith("any-")) continue;
    const parts = partsOf(t.id), kinds = new Set([...t.parts.map((p) => p.kind), ...(t.tower ? ["tower"] : [])]);
    expect(new Set(parts.map((p) => p.kind)), t.id).toEqual(kinds);
    for (const p of parts) expect(`${p.what}: ${p.text}`, t.id).not.toMatch(/undefined|NaN|on on|\s\s/);
    expect(often(t.id)).toMatch(/^There (are \d of these in a full game|is only one of these)\.$/);
  }
  const say = (id: string) => partsOf(id).map((p) => p.what);
  expect(say("town-gate")).toEqual(["An island", "The end of a bridge", "Two fishing grounds"]);
  expect(say("crossroads")[0]).toBe("A landing where four bridges meet");
  expect(partsOf("bend")[0]!.text).toMatch(/^It bends/);
  expect(partsOf("way")[0]!.text).toMatch(/^It leads straight on/);
});

it("the large guests come by themselves two or three times in a game of 40 minutes, each in its turn (E-301)", () => {
  const MIN = 60_000, counts = new Set<number>();
  for (let g = 0; g < 200; g++) {
    const clock = largeClock(), seen: string[] = [];
    clock.start(1);
    for (let t = 1; t < 40 * MIN; t += 1000) if (clock.due(t)) clock.came((w) => (seen.push(w), true), t);
    counts.add(seen.length);
    expect(new Set(seen).size).toBe(seen.length);
  }
  expect([...counts].sort()).toEqual([2, 3]);
  // Without water it waits.
  const clock = largeClock(() => 0);
  clock.start(0);
  expect(clock.due(8 * MIN - 1)).toBe(false);
  expect(clock.came(() => false, 8 * MIN)).toBe(false);
  expect([clock.due(8 * MIN + 9_000), clock.due(8 * MIN + 10_000)]).toEqual([false, true]);
  let came = "";
  clock.came((w) => (w === "saucer" ? ((came = w), true) : false), 9 * MIN);
  expect([came, clock.due(20 * MIN), clock.due(21 * MIN)]).toEqual(["saucer", false, true]);
});

it("a large guest without a place lets the next one go first, and comes as soon as it has one (E-328)", () => {
  const line = inTurn(["b", "c", "d", "a"]), next = (...can: string[]) => { let came = ""; const ok = line.next((w) => can.includes(w) && ((came = w), true)); return ok ? came : null; };
  expect([next("a", "d"), next("a", "b", "c", "d"), next(), next("a", "c"), next("a", "b", "c", "d"), next("a", "b", "c", "d")]).toEqual(["d", "b", null, "c", "a", "d"]);
  // Over many games all come about equally often, although those in the air have to wait in every game's first quarter of an hour.
  const clock = largeClock(), MIN = 60_000, seen: Record<string, number> = {};
  let at = 1;
  for (let g = 0; g < 90; g++, at += 30 * MIN) {
    clock.start(at);
    for (let t = at; t < at + 30 * MIN; t += 10_000) if (clock.due(t)) clock.came((w) => (LARGE[w]!.air && t < at + 13 * MIN ? false : ((seen[w] = (seen[w] ?? 0) + 1), true)), t);
  }
  expect(Object.keys(seen).sort()).toEqual([...SURPRISES].sort());
  expect(Math.max(...Object.values(seen)) - Math.min(...Object.values(seen))).toBeLessThanOrEqual(8); // of about 20 each
});

it("the sign says where a gap ended what a lighthouse saw, as the reader sees the map (E-303)", async () => {
  // @ts-expect-error
  const { gapsOf } = await import("../games/leeward/assets/sign.js");
  const row = [0, 1, 2].map((x) => ({ x, y: 0 })), column = [-2, -1, 1, 2].map((y) => ({ x: 0, y }));
  expect(gapsOf([...row, ...column], "0,0")).toBe("It saw no further to the left: no tile was laid there.");
  expect(gapsOf([...row, ...column], "0,0", 90)).toBe("It saw no further above: no tile was laid there.");
  expect(gapsOf([...row, ...column], "0,0", -90)).toBe("It saw no further below: no tile was laid there.");
  expect(gapsOf(row, "0,0")).toBe("It saw no further above, below and to the left: no tile was laid there.");
  expect(gapsOf([...row, ...column, { x: -1, y: 0 }, { x: -2, y: 0 }], "0,0")).toBe("");
});

it("dolphins and flying fish leap within two places of water side by side, never over a bridge (E-305)", () => {
  expect(leapOver([{ x: 0, y: 0, less: 0 }, { x: 1, y: 1, less: 0 }], Math.random)).toBeNull(); // only corner to corner
  for (const [a, b] of [[{ x: 3, y: 2, less: 0 }, { x: 4, y: 2, less: 0 }], [{ x: 3, y: 2, less: 0 }, { x: 3, y: 1, less: 0 }]] as const) for (const what of LEAPERS) {
    const spot = leapOver([a, b], Math.random)!, on = new Set<string>();
    const put = (_l: string, _n: string, x: number, y: number, size: number) => { for (const dx of [-1, 1]) for (const dy of [-1, 1]) on.add(`${Math.round(x + (dx * size) / 2)},${Math.round(y + (dy * size) / 2)}`); };
    for (let s = 0; s < stays(what); s += 0.02) swim(put as any, "low" as any, "top" as any, what, s, spot, s);
    expect([...on].sort(), what).toEqual([`${a.x},${a.y}`, `${b.x},${b.y}`].sort());
  }
});

it("Leeward's large guests keep clear of the boxes, the windows and the outer rim (E-331)", () => {
  const board = { w: 1000, h: 600 }, box = [{ x0: 400, y0: 0, x1: 600, y1: 80 }], at = (x: number, y: number) => ({ x, y, size: 100 });
  expect(inView(at(500, 300), box, board)).toBe(true);
  expect(inView(at(500, 120), box, board)).toBe(false); // half a tile reaches under it
  expect(inView(at(500, 131), box, board)).toBe(true);
  expect([inView(at(50, 300), [], board), inView(at(40, 300), [], board)]).toEqual([true, false]); // whole on the board
  expect([inView(at(170, 300), [], board, 130), inView(at(180, 420), [], board, 130), inView(at(180, 430), [], board, 130)]).toEqual([false, true, false]);
});
