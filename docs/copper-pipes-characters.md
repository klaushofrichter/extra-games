# Copper Pipes: the AI characters at the same level

Which of the four characters (Cautious, Long-pipe, Boiler-runner, Saboteur) wins most when all play at the same level? Run on 13 Dec 2026 with `npm run sim:characters -- --games 3000` (`scripts/pipes-characters.ts`, decision E-096): 108,000 AI-only games on games-service's runtime, through the rules and each seat's view, with no problem (every move legal, every game ended and replayed exactly).

Each line is 3000 games with the four characters at one level around the table, turned one seat further every game (so every character plays from every seat and turn position; at 8 players each character has two seats; at 2 players two line-ups alternate, which, as E-115 found, seats two pairs (Long-pipe and Boiler-runner, Cautious and Saboteur) against each other twice as often as the other four; the tool now uses three line-ups, so every pair meets equally often, and the 2-player lines below are from before that). Win rate in %, a shared win counted as a share, with the 95 % Wilson interval; par is one win in the number of players. **Bold**: the interval lies wholly above par; *italic*: wholly below.

## Longest pipe, Boiler on

| Level | Players (par) | Cautious | Long-pipe | Boiler-runner | Saboteur |
| --- | --- | --- | --- | --- | --- |
| Easy | 2 (50.0 %) | 50.6 (48.1–53.1) | **59.0 (56.5–61.5)** | *42.4 (40.0–45.0)* | 47.9 (45.4–50.5) |
| Easy | 4 (25.0 %) | 25.2 (23.6–26.7) | **28.8 (27.2–30.5)** | *22.2 (20.7–23.7)* | 23.8 (22.4–25.4) |
| Easy | 8 (12.5 %) | 12.3 (11.5–13.2) | 13.1 (12.2–13.9) | 12.6 (11.8–13.5) | 12.0 (11.2–12.8) |
| Normal | 2 (50.0 %) | 48.6 (46.0–51.1) | **59.8 (57.3–62.3)** | *43.6 (41.1–46.1)* | 48.0 (45.5–50.6) |
| Normal | 4 (25.0 %) | **26.7 (25.1–28.3)** | **31.3 (29.6–33.0)** | *18.4 (17.0–19.8)* | 23.7 (22.2–25.2) |
| Normal | 8 (12.5 %) | 12.9 (12.1–13.7) | **16.4 (15.5–17.3)** | *9.9 (9.1–10.7)* | *10.9 (10.1–11.7)* |
| Hard | 2 (50.0 %) | 50.4 (47.9–53.0) | **64.2 (61.7–66.6)** | *38.8 (36.4–41.3)* | *46.6 (44.1–49.1)* |
| Hard | 4 (25.0 %) | 24.7 (23.2–26.3) | **29.1 (27.5–30.8)** | *20.7 (19.2–22.1)* | 25.5 (24.0–27.1) |
| Hard | 8 (12.5 %) | *10.9 (10.2–11.8)* | **14.3 (13.4–15.2)** | 12.2 (11.4–13.1) | 12.5 (11.7–13.4) |

## Longest pipe, Boiler off

| Level | Players (par) | Cautious | Long-pipe | Boiler-runner | Saboteur |
| --- | --- | --- | --- | --- | --- |
| Easy | 2 (50.0 %) | 51.2 (48.6–53.7) | 48.6 (46.1–51.2) | 48.2 (45.7–50.7) | 52.0 (49.5–54.5) |
| Easy | 4 (25.0 %) | 26.0 (24.5–27.6) | *22.3 (20.9–23.9)* | 24.5 (23.0–26.0) | **27.2 (25.6–28.8)** |
| Easy | 8 (12.5 %) | 13.3 (12.5–14.2) | *11.3 (10.5–12.1)* | 12.0 (11.2–12.9) | **13.4 (12.6–14.3)** |
| Normal | 2 (50.0 %) | 51.3 (48.7–53.8) | *47.2 (44.7–49.7)* | 51.4 (48.9–54.0) | 50.1 (47.6–52.6) |
| Normal | 4 (25.0 %) | 26.5 (25.0–28.2) | *20.5 (19.1–22.0)* | 25.5 (24.0–27.1) | **27.4 (25.9–29.1)** |
| Normal | 8 (12.5 %) | 13.0 (12.2–13.9) | *11.2 (10.4–12.0)* | 13.0 (12.2–13.9) | 12.8 (12.0–13.7) |
| Hard | 2 (50.0 %) | 48.7 (46.2–51.2) | *46.1 (43.6–48.6)* | 50.5 (48.0–53.1) | **54.7 (52.2–57.2)** |
| Hard | 4 (25.0 %) | 24.1 (22.6–25.6) | *22.0 (20.6–23.5)* | 26.4 (24.8–28.0) | **27.6 (26.0–29.2)** |
| Hard | 8 (12.5 %) | 12.2 (11.4–13.0) | 11.6 (10.8–12.5) | 12.9 (12.0–13.7) | 13.3 (12.5–14.2) |

## Last front running, Boiler on

| Level | Players (par) | Cautious | Long-pipe | Boiler-runner | Saboteur |
| --- | --- | --- | --- | --- | --- |
| Easy | 2 (50.0 %) | 50.4 (47.9–53.0) | 51.0 (48.4–53.5) | 48.0 (45.5–50.6) | 50.6 (48.0–53.1) |
| Easy | 4 (25.0 %) | **27.3 (25.8–29.0)** | 25.2 (23.7–26.8) | 24.0 (22.5–25.6) | 23.4 (22.0–25.0) |
| Easy | 8 (12.5 %) | **13.7 (12.9–14.6)** | 12.4 (11.6–13.3) | 12.0 (11.2–12.8) | 11.9 (11.1–12.7) |
| Normal | 2 (50.0 %) | 50.7 (48.1–53.2) | 50.5 (48.0–53.1) | 50.6 (48.0–53.1) | 48.2 (45.7–50.8) |
| Normal | 4 (25.0 %) | 24.0 (22.5–25.5) | **28.9 (27.3–30.6)** | 24.0 (22.5–25.5) | *23.1 (21.6–24.7)* |
| Normal | 8 (12.5 %) | *11.0 (10.3–11.9)* | **16.7 (15.8–17.7)** | 11.8 (11.0–12.6) | *10.5 (9.7–11.3)* |
| Hard | 2 (50.0 %) | 50.1 (47.6–52.6) | 49.8 (47.3–52.4) | 50.5 (48.0–53.1) | 49.5 (47.0–52.1) |
| Hard | 4 (25.0 %) | 24.9 (23.4–26.5) | 26.0 (24.4–27.6) | 24.8 (23.3–26.4) | 24.3 (22.8–25.8) |
| Hard | 8 (12.5 %) | 12.4 (11.6–13.3) | 11.8 (11.0–12.6) | 12.9 (12.1–13.8) | 12.9 (12.0–13.7) |

## Last front running, Boiler off

| Level | Players (par) | Cautious | Long-pipe | Boiler-runner | Saboteur |
| --- | --- | --- | --- | --- | --- |
| Easy | 2 (50.0 %) | 49.7 (47.2–52.2) | 47.5 (45.0–50.1) | **53.4 (50.9–55.9)** | 49.4 (46.8–51.9) |
| Easy | 4 (25.0 %) | **27.2 (25.7–28.9)** | 24.7 (23.2–26.3) | 24.7 (23.2–26.2) | *23.3 (21.9–24.9)* |
| Easy | 8 (12.5 %) | 13.1 (12.3–14.0) | 12.2 (11.4–13.1) | 12.5 (11.7–13.4) | 12.2 (11.4–13.0) |
| Normal | 2 (50.0 %) | 50.8 (48.2–53.3) | 49.7 (47.2–52.2) | 50.7 (48.2–53.2) | 48.8 (46.3–51.4) |
| Normal | 4 (25.0 %) | 25.3 (23.7–26.8) | **27.5 (25.9–29.1)** | 24.7 (23.2–26.3) | *22.6 (21.1–24.1)* |
| Normal | 8 (12.5 %) | 11.7 (11.0–12.6) | **15.5 (14.6–16.4)** | 12.7 (11.9–13.6) | *10.0 (9.3–10.8)* |
| Hard | 2 (50.0 %) | 50.4 (47.9–52.9) | 48.3 (45.8–50.9) | 48.5 (46.0–51.1) | **52.7 (50.2–55.2)** |
| Hard | 4 (25.0 %) | 24.7 (23.2–26.2) | 24.2 (22.7–25.8) | 25.7 (24.2–27.3) | 25.4 (23.9–27.0) |
| Hard | 8 (12.5 %) | 12.4 (11.6–13.2) | 12.5 (11.7–13.3) | 12.6 (11.8–13.5) | 12.5 (11.7–13.4) |

## What it says

- **Longest pipe with the Boiler (the default):** Long-pipe is the strongest character at every level and size
  (Hard: 64.2 % at 2 players, 29.1 % at 4, 14.3 % at 8; Normal 59.8, 31.3 and 16.4 %), and the Boiler-runner the
  weakest (Hard: 38.8, 20.7 and 12.2 %; Normal 43.6, 18.4 and 9.9 %, the lowest, 79 % of par). Cautious and Saboteur
  are near par. Doubling at the Boiler rewards a long pipe that gets there late, which is Long-pipe's plan; the
  Boiler-runner seals early with a short pipe.
- **Longest pipe without the Boiler:** the order turns round: Long-pipe falls a little below par (Hard 46.1 % at 2,
  22.0 % at 4; Normal 47.2 and 20.5 %), and Saboteur and the Boiler-runner (which then plays steady pipes off the rim)
  are a little above (Hard Saboteur 54.7 % at 2, 27.6 % at 4). Long-pipe takes risks for a reward that is gone.
- **Last front running:** the characters are level (all within about 3 points of par) except Normal's Long-pipe,
  ahead at 4 and 8 players (28.9 % and 16.7 % with the Boiler, 27.5 and 15.5 % without), with Normal's Saboteur
  behind at 8 (10.0 to 10.5 %).
- **Easy:** close to level everywhere (its noise and careless moves blur the characters), with the same tilt
  towards Long-pipe and away from the Boiler-runner in Longest pipe with the Boiler at 2 and 4 players.

No character is useless or overwhelming: the weakest result is the Boiler-runner at Normal, 8 players, Longest pipe
with the Boiler (9.9 %, 79 % of par), the strongest Long-pipe at Hard, 2 players, same mode (64.2 %, 128 % of par).
The characters were not retuned (Klaus: not without asking). If they should be evened out, the place to start is
the Boiler-runner's weights for Longest pipe with the Boiler (`CHARACTERS.boiler` in `games/copper-pipes/ai/agent.ts`:
`boiler` 1.3 and `seal` 1.1 make it seal too early).
