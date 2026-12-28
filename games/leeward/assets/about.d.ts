export function partsOf(id: string): { kind: string; what: string; text: string }[];
export function often(id: string): string;
/** Why a bend of the current can't be turned the other way, or "". */
export function oneWay(view: { onRiver: boolean; tile: string | null; places: { turns: number[] }[] }): string;
