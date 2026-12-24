export function wasBlocked(v: { round: number; past: { round: number; ship: number; note: string }[] }, ship: number): boolean;
export function trackName(id: string): string;
export function startFacts(v: { map: string; laps: number; start: { cards: number; mods: string; thrusters: boolean; swap: boolean; replenish: boolean } }): [string, string][];
export const MODS: Record<string, { name: string; text: string; use: string; more: string; when: "pick" | "turn" | "reset" | "auto" }>;
export function modInfo(mod: string, replenish?: boolean): (typeof MODS)[string];
