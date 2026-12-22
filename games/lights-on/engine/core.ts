// Lights On's numbers and types (E-209, E-210): the one place to change the balance.
import type { LineKind } from "../assets/grid.js";

export type ActionKind = "blow" | "fix" | "cut" | "look";
export type Kind = LineKind | ActionKind;
export type Role = "crew" | "stars";

/** Every number of the game. `scripts/lights-on-game-sim.ts` shows what a change does to the crew's chances. */
export const RULES = {
  hand: 5,
  /** The deck of 60 cards. */
  deck: { straight: 11, corner: 12, tee: 7, cross: 4, dead: 6, blow: 6, fix: 6, cut: 4, look: 4 } as Record<Kind, number>,
  /**
   * By number of players: the role cards, the lights the crew needs, and how many of the 60 cards the night lasts (the
   * others are put aside unseen: dawn comes earlier). With two players there is one role card more than players, so that
   * nobody knows whether there is a stargazer; at the other tables everybody knows how many there are, but not who.
   */
  table: {
    2: { crew: 2, stars: 1, lights: 3, cards: 60 },
    3: { crew: 2, stars: 1, lights: 8, cards: 58 },
    4: { crew: 3, stars: 1, lights: 8, cards: 46 },
    5: { crew: 3, stars: 2, lights: 5, cards: 57 },
    6: { crew: 4, stars: 2, lights: 8, cards: 57 },
    7: { crew: 4, stars: 3, lights: 5, cards: 60 },
    8: { crew: 5, stars: 3, lights: 6, cards: 60 },
  } as Record<number, { crew: number; stars: number; lights: number; cards: number }>,
  winPoints: 3,
  favouritePoints: 2,
};
/** Between two rounds the board shows the result this long (the board may go on sooner). */
export const NEXT_MS = 45000;
/** Starview ends by itself when nobody has touched the sky for this long. */
export const WATCH_MS = 120000;
/** A countdown that was stopped or stands still: its timer never runs out by itself, only the board fires it. */
export const NEVER_MS = 24 * 60 * 60 * 1000;
/** If nobody presses Start, the table draws who begins after this long. */
export const AUTO_START_MS = 5 * 60 * 1000;
/** The board's light runs round the players this long before the first turn (drawSteps in assets/grid.js ends sooner). */
export const DRAW_SHOW_MS = 2600;
/** The choices of the setting Rounds. */
export const ROUNDS = [1, 2, 3, 5, 7];
export const KINDS = Object.keys(RULES.deck) as Kind[];
/** Card ids 0 to 59 in the deck's order: an id tells its kind, so an id is as secret as the card. */
export const KIND_OF: Kind[] = KINDS.flatMap((k) => Array<Kind>(RULES.deck[k]).fill(k));

export interface Placed { id: number; kind: LineKind; rot: number; seat: number }
export interface Stats {
  laid: number; dead: number; lights: number; districts: number; surge: number; cut: number; dark: number; blown: number; fixed: number; helped: number;
  looks: number; tossed: number; hit: number; fav: number; won: number; starWins: number;
  /** How many rounds this seat has been crew and stargazer: together the rounds played. */
  crew: number; stars: number;
}
export interface Player {
  seat: number; name: string; ai: boolean; role: Role; fav: number; hand: number[]; blown: boolean; points: number;
  /** The portrait (0 to 15, faces.ts), and whether the player chose it. */
  face: number; facePicked: boolean;
  /** What the telescope showed this player: corner square -> is it the faulty one? */
  known: Record<string, boolean>;
  stats: Stats;
}
/** A card on its way: flung onto the board, not yet played. It stays in the hand until it is. */
export interface Held { seat: number; card: number; kind: Kind; rot: number; cell: number | null; to: number | null }
/** What everybody saw this round, in order (the board's last moves, and what the AI players remember). */
export interface Past { seat: number; a: "lay" | "blow" | "fix" | "cut" | "look" | "toss"; cell?: number; kind?: LineKind; rot?: number; to?: number }
export interface RoundResult { crew: boolean; lights: number; gains: Record<string, { win: number; fav: number }> }
/** The real sky behind the city (E-212): the moment (ms since 1970, told by the board) and the place it is seen from. */
export interface Sky { at: number | null; lat: number; lon: number; zone: boolean; watch: boolean }
export interface State {
  sky: Sky;
  /** "starter": the table chooses who begins; "drawing": a light runs round the players' boxes; then the rounds. */
  phase: "starter" | "drawing" | "playing" | "roundEnd" | "over";
  /** Who begins the game: the player picked on the board (null: by chance), then the draw with the light's seed (E-214). */
  starter: { pick: number | null; draw: { seat: number; seed: number; random: boolean } | null };
  /** The countdown to the next round: when it runs out (game time), or what was left when Starview held it, or stopped. */
  pause: { until: number; left: number | null; stopped: boolean } | null;
  rounds: number; round: number;
  /** The seats clockwise; the first player moves on one seat each round. */
  order: number[]; first: number; turn: number;
  players: Record<string, Player>;
  need: number;
  grid: (Placed | null)[];
  deck: number[]; thrown: number;
  /** The cards of this round, in the deck and dealt. */
  cards: number;
  /** The role card nobody has: with two players only. */
  unseen: Role | null;
  faulty: number; faultyShown: boolean;
  /** Corners that have had light: everybody knows that they work. */
  proven: number[];
  held: Held | null;
  past: Past[];
  moveNo: number;
  result: RoundResult | null;
}
