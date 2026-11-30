// What Skat's bid hint bundle (scripts/build-skat-hint.ts) takes from `@game-table/sdk`: createRng, the SDK's mulberry32,
// copied so that the committed bundle doesn't change with the SDK's other code or comments. tests/skat-hint.test.ts
// holds it equal to the SDK's.
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
