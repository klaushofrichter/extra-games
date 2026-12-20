// Mahjong (E-166): hands as counts, every split, Thirteen orphans, waits and shanten, and every row of the Hong Kong
// faan table (docs/mahjong-plan.md 3.6) with a hand that makes it, the limit hands, and hands that split two ways.
import { describe, expect, it } from "vitest";
import { FAAN, NAMES, points, score, type Meld, type WinContext } from "../games/mahjong/engine/faan.ts";
import { isWinningShape, shanten, splits, waits } from "../games/mahjong/engine/hand.ts";
import { KINDS, parseKinds } from "../games/mahjong/engine/tiles.ts";

const counts = (t: string) => {
  const c = new Array(KINDS).fill(0);
  for (const k of parseKinds(t)) c[k]++;
  return c;
};
const K = (t: string) => parseKinds(t)[0]!;
const pung = (t: string, concealed = false): Meld => ({ type: "pung", kind: K(t), concealed });
const kong = (t: string, concealed = false): Meld => ({ type: "kong", kind: K(t), concealed });
const chow = (t: string): Meld => ({ type: "chow", kind: K(t), concealed: false });

/** A win: concealed tiles (the winning tile included), melds, and the rest; by default on a discard, no own flower. */
function win(concealed: string, melds: Meld[] = [], o: Partial<WinContext> & { limit?: number } = {}) {
  const kinds = parseKinds(concealed);
  const ctx: WinContext = { concealed: kinds, melds, bonus: [35], seatWind: 0, prevailing: 0, winKind: o.winKind ?? kinds[0]!, selfDrawn: false, ...o };
  return score(ctx, o.limit ?? 13);
}
const ids = (s: ReturnType<typeof win>) => s!.items.map((i) => i.name).sort();
const named = (...keys: string[]) => keys.map((k) => NAMES[k]!).sort();

describe("hands", () => {
  it("finds winning shapes, every split, and Thirteen orphans", () => {
    expect(isWinningShape(counts("123c 456c 789c 111d 99b"))).toBe(true);
    expect(isWinningShape(counts("19c 19d 19b 12345677z"))).toBe(true);
    expect(isWinningShape(counts("19c 19d 19b 1234567z 5b"))).toBe(false);
    expect(isWinningShape(counts("11122233344455c"))).toBe(true);
    expect(splits(counts("111222333c 456d 77b"), 4)).toHaveLength(2);
    expect(isWinningShape(counts("123c 55z"), 3)).toBe(true);
    expect(isWinningShape(counts("55z"), 4)).toBe(true);
  });

  it("knows the tiles a hand waits for (Nine gates waits on all nine)", () => {
    expect(waits(counts("1112345678999c"))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(waits(counts("23c 456d 789b 111z 55z"))).toEqual([0, 3]);
    expect(waits(counts("19c 19d 19b 1234567z"))).toEqual([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);
    expect(waits(counts("5c"), 4)).toEqual([4]);
  });

  it("counts how far a hand is from ready", () => {
    expect(shanten(counts("123c 456c 789c 111d 99b"))).toBe(-1);
    expect(shanten(counts("123c 456c 789c 111d 9b"))).toBe(0);
    expect(shanten(counts("19c 19d 19b 1234567z"))).toBe(0);
    expect(shanten(counts("13579c 2468d 1357b"))).toBeGreaterThanOrEqual(4);
    expect(shanten(counts("123c 5z"), 3)).toBe(0);
  });
});

describe("the faan table: every row with a hand", () => {
  it("Self-drawn", () => {
    const s = win("123c 456c 789d 55b", [pung("2d")], { selfDrawn: true });
    expect(ids(s)).toEqual(named("selfDrawn"));
    expect(s!.faan).toBe(FAAN.selfDrawn);
  });
  it("Concealed hand, won on a discard (not with a claimed set; with a concealed kong)", () => {
    expect(ids(win("123c 456c 789d 222b 55b"))).toEqual(named("concealed"));
    expect(ids(win("123c 456c 789d 55b", [kong("2b", true)]))).toEqual(named("concealed"));
    expect(ids(win("123c 456c 789d 55b", [pung("2b")]))).toEqual([]);
  });
  it("All chows, whatever the pair (Wikipedia's Common hand, E-167)", () => {
    expect(ids(win("456c 789d 234b 55b", [chow("1c")]))).toEqual(named("allChows"));
    expect(ids(win("456c 789d 234b 55z", [chow("1c")]))).toEqual(named("allChows"));
    expect(ids(win("456c 789d 234b 11z", [chow("1c")]))).toEqual(named("allChows"));
  });
  it("Concealed hand also when self-drawn (Wikipedia's Win from wall, E-167)", () => {
    expect(ids(win("123c 456c 789d 222b 55b", [], { selfDrawn: true }))).toEqual(named("selfDrawn", "concealed"));
  });
  it("Last tile: also the last discard (E-167)", () => {
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { lastTile: true }))).toEqual(named("lastTile"));
  });
  it("Pung or kong of dragons, one each", () => {
    expect(ids(win("123c 456c 789d 55b", [pung("5z")]))).toEqual(named("dragonPung"));
    expect(win("123c 456d 55b", [pung("5z"), kong("6z")])!.faan).toBe(2);
  });
  it("Pung of the seat wind; of the prevailing wind; 2 when they are the same", () => {
    expect(ids(win("123c 456c 789d 55b", [pung("2z")], { seatWind: 1, bonus: [34] }))).toEqual(named("seatWind"));
    expect(ids(win("123c 456c 789d 55b", [pung("1z")], { seatWind: 1, bonus: [34] }))).toEqual(named("prevailingWind"));
    expect(win("123c 456c 789d 55b", [pung("1z")])!.faan).toBe(2);
    expect(ids(win("123c 456c 789d 55b", [pung("3z")], { seatWind: 1, bonus: [34] }))).toEqual([]);
  });
  it("Win on the last tile of the wall", () => {
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { selfDrawn: true, lastTile: true }))).toEqual(named("selfDrawn", "lastTile"));
  });
  it("Win on a kong's replacement tile", () => {
    expect(ids(win("123c 456c 789d 55b", [kong("2d")], { selfDrawn: true, kongReplacement: true }))).toEqual(named("selfDrawn", "kongReplacement"));
  });
  it("Robbing a kong", () => {
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { robbingKong: true }))).toEqual(named("robbingKong"));
  });
  it("No flowers or seasons; own flower, own season; all four flowers or seasons (bonus, not toward the minimum)", () => {
    const none = win("123c 456c 789d 55b", [pung("2d")], { bonus: [] })!;
    expect(ids(none)).toEqual(named("noBonus"));
    expect(none.base).toBe(0);
    expect(none.faan).toBe(1);
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { bonus: [34] }))).toEqual(named("ownFlower"));
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { bonus: [39], seatWind: 1 }))).toEqual(named("ownSeason"));
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { bonus: [34, 38], seatWind: 0 }))).toEqual(named("ownFlower", "ownSeason"));
    const four = win("123c 456c 789d 55b", [pung("2d")], { bonus: [34, 35, 36, 37] })!;
    expect(ids(four)).toEqual(named("allFlowers"));
    expect(four.faan).toBe(FAAN.allFlowers);
    expect(ids(win("123c 456c 789d 55b", [pung("2d")], { bonus: [38, 39, 40, 41] }))).toEqual(named("allSeasons"));
  });
  it("Mixed terminals (with All pungs, which it implies)", () => {
    const s = win("999d 111b 111z 99c", [pung("1c")], { seatWind: 2, prevailing: 1 })!;
    expect(ids(s)).toEqual(named("allPungs", "mixedTerminals"));
    expect(s.faan).toBe(FAAN.allPungs + FAAN.mixedTerminals);
  });
  it("All pungs", () => {
    expect(ids(win("222c 333d 444b 66d", [pung("5c")]))).toEqual(named("allPungs"));
  });
  it("Mixed one suit", () => {
    expect(ids(win("123c 456c 789c 55z", [chow("2c")]))).toEqual(named("mixedOneSuit", "allChows"));
    expect(ids(win("123c 456c 789c 33z", [chow("2c")]))).toEqual(named("mixedOneSuit", "allChows"));
  });
  it("Small three dragons (the dragon pungs' faan included)", () => {
    const s = win("123c 456d 77z", [pung("5z"), pung("6z")])!;
    expect(ids(s)).toEqual(named("smallDragons"));
    expect(s.faan).toBe(FAAN.smallDragons);
  });
  it("Small four winds (the wind pungs' and Mixed one suit's faan included, E-167)", () => {
    const s = win("123c 44z", [pung("1z"), pung("2z"), pung("3z")], { seatWind: 0, prevailing: 0 })!;
    expect(ids(s)).toEqual(named("smallWinds"));
    expect(s.faan).toBe(FAAN.smallWinds);
  });
  it("Pure one suit", () => {
    const s = win("123c 456c 789c 55c", [chow("2c")])!;
    expect(ids(s)).toEqual(named("pureOneSuit", "allChows"));
  });
  it("Big three dragons (the dragon pungs' faan included)", () => {
    const s = win("123c 55d", [pung("5z"), pung("6z"), pung("7z")])!;
    expect(ids(s)).toEqual(named("bigDragons"));
    expect(s.faan).toBe(FAAN.bigDragons);
  });
});

describe("limit hands score their own value and the winning condition, at most the limit (E-167)", () => {
  const limit = (s: ReturnType<typeof win>, ...keys: string[]) => {
    expect(s!.limit).toBe(true);
    expect(s!.faan).toBe(10);
    expect(ids(s)).toEqual(expect.arrayContaining(named(...keys)));
  };
  it("their values under a limit of 13: 10 for most, 13 for the rarest; winning conditions add up to the limit", () => {
    expect(win("19c 19d 19b 12345677z", [], { limit: 13, bonus: [] })!.faan).toBe(13);
    expect(win("111z 222z 333z 555z 66z", [], { limit: 13, seatWind: 2 })!.faan).toBe(11); // + concealed
    expect(win("111z 222z 333z 555z 66z", [], { limit: 13, seatWind: 2, selfDrawn: true })!.faan).toBe(12);
    expect(win("55b", [pung("1z"), pung("2z"), pung("3z"), pung("4z")], { limit: 13 })!.faan).toBe(13);
  });
  it("Thirteen orphans", () => limit(win("19c 19d 19b 12345677z", [], { limit: 10, bonus: [] }), "thirteenOrphans"));
  it("Nine gates", () => limit(win("11123455678999c", [], { limit: 10 }), "nineGates"));
  it("All honours", () => limit(win("111z 222z 333z 555z 66z", [], { limit: 10, seatWind: 2 }), "allHonours"));
  it("All terminals", () => limit(win("111c 999c 111d 999d 11b", [], { limit: 10 }), "allTerminals"));
  it("Four concealed pungs (self-drawn, or the pair from a discard), not with a pung from a discard", () => {
    limit(win("222c 333c 444d 555d 66b", [], { limit: 10, selfDrawn: true }), "fourConcealedPungs");
    limit(win("222c 333c 444d 555d 66b", [], { limit: 10, winKind: K("6b") }), "fourConcealedPungs");
    const s = win("222c 333c 444d 555d 66b", [], { limit: 10, winKind: K("5d") })!;
    expect(s.limit).toBe(false);
    expect(ids(s)).toEqual(named("allPungs", "concealed"));
  });
  it("Four kongs", () => limit(win("55b", [kong("2c"), kong("3d"), kong("4b", true), kong("6c")], { limit: 10 }), "fourKongs"));
  it("Big four winds", () => limit(win("55b", [pung("1z"), pung("2z"), pung("3z"), pung("4z")], { limit: 10 }), "bigWinds"));
  it("Heavenly hand", () => limit(win("123c 456c 789d 234b 55b", [], { limit: 10, selfDrawn: true, heavenly: true }), "heavenly"));
  it("Earthly hand", () => limit(win("123c 456c 789d 234b 55b", [], { limit: 10, earthly: true }), "earthly"));
  it("All eight flowers and seasons", () => limit(win("123c 456c 789d 234b 55b", [], { limit: 10, bonus: [34, 35, 36, 37, 38, 39, 40, 41] }), "eightBonus"));
});

describe("splits that score differently: the best counts", () => {
  it("three pungs or three chows", () => {
    // 111222333c as pungs (All pungs with the laid-down pung) beats three chows.
    const s = win("111222333c 55c", [pung("9c")])!;
    expect(ids(s)).toEqual(named("allPungs", "pureOneSuit"));
    expect(s.faan).toBe(10);
    // Without the laid-down pung the chows' All chows wins over the pungs.
    const t = win("111222333c 456d 77b")!;
    expect(ids(t)).toEqual(named("allChows", "concealed"));
  });
  it("is null for a hand that is not complete", () => {
    expect(win("123c 456c 789d 234b 5b 6b")).toBeNull();
  });
  it("caps at the limit and pays 2^faan", () => {
    expect(win("123c 456c 789c 55c", [chow("2c")], { limit: 8, selfDrawn: false, bonus: [] })!.faan).toBe(8);
    expect(points(0)).toBe(1);
    expect(points(3)).toBe(8);
    expect(points(10)).toBe(1024);
  });
});
