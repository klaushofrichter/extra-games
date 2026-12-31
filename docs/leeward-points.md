# Leeward: where do the points come from?

Study of 31 December 2026 (E-330): AI players of equal strength (clever, balanced) by the game's real rules, 1,000 games with each
number of players, the full sea with the current and a tile that lies open. Each sees only what a player sees. Every point of a
finished game stands in its story, with the kind of place that paid it; the script checks that they add up to the score.

![The study at a glance](leeward-points.webp)

**In short.** Islands bring the most points, but winners get hardly more from them than the others. What winners have more of is
lighthouses: about twice as many points, at every number of players.

## Points in a game, for one player

| Players | Points | Islands | Lighthouses | Bridges | Fishing |
| --- | --- | --- | --- | --- | --- |
| 2 | 124.3 | 42.9 | 24.2 | 34.6 | 22 |
| 3 | 92.9 | 30 | 21 | 24.4 | 17 |
| 4 | 74.9 | 22.9 | 19 | 18.7 | 13.8 |
| 5 | 64.2 | 18.5 | 17.5 | 15.3 | 12.5 |

## Winners / the others

| Players | Points | Islands | Lighthouses | Bridges | Fishing |
| --- | --- | --- | --- | --- | --- |
| 2 | 138.3 / 110 | 45.9 / 39.8 | 31.8 / 16.5 | 37 / 32.2 | 23.1 / 21 |
| 3 | 109 / 84.6 | 31.7 / 29.1 | 31.1 / 15.8 | 25.9 / 23.6 | 19.8 / 15.5 |
| 4 | 92.2 / 68.9 | 24.3 / 22.4 | 30.1 / 15.2 | 19.2 / 18.5 | 18.3 / 12.2 |
| 5 | 82.7 / 59.3 | 19.5 / 18.3 | 28.7 / 14.5 | 15.5 / 15.3 | 18.8 / 10.8 |

## Flags planted by winners / the others

| Players | | Islands | Lighthouses | Bridges | Fishing |
| --- | --- | --- | --- | --- | --- |
| 2 |  | 7.3 / 6.3 | 3 / 1.6 | 6.7 / 5.9 | 2.5 / 2.5 |
| 3 |  | 5.6 / 5.1 | 2.8 / 1.5 | 5.3 / 5 | 2.1 / 2.1 |
| 4 |  | 4.6 / 4.4 | 2.5 / 1.3 | 4.3 / 4.3 | 2 / 1.9 |
| 5 |  | 3.8 / 3.9 | 2.3 / 1.2 | 3.7 / 3.9 | 1.7 / 1.6 |

## Points for one flag

| Players | | Islands | Lighthouses | Bridges | Fishing |
| --- | --- | --- | --- | --- | --- |
| 2 |  | 6.3 | 10.4 | 5.5 | 8.8 |
| 3 |  | 5.7 | 11 | 4.8 | 8 |
| 4 |  | 5.2 | 11.5 | 4.3 | 7.2 |
| 5 |  | 4.8 | 12 | 4 | 7.5 |

## How often the player with the most points of a kind wins

| Players | An even share | Islands | Lighthouses | Bridges | Fishing |
| --- | --- | --- | --- | --- | --- |
| 2 | 50% | 61% | 77% | 59% | 53% |
| 3 | 33% | 39% | 67% | 40% | 42% |
| 4 | 25% | 30% | 56% | 28% | 38% |
| 5 | 20% | 23% | 50% | 22% | 39% |

Points for places that went to more flags ("outnumbered", a point a flag) are left out: less than one a game. A shared win counts
as a win for each, and in the last table as a share of one.

- These numbers show what goes with winning, not what alone brings it about: a player needs the tiles, too. In the study of the
  characters (`docs/leeward-players.md`) the lighthouse keeper won 36% of the games among three and 27% among four, a little more
  than an even share.
- A flag on a lighthouse is worth more the more players there are, while one on an island or a bridge is worth less.
- AI players against each other: people bargain, bear grudges and enjoy the view.

## Run it again

```sh
npm run sim:leeward-points 100 4            # games, players; SEED=… for other games
JSON=1 npm run -s sim:leeward-points 100 4 >> runs.txt   # several runs, added up:
node scripts/leeward-points-sum.ts < runs.txt
python3 scripts/leeward-players-picture.py  # the pictures of both studies
```
