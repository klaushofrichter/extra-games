// What the simulations of Copper Pipes (pipes-sim.ts) and Nebula Express (nebula-sim.ts) share.

export const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hal"];

/** Every distinct sequence of n items drawn from the pool (a multiset; repeated to fill n when shorter), in a fixed
 * order: [a, b, c, d] at 4 gives the 24 permutations, two of each of them at 8 the 2520 distinct orders. */
export function allOrders(pool: string[], n: number): string[][] {
  const full = [...pool];
  while (full.length < n) full.push(...pool);
  const kinds = [...new Set(full)];
  const left = kinds.map((k) => full.filter((x) => x === k).length);
  const out: string[][] = [];
  const seq: string[] = [];
  const step = () => {
    if (seq.length === n) return void out.push([...seq]);
    kinds.forEach((k, i) => {
      if (!left[i]) return;
      left[i]--;
      seq.push(k);
      step();
      seq.pop();
      left[i]++;
    });
  };
  step();
  return out;
}

/** Places from values where more is better; ties share the places they cover. */
export function placesOf(values: number[]): number[] {
  return values.map((v) => values.filter((w) => w > v).length + (values.filter((w) => w === v).length + 1) / 2);
}

/** A rate with its 95 % interval (Wilson). */
export function wilson(w: number, n: number) {
  const p = n ? w / n : 0;
  const z = 1.96,
    d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { rate: p, low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

/** The word after an option on the command line. */
export function arg(args: string[], k: string) {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
}
