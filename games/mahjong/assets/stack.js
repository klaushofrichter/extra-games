// The order in which the solo board stacks its tiles (E-176). Positions are in half tiles: [x, y, layer]. A tile's
// thickness shows below and to the right of its face, so a tile must lie above every tile of its layer whose
// thickness it covers: those to its left and those above it, also half a row or half a column off. Ordering a layer
// by x + y does that (by rows alone, a tile half a row higher and one column right went below its left neighbour's
// side); higher layers lie above lower ones.
export function stackIndex(x, y, z) {
  return z * 10000 + (x + y) * 64 + x;
}

/** The tile's thickness as stacked shadows, one per pixel, so its side walls join its face at every corner. */
export function sideShadows(dz) {
  const steps = [];
  for (let i = 1; i <= dz; i++) steps.push(`${i}px ${i}px 0 var(--mj-side, #b6a274)`);
  steps.push(`${dz}px ${dz}px 0 1px rgba(0,0,0,.18)`);
  return steps.join(", ");
}
