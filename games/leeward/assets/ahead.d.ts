export function swappedView<V extends object>(v: V): V;
export function swapAhead(o: { show: (view: any) => void; send: () => Promise<boolean>; late?: number }): { table(v: any): any; swap(): boolean; settled(): Promise<void> };
