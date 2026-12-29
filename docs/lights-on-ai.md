# Lights On: the AI levels compared

Study of 23 Dec 2026 (E-229) on Lights On 2026.12.23.4, the first version with the level Hard: **240,000 rounds** of AI players among themselves on
games-service's runtime, through the real rules and each seat's own view, with no problem (every move legal, every round ended, every 50th
replayed exactly). It replaces the study of the day before with two levels (E-224); Easy and Normal play as they did then, and their numbers agree.

![The study at a glance](lights-on-ai-study.webp)

**In short.** With everybody at **Normal** or everybody at **Hard** the crew wins 45 to 55 % of the rounds at every number of players. **The better team
wins**: a Hard crew wins 53 to 62 % against Normal stargazers, and Hard stargazers let a Normal crew win only 36 to 43 %. **Hard pays as a team**:
with the three levels mixed at one table it makes at most 0.14 points a round more than Normal (with eight players none), while both are far ahead of Easy. **Easy among
themselves** is even with five, seven and eight players (45 to 50 %), but not with three, four and six (20 to 26 %), the tables where the
crew needs eight lights instead of five or six. An Easy crew hardly ever beats better stargazers (3 to 9 %).

## Who wins the round

The whole crew at one level and all stargazers at one level; how often the crew wins. 4,000 rounds a cell, ±1.5 points at most (95 %).
The columns: the crew's level, then the stargazers' (E Easy, N Normal, H Hard).

| Players | Crew + stargazers | Lights needed | E, E | E, N | E, H | N, E | N, N | N, H | H, E | H, N | H, H |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 2 + 1 | 8 | 23.9 % | 2.9 % | 2.6 % | 66.4 % | 46.2 % | 41.8 % | 73.8 % | 55.3 % | 50.9 % |
| 4 | 3 + 1 | 8 | 19.6 % | 5.0 % | 5.8 % | 54.6 % | 47.0 % | 42.7 % | 62.6 % | 55.1 % | 51.8 % |
| 5 | 3 + 2 | 5 | 47.1 % | 9.1 % | 6.1 % | 78.1 % | 52.3 % | 40.2 % | 82.8 % | 62.3 % | 51.4 % |
| 6 | 4 + 2 | 8 | 26.2 % | 4.2 % | 3.4 % | 65.9 % | 51.9 % | 42.6 % | 71.7 % | 58.2 % | 52.8 % |
| 7 | 4 + 3 | 5 | 45.1 % | 7.3 % | 4.1 % | 76.2 % | 46.1 % | 35.5 % | 80.7 % | 52.8 % | 45.4 % |
| 8 | 5 + 3 | 6 | 50.2 % | 6.2 % | 4.9 % | 80.3 % | 50.1 % | 42.4 % | 83.3 % | 61.5 % | 54.5 % |

## What a level earns

The levels sit in turn round the table (each starts equally often) and the roles fall as they fall. Points a player makes in a round, **Easy / Normal /
Hard**: 3 for winning, 2 when the favourite district is as wished. First places: the most points of the round, ties shared, as a share of
an even one. 4,000 rounds a row.

| Players | All | As crew | As stargazer | First places |
| --- | --- | --- | --- | --- |
| 3 | 1.39 / 3.03 / 3.08 | 1.24 / 2.51 / 2.49 | 1.69 / 4.12 / 4.23 | 43 % / 128 % / 129 % |
| 4 | 2.07 / 2.66 / 2.70 | 1.96 / 2.43 / 2.44 | 2.42 / 3.38 / 3.48 | 76 % / 109 % / 114 % |
| 5 | 2.01 / 2.79 / 2.93 | 1.70 / 2.40 / 2.47 | 2.45 / 3.40 / 3.61 | 73 % / 109 % / 118 % |
| 6 | 2.09 / 2.71 / 2.73 | 1.89 / 2.37 / 2.37 | 2.49 / 3.40 / 3.46 | 79 % / 109 % / 112 % |
| 7 | 2.16 / 2.70 / 2.84 | 1.58 / 2.07 / 2.15 | 2.94 / 3.55 / 3.73 | 80 % / 106 % / 113 % |
| 8 | 2.13 / 2.75 / 2.73 | 1.94 / 2.47 / 2.40 | 2.45 / 3.22 / 3.29 | 78 % / 112 % / 110 % |

## How the levels differ

All read only their seat's view (`games/lights-on/ai/agent.ts`).

- **Easy** slips now and then, suspects nobody, and as a stargazer is bold only towards dawn.
- **Normal** lays what brings the lights nearest, remembers who made things worse, and as a stargazer does the most harm it can from the first move.
- **Hard**, as crew, also counts the dead lines that one new line would wake, plans for the cheapest set of places that gives enough lights, looks for the
  faulty district sooner, and watches who blows and who mends a fuse. Since E-268 (after this study) it also builds a way round when no line brings a light nearer. As a stargazer it cuts where the gap is hardest to mend and only once a
  place goes dark (or dawn is near), and blows the fuse of whoever helps the city most. With three stargazers they begin in disguise and throw the
  city's best cards away, face down.

What was tried for Hard, one idea at a time (crew wins, averaged over 3 to 8 players; about ±2 to 3 points each):

| Stargazers' idea, against a Normal crew | Crew wins |
| --- | --- |
| none (Normal's play) | 49.5 % |
| cut late, and where it is hard to mend | 42.9 % |
| count dead lines that can be woken | 46.0 % |
| blow the fuse of the city's best helper | 45.8 % |
| all three | about 38 % |
| all three, and fuses blown early | about 39 % |
| all three, and in disguise for the first 12 % / 25 % of the night | 45 % / 52 % |

A disguise costs the stargazers more than it hides, against AI players; with three of them (seven and eight players) it makes a round of Hard players even.

## The characters

Since E-319 an AI player also has a character, at any level: All-rounder (the player of the study above), Detective, Good neighbour, Hothead
and Homebody (`CHARACTERS` in the agent). A character shifts what a move is worth a little, the same for the crew and for stargazers, so it
gives no role away. All five at one table in turn, 1,000 rounds each with 4, 5, 6 and 8 players: at every level each of them makes within
8 % of the table's average points a round. Homebody is a little ahead (its favourite district is as wished more often), Hothead is last at Hard.

```sh
npm run sim:lights-on -- --games 1000 --players 5 --ai hard:allrounder,hard:detective,hard:neighbour,hard:hothead,hard:homebody
```

## What it doesn't say

These are AI players against AI players, with one round a game. They judge each other by moves alone; people also talk, promise and
accuse. How well a level plays against people isn't measured.

## Run it again

```sh
npm run sim:lights-on-levels -- --games 4000 --seed 600000001 --out levels.json   # about 15 minutes on four cores
python3 scripts/lights-on-levels-picture.py levels.json docs/lights-on-ai-study.webp --findings findings.json
```
