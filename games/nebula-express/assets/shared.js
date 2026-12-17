// Nebula Express: what the board and the phone share (E-122): the aliens' names and traits as players read them (kept
// equal to engine/core.ts by tests/nebula-express.test.ts), the events in words with the stars they mention, the star
// glyphs (a colour and a shape for each kind, never colour alone), and star names with their cluster.

export const KIND_NAME = { blue: "Ice", yellow: "Sun", red: "Ember", green: "Garden" };
export const KIND_FILL = { blue: "#5BC0FF", yellow: "#FFD93D", red: "#FF6B6B", green: "#6BE38A" };

/** The 16 species in the order of engine/core.ts SPECIES: name, a tint for their face, and their trait in words. */
export const SPECIES_INFO = [
  { name: "The Blorbs", tint: "#5FE3C0", traitShort: "Group", trait: "Group: 2 cabins, fare ×2" },
  { name: "Zippa", tint: "#FFE45C", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
  { name: "Glimmerine", tint: "#B7E3FF", traitShort: "Loves Ice", trait: "Loves Ice stars: +1 Smile each" },
  { name: "Sir Rumblebelly", tint: "#FFB38A", traitShort: "Big tipper", trait: "Big tipper: +3¢" },
  { name: "Captain Wobble", tint: "#B79CFF", traitShort: "Avoids Ember", trait: "Avoids Ember stars: +2 Smiles" },
  { name: "Nana Nebula", tint: "#FFC6E6", traitShort: "Sightseer", trait: "Sightseer: past a sight, +3 Smiles" },
  { name: "Moxxi", tint: "#E879C8", traitShort: "Shy", trait: "Shy: only your own lanes, +3 Smiles" },
  { name: "Fizzwick", tint: "#FFF3A6", traitShort: "Loves Sun", trait: "Loves Sun stars: +1 Smile each" },
  { name: "Grubbins", tint: "#9BE07A", traitShort: "Loves Garden", trait: "Loves Garden stars: +1 Smile each" },
  { name: "Kai Cinder", tint: "#FF9F43", traitShort: "Loves Ember", trait: "Loves Ember stars: +1 Smile each" },
  { name: "Dr. Quasar", tint: "#C9D3E0", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
  { name: "Lulu Lumen", tint: "#FFD6F0", traitShort: "Thrill-seeker", trait: "Thrill-seeker: a hyperlane, +3 Smiles" },
  { name: "Bonk", tint: "#C8C2B8", traitShort: "Penny-pincher", trait: "Penny-pincher: no tolls, +2 Smiles" },
  { name: "Queen Zyx", tint: "#9D6BF0", traitShort: "Big tipper", trait: "Big tipper: +4¢" },
  { name: "The Honkettes", tint: "#FFF6E0", traitShort: "Group", trait: "Group: 2 cabins, fare ×2" },
  { name: "Squidge", tint: "#8FE3E0", traitShort: "Easygoing", trait: "Easygoing: +1 Smile" },
];

/** The species' ids (engine/core.ts SPECIES), the file names of their portraits: assets/alien-<id>.webp (phase 2). */
export const SPECIES_ID = ["blorbs", "zippa", "glimmerine", "rumblebelly", "wobble", "nana", "moxxi", "fizzwick", "grubbins", "kai", "quasar", "lulu", "bonk", "zyx", "honkettes", "squidge"];

export const MODULE_INFO = {
  cabin: { name: "Extra cabin", text: "Fly carries 3 cabins instead of 2." },
  warp: { name: "Warp drive", text: "Once per Fly, one passenger may jump one unclaimed lane (pay its length)." },
  lounge: { name: "Lounge", text: "+1 Smile for every passenger you deliver." },
  office: { name: "Ticket office", text: "Hold up to 7 passengers; Recruit takes 3." },
  pass: { name: "Toll pass", text: "You pay no tolls; the bank pays the owners." },
  drone: { name: "Construction drone", text: "Build claims up to 3 lanes." },
  sails: { name: "Solar sails", text: "+1¢ more income every round." },
  shield: { name: "Comet shield", text: "Comets and Nebula surcharges don't touch you." },
};

export const starName = (m, i) => m.stars[i]?.n ?? "?";
export const clusterOf = (m, i) => m.clusters[m.stars[i]?.k]?.name ?? "";
export const starLabel = (m, i) => starName(m, i);

/** The stars an event mentions (to highlight them). */
export function eventStars(m, ev) {
  if (!ev) return [];
  if (ev.kind === "comet") return [...m.lanes[ev.lane].slice(0, 2)];
  if (ev.kind === "festival") return [ev.star];
  if (ev.kind === "wormhole") return [ev.a, ev.b];
  return [];
}

/** An event in words: its title and what it does, naming its stars. */
export function describeEvent(m, ev) {
  const s = (i) => starName(m, i);
  switch (ev?.kind) {
    case "comet": {
      const [a, b] = m.lanes[ev.lane];
      return { title: "Comet!", text: `The lane ${s(a)}–${s(b)} is closed.`, stars: [a, b] };
    }
    case "nebula":
      return { title: "Nebula", text: `${m.clusters[ev.cluster].name}: lanes cost 1¢ more, tolls double.`, stars: [] };
    case "festival":
      return { title: `Festival at ${s(ev.star)}`, text: `Fares to or from ${s(ev.star)} (${clusterOf(m, ev.star)}) double.`, stars: [ev.star] };
    case "boom":
      return { title: "Tourist boom", text: "Recruit takes one more passenger.", stars: [] };
    case "subsidy":
      return { title: "Subsidy day", text: "Every company gets 2¢.", stars: [] };
    case "holiday":
      return { title: "Toll holiday", text: "No tolls are paid.", stars: [] };
    case "sale":
      return { title: "Shipyard sale", text: "Modules cost 1¢ less.", stars: [] };
    case "wormhole":
      return { title: "Wormhole", text: `${s(ev.a)} and ${s(ev.b)} are joined for a round: free to fly.`, stars: [ev.a, ev.b] };
    case "flare":
      return { title: "Solar flare", text: "No route may pass through a Sun star.", stars: [] };
    case "lucky":
      return { title: "Lucky stars", text: "The company with the fewest Smiles gets 2¢.", stars: [] };
    case "rush":
      return { title: "Rush hour", text: "Fly carries one more cabin.", stars: [] };
    default:
      return { title: "Calm skies", text: "Nothing special.", stars: [] };
  }
}

/** A star's glyph at the origin: Ice a sparkle, Sun a disc with rays, Ember a ringed giant, Garden a planet with a leaf. */
export function kindGlyph(kind, r = 13) {
  const f = KIND_FILL[kind], o = `stroke="#1F1A3D" stroke-width="${Math.max(2, r * 0.22)}" stroke-linejoin="round"`;
  if (kind === "blue") {
    const k = r * 1.35, w = r * 0.42;
    return `<path d="M0,${-k} Q${w},${-w} ${k},0 Q${w},${w} 0,${k} Q${-w},${w} ${-k},0 Q${-w},${-w} 0,${-k}Z" fill="${f}" ${o}/>`;
  }
  if (kind === "yellow") {
    let rays = "";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      rays += `<line x1="${(Math.cos(a) * r * 1.05).toFixed(1)}" y1="${(Math.sin(a) * r * 1.05).toFixed(1)}" x2="${(Math.cos(a) * r * 1.5).toFixed(1)}" y2="${(Math.sin(a) * r * 1.5).toFixed(1)}" stroke="#1F1A3D" stroke-width="${Math.max(2, r * 0.22)}" stroke-linecap="round"/>`;
    }
    return `${rays}<circle r="${r * 0.9}" fill="${f}" ${o}/>`;
  }
  if (kind === "red") return `<ellipse rx="${r * 1.55}" ry="${r * 0.5}" fill="none" stroke="#1F1A3D" stroke-width="${r * 0.38}"/><ellipse rx="${r * 1.55}" ry="${r * 0.5}" fill="none" stroke="#FFF6E0" stroke-width="${r * 0.15}"/><circle r="${r}" fill="${f}" ${o}/>`;
  return `<circle r="${r}" fill="${f}" ${o}/><path d="M${-r * 0.1},${-r * 0.85} q${r * 0.9},${-r * 0.9} ${r * 1.2},${-r * 0.15} q${-r * 0.6},${r * 0.55} ${-r * 1.2},${r * 0.15}Z" fill="#3fbf6a" stroke="#1F1A3D" stroke-width="${Math.max(1.5, r * 0.18)}"/>`;
}
