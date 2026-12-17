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

/** Who each species is (the design's cast, section 7): what they look like and their manner, for the passenger's card. */
export const SPECIES_ABOUT = [
  { looks: "A family of three mint jelly blobs, a big parent and two tiny kids, with a suitcase full of stickers.", manner: "Loud, happy, everywhere at once." },
  { looks: "A slim lemon lizard courier in aviator goggles and a flying scarf, checking her wrist watch.", manner: "Always late, never sorry." },
  { looks: "A round, see-through ice-blue jellyfish with a snowflake brooch and a little sun hat.", manner: "Dreamy, and loves the cold." },
  { looks: "A round rosy mole tycoon with a monocle, a tiny top hat, a striped waistcoat and a gold coin.", manner: "A generous show-off." },
  { looks: "A lavender octopus in a retired captain's cap, with a bushy moustache and a bubble pipe.", manner: "Fussy, and hates hot stars." },
  { looks: "A fluffy pink-lilac cloud grandmother with round glasses, knitting starlight, a camera at hand.", manner: "Wants to see everything." },
  { looks: "A small magenta space cat with three green eyes, big purple headphones and a starry jacket.", manner: "Shy: only trusts you." },
  { looks: "A scientist made of fizzing lemon soda bubbles, in lab goggles, with a test tube.", manner: "Excitable, and loves sunshine." },
  { looks: "A chubby green caterpillar foodie with a napkin, a fork and rosy cheeks.", manner: "Always hungry for gardens." },
  { looks: "A tangerine fire salamander with flame hair, sunglasses and a tiny surfboard.", manner: "Chill, and loves the heat." },
  { looks: "A prim little round robot professor with a bow tie, one antenna and a clipboard.", manner: "Punctual to the second." },
  { looks: "A glowing firefly with a heart-shaped glow and a selfie stick.", manner: "Wants a thrilling ride." },
  { looks: "A tiny grey rock golem with a huge backpack and a map.", manner: "Counts every coin." },
  { looks: "A regal violet insect queen with a small crown and a lace collar.", manner: "Gracious, and tips royally." },
  { looks: "A three-headed cream goose choir in matching bow ties, singing.", manner: "Always together, always singing." },
  { looks: "A sleepy pale-teal sloth-squid with a travel pillow and a mug.", manner: "Goes wherever you go." },
];

/** The sights' pictures: assets/sight-<file>.webp (the board shows them by their star; the phone explains them). */
export const SIGHT_FILE = { "Cosmic Café": "cafe", "Crystal Geysers": "geysers", "Moon Zoo": "zoo", "Rainbow Falls": "falls", "Star Fair": "fair" };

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

/**
 * Where the board draws the seat plates (Klaus, E-127): nearer the table's edges than the platform's places (centres 92 px
 * from the edge), halving the gap between a plate and its edge. Along the edge nothing moves.
 */
export const PLATE_INSET = 71;
export function platePositions(pos) {
  return (pos ?? []).map((p) => {
    if (!p) return p;
    const q = { ...p };
    if (p.edge === "south") q.y = 1080 - PLATE_INSET;
    else if (p.edge === "north") q.y = PLATE_INSET;
    else if (p.edge === "east") q.x = 1920 - PLATE_INSET;
    else if (p.edge === "west") q.x = PLATE_INSET;
    return q;
  });
}
