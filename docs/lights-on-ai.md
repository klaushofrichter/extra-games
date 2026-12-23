# Lights On: the AI levels compared

Study of 22 Dec 2026 (E-224) on Lights On 2026.12.22.11: **150,000 rounds** of AI players among themselves on games-service's
runtime, through the real rules and each seat's own view, with no problem (every move legal, every round ended, every 50th
replayed exactly). Nothing was retuned.

![The study at a glance](lights-on-ai-study.webp)

**In short.** With **Normal** players on both sides the crew wins 45 to 52 % of the rounds at every number of players. **Normal
beats Easy** at every number of players, as crew and as stargazer; the gap is widest with three players (3.17 points a round
against 1.86) and narrows to about half a point with seven and eight. **Easy among themselves** is even with five, seven and
eight players (46 to 50 %), but not with three, four and six (19 to 28 %), the tables where the crew needs eight lights instead
of five or six. An Easy crew against Normal stargazers hardly ever wins (3 to 8 %).

## Who wins the round

The whole crew at one level and all stargazers at one level; how often the crew wins. 5,000 rounds a cell, ±1.4 points at most (95 %).

| Players | Crew + stargazers | Lights needed | Normal, Normal | Easy, Easy | Crew Normal, stargazers Easy | Crew Easy, stargazers Normal |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 2 + 1 | 8 | 45.3 % | 23.6 % | 67.3 % | 3.1 % |
| 4 | 3 + 1 | 8 | 48.1 % | 18.7 % | 54.6 % | 5.7 % |
| 5 | 3 + 2 | 5 | 51.8 % | 47.8 % | 78.9 % | 8.1 % |
| 6 | 4 + 2 | 8 | 50.8 % | 27.5 % | 64.7 % | 3.8 % |
| 7 | 4 + 3 | 5 | 45.0 % | 46.3 % | 76.6 % | 6.4 % |
| 8 | 5 + 3 | 6 | 51.3 % | 49.6 % | 81.8 % | 6.5 % |

## What a level earns

The levels sit in turn round the table (with an odd number, each level has the extra player in half the rounds) and the roles fall
as they fall. Points a player makes in a round, **Normal / Easy**: 3 for winning, 2 when the favourite district is as wished.
First places: the most points of the round, ties shared, as a share of an even one. 5,000 rounds a row.

| Players | All | As crew | As stargazer | First places |
| --- | --- | --- | --- | --- |
| 3 | 3.17 / 1.86 | 2.65 / 1.65 | 4.19 / 2.29 | 132 % / 68 % |
| 4 | 2.74 / 2.03 | 2.32 / 1.83 | 3.97 / 2.64 | 121 % / 79 % |
| 5 | 2.98 / 2.17 | 2.48 / 1.80 | 3.73 / 2.74 | 121 % / 79 % |
| 6 | 2.78 / 2.18 | 2.34 / 1.89 | 3.64 / 2.78 | 115 % / 85 % |
| 7 | 2.84 / 2.29 | 2.16 / 1.67 | 3.76 / 3.11 | 114 % / 86 % |
| 8 | 2.82 / 2.28 | 2.50 / 2.05 | 3.38 / 2.66 | 115 % / 85 % |

In these mixed rounds the crew wins only 26 to 39 %: at every table fewer than with Normal players alone.

## What it doesn't say

These are AI players against AI players, with one round a game. They judge each other by moves alone; people also talk, promise and
accuse. How well a level plays against people isn't measured.

## How the levels differ

Both read only their seat's view (`games/lights-on/ai/agent.ts`). **Normal** lays what brings the lights nearest, remembers who made
things worse, and as a stargazer does the most harm it can from the first move. **Easy** slips now and then, suspects nobody, and
as a stargazer is bold only towards dawn.

## Run it again

```sh
npm run sim:lights-on-levels -- --games 5000 --seed 500000001 --out levels.json   # about 8 minutes on four cores
python3 scripts/lights-on-levels-picture.py levels.json docs/lights-on-ai-study.webp --findings findings.json
```
