/** A view of the game, as `rules.ts` gives it; only what is told here is needed. */
interface Seen { turn: number; known: { kind: string; open: boolean; now: number; parts: { tile: string }[]; flags: { seat: number }[] }[] }
export function fullViews(view: Seen): Seen["known"];
export function fullNote(view: Seen): string;
export function paidNote(view: Seen, paid: { source: string; tile: string }): string;
