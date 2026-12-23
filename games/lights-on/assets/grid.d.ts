// Types of grid.js, for the rules, the AI players and the tests.
export type LineKind = "straight" | "corner" | "tee" | "cross" | "dead";
export interface District { cell: number; id: string; name: string; lights: number }
export interface Line { kind: LineKind; rot: number }
export interface Power { live: Uint8Array; lit: number[]; dist: Int16Array }
export const W: number, H: number, CELLS: number, PLANT: number;
export const NEXT_MS: number, WATCH_MS: number;
export const DISTRICTS: District[];
export const CORNERS: number[];
export function district(cell: number): District | undefined;
export const LINES: Record<LineKind, number>;
export function isLine(kind: string): kind is LineKind;
export function sides(kind: LineKind, rot: number): number;
export function turnsOf(kind: LineKind): number[];
export const NEXT: [cell: number, mine: number, its: number][][];
export function maskOf(lines: (Line | null)[]): number[];
export function power(mask: number[]): Power;
export function fedSides(mask: number[], live: Uint8Array, cell: number): number;
export function misfit(mask: number[], live: Uint8Array, cell: number, sides: number): string | null;
export function fits(mask: number[], live: Uint8Array, kind: LineKind): number[][];
export function leanOf(card: number): number;
export function binStack(thrown: number): [x: number, y: number, angle: number][];
export function stream(seed: number): () => number;
export function drawSteps(draw: { seat: number; seed: number; random: boolean }, order: number[]): { seat: number; at: number; final?: true }[];
