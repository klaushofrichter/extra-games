// Copper Pipes' board (E-090): every player colour stands out against the pipes no steam has passed through and the
// empty cells, and the inlet valves keep clear of the seat plates and of a badge on every plate, in every layout
// (games-service's badge convention, D-235: "Test it by putting a badge on every plate").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLAYER_COLORS, seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module of the game, with no types
import { inletXY, VALVE } from "../games/copper-pipes/assets/geometry.js";
import { inlets } from "../games/copper-pipes/pipes.ts";

/** WCAG relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const css = readFileSync(new URL("../games/copper-pipes/board.css", import.meta.url), "utf8");
const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css)![1];

describe("the board's colours", () => {
  it("every platform player colour has at least 3:1 against unused pipes and empty cells (WCAG non-text contrast)", () => {
    const pipe = token("--cp-pipe"), cell = token("--cp-cell");
    for (const c of PLAYER_COLORS) {
      expect(contrast(c, pipe), `${c} on ${pipe}`).toBeGreaterThanOrEqual(3);
      expect(contrast(c, cell), `${c} on ${cell}`).toBeGreaterThanOrEqual(3);
    }
    // Yellow, the colour Klaus found hard to see, by a wide margin.
    expect(contrast("#f2d24b", pipe)).toBeGreaterThan(8);
  });
});

describe("the inlet valves and the seat plates", () => {
  // A plate as the platform draws it (about 260 × 84 with two lines), its badge on the top edge near the right end
  // (22 px in, 18 px above, up to about 110 px wide and 22 px high), in the plate's own turned frame.
  const PLATE = { w: 260, h: 84 }, BADGE = { w: 110, h: 22, right: 22, up: 18 };
  /** The distance from a point to a rectangle given in a plate's frame. */
  function gap(pt: [number, number], at: { x: number; y: number; rot: number }, rect: { x0: number; y0: number; x1: number; y1: number }) {
    const a = (-at.rot * Math.PI) / 180;
    const dx = pt[0] - at.x, dy = pt[1] - at.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    const ox = Math.max(rect.x0 - lx, 0, lx - rect.x1), oy = Math.max(rect.y0 - ly, 0, ly - rect.y1);
    return Math.hypot(ox, oy);
  }
  const plateRect = { x0: -PLATE.w / 2, y0: -PLATE.h / 2, x1: PLATE.w / 2, y1: PLATE.h / 2 };
  const badgeRect = { x0: PLATE.w / 2 - BADGE.right - BADGE.w, y0: -PLATE.h / 2 - BADGE.up, x1: PLATE.w / 2 - BADGE.right, y1: -PLATE.h / 2 - BADGE.up + BADGE.h };

  it("stay at least 6 px from every plate and every badge, for every layout and number of players", () => {
    for (const layout of [1, 2, 4, 6, 8] as SeatLayout[]) {
      const edges = seatEdges(layout);
      const pos = seatPositions(edges);
      for (let n = 1; n <= layout; n++) {
        // As the rules place them: playing order south, east, north, west; the first inlet at the first player's edge.
        const seats = edges.slice(0, n).map((edge, seat) => ({ seat, edge }));
        const south = seats.filter((s) => s.edge === "south").length || 1;
        const ports = inlets(n, 90 + ((360 / n) * (south - 1)) / 2);
        for (const p of ports) {
          const [x, y] = inletXY(p.cell, p.side, 52);
          const at: [number, number] = [960 + x, 540 + y];
          for (const plate of pos.filter(Boolean)) {
            expect(gap(at, plate, plateRect) - VALVE.r, `layout ${layout}, ${n} players: valve and plate`).toBeGreaterThanOrEqual(6);
            expect(gap(at, plate, badgeRect) - VALVE.r, `layout ${layout}, ${n} players: valve and badge`).toBeGreaterThanOrEqual(6);
          }
        }
      }
    }
  });
});
