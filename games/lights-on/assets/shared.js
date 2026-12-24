// What Lights On's board and phone draw alike (E-210): the painted tiles from the atlas, the cable on top of them, the
// cards' names and pictures, the townspeople. The pictures come from scripts/lights-on-art.py; each street picture is in
// the atlas twice, dark and lit, as the same picture, so the lit one can fade in over the dark one.
import { CORNERS, district, DISTRICTS, isLine, NEXT, PLANT, sides } from "/games/lights-on/assets/grid.js";
export * from "/games/lights-on/assets/grid.js";

export const ICON = {
  bulb: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2zM9 18.5h6V20H9zM10 21h4v1.4h-4z" fill="currentColor"/></svg>`,
  cards: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="12" height="15" rx="2" fill="currentColor" opacity=".55" transform="rotate(-8 9 12)"/><rect x="8" y="4" width="12" height="15" rx="2" fill="currentColor"/></svg>`,
  turn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 9A7.5 7.5 0 1 0 19.5 13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M20 3.5V10h-6.5z" fill="currentColor"/></svg>`,
  back: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l-1.2 14H6.2zM9 3.5h6l1 2h4v1.5H4V5.5h4z" fill="currentColor"/></svg>`,
  fuse: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L5 13.5h5.5L9 22l9-12.5h-5.800z" fill="currentColor"/></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.3 7.2 7.2.1-5.8 4.4 2.1 7.3-5.8-4.3-5.8 4.3 2.1-7.3L2.5 8.8l7.2-.1z" fill="currentColor"/></svg>`,
  figure: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l6 3 5-5 5 6-4 8" fill="none" stroke="currentColor" stroke-width="1.6"/><g fill="currentColor"><circle cx="4" cy="7" r="2.4"/><circle cx="10" cy="10" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="20" cy="11" r="2.4"/><circle cx="16" cy="19" r="2.4"/></g></svg>`,
  list: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h2.500v2.500H4zM9 5h11v2.500H9zM4 10.700h2.500v2.500H4zM9 10.700h11v2.500H9zM4 16.500h2.500V19H4zM9 16.500h11V19H9z" fill="currentColor"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.500" fill="currentColor"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v3a6 6 0 0 1-12 0zM10 13h4v3h3v3H7v-3h3z" fill="currentColor"/></svg>`,
};

/** The cards' names, what each does in one line, and where an action card goes. */
export const CARDS = {
  straight: { name: "Straight", text: "A line straight on." },
  corner: { name: "Corner", text: "A line round a corner." },
  tee: { name: "T-junction", text: "A line with a branch." },
  cross: { name: "Crossing", text: "A line to all four sides." },
  dead: { name: "Dead end", text: "One cable, and nothing goes on from here." },
  blow: { name: "Blown fuse", play: "Break it", text: "A player can't lay lines until the fuse is repaired." },
  fix: { name: "New fuse", play: "Insert it", text: "Repairs a blown fuse, your own or another's." },
  cut: { name: "Cable cutter", play: "Remove it", text: "Takes one line off the board." },
  look: { name: "Telescope", play: "Look!", ask: "look here", text: "Is this corner district the faulty one? Only you see it." },
};

// ---------- the atlases ----------
/** The tiles' places in tiles.webp: 4 across, 4 down for the lit pictures, the same again below for the dark ones. */
const TILES = ["straight1", "straight2", "corner1", "corner2", "tee1", "cross1", "dead1", "", "", "plant", "harbour", "oldtown", "market", "theatre", "museum", "station"];
const VARIANTS = { straight: 2, corner: 2, tee: 1, cross: 1, dead: 1 };
const COLS = 4, ROWS = 8;
export function tilePos(name, lit) {
  const i = TILES.indexOf(name), col = i % COLS, row = Math.floor(i / COLS) + (lit ? 0 : ROWS / 2);
  return `background-position:${((col * 100) / (COLS - 1)).toFixed(3)}% ${((row * 100) / (ROWS - 1)).toFixed(3)}%`;
}
/** A picture for a line card: the same one for the same card everywhere. */
export const pictureOf = (kind, n = 0) => (kind === "plant" || !(kind in VARIANTS) ? kind : `${kind}${(n % VARIANTS[kind]) + 1}`);
const cellPicture = (cell) => (cell === PLANT ? "plant" : (district(cell)?.id ?? ""));
/** The two layers of a painted square; the lit one is shown by the class `live` on a parent. */
export const layers = (name) => `<i class="lo-pic" style="${tilePos(name, false)}"></i><i class="lo-pic lit" style="${tilePos(name, true)}"></i>`;
/** A district's or the plant's picture. An empty square has none: the painted map (city.webp) shows through. */
export const cellLayers = (cell) => (cellPicture(cell) ? layers(cellPicture(cell)) : "");
/** What the button says that lays a card or plays it. */
export const verbOf = (kind) => (isLine(kind) ? "Lay it" : CARDS[kind].play);
/** The same as the board's question: "insert it?", "look here?". */
export const askOf = (kind) => `${CARDS[kind].ask ?? verbOf(kind).toLowerCase()}?`;
/** Why an action card has no use at all now, or null when it has one. `at`: where it may go ({ cells, seats }); `faulty`: the faulty district once everybody knows it. */
export function noUse(kind, at, faulty) {
  if (isLine(kind) || at.cells.length + at.seats.length) return null;
  return { look: `Everybody knows the faulty district: ${faulty === null ? "it was found" : `the ${placeName(faulty)}`}.`, fix: "No fuse is blown now.", blow: "Every other fuse is blown already.", cut: "There is no line to cut yet." }[kind];
}
/** Why the telescope can't look at this district, or null. */
export const lookedAt = (kind, at, cell) => (kind === "look" && cell !== null && district(cell) && !at.cells.includes(cell) ? `${placeName(cell)} ${CORNERS.includes(cell) ? "had light already: it works." : "is no corner: it always works."}` : null);
export const ACTIONS = ["blow", "fix", "cut", "look"];
export const actionPos = (kind) => `background-position:${((ACTIONS.indexOf(kind) * 100) / 3).toFixed(3)}% 0`;
/** A portrait in people.webp, 0 to 15 (engine/faces.ts). It says nothing about anybody's role. */
export const FACES = 16;
export const facePos = (i) => `background-position:${(((i % 4) * 100) / 3).toFixed(3)}% ${((Math.floor(i / 4) * 100) / 3).toFixed(3)}%`;
export const rolePos = (role) => `background-position:${role === "stars" ? 100 : 0}% 0`;

// ---------- the cable ----------
const ARMS = [[1, 0, -60], [2, 60, 0], [4, 0, 60], [8, -60, 0]];
/** The cable of a card in a square of 120 with its middle at 0, 0. It always meets the middle of a side. */
export function cablePath(kind, rot = 0) {
  const m = sides(kind, rot), at = ARMS.filter(([b]) => m & b);
  if (kind === "corner") return `M${at[0][1]} ${at[0][2]}Q0 0 ${at[1][1]} ${at[1][2]}`;
  if (kind === "dead") return `M${at[0][1]} ${at[0][2]}L${at[0][1] * 0.08} ${at[0][2] * 0.08}`;
  return at.map(([, x, y]) => `M${x} ${y}L0 0`).join("");
}
/** The poles the cable hangs on, seen from above: a cross-arm over the cable, half way out on every side. */
function poles(kind, rot) {
  const m = sides(kind, rot);
  return ARMS.filter(([b]) => m & b)
    .map(([, x, y]) => {
      const px = x * 0.66, py = y * 0.66, across = x ? "M0 -9V9" : "M-9 0H9";
      return `<g transform="translate(${px} ${py})"><path d="${across}" class="lo-arm"/><circle r="3.2" class="lo-pole"/></g>`;
    })
    .join("");
}
const JOINT = { tee: 8, cross: 8 };
/** The cable as SVG, dark, with its glowing copy (shown when a parent has the class `live`). */
export function cableSVG(kind, rot = 0) {
  const d = cablePath(kind, rot), j = JOINT[kind];
  const arm = ARMS.find(([b]) => sides(kind, rot) & b);
  const end = kind === "dead" ? `<g transform="translate(${arm[1] * 0.08} ${arm[2] * 0.08})"><path class="lo-frayed" d="M0 0L-7 5M0 0L6 7M0 0L1 -8M0 0L8 -3"/><circle r="4.5" class="lo-stub"/></g>` : "";
  return `<path class="lo-under" d="${d}"/><path class="lo-wire" d="${d}"/>${poles(kind, rot)}${j ? `<circle r="${j}" class="lo-joint"/>` : ""}${end}
    <g class="lo-hot"><path class="lo-halo" d="${d}"/><path class="lo-glow" d="${d}"/><path class="lo-core" d="${d}"/>${j ? `<circle r="${j - 1}" class="lo-hotjoint"/>` : ""}</g>`;
}
/**
 * The terminals of the plant and the districts: where a cable meets them, on every side that has a square beside it. One
 * short stub from the middle of the side inwards with a porcelain socket, so that it joins the cable drawn next to it.
 * `on`: the sides that have power.
 */
export function terminalsSVG(cell, on = 0) {
  return NEXT[cell]
    .map(([, side]) => {
      const [, x, y] = ARMS.find(([b]) => b === side), d = `M${x} ${y}L${x * 0.72} ${y * 0.72}`;
      return `<g class="lo-terminal${on & side ? " on" : ""}" data-side="${side}"><path class="lo-under" d="${d}"/><path class="lo-wire" d="${d}"/><circle cx="${x * 0.72}" cy="${y * 0.72}" r="8.5" class="lo-socket"/>
        <g class="lo-hot"><path class="lo-halo" d="${d}"/><path class="lo-glow" d="${d}"/><path class="lo-core" d="${d}"/><circle cx="${x * 0.72}" cy="${y * 0.72}" r="5.5" class="lo-hotjoint"/></g></g>`;
    })
    .join("");
}
/** The cable along squares `cells` (each next to the one before), as one path through a grid of 120 squares. */
export function routePath(cells, W) {
  const c = (i) => [(i % W) * 120 + 60, Math.floor(i / W) * 120 + 60], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (cells.length < 2) return "";
  const p = cells.map(c);
  let d = `M${p[0].join(" ")}L${mid(p[0], p[1]).join(" ")}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].join(" ")} ${mid(p[i], p[i + 1]).join(" ")}`;
  return `${d}L${p.at(-1).join(" ")}`;
}

/** A whole card, 120 × 120 at --s 1: a line's street and cable, or an action's picture. Without a kind: its back. */
export function cardHTML(kind, { id = 0, rot = 0, live = false, cls = "" } = {}) {
  if (!kind) return `<div class="lo-card back ${cls}">${ICON.fuse}</div>`;
  if (!isLine(kind)) return `<div class="lo-card act ${cls}" data-kind="${kind}"><i class="lo-act" style="${actionPos(kind)}"></i></div>`;
  return `<div class="lo-card line ${live ? "live" : ""} ${cls}" data-kind="${kind}"><div class="lo-spin" style="transform:rotate(${rot * 90}deg)">${layers(pictureOf(kind, id))}</div>
    <svg viewBox="-60 -60 120 120" aria-hidden="true">${cableSVG(kind, rot)}</svg></div>`;
}
/** How many stargazers there are, as everybody may know. */
export const starsText = ({ stars }) => (stars === 1 ? "There is one stargazer among you." : `There are ${stars} stargazers among you.`);
export const placeName = (cell) => district(cell)?.name ?? "";
export { DISTRICTS };

/** A move everybody saw, in words, without the player's name. */
export function pastText(p, nameOf) {
  const who = p.to === p.seat ? "their own" : `${nameOf(p.to)}’s`;
  switch (p.a) {
    case "lay": return p.kind === "dead" ? "laid a dead end" : `laid a ${CARDS[p.kind].name.replace("T-", "T‑").toLowerCase().replace("t‑", "T‑")}`;
    case "blow": return `blew ${who} fuse`;
    case "fix": return `repaired ${who} fuse`;
    case "cut": return "cut a line";
    case "look": return `looked at the ${placeName(p.cell)}`;
    default: return "threw a card away";
  }
}
