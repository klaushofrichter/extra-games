// What the board and the phone draw alike: the ship, the movement cards and the modifier cards. Plain shapes for now.
export const MODS = {
  afterburner: { name: "Afterburner", text: "Fly one space more than your card says.", when: "pick", icon: '<path d="M20 26h22l14-10v28L42 34H20z"/><path class="hot" d="M18 16L6 30l12 14 8-14z"/>' },
  "gravity-well": { name: "Gravity Well", text: "Take one space from the leader's move and add it to yours.", when: "pick", icon: '<circle cx="30" cy="30" r="7"/><path class="ring" d="M30 10a20 20 0 1 1-20 20M30 18a12 12 0 1 0 12 12"/>' },
  "hyper-jump": { name: "Hyper Jump", text: "Jump over one ship on your way. Its space counts.", when: "pick", icon: '<path class="ring" d="M6 42Q30 2 54 40"/><path d="M56 46l-14-5 12-9z"/><circle cx="30" cy="42" r="6"/>' },
  sidestep: { name: "Sidestep", text: "Slip one lane to the side, then fly one space more than your card.", when: "turn", icon: '<path class="ring" d="M16 50V34q0-8 8-8h12q8 0 8-8V14"/><path d="M44 4l9 14H35z"/>' },
  "extra-tank": { name: "Extra Tank", text: "You need not refuel. It opens by itself when you pass the station for the last time.", when: "auto", icon: '<rect x="18" y="14" width="24" height="38" rx="5"/><path d="M25 14V7h10v7z"/><path class="hot" d="M30 24l-6 12h5l-1 9 8-13h-5z"/>' },
  reboot: { name: "System Reboot", text: "Throw one card away and draw a new one, before you choose.", when: "swap", icon: '<path class="ring" d="M48 22A20 20 0 1 0 50 34"/><path d="M52 10v16H37z"/>' },
  shield: { name: "Deflector Shield", text: "Gravity Well never works on you. Once, when you are blocked, push on as far as the track is free.", when: "turn", icon: '<path d="M30 6l20 7v16q0 16-20 25Q10 45 10 29V13z"/>' },
  slipstream: { name: "Slipstream", text: "Fly two spaces more, if a ship is one or two spaces ahead in your lane when you choose.", when: "pick", icon: '<path class="ring" d="M6 18h26M6 30h34M6 42h26"/><path d="M38 16l18 14-18 14z"/>' },
  brake: { name: "Emergency Brake", text: "Fly one space less than your card says, on your turn.", when: "turn", icon: '<path d="M30 6l22 13v23L30 55 8 42V19z"/><path class="cut" d="M18 30h24"/>' },
};
export const modIcon = (m) => `<svg class="ob-icon" viewBox="0 0 60 60" aria-hidden="true">${MODS[m]?.icon ?? ""}</svg>`;
export const backHTML = '<div class="ob-card back"><i></i></div>';
export const moveHTML = (n) => `<div class="ob-card move"><b>${n || 1}</b><span>${n ? "MOVE" : "THRUSTERS"}</span></div>`;
export const modHTML = (m) => `<div class="ob-card mod">${modIcon(m)}<span>${MODS[m]?.name ?? ""}</span></div>`;
/** A racer, nose to the right, about 76 × 50 units around 0,0, in the player's colour (`currentColor`). */
export const shipSVG = '<path class="flame" d="M-30-7L-40-10v20l10-3z"/><path class="hull" d="M-6-7L-24-25h-8l5 19v12l-5 19h8L-6 7z"/><path class="paint" d="M-9-9l-14-14h-5l4 15zM-9 9l-14 14h-5l4-15z"/><path class="metal" d="M36 0L14-7l-41-1-4 4v8l4 4 41-1z"/><path class="paint" d="M20-5h-42v10h42l8-5z"/><path class="glass" d="M15 0L6-4l-10 1v6L6 4z"/>';
export const pumpSVG = '<svg class="ob-pump" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 22V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v18M2 22h15M7 6h5v5H7zM15 12h2v5a2 2 0 0 0 4 0V8l-4-4"/></svg>';
export const fuelHTML = (g, done) => `<div class="ob-fuel${g < 0.25 ? " low" : ""}" title="Fuel">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.ceil(g * 10 - 0.001) ? "on" : ""}"></i>`).join("")}</div><div class="ob-tank ${done ? "done" : ""}" title="${done ? "Refueled" : "Not refueled yet"}">${pumpSVG}</div>`;
