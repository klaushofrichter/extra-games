// Skat's double-dummy solver (E-057, games/skat/ai/dds.ts, a port of skatdds): exact against a plain minimax on
// small endgames of every game type (also mid-trick), and the same answers as skatdds itself on its own reference
// positions (tests/data/skat-dds-reference.json, from https://github.com/hsperr/skat-dds, MIT licence).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cardIndex, maskOf, OBJ_TRICKS, Solver, gameIndex, type Position } from "../games/skat/ai/dds.ts";
import { cardPoints, deck, legalCards, trickWinner, type Card, type GameType } from "../games/skat/skat.ts";

/** Plain minimax: the declarer's points from now on (tricks with `tricks`), or for Null 1 when no trick is taken. */
function brute(h: Card[][], trick: Card[], leader: number, decl: number, g: GameType, tricks = false): number {
  const toAct = (leader + trick.length) % 3;
  if (trick.length === 3) {
    const w = (leader + trickWinner(trick, g)) % 3;
    if (g === "null") return w === decl ? 0 : h[0].length ? brute(h, [], w, decl, g) : 1;
    const add = w === decl ? (tricks ? 1 : cardPoints(trick)) : 0;
    return h[0].length ? add + brute(h, [], w, decl, g, tricks) : add;
  }
  let best = toAct === decl ? -1 : Infinity;
  for (const c of legalCards(h[toAct], trick, g)) {
    const v = brute(h.map((x, i) => (i === toAct ? x.filter((y) => y !== c) : x)), [...trick, c], leader, decl, g, tricks);
    best = toAct === decl ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

function lcg(seed: number) {
  let s = seed;
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
}

describe("the double-dummy solver", () => {
  it("agrees with plain minimax on random endgames of every game, from trick starts and mid-trick", () => {
    const random = lcg(7);
    const games: GameType[] = ["c", "s", "h", "d", "grand", "null"];
    const S = new Solver(10);
    for (let t = 0; t < 180; t++) {
      const g = games[t % 6];
      const k = 2 + (t % 3); // 2 to 4 cards per hand
      const cards = deck();
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      const h = [cards.slice(0, k), cards.slice(k, 2 * k), cards.slice(2 * k, 3 * k)];
      const leader = t % 3, decl = Math.floor(t / 4) % 3;
      const trick: Card[] = [];
      for (let i = 0; i < (t >> 1) % 3; i++) {
        const p = (leader + i) % 3;
        const c = legalCards(h[p], trick, g)[0];
        trick.push(c);
        h[p] = h[p].filter((x) => x !== c);
      }
      const base = t % 5;
      const pos: Position = { hands: h.map(maskOf) as [number, number, number], trick: trick.map(cardIndex), leader, declarer: decl, game: gameIndex(g), base: g === "null" ? 0 : base };
      const exact = brute(h, trick, leader, decl, g) + (g === "null" ? 0 : base);
      expect(S.solve(pos), `deal ${t}`).toBe(exact);
      expect(S.reaches(pos, exact)).toBe(true);
      if (g !== "null") expect(S.reaches(pos, exact + 1)).toBe(false);
      const toAct = (leader + trick.length) % 3;
      const values = S.moveValues(pos);
      const thresholds = S.moveThresholds(pos, [exact, exact + 1]);
      for (const c of legalCards(h[toAct], trick, g)) {
        const v = brute(h.map((x, i) => (i === toAct ? x.filter((y) => y !== c) : x)), [...trick, c], leader, decl, g) + (g === "null" ? 0 : base);
        expect(values.get(cardIndex(c)), `deal ${t}, ${c}`).toBe(v);
        expect(thresholds.get(cardIndex(c)), `deal ${t}, ${c}`).toEqual([v >= exact ? 1 : 0, v >= exact + 1 ? 1 : 0]);
      }
      if (g !== "null") {
        const tricks = brute(h, trick, leader, decl, g, true);
        expect(S.solve({ ...pos, base: 0, objective: OBJ_TRICKS })).toBe(tricks);
      }
    }
  });

  it("gives skatdds' own answers on its reference positions", () => {
    const rows = JSON.parse(readFileSync(join(import.meta.dirname, "data", "skat-dds-reference.json"), "utf8"));
    const cards = (s: string) => s.split(" ").filter(Boolean).map((x) => x[0].toLowerCase() + (x.slice(1) === "10" ? "T" : x.slice(1)));
    const G: Record<string, number> = { diamonds: 0, hearts: 1, spades: 2, clubs: 3, grand: 4, null: 5 };
    const S = new Solver();
    let checked = 0;
    for (const r of rows) {
      // full deals take a while in exact mode: the threshold questions for those, everything for the rest
      const full = r.hands.every((h: string) => h.split(" ").length === 10);
      const pos: Position = { hands: r.hands.map((h: string) => maskOf(cards(h))), trick: cards(r.trick).map(cardIndex), leader: r.leader, declarer: r.declarer, game: G[r.game], base: r.base };
      expect(S.reaches(pos, r.game === "null" ? 1 : 61)).toBe(r.thr61);
      if (full) continue;
      expect(S.solve(pos)).toBe(r.exact);
      expect(S.reaches(pos, r.thr_rand)).toBe(r.thr_rand_result);
      if (r.move_values) {
        const mv = S.moveValues(pos);
        for (const [c, v] of Object.entries(r.move_values)) expect(mv.get(cardIndex(cards(c)[0]))).toBe(v);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(200);
  });

  it("knows a hand-checked position: the declarer leads the last trump before cashing the clubs", () => {
    // Hearts. Declarer (0): hA cA cT; 1: h7 s7 s8 (no clubs); 2: c7 c8 c9. Trump first takes all three tricks (32 points);
    // a club first lets player 1 ruff the ten.
    const h = [["hA", "cA", "cT"], ["h7", "s7", "s8"], ["c7", "c8", "c9"]];
    const S = new Solver(10);
    const pos: Position = { hands: h.map(maskOf) as [number, number, number], leader: 0, declarer: 0, game: gameIndex("h"), base: 30 };
    expect(S.solve(pos)).toBe(62);
    const mv = S.moveValues(pos);
    expect(mv.get(cardIndex("hA"))).toBe(62);
    expect(mv.get(cardIndex("cT"))).toBeLessThan(61);
    expect(mv.get(cardIndex("cA"))).toBeLessThan(61);
    // Null: a bare ace of spades against two low spades is caught; two sevens are safe whoever leads.
    const lost: Position = { hands: [maskOf(["sA", "d7"]), maskOf(["s7", "d8"]), maskOf(["s8", "d9"])], leader: 1, declarer: 0, game: gameIndex("null") };
    expect(S.solve(lost)).toBe(0);
    const safe: Position = { hands: [maskOf(["s7", "d7"]), maskOf(["s8", "d8"]), maskOf(["s9", "d9"])], leader: 0, declarer: 0, game: gameIndex("null") };
    for (const leader of [0, 1, 2]) expect(S.solve({ ...safe, leader })).toBe(1);
  });
});
