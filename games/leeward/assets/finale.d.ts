type Tile = { x: number; y: number; id: string; turn: number; fill?: boolean };
type Box = { x0: number; y0: number; x1: number; y1: number };
export function rimOf(map: Tile[], quarter: number): Box;
export function landOf(map: Tile[], fill: Tile[]): Box;
export function complete(map: Tile[], reach: number, rim?: Box): Tile[];
