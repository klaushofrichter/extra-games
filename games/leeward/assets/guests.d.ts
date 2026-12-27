export interface Flock { bird: string; n: [number, number]; size: number; pace: number; flap: number; way: "row" | "pair" | "wedge"; often: number }
export const FLOCKS: Flock[];
export function flock(last: Flock | null, roll: number): Flock;
export function visitor(last: string | undefined, roll: number): string;
export const SWIMMERS: string[];
