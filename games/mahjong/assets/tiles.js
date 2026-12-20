// Mahjong's tiles (E-166, E-170, docs/mahjong-plan.md section 9). The Clear design is drawn here as SVG, crisp at
// every size: dots and bamboo pips by script, the Chinese characters as outlines of Noto Serif CJK (glyphs.js, SIL
// OFL), a small index (3 / E / R) on every face for players who don't read Chinese. Designs made from art
// (assets/looks.js lists them) are one sheet of pictures per design, `assets/tiles/<design>.webp` (kind k in column
// k % 11, row k // 11, the back in cell 42), made by scripts/mahjong-tiles.py. The design shown is the table's choice: setTileDesign() switches every tile drawn after it.
import { GLYPHS } from "./glyphs.js";

export const W = 60, H = 80; // a tile's face, in the SVG's units (3:4)
import { DESIGNS } from "./looks.js";

let design = "clear";
/** The design every tile drawn from now on shows (an id of looks.js's DESIGNS; unknown ids: Clear). */
export function setTileDesign(id) {
  design = DESIGNS.some((d) => d.id === id) ? id : "clear";
  // (the sheet asked for at once, so the tiles drawn next show without a gap)
  if (DESIGNS.find((d) => d.id === design)?.images && typeof Image !== "undefined") new Image().src = `/games/mahjong/assets/tiles/${design}.webp`;
}
export const tileDesign = () => design;

const INK = "#1d2a44", RED = "#c62828", GREEN = "#1b7a3e", BLUE = "#1f5fa8";
const NUM = "一二三四五六七八九";
const WINDS = "東南西北";
const FLOWERS = "梅蘭菊竹", SEASONS = "春夏秋冬";
const INDEX_WIND = ["E", "S", "W", "N"];

export const kindOf = (id) => (id < 136 ? id >> 2 : 34 + (id - 136));
export const isBonusKind = (k) => k >= 34;

/** A character outline from Noto Serif CJK, fitted into the box (x, y, size), in a colour. */
function glyph(ch, x, y, size, fill) {
  const g = GLYPHS[ch];
  if (!g) return "";
  const s = size / 1000;
  // (the glyph square's top is the ascender; CJK glyphs sit a little low in it)
  return `<path transform="translate(${x} ${y - size * 0.1}) scale(${s})" d="${g.d}" fill="${fill}"/>`;
}

const index = (text, fill = INK) =>
  `<text x="5" y="13" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="9.5" fill="${fill}">${text}</text>`;

// ---------------------------------------------------------------- dots

const DOTS = {
  1: [[30, 42, 16]],
  2: [[30, 24, 9], [30, 58, 9]],
  3: [[16, 22, 8], [30, 41, 8], [44, 60, 8]],
  4: [[19, 25, 8.5], [41, 25, 8.5], [19, 57, 8.5], [41, 57, 8.5]],
  5: [[18, 23, 7.5], [42, 23, 7.5], [30, 41, 7.5], [18, 59, 7.5], [42, 59, 7.5]],
  6: [[20, 22, 7.5], [40, 22, 7.5], [20, 42, 7.5], [40, 42, 7.5], [20, 62, 7.5], [40, 62, 7.5]],
  7: [[14, 18, 6], [30, 25, 6], [46, 32, 6], [20, 49, 6.5], [40, 49, 6.5], [20, 66, 6.5], [40, 66, 6.5]],
  8: [[20, 18, 6.3], [40, 18, 6.3], [20, 34, 6.3], [40, 34, 6.3], [20, 50, 6.3], [40, 50, 6.3], [20, 66, 6.3], [40, 66, 6.3]],
  9: [[15, 20, 6.3], [30, 20, 6.3], [45, 20, 6.3], [15, 42, 6.3], [30, 42, 6.3], [45, 42, 6.3], [15, 64, 6.3], [30, 64, 6.3], [45, 64, 6.3]],
};
const dotColor = (n, i) => {
  if (n === 1) return RED;
  if (n === 3) return [BLUE, RED, GREEN][i];
  if (n === 5) return i === 2 ? RED : i % 3 ? BLUE : GREEN;
  if (n === 7) return i < 3 ? GREEN : RED;
  if (n === 9) return [BLUE, RED, GREEN][Math.floor(i / 3)];
  if (n === 6) return i < 2 ? GREEN : RED;
  return n % 2 ? GREEN : BLUE;
};
function dot(x, y, r, c) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="${c}"/>` +
    (r > 10 ? `<circle cx="${x}" cy="${y}" r="${r * 0.82}" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="2 2"/>` : "");
}

// ---------------------------------------------------------------- bamboo

const STICKS = {
  2: [[30, 26], [30, 56]],
  3: [[30, 26], [19, 56], [41, 56]],
  4: [[20, 26], [40, 26], [20, 56], [40, 56]],
  5: [[17, 26], [43, 26], [30, 41], [17, 56], [43, 56]],
  6: [[16, 26], [30, 26], [44, 26], [16, 56], [30, 56], [44, 56]],
  7: [[30, 18], [16, 41], [30, 41], [44, 41], [16, 64], [30, 64], [44, 64]],
  8: [[12, 26], [24, 26], [36, 26], [48, 26], [12, 56], [24, 56], [36, 56], [48, 56]],
  9: [[16, 18], [30, 18], [44, 18], [16, 41], [30, 41], [44, 41], [16, 64], [30, 64], [44, 64]],
};
const stickColor = (n, i) => {
  if (n === 5 && i === 2) return RED;
  if (n === 7 && i === 0) return RED;
  if (n === 9) return [RED, BLUE, GREEN][i % 3];
  if (n === 8) return i % 2 ? BLUE : GREEN;
  return GREEN;
};
function stick(x, y, c, tall) {
  const h = tall ? 26 : 19, w = 6;
  return `<g transform="translate(${x - w / 2} ${y - h / 2})"><rect width="${w}" height="${h}" rx="3" fill="${c}"/>` +
    `<rect x="${w / 2 - 0.8}" y="2" width="1.6" height="${h - 4}" rx=".8" fill="#fff" opacity=".55"/>` +
    `<rect y="${h / 2 - 1}" width="${w}" height="2" fill="#fff" opacity=".8"/></g>`;
}
/** The 1 bamboo: a little bird on a stalk (the plain design's own; the rich designs bring a painted one). */
function bird() {
  return `<g><path d="M30 70 Q31 52 30 34" stroke="${GREEN}" stroke-width="3" fill="none"/>` +
    `<path d="M30 52 Q40 46 44 38" stroke="${GREEN}" stroke-width="2" fill="none"/><ellipse cx="44" cy="36" rx="5" ry="2.5" fill="${GREEN}" transform="rotate(-30 44 36)"/>` +
    `<ellipse cx="28" cy="28" rx="11" ry="8" fill="${GREEN}"/><circle cx="20" cy="22" r="6" fill="${GREEN}"/>` +
    `<path d="M14 22 L9 24 L14 25 Z" fill="${RED}"/><circle cx="19" cy="21" r="1.6" fill="#fff"/><circle cx="19" cy="21" r=".8" fill="${INK}"/>` +
    `<path d="M37 26 Q50 18 54 10 Q50 24 40 32 Z" fill="${RED}"/><path d="M26 30 Q33 36 40 31" stroke="#fff" stroke-width="1.4" fill="none"/></g>`;
}

// ---------------------------------------------------------------- faces

/** The SVG body (no outer element) of a kind's face, 60 × 80. */
export function faceBody(k) {
  if (k < 9) return index(k + 1) + glyph(NUM[k], 14, 10, 32, INK) + glyph("萬", 12, 42, 36, RED);
  if (k < 18) {
    const n = k - 8;
    return index(n, BLUE) + DOTS[n].map(([x, y, r], i) => dot(x, y, r, dotColor(n, i))).join("");
  }
  if (k < 27) {
    const n = k - 17;
    if (n === 1) return index(1, GREEN) + bird();
    return index(n, GREEN) + STICKS[n].map(([x, y], i) => stick(x, y, stickColor(n, i), n <= 4)).join("");
  }
  if (k < 31) return index(INDEX_WIND[k - 27]) + glyph(WINDS[k - 27], 8, 22, 44, INK);
  if (k === 31) return index("R", RED) + glyph("中", 8, 22, 44, RED);
  if (k === 32) return index("G", GREEN) + glyph("發", 8, 22, 44, GREEN);
  if (k === 33) return index("Wh", BLUE) + `<rect x="13" y="18" width="34" height="48" rx="4" fill="none" stroke="${BLUE}" stroke-width="3.5"/><rect x="18.5" y="23.5" width="23" height="37" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.5"/>`;
  const flower = k < 38;
  const n = flower ? k - 33 : k - 37;
  const c = flower ? ["#b0306a", "#6a3fa0", "#c77a00", GREEN][n - 1] : [GREEN, RED, "#b5541a", BLUE][n - 1];
  return index(n, c) +
    `<circle cx="30" cy="44" r="20" fill="${c}" opacity=".1"/>` +
    glyph((flower ? FLOWERS : SEASONS)[n - 1], 10, 24, 40, c) +
    `<text x="53" y="74" text-anchor="end" font-family="system-ui,sans-serif" font-size="8" font-weight="700" fill="${c}">${flower ? "flower" : "season"}</text>`;
}

const cache = new Map();
/**
 * A tile's face (or with `opts.back` its back) as markup, `w` × `h` CSS pixels, in the table's design. The face is
 * the tile's top: boards add the tile's thickness with CSS.
 */
export function tileSvg(id, w = 60, h = 80, opts = {}) {
  const d = DESIGNS.find((x) => x.id === design);
  if (d?.images) {
    // A cell of the design's sheet (11 x 4 pictures, the back last), scaled to the size asked for.
    const i = opts.back ? 42 : kindOf(id);
    return `<span class="mj-tile-img" style="width:${w}px;height:${h}px;background:url(/games/mahjong/assets/tiles/${design}.webp) ${((i % 11) / 10) * 100}% ${(Math.floor(i / 11) / 3) * 100}% / 1100% 400% no-repeat" aria-hidden="true"></span>`;
  }
  const key = `${opts.back ? "b" : kindOf(id)}`;
  let body = cache.get(key);
  if (!body) {
    body = opts.back
      ? `<rect x=".75" y=".75" width="58.5" height="78.5" rx="7" fill="#17734a" stroke="#0d4f32" stroke-width="1.5"/>` +
        `<rect x="6" y="6" width="48" height="68" rx="4" fill="none" stroke="#e8c66a" stroke-width="1.2" opacity=".7"/>` +
        `<path d="M30 20 L40 40 L30 60 L20 40 Z" fill="none" stroke="#e8c66a" stroke-width="1.2" opacity=".6"/>`
      : `<rect x=".75" y=".75" width="58.5" height="78.5" rx="7" fill="#fdf9ef" stroke="#cdbf9e" stroke-width="1.5"/>` + faceBody(kindOf(id));
    cache.set(key, body);
  }
  return `<svg class="mj-tile-svg" viewBox="0 0 60 80" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
}

const SUIT_NAMES = ["Characters", "Dots", "Bamboo"];
/** A kind in words, for labels and the phone's texts: "5 Dots", "East wind", "Red dragon", "Plum (flower 1)". */
export function kindName(k) {
  if (k < 27) return `${(k % 9) + 1} ${SUIT_NAMES[Math.floor(k / 9)]}`;
  if (k < 31) return `${["East", "South", "West", "North"][k - 27]} wind`;
  if (k < 34) return `${["Red", "Green", "White"][k - 31]} dragon`;
  if (k < 38) return `${["Plum", "Orchid", "Chrysanthemum", "Bamboo"][k - 34]} (flower ${k - 33})`;
  return `${["Spring", "Summer", "Autumn", "Winter"][k - 38]} (season ${k - 37})`;
}
export const WIND_NAMES = ["East", "South", "West", "North"];
export const WIND_CHARS = WINDS;
