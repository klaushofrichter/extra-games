// What a tile is that nobody has laid yet, in words: for the sign of the tile in hand. And how many of each are still to come.
import { LAND, RIVER, TILES } from "./tiles.js";

const NUMBER = ["no", "one", "two", "three", "four"];
const sides = (part) => part.slots.length / 3;

/** Its places, each as { kind, what, text }, islands first. */
export function partsOf(id) {
  const t = TILES.get(id), all = (kind) => t.parts.filter((p) => p.kind === kind), out = [];
  const towns = all("town"), roads = all("road"), waters = all("meadow"), shoals = waters.filter((p) => p.orchard).length;
  if (towns.length) {
    const market = towns.some((p) => p.market) ? " A market in it: 2 points more when the island is finished." : "";
    out.push(towns.length > 1
      ? { kind: "town", what: "Two islands", text: `They don't touch: each is a place of its own, and pays 2 points a tile once it is finished.${market}` }
      : { kind: "town", what: "An island", text: `${sides(towns[0]) === 4 ? "It reaches all four sides of the tile." : `It reaches ${NUMBER[sides(towns[0])]} side${sides(towns[0]) > 1 ? "s" : ""} of the tile.`} 2 points a tile once it is finished.${market}` });
  }
  if (roads.length > 1) out.push({ kind: "road", what: `A landing where ${NUMBER[roads.length]} bridges meet`, text: "Each way from it is a bridge of its own, and pays 1 point a tile once it has both its ends." });
  else if (roads.length) {
    const [a, b] = roads[0].slots;
    out.push({ kind: "road", what: b === undefined ? "The end of a bridge" : "A bridge", text: `${b === undefined ? "" : (b - a) % 6 === 0 ? "It leads straight on. " : "It bends. "}1 point a tile once it has both its ends.` });
  }
  if (t.tower) out.push({ kind: "tower", what: "A lighthouse", text: "2 points for every tile it sees, up, down, left and right, two each way: 16 at best." });
  if (all("river").length) out.push(id === "spring" ? { kind: "river", what: "The spring", text: "The current begins here. Nobody can hold it." } : id === "lake" ? { kind: "river", what: "The whirlpool", text: "The current ends here. Nobody can hold it." } : { kind: "river", what: "The current", text: "Nobody can hold it. The water on both sides of it is the same." });
  if (waters.length) out.push({ kind: "meadow", what: waters.length > 1 ? `${NUMBER[waters.length][0].toUpperCase()}${NUMBER[waters.length].slice(1)} fishing grounds` : "A fishing ground", text: shoals ? "With a shoal of fish: 2 points at the end for whoever holds the water it is in." : waters.length > 1 ? "They pay at the end, for the lighthouses and shoals in each." : "It pays at the end, for the lighthouses and shoals in it." });
  return out;
}
/** Why a bend of the current can't be turned the other way: the next tile would lie beside what is there (riverSpots). */
export const oneWay = (view) => (view.onRiver && view.places.length === 1 && view.places[0].turns.length === 1 && TILES.get(view.tile)?.parts.some((p) => p.kind === "river" && (p.slots[1] - p.slots[0]) % 6) ? "The current never turns back beside itself" : "");
/** How often it comes. */
export const often = (id) => { const n = TILES.get(id).count; return n > 1 ? `There are ${n} of these in a full game.` : "There is only one of these."; };

/** Every kind of tile in this game: how many there are and how many nobody has seen yet. The open tile is one still to come. */
export function tilesLeft(v) {
  const current = v.map.some((t) => RIVER.some((r) => r.id === t.id)), seen = new Map();
  for (const id of [...v.map.map((t) => t.id), ...(v.gone ?? []), ...(v.phase === "lay" ? [v.tile] : [])]) seen.set(id, (seen.get(id) ?? 0) + 1);
  return [...LAND, ...(current ? RIVER : [])].map(({ id, count }) => ({ id, count, left: count - (seen.get(id) ?? 0) }));
}
/** How many of them stay out of this game: the short sea takes half of the tiles, and a few are kept back so that everybody lays as many. */
export const stayOut = (v) => Math.max(0, tilesLeft(v).reduce((a, t) => a + t.left, 0) - v.pile);
