export function partsOf(id: string): { kind: string; what: string; text: string }[];
export function often(id: string): string;
/** Why a bend of the current can't be turned the other way, or "". */
export function oneWay(view: { onRiver: boolean; tile: string | null; places: { turns: number[] }[] }): string;
interface Seen { phase: string; tile: string | null; map: { id: string }[]; gone?: string[]; pile: number }
/** Every kind of tile in this game, how many there are, and how many nobody has seen yet. */
export function tilesLeft(view: Seen): { id: string; count: number; left: number }[];
/** How many of the unseen ones stay out of this game. */
export function stayOut(view: Seen): number;
