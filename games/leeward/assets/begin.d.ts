export const BEGINS_MS: number;
export function lightSteps(n: number, k: number, chance: boolean): number[];
export function lightMs(houses: { seat: number }[], begins: { seat: number; chance: boolean }): number;
export function before<V extends { pile: number; tile: string | null }>(view: V): V & { phase: "start"; turn: -1; tile: null; other: null; aim: null };
