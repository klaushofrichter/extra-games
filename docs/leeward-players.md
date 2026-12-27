# Leeward: how many players?

Study of 27 Dec 2026 (E-284), with AI players by the game's real rules; each sees only what a player sees. The full sea with the
current, and a tile that lies open. `scripts/leeward-fairness.ts` (all players clever) and `scripts/leeward-balance.ts` (one clever player among
easy ones) measure it again.

![The study at a glance](../website/pictures/players.webp)

**In short.** Three or four is best. Two is a long duel that the better player usually wins. Five is lively. Six is fair, but leaves
too few turns and too much to the last count, so the game stops at five.

| Players | Tiles each | Points each | Leader at half time wins | Won by 5 points or less | Points at the last count | Games |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 41 | 118 | 67% | 12% | 32% | 200 |
| 3 | 27 | 93 | 49% | 26% | 32% | 150 |
| 4 | 20 | 75 | 47% | 33% | 39% | 470 |
| 5 | 16 | 65 | 35% | 37% | 41% | 150 |
| 6 | 13 | 55 | 32% | 39% | 47% | 150 |

(The share of the last count comes from 60 games each, 40 for six players.)

## Skill

One clever player among easy ones, 60 games each (40 for six):

| Players | The clever one wins | A fair share | Times a fair share |
| --- | --- | --- | --- |
| 2 | 83% | 50% | 1.7 |
| 3 | 70% | 33% | 2.1 |
| 4 | 50% | 25% | 2.0 |
| 5 | 53% | 20% | 2.7 |
| 6 | 28% | 17% | 1.7 |

With so few games each number may be off by six points or so; the drop from five to six is larger than that.

## Who begins

Wins by the place in the turn order; a shared win counts as a share of one.

| Players | 1st | 2nd | 3rd | 4th | 5th | 6th | Fair, and the measure's error |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 47% | 54% | | | | | 50 ± 4 |
| 3 | 40% | 31% | 30% | | | | 33 ± 4 |
| 4 | 24% | 23% | 22% | 32% | | | 25 ± 2 |
| 5 | 17% | 22% | 23% | 20% | 18% | | 20 ± 3 |
| 6 | 19% | 16% | 13% | 19% | 14% | 19% | 17 ± 3 |

With four players the last one seems to have a small advantage, about two points a game: 37% in the first 150 games, 29.5% in
320 fresh ones.

AI players against each other: people bargain, bear grudges and enjoy the view.
