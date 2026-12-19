// Where Nebula Express's map may put a star (E-123, E-153): in every seat layout (2, 4, 6, 8) a star with its name (a
// disc of 48 px about it) keeps 6 px from the side panels, the seat plates with their badges and the platform's buttons.
// tests/nebula-express-board.test.ts checks every map with it; scripts/nebula-maps.ts places the new maps' stars by it
// and stretches the first three as far as it allows (E-155).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { seatEdges, type SeatLayout } from "../.games-service/packages/protocol/src/index.ts";
// @ts-ignore: a plain browser module of the platform, with no types
import { seatPositions } from "../.games-service/apps/table-host/public/shared/board-kit.js";
// @ts-ignore: a plain browser module
import { platePositions } from "../games/nebula-express/assets/shared.js";

const GAME = join(import.meta.dirname, "..", "games", "nebula-express");
/** board.js's MAP_SCALE (a browser module importing the platform's kit, so read from its text). */
export const MAP_SCALE = Number(readFileSync(join(GAME, "board.js"), "utf8").match(/export const MAP_SCALE = ([\d.]+)/)![1]);

export type Box = { x0: number; y0: number; x1: number; y1: number; what: string };
export const gap = (a: Box, b: Box) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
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
const css = readFileSync(join(GAME, "board.css"), "utf8");
const px = (re: RegExp) => Number(css.match(re)![1]);
const panelTop = px(/\.ne-panel \{[^}]*top: (\d+)px/), panelW = px(/\.ne-panel \{[^}]*width: (\d+)px/), panelH = px(/\.ne-panel \{[^}]*height: (\d+)px/);
const left = px(/\.ne-left \{ left: (\d+)px/), right = px(/\.ne-right \{ left: (\d+)px/);
export const PANELS: Box[] = [
  { x0: left, y0: panelTop, x1: left + panelW, y1: panelTop + panelH, what: "left panel" },
  { x0: right, y0: panelTop, x1: right + panelW, y1: panelTop + panelH, what: "right panel" },
];
export const PLATFORM: Box[] = [
  ...[[32, 32], [1830, 32], [32, 990], [1830, 990]].map(([x, y]) => ({ x0: x, y0: y, x1: x + 58, y1: y + 58, what: "corner arrow" })),
  { x0: 1700, y0: 20, x1: 1820, y1: 100, what: "Lobby button" },
  { x0: 20, y0: 980, x1: 330, y1: 1070, what: "platform buttons" },
];
export const LAYOUTS = [2, 4, 6, 8] as SeatLayout[];
/** The seat plates where the board draws them (nearer the edges than the platform's places, E-127). */
export const platesOf = (layout: SeatLayout): Box[] => (platePositions(seatPositions(seatEdges(layout))) as { x: number; y: number; edge: string }[]).map(plate);
const ALL = LAYOUTS.flatMap(platesOf);
/** A star at (x, y) in the map's own coordinates with its name: a disc of 48 px about it, as drawn. */
export function starBox(x: number, y: number, what = "star"): Box {
  const bx = 960 + (x - 960) * MAP_SCALE, by = 540 + (y - 540) * MAP_SCALE;
  return { x0: bx - 48, y0: by - 48, x1: bx + 48, y1: by + 48, what };
}
/** Whether a star at (x, y) (map coordinates) keeps 6 px (and `margin` more) from everything, in every layout. */
export function starFits(x: number, y: number, margin = 0) {
  const b = starBox(x, y);
  return [...ALL, ...PANELS, ...PLATFORM].every((q) => gap(b, q) >= 6 + margin);
}
