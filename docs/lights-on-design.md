# Lights On: concept

A game for 2 to 8 players about power lines and a secret. A storm has blacked out the city. The crew lays cables from
the power plant to light the districts before dawn. Some players are secretly stargazers, who love the dark sky and
want the city to stay dark.

Status: first playable version built (E-210), hidden from lobbies as a test game. Klaus chose the title and the painted
night city (22 Dec 2026). The numbers come from simulations of the real game with its AI players (below), not from play.
The code: `games/lights-on/`; the numbers in one place: `RULES` in `engine/core.ts`.

## Rules on one page

**Goal.** The crew wins the round when enough lights are on (the table below). The stargazers win when dawn comes first.

**Set-up.** 11 × 7 squares; the power plant in the middle, six districts at the edges. The two near ones (middle left
and right) are worth 1 light, the four in the corners 3. One corner district, nobody knows which, has a **faulty
transformer**: when it is reached, it gives no light. Each phone shows, secretly:

- a **role**. Everybody knows how many stargazers there are, not who (E-215). Only with two players one role card more than
  players is used, and one stays unseen:

  | Players | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | Crew | 2 | 2 | 3 | 3 | 4 | 4 | 5 |
  | Stargazers | 0–1 | 1 | 1 | 2 | 2 | 3 | 3 |
  | **Lights the crew needs** | 3 | 8 | 8 | 5 | 8 | 5 | 6 |
  | **Cards in a round** | 60 | 58 | 46 | 57 | 57 | 60 | 60 |

- a **favourite district**: crew members want it lit, stargazers want it dark. It is never the faulty one, and a
  stargazer's is always a far corner;
- a **hand of 5 cards** from a deck of 60. Where the table says fewer, the others are put aside unseen: dawn comes earlier.

**Your turn:** do one thing, then draw a card.

1. **Lay a line.** Fling it onto the board, drag it to a square, tap to turn it, let go. It must be connected to the
   power plant, and every side that touches another card must match: cable to cable, no cable to no cable.
2. **Play an action card**, by dropping it on a player's box, a line or a district.
3. **Throw a card away**, face down.

| Lines | 40 | Actions | 20 |
| --- | --- | --- | --- |
| Straight | 11 | Blown fuse: that player can't lay lines | 6 |
| Corner | 12 | New fuse: repairs one, your own or another's | 6 |
| T-junction | 7 | Cable cutter: takes one line off the board | 4 |
| Crossing | 4 | Telescope: look at a corner district; say what you like about it | 4 |
| Dead end | 6 | | |

**The power is real.** A district counts only while its line is connected. Cut a line, and everything behind it goes
dark until somebody mends it.

**End of a round.** At once when the crew has its lights, or at dawn: the deck is empty and nobody has a card left. All roles are shown.

**Points.** 1, 2, 3, 5 or 7 rounds, a setting. Winners of the round get 3 points each. Everybody gets 2 more when their favourite district is as
they wanted it. Most points wins.

**What makes it its own game.** The start in the middle, lines that lose their power, lights to add up, the faulty district
and the favourites. An honest player pulling towards a favourite looks like a saboteur, and with two players the
favourites carry the game when no stargazer is dealt. The rules text, cards, names and art are our own.

### What the simulation says

`npm run sim:lights-on` (`scripts/lights-on-game-sim.ts`) plays the real game on games-service's runtime with its AI
players, each seeing only its own view: the crew lays what helps most and remembers who made things worse, stargazers
do the most harm they can. 1,000 rounds for each table, level Normal, 22 Dec 2026:

| Players | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Crew wins (± 3) | 48 % | 48 % | 46 % | 52 % | 53 % | 45 % | 55 % |
| Points of a crew member | 2.7 | 2.9 | 2.9 | 2.7 | 3.0 | 2.4 | 2.9 |
| Points of a stargazer | 4.1 | 2.5 | 2.5 | 2.8 | 2.3 | 3.1 | 2.4 |
| Favourite as wished, crew | 44 % | 75 % | 75 % | 56 % | 73 % | 51 % | 64 % |
| Favourite as wished, stargazer | 92 % | 48 % | 45 % | 67 % | 43 % | 71 % | 51 % |
| Turns in a round | 41 | 50 | 39 | 47 | 48 | 52 | 50 |

- **The numbers before this were too kind to the crew.** They came from a timid stargazer AI, which passed up its most harmful
  moves until late in the round. Measured with one that plays to win, and after Klaus had found the stargazers at a disadvantage
  in play, the table, the deck and the roles were set anew (E-215).
- **The number of stargazers dealt decided most:** with an unseen role card a round was as good as won for the crew when few
  were dealt. So the number is now fixed and known. With two players the doubt is the game: without a stargazer (one round in
  three) the crew always wins, with one it wins a quarter of the rounds.
- **Looking helpful doesn't pay** among AI players: a stargazer that passes up small harm in the first quarter of a round does no
  better (3, 5 and 8 players, 500 rounds each), and one that passes up more loses 5 to 8 points of its win rate. It stays simple.
- **Fewer crossings and T-junctions, more corners** make the way longer and a cut or a dead end worth more.
- **Dead ends are the sharpest knob:** two more, and fewer good lines, cost the crew 30 to 45 points at 3 to 8 players (rough simulation).
- **Easy AI players** make a poor crew: among themselves it wins 18 to 54 % of the rounds from 3 players on (4 players
  is the hardest), and 68 % with two (300 rounds each).
- **Length:** 39 to 52 turns, so about 15 to 25 minutes a round at half a minute a turn: one round is a game.

Real people bluff better and read each other better than this, so expect the numbers to move.

## The board

![The layout to scale](lights-on/layout.webp)

1920 × 1080: squares of 120 px (1320 × 840), seat plates on all four sides (240 × 92, three above, three below, one at
each end), strips of 156 px at the left (lights, cards left, round, every player's last move, which a finger scrolls) and right (discard,
the time to dawn, with Dawn at the top; Starview).
Line cards look the same from every side, so nobody sits on the wrong side of the table. Remote players and phones
without reach to the board can lay their card on the phone's own small map.

**A card on its way** (E-211): it is flung, or put on a square of the phone's small map, and flies there on the board. It leans
until it lies where it may be played; then it is straight and framed in green, and still needs *Lay it*, on either screen.
Dragging it moves it on the phone's map too. Back to one's own box, or *Take back*, returns it to the hand. Terminals show
where cables meet the plant and the districts; used and thrown cards make a pile in the bin.

**A game's course** (E-214): the table chooses who begins, or a light runs round the boxes. After a round the results count
down to the next one, with *Stop*; after the last of several rounds the results come first, then the winner, and buttons in the
left strip show both again. 1, 2, 3, 5 or 7 rounds.

## The look

Three directions were tried:

| | |
| --- | --- |
| **A · Painted night city** (chosen) | ![A](lights-on/a-painted.webp) |
| **B · Switchboard** | ![B](lights-on/b-switchboard.webp) |
| **C · Paper cut** | ![C](lights-on/c-paper.webp) |

Klaus chose **A**. It is the richest and tells the story by itself: laying a line wakes up a street. **B** is handsome, but looks like
Copper Pipes again. **C** reads best from far away; its clear, bright cable should be taken over into A.

Title picture, the phone, the cards and the townspeople in style A:

![Title](lights-on/title.webp)

| Phone | Cards | Townspeople (portraits for the seats) |
| --- | --- | --- |
| ![Phone](lights-on/phone.webp) | ![Cards](lights-on/cards.webp) | ![People](lights-on/people.webp) |

The townspeople are public and say nothing about the role: everyone could be a stargazer. There are sixteen, eight women and
eight men; a player starts with one that goes with their name, where that is a common one, and can choose another (E-213).

**The city without lines** is one painting under the whole map (E-214), dark and lit, so that no square repeats and none has an
edge. When the crew wins, the lit one spreads from the plant.

**Making the tiles.** Each street exists twice, dark and lit, as the same picture (`scripts/lights-on-art.py` makes both from
one painting, seen from straight above so that it can be turned). The board shows the dark one and fades the lit one in. The cable is drawn by the game on top, so that it is always sharp and meets the next card exactly. The
pictures here are concept art: their grids are not 11 × 7 and their cables do not always meet.

## The night sky

The stars behind the city are real (E-212): the half of the sky above the table's place at the moment the game began.

- **What:** some 480 stars (all to magnitude 3, and those the figures need), 38 constellations, 11 galaxies, clusters and
  nebulae, all planets and the Moon; never the Sun. About half of them are up at a time. The data is baked in
  (`assets/sky-data.js`, made by `scripts/lights-on-sky.py`); planets and Moon are computed (`assets/astro.js`).
- **Where and when:** the board tells the rules once the moment and its time zone's place (whole degrees). The setting *Place
  for the stars* can name a city or a latitude and longitude instead; the table remembers it like any setting.
- **How:** the zenith in the middle of the board, the horizon along the rim, north up and **east at the left**, as on a star
  chart (`MIRROR` in `astro.js`). Shapes are true in the middle and stretched only toward the rim. Stars and lines never turn;
  names, letters and the info card turn to the board's front with the orientation buttons.
- **In play** the stars shine faintly on squares without power and fade where the light comes on.
- **Starview** (the button at the right) turns the city nearly black and holds the game for people and AI players alike. A tap
  names the nearest star, planet or galaxy; for a star also its colour and kind, its distance where that is well known, and how
  bright it looks. It ends with the button or after two minutes without a tap. It works between rounds too, where the countdown
  waits, and after the game, where it is each board's own.
- **Dark city:** when the stargazers win, this sky takes the place of the painted Milky Way on the board, over a faint city; names and lines come in
  Starview.
- **Shooting stars** cross it anywhere and in any direction, only where there is no light.

## Animations

| When | Board | Phone |
| --- | --- | --- |
| Always | The plant glows and breathes; now and then a shooting star, with a quiet rumble |
| The game begins | A light runs round the players' boxes, slows down and stops | |
| Starview | The city fades to the stars and back, slowly, with a breath of wind | The game waits | The lantern flickers softly |
| A card is flung | It sails in, casts a shadow, sparks at its loose ends | The card slides out of the toolbox |
| A line is laid | Relay clack; a spark runs from the plant to the new card; windows light up house by house | A short buzz |
| A district is lit | The current rushes in, all lamps flicker on, a warm glow spreads, the counter climbs | The favourite glows if it was yours |
| Dead end | The torn cable sprays blue sparks for two seconds | |
| Blown fuse | Pop and smoke on the player's box; its lamp goes out | The toolbox turns dark, the line cards grey |
| New fuse | It is screwed in; the lamp comes back | The light returns |
| Line cut | Everything behind the cut goes dark, square by square, the hum falls | A buzz if your favourite went dark |
| Telescope | A beam of moonlight on the district, for all to see | Only you see what is behind it |
| Dawn comes | The sky turns from teal to rose over the round | |
| The winner | Warm lights go on all over the city behind the announcement | |
| End of the round | Crew: the whole city lights up, from the plant outwards. Stargazers: all lamps fade and the real night sky appears | Your role card turns over |

With reduced motion, everything only fades.

**A test:** [`lights-on/animation-test.mp4`](lights-on/animation-test.mp4) (18 s, with sound): cards fly in, the current runs, the
theatre lights up, a line is cut and mended. Made from two pictures only, dark and lit, by `lights-on/animation-test.js`
(expects both as 1280 × 720 JPEGs), as the board would do it.

## Sound

On the board only, as in our other games, through the table's sound setting; phones vibrate. The concept's recordings are
in `lights-on/sounds/`, the later ones in `art/lights-on/sounds/` (all text-to-audio through Higgsfield);
`scripts/lights-on-sounds.sh` trims and levels them. How loud each is: `GAINS` in `games/lights-on/assets/sounds.js`.

| File | For |
| --- | --- |
| `relay` | A line is laid: the most frequent sound, short and soft |
| `current` | The spark running along the line (made again) |
| `district` | A district is lit |
| `sparks` | Dead end, faulty transformer |
| `blown`, `fixed` | A blown fuse; a new fuse (made again, with a small bell) |
| `blackout` | A line is cut |
| `cheer`, `night` | The end of a round: the city is lit, or it sleeps |
| `swoosh` | To Starview and back |
| `meteor` | A shooting star passes |
| `hum` | Background: louder with every lit district; off unless switched on in the board's settings |

The hum rising with the lights is the immersive part: a dark city is silent, a lit one is alive.

## Open questions

1. Is the two-player game worth having, or is it 3 to 8?
2. The name: a web search found no board or card game called *Lights On* (22 Dec 2026); that is no trademark check.
