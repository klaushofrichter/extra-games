// Orbit Burn's pictures of the tracks, drawn from the maps the game plays on: one for each choice of the Track setting,
// and the one in the rules for players. tests/orbit-burn.test.ts checks that they are current.
//   node scripts/orbit-burn-maps.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MAPS, shape, trackSVG } from "../games/orbit-burn/assets/maps.js";

const STYLE = "path{stroke-width:3}.bed{fill:#0b0f12;stroke:#6a7174}.dock{stroke:#5fb0b8}.space{fill:#2a343a;stroke:#5b6a72}.narrow{fill:#5a421c;stroke:#c9963f}.start{fill:#3a454b;stroke:#aab6bb}.station{fill:#1d5660;stroke:#6fd0da}.flag{fill:#f0f4f5;stroke:none}.wall{fill:none;stroke:#e0502c;stroke-width:14;stroke-linecap:round}.way{fill:none;stroke:#6fd0da;stroke-width:7}text{font:700 40px system-ui,sans-serif;fill:#e2e8ea;text-anchor:middle}.big{font-size:104px}";
const page = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1720 848" width="860" height="424"><style>${STYLE}</style><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#6fd0da" stroke="none"/></marker></defs><rect width="1720" height="848" fill="#0a0e11"/>${inner}</svg>\n`;
const track = (id: string) => trackSVG(id).replace(/ data-space="\d+"/g, "").replace(/>\s+</g, "><");
const word = (text: string, x: number, y: number, big = false) => `<text x="${x}" y="${y}"${big ? ' class="big"' : ""}>${text}</text>`;

/** Every picture by its file name in assets/. */
export function pictures(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of MAPS) out[`maps/${m.id}.svg`] = page(`${track(m.id)}${word(`up to ${m.ships}`, 860, 470, true)}`);
  out["maps/auto.svg"] = page(MAPS.map((m, i) => `<g transform="translate(${[60, 880, 470][i]} ${[20, 20, 430][i]}) scale(.455)">${track(m.id)}${word(String(m.ships), 860, 470, true)}</g>`).join(""));
  const s = shape("broken-moon").station;
  out["rules.svg"] = page(`${track("broken-moon")}${word("Finish line", 560, 560)}${word("Refuel here", Math.round(s.sign.x) - 20, Math.round(s.sign.y) - 10)}${word("Narrows", 640, 235)}${word("Wall", 1040, 290)}`);
  return out;
}
if (process.argv[1]?.endsWith("orbit-burn-maps.ts")) {
  const dir = join(import.meta.dirname, "..", "games", "orbit-burn", "assets");
  mkdirSync(join(dir, "maps"), { recursive: true });
  for (const [name, text] of Object.entries(pictures())) { writeFileSync(join(dir, name), text); console.log(name, `${Math.round(text.length / 1024)} KB`); }
}
