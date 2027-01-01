// Skat: the game values and the bids made from them, once for the rules (skat.ts) and the phone. Plain numbers, no imports.

/** The base value of each Suit game and Grand. */
export const BASE = { c: 12, s: 11, h: 10, d: 9, grand: 24 };
/** Null's fixed values: plain, Hand, Ouvert, Ouvert Hand. */
export const NULL_VALUE = { plain: 23, hand: 35, ouvert: 46, ouvertHand: 59 };
/** How many trumps a game has: the four jacks, and in a Suit game its seven other cards. */
const trumpsOf = (game) => (game === "grand" ? 4 : 11);

/** Every value a bid can have: each Suit and Grand base times every level a game can reach, and the Null values. */
export const BID_VALUES = (() => {
  const out = new Set(Object.values(NULL_VALUE));
  for (const [game, base] of Object.entries(BASE)) {
    // The highest level: 1 + all matadors + Hand, Schneider, announced, Schwarz, announced, Ouvert.
    const top = 1 + trumpsOf(game) + 6;
    for (let level = 2; level <= top; level++) out.add(base * level);
  }
  return [...out].filter((v) => v >= 18).sort((a, b) => a - b);
})();
