# Leeward: how many players, and how strong are the AI players?

Study of 29 December 2026 (E-317), with AI players by the game's real rules; each sees only what a player sees. The full sea with
the current in two waves (E-316), and a tile that lies open. It replaces the study of 27 December (E-284), which was made before the
rules for fishing on the current changed (E-309); what it says about the number of players is the same.

![The study at a glance](leeward-players.webp)

**In short.** Three or four is best. Two is a long duel that the better player usually wins. Five is lively. Six is fair, but leaves
too few turns and too much to the last count, so the game stops at five. Each AI strength clearly beats the one below it.

| Players | Tiles each | Points each | Leader at half time wins | Won by 5 points or less | Points at the last count |
| --- | --- | --- | --- | --- | --- |
| 2 | 41 | 125 | 71% | 13% | 30% |
| 3 | 27 | 93 | 53% | 22% | 34% |
| 4 | 20 | 75 | 40% | 32% | 38% |
| 5 | 16 | 64 | 31% | 36% | 41% |
| 6 | 13 | 55 | 22% | 41% | 48% |

1,000 games each, all players clever (`npm run sim:leeward-fair <games> <players>`).

## The strengths

One AI player among others of another strength; every one of them balanced. In brackets how far a number may be off (one standard error).

| Players | A fair share | One clever among easy | One expert among clever | One expert among easy | One easy among clever | One clever among experts |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 50% | 85% (2) | 87% (4) | 98% (2) | 11% (2) | 19% (5) |
| 3 | 33% | 72% (3) | 66% (4) | 94% (3) | 8% (2) | 3% (3) |
| 4 | 25% | 52% (3) | 54% (4) | 88% (5) | 10% (2) | 19% (10) |
| 5 | 20% | 42% (4) | 49% (8) | 70% (7) | 8% (2) | 0 of 11 games |
| 6 | 17% | 31% (2) | | | | |

Clever and easy against each other: 200 to 400 games each. With an expert: 64, 179, 198 and 39 games among clever ones, 40 to 50
among easy ones, and 75, 29, 16 and 11 with a clever one among experts (`npm run sim:leeward-levels <players> <seconds> <one> <the others>`).

An expert among clever ones ends about 40 points ahead of their average with two players, 21 with three, 15 with four and 12 with five.
It counts the tiles that are still to come, and plays its five best moves on for a round, with several draws of those tiles, before it
chooses. It gets more of its points from lighthouses than a clever player does, about three in ten.
- *Little time is enough:* with 0.3 seconds for a move it won as often (67% of 128 games with three players, 54% of 153 with four) as
  with all the time it liked (63% of 51, 54% of 45). In the game it takes 1.5 seconds at most.
- *Looking further* didn't pay: a second round, twelve draws in place of six, or eight moves in place of five took two to three times
  as long and were no stronger within the error (50 to 115 games each, against a player that only counts the tiles).

## The styles

One player with a style among balanced ones of the same strength, clever, 400 games each. A fair share is 50, 33 and 25%; the numbers may be off by two or three points.

| Style | 2 players | 3 players | 4 players |
| --- | --- | --- | --- |
| Balanced | 48% | 32% | 25% |
| Islander | 40% | 28% | 22% |
| Bridge builder | 38% | 26% | 18% |
| Lighthouse keeper | 48% | 36% | 27% |
| Fisher | 44% | 41% | 29% |
| Rival | 49% | 35% | 26% |

Bridge builder and islander are a little weaker. The fisher does best with three or four players, but not with two. An expert is about
equally strong in every style: among two clever players it wins 65 to 72% of the games (47 to 52 games each, may be off by seven points).

## Who begins

Wins by the place in the turn order, all players clever, 1,000 games each; a shared win counts as a share of one.

| Players | 1st | 2nd | 3rd | 4th | 5th | 6th | Fair, and the measure's error |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 44% | 56% | | | | | 50 ± 2 |
| 3 | 32% | 34% | 34% | | | | 33 ± 1 |
| 4 | 26% | 25% | 23% | 27% | | | 25 ± 1 |
| 5 | 17% | 24% | 21% | 21% | 17% | | 20 ± 1 |
| 6 | 18% | 18% | 16% | 16% | 16% | 16% | 17 ± 1 |

With two players it is better to go second, by about five points a game; the second player also lays the last tile. With five the first and
the last win a little less often. The advantage of the fourth player that the first study suspected is not there.

AI players against each other: people bargain, bear grudges and enjoy the view.
