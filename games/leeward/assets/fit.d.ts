export interface Bounds { x0: number; y0: number; x1: number; y1: number }
export interface Room { width: number; height: number }
export const BOARD_STEPS: number[];
export const RIM: number;
export function fit(b: Bounds, room: Room, quarter?: number, steps?: number[]): { size: number; scroll: boolean };
export function whole(b: Bounds, room: Room, quarter?: number): number;
export function bounds(map: { x: number; y: number }[]): Bounds;
export function foldWidth(widths: number[], room: number, gap?: number, pad?: number): number | null;
