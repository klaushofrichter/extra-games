// Copper Pipes' board (E-090, E-091): the status box beside the board overlaps nothing, in every facing and layout; every player colour stands out against the pipes no steam has passed through and the
// empty cells, and the inlet valves keep clear of the seat plates and of a badge on every plate, in every layout
// (games-service's badge convention, D-235: "Test it by putting a badge on every plate").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLAYER_COLORS, seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module of the game, with no types
import { dropTurn, GAUGE, gaugeXY, hexPoints, inletXY, listOf, RANK, RANK_TEAMS, STATUS, STATUS_STARTER, VALVE, winnersText } from "../games/copper-pipes/assets/geometry.js";
// @ts-ignore: a plain browser module of the game, with no types
import { elbowOf, instrumentBoxes, JOIN_CLEAR, JOINS, labelStep, lampLit, MAIN_Y, mute, PIPE_W, rowsOf, scaleFor, scalesLayout, scalesSVG, SCALE, thermoLayout } from "../games/copper-pipes/assets/instruments.js";
import { tableInlets } from "../games/copper-pipes/pipes.ts";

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
        const ports = tableInlets(n, seats.filter((s) => s.edge === "south").length);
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
          for (const p of tableInlets(n, south)) {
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
          for (const p of tableInlets(n, south)) {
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
            for (const p of tableInlets(n, south)) {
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

describe("a placed fitting turning into place (E-089, E-115)", () => {
  it("starts unturned, as on the phone, and turns the short way: at most half a turn, a click per sixth", () => {
    for (let rot = 0; rot < 6; rot++) {
      const t = dropTurn(rot);
      expect((((rot + t) % 6) + 6) % 6, `rot ${rot}: starts unturned`).toBe(0);
      expect(Math.abs(t), `rot ${rot}: the short way`).toBe(Math.min(rot, 6 - rot));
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

describe("the instruments east of the hex (E-107)", () => {
  type Box = { x0: number; y0: number; x1: number; y1: number };
  const gapBox = (a: Box, b: Box) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.y0 - a.y1, a.y0 - b.y1, 0));
  const gapPoint = (b: Box, [x, y]: number[]) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
  const inPlate = (at: { x: number; y: number; rot: number }, r: Box): Box => {
    const a = (at.rot * Math.PI) / 180;
    const pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].map(([x, y]) => [at.x + x * Math.cos(a) - y * Math.sin(a), at.y + x * Math.sin(a) + y * Math.cos(a)]);
    return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
  };
  const centred = (cx: number, cy: number, w: number, h: number): Box => ({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });
  const rim = (() => {
    const out: number[][] = [];
    for (let i = 0; i < 6; i++)
      for (let k = 0; k <= 60; k++) {
        const t = k / 60, a0 = (i * Math.PI) / 3, a1 = ((i + 1) * Math.PI) / 3;
        out.push([960 + 426.4 * ((1 - t) * Math.cos(a0) + t * Math.cos(a1)), 540 + 426.4 * ((1 - t) * Math.sin(a0) + t * Math.sin(a1))]);
      }
    return out;
  })();
  /** The point-to-segment distance. */
  const segGap = ([px, py]: number[], [ax, ay]: number[], [bx, by]: number[]) => {
    const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
  };
  // The fixed keep-outs: the Awards and Results button (top right), the status box (also while choosing who starts) and
  // the ranking, in their one place for both facings (E-107), and the frame's ornaments.
  const fixed: [string, Box][] = [
    ["the Awards and Results button", { x0: 1690, y0: 0, x1: 1920, y1: 110 }],
    ["the status box", centred(STATUS.at[0][0], STATUS.at[0][1], STATUS.w, STATUS.h)],
    ["the status box choosing who starts", centred(STATUS_STARTER.at[0][0], STATUS_STARTER.at[0][1], STATUS_STARTER.w, STATUS_STARTER.h)],
    ["the ranking", centred(RANK.at[0][0], RANK.at[0][1], RANK.w, RANK.h)],
    ...ORNAMENTS.map((o): [string, Box] => [`the ornament ${JSON.stringify(o)}`, o]),
  ];

  it("keeps 6 px from the hex, every plate and badge, the turn gauges and mounts, the valves, the buttons, the status box, the ranking and the ornaments, for 1 to 8 players, alone and in teams, facing south or north", () => {
    let checked = 0;
    for (const layout of [1, 2, 4, 6, 8] as SeatLayout[]) {
      const edges = seatEdges(layout);
      const plates = seatPositions(edges).filter(Boolean) as { x: number; y: number; rot: number }[];
      const keep: [string, Box][] = [...fixed];
      for (const at of plates) {
        const w = `${Math.round(at.x)},${at.y}`;
        // The plate (up to 300 px wide) with its badge (130 px with a team mark).
        keep.push([`the plate at ${w}`, inPlate(at, { x0: -150, y0: -42, x1: 150, y1: 42 })]);
        keep.push([`the badge of the plate at ${w}`, inPlate(at, { x0: 150 - 22 - 130, y0: -60, x1: 150 - 22, y1: -38 })]);
        // Its turn gauge and the gauge's mount, for plates 240 to 300 px wide.
        for (const pw of [240, 270, 300]) {
          const [gx, gy] = gaugeXY(at, pw);
          keep.push([`the turn gauge of the plate at ${w} (${pw} px)`, centred(gx, gy, 2 * GAUGE.r, 2 * GAUGE.r)]);
          keep.push([`the gauge's mount at ${w}`, inPlate(at, { x0: pw / 2 - 2, y0: -20, x1: pw / 2 + GAUGE.gap + 4, y1: 20 })]);
        }
      }
      // Facing north nothing moves (E-107): the same boxes stand for both facings.
      for (let n = 1; n <= layout; n++)
        for (let south = 1; south <= Math.min(n, edges.filter((e) => e === "south").length || 1); south++) {
          const valves = tableInlets(n, south).map((p) => {
            const [x, y] = inletXY(p.cell, p.side, 52);
            return [960 + x, 540 + y];
          });
          for (const teams of n >= 4 && n % 2 === 0 ? [false, true] : [false]) {
            const where = `layout ${layout}, ${n} players${teams ? " in teams" : ""}, ${south} south`;
            const { join, elbow, boxes } = instrumentBoxes(n, { teams, valves });
            for (const v of valves) {
              expect(Math.hypot(v[0] - join[0], v[1] - join[1]), `${where}: the join and a valve`).toBeGreaterThanOrEqual(JOIN_CLEAR);
              expect(segGap(v, join, elbow) - VALVE.r - PIPE_W / 2, `${where}: the stub and a valve`).toBeGreaterThanOrEqual(6);
            }
            for (const b of boxes) {
              const what = `${where}: ${b.what}`;
              expect(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= 1920 && b.y1 <= 1080, `${what} on the board`).toBe(true);
              for (const p of rim) expect(gapPoint(b, p), `${what} and the hex's rim`).toBeGreaterThanOrEqual(6);
              for (const v of valves) expect(gapPoint(b, v) - VALVE.r, `${what} and a valve`).toBeGreaterThanOrEqual(6);
              for (const [name, k] of keep) expect(gapBox(b, k), `${what} and ${name}`).toBeGreaterThanOrEqual(6);
              checked++;
            }
          }
        }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it("joins the rim between two ports, one port gap up when 7 players have an inlet there", () => {
    // Below the join's level the pipe runs level to the instruments; the join is flush on the SE rim.
    for (const j of JOINS) {
      expect(segGap(j, [1386.4, 540], [1173.2, 909.3])).toBeLessThan(0.5);
      expect(elbowOf(j)[1]).toBe(MAIN_Y);
    }
    const valvesOf = (n: number, south: number) => tableInlets(n, south).map((p) => { const [x, y] = inletXY(p.cell, p.side, 52); return [960 + x, 540 + y]; });
    expect(instrumentBoxes(8, { valves: valvesOf(8, 3) }).join).toEqual(JOINS[0]);
    expect(instrumentBoxes(7, { valves: valvesOf(7, 3) }).join).toEqual(JOINS[1]);
    expect(JOINS[1][1]).toBeLessThan(JOINS[0][1] - 30); // one port gap (about 39 px) up
  });

  it("fits the scales' box to the number of tubes, centred on the hex's middle, with a wide margin above and below", () => {
    for (const teams of [false, true]) {
      let last = 0;
      for (const n of teams ? [2, 3, 4] : [1, 2, 3, 4, 5, 6, 7, 8]) {
        const L = scalesLayout(n, { teams });
        expect(Math.abs((L.panelTop + L.panelBot) / 2 - 540), `${n}: centred`).toBeLessThan(0.01);
        expect(L.bot - L.top, `${n}: the box grows with the tubes`).toBeGreaterThan(last);
        last = L.bot - L.top;
        // At least 1.5 gaps (and more than a tube's height) from the top tube and the bottom tube's ticks to the panel.
        expect(L.ys[0] - L.th / 2 - L.panelTop).toBeGreaterThanOrEqual(1.5 * L.gap - 0.5);
        expect(L.panelBot - (L.ys.at(-1) + L.th / 2 + 12)).toBeGreaterThanOrEqual(1.5 * L.gap - 0.5);
        expect(L.margin).toBeGreaterThan(L.th);
      }
    }
    // The thermometer's bulb sits on the pipe's level run.
    expect(thermoLayout().bot).toBeGreaterThan(MAIN_Y);
  });

  it("shows points, team points or the pipe length per side in table order, lamps while a side can still place", () => {
    const fronts = (st: string[], len: number[]) => Object.fromEntries(st.map((status, i) => [i, { status, len: len[i], trail: [], cell: 0, side: 0, outAt: null }]));
    const color = (x: number) => ["#e5484d", "#3e9bf5", "#f2b81c", "#46a758"][x];
    const v = { mode: "scoring", teams: false, phase: "playing", order: [2, 0, 1, 3], fronts: fronts(["running", "burst", "running", "vented"], [10, 9, 4, 7]), handCounts: { 0: 3, 1: 0, 2: 3, 3: 0 }, scores: { 0: 10, 1: 5, 2: 4, 3: 7 }, sideScores: { 0: 10, 1: 5, 2: 4, 3: 7 }, team: { 0: 0, 1: 1, 2: 2, 3: 3 } };
    const rows = rowsOf(v, color);
    expect(rows.map((r: any) => r.seats[0])).toEqual([2, 0, 1, 3]); // table order, never resorted
    expect(rows.map((r: any) => r.value)).toEqual([4, 10, 5, 7]);
    expect(rows.map((r: any) => r.lit)).toEqual([true, true, false, false]); // seat 1 burst; seat 3 vented
    expect(rows[2].burst).toBe(true);
    expect(rows[0].colors[0]).toBe(mute("#f2b81c"));
    expect(mute("#ffffff")).toBe("#b7afa6"); // 60 % of the colour, 40 % of dark brass #4a3820
    // Running but with no fitting left (the pile is empty): dark. At the end every lamp is dark.
    expect(lampLit({ ...v, handCounts: { ...v.handCounts, 0: 0 } }, 0)).toBe(false);
    expect(rowsOf({ ...v, phase: "over" }, color).some((r: any) => r.lit)).toBe(false);
    // Last front running: the pipe length.
    expect(rowsOf({ ...v, mode: "survival" }, color).map((r: any) => r.value)).toEqual([4, 10, 9, 7]);
    // Teams (partners opposite): one tube per team, first partner's colour above, lit while either partner's is.
    const t = { ...v, teams: true, order: [0, 1, 2, 3], team: { 0: 0, 1: 1, 2: 0, 3: 1 }, teamMark: { 0: "A", 1: "B", 2: "A", 3: "B" }, sideScores: { 0: 14, 1: 12, 2: 14, 3: 12 } };
    const tr = rowsOf(t, color);
    expect(tr.map((r: any) => [r.mark, r.seats, r.value, r.lit])).toEqual([["A", [0, 2], 14, true], ["B", [1, 3], 12, false]]);
    expect(tr[0].colors).toEqual([mute(color(0)), mute(color(2))]);
  });

  it("keeps a fixed scale per mode and number of sides, steps it up when a value passes it, and never shrinks it", () => {
    const v = (n: number, extra = {}) => ({ mode: "scoring", teams: false, boiler: true, order: Array.from({ length: n }, (_, i) => i), ...extra });
    for (const n of [1, 2, 4, 8]) expect(scaleFor(v(n), 0)).toBe(SCALE.points[n]);
    expect(scaleFor(v(8, { mode: "survival" }), 0)).toBe(SCALE.survival[8]);
    expect(scaleFor(v(8, { teams: true }), 0)).toBe(SCALE.teams[4]);
    expect(scaleFor(v(4, { boiler: false }), 0)).toBe(SCALE.flat[4]);
    const full = SCALE.points[8];
    expect(scaleFor(v(8), full)).toBe(full);
    expect(scaleFor(v(8), full + 1)).toBe(full + 20);
    expect(scaleFor(v(8), full + 21)).toBe(full + 40);
    // The numbers on the band stay at least 34 px apart.
    for (const max of [30, 40, 60, 80, 100, 120, 160]) expect((130 * labelStep(max, 130)) / max).toBeGreaterThanOrEqual(34);
  });
});

describe("the scales' lamps glow in the side's own colours (E-108)", () => {
  it("one player's lamp in their colour, unmuted; a team's lamp in both partners' colours", () => {
    const solo = [{ key: "s0", seats: [0], mark: "", value: 5, colors: [mute("#3cb371")], lampColors: ["#3cb371"], lit: true, burst: false }];
    const team = [{ key: "t0", seats: [0, 2], mark: "A", value: 9, colors: [mute("#3cb371"), mute("#e05050")], lampColors: ["#3cb371", "#e05050"], lit: true, burst: false }];
    const one = scalesSVG(scalesLayout(2), solo);
    expect(one).toContain('stop-color="#3cb371"');
    expect(one).toContain('flood-color="#3cb371"');
    expect(one).not.toContain("#e88a12"); // no amber
    expect(one.match(/class="cpi-lamp"/g)).toHaveLength(1);
    const two = scalesSVG(scalesLayout(2, { teams: true }), team);
    expect(two).toContain('stop-color="#3cb371"');
    expect(two).toContain('stop-color="#e05050"');
    expect(two.match(/class="cpi-lamp"/g)).toHaveLength(1);
  });
});

describe("the team ranking, lower on the west side (E-110)", () => {
  it("keeps 6 px from every plate and badge, the turn gauges, the valves, the rim, the status box, the buttons and the ornaments, in both facings", () => {
    type Box = { x0: number; y0: number; x1: number; y1: number };
    const gap = (a: Box, b: Box) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.y0 - a.y1, a.y0 - b.y1, 0));
    const inPlate = (at: { x: number; y: number; rot: number }, r: Box): Box => {
      const a = (at.rot * Math.PI) / 180;
      const pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].map(([x, y]) => [at.x + x * Math.cos(a) - y * Math.sin(a), at.y + x * Math.sin(a) + y * Math.cos(a)]);
      return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
    };
    expect(Object.keys(RANK_TEAMS.at).sort()).toEqual(["0", "180"]);
    for (const [rot, [cx, cy]] of Object.entries(RANK_TEAMS.at) as [string, number[]][]) {
      // Turned 0 or 180 in place: the same footprint.
      const box = { x0: cx - RANK_TEAMS.w / 2, y0: cy - RANK_TEAMS.h / 2, x1: cx + RANK_TEAMS.w / 2, y1: cy + RANK_TEAMS.h / 2 };
      const where = `facing ${rot}`;
      expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= 1920 && box.y1 <= 1080).toBe(true);
      expect(RANK_TEAMS.w, "wider than the ranking of players").toBeGreaterThan(RANK.w + 80);
      for (const S of [STATUS, STATUS_STARTER]) {
        const [sx, sy] = S.at[0];
        expect(gap(box, { x0: sx - S.w / 2, y0: sy - S.h / 2, x1: sx + S.w / 2, y1: sy + S.h / 2 }), `${where}: the status box`).toBeGreaterThanOrEqual(6);
      }
      expect(gap(box, { x0: 0, y0: 970, x1: 330, y1: 1080 }), `${where}: the tools buttons`).toBeGreaterThanOrEqual(6);
      for (const d of ORNAMENTS) expect(gap(box, d), `${where}: the ornament ${JSON.stringify(d)}`).toBeGreaterThanOrEqual(6);
      for (let i = 0; i < 6; i++)
        for (let k = 0; k <= 60; k++) {
          const t = k / 60, a0 = (i * Math.PI) / 3, a1 = ((i + 1) * Math.PI) / 3;
          const px = 960 + 426.4 * ((1 - t) * Math.cos(a0) + t * Math.cos(a1)), py = 540 + 426.4 * ((1 - t) * Math.sin(a0) + t * Math.sin(a1));
          expect(Math.hypot(Math.max(box.x0 - px, 0, px - box.x1), Math.max(box.y0 - py, 0, py - box.y1)), `${where}: the rim`).toBeGreaterThanOrEqual(6);
        }
      for (const layout of [4, 6, 8] as SeatLayout[]) {
        const edges = seatEdges(layout);
        for (const at of seatPositions(edges).filter(Boolean)) {
          const w = `${where}, layout ${layout}, plate at ${Math.round(at.x)},${at.y}`;
          expect(gap(box, inPlate(at, { x0: -150, y0: -42, x1: 150, y1: 42 })), `${w}: the plate`).toBeGreaterThanOrEqual(6);
          expect(gap(box, inPlate(at, { x0: 150 - 22 - 130, y0: -60, x1: 150 - 22, y1: -38 })), `${w}: the badge`).toBeGreaterThanOrEqual(6);
          for (const pw of [240, 270, 300]) {
            const [gx, gy] = gaugeXY(at, pw);
            expect(gap(box, { x0: gx - GAUGE.r, y0: gy - GAUGE.r, x1: gx + GAUGE.r, y1: gy + GAUGE.r }), `${w}: its turn gauge (${pw} px)`).toBeGreaterThanOrEqual(6);
          }
        }
        for (let n = 4; n <= layout; n += 2)
          for (let south = 1; south <= Math.min(n, edges.filter((e) => e === "south").length); south++)
            for (const p of tableInlets(n, south)) {
              const [x, y] = inletXY(p.cell, p.side, 52);
              expect(gap(box, { x0: 960 + x - VALVE.r, y0: 540 + y - VALVE.r, x1: 960 + x + VALVE.r, y1: 540 + y + VALVE.r }), `${where}, ${n} players: a valve`).toBeGreaterThanOrEqual(6);
            }
      }
    }
  });
});
