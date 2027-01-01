// The passengers and the ship's modules: for the rules (engine/core.ts) and for what the board and the phone say (shared.js).

/** The 45 passengers (design section 7; E-129 added 29, some of a family, some new), each with a tint for its face and one trait. The cards keep
 *  the index, so the order stays. */
export const SPECIES = [
  { id: "blorbs", name: "The Blorbs", tint: "#5FE3C0", trait: { t: "group" } },
  { id: "zippa", name: "Zippa", tint: "#FFE45C", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "glimmerine", name: "Glimmerine", tint: "#B7E3FF", trait: { t: "loves", kind: "blue", each: 1 } },
  { id: "rumblebelly", name: "Sir Rumblebelly", tint: "#FFB38A", trait: { t: "tipper", tip: 3 } },
  { id: "wobble", name: "Captain Wobble", tint: "#B79CFF", trait: { t: "avoids", kind: "red", bonus: 2 } },
  { id: "nana", name: "Nana Nebula", tint: "#FFC6E6", trait: { t: "sight", bonus: 3 } },
  { id: "moxxi", name: "Moxxi", tint: "#E879C8", trait: { t: "shy", bonus: 3 } },
  { id: "fizzwick", name: "Fizzwick", tint: "#FFF3A6", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "grubbins", name: "Grubbins", tint: "#9BE07A", trait: { t: "loves", kind: "green", each: 1 } },
  { id: "kai", name: "Kai Cinder", tint: "#FF9F43", trait: { t: "loves", kind: "red", each: 1 } },
  { id: "quasar", name: "Dr. Quasar", tint: "#C9D3E0", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "lulu", name: "Lulu Lumen", tint: "#FFD6F0", trait: { t: "thrill", bonus: 3 } },
  { id: "bonk", name: "Bonk", tint: "#C8C2B8", trait: { t: "penny", bonus: 2 } },
  { id: "zyx", name: "Queen Zyx", tint: "#9D6BF0", trait: { t: "tipper", tip: 4 } },
  { id: "honkettes", name: "The Honkettes", tint: "#FFF6E0", trait: { t: "group" } },
  { id: "squidge", name: "Squidge", tint: "#8FE3E0", trait: { t: "easy", bonus: 1 } },
  // E-129: 29 more, so that no passenger is ever twice in play at once (8 × 5 in hand, 4 at the Spaceport, 1 drawn).
  { id: "glorps", name: "The Glorps", tint: "#FFB38A", trait: { t: "group" } },
  { id: "zappo", name: "Zappo", tint: "#FFE45C", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "frostine", name: "Frostine", tint: "#C9B8FF", trait: { t: "collector", bonus: 3 } },
  { id: "dimple", name: "Duchess Dimple", tint: "#FFC6E6", trait: { t: "tipper", tip: 3 } },
  { id: "blip", name: "Bosun Blip", tint: "#8FC8FF", trait: { t: "avoids", kind: "blue", bonus: 2 } },
  { id: "cumulo", name: "Grandpa Cumulo", tint: "#D6E0FF", trait: { t: "sight", bonus: 3 } },
  { id: "pixxi", name: "Pixxi", tint: "#B79CFF", trait: { t: "shy", bonus: 3 } },
  { id: "fizzlette", name: "Fizzlette", tint: "#FFC6E6", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "nibbleton", name: "Nibbleton", tint: "#FFB067", trait: { t: "loves", kind: "green", each: 1 } },
  { id: "sizzle", name: "Sizzle", tint: "#FF7A5C", trait: { t: "loves", kind: "red", each: 1 } },
  { id: "dot", name: "Dot Quasar", tint: "#C9D3E0", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "glowbert", name: "Glowbert", tint: "#9BE07A", trait: { t: "thrill", bonus: 3 } },
  { id: "gravella", name: "Gravella", tint: "#C8C2B8", trait: { t: "penny", bonus: 2 } },
  { id: "zeeva", name: "Princess Zeeva", tint: "#E879C8", trait: { t: "tipper", tip: 4 } },
  { id: "honkadoodles", name: "The Honkadoodles", tint: "#C9B8FF", trait: { t: "chatter", each: 1 } },
  { id: "snoozle", name: "Snoozle", tint: "#FFC6E6", trait: { t: "homebody", bonus: 3 } },
  { id: "podlings", name: "The Podlings", tint: "#9BE07A", trait: { t: "chatter", each: 1 } },
  { id: "bluma", name: "Big Bluma", tint: "#4FC3FF", trait: { t: "loves", kind: "blue", each: 1 } },
  { id: "shellby", name: "Turbo Shellby", tint: "#9BE07A", trait: { t: "thrill", bonus: 3 } },
  { id: "prickla", name: "Prickla", tint: "#6BE38A", trait: { t: "loves", kind: "yellow", each: 1 } },
  { id: "trundle", name: "Trundle", tint: "#FFD3A0", trait: { t: "easy", bonus: 1 } },
  { id: "volta", name: "Volta", tint: "#FFE45C", trait: { t: "hurry", max: 3, bonus: 3 } },
  { id: "yorvi", name: "Yorvi", tint: "#E8F4FF", trait: { t: "avoids", kind: "yellow", bonus: 2 } },
  { id: "shroomella", name: "Shroomella", tint: "#FF9F9F", trait: { t: "shy", bonus: 3 } },
  { id: "puffington", name: "Baron Puffington", tint: "#FFD93D", trait: { t: "tipper", tip: 3 } },
  { id: "scrimpy", name: "Scrimpy", tint: "#FFB38A", trait: { t: "penny", bonus: 2 } },
  { id: "peeka", name: "Peeka", tint: "#B79CFF", trait: { t: "sight", bonus: 3 } },
  { id: "fluffpuffs", name: "The Fluffpuffs", tint: "#FFF6E0", trait: { t: "group" } },
  { id: "whizz", name: "Whizz", tint: "#5FE3C0", trait: { t: "hurry", max: 3, bonus: 3 } },
];
/** The four kinds of star. */
export const KIND_NAME = { blue: "Ice", yellow: "Sun", red: "Ember", green: "Garden" };
/** A trait in words. */
export function traitText(tr) {
  switch (tr.t) {
    case "easy": return `Easygoing: +${tr.bonus} Smile`;
    case "group": return "Group: 2 cabins, fare ×2";
    case "hurry": return `In a hurry: at most ${tr.max} lanes, +${tr.bonus} Smiles`;
    case "loves": return `Loves ${KIND_NAME[tr.kind]} stars: +${tr.each} Smile each`;
    case "avoids": return `Avoids ${KIND_NAME[tr.kind]} stars: +${tr.bonus} Smiles`;
    case "sight": return `Sightseer: past a sight, +${tr.bonus} Smiles`;
    case "shy": return `Shy: only your own lanes, +${tr.bonus} Smiles`;
    case "thrill": return `Thrill-seeker: a hyperlane, +${tr.bonus} Smiles`;
    case "penny": return `Penny-pincher: no tolls, +${tr.bonus} Smiles`;
    case "tipper": return `Big tipper: +${tr.tip}¢`;
    case "homebody": return `Homebody: ends on your network, +${tr.bonus} Smiles`;
    case "chatter": return `Chatterbox: +${tr.each} Smile for each other passenger`;
    case "collector": return `Collector: three star kinds, +${tr.bonus} Smiles`;
  }
}
/** And in two words. */
export function traitShort(tr) {
  return { easy: "Easygoing", group: "Group", hurry: "In a hurry", loves: `Loves ${KIND_NAME[tr.kind]}`, avoids: `Avoids ${KIND_NAME[tr.kind]}`, sight: "Sightseer", shy: "Shy", thrill: "Thrill-seeker", penny: "Penny-pincher", tipper: "Big tipper", homebody: "Homebody", chatter: "Chatterbox", collector: "Collector" }[tr.t];
}

/** The ship's modules. */
export const MODULES = {
  cabin: { name: "Extra cabin", cost: 3, text: "Fly carries 3 cabins instead of 2." },
  warp: { name: "Warp drive", cost: 4, text: "Once per Fly, one passenger may jump one unclaimed lane (pay its length)." },
  lounge: { name: "Lounge", cost: 4, text: "+1 Smile for every passenger you deliver." },
  office: { name: "Ticket office", cost: 3, text: "Hold up to 7 passengers; Recruit takes 3." },
  pass: { name: "Toll pass", cost: 4, text: "You pay no tolls; the bank pays the owners." },
  drone: { name: "Construction drone", cost: 4, text: "Build claims up to 3 lanes." },
  sails: { name: "Solar sails", cost: 3, text: "+1¢ more income every round." },
  shield: { name: "Comet shield", cost: 2, text: "Comets and Nebula surcharges don't touch you." },
};
