# Leeward: where do the points come from?

Study of 31 December 2026 (E-330): AI players of equal strength (clever, balanced) by the game's real rules, 1,000 games with each
number of players, the full sea with the current and a tile that lies open. Each sees only what a player sees. Every point of a
finished game stands in its story, with the kind of place that paid it; the script checks that they add up to the score.

![The study at a glance](leeward-points.webp)

**In short.** Islands bring the most points, but winners get hardly more from them than the others. What winners have more of is
lighthouses: about twice as many points, at every number of players.

@TABLES@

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
