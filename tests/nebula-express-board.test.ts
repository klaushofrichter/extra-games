// Nebula Express's board layout (E-123): in every seat layout (2, 4, 6, 8) the side panels, the map's stars with their
// names, the seat plates with their badges and the platform's buttons (the corner arrows of `facing: "any"`, the Lobby
// button, the buttons along the bottom) keep at least 6 px apart. The map and the panels' boxes never move with the
// facing (the panels turn their content inside the box), so one check covers all four facings. The geometry is
// scripts/nebula-room.ts's, which also places the second three maps' stars (E-153).
import { describe, expect, it } from "vitest";
import { MAPS } from "../games/nebula-express/assets/maps.js";
import { gap, LAYOUTS, PANELS, platesOf, PLATFORM, starBox, starFits, type Box } from "../scripts/nebula-room.ts";

describe("Nebula Express board layout", () => {
  for (const layout of LAYOUTS)
    it(`${layout} seats: panels, stars and names, plates and the platform's buttons keep 6 px apart`, () => {
      // Where the board draws them: nearer the edges than the platform's places (E-127).
      const plates = platesOf(layout);
      const problems: string[] = [];
      const apart = (a: Box, b: Box) => gap(a, b) < 6 && problems.push(`${a.what} and ${b.what}: ${gap(a, b).toFixed(1)} px`);
      for (const p of plates) if (p.x0 < 0 || p.y0 < 0 || p.x1 > 1920 || p.y1 > 1080) problems.push(`${p.what} leaves the surface`);
      for (const p of PANELS) {
        for (const q of [...plates, ...PLATFORM]) apart(p, q);
      }
      for (const m of Object.values(MAPS))
        for (const s of m.stars) {
          // A star and its name below it (or turned to any edge): a disc of 48 px around the star.
          const star = starBox(s.x, s.y, `${m.id} ${s.n}`);
          for (const q of [...plates, ...PANELS, ...PLATFORM]) apart(star, q);
        }
      expect(problems).toEqual([]);
    });

  it("the second three maps and the Trefoil Galaxy use the room the smaller margins freed, on all four edges (E-153, E-180)", () => {
    // The room a star may use: the new ones reach out to within 40 px of where a star still fits, left, right, top and
    // bottom.
    const fits = (x: number, y: number) => starFits(x, y);
    const edge = (from: number, step: number, at: (v: number) => [number, number]) => {
      let v = from;
      while (fits(...at(v + step))) v += step;
      return v;
    };
    const room = { x0: edge(960, -1, (v) => [v, 540]), x1: edge(960, 1, (v) => [v, 540]), y0: edge(540, -1, (v) => [960, v]), y1: edge(540, 1, (v) => [960, v]) };
    expect(room.x0).toBeLessThan(400);
    expect(room.x1).toBeGreaterThan(1520);
    for (const id of ["twin", "heart", "wheel", "trefoil"]) {
      const xs = MAPS[id].stars.map((s) => s.x), ys = MAPS[id].stars.map((s) => s.y);
      expect(Math.min(...xs) - room.x0, `${id} left`).toBeLessThan(40);
      expect(room.x1 - Math.max(...xs), `${id} right`).toBeLessThan(40);
      expect(Math.min(...ys) - room.y0, `${id} top`).toBeLessThan(40);
      expect(room.y1 - Math.max(...ys), `${id} bottom`).toBeLessThan(40);
    }
  });

  it("the first three maps are stretched past the area they were placed in, on all four edges (E-155)", () => {
    // build() places them inside x 450–1470, y 215–865; stretched into the room the plates' smaller margins freed.
    for (const id of ["pocket", "ring", "spiral"]) {
      const xs = MAPS[id].stars.map((s) => s.x), ys = MAPS[id].stars.map((s) => s.y);
      expect(Math.min(...xs), `${id} left`).toBeLessThan(450);
      expect(Math.max(...xs), `${id} right`).toBeGreaterThan(1470);
      expect(Math.min(...ys), `${id} top`).toBeLessThan(215);
      expect(Math.max(...ys), `${id} bottom`).toBeGreaterThan(865);
    }
  });
});
