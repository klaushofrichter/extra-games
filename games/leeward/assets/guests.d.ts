export interface Flock { bird: string; n: [number, number]; size: number; pace: number; flap: number; way: "row" | "pair" | "wedge"; often: number }
export const FLOCKS: Flock[];
export function flock(last: Flock | null, roll: number): Flock;
export function visitor(last: string | undefined, roll: number): string;
export const SWIMMERS: string[];
export const SURPRISES: string[];
export const LEAPERS: string[];
export function leapOver(places: { x: number; y: number; less: number }[], random: () => number): [number, number, number] | null;
export const LARGE: Record<string, { lasts: number; cues: [string, number][]; sign: [string, string]; alone?: boolean; pool?: boolean; off?: number }>;
export const CUES: Record<string, [string, number][]>;
export function waterOnly(tile: { tower?: boolean; parts: { kind: string }[] }): boolean;
export function wayOf(what: string, places: { x: number; y: number; less: number; pool?: [number, number] }[], random: () => number): [number, number, number] | null;
export function flight(kind: Flock, at: { x: number; y: number }, h: number, clear: (x: number, y: number) => number, reach: number): { first: number; last: number };
export function stays(what: string): number;
export function placesOf(what: string, s: number, spot: [number, number, number]): [number, number][];
export function largeClock(random?: () => number): { start(now: number): void; due(now: number): boolean; came(put: (what: string) => boolean, now: number): boolean };
export function swim(put: (list: any, name: string, x: number, y: number, size: number, turn: number, how?: object) => void, low: any, top: any, what: string, s: number, spot: [number, number, number], t: number, clear?: (x: number, y: number) => number): void;
