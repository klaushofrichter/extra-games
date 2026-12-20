// Mahjong's pictures for the rules for players (E-166), drawn from the game's own tiles (games/mahjong/assets/tiles.js):
// the tile set, a winning hand, and the solo layouts' plans; and the layouts' pictures for the settings' picture choice
// (assets/layouts/, E-170). `--check` fails when the files are not what this script writes (tests/mahjong-ui.test.ts
// runs it).
//
//   node scripts/mahjong-art.ts [--check]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LAYOUT_IDS, LAYOUTS } from "../games/mahjong/engine/solo.ts";
// @ts-ignore: a plain browser module of the game, with no types
import { faceBody } from "../games/mahjong/assets/tiles.js";

const ASSETS = join(import.meta.dirname, "..", "games", "mahjong", "assets");
const FONT = `font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif"`;

function tile(k: number, x: number, y: number, w = 40) {
  const s = w / 60;
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="2" y="4" width="60" height="80" rx="8" fill="#b9a983"/><rect x=".75" y=".75" width="58.5" height="78.5" rx="7" fill="#fdf9ef" stroke="#cdbf9e" stroke-width="1.5"/>${faceBody(k)}</g>`;
}
const label = (x: number, y: number, text: string, anchor = "start") => `<text x="${x}" y="${y}" ${FONT} font-size="13" font-weight="700" fill="#f3ead2" text-anchor="${anchor}">${text}</text>`;
const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="14" fill="#1f4d3a"/>${body}</svg>\n`;

/** The tile set: three suits of 1–9, the winds and dragons, the flowers and seasons. */
function tileSet() {
  const rows: [string, number[]][] = [
    ["Characters", [0, 1, 2, 3, 4, 5, 6, 7, 8]],
    ["Dots", [9, 10, 11, 12, 13, 14, 15, 16, 17]],
    ["Bamboo", [18, 19, 20, 21, 22, 23, 24, 25, 26]],
    ["Winds · Dragons", [27, 28, 29, 30, 31, 32, 33]],
    ["Flowers · Seasons", [34, 35, 36, 37, 38, 39, 40, 41]],
  ];
  let body = "";
  rows.forEach(([name, kinds], r) => {
    const y = 14 + r * 82;
    body += label(14, y + 12, name);
    kinds.forEach((k, i) => (body += tile(k, 14 + i * 37 + (r === 3 && i >= 4 ? 12 : 0) + (r === 4 && i >= 4 ? 12 : 0), y + 20, 34)));
  });
  return svg(360, 430, body);
}

/** A winning hand: four sets and a pair. */
function winningHand() {
  const sets = [[0, 1, 2], [13, 13, 13], [22, 23, 24], [31, 31, 31], [27, 27]];
  let body = label(14, 24, "Four sets and a pair: Mahjong!");
  let x = 14;
  for (const set of sets) {
    for (const k of set) (body += tile(k, x, 38, 21)), (x += 22);
    x += 6;
  }
  body += label(14, 98, "chow · pung · chow · pung · pair");
  return svg(360, 112, body);
}

/** A solo layout's plan seen from above (higher layers lighter). */
function layoutPlan(id: string) {
  const pos = LAYOUTS[id]!.pos;
  const maxX = Math.max(...pos.map((p) => p[0])) + 2, maxY = Math.max(...pos.map((p) => p[1])) + 2;
  const u = Math.min(300 / maxX, 150 / maxY);
  const w = Math.round(maxX * u + 40), h = Math.round(maxY * u + 56);
  const shades = ["#d9cba6", "#e6dbbd", "#efe7d1", "#f7f2e4", "#ffffff"];
  const tiles = [...pos].sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  let body = label(20, 24, `${LAYOUTS[id]!.name} · ${pos.length} tiles`);
  for (const [x, y, z] of tiles)
    body += `<rect x="${(20 + x * u - z * 2).toFixed(1)}" y="${(38 + y * u - z * 2).toFixed(1)}" width="${(2 * u - 1.5).toFixed(1)}" height="${(2 * u - 1.5).toFixed(1)}" rx="2" fill="${shades[Math.min(z, 4)]}" stroke="#7a6a44" stroke-width=".8"/>`;
  return svg(w, h, body);
}

/**
 * A layout's picture for the settings (D-373): its tiles seen from above, layers lifted up and to the left with a side
 * face, higher layers lighter, on the jade table; no text (the card shows the name).
 */
function layoutPicture(id: string) {
  const pos = LAYOUTS[id]!.pos;
  const W = 320, H = 200;
  const maxX = Math.max(...pos.map((p) => p[0])) + 2, maxY = Math.max(...pos.map((p) => p[1])) + 2, maxZ = Math.max(...pos.map((p) => p[2]));
  const u = Math.min((W - 40) / maxX, (H - 36) / (maxY * 1.333));
  const tw = 2 * u, th = 2 * u * 1.333, dz = Math.max(1.5, u * 0.35);
  const ox = (W - maxX * u) / 2 + (maxZ * dz) / 2, oy = (H - maxY * u * 1.333) / 2 + (maxZ * dz) / 2;
  const faces = ["#e9dcb8", "#f1e7cb", "#f7f0dc", "#fbf7ea", "#ffffff"];
  const tiles = [...pos].sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  let body = `<rect width="${W}" height="${H}" rx="16" fill="#1f5d43"/><rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="13" fill="none" stroke="#e8c66a" stroke-opacity=".45" stroke-width="2"/>`;
  for (const [x, y, z] of tiles) {
    const px = ox + x * u - z * dz, py = oy + y * u * 1.333 - z * dz;
    body += `<rect x="${(px + dz * 0.8).toFixed(1)}" y="${(py + dz * 0.8).toFixed(1)}" width="${(tw - 1).toFixed(1)}" height="${(th - 1).toFixed(1)}" rx="${(u * 0.3).toFixed(1)}" fill="#a8925f"/>`;
    body += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${(tw - 1).toFixed(1)}" height="${(th - 1).toFixed(1)}" rx="${(u * 0.3).toFixed(1)}" fill="${faces[Math.min(z, 4)]}" stroke="#7a6a44" stroke-width=".6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>\n`;
}

export function files(): Record<string, string> {
  const out: Record<string, string> = { "rules/tiles.svg": tileSet(), "rules/winning-hand.svg": winningHand() };
  for (const id of LAYOUT_IDS) out[`rules/layout-${id}.svg`] = layoutPlan(id);
  for (const id of LAYOUT_IDS) out[`layouts/${id}.svg`] = layoutPicture(id);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes("--check");
  for (const d of ["rules", "layouts"]) mkdirSync(join(ASSETS, d), { recursive: true });
  let stale = 0;
  for (const [name, text] of Object.entries(files())) {
    const path = join(ASSETS, name);
    if (check) {
      let now = "";
      try {
        now = readFileSync(path, "utf8");
      } catch {}
      if (now !== text) (stale++, console.error(`${name} is not current: run node scripts/mahjong-art.ts`));
    } else writeFileSync(path, text);
  }
  if (stale) process.exit(1);
}
