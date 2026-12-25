// Skat (E-056): the bid values, game values (matadors with and without, Hand, Schneider, Schwarz, Ouvert, Null),
// overbidding, the Seeger-Fabian list at three and four players, who wins a trick in Suit, Grand and Null, following
// suit, a hand passed in, the dealer sitting out at four, refused moves, private views, the AI, and whole games that
// replay exactly. Everything runs on games-service's own runtime (tests/harness.ts).
import { beforeAll, describe, expect, it } from "vitest";
import { agentFor, bidLimit, nullRisk, plans } from "../games/skat/ai/agent.ts";
import { HOLD_MS, RESUME_MIN_MS, dealCards, handsFor, type State } from "../games/skat/rules.ts";
import { BID_VALUES, cardPoints, deck, legalCards, matadors, seegerFabian, settle, trickWinner, type Card, type Contract } from "../games/skat/skat.ts";
// @ts-ignore: a plain browser module of the game, with no types
import { DESIGNS, BID_VALUES as PHONE_BIDS, cardBack, cardFace, faceUrl, finalInfo, isCard, sortHand } from "../games/skat/assets/cards.js";
import { GAMES_DIR, loadGame, playOut as playAll, replaysExactly, start as startGame, type Game } from "./harness.ts";
import { existsSync } from "node:fs";
import { join } from "node:path";

let game: Game;
/** A game whose deals come from the test's seed too (the deals' own seed is a setting, E-056). */
const start = (g: Game, n: number, settings: Record<string, unknown> = {}, seed = 1) => startGame(g, n, { seed, ...settings }, seed);
beforeAll(async () => {
  game = await loadGame("skat");
});

const rng = { random: () => 0.5 };
/** These tests are about the rules: the quick basic AI plays (the strong one is tested in skat-ai.test.ts). */
const BASIC = { style: "basic" } as any;
const contract = (game: Contract["game"], o: Partial<Contract> = {}): Contract => ({ game, hand: false, ouvert: false, schneider: false, schwarz: false, ...o });

/** Plays the basic AI's moves until the game ends, firing timers whenever nobody is to move (after a hand). */
const playOut = (rt: any, clock: any) => playAll(rt, clock, (v, seat) => game.def.ai!(v, seat, rng as any, BASIC), 20000, (s: State) => s.turn === null);

/** Submits a move for whoever's turn it is and checks it was taken. */
function act(rt: any, state: () => State, name: string, payload?: unknown) {
  const seat = state().turn!;
  const r = rt.submit(seat, { name, payload }, "human");
  expect(r, `${name} ${JSON.stringify(payload)}`).not.toMatchObject({ ok: false });
  return seat;
}

/** Deals chosen cards: hands for forehand, middlehand and rearhand, and the skat (the log no longer replays after this). */
function dealt(st: State, hands: Card[][], skat: Card[]): State {
  const [fh, mh, rh] = st.deal.active;
  const h = { [fh]: hands[0], [mh]: hands[1], [rh]: hands[2] };
  return { ...st, deal: { ...st.deal, hands: h, dealt: { ...h }, skat } };
}

describe("the cards and the bid values", () => {
  it("has 32 cards worth 120 points", () => {
    expect(deck()).toHaveLength(32);
    expect(new Set(deck()).size).toBe(32);
    expect(cardPoints(deck())).toBe(120);
  });

  it("makes the bid values from the game values: 18 up to 264, Null's among them", () => {
    const list = [18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55, 59, 60, 63, 66, 70, 72, 77, 80, 81, 84, 88, 90, 96, 99, 100, 108, 110, 117, 120, 121, 126, 130, 132, 135, 140, 143, 144, 150, 153, 154, 156, 160, 162, 165, 168, 170, 176, 180, 187, 192, 198, 204, 216, 240, 264];
    expect(BID_VALUES).toEqual(list);
    expect(PHONE_BIDS).toEqual(list);
  });

  it("draws every face from its file: Berlin courts by default, English number cards and aces; colours and backs", () => {
    for (const c of deck()) {
      expect(cardFace(c, 64, 96)).toMatch(/src="\/games\/skat\/assets\/cards\/(berlin|english)\//);
      expect(isCard(c)).toBe(true);
    }
    expect(faceUrl("cJ", {})).toBe("/games/skat/assets/cards/berlin/club-jack.webp");
    expect(faceUrl("c7", {})).toBe("/games/skat/assets/cards/english/club-7.svg");
    expect(faceUrl("sQ", { colours: "tournament" })).toBe("/games/skat/assets/cards/berlin-tournament/spade-queen.webp");
    expect(faceUrl("sQ", { design: "english", colours: "tournament" })).toBe("/games/skat/assets/cards/english-tournament/spade-queen.svg");
    expect(faceUrl("hT", { colours: "tournament" })).toBe("/games/skat/assets/cards/english/heart-10.svg");
    expect(faceUrl("cA", { design: "nonsense" })).toBe("/games/skat/assets/cards/english/club-ace.svg");
    expect(faceUrl("cJ", { design: "classic", colours: "tournament" })).toBe("/games/skat/assets/cards/classic/club-jack.webp");
    expect(faceUrl("s7", { design: "classic", colours: "tournament" })).toBe("/games/skat/assets/cards/classic-tournament/spade-7.webp");
    expect(cardBack(64, 96, {})).toContain("/backs/classic.webp");
    expect(cardBack(64, 96, { back: "skylar" })).toContain("/backs/skylar.webp");
    expect(cardBack(64, 96, { back: '"><x' })).toContain("/backs/classic.webp");
    // Every file a look can name exists.
    for (const design of Object.keys(DESIGNS)) for (const colours of ["classic", "tournament"]) for (const c of deck()) expect(existsSync(join(GAMES_DIR, "skat", faceUrl(c, { design, colours }).replace("/games/skat/", "")))).toBe(true);
    // Anything but a real card (a gesture's item, games-service D-202) is drawn as the back.
    for (const bad of ['"><img src=x onerror=alert(1)>', "zz", null, "cJx"]) expect(cardFace(bad, 64, 96)).toBe(cardBack(64, 96));
  });

  it("sorts a hand: jacks first while bidding, trumps first in a game, Null by suit", () => {
    const hand = ["h7", "cA", "dJ", "hA", "sJ", "cT", "s9", "hK", "d8", "cJ"];
    expect(sortHand(hand, null)).toEqual(["cJ", "sJ", "dJ", "cA", "cT", "hA", "hK", "h7", "s9", "d8"]);
    expect(sortHand(hand, "h")).toEqual(["cJ", "sJ", "dJ", "hA", "hK", "h7", "cA", "cT", "s9", "d8"]);
    expect(sortHand(hand, "null")).toEqual(["cA", "cJ", "cT", "hA", "hK", "h7", "sJ", "s9", "dJ", "d8"]);
  });
});

describe("tricks", () => {
  it("in a Suit game: jacks then the trump suit win; otherwise the highest card of the suit led", () => {
    expect(trickWinner(["hA", "dJ", "hT"], "h")).toBe(1);
    expect(trickWinner(["sA", "sT", "h7"], "h")).toBe(2);
    expect(trickWinner(["sK", "sA", "cA"], "h")).toBe(1);
    expect(trickWinner(["dJ", "cJ", "sJ"], "d")).toBe(1);
    expect(trickWinner(["hJ", "hA", "hT"], "h")).toBe(0);
    expect(trickWinner(["sT", "sK", "sQ"], "c")).toBe(0);
  });

  it("in a Grand only the jacks are trumps", () => {
    expect(trickWinner(["cA", "cT", "cK"], "grand")).toBe(0);
    expect(trickWinner(["hA", "h7", "dJ"], "grand")).toBe(2);
    expect(trickWinner(["sJ", "hJ", "cJ"], "grand")).toBe(2);
  });

  it("in Null there are no trumps and the ten sits between nine and jack", () => {
    expect(trickWinner(["hT", "hJ", "h9"], "null")).toBe(1);
    expect(trickWinner(["s7", "hA", "s8"], "null")).toBe(2);
    expect(trickWinner(["dJ", "cJ", "dQ"], "null")).toBe(2);
  });

  it("must follow what was led: the jacks belong to the trumps, not to their suit", () => {
    expect(legalCards(["hJ", "h7", "s8"], ["hA"], "c")).toEqual(["h7"]);
    expect(legalCards(["hJ", "h7", "s8"], ["cJ"], "h")).toEqual(["hJ", "h7"]);
    expect(legalCards(["hJ", "s8"], ["cJ"], "grand")).toEqual(["hJ"]);
    expect(legalCards(["hJ", "s8"], ["c7"], "grand")).toEqual(["hJ", "s8"]);
    expect(legalCards(["hJ", "h7", "s8"], ["hA"], "null")).toEqual(["hJ", "h7"]);
  });
});

describe("game values", () => {
  it("counts matadors with and without, the skat included", () => {
    expect(matadors(["cJ", "sJ", "dJ", "hA"], "h")).toEqual({ with: true, n: 2 });
    expect(matadors(["dJ", "hA"], "h")).toEqual({ with: false, n: 3 });
    expect(matadors(["cJ", "sJ", "hJ", "dJ", "cA", "cT", "cK"], "c")).toEqual({ with: true, n: 7 });
    expect(matadors(["cJ", "sJ", "hJ", "dJ"], "grand")).toEqual({ with: true, n: 4 });
    expect(matadors(["h7"], "grand")).toEqual({ with: false, n: 4 });
  });

  it("values Suit and Grand games by level", () => {
    // Clubs with 2: game 3 → 36.
    expect(settle(contract("c"), ["cJ", "sJ", "dJ"], 18, 70, 6)).toMatchObject({ won: true, value: 36, level: 3 });
    // Spades without 3: game 4 → 44.
    expect(settle(contract("s"), ["dJ", "sA"], 18, 61, 5)).toMatchObject({ won: true, value: 44, level: 4 });
    // Exactly 60 is lost.
    expect(settle(contract("s"), ["dJ", "sA"], 18, 60, 5)).toMatchObject({ won: false, value: 44 });
    // Grand Hand with 4: 1 + 4 + Hand → 144.
    expect(settle(contract("grand", { hand: true }), ["cJ", "sJ", "hJ", "dJ"], 18, 80, 7)).toMatchObject({ won: true, value: 144, level: 6 });
    // Hearts Hand with 1, Schneider made: 1 + 1 + Hand + Schneider → 40.
    expect(settle(contract("h", { hand: true }), ["cJ", "hA"], 18, 95, 8)).toMatchObject({ won: true, value: 40, schneider: true });
    // Diamonds Hand with 1, Schneider announced and made: 5 → 45.
    expect(settle(contract("d", { hand: true, schneider: true }), ["cJ"], 18, 92, 8)).toMatchObject({ won: true, value: 45 });
    // … and not made: lost, still at 45.
    expect(settle(contract("d", { hand: true, schneider: true }), ["cJ"], 18, 88, 8)).toMatchObject({ won: false, value: 45 });
    // Schwarz: every trick, without an announcement: 1 + 1 + Schneider + Schwarz → game 4.
    expect(settle(contract("h"), ["cJ"], 18, 120, 10)).toMatchObject({ won: true, value: 40, schwarz: true });
    // Schwarz announced (Hand), all levels: 1 + 1 + Hand + S + S ann. + Schwarz + Schwarz ann. → 7.
    expect(settle(contract("h", { hand: true, schneider: true, schwarz: true }), ["cJ"], 18, 120, 10)).toMatchObject({ won: true, value: 70 });
    // Schwarz announced, one trick given away: lost.
    expect(settle(contract("h", { hand: true, schneider: true, schwarz: true }), ["cJ"], 18, 110, 9)).toMatchObject({ won: false, value: 70 });
    // Grand Ouvert with 1: 1 + 1 + Hand + Schneider, announced + Schwarz, announced + Ouvert → 8 × 24.
    expect(settle(contract("grand", { hand: true, ouvert: true, schneider: true, schwarz: true }), ["cJ"], 18, 120, 10)).toMatchObject({ won: true, value: 192 });
    // The declarer Schneider (30 points or fewer) loses with the Schneider level: hearts with 1, game 3.
    expect(settle(contract("h"), ["cJ"], 18, 25, 2)).toMatchObject({ won: false, value: 30 });
    // … and Schwarz (no trick at all): game 4.
    expect(settle(contract("h"), ["cJ"], 18, 4, 0)).toMatchObject({ won: false, value: 40 });
  });

  it("values Null at 23, Hand 35, Ouvert 46, Ouvert Hand 59; won without a trick", () => {
    expect(settle(contract("null"), [], 18, 0, 0)).toMatchObject({ won: true, value: 23 });
    expect(settle(contract("null", { hand: true }), [], 18, 0, 0)).toMatchObject({ won: true, value: 35 });
    expect(settle(contract("null", { ouvert: true }), [], 18, 0, 0)).toMatchObject({ won: true, value: 46 });
    expect(settle(contract("null", { hand: true, ouvert: true }), [], 18, 0, 0)).toMatchObject({ won: true, value: 59 });
    expect(settle(contract("null"), [], 18, 0, 1)).toMatchObject({ won: false, value: 23 });
  });

  it("an overbid game is lost at the smallest multiple of its base value that reaches the bid", () => {
    // Bid 24, diamonds with 1 is only 18: lost at 27, even with 80 points.
    expect(settle(contract("d"), ["cJ"], 24, 80, 7)).toMatchObject({ won: false, overbid: true, value: 27 });
    // With Schneider made it is game 3 = 27, which reaches 24: won.
    expect(settle(contract("d"), ["cJ"], 24, 90, 8)).toMatchObject({ won: true, overbid: false, value: 27 });
    // Bid 30, hearts with 1, Schneider made: game 3 = 30 reaches it.
    expect(settle(contract("h"), ["cJ"], 30, 95, 8)).toMatchObject({ won: true, overbid: false, value: 30 });
    // Bid 46, clubs without 2: 36 < 46 → lost at 48.
    expect(settle(contract("c"), ["hJ"], 46, 70, 6)).toMatchObject({ won: false, overbid: true, value: 48 });
  });

  it("scores Seeger-Fabian: won +value+50; lost −2·value−50 and 40 to each other player (30 at four)", () => {
    expect(seegerFabian(true, 36, 1, [0, 1, 2])).toEqual({ 0: 0, 1: 86, 2: 0 });
    expect(seegerFabian(false, 36, 1, [0, 1, 2])).toEqual({ 0: 40, 1: -122, 2: 40 });
    expect(seegerFabian(false, 23, 0, [0, 1, 2, 3])).toEqual({ 0: -96, 1: 30, 2: 30, 3: 30 });
    expect(seegerFabian(true, 23, 0, [0, 1, 2, 3])).toEqual({ 0: 73, 1: 0, 2: 0, 3: 0 });
  });
});

describe("a hand at the table", () => {
  it("bids middlehand to forehand, then rearhand to the winner; the declarer takes the skat, puts two away and plays", () => {
    const { rt, state }: any = start(game, 3, {}, 3);
    rt.state = dealt(state(), [
      ["cJ", "sJ", "hA", "hT", "hK", "h9", "cA", "sA", "d7", "s8"],
      ["hJ", "dA", "dT", "dK", "c7", "c8", "s7", "sK", "h7", "cK"],
      ["dJ", "cT", "cQ", "c9", "sT", "sQ", "s9", "dQ", "d9", "d8"],
    ], ["h8", "hQ"]);
    const [fh, mh, rh] = state().deal.active;
    expect(state().turn).toBe(mh);
    expect(rt.submit(fh, { name: "bid", payload: { value: 18 } }, "human")).toMatchObject({ ok: false, reason: "Wait for your turn" });
    expect(rt.submit(mh, { name: "bid", payload: { value: 19 } }, "human")).toMatchObject({ ok: false, reason: "That is not a bid value" });
    act(rt, state, "bid", { value: 18 });
    expect(state().turn).toBe(fh);
    expect(rt.submit(fh, { name: "bid", payload: { value: 20 } }, "human")).toMatchObject({ ok: false, reason: "Answer the bid: hold it or pass" });
    act(rt, state, "hold");
    act(rt, state, "bid", { value: 20 });
    act(rt, state, "hold");
    act(rt, state, "pass"); // middlehand is out at 20
    expect(state().turn).toBe(rh);
    act(rt, state, "pass"); // rearhand passes: forehand plays at 20
    expect(state().phase).toBe("skat");
    expect(state().deal).toMatchObject({ declarer: fh, bidding: { bid: 20 } });
    expect(rt.boardView()).toMatchObject({ declarer: fh, bid: 20 });
    // Nobody sees the skat yet.
    for (const s of [fh, mh, rh]) for (const c of ["h8", "hQ"]) expect(JSON.stringify(rt.view(s))).not.toContain(`"${c}"`);
    act(rt, state, "pickup");
    expect(rt.view(fh).hand).toHaveLength(12);
    expect(rt.view(fh).hand).toContain("hQ");
    expect(JSON.stringify(rt.view(mh))).not.toContain('"hQ"');
    // The declarer's view says which two cards the skat brought (a reloaded phone can't tell); nobody else's does.
    expect(rt.view(fh).skat).toEqual(["h8", "hQ"]);
    for (const s of [mh, rh]) expect(rt.view(s).skat).toBeNull();
    expect(rt.boardView().skat).toBeNull();
    // Put away two of your own cards, no Schneider without Hand, no Null below the bid … all refused, nothing changes.
    for (const p of [{ game: "h", discard: ["h8"] }, { game: "h", discard: ["h8", "dA"] }, { game: "h", discard: ["s8", "s8"] }, { game: "h", discard: ["s8", "d7"], schneider: true }, { game: "x", discard: ["s8", "d7"] }]) {
      const before = JSON.stringify(rt.state);
      expect(rt.submit(fh, { name: "declare", payload: p }, "human")).toMatchObject({ ok: false });
      expect(JSON.stringify(rt.state)).toBe(before);
    }
    act(rt, state, "declare", { game: "h", discard: ["s8", "d7"] });
    expect(state().phase).toBe("playing");
    expect(state().turn).toBe(fh);
    expect(rt.view(fh).skat).toEqual(["s8", "d7"]);
    expect(rt.view(mh).skat).toBeNull();
    // Follow suit: forehand leads a trump; middlehand must answer with a trump (its jack of hearts).
    act(rt, state, "play", { card: "cJ" });
    expect(rt.view(mh).legal).toEqual(["hJ", "h7"]);
    expect(rt.submit(mh, { name: "play", payload: { card: "dA" } }, "human")).toMatchObject({ ok: false, reason: "Follow suit: play a trump" });
    // Played to the end by the AI players, the list has the game: hearts with 2, game 3 = 30, at least the bid.
    for (let guard = 0; state().phase === "playing" && guard < 40; guard++) {
      const s = state().turn!;
      rt.submit(s, agentFor().choose(rt.view(s), rng) as any, "ai");
    }
    const e = state().list[0];
    expect(e).toMatchObject({ declarer: fh, game: "Hearts", bid: 20, matadors: { with: true, n: 2 }, skat: ["s8", "d7"] });
    expect(e.level).toBe(3 + (e.schneider ? 1 : 0) + (e.schwarz ? 1 : 0));
    expect(e.value).toBe(10 * e.level);
    const points = cardPoints(state().deal.won[fh]) + cardPoints(["s8", "d7"]);
    expect(e.points).toBe(points);
    expect(e.scores[fh]).toBe(e.won ? e.value + 50 : -(2 * e.value + 50));
    // After the game, everyone sees the skat that was put away.
    expect(rt.view(mh).skat).toEqual(["s8", "d7"]);
  });

  it("passes the hand in when nobody bids, and deals the next with the next dealer", () => {
    const { rt, state, clock }: any = start(game, 3, {}, 5);
    const dealer = state().deal.dealer;
    act(rt, state, "pass");
    act(rt, state, "pass");
    expect(state().deal.bidding.stage).toBe(3);
    expect(rt.submit(state().turn, { name: "hold" }, "human")).toMatchObject({ ok: false });
    act(rt, state, "pass");
    expect(state().phase).toBe("result");
    expect(state().list[0]).toMatchObject({ passedIn: true, declarer: null, scores: { 0: 0, 1: 0, 2: 0 } });
    expect(rt.submit(0, { name: "pass" }, "human")).toMatchObject({ ok: false, reason: "The next hand is coming" });
    clock.advance();
    expect(state().phase).toBe("bidding");
    expect(state().deal.no).toBe(2);
    expect(state().deal.dealer).not.toBe(dealer);
  });

  it("lets forehand play at 18 when the others passed", () => {
    const { rt, state }: any = start(game, 3, {}, 6);
    const fh = state().deal.active[0];
    act(rt, state, "pass");
    act(rt, state, "pass");
    act(rt, state, "bid", { value: 18 });
    expect(state().deal).toMatchObject({ declarer: fh, bidding: { bid: 18 } });
    expect(rt.boardView()).toMatchObject({ declarer: fh, bid: 18 });
    expect(state().phase).toBe("skat");
  });

  it("refuses a Null worth less than the bid; Null Ouvert Hand reaches it", () => {
    const { rt, state }: any = start(game, 3, {}, 8);
    const fh = state().deal.active[0];
    act(rt, state, "bid", { value: 36 });
    act(rt, state, "hold");
    act(rt, state, "pass");
    act(rt, state, "pass");
    expect(state().deal).toMatchObject({ declarer: fh, bidding: { bid: 36 } });
    expect(rt.boardView()).toMatchObject({ declarer: fh, bid: 36 });
    act(rt, state, "hand");
    expect(rt.submit(fh, { name: "declare", payload: { game: "null" } }, "human")).toMatchObject({ ok: false, reason: "Null Hand is worth 35, less than the bid of 36" });
    act(rt, state, "declare", { game: "null", ouvert: true });
    expect(state().deal.contract).toMatchObject({ game: "null", hand: true, ouvert: true });
  });
});

describe("Null and Ouvert", () => {
  it("shows an Ouvert declarer's cards to all, and ends a Null as soon as the declarer takes a trick", () => {
    const { rt, state }: any = start(game, 3, {}, 9);
    rt.state = dealt(state(), [
      ["cA", "cK", "cQ", "sA", "sK", "sQ", "hA", "hK", "hQ", "d8"],
      ["c7", "c8", "c9", "s7", "s8", "s9", "h7", "h8", "d7", "dA"],
      ["cJ", "cT", "sJ", "sT", "hJ", "hT", "h9", "dJ", "dT", "d9"],
    ], ["dK", "dQ"]);
    const [fh, mh, rh] = state().deal.active;
    act(rt, state, "bid", { value: 18 });
    act(rt, state, "pass"); // forehand is out; middlehand meets rearhand
    act(rt, state, "pass"); // rearhand passes: middlehand plays at 18
    expect(state().deal.declarer).toBe(mh);
    act(rt, state, "hand");
    expect(rt.submit(mh, { name: "declare", payload: { game: "null", schneider: true } }, "human")).toMatchObject({ ok: false, reason: "Null has no Schneider or Schwarz" });
    act(rt, state, "declare", { game: "null", ouvert: true });
    for (const s of [fh, rh]) expect([...rt.view(s).open].sort()).toEqual([...state().deal.hands[mh]].sort());
    expect(rt.boardView().open).toHaveLength(10);
    // Forehand leads its only diamond; the declarer plays under; rearhand's nine takes it.
    act(rt, state, "play", { card: "d8" });
    expect(rt.view(mh).legal.sort()).toEqual(["d7", "dA"].sort());
    act(rt, state, "play", { card: "d7" });
    act(rt, state, "play", { card: "d9" });
    expect(state().turn).toBe(rh);
    // Rearhand leads the ten: the declarer must follow with the ace and takes the trick. The Null is lost at once.
    act(rt, state, "play", { card: "dT" });
    act(rt, state, "play", { card: "cQ" });
    expect(state().phase).toBe("playing");
    act(rt, state, "play", { card: "dA" });
    expect(state().phase).toBe("result");
    expect(state().list[0]).toMatchObject({ declarer: mh, won: false, value: 59, game: "Null Ouvert Hand" });
    expect(state().list[0].scores).toEqual({ [fh]: 40, [mh]: -(2 * 59 + 50), [rh]: 40 });
    expect(rt.view(fh).open).toBeNull();
  });
});

describe("four players", () => {
  it("the dealer sits each hand out, may not move, and gets 30 when the declarer loses", () => {
    const { rt, state, clock }: any = start(game, 4, { hands: "12" }, 11);
    const seen = new Set<number>();
    for (let h = 0; h < 4; h++) {
      const d = state().deal;
      seen.add(d.dealer);
      expect(d.out).toBe(d.dealer);
      expect(d.active).not.toContain(d.dealer);
      expect(d.hands[d.dealer]).toBeUndefined();
      expect(rt.view(d.dealer)).toMatchObject({ hand: [], role: "out" });
      expect(rt.submit(d.dealer, { name: "pass" }, "human")).toMatchObject({ ok: false, reason: "You deal this hand and sit it out" });
      // Everybody passes: the next hand.
      act(rt, state, "pass");
      act(rt, state, "pass");
      act(rt, state, "pass");
      clock.advance();
    }
    expect(seen.size).toBe(4);
  });

  it("plays a short game of 3 hands to the end, 4 with four players (E-060, E-066)", () => {
    for (const players of [3, 4]) {
      const { rt, clock, state }: any = start(game, players, { hands: "3" }, 5);
      expect(state().handsToPlay).toBe(players === 4 ? 4 : 3);
      playOut(rt, clock);
      expect(rt.over).toBeTruthy();
      expect((state().list as State["list"]).length).toBe(players === 4 ? 4 : 3);
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });

  it("rounds the hands up to a multiple of 4 with four players; one hand stays one (E-066)", () => {
    const four = ["1", "3", "6", "12", "18", "24", "36"].map((h) => handsFor(Number(h), 4));
    expect(four).toEqual([1, 4, 8, 12, 20, 24, 36]);
    expect(["1", "3", "6", "12", "18", "24", "36"].map((h) => handsFor(Number(h), 3))).toEqual([1, 3, 6, 12, 18, 24, 36]);
    expect(start(game, 4, { hands: "6" }, 3).state().handsToPlay).toBe(8);
  });

  it("plays whole games to the end, with 30 for each other player on a lost game", () => {
    for (const seed of [1, 2, 3]) {
      const { rt, clock, state }: any = start(game, 4, { hands: "12" }, seed);
      playOut(rt, clock);
      expect(rt.over).toBeTruthy();
      expect(replaysExactly(game, rt)).toBe(true);
      for (const e of state().list as State["list"]) {
        if (e.passedIn || e.won) continue;
        const others = Object.entries(e.scores).filter(([s]) => Number(s) !== e.declarer);
        expect(others).toHaveLength(3);
        for (const [, v] of others) expect(v).toBe(30);
      }
    }
  });
});

describe("privacy", () => {
  it("a phone sees only its own cards; nobody sees the skat or another hand; the board sees no hand", () => {
    for (const n of [3, 4]) {
      const { rt, state }: any = start(game, n, {}, 21);
      const s: State = state();
      for (const seat of s.order) {
        const json = JSON.stringify(rt.view(seat));
        for (const other of s.deal.active.filter((x) => x !== seat)) for (const c of s.deal.hands[other]) expect(json).not.toContain(`"${c}"`);
        for (const c of s.deal.skat) expect(json).not.toContain(`"${c}"`);
      }
      const board = JSON.stringify(rt.boardView());
      for (const c of deck()) expect(board).not.toContain(`"${c}"`);
    }
  });
});

describe("refused moves", () => {
  it("leave the state exactly as it was", () => {
    const { rt, state }: any = start(game, 3, { turnSeconds: 0 }, 13);
    const [fh, mh] = state().deal.active;
    const bad: [number, string, unknown][] = [
      [fh, "bid", { value: 18 }],
      [mh, "bid", { value: 17 }],
      [mh, "bid", { value: "lots" }],
      [mh, "hold", null],
      [mh, "play", { card: state().deal.hands[mh][0] }],
      [mh, "pickup", null],
      [mh, "declare", { game: "grand" }],
      [mh, "dance", null],
      [fh, "pause", null],
      [mh, "resume", null],
    ];
    for (const [seat, name, payload] of bad) {
      const before = JSON.stringify(rt.state);
      const r = rt.submit(seat, { name, payload }, "human");
      expect(r, name).toMatchObject({ ok: false });
      expect(typeof r.reason).toBe("string");
      expect(JSON.stringify(rt.state), name).toBe(before);
    }
  });
});

describe("timers and seats", () => {
  it("moves for a slow player as the AI would", () => {
    const { rt, state, clock }: any = start(game, 3, { turnSeconds: 10 }, 15);
    const mh = state().turn;
    clock.advance();
    expect(state().deal.bidding.calls[0].seat).toBe(mh);
    expect(rt).toBeTruthy();
  });

  it("keeps the cards and the list when another player takes a seat", () => {
    const { state }: any = start(game, 3, {}, 3);
    const hand = state().deal.hands[1];
    const r = game.def.onSeatChanged!(state(), { seat: 1, playerId: "x", name: "Zoe", kind: "human" } as any, {} as any) as any;
    expect(r.state.players[1].name).toBe("Zoe");
    expect(r.state.deal.hands[1]).toEqual(hand);
  });
});

describe("the settings and the countdown to the next hand (E-063)", () => {
  /** Everybody passes: the hand is passed in and the result shows (seed 5 deals such hands). */
  const passIn = (rt: any, state: () => State) => {
    for (let i = 0; i < 3; i++) act(rt, state, "pass");
    expect(state().phase).toBe("result");
  };
  const setting = (key: string) => (game.manifest.settings as any[]).find((x) => x.key === key);

  it("offers 1, 3, 6, 12, 18, 24 or 36 hands, 3 by default, and 0 to 120 s before the next hand, 30 by default", () => {
    expect(setting("hands")).toMatchObject({ values: ["1", "3", "6", "12", "18", "24", "36"], default: "3" });
    expect(setting("nextSeconds")).toMatchObject({ type: "int", min: 0, max: 120, default: 30 });
    expect(game.manifest).toMatchObject({ facing: "any", boardIntents: ["pause", "resume"], skipTimers: ["next"] });
    const { state }: any = start(game, 3);
    expect(state()).toMatchObject({ handsToPlay: 3, resultMs: 30000, paused: null });
    expect(start(game, 3, { nextSeconds: 0 }).state()).toMatchObject({ resultMs: 0 });
  });

  it("plays a game of one hand to the end", () => {
    for (const players of [3, 4]) {
      const { rt, clock, state }: any = start(game, players, { hands: "1" }, 7);
      playOut(rt, clock);
      expect(rt.over).toBeTruthy();
      expect(state().list).toHaveLength(1);
      expect(replaysExactly(game, rt)).toBe(true);
    }
  });

  it("pauses the countdown, resumes it from the time left, and Next hand still deals at once; the game replays", () => {
    const { rt, clock, state }: any = start(game, 3, { hands: "3", nextSeconds: 20 }, 5);
    passIn(rt, state);
    expect(state().nextAt).toBe(clock.now() + 20000);
    expect(rt.timerDeadlines().next).toBe(clock.now() + 20000);
    clock.t += 8000; // eight seconds pass on the result
    expect(rt.submit(1, { name: "pause" }, "board")).toEqual({ ok: true });
    expect(state()).toMatchObject({ phase: "result", paused: 12000, nextAt: null });
    expect(rt.timerDeadlines().next).toBe(clock.now() + HOLD_MS);
    expect(rt.view(0).paused).toBe(12000);
    // Refused: pausing twice, and moves while the result shows; the state stays as it was.
    for (const name of ["pause", "bid"]) {
      const before = JSON.stringify(rt.state);
      expect(rt.submit(0, { name, payload: { value: 18 } }, "board")).toMatchObject({ ok: false });
      expect(JSON.stringify(rt.state)).toBe(before);
    }
    clock.t += 60000; // a long pause: nothing happens
    expect(state().phase).toBe("result");
    expect(rt.submit(2, { name: "resume" }, "board")).toEqual({ ok: true });
    expect(state()).toMatchObject({ paused: null, nextAt: clock.now() + 12000 });
    expect(rt.timerDeadlines().next).toBe(clock.now() + 12000);
    const before = JSON.stringify(rt.state);
    expect(rt.submit(2, { name: "resume" }, "board")).toMatchObject({ ok: false, reason: "The countdown is running" });
    expect(JSON.stringify(rt.state)).toBe(before);
    clock.advance();
    expect(state()).toMatchObject({ phase: "bidding", paused: null, nextAt: null });
    expect(state().deal.no).toBe(2);
    // Hand 2: paused, then Next hand on the board deals at once; the time left is never under RESUME_MIN_MS on resume.
    passIn(rt, state);
    clock.t += 19500;
    rt.submit(0, { name: "pause" }, "board");
    expect(state().paused).toBe(500);
    rt.submit(0, { name: "resume" }, "board");
    expect(rt.timerDeadlines().next).toBe(clock.now() + RESUME_MIN_MS);
    rt.submit(0, { name: "pause" }, "board");
    expect(rt.skipTimer("next")).toBe(true);
    expect(state()).toMatchObject({ phase: "bidding", paused: null });
    expect(state().deal.no).toBe(3);
    playOut(rt, clock);
    expect(rt.over).toBeTruthy();
    expect(replaysExactly(game, rt)).toBe(true);
  });

  it("with 0 the next hand waits for Next hand, and there is no countdown to pause", () => {
    const { rt, state }: any = start(game, 3, { nextSeconds: 0 }, 5);
    passIn(rt, state);
    expect(state().nextAt).toBeNull();
    expect(rt.timerDeadlines().next - rt.clock.now()).toBe(HOLD_MS);
    expect(rt.submit(0, { name: "pause" }, "board")).toMatchObject({ ok: false, reason: "No countdown to pause: tap Next hand to go on" });
    expect(rt.skipTimer("next")).toBe(true);
    expect(state().deal.no).toBe(2);
  });

  it("shows the last hand's result like every other before the final list (E-070)", () => {
    // Waiting for the board (0 s): the last result stays until its button, which leads to the list.
    const { rt, state }: any = start(game, 3, { hands: "3", nextSeconds: 0 }, 5);
    for (let hand = 1; hand <= 3; hand++) {
      passIn(rt, state);
      expect(state()).toMatchObject({ phase: "result", list: { length: hand } });
      expect(rt.over).toBeFalsy();
      if (hand < 3) expect(rt.skipTimer("next")).toBe(true);
    }
    const before = JSON.stringify(rt.state);
    expect(rt.submit(0, { name: "bid", payload: { value: 18 } })).toMatchObject({ ok: false, reason: "The final result is coming" });
    expect(rt.submit(0, { name: "pause" }, "board")).toMatchObject({ ok: false, reason: "No countdown to pause: tap the button for the final result" });
    expect(JSON.stringify(rt.state)).toBe(before);
    expect(rt.skipTimer("next")).toBe(true);
    expect(state().phase).toBe("over");
    expect(rt.over).toBeTruthy();
    expect(replaysExactly(game, rt)).toBe(true);
    // With a countdown: the last result shows for its seconds (Pause and Resume work as after any hand), then the list.
    const t: any = start(game, 3, { hands: "1", nextSeconds: 20 }, 7);
    passIn(t.rt, t.state);
    expect(t.state()).toMatchObject({ phase: "result", list: { length: 1 } });
    expect(t.rt.timerDeadlines().next - t.clock.now()).toBe(20000);
    expect(t.rt.submit(0, { name: "pause" }, "board")).toEqual({ ok: true });
    expect(t.rt.submit(0, { name: "resume" }, "board")).toEqual({ ok: true });
    expect(t.state().phase).toBe("result");
    t.clock.advance();
    expect(t.state().phase).toBe("over");
    expect(t.rt.over).toBeTruthy();
  });

  it("the board's corner panel shows who won the whole game at the end, not the last hand (E-083)", () => {
    // The lines' text without their markup: every character outside a tag, read one by one.
    const text = (lines: string[]) => {
      let out = "";
      let inTag = false;
      for (const ch of lines.join(" ")) {
        if (ch === "<") inTag = true;
        else if (ch === ">") inTag = false;
        else if (!inTag) out += ch;
      }
      return out;
    };
    const names = (v: any) => (s: number) => v.names[s];
    // A whole game: the panel names the view's winners (the plates' Winner badge) with their total, the highest on the list.
    const { rt, clock }: any = start(game, 3, { hands: "3" }, 21);
    playOut(rt, clock);
    const v: any = rt.boardView();
    expect(v.phase).toBe("over");
    const best = Math.max(...v.order.map((s: number) => v.totals[s]));
    expect(v.winners).toEqual(v.order.filter((s: number) => v.totals[s] === best));
    const shown = text(finalInfo(v, names(v)));
    expect(shown).toContain("Final result after 3 hands");
    for (const s of v.winners) expect(shown).toContain(v.names[s]);
    expect(shown).toContain(`Total ${best}`);
    expect(shown).not.toMatch(/Hand \d+ of|Bid \d+|Trick/);
    // A tie names every winner: three hands passed in leave everyone at 0.
    const t: any = start(game, 3, { hands: "1", nextSeconds: 0 }, 5);
    passIn(t.rt, t.state);
    t.rt.skipTimer("next");
    const tie: any = t.rt.boardView();
    expect(tie.winners).toHaveLength(3);
    const [a, b, c] = tie.order.map((s: number) => tie.names[s]);
    expect(text(finalInfo(tie, names(tie)))).toBe(`Final result after 1 hand ${a}, ${b} and ${c} win Total 0 each`);
    expect(text(finalInfo({ ...tie, winners: tie.order.slice(0, 2) }, names(tie)))).toContain(`${a} and ${b} win`);
    expect(text(finalInfo({ ...tie, winners: [tie.order[1]], totals: { ...tie.totals, [tie.order[1]]: 59 } }, names(tie)))).toContain(`${b} wins Total 59`);
  });
});

describe("the AI", () => {
  it("bids up to what its hand is worth and passes a poor hand", () => {
    const strong = ["cJ", "sJ", "hJ", "hA", "hT", "h9", "h8", "cA", "sA", "d7"];
    expect(bidLimit(strong)).toBeGreaterThanOrEqual(40); // hearts with 3: game 4 = 40
    expect(bidLimit(["c7", "s8", "h9", "dQ", "cK", "s9", "hQ", "d8", "cQ", "sK"])).toBeLessThan(18);
    // A safe Null hand.
    const zero = ["c7", "c9", "s7", "s8", "h7", "h9", "hJ", "d7", "d8", "d9"];
    expect(nullRisk(zero)).toBe(0);
    expect(plans(zero).some((p) => p.game === "null")).toBe(true);
  });

  it("answers null when it is not its turn, and only reads its view", () => {
    const { rt, state }: any = start(game, 3, {}, 17);
    const others = state().order.filter((x: number) => x !== state().turn);
    for (const s of others) expect(game.def.ai!(rt.view(s), s, rng as any, BASIC)).toBeNull();
  });

  it("plays whole games with three players to the end; they replay exactly", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { rt, clock, state }: any = start(game, 3, { hands: "12" }, seed * 7);
      playOut(rt, clock);
      expect(rt.over, `seed ${seed}`).toBeTruthy();
      expect(replaysExactly(game, rt), `seed ${seed}`).toBe(true);
      const st: State = state();
      expect(st.list).toHaveLength(12);
      // The totals are the sums of the list's scores, on the list and in the view.
      const totals = (rt.boardView() as { totals: Record<number, number> }).totals;
      for (const x of st.order) expect(totals[x]).toBe(st.list.reduce((a, e) => a + e.scores[x], 0));
      expect(st.list.at(-1)!.totals).toEqual(totals);
    }
  });

  it("never loses a card: hands, the skat and the tricks hold all 32 after every move", () => {
    const { rt, clock, state }: any = start(game, 3, { hands: "12" }, 99);
    for (let guard = 0; !rt.over && guard < 5000; guard++) {
      const s: State = state();
      if (s.turn === null) {
        clock.advance();
        continue;
      }
      rt.submit(s.turn, game.def.ai!(rt.view(s.turn), s.turn, rng as any, BASIC) as any, "ai");
      const d: State["deal"] = state().deal;
      if (state().phase !== "playing") continue;
      const all = [...Object.values(d.hands).flat(), ...d.putAway, ...Object.values(d.won).flat(), ...d.trick.map((t) => t.card)];
      expect(all.sort()).toEqual(deck().sort());
    }
    expect(rt.over).toBeTruthy();
  });
});

describe("the end", () => {
  it("sums up: the winner, a table by points, awards from a list of at least twelve", () => {
    const known = ["soloist", "bold-bidder", "big-game", "high-bidder", "grand-master", "zero-hero", "bare-hands", "the-wall", "point-collector", "trick-taker", "tailor", "black-out", "wallflower", "steady-hand"];
    expect(known.length).toBeGreaterThanOrEqual(12);
    const seen = new Set<string>();
    for (const seed of [2, 4, 8]) {
      const { rt, clock, state }: any = start(game, 3, { hands: "18" }, seed);
      playOut(rt, clock);
      const sum = game.def.isOver(rt.state) as any;
      expect(sum.text).toMatch(/wins? with -?\d+ points? after 18 hands \(seed \d+\)\./);
      expect(sum.table.columns[0]).toBe("Player");
      const pts = sum.table.rows.map((r: any[]) => r[1]);
      expect(pts).toEqual([...pts].sort((a: number, b: number) => b - a));
      for (const a of sum.awards) {
        expect(known).toContain(a.id);
        seen.add(a.id);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it("describes steps for the Game Viewer", () => {
    const { rt, state }: any = start(game, 3, {}, 3);
    const before = state();
    act(rt, state, "bid", { value: 18 });
    const d = game.def.describe!({ kind: "intent", seat: 1, intent: { name: "bid", payload: { value: 18 } }, by: "human", accepted: true, events: [], names: { 1: "Ben" }, before, after: rt.state } as any);
    expect(d?.text).toBe("bids 18");
  });
});

describe("the deals' seed", () => {
  /** The cards of each hand dealt in a game (hands and skat), played out by the AI with a given AI random stream. */
  function deals(seed: number, n: number, ctxSeed: number, hands = 12) {
    const { rt, clock, state }: any = startGame(game, n, { seed, hands: String(hands) }, ctxSeed);
    const out: string[] = [];
    for (let guard = 0; !rt.over && guard < 20000; guard++) {
      const s: State = state();
      if (out.length < s.deal.no) out.push(JSON.stringify([s.deal.dealt, s.deal.skat]));
      if (s.turn === null) {
        clock.advance();
        continue;
      }
      // The play differs from game to game (every other game, the first to bid passes at once).
      const m = ctxSeed % 2 && s.phase === "bidding" && s.deal.bidding.calls.length === 0 ? { name: "pass" } : game.def.ai!(rt.view(s.turn), s.turn, rng as any, BASIC);
      rt.submit(s.turn, m as any, "ai");
    }
    return out;
  }

  it("the same seed deals the same cards hand after hand, whatever is bid or played; another seed others", () => {
    const a = deals(4242, 3, 1), b = deals(4242, 3, 2);
    expect(a).toHaveLength(12);
    expect(b).toEqual(a);
    expect(deals(4243, 3, 1)[0]).not.toEqual(a[0]);
    // The pure function: hand by hand, 32 different cards.
    for (let no = 1; no <= 5; no++) expect(new Set(dealCards(4242, no)).size).toBe(32);
    expect(dealCards(4242, 2)).not.toEqual(dealCards(4242, 1));
  });

  it("is shown in the views and the summary", () => {
    const { rt, clock, state }: any = startGame(game, 3, { seed: 777, hands: "12" }, 3);
    expect(rt.boardView().seed).toBe(777);
    playOut(rt, clock);
    expect((game.def.isOver(rt.state) as any).text).toContain("(seed 777)");
    expect((game.def.isOver(rt.state) as any).highlights.seed).toBe(777);
  });

  it("is a setting from 0 to 999999, drawn afresh for every game", () => {
    const s = game.manifest.settings.find((x: any) => x.key === "seed") as any;
    expect(s).toMatchObject({ type: "int", min: 0, max: 999999, random: true });
  });
});

describe("learning aids: the card points (E-068)", () => {
  const setting = (key: string) => (game.manifest.settings as any[]).find((x) => x.key === key);
  const bv = (s: State): any => game.def.boardView(s);
  const HANDS: Card[][] = [
    ["cJ", "sJ", "hA", "hT", "hK", "h9", "cA", "sA", "d7", "s8"],
    ["hJ", "dA", "dT", "dK", "c7", "c8", "s7", "sK", "h7", "cK"],
    ["dJ", "cT", "cQ", "c9", "sT", "sQ", "s9", "dQ", "d9", "d8"],
  ];
  /** Forehand wins at 18, takes the skat, puts away the ♠8 and ♦7 (no points) or the given cards, announces `g`. */
  function toPlay(settings: Record<string, unknown>, g: Contract["game"] = "h", away: Card[] = ["s8", "d7"], skat: Card[] = ["h8", "hQ"]): any {
    const { rt, clock, state }: any = start(game, 3, settings, 3);
    rt.state = dealt(state(), HANDS, skat);
    act(rt, state, "bid", { value: 18 });
    act(rt, state, "hold");
    act(rt, state, "pass");
    act(rt, state, "pass");
    act(rt, state, "pickup");
    act(rt, state, "declare", { game: g, discard: away });
    return { rt, clock, state };
  }
  const playToEnd = (rt: any, state: () => State, check?: () => void) => {
    for (let guard = 0; state().phase === "playing" && guard < 40; guard++) {
      const s = state().turn!;
      rt.submit(s, agentFor().choose(rt.view(s), rng) as any, "ai");
      check?.();
    }
  };

  it("are two settings, off by default, labelled as the rules sheet shows them", () => {
    expect(setting("showPoints")).toMatchObject({ type: "bool", default: false, label: "Show the card points" });
    expect(setting("bidHint")).toMatchObject({ type: "bool", default: false, label: "Bid hint on the phone" });
    expect(start(game, 3).state()).toMatchObject({ showPoints: false, bidHint: false });
    expect(start(game, 3, { showPoints: true, bidHint: true }).state()).toMatchObject({ showPoints: true, bidHint: true });
  });

  it("are not in any view with the setting off (ISkO: nobody looks into the tricks)", () => {
    const { rt, state } = toPlay({});
    playToEnd(rt, state, () => {
      for (const x of state().deal.active) expect(rt.view(x).points).toBeNull();
      expect(bv(state()).points).toBeNull();
    });
    expect(bv(state()).points).toBeNull();
    expect(rt.view(0).bidHint).toBe(false);
  });

  it("count the tricks as they are taken, without the skat while the hand is played, and with it at the end: 120 in all", () => {
    // The two cards put away (the ♠A and ♥10) hold 21 points, so leaving them out while playing shows.
    const { rt, state } = toPlay({ showPoints: true }, "h", ["sA", "hT"]);
    const decl = state().deal.declarer!;
    expect(bv(state()).points).toEqual({ declarer: 0, defenders: 0, skat: null });
    let tricks = 0;
    playToEnd(rt, state, () => {
      const s = state();
      if (s.phase !== "playing") return;
      const v = bv(s);
      const defenders = s.deal.active.filter((x: number) => x !== decl).reduce((n: number, x: number) => n + cardPoints(s.deal.won[x]), 0);
      expect(v.points).toEqual({ declarer: cardPoints(s.deal.won[decl]), defenders, skat: null });
      // Everyone sees the same count (it is public with the setting on): the phones too.
      for (const x of s.deal.active) expect(rt.view(x).points).toEqual(v.points);
      expect(v.points.declarer + v.points.defenders).toBe(cardPoints(s.deal.played.slice(0, s.deal.played.length - s.deal.trick.length).map((p: { card: Card }) => p.card)));
      tricks = Math.max(tricks, s.deal.played.length);
    });
    expect(tricks).toBeGreaterThan(20);
    const end = state();
    expect(["result", "over"]).toContain(end.phase);
    const p = bv(end).points;
    expect(p.skat).toBe(21);
    expect(p.declarer + p.defenders).toBe(120);
    expect(p.declarer).toBe(end.list.at(-1)!.points); // the list's card points: the skat counted (ISkO)
  });

  it("show nothing in Null, and nothing before the game is announced", () => {
    const { rt, state }: any = start(game, 3, { showPoints: true }, 3);
    expect(bv(state()).points).toBeNull();
    const n = toPlay({ showPoints: true }, "null", ["cA", "sA"]);
    expect(bv(n.state()).points).toBeNull();
    void rt;
  });

  it("change nothing else: the same game with and without the settings ends in the same list", () => {
    const off = toPlay({});
    const on = toPlay({ showPoints: true, bidHint: true });
    playToEnd(off.rt, off.state);
    playToEnd(on.rt, on.state);
    expect(on.state().list).toEqual(off.state().list);
  });

  it("replay exactly with both settings on", () => {
    const { rt, clock } = start(game, 3, { showPoints: true, bidHint: true, hands: "1" }, 9);
    playOut(rt, clock);
    expect(rt.over).toBe(true);
    expect(replaysExactly(game, rt)).toBe(true);
  });
});
