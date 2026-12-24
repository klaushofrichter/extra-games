export function trackName(id: string): string;
export function startFacts(v: { map: string; laps: number; start: { cards: number; mods: string; thrusters: boolean; swap: boolean } }): [string, string][];
export const MODS: Record<string, { name: string; text: string; when: "pick" | "turn" | "reset" | "auto" }>;
