type Tile = { x: number; y: number; id: string; turn: number };
export function anchors(id: string): Record<string | number, [number, number]>;
export function holdings(map: Tile[]): Map<string, { id: string; open: boolean }[]>;
export function place(t: Tile, p: [number, number]): [number, number];
export function ways(id: string): { towns: unknown[]; lines: ([number, number][] | null)[] };
