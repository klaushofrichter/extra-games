// The drawings that explain Orbit Burn's modifiers in the rules for players (E-251): games/orbit-burn/assets/way-*.svg, one for
// each, beside its card (E-271). A piece of track flown to the right: your ship is gold, the others are blue, an outline shows where
// a ship ends. tests/orbit-burn.test.ts checks that they are current.  node scripts/orbit-burn-help.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 600, COL = 66, ROW = 40, X0 = 58, GOLD = "#ffc45c", BLUE = "#63b3f0";
type At = [col: number, lane: number];
interface Scene { name: string; card: string; lanes?: number; me: At; end?: At; way?: At[]; hop?: number; ships?: At[]; moved?: [At, At][]; station?: number[]; note: string }
const mid = ([c, l]: At, y: number) => ({ x: X0 + c * COL + COL / 2, y: y + l * ROW + ROW / 2 });
const ship = (at: At, y: number, colour: string, ghost = false) => { const p = mid(at, y); return `<path transform="translate(${p.x} ${p.y})" d="M17 0L-6 -8 -15 -14 -11 0 -15 14 -6 8z" ${ghost ? `fill="none" stroke="${colour}" stroke-width="3" stroke-dasharray="5 4"` : `fill="${colour}"`}/>`; };
const way = (points: At[], y: number, colour: string, hop = -1) => {
  const p = points.map((a) => mid(a, y));
  const d = p.slice(1).map((b, i) => (i + 1 === hop ? `Q${(p[i].x + b.x) / 2} ${Math.min(p[i].y, b.y) - 46} ${b.x} ${b.y}` : `L${b.x} ${b.y}`)).join("");
  return `<path d="M${p[0].x} ${p[0].y}${d}" fill="none" stroke="${colour}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>`;
};
function scene(s: Scene, top: number, bare = false): string {
  const lanes = s.lanes ?? 2, y = top + (bare ? 8 : 44), cols = 8;
  const slabs = Array.from({ length: lanes * cols }, (_, i) => { const c = i % cols, l = Math.floor(i / cols); return `<rect x="${X0 + c * COL + 2}" y="${y + l * ROW + 2}" width="${COL - 4}" height="${ROW - 4}" rx="4" fill="${l === 1 && s.station?.includes(c) ? "#1d5660" : "#2a343a"}" stroke="#5b6a72"/>`; }).join("");
  return `${bare ? "" : `<text x="8" y="${top + 26}" class="h">${s.name}</text>`}${slabs}<rect x="8" y="${y + (lanes * ROW) / 2 - 27}" width="38" height="54" rx="5" fill="#14191c" stroke="${GOLD}" stroke-width="2"/><text x="27" y="${y + (lanes * ROW) / 2 + 10}" class="c">${s.card}</text>
${(s.moved ?? []).map(([a, b]) => way([a, b], y, BLUE) + ship(b, y, BLUE, true)).join("")}${way(s.way ?? [s.me, s.end!], y, GOLD, s.hop)}${(s.ships ?? []).map((a) => ship(a, y, BLUE)).join("")}${(s.moved ?? []).map(([a]) => ship(a, y, BLUE)).join("")}${ship(s.me, y, GOLD)}${ship(s.way?.at(-1) ?? s.end!, y, GOLD, true)}${bare ? "" : `
<text x="${X0}" y="${y + lanes * ROW + 24}" class="n">${s.note}</text>`}`;
}
const page = (scenes: Scene[], bare = false) => { let y = 0; const parts = scenes.map((s) => { const out = scene(s, y, bare); y += (s.lanes ?? 2) * ROW + (bare ? 16 : 86); return out; }); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${y}" width="${W}" height="${y}"><style>text{font-family:system-ui,sans-serif;fill:#e2e8ea}.h{font-size:24px;font-weight:700;fill:#6fd0da}.n{font-size:18px;fill:#c4ccd0}.c{font-size:30px;font-weight:900;text-anchor:middle}</style><rect width="${W}" height="${y}" rx="10" fill="#0a0e11"/>${parts.join("\n")}</svg>\n`; };

const SCENES: Record<string, Scene[]> = {
  card: [
    { name: "Slipstream", card: "2", me: [0, 1], end: [4, 1], moved: [[[2, 1], [6, 1]]], note: "A ship close ahead when you choose: 2 + 2 = 4." },
    { name: "Gravity Well", card: "3", me: [0, 1], end: [4, 1], moved: [[[3, 0], [7, 0]]], note: "The leader played a 5 and flies 4. You fly 3 + 1 = 4." },
    { name: "Hyper Jump", card: "5", me: [0, 1], way: [[0, 1], [1, 1], [3, 1], [4, 1]], hop: 2, ships: [[2, 0], [2, 1]], note: "Over one ship. Its space counts, the jump costs one: 5 − 1 = 4." },
    { name: "Early Ignition", card: "4", me: [1, 1], end: [5, 1], ships: [[2, 0]], note: "A round later: you take the space before the leader moves." },
  ],
  turn: [
    { name: "Sidestep", card: "3", me: [0, 1], way: [[0, 1], [0, 0], [4, 0]], ships: [[1, 1], [2, 1]], note: "To the lane beside you first, then 3 + 1 = 4." },
    { name: "Emergency Brake", card: "4", me: [0, 1], end: [3, 1], ships: [[4, 1], [4, 0]], note: "The 4 is taken: fly one space less, 3." },
    { name: "Deflector Shield", card: "5", me: [0, 1], end: [2, 1], ships: [[4, 0], [4, 1]], note: "Blocked with a 5? Push on by up to two spaces." },
  ],
  tank: [
    { name: "Extra Tank", card: "5", lanes: 2, me: [0, 0], end: [5, 0], station: [2, 3, 4], note: "Fly past the station: you need not refuel." },
  ],
};
const idOf = (s: Scene) => ({ "Deflector Shield": "shield", "Emergency Brake": "brake" })[s.name] ?? s.name.toLowerCase().replace(" ", "-");
/** Each scene for its card in the rules, without words (they stand beside it), and with them for the phone's window about a modifier (E-263): those in one file. */
export const HELP: Record<string, string> = {
  ...Object.fromEntries(Object.values(SCENES).flat().map((s) => [`way-${idOf(s)}.svg`, page([s], true)])),
  "about.js": `// Made by scripts/orbit-burn-help.ts: the drawing of each modifier, for the phone.\nexport const ABOUT = ${JSON.stringify(Object.fromEntries(Object.values(SCENES).flat().map((s) => [idOf(s), page([s]).trim()])), null, 1)};\n`,
};
if (process.argv[1]?.endsWith("orbit-burn-help.ts")) for (const [file, svg] of Object.entries(HELP)) writeFileSync(join(import.meta.dirname, "..", "games", "orbit-burn", "assets", file), svg);
