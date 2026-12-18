// Nebula Express's board layout (E-123): in every seat layout (2, 4, 6, 8) the side panels, the map's stars with their
// names, the seat plates with their badges and the platform's buttons (the corner arrows of `facing: "any"`, the Lobby
// button, the buttons along the bottom) keep at least 6 px apart. The map and the panels' boxes never move with the
// facing (the panels turn their content inside the box; facing east or west they grow toward the map, E-140), so
// these boxes cover all four facings.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
import { MAPS } from "../games/nebula-express/assets/maps.js";
// @ts-ignore: a plain browser module
import { platePositions } from "../games/nebula-express/assets/shared.js";
import { ROOT } from "./harness.ts";

/** board.js's MAP_SCALE (a browser module importing the platform's kit, so read from its text). */
const MAP_SCALE = Number(readFileSync(join(ROOT, "games", "nebula-express", "board.js"), "utf8").match(/export const MAP_SCALE = ([\d.]+)/)![1]);

type Box = { x0: number; y0: number; x1: number; y1: number; what: string };
const gap = (a: Box, b: Box) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
/**
 * A plate with its badge band toward the middle, turned for its edge: 300 × 98 (as drawn, 240–290 × 97) and its tabs
 * 16 (14 as drawn). E-138: the panels sit as close to the side plates, tabs and all, as the plates to the edge.
 */
function plate(p: { x: number; y: number; edge: string }): Box {
  const w = 300, h = 98, badge = 16;
  if (p.edge === "south") return { x0: p.x - w / 2, y0: p.y - h / 2 - badge, x1: p.x + w / 2, y1: p.y + h / 2, what: "south plate" };
  if (p.edge === "north") return { x0: p.x - w / 2, y0: p.y - h / 2, x1: p.x + w / 2, y1: p.y + h / 2 + badge, what: "north plate" };
  if (p.edge === "east") return { x0: p.x - h / 2 - badge, y0: p.y - w / 2, x1: p.x + h / 2, y1: p.y + w / 2, what: "east plate" };
  return { x0: p.x - h / 2, y0: p.y - w / 2, x1: p.x + h / 2 + badge, y1: p.y + w / 2, what: "west plate" };
}
const css = readFileSync(join(ROOT, "games", "nebula-express", "board.css"), "utf8");
const px = (re: RegExp) => Number(css.match(re)![1]);
const panelTop = px(/\.ne-panel \{[^}]*top: (\d+)px/), panelW = px(/\.ne-panel \{[^}]*width: (\d+)px/), panelH = px(/\.ne-panel \{[^}]*height: (\d+)px/);
const left = px(/\.ne-left \{ left: (\d+)px/), right = px(/\.ne-right \{ left: (\d+)px/);
/** board.js's WIDE_GROW and WIDE_LONG: facing east or west the panels grow toward the map and longer (E-140). */
const boardJs = readFileSync(join(ROOT, "games", "nebula-express", "board.js"), "utf8");
const WIDE_GROW = Number(boardJs.match(/export const WIDE_GROW = (\d+)/)![1]), WIDE_LONG = Number(boardJs.match(/export const WIDE_LONG = (\d+)/)![1]);
const PANELS: Box[] = [
  { x0: left, y0: panelTop, x1: left + panelW, y1: panelTop + panelH, what: "left panel" },
  { x0: right, y0: panelTop, x1: right + panelW, y1: panelTop + panelH, what: "right panel" },
  { x0: left, y0: panelTop - WIDE_LONG / 2, x1: left + panelW + WIDE_GROW, y1: panelTop + panelH + WIDE_LONG / 2, what: "left panel facing east or west" },
  { x0: right - WIDE_GROW, y0: panelTop - WIDE_LONG / 2, x1: right + panelW, y1: panelTop + panelH + WIDE_LONG / 2, what: "right panel facing east or west" },
];
const PLATFORM: Box[] = [
  ...[[32, 32], [1830, 32], [32, 990], [1830, 990]].map(([x, y]) => ({ x0: x, y0: y, x1: x + 58, y1: y + 58, what: "corner arrow" })),
  { x0: 1700, y0: 20, x1: 1820, y1: 100, what: "Lobby button" },
  { x0: 20, y0: 980, x1: 330, y1: 1070, what: "platform buttons" },
];

describe("Nebula Express board layout", () => {
  for (const layout of [2, 4, 6, 8] as SeatLayout[])
    it(`${layout} seats: panels, stars and names, plates and the platform's buttons keep 6 px apart`, () => {
      // Where the board draws them: nearer the edges than the platform's places (E-127).
      const plates = (platePositions(seatPositions(seatEdges(layout))) as { x: number; y: number; edge: string }[]).map(plate);
      const problems: string[] = [];
      const apart = (a: Box, b: Box) => gap(a, b) < 6 && problems.push(`${a.what} and ${b.what}: ${gap(a, b).toFixed(1)} px`);
      for (const p of plates) if (p.x0 < 0 || p.y0 < 0 || p.x1 > 1920 || p.y1 > 1080) problems.push(`${p.what} leaves the surface`);
      for (const p of PANELS) {
        for (const q of [...plates, ...PLATFORM]) apart(p, q);
      }
      for (const m of Object.values(MAPS))
        for (const s of m.stars) {
          // A star and its name below it (or turned to any edge): a disc of 48 px around the star.
          const x = 960 + (s.x - 960) * MAP_SCALE, y = 540 + (s.y - 540) * MAP_SCALE;
          const star: Box = { x0: x - 48, y0: y - 48, x1: x + 48, y1: y + 48, what: `${m.id} ${s.n}` };
          for (const q of [...plates, ...PANELS, ...PLATFORM]) apart(star, q);
        }
      expect(problems).toEqual([]);
    });
});
