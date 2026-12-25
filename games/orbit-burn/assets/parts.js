// What the board and the phone draw alike: the movement cards, the modifier cards and the fuel gauge.
import { mapOf } from "./maps.js";
export const MODS = {
  "gravity-well": { name: "Gravity Well", text: "Take one space from the leader's move and add it to yours.", when: "pick", use: "With your move", more: "The leader flies one space less, and you fly one more. You cannot use it while you lead. A Deflector Shield protects the leader, but you still get your space. It is spent as soon as the cards are shown, even if you are blocked." },
  "hyper-jump": { name: "Hyper Jump", text: "Jump over one ship. Its space counts, the jump costs one more. Nobody there? You keep this.", when: "pick", use: "With your move", more: "Jump over one ship in your way. The space it stands on counts, the one behind it must be free, and the jump itself costs one space: with a 5 you land four spaces ahead. So it takes a 3 at least. If the ship has flown on by your turn, you fly as usual and keep this card." },
  sidestep: { name: "Sidestep", text: "Slip one lane to the side, even over a wall, and fly one space more.", when: "turn", use: "On your turn", more: "Slip to the lane beside you if the space there is free, then fly one space more than your movement card says. It is the only way over a red wall. You decide when you see where the others have gone: the spaces it opens have a dashed edge." },
  "extra-tank": { name: "Extra Tank", text: "You need not refuel. It opens by itself when you pass the station for the last time.", when: "auto", use: "By itself", more: "You need not stop at the station at all. The spare tank opens when you pass the station for the last time. If you refuel anyway, it stays unused." },
  shield: { name: "Deflector Shield", text: "Gravity Well never works on you. Once, when you are blocked, push on by up to two spaces.", when: "turn", use: "On your turn, when blocked", more: "Once, when you are blocked, push on by up to two spaces, if there is room. And as long as you have it, Gravity Well does not work on you." },
  slipstream: { name: "Slipstream", text: "Fly two spaces more, if a ship is one or two spaces ahead in your lane when you choose.", when: "pick", use: "With your move", more: "Fly two spaces more. A ship must be one or two spaces ahead of you in your lane when you choose your card. It may be gone by the time you fly." },
  brake: { name: "Emergency Brake", text: "Fly one space less than your movement card says, on your turn.", when: "turn", use: "On your turn", more: "Fly one space less than your movement card says; with a 1 you stand still, and the movement card and the brake are both spent. Good when the space you wanted is taken, or to stop exactly where you like. You decide when you see where the others have gone." },
  "early-ignition": { name: "Early Ignition", text: "In the next round you move first, whatever your position.", when: "pick", use: "With your move", more: "Fly your movement card as usual. In the next round you move first, whatever your position, so nobody has taken your space yet. If several ships did it, they go first in race order. It helps most in a crowd, like right after the start." },
  "computer-reset": { name: "Computer Reset", text: "Draw three other movement cards. Your lowest old one is out for good, the others go back.", when: "reset", use: "Before you choose your move", more: "Change your whole hand: you draw as many other movement cards from your pile. Your lowest old one is gone for good, the others go back into the pile. You have one card less for the race then, but better ones." },
};
/** With new modifiers for used ones the spare tank opens at the next pass, not at the last (E-272). `replenish`: is that on? */
export const modInfo = (mod, replenish) => (mod === "extra-tank" && replenish ? { ...MODS[mod], text: "You need not refuel. It opens by itself the next time you fly past the station.", more: "You need not stop at the station at all. The spare tank opens the next time you fly past the station, and when the round is over you get another modifier." } : MODS[mod]);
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
  ["Modifiers", { off: "none", dealt: "dealt", pick: "own choice" }[v.start.mods] + (v.start.mods === "off" ? "" : v.start.replenish ? ", replenished" : ", one use")],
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
