type Tile = { x: number; y: number; id: string; turn: number; fill?: boolean };
export function complete(map: Tile[], reach: number): Tile[];
