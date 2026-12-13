// Copper Pipes' board (E-090, E-091): the status box beside the board overlaps nothing, in every facing and layout; every player colour stands out against the pipes no steam has passed through and the
// empty cells, and the inlet valves keep clear of the seat plates and of a badge on every plate, in every layout
// (games-service's badge convention, D-235: "Test it by putting a badge on every plate").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLAYER_COLORS, seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module of the game, with no types
import { GAUGE, gaugeXY, hexPoints, inletXY, listOf, RANK, STATUS, STATUS_STARTER, VALVE, winnersText } from "../games/copper-pipes/assets/geometry.js";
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

  // The plate picture's ornaments (assets/plate.webp, 1920 × 1080 as drawn): the four corners' scrolls and gears and
  // the fleurs in the middle of each edge, as boxes measured from the picture (E-094: the status box overlapped the
  // top left corner's scroll by about three letters). The straight rails between them carry the seat plates anyway.
  /** Every box a placed thing must keep off, with its name. */
  function clearOfAll(box: Box, where: string, { decor = true } = {}) {
    for (const p of rim) expect(gapPoint(box, p), `${where}: the rim`).toBeGreaterThanOrEqual(6);
    expect(gapPoint(box, [960, 540]), `${where}: outside the board`).toBeGreaterThan(300);
    for (const b of BUTTONS) expect(gapBox(box, b), `${where}: a corner button`).toBeGreaterThanOrEqual(6);
    expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= 1920 && box.y1 <= 1080, `${where}: on the board`).toBe(true);
    if (decor) for (const d of ORNAMENTS) expect(gapBox(box, d), `${where}: the frame's ornament ${JSON.stringify(d)}`).toBeGreaterThanOrEqual(6);
  }

  it("keeps 6 px from every plate, badge, inlet valve, the board's rim, the corner buttons and the ornaments at 2, 4, 6 and 8 players", () => {
    for (const [S, what] of [[STATUS, ""], [STATUS_STARTER, " (choosing who starts, E-098)"]] as const)
    for (const [rot, [cx, cy]] of Object.entries(S.at) as [string, number[]][]) {
      const box = footprint(cx, cy, S.w, S.h, Number(rot));
      const where = `facing ${rot}${what}`;
      clearOfAll(box, where);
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

describe("the ranking at the end (E-094)", () => {
  it("sits below the status box, clear of it, and keeps 6 px from plates, badges, valves, the rim and the ornaments", () => {
    type Box = { x0: number; y0: number; x1: number; y1: number };
    const fp = (cx: number, cy: number, w: number, h: number, rot: number): Box => {
      const side = Math.abs(rot) % 180 === 90;
      const [W, H] = side ? [h, w] : [w, h];
      return { x0: cx - W / 2, y0: cy - H / 2, x1: cx + W / 2, y1: cy + H / 2 };
    };
    const gap = (a: Box, b: Box) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.y0 - a.y1, a.y0 - b.y1, 0));
    for (const [rot, [cx, cy]] of Object.entries(RANK.at) as [string, number[]][]) {
      const r = Number(rot);
      const box = fp(cx, cy, RANK.w, RANK.h, r);
      const [sx, sy] = (STATUS.at as Record<string, number[]>)[rot];
      expect(gap(box, fp(sx, sy, STATUS.w, STATUS.h, r)), `facing ${rot}: the status box`).toBeGreaterThanOrEqual(6);
      for (const layout of [1, 2, 4, 6, 8] as SeatLayout[]) {
        const edges = seatEdges(layout);
        for (const at of seatPositions(edges).filter(Boolean)) {
          const a = (at.rot * Math.PI) / 180;
          const pts = [[-140, -60], [140, -60], [-140, 42], [140, 42]].map(([x, y]) => [at.x + x * Math.cos(a) - y * Math.sin(a), at.y + x * Math.sin(a) + y * Math.cos(a)]);
          const plate = { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
          expect(gap(box, plate), `facing ${rot}, layout ${layout}: a plate or its badge`).toBeGreaterThanOrEqual(6);
        }
        for (let n = 1; n <= layout; n++) {
          const south = edges.slice(0, n).filter((e) => e === "south").length || 1;
          for (const p of inlets(n, 90 + ((360 / n) * (south - 1)) / 2)) {
            const [x, y] = inletXY(p.cell, p.side, 52);
            const v = { x0: 960 + x - VALVE.r, y0: 540 + y - VALVE.r, x1: 960 + x + VALVE.r, y1: 540 + y + VALVE.r };
            expect(gap(box, v), `facing ${rot}, ${n} players: a valve`).toBeGreaterThanOrEqual(6);
          }
        }
      }
      // The board's rim: a hexagon of circumradius 8.2 × 52 turned 30°, sampled.
      for (let i = 0; i < 6; i++)
        for (let k = 0; k <= 50; k++) {
          const p = [0, 1].map((j) => [960, 540][j] + 426.4 * ((1 - k / 50) * [Math.cos, Math.sin][j]((i * Math.PI) / 3) + (k / 50) * [Math.cos, Math.sin][j](((i + 1) * Math.PI) / 3)));
          expect(Math.hypot(Math.max(box.x0 - p[0], 0, p[0] - box.x1), Math.max(box.y0 - p[1], 0, p[1] - box.y1)), `facing ${rot}: the rim`).toBeGreaterThanOrEqual(6);
        }
      expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= 1920 && box.y1 <= 1080).toBe(true);
      for (const d of ORNAMENTS) expect(gap(box, d), `facing ${rot}: the ornament ${JSON.stringify(d)}`).toBeGreaterThanOrEqual(6);
    }
    // Facing south it is in the empty space left of the board, under the status box.
    const [sx, sy] = STATUS.at[0], [rx, ry] = RANK.at[0];
    expect(ry).toBeGreaterThan(sy);
    expect(rx + RANK.w / 2).toBeLessThan(534);
    expect(Math.abs(rx - RANK.w / 2 - (sx - STATUS.w / 2))).toBeLessThanOrEqual(1);
  });
});

const ORN_CORNER = [{ x0: 0, y0: 0, x1: 405, y1: 45 }, { x0: 0, y0: 0, x1: 340, y1: 95 }, { x0: 0, y0: 0, x1: 250, y1: 120 }, { x0: 0, y0: 0, x1: 200, y1: 145 }, { x0: 0, y0: 0, x1: 140, y1: 330 }];
const ORN_MIRROR = (b: { x0: number; y0: number; x1: number; y1: number }, mx: boolean, my: boolean) => ({ x0: mx ? 1920 - b.x1 : b.x0, x1: mx ? 1920 - b.x0 : b.x1, y0: my ? 1080 - b.y1 : b.y0, y1: my ? 1080 - b.y0 : b.y1 });
/** The plate picture's ornaments (as in the status box's test): corners and edge fleurs. */
const ORNAMENTS = [
  ...ORN_CORNER.flatMap((b) => [ORN_MIRROR(b, false, false), ORN_MIRROR(b, true, false), ORN_MIRROR(b, false, true), ORN_MIRROR(b, true, true)]),
  { x0: 850, y0: 0, x1: 1070, y1: 125 }, { x0: 690, y0: 0, x1: 1230, y1: 80 },
  { x0: 850, y0: 955, x1: 1070, y1: 1080 }, { x0: 690, y0: 1000, x1: 1230, y1: 1080 },
  { x0: 0, y0: 440, x1: 105, y1: 640 }, { x0: 1815, y0: 440, x1: 1920, y1: 640 },
];

describe("the pressure gauge (E-095, larger and mounted since E-102)", () => {
  // Plates are about 260 to 300 px wide (the platform's minimum, the name and the line under it).
  it("sits right of the plate on turn, 1.5 times its first size, clear of the next plate, the badges, the valves, the board and the status box, at 2, 4, 6 and 8 players; on the rail it may reach a little into an ornament", () => {
    expect(GAUGE.r).toBe(36); // 1.5 × the first gauge's 24
    for (const layout of [2, 4, 6, 8] as SeatLayout[]) {
      const pos = seatPositions(seatEdges(layout)).filter(Boolean);
      for (const w of [240, 270, 300])
        for (const at of pos) {
          const [gx, gy] = gaugeXY(at, w);
          const where = `layout ${layout}, plate at ${Math.round(at.x)},${at.y} (${at.rot}°), ${w} px wide`;
          const circle = { x0: gx - GAUGE.r, y0: gy - GAUGE.r, x1: gx + GAUGE.r, y1: gy + GAUGE.r };
          // Every plate (its own too) with its badge, as a box in its frame.
          for (const other of pos) {
            const a = (other.rot * Math.PI) / 180;
            const lx = gx - other.x, ly = gy - other.y;
            const x = lx * Math.cos(-a) - ly * Math.sin(-a), y = lx * Math.sin(-a) + ly * Math.cos(-a);
            const out = (r: { x0: number; y0: number; x1: number; y1: number }) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1)) - GAUGE.r;
            expect(out({ x0: -w / 2, y0: -42, x1: w / 2, y1: 42 }), `${where}: a plate`).toBeGreaterThanOrEqual(6);
            expect(out({ x0: w / 2 - 22 - 130, y0: -60, x1: w / 2 - 22, y1: -38 }), `${where}: a badge`).toBeGreaterThanOrEqual(6);
          }
          for (let n = 1; n <= layout; n++) {
            const edges = seatEdges(layout);
            const south = edges.slice(0, n).filter((e) => e === "south").length || 1;
            for (const p of inlets(n, 90 + ((360 / n) * (south - 1)) / 2)) {
              const [x, y] = inletXY(p.cell, p.side, 52);
              expect(Math.hypot(960 + x - gx, 540 + y - gy) - VALVE.r - GAUGE.r, `${where}: a valve`).toBeGreaterThanOrEqual(6);
            }
          }
          // The board's rim (a hexagon of circumradius 8.2 × 52 turned 30°, flat side up), sampled; the gauge is outside it.
          for (let i = 0; i < 6; i++)
            for (let k = 0; k <= 50; k++) {
              const t = k / 50, a0 = (i * Math.PI) / 3, a1 = ((i + 1) * Math.PI) / 3;
              const px = 960 + 426.4 * ((1 - t) * Math.cos(a0) + t * Math.cos(a1)), py = 540 + 426.4 * ((1 - t) * Math.sin(a0) + t * Math.sin(a1));
              expect(Math.hypot(px - gx, py - gy) - GAUGE.r, `${where}: the board's rim`).toBeGreaterThanOrEqual(6);
            }
          expect(Math.abs(gx - 960) > 426 || Math.abs(gy - 540) > 369, `${where}: outside the board`).toBe(true);
          for (const [k, [cx, cy]] of Object.entries(STATUS.at) as [string, number[]][]) {
            const side = Math.abs(Number(k)) % 180 === 90;
            const [W, H] = side ? [STATUS.h, STATUS.w] : [STATUS.w, STATUS.h];
            const d = Math.hypot(Math.max(cx - W / 2 - gx, 0, gx - cx - W / 2), Math.max(cy - H / 2 - gy, 0, gy - cy - H / 2)) - GAUGE.r;
            if (Number(k) === 0 || Number(k) === 180) expect(d, `${where}: the status box facing ${k}`).toBeGreaterThanOrEqual(6);
          }
          expect(circle.x0 >= 0 && circle.y0 >= 0 && circle.x1 <= 1920 && circle.y1 <= 1080, `${where}: on the board`).toBe(true);
          // Mounted on the rail beside the plate's end, as Klaus marked it: where an ornament reaches the rail there (the
          // side plates near the corners), it overlaps it by less than its own radius (a corner scroll by the side plates).
          for (const d of ORNAMENTS) {
            const g = Math.hypot(Math.max(d.x0 - gx, 0, gx - d.x1), Math.max(d.y0 - gy, 0, gy - d.y1)) - GAUGE.r;
            expect(g, `${where}: the ornament ${JSON.stringify(d)}`).toBeGreaterThanOrEqual(-GAUGE.r * 0.8);
          }
          // The middle plates of the top and bottom (and of 2 and 4 players) keep 6 px from every ornament.
          if (at.rot % 180 === 0 && Math.abs(at.x - 960) < 10)
            for (const d of ORNAMENTS) expect(Math.hypot(Math.max(d.x0 - gx, 0, gx - d.x1), Math.max(d.y0 - gy, 0, gy - d.y1)) - GAUGE.r, `${where}: ornament`).toBeGreaterThanOrEqual(6);
        }
    }
  });
});

describe("who won, in words (E-094)", () => {
  it("names one winner, two, or several the way the result says it", () => {
    expect(listOf(["Bob"])).toBe("Bob");
    expect(winnersText(["Bob (AI)"])).toBe("Bob (AI) wins");
    expect(winnersText(["Bob", "Alice"])).toBe("Bob and Alice win");
    expect(winnersText(["Bob", "Alice", "Mike"])).toBe("Bob, Alice and Mike win");
    expect(winnersText([])).toBe("Game over");
  });
});
