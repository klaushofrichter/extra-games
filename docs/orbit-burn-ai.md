# Orbit Burn: the AI pilots and the modifiers compared

Study of 24 Dec 2026 (E-273) on Orbit Burn 2026.12.24.8, with the start push of E-274: **280,000 races** of AI pilots among themselves, by the
game's real rules, each pilot seeing only what a player sees. 20,000 races for each number of ships and question, three laps, both
directions, on the track the table takes for that many ships. Every ship is dealt another modifier for one use; the house rule that gives a new
one each time is not part of the study.

![The study at a glance](orbit-burn-ai-study.webp)

**In short.** The better pilot wins, and the more ships there are, the clearer it is. No modifier is a must, and none is useless. Every place on
the grid can win. About half of the races have more than one winner.

In all tables **100 is an even share** of the wins: 120 means a fifth more wins than an even share. A shared win counts as a share of one.

## Easy against Normal

Both levels at the same table, taking turns round the grid.

| Ships | Track | Easy | Normal |
| --- | --- | --- | --- |
| 2 | Broken Moon | 96 | 104 |
| 3 | Broken Moon | 89 | 111 |
| 4 | Broken Moon | 79 | 121 |
| 5 | Iron Ring | 73 | 127 |
| 6 | Iron Ring | 67 | 133 |
| 7 | Grave of Titans | 64 | 136 |
| 8 | Grave of Titans | 61 | 139 |

## The modifiers

All pilots Normal.

| Modifier | All tables | 2 to 4 ships | 5 to 8 ships |
| --- | --- | --- | --- |
| Computer Reset | 108 | 107 | 109 |
| Sidestep | 106 | 107 | 105 |
| Slipstream | 103 | 105 | 103 |
| Emergency Brake | 101 | 94 | 105 |
| Gravity Well | 99 | 105 | 95 |
| Early Ignition | 98 | 94 | 101 |
| Deflector Shield | 98 | 94 | 101 |
| Extra Tank | 96 | 99 | 95 |
| Hyper Jump | 91 | 92 | 90 |

These are the modifiers in the hands of the AI pilots. A player that tries every card by playing the race out many times wins most with Hyper
Jump and the Deflector Shield (E-258): they reward skill.

## The place on the grid

All pilots Normal; 1 is the first to move, and the start push helps those at the back.

| Ships | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 102 | 98 |  |  |  |  |  |  |
| 3 | 109 | 101 | 91 |  |  |  |  |  |
| 4 | 108 | 96 | 104 | 92 |  |  |  |  |
| 5 | 104 | 96 | 92 | 118 | 90 |  |  |  |
| 6 | 109 | 96 | 95 | 118 | 91 | 91 |  |  |
| 7 | 112 | 102 | 101 | 90 | 106 | 91 | 98 |  |
| 8 | 115 | 101 | 97 | 86 | 96 | 111 | 94 | 101 |

## Shared wins and the length of a race

| Ships | One winner | Two | Three or more | Rounds |
| --- | --- | --- | --- | --- |
| 2 | 49 % | 51 % | 0 % | 21 |
| 3 | 44 % | 39 % | 17 % | 21 |
| 4 | 44 % | 37 % | 19 % | 22 |
| 5 | 47 % | 37 % | 16 % | 27 |
| 6 | 47 % | 39 % | 14 % | 28 |
| 7 | 49 % | 38 % | 13 % | 34 |
| 8 | 48 % | 38 % | 14 % | 35 |

## What the study changed

A first run of the same size showed the fourth place on the grid at 120 with seven ships and 130 with eight, and the last of eight at 73. The start push for seven
and eight ships was changed for it (E-274), and the numbers above are from the run after that. Earlier simulations led to the start push itself
(E-246, E-259, E-260) and to nine modifiers instead of eleven (E-258).

## Run it again

```sh
node scripts/orbit-burn-study.ts 20000 study.json 4
python3 scripts/orbit-burn-study-picture.py study.json docs/orbit-burn-ai-study.webp --findings findings.json
```

AI pilots race against AI pilots here. People bluff, hold grudges and remember who was in the way.
