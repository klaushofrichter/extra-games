// Copper Pipes' board (E-090, E-091): the status box beside the board overlaps nothing, in every facing and layout; every player colour stands out against the pipes no steam has passed through and the
// empty cells, and the inlet valves keep clear of the seat plates and of a badge on every plate, in every layout
// (games-service's badge convention, D-235: "Test it by putting a badge on every plate").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLAYER_COLORS, seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module of the game, with no types
import { hexPoints, inletXY, STATUS, VALVE } from "../games/copper-pipes/assets/geometry.js";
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
  const PLATE = { w: 260, h: 84 }, BADGE = { w: 130, h: 22, right: 22, up: 18 }; // with a team mark (E-092)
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

describe("the status box (E-091)", () => {
  type Box = { x0: number; y0: number; x1: number; y1: number };
  const R = 52;
  /** The axis-aligned box a w × h rectangle centred at (cx, cy) covers once turned by rot degrees (multiples of 90). */
  const footprint = (cx: number, cy: number, w: number, h: number, rot: number): Box => {
    const side = Math.abs(rot) % 180 === 90;
    const [W, H] = side ? [h, w] : [w, h];
    return { x0: cx - W / 2, y0: cy - H / 2, x1: cx + W / 2, y1: cy + H / 2 };
  };
  /** A rectangle in a plate's frame (relative to its middle), as a box on the board. */
  const inPlate = (at: { x: number; y: number; rot: number }, r: Box): Box => {
    const a = (at.rot * Math.PI) / 180;
    const pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].map(([x, y]) => [at.x + x * Math.cos(a) - y * Math.sin(a), at.y + x * Math.sin(a) + y * Math.cos(a)]);
    return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
  };
  const gapBox = (a: Box, b: Box) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.y0 - a.y1, a.y0 - b.y1, 0));
  const gapPoint = (b: Box, [x, y]: number[]) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
  const PLATE = { x0: -130, y0: -42, x1: 130, y1: 42 }, BADGE = { x0: 130 - 22 - 130, y0: -42 - 18, x1: 130 - 22, y1: -42 - 18 + 22 };
  // The board's brass rim (a hexagon of circumradius 8.2 R turned 30°), sampled along its edges.
  const rim = (() => {
    const v = (hexPoints(R * 8.2) as string).split(" ").map((p) => p.split(",").map(Number)).map(([x, y]) => {
      const a = Math.PI / 6;
      return [960 + x * Math.cos(a) - y * Math.sin(a), 540 + x * Math.sin(a) + y * Math.cos(a)];
    });
    const out: number[][] = [];
    for (let i = 0; i < 6; i++) for (let k = 0; k < 50; k++) out.push([0, 1].map((j) => v[i][j] + ((v[(i + 1) % 6][j] - v[i][j]) * k) / 50));
    return out;
  })();
  // The platform's buttons: Lobby top right (this game's lobbyButton), the tools along the bottom from the left.
  const BUTTONS: Box[] = [{ x0: 1690, y0: 0, x1: 1920, y1: 110 }, { x0: 0, y0: 970, x1: 330, y1: 1080 }];

  it("keeps 6 px from every plate, badge, inlet valve, the board's rim and the corner buttons at 2, 4, 6 and 8 players", () => {
    for (const [rot, [cx, cy]] of Object.entries(STATUS.at) as [string, number[]][]) {
      const box = footprint(cx, cy, STATUS.w, STATUS.h, Number(rot));
      const where = `facing ${rot}`;
      for (const p of rim) expect(gapPoint(box, p), `${where}: the rim`).toBeGreaterThanOrEqual(6);
      expect(gapPoint(box, [960, 540]), `${where}: outside the board`).toBeGreaterThan(300);
      for (const b of BUTTONS) expect(gapBox(box, b), `${where}: a corner button`).toBeGreaterThanOrEqual(6);
      expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= 1920 && box.y1 <= 1080, `${where}: on the board`).toBe(true);
      for (const layout of [1, 2, 4, 6, 8] as SeatLayout[]) {
        const edges = seatEdges(layout);
        for (const at of seatPositions(edges).filter(Boolean)) {
          expect(gapBox(box, inPlate(at, PLATE)), `${where}, layout ${layout}: a plate`).toBeGreaterThanOrEqual(6);
          expect(gapBox(box, inPlate(at, BADGE)), `${where}, layout ${layout}: a badge`).toBeGreaterThanOrEqual(6);
        }
        for (let n = 1; n <= layout; n++) {
          const south = edges.slice(0, n).filter((e) => e === "south").length || 1;
          for (const p of inlets(n, 90 + ((360 / n) * (south - 1)) / 2)) {
            const [x, y] = inletXY(p.cell, p.side, R);
            expect(gapPoint(box, [960 + x, 540 + y]) - VALVE.r, `${where}, ${n} players: a valve`).toBeGreaterThanOrEqual(6);
          }
        }
      }
    }
  });
});
