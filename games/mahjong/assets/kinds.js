// Mahjong: what the rules (engine/) and the browser both need to know: the kinds of tiles and their names, how long the
// deal takes, what Random draws from, and the solo layouts' names. Plain data, no imports.

export const WIND_NAMES = ["East", "South", "West", "North"];
export const DRAGON_NAMES = ["Red", "Green", "White"];
export const FLOWER_NAMES = ["Plum", "Orchid", "Chrysanthemum", "Bamboo"];
export const SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"];
const SUIT_NAMES = ["Characters", "Dots", "Bamboo"];

/** A tile's kind, 0–41, from its id (the kinds: engine/tiles.ts). */
export const kindOf = (id) => (id < 136 ? id >> 2 : 34 + (id - 136));
/** Solitaire: tiles match when they are the same kind; any flower matches any flower, any season any season. */
export const matchClass = (k) => (k >= 38 ? 38 : k >= 34 ? 34 : k);
/** A kind's name in words: "5 Dots", "East wind", "Red dragon", "Plum (flower 1)". */
export function kindName(k) {
  if (k < 27) return `${(k % 9) + 1} ${SUIT_NAMES[Math.floor(k / 9)]}`;
  if (k < 31) return `${WIND_NAMES[k - 27]} wind`;
  if (k < 34) return `${DRAGON_NAMES[k - 31]} dragon`;
  if (k < 38) return `${FLOWER_NAMES[k - 34]} (flower ${k - 33})`;
  return `${SEASON_NAMES[k - 38]} (season ${k - 37})`;
}

/** The deal shown on the board and the phones (E-194): the length of the "deal" timer every deal starts, the clock they share. */
export const DEAL_MS = 8000;

/**
 * The backgrounds a game draws from when the table's choice is Random (E-182), in the order the rules draw from: the
 * five pictures made for Mahjong (looks.js; Plain, the calm one for a slow board, only when chosen).
 */
export const RANDOM_BACKGROUNDS = ["jade", "lantern", "bamboo", "lacquer", "ink"];

/** The solo layouts' names, in the order the phone offers them (their tiles: engine/solo.ts). */
export const LAYOUT_NAMES = { turtle: "Turtle", pyramid: "Pyramid", fortress: "Fortress", dragon: "Dragon", bridges: "Bridges", pagoda: "Little pagoda" };
