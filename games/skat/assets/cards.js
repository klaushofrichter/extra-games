// Skat's cards for the board and the phones (E-056), from the platform's card library (E-281; games-service D-469, D-481).
// Three looks, all prefs of the board's settings (info.prefs), never rules: the card design (Berlin or English pattern), the
// suit colours (classic, or the tournament's four colours) and the back.
import { cardSet } from "/shared/cards.js";

/** Cards are named suit first here ("cJ"), rank first in the library ("Jc"). */
const read = (c) => (isCard(c) ? c[1] + c[0] : "");
const CARDS = cardSet({ deck: 32, designs: ["berlin", "english"], ratio: 1.5, backs: ["lattice", "skylar"], read });
/** The designs a table may choose, `{ id: { label } }`, the first one until another is chosen. */
export const DESIGNS = Object.fromEntries(CARDS.designs.map((d) => [d.id, { label: d.name }]));
export const DEFAULT_DESIGN = CARDS.design();
export const COLOURS = {
  classic: { label: "Classic", hint: "Clubs and spades black, hearts and diamonds red." },
  tournament: { label: "Tournament", hint: "Clubs black, spades green, hearts red, diamonds orange, as on tournament cards." },
};
/** Card backs, by the names tables have kept; `id`: the library's. */
export const BACKS = {
  classic: { id: "lattice", label: "Classic", hint: "A blue ornamental lattice." },
  skylar: { id: "skylar", label: "Skylar Technology", hint: "An ornament round the Skylar Technology S mark." },
};
/** Suit colours for symbols drawn outside the cards (game names, buttons). */
export const SUIT_INK = {
  classic: { c: "#111", s: "#111", h: "#f44336", d: "#f44336" },
  tournament: { c: "#111", s: "#1e8c3c", h: "#f44336", d: "#f58c00" },
};
export const SYMBOL = { c: "♣", s: "♠", h: "♥", d: "♦" };
export const SUIT_WORD = { c: "Clubs", s: "Spades", h: "Hearts", d: "Diamonds" };

/** A real card code ("cJ", "hT"): faces are drawn only for these (a gesture's item never reaches markup otherwise). */
export const isCard = (c) => typeof c === "string" && /^[cshd][789TJQKA]$/.test(c);

/** The look chosen on the board: a design that exists, and the suit colours. */
export function look(prefs) {
  const design = Object.hasOwn(DESIGNS, prefs?.design) ? prefs.design : DEFAULT_DESIGN;
  const colours = Object.hasOwn(COLOURS, prefs?.colours) ? prefs.colours : "classic";
  const back = Object.hasOwn(BACKS, prefs?.back) ? prefs.back : "classic";
  return { design, colours, back };
}

const sized = (w, h, card, cls = "") => `<div class="sk-card${cls}" style="width:${w}px;height:${h}px;--w:${w}px">${card}</div>`;

/** A card's face, w × h pixels (h is one and a half times w); anything but a real card is drawn as the back. */
export function cardFace(card, w, h, prefs) {
  if (!isCard(card)) return cardBack(w, h, prefs);
  const { design, colours } = look(prefs);
  return sized(w, h, CARDS.card(card, { design, four: colours === "tournament" }));
}

/** The back chosen on the board (info.prefs.back), w × h pixels. */
export function cardBack(w, h, prefs) {
  return sized(w, h, CARDS.card("back", { back: BACKS[look(prefs).back].id }), " sk-back");
}

/**
 * The values a bid can have, made from the game values as the rules make them (skat.ts): each base value (clubs 12,
 * spades 11, hearts 10, diamonds 9, Grand 24) times every level a game can reach, and Null's 23, 35, 46 and 59.
 */
export const BID_VALUES = (() => {
  const out = new Set([23, 35, 46, 59]);
  for (const [base, trumps] of [[12, 11], [11, 11], [10, 11], [9, 11], [24, 4]]) for (let level = 2; level <= 1 + trumps + 6; level++) out.add(base * level);
  return [...out].filter((v) => v >= 18).sort((a, b) => a - b);
})();

// ---------- sorting a hand ----------

const JACKS = ["cJ", "sJ", "hJ", "dJ"];
const PLAIN = ["A", "T", "K", "Q", "9", "8", "7"];
const NULL_ORDER = ["A", "K", "Q", "J", "T", "9", "8", "7"];
/** Suits in the order a hand shows them: black and red taking turns. */
const SUIT_ORDER = ["c", "h", "s", "d"];

/**
 * A hand in the order a player holds it: in a Suit or Grand game the trumps first (jacks, then the trump suit), then
 * the other suits; in Null by suit, ace down to seven; while bidding (no game yet) the jacks first, then the suits.
 */
export function sortHand(cards, game) {
  const key = (c) => {
    if (game === "null") return SUIT_ORDER.indexOf(c[0]) * 10 + NULL_ORDER.indexOf(c[1]);
    if (c[1] === "J") return JACKS.indexOf(c);
    const trumpSuit = game && game !== "grand" ? game : null;
    if (c[0] === trumpSuit) return 10 + PLAIN.indexOf(c[1]);
    const suits = SUIT_ORDER.filter((s) => s !== trumpSuit);
    return 20 + suits.indexOf(c[0]) * 10 + PLAIN.indexOf(c[1]);
  };
  return [...cards].sort((a, b) => key(a) - key(b));
}

/** A game's name with its suit symbol: "♥ Hearts Hand". */
export function gameLabel(contract, prefs) {
  if (!contract) return "";
  const ink = SUIT_INK[look(prefs).colours];
  const g = contract.game;
  const sym = SYMBOL[g] ? `<span class="sk-sym" style="color:${ink[g]}">${SYMBOL[g]}</span> ` : "";
  const name = g === "null" ? "Null" : g === "grand" ? "Grand" : SUIT_WORD[g];
  const parts = [name];
  if (contract.ouvert) parts.push("Ouvert");
  if (contract.hand) parts.push("Hand");
  if (g !== "null" && !contract.ouvert) {
    if (contract.schwarz) parts.push("Schwarz announced");
    else if (contract.schneider) parts.push("Schneider announced");
  }
  return sym + parts.join(" ");
}

/** "with 2" / "without 1". */
export const matadorText = (m) => (m ? `${m.with ? "with" : "without"} ${m.n}` : "");

/** One line of the list (Spielliste) in words, for the board and the phones. */
export function entryText(e, names) {
  if (e.passedIn) return "Passed in";
  const who = names?.[e.declarer] ?? "?";
  return `${who}: ${e.game}${e.contract?.game !== "null" && e.matadors ? `, ${matadorText(e.matadors)}` : ""} — ${e.won ? "won" : "lost"}${e.overbid ? " (overbid)" : ""}, ${e.value}`;
}

/** "Ann", "Ann and Bo", "Ann, Bo and Cy". */
const andList = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * The board's corner panel once the game is over (E-083): the overall result instead of the last hand's. The winners
 * are the view's (`winners`, the rules' choice: everyone with the highest total, which the plates' Winner badge and the
 * list's highlighted totals show too), each total as the list's Total row has it. `name` gives a seat's name, escaped.
 */
export function finalInfo(v, name) {
  const winners = v.winners ?? [];
  const n = v.list?.length ?? 0;
  const lines = [`<div class="sk-hand-no">Final result</div>`, `<div class="sk-dim">after ${n} ${n === 1 ? "hand" : "hands"}</div>`];
  if (!winners.length) return lines;
  const total = v.totals?.[winners[0]] ?? 0;
  lines.push(`<div class="sk-game sk-final${winners.length > 1 ? " sk-tie" : ""}">${andList(winners.map((s) => `<b>${name(s)}</b>`))} ${winners.length === 1 ? "wins" : "win"}</div>`);
  lines.push(`<div class="sk-dim">Total ${total}${winners.length > 1 ? " each" : ""}</div>`);
  return lines;
}
