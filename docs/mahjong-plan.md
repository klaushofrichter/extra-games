# Mahjong: plan

A plan for a new game for Game Table, **Mahjong**, in this repository (decision E-163). Nothing of it is built yet; this
document is what the game will be built from, in the phases of section 13. Klaus's decisions are marked *(Klaus)*;
everything else is a proposal he can change. Open questions are collected in section 14.

Contents: [1 Modes](#1-one-game-two-modes) · [2 Rule sets](#2-rule-sets) · [3 Hong Kong rules](#3-the-hong-kong-rules-as-we-implement-them) ·
[4 Claims](#4-claims-the-window-and-its-flow) · [5 Solo](#5-solo-mahjong-solitaire) · [6 Board and phone](#6-board-and-phone) ·
[7 Intents and views](#7-intents-views-timers) · [8 AI](#8-ai-players) · [9 Art](#9-tile-art) ·
[10 Backgrounds and sound](#10-backgrounds-and-sound) · [11 Settings](#11-settings) · [12 Tests](#12-tests) ·
[13 Phases](#13-phases) · [14 Open questions](#14-open-questions-for-klaus) · [15 Sources](#15-sources)

## 1. One game, two modes

*(Klaus)* One game, id `mahjong`, name **Mahjong**, in this repository. The number of seated players picks the mode:

| Players | Mode | Seat layout | Where it is played |
| --- | --- | --- | --- |
| 1 | **Solo**: Mahjong solitaire, matching free pairs until the board is empty | 1 (south, the platform's solo seat, D-282) | on the board; the phone has Hint, Undo, Reset, New deal |
| 3 | **Three players**: the classic game for three (section 3.9), phase 4 | 4, one edge empty | hands on the phones, the table on the board |
| 4 | **The classic game**: four players, AI players allowed | 4 (south, west, north, east) | hands on the phones, the table on the board |

So the manifest has `"players": [1, 3, 4]` (`[1, 4]` until phase 4), `"seatLayouts": [1, 4]`, `"facing": "any"`,
`"turnModel": "simultaneous"` (claims are answered by several seats at once; FreeCell and Nebula Express use it too),
`ai.supported: true` (the AI plays only in the 3 and 4 player modes; solo has none: an AI player at a one-seat table
makes it a two-player table, which the game does not take).

**Research verdict on 2 and 3 players** *(Klaus: permitted if the game can really be played that way)*:

- **Three players: yes, a real variant.** Three-player mahjong (*sanma*) is an established game, played mostly in
  Japan, Korea and Malaysia, with its own rule sets in Japanese leagues and online services; its usual changes to the
  four-player game are fewer tiles (the characters 2 to 8 removed), no chows, and one seat wind fewer (sources 1, 2, 5).
  Hong Kong rules have no official three-player form (Cantonese even has a saying for a table that can't play,
  "三缺一", three missing one), but the sanma changes carry over cleanly: proposal in section 3.9, phase 4.
- **Two players: no.** There is no established two-player form of the Chinese or Hong Kong game. What exists are house
  suggestions (one suit and the honours, two walls; source 3) and American mah jongg's *Siamese* game, which belongs to
  the American rules with their yearly card (source 4), not to ours. With two people seated, the lobby already says
  "needs 1, 3 or 4 players" and they add AI players, as Klaus decided for that case.

**Platform fit.** Everything above uses the platform as it is: a one-seat layout for solo, the four-seat layout for 3
and 4 (three players leave one edge empty; the turn order skips it), AI players through the lobby. One wish for
games-service, not needed: settings that apply only at a number of players (`when: { players: [1] }`), so that the
solo settings hide at a table of four and the other way round. Until then the labels say which mode a setting is for.

**Turn order and seats.** At a real table play passes to the right, which seen from above is counter-clockwise: south →
east → north → west, the seat numbers 0 → 3 → 2 → 1. The *seat winds* (East, South, West, North) are the players' roles
for a hand, not the board's edges; the UI always says "East wind" or "dealer", never "east" alone, so the two never mix.

## 2. Rule sets

*(Klaus)* Rules chosen in the game settings, Hong Kong (simple scoring) the default. The setting `rules` exists from
the start with one value, so the manifest and the rules for players need no change when a second one comes.

| Rule set | What it needs beyond Hong Kong | Cost | Verdict |
| --- | --- | --- | --- |
| **Hong Kong (Old Style)** | Its faan table (~30 items), simple payments, flowers built in | M (the base) | **Phase 1, the default** |
| **Chinese Official** (MCR, Guobiao) | 81 fan with an 8-fan minimum; flowers worth 1 each and not counting toward it; the "account once" and exclusion principles (which fan imply others) are the hard part; no dealer advantage, fixed 8-point base payments; seven pairs and knitted hands as extra win shapes | L: the scoring is 2–3 times Hong Kong's, plus ~200 reference hands as tests; flow, claims and flowers are shared | **Second, if wanted** (phase 5): it shares the engine, the flowers and the Chinese look |
| **Japanese (Riichi)** | No flowers (against our *(Klaus)* flowers decision, so off in that rule set), riichi declaration and sticks, furiten (three kinds), dora / ura-dora / kan-dora, red fives, ~40 yaku, fu calculation, honba, tenpai payments at a draw, abortive draws; a strong AI needs defence | XL: new mechanics in engine, phone and AI | Later, only on demand. Its sanma would be the most authentic three-player game |
| Taiwanese (16 tiles) | 16-tile hands, its own scoring | XL | Not planned |
| American (NMJL) | A card of hands published every year, copyrighted by the League | — | Not possible without a licence |

**Recommendation:** Hong Kong only until the game is approved; then Chinese Official if Klaus wants a second rule set;
Riichi only if the table has Riichi players.

## 3. The Hong Kong rules as we implement them

The common Hong Kong Old Style game as in sources 6 and 7, with flowers *(Klaus)*. Where sources differ, the choice is
named and can be changed (most are settings).

### 3.1 Tiles

144 tiles: three suits (characters 萬, dots 筒, bamboo 索), each 1–9, four of each (108); winds East, South, West, North
and dragons Red 中, Green 發, White, four of each (28); flowers Plum, Orchid, Chrysanthemum, Bamboo and seasons Spring,
Summer, Autumn, Winter, one of each, numbered 1–4 (8). In the state a tile is an id 0–143; its kind is a number 0–33
for the 136 playing tiles and 34–41 for the bonus tiles. Every tile face carries a small index (1 萬 / "1C", "E"), so
players who don't read Chinese can play.

### 3.2 The deal

- **First dealer:** drawn at random (`ctx.random`) and shown with two dice rolled on the board. The dealer is East;
  the seat winds follow in turn order.
- **The wall:** the 144 tiles shuffled with the hand's random stream (with the setting *Deal number*, a stream of its
  own per hand, as Last Card does: the same number deals the same tiles). The board draws it as the square wall of
  four sides with 18 stacks of two; drawing takes from the live end, replacement tiles from the other (dead) end.
  No fixed dead wall: the hand is a draw when the next draw has no tile.
- **Hands:** 13 tiles each, the dealer a 14th. **Flowers in the deal:** starting with the dealer and going round in
  turn order, each player sets their flowers and seasons aside face up and draws replacements from the dead end, until
  no one holds one (the rules do it at once; the board animates it).

### 3.3 A turn

1. **Draw** from the live end (not for the dealer's first turn, nor after a pung or chow). A flower or season is set
   aside at once, with a replacement from the dead end, as often as needed.
2. Then, in any order the rules offer:
   - **Mahjong** (self-drawn) if the hand is complete and reaches the minimum (3.6);
   - **Concealed kong**: four of a kind from the hand, laid down with the two outer tiles face down, a replacement
     drawn; it cannot be robbed;
   - **Added kong**: the fourth tile onto an own exposed pung; the other players may rob it (4.3); if no one does, a
     replacement is drawn;
   - **Discard** one tile. The turn passes to the claim window (section 4), then to the next player.

### 3.4 Claims

A discard can be claimed for **Mahjong** (by anyone, if it completes their hand with at least the minimum), a **pung**
or **kong** (by anyone with two or three of the kind), or a **chow** (only by the next player, with two tiles making a
run). The claimed meld is exposed; after a pung or chow the claimer discards, after a kong they draw a replacement
first. Section 4 says how the claim is chosen.

### 3.5 A winning hand

Four sets (pungs, kongs, chows) and a pair, or **Thirteen orphans** (one of each terminal and honour plus a pair of
one of them). Seven pairs is not a Hong Kong hand. The win is detected by the rules *(Klaus)*: every split of the hand
into sets is tried (a proof in a scratch script took 0.01 ms for the tiles a hand waits for), and the split with the
most faan counts.

### 3.6 Faan

Bonus faan (flowers) do not count toward the minimum to win (source 6). Limit hands score the limit and nothing else.

| Pattern | Faan |
| --- | --- |
| Self-drawn | 1 |
| Concealed hand (no claimed set; concealed kongs allowed), won on a discard | 1 |
| All chows (four chows and a pair that scores nothing) | 1 |
| Pung or kong of dragons | 1 each |
| Pung or kong of the seat wind; of the prevailing wind | 1 each (2 when they are the same) |
| Win on the last tile of the wall | 1 |
| Win on a kong's replacement tile | 1 |
| Robbing a kong | 1 |
| No flowers or seasons (bonus) | 1 |
| Own flower, own season (the number of the seat wind: East 1 … North 4) (bonus) | 1 each |
| All four flowers or all four seasons (bonus) | 2 for the four (instead of the own tile) |
| Mixed terminals: only terminals and honours | 1 |
| All pungs | 3 |
| Mixed one suit: one suit and honours | 3 |
| Small three dragons: two dragon pungs and a dragon pair (the pungs' faan included) | 5 |
| Small four winds: three wind pungs and a wind pair | 6 |
| Pure one suit | 7 |
| Big three dragons (the pungs' faan included) | 8 |
| **Limit hands:** Thirteen orphans, Nine gates, All honours, All terminals, Four concealed pungs, Four kongs, Big four winds, Heavenly hand (the dealer's first 14), Earthly hand (a win on the dealer's first discard), all eight flowers and seasons | the limit |

The numbers are the common table as we read sources 6 and 7 (Small four winds and the dragon hands vary most between
tables; phase 1 checks every row against both); they live in one table in `engine/faan.ts` and are tested
item by item, so a change is one line.

### 3.7 Payments and score

- A hand of *f* faan (capped at the limit, setting: 8, 10 or 13 faan; default 10, the Hong Kong Mahjong Association's)
  is worth **2^f points** (0 faan: 1).
- *Setting "Who pays":* **Shared** (default): on a discard the discarder pays 2×, the others 1× each; self-drawn,
  everyone pays 2×. **Discarder pays all**: the discarder pays what all three would have paid; self-drawn as before.
- No dealer bonus (Hong Kong). Scores start at 0 and add up to 0; the ranking is by score, ties share a place.
- The board shows the winning hand with its faan items, then everyone's change, before the next hand (a pause with
  the board's *Next hand*, `skipTimers: ["hand"]`).

### 3.8 Dealer, rounds and the game's length

- The dealer **keeps the deal** when they win or the hand is a draw; otherwise it passes to the next player in turn
  order. When it has passed round to the first dealer again, the **prevailing wind** moves on (East → South → West →
  North).
- *(Klaus)* *Game length*, a setting: **One hand**; **One round of the winds** (default: East, at least 4 hands);
  **Two winds** (East and South); **Full game** (all four winds). The game ends when the last wind's round is over.

### 3.9 Three players (phase 4, a proposal)

The sanma changes on the Hong Kong rules: characters 2–8 out (116 tiles with flowers), no chows, three seat winds (East,
South, West; North stays as an honour tile), the deal passes round three seats, two players pay. Faan as in 3.6
(*All chows* and *Small four winds* can't happen). Own flower/season: numbers 1–3 by seat wind; the 4s count only as
bonus tiles. The AI and the tests are the same with these switches.

## 4. Claims: the window and its flow

*(Klaus)* Claims are not first-come. After every discard there is a **claim window**:

1. The window opens for every other seat. Each seat's view lists its legal claims (with the faan a Mahjong would
   score); the phone shows them as large buttons with a countdown, and buzzes. A seat with nothing to claim is
   answered for at once.
2. A player answers with **Mahjong**, **Kong**, **Pung**, **Chow** (choosing which run if there are two or three) or
   **Decline** (*Pass* before E-178), by phone, or on the board by dragging the discard toward their seat (section 6). An answer can be changed
   until the window closes.
3. **AI players decide at once, but their claim counts only when the window closes**, so a person is never beaten on
   speed. Their answers are in the state, not in any view.
4. The window **closes** when its time is up (setting *Time to claim a discard*, 3 to 20 s, default 5 s) or earlier,
   when every seat that has a choice has answered (AI players have, at once). It always stays open at least about 1 s
   (`claim` timer), so that an early close shows nobody whether anyone could claim; nobody sees who has a choice.
5. **Resolution:** Mahjong before pung/kong before chow. Two or more Mahjong claims: the player nearest after the
   discarder in turn order wins (one winner, the Hong Kong "head bump"). Then the claim is carried out (3.4), or the
   next player draws.

**Robbing a kong (4.3).** An added kong opens a window like this one, for Mahjong on the added tile only. A robber wins
with *Robbing a kong*; the kong is not made and the pung stays. A concealed kong can't be robbed.

**Replacement draws.** After a kong (exposed, added or concealed) and after a flower, the player draws from the dead
end; a win on that tile scores *Win on a kong's replacement tile* (after a kong) or *self-drawn* only (after a flower).

**Turn time.** Optional *Time per turn* (none by default; 15, 30, 60 s). When it runs out the draw happens by itself and
the player's selected tile (a quiet intent, as Copper Pipes does) or the drawn tile is discarded.

**What the window costs in time.** A hand has about 60–70 discards. With the 1 s minimum and early closing, people
only wait when someone has a real choice; the setting covers tables that want more time.

## 5. Solo (Mahjong solitaire)

*(Klaus)* Played on the board, seat south; tiles tapped on the board; the phone offers **Hint, Undo, Reset**, each
with a confirmation; unlimited undo; several layouts; every deal solvable; a deal number in the settings and at the
start.

- **Rules:** all 144 tiles (smaller layouts take fewer pairs, drawn by the deal number) on a layout of layers. A tile
  is **free** when nothing lies on it and its left or its right side is open. Tap a free tile, then a matching free
  tile: both go. Tiles match when they are the same; any flower matches any flower, any season any season. The board is
  cleared: solved. No free pair left: the board says so and offers Undo, Hint and Reset.
- **Layouts** (a setting with pictures drawn from the layout data, like Nebula Express's maps): **Turtle** (144, the
  classic, default), **Pyramid**, **Fortress**, **Dragon**, **Bridges**, **Little pagoda** (a short game of about
  72 tiles). Our own coordinates; the turtle's shape is traditional, the others are new.
- **Solvable deals (proved).** A deal is built backwards: starting from the empty layout, pairs of positions are filled
  in turn, each pair placed so that both tiles would be free with both in place, and only positions whose supports are
  already there. Reversed, the order of placement is a way to clear the board. A step that would leave a stretch of a
  row closed at both ends (it could never be filled) is not taken; when no pair fits, the deal starts again from the
  same stream (deterministic). The tile pairs are shuffled onto the placement order.
  *Proof (scratch script, not in the repository):* 10,000 deal numbers each on three layouts (the turtle with its
  half-offset end tiles, a pyramid of 138 tiles, a flat wide wall of 132): **every deal's solution replays forward**
  (every pair free and matching when taken, the board empty at the end); the turtle needs 6.5 tries on average (at most
  57, of a limit of 200: the chance of running out is about 10^-15), 2.2 ms a deal; the others 1.3 to 1.6 tries,
  0.6 ms. An independent search solver (100 deals a layout, a budget of 100,000 steps) cleared every generated deal
  it finished and found none without a way; for comparison, plain shuffles of the same tiles were often unsolvable
  (the wall: 100 of 100, the pyramid: 56, the rest undecided), so the backward build is what makes deals fair. The
  test in phase 1 does the same for every layout over 2,000 deal numbers in CI, and 100,000 in a slow test.
- **Hint.** The state keeps a known way through (the deal's solution). After every move the rules repair it (tiles
  of a kind are interchangeable, so a different pairing is re-paired in the same order and replayed) or, if that
  fails, search for a new one with a bounded solver (deterministic, a node budget, about 20,000). Simulated random
  players: the plan was kept or repaired in most moves; when it was lost, the position was a dead end in 90 of 94
  cases. So **Hint** shows a pair from the known way (both tiles glow on the board), or says "No way through from here
  that I can find — undo 3 moves to get back on a way that works", with a button that undoes to that point.
- **Undo** takes back the last pair, any number of times; **Reset** puts every tile back (same deal); **New deal**
  asks for a number. On the phone each asks for confirmation *(Klaus)*; the board's gear has the same as game items
  (with the board's `confirm`). Hints and undos are counted for the result and the awards.
- **Deal number at the start** *(Klaus)*: the setting *Deal number* (`random: true`, the dice button in the lobby). In
  the game the board shows "Deal #48213" in a corner; before the first pair (and later, with "the game that is on ends
  without a result") the phone's **New deal…** and the board's gear item *Deal number* (number pad, as FreeCell's) start
  another deal, also with another layout. The intent is `deal { n, layout }`.
- **The end:** solved (time, moves, hints, undos) or **Give up**. Awards for one player list what was earned (no hint,
  no undo, under 10 minutes, every layout…).

## 6. Board and phone

### 6.1 Solo

- **Board:** the layout in the middle, as large as fits (about 80 × 106 px a tile for the turtle at 1920 × 1080; layers
  shifted up-left with a side face so height is visible); free tiles slightly lit when *Show free tiles* (a display
  choice) is on. Tap: select (lift and glow, click); tap a match: both lift and fly off to the side with the match
  sound; tap a blocked tile: a small shake and a dull tap. A slim status bar (deal number, tiles left, time, pairs
  free now). The board faces the player (`facing: "any"`, turned by the corner arrows, touch points turned back as
  FreeCell does).
- **Phone:** deal number, tiles left, time; buttons **Hint**, **Undo**, **Reset**, **New deal…**, **Give up**, each
  confirmed; the tile design to choose (kept on the table, as FreeCell's card designs).

### 6.2 Three and four players

*Since E-177 (Klaus):* each seat's discards lie in rows from its plate toward the middle, the hidden tiles stand to the
plate's right with the flowers above them, the sets lie to its left (`assets/layout-hk.js`, sized for the worst case of a
hand); the phone shows the hand as 15 fixed places, three rows of five, one size for the game (E-178). The plates and the Lobby button are a
rosewood plaque (E-179).

- **Board** (1920 × 1080, readable from all four edges, `facing: "any"`): in the middle the **wall** as a square of
  stacks (small tiles, the live end marked; the remaining count on it), and in its centre a **compass**: prevailing
  wind, hand number of the round, the dealer's seat, dice. In front of each seat, toward the middle: that player's
  **discards** in rows of six, the last discard raised; along the edge beside the seat plate: **exposed melds** and
  **flowers**, and the backs of their concealed tiles (count only). Seat plates carry the seat wind (東 E) and the score;
  a *Dealer* badge (the badge convention). Everything for a player faces that player's edge. The claim window shows as
  a ring timer around the last discard, without saying who may claim. At the end of a hand: the winner's tiles laid
  out face up in the middle with the faan list; the scores' changes at every seat.
- **Pulling a tile to your box** *(Klaus)*: on their turn a player at the table may drag the tile at the wall's live
  end toward their own seat (into their box, the area at their seat plate) to **draw**; during a claim window they may
  drag the last discard to their box to **claim** it (the phone then asks which claim if there is more than one, e.g.
  Pung or Chow). Board intents (`boardIntents`), sent for the seat whose box it lands in, which must be one of the board's
  `controlSeats`; the rules check the turn as always. A remote player does the same on their remote board. The phone
  has the same as buttons (**Draw**, the claim buttons), for players who prefer it.
- **Phone** (360 px wide, about 400 × 680): the **hand** as two rows of up to seven tiles (about 46 × 62 px), the drawn
  tile set apart; **drag and drop** to rearrange *(Klaus)* (sent as the quiet intent `arrange`, the whole order, so it
  survives a reload; a **Sort** button); **discard** by pushing a tile up off the top of the phone onto the board, with
  the platform's sling (`slingDeck` / `slingBoard`, as Last Card) *(Klaus)*, or by letting go above a line (the sling's
  `line()`), or with a tap when *Tap a tile to discard it* is on. Above the hand: own exposed melds and flowers, seat
  wind, the prevailing wind, tiles left in the wall; with *Show the tiles you are waiting for* (default on) the waits
  and the faan a win would bring. The **action bar** shows only what is legal now: Draw · Mahjong! (with its faan) ·
  Kong · and in a claim window Mahjong / Kong / Pung / Chow / Decline with the countdown. Rules and settings behind the
  platform's Rules button.
- **Three players:** the empty edge shows a calm decoration (a dragon screen); the wall has fewer stacks.

## 7. Intents, views, timers

| Intent | From | Meaning |
| --- | --- | --- |
| `draw {v}` | phone, board, AI | draw from the live end (with flower replacement) |
| `discard {tile, v}` | phone (sling), AI | discard a tile |
| `kong {kind, v}` | phone, AI | concealed or added kong |
| `win {v}` | phone, AI | Mahjong, self-drawn |
| `claim {type, run?, v}` / `pass {v}` | phone, board (drag), AI | answer in a claim window (changeable until it closes) |
| `arrange {order}` | phone (quiet) | the hand's order |
| `select {tile}` | phone (quiet) | the tile to discard if the turn time runs out |
| `remove {a, b}` | board, phone? (solo) | take a free matching pair |
| `undo`, `reset`, `hint`, `giveUp`, `deal {n, layout}` | phone, board gear (solo) | as section 5 |

`v` is the state's step number, so a stale tap is refused politely ("The table moved on"). `quietIntents: ["arrange",
"select"]`. Timers: `claim` (the window), `turn` (time per turn), `hand` (the pause after a hand, skippable), `deal`
(the start animation). Every refused intent leaves the state unchanged (a test).

**Views.** The board view: everything public (wall count and the live end's position but never its order, discards,
melds, flowers, hand sizes, scores, winds, dealer, the claim window's end without who may claim, the last hand's
result, all hands revealed at the end of a hand). A seat's view: the public part plus the own hand in the own order,
the legal actions with faan previews, the own pending claim, the waits. The solo view: the layout, removed tiles,
selected pair from a hint, counters (the known way through stays in the state). No view holds another seat's tiles or
the wall's order; AI players read their seat's view only (everything they need is public: discards, melds, flowers).

**Events** for the animations: `deal`, `flower`, `draw`, `discard`, `window`, `claim`, `kong`, `robbed`, `win`,
`washout`, `nextHand`; solo `match`, `undo`, `reset`, `hint`, `deal`.

**The end** (`isOver`): the ranking text ("Ann wins with 1,284 points after 6 hands"), a table (player, points, hands
won, self-drawn, dealt in, biggest hand), and at least 12 awards: Biggest hand, Most hands won, Self-made (self-drawn),
Iron wall (never dealt into a win), Generous (dealt in most), Flower garden (most flowers), Kong collector, Thief (robbed
a kong), Long reign (dealer streak), One suit, Limit hand, Quick winner (fewest tiles drawn), Patient (won from the
last tile). Solo's earned awards in section 5. `describe` gives each step in words for the Game Viewer.

## 8. AI players

- **Levels** (AI option `level`, as in Copper Pipes and Nebula Express): **Easy**: discards to bring the hand closer
  (fewest tiles from a win, *shanten*), claims whatever helps, no defence, misses a chance now and then. **Normal**:
  shanten plus the number of useful tiles still unseen (counting the discards and melds in its view), aims for a hand
  that reaches the minimum faan (flushes, pungs, wind and dragon pungs), claims only when that brings the hand closer.
  **Hard**: also weighs the hand's value against speed, and defends: when an opponent shows a likely ready hand
  (three melds exposed, one suit collected, late in the wall) it prefers safe discards (tiles already discarded,
  honours with three seen). *As built (E-181):* every choice is the hand's chance to win times what a win brings,
  measured as the rise in the chance of finishing first (with a little for the points); ready hands scored wait by
  wait, plans for one suit, all pungs and all chows, opponents' readiness and waits read from the table
  (`ai/hard.ts`). Characters (a second option with `random: true`) can follow once the simulations show
  differences: *Flush hunter*, *Quick winner*, *Cautious*.
- **Fairness with the claim window:** AI answers are made at once and only count at the window's close (section 4);
  the platform's AI pause (about 0.8 s) paces their own turns; people get the same window whatever the AI decided.
- **Simulation tool** `npm run sim:mahjong` (4 AI players, thousands of games; level against level, draw rate, hand
  length, faan spread), as for Copper Pipes and Nebula Express; target: Normal beats Easy clearly, Hard beats Normal.
- `ai()` answers `null` at once when the seat has nothing to do; one decision takes well under a millisecond
  (the waits proof: 0.012 ms per hand), so no worker is needed.

## 9. Tile art

*(Klaus)* One tile set shared by both modes, with a rich look; existing sets first, if their licence allows a public
repository and redistribution.

| Set | Licence (checked) | Flowers & seasons | Look | Fit |
| --- | --- | --- | --- | --- |
| [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles) (SVG + PNG, regular and black) | **CC0 1.0** (its `LICENSE.md`: "This work is in the public domain"; no attribution needed). Some packages that reuse it say CC BY; the repository itself says CC0 | **No** (a Riichi set: red fives, no bonus tiles) | Clean, flat, modern; good but not rich | Usable as a plain or fallback design; flowers and seasons would have to be added in its style |
| [KDE libkmahjongg tilesets](https://github.com/KDE/libkmahjongg/tree/master/tilesets): Classic, Default, Traditional, Jade, Egypt, Alphabet, Bamboo | **GPL-2.0-or-later** (Bamboo GPL-3.0-or-later), per set in its `.desktop` file | Yes | Dated (2006–2009), uneven | Copyleft art in an MIT repository: legally possible with notices and sources, but against this repository's plain licence; **not recommended** |
| Wikimedia Commons set by Cangjie6 (used by asset packs) | Reported **CC BY-SA 4.0** (not verified here; Commons was not reachable) | Yes | Flat, diagram-like | Share-alike on derived art; attribution; plain; **not recommended** |
| [Code Inferno's mahjong tileset](https://opengameart.org/content/mahjong-tileset) (OpenGameArt) | Listed **CC BY 3.0**, attribution with a link | Not confirmed | Cartoon, raster | Not rich; raster only |
| Public-domain flowers and seasons by J. C. Bradfield (in the `mj` program) | Public domain (its README) | Only those 8 | Small raster | Too small |
| Commercial apps' tiles | — | — | — | Never copied |

**Recommendation: our own designs, made with Higgsfield after Klaus agrees**, like FreeCell's decks and Nebula
Express's art (this repository has no third-party images, E-018; generated art keeps it so). No set found has a rich
look, flowers and seasons, and a licence without duties at once. Approach, because image models often garble Chinese
characters:

- **Generated** (Higgsfield): the tile bodies (front face, back, side, in each design), the four flowers and four
  seasons as small paintings, the 1 bamboo bird, a red/green dragon ornament if wanted, the backgrounds (section 10),
  the cover. No text in any prompt.
- **Drawn by our script** (`scripts/mahjong-tiles.ts`, checked by a test that the files are current): the dots and
  bamboo pips (crisp at every size) and the **characters** (一 … 九, 萬, 東 南 西 北, 中, 發) as outlines from
  **Noto Serif CJK** (SIL Open Font License 1.1; glyph outlines turned into our own SVG are allowed and the result is
  not bound by the font's licence; the font file itself is not in the repository; to be confirmed by Klaus because it
  is third-party). The script composes face + motif + index into one WebP per tile and design.
- **Designs to choose from** (on the phone and in the board's gear, kept on the table like FreeCell's): **Ivory**
  (classic ivory face, deep green back), **Jade** (pale jade face, carved green back, gold edges), **Lacquer** (warm
  white face, red lacquer back with gold), **Clear** (high contrast, large indices, for reading from far away; no
  generated art needed, so it is phase 1's look).

Draft prompts (Higgsfield, one image each; the design's style line in every prompt):

- *Style line, Ivory:* "studio product photo seen straight from above, soft top light, polished antique ivory, subtle
  grain, gentle bevel, no text, no letters, no numbers, plain background"
- Tile face: "a single blank mahjong tile face, rounded rectangle, 3:4, [style line], empty centre for an ornament"
- Tile back: "the back of a mahjong tile, rounded rectangle 3:4, deep emerald green [jade: carved pale jade with a
  cloud pattern; lacquer: glossy red lacquer with a thin gold border], [style line]"
- Flowers (four): "a small Chinese brush painting of a plum blossom branch [orchid / chrysanthemum / bamboo stalk],
  ink and soft colour, isolated on transparent background, square, no text"
- Seasons (four): "a small Chinese brush painting for spring: a swallow over willow [summer: lotus on a pond; autumn:
  maple leaves and a moon; winter: pine with snow], isolated, square, no text"
- 1 bamboo: "a small sparrow perched on a bamboo stalk, Chinese folk-art style, green and red, isolated, no text"

## 10. Backgrounds and sound

**Backgrounds** *(Klaus: Asian theme, several to choose from)*: a display choice in the board's gear (`setPrefs`),
1920 × 1080 WebP, calm in the middle where the tiles lie, decoration toward the edges (seat plates sit there, so no
busy detail under them): **Jade felt** (green baize with a faint cloud pattern, default), **Bamboo grove** (top view,
soft light), **Red lacquer** (red table with a gold dragon border), **Ink mountains** (pale ink-wash landscape),
**Lantern night** (dark blue with warm lanterns at the corners). Solo uses the same choices. Prompts as for the tiles,
"seen from above, a table surface, empty middle, no text".

**Sounds** (through the board kit's `playSound`, only with the table's sound on): Higgsfield's text-to-audio as for
Copper Pipes (E-089: short clips, trimmed, normalised, mono MP3 of 8–25 KB), because real tile clacks are hard to
synthesise; Web Audio for chimes and ticks. No free library was found with mahjong tile sounds under CC0, and the
repository keeps third-party sounds out. The list: **select** (light click), **set down** (a tile on wood, discard and
claim), **draw** (a tile slid off the wall), **meld** (three tiles knocked together: pung, chow), **kong** (four),
**flower** (small chime), **wash** (shuffling tiles at the start of a hand), **window** (soft tick while a claim window
runs), **match** (solo: two tiles clack and a light chime), **blocked** (dull tap), **hint** (wind chime), **undo**
(short reverse swish), **win** (gong and a short flourish), **draw game** (low gong), **solved** (a longer flourish).

## 11. Settings

Game settings (manifest; locked while a game runs; the label says which mode):

| Key | Label | Values (default first) |
| --- | --- | --- |
| `rules` | Rules | Hong Kong (more later, section 2) |
| `length` | Game length | One round of the winds (at least 4 hands) · One hand · Two winds · Full game (four winds) |
| `minFaan` | Faan needed to win | 1 · 0 · 3 |
| `limit` | Limit (faan) | 10 · 8 · 13 |
| `payment` | Who pays | Shared (discarder double) · Discarder pays all |
| `claimSeconds` | Time to claim a discard (may change during the game in the board's gear, E-178) | 5 s · 3 · 8 · 12 · 20 |
| `turnSeconds` | Time per turn | No limit · 15 · 30 · 60 s |
| `showWaits` | Show the tiles you are waiting for | on |
| `tapToDiscard` | Tap a tile to discard it (as well as pushing it off) | off |
| `layout` | Solo: layout (pictures) | Turtle · Pyramid · Fortress · Dragon · Bridges · Little pagoda |
| `seed` | Deal number (the same number deals the same tiles) | int 1–999,999, `random: true` |

Display choices (board gear, `setPrefs`; tile design also on the phone, kept in `ctx.store`): background, tile design,
animation speed, solo *Show free tiles*. AI options: `level` (Easy, Normal, Hard), later `character`.

## 12. Tests

- **Rules** (Vitest on the real runtime, the repository's harness): the deal (counts, flowers replaced, the dealer's
  14), draws and the live/dead ends, every claim kind and its priority, the head bump, robbing a kong, replacement
  draws after kongs and flowers, the wall running out, the dealer keeping or passing the deal, wind rounds and every
  game length, payments in both modes, the minimum faan refusing a win, illegal intents refused with a reason and the
  state unchanged, stale `v` refused, an exchange mid-game (a human seat to AI during a claim window).
- **Win and faan:** a table of 80+ hands, each with its expected decomposition and faan list (every row of 3.6, limit
  hands, mixed cases where two splits score differently, Thirteen orphans, Nine gates waits), the waits function.
- **Solo:** solvability of every layout over 2,000 deal numbers (and 100,000 in a slow test): the deal's solution
  replays to an empty board; the same number gives the same deal; hint keeps a valid way or says how far to undo;
  undo and reset restore the exact earlier state; `deal` at the start.
- **Privacy:** no seat's view holds another seat's tiles or the wall's order; the board view holds no hand; AI answers
  never reach a view before the window closes.
- **Whole games:** 4 AI players to the end at every length and both payments, exact replay; the soak (`scripts/soak.ts`)
  plays Mahjong at 1, 3 and 4 players.
- **Browser checks** (`scripts/e2e/`): solo (tap a pair, a blocked tap, hint, undo and reset through the phone's
  confirmations, a new deal number); four players with three AI (a discard pushed off the phone lands at the seat,
  a draw pulled on the board, a claim window answered on the phone and by a drag, a win and the hand's result); the
  board in all four facings (screenshots, nothing over the platform's buttons).

## 13. Phases

| Phase | Content | Size |
| --- | --- | --- |
| 1 | Engines (Hong Kong four-player, solitaire with three layouts), `rules.ts`, Easy and Normal AI, simulation tool, all rules tests; a plain but complete board and phone in the *Clear* design drawn by script; `how-to-play.md`; `test: true` (hidden from lobbies) | L (about 3,000 lines of game code, 1,500 of tests) |
| 2 | *Done (E-170).* The full UI: board layouts in four facings, the wall, the sling discard, pulling on the board, drag to rearrange, claim panel, results and awards, solo polish, all six layouts with pictures; Web Audio stand-in sounds | L |
| 3 | *Done (E-171).* Art and sound with Higgsfield (after Klaus agrees): three designs, five backgrounds, ~15 sounds, cover and rules pictures | M |
| 4 | Hard AI, characters if the simulations show them, a study; three players (3.9) | M |
| 5 | Chinese Official rules, if wanted | L |

Each phase is one pull request with its decision record and a new version of the game. Klaus approves the game
before `test: true` goes.

## 14. Klaus's answers (E-165)

1. **Faan to win:** a setting (0, 1 or 3); default 1, easy to learn; 3 is the usual Hong Kong minimum.
2. **Limit and payment:** 10 faan and *Shared* as the defaults.
3. **Claim window:** 5 s by default (a setting, 3–20 s), never closed before about 1 s after a discard.
4. **Three players:** yes, in phase 4, with the sanma changes (3.9).
5. **Art:** our own designs with Higgsfield, with the characters from Noto Serif CJK outlines (SIL OFL, confirmed).
   Klaus: "Make them beautiful."
6. **Draw:** pulling on the board or the phone's Draw button; an automatic draw is an option, off by default.
7. **Second rule set:** Chinese Official, after the Hong Kong game has been played a few times.

## 15. Sources

1. Wikipedia, *Three-player mahjong*: https://en.wikipedia.org/wiki/Three-player_mahjong
2. arXiv 2202.12847, *Building a 3-Player Mahjong AI using Deep Reinforcement Learning* (the sanma rules it uses): https://arxiv.org/abs/2202.12847
3. Tom Sloper, *Mah-Jongg FAQ 13b* (two- and three-player suggestions): https://sloperama.com/mjfaq/mjfaq13b.html
4. *Siamese Mah Jongg* (two players, American rules): https://mahjongg.org/siamese-rules
5. FRVR, *All Mahjong variants* (sanma: middle tiles and chows removed): https://frvr.com/tutorials/mahjong/all-mahjong-variants-guide/
6. Wikipedia, *Hong Kong mahjong scoring rules* (faan, the 3-faan minimum, limits 13 or the association's 10, bonus faan not toward the minimum): https://en.wikipedia.org/wiki/Hong_Kong_mahjong_scoring_rules
7. Ken Shirriff, *Hong Kong mahjong rules*: https://static.righto.com/mj_hk_rules.html
8. Tile sets: FluffyStuff (https://github.com/FluffyStuff/riichi-mahjong-tiles, `LICENSE.md` CC0 1.0, read 19 Dec 2026),
   KDE libkmahjongg (https://github.com/KDE/libkmahjongg, licences from each set's `.desktop`, read 19 Dec 2026),
   OpenGameArt (https://opengameart.org/content/mahjong-tileset), DemChing's itch.io pack crediting Cangjie6 under CC BY-SA 4.0
   (https://demching.itch.io/mahjong), `mj` tiles README (https://stuff.mit.edu/afs/sipb/user/dmaze/src/mj-1.6-src/tiles-v1/README).
9. Unicode *Mahjong Tiles* block (names of the flowers and seasons): https://www.unicode.org/charts/PDF/U1F000.pdf
10. SIL Open Font License 1.1 and its FAQ (glyph outlines in artwork): https://openfontlicense.org
