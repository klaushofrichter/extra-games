// Types of cast.js, for the rules and the tests.
import type { StarKind } from "./maps.js";

export type Trait =
  | { t: "easy"; bonus: number }
  | { t: "group" }
  | { t: "hurry"; max: number; bonus: number }
  | { t: "loves"; kind: StarKind; each: number }
  | { t: "avoids"; kind: StarKind; bonus: number }
  | { t: "sight"; bonus: number }
  | { t: "shy"; bonus: number }
  | { t: "thrill"; bonus: number }
  | { t: "penny"; bonus: number }
  | { t: "tipper"; tip: number }
  /** E-129: the trip ends at a star of your network (your home, or an end of one of your own lanes) */
  | { t: "homebody"; bonus: number }
  /** E-129: for each other passenger delivered in the same Fly */
  | { t: "chatter"; each: number }
  /** E-129: the route passes at least three kinds of star */
  | { t: "collector"; bonus: number };

export const SPECIES: { id: string; name: string; tint: string; trait: Trait }[];
export const KIND_NAME: Record<StarKind, string>;
export function traitText(tr: Trait): string;
export function traitShort(tr: Trait): string;
export const MODULES: Record<string, { name: string; cost: number; text: string }>;
