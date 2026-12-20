# Nebula Express: design

A design for a new original game for Game Table, for 2 to 8 players: passenger liners in a cheerful comic galaxy.
Nothing of it is built yet; this document is what the game will be built from (decision E-121). Pictures:
`docs/nebula-express/` (mockups and map schematics, drawn from the draft data) and `docs/nebula-express/concept/`
(concept art made with Higgsfield).

![Concept art: a chubby passenger liner full of waving aliens zooms through a pastel nebula](nebula-express/concept/title.webp)

Contents: [1 Pitch](#1-pitch-and-goals) · [2 Rules](#2-rules) · [3 Settings](#3-game-settings-and-ai-options) ·
[4 Maps](#4-maps) · [5 Board](#5-the-board) · [6 Phone](#6-the-phone) · [7 Art](#7-art) · [8 Sound](#8-sound) ·
[9 AI](#9-ai-players) · [10 Technical plan](#10-technical-plan) · [11 Answers and later](#11-klauss-answers-and-later-variants)

## 1. Pitch and goals

*You run a small passenger line in a friendly galaxy. Aliens want to travel: a family of jelly blobs to the Moon Zoo,
a lizard courier who is always late, a jellyfish lady who only likes icy stars. Claim space lanes between the stars,
pick up passengers, and fly them where they want to go. Every lane you claim stays yours, and anyone who flies
through it pays you a toll.*

Each round, every player secretly chooses one order on their phone at the same time: **Build** lanes, **Fly**
passengers, **Recruit** passengers or **Refit** the ship. When everyone is ready, the board shows all the orders at
once and carries them out one company after another, in an order that moves one seat on every round, with liners
flying (a liner shows only while it flies; it has no place on the map between flights), tolls clinking and beams of new lanes. After 10, 14, 18, 24 or 32 rounds (or when the last lane is taken) the company
with the most **Smiles** (the game's points: happy passengers) wins.

**Goals**

- A game made for the table: the board is the star map everyone leans over, the phone is your hand of secret
  passengers. 2 to 8 players, about 20 to 40 minutes, the same length whatever the number of players, because
  everyone chooses at once.
- Interaction without meanness: lanes are shared for a toll, so a rival's network can be your shortcut; clashes over
  a lane or a passenger are settled by a rule you can see on the board.
- As customised and consistent as Copper Pipes (E-085 to E-120): its own look, sounds, animations, AI players with
  characters and levels, a simulation tool, awards, and a board that reads from every edge of the table.
- Cheerful: bright candy colours on a deep but friendly violet-blue, comic aliens, nothing dark or threatening.

**What makes it different from published route games.** Nebula Express uses only the genre's general mechanics
(claiming connections on a map, secret destination cards, delivering for points). It copies no game's names, rules
text, art, card set or structure. In particular:

| Published route games often have | Nebula Express has instead |
| --- | --- |
| Turns one after another; on a turn a player draws, claims or scores | **Simultaneous secret orders** each round, revealed together and carried out in a moving order; clashes have a visible rule |
| A claimed route blocks everyone else | **Shared lanes with tolls**: anyone may fly any lane; the owner earns a toll |
| Routes bought by matching card colours | Lanes bought with **credits** (¢) earned from tips, tolls and income; cards are passengers, not currency |
| Destination tickets scored once at the end, pass or fail | **Passengers delivered during the game**, each a character with a trait (group, in a hurry, loves ice stars, shy…) that changes how to fly them |
| A row of town cards that must be adjacent, houses placed by region, a carriage ladder, officials that bend rules | **None of these**: no card row to extend, no region houses, no ladder; **ship modules** are free choices (3 of 8), and **space events** are announced a round ahead |
| One fixed map | **Three maps** with different shapes, chosen in the settings |

## 2. Rules

### Components (all digital)

- **The star map**: stars of four kinds, each a colour *and* a shape (never colour alone): **Ice** (blue sparkle),
  **Sun** (yellow disc with rays), **Ember** (red giant with a ring), **Garden** (green planet with a leaf). Stars sit
  in named **clusters** (a tinted nebula behind them). A few stars carry a **sight** (a little flag: the Cosmic Café,
  the Moon Zoo…). Each seat has a **home star** near its edge.
- **Lanes** join neighbouring stars. A lane has a **length** of 1, 2 or 3 (a 3 is a *hyperlane*): it costs that many
  credits to claim and counts that many jumps for a trip's distance.
- **Companies**: one per player, in the player's colour (the lobby's choice, `playerColor`). A company has **Smiles** (its
  points), credits (¢), up to three **modules**, its claimed lanes, its secret **passengers** (on the phone) and the
  passengers it has delivered (shown on the board at its seat plate).
- **Passenger cards** (64): 16 alien species × 4 trips. Each card shows the alien, a trip (*from* star → *to* star),
  its fare (in Smiles) and the species' trait. The trips are dealt anew for each game from the chosen map (section 10), so
  every trip exists on that map.
- **The Spaceport**: four face-up passengers on the board, refilled from the deck.
- **Space events**: one per round, the next one always shown a round ahead.
- **The Dispatch beacon**: marks the company that goes first this round.

### Setup

1. The map is the setting's (or, with *Suited to the players*, by count: 2–3 Pocket Cluster, 4–6 Donut Ring, 7–8
   Pinwheel Spiral).
2. Each company starts at its seat's home star (the star the map gives that seat's name: south, northwest…). A home
   star counts as **served** by its company from the start. Home stars are never the end of a dealt trip within 1
   jump of another home, so nobody starts with a gift.
3. Each company gets **8¢**, no modules, and **3 passengers** from the shuffled deck (they keep all three).
4. Four passengers go face up to the Spaceport.
5. The event deck is shuffled; round 1 is always *Calm skies*; round 2's event is shown as the forecast.
6. **Who starts** (holds the beacon first) is chosen as in Copper Pipes (E-098): a tap on a plate picks a player,
   otherwise **Start** draws with the plates' light show. The beacon then moves one seat clockwise (playing order, the
   repository's usual: along the south edge, then east, north, west) every round.

Player counts: 2–8. Seat layouts 2, 4, 6 and 8; 3 players sit in the 4-seat layout, 5 in the 6-seat, 7 in the 8-seat
(an empty seat's home star is simply unused). No teams and no solo game in the first version (later variants,
section 11).

### A round, step by step

| Step | What happens | Board | Phones |
| --- | --- | --- | --- |
| 1. Forecast | This round's event takes effect (it was announced last round); the next round's event is drawn and shown. | Event panel flips: *Now* and *Next* | Event strip |
| 2. Orders | Every company chooses one order in secret, with its details, and taps **Lock in**. Until the last company has locked in, anyone may **Change** their order (and lock in again). The time per round (a setting) may limit it. | Each plate's badge: *Choosing…* → *Ready* (never what was chosen) | Choose, plan, lock in |
| 3. Reveal | The moment the last company locks in (or the time runs out), all orders turn face up at once; from then on nothing can be changed. | An order token flips at every plate | "Watch the board" |
| 4. Dispatch | Orders are carried out **one company at a time, in dispatch order** (beacon first, then clockwise). | Spotlight on the company, its order animated | Own result lines as they happen |
| 5. Round end | Every company gets **+1¢** income. The Spaceport refills to four. The beacon moves one seat. If the game ends, final scoring. | Coins pop, beacon moves | Round result |

**Routes are flown on the map as it was when the round began.** A lane built this round by anyone can be used from
the next round on. So nothing another company does in the same round can spoil a planned flight, and the phone can
check a plan completely before Lock in. The only things that can go wrong are clashes (below).

### The four orders

**Build: claim 1 or 2 free lanes** (3 with the *Construction drone*).

- Each lane must touch a star your company serves (your home, or an end of one of your lanes); a second lane may hang
  on the first.
- Pay its length in ¢ (with a *Nebula* event in that cluster, +1¢ each). A comet's lane cannot be claimed.
- The lane is yours for the rest of the game, drawn in your colour. You now serve both its stars.

**Fly: deliver passengers** from your phone, up to your **cabins** (2; 3 with *Extra cabin*). A *Group* passenger
takes two cabins.

- Each passenger flies their own trip: a **route** of claimed lanes (anyone's) from the card's *from* star to its *to*
  star. At least one end of the trip must be a star you serve (your liner picks up or sets down at your own stops).
- The route may not use a lane closed by a comet. It may be any length; the phone offers the best three (section 6).
- **Tolls:** for each lane of another company on the route, pay its owner **1¢** (the setting may make it 2¢; a
  *Nebula* doubles tolls inside its cluster). You must be able to pay all tolls of your order when you lock in.
- **Score:** the card's **fare** (Smiles), **+1 Smile for every lane of your own** on the route (at most the fare), and the
  trait's bonus if its condition is met (a trait whose condition is not met just gives no bonus; *Shy* and *In a
  hurry* are conditions for the trip, below). Tips are paid in ¢.
- The delivered passenger joins your company's dock on the board.

**Recruit: take 2 passengers** from the Spaceport and/or the top of the deck (blind), and **+1¢**. You may hold at most
**5** passengers (7 with *Ticket office*); a recruit takes only as many as fit. Taking a face-up passenger shows
everyone which one you took; a blind draw stays secret.

**Refit: install 1 module** (pay its cost). At most three modules, all different. Modules are not limited in number:
two companies may both buy a Warp drive in the same round.

### Fares and traits

**Fare** comes from the trip's distance *d*: the fewest jumps between the two stars on the *whole* map (all lanes,
claimed or not, each counting its length). The card prints it, so a detour does not pay more:

| Distance *d* | 2 | 3 | 4 | 5 | 6 | 7 | 8+ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Fare (Smiles) | 2 | 3 | 5 | 6 | 8 | 10 | 12 |

Trips are dealt with *d* from 2 to 8 (more short ones than long: 2–3: 30 %, 4–5: 40 %, 6–8: 30 %; tuned by simulation).

Each species has one trait (the full cast is in section 7):

| Trait | Condition and reward |
| --- | --- |
| **Easygoing** | No condition; +1 Smile. |
| **Group** | Takes two cabins; fare ×2. |
| **In a hurry** | The route may have at most 3 lanes, or the passenger won't board (the phone says so); +3 Smiles. |
| **Loves Ice / Sun / Ember / Garden** | +1 Smile for every star of that kind on the route, both ends included. |
| **Avoids Ember** | No Ember star on the route except at the ends, or no bonus; +2 Smiles when avoided. |
| **Sightseer** | +3 Smiles if the route passes a sight (ends included). |
| **Shy** | Flies only on your own lanes (no tolls possible); +3 Smiles. |
| **Thrill-seeker** | +3 Smiles if the route includes a hyperlane (length 3). |
| **Penny-pincher** | +2 Smiles if the route has no toll. |
| **Big tipper** | +3¢ (Queen Zyx: +4¢). |

### Clashes, settled in dispatch order

Who comes first this round wins. All of these are shown on the board with a short caption and a sound:

- **A lane claimed by two companies:** the earlier company gets it. The later one gets its ¢ back plus **1¢**
  ("dispatch apology"). If its second lane hung on the lost one and no longer touches its network, that one fails too
  (refunded, no extra ¢).
- **A Spaceport passenger taken by two:** the earlier gets it; the later draws the deck's top card instead.
- Two companies choosing the same module, flying through the same lanes, or delivering to the same star never clash.

### Ship modules (choices, not a ladder)

Eight modules; a company installs at most three, all different, in any order. Each is a different way to play:

| Module | Cost | Effect |
| --- | --- | --- |
| **Extra cabin** | 3¢ | Fly carries 3 cabins instead of 2. |
| **Warp drive** | 4¢ | Once per Fly order, one passenger may jump across one *unclaimed* lane (pay its length in ¢ to the bank). |
| **Lounge** | 4¢ | +1 Smile for every passenger you deliver. |
| **Ticket office** | 3¢ | Hold up to 7 passengers; Recruit takes 3. |
| **Toll pass** | 4¢ | You pay no tolls; the owners are paid by the bank instead (they don't lose out). |
| **Construction drone** | 4¢ | Build claims up to 3 lanes. |
| **Solar sails** | 3¢ | +1¢ more income every round. |
| **Comet shield** | 2¢ | Comets don't close lanes for you, and Nebula surcharges don't apply to you. |

### Space events

One event per round, always announced a round ahead (board panel and phone strip), with its target drawn when it is
announced, so everyone can plan for it. The event deck for a game holds each kind once or twice, plus *Calm skies*;
with *Space events* off in the settings, every round is calm.

| Event | Effect during its round |
| --- | --- |
| **Calm skies** | Nothing. |
| **Comet!** | One lane (claimed or free) is closed: no flying through it, no claiming it. |
| **Nebula** | One cluster: building there costs +1¢ a lane, tolls on its lanes are doubled. |
| **Festival at *star*** | Fares of trips to or from that star are doubled. |
| **Tourist boom** | Recruit takes one more passenger. |
| **Subsidy day** | Every company +2¢ at the start of the round (before orders). |
| **Toll holiday** | No tolls are paid. |
| **Shipyard sale** | Modules cost 1¢ less (at least 1¢). |
| **Wormhole** | A temporary lane joins two far stars (both shown) for this round: anyone may fly it, no toll, length 1. |
| **Solar flare** | Sun stars are closed: no route may pass through one (ends allowed). |
| **Lucky stars** | The company with the fewest Smiles (all of them on a tie) gets +2¢. |
| **Rush hour** | Fly carries one more cabin. |

### End of the game and ties

The game ends after the last round of the setting's length (10, 14, 18, 24 or 32 rounds), or at the end of the round in which
the **last free lane** was claimed, whichever comes first. (Also, should it ever happen, when no passenger is left in
the deck, the Spaceport or any hand.)

Final scoring, shown on the board step by step:

1. **+1 Smile for every 3¢** left (rounded down).
2. **−1 Smile for every passenger still on your phone** (a complaint).
3. **Grand network: +1 Smile for every cluster** in which your company serves at least one star.

The highest score wins. **A tie shares the win** (as Copper Pipes, E-094): "Ann and Bob win". The result table:
Player, Smiles, delivered, lanes, ¢ left, modules.

### Teams

**No teams** in the first version (Klaus: a later variant, section 11). Simultaneous orders and shared lanes already
give the game its interaction, and partners would have to coordinate secret orders across phones, which the table
cannot do quietly.

### Seat changes, away players and the time per round

- **`onSeatChanged`** updates the seat's name and kind in the state. The company, its passengers, its Smiles and a
  locked order stay. If the round is in *Orders* and the seat has not locked in, its current selection stays: a new
  person continues from it on the phone; a new AI player is asked by the platform (its view says it may act) and
  chooses afresh.
- **Away players** are the platform's: the round simply waits for their Lock in (`canContinueWithout` stays `true`),
  and the board shows *away* and **Exchange** at the seat after 15 s. With a time per round, the timer plays for them.
- **Change before the reveal:** a locked-in company may tap **Change** on its phone, which unlocks it (the intent
  `unlock`, a move) and keeps its selection to edit; the board's badge goes back to *Choosing…*. When the last company
  locks in, the reveal starts at once and every order is final. AI players lock in once and don't change.
- **Time per round** (setting; no limit by default, the choices as Copper Pipes': no limit, 7, 10, 15, 20, 30, 45, 60,
  90 or 120 seconds): the time ends the orders; when it runs out, every company that has not locked in gets its
  **current selection** if it is complete and legal (it was sent as a quiet intent, D-403, as Copper Pipes does
  since E-113), otherwise **Recruit from the deck** (always legal; with no room, just the +1¢). The board's countdown
  ring and a bell 3 s before the end follow Copper Pipes' gauge (E-102, E-116).

## 3. Game settings and AI options

Game settings (chosen on the board before the start; the glossary's *settings*, not *options*):

| Key | Label | Type, values | Default |
| --- | --- | --- | --- |
| `map` | Star map | enum with pictures (D-373): `auto` *Suited to the players* (one of the two maps for the player count, drawn, E-153), `pocket` *Pocket Cluster*, `twin` *Twin Moons*, `ring` *Donut Ring*, `heart` *Nebula Heart*, `spiral` *Pinwheel Spiral*, `wheel` *Star Wheel*, `trefoil` *Trefoil Galaxy* (E-180); each card shows the map drawn from its data and a detail ("22 stars · 42 lanes · best for 2–4") | `auto` |
| `length` | Game length | enum: `short` *Short (10 rounds)*, `standard` *Standard (14 rounds)*, `long` *Long (18 rounds)*, `extralong` *Extra long (24 rounds)*, `eternity` *Eternity (32 rounds)* (E-147) | `standard` |
| `roundSeconds` | Time per round | enum, as Copper Pipes' `turnSeconds`: `0` *No limit*, `7`, `10`, `15`, `20`, `30`, `45`, `60`, `90`, `120` seconds | `0` |
| `events` | Space events (one each round, announced a round ahead) | bool | `true` |
| `modules` | Ship modules | bool (off: a lighter first game; Refit is not offered) | `true` |
| `toll` | Toll per lane | enum: `1` *1 credit*, `2` *2 credits (toll barons)* | `1` |

Each map plays with every number of players (each has 8 home stars); the picture's detail says which counts it suits
(the Trefoil Galaxy: "made for 3").
The platform cannot hide a setting by player count (a setting's `when` depends only on other settings), so the rules
for players say it, as Copper Pipes does for teams (E-092).

AI options (per AI player; `random: true` on the character, like Copper Pipes):

| Key | Label | Values | Default |
| --- | --- | --- | --- |
| `character` | Character | `tycoon` *Tycoon*, `guide` *Tour guide*, `baron` *Toll baron*, `explorer` *Explorer*, `shuttle` *Shuttle* (section 9) | random |
| `level` | Level | `easy`, `normal`, `hard` | `normal` |

Display choices on the board's game items (`settings()`, prefs): *Animation speed* (normal, fast) and *Star names*
(on, off).

## 4. Maps

Seven maps (three more since E-153 and one for three players since E-180, below), each defined as data (section 10): stars with position, kind, cluster and name; lanes with length;
clusters with name and nebula tint; the eight home stars by seat name; sights; the map's centre feature. The draft
data in `docs/nebula-express/maps-draft.json` was made by a small script: stars placed by formula with seeded jitter
at least 82 px apart, lanes from the Gabriel graph (planar: no lanes cross, no star sits on a lane), lanes longer than
240–260 px dropped, lengths 1/2/3 by distance (under 125 px, under 185 px, longer), homes the stars furthest towards
each seat. It is a starting point to be tuned by hand and by simulation (section 9).

| Map | Stars | Clusters | Lanes (length 1/2/3) | All lanes cost | Suits | Character |
| --- | --- | --- | --- | --- | --- | --- |
| **Pocket Cluster** | 22 | 3 (Canopus Fringe, Sirius Patch, Capella Isles) | 42 (20/18/4) | 68¢ | 2–4 | Three tight clusters nudging each other: little room, quick clashes, every lane counts. |
| **Donut Ring** | 32 | 6 (Mintaka Pocket, Kochab Shoals, Shaula Spur, Pollux Pocket, Sirius Shoals, Regulus Spur) | 53 (31/17/5) | 80¢ | 3–6 | Six clusters on a ring around the Big Donut, a candy-coloured black hole; no lane crosses the middle, so the ring's two ways round compete. |
| **Pinwheel Spiral** | 41 | 9 (Hamal Fringe in the core, four on each arm) | 83 (59/15/9) | 116¢ | 5–8 | Two long arms wound round a bright core: the core is the crossroads where tolls pile up, the arm tips are far-away resorts with long fares. |

How far the lanes last, as an estimate before any simulation: a Build claims about 1.7 lanes, and a company may build
on about a third of its rounds. In a Standard game that is about 8 lanes per company: 4 players on the Pocket Cluster
(37 lanes) or 6 on the Donut Ring (53) can run out before round 14, which ends the game early and is the intended
pressure of the small maps; 8 players on the Spiral (76) take most of it. The simulation tool reports how often each
map ends by lanes, by player count (a target: between 20 % and 50 % at its suited counts).

A fourth map, a long **Comet Belt** for 2 players, is a later variant (section 11).

The Donut Ring, drawn from the draft data (lane lengths in the circles, homes dashed):

![Schematic of the Donut Ring map](nebula-express/map-donut-ring.svg)

The other two: [Pocket Cluster](nebula-express/map-pocket-cluster.svg),
[Pinwheel Spiral](nebula-express/map-pinwheel-spiral.svg).

### The second three maps (E-153)

Three more maps, one per size, so every size has two; *Suited to the players* draws one of the two at the start
(`ctx.random`, so a replay plays the same map): 2–3 players Pocket Cluster or Twin Moons (since E-180: 2 players; 3
players the Trefoil Galaxy, below), 4–6 Donut Ring or Nebula
Heart, 7–8 Pinwheel Spiral or Star Wheel. They are placed by hand in `scripts/nebula-maps.ts` (stars from a list, moved a
few pixels by seeded jitter, the kinds dealt evenly from a shuffled deck; lanes from the Gabriel graph as before) and use
the room the smaller plate margins freed: their stars reach to within 40 px of where `scripts/nebula-room.ts` (the
board layout test's geometry) still lets a star with its name keep 6 px from every plate, panel and platform button in
every seat layout (map x 375–1545, y 158–922). The first three, placed in x 450–1470, y 215–865, are stretched into the
same room since E-155 (the same stars, names and lanes, only larger: Pocket Cluster × 1.37 and 48 px up, Donut Ring
× 1.19, Pinwheel Spiral × 1.18).

| Map | Stars | Clusters | Lanes (length 1/2/3) | Suits | Character |
| --- | --- | --- | --- | --- | --- |
| **Twin Moons** | 26 | 4 (two moons, the strait's north and south halves) | 53 (25/8/20) | 2–3 | Two dense moons, each a hexagon round a middle star under its own small galaxy (the two turn opposite ways), joined by three bridges, top, middle and bottom; the homes on thin edges of long lanes. |
| **Nebula Heart** | 32 | 6 (the heart's two halves, four rim sides) | 62 (33/10/19) | 4–6 | Thin outside, dense inside: a heart of 16 stars and short lanes under a wide galaxy with a core turning faster; the homes on a rim of 16 stars and long lanes, the rim joined to the heart by long lanes, so long rim trips pay well. |
| **Star Wheel** | 49 | 9 (the hub, eight sectors) | 92 (46/24/22) | 7–8 | A hub (a hexagon round a middle star) under a big pinwheel galaxy, a ring of 12 round it, eight spokes of short lanes, bent like a pinwheel's arms, out to the homes, and outer stars joining the homes: ring, spokes and the outer ring cross, so there are many ways round. The board is wide, so the north and south spokes are one long lane, the others chains of short ones. |

No single way in: on these maps no lane is a bridge, in the stars' graph or in the clusters' graph, every cluster has two
lanes out at least, and every home two lanes (tests/nebula-express.test.ts). Each cluster with a sight on the Twin
Moons and the Nebula Heart; on the Star Wheel the hub and the four diagonal sectors.

The galaxies are pictures of their own (Higgsfield, `docs/nebula-express/art/`), made into turning layers by
`scripts/nebula-swirls.py`: the plain violet sky keyed out, dimmed as the veil dims the sky, the outer 35 % of the
radius fading smoothly to fully transparent, so no edge shows. The still sky under them (`bg-<map>.webp`) is a plain sky
with soft clouds at the edges and a soft glow under each galaxy. Twin Moons: two small galaxies (cyan and pink) turning
opposite ways in 160 s; Nebula Heart: a wide feathery galaxy in 300 s and a bright core over it in 110 s; Star Wheel:
an eight-armed pinwheel in 240 s. With reduced motion they stand still.

### The Trefoil Galaxy, made for three players (E-180)

Klaus: "design a map that is specifically working for three players … Build it around a center with three extensions.
Make it symmetric for the three players, but then distort so that it does not look symmetric." *Suited to the players*
plays it at three players (2 players: Pocket Cluster or Twin Moons, drawn, as before): at the seats three players get
its homes win 97–103 % of par at Easy, Normal and Hard, the Twin Moons' 67–117 % at Easy (`docs/nebula-express-ai.md`).

| Map | Stars | Clusters | Lanes (length 1/2/3) | Suits | Character |
| --- | --- | --- | --- | --- | --- |
| **Trefoil Galaxy** | 24 | 7 (the hub, three ladders, three rims) | 45 (15/6/24) | 3 | Three arms round a three-armed galaxy, one for each player: the hub's three Sun stars, a ladder of four stars out to the home at the arm's tip, a star beside the tip, and an outpost between two arms. The same map from every arm; drawn irregular. |

- *Built symmetric:* one arm of eight stars (`TREFOIL_ARM` in `scripts/nebula-maps.ts`: the hub star, two pairs of
  ladder stars, the home, the outpost, the side star), turned by 120° for the other two, so every arm has the same
  stars, kinds (two of each per arm: 6 of each kind on the map), lanes and lengths, cluster and sight. Lanes from the
  Gabriel graph as on the other maps, less the lanes from the ladders' inner stars to the outposts, so the arms stand
  apart. A test (`tests/nebula-express.test.ts`) checks that turning the map by one arm maps every lane to a lane of
  the same length, every star to one of the same kind and cluster, sights to sights and the three homes to each other.
- *Homes:* the arms point west, north and south, the seats three players get in the four-seat layout (the first three
  seats, so also where the table seats three AI players): their homes are the arms' tips, the same star in each arm.
  The outposts are east, northwest and southwest; northeast is a ladder star of the north arm, southeast the star beside
  the south arm's tip, chosen by simulation so that other seatings of three are even too (east in the four-seat layout,
  southwest, southeast and north in the six-seat one).
- *Then distorted* (E-159's `moved()`): the stars placed anew by a search (simulated annealing on bent arm axes with
  random offsets, `TREFOIL_AT`), keeping every check: lane lengths by distance (1: under 125 px, 2: 125–185, 3: longer),
  no lanes crossing, no star within 40 px of another star's lane, no two stars nearer than before, every star fitting the
  board in every layout, the room used to within 40 px on all four edges.
- *Art:* a three-armed galaxy with arms of unequal length over the hub (600 px, a turn in 260 s), a small three-armed
  one in the room east of it turning the other way (130 s), on a sky of its own with clouds at other places than the
  others' (Higgsfield, `docs/nebula-express/art/galaxy-trefoil*.webp`, `sky-trefoil.webp`; `scripts/nebula-swirls.py`).
  With reduced motion they stand still.

### Map ideas for later

Ideas Klaus did not choose for the second three maps (E-153), kept for later ones:

- **Comet Trail:** a dense head and a fanning tail, with cross-links between the tail's strands.
- **Star Necklace:** a figure-eight of two loops, with a knot in the middle where they cross.
- **Twin Galaxies:** two galaxies with bridges, as the Twin Moons, at mid or large size.
- **Archipelago:** islands in a net with no centre; 3 × 3 islands at large size.
- **A black hole** (Klaus): a map round a black hole, which may come close to the Donut Ring.
- **Permanent wormholes** (Klaus): two or more wormholes joining edges of the map with each other. That is an engine
  change, not only a map: a wormhole is no straight lane between two stars, so drawing it, routing through it and its
  tolls need rules of their own (the Wormhole event's arch is a one-round version). Later, not now.

## 5. The board

![Board mockup, facing south: the Donut Ring mid-game with six companies](nebula-express/board.svg)

### Layout at 1920 × 1080 (facing south)

| Area | Where | What |
| --- | --- | --- |
| **The map** | x 440–1480, y 205–875 | Background, nebulae, the centre feature, lanes, stars, names, liners only while they fly (Klaus: no positions between flights). It never moves or turns: home stars sit by their seats. |
| **Seat plates** | The platform's places (`info.seatPositions`): 92 px from the edges | The platform's plates, restyled as cream "porthole" panels in the player's colour: name, Smiles, ¢ (public, Klaus), three module slots. |
| **Badges** | On each plate's top edge (D-235) | One badge: *Choosing…* / *Ready* during orders, the dispatch place (*1st*, *2nd*…) or the order being carried out (*Flying*, *Building*…) during dispatch, *Winner* (gold) at the end. |
| **Docks** | A 38 px band just inside each plate, on the plate's left part, clear of the badge by 6 px | The company's delivered aliens as little faces, newest last; after six, "+n". |
| **Space weather** (left panel) | x 205–425, y 205–875 | Round *n* of *N*; **Now** event; **Next** event; the dispatch order for this round (names, beacon first). During dispatch it captions what is happening ("Ann flies the Blorbs: +13 Smiles"). |
| **Spaceport** (right panel) | x 1495–1715, y 205–875 | Four face-up passengers (face, trip, fare, trait) and the deck's count. |
| **Platform furniture** | Corners and bottom-left | Corner arrows (`facing: "any"`, 58 px at 32 px from the corners), the Lobby button top right (`lobbyButton: "top-right"`), the platform's buttons along the bottom from the left. Nothing of the game comes within 6 px of them. |

Layouts with 2, 4, 6 and 8 seats keep the same map box and panels; with 8 seats the three plates along each long
edge are at x 527, 960, 1393 and their docks fit their own width. A layout test checks every box against every plate,
badge, dock, corner arrow and the Lobby button, in all four facings and all four layouts (as Copper Pipes' board test
does, E-091, E-094).

### Orientation: all four directions

The table is sat at from every side, so the manifest says `"facing": "any"` (as Skat, E-063): the corner arrows
turn the game to face any edge; remote boards turn to their player (platform). What turns and what doesn't:

- **The map stays put** (stars, lanes, nebulae, centre feature): it is seen from above and has no up. Turning it would
  move the home stars away from their players.
- **Star names, lane lengths and every caption turn in place** to `info.rotation` (south 0°, west 90°, north 180°,
  east −90°), each about its own anchor; a star's name sits "below" its star as the reader sees it (offset
  `(−r·sin a, r·cos a)`).
- **The two panels keep their boxes and turn their content.** Facing north or south the content is laid out tall (a
  column of cards); facing east or west the same box is a wide strip for the reader, and the content is laid out
  wide (cards in a row). Two layouts per panel, chosen by facing, no overflow either way.
- **Plates, badges and docks always face their own seat** (the platform's `seatPlates`), whatever the facing.
- **Liners** point along their flight; aliens hopping to a dock turn to that dock's seat.

![The same board facing east: the map stays, names and panels turn to the east edge](nebula-express/board-facing-east.svg)

### Animations (the reveal and dispatch)

All animations are Web Animations on small layers (no per-frame redraw of the map), shortened to a moment with the
browser's *reduced motion*; `whenIdle()` resolves when the queue is empty, so AI players and the phones wait for the
board as the platform expects (D-141, D-143).

1. **Reveal:** every plate's order token (Fly rocket, Build beam, Recruit ticket, Refit wrench) flips at once, with a
   *fwip* and a chord.
2. **Dispatch**, company by company (beacon first; the plate glows, its badge names the order):
   - *Build*: a beam of the company's colour draws the lane from its network star to the new star (0.6 s), a little
     "bloop" and sparkles; the lane settles as a thick line with an ink outline. A **clash**: the later beam meets the
     claimed lane, bonks, fizzles to sparks, and a coin flies back to its plate with the apology coin.
   - *Fly*: the liner (top-down sprite, tinted to the company's colour) launches from the trip's first star and flies
     the route, 0.35 s a lane, a soft trail behind it; at each foreign lane a toll coin pops up and flies to the
     owner's plate with a clink; at the destination the passenger's face pops out of the porthole, says a gibberish
     line (an alien blip voice) and hops to the dock; the fare counts up on the plate. Several passengers fly one after
     another.
   - *Recruit*: the taken Spaceport card slides to the plate and shrinks into it (a blind draw: a card back); the gap
     refills at round end.
   - *Refit*: the module's icon slots into the plate's slot with a ratchet and a sparkle.
3. **Round end:** income coins pop on every plate, the beacon hops to the next plate, the event panel flips; a comet
   streaks across the map to its lane with a whoosh and sits there; a nebula's cluster takes on a fizzing haze; a
   festival star gets confetti.
4. **The end:** the final scoring steps count up on the plates, then the winners' plates get the gold Winner badge and
   a pulsing gold frame (as Copper Pipes, E-091), and their liners do a loop round their home stars.

Pacing: a 6-player round's dispatch takes about 8–14 s at normal speed (one company 1–2.5 s). The rules hold the
next round for the dispatch's computed length (phase `dispatch`, timer `show`, listed in `skipTimers` so the board
can skip it), because the phones learn the result at once when the last Lock in was a person's.

## 6. The phone

The phone is held in one hand: everything that is touched sits in the lower two thirds; one primary button, full width,
at the bottom. Six of the screens, as wireframes at 390 × 844 with the platform's 60 px tab bar:

| Choose an order | Fly: pick passengers | Plan the trip |
| --- | --- | --- |
| ![Choosing an order](nebula-express/phone-choose.svg) | ![Picking passengers to fly](nebula-express/phone-fly.svg) | ![Planning a trip on the map](nebula-express/phone-trip.svg) |
| **Build lanes** | **Locked in, waiting** | **The round's result** |
| ![Building lanes](nebula-express/phone-build.svg) | ![Locked in](nebula-express/phone-waiting.svg) | ![The round's result](nebula-express/phone-result.svg) |

### Readability rules

- **Type:** at least 16 px for secondary text, 18–20 px for body, 22–28 px for what matters (trip, values, the
  button), 26–30 px for the screen's title. Rounded display font for titles and numbers, the system font for text.
- **Contrast:** ink `#1F1A3D` on cream `#FFF6E0` (about 15:1); white or lavender-white on the deep violet only for
  titles of 20 px and more; every value has an icon (the Smile, a bubblegum bubble with a grin; the ¢ coin) as well as its colour.
- **Few things per screen:** at most four choices at once (the four orders), at most three passenger cards visible
  (swipe for more), one primary action.
- **Touch targets:** at least 56 px high (buttons 64 px), 8 px apart. Map taps go to a star (a 44 px circle around
  it), never to a thin lane: a tap on a star lists its lanes as big rows.
- **Colour is never alone:** star kinds have shapes, the player's colour is a stripe plus the name, bad news is red
  *and* has a minus sign.
- **Short words:** "Lock in: Fly", "Route ready · toll 1¢", "No route yet". The phone always says what happens next
  ("Then watch the board…").
- Tested at 390 × 844 and 320 × 568 (Copper Pipes' check sizes): the primary button is on screen without scrolling.

### The screens

1. **Header** (every screen): company name with its colour stripe, Smiles and ¢, the round, and the countdown ring with a
   time per round. Below it during orders: the event strip (*Now*, *Next*).
2. **Choose an order:** four big tiles (Fly, Build, Recruit, Refit), each with a hint from the view ("2 trips ready",
   "up to 2 lanes", "nothing fits: no route yet" greyed). A tap opens that order's screen; *Back* returns. Below: your
   passengers as faces; *See all* opens them as large cards (swipe), each with the trip drawn on a small map.
3. **Fly: pick passengers:** cards (face, name, trip in large type, fare, trait chip, route status). Ready ones can be
   ticked up to the cabins; *Plan the trip*.
4. **Plan the trip:** the map, turned so the player's own edge is at the bottom (`info.viewEdge`, as
   Copper Pipes' phone), names upright; whole map or close-up by double tap, one finger pans (Copper
   Pipes, E-103). The route glows in the player's colour, toll lanes carry a coin. A card: route *k* of 3, lanes (yours,
   theirs), fare + bonuses, tolls. **Other** cycles the three best routes (most own lanes; fewest tolls; shortest);
   **Lock in: Fly**.
5. **Build:** the close-up around your network; lanes you may claim glow (mint, dashed); tap a star, then a lane row;
   chosen lanes turn your colour and are listed (1, 2) with their cost and the total against your ¢. **Lock in: Build**.
6. **Recruit:** the four Spaceport cards and a *Mystery passenger* (deck) tile; pick two; **Lock in: Recruit**.
7. **Refit:** the eight modules as cards (icon, name, one line, cost), owned ones ticked, unaffordable greyed; pick
   one; **Lock in: Refit**.
8. **Locked in:** your order large, who is still choosing (names and colours, not their orders), **Change my order**
   (until the last company locks in), "then watch the board".
9. **Dispatch:** "Watch the board" and your own lines appearing as the board reaches them.
10. **Result:** what happened to you this round (deliveries, tolls paid and received, a lost clash and its apology
    coin, income), totals and your place.
11. **End:** your final score with its parts, your place, the winners.

Every pick on the order screens is sent as the quiet intent `select` (the whole selection each time, D-403), so a
time-out plays it; nothing of it reaches the board or other phones.

## 7. Art

### Concept art (made 17 Dec 2026, Higgsfield)

Klaus preapproved Higgsfield for this. Fourteen images were made (about 12 credits): the title picture, one map
background, seven aliens (two made twice), two ships and one card frame. They set the style; the final asset set
(below) is made in the build's art phase. The two first-try aliens that came out as anime-style humans are not kept.

| | | | |
| --- | --- | --- | --- |
| ![The Blorbs](nebula-express/concept/alien-blorbs.webp) | ![Zippa](nebula-express/concept/alien-zippa.webp) | ![Glimmerine](nebula-express/concept/alien-glimmerine.webp) | ![Sir Rumblebelly](nebula-express/concept/alien-rumblebelly.webp) |
| The Blorbs (Group) | Zippa (In a hurry) | Glimmerine (Loves Ice) | Sir Rumblebelly (Big tipper) |
| ![Captain Wobble](nebula-express/concept/alien-wobble.webp) | ![Nana Nebula](nebula-express/concept/alien-nana.webp) | ![Moxxi](nebula-express/concept/alien-moxxi.webp) | ![Passenger card frame](nebula-express/concept/card-frame.webp) |
| Captain Wobble (Avoids Ember) | Nana Nebula (Sightseer) | Moxxi (Shy) | Passenger card frame |
| ![The liner from above](nebula-express/concept/ship-top.webp) | ![The liner in flight](nebula-express/concept/ship-side.webp) | ![Donut Ring background](nebula-express/concept/map-donut-ring.webp) | |
| Liner from above (grey livery to tint) | Liner in flight | Donut Ring background | |

What the concept art taught:

- **Say "creature, not human".** With "jellyfish lady" and "punk space cat" one model drew anime women; "a round
  jellyfish alien, NOT human, no human face, no hair" and "an animal cat body and face" fixed both. Every alien
  prompt carries that phrase.
- **One model per kind of asset, with a style reference.** The server's default picked different models by use case
  (portraits came from one, scenes and sprites from another). The final set fixes the model per kind and passes the
  Blorbs portrait as a style reference for every alien, the title picture for every scene.
- **Nebulae are not baked into the background.** The generated ring put its six nebulae where it liked, not where the
  map's clusters are. The final backgrounds are plain space with the map's centre feature only; each cluster's nebula
  is a separate transparent sprite, placed and tinted from the map data.
- **The liner from above works for tinting:** its livery panels are plain light grey, so the board can colour them
  with the player's colour (a mask from the grey panels; the players' colours are free choices, so no fixed set of
  coloured ships).
- **The card frame works as a frame:** the phone draws portrait, trip and values over its empty windows.

### Style sheet

- **Mood:** cheerful comic sci-fi, a 1960s space-age charm; bright, friendly, never dark, never threatening.
- **Palette** (tokens in `board.css`/`deck.css`):

  | Token | Hex | Use |
  | --- | --- | --- |
  | Space violet | `#3B2C85` | Background, top left |
  | Space ocean | `#1E4E9C` | Background, bottom right (a diagonal gradient) |
  | Ink | `#1F1A3D` | Every outline and all text on light |
  | Cream | `#FFF6E0` | Cards, plates, panels |
  | Bubblegum | `#FF7AC6` | Smiles (the points), accents, festival, Recruit |
  | Mint | `#5FE3C0` | Build, "ready", primary buttons |
  | Lemon | `#FFE45C` | Coins, highlights |
  | Tangerine | `#FF9F43` | Comet, warnings |
  | Sky cyan | `#4FC3FF` | Fly, engines, the countdown |
  | Lavender | `#B79CFF` | Refit, modules, trait chips |
  | Free lane | `#E8E4FF` at 70 % | Unclaimed lanes, dotted |
  | Ice / Sun / Ember / Garden | `#5BC0FF` / `#FFD93D` / `#FF6B6B` / `#6BE38A` | Star kinds, each with its shape |

  Player colours are the platform's (`playerColor`); a test checks every platform colour against the background and
  the free lanes for at least 3:1 (as Copper Pipes, E-090).
- **Line:** thick, clean, confident ink outlines in `#1F1A3D` (4 px at board scale on a 56 px sprite, 2–3 px on the
  phone); round caps and joins.
- **Shapes:** rounded, chubby, soft corners; stars and planets as simple readable silhouettes; aliens with big eyes
  and one clear prop each (a suitcase, goggles, a monocle).
- **Shading and light:** flat cel shading, one soft highlight, a soft outer glow on light sources (stars, engines,
  claimed lanes); no gritty texture, no realism.
- **Fonts:** **Fredoka** (Klaus: bundle it) for titles, numbers and names; the system font for running text; never
  thin weights. Fredoka (designed by Milena Brandão and Hafontia, "Copyright 2016 The Fredoka Project Authors") is
  licensed under the **SIL Open Font License 1.1** (checked in Google Fonts' `ofl/fredoka`: `OFL.txt` and
  `METADATA.pb`, licence `OFL`). The OFL allows bundling and redistributing it with software, also commercially, as
  long as the licence and copyright notice go with it, the font is not sold on its own, and a modified version is not
  called by its reserved name. So: `assets/fonts/fredoka.woff2` (the variable font, weights 300–700, subset to Latin,
  about 40–60 KB) next to `assets/fonts/OFL.txt` (the licence with the copyright line), loaded with `@font-face` in
  `board.css` and `deck.css`; not modified beyond subsetting.
- **No text in pictures**, no logos, no trademarks; every prompt says so.

### The prompt block

Every prompt ends with this block ([STYLE] below):

> Style: cheerful comic sci-fi illustration, thick clean dark-indigo ink outlines (#1F1A3D), flat cel shading with one
> soft highlight, candy palette of violet #3B2C85, ocean blue #1E4E9C, bubblegum pink #FF7AC6, mint #5FE3C0, lemon
> #FFE45C, tangerine #FF9F43, sky cyan #4FC3FF, cream #FFF6E0, soft glow lighting, 1960s space-age charm, happy and
> bright, not dark. No text, no letters, no numbers, no logos, no watermark.

Aliens add: "Cartoon creature portrait for a board game card, NOT human, no human face; bust framing, centred, plain
cream background #FFF6E0; simple and cute like a mascot" and the Blorbs portrait as a style reference.

### The asset list

Sizes are the files' (webp; transparent where a sprite sits on the map); what is drawn as SVG is not generated.

**Boards and map** (generated)

| File | Size | Prompt (+ [STYLE]) |
| --- | --- | --- |
| `bg-pocket.webp` | 1920 × 1080 | Top-down background for a digital board game: friendly deep violet-to-ocean space with a fine scatter of tiny twinkling dots and a few faint sparkles; in the centre a small, soft, warm glow like a cosy sugar moon; large calm empty areas; no planets, no ships, no nebula clouds, no lines. |
| `bg-ring.webp` | 1920 × 1080 | The same, with a candy-coloured black hole in the exact centre shaped like a glowing donut with a pink and lemon swirl, about a fifth of the height across. |
| `bg-spiral.webp` | 1920 × 1080 | The same, with a bright, round, glowing candy core in the centre (lemon and peach light) and two very faint pinwheel arm glows winding out from it. |
| `nebula-{pink,lemon,mint,tangerine,cyan,lavender}.webp` | 768 × 512, transparent | A single soft pastel *(colour)* nebula cloud, gentle and fluffy, airbrushed with a subtle ink-outlined edge, isolated on transparent background. |

**Stars and sights** (generated sprites; the shapes match the glyphs in the mockups)

| File | Size | Prompt (+ [STYLE]) |
| --- | --- | --- |
| `star-ice.webp` | 192, transparent | Game sprite, top-down: a cute four-point sparkle star of ice blue #5BC0FF with a frosty shine, isolated. |
| `star-sun.webp` | 192, transparent | A round yellow sun #FFD93D with short rounded rays and a warm glow, isolated. |
| `star-ember.webp` | 192, transparent | A round red giant star #FF6B6B with a thin cream ring around it, isolated. |
| `star-garden.webp` | 192, transparent | A small green garden planet #6BE38A with a single leaf on top and tiny trees, isolated. |
| `home-station.webp` | 256, transparent | A round, friendly space station ring seen from above, cream and grey with portholes, open centre (a star shows through), isolated; tinted to the player's colour. |
| `sight-cafe.webp`, `sight-geysers.webp`, `sight-zoo.webp`, `sight-falls.webp`, `sight-fair.webp` | 160, transparent | A tiny landmark badge: (a floating space café with a coffee-cup dome / crystal geysers / a moon zoo with a dome and a giraffe-like alien / rainbow falls pouring off an asteroid / a star fair with a ferris wheel), isolated. |

**Ships** (generated)

| File | Size | Prompt (+ [STYLE]) |
| --- | --- | --- |
| `liner-top.webp` + `liner-livery.webp` (mask) | 384, transparent | As the concept: a chubby retro passenger liner from straight above, nose up, portholes along both sides, stubby fins, cyan engine; large livery panels plain light grey for tinting. The mask is cut from the grey panels by script. |
| `liner-side.webp` | 768 × 576 | As the concept: the liner in three-quarter view flying right, for the rules and the title. |

**Alien passengers** (16 portraits, 512 × 512; prompt: "Cartoon creature portrait for a board game card, NOT human, no
human face: …, bust framing, centred, plain cream background" + [STYLE], with the Blorbs as style reference)

| # | Name | Looks (the prompt's middle) | Personality (for the rules and its voice) | Trait |
| --- | --- | --- | --- | --- |
| 1 | **The Blorbs** | a family of three mint jelly blobs, a big parent and two tiny kids, a suitcase with stickers | Loud, happy, everywhere at once | Group |
| 2 | **Zippa** | a slim lemon lizard courier, aviator goggles, flying scarf, checking a wrist watch | Always late, never sorry | In a hurry |
| 3 | **Glimmerine** | a round translucent ice-blue jellyfish, big dot eyes, snowflake brooch, little sun hat | Dreamy, loves the cold | Loves Ice |
| 4 | **Sir Rumblebelly** | a round rosy mole tycoon, monocle, tiny tangerine top hat, striped waistcoat, a gold coin | Generous show-off | Big tipper |
| 5 | **Captain Wobble** | a lavender octopus, retired captain's cap, bushy moustache, bubble pipe | Fussy, hates hot stars | Avoids Ember |
| 6 | **Nana Nebula** | a fluffy pink-lilac cloud grandmother, round glasses, knitting starlight, camera | Wants to see everything | Sightseer |
| 7 | **Moxxi** | a small magenta space cat, three green eyes, big purple headphones, starry jacket | Shy, only trusts you | Shy |
| 8 | **Fizzwick** | a soda-bubble scientist made of fizzing lemon bubbles, lab goggles, a test tube | Excitable, loves sunshine | Loves Sun |
| 9 | **Grubbins** | a chubby green caterpillar foodie with a napkin and a fork, rosy cheeks | Always hungry for gardens | Loves Garden |
| 10 | **Kai Cinder** | a tangerine fire salamander with a tiny surfboard, sunglasses, flame hair | Chill, loves heat | Loves Ember |
| 11 | **Dr. Quasar** | a prim little round robot professor, bow tie, one antenna, a clipboard | Punctual to the second | In a hurry |
| 12 | **Lulu Lumen** | a glowing firefly influencer with a heart-shaped glow, a selfie stick | Wants a thrilling ride | Thrill-seeker |
| 13 | **Bonk** | a tiny grey rock golem with a huge backpack and a map | Counts every coin | Penny-pincher |
| 14 | **Queen Zyx** | a regal violet insect queen with a small crown and a lace collar | Gracious, tips royally | Big tipper (+4¢) |
| 15 | **The Honkettes** | a three-headed cream goose choir in matching bow ties, singing | Always together, always singing | Group |
| 16 | **Squidge** | a sleepy pale-teal sloth-squid with a travel pillow and a mug | Goes wherever you go | Easygoing |

**Cards and panels** (generated)

| File | Size | Prompt (+ [STYLE]) |
| --- | --- | --- |
| `card-passenger.webp` | 600 × 900 | As the concept frame: cream ticket card, rounded corners, a portrait window, a ribbon, two empty panels, a perforated stub; all windows empty. |
| `card-back.webp` | 600 × 900 | Back of a passenger ticket card: violet with a cream border, a small chubby liner silhouette and stars in a ring in the middle, no text. |
| `card-event.webp` | 600 × 420 | Frame for an event card: cream with a sky-cyan band and a big empty picture window, rounded corners. |
| `event-{comet,nebula,festival,boom,subsidy,holiday,sale,wormhole,flare,lucky,rush,calm}.webp` | 512 × 384 | (a cute grinning comet with a long lemon tail / a fizzing pastel nebula fog over a little cluster / confetti and balloons around a star / a crowd of tiny aliens queuing at a spaceport / coins raining gently / a toll gate with a "closed" sign shape and a hammock / a shipyard with a sale banner shape / a swirly wormhole with two ends / a sun with sunglasses flaring / four-leaf clover stars / a traffic jam of little ships / calm space with a sleeping moon); no text. |
| `module-{cabin,warp,lounge,office,pass,drone,sails,shield}.webp` | 256, transparent | A chunky game icon: (an extra round cabin pod / a glowing warp engine / a cosy lounge sofa with a window / a ticket booth / a gold toll pass card / a little construction drone with a beam / shining solar sails / a bubble shield), isolated. |
| `order-{fly,build,recruit,refit}.webp` | 256, transparent | Order token icon: (a rocket / a beam joining two stars / a ticket with a little alien / a wrench), in a round badge, isolated. |
| `plate.webp` | 600 × 180 | A cream space panel with rounded corners, little rivets and two round porthole ornaments at the ends, ink outline; used as a nine-slice for the seat plates. |
| `beacon.webp` | 256, transparent | A cheerful dispatch beacon: a small round lamp with a cyan light and a little antenna. |
| `coin.webp`, `smile.webp` | 128, transparent | A chunky gold credit coin with a ¢-like notch / a **Smile**: a round bubblegum-pink bubble with happy closed eyes, a big open grin and a little lemon sparkle at its top right (the game's points; never a star, so it is not mistaken for the map's stars). |
| `button.webp` | 480 × 120 | A rounded mint pill button in the space-age style (for the board's Awards and Results, as Copper Pipes, E-097). |
| `cover.webp` | 1280 × 720 | As the concept title picture (top of the rules for players). |

**Drawn, not generated:** lanes (SVG lines in the player's colour with an ink outline; free lanes dotted), the
glyph stars on the phone's small map, the countdown ring, the map pictures for the setting (drawn from the map data
by a script, with a test that they are current, D-373), the rules' diagram (`how-to-play.svg`), all text.

About 70 images; with second tries about 90, roughly 75–90 credits at today's prices, plus about 17 sounds. Klaus
approved the whole set for phase 3 (Higgsfield use is preapproved).

### How the art is applied

As in Copper Pipes: the board's `board.css` scopes everything under `.ne-root` (the game's root element), so the
look applies only while the game is on the board, and the platform's lobby and windows keep theirs. The background
is the root's CSS background; nebulae, the centre feature, lanes, stars and liners are layers of one SVG; the
platform's seat plates are restyled from the game's stylesheet (`.ne-root .kit-plate`, as E-020 and E-091 do); badges
and docks are drawn with `seatPlates(…, extra)`. The phone's `deck.css` scopes under `.ned` the same way. Images are
loaded once with `ctx.assetUrl`; the game's folder should stay under about 3 MB.

## 8. Sound

Made as Copper Pipes' (E-089, E-105): short effects generated with Higgsfield's text-to-audio, trimmed,
loudness-normalised, saved as mono MP3 of 8–25 KB in `assets/sounds/`, decoded once and played through the board
kit's `playSound` (the table's sound setting and volume apply), with a synthesised stand-in while a file loads. One
gain table (`GAINS` in `board.js`) set from each file's measured true peak and loudness (ffmpeg `ebur128`), checked
by a test. Sounds play on the board only; phones vibrate on reveal and result.

**Alien voices are synthesised**, not recorded: a gibberish blip-speech made with Web Audio (a few syllables of a
filtered oscillator with a formant sweep), each species with its own pitch, speed and timbre (the Blorbs bubbly and
low, Zippa fast and high, the Honkettes three notes at once), the syllables chosen from the move number so every
board and replay says the same. Cheap, endless variety, and no words.

| Cue | Character | Gain |
| --- | --- | --- |
| `end` | A short, bright fanfare with a sparkly finish (the winners) | 0.70 (the loudest) |
| `comet` | A cartoon whoosh with a sparkle tail as the comet streaks in | 0.60 |
| `clash` | A rubbery cartoon "bonk" and a fizzle | 0.50 |
| `festival` | A party-horn toot and a pop of confetti | 0.45 |
| `launch` | A cheerful rising "fwoosh" of a liner taking off | 0.45 |
| `dock` | A two-note docking chime, bright and round | 0.40 |
| `build` | A sci-fi "zap-bloop" of a beam drawing a lane | 0.35 |
| `toll` | A small coin clink | 0.30 |
| `reveal` | A card flip "fwip" with a soft chord | 0.35 |
| `module` | A ratchet click and a sparkle | 0.30 |
| `recruit` | A ticket punch "chk" | 0.30 |
| `voice` | Alien gibberish blips (synthesised) | 0.30 |
| `nebula` | A soft fizzing haze | 0.25 |
| `bell` | A soft marimba ding 3 s before the time runs out (as E-116) | 0.35 |
| `round` | A gentle radar ping when a new round's orders open | 0.25 |
| `ready` | A tiny "boop" when a company locks in | 0.15 |
| `flight` | A soft engine hum under a flight, looped from the file's steady middle (E-105) | 0.20 |

Rule from Copper Pipes' tuning: nothing loud; the end and the comet stand out, everything in the middle of a round
sits at least 4 dB below them.

## 9. AI players

Klaus: AI play styles (characters) and levels, tuned with simulations, as for Copper Pipes (E-087, E-096, E-118,
`docs/copper-pipes-characters.md`). The AI players and the simulation tools are built **first**, with the rules
(phase 1, section 10), so that the game's own numbers are tuned by simulation before the board and the art are made.

### What an AI player reads

The agent (`games/nebula-express/ai/agent.ts`, behind the rules' `ai()`) gets **only its seat's view**, exactly what a
person in that seat sees on the phone and the board:

- the map, which lanes are claimed and by whom, the comet's lane, the wormhole, the Nebula's cluster;
- every company's Smiles, ¢, modules, number of passengers, delivered passengers, home star and whether it has locked
  in (not *what* it chose);
- the Spaceport, the deck's count, the cards delivered and the face-up cards taken so far (public), the round, the
  rounds left, the dispatch order, this round's event and the forecast;
- its own passengers, its own selection and the view's `orders` (what it may do, with the best routes for its ready
  passengers, computed by the rules from public facts and its own hand).

It never sees another company's passengers, an order before the reveal, the deck's order or the next event's target
before it is announced. A test deals the others' hands and the deck anew and checks that every level and character
chooses the same (never peeks, as Copper Pipes' and Last Card's tests, E-087, E-093). Its random numbers come from the
AI's own stream (`ctx.random()` in `ai()`), so a game is replayed from its log without running the AI again. It
answers `null` when its company has locked in or the phase is not *Orders*, and it locks in once (no *Change*).

### One evaluator, weights per character

Every AI player uses the same two steps; characters differ only in **weights**, levels in **what is computed**, so
both can be tuned by changing numbers in one table (`CHARACTERS`, `LEVELS` in `ai/characters.ts`).

1. **Candidates** (all legal; the rules check them again):
   - *Fly:* every set of ready passengers that fits the cabins, each with the best of its offered routes for this
     character (at most C(7,3) sets);
   - *Build:* every legal lane (about 10–40), pairs from the best twelve (a chain allowed), triples with the drone;
   - *Recruit:* every pair from the Spaceport and the deck (a deck card is valued as the average unseen trip);
   - *Refit:* every affordable module.
2. **Value** of a candidate: the weighted sum of features, each in Smiles (¢ converted by a credit rate):

| Feature | What it measures |
| --- | --- |
| `fare` | Fares gained now (with Festival), and for passengers kept, the fare discounted by the chance to deliver them before the end |
| `own` | Own-lane bonus on the routes flown |
| `trait` | Trait bonuses earned (or made possible by a lane) |
| `count` | A flat amount per passenger delivered (many short trips) |
| `long` | A preference for long trips (fare per jump above the map's mean) |
| `credit` | ¢ gained or spent, at a rate that rises when ¢ are needed for planned lanes or modules and falls near the end (3¢ = 1 Smile) |
| `tollPaid` | Tolls paid, and how much they help the company that receives them (more if it leads) |
| `laneFuture` | How much a lane shortens the routes of its own passengers, the Spaceport's, and the map's average trips, times the chance to use it in the rounds left |
| `hub` | Expected tolls a lane will earn: its share of the shortest routes between likely trip ends ("betweenness" on the claimed and free lanes), times the other companies and the rounds left |
| `reach` | New clusters served (Grand network) and stars within two jumps of the network |
| `module` | A module's worth over the rounds left (from simple models: Extra cabin = more deliveries × the average fare, Toll pass = tolls saved…), times the character's liking for it |
| `event` | Use of the event and forecast: a festival star's trips, a comet's lane, a nebula's cluster, Tourist boom for Recruit |
| `tempo` | Flying now against waiting to fill the cabins; the end's −1 Smile per undelivered passenger in the last rounds |
| `clashRisk` | (Hard) the expected loss when an earlier company in this round's dispatch order takes the same lane or card |

**Characters** (the AI option *Character*, `random: true`; five, so a table of eight still shows variety). Starting
weights (1.0 is the neutral value; to be tuned):

| Feature | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- |
| `fare` | **1.3** | 1.0 | 0.9 | 1.0 | 0.9 |
| `long` | **0.8** | 0.2 | 0.1 | 0.4 | **−0.5** |
| `count` | 0 | 0.3 | 0 | 0 | **1.2** |
| `own` | 1.0 | 0.9 | 1.2 | 1.0 | 1.0 |
| `trait` | 0.7 | **1.7** | 0.8 | 1.0 | 0.8 |
| `credit` | 0.8 | 0.9 | **1.3** | 1.0 | 1.0 |
| `tollPaid` | 1.0 | 1.0 | **1.5** | 0.8 | 1.2 |
| `laneFuture` | 1.0 | 0.9 | 1.0 | 1.2 | 1.1 |
| `hub` | 0.6 | 0.6 | **1.9** | 0.8 | 0.7 |
| `reach` | 0.6 | 0.8 | 0.7 | **1.9** | 0.5 |
| `event` | 1.0 | **1.4** | 0.8 | **1.4** | 1.0 |
| `tempo` | 0.8 (fills its cabins) | 1.0 | 1.0 | 1.0 | 1.4 (flies often) |
| Favourite modules | Lounge, Extra cabin | Ticket office, Lounge | Toll pass, Construction drone | Warp drive, Comet shield | Extra cabin, Solar sails |

| Character | Plays for | Where it should shine (to be confirmed by simulation) |
| --- | --- | --- |
| **Tycoon** | Long, high fares and full cabins | The Pinwheel Spiral (far arm tips), long games |
| **Tour guide** | Picky passengers, sights, festivals; recruits passengers it can please | Events on, the Donut Ring (many sights) |
| **Toll baron** | Hubs: the lanes others must use (the Spiral's core, the Ring's bridges, the Pocket's joints); Toll pass | The Pocket Cluster, 2¢ tolls, many players |
| **Explorer** | Reach: many clusters, hyperlanes, Warp drive, the forecast's chances | The Donut Ring (six clusters), events on |
| **Shuttle** | Many short trips, often; Recruit and Fly in turn | Short games, small maps with many players |

**Levels** (the AI option *Level*, Normal by default; what each computes):

| Level | What it does |
| --- | --- |
| **Easy** | Greedy for this round only: `fare`, `own`, `trait`, `credit`, `tollPaid` and a crude `laneFuture` (a lane towards one of its passengers' stars); ignores the forecast; takes the first route offered; noise on every value (±25 %), and a fifth of its orders is a random one of its five best. |
| **Normal** | The whole evaluator except `clashRisk`: plans its passengers' trips (which lanes would make each one ready, build towards them, fly when the cabins are full or time is short), weighs the rounds left and the forecast, picks routes for its own value, converts ¢ and empties its hand near the end. |
| **Hard** | Normal, plus a model of the others: for each other company it predicts the likely order from that company's public facts (its network, ¢, Smiles, modules, number of passengers; unseen passengers modelled as average unseen trips; the Spaceport cards it could take) by running the Normal evaluator for it; from those predictions and this round's dispatch order it values `clashRisk` (lanes and Spaceport cards an earlier company likely takes) and prefers safe choices; it avoids lanes that mainly help the leader; and it looks two rounds ahead for "build now, fly next round" and for the event forecast. |

Time: every level answers synchronously in the host thread; targets (measured by the simulation tool) are a median
under 20 ms and p95 under 200 ms for Normal, p95 under 1 s for Hard at 8 players; if Hard needs more, `"ai": {
"worker": true }`. The table's time per round and `aiFallback` play Normal Tycoon. The board adds a short thinking
pause before an AI player's Lock in shows (0.6–2.5 s, from the round and seat, not random, as Copper Pipes' `aiThinkMs`,
E-104), so people don't see AI players lock in at once.

### Simulations from the start

Two tools, written in phase 1 together with the rules (patterned on `scripts/pipes-sim.ts` and
`scripts/pipes-characters.ts`, E-087, E-118):

- **`scripts/nebula-sim.ts`** (`npm run sim:nebula`): whole games of AI players on games-service's runtime
  (`GameRuntime`, as a table runs them), each order asked of `ai()` with the seat's view and the AI's own random stream,
  submitted as an intent and checked by the rules. Options: `--players 2..8`, `--games`, `--map pocket|ring|spiral|auto`,
  `--length`, `--events on|off`, `--modules on|off`, `--toll 1|2`, `--ai level:character,…`, `--orders` (balanced
  seating: the game with seed S plays the ((S − 1) mod P)-th of all P distinct orders of the line-up, so every
  character sits in every seat and every pair at every distance equally often, E-118), `--timeouts p` (a share of
  seats that never lock in, to play the time-out path), `--change p` (a share of Lock ins changed and locked again, to
  play *Change*), `--seed`, `--replay SEED` (one game's orders and outcomes in words), `--json`.
- **`scripts/nebula-characters.ts`** (`npm run sim:nebula-characters`): the studies below, in parallel jobs, `--out
  DIR` keeps every job's results and resumes; writes the tables for `docs/nebula-express-ai.md` (the results page, as
  `docs/copper-pipes-characters.md`).

**Metrics**, per AI player: win rate (a shared win counts 1/k to each of k winners) with its 95 % Wilson interval, %
of par (par = 1/players), mean Smiles and where they came from (fares, own lanes, traits, tips converted, Grand
network, the −1 penalties), mean place (tied seats share their places), deliveries and mean trip distance, tolls paid
and earned, lanes claimed (by length), clashes won and lost, modules bought, the order mix, decision time (median,
p95). Per game: rounds played and how it ended (rounds, last lane, deck), lanes left, the share of ties, the beacon's
first holder's win rate (the start player's edge). **Problems** (any one fails the run and exits 1): a refused AI
order, an orders phase that never ends (a deadlock: an AI player that never locks in), no progress in 500 steps (a
stall), a crash, a game that does not end within the rounds, a log that does not replay to the same state.

**Studies** (each at 2, 4 and 8 players, plus 3, 5, 6 and 7 for the game study; on each map, and in the default
settings unless named):

1. **Characters at the same level** (Easy, Normal, Hard separately): 4 players: each of the five four-character
   line-ups in all 24 orders; 5 players: one of each in all 120 orders; 8 players: two of each of four characters
   (the five line-ups, balanced orders); 2 players: the 20 ordered pairs.
2. **Levels against each other**, one character at a time (each of the five): half-and-half tables (1 v 1, 2 v 2,
   4 v 4) Easy–Normal, Normal–Hard, Easy–Hard; mixed tables (4 players: Easy, Normal, Hard, Normal; 8 players: three
   Easy, three Normal, two Hard).
3. **The game itself**: Normal players of mixed characters, every map × every player count × the settings
   (length, events on/off, modules on/off, toll 1/2), for the game's own numbers (below).

Sizes: development runs of 1,000–3,000 games a line; the release study enough for about ±1 point on a win rate at 4
players (about 7,000 games a line; Copper Pipes used 24,000 for ±0.5). A game here has 10–18 rounds of up to 8
decisions, more work than a Copper Pipes game; the tool reports games per second so the study can be sized.

### Tuning targets (before the release)

| Target | Measure |
| --- | --- |
| Levels clearly ordered at every player count and on every map | Half-and-half tables of the same character: Hard's half wins **≥ 60 %** against Normal, Normal's **≥ 60 %** against Easy (so Hard about 70 % or more against Easy); mixed tables Hard > Normal > Easy with intervals that don't overlap |
| No character far behind or ahead | At the same level in the default setup (suited map, Standard length, events and modules on, toll 1¢): every character between **75 % and 130 % of par** at 4 and 8 players; none below 70 % in any setting |
| Every character best somewhere | Each character is the strongest (or within the best's interval) on at least one map or setting (the table above is the hypothesis) |
| Clean play | **No refused orders, no deadlocks or stalls, no crashes, no replay mismatches** in every run; decision times within the limits above |
| A small start player's edge | The company that holds the beacon first wins within **95–110 % of par**, and no seat stands out beyond its interval |
| A healthy game (all-Normal, mixed characters) | Every order is chosen at least 10 % of the time; tolls are 10–30 % of all ¢ earned; the suited maps end by the last lane in 20–50 % of games; 0.2–1 clashes a round at 4–6 players; 6–14 deliveries a company in a Standard game; ties under 5 %; the end's penalty under 2 Smiles a company on average |

**The game's numbers expected to move** with the simulations (each change recorded with its before and after):
the fare table (above all the long trips, 10 and 12), the own-lane bonus and its cap, the toll (1¢) and the apology
coin, the starting 8¢, the income (1¢) and Recruit's +1¢, the hand limit (5), the module costs (Lounge, Toll pass and
Warp drive most likely), the trait bonuses (+3 for Shy, In a hurry, Thrill-seeker, Sightseer), the Grand network bonus
(perhaps per map, as the maps have 3, 6 and 9 clusters), the event deck (how many *Calm skies*, how often Comet and
Nebula), the round counts (10/14/18) and the maps' lane counts (how often a game ends by the last lane), and the trip
distance mix. The rules for players then say what the levels and characters do, with the results in round numbers
(as Copper Pipes' E-119).

**Tests in `npm test`:** a short simulation (a few hundred games over the maps at 2, 4 and 8 players, with time-outs
and changes) failing on any problem; Hard ahead of Normal and Normal of Easy by a margin at 2 players; the never-peek
test; `null` once locked in; exact replay from seeds; the balanced orders.

**Awards** (16, none with the platform's `quick-draw` or `deep-thinker` ids): Space Tycoon (most fares), Toll Baron
(most tolls received), Frequent Flyer (most tolls paid), Long Hauler (longest single trip), Grand Tour (most clusters
served), Busy Builder (most lanes), Hyperlane Hero (most length-3 lanes), Tour Guide (most trait bonuses), Party
Planner (most festival deliveries), Full House (most passengers in one Fly), Tip Jar (most tips), Gadgeteer (first to
three modules), Claim Jumper (most clashes won), Unlucky Dispatch (most clashes lost), Homebody (most trips from or to
the home star), Busiest Lane (owner of the lane flown most often). The simulation tool reports how often each is
given, so that every one comes out.

## 10. Technical plan

### Files

```
games/nebula-express/
  manifest.json        turnModel "simultaneous", players 2–8, seatLayouts [2,4,6,8], facing "any",
                       lobbyButton "top-right", quietIntents ["select"], skipTimers ["start","show",…pick0–7],
                       settings and AI options of section 3, simulation supported
  rules.ts             defineGame adapter: seats ⇄ companies, intents, timers, views, isOver, awards, describe
  engine/
    state.ts           types and the plain-JSON state
    setup.ts           companies, deck dealt from the map, events, Spaceport
    orders.ts          checking a selection, Lock in, time-out fallback
    dispatch.ts        resolving a round in dispatch order, clashes, events, income, end of round
    routes.ts          the graph, distances, fares, best routes (k shortest by three measures), tolls
    traits.ts, modules.ts, events.ts, scoring.ts, awards.ts
  ai/agent.ts, ai/characters.ts
  board.js, board.css  the board (section 5)
  deck.js, deck.css    the phone (section 6)
  how-to-play.md       rules for players, with the cover picture and a diagram
  assets/
    maps.js            the three maps as data (ES module), read by board, phone and rules
    layout.js          board boxes per facing and layout, shared with the layout test
    turn.js            the phone's map turn from viewEdge
    sounds.js, sounds/ voices.js (synthesised alien voices)
    fonts/fredoka.woff2 (+ OFL.txt), images (section 7)
scripts/nebula-sim.ts, scripts/nebula-characters.ts (section 9), scripts/e2e/nebula_express.py,
scripts/nebula-maps.ts (draws the setting's map pictures)
tests/nebula-*.test.ts
```

The map data lives once, in `assets/maps.js`; if the rules' bundle cannot import from `assets/`, `engine/maps.ts`
mirrors it and a test keeps both equal (as Copper Pipes' `geometry.js` and `pipes.ts`, E-088).

### The state (sketch)

```ts
interface State {
  map: "pocket" | "ring" | "spiral";
  rounds: number; round: number; phase: "starting" | "drawing" | "orders" | "dispatch" | "over";
  settings: { events: boolean; modules: boolean; toll: 1 | 2; roundMs: number };
  seats: number[];                       // table seats in playing order
  companies: Record<number, {           // by seat
    name: string; kind: "human" | "ai"; home: number;
    smiles: number; credits: number; modules: string[];
    hand: number[];                      // passenger card ids (secret)
    delivered: number[];                 // card ids, in order
    stats: Record<string, number>;       // for awards and the result table
  }>;
  owner: Record<number, number>;         // lane id → seat
  cards: { species: number; from: number; to: number; fare: number }[]; // the game's deck, dealt at setup
  deck: number[]; port: (number | null)[];
  beacon: number;                        // seat that goes first this round
  event: Ev; next: Ev; eventDeck: string[]; // Ev = { kind, lane?, cluster?, star?, wormhole? }
  selection: Record<number, Order | null>;  // quiet, secret until the reveal
  locked: Record<number, Order>;            // secret until the reveal
  last: RoundLog | null;                    // public after the reveal: every order and its outcome
}
type Order =
  | { kind: "fly"; trips: { card: number; lanes: number[] }[] }
  | { kind: "build"; lanes: number[] }
  | { kind: "recruit"; take: ("deck" | 0 | 1 | 2 | 3)[] }
  | { kind: "refit"; module: string };
```

### Intents, views, events, timers

- `select` (**quiet**, D-403): the whole selection, any time during *Orders*; checked for shape, kept as the seat's
  selection. `lock` (a move): `{ round, order }`; checked fully (affordable, routes valid on the round-start map and
  the event, cabins, hand room, module rules); stale rounds refused politely. `unlock` (a move): `{ round }`, before
  the reveal only, takes the Lock in back (*Change*). When the last company locks in (or the
  timer `round` fires), the rules resolve the whole round at once (deterministic) and go to *Dispatch* with the timer
  `show` set to the computed animation length; `onTimer("show")` opens the next round. `start`, `pick0`–`pick7` and
  `go` for choosing who starts, as Copper Pipes (E-098, E-101).
- **Views:** a seat's view has the public position, its own hand and selection, what it may do (`orders`: for each
  order whether it is possible and why not; for Fly the ready passengers with their three best routes, computed by the
  rules from public facts and the seat's own hand, as Copper Pipes' `previews`), `myTurn: true` while it has not
  locked in during *Orders*, and its own lines of the last round. The board's view has the public position, who has
  locked in (not what), the forecast and, after the reveal, `last`. No view has another hand or an unrevealed order.
- **Events** for the UIs: `reveal` (all orders), then one `dispatch` per company (its order and outcome: lanes won and
  lost, flights with routes, tolls, fares, bonuses, recruits, module), `roundEnd` (income, beacon, event), `final`
  (scoring steps). Everything needed to draw the position is in the views; events only animate.
- **Determinism:** shuffles, trip dealing, event targets and the start draw use `ctx.random()` only; route ranking
  breaks ties by lane id; views draw nothing random; the alien voices' syllables come from the move number.

### Tests and checks

- Rules: setup per map and player count (homes, hands, Spaceport); every order legal and refused with the state
  unchanged (`tests/kit.ts` style); clashes in dispatch order (lanes, chains, the Spaceport); routes, distances, fares,
  traits, tolls (setting and Nebula), modules, every event; the end by rounds, by lanes and by an empty deck; final
  scoring and shared wins; time-outs with and without a selection; `onSeatChanged` mid-round; exact replay from logs.
- Privacy: no seat's view and no board view holds another hand or an unrevealed order; the AI chooses the same
  whatever the others hold (never peeks).
- Maps: every map connected, planar (no crossing lanes), stars at least 82 px apart and names clear of lanes, eight
  homes, every dealt trip reachable, the map pictures current.
- Board layout: every box clear of plates, badges, docks, corner arrows and the Lobby button by 6 px in all four
  facings and layouts 2/4/6/8; player colours' contrast.
- Sounds: the gain order from the measured files (as `copper-pipes-sounds.test.ts`).
- AI: the tests of section 9 (a short simulation failing on any problem, level order, never peeking, replay).
- Browser (`scripts/e2e/nebula_express.py`, its own shard): a whole game with a board, two phones (390 × 844 and
  320 × 568) and AI players: privacy, the phone layout rules (primary button on screen), planning and locking in each
  order, a clash, the reveal and dispatch, the four facings (names and panels turned, plates facing their seats), the
  time-out with a selection, the sounds asked for, the Winner badge and the summary.

### Phases and effort

The engine, the AI players and the simulations come first, so that the rules are tuned before the board and the art
are made (Klaus).

| Phase | Pull request | Rough effort |
| --- | --- | --- |
| 0 | This design (E-121) | done |
| 1 | The engine and rules with the maps as data; AI players (five characters, three levels); `nebula-sim` and `nebula-characters`; tuning of the game's numbers and the AI players to the targets of section 9, with the results page `docs/nebula-express-ai.md`; a plain board and phone (enough to play and for the bundle test); rules for players; tests | 4–5 working days |
| 2 | The look: the art (about 70 images and 17 sounds, approved), Fredoka, the board's animations and orientation, the phone's screens, the browser check | 3 days |
| 3 | Playtest rounds with Klaus (as Copper Pipes' E-090 to E-120), with the simulations run again after rule changes | ongoing |

About a week and a half of work before the first table game. Each phase takes a new calendar version
(`check-game-versions.ts --fix`) and records its decisions.

## 11. Klaus's answers, and later variants

Klaus approved the design on 17 Dec 2026 with these answers to its open questions (E-121):

1. **Liners** are shown during flights only; they have no position on the map between flights.
2. **Time per round:** no limit by default, with Copper Pipes' choices (7 to 120 seconds).
3. **Lock in can be changed** until the last company locks in; then the reveal starts at once. With a time limit, the
   time ends the orders.
4. **Credits are public** on the seat plates, with the Smiles.
5. The points are called **Smiles**, with their own icon (a bubblegum bubble with a grin), never a star.
6. **−1 Smile for every undelivered passenger** at the end stays.
7. **Teams, a solo game and a fourth map** are later variants (below).
8. **Fredoka** is bundled (SIL Open Font License 1.1, section 7).
9. The **final Higgsfield set** for the look (phase 2) is approved.

Klaus also asked for the AI part to be expanded: characters and levels tuned by simulation, as for Copper Pipes
(section 9).

**Later variants** (not in the first version):

- **Teams of two**, partners opposite, at 4, 6 or 8 players (as Copper Pipes' teams, E-092): a shared score, and a way
  for partners to see each other's order before the reveal.
- **A solo game**: one company against the clock of the rounds, with a best score per map kept on the table
  (`storage`).
- **A fourth map**: a long *Comet Belt* for 2 players.

Nothing is open that blocks phase 1; the numbers of this document are starting values for the simulations.

## 12. Phase 1: what changed, and finding stars (E-122)

Phase 1 built the rules, the AI players, the simulations and a plain board and phone (decision E-122, results in
`docs/nebula-express-ai.md`). Where it differs from the sections above, this section counts.

**Finding stars (Klaus).** Players don't know where fantasy stars are, as they would know real places:

- *Names:* the maps mix real star names (Antares, Vega, Sirius, Rigel, Betelgeuse, Polaris, Aldebaran, Deneb,
  Capella, Spica, Arcturus…) with short fantasy ones, and a real star keeps its real colour where a kind fits it
  (Antares, Betelgeuse, Aldebaran, Arcturus: Ember; Vega, Rigel, Sirius, Deneb, Spica: Ice; Capella, Polaris, Procyon:
  Sun; Garden stars are all fantasy). Every cluster is named after a real star in it ("Kochab Shoals"), so a place
  can be named with its cluster. No two names on a map share their first three letters or differ by fewer than three
  letters (`scripts/nebula-maps.ts`, checked by a test). The draft names and cluster names of section 4 are replaced.
- *On the phone, private:* every passenger shows a small map of the whole galaxy with its two stars marked (and its
  route when one is planned); every star name on the phone (passengers, events, results, lanes) is a button that opens
  the phone's own map with that star pulsing and its cluster named. Nothing of it is sent to the table.
- *On the board, public:* every star's name is always shown, turned to the reader; the event's and the forecast's
  stars are ringed (the forecast's dashed), a Nebula's cluster hazed.
- *Pointing, by choice:* the phone's map has **Point at *star* on the board**: the star pulses on the board in the
  player's colour with their name for 4 s. It is the quiet intent `point` (D-403): logged and replayed, it changes
  nothing but the time of the player's last point, and the rules refuse another within 3 s. Browsing the phone's map
  never points (the browser check asserts it), and AI players never point.

**Continuity of play.** Section 5's pacing changes: there is no phase in which the rules wait for the board. When the
last company locks in (or the time runs out) the rules carry out the round and open the next one at once; the board
shows the round that was (order tokens at every plate, then each company's order: a liner flying each route and
leaving a trail, coins flying to the lanes' owners, the alien popping out with a chirp and its Smiles, beams for new
lanes and a fizzle for a lane lost to an earlier company), while the phones already choose. The board's `whenIdle`
holds the AI players until it has shown everything, so they lock in after the show, as people would. The phone keeps
the last round's results in a card at the top of the next round's screen.

**Art and sound files.** The board and the phone use these files from `assets/` when they exist, and plain drawn
stand-ins until then: `bg-<map>.webp`, `nebula-<tint>.webp` (pink, lemon, mint, tangerine, cyan, lavender),
`star-ice|sun|ember|garden.webp`, `home-station.webp`, `liner-top.webp`, `alien-<species>.webp` (blorbs, zippa,
glimmerine, rumblebelly, wobble, nana, moxxi, fizzwick, grubbins, kai, quasar, lulu, bonk, zyx, honkettes, squidge),
`order-fly|build|recruit|refit.webp`, `coin.webp`, and `sounds/<cue>.mp3` for the cues of section 8 (end, comet,
clash, festival, launch, dock, build, reveal, bell, toll, module, recruit, nebula, round, flight, ready; the aliens'
voices are always synthesised). `assets/art.js`, written by `npm run nebula:art`, lists the files present, so nothing
asks for a file that is not there.

**The AI players.** Five characters (Tycoon, Tour guide, Toll baron, Explorer, Shuttle) as weights on one evaluator
(`ai/characters.ts`), three levels: Easy (this round only, its first route, noise, a slip now and then), Normal (plans
its passengers' trips: what each still needs in lanes and credits and how many rounds), Hard (Normal, plus the risk of
losing a lane or a Spaceport passenger to a company earlier in the dispatch order, the event forecast, tolls that
would help the leader, and a look two rounds ahead: its best six orders, each followed by its best orders in the
rounds after, imagined from its own view). The tuned weights and the results are in `docs/nebula-express-ai.md`.

**Who starts.** The first beacon holder is drawn by the rules at the start (no pick on the board yet: phase 2). The
beacon stays with its holder for round 2 and moves one seat a round from round 3: when it moved after round 1, the first
holder was last in round 2, when claims first clash, and won 85 % of par at 8 players.

