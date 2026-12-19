# Nebula Express: the AI characters and levels compared

The studies that tuned Nebula Express' AI players and checked its rules (decision E-122), run on 17 Dec 2026 with
`scripts/nebula-characters.ts` on games-service's runtime: AI-only games through the rules and each seat's own view.
No run had a problem: every order was legal, every game ended, and every game replayed exactly.

1. **Same level, different characters:** Tycoon, Tour guide, Toll baron, Explorer and Shuttle, all at one level, on
   every map at 4 and 8 players (7,920 games, 17 min 48 s on four cores).
2. **Levels against each other:** one character at a time, half the table at each of two levels (5,310 games,
   14 min 20 s).
3. **Settings variants:** the characters at Normal with a short game, tolls of 2, events off or modules off
   (2,880 games, 52 s).

## Method

- **Tables.** The default settings (standard length, events and modules on, toll 1, no time limit), on each map.
- **Seating.** Balanced as for Copper Pipes (E-118): each game seats one of all the distinct orders of its line-up,
  stepping through them with a stride (1009) coprime to their number, so any run of seeds spreads every character over
  every seat and neighbour. 4 players hold one of four characters per seat (a fifth sits out in turn: every line-up of
  four from five is played); 8 players hold the five characters with three of them doubled, in turn.
- **Each job its own seeds.** Jobs that shared seeds let a deal's luck stick to a position in the pool, and so to a
  character: an Easy Explorer looked 36 % stronger than identical Easy neighbours. Job *n* starts at seed
  1 + 100,003 · *n*.
- **Win rate** counts a shared win as a share (1/k to each of k winners). **% of par**: win rate divided by an even
  share (25 % at 4 players, 12.5 % at 8). ± is half the 95 % Wilson interval. **Bold**: the interval lies wholly above
  par (or above 50 % in the levels study); *italic*: wholly below.
- **Sizes** are for tuning, not for the last decimal: 480 games per 4-player cell and 400 per 8-player cell in study 1
  (about ±4 and ±2.6 points); 48 and 70 games per pair and character in study 2 (about ±13 and ±11 points per cell,
  ±5 per map and player count over the five characters).

Reproduce (`--out` keeps every job's result and resumes an interrupted run):

```sh
npm run sim:nebula-characters -- --study characters --players 4,8 --maps pocket,ring,spiral \
  --games 4=480,8=400 --jobs 4 --out /tmp/ne-characters
npm run sim:nebula-characters -- --study levels --players 4,8 --maps pocket,ring,spiral \
  --games 4=48,8=70 --jobs 4 --out /tmp/ne-levels
npm run sim:nebula-characters -- --study characters --players 4 --levels normal --games 4=240 \
  --variant length:short,toll:2,events:off,modules:off --jobs 4 --out /tmp/ne-variants
npm run sim:nebula -- --players 8 --map spiral --games 50 --ai normal:baron,hard:explorer --timeouts --change
```

## Study 1: same level, different characters

% of par, in the order Tycoon / Tour guide / Toll baron / Explorer / Shuttle. Target: every character 75–130 %.

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 4 | 115 / 115 / 98 / 90 / 82 | 116 / 85 / 109 / 89 / 101 | 107 / 82 / 116 / 97 / 98 |
| Pocket Cluster | 8 | 98 / 105 / 93 / 108 / 96 | 121 / 88 / 97 / 105 / 89 | 113 / 98 / 99 / 102 / 89 |
| Donut Ring | 4 | 95 / 101 / 103 / 111 / 91 | 101 / 90 / 120 / 102 / 88 | 101 / 88 / 111 / 105 / 95 |
| Donut Ring | 8 | 103 / 102 / 78 / 120 / 98 | 116 / 96 / 96 / 101 / 92 | 99 / 115 / 98 / 91 / 97 |
| Pinwheel Spiral | 4 | 94 / 102 / 97 / 107 / 101 | 88 / 95 / 117 / 107 / 93 | 105 / 96 / 106 / 99 / 93 |
| Pinwheel Spiral | 8 | 96 / 114 / 107 / 91 / 93 | 106 / 91 / 118 / 102 / 84 | 94 / 89 / 99 / 111 / 107 |

Every cell lies between 78 % and 121 %. The best in each default cell: Tycoon (Pocket, Normal at 4 and 8), Toll baron
(Ring and Spiral at 4, Normal and Hard), Explorer (Ring 8 Easy, Spiral 8 Hard), Tour guide (Ring 8 Hard, Spiral 8
Easy). The Shuttle is never best in the default setup, but is with **modules off** (study 3): 129 % on the Pocket
Cluster and 120 % on the Donut Ring.

Full table with win rates (`--json` writes it as data):

| Map | Players | Level | Games | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pocket | 4 | easy | 480 | 28.6 ±4.5 · 115 % | 28.6 ±4.5 · 115 % | 24.6 ±4.3 · 98 % | 22.6 ±4.2 · 90 % | *20.5 ±4.0 · 82 %* |
| pocket | 4 | normal | 480 | 28.9 ±4.5 · 116 % | 21.4 ±4.1 · 85 % | 27.2 ±4.4 · 109 % | 22.3 ±4.1 · 89 % | 25.3 ±4.3 · 101 % |
| pocket | 4 | hard | 480 | 26.7 ±4.4 · 107 % | *20.4 ±4.0 · 82 %* | 29.0 ±4.5 · 116 % | 24.3 ±4.3 · 97 % | 24.5 ±4.3 · 98 % |
| pocket | 8 | easy | 400 | 12.3 ±2.5 · 98 % | 13.1 ±2.6 · 105 % | 11.6 ±2.5 · 93 % | 13.5 ±2.6 · 108 % | 12.1 ±2.5 · 96 % |
| pocket | 8 | normal | 400 | **15.2 ±2.8 · 121 %** | 11.0 ±2.4 · 88 % | 12.1 ±2.5 · 97 % | 13.1 ±2.6 · 105 % | 11.1 ±2.4 · 89 % |
| pocket | 8 | hard | 400 | 14.1 ±2.7 · 113 % | 12.2 ±2.5 · 98 % | 12.3 ±2.6 · 99 % | 12.7 ±2.6 · 102 % | 11.2 ±2.4 · 89 % |
| ring | 4 | easy | 480 | 23.8 ±4.2 · 95 % | 25.1 ±4.3 · 101 % | 25.7 ±4.4 · 103 % | 27.7 ±4.5 · 111 % | 22.7 ±4.2 · 91 % |
| ring | 4 | normal | 480 | 25.3 ±4.3 · 101 % | 22.4 ±4.2 · 90 % | **29.9 ±4.6 · 120 %** | 25.4 ±4.3 · 102 % | 22.0 ±4.1 · 88 % |
| ring | 4 | hard | 480 | 25.3 ±4.3 · 101 % | 21.9 ±4.1 · 88 % | 27.7 ±4.5 · 111 % | 26.3 ±4.4 · 105 % | 23.8 ±4.2 · 95 % |
| ring | 8 | easy | 400 | 12.9 ±2.6 · 103 % | 12.7 ±2.6 · 102 % | *9.7 ±2.3 · 78 %* | 15.0 ±2.8 · 120 % | 12.2 ±2.5 · 98 % |
| ring | 8 | normal | 400 | 14.5 ±2.7 · 116 % | 12.0 ±2.5 · 96 % | 12.0 ±2.5 · 96 % | 12.6 ±2.6 · 101 % | 11.5 ±2.5 · 92 % |
| ring | 8 | hard | 400 | 12.4 ±2.6 · 99 % | 14.4 ±2.7 · 115 % | 12.2 ±2.5 · 98 % | 11.4 ±2.5 · 91 % | 12.1 ±2.5 · 97 % |
| spiral | 4 | easy | 480 | 23.5 ±4.2 · 94 % | 25.6 ±4.3 · 102 % | 24.2 ±4.3 · 97 % | 26.6 ±4.4 · 107 % | 25.2 ±4.3 · 101 % |
| spiral | 4 | normal | 480 | 22.0 ±4.1 · 88 % | 23.7 ±4.2 · 95 % | 29.3 ±4.5 · 117 % | 26.8 ±4.4 · 107 % | 23.2 ±4.2 · 93 % |
| spiral | 4 | hard | 480 | 26.3 ±4.4 · 105 % | 24.1 ±4.3 · 96 % | 26.4 ±4.4 · 106 % | 24.9 ±4.3 · 99 % | 23.3 ±4.2 · 93 % |
| spiral | 8 | easy | 400 | 12.0 ±2.5 · 96 % | 14.2 ±2.7 · 114 % | 13.4 ±2.6 · 107 % | 11.3 ±2.5 · 91 % | 11.7 ±2.5 · 93 % |
| spiral | 8 | normal | 400 | 13.2 ±2.6 · 106 % | 11.3 ±2.5 · 91 % | 14.8 ±2.7 · 118 % | 12.7 ±2.6 · 102 % | 10.5 ±2.4 · 84 % |
| spiral | 8 | hard | 400 | 11.8 ±2.5 · 94 % | 11.2 ±2.4 · 89 % | 12.3 ±2.6 · 99 % | 13.8 ±2.7 · 111 % | 13.4 ±2.6 · 107 % |

## Study 2: levels against each other

The higher half's share of the games won, averaged over the five characters (± about 5 points). Target: ≥ 60 %.

| Map | Players | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 4 | 85.4 | 60.0 | 94.4 |
| Pocket Cluster | 8 | 90.6 | *55.4* | 90.3 |
| Donut Ring | 4 | 92.3 | 63.1 | 95.0 |
| Donut Ring | 8 | 91.9 | *57.7* | 94.6 |
| Pinwheel Spiral | 4 | 92.9 | 62.9 | 97.5 |
| Pinwheel Spiral | 8 | 96.6 | 63.6 | 98.0 |

Normal beats Easy and Hard beats Easy by far everywhere. **Hard beats Normal, but less than the target on the two
smaller maps at 8 players** (55 % and 58 %; a repeat with other seeds gave 58.6 % of 350 games and 62.0 % of 350).
With eight companies on 22 or 32 stars most of a Hard player's plan is undone by the others' claims, and its look
ahead, imagined from its own view, cannot see them. Per character (the levels study's own output):

| Map | Players | Character | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- | --- |
| pocket | 4 | tycoon | **85.4 ±10.0** | 54.2 ±13.6 | **93.8 ±7.3** |
| pocket | 4 | guide | **85.4 ±10.0** | 57.3 ±13.5 | **93.8 ±7.3** |
| pocket | 4 | baron | **87.5 ±9.4** | **75.0 ±11.9** | **93.8 ±7.3** |
| pocket | 4 | explorer | **85.4 ±10.0** | 58.3 ±13.4 | **97.9 ±5.3** |
| pocket | 4 | shuttle | **83.3 ±10.4** | 55.2 ±13.5 | **92.7 ±7.8** |
| pocket | 8 | tycoon | **93.6 ±6.0** | 50.0 ±11.4 | **88.6 ±7.5** |
| pocket | 8 | guide | **87.1 ±7.9** | **60.7 ±11.2** | **87.1 ±7.9** |
| pocket | 8 | baron | **88.6 ±7.5** | **65.0 ±10.9** | **87.1 ±7.9** |
| pocket | 8 | explorer | **92.1 ±6.5** | 51.4 ±11.4 | **95.7 ±5.2** |
| pocket | 8 | shuttle | **91.4 ±6.7** | 50.0 ±11.4 | **92.9 ±6.3** |
| ring | 4 | tycoon | **97.9 ±5.3** | 52.1 ±13.6 | **93.8 ±7.3** |
| ring | 4 | guide | **89.6 ±8.8** | **66.7 ±12.9** | **87.5 ±9.4** |
| ring | 4 | baron | **91.7 ±8.1** | **62.5 ±13.2** | **93.8 ±7.3** |
| ring | 4 | explorer | **86.5 ±9.7** | **72.9 ±12.2** | **100.0 ±3.7** |
| ring | 4 | shuttle | **95.8 ±6.4** | **61.5 ±13.3** | **100.0 ±3.7** |
| ring | 8 | tycoon | **90.0 ±7.2** | 55.0 ±11.4 | **95.0 ±5.5** |
| ring | 8 | guide | **94.3 ±5.8** | 54.3 ±11.4 | **92.9 ±6.3** |
| ring | 8 | baron | **94.3 ±5.8** | **61.4 ±11.1** | **92.9 ±6.3** |
| ring | 8 | explorer | **87.9 ±7.7** | **60.7 ±11.2** | **93.6 ±6.0** |
| ring | 8 | shuttle | **92.9 ±6.3** | 57.1 ±11.3 | **98.6 ±3.7** |
| spiral | 4 | tycoon | **93.8 ±7.3** | **68.8 ±12.7** | **95.8 ±6.4** |
| spiral | 4 | guide | **92.7 ±7.8** | **65.6 ±13.0** | **100.0 ±3.7** |
| spiral | 4 | baron | **95.8 ±6.4** | 55.2 ±13.5 | **95.8 ±6.4** |
| spiral | 4 | explorer | **91.7 ±8.1** | **62.5 ±13.2** | **97.9 ±5.3** |
| spiral | 4 | shuttle | **90.6 ±8.5** | **62.5 ±13.2** | **97.9 ±5.3** |
| spiral | 8 | tycoon | **98.6 ±3.7** | **61.4 ±11.1** | **98.6 ±3.7** |
| spiral | 8 | guide | **95.7 ±5.2** | **67.9 ±10.7** | **100.0 ±2.6** |
| spiral | 8 | baron | **96.4 ±4.9** | **70.0 ±10.5** | **95.7 ±5.2** |
| spiral | 8 | explorer | **97.1 ±4.5** | **61.4 ±11.1** | **98.6 ±3.7** |
| spiral | 8 | shuttle | **95.0 ±5.5** | 57.1 ±11.3 | **97.1 ±4.5** |

## Study 3: settings variants (Normal, 4 players)

| Map | Variant | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| pocket | short game | 117 % | 81 % | 96 % | 103 % | 103 % |
| pocket | toll 2 | 99 % | 81 % | 108 % | 103 % | 108 % |
| pocket | events off | 118 % | 79 % | 98 % | 106 % | 99 % |
| pocket | modules off | 100 % | 91 % | 91 % | 90 % | **129 %** |
| ring | short game | 113 % | 119 % | *54 %* | 104 % | 110 % |
| ring | toll 2 | 116 % | 77 % | 121 % | 107 % | 79 % |
| ring | events off | 111 % | 95 % | 109 % | 101 % | 83 % |
| ring | modules off | 114 % | 104 % | *69 %* | 94 % | 120 % |
| spiral | short game | 99 % | 94 % | 115 % | 116 % | 77 % |
| spiral | toll 2 | 99 % | 106 % | **142 %** | 85 % | *68 %* |
| spiral | events off | 78 % | *73 %* | **150 %** | 123 % | 76 % |
| spiral | modules off | 116 % | 94 % | 98 % | 99 % | 94 % |

240 games per row (±6 points). The variants pull the characters further apart than the default game: the Toll baron
gains from dearer tolls and from a spiral without events and loses on a short ring; the Shuttle gains without modules.
They are left as they are: the characters are play styles, and the variants are the players' choice.

## The rules' health (Normal and Hard tables, all maps)

- **Tolls:** 18.5–27.7 % of the credits a company earns (target 10–30 %); Easy tables 1.5–16 %.
- **Deliveries:** 4.4–7.5 passengers per company and game; Smiles at the end 40–90.
- **The end:** almost all games end after their rounds; by the last lane only on the Pocket Cluster at 8 players
  (12–24 %).
- **Clashes:** 0.1–0.7 per round; **ties:** at most 5.6 % of games.
- **Who starts:** the first beacon holder won 102.1 % of par at 4 players (97.0–107.4) and 109.9 % at 8
  (101.2–119.2), against the target of 95–110 %. Before the beacon stayed for round 2 the first holder had 85.2 % at
  8 players (77.5–93.6, 3,600 games): it was last in round 2, when claims first clash.
- **Decision time:** Normal under 2 ms, Hard 6–41 ms (median per order, by map and players).
- **Awards:** 16 kinds given in the studies (phase 2 adds two).
- **Soak:** `SOAK_GAMES=nebula-express node scripts/soak.ts 20`, 2 to 8 players: every game replayed exactly.

## What moved

The rules' numbers (fares, costs, tolls, income, modules, events, round counts) stayed at the design's starting values:
the measures above gave no reason to change them. What moved:

| What | From | To | Seen before |
| --- | --- | --- | --- |
| The beacon in round 2 | moves a seat | stays with its holder | first holder 85 % of par at 8 players |
| Tycoon | fare 1.3, long 0.8, lane future 1.0, hubs 0.6, reach 0.6 | 1.35, 0, 1.2, 1.1, 1.0; Lounge only | below par everywhere |
| Tour guide | trait 1.7, lane future 0.9, hubs 0.6, reach 0.8 | 1.2, 1.15, 1.1, 1.0; Lounge only | left itself without a network |
| Toll baron | hubs 1.9, own lanes 1.2, credit 1.3, tolls paid 1.5 | 1.3, 1.1, 1.2, 1.4 | far above par |
| Explorer | reach 1.9, lane future 1.2, hubs 0.8 | 1.5, 1.15, 1.0 | spread too thin |
| Shuttle | short trips −0.5, per delivery 1.2, lane future 1.1, hubs 0.7 | 0, 0.4, 1.25, 1.0 | below par everywhere |
| Favourite module liking | 1.5 | 1.15 | refits crowded out building |
| Hard's look ahead | one round | two rounds, six best orders, three replies each | Hard barely ahead of Normal |
| Easy | full character, best order | half-way to neutral, no favourite modules, a fifth of its orders one of its five best | Easy characters too far apart |
| The planner (`potential`) | a passenger's value by affordability | by rounds needed, saving included, discounted per round | Fly was never chosen, refits overvalued |

## After E-127: passengers' wishes reachable on the map

The deal now gives a passenger only trips where its wish can be met on the map (in a hurry: at most 3 lanes; a sight,
a hyperlane, a star of the kind it loves, or a way round Ember stars within reach). Study 1 again, the same command and
sizes (7,920 games, no problems), % of par as above:

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 4 | 115 / 98 / 86 / 100 / 101 | 127 / 95 / 97 / 86 / 95 | 95 / 94 / 97 / 104 / 110 |
| Pocket Cluster | 8 | 97 / 92 / 99 / 104 / 108 | 115 / 109 / 99 / 78 / 99 | 113 / 98 / 94 / 91 / 104 |
| Donut Ring | 4 | 114 / 97 / 104 / 101 / 85 | 103 / 85 / 114 / 98 / 99 | 97 / 79 / 116 / 104 / 103 |
| Donut Ring | 8 | 97 / 99 / 98 / 103 / 104 | 106 / 83 / 111 / 95 / 105 | 100 / 96 / 111 / 99 / 94 |
| Pinwheel Spiral | 4 | 91 / 105 / 95 / 103 / 106 | 95 / 83 / 121 / 107 / 93 | 114 / 104 / 95 / 92 / 95 |
| Pinwheel Spiral | 8 | 105 / 114 / 96 / 92 / 93 | 104 / 98 / 114 / 109 / 75 | 102 / 109 / 100 / 101 / 88 |

Every cell lies between 75 % and 127 % (before: 78–121 %), inside the 75–130 % target; no character's standing moved
beyond what the sizes resolve (about ±4 points at 4 players, ±2.6 at 8), except the Normal Shuttle on the 8-player
spiral (84 → 75 %) and the Normal Tycoon on the 4-player Pocket Cluster (116 → 127 %), both still inside the target.

## After E-128: who goes first chosen, orders carried out by kind, Pass

The table chooses who goes first (AI tables: drawn), the marker moves every round (no stay for round 2), the orders are
carried out by kind (Fly, Recruit and Pass, Build, Refit) and Pass is an order. The same studies and sizes; the AI
players gained Pass as an order and nothing else.

Study 1 (7,920 games, no problems), % of par:

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 4 | 106 / 84 / 108 / 102 / 100 | 107 / 90 / 119 / 89 / 95 | 91 / 85 / 114 / 108 / 102 |
| Pocket Cluster | 8 | 92 / 111 / 84 / 106 / 107 | 120 / 110 / 97 / 84 / 89 | 100 / 92 / 88 / 106 / 114 |
| Donut Ring | 4 | 99 / 95 / 101 / 94 / 110 | 110 / 85 / 103 / 107 / 94 | 92 / 82 / 114 / 111 / 101 |
| Donut Ring | 8 | 89 / 89 / 98 / 104 / 119 | 106 / 98 / 93 / 91 / 113 | 85 / 84 / 125 / 113 / 93 |
| Pinwheel Spiral | 4 | 93 / 91 / 100 / 99 / 116 | 98 / 74 / 111 / 125 / 92 | 109 / 92 / 102 / 84 / 113 |
| Pinwheel Spiral | 8 | 89 / 111 / 95 / 100 / 104 | 102 / 101 / 103 / 100 / 94 | 109 / 98 / 94 / 114 / 85 |

Every cell 74–125 % of par (before: 75–127 %). The one cell under 75 %, the Normal Tour guide on the 4-player spiral,
was run again with 1,440 games: 80 % (±9), inside the target; nothing was retuned.

Study 2 (3,690 games, no problems), the halves' win rates, mean over the five characters:

| | Pocket 4 | Pocket 8 | Ring 4 | Ring 8 | Spiral 4 | Spiral 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Hard v Normal, before | 63 % | 57 % | 60 % | 59 % | 72 % | 58 % |
| Hard v Normal, after | 63 % | 62 % | 63 % | 59 % | 75 % | 63 % |

Normal beats Easy in 83–100 % of games and Hard beats Easy in 88–100 % in every cell (before 75–100 % and 86–100 %).
Hard's half beats Normal's at least 60 % everywhere but on the 8-player Donut Ring (59 %, as before).

The first company (`npm run sim:nebula -- --players n --ai normal`, all maps by player count): at 4 players 109 % of par
(800 games; before 110 %), at 8 players 90 % (3,200 games, about ±9 points; before 94 % with 800). The target was
95–110 %: at 8 players going first is now worth a little less than par, as E-122 found when the marker moved on after
round 1; the stay for round 2 is gone at Klaus's word (E-128), and the table now chooses who goes first.

## After E-129: 45 passengers, never two at once, perks, sending back, the first company twice

The deck holds 45 passengers with 2 trips each (90 cards; was 16 × 4), never two of the same in play at once; three
perks (Homebody, Chatterbox, Collector) replace four of the new passengers' traits; Recruit may first send passengers
back (the AI players do so late in the game for passengers they can't fly in time); the first company goes first again
in round 2. "Before" is the released 2026.12.17.3.

Study 1 (7,920 games, no problems; run before the round-2 rule came back, which changes only who goes first), % of par:

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 4 | 100 / 83 / 102 / 96 / 120 | 107 / 89 / 92 / 113 / 99 | 104 / 119 / 97 / 88 / 93 |
| Pocket Cluster | 8 | 108 / 90 / 109 / 96 / 97 | 114 / 103 / 87 / 90 / 106 | 87 / 100 / 104 / 101 / 108 |
| Donut Ring | 4 | 118 / 97 / 89 / 91 / 105 | 112 / 91 / 82 / 105 / 110 | 99 / 111 / 88 / 104 / 98 |
| Donut Ring | 8 | 94 / 100 / 95 / 116 / 95 | 93 / 91 / 93 / 122 / 101 | 102 / 122 / 96 / 75 / 105 |
| Pinwheel Spiral | 4 | 116 / 89 / 105 / 83 / 106 | 98 / 90 / 107 / 118 / 88 | 100 / 96 / 112 / 95 / 97 |
| Pinwheel Spiral | 8 | 119 / 91 / 93 / 98 / 99 | 100 / 81 / 103 / 118 / 98 | 91 / 102 / 94 / 102 / 111 |

Every cell 75–122 % of par (before 74–125 %): inside the target.

Study 2 at twice the usual size (96 and 140 games per pair and character, 4,230 games, no problems), the halves' win
rates, mean over the five characters (about ±4 points):

| | Pocket 4 | Pocket 8 | Ring 4 | Ring 8 | Spiral 4 | Spiral 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Normal v Easy, after | 91 % | 90 % | 88 % | 92 % | 96 % | 97 % |
| Hard v Normal, before | 63 % | 62 % | 63 % | 59 % | 75 % | 63 % |
| Hard v Normal, after | 68 % | 54 % | 59 % | 56 % | 70 % | 62 % |
| Hard v Easy, after | 97 % | 90 % | 90 % | 92 % | 99 % | 98 % |

**Open:** Hard's half now beats Normal's only 54 % on the 8-player Pocket Cluster and 56–59 % on the Donut Ring (target
60 %; the Ring at 8 was 59 % before). A run without the AI players sending passengers back gave the same on the Pocket
Cluster (50 %, 1,050 games), so it is not that; the cause is not found yet, and nothing was retuned in this change.

The first company (`npm run sim:nebula -- --players n --ai normal`, all maps by player count, 3,200 games each, about
±9 points of par at 8 players): without the round-2 rule 108 % of par at 4 players and 91 % at 8; with it 110 % and
101 %. The rule moves the 8-player number into the 95–110 % aimed at and keeps 4 players inside, so it stays.

## After E-132: Hard tuned for crowded maps

Hard v Normal had dropped under the 60 % target on the 8-player Pocket Cluster and on the Donut Ring (E-129). Quick
studies (1,200 games each, Normal's half v Hard's, one character at a time, as the levels study) took Hard apart:

| Hard without … (8-player Pocket Cluster) | Hard's share |
| --- | --- |
| nothing (as released) | 51–53 % |
| the look ahead | 46 % |
| the rivals' tolls | 49 % |
| the build clash risk | 55–56 % |
| the clash model altogether | 56–58 % |

**The cause.** Two parts of Hard hurt it once the map is crowded:

1. *The build clash risk* (from the time companies were dispatched one by one) charged a lane that an earlier company
   might claim with the lane's share of the set's value **and the cost of the whole set**. But a lost lane costs
   nothing: its ¢ come back, with a 1¢ apology. Hard was too timid about contested lanes. Now it charges only the lane's
   share of the value and counts the refund and the apology back in.
2. *The look ahead* valued next round's best order as if the lanes it needs would still be free. On a crowded map the
   others claim many of them first, and the best of many hopeful plans is biased upward anyway (the more options a state
   leaves, the more it seemed worth). Next round now counts 0.6 instead of 0.9, and less still when fewer than 2 free
   lanes are left per company (`crowd`: 0.6 × free lanes ÷ (2 × companies), at most 0.6). The look ahead also follows
   5 replies per order instead of 3.

Measured steps (1,200 games per cell; the cells' seeds differ between lines, about ±1.5 points):

| Hard | Pocket 8 | Ring 8 | Ring 4 |
| --- | --- | --- | --- |
| as released | 53.0 % | 56.9 % | 55.2–57.8 % |
| clash fix, crowd, 5 replies | 58.5–61.5 % | 59.8 % | 56.2–58.8 % |
| … next round × 0.6 (chosen) | 60.3 % | 59.9 % | 58.3–62.3 % |

Tried and dropped (Ring 4, 1,200 games): next round × 1.0 (54.0 %) or × 0.5 (57.9 %), 10 orders followed (55.9 %),
three rounds deep (57.0 %), 16 lane pairs (56.1 %), no rivals' tolls (56.8 %), no clash model (54.6 %), no festival
forecast (no change), averaging next round's best two orders (no gain).

Levels study at the usual size (`--study levels --games 4=96,8=140`, 4,230 games, no problems), mean over the
characters (about ±4 points at 4 players, ±2.5 at 8):

| | Pocket 4 | Pocket 8 | Ring 4 | Ring 8 | Spiral 4 | Spiral 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Normal v Easy | 91 % | 90 % | 88 % | 92 % | 96 % | 97 % |
| Hard v Normal, before (E-129) | 68 % | 54 % | 59 % | 56 % | 70 % | 62 % |
| Hard v Normal, after | 68 % | 58 % | 60 % | 59 % | 66 % | 67 % |

A larger Normal–Hard run with the same seeds before and after (`--study levels --pairs normal-hard --games
4=480,8=1400`, 5,640 games each, no problems; about ±2 points at 4 players, ±1.3 at 8):

| | Pocket 4 | Pocket 8 | Ring 4 | Ring 8 | Spiral 4 | Spiral 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Hard v Normal, before | 59.6 % | 51.8 % | 58.3 % | 56.0 % | 67.5 % | 61.0 % |
| Hard v Normal, after | 63.7 % | 58.1 % | 58.8 % | 62.2 % | 68.6 % | 65.0 % |

Hard gains in every cell, most where it was weakest: Pocket 8 +6.3, Ring 8 +6.2. Ring 4 gains only 0.5.

Characters (`--study characters --games 4=480,8=400`, 7,920 games, no problems): Hard 80–120 % of par in every cell
(target 75–130 %). Easy and Normal are unchanged; in this run Easy's Shuttle on the 4-player Pocket Cluster came out at
133 % and Normal's Toll baron on the 8-player one at 67 % (the last study had them at 120 % and 87 %: the same code, so
luck of the draw at this size).

**Open:** the target is not reached everywhere. Hard now beats Normal in every cell, 58–69 %, and gained most where
it was weakest. Two cells stay a little under 60 % in the larger run: the 8-player Pocket Cluster (58.1 %) and the
4-player Donut Ring (58.8 %).
What is left there seems to be luck rather than foresight: with 22 stars for 8 companies, or a ring where the first
company's lanes cut the others off, one round of look ahead buys little.

## After E-153: the second three maps

`scripts/nebula-fair.ts` plays AI-only games on one map at one number of players: Normal AI players, every character in
every seat (`--orders`, the five characters as a pool), and reports each seat's (home's) share of the games won against
par, the first company's share, and the games' health. Standard length (14 rounds), events and modules on, toll 1¢.
The first three maps ran beside them as the yardstick (same tool, same seeds).

Seats' win rates against par (about ±4 points per seat at 2 players and 2,000 games, ±8 at 6 players and 1,200
games, ±9 at 8 players and 1,200 games; the first three maps with 800–1,000 games):

| Map, players (games) | Seats, % of par | Spread | First company |
| --- | --- | --- | --- |
| **Twin Moons 2** (2,000) | south 103 · north 97 | 6 | 102 % (98–106) |
| Pocket Cluster 2 (1,000) | south 110 · north 90 | 20 | 101 % (94–107) |
| **Twin Moons 3** (2,000) | south 100 · west 98 · north 102 | 4 | 100 % (94–107) |
| Pocket Cluster 3 (1,000) | south 94 · west 122 · north 84 | 38 | 101 % (93–110) |
| **Nebula Heart 4** (1,200) | south 92 · west 100 · north 97 · east 112 | 20 | 97 % (87–107) |
| Donut Ring 4 (800) | south 89 · west 122 · north 92 · east 98 | 33 | 106 % (94–118) |
| **Nebula Heart 6** (1,200) | southwest 98 · southeast 72 · northeast 87 · northwest 94 · east 136 · west 114 | 64 | 88 % (76–100) |
| Donut Ring 6 (800) | southwest 62 · southeast 95 · northeast 152 · northwest 77 · east 85 · west 129 | 90 | 100 % (86–117) |
| **Star Wheel 7** (1,200) | southwest 121 · south 115 · southeast 90 · northeast 86 · north 92 · northwest 105 · east 90 | 35 | 86 % (74–100) |
| Pinwheel Spiral 7 (800) | southwest 126 · south 95 · southeast 123 · northeast 69 · north 104 · northwest 98 · east 84 | 57 | 81 % (67–98) |
| **Star Wheel 8** (1,200) | southwest 113 · south 115 · southeast 83 · northeast 108 · north 115 · northwest 85 · east 90 · west 92 | 32 | 74 % (62–88) |
| Pinwheel Spiral 8 (800) | southwest 108 · south 90 · southeast 149 · northeast 76 · north 122 · northwest 105 · east 101 · west 50 | 99 | 90 % (73–108) |

The games' health (per company; lanes left at the end of all lanes):

| Map, players | Rounds | Lanes left | Delivered | Smiles | Tolls of ¢ earned |
| --- | --- | --- | --- | --- | --- |
| Twin Moons 2 / 3 | 14 / 14 | 35 / 27 of 53 | 5.3 / 6.0 | 69 / 74 | 9 % / 16 % |
| Pocket Cluster 2 / 3 | 14 / 14 | 23 / 16 of 42 | 6.5 / 7.1 | 80 / 86 | 15 % / 23 % |
| Nebula Heart 4 / 6 | 14 / 14 | 25 / 13 of 62 | 5.8 / 6.2 | 72 / 75 | 19 % / 24 % |
| Donut Ring 4 / 6 | 14 / 14 | 18 / 10 of 53 | 6.2 / 6.2 | 77 / 76 | 21 % / 25 % |
| Star Wheel 7 / 8 | 14 / 14 | 27 / 22 of 92 | 5.0 / 5.1 | 64 / 64 | 24 % / 26 % |
| Pinwheel Spiral 7 / 8 | 14 / 14 | 19 / 14 of 83 | 5.9 / 5.9 | 75 / 75 | 26 % / 28 % |

No problems in any game (every order legal, every game ended and replayed exactly). Every passenger's wish is possible on
every map (tests: in a hurry within 3 lanes, sights, kinds; a trip dealt only where its wish can be met).

**How the maps were tuned.** The Twin Moons were even from the start (95–106 %); their four clusters (the strait
split in two) keep the clusters' graph without a bridge. The Star Wheel's first draft (spokes of one or two lanes, a hub
hexagon pointing north and south) gave the north and south homes 140–149 % at 8 players: the board is wide, so they
sat two lane lengths nearer the hub. Spokes of one long lane north and south and chains of short lanes elsewhere
overshot (north and south 56–72 %); spokes of short lanes everywhere, bent like a pinwheel's arms, give 83–121 %. On the
Nebula Heart, taking away the side homes' lanes straight into the heart (to calm the east seat at 6 players) turned
4 players uneven (east 63 %, north 142 %), so it was put back.

**Hard v Normal** (`--study levels --pairs normal-hard --games 4=480,8=490`, 3,540 games, no problems), Hard's half's
share of the games won, mean over the characters (about ±4 points at 4 players, ±3.5 at 8):

| | Twin Moons 4 | Twin Moons 8 | Nebula Heart 4 | Nebula Heart 8 | Star Wheel 4 | Star Wheel 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Hard v Normal | 70.7 % | 62.8 % | 65.8 % | 64.3 % | 67.4 % | 64.6 % |

As on the first three maps after E-132 (58–69 %), Hard beats Normal everywhere, 63–71 %.

**Open:** the Nebula Heart at 6 players still favours the east seat (136 %) over the southeast (72 %), though less than
the Donut Ring's spread at 6 (62–152 %). The Star Wheel at 8 players gives the company that goes first 74 % of par
(62–88), less than the Pinwheel Spiral's 90 % (73–108): going first is a little worse there, not better. The new maps
leave more lanes unclaimed and give a few Smiles less (their long lanes cost more), and the Twin Moons at 2 players have
few tolls (9 %, under the 10–30 % target; 16 % at 3 players).
