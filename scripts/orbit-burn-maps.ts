// Orbit Burn's picture in the rules for players, drawn plainly from a track the game plays on. tests/orbit-burn.test.ts checks
// that it is current. The tracks' own pictures are painted by orbit-burn-track.py.
//   node scripts/orbit-burn-maps.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { shape, trackSVG } from "../games/orbit-burn/assets/maps.js";

const STYLE = "path{stroke-width:3}.bed{fill:#0b0f12;stroke:#6a7174}.dock{stroke:#5fb0b8}.space{fill:#2a343a;stroke:#5b6a72}.narrow{fill:#5a421c;stroke:#c9963f}.start{fill:#3a454b;stroke:#aab6bb}.station{fill:#1d5660;stroke:#6fd0da}.flag{fill:#f0f4f5;stroke:none}.wall{fill:none;stroke:#e0502c;stroke-width:14;stroke-linecap:round}.way{fill:none;stroke:#6fd0da;stroke-width:7}text{font:700 40px system-ui,sans-serif;fill:#e2e8ea;text-anchor:middle}";
const page = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1720 848" width="860" height="424"><style>${STYLE}</style><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#6fd0da" stroke="none"/></marker></defs><rect width="1720" height="848" fill="#0a0e11"/>${inner}</svg>\n`;
const track = (id: string) => trackSVG(id).replace(/ data-space="\d+"/g, "").replace(/>\s+</g, "><");
const word = (text: string, x: number, y: number) => `<text x="${x}" y="${y}">${text}</text>`;

/** The picture in the rules for players. */
export function rulesPicture(): string {
  const s = shape("broken-moon").station;
  return page(`${track("broken-moon")}${word("Finish line", 560, 560)}${word("Refuel here", Math.round(s.sign.x) - 40, Math.round(s.sign.y) - 60)}${word("Narrows", 640, 235)}${word("Wall", 1040, 270)}`);
}
if (process.argv[1]?.endsWith("orbit-burn-maps.ts")) writeFileSync(join(import.meta.dirname, "..", "games", "orbit-burn", "assets", "rules.svg"), rulesPicture());
