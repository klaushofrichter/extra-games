export const KEEP: number, KEY: string, FACES: number;
export function isWoman(face: number): boolean;
export function nameKey(name: string): string;
export function listOf(kept: unknown): [string, number][];
export function recall(kept: unknown, name: string): number | null;
export function remember(kept: unknown, name: string, face: number): [string, number][];
