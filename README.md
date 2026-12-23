# extra-games

[![PR checks](https://github.com/klaushofrichter/extra-games/actions/workflows/checks.yml/badge.svg)](https://github.com/klaushofrichter/extra-games/actions/workflows/checks.yml)
[![Weekly check against games-service main](https://github.com/klaushofrichter/extra-games/actions/workflows/checks.yml/badge.svg?event=schedule)](https://github.com/klaushofrichter/extra-games/actions/workflows/checks.yml?query=event%3Aschedule)
<!-- Static assertion: GitHub publishes no endpoint for alert status. -->
[![Dependabot](https://img.shields.io/badge/dependabot-enabled-025E8C?logo=dependabot&logoColor=white)](https://github.com/klaushofrichter/extra-games/security/dependabot)

<!-- The repo is public since 19 Oct 2026 (E-017), so these badges render. No release badge: tables run whatever
     the production branch holds; the GitHub releases (E-082) record what went there. -->

**New to Game Table?** The website shows what it is: [games.skylar.technology](https://games.skylar.technology).
Questions and answers about getting started, building and changing games, and playing them:
[games.skylar.technology/faq](https://games.skylar.technology/faq).

Games for [Game Table](https://github.com/klaushofrichter/games-service), and **a public example of a game repository**:
games that live outside the platform, written against its SDK, tested against it and delivered to tables by its cloud
service. The games-service console fetches them from here and gives them to the tables an administrator ticks; remote
players of such a table see them too, because their board and phone pages come from the table itself.

**Writing a game?** The contract between games and the platform is games-service's developer guide,
[`docs/developers/game-development.md`](https://github.com/klaushofrichter/games-service/blob/main/docs/developers/game-development.md)
(for language models: `https://games.skylar.technology/llms.txt`). This repository shows it at work: seven complete
games with board and phone UIs, rules for players, AI players, tests against a real Table Host, browser checks and CI
against games-service. To start a repository of your own, copy its layout (below).

Games here:

- **Liar's Dice** (2–6 players, hidden dice on every phone, bids and calls, wild ones, two AI styles).
- **Chess** (2 players, moves made on the board, chess clocks from bullet to classical or none, draw offers and
  resignation on the phones, AI players at an approximate Elo from 400 to 2200, with the game's own engine, Stockfish at stockfish.online or the Lichess
  cloud). A player can be exchanged during a game on the board, like in
  every game (games-service D-159). Its clocks need games-service with game time (`ctx.now()`, D-126); on an older table
  it plays without a clock and says so.
- **Backgammon** (2 players, checkers moved on the board by tapping, rolls, doubles and Done on the phones too, matches
  to 1–100 points with the doubling cube and the Crawford rule, an optional time per turn, AI players at six
  strengths: three of its own and three of wildbg, a neural-network engine ported to TypeScript in
  `games/backgammon/wildbg/`).
- **Mexican Train** (2–8 players, dominoes with a double-twelve set, your tiles on your phone only, your own train
  plus the shared Mexican train, markers, doubles to cover, an optional opening run and a double blank worth 50, two AI
  styles). Its board is the most customised here: tiles that size themselves to the room, screensaver-style animated
  backgrounds, the platform's seat plates restyled as glass with turn animations, sound effects and music that
  composes itself, all within the platform (E-020).
- **Last Card** (2–8 players, the card game of colours and numbers: match the pile's colour, number or symbol, Skip,
  Reverse, Draw Two and wild cards, first to play their last card scores the others' hands). Cards are played by
  pushing them off the top of the phone onto the board, with games-service's sling (D-189), or by letting go above a
  line on the phone; a setting lets a tap play a card too; the board calls "Last
  card!" with a sound effect when someone is down to one card (E-023). AI players at three levels, Easy, Normal and
  Hard (E-093), with a simulation tool to compare them (`npm run sim:last-card`).
- **Skat** (3 players, or 4 with the dealer sitting out; by tournament rules, ISkO): bidding, the skat or Hand, Suit,
  Grand and Null games with Ouvert, Schneider and Schwarz, scored on a Seeger-Fabian list of 12 to 36 hands; cards
  pushed off the phone onto the board with the sling; Berlin or English pattern cards, classic or tournament suit
  colours, two backs; a seed for the deals; AI players in three styles, a strong one (Monte Carlo with a double-dummy
  solver, E-057), an expert one that thinks longer (E-064) and a basic one (E-056).
- **Copper Pipes** (1–8 players, an original path-tile game, E-085): lay copper fittings from the three (or two)
  hidden on your phone on the cell your steam front faces, and every front at that cell follows the pipes; stay off
  the rim, don't burst into another front, and reach the Boiler in the middle, which doubles your pipe (a setting,
  E-094). Scoring or *Last front running*, teams of two partners opposite, shared wins on a tie, a ranking on the board
  at the end, a pressure gauge with a time per turn (E-095), who starts chosen on the board or drawn with a light show (E-098), AI players with four characters at three levels (E-087)
  and a simulation tool to compare them (`npm run sim`, `npm run sim:characters`, E-096).
- **Nebula Express** (2–8 players, an original game of passenger liners in a cheerful galaxy, E-121, E-122; **in
  development, hidden from lobbies** with the manifest's `test: true` until Klaus approves it: a table shows it with
  `SHOW_TEST_GAMES=1`): every round all players choose one order on their phone at the same time (Build lanes, Fly
  alien passengers, Recruit, Refit the ship), the board reveals them and carries them out one company after another;
  lanes stay with their owner and others pay a toll to fly them. Three maps, space events, ship modules, AI players with
  five characters at three levels and a simulation tool to compare and tune them (`npm run sim:nebula`,
  `npm run sim:nebula-characters`; results in `docs/nebula-express-ai.md`). Design: `docs/nebula-express-design.md`.
- **Lights On** (3–8 players, an original game of power lines and a secret, E-209, E-210; on every table since E-223):
  the crew lays cables from the
  power plant to light a painted night city before dawn, while secret stargazers keep it dark. Roles, favourite districts
  and cards are on the phones; a card is flung onto the board, dragged to its square and turned there, or played on the
  phone's own small map. The power is real: cut a line, and everything behind it goes dark. Behind the dark squares stand the
  real stars, planets and constellations over the table's place, computed without any network (E-212; star data from
  d3-celestial, `docs/lights-on-sky-licence.md`). One to seven rounds (E-214). AI players at three levels (Hard since E-229) and
  a simulation tool for the balance (`npm run sim:lights-on`; the levels compared: `npm run sim:lights-on-levels`, results in `docs/lights-on-ai.md`). Design: `docs/lights-on-design.md`.
- **Orbit Burn** (2–8 players, a space race with secretly chosen movement cards, E-230; working title, **in development, hidden from lobbies** with the
  manifest's `test: true`: a table shows it with `SHOW_TEST_GAMES=1`): the ships move in race order, one to a space, around a track whose middle holds the
  game's information. Three tracks, each in both directions, nine modifier cards, AI players at two levels, and a simulation tool that tuned them (`npm run sim:orbit-burn`).
- **Mahjong** (1 or 4 players, E-163–E-166; on every table since E-190, featured in the lobby since E-196): one game, two modes by the number of players. Alone, Mahjong solitaire played on the board (four
  layouts, every deal can be cleared: deals are built backwards and a test replays thousands of them; Hint, unlimited
  Undo, Reset and New deal on the phone). Four players, the Hong Kong game with flowers and seasons: hidden tiles on
  the phones, a claim window after every discard where AI players' speed never counts, kongs and robbing a kong, the
  faan table and payments as settings, Easy, Normal and Hard AI players (E-181) and a simulation tool (`npm run sim:mahjong`). The
  tiles' Chinese characters are outlines of Noto Serif CJK (SIL OFL; `scripts/mahjong-glyphs.py`). Plan:
  `docs/mahjong-plan.md`; phase 1 of five.

## How a game gets onto a table

```
extra-games (this repo, branch production)
   │  the service fetches the games/ folder as one bundle (a private repository needs GAME_REPO_TOKEN)
   ▼
games.skylar.technology  — the game service; its console at games-console.skylar.technology:
   │  Game repositories, and per table a checkbox for each repository
   │  the table's heartbeat lists its bundles; the table downloads them over its own authenticated link
   ▼
table PC  — checks the hash, unpacks into its data folder, adds the games to the lobby between games
```

games-service lists `klaushofrichter/extra-games@production` from its deploy configuration
(`deploy/game-repos.json`, so it is there after every restart; the console marks it *deploy config*). Tick it for a table
in the console, either when approving its pairing code or later on its row. The service refetches every hour and on
*Refresh*; a failed fetch keeps the last good bundle. Details and the reasoning: games-service `docs/decisions.md`,
D-097 and D-098.

## Layout

| Path | What it is |
| --- | --- |
| `games/<id>/` | One folder per game, exactly like games-service's `games/`: `manifest.json`, `rules.ts`, `board.js`, `deck.js`, optional `board.css`/`deck.css`, `how-to-play.md` (rules for players) and `assets/`. Only this folder goes to tables. |
| `games-service.ref` | The games-service commit (a production release) these games are tested against; a daily pull request from `games-service-pin.yml` moves it to a newer release (E-084) |
| `scripts/games-service.sh` | Brings games-service into `.games-service/` (git-ignored) for the tests; `npm run setup` runs it |
| `tests/` | Vitest: rules (`liars-dice.test.ts`, `chess.test.ts`, `backgammon.test.ts`, `mexican-train.test.ts` with the board's layout, `last-card.test.ts`, `skat.test.ts`, `skat-ai.test.ts`, `skat-dds.test.ts`, `copper-pipes.test.ts`, `copper-pipes-ai.test.ts` with a short simulation run, `copper-pipes-board.test.ts` for colour contrast and badge clearance, `last-card-ai.test.ts` with a short simulation run of Last Card's AI levels), seats changing hands at any moment in Liar's Dice, Chess and Backgammon (`seats.test.ts`), Chess awards (`chess-stats.test.ts`), a real Table Host with fake phones (`host.test.ts`, `chess-host.test.ts`, `backgammon-host.test.ts`, sharing `host-kit.ts`), and the bundle path the console and tables take (`bundle.test.ts`) |
| `scripts/soak.ts` | Many AI-only games per player count and style, through the host's simulation loop (Chess: its two weakest levels, plus a few games at club strength) |
| `scripts/train-lengths.ts` | Mexican Train: how long trains get, by player count, from AI-only games; the board's layout is sized from it (E-020) |
| `scripts/chess-ladder.ts` | Chess strength check: matches between Elo levels, or against Stockfish limited to an Elo (Stockfish installed separately) |
| `scripts/pipes-sim.ts` | Copper Pipes simulations (`npm run sim`, E-087): whole AI-only games on the table's runtime, through the rules and each seat's view; win rate per AI player (level and character) with a 95 % interval, scores, pipe lengths, how fronts end, game length, the awards given, and any refused move, deadlock, crash or replay mismatch; `--replay SEED` plays one game again move by move |
| `scripts/mahjong-sim.ts` | Mahjong simulations (`npm run sim:mahjong`, E-166, E-181): four AI players through each seat's view on the table's runtime, in parallel processes (`--workers`); first places and points per level with 95 % intervals, hands won, self-drawn and dealt-in rates, first places per seat in turn order, the draw rate, the hands' length and the faan of winning hands; every game must end and replay exactly, and `--rerun N` plays games again to check they end the same; `--solo N` also clears N solitaire deals per layout by following the hints |
| `scripts/mahjong-art.ts`, `scripts/mahjong-glyphs.py` | Mahjong's rules pictures drawn from the game's tiles (`--check` in the tests), and the tiles' Chinese characters as outlines from Noto Serif CJK with the OFL beside them (E-166) |
| `scripts/last-card-sim.ts` | Last Card simulations (`npm run sim:last-card`, E-093): whole AI-only games on the table's runtime, through the rules and each seat's view; win rate per AI level with a 95 % interval, points and rounds won, and any refused move, AI with no move, game that does not end, crash or replay mismatch |
| `scripts/skat-bench.ts` | Skat AI benchmark: AI-only hands with an agent per seat, rotated over the same deals, in parallel jobs; Seeger-Fabian points per agent, win rates per game type, pass-ins, bids, time and search nodes per decision (E-056, E-057, E-064) |
| `scripts/build-skat-hint.ts` | Bundles Skat's bid hint (`games/skat/ai/hint.ts` with the AI it explains) into `games/skat/assets/hint.js` for the phone; `tests/skat-hint.test.ts` fails while the committed bundle is stale (E-068) |
| `scripts/skat-cards.py` | Rebuilds Skat's English-pattern card faces from skaat-deck, with the tournament colours (E-056) |
| `scripts/bg-ladder.ts` | Backgammon strength check: AI-only matches between two levels, half with each colour |
| `scripts/e2e/` | Browser checks (Playwright): Liar's Dice with a board and three phones, Chess with a board and two phones (moves by tapping and dragging on the board, a bad drop sliding back, clocks, a draw offer, mate), Backgammon with a board and two phones (moves by tapping and dragging on the board and from a phone, Undo, a double from the cube withdrawn, a double and a take, a whole game, Next game) and with a remote player and an AI (which board may drag whose checkers and tap the cube), Mexican Train with a board, three phones and an AI player (two rounds by tapping, the scores between them), Last Card with a board, two phones and an AI player (cards slung off the phones, a wild card's colour, a whole game), Skat with a board, two phones and an AI player (bidding, the skat, announcing, cards slung, the board turned, the looks), Copper Pipes with a board, two phones and two AI players (fittings turned by tap and swipe, the preview, the map panned by one finger and two and switched by a tap, a chosen colour, a whole game, the ranking, the brass Awards and Results button and the platform's again in the next game), then eight people with a time per turn (the pressure gauge at every seat) and two players without the Boiler, each opening the rules, Mahjong solo on the board (a blocked tap, Hint, Undo, Reset and a new deal through the phone's confirmations) and a hand of four players with two phones and two AI players; uses games-service's e2e helpers from `.games-service/` |
| `docs/decisions.md` | Decisions for this repo |

## Writing a game

Write it as described in games-service's developer guide, [`docs/developers/game-development.md`](https://github.com/klaushofrichter/games-service/blob/main/docs/developers/game-development.md) (also `https://games.skylar.technology/llms.txt`): the contract between games and the platform. One difference from the built-in
games: import the SDK by name.

```ts
import { count, defineGame } from "@game-table/sdk";        // cards: "@game-table/sdk/cards"
```

The table host maps that name to its own SDK when it loads the rules, and `tsconfig.json` and `vitest.config.ts` map it
to `.games-service/` here.

A game's `version` is a calendar version, `YYYY.MM.DD.N`, that changes when, and only when, something in its folder
changes (games-service D-127b, here E-008). Set it in the same pull request as the change, or let
`node .games-service/scripts/check-game-versions.ts --fix` do it; the PR checks enforce it.

Every game ships rules for players as `how-to-play.md`, with illustrations in `assets/` (games-service D-099): the phones
show them in a modal from a **Rules** button, with the settings chosen at the table on top. Use the Markdown subset
described in the developer guide (*Rules for players*), and name every setting by its manifest label;
`tests/bundle.test.ts` checks both. A game id must not be one of games-service's built-in games (a table skips an extra game that
would replace one) nor another extra repository's (the console flags clashes).

## Testing

Requires Node.js 26 and Python 3 for the browser check.

```sh
npm ci
npm run setup                         # = scripts/games-service.sh; GAMES_SERVICE_DIR=../games-service uses a local
                                      # checkout, GAMES_SERVICE_REF=<ref> another branch or tag
npm test                              # rules, host, bundle, rules for players
npm run typecheck
npm run soak -- 200                   # 200 AI-only games per game, player count and play style
npm run sim -- --players 4 --games 2000 --ai hard:cautious,easy:saboteur   # Copper Pipes' AI players compared
npm run sim -- --players 4 --replay 17                                     # one game of that run, move by move
npm run sim:last-card -- --players 2 --games 5000 --ai hard,normal        # Last Card's AI levels compared
pip install -r scripts/e2e/requirements.txt && python -m playwright install chromium
scripts/e2e/run-all.sh out/           # board + phones in a real browser; screenshots in out/
E2E_SHARD=1 scripts/e2e/run-all.sh out/   # only shard 1 of scripts/e2e/shards.txt, as one of CI's parallel jobs
```

### Copper Pipes' simulations

`npm run sim -- [options]` plays whole games of AI players on games-service's runtime, the one a table runs, through
the real rules and each seat's own view (no shortcuts), and prints a summary (E-087):

| Option | Meaning |
| --- | --- |
| `--players N` | 1 to 8 (default 4) |
| `--games N` | how many games (default 200); seeds `--seed`, `--seed`+1, … (default 1) |
| `--mode scoring\|survival` | *Longest pipe* (default) or *Last front running* |
| `--teams` | teams of two, partners half the table apart (4, 6 or 8 players) |
| `--no-boiler` | the setting *Boiler in the middle* off: the middle is an ordinary cell (E-094) |
| `--hand 2` | two fittings in each hand instead of three (E-094) |
| `--ai LIST` | the AI players around the table, `level:character` (levels `easy`, `normal`, `hard`; characters `cautious`, `longpipe`, `boiler`, `saboteur`; either alone takes Normal or Cautious for the other), repeated to fill the seats and turned one seat further every game. With `--teams`, `hard,easy` is a Hard team against an Easy one (at six seats `hard,easy,easy`) |
| `--orders` | take `--ai` as a pool (repeated to fill the seats) and seat it in all its distinct orders, one per seed: the game with seed S plays the ((S − 1) mod P)-th of the P orders, so any P games in a row play each once (E-118; four players: the 24 permutations) |
| `--replay SEED` | play the game with that seed again (with the same options) and print every fitting placed and where every front went |
| `--json FILE` | every game's facts, for further analysis |

The summary: per AI player, seats played, win rate (a shared win counts as a share) with a 95 % Wilson interval
against the par of one win per side, average score, average finishing place (ties share their places) and pipe length, how its fronts ended (still running, vented,
burst, sealed in the Boiler); fittings placed per game; how often each award came out; how games ended; and every
problem (a move the rules refused, an AI with no move on its turn, a game that did not end or does not replay to the
same state, a crash). It exits with 1 on any problem. `tests/copper-pipes-ai.test.ts` runs a short version in
`npm test` (about 200 games over 2, 4 and 8 players, team mode and survival) and checks that Hard beats Easy clearly.

`npm run sim:characters -- [--study characters|levels] [--games 3000 | 4=24000,8=25200] [--jobs 4] [--levels …]
[--players 2,4,8] [--variants scoring:on,scoring:off,survival:on,survival:off] [--character longpipe] [--chunk 1200]
[--out DIR] [--json FILE]` (`scripts/pipes-characters.ts`, E-096, E-118) runs that tool over a matrix of tables, in
parallel jobs, every table seated in all its orders equally often (`--orders`), and prints each AI player's win rate
with its 95 % interval, as a percentage of par, its average score and finishing place. `--study characters`: the four
characters at one level around the table; `--study levels`: one character against itself at mixed levels and level
against level, half the table each. `--out DIR` keeps each job's results and resumes an interrupted run. The results
of 15 Dec 2026 (E-118), with the command lines, are in `docs/copper-pipes-characters.md`.

[![Copper Pipes: which AI character wins? The study of 15 Dec 2026 at a glance; click for the results](docs/copper-pipes-ai-study.webp)](docs/copper-pipes-characters.md)

The infographic above (click it for the results page, with every table and how they were made): Long-pipe is the
strongest character in *Longest pipe* with the Boiler, Saboteur without it, and a higher level wins clearly more often
than a lower one. The rules for players say which character suits which game (E-119).

### Last Card's simulations

`npm run sim:last-card -- [options]` does the same for Last Card's AI levels (E-093): `--players N` (2 to 8, default
4), `--games N` (default 500; seeds from `--seed`, default 1), `--ai LIST` (levels `easy`, `normal`, `hard`, repeated
to fill the seats; every game turns the list one seat further and seats the players in an order of its own),
`--target N` (points to win, default 200) and `--json FILE`. It prints, per level, seats played, win rate with a 95 %
Wilson interval against the par of one win in the number of players, average points and rounds won, and every problem
(a refused move, an AI with no move or moving out of turn, a game that does not end or replay, a crash); it exits with
1 on any. `tests/last-card-ai.test.ts` runs a short version in `npm test` (3,500 games at 2, 3, 4 and 8 players) and
checks that Hard beats Normal and Normal beats Easy with two players by a clear margin, and that Easy stays far behind
at the larger tables.

### Nebula Express' simulations

`npm run sim:nebula -- [options]` (`scripts/nebula-sim.ts`, E-122) plays whole games of AI players on games-service's
runtime through each seat's own view: `--players N` (2 to 8), `--games N`, `--map auto|pocket|ring|spiral`,
`--length short|standard|long`, `--no-events`, `--no-modules`, `--toll 2`, `--ai LIST` (`level:character`; levels
`easy`, `normal`, `hard`; characters `tycoon`, `guide`, `baron`, `explorer`, `shuttle`), `--orders` (balanced seating,
as Copper Pipes' E-118), `--timeouts P` and `--change P` (a share of seats that let the time run out, or take their
Lock in back and lock in again), `--seed`, `--replay SEED`, `--json FILE`. Per AI player it prints the win rate with its
95 % interval and % of par, Smiles and where they came from, deliveries, tolls, lanes, clashes, the order mix and the
time per decision; per game the rounds, how games ended, the first beacon holder's win rate and tolls as a share of
all credits earned; and every problem (a refused order, an AI that never locks in, a stall, a log that does not
replay). `npm run sim:nebula-characters -- --study characters|levels …` (`scripts/nebula-characters.ts`) runs it over
maps, player counts, levels and settings in parallel jobs and prints the tables of `docs/nebula-express-ai.md`;
`node scripts/nebula-fair.ts` gives each seat's and the first company's share of the games won on one map. The study
of 21 Dec 2026 (E-205), with the command lines, is in `docs/nebula-express-ai.md`, the earlier ones below it.
`npm run nebula:maps` writes the maps (`scripts/nebula-maps.ts`), `npm run nebula:art` lists the art files present
(`scripts/nebula-art.ts`); tests keep both current.

[![Nebula Express: which AI player wins? The study of 21 Dec 2026 at a glance; click for the results](docs/nebula-express-ai-study.webp)](docs/nebula-express-ai.md)

The infographic above (click it for the results page, with every table and how they were made; 154,120 games on all
seven maps): at one level no character is far ahead or far behind (84–122 % of an even share in every cell; at Normal
the Shuttle leads, at Hard the Shuttle and the Tycoon), a higher level wins clearly more often than a lower one, the
Trefoil Galaxy's three homes are even, and on the three older maps some homes win clearly more often than others.

## Playing them locally

On a table of your own, without the game service, from a games-service checkout next to this one:
`CLOUD_URL= scripts/local-table.sh --extra ../extra-games` (Node 26), or with Docker the games-service runbook
[`docs/runbooks/local-docker.md`](https://github.com/klaushofrichter/games-service/blob/main/docs/runbooks/local-docker.md),
Part B1. The board then lists these games beside the built-in ones.

## Branches and checks

```
feature branch → PR → main → (PR) → production → tables, at the console's next fetch
```

`checks.yml` runs `test` (on pull requests the game-version check, then tests, typecheck, a 200-game soak, `npm audit --audit-level=high`), `e2e` and `codeql` on
every PR to `main` or `production` and every push to `production`, and weekly (Mondays) against games-service `main`
instead of the pinned ref, so a platform change that breaks these games shows up here first. On a PR to `main` the
soak and the browser checks cover only the games whose folder it changes, unless it changes anything else besides
documentation (E-067); everything else checks every game. `production` is the
branch to protect with those three contexts, since that is what tables run.

Each push to `production` (a merged release PR) makes a GitHub release, `vYYYY.MM.DD.N`, titled with the versions of
the games that changed; its notes list the commits since the previous release and what `release.yml` verified
(`scripts/release-notes.sh`, E-082).

## Licence

[MIT](LICENSE). Copyright (c) 2026 Klaus Hofrichter.
