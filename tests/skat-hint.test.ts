// Skat's learning aids, the bid hint (E-068): the basic reckoning for fixed hands (the numbers it shows: game, trumps,
// matadors, value, strength and how it adds up, the other games, what to do now), its strength parts adding up exactly
// as the basic player counts, the strong AI's view (deterministic, the strong player's own limit, from the seat's own
// view only), and the phone's bundle (games/skat/assets/hint.js) being the current build of games/skat/ai/.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { basicHint, bidInQuestion, explainStrong, strengthParts, strongHint, strongOptions } from "../games/skat/ai/hint.ts";
import { bidLimit, strengthOf, wantsHand } from "../games/skat/ai/agent.ts";
import { strongLimit } from "../games/skat/ai/pimc.ts";
import { deck, type Card } from "../games/skat/skat.ts";
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import { bundle, HINT_JS } from "../scripts/build-skat-hint.ts";
import { createRng as bundledRng } from "../scripts/skat-hint-sdk.ts";

/** A seat's view while bidding: middlehand (seat 1) to say a value to forehand. Only what a phone has. */
const view = (hand: Card[], extra: Record<string, unknown> = {}): any => ({
  seat: 1, phase: "bidding", active: [0, 1, 2], hand, turn: 1, nextBid: 18, bid: 0, declarer: null, handNo: 1,
  bidding: { stage: 1, speaker: 1, listener: 0, awaiting: "say", bid: 0, calls: [], passed: [] }, ...extra,
});
/** The cards as text, without the [cJ] markers' brackets. */
const plain = (t: string[]) => t.join("\n");

const HEARTS: Card[] = ["cJ", "sJ", "hA", "hK", "h9", "h8", "s9", "s8", "d8", "c8"];
const GRAND: Card[] = ["sJ", "dJ", "cA", "cT", "c9", "c8", "c7", "hA", "s7", "d8"];
const NULL: Card[] = ["c7", "c8", "c9", "s7", "s8", "s9", "h7", "h8", "d7", "d9"];
const WEAK: Card[] = ["dJ", "cT", "cQ", "c9", "sT", "sQ", "s9", "dQ", "d9", "d8"];

describe("the basic hint (E-068)", () => {
  it("explains a Suit game: the game, trumps, matadors with 2, the value 10 × 3 = 30, the strength and its parts", () => {
    const h = basicHint(view(HEARTS));
    expect(h.limit).toBe(bidLimit(HEARTS));
    expect(h).toMatchObject({ limit: 30, plan: { game: "h", hand: false, name: "Hearts" }, headline: "Bid up to 30 with Hearts", now: "Bid 18" });
    const t = plain(h.steps);
    expect(t).toContain("Game: Hearts");
    expect(t).toContain("Trumps: 6, 2 jacks [cJ] [sJ] and 4 hearts [hA] [hK] [h9] [h8].");
    expect(t).toContain("Matadors: with 2 ([cJ] [sJ]; [hJ] missing)");
    expect(t).toContain("Value: Hearts 10 × (1 + 2 matadors) = 10 × 3 = 30.");
    expect(t).toMatch(/Strength [\d.]+ against the 7 a Suit game needs: [\d.]+ to spare/);
    expect(t).toContain("So: you may bid up to 30");
    // why the others are out
    const o = plain(h.others);
    expect(o).toMatch(/Grand: strength [\d.]+, needs 8\.5: too weak\./);
    expect(o).toMatch(/Null: risky, .*\[hA\]/);
  });

  it("explains a Grand without 1 (24 × 2 = 48) and why Hand is out", () => {
    const h = basicHint(view(GRAND));
    expect(h).toMatchObject({ limit: 48, plan: { game: "grand", hand: false } });
    const t = plain(h.steps);
    expect(t).toContain("Trumps: only the jacks in a Grand, 2 jacks: [sJ] [dJ].");
    expect(t).toContain("Matadors: without 1 ([cJ] missing; your highest trump is [sJ])");
    expect(t).toContain("Value: Grand 24 × (1 + 1 matador) = 24 × 2 = 48.");
    expect(t).toContain("Strength 9.9 against the 8.5 a Grand needs: 1.4 to spare, a solid game.");
    expect(t).toContain("How the strength adds up: [sJ] +2.25, [dJ] +1.75, [cA] +1.6, [cT] +1.3, 2 more clubs behind ace and ten +1.4, [hA] +1.6 = 9.9.");
    expect(t).toContain("Hand: it would need 2.2 to spare; take the skat.");
    expect(plain(h.others)).toContain("Clubs: playable (strength 10.2), but worth 24 (12 × 2).");
  });

  it("explains Null Ouvert Hand for low cards, and passing for a weak hand", () => {
    expect(basicHint(view(NULL))).toMatchObject({ limit: 59, plan: { game: "null", hand: true, ouvert: true }, headline: "Bid up to 59 with Null Ouvert Hand" });
    expect(plain(basicHint(view(NULL)).steps)).toContain("Null has fixed values: Null 23, Hand 35, Ouvert 46, Ouvert Hand 59");
    const w = basicHint(view(WEAK));
    expect(w).toMatchObject({ limit: 0, plan: null, now: "Pass", headline: "Pass: no game is strong enough" });
    expect(plain(w.steps)).toContain("No game is strong enough: your best is Diamonds with strength 3.45, and a Suit game needs 7.");
  });

  it("says what to do now as the basic player would: bid, say yes, pass, play at 18, Hand or skat", () => {
    const b = (o: Record<string, unknown>) => ({ stage: 1, speaker: 1, listener: 0, awaiting: "say", bid: 0, calls: [], passed: [], ...o });
    expect(basicHint(view(HEARTS, { nextBid: 33, bidding: b({ bid: 30 }) })).now).toBe("Pass");
    expect(basicHint(view(HEARTS, { nextBid: 30, bidding: b({ bid: 27 }) })).now).toBe("Bid 30");
    expect(basicHint(view(HEARTS, { bidding: b({ speaker: 0, listener: 1, awaiting: "answer", bid: 27 }) })).now).toBe("Say yes to 27");
    expect(basicHint(view(HEARTS, { bidding: b({ speaker: 0, listener: 1, awaiting: "answer", bid: 33 }) })).now).toBe("Pass");
    expect(basicHint(view(HEARTS, { bidding: b({ stage: 3 }) })).now).toBe("Play at 18");
    expect(basicHint(view(HEARTS, { turn: 2 })).now).toBe("When it's your turn: go up to 30");
    expect(basicHint(view(HEARTS, { turn: 2, bidding: b({ passed: [1] }) })).now).toBe("You have passed");
    const skat = view(HEARTS, { phase: "skat", declarer: 1, bid: 20 });
    expect(basicHint(skat).now).toBe(wantsHand(HEARTS, 20) ? "Play Hand" : "Take the skat");
    expect(plain(basicHint(skat).steps)).toContain("Hand or skat:");
  });

  it("adds the strength up exactly as the basic player counts it, for every game, over many hands", () => {
    const random = createRng(68);
    for (let n = 0; n < 400; n++) {
      const cards = deck();
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      const hand = cards.slice(0, 10);
      for (const g of ["c", "s", "h", "d", "grand"] as const) {
        const sum = strengthParts(hand, g).reduce((a, p) => a + p.value, 0);
        expect(sum).toBeCloseTo(strengthOf(hand, g), 9);
      }
      expect(basicHint(view(hand)).limit).toBe(bidLimit(hand));
    }
  });
});

describe("the strong AI's view (E-068)", () => {
  it("is the strong player's own valuation: its limit, deterministic, from the seat's own view", async () => {
    const v = view(HEARTS);
    const a = strongHint(v);
    expect(a.limit).toBe(strongLimit(HEARTS, 1));
    // A fresh module (no cache): the same numbers, from deals seeded by the hand and the position alone.
    vi.resetModules();
    const fresh = await import("../games/skat/ai/hint.ts");
    const b = fresh.strongHint(view(HEARTS, { bidding: { stage: 1, speaker: 1, listener: 0, awaiting: "say", bid: 20, calls: [], passed: [] }, nextBid: 22 }));
    expect(b.games.map((g) => [g.name, g.won, g.unsure, g.value, g.limit])).toEqual(a.games.map((g) => [g.name, g.won, g.unsure, g.value, g.limit]));
    expect(b.limit).toBe(a.limit);
    // Another position is another valuation (forehand leads).
    expect(strongOptions(view(HEARTS, { seat: 0, turn: 0 }))).not.toBe(strongOptions(v));
  });

  it("explains each game in words: wins of 16 deals, the expected score at the bid, how far it would bid", () => {
    const x = strongHint(view(HEARTS, { nextBid: 30, bidding: { stage: 1, speaker: 1, listener: 0, awaiting: "say", bid: 27, calls: [], passed: [] } }));
    expect(x.bid).toBe(30);
    expect(x.games.length).toBeGreaterThanOrEqual(2);
    for (const g of x.games) {
      expect(g.deals).toBe(16);
      expect(g.text).toMatch(new RegExp(`^${g.name}: won on ${g.won} of 16 sample deals \\(${Math.round(g.chance * 100)} %`));
      expect(g.text).toMatch(/expected score at 30: [+−]?\d+|can't be played/);
      expect(g.text).toMatch(/it would bid up to \d+|not worth bidding/);
    }
    expect(x.method).toContain("16 ways");
    expect(x.now).toMatch(/^(Bid 30|Pass)$/);
    // The same options explained at another bid: only the bid-dependent numbers change.
    const options = strongOptions(view(HEARTS));
    const at18 = explainStrong(view(HEARTS), options), at30 = explainStrong(view(HEARTS, { nextBid: 30 }), options);
    expect(at18.games.map((g) => g.limit)).toEqual(at30.games.map((g) => g.limit));
    expect(bidInQuestion(view(HEARTS, { nextBid: 30 }))).toBe(30);
  });

  it("weighs Hand against the skat once the bidding is won", () => {
    const x = strongHint(view(HEARTS, { phase: "skat", declarer: 1, bid: 20 }));
    expect(x.now).toMatch(/^(Play Hand|Take the skat)$/);
    expect(x.skat).toMatch(/^Hand or skat: /);
  });
});

describe("the phone's bundle of the hint (E-068)", () => {
  it("assets/hint.js is the current build of games/skat/ai/ (run node scripts/build-skat-hint.ts and commit it)", async () => {
    const committed = readFileSync(HINT_JS, "utf8");
    expect(committed === (await bundle()), "run node scripts/build-skat-hint.ts and commit games/skat/assets/hint.js").toBe(true);
  });

  it("takes the SDK's own createRng: the same numbers for any seed", () => {
    for (const seed of [0, 1, 68, 2 ** 31 - 1, 4294967295, 123456789]) {
      const a = createRng(seed), b = bundledRng(seed);
      for (let i = 0; i < 200; i++) expect(b()).toBe(a());
    }
  });

  it("is a plain browser module: no imports left, the hint's API exported, no rules", () => {
    const js = readFileSync(HINT_JS, "utf8");
    expect(js).not.toMatch(/^\s*import\s/m);
    expect(js).toMatch(/^export \{[^}]*\bbasicHint\b[^}]*\bexplainStrong\b[^}]*\bstrongOptions\b/m);
    expect(js).not.toMatch(/defineGame|Math\.random|Date\.now/);
    const worker = readFileSync(HINT_JS.replace("hint.js", "hint-worker.js"), "utf8");
    expect(worker).toMatch(/import \{ strongOptions \} from "\.\/hint\.js"/);
  });
});
