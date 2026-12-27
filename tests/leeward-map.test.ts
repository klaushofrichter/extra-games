import { describe, expect, it } from "vitest";
import { bounds, BOARD_STEPS, fit, whole } from "../games/leeward/assets/fit.js";
import { regions, sides, spots, turnsOf, type Placed } from "../games/leeward/engine/map.ts";
import { LAND, RIVER, TILES } from "../games/leeward/engine/tiles.ts";
import { grow } from "../scripts/leeward-grow.ts";

const sum = (t: { count: number }[]) => t.reduce((a, x) => a + x.count, 0);
describe("the tiles", () => {
  it("are 72 of land and 12 of river, each slot of a rim held once", () => {
    expect([sum(LAND), sum(RIVER)]).toEqual([72, 12]);
    expect(TILES.size).toBe(LAND.length + RIVER.length);
    for (const t of TILES.values()) expect(t.parts.flatMap((p) => p.slots).sort((a, b) => a - b), t.id).toEqual([...Array(12).keys()]);
  });
  it("have whole sides of town, and roads and rivers only in the middle of a side", () => {
    for (const t of TILES.values())
      for (const p of t.parts) {
        if (p.kind === "town") for (const s of p.slots) for (const k of [0, 1, 2]) expect(p.slots, t.id).toContain(3 * Math.floor(s / 3) + k);
        if (p.kind === "road" || p.kind === "river") for (const s of p.slots) expect(s % 3, t.id).toBe(1);
      }
  });
});

describe("the map", () => {
  it("turns a tile clockwise", () => {
    expect(sides("town-road", 0)).toEqual(["town", "road", "meadow", "road"]);
    expect(sides("town-road", 1)).toEqual(["road", "town", "road", "meadow"]);
  });
  it("offers only turns that make a difference", () => {
    expect(["orchard", "tower", "great-market", "crossroads", "way", "span", "twins", "bridge", "hamlet", "way-orchard", "bend"].map((id) => turnsOf(id).length)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4]);
  });
  it("joins a town over two tiles and closes it", () => {
    const map: Placed[] = [{ x: 0, y: 0, id: "hamlet", turn: 0 }, { x: 0, y: -1, id: "hamlet", turn: 2 }];
    expect(regions(map).filter((r) => r.kind === "town")).toMatchObject([{ tiles: ["0,0", "0,-1"], open: 0 }]);
    expect(regions(map.slice(0, 1)).find((r) => r.kind === "town")!.open).toBe(3);
  });
  it("parts the meadow by a road, and joins it round a road's end", () => {
    const meadows = (map: Placed[]) => regions(map).filter((r) => r.kind === "meadow").length;
    expect(meadows([{ x: 0, y: 0, id: "way", turn: 0 }])).toBe(2);
    expect(meadows([{ x: 0, y: 0, id: "way", turn: 0 }, { x: 0, y: -1, id: "tower-road", turn: 0 }])).toBe(1);
  });
  it("offers only places where every side matches", () => {
    const map: Placed[] = [{ x: 0, y: 0, id: "town-road", turn: 0 }];
    expect(spots(map, "great-market")).toMatchObject([{ x: 0, y: -1 }]);
    expect(spots(map, "tower")).toEqual([{ x: 0, y: 1, turn: 0 }]);
  });
  it("grows whole games: neighbours always match, regions cover every part once", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { map, left } = grow(seed, "typical");
      expect(map.length + left).toBe(84);
      const parts = regions(map).flatMap((r) => r.parts.map((p) => `${p.tile}#${p.part}`));
      expect(new Set(parts).size).toBe(parts.length);
      expect(parts.length).toBe(map.reduce((a, t) => a + TILES.get(t.id)!.parts.length, 0));
      for (const t of map) for (const o of map) if (o.x === t.x + 1 && o.y === t.y) expect(sides(t.id, t.turn)[1]).toBe(sides(o.id, o.turn)[3]);
    }
  });
});

describe("how the map lies on the screen", () => {
  const room = { width: 1500, height: 796 };
  it("starts large, and holds still while the map with the places round it fits", () => {
    expect(fit({ x0: 0, y0: 0, x1: 0, y1: 0 }, room)).toEqual({ size: 150, scroll: false });
    expect(fit({ x0: 0, y0: 0, x1: 7, y1: 2 }, room)).toEqual({ size: 150, scroll: false });
  });
  it("shrinks in steps, and scrolls only below the smallest", () => {
    expect(fit({ x0: 0, y0: 0, x1: 8, y1: 4 }, room)).toEqual({ size: 106, scroll: false });
    expect(fit({ x0: 0, y0: 0, x1: 30, y1: 5 }, room)).toEqual({ size: 56, scroll: true });
  });
  it("turns only when it is told to, and may then have larger tiles", () => {
    const tall = { x0: 0, y0: -5, x1: 1, y1: 1 };
    expect(fit(tall, room).size).toBe(76);
    expect(fit(tall, room, 1).size).toBe(150);
    expect(fit(tall, room, -1).size).toBe(150);
  });
  it("shows every place whole, and never makes the tiles larger, over whole games", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { map } = grow(seed, "typical");
      let was = Infinity;
      for (let n = 1; n <= map.length; n++) {
        const b = bounds(map.slice(0, n)), now = fit(b, room);
        expect(now.size).toBeLessThanOrEqual(was);
        expect(BOARD_STEPS).toContain(now.size);
        if (!now.scroll) expect((b.y1 - b.y0 + 3) * now.size).toBeLessThanOrEqual(room.height);
        was = now.size;
      }
      const b = bounds(map), all = whole(b, room);
      expect((b.x1 - b.x0 + 1) * all).toBeLessThan(room.width);
      expect((b.y1 - b.y0 + 1) * all).toBeLessThan(room.height);
    }
  });
});
