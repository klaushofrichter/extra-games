# Copper Pipes: the AI characters and levels compared

Two studies of Copper Pipes' AI players, run on 15 Dec 2026 on Copper Pipes 2026.12.15.1 (play clockwise, E-109) with
`scripts/pipes-characters.ts` (decision E-118, renewing E-096): 1,033,200 AI-only games on games-service's runtime,
through the rules and each seat's own view, with no problem (every move legal, every game ended and replayed exactly).

1. **Same level, different characters:** Cautious, Long-pipe, Boiler-runner and Saboteur, all at one level (Easy,
   Normal or Hard), at 4 and 8 players (442,800 games).
2. **The strongest character at different levels:** Long-pipe, the strongest in the default game, against itself at
   mixed levels and level against level (590,400 games).

![The study at a glance: win rates as a percentage of an even share](copper-pipes-ai-study.webp)

## Method

- **Tables.** Hand of 3, no teams, no time limit, in three ways to play: *Longest pipe* with the Boiler (the default
  game), *Longest pipe* without it, and *Last front running* with the Boiler.
- **Seating.** Every game seats one of all the distinct orders of its players around the table, and every order is
  played equally often (`pipes-sim --orders`; the game with seed S plays order (S − 1) mod P). With 4 players and one
  of each character these are the 24 permutations; with 8 players and two of each, the 2,520 distinct orders. So each
  character sits in every seat equally often, and every pair sits at every distance equally often. The rules draw
  the first player at random (E-098). Before (E-096) one line-up was turned a seat every game, which kept each
  character's neighbours the same.
- **Sizes.** 24,000 games per 4-player table (1,000 × 24 orders) and 25,200 per 8-player table (10 × 2,520): the
  95 % interval on a win rate is about ±0.5 points at 4 players and ±0.3 at 8 (each character holds two seats there).
  Study 2: the same numbers of games (multiples of its orders: 12 or 6 at 4 players, 560 or 70 at 8).
- **Win rate** counts a shared win as a share: 1/k to each of k winners. Ties are given per table (the share of games
  with more than one winner). **% of par**: the win rate divided by an even share (25 % at 4 players, 12.5 % at 8).
  **Score**: the points at the end (in Last front running, the pipe's score, which does not decide the winner).
  **Place**: the finishing place, 1 the best; tied seats share the places they cover. Longest pipe: by score; Last
  front running: by how long the front lasted, a front still running at the end first.
- Intervals are 95 % Wilson intervals on the seats played. **Bold**: the interval lies wholly above par; *italic*:
  wholly below.

Reproduce (4 jobs; Study 1 took 84 minutes on four cores, Study 2 110 minutes; `--out` keeps every job's results and
resumes an interrupted run):

```sh
npm run sim:characters -- --games 4=24000,8=25200 --players 4,8 \
  --variants scoring:on,scoring:off,survival:on --out /tmp/study1 --json study1.json
npm run sim:characters -- --study levels --character longpipe --games 4=24000,8=25200 --players 4,8 \
  --variants scoring:on,scoring:off,survival:on --out /tmp/study2 --json study2.json
```

## Study 1: same level, different characters

### Longest pipe, Boiler on (the default game)

Win rate % ± half the 95 % interval · % of par; then mean score / mean place.

| Level | Players (par) | Games | Ties | Cautious | Long-pipe | Boiler-runner | Saboteur | Score / place: Cautious, Long-pipe, Boiler-runner, Saboteur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Easy | 4 (25.0 %) | 24,000 | 3.2 % | 25.2 ±0.5 · 101 % | **29.2 ±0.6 · 117 %** | *21.2 ±0.5 · 85 %* | *24.4 ±0.5 · 98 %* | 31.8 / 2.47; 33.5 / 2.38; 29.6 / 2.62; 30.8 / 2.54 |
| Normal | 4 (25.0 %) | 24,000 | 2.3 % | **26.5 ±0.6 · 106 %** | **31.0 ±0.6 · 124 %** | *19.4 ±0.5 · 78 %* | *23.2 ±0.5 · 93 %* | 34.6 / 2.41; 38.1 / 2.29; 29.4 / 2.67; 30.9 / 2.62 |
| Hard | 4 (25.0 %) | 24,000 | 4.3 % | *24.0 ±0.5 · 96 %* | **30.7 ±0.6 · 123 %** | *20.5 ±0.5 · 82 %* | 24.7 ±0.5 · 99 % | 38.1 / 2.50; 40.6 / 2.37; 36.3 / 2.63; 38.0 / 2.51 |
| Easy | 8 (12.5 %) | 25,200 | 6.3 % | *11.9 ±0.3 · 95 %* | **13.7 ±0.3 · 110 %** | *12.1 ±0.3 · 96 %* | 12.3 ±0.3 · 99 % | 18.5 / 4.51; 18.7 / 4.50; 18.5 / 4.50; 18.6 / 4.50 |
| Normal | 8 (12.5 %) | 25,200 | 4.3 % | **13.2 ±0.3 · 106 %** | **16.0 ±0.3 · 128 %** | *10.0 ±0.3 · 80 %* | *10.8 ±0.3 · 87 %* | 19.9 / 4.35; 21.5 / 4.01; 17.4 / 4.86; 17.9 / 4.78 |
| Hard | 8 (12.5 %) | 25,200 | 7.8 % | *11.6 ±0.3 · 93 %* | **14.4 ±0.3 · 115 %** | *12.1 ±0.3 · 97 %* | *11.9 ±0.3 · 95 %* | 22.1 / 4.55; 22.9 / 4.41; 22.2 / 4.51; 22.1 / 4.54 |

### Longest pipe, Boiler off

Win rate % ± half the 95 % interval · % of par; then mean score / mean place.

| Level | Players (par) | Games | Ties | Cautious | Long-pipe | Boiler-runner | Saboteur | Score / place: Cautious, Long-pipe, Boiler-runner, Saboteur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Easy | 4 (25.0 %) | 24,000 | 3.7 % | **26.0 ±0.6 · 104 %** | *21.7 ±0.5 · 87 %* | *23.9 ±0.5 · 96 %* | **28.4 ±0.6 · 114 %** | 28.0 / 2.47; 26.1 / 2.61; 27.1 / 2.53; 28.4 / 2.40 |
| Normal | 4 (25.0 %) | 24,000 | 4.9 % | **26.3 ±0.6 · 105 %** | *21.8 ±0.5 · 87 %* | 25.1 ±0.5 · 100 % | **26.8 ±0.6 · 107 %** | 30.7 / 2.44; 28.5 / 2.61; 29.5 / 2.50; 29.9 / 2.45 |
| Hard | 4 (25.0 %) | 24,000 | 6.5 % | 25.4 ±0.6 · 102 % | *21.8 ±0.5 · 87 %* | **25.8 ±0.6 · 103 %** | **27.0 ±0.6 · 108 %** | 31.8 / 2.49; 30.5 / 2.61; 31.6 / 2.47; 32.0 / 2.43 |
| Easy | 8 (12.5 %) | 25,200 | 6.2 % | **13.1 ±0.3 · 105 %** | *11.3 ±0.3 · 91 %* | *12.1 ±0.3 · 97 %* | **13.5 ±0.3 · 108 %** | 15.5 / 4.40; 14.5 / 4.68; 15.0 / 4.53; 15.5 / 4.39 |
| Normal | 8 (12.5 %) | 25,200 | 8.2 % | **12.9 ±0.3 · 104 %** | *10.5 ±0.3 · 84 %* | **12.9 ±0.3 · 103 %** | **13.7 ±0.3 · 110 %** | 16.1 / 4.34; 14.9 / 4.70; 15.5 / 4.49; 15.7 / 4.46 |
| Hard | 8 (12.5 %) | 25,200 | 9.7 % | 12.4 ±0.3 · 99 % | *11.3 ±0.3 · 91 %* | **13.1 ±0.3 · 105 %** | **13.2 ±0.3 · 105 %** | 16.4 / 4.48; 16.0 / 4.63; 16.5 / 4.46; 16.5 / 4.44 |

### Last front running, Boiler on

Win rate % ± half the 95 % interval · % of par; then mean score / mean place.

| Level | Players (par) | Games | Ties | Cautious | Long-pipe | Boiler-runner | Saboteur | Score / place: Cautious, Long-pipe, Boiler-runner, Saboteur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Easy | 4 (25.0 %) | 24,000 | 10.4 % | **26.5 ±0.6 · 106 %** | 24.6 ±0.5 · 99 % | 25.1 ±0.5 · 101 % | *23.7 ±0.5 · 95 %* | 23.7 / 2.44; 23.6 / 2.51; 23.5 / 2.50; 23.6 / 2.55 |
| Normal | 4 (25.0 %) | 24,000 | 16.0 % | *24.0 ±0.5 · 96 %* | **29.0 ±0.6 · 116 %** | *24.0 ±0.5 · 96 %* | *23.0 ±0.5 · 92 %* | 24.5 / 2.57; 23.6 / 2.28; 24.6 / 2.55; 24.5 / 2.59 |
| Hard | 4 (25.0 %) | 24,000 | 19.4 % | **25.6 ±0.6 · 102 %** | 24.6 ±0.5 · 98 % | 25.1 ±0.5 · 100 % | 24.8 ±0.5 · 99 % | 23.5 / 2.48; 23.4 / 2.51; 23.4 / 2.50; 23.5 / 2.51 |
| Easy | 8 (12.5 %) | 25,200 | 14.1 % | **13.6 ±0.3 · 109 %** | 12.3 ±0.3 · 98 % | 12.4 ±0.3 · 99 % | *11.7 ±0.3 · 94 %* | 14.6 / 4.37; 14.5 / 4.53; 14.5 / 4.50; 14.4 / 4.60 |
| Normal | 8 (12.5 %) | 25,200 | 16.1 % | *11.7 ±0.3 · 93 %* | **15.6 ±0.3 · 125 %** | *12.0 ±0.3 · 96 %* | *10.7 ±0.3 · 86 %* | 14.7 / 4.70; 14.7 / 3.82; 14.7 / 4.62; 14.6 / 4.87 |
| Hard | 8 (12.5 %) | 25,200 | 22.0 % | 12.7 ±0.3 · 102 % | 12.4 ±0.3 · 99 % | 12.2 ±0.3 · 98 % | 12.7 ±0.3 · 101 % | 14.0 / 4.48; 14.0 / 4.50; 14.0 / 4.51; 14.0 / 4.52 |

### What it says

- **The default game (Longest pipe, Boiler on): Long-pipe is the strongest at every level and size**, 117 to 124 %
  of par at 4 players (Normal 31.0 %, par 25 %) and 110 to 128 % at 8 (Normal 16.0 %, par 12.5 %), with the best
  average place at 4 players and at Normal and Hard with 8. **The Boiler-runner is the weakest** at 4 players at
  every level (78 to 85 %; Normal 19.4 %, 78 %, the lowest anywhere) and at Normal with 8 (10.0 %, 80 %); at Easy
  and Hard with 8 players it is near par (96, 97 %).
  Cautious and Saboteur stay near par (87 to 106 %). The spread is widest at **Normal** (78 to 128 %); at Hard with
  8 players it narrows (93 to 115 %), and Easy's noise blurs it at 8 (95 to 110 %).
- **Without the Boiler the order turns:** Long-pipe falls below par at every level and size (84 to 91 %) and
  Saboteur leads (105 to 114 %), with Cautious and the Boiler-runner near par. Long-pipe takes risks for a reward
  that is gone.
- **Last front running is the most even:** at Hard every character is within 2 % of par at 4 and 8 players. The
  exception is Normal's Long-pipe (116 % at 4 players, 125 % at 8, with the best place), with Normal's Saboteur
  behind (92 %, 86 %); at Easy, Cautious is a little ahead (106 %, 109 %). Ties are common here (10 to 22 % of
  games: fronts that go out in the same move share the win).
- **Mean scores follow the win rates** in Longest pipe; at Easy with 8 players the characters' average places are
  all 4.50 ± 0.01, although their win rates differ (95 to 110 %): Long-pipe's long pipes win more often without
  placing better on average.

### What changed since E-096

Nothing beyond chance. E-096 (13 Dec 2026, 3,000 games per line, counter-clockwise play, one line-up turned a seat
every game) found the same picture; of its 72 values at 4 and 8 players in these three ways to play, the new ones
differ by 0.5 points on average (at most 1.6, Hard Long-pipe at 4 players in the default game, 29.1 → 30.7 %), and
only one lies outside E-096's 95 % interval, by 0.2 points (Normal Long-pipe at 8 players in Last front running,
16.7 → 15.6 %; about three would be expected by chance). Clockwise play (E-109), the turn timer's changes (E-110, E-113,
E-117: the simulations play without a limit) and one player beginning at once (E-111) left the AI players' results
where they were. The default game, E-096's win rate (%) → now:

| Level | Players | Cautious | Long-pipe | Boiler-runner | Saboteur |
| --- | --- | --- | --- | --- | --- |
| Easy | 4 | 25.2 → 25.2 | 28.8 → 29.2 | 22.2 → 21.2 | 23.8 → 24.4 |
| Normal | 4 | 26.7 → 26.5 | 31.3 → 31.0 | 18.4 → 19.4 | 23.7 → 23.2 |
| Hard | 4 | 24.7 → 24.0 | 29.1 → 30.7 | 20.7 → 20.5 | 25.5 → 24.7 |
| Easy | 8 | 12.3 → 11.9 | 13.1 → 13.7 | 12.6 → 12.1 | 12.0 → 12.3 |
| Normal | 8 | 12.9 → 13.2 | 16.4 → 16.0 | 9.9 → 10.0 | 10.9 → 10.8 |
| Hard | 8 | 10.9 → 11.6 | 14.3 → 14.4 | 12.2 → 12.1 | 12.5 → 11.9 |

E-096 also ran 2 players (Long-pipe 59 to 64 %, the Boiler-runner 39 to 44 % in the default game, par 50; those lines
were from before E-115's three line-ups) and Last front running without the Boiler (all near par except Normal's
Long-pipe ahead and Saboteur behind at 4 and 8 players); neither was run again. Its full tables are in this file's
history (`git show d25b155:docs/copper-pipes-characters.md`).

## Study 2: Long-pipe at different levels

Long-pipe is the strongest character in the default game at 4 and 8 players (Study 1), so it plays against itself:

- **A mixed table:** 4 players: Easy, Normal, Hard and a second Normal (12 orders); 8 players: three Easy, three
  Normal, two Hard (560 orders). The win rate is per seat; par is one in the number of players.
- **Level against level:** half the table at each of two levels (4 players: 2 v 2, 6 orders; 8 players: 4 v 4, 70
  orders). A half's share of the games won is its seats' win rate × the seats it holds.

### Longest pipe, Boiler on (the default game)

| Players | Table | Games | Ties | Easy | Normal | Hard | Score / place: Easy, Normal, Hard |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | E, N, H, N | 24,000 | 3.0 % | *14.5 ±0.4 · 58 %* | *24.1 ±0.4 · 96 %* | **37.3 ±0.6 · 149 %** | 29.1 / 2.89; 34.6 / 2.54; 42.6 / 2.03 |
| 4 | 2 Easy v 2 Normal | 24,000 | 2.9 % | *18.5 ±0.3 · 74 %* | **31.5 ±0.4 · 126 %** |  | 30.1 / 2.69; 37.0 / 2.31; – |
| 4 | 2 Easy v 2 Hard | 24,000 | 3.9 % | *13.6 ±0.3 · 54 %* |  | **36.4 ±0.4 · 146 %** | 29.4 / 2.95; –; 42.4 / 2.05 |
| 4 | 2 Normal v 2 Hard | 24,000 | 3.3 % |  | *19.7 ±0.4 · 79 %* | **30.3 ±0.4 · 121 %** | –; 32.9 / 2.76; 40.6 / 2.24 |
| 8 | 3 E, 3 N, 2 H | 25,200 | 6.1 % | *6.4 ±0.2 · 51 %* | *10.4 ±0.2 · 83 %* | **24.7 ±0.4 · 198 %** | 16.8 / 5.25; 20.0 / 4.51; 26.1 / 3.35 |
| 8 | 4 Easy v 4 Normal | 25,200 | 5.9 % | *9.5 ±0.2 · 76 %* | **15.5 ±0.2 · 124 %** |  | 17.6 / 4.91; 21.2 / 4.09; – |
| 8 | 4 Easy v 4 Hard | 25,200 | 6.9 % | *4.8 ±0.1 · 39 %* |  | **20.2 ±0.2 · 161 %** | 16.5 / 5.45; –; 25.7 / 3.55 |
| 8 | 4 Normal v 4 Hard | 25,200 | 7.2 % |  | *7.2 ±0.2 · 57 %* | **17.8 ±0.2 · 143 %** | –; 18.6 / 5.12; 24.2 / 3.88 |

### Longest pipe, Boiler off

| Players | Table | Games | Ties | Easy | Normal | Hard | Score / place: Easy, Normal, Hard |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | E, N, H, N | 24,000 | 4.0 % | *10.1 ±0.4 · 40 %* | *22.6 ±0.4 · 90 %* | **44.7 ±0.6 · 179 %** | 23.8 / 3.09; 29.5 / 2.50; 35.3 / 1.92 |
| 4 | 2 Easy v 2 Normal | 24,000 | 3.7 % | *16.2 ±0.3 · 65 %* | **33.8 ±0.4 · 135 %** |  | 25.2 / 2.80; 31.7 / 2.20; – |
| 4 | 2 Easy v 2 Hard | 24,000 | 3.8 % | *9.0 ±0.3 · 36 %* |  | **41.0 ±0.4 · 164 %** | 23.8 / 3.07; –; 35.3 / 1.93 |
| 4 | 2 Normal v 2 Hard | 24,000 | 4.6 % |  | *16.0 ±0.3 · 64 %* | **34.0 ±0.4 · 136 %** | –; 27.6 / 2.81; 33.2 / 2.19 |
| 8 | 3 E, 3 N, 2 H | 25,200 | 6.6 % | *6.4 ±0.2 · 51 %* | *11.8 ±0.2 · 94 %* | **22.8 ±0.4 · 183 %** | 13.3 / 5.26; 16.2 / 4.42; 19.9 / 3.49 |
| 8 | 4 Easy v 4 Normal | 25,200 | 6.0 % | *8.9 ±0.2 · 71 %* | **16.1 ±0.2 · 129 %** |  | 14.0 / 4.94; 17.3 / 4.06; – |
| 8 | 4 Easy v 4 Hard | 25,200 | 7.4 % | *5.5 ±0.1 · 44 %* |  | **19.5 ±0.2 · 156 %** | 13.0 / 5.37; –; 19.3 / 3.63 |
| 8 | 4 Normal v 4 Hard | 25,200 | 8.0 % |  | *8.4 ±0.2 · 67 %* | **16.6 ±0.2 · 133 %** | –; 14.7 / 4.97; 17.9 / 4.03 |

### Last front running, Boiler on

| Players | Table | Games | Ties | Easy | Normal | Hard | Score / place: Easy, Normal, Hard |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | E, N, H, N | 24,000 | 16.0 % | *10.7 ±0.4 · 43 %* | **27.3 ±0.4 · 109 %** | **34.7 ±0.6 · 139 %** | 23.5 / 3.18; 23.8 / 2.34; 24.0 / 2.15 |
| 4 | 2 Easy v 2 Normal | 24,000 | 13.6 % | *14.4 ±0.3 · 58 %* | **35.6 ±0.4 · 142 %** |  | 23.7 / 2.92; 24.0 / 2.08; – |
| 4 | 2 Easy v 2 Hard | 24,000 | 15.0 % | *12.3 ±0.3 · 49 %* |  | **37.7 ±0.4 · 151 %** | 23.7 / 2.99; –; 24.6 / 2.01 |
| 4 | 2 Normal v 2 Hard | 24,000 | 18.2 % |  | *21.9 ±0.4 · 88 %* | **28.1 ±0.4 · 112 %** | –; 23.1 / 2.59; 23.4 / 2.41 |
| 8 | 3 E, 3 N, 2 H | 25,200 | 18.3 % | *5.7 ±0.2 · 46 %* | **15.7 ±0.3 · 126 %** | **17.8 ±0.3 · 143 %** | 14.5 / 5.59; 14.6 / 3.90; 14.8 / 3.77 |
| 8 | 4 Easy v 4 Normal | 25,200 | 16.6 % | *6.8 ±0.2 · 54 %* | **18.2 ±0.2 · 146 %** |  | 14.5 / 5.33; 14.8 / 3.67; – |
| 8 | 4 Easy v 4 Hard | 25,200 | 18.7 % | *6.2 ±0.1 · 49 %* |  | **18.8 ±0.2 · 151 %** | 14.3 / 5.38; –; 14.8 / 3.62 |
| 8 | 4 Normal v 4 Hard | 25,200 | 21.6 % |  | *11.9 ±0.2 · 95 %* | **13.1 ±0.2 · 105 %** | –; 14.0 / 4.54; 14.2 / 4.46 |

### What it says

- **A level is worth far more than a character.** In the default game, the higher level's half wins (4 players /
  8 players): Normal over Easy 63 % / 62 %, Hard over Easy 73 % / 81 %, Hard over Normal 61 % / 71 %. At a mixed
  table Hard wins 149 % of par at 4 players and 198 % at 8 (24.7 % of games, par 12.5 %), Easy 58 % and 51 %. The
  widest character spread in Study 1 was 78 to 128 %.
- **Hard pulls further ahead with more players** in Longest pipe: its look one round ahead and at an opponent on the
  same cell pays more on a crowded board.
- **Without the Boiler the levels are further apart still** at 4 players (Hard over Easy 82 %, over Normal 68 %).
- **In Last front running Hard is barely better than Normal:** Hard's half wins 56 % at 4 players and 52 % at 8
  (13.1 % per Hard seat against 11.9 % per Normal one); Easy is far behind (Normal over Easy 71 % / 73 %). Staying
  alive needs Normal's mobility, and Hard's look ahead adds little.

## Not retuned: what could be tuned

No character or level was changed (Klaus decides). If the spread should be narrower, the places to start are, in
`games/copper-pipes/ai/agent.ts`:

- **The Boiler-runner in the default game** (78 to 85 % of par at 4 players, 80 % at Normal with 8): its `boiler`
  (1.3) and `seal` (1.1) weights make it head for the Boiler and seal with a short pipe, while the Boiler doubles a long
  one. Lowering both towards 1.0 to 1.1 and 0.9, or raising its `gain` (0.2) towards Long-pipe's 0.6 so it builds
  length on the way, would be the first thing to try, then measured again with the commands above.
- **Long-pipe at Normal** (128 % at 8 players in the default game, 125 % in Last front running): it is near par at
  Hard in Last front running, so the lead is Normal's (no look ahead) rather than the character's. Lowering its `gain`
  (0.6) a little would trim it everywhere, including the Boiler-off game where it is already below par, so a level-
  specific change is the better candidate, if any.
- **Hard in Last front running** is only a little stronger than Normal (52 to 56 % head to head). If Hard should feel
  harder there, its look ahead could weigh its own front's survival more in that mode.
