export type Kind = "town" | "road" | "meadow" | "river";
export interface Part { kind: Kind; slots: number[]; market?: true; orchard?: true }
export interface Tile { id: string; count: number; parts: Part[]; tower?: true }
export const LAND: Tile[];
export const RIVER: Tile[];
export const TILES: ReadonlyMap<string, Tile>;
