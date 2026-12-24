// What the board and the phone draw alike: the movement cards, the modifier cards and the fuel gauge.
import { mapOf } from "./maps.js";
export const MODS = {
  "gravity-well": { name: "Gravity Well", text: "Take one space from the leader's move and add it to yours.", when: "pick" },
  "hyper-jump": { name: "Hyper Jump", text: "Jump over one ship in your way; its space counts, and the jump costs one space. Nobody there? You keep the card.", when: "pick" },
  sidestep: { name: "Sidestep", text: "Slip one lane to the side, even over a wall, then fly one space more than your card.", when: "turn" },
  "extra-tank": { name: "Extra Tank", text: "You need not refuel. It opens by itself when you pass the station for the last time.", when: "auto" },
  shield: { name: "Deflector Shield", text: "Gravity Well never works on you. Once, when you are blocked, push on by up to two spaces.", when: "turn" },
  slipstream: { name: "Slipstream", text: "Fly two spaces more, if a ship is one or two spaces ahead in your lane when you choose.", when: "pick" },
  brake: { name: "Emergency Brake", text: "Fly one space less than your card says, on your turn.", when: "turn" },
  "early-ignition": { name: "Early Ignition", text: "In the next round you move first, whatever your position.", when: "pick" },
  "computer-reset": { name: "Computer Reset", text: "Draw three other cards before you choose. Your lowest old card is out for good, the others go back into your pile.", when: "reset" },
};
/** What the board says when a modifier is played: `by` played it, `on` is the ship it works on, if another one. */
export function playedText(mod, by, on, held) {
  if (mod === "gravity-well") return held ? `${on}'s Deflector Shield holds: nothing is taken. ${by} still flies one space more.` : `${on} flies one space less, ${by} one space more.`;
  return {
    "hyper-jump": `${by} jumps over a ship on the way; the jump costs one space.`,
    sidestep: `${by} slips one lane to the side and flies one space more.`,
    "extra-tank": `${by} need not refuel: the spare tank opens.`,
    shield: `${by} was blocked, and pushes on by up to two spaces.`,
    slipstream: `${by} flies two spaces more, in the wake of the ship ahead.`,
    brake: `${by} flies one space less than the card says.`,
    "early-ignition": `${by} moves first in the next round, whatever the position.`,
    "computer-reset": `${by} throws the lowest card away, puts the others back and draws new ones.`,
  }[mod];
}
/** The track and which way round it is flown. */
const wayRound = (id) => (id.endsWith("-ccw") ? "counterclockwise" : "clockwise");
export const trackName = (id) => `${mapOf(id).name}, ${wayRound(id)}`;
/** The starting conditions of a race in lines of [what, how]; `push` is left to the caller, who has names and colours. */
export const startFacts = (v) => [
  ["Track", mapOf(v.map).name],
  ["Direction", wayRound(v.map)],
  ["Laps", `${v.laps}, with ${v.start.cards} cards`],
  ["Refuel", `by the end of lap ${v.laps - 1}`],
  ["Modifiers", { off: "none", dealt: "one each, dealt", pick: "one each, own choice" }[v.start.mods]],
  ["Blocked", v.start.swap ? "swap a card" : "keep the card"],
  ["No cards", v.start.thrusters ? "1 space a round" : "out of the race"],
];
/** Was this ship blocked in the round before? */
export const wasBlocked = (v, ship) => v.past.some((p) => p.ship === ship && p.round === v.round - 1 && p.note === "blocked");
/** The pictures in cards.webp, four in a row (scripts/orbit-burn-cards.py). */
const CARDS = ["move-1", "move-2", "move-3", "move-4", "move-5", "move-6", "back", "gravity-well", "hyper-jump", "sidestep", "extra-tank", "shield", "slipstream", "brake", "early-ignition", "computer-reset"];
const art = (name) => { const k = Math.max(0, CARDS.indexOf(name)); return `background-position:${((k % 4) * 100) / 3}% ${(Math.floor(k / 4) * 100) / 3}%`; };
export const backHTML = `<div class="ob-card back" style="${art("back")}"></div>`;
export const moveHTML = (n) => `<div class="ob-card move ${n ? "" : "dry"}" style="${art(`move-${n || 1}`)}"><b>${n || 1}</b>${n ? "" : "<span>Thrusters</span>"}</div>`;
export const modHTML = (m) => `<div class="ob-card mod" style="${art(m)}"><span>${MODS[m]?.name ?? ""}</span></div>`;
/** A modifier's picture without its name. */
export const modArt = (m) => `<div class="ob-card" style="${art(m)}"></div>`;
/** Lines from the middle of every space to those it leads to: each line is one space. */
export function linksSVG(next, spaces) {
  const at = (i) => `${Math.round(spaces[i].x)} ${Math.round(spaces[i].y)}`;
  return `<g class="ob-links"><path d="${next.map((to, i) => to.map((j) => `M${at(i)}L${at(j)}`).join("")).join("")}"/>${spaces.map((p) => `<circle cx="${Math.round(p.x)}" cy="${Math.round(p.y)}" r="5"/>`).join("")}</g>`;
}
export const pumpSVG = '<svg class="ob-pump" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 22V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v18M2 22h15M7 6h5v5H7zM15 12h2v5a2 2 0 0 0 4 0V8l-4-4"/></svg>';
export const fuelHTML = (g, done) => `<div class="ob-fuel${g < 0.25 ? " low" : ""}" title="Fuel">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.ceil(g * 10 - 0.001) ? "on" : ""}"></i>`).join("")}</div><div class="ob-tank ${done ? "done" : ""}" title="${done ? "Refueled" : "Not refueled yet"}">${pumpSVG}</div>`;
