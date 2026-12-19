// The Hong Kong faan table (docs/mahjong-plan.md 3.6, E-166): one table, each row tested with a hand. A winning hand
// is scored for every split of its concealed tiles into sets and a pair, and the best split counts. Bonus faan
// (flowers and seasons) do not count toward the faan needed to win. A limit hand scores the limit and nothing else.
import { isThirteenOrphans, splits, type Set as HandSet } from "./hand.ts";
import { bonusNumber, countsOf, isDragon, isFlowerKind, isHonour, isSeasonKind, isTerminal, isWind, KINDS, suitOf } from "./tiles.ts";

/** A set laid down: claimed (exposed) or a concealed kong. */
export interface Meld {
  type: "chow" | "pung" | "kong";
  /** The pung's kind, or the lowest kind of the chow. */
  kind: number;
  /** A concealed kong (laid down face down; counts as concealed). */
  concealed: boolean;
}

export interface WinContext {
  /** The concealed tiles' kinds, the winning tile included (14 − 3 per meld). */
  concealed: number[];
  melds: Meld[];
  /** Bonus tiles' kinds (34–41). */
  bonus: number[];
  /** Seat wind and prevailing wind, 0–3 (East … North). */
  seatWind: number;
  prevailing: number;
  /** The winning tile's kind. */
  winKind: number;
  selfDrawn: boolean;
  lastTile?: boolean;
  kongReplacement?: boolean;
  robbingKong?: boolean;
  heavenly?: boolean;
  earthly?: boolean;
}

export interface FaanItem {
  id: string;
  name: string;
  faan: number;
  /** A bonus item (flowers and seasons): not counted toward the faan needed to win. */
  bonus?: boolean;
}

export interface Score {
  items: FaanItem[];
  /** All faan, capped at the limit. */
  faan: number;
  /** The faan without bonus items (for the minimum to win), the limit for a limit hand. */
  base: number;
  limit: boolean;
}

/** The faan of each item (the one place to change a number). */
export const FAAN = {
  selfDrawn: 1,
  concealed: 1,
  allChows: 1,
  dragonPung: 1,
  seatWind: 1,
  prevailingWind: 1,
  lastTile: 1,
  kongReplacement: 1,
  robbingKong: 1,
  noBonus: 1,
  ownFlower: 1,
  ownSeason: 1,
  allFlowers: 2,
  allSeasons: 2,
  mixedTerminals: 1,
  allPungs: 3,
  mixedOneSuit: 3,
  smallDragons: 5,
  smallWinds: 6,
  pureOneSuit: 7,
  bigDragons: 8,
} as const;

export const NAMES: Record<string, string> = {
  selfDrawn: "Self-drawn",
  concealed: "Concealed hand",
  allChows: "All chows",
  dragonPung: "Pung of dragons",
  seatWind: "Pung of the seat wind",
  prevailingWind: "Pung of the prevailing wind",
  lastTile: "Last tile of the wall",
  kongReplacement: "Win on a kong's replacement tile",
  robbingKong: "Robbing a kong",
  noBonus: "No flowers or seasons",
  ownFlower: "Own flower",
  ownSeason: "Own season",
  allFlowers: "All four flowers",
  allSeasons: "All four seasons",
  mixedTerminals: "Mixed terminals",
  allPungs: "All pungs",
  mixedOneSuit: "Mixed one suit",
  smallDragons: "Small three dragons",
  smallWinds: "Small four winds",
  pureOneSuit: "Pure one suit",
  bigDragons: "Big three dragons",
  thirteenOrphans: "Thirteen orphans",
  nineGates: "Nine gates",
  allHonours: "All honours",
  allTerminals: "All terminals",
  fourConcealedPungs: "Four concealed pungs",
  fourKongs: "Four kongs",
  bigWinds: "Big four winds",
  heavenly: "Heavenly hand",
  earthly: "Earthly hand",
  eightBonus: "All eight flowers and seasons",
};

/** The limit hands' values (Wikipedia's Hong Kong table, E-167); a game's limit setting caps them. */
export const LIMITS: Record<string, number> = {
  allHonours: 10, fourConcealedPungs: 10, allTerminals: 10, nineGates: 10,
  bigWinds: 13, fourKongs: 13, thirteenOrphans: 13, heavenly: 13, earthly: 13, eightBonus: 13,
};
const NATURALLY_CONCEALED = ["thirteenOrphans", "nineGates", "fourConcealedPungs"];

const item = (id: keyof typeof FAAN, times = 1): FaanItem => ({ id, name: NAMES[id]!, faan: FAAN[id] * times });

/** The flowers and seasons' items (bonus faan). */
export function bonusItems(bonus: number[], seatWind: number): FaanItem[] {
  if (!bonus.length) return [{ ...item("noBonus"), bonus: true }];
  const out: FaanItem[] = [];
  const own = seatWind + 1;
  const flowers = bonus.filter(isFlowerKind), seasons = bonus.filter(isSeasonKind);
  if (flowers.length === 4) out.push({ ...item("allFlowers"), bonus: true });
  else if (flowers.some((k) => bonusNumber(k) === own)) out.push({ ...item("ownFlower"), bonus: true });
  if (seasons.length === 4) out.push({ ...item("allSeasons"), bonus: true });
  else if (seasons.some((k) => bonusNumber(k) === own)) out.push({ ...item("ownSeason"), bonus: true });
  return out;
}

interface Shape {
  pair: number;
  /** All four sets, laid down or concealed, with whether each counts as concealed. */
  sets: { type: "chow" | "pung" | "kong"; kind: number; concealed: boolean }[];
}

/** The limit hands a shape makes (empty if none). */
function limits(ctx: WinContext, shape: Shape | null, all: number[]): string[] {
  const out: string[] = [];
  if (ctx.bonus.length === 8) out.push("eightBonus");
  if (ctx.heavenly) out.push("heavenly");
  if (ctx.earthly) out.push("earthly");
  if (!shape) return [...out, "thirteenOrphans"];
  if (all.every((k) => isHonour(k))) out.push("allHonours");
  if (all.every((k) => isTerminal(k))) out.push("allTerminals");
  const pungs = shape.sets.filter((s) => s.type !== "chow");
  if (pungs.length === 4 && pungs.every((s) => s.concealed)) out.push("fourConcealedPungs");
  if (shape.sets.filter((s) => s.type === "kong").length === 4) out.push("fourKongs");
  if (pungs.filter((s) => isWind(s.kind)).length === 4) out.push("bigWinds");
  // Nine gates: 1112345678999 of one suit, fully concealed, and any tile of that suit.
  if (ctx.melds.length === 0) {
    const c = countsOf([]);
    for (const k of ctx.concealed) c[k]++;
    const suit = suitOf(ctx.concealed[0]!);
    if (suit >= 0 && ctx.concealed.every((k) => suitOf(k) === suit)) {
      const need = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      if (need.every((n, r) => c[suit * 9 + r]! >= n)) out.push("nineGates");
    }
  }
  return out;
}

/** The items of one shape (not a limit hand). */
function shapeItems(ctx: WinContext, shape: Shape, all: number[]): FaanItem[] {
  const out: FaanItem[] = [];
  const exposedOpen = ctx.melds.some((m) => !m.concealed);
  if (ctx.selfDrawn) out.push(item("selfDrawn"));
  // A fully concealed hand scores whether the winning tile is drawn or claimed (Wikipedia's "Win from Wall", E-167).
  if (!exposedOpen) out.push(item("concealed"));
  const pungs = shape.sets.filter((s) => s.type !== "chow");
  const dragonPungs = pungs.filter((s) => isDragon(s.kind)).length;
  const windPungs = pungs.filter((s) => isWind(s.kind)).length;
  const seatKind = 27 + ctx.seatWind, prevKind = 27 + ctx.prevailing;
  if (pungs.length === 0) out.push(item("allChows"));
  if (pungs.length === 4) out.push(item("allPungs"));
  // The dragons: Big and Small three dragons include the dragon pungs' faan.
  if (dragonPungs === 3) out.push(item("bigDragons"));
  else if (dragonPungs === 2 && isDragon(shape.pair)) out.push(item("smallDragons"));
  else if (dragonPungs) out.push(item("dragonPung", dragonPungs));
  // The winds: Small four winds includes the wind pungs' faan.
  if (windPungs === 3 && isWind(shape.pair)) out.push(item("smallWinds"));
  else {
    if (pungs.some((s) => s.kind === seatKind)) out.push(item("seatWind"));
    if (pungs.some((s) => s.kind === prevKind)) out.push(item("prevailingWind"));
  }
  if (ctx.lastTile) out.push(item("lastTile"));
  if (ctx.kongReplacement) out.push(item("kongReplacement"));
  if (ctx.robbingKong) out.push(item("robbingKong"));
  const suits = new Set(all.filter((k) => k < 27).map(suitOf));
  const honours = all.some(isHonour);
  if (suits.size === 1 && !honours) out.push(item("pureOneSuit"));
  // Small four winds already includes Mixed one suit's 3 faan (E-167).
  else if (suits.size === 1 && honours && !(windPungs === 3 && isWind(shape.pair))) out.push(item("mixedOneSuit"));
  if (all.every((k) => isTerminal(k) || isHonour(k)) && honours && all.some(isTerminal)) out.push(item("mixedTerminals"));
  return out;
}

/** The shapes of a winning hand: every split of its concealed tiles with the melds laid down. */
function shapes(ctx: WinContext): Shape[] {
  const c = new Array(KINDS).fill(0);
  for (const k of ctx.concealed) c[k]++;
  return splits(c, 4 - ctx.melds.length).map((sp) => {
    const own = sp.sets.map((s: HandSet) => ({ type: s.type, kind: s.kind, concealed: true }));
    // A pung completed by a discard counts as exposed, unless the winning tile can be the pair's or a chow's.
    if (!ctx.selfDrawn) {
      const elsewhere = sp.pair === ctx.winKind || sp.sets.some((s) => s.type === "chow" && ctx.winKind >= s.kind && ctx.winKind <= s.kind + 2);
      const p = own.find((s) => s.type === "pung" && s.kind === ctx.winKind);
      if (p && !elsewhere) p.concealed = false;
    }
    return { pair: sp.pair, sets: [...ctx.melds.map((m) => ({ type: m.type, kind: m.kind, concealed: m.concealed })), ...own] };
  });
}

const sum = (items: FaanItem[]) => items.reduce((a, b) => a + b.faan, 0);

/** The best score of a winning hand, or null when the tiles are not a winning hand. */
export function score(ctx: WinContext, limit: number): Score | null {
  const all = [...ctx.concealed];
  for (const m of ctx.melds) for (let i = 0; i < (m.type === "kong" ? 4 : 3); i++) all.push(m.type === "chow" ? m.kind + i : m.kind);
  const c = new Array(KINDS).fill(0);
  for (const k of ctx.concealed) c[k]++;
  const orphans = ctx.melds.length === 0 && isThirteenOrphans(c);
  const list = shapes(ctx);
  if (!orphans && !list.length) return null;
  let best: Score | null = null;
  const consider = (s: Score) => {
    if (!best || s.faan > best.faan || (s.faan === best.faan && s.base > best.base)) best = s;
  };
  // A limit hand scores its own value plus the winning condition's faan, at most the limit; the best one counts when it
  // is several (Wikipedia, E-167). A hand that is concealed by its nature gets no "concealed" faan.
  const limitScore = (ids: string[]): Score => {
    const id = ids.reduce((a, b) => (LIMITS[b]! > LIMITS[a]! ? b : a));
    const items: FaanItem[] = [{ id, name: NAMES[id]!, faan: LIMITS[id]! }];
    if (ctx.selfDrawn && !["heavenly", "eightBonus"].includes(id)) items.push(item("selfDrawn"));
    if (!ctx.melds.some((m) => !m.concealed) && !NATURALLY_CONCEALED.includes(id) && !["heavenly", "earthly", "eightBonus"].includes(id)) items.push(item("concealed"));
    if (ctx.robbingKong) items.push(item("robbingKong"));
    if (ctx.lastTile) items.push(item("lastTile"));
    if (ctx.kongReplacement) items.push(item("kongReplacement"));
    const f = Math.min(limit, sum(items));
    return { items, faan: f, base: f, limit: true };
  };
  if (orphans) consider(limitScore(limits(ctx, null, all)));
  for (const shape of list) {
    const lim = limits(ctx, shape, all);
    if (lim.length) {
      consider(limitScore(lim));
      continue;
    }
    const items = [...shapeItems(ctx, shape, all), ...bonusItems(ctx.bonus, ctx.seatWind)];
    const base = sum(items.filter((i) => !i.bonus));
    consider({ items, faan: Math.min(limit, sum(items)), base: Math.min(limit, base), limit: false });
  }
  return best;
}

/** A hand of f faan is worth 2^f points (0 faan: 1). */
export const points = (faan: number) => 2 ** Math.max(0, faan);
