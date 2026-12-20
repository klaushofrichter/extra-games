// Mahjong's tiles (docs/mahjong-plan.md 3.1): 144 tiles, ids 0–143. Ids 0–135 are the playing tiles, four of each of
// 34 kinds (id >> 2); ids 136–143 are the bonus tiles, one each: flowers (kinds 34–37) and seasons (38–41).
//
// Kinds: 0–8 characters 1–9, 9–17 dots 1–9, 18–26 bamboo 1–9, 27–30 winds East South West North, 31–33 dragons Red
// Green White, 34–37 flowers Plum Orchid Chrysanthemum Bamboo (1–4), 38–41 seasons Spring Summer Autumn Winter (1–4).

export const TILES = 144;

/**
 * The backgrounds a game draws from when the table's choice is Random (E-182): the five pictures made for Mahjong
 * (assets/looks.js; Plain, the calm one for a slow board, only when chosen). The rules draw one at the start of a game.
 */
export const RANDOM_BACKGROUNDS = ["jade", "lantern", "bamboo", "lacquer", "ink"] as const;
export const KINDS = 34;
export const EAST = 27;
export const RED = 31;
export const SUITS = ["characters", "dots", "bamboo"] as const;
export const WIND_NAMES = ["East", "South", "West", "North"] as const;
export const DRAGON_NAMES = ["Red", "Green", "White"] as const;
export const FLOWER_NAMES = ["Plum", "Orchid", "Chrysanthemum", "Bamboo"] as const;
export const SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"] as const;
/** The terminals and honours: Thirteen orphans' kinds. */
export const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

export const kindOf = (id: number): number => (id < 136 ? id >> 2 : 34 + (id - 136));
export const isBonus = (id: number): boolean => id >= 136;
export const isFlowerKind = (k: number): boolean => k >= 34 && k <= 37;
export const isSeasonKind = (k: number): boolean => k >= 38;
export const isSuited = (k: number): boolean => k < 27;
export const isHonour = (k: number): boolean => k >= 27 && k < 34;
export const isWind = (k: number): boolean => k >= 27 && k <= 30;
export const isDragon = (k: number): boolean => k >= 31 && k <= 33;
export const isTerminal = (k: number): boolean => k < 27 && (k % 9 === 0 || k % 9 === 8);
export const suitOf = (k: number): number => (k < 27 ? Math.floor(k / 9) : -1);
export const rankOf = (k: number): number => (k < 27 ? (k % 9) + 1 : 0);
/** A bonus tile's number, 1–4 (it is "own" for the seat wind with that number: East 1 … North 4). */
export const bonusNumber = (k: number): number => (k >= 34 ? ((k - 34) % 4) + 1 : 0);

/** Solitaire: tiles match when they are the same kind; any flower matches any flower, any season any season. */
export const matchClass = (k: number): number => (k >= 38 ? 38 : k >= 34 ? 34 : k);

/** A kind's name in words: "5 Dots", "East wind", "Red dragon", "Plum (flower 1)". */
export function kindName(k: number): string {
  if (k < 27) return `${rankOf(k)} ${["Characters", "Dots", "Bamboo"][suitOf(k)]}`;
  if (isWind(k)) return `${WIND_NAMES[k - 27]} wind`;
  if (isDragon(k)) return `${DRAGON_NAMES[k - 31]} dragon`;
  if (isFlowerKind(k)) return `${FLOWER_NAMES[k - 34]} (flower ${k - 33})`;
  return `${SEASON_NAMES[k - 38]} (season ${k - 37})`;
}

/** Short codes as players write hands: "5p", "E", "Rd", "F1". */
export function kindCode(k: number): string {
  if (k < 27) return `${rankOf(k)}${"cdb"[suitOf(k)]}`;
  if (isWind(k)) return "ESWN"[k - 27];
  if (isDragon(k)) return ["Rd", "Gd", "Wd"][k - 31];
  return isFlowerKind(k) ? `F${k - 33}` : `S${k - 37}`;
}

/** Counts of a list of tile ids by kind (34 playing kinds). */
export function countsOf(ids: readonly number[]): number[] {
  const c = new Array(KINDS).fill(0);
  for (const id of ids) {
    const k = kindOf(id);
    if (k < KINDS) c[k]++;
  }
  return c;
}

/** A seeded generator (mulberry32), for the deal-number streams; the same as the SDK's `createRng` in spirit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(a: T[], random: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Parse a hand written as "123c 456d 789b EE" (c characters, d dots, b bamboo; E S W N winds, R G P dragons as
 *  letters after "z": "z" + digits 1–7 for E S W N Red Green White). For tests and tools: kinds, not ids. */
export function parseKinds(text: string): number[] {
  const out: number[] = [];
  for (const part of text.trim().split(/\s+/).filter(Boolean)) {
    const suit = part.at(-1)!;
    const base = { c: 0, d: 9, b: 18, z: 27 }[suit as "c"];
    if (base === undefined) throw new Error(`bad hand part ${part}`);
    for (const d of part.slice(0, -1)) out.push(base + Number(d) - 1);
  }
  return out;
}
