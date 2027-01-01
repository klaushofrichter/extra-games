// The portraits people chose, remembered on the table between games (E-213): a list of [name, portrait], the one used last
// at the end, at most 100. Kept in the game's data on the table's own computer (games-service D-302), sent nowhere. The
// table's board writes it; a phone reads its own player's.
export const KEEP = 100, KEY = "portraits";
/** The sixteen portraits of people.webp: women first, then as many men. */
export const FACES = 16;
export const isWoman = (face) => face < FACES / 2;
/** A name as it is remembered: without case, accents and outer spaces. */
export const nameKey = (name) => String(name ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
/** What the table keeps, or an empty list if it is nothing of ours. */
export const listOf = (kept) => (Array.isArray(kept) ? kept.filter((x) => Array.isArray(x) && typeof x[0] === "string" && x[0] && Number.isInteger(x[1]) && x[1] >= 0 && x[1] < FACES) : []);
export function recall(kept, name) {
  const k = nameKey(name);
  return listOf(kept).findLast(([n]) => n === k)?.[1] ?? null;
}
/** The list with this name's portrait as the newest, the oldest dropped beyond 100. */
export function remember(kept, name, face) {
  const k = nameKey(name), rest = listOf(kept).filter(([n]) => n !== k);
  return k ? [...rest, [k, face]].slice(-KEEP) : rest;
}
