// How Orbit Burn's spaces are connected: writes games/orbit-burn/assets/tracks/links.js, the lines that the developer settings
// show, from the rules' own tracks, and says what the painted picture makes of every connection (E-248): one step has to look
// like one step. tests/orbit-burn.test.ts asks `look` about each of them. Run it after orbit-burn-track.py:
//   node scripts/orbit-burn-links.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { shape } from "../games/orbit-burn/assets/maps.js";
import { SLABS } from "../games/orbit-burn/assets/tracks/slabs.js";
import { buildTrack, mapOf, MAPS } from "../games/orbit-burn/engine/track.ts";

type Point = [number, number];
const points = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
function inside([x, y]: Point, p: Point[]): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
function fromLine([x, y]: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u);
}
/** A way from one slab to another as the eye sees it: its length, its turn from the slab's heading (degrees), how much of it lies over other slabs, and how near it comes to a wall (pixels). */
export function look(id: string) {
  const s = shape(id), slabs = SLABS[id].map(points), walls = s.walls.map(points);
  return (i: number, j: number) => {
    const a = s.spaces[i], b = s.spaces[j], dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy), on = Array.from({ length: 59 }, (_, k): Point => [a.x + (dx * (k + 1)) / 60, a.y + (dy * (k + 1)) / 60]);
    const turn = Math.abs(((((Math.atan2(dy, dx) * 180) / Math.PI - a.angle + 540) % 360) + 360) % 360 - 180);
    const over = (on.filter((q) => slabs.some((p, m) => m !== i && m !== j && inside(q, p))).length * length) / 60;
    const wall = Math.min(Infinity, ...walls.flatMap((w) => on.flatMap((q) => w.slice(1).map((e, z) => fromLine(q, w[z], e)))));
    return { length, turn, over, wall };
  };
}
const IDS = MAPS.flatMap((m) => [m.id, `${m.id}-ccw`]);
export const linksFile = () => `// Made by scripts/orbit-burn-links.ts from the rules' tracks: where each space leads.\nexport const LINKS = {\n${IDS.map((id) => `  "${id}": ${JSON.stringify(buildTrack(mapOf(id)).spaces.map((s) => s.next))},`).join("\n")}\n};\n`;
if (process.argv[1]?.endsWith("orbit-burn-links.ts")) {
  writeFileSync(join(import.meta.dirname, "..", "games", "orbit-burn", "assets", "tracks", "links.js"), linksFile());
  for (const id of IDS) {
    const t = buildTrack(mapOf(id)), see = look(id), all = t.spaces.flatMap((a, i) => a.next.filter((j) => !a.station && !t.spaces[j].station).map((j) => ({ v: see(i, j), step: see(i, j).length / see(i, a.ahead).length })));
    const top = (f: (x: (typeof all)[0]) => number) => Math.max(...all.map(f));
    console.log(`${id}: ${all.length} connections, at most ${top((x) => x.v.turn).toFixed(0)}° aside, ${top((x) => x.step).toFixed(2)} steps long, ${top((x) => x.v.over).toFixed(0)} px over another slab, at least ${(-top((x) => -x.v.wall)).toFixed(0)} px from a wall`);
  }
}
