// Nebula Express: what the board and the phone share (E-122): the aliens' names and traits as players read them (kept
// equal to engine/core.ts by tests/nebula-express.test.ts), the events in words with the stars they mention, the star
// glyphs (a colour and a shape for each kind, never colour alone), and star names with their cluster.

export const KIND_NAME = { blue: "Ice", yellow: "Sun", red: "Ember", green: "Garden" };
export const KIND_FILL = { blue: "#5BC0FF", yellow: "#FFD93D", red: "#FF6B6B", green: "#6BE38A" };

/** The 45 passengers in the order of engine/core.ts SPECIES: name, a tint for their face, and their trait in words. */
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
  { name: "The Glorps", tint: "#FFB38A", traitShort: "Group", trait: "Group: 2 cabins, fare ×2" },
  { name: "Zappo", tint: "#FFE45C", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
  { name: "Frostine", tint: "#C9B8FF", traitShort: "Collector", trait: "Collector: three star kinds, +3 Smiles" },
  { name: "Duchess Dimple", tint: "#FFC6E6", traitShort: "Big tipper", trait: "Big tipper: +3¢" },
  { name: "Bosun Blip", tint: "#8FC8FF", traitShort: "Avoids Ice", trait: "Avoids Ice stars: +2 Smiles" },
  { name: "Grandpa Cumulo", tint: "#D6E0FF", traitShort: "Sightseer", trait: "Sightseer: past a sight, +3 Smiles" },
  { name: "Pixxi", tint: "#B79CFF", traitShort: "Shy", trait: "Shy: only your own lanes, +3 Smiles" },
  { name: "Fizzlette", tint: "#FFC6E6", traitShort: "Loves Sun", trait: "Loves Sun stars: +1 Smile each" },
  { name: "Nibbleton", tint: "#FFB067", traitShort: "Loves Garden", trait: "Loves Garden stars: +1 Smile each" },
  { name: "Sizzle", tint: "#FF7A5C", traitShort: "Loves Ember", trait: "Loves Ember stars: +1 Smile each" },
  { name: "Dot Quasar", tint: "#C9D3E0", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
  { name: "Glowbert", tint: "#9BE07A", traitShort: "Thrill-seeker", trait: "Thrill-seeker: a hyperlane, +3 Smiles" },
  { name: "Gravella", tint: "#C8C2B8", traitShort: "Penny-pincher", trait: "Penny-pincher: no tolls, +2 Smiles" },
  { name: "Princess Zeeva", tint: "#E879C8", traitShort: "Big tipper", trait: "Big tipper: +4¢" },
  { name: "The Honkadoodles", tint: "#C9B8FF", traitShort: "Chatterbox", trait: "Chatterbox: +1 Smile for each other passenger" },
  { name: "Snoozle", tint: "#FFC6E6", traitShort: "Homebody", trait: "Homebody: ends on your network, +3 Smiles" },
  { name: "The Podlings", tint: "#9BE07A", traitShort: "Chatterbox", trait: "Chatterbox: +1 Smile for each other passenger" },
  { name: "Big Bluma", tint: "#4FC3FF", traitShort: "Loves Ice", trait: "Loves Ice stars: +1 Smile each" },
  { name: "Turbo Shellby", tint: "#9BE07A", traitShort: "Thrill-seeker", trait: "Thrill-seeker: a hyperlane, +3 Smiles" },
  { name: "Prickla", tint: "#6BE38A", traitShort: "Loves Sun", trait: "Loves Sun stars: +1 Smile each" },
  { name: "Trundle", tint: "#FFD3A0", traitShort: "Easygoing", trait: "Easygoing: +1 Smile" },
  { name: "Volta", tint: "#FFE45C", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
  { name: "Yorvi", tint: "#E8F4FF", traitShort: "Avoids Sun", trait: "Avoids Sun stars: +2 Smiles" },
  { name: "Shroomella", tint: "#FF9F9F", traitShort: "Shy", trait: "Shy: only your own lanes, +3 Smiles" },
  { name: "Baron Puffington", tint: "#FFD93D", traitShort: "Big tipper", trait: "Big tipper: +3¢" },
  { name: "Scrimpy", tint: "#FFB38A", traitShort: "Penny-pincher", trait: "Penny-pincher: no tolls, +2 Smiles" },
  { name: "Peeka", tint: "#B79CFF", traitShort: "Sightseer", trait: "Sightseer: past a sight, +3 Smiles" },
  { name: "The Fluffpuffs", tint: "#FFF6E0", traitShort: "Group", trait: "Group: 2 cabins, fare ×2" },
  { name: "Whizz", tint: "#5FE3C0", traitShort: "In a hurry", trait: "In a hurry: at most 3 lanes, +3 Smiles" },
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
  { looks: "A family of tangerine jelly blobs: a wobbly grandpa blob with a walking cane and two tiny twins in swim rings.", manner: "Three generations, one big holiday." },
  { looks: "A chubby sky-cyan lizard on roller skates, with a delivery satchel and a stopwatch.", manner: "Zippa's cousin: faster, and proud of it." },
  { looks: "A small see-through lavender jellyfish with long ribbon tentacles, sky-cyan earmuffs and a snow globe.", manner: "Glimmerine's niece; collects snowflakes." },
  { looks: "A lavender mole socialite with a pearl necklace, a feathered fan and a purse of coins.", manner: "Tips first, asks questions later." },
  { looks: "A tiny mint octopus sailor with a striped shirt and a spyglass.", manner: "Captain Wobble's nephew; finds Ice stars far too chilly." },
  { looks: "A fluffy sky-blue cloud grandpa with a bow tie, binoculars and a straw sun hat.", manner: "Nana's husband; has a photo of every sight." },
  { looks: "A small mint space cat with three eyes, a bobble hat and a huge scarf to hide in.", manner: "Moxxi's little sister, even shyer." },
  { looks: "A creature of fizzing pink soda bubbles with a straw and a little sun-shaped hair clip.", manner: "Fizzwick's apprentice; bubbles over in sunshine." },
  { looks: "A plump orange caterpillar chef with a tall chef's hat and a wooden spoon.", manner: "Grubbins' cousin; cooks with whatever grows." },
  { looks: "A little red fire salamander with a flame crest, a sweatband and a skateboard.", manner: "Kai's kid brother; the hotter the better." },
  { looks: "A small round pink robot with a propeller cap and a stopwatch.", manner: "Dr. Quasar's apprentice; counts down everything." },
  { looks: "A chubby tangerine firefly beetle with a glowing cyan lantern tail, a striped crash helmet and a ukulele.", manner: "Lulu's bandmate; plays loudest on the steep bits." },
  { looks: "A sandy-pink rock golem with a piggy bank and reading glasses.", manner: "Bonk's aunt; never pays a toll she can walk around." },
  { looks: "A teal insect princess with a tiara, a parasol and a lace collar.", manner: "Queen Zyx's daughter; just as generous." },
  { looks: "A three-headed lavender goose band with a drum, a trumpet and a tambourine.", manner: "The Honkettes' rival band; louder, not better." },
  { looks: "A sleepy pink sloth-squid with a sleep mask and a cosy blanket.", manner: "Squidge's twin; asleep before take-off." },
  { looks: "Three round green peas with faces, peeking out of one floating pea pod.", manner: "Share everything, even the window seat." },
  { looks: "A baby space whale in ocean blue, with a little propeller beanie and a water spout of stars.", manner: "Gentle, huge, happiest near ice." },
  { looks: "A mossy green tortoise with a crash helmet and racing goggles.", manner: "Slow on the ground, wild in the sky." },
  { looks: "A round cactus creature with a pink flower on top and a sun visor.", manner: "Soaks up every sunbeam." },
  { looks: "A slow, smiling snail with a teapot-shaped shell and a cup of tea.", manner: "Never in a rush; any route will do." },
  { looks: "A lemon electric eel creature with lightning-bolt fins and a sparking tail.", manner: "Can't sit still; wants to be there yesterday." },
  { looks: "A fluffy white snow yeti creature with blue horns, a long scarf and an ice lolly.", manner: "Melts at the thought of a Sun star." },
  { looks: "A small mushroom creature hiding under its big spotted cap.", manner: "Peeks out only for friends." },
  { looks: "A pufferfish aristocrat in a fishbowl helmet, with a top hat and a gold pocket watch.", manner: "Puffs up with pride, pays in gold." },
  { looks: "A tiny hamster-like critter with bulging cheeks full of coins and a coupon book.", manner: "Saves every cent for later." },
  { looks: "A violet creature with five curious eyestalks and a fold-out guidebook.", manner: "Five eyes, and none of them closed." },
  { looks: "A drifting bunch of tiny dandelion-puff creatures holding hands.", manner: "Wherever one floats, all float." },
  { looks: "A tiny round hummingbird alien with four wings, a ticket in its beak.", manner: "Arrives before the ticket's printed." },
];

/** The sights' pictures: assets/sight-<file>.webp (the board shows them by their star; the phone explains them). */
export const SIGHT_FILE = { "Cosmic Café": "cafe", "Crystal Geysers": "geysers", "Moon Zoo": "zoo", "Rainbow Falls": "falls", "Star Fair": "fair" };

/** The species' ids (engine/core.ts SPECIES), the file names of their portraits: assets/alien-<id>.webp (phase 2). */
export const SPECIES_ID = ["blorbs",  "zippa",  "glimmerine",  "rumblebelly",  "wobble",  "nana",  "moxxi",  "fizzwick",  "grubbins",  "kai",  "quasar",  "lulu",  "bonk",  "zyx",  "honkettes",  "squidge",  "glorps",  "zappo",  "frostine",  "dimple",  "blip",  "cumulo",  "pixxi",  "fizzlette",  "nibbleton",  "sizzle",  "dot",  "glowbert",  "gravella",  "zeeva",  "honkadoodles",  "snoozle",  "podlings",  "bluma",  "shellby",  "prickla",  "trundle",  "volta",  "yorvi",  "shroomella",  "puffington",  "scrimpy",  "peeka",  "fluffpuffs",  "whizz"];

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
/** A lane by its two stars, "Deneb–Rigel"; `esc` escapes the names for HTML. */
export const laneName = (m, id, esc) => `${esc(m.stars[m.lanes[id][0]].n)}–${esc(m.stars[m.lanes[id][1]].n)}`;
/** The lanes a company owns. */
export const lanesOf = (view, seat) => view.owner.flatMap((o, id) => (o === seat ? [id] : []));
/** A player's name: the table's, else the company's. */
export const playerName = (info, view, seat) => info?.players?.find((p) => p.seat === seat)?.name ?? view?.companies.find((c) => c.seat === seat)?.name ?? "";
/** A file in the game's assets folder. */
export const assetUrl = (ctx, p) => ctx.assetUrl?.(p) ?? `/games/nebula-express/assets/${p}`;

/** The stars an event mentions (to highlight them). */
export function eventStars(m, ev) {
  if (!ev) return [];
  if (ev.kind === "comet") return [...m.lanes[ev.lane].slice(0, 2)];
  if (ev.kind === "festival") return [ev.star];
  if (ev.kind === "wormhole") return [ev.a, ev.b];
  return [];
}

/** The last round (E-136): no next round comes, by the number of rounds or because the game ended early ("ending"). */
export const isLastRound = (view) => view.round >= view.rounds || view.phase === "ending";
/** The game is finished: the board shows the last round ("ending") or the final score is in ("over"). */
export const isFinished = (view) => view.phase === "ending" || view.phase === "over";
/** What the end brings (E-136), for the End of game card: "you serve" on a phone, "served" on the board. */
export const endText = (you) => `+1 Smile per 3¢ and per cluster ${you ? "you serve" : "served"}, −1 per passenger left. Most Smiles wins.`;

/** The Sun (yellow) stars: the ones a Solar flare closes. */
export const sunStars = (m) => m.stars.flatMap((st, i) => (st.c === "yellow" ? [i] : []));

/** An event in words: its title and what it does, naming its stars. */
export function describeEvent(m, ev) {
  const s = (i) => starName(m, i);
  switch (ev?.kind) {
    case "comet": {
      const [a, b] = m.lanes[ev.lane];
      return { title: "Comet!", text: `The lane ${s(a)}–${s(b)} is closed.` };
    }
    case "nebula":
      return { title: "Nebula", text: `${m.clusters[ev.cluster].name}: lanes cost 1¢ more, tolls double.` };
    case "festival":
      return { title: `Festival at ${s(ev.star)}`, text: `Fares to or from ${s(ev.star)} (${clusterOf(m, ev.star)}) double.` };
    case "boom":
      return { title: "Tourist boom", text: "Recruit takes one more passenger." };
    case "subsidy":
      return { title: "Subsidy day", text: "Every company gets 2¢." };
    case "holiday":
      return { title: "Toll holiday", text: "No tolls are paid." };
    case "sale":
      return { title: "Shipyard sale", text: "Modules cost 1¢ less." };
    case "wormhole":
      return { title: "Wormhole", text: `${s(ev.a)} and ${s(ev.b)} are joined for a round: free to fly.` };
    case "flare":
      return { title: "Solar flare", text: "No route may pass through a Sun star." };
    case "lucky":
      return { title: "Lucky stars", text: "The company with the fewest Smiles gets 2¢." };
    case "rush":
      return { title: "Rush hour", text: "Fly carries one more cabin." };
    default:
      return { title: "Calm skies", text: "Nothing special." };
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
 * from the edge), halving the gap between a plate and its edge; Klaus, E-138: 40 % less again (about 14 px). Along the
 * edge nothing moves.
 */
export const PLATE_INSET = 61;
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

/** A small seeded random stream (the light show's sequence; the same on every board). As Copper Pipes' geometry.js. */
export function stream(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The light show of a random first pick (E-133, Copper Pipes' drawSteps, E-101): the light jumps from plate to plate,
 * fast, slowing down after a second, and stops on the company drawn, by 2.3 s. Steps { seat, at (ms), final? }.
 */
export function drawSteps(draw, order) {
  const rnd = stream(draw.seed);
  const steps = [];
  let at = 0, gap = 70, last = -1;
  while (at < 1900) {
    let seat;
    do seat = order[Math.floor(rnd() * order.length)];
    while (order.length > 1 && seat === last);
    steps.push({ seat, at });
    last = seat;
    at += gap;
    if (at > 1000) gap *= 1.28; // slowing down
  }
  if (steps.at(-1).seat !== draw.seat) steps.push({ seat: draw.seat, at });
  steps.at(-1).final = true;
  return steps;
}

/**
 * A round's log entries (E-128, E-134: the same on the board and, expanded, on the phone): the event, then a line per
 * company and kind as they were carried out. { seat (null: the event or time), text (HTML), trip? { from, to, species } }.
 * `esc` escapes names for HTML; `face(trip)`, if given, is HTML put before a flown passenger's name (its portrait).
 */
export function logEntries(view, lg, m, nameOf, esc, face) {
  const out = [];
  const lane = (id) => laneName(m, id, esc);
  if (lg.event.kind !== "calm") out.push({ seat: null, text: esc(describeEvent(m, lg.event).title) });
  for (const st of lg.steps) {
    const line = (text, trip) => out.push({ seat: st.seat, text, ...(trip ? { trip } : {}) });
    if (st.kind === "fly") {
      if (!st.trips?.length) line("flew nobody");
      for (const t of st.trips ?? []) {
        const d = view.companies.find((c) => c.seat === st.seat)?.delivered.find((x) => x.id === t.card);
        const trip = d ? { from: d.from, to: d.to, species: d.species } : null;
        line(`flew ${trip && face ? face(trip) : ""}${esc(SPECIES_INFO[d?.species]?.name ?? "a passenger")} +${t.smiles}`, trip);
      }
    } else if (st.kind === "recruit") {
      line(recruitText(st));
      for (const t of recruitLost(st, nameOf, esc)) line(t);
    }
    else if (st.kind === "pass") line("passed +1¢");
    else if (st.kind === "build") {
      if (st.won?.length) line(`built ${st.won.map(lane).join(", ")}`);
      for (const id of st.lost ?? []) line(`lost ${lane(id)} to ${esc(nameOf(view.owner[id]))}`);
      if (!st.won?.length && !st.lost?.length) line("built nothing");
    } else if (st.kind === "refit") line(`fitted ${esc(MODULE_INFO[st.module]?.name ?? "a module")}`);
  }
  if (lg.timedOut?.length) out.push({ seat: null, text: `Time ran out for ${lg.timedOut.map((x) => esc(nameOf(x))).join(", ")}` });
  return out;
}
/** One log entry as a list item: the event plain, a company's line in its colour after its name. */
export function logItemHTML(e, esc, nameOf, color, text = e.text) {
  return e.seat === null ? `<li class="ev">${text}</li>` : `<li style="--c:${color(e.seat)}"><b>${esc(nameOf(e.seat))}</b> ${text}</li>`;
}

/**
 * Whether a passenger can be flown now (Klaus, E-137): it has a route (the one chosen, `index`) and its tolls are no
 * more than the credits on hand. The Fly tile's "k ready" and the Fly list use the same test. `index` null: any of its
 * routes (the Fly tile: the first route is the best, not the cheapest, and another one can be chosen on the Fly screen).
 */
export function flyable(h, credits, index = 0) {
  const n = h?.routes?.length ?? 0;
  if (!n) return false;
  if (index === null) return h.routes.some((r) => (r.cost ?? 0) <= credits);
  const r = h.routes[((index % n) + n) % n];
  return (r.cost ?? 0) <= credits;
}

/**
 * A passenger this company can never fly (Klaus, E-207): a trip needs one end to be a stop of the company's (its home,
 * or a star one of its lanes touches), and at both of this passenger's stars every lane is already another company's,
 * so neither can become one. `m` the map, `owner` each lane's company (-1 unclaimed), `home` the company's home star.
 */
export function stranded(m, owner, seat, home, from, to) {
  const open = (star) => star === home || m.lanes.some(([a, b], id) => (a === star || b === star) && (owner[id] === seat || owner[id] === -1));
  return !open(from) && !open(to);
}

/** A Recruit in the log (E-144): "recruited 2", "recruited 2, sent back 1", or only "sent back 1" (nobody taken). */
export function recruitText(st, { verb = ["recruited", "sent back"] } = {}) {
  const n = (st.took?.length ?? 0) + (st.blind ?? 0);
  return [n || !st.back ? `${verb[0]} ${n}` : "", st.back ? `${verb[1]} ${st.back}` : ""].filter(Boolean).join(", ");
}

/**
 * A Recruit's conflicts (E-206): each Spaceport passenger an earlier company took first ("lost Zippa to Bob"; a
 * passenger drawn blind came instead, when the deck had one), and the passengers it had room for but found none
 * ("found no passenger left"). `nameOf(seat)` names a company; `esc` escapes for HTML.
 */
export function recruitLost(st, nameOf, esc = (x) => x) {
  const out = (st.lostTo ?? []).map((x) => `lost ${esc(SPECIES_INFO[x.species]?.name ?? "a passenger")} to ${esc(nameOf(x.seat))}`);
  if (st.short) out.push(st.short === 1 ? "found no passenger left" : `found no passengers left for ${st.short}`);
  return out;
}

/** An AI player's share of the 2–6 s it takes to choose in a round (E-147): a hash of the round and the seat, 0…1. */
export function aiThinkShare(round, seat) {
  let h = (Math.imul(round + 1, 0x9e3779b1) ^ Math.imul(seat + 7, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---------- E-195: a star's cluster outline, its home species and its panel ----------

/**
 * A closed loop of points (x0, y0, x1, y1…: a cluster's outline from maps.js) as a smooth SVG path: a Catmull-Rom curve
 * through every point, as cubic Béziers.
 */
export function smoothPath(flat) {
  const p = [];
  for (let i = 0; i + 1 < flat.length; i += 2) p.push([flat[i], flat[i + 1]]);
  const n = p.length;
  if (n < 3) return "";
  const f = (v) => Math.round(v * 10) / 10;
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)},${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)},${f(c[1] - (e[1] - b[1]) / 6)} ${c[0]},${c[1]}`;
  }
  return `${d}Z`;
}

/** The stars a passenger (SPECIES index) calls home on this map (maps.js: a star's `h`); none: a wanderer here. */
export const homeStars = (m, species) => (m?.stars ?? []).flatMap((st, i) => (st.h && st.h === SPECIES_ID[species] ? [i] : []));
/** A passenger card's home line (Klaus, E-195): "Home: Vega", "Home: Vega, Rigel", or "A wanderer". */
export function homeText(m, species) {
  const h = homeStars(m, species);
  return h.length ? `Home: ${h.map((i) => m.stars[i].n).join(", ")}` : "A wanderer";
}
/** The species at home on a star (SPECIES index), or -1. */
export const homeOf = (m, star) => (m?.stars[star]?.h ? SPECIES_ID.indexOf(m.stars[star].h) : -1);

/** Why a passenger lives on this star, one light line by their wish (scripts/nebula-maps.ts chose the star by it). */
export function homeLore(m, star) {
  const sp = homeOf(m, star);
  if (sp < 0) return "";
  const st = m.stars[star], name = SPECIES_INFO[sp].name, w = SPECIES_INFO[sp].traitShort;
  const kind = KIND_NAME[st.c];
  const sight = m.sights.find((x) => x.star === star)?.name;
  if (w.startsWith("Loves")) return `${name} hatched in ${kind} light and has loved it ever since.`;
  if (w.startsWith("Avoids")) return `${name} grew up here, a safe way from any ${w.slice(7)} star.`;
  if (w === "Sightseer") return `${name} grew up beside the ${sight ?? "sights"} and still takes photos of it.`;
  if (w === "Homebody") return `${name} has never liked to stray far from ${st.n}.`;
  if (w === "Thrill-seeker") return `${name} learnt to fly on the hyperlane from here.`;
  if (w === "In a hurry") return `${name} was born on this busy crossroads, already late.`;
  if (w === "Group" || w === "Chatterbox") return `${name} and the whole noisy family live here.`;
  if (w === "Collector") return `${name} collects the many kinds of star round here.`;
  if (w === "Shy") return `${name} likes this quiet corner of the sky.`;
  if (w === "Big tipper") return `${name} keeps a grand old house on ${st.n}.`;
  if (w === "Easygoing") return `${name} lazes in the gardens of ${st.n}.`;
  return `${name} lives here.`;
}

/**
 * Everything the board's star panel shows (Klaus, E-195), from the public view only: the star, its cluster, sights,
 * lanes and who owns them, its travels (delivered trips that started, ended or passed through here), the Spaceport's
 * passengers waiting here or wanting to come here, the passengers delivered from and to here, the companies at home
 * here, and its home species. Passengers in a hand are secret and not counted.
 */
export function starInfo(m, view, star) {
  const st = m?.stars[star];
  if (!st) return null;
  const delivered = (view?.companies ?? []).flatMap((c) => c.delivered ?? []);
  const port = (view?.port ?? []).filter(Boolean);
  const ev = view?.event ?? {};
  const lanes = m.lanes.flatMap(([a, b, len], id) => {
    if (a !== star && b !== star) return [];
    const o = view?.owner?.[id] ?? -1;
    return [{ id, to: a === star ? b : a, len, owner: o >= 0 ? o : null, comet: ev.kind === "comet" && ev.lane === id }];
  }).sort((x, y) => m.stars[x.to].n.localeCompare(m.stars[y.to].n));
  const worm = ev.kind === "wormhole" && (ev.a === star || ev.b === star) ? (ev.a === star ? ev.b : ev.a) : null;
  const started = delivered.filter((d) => d.from === star).length, ended = delivered.filter((d) => d.to === star).length;
  const through = view?.through?.[star] ?? 0;
  const home = homeOf(m, star);
  return {
    star,
    name: st.n,
    kind: st.c,
    kindName: KIND_NAME[st.c],
    cluster: { index: st.k, name: m.clusters[st.k]?.name ?? "", tint: m.clusters[st.k]?.tint ?? "#FFF6E0" },
    sights: m.sights.filter((x) => x.star === star).map((x) => x.name),
    homes: (view?.companies ?? []).filter((c) => c.home === star).map((c) => c.seat),
    lanes,
    wormhole: worm,
    travels: { total: started + ended + through, started, ended, through },
    waiting: port.filter((p) => p.from === star).map((p) => p.species),
    wanting: port.filter((p) => p.to === star).map((p) => p.species),
    departed: started,
    arrived: ended,
    species: home >= 0 ? { index: home, name: SPECIES_INFO[home].name, lore: homeLore(m, star), waiting: port.some((p) => p.species === home && p.from === star), delivered: delivered.some((d) => d.species === home && d.to === star) } : null,
  };
}
