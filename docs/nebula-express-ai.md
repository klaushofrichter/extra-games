# Nebula Express: the AI characters and levels compared

The current study of Nebula Express' AI players (decision E-205), run on 21 Dec 2026 on Nebula Express 2026.12.20.2
(its rules and AI players unchanged in 2026.12.20.4; the seven maps, with the Trefoil Galaxy of E-180; the characters' habits of E-175; Hard as tuned in E-132) with
`scripts/nebula-characters.ts`: **154,120 AI-only games** on games-service's runtime, through the rules and each seat's
own view, with no problem (every order legal, every game ran its 14 rounds and replayed exactly). Its seeds are new, so
it is a fresh sample, not a replay of E-157's or E-175's games. Nothing was retuned. Klaus: "ok, re-run the
simulations, you can do that over night and we review by the morning."

1. **Same level, different characters:** Tycoon, Tour guide, Toll baron, Explorer and Shuttle, all at one level (Easy,
   Normal or Hard), on every map at the sizes it is offered for, three players included (118,120 games).
2. **Levels against each other:** one character at a time, half the table at each of two levels, at 2, 4 and 8
   players, and at 3 players on the Trefoil Galaxy one player against two (13,200 games).
3. **Seats and who goes first:** each home's share of the games won and the first company's, from Study 1's games.
4. **Events off, modules off:** the characters at Normal with either setting off (22,800 games).

![The study at a glance: win rates as a percentage of an even share](nebula-express-ai-study.webp)

**In short.** No character is a losing strategy: all 225 values (5 characters × 15 tables of map and players × 3
levels) lie between 84 % and 122 % of an even share. At **Easy** the five are even. At **Normal** the **Shuttle** leads
(112 % over all tables, the best in 14 of 15), the other four are even with each other (96–98 %). At **Hard** the
Shuttle (106 %) and the **Tycoon** (105 %) lead, the Shuttle at 2 and 3 players, the Tycoon at 4 and 8; the Tour guide
trails a little (96 %). A **level** is worth far more than a character: with half the table at each level, Normal
beats Easy in 79–97 % of games, Hard beats Easy in 89–98 %, Hard beats Normal in 60–68 %. The **Trefoil Galaxy** is even for its three homes at every level;
the three older maps keep their uneven homes. This agrees with E-175's re-run, which played other seeds on six maps.

## Method

- **Tables.** The default settings: standard length (14 rounds), events and modules on, toll 1¢, no time limit. Each
  map at the sizes it is offered for, each map on its own rather than *Suited to the players*' draw: Pocket Cluster and
  Twin Moons (2–4 players) at 2, 3 and 4; the Trefoil Galaxy (made for 3, E-180) at 3; Donut Ring and Nebula Heart (3–6)
  at 4 and 6; Pinwheel Spiral and Star Wheel (5–8) at 6 and 8. Three players sit at the four-seat layout's first three
  seats (south, west, north). *Suited to the players* plays Pocket Cluster or Twin Moons at 2 players, the Trefoil
  Galaxy at 3, Donut Ring or Nebula Heart at 4 to 6, Pinwheel Spiral or Star Wheel at 7 and 8.
- **Seating.** Balanced as E-157 (`--orders`, E-118): each game seats one of all the distinct orders of its line-up,
  so every character sits in every seat, and every pair at every distance, equally often; the rules draw the first
  company. Line-ups at one level: 2 players, the ten pairs of characters (both orders); 3 and 4 players, every four of
  the five (at 3 players all 24 orders of three of them); 6 players, all five and each in turn twice; 8 players, every
  four of the five, each twice. Levels: half the table at each level; at 3 players two seats at the lower level and one
  at the higher.
- **Seeds.** Job *n* of a command plays the seeds from *S* + 100,003 · *n*; `--seed S` (new) gives each command its own
  *S* (100,000,001, 110,000,001, …, below), so no two jobs share a deal and the study does not replay E-157's games.
- **Win rate** counts a shared win as a share (1/k to each of k winners). **% of par**: the win rate divided by an even
  share (50 % at 2 players, 33.3 % at 3, 25 % at 4, 16.7 % at 6, 12.5 % at 8). ± is half the 95 % Wilson interval.
  **Bold**: the interval lies wholly above par; *italic*: wholly below.
- **Sizes**, Study 1, games per table (Hard twice E-157's):

  | Players | Easy and Normal | ± win rate (± % of par) | Hard | ± win rate (± % of par) |
  | --- | --- | --- | --- | --- |
  | 2 | 6,000 | 2.0 points (4) | 3,000 | 2.8 points (6) |
  | 3 | 4,080 | 1.8–1.9 (5–6) | 2,400 | 2.4–2.5 (7) |
  | 4 | 3,000 | 1.6–1.8 (7) | 2,040 | 2.0–2.2 (8–9) |
  | 6 | 1,800 | 1.5–1.7 (9–10) | 1,000 (Ring, Heart), 700 (Spiral, Wheel) | 2.0–2.6 (12–16) |
  | 8 | 1,200 | 1.4–1.6 (11–13) | 840 | 1.7–1.9 (13–15) |

  Study 2: 600 games per pair of levels at 2, 3 and 4 players, 700 at 8 (120 or 140 per character), ±1.1–4 points over
  the five characters, ±1.3–9 per character. Study 4: 3,000 games per table at 3 and 4 players, 1,200 at 8. The whole
  study took 5 h 7 min with four jobs at a time on four cores (two jobs were played again after a restart).

Reproduce (`--out` keeps every job's result and resumes an interrupted run):

```sh
# Study 1
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps pocket,twin --players 2,3,4 \
  --games 2=6000,3=4000,4=3000 --seed 100000001 --jobs 4 --out /tmp/ne2/c-en-small
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps trefoil --players 3 \
  --games 3=4000 --seed 110000001 --jobs 4 --out /tmp/ne2/c-en-tref
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps ring,heart --players 4,6 \
  --games 4=3000,6=1800 --seed 120000001 --jobs 4 --out /tmp/ne2/c-en-mid
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps spiral,wheel --players 6,8 \
  --games 6=1800,8=1200 --seed 130000001 --jobs 4 --out /tmp/ne2/c-en-big
npm run sim:nebula-characters -- --study characters --levels hard --maps pocket,twin --players 2,3,4 \
  --games 2=3000,3=2400,4=2000 --seed 140000001 --jobs 4 --out /tmp/ne2/c-h-small
npm run sim:nebula-characters -- --study characters --levels hard --maps trefoil --players 3 \
  --games 3=2400 --seed 150000001 --jobs 4 --out /tmp/ne2/c-h-tref
npm run sim:nebula-characters -- --study characters --levels hard --maps ring,heart --players 4,6 \
  --games 4=2000,6=1000 --seed 160000001 --jobs 4 --out /tmp/ne2/c-h-mid
npm run sim:nebula-characters -- --study characters --levels hard --maps spiral,wheel --players 6,8 \
  --games 6=700,8=840 --seed 170000001 --jobs 4 --out /tmp/ne2/c-h-big
# Study 2
npm run sim:nebula-characters -- --study levels --maps pocket,twin --players 2 --games 2=600 --seed 200000001 --jobs 4 --out /tmp/ne2/l-2
npm run sim:nebula-characters -- --study levels --maps trefoil --players 3 --games 3=600 --seed 210000001 --jobs 4 --out /tmp/ne2/l-3
npm run sim:nebula-characters -- --study levels --maps ring,heart --players 4 --games 4=600 --seed 220000001 --jobs 4 --out /tmp/ne2/l-4
npm run sim:nebula-characters -- --study levels --maps spiral,wheel --players 8 --games 8=400 --seed 230000001 --jobs 4 --out /tmp/ne2/l-8
# Study 3: the seats and the first company come from Study 1's --out files
# (every game's seats, shares and first company)
# Study 4
npm run sim:nebula-characters -- --study characters --levels normal --maps trefoil --players 3 \
  --variant events:off,modules:off --games 3=3000 --seed 300000001 --jobs 4 --out /tmp/ne2/v-3
npm run sim:nebula-characters -- --study characters --levels normal --maps ring,heart --players 4 \
  --variant events:off,modules:off --games 4=3000 --seed 310000001 --jobs 4 --out /tmp/ne2/v-4
npm run sim:nebula-characters -- --study characters --levels normal --maps spiral,wheel --players 8 \
  --variant events:off,modules:off --games 8=1200 --seed 320000001 --jobs 4 --out /tmp/ne2/v-8
```

## Study 1: same level, different characters

% of par, in the order Tycoon / Tour guide / Toll baron / Explorer / Shuttle (bold: wholly above par, italic: wholly
below, at 95 %):

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | 99 / 100 / 101 / 97 / 102 | 101 / **105** / *90* / *94* / **110** | 102 / 104 / *88* / 99 / **107** |
| Twin Moons | 2 | 98 / 98 / 102 / 97 / **104** | *95* / *96* / 102 / 103 / **104** | 99 / 96 / 98 / 100 / **108** |
| Pocket Cluster | 3 | 99 / *94* / 98 / 102 / **107** | **108** / 99 / *87* / *91* / **113** | 106 / 93 / *92* / 98 / **111** |
| Twin Moons | 3 | 97 / 99 / 101 / 99 / 104 | *90* / 95 / **106** / 98 / **111** | 100 / 99 / 96 / 97 / **108** |
| Trefoil Galaxy | 3 | 102 / *93* / 102 / 95 / **109** | *90* / 103 / **108** / *89* / **110** | 98 / 101 / 101 / *88* / **111** |
| Pocket Cluster | 4 | 102 / 95 / 99 / 102 / 103 | 105 / 94 / 93 / *90* / **117** | 103 / 94 / 104 / 99 / 100 |
| Twin Moons | 4 | 99 / 94 / 98 / 105 / 103 | *87* / 96 / 104 / 101 / **113** | 107 / *91* / 100 / *91* / **111** |
| Donut Ring | 4 | 99 / 93 / 106 / 104 / 97 | 100 / *91* / 101 / **107** / 101 | **110** / 95 / 95 / 95 / 105 |
| Nebula Heart | 4 | 98 / 99 / 96 / 98 / **110** | *92* / 95 / **110** / *91* / **112** | 108 / *87* / 102 / 97 / 105 |
| Donut Ring | 6 | 101 / 95 / 101 / 104 / 99 | 97 / 92 / 97 / 102 / **112** | 101 / 102 / 101 / 91 / 105 |
| Nebula Heart | 6 | 97 / 104 / 109 / 92 / 98 | 103 / *90* / 104 / 91 / **111** | 96 / 105 / 101 / 98 / 100 |
| Pinwheel Spiral | 6 | 99 / 99 / 105 / 100 / 97 | 97 / 96 / 102 / *85* / **120** | 99 / 95 / 98 / 107 / 101 |
| Star Wheel | 6 | 98 / 96 / 109 / 106 / 91 | 93 / 100 / 95 / *90* / **122** | 110 / 99 / *85* / 100 / 107 |
| Pinwheel Spiral | 8 | 102 / *86* / 112 / 103 / 97 | 102 / 92 / *84* / 106 / **115** | **116** / 92 / 96 / 98 / 98 |
| Star Wheel | 8 | 101 / 93 / 100 / **113** / 94 | 97 / 103 / 90 / 104 / 105 | 111 / 87 / 93 / 102 / 107 |

**No character is a losing strategy, and none runs away.** All 225 values lie between 84 % and 122 % of par; one is
above 120 %, the Normal Shuttle on the 6-player Star Wheel (122 %), and none is under 80 % (E-157: 76–129 %, five
outside 80–120 %).

- **Easy: even.** Over all tables every character 96–102 % of par. The Tour guide is the weakest in 8 of the 15 tables
  (pooled 89–99 % by size), the best character changes from table to table.
- **Normal: the Shuttle leads.** It is the best in 14 of the 15 tables (104–122 %; wholly above par in 13), all but the
  4-player Donut Ring, and
  112 % over all; the other four are even with each other (96–98 % over all). Its lead is largest at 6 players
  (116 % pooled; 120–122 % on the Pinwheel Spiral and the Star Wheel) and smallest at 2 (107 %). Under par at Normal:
  the Toll baron on the Pocket Cluster at 2 and 3 players and the Pinwheel Spiral at 8 (84–90 %), the Explorer on the
  6-player Spiral (85 %), the Tycoon on the 4-player Twin Moons (87 %).
- **Hard: the Shuttle and the Tycoon.** The Shuttle leads at 2 and 3 players (107 % and 110 % pooled, the best on all
  five of those tables, wholly above par on all five); the Tycoon at 4 players (107 %) and 8 (114 %; 116 % on the
  8-player Spiral). At 6 players all five are within 97–103 %. The Tour guide trails a little (96 % over all; 87 % on
  the 4-player Nebula Heart), and the Toll baron is under par on the 2-player Pocket Cluster and the 6-player Star
  Wheel (85–88 %).
- **Three players** behave as the other sizes: at Normal the Shuttle leads on all three maps (110–113 %), at Easy and
  Hard the Trefoil Galaxy's values are 88–111 %.

Pooled over the maps of each size (% of par, 95 % interval):

| Players | Level | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | Easy | 99 % (96–102) | 99 % (96–102) | 101 % (99–104) | *97 % (94–100)* | **103 % (100–106)** |
| 2 | Normal | 98 % (95–101) | 100 % (98–103) | *96 % (93–99)* | 99 % (96–101) | **107 % (104–110)** |
| 2 | Hard | 100 % (97–104) | 100 % (96–104) | *93 % (89–97)* | 99 % (95–103) | **107 % (103–111)** |
| 3 | Easy | 99 % (96–102) | *95 % (92–98)* | 100 % (97–104) | 99 % (96–102) | **107 % (103–110)** |
| 3 | Normal | *96 % (93–99)* | 99 % (96–102) | 100 % (97–104) | *93 % (90–96)* | **112 % (108–115)** |
| 3 | Hard | 101 % (97–106) | 98 % (94–102) | 96 % (92–100) | *94 % (90–99)* | **110 % (106–114)** |
| 4 | Easy | 100 % (96–103) | *95 % (92–99)* | 100 % (96–103) | 102 % (99–106) | 103 % (100–107) |
| 4 | Normal | *96 % (93–100)* | *94 % (91–98)* | 102 % (98–105) | 97 % (94–101) | **110 % (107–114)** |
| 4 | Hard | **107 % (103–111)** | *92 % (88–96)* | 100 % (96–104) | *96 % (92–100)* | **105 % (101–110)** |
| 6 | Easy | 99 % (94–104) | 98 % (94–103) | **106 % (101–111)** | 101 % (96–105) | 96 % (92–101) |
| 6 | Normal | 97 % (93–102) | *95 % (90–99)* | 99 % (95–104) | *92 % (88–97)* | **116 % (112–122)** |
| 6 | Hard | 101 % (94–108) | 101 % (94–108) | 97 % (90–104) | 98 % (91–105) | 103 % (97–110) |
| 8 | Easy | 101 % (93–110) | *89 % (82–98)* | 106 % (97–114) | 108 % (99–117) | 96 % (88–104) |
| 8 | Normal | 100 % (92–108) | 98 % (90–106) | *87 % (79–95)* | 105 % (97–114) | **110 % (102–119)** |
| 8 | Hard | **114 % (103–125)** | *89 % (80–99)* | 94 % (85–105) | 100 % (90–110) | 103 % (93–113) |

all maps and sizes: easy: Tycoon 99, Tour guide 96, Toll baron 102, Explorer 101, Shuttle 101; normal: Tycoon 97, Tour guide 97, Toll baron 98, Explorer 96, Shuttle 112; hard: Tycoon 105, Tour guide 96, Toll baron 97, Explorer 97, Shuttle 106

Over all maps and sizes: Easy, Tycoon 99 %, Tour guide 96 %, Toll baron 102 %, Explorer 101 %, Shuttle 101 %; Normal,
97 %, 97 %, 98 %, 96 %, 112 %; Hard, 105 %, 96 %, 97 %, 97 %, 106 %. E-175's re-run (other seeds, six maps) found the
same: the Shuttle strongest at Normal (pooled 106–115 %) and a little ahead at Hard.

## Study 2: levels against each other

The higher level's share of the games won, over the five characters (± half the 95 % interval). At 2, 4 and 8 players
half the table is at each level, so an even share is 50 %; at 3 players on the Trefoil Galaxy **one** player at the
higher level plays two at the lower, so an even share is 33.3 %:

| Map | Players | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | **89.4 ±2.5** | **64.4 ±3.8** | **94.8 ±1.8** |
| Twin Moons | 2 | **78.6 ±3.3** | **68.4 ±3.7** | **89.0 ±2.5** |
| Trefoil Galaxy | 3 | **76.9 ±3.4** | **48.9 ±4.0** | **86.3 ±2.7** |
| Donut Ring | 4 | **92.8 ±2.1** | **60.8 ±3.9** | **94.8 ±1.8** |
| Nebula Heart | 4 | **84.2 ±2.9** | **62.5 ±3.9** | **92.2 ±2.2** |
| Pinwheel Spiral | 8 | **97.4 ±1.2** | **64.0 ±3.5** | **97.7 ±1.1** |
| Star Wheel | 8 | **96.5 ±1.4** | **59.7 ±3.6** | **97.3 ±1.2** |

**A level is worth far more than a character.** Normal's half beats Easy's in 79–97 % of games, Hard's beats Easy's in
89–98 %, Hard's beats Normal's in 60–68 % (the 8-player Star Wheel 59.7 % ±3.6, at E-122's 60 % target). On the
Trefoil Galaxy one Normal player wins 77 % of games against two Easy ones, one Hard player 86 % against two Easy and
49 % against two Normal (147 % of an even share). As in E-157 the gap is smallest on the 2-player Twin Moons (Normal v
Easy 79 %), where two companies have room on 53 lanes. Per character (±1–9 points; bold: wholly above an even share):

| Map | Players | Character | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | Tycoon | **87.5 ±5.9** | **66.7 ±8.3** | **92.1 ±4.9** |
| Pocket Cluster | 2 | Tour guide | **92.1 ±4.9** | **65.4 ±8.4** | **95.4 ±3.9** |
| Pocket Cluster | 2 | Toll baron | **90.8 ±5.2** | **62.5 ±8.5** | **93.8 ±4.5** |
| Pocket Cluster | 2 | Explorer | **85.8 ±6.2** | **64.6 ±8.4** | **95.4 ±3.9** |
| Pocket Cluster | 2 | Shuttle | **90.8 ±5.2** | **62.9 ±8.5** | **97.5 ±3.1** |
| Twin Moons | 2 | Tycoon | **75.4 ±7.6** | **66.7 ±8.3** | **86.2 ±6.2** |
| Twin Moons | 2 | Tour guide | **81.2 ±6.9** | **66.7 ±8.3** | **91.7 ±5.0** |
| Twin Moons | 2 | Toll baron | **81.7 ±6.9** | **69.2 ±8.2** | **89.6 ±5.5** |
| Twin Moons | 2 | Explorer | **73.8 ±7.8** | **72.5 ±7.9** | **87.5 ±5.9** |
| Twin Moons | 2 | Shuttle | **80.8 ±7.0** | **67.1 ±8.3** | **90.0 ±5.4** |
| Trefoil Galaxy | 3 | Tycoon | **75.0 ±7.7** | **54.2 ±8.8** | **87.1 ±6.0** |
| Trefoil Galaxy | 3 | Tour guide | **74.6 ±7.7** | **45.0 ±8.8** | **82.9 ±6.7** |
| Trefoil Galaxy | 3 | Toll baron | **77.9 ±7.4** | **49.6 ±8.8** | **86.7 ±6.1** |
| Trefoil Galaxy | 3 | Explorer | **80.0 ±7.1** | **49.6 ±8.8** | **88.8 ±5.7** |
| Trefoil Galaxy | 3 | Shuttle | **77.1 ±7.5** | **46.2 ±8.8** | **86.2 ±6.2** |
| Donut Ring | 4 | Tycoon | **97.5 ±3.1** | **62.1 ±8.6** | **99.2 ±2.2** |
| Donut Ring | 4 | Tour guide | **94.2 ±4.3** | **63.1 ±8.5** | **94.6 ±4.2** |
| Donut Ring | 4 | Toll baron | **90.4 ±5.3** | **62.1 ±8.6** | **91.2 ±5.1** |
| Donut Ring | 4 | Explorer | **86.2 ±6.2** | **61.3 ±8.6** | **93.3 ±4.6** |
| Donut Ring | 4 | Shuttle | **95.8 ±3.8** | 55.4 ±8.8 | **95.8 ±3.8** |
| Nebula Heart | 4 | Tycoon | **83.3 ±6.6** | 57.5 ±8.7 | **91.7 ±5.0** |
| Nebula Heart | 4 | Tour guide | **81.7 ±6.9** | **60.0 ±8.6** | **92.5 ±4.8** |
| Nebula Heart | 4 | Toll baron | **84.6 ±6.4** | **63.3 ±8.5** | **91.2 ±5.1** |
| Nebula Heart | 4 | Explorer | **86.7 ±6.1** | **72.1 ±7.9** | **92.1 ±4.9** |
| Nebula Heart | 4 | Shuttle | **84.6 ±6.4** | **59.6 ±8.6** | **93.3 ±4.6** |
| Pinwheel Spiral | 8 | Tycoon | **95.7 ±3.5** | **59.6 ±8.0** | **98.6 ±2.3** |
| Pinwheel Spiral | 8 | Tour guide | **96.4 ±3.3** | **73.2 ±7.3** | **97.1 ±3.0** |
| Pinwheel Spiral | 8 | Toll baron | **97.9 ±2.7** | **64.3 ±7.8** | **95.7 ±3.5** |
| Pinwheel Spiral | 8 | Explorer | **100.0 ±1.3** | **65.7 ±7.8** | **98.6 ±2.3** |
| Pinwheel Spiral | 8 | Shuttle | **97.1 ±3.0** | 57.1 ±8.1 | **98.6 ±2.3** |
| Star Wheel | 8 | Tycoon | **95.7 ±3.5** | **65.7 ±7.8** | **97.1 ±3.0** |
| Star Wheel | 8 | Tour guide | **96.4 ±3.3** | 56.8 ±8.1 | **96.1 ±3.4** |
| Star Wheel | 8 | Toll baron | **96.4 ±3.3** | **61.1 ±8.0** | **95.7 ±3.5** |
| Star Wheel | 8 | Explorer | **96.8 ±3.1** | 58.2 ±8.1 | **99.6 ±1.6** |
| Star Wheel | 8 | Shuttle | **97.1 ±3.0** | 56.8 ±8.1 | **97.9 ±2.7** |

## Study 3: seats and who goes first

Each seat's (home's) share of the games won as % of par, from Study 1's games: over all three levels (every character
in every seat), and at Normal alone. About ±2.5 points of % of par per seat at 2 players at Normal, ±4.5 at 3, ±6 at 4,
±10 at 6 and ±15 at 8; over all levels a little less:

| Map, players (games) | Seats, all levels | Spread | Normal only | Spread |
| --- | --- | --- | --- | --- |
| Pocket Cluster 2 (15,000) | south 103 · north 97 | 5 | south 107 · north 93 | 15 |
| Twin Moons 2 (15,000) | south 99 · north 101 | 1 | south 98 · north 102 | 3 |
| Pocket Cluster 3 (10,560) | south 94 · west 118 · north 88 | 30 | south 95 · west 125 · north 80 | 45 |
| Twin Moons 3 (10,560) | south 112 · west 82 · north 106 | 30 | south 104 · west 95 · north 101 | 9 |
| Trefoil Galaxy 3 (10,560) | south 99 · west 101 · north 100 | 2 | south 99 · west 103 · north 98 | 5 |
| Pocket Cluster 4 (8,040) | south 108 · west 131 · north 84 · east 77 | 54 | south 107 · west 146 · north 77 · east 70 | 75 |
| Twin Moons 4 (8,040) | south 120 · west 81 · north 116 · east 83 | 39 | south 107 · west 93 · north 103 · east 98 | 14 |
| Donut Ring 4 (8,040) | south 88 · west 112 · north 109 · east 90 | 24 | south 83 · west 130 · north 100 · east 86 | 47 |
| Nebula Heart 4 (8,040) | south 97 · west 95 · north 111 · east 96 | 16 | south 82 · west 109 · north 98 · east 112 | 30 |
| Donut Ring 6 (4,600) | southwest 66 · southeast 101 · northeast 141 · northwest 97 · east 97 · west 98 | 75 | southwest 67 · southeast 111 · northeast 139 · northwest 79 · east 98 · west 107 | 72 |
| Nebula Heart 6 (4,600) | southwest 107 · southeast 83 · northeast 105 · northwest 97 · east 107 · west 102 | 24 | southwest 99 · southeast 70 · northeast 96 · northwest 91 · east 132 · west 112 | 62 |
| Pinwheel Spiral 6 (4,300) | southwest 109 · southeast 125 · northeast 95 · northwest 129 · east 83 · west 59 | 70 | southwest 116 · southeast 131 · northeast 92 · northwest 108 · east 95 · west 59 | 72 |
| Star Wheel 6 (4,300) | southwest 101 · southeast 97 · northeast 107 · northwest 96 · east 98 · west 101 | 11 | southwest 104 · southeast 97 · northeast 107 · northwest 94 · east 99 · west 99 | 13 |
| Pinwheel Spiral 8 (3,240) | southwest 94 · south 104 · southeast 138 · northeast 84 · north 131 · northwest 121 · east 77 · west 51 | 87 | southwest 106 · south 99 · southeast 147 · northeast 93 · north 101 · northwest 103 · east 98 · west 53 | 95 |
| Star Wheel 8 (3,240) | southwest 90 · south 138 · southeast 86 · northeast 97 · north 132 · northwest 74 · east 86 · west 97 | 64 | southwest 96 · south 128 · southeast 98 · northeast 108 · north 106 · northwest 64 · east 90 · west 110 | 64 |

- **The Trefoil Galaxy is even at every level** (97–103 % at Normal, 98–103 % at Easy and Hard), as E-180 found with
  `nebula-fair`: its three homes are the same star of their arm.
- **The Star Wheel at 6 players** is even (96–107 % over all levels, 94–107 % at Normal). **The Twin Moons** at 3 and 4
  players are even at Normal (93–107 %) but not at Easy (west 67–68 %, south and north 113–135 %) nor quite at Hard
  (west 82–83 %). At 2 players both maps are even (93–107 % at Normal).
- **The first three maps keep their uneven homes**, as E-157 found: the Pocket Cluster at 3 and 4 players (west
  118–146 %, north and east 70–88 %), the Donut Ring at 4 (west 112–130 %) and at 6 (southwest 66 %, northeast 141 %),
  the Pinwheel Spiral at 6 and 8 (west 51–59 %, southeast 125–147 %).
- **Uneven at some sizes and levels:** the Nebula Heart at 6 players at Normal (southeast 70 %, east 132 %; even over
  all levels, 83–107 %), and the Star Wheel at 8 (over all levels south 138 %, north 132 %, northwest 74 %; at Easy
  south and north 162–163 %; at Normal northwest 64 %, ±15). E-157 measured the 8-player Star Wheel at 74–138 % over all
  levels too.

**Who goes first** (the first company's share, % of par, over all levels of Study 1):

| Players | Pocket Cluster | Twin Moons | Trefoil Galaxy | Donut Ring | Nebula Heart | Pinwheel Spiral | Star Wheel | All maps |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 100 (99–102) | 100 (99–102) | – | – | – | – | – | 100 (99–101), 30,000 games |
| 3 | 95 (92–98) | 101 (98–103) | 100 (97–103) | – | – | – | – | 99 (97–100), 31,680 games |
| 4 | 97 (93–101) | 98 (94–102) | – | 103 (99–107) | 99 (95–102) | – | – | 99 (97–101), 32,160 games |
| 6 | – | – | – | 108 (101–115) | 97 (91–103) | 94 (88–101) | 94 (88–101) | 98 (95–102), 17,800 games |
| 8 | – | – | – | – | – | 94 (85–103) | 91 (83–100) | 92 (86–99), 6,480 games |

Going first is worth an even share at 2 to 6 players and a little less at 8 (92 %, 86–99). The 6-player Donut
Ring is a little above par (108 %, 101–115), the 3-player Pocket Cluster a little below (95 %, 92–98).

## Study 4: events off, modules off (Normal)

% of par; the default game's numbers from Study 1:

| Map, players | Setting | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| Trefoil Galaxy 3 | default | *90 %* | 103 % | **108 %** | *89 %* | **110 %** |
| Trefoil Galaxy 3 | events off | *87 %* | *92 %* | **115 %** | *91 %* | **114 %** |
| Trefoil Galaxy 3 | modules off | 99 % | 98 % | 97 % | 101 % | 104 % |
| Donut Ring 4 | default | 100 % | *91 %* | 101 % | **107 %** | 101 % |
| Donut Ring 4 | events off | 106 % | 94 % | 102 % | 97 % | 101 % |
| Donut Ring 4 | modules off | 103 % | *92 %* | 106 % | 96 % | 103 % |
| Nebula Heart 4 | default | *92 %* | 95 % | **110 %** | *91 %* | **112 %** |
| Nebula Heart 4 | events off | *87 %* | *92 %* | **111 %** | 95 % | **115 %** |
| Nebula Heart 4 | modules off | 105 % | *89 %* | 95 % | 100 % | **111 %** |
| Pinwheel Spiral 8 | default | 102 % | 92 % | *84 %* | 106 % | **115 %** |
| Pinwheel Spiral 8 | events off | 101 % | 99 % | 108 % | 96 % | 96 % |
| Pinwheel Spiral 8 | modules off | 91 % | 90 % | 103 % | 108 % | 109 % |
| Star Wheel 8 | default | 97 % | 103 % | 90 % | 104 % | 105 % |
| Star Wheel 8 | events off | 92 % | 96 % | 90 % | 106 % | **116 %** |
| Star Wheel 8 | modules off | **117 %** | 92 % | *79 %* | **113 %** | 99 % |

Without **events** the Toll baron gains where it was strong (115 % on the Trefoil Galaxy, 111 % on the Nebula Heart)
and the Shuttle keeps its lead on three of the five tables (114–116 %); on the Donut Ring and the Pinwheel Spiral the
five come close (94–108 %). Without **modules** three of the five tables are more even than the default game (the
Trefoil Galaxy 97–104 %, the Donut Ring 92–106 %, the Pinwheel Spiral 90–109 %); on the 8-player Star Wheel the Tycoon (117 %) and the Explorer
(113 %) lead and the Toll baron drops (79 %, the one value under 80 %).

## The games' health (Normal, Study 1)

| Map, players | Lanes left | Delivered | Smiles | Tolls of ¢ earned | Ties |
| --- | --- | --- | --- | --- | --- |
| Pocket Cluster 2 | 23 of 42 | 6.5 | 81 | 15 % | 1.2 % |
| Twin Moons 2 | 35 of 53 | 5.4 | 69 | 9 % | 1.4 % |
| Pocket Cluster 3 | 16 of 42 | 7.2 | 86 | 24 % | 2.2 % |
| Twin Moons 3 | 27 of 53 | 6.1 | 75 | 16 % | 1.9 % |
| Trefoil Galaxy 3 | 20 of 45 | 6.5 | 81 | 19 % | 1.8 % |
| Pocket Cluster 4 | 11 of 42 | 7.5 | 89 | 27 % | 2.4 % |
| Twin Moons 4 | 20 of 53 | 6.6 | 80 | 21 % | 2.6 % |
| Donut Ring 4 | 18 of 53 | 6.2 | 77 | 22 % | 2.6 % |
| Nebula Heart 4 | 25 of 62 | 5.9 | 73 | 19 % | 2.2 % |
| Donut Ring 6 | 10 of 53 | 6.4 | 77 | 26 % | 2.7 % |
| Nebula Heart 6 | 13 of 62 | 6.3 | 77 | 24 % | 2.3 % |
| Pinwheel Spiral 6 | 24 of 83 | 5.9 | 76 | 26 % | 2.8 % |
| Star Wheel 6 | 30 of 92 | 5.1 | 65 | 23 % | 3.6 % |
| Pinwheel Spiral 8 | 13 of 83 | 6.0 | 76 | 29 % | 3.4 % |
| Star Wheel 8 | 22 of 92 | 5.2 | 65 | 26 % | 4.1 % |

Every game ran its 14 rounds (none ended by the last lane). Tolls are 15–29 % of the credits earned, inside E-122's
10–30 % target, except the 2-player Twin Moons (9 %). The Trefoil Galaxy at 3 players leaves 20 of its 45 lanes and
pays 19 % in tolls, between the Twin Moons (27 of 53, 16 %) and the Pocket Cluster (16 of 42, 24 %). Ties: 1–4 % of
games.

## Earlier studies (superseded)

*Kept for history: the study of 19 Dec 2026 (E-157), its re-run after E-175's habits and E-180's Trefoil Galaxy seats. The study of 21 Dec 2026 above replaces their numbers.*

### E-157: the study of 19 Dec 2026

The study of Nebula Express' AI players on the current game (decision E-157), run on 19 Dec 2026 on Nebula Express
2026.12.18.15 (the six maps of E-153 and E-155, 45 passengers with perks and sending back, E-129; Hard as tuned in
E-132) with `scripts/nebula-characters.ts` and `scripts/nebula-fair.ts`: 119,660 AI-only games on games-service's
runtime, through the rules and each seat's own view, with no problem (every order legal, every game ended, every game
replayed exactly). It follows Copper Pipes' study (E-118). Nothing was retuned.

1. **Same level, different characters:** Tycoon, Tour guide, Toll baron, Explorer and Shuttle, all at one level (Easy,
   Normal or Hard), at 2, 4, 6 and 8 players on every map each size can be played on (77,060 games).
2. **Levels against each other:** one character at a time, half the table at each of two levels (Easy–Normal,
   Normal–Hard, Easy–Hard), at 2, 4 and 8 players on the maps *Suited to the players* draws from (11,400 games).
3. **Seats and who goes first:** each seat's (home's) share of the games won and the first company's, from Study 1's
   games and from `nebula-fair` (14,400 games at Normal).
4. **Events off, modules off:** the characters at Normal with either setting off (16,800 games).

![E-157's study at a glance (before E-175 and the Trefoil Galaxy): win rates as a percentage of an even share](nebula-express-ai-study-e157.webp)

**Since then (E-175, 20 Dec 2026): the characters' habits.** The characters now differ in *what they do first* and
*when they clear their hand*, so a table of AI players no longer builds, refits and recruits in step. Studies 1 and 2
were played again with the same command lines and seeds; [the results are below](#e-175-characters-choose-differently).
The tables of Studies 1 to 4 and the infographic above are from before E-175.

### Method

- **Tables.** The default settings unless said otherwise: standard length (14 rounds), events and modules on, toll 1¢,
  no time limit. Each map at the sizes it is offered for: Pocket Cluster and Twin Moons (2–4 players) at 2 and 4, Donut
  Ring and Nebula Heart (3–6) at 4 and 6, Pinwheel Spiral and Star Wheel (5–8) at 6 and 8. *Suited to the players* draws
  one of two maps by size (E-153): Pocket Cluster or Twin Moons up to 3 players, Donut Ring or Nebula Heart up to 6,
  Pinwheel Spiral or Star Wheel at 7 and 8; the study plays each map on its own. Since E-180 it plays the Trefoil
  Galaxy at 3 players (its seats below, *The Trefoil Galaxy at three players*).
- **Seating.** Balanced as for Copper Pipes (E-118, `nebula-sim --orders`): each game seats one of all the distinct
  orders of its line-up, stepping through them, so every character sits in every seat, and every pair at every distance,
  equally often; the rules draw the first company (AI players alone). Line-ups at one level: 2 players, the ten pairs of
  characters (both orders); 4 players, every four of the five (each line-up equally often); 6 players, all five and each
  in turn twice (new for this study; before, two characters of every four were doubled, so some characters were doubled
  more often than others); 8 players, every four of the five, each twice.
- **Each job its own seeds** (job *n* starts at seed 1 + 100,003 · *n*), so a deal's luck does not stick to a position
  in a line-up and so to a character.
- **Win rate** counts a shared win as a share (1/k to each of k winners). **% of par**: the win rate divided by an even
  share (50 % at 2 players, 25 % at 4, 16.7 % at 6, 12.5 % at 8). **Place**: mean finishing place, 1 the best. ± is half
  the 95 % Wilson interval on the seats played. **Bold**: the interval lies wholly above par (above 50 % in the levels
  study); *italic*: wholly below.
- **Sizes**, chosen for about three hours on three cores (Hard decides in 6–40 ms an order and plays about 1–4 s a game
  on one core; Easy and Normal 20–200 ms a game). Study 1, games per table (map × players × level):

  | Players | Easy and Normal | ± win rate (± % of par) | Hard | ± win rate (± % of par) |
  | --- | --- | --- | --- | --- |
  | 2 | 6,000 | 2.0 points (4) | 1,500 | 4.0 points (8) |
  | 4 | 3,000 | 1.6–1.8 (6–7) | 1,080 | 2.7–3.0 (11–12) |
  | 6 | 1,800 | 1.4–1.7 (8–10) | 500 (Ring, Heart), 350 (Spiral, Wheel) | 2.9–3.8 (17–23) |
  | 8 | 1,200 | 1.3–1.6 (11–13) | 420 | 2.4–2.8 (19–22) |

  Easy and Normal reach the ±1.5–2 points aimed at; Hard, 10 to 20 times slower, ±2.4–4 points. Study 2: 600 games per
  pair of levels at 2 and 4 players, 700 at 8 (120 or 140 per character; `--games 8=400` rounds up to whole sets of the
  70 orders), ±1–4 points on the higher half's share over the five characters, ±3–9 per character. Study 4: 3,000 games
  per table at 4 players, 1,200 at 8.

Reproduce (`--out` keeps every job's result and resumes an interrupted run; the whole study took 3 h 25 min with three
jobs at a time on four cores):

```sh
# Study 1 (one level at a time, or all three with --levels easy,normal,hard and one --games list)
npm run sim:nebula-characters -- --study characters --levels hard --maps pocket,twin --players 2,4 \
  --games 2=1500,4=1000 --jobs 3 --out /tmp/ne-chars
npm run sim:nebula-characters -- --study characters --levels hard --maps ring,heart --players 4,6 \
  --games 4=1000,6=500 --jobs 3 --out /tmp/ne-chars
npm run sim:nebula-characters -- --study characters --levels hard --maps spiral,wheel --players 6,8 \
  --games 6=350,8=420 --jobs 3 --out /tmp/ne-chars
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps pocket,twin --players 2,4 \
  --games 2=6000,4=3000 --jobs 3 --out /tmp/ne-chars
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps ring,heart --players 4,6 \
  --games 4=3000,6=1800 --jobs 3 --out /tmp/ne-chars
npm run sim:nebula-characters -- --study characters --levels easy,normal --maps spiral,wheel --players 6,8 \
  --games 6=1800,8=1200 --jobs 3 --out /tmp/ne-chars
# Study 2
npm run sim:nebula-characters -- --study levels --maps pocket,twin --players 2 --games 2=600 --jobs 3 --out /tmp/ne-levels
npm run sim:nebula-characters -- --study levels --maps ring,heart --players 4 --games 4=600 --jobs 3 --out /tmp/ne-levels
npm run sim:nebula-characters -- --study levels --maps spiral,wheel --players 8 --games 8=400 --jobs 3 --out /tmp/ne-levels
# Study 3: each map at each size; the seats and the first company at every level come from Study 1's --out files
# (every game's seats, shares and first company)
node scripts/nebula-fair.ts --map wheel --players 8 --games 1200
# Study 4
npm run sim:nebula-characters -- --study characters --levels normal --maps ring,heart --players 4 \
  --variant events:off,modules:off --games 4=3000 --jobs 3 --out /tmp/ne-variants
npm run sim:nebula-characters -- --study characters --levels normal --maps spiral,wheel --players 8 \
  --variant events:off,modules:off --games 8=1200 --jobs 3 --out /tmp/ne-variants
```

### Study 1: same level, different characters

% of par, in the order Tycoon / Tour guide / Toll baron / Explorer / Shuttle:

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | 98 / 99 / 102 / 101 / 101 | 101 / 96 / 99 / 105 / 98 | 106 / 94 / 88 / 107 / 105 |
| Twin Moons | 2 | 100 / 95 / 98 / 101 / 106 | 96 / 89 / 105 / 104 / 107 | 101 / 88 / 95 / 105 / 110 |
| Pocket Cluster | 4 | 99 / 96 / 99 / 101 / 105 | 100 / 92 / 104 / 107 / 97 | 95 / 103 / 106 / 89 / 107 |
| Twin Moons | 4 | 97 / 99 / 97 / 99 / 108 | 93 / 81 / 107 / 115 / 104 | 105 / 87 / 101 / 112 / 94 |
| Donut Ring | 4 | 105 / 96 / 98 / 97 / 105 | 105 / 87 / 99 / 110 / 99 | 103 / 89 / 92 / 107 / 109 |
| Nebula Heart | 4 | 98 / 99 / 93 / 101 / 109 | 96 / 80 / 117 / 109 / 99 | 100 / 84 / 102 / 107 / 106 |
| Donut Ring | 6 | 101 / 102 / 96 / 91 / 110 | 94 / 94 / 97 / 111 / 104 | 106 / 103 / 95 / 97 / 99 |
| Nebula Heart | 6 | 110 / 100 / 88 / 93 / 109 | 90 / 81 / 113 / 112 / 104 | 94 / 102 / 96 / 98 / 110 |
| Pinwheel Spiral | 6 | 102 / 101 / 93 / 95 / 109 | 106 / 80 / 115 / 111 / 88 | 101 / 98 / 117 / 93 / 91 |
| Star Wheel | 6 | 99 / 101 / 94 / 102 / 105 | 96 / 76 / 121 / 108 / 99 | 101 / 89 / 109 / 109 / 93 |
| Pinwheel Spiral | 8 | 106 / 100 / 97 / 93 / 104 | 114 / 95 / 100 / 111 / 80 | 93 / 93 / 87 / 99 / 129 |
| Star Wheel | 8 | 100 / 90 / 100 / 96 / 114 | 96 / 92 / 91 / 127 / 93 | 92 / 111 / 104 / 104 / 90 |

**No character is a losing strategy, and none is far ahead.** All 180 values lie between 76 % and 129 % of par; none is
below 70 %, the line E-119 drew for Copper Pipes, and five are outside 80–120 %: the Normal Tour guide on the 6-player
Star Wheel (76 %) and the 4-player Nebula Heart (79.8 %), the Normal Toll baron on the 6-player Star Wheel (121 %), the
Normal Explorer on the 8-player Star Wheel (127 %) and the Hard Shuttle on the 8-player Pinwheel Spiral (129 %, ±22).

- **Easy: all even.** Pooled over the maps, every character 96–107 % of par; the Shuttle a little ahead (107 %, the best
  in 9 of the 12 tables), the Toll baron a little behind (96 %). At 2 players all five are within 95–106 %.
- **Normal: the widest spread, and the same order almost everywhere.** The **Explorer** (111 % pooled, 104–127 % in
  every table, the best in six) and the **Toll baron** (106 %; 113–121 % on the Nebula Heart at 4 and 6 players and on
  the Spiral and the Star Wheel at 6) are the strongest; the **Tour guide** is the weakest (87 % pooled; weakest in 9 of
  the 12 tables, 76–96 %). The Normal Shuttle is weakest on the 8-player Spiral (80 %), where the Tycoon is best
  (114 %).
- **Hard: even again.** Pooled 95 % (Tour guide) to 104 % (Shuttle); the best character changes from table to table (the
  Shuttle in five, the Explorer in three, the Toll baron in two, the Tycoon and the Tour guide in one each). The Tour
  guide is still the weakest on the Twin Moons at 2 and 4 players, the Donut Ring and the Nebula Heart at 4 (84–89 %).
  The extremes, the Shuttle's 129 % on the 8-player Spiral and the Toll baron's 117 % on the 6-player one, rest on
  350–420 games (±19–23 % of par).
- **Two players** are the most even table: 88–110 % at every level.

Pooled over the maps of each size (% of par, 95 % interval):

| Players | Level | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | Easy | 99 % (96–102) | 97 % (94–100) | 100 % (97–103) | 101 % (98–104) | 103 % (100–106) |
| 2 | Normal | 98 % (96–101) | *93 % (90–95)* | 102 % (99–105) | **104 % (102–107)** | 103 % (100–105) |
| 2 | Hard | 103 % (98–109) | *91 % (86–97)* | *92 % (86–97)* | 106 % (100–112) | **108 % (102–113)** |
| 4 | Easy | 100 % (96–103) | 97 % (94–101) | 97 % (93–100) | 100 % (96–103) | **106 % (103–110)** |
| 4 | Normal | 99 % (95–102) | *85 % (82–88)* | **107 % (103–110)** | **110 % (107–114)** | 99 % (96–103) |
| 4 | Hard | 101 % (95–107) | *91 % (86–97)* | 100 % (95–106) | 104 % (98–110) | 104 % (98–110) |
| 6 | Easy | 103 % (98–108) | 101 % (96–106) | *93 % (88–97)* | 95 % (91–100) | **108 % (103–113)** |
| 6 | Normal | 96 % (92–101) | *83 % (79–87)* | **111 % (107–116)** | **111 % (106–116)** | 99 % (94–103) |
| 6 | Hard | 100 % (91–111) | 99 % (89–109) | 103 % (93–113) | 99 % (90–109) | 99 % (90–109) |
| 8 | Easy | 103 % (95–112) | 95 % (87–103) | 98 % (90–107) | 95 % (87–103) | **109 % (101–118)** |
| 8 | Normal | 105 % (97–114) | 94 % (86–102) | 96 % (88–104) | **119 % (110–128)** | *87 % (79–95)* |
| 8 | Hard | 93 % (80–107) | 102 % (88–117) | 95 % (82–110) | 101 % (88–116) | 110 % (96–125) |

Full table: win rate % ± half the 95 % interval · % of par · mean place (`--json` writes it as data):

| Map | Players | Level | Games | Ties | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | Easy | 6,000 | 2.8 % | 48.9 ±2.0 · 98 % · 1.51 | 49.6 ±2.0 · 99 % · 1.50 | 50.8 ±2.0 · 102 % · 1.49 | 50.4 ±2.0 · 101 % · 1.50 | 50.3 ±2.0 · 101 % · 1.50 |
| Pocket Cluster | 2 | Normal | 6,000 | 1.4 % | 50.5 ±2.0 · 101 % · 1.50 | 48.2 ±2.0 · 96 % · 1.52 | 49.6 ±2.0 · 99 % · 1.50 | **52.5 ±2.0 · 105 % · 1.47** | 49.1 ±2.0 · 98 % · 1.51 |
| Pocket Cluster | 2 | Hard | 1,500 | 1.2 % | 52.8 ±4.0 · 106 % · 1.47 | 47.1 ±4.0 · 94 % · 1.53 | *44.1 ±4.0 · 88 % · 1.56* | 53.4 ±4.0 · 107 % · 1.47 | 52.7 ±4.0 · 105 % · 1.47 |
| Twin Moons | 2 | Easy | 6,000 | 2.0 % | 49.8 ±2.0 · 100 % · 1.50 | *47.7 ±2.0 · 95 % · 1.52* | 49.0 ±2.0 · 98 % · 1.51 | 50.5 ±2.0 · 101 % · 1.50 | **53.0 ±2.0 · 106 % · 1.47** |
| Twin Moons | 2 | Normal | 6,000 | 1.5 % | *47.9 ±2.0 · 96 % · 1.52* | *44.4 ±2.0 · 89 % · 1.56* | **52.3 ±2.0 · 105 % · 1.48** | 51.9 ±2.0 · 104 % · 1.48 | **53.5 ±2.0 · 107 % · 1.47** |
| Twin Moons | 2 | Hard | 1,500 | 1.1 % | 50.4 ±4.0 · 101 % · 1.50 | *44.2 ±4.0 · 88 % · 1.56* | 47.6 ±4.0 · 95 % · 1.52 | 52.7 ±4.0 · 105 % · 1.47 | **55.2 ±4.0 · 110 % · 1.45** |
| Pocket Cluster | 4 | Easy | 3,000 | 2.5 % | 24.7 ±1.7 · 99 % · 2.50 | 24.1 ±1.7 · 96 % · 2.53 | 24.7 ±1.7 · 99 % · 2.53 | 25.3 ±1.7 · 101 % · 2.49 | 26.2 ±1.8 · 105 % · 2.45 |
| Pocket Cluster | 4 | Normal | 3,000 | 2.7 % | 25.0 ±1.7 · 100 % · 2.48 | *23.0 ±1.7 · 92 % · 2.58* | 25.9 ±1.8 · 104 % · 2.47 | **26.8 ±1.8 · 107 % · 2.44** | 24.2 ±1.7 · 97 % · 2.52 |
| Pocket Cluster | 4 | Hard | 1,080 | 2.1 % | 23.8 ±2.8 · 95 % · 2.56 | 25.8 ±2.9 · 103 % · 2.47 | 26.4 ±2.9 · 106 % · 2.49 | 22.3 ±2.8 · 89 % · 2.54 | 26.7 ±2.9 · 107 % · 2.44 |
| Twin Moons | 4 | Easy | 3,000 | 1.8 % | 24.2 ±1.7 · 97 % · 2.52 | 24.8 ±1.7 · 99 % · 2.52 | 24.3 ±1.7 · 97 % · 2.51 | 24.8 ±1.7 · 99 % · 2.51 | **26.9 ±1.8 · 108 % · 2.44** |
| Twin Moons | 4 | Normal | 3,000 | 2.1 % | 23.3 ±1.7 · 93 % · 2.57 | *20.2 ±1.6 · 81 % · 2.68* | **26.9 ±1.8 · 107 % · 2.38** | **28.7 ±1.8 · 115 % · 2.41** | 25.9 ±1.8 · 104 % · 2.46 |
| Twin Moons | 4 | Hard | 1,080 | 2.6 % | 26.3 ±2.9 · 105 % · 2.48 | *21.8 ±2.8 · 87 % · 2.62* | 25.3 ±2.9 · 101 % · 2.43 | **28.1 ±3.0 · 112 % · 2.45** | 23.5 ±2.8 · 94 % · 2.53 |
| Donut Ring | 4 | Easy | 3,000 | 2.6 % | 26.2 ±1.8 · 105 % · 2.49 | 24.0 ±1.7 · 96 % · 2.54 | 24.4 ±1.7 · 98 % · 2.50 | 24.3 ±1.7 · 97 % · 2.52 | 26.2 ±1.8 · 105 % · 2.45 |
| Donut Ring | 4 | Normal | 3,000 | 2.7 % | 26.2 ±1.8 · 105 % · 2.48 | *21.7 ±1.6 · 87 % · 2.61* | 24.8 ±1.7 · 99 % · 2.51 | **27.6 ±1.8 · 110 % · 2.42** | 24.7 ±1.7 · 99 % · 2.48 |
| Donut Ring | 4 | Hard | 1,080 | 2.7 % | 25.6 ±2.9 · 103 % · 2.48 | 22.3 ±2.8 · 89 % · 2.63 | 22.9 ±2.8 · 92 % · 2.53 | 26.8 ±2.9 · 107 % · 2.46 | 27.3 ±3.0 · 109 % · 2.40 |
| Nebula Heart | 4 | Easy | 3,000 | 2.2 % | 24.5 ±1.7 · 98 % · 2.51 | 24.7 ±1.7 · 99 % · 2.51 | 23.3 ±1.7 · 93 % · 2.56 | 25.3 ±1.7 · 101 % · 2.49 | **27.1 ±1.8 · 109 % · 2.43** |
| Nebula Heart | 4 | Normal | 3,000 | 2.2 % | 24.1 ±1.7 · 96 % · 2.53 | *20.0 ±1.6 · 80 % · 2.66* | **29.2 ±1.8 · 117 % · 2.35** | **27.1 ±1.8 · 109 % · 2.46** | 24.6 ±1.7 · 99 % · 2.49 |
| Nebula Heart | 4 | Hard | 1,080 | 1.8 % | 25.1 ±2.9 · 100 % · 2.51 | *21.1 ±2.7 · 84 % · 2.68* | 25.5 ±2.9 · 102 % · 2.48 | 26.9 ±3.0 · 107 % · 2.43 | 26.4 ±2.9 · 106 % · 2.40 |
| Donut Ring | 6 | Easy | 1,800 | 3.1 % | 16.9 ±1.6 · 101 % · 3.45 | 17.0 ±1.6 · 102 % · 3.55 | 16.0 ±1.5 · 96 % · 3.57 | 15.2 ±1.5 · 91 % · 3.53 | **18.3 ±1.6 · 110 % · 3.40** |
| Donut Ring | 6 | Normal | 1,800 | 3.3 % | 15.6 ±1.5 · 94 % · 3.49 | 15.7 ±1.5 · 94 % · 3.62 | 16.2 ±1.6 · 97 % · 3.50 | **18.6 ±1.6 · 111 % · 3.40** | 17.3 ±1.6 · 104 % · 3.49 |
| Donut Ring | 6 | Hard | 500 | 2.4 % | 17.8 ±3.1 · 106 % · 3.45 | 17.1 ±3.0 · 102 % · 3.50 | 15.8 ±2.9 · 95 % · 3.56 | 16.2 ±2.9 · 97 % · 3.56 | 16.5 ±3.0 · 99 % · 3.44 |
| Nebula Heart | 6 | Easy | 1,800 | 2.5 % | **18.3 ±1.6 · 110 % · 3.44** | 16.7 ±1.6 · 100 % · 3.52 | *14.7 ±1.5 · 88 % · 3.54* | 15.5 ±1.5 · 93 % · 3.55 | 18.1 ±1.6 · 109 % · 3.45 |
| Nebula Heart | 6 | Normal | 1,800 | 2.7 % | *15.0 ±1.5 · 90 % · 3.53* | *13.4 ±1.4 · 81 % · 3.74* | **18.9 ±1.6 · 113 % · 3.39** | **18.7 ±1.6 · 112 % · 3.38** | 17.3 ±1.6 · 104 % · 3.46 |
| Nebula Heart | 6 | Hard | 500 | 3.2 % | 15.7 ±2.9 · 94 % · 3.54 | 16.9 ±3.0 · 101 % · 3.55 | 16.1 ±2.9 · 96 % · 3.57 | 16.4 ±3.0 · 98 % · 3.43 | 18.2 ±3.1 · 110 % · 3.40 |
| Pinwheel Spiral | 6 | Easy | 1,800 | 4.9 % | 17.0 ±1.6 · 102 % · 3.51 | 16.8 ±1.6 · 101 % · 3.58 | 15.5 ±1.5 · 93 % · 3.41 | 15.9 ±1.5 · 95 % · 3.54 | 18.2 ±1.6 · 109 % · 3.46 |
| Pinwheel Spiral | 6 | Normal | 1,800 | 3.2 % | 17.6 ±1.6 · 106 % · 3.51 | *13.4 ±1.4 · 80 % · 3.75* | **19.1 ±1.7 · 115 % · 3.25** | **18.6 ±1.6 · 111 % · 3.34** | *14.7 ±1.5 · 88 % · 3.65* |
| Pinwheel Spiral | 6 | Hard | 350 | 4.9 % | 16.8 ±3.6 · 101 % · 3.48 | 16.3 ±3.5 · 98 % · 3.52 | 19.5 ±3.8 · 117 % · 3.29 | 15.5 ±3.5 · 93 % · 3.59 | 15.2 ±3.4 · 91 % · 3.62 |
| Star Wheel | 6 | Easy | 1,800 | 4.7 % | 16.4 ±1.6 · 99 % · 3.57 | 16.8 ±1.6 · 101 % · 3.56 | 15.7 ±1.5 · 94 % · 3.37 | 17.0 ±1.6 · 102 % · 3.49 | 17.4 ±1.6 · 105 % · 3.52 |
| Star Wheel | 6 | Normal | 1,800 | 3.1 % | 16.0 ±1.5 · 96 % · 3.61 | *12.7 ±1.4 · 76 % · 3.74* | **20.1 ±1.7 · 121 % · 3.22** | 18.0 ±1.6 · 108 % · 3.43 | 16.5 ±1.6 · 99 % · 3.51 |
| Star Wheel | 6 | Hard | 350 | 4.0 % | 16.8 ±3.6 · 101 % · 3.56 | 14.9 ±3.4 · 89 % · 3.48 | 18.1 ±3.7 · 109 % · 3.43 | 18.1 ±3.7 · 109 % · 3.53 | 15.5 ±3.5 · 93 % · 3.50 |
| Pinwheel Spiral | 8 | Easy | 1,200 | 3.0 % | 13.2 ±1.5 · 106 % · 4.53 | 12.5 ±1.5 · 100 % · 4.53 | 12.1 ±1.5 · 97 % · 4.50 | 11.6 ±1.4 · 93 % · 4.47 | 13.1 ±1.5 · 104 % · 4.47 |
| Pinwheel Spiral | 8 | Normal | 1,200 | 2.8 % | **14.2 ±1.6 · 114 % · 4.44** | 11.9 ±1.5 · 95 % · 4.67 | 12.5 ±1.5 · 100 % · 4.36 | 13.9 ±1.5 · 111 % · 4.31 | *10.0 ±1.3 · 80 % · 4.71* |
| Pinwheel Spiral | 8 | Hard | 420 | 5.5 % | 11.6 ±2.4 · 93 % · 4.49 | 11.6 ±2.4 · 93 % · 4.68 | 10.8 ±2.4 · 87 % · 4.52 | 12.3 ±2.5 · 99 % · 4.44 | **16.1 ±2.8 · 129 % · 4.38** |
| Star Wheel | 8 | Easy | 1,200 | 3.9 % | 12.5 ±1.5 · 100 % · 4.53 | 11.2 ±1.4 · 90 % · 4.56 | 12.5 ±1.5 · 100 % · 4.45 | 12.0 ±1.5 · 96 % · 4.56 | **14.2 ±1.6 · 114 % · 4.40** |
| Star Wheel | 8 | Normal | 1,200 | 4.9 % | 12.0 ±1.5 · 96 % · 4.55 | 11.5 ±1.4 · 92 % · 4.63 | 11.4 ±1.4 · 91 % · 4.54 | **15.8 ±1.6 · 127 % · 4.26** | 11.7 ±1.4 · 93 % · 4.53 |
| Star Wheel | 8 | Hard | 420 | 4.5 % | 11.5 ±2.4 · 92 % · 4.48 | 13.8 ±2.6 · 111 % · 4.54 | 12.9 ±2.5 · 104 % · 4.53 | 12.9 ±2.5 · 104 % · 4.48 | 11.2 ±2.4 · 90 % · 4.47 |

### Study 2: levels against each other

The higher half's share of the games won, over the five characters (± half the 95 % interval):

| Map | Players | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | **88.2 ±2.6** | **67.9 ±3.7** | **93.7 ±2.0** |
| Twin Moons | 2 | **78.3 ±3.3** | **65.0 ±3.8** | **86.5 ±2.7** |
| Donut Ring | 4 | **92.5 ±2.1** | **58.6 ±3.9** | **95.9 ±1.6** |
| Nebula Heart | 4 | **85.4 ±2.8** | **64.1 ±3.8** | **92.2 ±2.2** |
| Pinwheel Spiral | 8 | **96.4 ±1.4** | **67.0 ±3.5** | **98.4 ±1.0** |
| Star Wheel | 8 | **96.3 ±1.4** | **61.0 ±3.6** | **97.2 ±1.2** |

**A level is worth far more than a character.** Normal beats Easy in 78–96 % of games, Hard beats Easy in 87–98 %, and
Hard beats Normal in 59–68 %, every one of them wholly above even. Hard v Normal is above the 60 % target of E-122
everywhere but the 4-player Donut Ring (58.6 % ±3.9, as 58.8 % in E-132's run). The gap is smallest on the 2-player Twin
Moons (Normal v Easy 78 %, Hard v Easy 87 %), probably because two companies on 53 lanes leave room for both, so an Easy
player's mistakes cost less. Per character:

| Map | Players | Character | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | Tycoon | **87.1 ±6.0** | **65.4 ±8.4** | **92.5 ±4.8** |
| Pocket Cluster | 2 | Tour guide | **85.8 ±6.2** | **66.2 ±8.3** | **95.0 ±4.1** |
| Pocket Cluster | 2 | Toll baron | **89.2 ±5.6** | **62.9 ±8.5** | **93.3 ±4.6** |
| Pocket Cluster | 2 | Explorer | **86.7 ±6.1** | **71.7 ±8.0** | **93.3 ±4.6** |
| Pocket Cluster | 2 | Shuttle | **92.5 ±4.8** | **73.3 ±7.8** | **94.2 ±4.3** |
| Twin Moons | 2 | Tycoon | **73.3 ±7.8** | **68.8 ±8.2** | **84.2 ±6.5** |
| Twin Moons | 2 | Tour guide | **75.4 ±7.6** | **59.2 ±8.7** | **80.8 ±7.0** |
| Twin Moons | 2 | Toll baron | **80.4 ±7.1** | **70.4 ±8.1** | **89.2 ±5.6** |
| Twin Moons | 2 | Explorer | **79.6 ±7.2** | **67.5 ±8.3** | **90.4 ±5.3** |
| Twin Moons | 2 | Shuttle | **82.9 ±6.7** | **59.2 ±8.7** | **87.9 ±5.9** |
| Donut Ring | 4 | Tycoon | **90.0 ±5.4** | **59.6 ±8.6** | **96.7 ±3.5** |
| Donut Ring | 4 | Tour guide | **90.8 ±5.2** | **60.0 ±8.6** | **96.7 ±3.5** |
| Donut Ring | 4 | Toll baron | **96.2 ±3.6** | 57.1 ±8.7 | **93.8 ±4.5** |
| Donut Ring | 4 | Explorer | **94.6 ±4.2** | **59.2 ±8.7** | **95.0 ±4.1** |
| Donut Ring | 4 | Shuttle | **90.8 ±5.2** | 57.1 ±8.7 | **97.5 ±3.1** |
| Nebula Heart | 4 | Tycoon | **85.4 ±6.3** | **66.7 ±8.3** | **91.2 ±5.1** |
| Nebula Heart | 4 | Tour guide | **82.9 ±6.7** | **63.3 ±8.5** | **92.5 ±4.8** |
| Nebula Heart | 4 | Toll baron | **87.1 ±6.0** | **61.9 ±8.6** | **93.8 ±4.5** |
| Nebula Heart | 4 | Explorer | **83.3 ±6.6** | **64.2 ±8.5** | **92.5 ±4.8** |
| Nebula Heart | 4 | Shuttle | **88.3 ±5.8** | **64.6 ±8.4** | **90.8 ±5.2** |
| Pinwheel Spiral | 8 | Tycoon | **98.6 ±2.3** | **68.2 ±7.6** | **100.0 ±1.3** |
| Pinwheel Spiral | 8 | Tour guide | **95.7 ±3.5** | **74.4 ±7.2** | **98.6 ±2.3** |
| Pinwheel Spiral | 8 | Toll baron | **95.0 ±3.8** | **63.9 ±7.9** | **97.5 ±2.8** |
| Pinwheel Spiral | 8 | Explorer | **95.7 ±3.5** | **60.0 ±8.0** | **96.8 ±3.1** |
| Pinwheel Spiral | 8 | Shuttle | **96.8 ±3.1** | **68.2 ±7.6** | **98.9 ±2.1** |
| Star Wheel | 8 | Tycoon | **95.7 ±3.5** | 57.6 ±8.1 | **97.1 ±3.0** |
| Star Wheel | 8 | Tour guide | **97.1 ±3.0** | **69.6 ±7.5** | **99.3 ±1.9** |
| Star Wheel | 8 | Toll baron | **97.1 ±3.0** | **60.0 ±8.0** | **95.0 ±3.8** |
| Star Wheel | 8 | Explorer | **97.1 ±3.0** | 56.8 ±8.1 | **98.6 ±2.3** |
| Star Wheel | 8 | Shuttle | **94.3 ±4.0** | **60.7 ±8.0** | **96.1 ±3.4** |

### Study 3: seats and who goes first

Each seat's (home's) share of the games won as % of par: from Study 1's games (every level, every character in every
seat; about ±3 points of % of par per seat at 2 players, ±4 at 4, ±7 at 6, ±10 at 8) and at Normal alone:

| Map, players (games) | Seats, all levels | Spread | Normal only | Spread |
| --- | --- | --- | --- | --- |
| Pocket Cluster 2 (13,500) | south 104 · north 96 | 7 | south 109 · north 91 | 18 |
| Twin Moons 2 (13,500) | south 99 · north 101 | 2 | south 97 · north 103 | 5 |
| Pocket Cluster 4 (7,080) | south 107 · west 133 · north 84 · east 76 | 56 | south 106 · west 146 · north 76 · east 71 | 75 |
| Twin Moons 4 (7,080) | south 116 · west 85 · north 119 · east 80 | 38 | south 106 · west 98 · north 102 · east 95 | 11 |
| Donut Ring 4 (7,080) | south 95 · west 108 · north 109 · east 88 | 21 | south 93 · west 121 · north 100 · east 86 | 36 |
| Nebula Heart 4 (7,080) | south 108 · west 92 · north 108 · east 92 | 17 | south 96 · west 106 · north 90 · east 108 | 18 |
| Donut Ring 6 (4,100) | southwest 62 · southeast 92 · northeast 152 · northwest 96 · east 94 · west 104 | 90 | southwest 62 · southeast 102 · northeast 146 · northwest 85 · east 88 · west 117 | 84 |
| Nebula Heart 6 (4,100) | southwest 115 · southeast 84 · northeast 104 · northwest 97 · east 102 · west 98 | 31 | southwest 116 · southeast 70 · northeast 98 · northwest 89 · east 124 · west 102 | 55 |
| Pinwheel Spiral 6 (3,950) | southwest 101 · southeast 130 · northeast 94 · northwest 130 · east 85 · west 61 | 70 | southwest 109 · southeast 140 · northeast 91 · northwest 113 · east 88 · west 59 | 80 |
| Star Wheel 6 (3,950) | southwest 103 · southeast 93 · northeast 109 · northwest 91 · east 104 · west 100 | 19 | southwest 115 · southeast 90 · northeast 113 · northwest 84 · east 99 · west 100 | 31 |
| Pinwheel Spiral 8 (2,820) | southwest 101 · south 100 · southeast 132 · northeast 85 · north 134 · northwest 122 · east 77 · west 49 | 85 | southwest 116 · south 91 · southeast 155 · northeast 74 · north 111 · northwest 108 · east 99 · west 45 | 110 |
| Star Wheel 8 (2,820) | southwest 86 · south 137 · southeast 81 · northeast 99 · north 138 · northwest 74 · east 94 · west 90 | 64 | southwest 109 · south 109 · southeast 75 · northeast 112 · north 109 · northwest 86 · east 107 · west 93 | 36 |

`nebula-fair` (Normal, the five characters as a pool, 1,200 games per table, seed 1; about ±6 points per seat at 2
players, ±10 at 4, ±13 at 6, ±15 at 8; the Nebula Heart at 4 and 6 and the Star Wheel at 8 repeat E-153's numbers
exactly: the same seeds, and the game plays these maps as it did then):

| Map, players (games) | Seats, % of par | Spread | First company |
| --- | --- | --- | --- |
| Pocket Cluster 2 (1,200) | south 111 · north 89 | 21 | 99 % (94–105) |
| Twin Moons 2 (1,200) | south 103 · north 97 | 7 | 102 % (97–108) |
| Pocket Cluster 4 (1,200) | south 106 · west 144 · north 77 · east 72 | 72 | 84 % (75–94) |
| Twin Moons 4 (1,200) | south 108 · west 97 · north 100 · east 94 | 14 | 103 % (94–113) |
| Donut Ring 4 (1,200) | south 84 · west 126 · north 92 · east 98 | 41 | 106 % (96–116) |
| Nebula Heart 4 (1,200) | south 92 · west 100 · north 97 · east 112 | 20 | 96 % (87–107) |
| Donut Ring 6 (1,200) | southwest 61 · southeast 101 · northeast 144 · northwest 80 · east 88 · west 126 | 83 | 98 % (86–111) |
| Nebula Heart 6 (1,200) | southwest 98 · southeast 72 · northeast 87 · northwest 94 · east 136 · west 114 | 64 | 88 % (76–100) |
| Pinwheel Spiral 6 (1,200) | southwest 113 · southeast 134 · northeast 96 · northwest 103 · east 102 · west 52 | 82 | 101 % (89–115) |
| Star Wheel 6 (1,200) | southwest 111 · southeast 98 · northeast 108 · northwest 85 · east 96 · west 101 | 25 | 85 % (74–98) |
| Pinwheel Spiral 8 (1,200) | southwest 107 · south 94 · southeast 146 · northeast 80 · north 120 · northwest 103 · east 96 · west 55 | 91 | 92 % (78–107) |
| Star Wheel 8 (1,200) | southwest 113 · south 115 · southeast 83 · northeast 108 · north 115 · northwest 85 · east 90 · west 92 | 32 | 74 % (62–88) |

**The second three maps are much more even than the first three.** On the Twin Moons, the Nebula Heart and the Star
Wheel every seat wins 70–124 % of par at Normal and 74–138 % over all levels. The first three keep the uneven seats
E-153 found: the **Pocket Cluster at 4 players** (new here: west 133–146 %, east 71–76 %; *Suited to the players* draws
it only up to 3), the **Donut Ring at 6** (southwest 62 %, northeast 146–152 %) and the **Pinwheel Spiral at 6 and 8**
(west 45–61 %, southeast 130–155 %). At 2 players both pairs of homes are even (91–109 %). A seat's share also depends
on the level: on the Twin Moons at 4 players the north and south homes win 116–119 % over all levels but 102–106 % at
Normal, and on the Star Wheel at 8 the same two win 137–138 % over all levels but 109 % at Normal.

**Who goes first** (the first company's share, % of par, over all levels of Study 1):

| Players | Pocket Cluster | Twin Moons | Donut Ring | Nebula Heart | Pinwheel Spiral | Star Wheel | All maps |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 101 (99–103) | 101 (100–103) | – | – | – | – | 101 (100–102), 27,000 games |
| 4 | 96 (92–100) | 102 (98–106) | 103 (99–108) | 97 (93–101) | – | – | 100 (98–102), 28,320 games |
| 6 | – | – | 94 (87–100) | 94 (88–101) | 97 (91–105) | 100 (94–107) | 96 (93–100), 16,100 games |
| 8 | – | – | – | – | 95 (85–105) | 83 (75–93) | 89 (83–96), 5,640 games |

Going first is worth an even share at 2 and 4 players, a little less at 6 (96 %) and less at 8 (89 %, 83–96). The **Star
Wheel at 8 players** gives the first company **83 % of par** (75–93, 2,820 games; 78 % at Normal; 74 % in E-153's 1,200
games, which `nebula-fair` plays again): less than par, as E-153 found, though less far below. The Pinwheel Spiral's
95 % (85–105) is within chance of par.

#### The Trefoil Galaxy at three players (E-180)

The map made for three players (E-180), against the two maps that played three before, with the AI players of E-175
(characters with habits; run on that pull request's AI on top of the new map): `nebula-fair` with the five characters
as a pool at one level, every character in every seat (`--orders`), seed 1 for every map, so the maps meet the same
line-ups. Three players sit in the four-seat layout's first three seats (south, west, north) unless `--edges` names
others: south, north and east, or any three of the four-seat layout; southwest, southeast and north are the six-seat
layout's first three (two on the south edge, one alone on the north edge, named "north"); southwest, south and
southeast the eight-seat layout's. About ±4 points of % of par per seat with 3,000 games, ±6 with 1,800, ±8 with 1,200.
Every game ran its 14 rounds and replayed exactly; 52,200 games.

| Map, players, level (games) | Seats, % of par | Spread | First company | Lanes left |
| --- | --- | --- | --- | --- |
| Trefoil Galaxy 3, Easy (3,000) | south 100 · west 103 · north 97 | 6 | 94 % (89–99) | 26 of 45 |
| Twin Moons 3, Easy (3,000) | south 116 · west 67 · north 117 | 51 | 100 % (95–105) | 34 of 53 |
| Pocket Cluster 3, Easy (3,000) | south 98 · west 104 · north 98 | 6 | 96 % (91–101) | 22 of 42 |
| Trefoil Galaxy 3, Normal (3,000) | south 97 · west 101 · north 102 | 5 | 99 % (94–104) | 20 of 45 |
| Twin Moons 3, Normal (3,000) | south 99 · west 99 · north 102 | 3 | 97 % (92–102) | 27 of 53 |
| Pocket Cluster 3, Normal (3,000) | south 95 · west 123 · north 82 | 41 | 99 % (94–104) | 16 of 42 |
| Trefoil Galaxy 3, Hard (1,800) | south 98 · west 100 · north 103 | 5 | 100 % (93–106) | 18 of 45 |
| Twin Moons 3, Hard (1,800) | south 107 · west 82 · north 111 | 28 | 90 % (84–97) | 24 of 53 |
| Pocket Cluster 3, Hard (1,800) | south 96 · west 119 · north 84 | 35 | 93 % (86–99) | 15 of 42 |
| Trefoil Galaxy 3 (south, north, east), Easy (1,200) | south 84 · north 97 · east 119 | 35 | 90 % (83–98) | 26 of 45 |
| Twin Moons 3 (south, north, east), Easy (1,200) | south 110 · north 117 · east 72 | 45 | 101 % (93–109) | 34 of 53 |
| Trefoil Galaxy 3 (south, north, east), Normal (1,200) | south 99 · north 110 · east 91 | 19 | 106 % (98–114) | 20 of 45 |
| Twin Moons 3 (south, north, east), Normal (1,200) | south 96 · north 104 · east 100 | 8 | 101 % (93–109) | 27 of 53 |
| Trefoil Galaxy 3 (south, south, north), Easy (1,200) | southwest 108 · southeast 106 · north 86 | 22 | 96 % (88–104) | 26 of 45 |
| Twin Moons 3 (south, south, north), Easy (1,200) | southwest 101 · southeast 109 · north 91 | 18 | 103 % (95–111) | 32 of 53 |
| Trefoil Galaxy 3 (south, south, north), Normal (1,200) | southwest 97 · southeast 108 · north 94 | 14 | 99 % (91–107) | 19 of 45 |
| Twin Moons 3 (south, south, north), Normal (1,200) | southwest 93 · southeast 105 · north 102 | 13 | 109 % (101–117) | 28 of 53 |
| Trefoil Galaxy 3 (south, south, south), Easy (1,200) | southwest 118 · south 84 · southeast 98 | 34 | 97 % (89–105) | 26 of 45 |
| Twin Moons 3 (south, south, south), Easy (1,200) | southwest 103 · south 91 · southeast 106 | 14 | 102 % (94–110) | 32 of 53 |
| Trefoil Galaxy 3 (south, south, south), Normal (1,200) | southwest 113 · south 70 · southeast 117 | 48 | 107 % (99–115) | 20 of 45 |
| Twin Moons 3 (south, south, south), Normal (1,200) | southwest 99 · south 100 · southeast 102 | 3 | 104 % (96–112) | 27 of 53 |
| Trefoil Galaxy 3 (south, west, east), Easy (1,200) | south 88 · west 97 · east 115 | 27 | 97 % (90–105) | 26 of 45 |
| Twin Moons 3 (south, west, east), Easy (1,200) | south 138 · west 80 · east 82 | 58 | 101 % (93–109) | 35 of 53 |
| Trefoil Galaxy 3 (south, west, east), Normal (1,200) | south 86 · west 115 · east 100 | 29 | 100 % (93–109) | 20 of 45 |
| Twin Moons 3 (south, west, east), Normal (1,200) | south 97 · west 101 · east 102 | 6 | 102 % (94–110) | 26 of 53 |
| Trefoil Galaxy 3 (west, north, east), Easy (1,200) | west 86 · north 94 · east 120 | 34 | 92 % (85–100) | 26 of 45 |
| Twin Moons 3 (west, north, east), Easy (1,200) | west 76 · north 143 · east 81 | 67 | 96 % (88–104) | 35 of 53 |
| Trefoil Galaxy 3 (west, north, east), Normal (1,200) | west 108 · north 92 · east 100 | 17 | 104 % (96–112) | 20 of 45 |
| Twin Moons 3 (west, north, east), Normal (1,200) | west 96 · north 98 · east 105 | 9 | 107 % (99–115) | 26 of 53 |
| Trefoil Galaxy 2, Normal (1,200) | south 101 · north 99 | 2 | 99 % (93–104) | 26 of 45 |
| Trefoil Galaxy 4, Normal (1,200) | south 93 · west 116 · north 103 · east 88 | 29 | 98 % (89–108) | 14 of 45 |
| Twin Moons 2, Normal (1,200) | south 100 · north 100 | 1 | 102 % (97–108) | 35 of 53 |
| Twin Moons 4, Normal (1,200) | south 96 · west 99 · north 108 · east 97 | 13 | 92 % (83–102) | 20 of 53 |

- **At the seats three players get, the Trefoil Galaxy is even at every level** (97–103 % of par), as its symmetry
  says it must be; what is left is chance. The Twin Moons are even at Normal (99–102 %) but not at Easy (west 67 %,
  south and north 116–117 %) or Hard (west 82 %); Pocket Cluster's west home wins 119–123 % and its north 82–84 % at
  Normal and Hard. *Suited to the players* therefore plays the Trefoil Galaxy alone at three players (E-180).
- **Other seatings of three** are less even, as no map can be the same from every edge: at Normal 86–115 % in the
  four- and six-seat layouts (the Twin Moons 93–105 %), at Easy 84–120 % (the Twin Moons 72–143 %): the east outpost
  is strong at Easy (115–120 %). Three players in the eight-seat layout's first seats (southwest, south, southeast)
  are uneven on the Trefoil Galaxy (south 70 % at Normal), since the southeast home beside the south arm's tip shares
  its arm; with the Twin Moons 99–102 %.
- **Going first** is worth about par everywhere (90–107 %).
- **At 2 and 4 players** (not what it is made for) the Trefoil Galaxy plays as the Twin Moons do: 2 players 99–101 %,
  4 players 88–116 % (the Twin Moons 96–108 %). Its 45 lanes run out sooner: about 20 left at 3 players at Normal,
  14 at 4 (the Twin Moons 27 and 20 of 53); every game still ran its 14 rounds.

Reproduce (one line per table; `--ai easy:tycoon,easy:guide,…` for Easy and Hard):

```sh
node scripts/nebula-fair.ts --map trefoil --players 3 --games 3000 --ai normal:tycoon,normal:guide,normal:baron,normal:explorer,normal:shuttle
node scripts/nebula-fair.ts --map twin --players 3 --games 1200 --edges south,north,east
```

### Study 4: events off, modules off (Normal)

% of par; the default game's numbers from Study 1 for comparison:

| Map, players | Setting | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| Donut Ring 4 | default | 105 % | 87 % | 99 % | 110 % | 99 % |
| Donut Ring 4 | events off | 100 % | 87 % | 107 % | 103 % | 102 % |
| Donut Ring 4 | modules off | 104 % | 90 % | 96 % | 102 % | 108 % |
| Nebula Heart 4 | default | 96 % | 80 % | 117 % | 109 % | 99 % |
| Nebula Heart 4 | events off | 95 % | 84 % | 114 % | 110 % | 98 % |
| Nebula Heart 4 | modules off | 105 % | 101 % | 91 % | 100 % | 104 % |
| Pinwheel Spiral 8 | default | 114 % | 95 % | 100 % | 111 % | 80 % |
| Pinwheel Spiral 8 | events off | 111 % | 83 % | 119 % | 108 % | 80 % |
| Pinwheel Spiral 8 | modules off | 98 % | 93 % | 93 % | 113 % | 103 % |
| Star Wheel 8 | default | 96 % | 92 % | 91 % | 127 % | 93 % |
| Star Wheel 8 | events off | 86 % | 82 % | 113 % | 111 % | 108 % |
| Star Wheel 8 | modules off | 116 % | 104 % | 75 % | 95 % | 110 % |

Without **events** the Toll baron gains (107–119 %) and the Tour guide stays the weakest (82–87 %). Without **modules**
three of the four tables are more even than the default game: the Tour guide recovers to 90–104 %, the Explorer's lead
shrinks (95–113 %), and the Toll baron drops (91–96 %, 75 % on the 8-player Star Wheel, the one value under 80 %).

### The games' health (Normal, `nebula-fair`)

| Map, players | Lanes left | Delivered | Smiles | Tolls of ¢ earned | Ties |
| --- | --- | --- | --- | --- | --- |
| Pocket Cluster 2 | 23 of 42 | 6.5 | 80 | 15 % | 1.1 % |
| Twin Moons 2 | 35 of 53 | 5.3 | 68 | 9 % | 1.5 % |
| Pocket Cluster 4 | 11 of 42 | 7.4 | 88 | 27 % | 1.9 % |
| Twin Moons 4 | 20 of 53 | 6.6 | 79 | 20 % | 2.5 % |
| Donut Ring 4 | 18 of 53 | 6.2 | 76 | 21 % | 2.4 % |
| Nebula Heart 4 | 25 of 62 | 5.8 | 72 | 19 % | 2.2 % |
| Donut Ring 6 | 10 of 53 | 6.2 | 76 | 25 % | 3.6 % |
| Nebula Heart 6 | 13 of 62 | 6.2 | 75 | 24 % | 2.8 % |
| Pinwheel Spiral 6 | 24 of 83 | 5.8 | 75 | 25 % | 2.9 % |
| Star Wheel 6 | 31 of 92 | 4.9 | 63 | 22 % | 3.5 % |
| Pinwheel Spiral 8 | 14 of 83 | 5.9 | 75 | 28 % | 3.4 % |
| Star Wheel 8 | 22 of 92 | 5.1 | 64 | 26 % | 3.2 % |

Every game ran its 14 rounds (none ended by the last lane). Tolls are 15–28 % of the credits earned, inside E-122's
10–30 % target, except the 2-player Twin Moons (9 %): two companies on 53 lanes seldom need each other's. Ties: 1–4 % of
games.

### E-175: characters choose differently

Klaus watched an 8-player Eternity game (32 rounds) of AI players with random characters: they were "quite
synchronized", all eight building together, all eight recruiting together, even late. Klaus: "Make them differ".

**Why they agreed.** All characters share one evaluator (`ai/agent.ts`); a character's weights move an order's worth
only a little. When one kind of order clearly leads, everyone takes it: in a long game a module is worth its rounds
(`MODULE_WORTH`), so every company refitted in rounds 1 to 3; at 4 rounds before the end every company recruited to send
back the passengers it could no longer fly (E-129); in the last round everyone flies. Random characters chose almost
exactly as eight Tycoons.

**The habits** (`ai/characters.ts`, `habits`), no rule change and nothing else retuned:

- *In the opening* (an eighth of the game, at least two rounds: rounds 1–2 of a standard game, 1–4 of Eternity) a
  Build, Refit or Recruit order's worth is multiplied by the character's habit while it is worth something:

  | Character | Build | Refit | Recruit | Sends back hopeless passengers from |
  | --- | --- | --- | --- | --- |
  | Tycoon | ×1.2 | – | – | 4 rounds before the end (as before) |
  | Tour guide | ×1.8 | ×0.5 | ×1.8 | 4 rounds |
  | Toll baron | – | ×1.1 | – | 6 rounds |
  | Explorer | – | ×1.15 | – | 5 rounds |
  | Shuttle | ×1.5 | ×0.6 | – | 3 rounds |

  The Tour guide builds and recruits before it refits, the Shuttle mostly builds first, the Toll baron and the
  Explorer refit first. Easy draws the habits half-way back to none, as its other weights (E-122).
- *Why these and not others.* Building before refitting wins lanes that others would claim: the first try gave the
  build-first habit to the strongest characters (Explorer, Toll baron) and widened the spread at Normal (Tycoon and
  Shuttle 79–88 % of par on some tables); giving it to the weaker ones (Tour guide, Shuttle) and refit-first to the
  stronger ones narrowed it. Smaller habits than these don't change a long game's opening, where a refit's worth is two
  to three times a lane's.
- *Not done:* a lasting bias per AI player drawn from its random stream: an AI player keeps nothing between decisions
  (`ai()` gets the view and a fresh `ctx.random`), so it would need state or a seed from the view. Eight AI players of
  the *same* character still choose alike (below).

**Synchronization** (`node scripts/nebula-sync.ts`: 8 players, Eternity, random characters, 30 games; the share of
rounds in which all companies, or all but one, gave the same kind of order, and the average largest group of 8):

| Rounds | Normal before | Normal after | Hard before | Hard after |
| --- | --- | --- | --- | --- |
| 1–8 | 44 % · 62 % · 6.8 | 9 % · 27 % · 5.5 | 31 % · 55 % · 6.3 | 1 % · 9 % · 4.8 |
| 9–16 | 1 % · 2 % · 4.3 | 0 % · 3 % · 4.0 | 0 % · 1 % · 4.1 | 0 % · 0 % · 4.1 |
| 17–24 | 0 % · 2 % · 4.1 | 0 % · 0 % · 3.9 | 0 % · 0 % · 3.8 | 0 % · 0 % · 3.8 |
| 25–32 | 23 % · 41 % · 6.0 | 10 % · 25 % · 5.4 | 21 % · 36 % · 5.8 | 10 % · 28 % · 5.5 |
| 1–32 | 17 % · 27 % · 5.3 | 5 % · 14 % · 4.7 | 13 % · 23 % · 5.0 | 3 % · 9 % · 4.5 |

Most of what is left in rounds 25–32 is the last round, in which everyone with a ready passenger flies (19 of the 30
games at Normal), as it should. Eight Tycoons (`--character tycoon`, 20 games) choose as before: 41 % of rounds 1–8 and
22 % of rounds 25–32 all alike.

**Balance: same level, different characters** (Study 1 again, Easy and Normal: 67,200 games, the same tables and
seeds as E-157; Hard: 9,860 games; 77,060 in all, no problem in any). % of par, Tycoon / Tour guide / Toll baron /
Explorer / Shuttle:

| Map | Players | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | 98 / 98 / 104 / 102 / 98 | 101 / 104 / 90 / 93 / 111 | 107 / 95 / 86 / 97 / 115 |
| Twin Moons | 2 | 100 / 96 / 101 / 98 / 106 | 96 / 95 / 101 / 103 / 105 | 99 / 98 / 93 / 101 / 109 |
| Pocket Cluster | 4 | 100 / 100 / 100 / 95 / 105 | 96 / 92 / 92 / 96 / 123 | 102 / 96 / 96 / 89 / 118 |
| Twin Moons | 4 | 98 / 100 / 98 / 101 / 103 | 95 / 92 / 102 / 97 / 113 | 110 / 92 / 91 / 100 / 106 |
| Donut Ring | 4 | 98 / 97 / 108 / 103 / 94 | 103 / 97 / 95 / 104 / 101 | 93 / 87 / 100 / 114 / 105 |
| Nebula Heart | 4 | 94 / 102 / 93 / 105 / 106 | 97 / 94 / 106 / 90 / 113 | 102 / 93 / 98 / 94 / 112 |
| Donut Ring | 6 | 97 / 100 / 102 / 102 / 99 | 102 / 96 / 96 / 96 / 109 | 95 / 98 / 97 / 115 / 94 |
| Nebula Heart | 6 | 106 / 97 / 103 / 90 / 104 | 84 / 86 / 108 / 109 / 113 | 105 / 94 / 87 / 106 / 108 |
| Pinwheel Spiral | 6 | 98 / 97 / 103 / 99 / 103 | 94 / 102 / 93 / 91 / 120 | 100 / 85 / 112 / 83 / 120 |
| Star Wheel | 6 | 93 / 93 / 113 / 111 / 90 | 93 / 100 / 105 / 85 / 117 | 103 / 101 / 94 / 112 / 89 |
| Pinwheel Spiral | 8 | 102 / 99 / 101 / 100 / 99 | 100 / 105 / 91 / 93 / 111 | 104 / 89 / 92 / 108 / 107 |
| Star Wheel | 8 | 95 / 91 / 111 / 101 / 102 | 100 / 103 / 92 / 105 / 101 | 106 / 100 / 91 / 94 / 110 |

Pooled over the maps of each size (% of par, 95 % interval; E-157's table is in Study 1 above):

| Players | Level | Tycoon | Tour guide | Toll baron | Explorer | Shuttle |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | Easy | 99 % (96–102) | 97 % (94–100) | 102 % (100–105) | 100 % (97–103) | 102 % (99–105) |
| 2 | Normal | 99 % (96–101) | 99 % (97–102) | *96 % (93–99)* | 98 % (95–101) | **108 % (105–111)** |
| 2 | Hard | 103 % (97–109) | 96 % (90–102) | *90 % (84–95)* | 99 % (94–105) | **112 % (106–118)** |
| 4 | Easy | 98 % (94–101) | 100 % (96–103) | 100 % (96–103) | 101 % (98–105) | 102 % (99–106) |
| 4 | Normal | 98 % (94–101) | *94 % (91–97)* | 99 % (95–102) | 97 % (93–100) | **113 % (109–116)** |
| 4 | Hard | 102 % (96–108) | *92 % (86–98)* | 96 % (91–102) | 99 % (94–105) | **110 % (105–116)** |
| 6 | Easy | 99 % (94–103) | 97 % (92–101) | 105 % (100–110) | 101 % (96–106) | 99 % (94–104) |
| 6 | Normal | *94 % (89–98)* | 96 % (92–101) | 100 % (96–105) | 95 % (91–100) | **115 % (110–120)** |
| 6 | Hard | 101 % (91–111) | 95 % (86–105) | 97 % (88–107) | 105 % (96–115) | 103 % (93–113) |
| 8 | Easy | 98 % (90–107) | 95 % (87–103) | 106 % (97–114) | 100 % (92–109) | 101 % (93–109) |
| 8 | Normal | 100 % (92–109) | 104 % (96–113) | 92 % (84–100) | 99 % (91–107) | 106 % (98–115) |
| 8 | Hard | 105 % (91–120) | 95 % (82–109) | 91 % (79–106) | 101 % (87–116) | 108 % (95–124) |

At Easy every value lies within 90–113 % of par (E-157: 88–114 %). At Normal the spread is narrower at the bottom:
84–123 % (E-157: 76–127 %); the Tour guide is no longer the weakest (pooled 94–104 %, E-157 83–94 %), the Explorer and
the Toll baron no longer lead (pooled 92–100 %), and the **Shuttle** is now the strongest (pooled 106–115 %; 123 % on the
4-player Pocket Cluster). At Hard 83–120 % (E-157: 84–129 %): the Shuttle leads a little (pooled 103–112 %), the Toll baron trails a little (90–97 %). No character is below 70 % of par anywhere.

**Balance: levels against each other** (Study 2 again, 11,400 games, the same seeds as E-157; the higher half's share
of the games won, over the five characters, ± half the 95 % interval; E-157 in brackets):

| Map | Players | Normal v Easy | Hard v Normal | Hard v Easy |
| --- | --- | --- | --- | --- |
| Pocket Cluster | 2 | **88.9 ±2.5** (88.2) | **67.0 ±3.8** (67.9) | **93.5 ±2.0** (93.7) |
| Twin Moons | 2 | **77.3 ±3.3** (78.3) | **65.8 ±3.8** (65.0) | **86.8 ±2.7** (86.5) |
| Donut Ring | 4 | **92.9 ±2.1** (92.5) | **59.6 ±3.9** (58.6) | **94.5 ±1.8** (95.9) |
| Nebula Heart | 4 | **85.4 ±2.8** (85.4) | **62.3 ±3.9** (64.1) | **93.7 ±2.0** (92.2) |
| Pinwheel Spiral | 8 | **97.4 ±1.2** (96.4) | **66.0 ±3.5** (67.0) | **96.3 ±1.4** (98.4) |
| Star Wheel | 8 | **96.4 ±1.4** (96.3) | **61.2 ±3.6** (61.0) | **97.6 ±1.2** (97.2) |

The levels stand as they did: Normal beats Easy in 77–97 % of games, Hard beats Easy in 87–98 %, Hard beats Normal in
60–67 %.

Reproduce: the command lines of Studies 1 and 2 above (`--out` to a new folder), and

```sh
node scripts/nebula-sync.ts --games 30 [--level hard] [--character tycoon]
```

## How the AI was tuned (E-122 to E-132)

Earlier studies (17–19 Dec 2026, on older versions of the game; their tables are in this file's history) tuned the
characters and levels; the rules' numbers (fares, costs, tolls, income, modules, events, round counts) stayed at the
design's starting values. What moved:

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

**Hard on crowded maps (E-132).** Two parts of Hard hurt it once the map is crowded:

1. *The build clash risk* (from the time companies were dispatched one by one) charged a lane that an earlier company
   might claim with the lane's share of the set's value **and the cost of the whole set**. But a lost lane costs
   nothing: its ¢ come back, with a 1¢ apology. Hard was too timid about contested lanes. Now it charges only the lane's
   share of the value and counts the refund and the apology back in.
2. *The look ahead* valued next round's best order as if the lanes it needs would still be free. On a crowded map the
   others claim many of them first, and the best of many hopeful plans is biased upward anyway (the more options a state
   leaves, the more it seemed worth). Next round now counts 0.6 instead of 0.9, and less still when fewer than 2 free
   lanes are left per company (`crowd`: 0.6 × free lanes ÷ (2 × companies), at most 0.6). The look ahead also follows 5
   replies per order instead of 3. Hard's half then beat Normal's 58–69 % on the first three maps (5,640 games each;
   before, 52–68 %).

**The second three maps (E-153).** The Twin Moons were even from the start (95–106 %); their four clusters (the strait
split in two) keep the clusters' graph without a bridge. The Star Wheel's first draft (spokes of one or two lanes, a hub
hexagon pointing north and south) gave the north and south homes 140–149 % at 8 players: the board is wide, so they sat
two lane lengths nearer the hub. Spokes of one long lane north and south and chains of short lanes elsewhere overshot
(north and south 56–72 %); spokes of short lanes everywhere, bent like a pinwheel's arms, give 83–121 %. On the Nebula
Heart, taking away the side homes' lanes straight into the heart (to calm the east seat at 6 players) turned 4 players
uneven (east 63 %, north 142 %), so it was put back.
