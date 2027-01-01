# Decision log

Decisions for the extra-games repository, newest last. Platform decisions live in games-service `docs/decisions.md`
(D-097 describes how these games reach tables). "Klaus" marks product decisions; "Claude" marks implementation
choices, which Klaus can overrule.

Format: **E-nnn · date · decided by** — decision. *Why:* reason.

Records are history: an older record is not edited when a newer one changes it. Where that happened:

| Earlier | Changed by | What changed |
| --- | --- | --- |
| E-001, E-004 | E-017 | The repository is public, an example for others |
| E-005 | E-016 | A player who leaves no longer restarts the round |
| E-006 | E-007, E-009, E-010, E-011, E-016, E-019, E-049 | Chess: pieces' facing, Resign, the end without a person, the default clock, the stand-in, the flag fall (FIDE 6.9) |
| E-010 | E-016, E-019 | Chess's stand-in |
| E-013 | E-015, E-016, E-026 | Backgammon: match length up to 100, the stand-in, doubles answered on the board too |
| E-020 | E-021, E-022 | Mexican Train: backgrounds each round, seat plate text |
| E-023 | E-024, E-025 | Last Card: hands on the board, direction arrows |
| E-024 | E-025 | Last Card: fan placement and counts |
| E-056 | E-057 | Skat: a strong AI player beside the heuristic one, and the default play style |
| E-056, E-060, E-061 | E-063 | Skat: the default number of hands (3), the board faced from any edge, the card sizes, the pause after a hand |
| E-059 | E-064 | The soak plays the slowest styles (Skat's expert) in one game per player count |
| E-063 | E-065 | Skat: the skat's label faces the declarer, between the middle and the top of the pile |
| E-060, E-063 | E-066 | Skat: the hands to play at a table of four, a multiple of 4 |
| E-035 | E-067 | Chess and Backgammon take a drag's pointer into the board with the board kit's `localFrame` |
| E-059 | E-067 | The soak plays Chess by its Elo option; on a PR to main the soak and browser checks cover the changed games |
| E-010, E-016, E-019 | E-071 | The stand-in, `onSeatLeft` and `onSeatJoined`, kept for logs from before games-service D-159 (Chess, Backgammon, Liar's Dice), are gone |
| E-031, E-032 | E-071 | Backgammon's `options` intent takes only Roll for me; Undo is the match's (`undoMode`), never "mixed" |
| E-043, E-048, E-049, E-067 | E-071 | States hold no fields kept only for old logs or saves, and no derivable ones (Chess's moves as one list, Backgammon's statistics and undo records always whole) |
| E-068 | E-075 | Skat: beside the board, the page with the bid hint scrolls by the board kit's bar and drag, also from the hand's status and buttons |
| E-080 | E-081 | The apt retry of the browser's system packages: dpkg's lock waited for 2 minutes, not 5; dpkg finishes an ended try's work before a retry; no wait after the last try; a 20-minute step |
| E-086 | E-094 | Copper Pipes: a tie for the highest score is a shared win (no longer to who stayed in play longer) |
| E-090, E-091 | E-094 | Copper Pipes: the phone's Refocus and Whole board buttons give way to a tap on the map; one finger pans too; the status box moved right |
| E-091, E-094 | E-107 | Copper Pipes: facing north the status box, its starter version and the ranking stay on the west side, turned in place, no longer mirrored to the east |
| E-086, E-098 | E-109 | Copper Pipes: play goes clockwise round the table as the board shows it (south, west, north, east), no longer counter-clockwise |
| E-103 | E-109 | Copper Pipes: on the phone's whole-board view a single tap brings the close-up back (a double tap still does) |
| E-095, E-102 | E-110 | Copper Pipes: Time per turn is a choice (No limit, 5 to 120 seconds), no longer a typed number that played 1 to 4 as 5 |
| E-081 | E-114 | The browser checks' apt retry ends the apt-get an ended try left running before it retries |
| E-095, E-110 | E-113 | Copper Pipes: when a person's time runs out the table places their own selection (or the first fitting, unturned), no longer a careful AI choice |
| E-096 | E-115 | Copper Pipes' character comparison seats three line-ups at 2 players, so every pair of characters meets equally often (two line-ups met two pairs twice as often) |
| E-109 | E-116 | Copper Pipes: the gauge's ping is a lower bell (620 Hz, 1.0 s, gain 0.4) and rings when 3 s are left, no longer as the last 2 s begin; the heat-up and the hiss stay at 2 s |
| E-102, E-110 | E-117 | Copper Pipes: the shortest time per turn is 7 s (No limit, 7 to 120 seconds), no longer 5; 1 to 7 and an old 5 play as 7 |
| E-096, E-115 | E-118 | Copper Pipes' character comparison seats every table in all its orders equally often (all permutations), no longer one line-up turned a seat every game (or three at 2 players); `docs/copper-pipes-characters.md` holds the new results |
| E-122 | E-128 | Nebula Express: the table chooses who goes first (no longer drawn), and the first company's marker moves every round (no longer staying for round 2) |
| E-121, E-122 | E-128 | Nebula Express: the orders are carried out by kind (Fly, Recruit and Pass, Build, Refit), no longer company by company; Pass is an order; Recruit needs a pick |
| E-128 | E-129 | Nebula Express: the first company goes first again in round 2 (E-122's rule back); the marker moves from round 3 |
| E-122 | E-157 | Nebula Express' character comparison at 6 players seats all five characters and each in turn twice, no longer every four of them with the first two doubled (two characters were doubled in three line-ups of five, two in none) |
| E-153 | E-180 | Nebula Express: *Suited to the players* plays the Trefoil Galaxy at 3 players, no longer Pocket Cluster or Twin Moons (still both at 2) |
| E-181 | E-182 | Mahjong: Hard is the AI players' default level, no longer Normal |
| E-171 | E-182 | Mahjong: the background's default is Random (one of the five pictures, drawn for every game), no longer Jade felt |
| E-178 | E-183 | Mahjong: the phone's claim panel starts with Claim (with the tile) and Decline; the claims themselves show after Claim |
| E-166 | E-185 | Mahjong solo: the status at the board's north side is hidden unless the player shows it from the phone |
| E-179 | E-187 | Mahjong: the platform's Lobby, Show result and Awards buttons follow the background shown, a style for each, no longer the rosewood plaque on every background (the seat plates keep it) |
| E-165 | E-188 | Mahjong solo: No Second Thoughts and Purist also need a game without a peek; a peek earns Cheater |
| E-188 | E-191 | Mahjong solo: a tile peeked at again in the same deal is not counted again (the count is distinct tiles per deal) |
| E-189 | E-191 | Mahjong solo: the phone's music card (chips, Random among them) becomes Music and Volume pulldowns without Random; Random is chosen in the board's gear, and the rules move it on |
| E-185 | E-191 | Mahjong solo: the board's status is centred on its side, no longer at a fixed place left of the middle |
| E-170 | E-192 | Mahjong: no yellow turn bar under the wall in front of the seat whose turn it is |
| E-177 | E-193 | Mahjong: the four-player seat plates 61 px from their edge (was 92) and the wall's stacks 25 × 33 at 240 px from the middle (was 22 × 29 at 212) |
| E-191 | E-197 | Mahjong solo: Highlight free tiles is stronger (a warm rim on the free tiles, the others further back, the picture designs too) |
| E-170 | E-197 | Mahjong solo: an undo of several pairs plays back on the board one pair at a time, about 0.5 s apart, each with the undo sound |
| E-197 | E-198 | Mahjong solo: Highlight free tiles is a 4 px gold outline edged dark, with a glow and the tile a little forward, no longer a thin warm rim |
| E-166 | E-198 | Mahjong solo: the hint's halo goes after 10 s, or at once with the next move (a peek included), fading out |
| E-157, E-175 | E-205 | Nebula Express' AI study: the results of 21 Dec 2026 (seven maps, three players too, new seeds) replace E-157's and E-175's tables, which stay in `docs/nebula-express-ai.md` as history |

- **E-001 · 2026-10-14 · Klaus** — A private repository for games that are not public yet (private games, early
  releases). Tables get them only when an administrator ticks this repository for them in the games-service console.
- **E-002 · 2026-10-14 · Claude** — Games import the SDK as `@game-table/sdk`; the table host maps the name to its own
  copy, and the tests map it to a checkout of games-service (`scripts/games-service.sh`, ref in `games-service.ref`).
  *Why:* no copy of the SDK to drift, and the tests run the games on exactly the runtime a table runs.
- **E-003 · 2026-10-14 · Claude** — Tables run the `production` branch (the console entry is
  `klaushofrichter/extra-games@production`); `main` → `production` by PR, the same shape as the cluster's services.
  Required checks on `production`: `test`, `e2e`, `codeql`. *Why:* the console refetches hourly, so whatever the
  tracked branch holds reaches tables within the hour; that branch needs the gate.
- **E-004 · 2026-10-14 · Claude** — kube-setup's repository baseline applies as far as it fits: alerts and security
  updates, `dependabot.yml` (npm, pip, github-actions; no docker, there is no image), the audit and a typecheck in the
  required `test` job, badges (blank while private), Node 26 everywhere, delete head branches on merge. Requirement 6
  (release evidence) does not apply: nothing here deploys or cuts releases.
- **E-005 · 2026-10-14 · Claude** — First game: Liar's Dice. Cups are private to each phone; the board shows them only
  after a call. Ones are wild by default (then ones can't be bid on). A slow player's turn timer opens with one of their
  most common face, or calls the bid in front of them. A player leaving mid-round restarts the round with fresh cups,
  since the bids so far counted their dice. AI styles: cautious (calls early, raises carefully) and bold (believes
  bids more, sometimes pushes one die further). In 2-player soak runs bold wins about two games in three.
- **E-006 · 2026-10-17 · Klaus** — Second game: Chess, for two players, with AI players whose strength is set as an
  Elo value, chess clocks (standard time controls and shorter ones, or none), and an AI that takes the seat of a player
  who drops. Moves are made on the board; the phone indicates Ready, and during the game shows the clocks and the last
  moves and offers resignation. *Implementation (Claude):*
  - **Rules** (`games/chess/chess.ts`): a 0x88 board with make/unmake, checked against the standard perft counts of
    five positions. All the rules of chess: castling, en passant, promotion to any piece, check and mate, stalemate,
    threefold repetition, the fifty-move rule and insufficient material (automatic draws, no claiming), resignation and
    draws by agreement. A move by the other side answers a draw offer with no; your own offer stands.
  - **Board** (`board.js`): White's first rank toward White's seat, each side's pieces standing up for their own
    player, and at each player's right hand a panel facing them (clock, captured pieces, the last moves, check, a draw
    offer, the stand-in). Tap a piece, then its square (`boardIntents: ["move"]`, games-service D-102); a promotion asks
    which piece. Pieces are drawn here (simple geometric SVG), no outside piece set.
  - **Phone** (`deck.js`): both clocks, the moves, offer, accept or decline a draw, Resign with a second tap. Remote
    players move on their copy of the board.
  - **Clocks:** "no clock", bullet 1+0, blitz 3+2 and 5+3, rapid 10+0 and 10+5, classical 15+10 and 30+0 (minutes +
    seconds added per move); default 10+5. They run on game time (`ctx.now()`, games-service D-126, added for this), so
    a pause on the table stops both and replays stay exact. White's clock starts with the game. A flag falling against
    a side that can't mate is a draw. On a table without D-126 the game plays without a clock and says so.
  - **AI** (`engine.ts`): alpha-beta with a transposition table, quiescence, null-move pruning and late move
    reductions, over material and piece-square tables, in a worker thread (D-112). The Elo option (400 to 2200, default
    1200) sets the search's depth and node budget, noise on the move scores and an occasional lapse for the weaker
    levels; with a clock it also keeps to a share of its time. It accepts a draw offer unless it stands clearly better,
    and never offers one. The Elo numbers are approximate: see E-007.
  - **A player who leaves** (games-service D-111 override): after the table's waiting time (a dropped phone gets a
    minute, D-119; their clock runs meanwhile) the game's own engine, the *stand-in*, plays the seat at the setting
    *Stand-in strength* (default 1200). It runs inside the rules with a node budget only, so replay reaches the same
    moves. Someone who sits in the empty seat (`dynamicPlayers`) takes over from it. If no human is left, the game ends.
    The platform could offer this instead: an AI taking over a seat for any game.
  - **Checks:** `tests/chess.test.ts` (perft, notation, every ending, clocks with pauses, draw offers, the stand-in,
    the AI's levels, replays), `tests/chess-host.test.ts` (board and phone moves on a real host, an AI in its worker,
    the stand-in and taking the seat back, simulations), `scripts/e2e/chess.py` (a game by tapping the board, clocks and
    a draw offer on two phones, the rules on a 320 px phone), and the soak run.
- **E-007 · 2026-10-17 · Klaus** — Chess: all pieces stand the same way, toward the edge the board faces, and the
  board's turn-around button (games-service D-101) turns them; White plays from the south seat by default. *Why:* on
  the table, pieces facing their own players were hard to read for both. *Implementation (Claude):* pieces rotate by
  `info.rotation`, so on a remote board they face the remote player; the clock panels still face their players, the
  promotion choice faces the player who promotes. Chess 0.2.0. *Strength check (Claude):* 20 games each against
  Stockfish 19 limited to an Elo (`scripts/chess-ladder.ts`, 200 ms a move): level 1400 scored 14/20 against 1320
  (about 1470), 1800 scored 9/20 against 1600 (about 1560), 2200 scored 17/20 against 2000 (about 2300). With 20 games
  each estimate is good to about ±150, so the levels stay as they are; their labels are approximate, as the setting
  says.
- **E-008 · 2026-10-17 · Klaus** — Game versions follow games-service D-127b: `YYYY.MM.DD.N` in each game's manifest,
  changed when, and only when, something in the game's folder changes, never by a platform change. Liar's Dice and
  Chess switch to `2026.10.17.1`. *Implementation (Claude):* the `test` check runs games-service's
  `scripts/check-game-versions.ts` from `.games-service` against the branch a pull request goes into;
  `node .games-service/scripts/check-game-versions.ts --fix` sets the version of every changed game.
- **E-009 · 2026-10-17 · Klaus** — Chess: offering a draw and resigning on the phone each ask for confirmation in a
  dialog first (Cancel, tapping beside it or Escape changes nothing). Replaces the second tap for Resign (E-006).
  Accepting or declining an offer the other player made stays one tap. The dialog closes by itself when the game ends.
- **E-010 · 2026-10-17 · Klaus** — Chess: the stand-in takes the seat of a player who leaves also when the other side is
  an AI player; the game no longer ends because no person is left. The game plays on by itself to its end, and anyone
  who joins sits in the empty seat and takes the side back. *Why:* a phone put to sleep during a game against the
  computer (to take a photo) ended the game after the waiting time, and the board kept showing "Your move" beside
  *Show result*. Refines E-006. *Also:* when the table ends a game itself (a player removed, *End game*), the board's
  panels and the phones say "The game has ended" instead of whose move it is, and the clocks stop; the opponent's panel
  names the stand-in while it moves.
- **E-011 · 2026-10-17 · Klaus** — Chess: with one player at the table and the other remote or AI, the player at the
  table sits south (games-service D-128b, `"localSeat": "south"`), and the default time control is "no clock" (was
  10+5). *Why:* the table's board doesn't turn for a remote player, so the one person at it must sit on the side the
  board is drawn for; remote boards already turn to their player (D-059). On a table without D-128b the field is
  ignored and seats stay as chosen.
- **E-012 · 2026-10-18 · Klaus** — Chess sends awards for the statistics window (games-service D-140): *Killer* (most
  pieces taken), *Pawn Rush* (most pawn moves), *Marathon* (the owner of the piece that travelled farthest),
  *Frequenter* (the owner of the piece that moved most often), *Treasure Hunter* (most material taken), *Check!* (most
  checks), *Crowning* (most promotions) and *Homebody* (the side whose king never moved). *Implementation (Claude):*
  `games/chess/stats.ts` follows every piece from its starting square through the moves at the end of the game (castling
  moves the rook, en passant takes the pawn beside, a promoted pawn keeps its history); distance is in king steps (a
  knight's move is 2). Nothing is kept in the state. The table adds captures, material, pawn moves and checks. The award
  helper is kept in the game, not taken from the SDK, so Chess still runs on tables before D-140.
- **E-013 · 2026-10-18 · Klaus** — Third game: Backgammon, for two players. *Implementation (Claude):*
  - **Rules** (`games/backgammon/bg.ts`, `rules.ts`): all the rules of backgammon: the opening roll (each player
    throws one die, the higher plays both), using both dice when possible and the larger one when only one can be
    played, entering from the bar, blocked points, bearing off (with a larger die from the highest point only), and
    single, gammon and backgammon wins. Played as a match to *Points to win the match* (1–15, odd, default 3) with the
    *Doubling cube* (on by default; take or pass, only its owner doubles again, the Crawford game, no dead cube offered,
    no beavers or Jacoby rule). One step at a time: each checker move is an intent and can be undone until *Done*; a
    turn with no legal move passes by itself after a moment; bearing off the last checker ends the game at once.
  - **Board** (`board.js`): White's home at the south player's right hand, moves animated one checker at a time, a
    panel at each player's right with score, pips, the cube and the last moves. Tap the dice to roll, a checker to
    pick it up (its targets light up, also several dice away), then where it goes; *Undo* and *Done* on the panel
    (`boardIntents: ["roll", "move", "undo", "done"]`), *Next game* skips the wait between games. Board and checkers
    are drawn here, no outside artwork.
  - **Phone** (`deck.js`): roll, double (with a confirmation dialog, as Chess's E-009), take or pass, Undo, Done, and
    the legal single moves as buttons in the player's own numbering, for a remote player or anyone who prefers it.
  - **AI** (`ai.ts`, in the host's worker): a hand-made position evaluation (race, blots and the shots at them, made
    points, primes, anchors). *beginner* adds noise and never doubles; *average* plays the best move by the
    evaluation and doubles and takes by it; *strong* looks at its best few plays over all 21 replies. In single-game
    matches (`scripts/bg-ladder.ts`, 100 each) strong beat average 59–41 and beginner 59–1; average beats beginner
    about nine in ten. Moves one checker at a time; the board's `whenIdle` (games-service D-134, D-141) holds the next
    AI move until the last one has been shown.
  - **Seconds per turn** (0–180, default none): when it runs out, the table plays the turn for the player and takes a
    double for them. A player who leaves is replaced by the stand-in, as Chess's E-010, until someone takes the seat;
    the player at the table sits south (`"localSeat": "south"`, E-011).
  - **Statistics** (games-service D-140): a table of points, games won and hits per player, and awards *Hitman*,
    *Doublets*, *High Roller*, *Back from the Bar*, *Gammon Maker* and *Cube Handler*, the award helper kept in the game
    as Chess does. The table has four columns because the phones' result card (games-service `deck.css`,
    `.summary-table`) neither scrolls nor wraps single-word headers: eight columns made a 320 px phone 486 px wide.
    Chess's eight-column table has the same exposure; a scrolling wrapper in games-service would fix it for every game.
  - **Checks**: `tests/backgammon.test.ts` (move generation and the forced-play rules, the cube, Crawford, the match,
    timers, the stand-in, the AI, replays), `tests/backgammon-host.test.ts` (a real host with fake phones),
    `scripts/e2e/backgammon.py` (board and two phones, one at 320 px), and the soak run.
- **E-014 · 2026-10-18 · Klaus** — Backgammon: before a roll, the dice on the board's *Tap to roll* button show no
  numbers and are dimmer (40 %, was 80 % with a 5 and a 2). *Why:* sample numbers on the waiting dice could be taken for
  a roll that had not happened yet. Backgammon 2026.10.18.2.
- **E-015 · 2026-10-18 · Klaus** — Backgammon: *Points to win the match* goes up to 100 (was 15); − and + still step by
  two, a typed number can be any from 1 to 100. A number out of range is now said in the settings window itself
  (games-service D-146). Backgammon and Chess: the side panel of the player to move is framed in that player's lobby
  colour, as their seat plate is, instead of the board's brass. Backgammon 2026.10.18.3, Chess 2026.10.18.2.
- **E-016 · 2026-10-19 · Klaus** — Chess, Liar's Dice and Backgammon follow games-service D-159: a running game keeps its
  players, and the board exchanges who plays a seat. *Implementation (Claude):* `onSeatChanged` in all three: the seat's
  name changes (the side, dice or match stay). The stand-in (E-010) and Liar's Dice's end when a player leaves no longer
  happen at a table, since the platform never removes a player of a running game (their `onSeatLeft` stays for logs).
  Tests: removal refused; exchanged for someone at the table (Chess, Backgammon: the new player plays the side under
  their name) or for an AI (Chess against an AI, Liar's Dice).
- **E-017 · 2026-10-19 · Klaus** — This repository is public: a public example of a game package for Game Table (E-001
  made it private for games not public yet). *Why:* Klaus: "Extra-games does not need to be private as repository and
  from reference point of view. It can be a public example of a game package"; "The repositories games-service and
  extra games should refer to each other." *Implementation (Claude):* before the switch the whole history was checked
  for credentials (none: the workflows use only GitHub's own token). The README introduces the repository as the
  example and points to games-service's developer guide (games-service D-160, D-161), which points back here; no other
  game repository is referred to; the badges render; the console no longer needs `GAME_REPO_TOKEN` for it. The licence was
  still open (settled by E-018). Branch protection for `production` (`test`, `e2e`, `codeql`, no force pushes or
  deletion) was already in place; an earlier version of this entry listed it as open by mistake.
- **E-018 · 2026-10-19 · Klaus** — This repository is under the MIT licence, like games-service (D-162), so its layout
  and games can be copied for a game repository of one's own. *Why:* Klaus: "I want to use MIT for the public repos."
  *Implementation (Claude):* `LICENSE` (Copyright (c) 2026 Klaus Hofrichter), `"license": "MIT"` in `package.json`, a
  *Licence* section in the README. No third-party images, sounds or fonts are in the repository.
- **E-019 · 2026-10-19 · Claude** — An overnight review of the three games against games-service's developer guide
  after its D-171 (no `onSeatLeft` during games, `seatColors` always empty, AI names cut to twelve characters, remote
  watchers), with tests for seats changing hands at every awkward moment. *Why:* Klaus: "Do another /simplify run …
  Apply any fixes, invent new testcases then needed, specifically for cornercases like "all seats are taken, can we
  add another", and deploy when all test are green." *Implementation (Claude):*
  - **Fixed:** Backgammon played any match longer than 25 points as 25 (the rules still capped it at E-013's old
    range; E-015 offers up to 100). Backgammon's turn timer *evaluated* a double for a slow player and could pass it,
    losing them the game; it now takes it, as E-013 and the rules for players say (it still never doubles for them;
    the stand-in of old logs keeps judging). Chess: a draw offered by a player whose seat is then exchanged is
    withdrawn, since the newcomer did not offer it (an offer *to* the seat stands, for the newcomer or the AI to
    answer at once); the Game Viewer says so.
  - **Stale since E-016:** the rules for players of all three games still described the stand-in, the empty seat and a
    round restarted for a player who left; they now describe the exchange. Chess's setting *Stand-in strength (Elo) for
    a player who leaves* could never take effect and is gone (the rules keep 1200, or an old log's value, so old logs
    replay), as is "an AI that takes over the seat of a player who leaves" in its description. `"dynamicPlayers"` is
    `false` for Chess and Backgammon: with two seats for two players nobody could be seated mid-game anyway, and it
    only served the stand-in. The stand-in, `onSeatLeft` and `onSeatJoined` stay, marked as reached only by logs from
    before games-service D-159 (as E-016 decided), so the Game Viewer can still replay them.
  - **Simplified:** the unreachable `abandoned` result in Chess, an unused export in `chess/assets/pieces.js`, stale
    comments (the rules' headers, a reference to a document outside this repository), the indentation of
    Backgammon's animation queue.
  - **Added:** Liar's Dice describes its steps for the Game Viewer (bids, calls, new rounds, the table acting for a slow
    player) with *Round* and *Bid* columns, like the other two games.
  - **Checked, unchanged:** no game reads `seatColors` (all use `playerColor`); no view leaks a cup; each game updates
    only names in `onSeatChanged`, which is all their rules keep about a seat's player, and an AI that takes a seat
    moves at once because it reads only its view; `canContinueWithout` stays the default everywhere, since every game
    can wait for a player; summaries put the player's name first. The confirmation dialog in the Chess and Backgammon
    phones looks alike but stays in each game: games are versioned and installed one folder each, so one game must not
    load another's files.
  - **Tests:** `tests/seats.test.ts`: Liar's Dice at 2 to 6 players with every seat going to an AI at a different
    moment and one changing hands back and forth, every cup checked private at every step; the seat on turn exchanged
    in the middle of a bid, the loser during the reveal, both seats right before the last call (the summary names the
    new players; an exchange after the end changes nothing); Chess with the side to move exchanged (the AI moves at
    once), a draw offer to and from an exchanged seat, Black exchanged right before mating, people replaced by AI
    players back and forth; Backgammon with the player answering a double, the mover after one checker, a seat between
    games and the doubler's seat while a double waits, and a whole match of a person who sits still against an AI.
    Every game also replays exactly and the Game Viewer describes every step, names at the table's twelve characters
    included. `chess-host.test.ts`: every seat taken, a third phone is refused and the game goes on; the exchange
    is the way in. `backgammon.test.ts`: matches up to 100 points; the timer's take.
- **E-020 · 2026-10-22 · Klaus** — A fourth game, Mexican Train: dominoes for 2 to 8 players with the most
  customised board in this repository, to show what a game can do within the platform. *Why:* Klaus: "I would like to
  add a highly customized game that changes the board considerable, similar to Loopy. It should be colorful, have
  screen animations, support 2 to 8 players. It needs to take advantage of the private deck. It will be included in
  the ExtraGames, so it can't be under copyrights." Of the suggestions (Mexican Train, Crazy Eights, a tile rummy) he
  took Mexican Train, asked how its trains of unpredictable length fit the board, and reviewed four mockups. Then:
  "the point of this is to show customization of the board and the deck, but of course to stay within the platform.
  Add soundeffects, possibly even background music, and add game specific settings"; "We music only for this game at
  this time, as long as it is aligned with the platform. Rule options can be presented when the game starts";
  "Tiles look a bit small. Can we consider dynamic sizing of the tiles? … a different background … subtile
  animations, perhaps like clouds or a slow moving starfield"; frames and zoom for the player on turn, semi-transparent
  plates; "can we use some screensaver-style background with animation? … write our own engine as part of the game
  (not the platform)"; a picture from a phone as the background was left out for now ("lets skipp the upload"), since
  a phone reaches a game only through logged moves, and logs go to the service. *Implementation (Claude):*
  - **Rules** (`rules.ts`): the common published rules with a double-twelve set. Engines from double twelve down,
    15, 12 or 10 tiles by player count, one tile a turn on your own train, the Mexican train or a marked one; draw one
    when nothing fits, then pass with a marker; a double is covered before anything else and its player plays again;
    a round ends when someone plays their last tile or nobody can play with nothing left to draw; pips in hand score,
    the fewest points win. Settings chosen when the game is started: *Rounds* (1–13), *First turn of a round: play a
    run of tiles on your own train* (on; Done ends the run), *Double blank counts 50 points* (off), and the turn and
    score times. A slow player's tile is played (or a tile drawn, or the run ended) by the table. Two AI styles:
    *planner* keeps its longest chain for its own train and sends other tiles elsewhere, heaviest first; *steady* plays on its own train when it can, else the heaviest tile anywhere.
    No name is a trademark; the tiles, colours, sounds and music are made for the game.
  - **Measured, not guessed** (`scripts/train-lengths.ts`): 3,500 AI-only games through the host's simulation loop.
    The longest train in 99 % of rounds: 47 tiles at two players, 29 at four, 24 at six, 21 at eight; at most 89 tiles
    on the board. Two players draw most of the boneyard, so they get the longest trains.
  - **The board** (`board.js`, `assets/layout.js`): a lane per train from the hub toward its owner's seat, the Mexican
    train in the gap with the most room. A train leaves the hub straight and, where its lane is wide enough, bends into
    rows square to the board that wind toward its player. All tiles share one scale, as big as the room allows (up to
    160 %), shrinking when a train needs the space (down to 60 %) and never growing again within a round; past that, a
    train folds its middle into a "+n" chip (not needed in any measured game). Big open-end numbers, markers, rails
    and a light running along the rails of the player on turn; tiles slide in from their player's seat, and
    `whenIdle()` holds AI players until the board has shown them. The scores after a round, with *Next round*.
  - **The seat plates** are the platform's (board kit), restyled in the game's own CSS, scoped to its root: glass tinted
    in the player's colour with the background showing through; on their turn a zoom, a light running round the frame
    and a slow glow.
  - **Backgrounds** (`assets/scenes.js`): our own screensaver-style scenes (Aurora, Lava lamp, Plasma, Fireflies) at a
    third of the board's resolution, at most 30 frames a second, paused while hidden; Starfield and Clouds as pictures
    painted once and slid by the compositor. Existing screensavers were not copied: XScreenSaver's are desktop programs,
    and shader collections mostly allow only non-commercial use. A still frame with motion off or reduced motion.
  - **Sound** (`assets/audio.js`): effects through the board kit's `playSound()` (only while the table's sound is on),
    and music that composes itself (key, mode, tempo, progressions, a motif in A A B A, then a new tune), off by default,
    following the table's sound switch and stopping with the game. All synthesised: no files to license.
  - **Board settings** (display only, per table): background, a new background each round, background motion, music,
    tile faces, big end numbers.
  - **The phone** (`deck.js`): your tiles only; the trains you may play on with their open ends; a tile that fits
    glows, then a highlighted train plays it (a second tap plays a tile that fits one train only); Draw, Done; it
    vibrates when your turn begins. Laid out for 320 px.
  - **Checks:** `tests/mexican-train.test.ts` (dealing, legal plays, markers, doubles, drawing, blocked rounds, both
    options, privacy, the timer, an exchange, the AI, whole games at 2–8 players replaying exactly, the summary, and
    the layout through real games: every tile inside the play area, no two trains on top of each other);
    `scripts/e2e/mexican_train.py` (a board, three phones and an AI player over two rounds); the soak.
- **E-021 · 2026-10-23 · Klaus** — Mexican Train's background is one choice: a scene, or *A new one each round*.
  *Why:* Klaus: "check if you have the right names for the backgrounds... When selecting Starfield, I actually get
  clouds." The names were right; with the switch *A new background each round* on, the board counted on from the
  chosen scene from round 1, so in round 2 Starfield showed Clouds while the setting still said Starfield, and picking
  Starfield again changed nothing (it was already the setting). *Implementation (Claude):* the switch is gone; the
  Background choice has a last option, *A new one each round*, which shows the scenes in turn from round 1 (an old
  `rotate` preference is ignored). Any scene picked shows at once. `scripts/e2e/mexican_train.py` picks *A new one each
  round* and then Starfield in round 2.
- **E-022 · 2026-10-23 · Klaus** — Mexican Train's seat plates show points only once a round has been scored, and
  digits on tiles always read upright. *Why:* Klaus, with a screenshot of round 1: "we are playing for a while. Not
  no points... is that right". It was: points are scored only at the end of a round (the pips left in hand), but
  "13 tiles · 0 pts" on every plate read as if nobody were scoring. The same screenshot showed tiles with *Numbers*
  faces upside down in rows running right to left. Klaus: "yes, fix both and deploy when green". *Implementation
  (Claude):* a plate shows "13 tiles" in round 1, then "13 tiles · 42 pts so far", and "42 pts" at the end.
  `tileSvg` takes `upright`, the angle at which digits read upright in the tile's own frame; the board passes its
  facing minus the tile's direction, so digits face the board's front on every tile, doubles included (pips are
  symmetric and never turn). Checks: a unit test of the turns; `scripts/e2e/mexican_train.py` reads the plates
  before and after round 1.

## Last Card: the card game of colours and numbers, played with the sling (23 Oct 2026)

- **E-023 · 2026-10-23 · Klaus** — A new game, Last Card: UNO-style play for 2 to 8 players, built on games-service's
  sling (D-189). *Why:* Klaus: "We want to implement UNO with this, but this should be a Platform feature … Go ahead
  and do UNO with this feature", with no shouting ("We do NOT want the board to detect audio for privacy reasons …
  We can skip the rule") but "a "UNO" display on the board … an animated visual of the word … next to the player
  name-card that shows for a second, with a sound effect, and then fades away", and "sound effects with UNO, but no
  background music". *Implementation (Claude):*
  - **The name.** UNO is a trademark (and its cards' look trade dress), and this repository is public, so the game is
    *Last Card*, after the traditional game with the same call, with its own card design (a white window, not the
    tilted oval). The board calls "Last card!". Renaming is one manifest field and a few strings.
  - **Rules.** 108 cards (per colour one 0, two of 1–9, Skip, Reverse, Draw Two; four Wilds, four Wild Draw Fours);
    seven each; the first card on the pile is a number. Match colour or number or symbol, or play a wild and pick the
    colour. Skip, Reverse (a Skip with two players), Draw Two and Wild Draw Four (no challenge) hit the next player.
    Nothing fits: draw one; play it if it fits, or keep it; a card that doesn't fit ends the turn. An empty draw pile
    turns the discards over. The first out scores the others' cards (number value, actions 20, wilds 50); the first to
    *Points to win the game* (default 200) wins. No penalty for not calling: the board calls it for everyone.
  - **Board.** Draw and discard piles, a ring in the colour to play (and the colour a wild called), arrows turning the
    way play goes, the platform's plates with cards and points, "Last card!" popping up next to the player's plate,
    the round's scores with *Next round*. Cards come in at the player's edge while slung, back first, and fly face up
    to the pile; drawn cards fly to the player. *Card animation* (Fast, Normal, Slow) in the board's settings; the
    phones read it, so drawn cards arrive in time. Sound effects made with Web Audio when they play (throw, land, draw,
    Skip, Reverse, Draw cards, wild, "Last card!", shuffle, the round won); no music.
  - **Phone.** The cards that fit lift and glow on your turn; push one off the top to play it; one that doesn't fit
    peeks out and bounces back; a wild asks for its colour (Cancel puts it back); *Draw a card*, then *Keep it*.
  - **AI.** Hits a next player who has two cards or fewer with Draw Two, Wild Draw Four or Skip, keeps wilds for later,
    plays the colour it holds most of, sheds high numbers. The turn timer plays for a slow player what the AI would,
    or draws and keeps.
  - **Checks.** `tests/last-card.test.ts` (21 tests: the deck, dealing, what fits, every special card, drawing and
    keeping, reshuffling, "Last card!", scoring, the end, privacy, the timer, seats changing hands, the AI, the Game
    Viewer, whole games replaying exactly at 2–8 players); the soak; `scripts/e2e/last_card.py` (a whole game with two
    phones slinging, the back at the edge while dragging, a bounce, a wild's colour, "Last card!", the scores).

## Last Card: hands you can see, a calmer phone (23 Oct 2026)

- **E-024 · 2026-10-23 · Klaus** — After playing Last Card: every player's hand shows on the board as a fan of card
  backs with its number, the phone's buttons sit right under its status, the push hint goes once you know it, and the
  hand uses the phone's free space. *Why:* Klaus: "we should see more clearly on the board how many cards a player
  has. In a real game we would see it also … show on top of the box a spread of cards with the back"; "There is a lot
  of unused space on the deck between the button "draw a card" and the game status box … How many cards can we have on
  the deck? … move the button up … We do not need to show the push line after a few moves." (His third point, the
  warning that moved the status, is the platform's: games-service D-191.) *Implementation (Claude):*
  - **Board.** A fan of up to 15 backs (plain styled boxes, not SVG, so eight fans stay cheap) between each plate and
    the middle, turned to face its player, with the number on a badge above it; red and pulsing at one card. Redrawn
    only when a count changes. The plates show the points; "Last card!" moved further in, past the fan.
  - **Phone.** Status, then the buttons (points, *Draw a card*, *Keep it*), then the space where cards leave, then the
    hand. On your turn the cards that don't fit are darker and greyer but solid (not see-through, which blended
    the rows into each other). The hint to push a card off the top shows until the phone has played three cards that way (remembered in
    the browser). The hand has no limit: rows of overlapping cards with at least 30 px of each showing (10 to a row on
    a 390 px phone, 8 on 320 px), stacked from the bottom into the free space, closing up when there are many (about
    40 cards fill a phone; in 600 AI games, 150 each with 2, 4, 6 and 8 players, the largest hand was 20).
  - **The release line.** Klaus: "I would like to see the notice "push a card off the top…" closer to the status box
    … If the card is on the status box … and let go, it should move to the board to the middle direction." A dashed
    line right under the status, with "Let go of a card above this line to play it" (until the phone has played three
    cards; then just the line), passed to the sling as `line()` (games-service D-193). It turns gold, and the card
    glows, while a card is above it; letting go there plays it toward the middle. Then the buttons, the free space and
    the hand.
  - **Drawn cards come in on the phone.** Klaus: "When I draw a card, there is animation on the board, but not on the
    deck." The way in was there, but the phone redrew the whole hand at every update, and the next one (the turn
    moving on, an AI player's move) replaced the card in the middle of its animation. The hand is now updated in place
    (cards kept by id, moved, added and removed), so the animation runs to the end, and cards slide to new places.
  - **Awards.** Five more (Klaus: "can you invent at least three more awards?") beside the first five (*Out First*,
    *Troublemaker*, *Wild One*, *Piled On*, *Last Card!*), ten in all: *Chameleon* (changed the
    colour to play most often: another colour by number or symbol, or a wild calling a new one), *Big Haul* (most
    points in one round), *Comeback* (won a round after holding the most cards in it), *Hoarder* (most cards held at
    once) and *Light Fingers* (fewest cards drawn). An award shows only when someone stands out (the SDK's
    `mostAward`/`leastAward`).
  - **Checks.** `scripts/e2e/last_card.py`: a fan with seven backs and "7" for each player at the start, the buttons
    under the status, and a card that doesn't fit shows its message without moving the status.
    `tests/last-card.test.ts`: the awards go to the right players in twelve whole games, and each new one comes up.

## Last Card: arrows the right way round, readable counts, a visible countdown (23 Oct 2026)

- **E-025 · 2026-10-23 · Klaus** — Three changes after more games. *Why:* Klaus: "when showing the number of cards …
  and it is a 9 or 6, we should show "9." and "6." to make it easier to understand when reading upside down. The
  spread of cards is good, but it could be partially underneath the player box, like 20%?"; "Is there a countdown
  indicator and a "advance now" button for the "Seconds to show the scores after a round"?"; "I saw once instance
  where the rotation indicator was going clockwise, but the game actually was counter-clockwise." *Implementation
  (Claude):*
  - **The arrows were always the wrong way round.** Play goes south, east, north, west (`tableOrder`): on the board
    bottom, right, top, left, which is counter-clockwise; the arrows showed clockwise for it, and flipped after a
    Reverse. The board now works the way round out from the seats in playing order (the signed area of their
    positions round the middle, `assets/table.js` `clockwise`) and the direction of play, instead of assuming it.
  - **Counts.** A hand's badge underlines a number that reads as another number upside down (6, 9, 16, 18, 66 …; not
    8, 11 or 10), as the cards do; Klaus first asked for a dot ("6."), then: "the cards use "underline" style to
    differentiate 6 and 9. We should do that as well for consistency." The fan tucks under its plate by a fifth of a
    card (under the plate, not over it).
  - **Winner.** A hand with no cards left (the round's winner) shows a gold "Winner!" right above the plate, not a 0
    out where the cards were (Klaus: "the "0" by Zoe is somewhat disconnected from Zoe's player box because there
    are no cards. In this case, I would like to fill the void with a "Winner!" panel").
  - **Wording.** The round's scores say "Round 1: Anna (AI) played the last card" (was "their last card").
  - **Countdown.** The round's scores already had *Next round* and "in N s"; now a bar runs down to the next round,
    the words read "Next round in N s", and the button "Next round now" (when the board may skip it). The board's
    view carries `roundMs` for the bar.
  - **Tap to play.** Klaus: "players can use the drag method to push a card to the board. We could have a setting to
    enable in addition the previous tap a card to play." A game setting, *Tap a card to play it (as well as pushing
    it off)*, off by default: then a short tap (under 8 px and half a second) on a card that fits plays it; it rises
    off the top of the phone, and a wild asks for its colour. Pushing works either way; a tap on a card that doesn't
    fit bounces as before. Only the phone reads it (`info.settings`); the rules don't.
    The phone's listeners on its root (tap, buttons) come off in `destroy()`: the root outlives the game, and a stale
    tap listener ran after the game ended (a browser error the e2e check caught).
  - **Checks.** `tests/last-card.test.ts`: the underlines, and the direction for 3 to 8 players with the platform's seat
    places (normal play counter-clockwise, reversed clockwise). `scripts/e2e/last_card.py` plays with tap to play on
    and taps a card once, at a point of it not under its neighbour in the hand.
- **E-026 · 2026-10-23 · Klaus** — Backgammon: a double is answered on the board too. Klaus: "when one player
  'doubles', we want to show the 'take' or 'pass' button also on the board, in the players box on the side, right under
  the text where is says 'Lena (AI) doubles to 2'. We can't guarantee that the other player (not Lena) is tapping these
  buttons, but this is on the open board, so it's ok. By this was we allow to play on the board only, without using the
  deck." *Implementation (Claude):*
  - **Take and Pass** sit under "… doubles to n" in the box of the player the double was offered to, facing them, when
    the board may act for that seat (`info.controlSeats`, games-service D-102: the table's board for the people at
    the table, a remote board only for its own player); not for an AI or a stand-in. The line then no longer says "on
    your phone". The answer is sent for that player's seat, not for the doubler's (whose turn it is).
  - **Double** joins Roll in the panel of a player who may double, so a whole match can be played on the board. As the
    phone asks before doubling, the first tap turns the button into "Double to n?" (brass) for four seconds; a second
    tap doubles.
  - `boardIntents` adds `double`, `take` and `pass`; the rules check them as from a phone. The how-to-play says so.
  - **The dice of *Tap to roll* side by side.** Klaus (iPad photo): "When showing the 'roll the dice' the die should
    align horizontally. Right now they are stacked." The box near the board's edge shrank to the room left to that
    edge, which squeezed its two-column grid into one column; the dice are a row of their own now and the box takes
    its natural width. `scripts/e2e/backgammon.py` checks that both dice share a line.
  - **Checks.** `scripts/e2e/backgammon.py`: after a phone doubles, the board shows Take and Pass in the other player's
    box only, without "on your phone", and Take there turns the cube to 2; later the cube's owner doubles on the board
    (one tap only asks), and a phone takes. `tests/backgammon-host.test.ts`: the board doubles for one player and takes
    for the other; the doubler's own take is refused.
- **E-027 · 2026-10-24 · Klaus** — A review of the documentation for accuracy. *Why:* Klaus: "do a complete review for
  documentation accuracy, ensuring that the README and other documents actually describe the software as it is
  today", "Review the ADRs for historical correctness". *Implementation (Claude):*
  - **README:** five games, not three; Last Card's release line and tap-to-play; which games `seats.test.ts` covers
    and `chess-stats.test.ts`; the soak counts per game, player count and style; the game-version check in `test`.
    `package.json`'s description no longer says private.
  - **Rules for players**, checked against each game's rules: Mexican Train (a run stays on your own train, hand
    sizes, who starts, AI styles, changing players), Last Card (the release line, drawing when a card fits, the deal,
    awards, changing players, what a timeout does), Chess (a draw only after both have moved; *Accept draw* /
    *Decline*), Backgammon (the opening roll is thrown for you), Liar's Dice (who opens after going out, the highest
    bid, the settings' ranges).
  - **Decision records:** games-service renumbered its duplicate records (D-127b calendar versions, D-128b
    `localSeat`, D-129b pulldowns), and its statistics window and board pacing are D-140 and D-141; E-008, E-011,
    E-012, E-013, the README and code comments follow. E-020 says what *steady* does, E-024 names the first five Last
    Card awards, E-025 checks the underlines (not dots). A table at the top lists records that later ones changed.
  - Every game's version is set anew (a rules text or a comment changed in each folder).
- **E-028 · 2026-10-24 · Klaus** — Private repositories by name only (games-service D-200): the configuration comments
  that cited the cluster repository's baseline by its name say *the cluster repository* instead. Earlier records keep
  their wording as history.
- **E-029 · 2026-10-24 · Klaus** — Last Card draws only real cards (games-service D-202). *Why:* a security review
  found that a phone could send the board a card face with markup in it during a drag, and the card kit put a card's
  kind and colour into SVG without escaping, so script could run in the table's board page. Klaus: "Take special care
  about security concerns." *Implementation (Claude):* `cardFace` accepts only the deck's colours and kinds (and a known
  colour for a played wild); anything else is drawn as the back. The platform also passes only the sling's own fields
  of a gesture to the boards. Check: `tests/last-card.test.ts` draws hostile faces and finds the back, no markup.
- **E-030 · 2026-10-24 · Claude** — Last Card's browser check no longer depends on luck. Two release runs failed: once
  a card that didn't fit left the phone, once no person happened to draw all game. The first was the check's own
  finger: it pressed a card at its centre, which in a hand of overlapping cards can be the neighbour's, so the
  neighbour (which fitted) was played. The check now presses every card at a point no other card covers (as its tap
  already did, E-025), slings a card that doesn't fit only if it still doesn't a moment later, and draws once on purpose
  (the rules allow drawing when a card fits), so every run sees a drawn card come in.
- **E-031 · 2026-10-24 · Klaus** — Backgammon, from play at a table with a remote player:
  - **Board buttons:** the board redraws its buttons whenever the table answers a tap. The new view often arrived
    before the answer and was drawn with the buttons still disabled, so the board's Done stayed off after the last
    checker went off (the phone's was on), and a second Undo couldn't be tapped.
  - **Undo, all or none:** a per-player option. *All moves* (the default, as before) takes back every move of the
    turn, one at a time. *Off* takes Undo away, and the turn ends by itself once the dice are played.
  - **Roll for me:** a per-player option, off by default. It rolls as the turn begins, but not when the player could
    double first: that choice stays theirs.
  - **Where they are set:** both options are lobby settings (`undo`, `autoRoll`) that set the start for both players,
    and each player changes their own on the phone (*Your options*, intent `options`) at any time. Turning Undo off
    after the last move ends the turn; turning Roll for me on during your roll rolls. They are rules, not display
    preferences, so they live in the state and the log. The state carries them only when they differ from the
    defaults, so earlier logs keep their replay hash.
  - **The roll:** a roll tumbles for 1.3 s (it was 0.65 s, and its numbers showed before the animation started). Its
    numbers, the box's "Move: …", the phone's dice and the phone's move list show only when it lands, and while it
    tumbles there are always two dice, so a doublet isn't told early. A blocked turn now passes after 2.6 s.
  - **The double:** a remote player not prompted to take or pass could not be reproduced. A double from the local
    phone or the local board showed Take and Pass on the remote player's phone and remote board. It was checked
    with a cloud service, an invite and WebRTC.

  *Why:* Klaus played a match with one remote and one local player.
- **E-032 · 2026-10-25 · Klaus** — Backgammon after a match with a remote player on a hotspot:
  - **Undo is one setting for the match,** not each player's. Either player changes it on the phone (*Options*,
    intent `undoMode`) or in the board's settings window. Off: every turn ends by itself once its dice are played,
    and the next player's Roll for me rolls at once. The lobby setting sets the start. The E-031 `options` intent
    still takes a player's own undo, so logs from E-031 replay as they were played.
  - **Roll for me** stays each player's own. When they could double, it now rolls after 3 s ("autoroll" timer)
    instead of not at all, so the option works with the cube in the middle; a double in those 3 s stops it. The box
    and the phone say "Rolling for you in a moment".
  - **The dice flash at the end of a roll:** whichever came first at the end of the tumble, the move queue or the
    tumble's timer, could draw the real dice while the box was still "rolling", and the throw-in animation started
    again on them. The rolling class now follows the tumble wherever the dice are drawn. The browser check watches
    for real dice inside a rolling box.
  - **Hit targets:** the target ring of a move that hits was drawn under the opponent's checker, so it didn't show.
    The rings are now drawn above the checkers, and a hit's ring is red.

  *Why:* Klaus's screenshots from that match.
- **E-033 · 2026-10-26 · Klaus** — Backgammon, from a match the morning after E-032:
  - **Undo** is only in the board's settings window (and the lobby); `undoMode` is now a board intent, without which the
    E-032 switch there did nothing. The phone keeps only Roll for me, the player's
    own option. The lobby settings are labelled *Undo at the start* and *Roll for me at the start*, since the
    board's settings list them read-only during the match.
  - **Double:** when the cube can't be turned, the phone says why instead of greying the button out: the Crawford
    game, the cube on the other side, the cube at its top, or a dead cube. In Klaus's screenshot it was a dead cube:
    winning that game at 4 already won the match to 3.
  - **The hit marker** is a shape, not a colour: a larger ring, white and dashed on a dark edge, with crosshair
    ticks around the blot. Red was lost on a red player's checkers. The landing rings got a dark edge too.
  - **A roll waits for the moves before it:** the board plays an update's events in their order. A turn that ends
    by itself shows its last move first, then the next player's Roll for me roll tumbles; the turn timer's roll
    comes before its moves. Until its turn the roll shows blank dice, and the box says "Rolling…". The 3 s to
    double before an automatic roll stay.

## Backgammon: drag and drop, the cube to tap, a double withdrawn (27 Oct 2026)

- **E-034 · 2026-10-27 · Klaus** — Backgammon checkers can be dragged as well as tapped, and the cube tapped to double:
  - **Drag:** a checker that may move follows the finger; its targets light up. Dropped on one, it moves from where it
    was dropped; dropped anywhere else, it slides back and a low two-note "not a good move" sound plays (`bg-bad`).
    Put back on its own point, it just slides back. A tap without moving stays the tap of before.
  - **Whose checkers:** the board's existing rule, now for drags too: the table's board moves only the checkers of
    the player at the table whose turn it is; a remote player's board only that player's, in their turn; an AI's
    never. The host refuses any other board intent anyway (games-service `controlSeats`).
  - **The cube:** while the player to roll may double, the cube on a board that may act for them is ringed in gold;
    a tap doubles at once, without the board's *Double to n?* second tap.
  - **Withdraw:** while the double waits for the answer, the doubler's phone offers *Withdraw the double*: back to the
    roll, the cube as it was. For a double by mistake, or a cube touched by someone else at the table. A deck intent
    only (not in `boardIntents`), so only the doubler can do it.
  *Why (Claude, implementation):* the drop finds the point under the finger beneath the carried checker
  (`elementsFromPoint`), and the board takes no text selection or touch panning, either of which cancelled a drag.
  Checked by `scripts/e2e/backgammon.py` (a bad drop slides back with the sound, a good one moves; the cube tapped
  and the double withdrawn) and the new `scripts/e2e/backgammon_seats.py` (a local player, a remote player through an
  invite, then an AI: which board drags whose checkers and taps the cube; it fails when the board's seat check is
  removed). A game needs a player at the table, so the AI plays the local player, not the remote one.

## Chess: drag and drop (27 Oct 2026)

- **E-035 · 2026-10-27 · Klaus** — Chess pieces can be dragged on the board as well as tapped, as Backgammon's
  checkers (E-034): a piece that may move follows the finger and its squares light up; dropped on one, it moves and
  settles from where it was let go (a pawn dropped on the last rank asks which piece, as a tap does); dropped anywhere
  else, it slides back with a low two-note "not a good move" sound (`ch-bad`). Only the pieces the board may already
  move by tapping: the player to move, when this board acts for them (`controlSeats`).
  *Why (Claude, implementation):* no platform helper for dragging. What the two games share is small (the pointer in
  the board's 1920 × 1080 coordinates, an 8 px threshold, the slide back), and a new `board-kit.js` export would
  need tables on the newest games-service before these games load there; each game keeps its own copy, a few lines.
  `scripts/e2e/chess.py` drags in White's turn (Black's pawn: nothing; a bishop to a blocked square: back, with the
  sound; to c4: moves) and Black's knight; both games' checks now require the bad-move sound.
- **E-035 (cont.) · 2026-10-27 · Klaus** — In both games, while a piece is carried its targets light up exactly as
  for a tap, and a dropped piece never jumps: it stays where it was let go until the table answers, then glides to
  its square (or back, if refused). Before, Backgammon redrew the checker on its point while the move was on its way
  and Chess slid it back first, so on a slow link it went back and then forward again.
  *Why (Claude, implementation):* the board draws a dropped piece at its drop position (`dropAt`) through every
  redraw until its move is shown, and the move's animation starts there. The browser checks hold the board's intents
  400 ms on the socket, as a slow link would, follow the dropped piece frame by frame and require that it only comes
  closer to where it ends and never shows where it started; both fail on the earlier boards. They also count the lit
  targets mid-drag.

## A cleanup pass over the whole repository (27 Oct 2026)

- **E-036 · 2026-10-27 · Claude** — Reuse and simplification without a change in behaviour:
  - **Rules:** Mexican Train and Last Card shuffle with the SDK's `shuffle` (`@game-table/sdk/cards`), the same
    Fisher–Yates with the same random numbers in the same order. Unused code is removed (Backgammon `CHECKERS` and
    `subText`, Chess `pieceColor`, `pieceType` and `TIME_CONTROLS`), and Backgammon copies its statistics in one place.
  - **Boards and phones:** the Backgammon, Chess and Liar's Dice phones no longer toast a refusal themselves; the
    phone page already does (games-service, "so games need not toast it themselves"), so it showed twice. Mexican
    Train rewrites its trains and its hub only when they change, which also stops its pulses restarting. Backgammon's
    cube placement is one branch.
  - **Checks:** the browser checks share `scripts/e2e/game_check.py` (the table's API, screenshots, phones, the phone
    layout rules, and E-035's drag checks); the unit tests share `playOut` in `tests/harness.ts`.
  *Why:* fewer copies to keep in step. *How it was checked:* seeded AI-only simulations of every game (each player
  count, 6 games) give the same final state hashes before and after; the unit tests and every browser check pass.
  Left for later, with the reason: caching a view per state (an AI in the same thread gets the shared object),
  Backgammon's search and Chess's engine (their tie-breaks decide the stand-in's moves), and platform helpers the
  review suggested (resolving an intent after its update, an idle tracker, a confirm dialog, `settings()` with the
  view), which need a games-service release first.

## Backgammon: an AI's roll with no move stays on the board (27 Oct 2026)

- **E-037 · 2026-10-27 · Klaus** — When an AI player rolls and no move is possible, its dice stay on the board until
  the turn passes by itself, as a person's do (2.6 s from the roll, of which 1.3 s the dice tumble). The AI no longer
  answers such a roll with *Done*: it answered within its thinking delay, so the throw was gone before it could be
  seen. The stand-in for an away player still ends such a turn after its 0.8 s, since its timer is part of the
  logs that replay.

## Backgammon: the AI's chances for the cube, calibrated (27 Oct 2026)

- **E-038 · 2026-10-27 · Klaus** — The AI's chances for its cube decisions are calibrated, so a game is no longer
  decided by a double offered and passed after a few rolls. *Why:* in AI-only matches to 15, 75 of 110 games
  (average) and 32 of 35 (strong) ended with a passed double, many after one or two rolls. The AI read its position
  scores as chances as they were, and they were far too sure: positions rated 75 % won 60 % in self-play, rated 85 %
  won 69 %, so the taker passed what it still won about 40 % of the time.
  *How (Claude):* the score is scaled by 0.4 before it becomes a chance (`CALIBRATION` in `ai.ts`), fitted by log-loss
  on 400 seeded self-play games (flat from 0.38 to 0.42); rated chances now match the wins (75 % → 74.5 %). In the same
  matches 40 % (average) and 28 % (strong) of the games end with a passed double, after a median of 18 and 50 rolls,
  and gammons happen. Moves are unchanged (the order of plays follows the plain score). A test plays every opening
  move and every reply: uncalibrated, 98 of those 315 positions were doubled and 40 passed; now none is doubled. A
  stronger engine as an extra AI level is being looked into separately.

## Backgammon: wildbg's AI players beside the game's own (27 Oct 2026)

- **E-039 · 2026-10-27 · Klaus** — Backgammon gets three more AI strengths from wildbg, the open-source neural-network
  engine by Carsten Wenderdel (https://github.com/carsten-wenderdel/wildbg), beside its own beginner, average and
  strong: *wildbg club* (its best play by the networks, with some noise), *wildbg expert* (its best play) and *wildbg
  master* (looks one roll ahead among its five best plays). The cube follows wildbg's money-game rule (Janowski, cube
  efficiency 2/3) with the match cases the own AI knows (a dead cube, a free drop). The AI options window shows the
  credit and licence (games-service D-224). The game's own AI stays: it is the stand-in and the out-of-time fallback.
  *Why:* the own AI is rule-conforming but weak; wildbg is stronger. In 400 single cubeless games each (points per game,
  gammons counting; about ±0.07): strong against average +0.13 (55 % of games), wildbg club against strong +0.24 (54 %),
  wildbg expert against strong +0.55 (64 %); in 60 matches to 7 with the cube, wildbg expert won 80 % against strong.
  In 120 games each, wildbg master scored +0.81 against strong (72 %) and +0.40 against wildbg expert (60 %): the
  strengths are in order, beginner < average < strong < wildbg club < wildbg expert < wildbg master.
  *How (Claude):* `games/backgammon/wildbg/` ports wildbg's Rust code (inputs, contact/race phases, evaluation, best
  play, cube) to TypeScript, under its MIT licence; the networks of its "nets" branch (CC0-1.0, about 0.75 MB each) are
  base64 modules made by `scripts/wildbg-nets.py`, loaded only when a wildbg level first plays. On 89 self-play
  positions the port's chances match wildbg's Rust engine to 3e-7 and its best plays in 265 of 267 cases (the other two
  are ties in a lost position); `tests/wildbg.test.ts` keeps reference values. A move takes about 2 ms (club, expert)
  and 0.3 s on average for master. `scripts/backgammon-tournament.ts` plays one level against another.

- **E-040 · 2026-10-27 · Klaus** — Chess's AI players can use an engine on the internet: a new AI option **Engine**
  offers the game's own engine (the default), Stockfish at stockfish.online, or the Lichess cloud. When the service
  doesn't answer within 10 s (less on a short clock), answers with an error, or with a move that isn't legal, the own
  engine moves at the Elo chosen. The notice under the AI options credits both services and their licences
  (games-service D-224).
  *Why:* stronger and more varied opponents without shipping an engine; the own engine keeps every game playable
  offline.
  *How (Claude):* `games/chess/online.ts` asks only from `ai()` (in the AI's worker), never from the rules: the move is
  logged, so games replay without the network. stockfish.online's free REST API (`/api/s/v2.php?fen=…&depth=…`, the
  move in `bestmove`) has its depth follow the Elo, 6 at 400 to 15 at 2200 (it refuses depths outside 6–15; even 6 plays well above
  400, so the Elo only makes Stockfish deeper). Lichess's
  `/api/cloud-eval` has evaluations only for positions players have analysed (mostly openings) and answers 404
  elsewhere, so the own engine plays most middlegames; Lichess's castling as king-takes-rook (e1h1) is read too. After
  a 429 the AI leaves that service alone for a minute, as Lichess asks. A service's move that would repeat the
  position a third time is left to the own engine, which knows the game's history; draw offers are always answered by
  the own engine. Checked against both services: stockfish.online's free queue answered in about 1 s at depth 6 and
  in 1–9 s at depth 15 (hence 10 s; it documents no quota, and says API keys will be required some day); its terms
  allow non-commercial use without attribution (the notice names them anyway); errors come as
  `{ success: false, error }`; Lichess writes castling as e1h1 and answers 404 for positions it hasn't analysed. The
  tests use a stand-in network with these answers.

- **E-041 · 2026-10-27 · Klaus** — An AI player's panel beside the chess board says which engine made its last move
  (Own engine, Stockfish or Lichess cloud) with the depth of its search; a game setting **Show the AI's evaluation of
  its moves** (off by default) adds the evaluation after the move, from White's side (+0.46, −1.20, #3, #−3).
  Stockfish's depth is the lower of what the Elo asks (6–15) and what the clock allows (about 1 s at depth 6, up to
  9 s at 15): a fast game gets a quicker, shallower Stockfish instead of one that runs out of time and falls back;
  with under 1.5 s to spend it isn't asked at all.
  *Why:* with E-040's fallback, the engine can change from move to move; players should see where a move came from.
  The evaluation is interesting but can distract, so it is opt-in.
  *How (Claude):* the AI puts `engine`, `depth` and `eval` in its move's payload; the rules keep them in
  `notes[seat]` only when `ctx.seats` says the seat is an AI player, checked field by field, so a person's payload
  can't fake a note; the move log replays them. The own engine's score becomes an evaluation by `ownEval`.

- **E-042 · 2026-10-27 · Klaus** — Lichess as an engine: the **Lichess cloud** AI also plays from Lichess's endgame
  tablebase, perfectly, once 7 pieces or fewer are left; the panel says **Lichess tablebase** for those moves.
  *Why:* Klaus asked to look at Lichess as an engine. What Lichess offers without an account: the cloud evaluations
  (E-040; about 320 million analysed positions, mostly openings) and the tablebase (`tablebase.lichess.org`, every
  position with up to 7 pieces, best move first, distance to mate up to 6 pieces). Not used: the opening explorer
  (`explorer.lichess.org`) now answers 401 without a login; `POST /api/challenge/ai` (Lichess's Stockfish, levels
  1–8, from any FEN) needs a personal OAuth token and starts a real game on that Lichess account for every move, which
  would fill the account with aborted games and isn't what the API is for; the external-engine API is for bringing
  one's own engine to Lichess, not for using Lichess's.
  *How (Claude):* `askOnline` sends Lichess requests with 7 pieces or fewer to the tablebase, otherwise to the cloud;
  both share the 429 back-off. The tablebase's `dtm` (plies, the side to move's) becomes a mate in moves from White's
  side; draws, cursed wins and blessed losses read 0.00; an unknown result, or none, leaves the move to the own engine.

- **E-043 · 2026-10-27 · Klaus** — Every AI move in the move lists (both panels on the board and the phones) carries a
  tag for the engine that made it: SF (Stockfish), LC (Lichess cloud), TB (Lichess tablebase), own (the game's
  engine); the full name shows on hover. A person's moves have none.
  *Why:* with E-040's fallback the engine changes from move to move; the panel line (E-041) shows only the last one.
  *How (Claude):* the rules keep `engines`, one entry per move beside `sans` (null for a person's move), from the same
  checked note as E-041; games from before have none and show no tags. The Game Viewer's move details name the engine.
- **E-044 · 2026-10-27 · Klaus** — Backgammon: while auto-roll (E-031) waits for the player's chance to double
  (E-032), the board's roll button says **Auto-Roll** instead of *Tap to roll*; a tap still rolls at once.
  *Why:* "Tap to roll" suggested the player had to roll although the dice roll by themselves.
- **E-045 · 2026-10-27 · Klaus** — Backgammon: any of the mover's checkers on the bar can be picked up, by tap or
  drag: the one nearest the finger, and all of them show they can move. A drag carries that checker, under the
  finger; a tap on the picked one puts it down, a tap on another picks that one.
  *Why:* a drag from the bar always carried the top checker, wherever the finger was, so it followed at a distance
  and the player couldn't choose which one to take.
  *How (Claude):* the board keeps the picked bar checker (`pickK`); the drag, the drop that holds the checker where it
  was let go (E-035) and the flight of a tapped move start from it. Points still give their top checker. Checked in
  the browser with three checkers on the bar: the bottom one follows the pointer exactly and is the one that moves.
- **E-046 · 2026-11-02 · Klaus** — Mexican Train: the seat plate of the player whose turn it is reads *Now playing*,
  not *Their turn*.
  *Why:* the board is shared, so *Their turn* on Klaus's own plate read as someone else's turn while his phone said
  "Now tap a train" (noticed while taking the website's screenshots, games-service D-262).
  *How (Claude):* the text in `plates()` in `games/mexican-train/board.js`; the plate's highlight is unchanged.
- **E-047 · 2026-11-02 · Klaus** — Backgammon's description says what the game has: AI players at six strengths,
  three of its own (beginner, average, strong) and three from wildbg (club, expert, master).
  *Why:* the macOS install test (games-service v2026.11.02.10) found the board's game text saying "three strengths"
  while the website says six; the description dates from before the wildbg strengths (E-039) were added.
  *How (Claude):* `description` in `games/backgammon/manifest.json`; the rules for players already listed all six.
- **E-048 · 2026-11-06 · Klaus** — Backgammon offers **twelve awards** with the platform's two pace awards (*Quick
  Draw*, *Deep Thinker*): "invent more Awards, so that we reach a total of 12, including the lobby awards". Four new
  ones beside the six of E-013 (*Hitman*, *Doublets*, *High Roller*, *Back from the Bar*, *Gammon Maker*,
  *Cube Handler*): *Brave Heart* (took the most doubles), *Dancing on the Bar* (most rolls without a move),
  *Boxcars* (rolled 6-6 the most) and *Big Win* (the most points won in one game, cube and gammon counted).
  As before, an award shows only when one player stands out. *Implementation (Claude):* three counters in each side's
  statistics (`takes`, `danced`, `boxcars`), optional so states saved before read them as 0; *Big Win* reads the
  match's game records. `tests/backgammon.test.ts` counts each and checks who gets the awards.
- **E-049 · 2026-11-09 · Klaus** — "Fix all fixable issues" of a code review, five in all:
  1. **Last Card** keeps every discard: the state's pile was cut to its last 60 cards, so cards were lost for the
     reshuffle (40 of 60 simulated AI games ended with fewer than 108). Only the view caps the pile (`PILE_SHOWN`).
  2. **Chess**: an AI answers a draw offer by how *it* stands. The search scores for the side to move, so an offer on
     the other player's turn was judged from the wrong side (it accepted a queen up).
  3. **Backgammon**: Undo takes back the move's hits and entries in the statistics as well (they inflated *Hitman*
     and *Back from the Bar* when a player hit, undid and hit again). E-048's counters count on rolls and takes, not
     moves, and stay.
  4. **Chess**: a falling flag follows FIDE 6.9 instead of E-006's "a side that can't mate": the other side wins
     unless no series of legal moves could mate. As a practical reading it cannot mate only with a lone king; with
     K+one minor piece against a bare king; or with K+bishops all on one square colour against a bare king or a king
     with only bishops on that same colour. So K+B v K+R now wins for the bishop (the rook can block its own king),
     and two bishops on one colour against a bare king are a draw.
  5. **Backgammon**: Roll for me (E-031) rolls after the doubler withdraws a double (E-034) and after the turn timer
     took a double for the slow player, as it did after a take on the phone (with the pause of E-032 while the
     player could still double).
  *Why:* bugs found by the review; (1) and (2) confirmed by running the code.
  *How (Claude):* (1) `play` in `games/last-card/rules.ts` no longer slices `discard`. (2) The AI's draw answer turns
  the search score to its own colour. (3) Each undo record keeps the mover's `hits` and `entered` before the move
  (optional, so states saved before still undo, without restoring them). (4) `Position.hasMatingMaterial` in
  `games/chess/chess.ts`; the rules for players say it. (5) `autoRoll` after `withdraw` and in `autoStep`'s take.
  Tests: the card total stays 108 after every move of 40 AI games; an offer on the opponent's turn either way; the
  flag in eleven endings; hit, undo, hit again; both auto-rolls.
- **E-050 · 2026-11-23 · Klaus** — Last Card's phone shows the **hand right under the buttons**, not at the bottom of
  the screen. *Why:* Klaus: "show the hand closer to the top to reduce the distance for pushing a card." The hand was
  at the bottom (E-024), a long push to the release line. The order is now status, release line, buttons (still right
  under the status, E-024), hand, then the free space; with many cards the rows grow down into it.
  *Implementation (Claude):* the order in `deck.js`. Check: `scripts/e2e/last_card.py` (the hand is within 45 px of
  the buttons).
- **E-051 · 2026-11-23 · Klaus** — **Chess: four more awards, twelve in all**, so the end of a game shows at least
  two full rows (eight). "I would like to see at least 8 awards for every game, two full rows. The four ideas increase
  the likelihood that that happens, it's not a guarantee. But OK, lets do these extra awards and see how it is
  working." Chess had eight awards (E-012), but a game shows only those one side holds alone, three to seven.
  - 🏰 **Castle Keeper**: castled first (or alone). 🐴 **Fork Master**: gave check with a knight most often (a knight's
    check can't be blocked). 🛡️ **Last Pawn Standing**: the most pawns still on the board at the end. ♛ **Queen's
    Gambit**: moved a queen most often (a promoted one counts from its promotion).
  - **Measured** on twelve games of the own engine against itself (600 to 1700 Elo): before, 6.2 awards a game (5 at
    the least); now 8.7 (8 at the least), every game two full rows. Games of people add the platform's *Quick Draw*
    and *Deep Thinker*. Short games (a quick mate) can still show fewer: few things happened.
  *Implementation (Claude):* `castledAt`, `knightChecks`, `queenMoves`, `pawnsLeft` in `chessStats()`
  (`games/chess/stats.ts`). Checks: `tests/chess-stats.test.ts`, `tests/chess.test.ts`.
- **E-052 · 2026-11-24 · Klaus** — **Backgammon's settings item belongs to its running board** (games-service D-326,
  "do this optimization, but for all games for consistency"). *Undo (both players)* moves from the module's exported
  `settings()` to the object `mount` returns, and the file-level `live` goes. The item names its manifest setting
  (`setting: "undo"`), so the locked *Undo at the start* row is not shown beside it, and a change is kept for the
  next match (`remember`, games-service D-325). A table with a games-service from before D-326 shows no Undo item
  during the match (the setting before the start is unchanged). Check: `scripts/e2e/backgammon.py`.
- **E-053 · 2026-11-28 · Klaus** — **Last Card's cards turn with the board and towards their player.** "When the board
  is rotated, only the Lobby button rotates. We should also rotate the orientation of the cards", and "a card a player
  plays should be oriented towards that player; right now it is always oriented towards south."
  - A card on the discard pile faces the player who played it (their seat's angle, plus the small random angle it
    landed at), in flight as well as on the pile. The first card of a round, and a card whose player has left, face
    the way the board faces (`info.rotation`).
  - The draw pile and its count turn with the board, and drawn cards start from it at that angle.
  *Implementation (Claude):* `facing(seat)` in `games/last-card/board.js`; the pile already keeps each card's seat.
- **E-054 · 2026-11-28 · Klaus** — **Liar's Dice: Next round on the board after a call, and a longer look at the
  dice.** "After a call to liar and the result is shown, we wait for a timeout to proceed. We should have a button on
  the board to trigger the advance. There should be an indicator about the remaining time if there is an
  auto-advance." "The default for seconds to show the dice after a call should be 20 seconds. When 0 is entered we
  have no limit and the advance button has to be used."
  - The board shows **Next round** during the reveal where it has board control (the table's board; a remote board
    with control), and, when the wait has a limit, a bar running down with "Next round in N s".
  - *Seconds to show the dice after a call*: default 20 (was 6), 0 to 60 in steps of 5; **0 = until Next round**.
  - No limit is the same timer, set to the longest a timer can wait (about 24 days), so Next round is the platform's
    skip of a listed timer (`skipTimers: ["next"]`, games-service D-136) and replays need nothing new.
  *Implementation (Claude):* `HOLD_MS` and the reveal timer in `games/liars-dice/rules.ts`, `.ld-next` in
  `board.js`/`board.css`. Checks: `tests/liars-dice.test.ts`, `tests/host.test.ts`.
- **E-055 · 2026-11-29 · Klaus** — **Mexican Train: the Mexican train's label fits its words and never hides a
  number.** Klaus's photo of a game: "the words 'Mexican train' during gameplay don't fit into the frame it is
  supposed to use", and the label lay over a neighbouring train's open end.
  - The pill was a fixed 148 units wide for words whose width depends on the board's font (wider on Linux); it is
    now measured on the page and fitted to them, with room at both ends.
  - The label is drawn before the trains' open ends and markers, so a number lies on top of it, never under it.
  *Implementation (Claude):* `fitLabels()` and the label loop in `games/mexican-train/board.js`.

## Skat: the German card game by tournament rules (29 Nov 2026)

- **E-056 · 2026-11-29 · Klaus** — **A new game, Skat, by tournament rules.** Klaus: "I am considering a new game to
  be added to the extra games: the german Skat … three player game … german card layout … card fling from the deck to
  the board when appropriate … tournament rules", and later "we can start with that card set, and have Higgsfield draw
  something that more closely resembles the Berlin pattern. We can have a game setting to switch between the card
  designs … We like classic look, but since this is not a functional difference, it can be a setting." Further: "Make
  sure that we have tests implemented. If needed we can also have internal testing of the AI engines", "We want to be
  able to set the seed and generate new seeds in the settings, just like we do for other games", and "We also want to
  take care of the orientation, as we do in other games, such as Last Card."
  - **Rules: the ISkO** (International Skat Order). 32 cards; three players, or four with the **dealer sitting out**
    each hand (tournament practice); dealt 3, skat, 4, 3; play and the deal go clockwise (south, west, north, east).
    Bidding middlehand to forehand, then rearhand to the winner, on the bid values made from the game values (18 …
    264, Null's 23, 35, 46, 59); nobody bids: forehand may play at 18, else the hand is **passed in** and counts as a
    hand of the list (**no Ramsch**). The declarer takes the skat and puts two cards away, or plays Hand; Suit (12, 11,
    10, 9), Grand (24), Null (23, Hand 35, Ouvert 46, Ouvert Hand 59). Schneider and Schwarz may be announced only in
    Hand games; a Suit or Grand Ouvert is a Hand game with Schwarz announced. Level = 1 + matadors (with/without, the
    skat counting) + Hand + Schneider + announced + Schwarz + announced + Ouvert; the skat's points are the
    declarer's. **Overbid**: lost, at the smallest multiple of the base value that reaches the bid. A Null worth less
    than the bid is refused when announced. Null ends at the declarer's first trick.
  - **Scoring: Seeger-Fabian.** Won: +(value + 50); lost: −(2 × value + 50) and every other player at the table +40,
    at four +30 (the dealer who sat out too: "the other players", as the ISkO's list has it). The match is a fixed
    number of hands: setting *Hands to play* 12, 18, 24 or 36 (default 12; tournament lists are 36 with three, 48 with
    four). The list (Spielliste) shows every hand; the end has the list, `isOver`'s table and 14 awards.
  - **Not in this release: Kontra and Re** (a possible later setting). No Bock rounds.
  - **Settings**: *Hands to play*; *Seconds per turn* (0 = no limit, default; out of time, the table moves as the AI
    would); *Seed for the deals* (0–999999, `random: true`: a new seed for every game, typed in to play the same deals
    again). The deals come from `createRng(seed)`, one shuffle per hand in order, so the same seed gives the same
    cards hand after hand whatever is bid or played; `ctx.random` is left for everything else. The seed shows in the
    board's settings during the game, under the final list and in the summary.
  - **Looks are prefs** of the board's settings, read by the phones: *Card design* **Berlin pattern** (default) or
    English pattern; *Suit colours* **Classic** (default) or Tournament (clubs black, spades green `#1E8C3C`, hearts
    red `#F44336`, diamonds orange `#F58C00`, the same in both designs); *Card back* **Classic** (default, a blue
    ornamental lattice) or an ornament round the S mark.
  - **Card art.** English pattern: Dmitry Fomin's deck on Wikimedia Commons (**CC0**), as split into the 32 Skat cards
    by skaat-deck (MIT, notice kept), made small and with the suit marks recoloured by `scripts/skat-cards.py`. Berlin
    pattern: the English number cards and aces with twelve court cards (B, D, K) and both backs made for Game Table in
    2026 with Higgsfield (GPT Image) from text descriptions, finished by Claude (mirroring, indices), under this
    repository's licence; the S mark is Skylar Technology's trademark, used with permission and not under the
    repository's licence. Sources and licences: `games/skat/assets/cards/README.md`. Never XSkat's or KDE's cards
    (GPL), nor images from screenshots. A bundle allows six folder levels, so variants sit beside their design
    (`english-tournament/`, `berlin-tournament/`), not inside it.
  - **Board.** Seat plates with role and Seeger-Fabian total (a *Declarer* badge, *Winner* at the end); bidding bubbles
    at the players; the skat face down in the middle; the trick in the middle; tricks won as small stacks by the
    plates; the skat by the declarer during play; an Ouvert hand open by its plate; a corner panel (hand, dealer,
    bidding, game, bid, trick); after each hand the result (game, matadors, level, card points, the list's points, the
    skat face up, totals) with a bar and **Next hand** (`skipTimers: ["next"]`, E-054's way; 30 s otherwise); the whole
    list at the end. **Orientation, as Last Card's E-053:** every card faces the player it belongs to (in the trick,
    in flight, in a stack, an Ouvert hand), with the board's facing when its seat has no place; everything shared (the
    skat, the corner panel, the result and the list) turns with the board (`info.rotation`).
  - **Phone.** The hand sorted (jacks and suits while bidding, trumps first once the game is known, Null by suit);
    Bid (− / + for a higher value), Yes, Pass, Play at 18; Take the skat / Play Hand; tap two cards to put away, a game
    and its options, Announce; cards played with the sling (or let go above the line), cards that may not be played
    bounce back with the reason ("Follow suit: play a trump").
  - **AI, phase 1: a heuristic player** (`games/skat/ai/agent.ts`, reading only the seat's view): hand strength per
    game (jacks, trump length, aces and guarded tens, voids), Null safety, bids up to the best game it expects to win
    with its matadors, Hand when strong enough, after the skat the best game and two cards to put away from all 66
    pairs (never a jack in Suit or Grand), and rules of thumb in play (draw trumps, cash sure winners, smear to the
    partner, play under in Null). It sits behind an `Agent` interface (`AGENTS`), so a stronger player can be added
    as another style: planned **PIMC** (Perfect-Information Monte Carlo) with a double-dummy solver ported from
    hsperr/skat-dds (MIT). ISS game logs carry no licence: they may be used for testing only, never shipped.
  - **Benchmark** (`scripts/skat-bench.ts`, an agent per seat, rotated; not in CI): 2,000 hands, three heuristic
    players: 5.3 % passed in, the declarer won 80.9 % (Suit 79 %, Suit Hand 91 %, Grand 67 %; Null rare, 5 games),
    average bid 22.8, about 20 list points per player and hand; under 0.5 ms per decision (announcing, the slowest).
  *Implementation (Claude):* `games/skat/` (`skat.ts` the pure card logic, `rules.ts`, `ai/agent.ts`, `board.js`,
  `deck.js`, `assets/cards.js`). Checks: `tests/skat.test.ts` (bid values, game values, overbid, Seeger-Fabian at
  three and four, tricks in Suit, Grand and Null, following suit, passed in, the dealer sitting out, Null Ouvert,
  refused moves leaving the state unchanged, private views, the seed, whole games replaying exactly),
  `tests/skat-ai.test.ts` (only legal moves in every phase over many deals, view-only and deterministic, choices for
  clear hands), `tests/host.test.ts` (the settings' ranges), `scripts/e2e/skat.py` (board, two phones and an AI:
  bidding, the skat, announcing from a 320 × 568 phone, slung cards, a bounce, Next hand, a trick from three edges,
  the board turned, the looks).

## Skat: a strong AI player (29 Nov 2026)

- **E-057 · 2026-11-29 · Klaus** — **A stronger Skat AI, by Perfect-Information Monte Carlo.** Klaus: "start on the
  stronger Skat AI". It is E-056's planned second phase, the technique of the Skat research bots (Kermit: Buro, Long,
  Furtak, Sturtevant, IJCAI 2009).
  - **AI option** *Play style* (`ai.options` `style`): **Strong** (default) or **Basic** (E-056's heuristic player,
    unchanged). The AI runs in a worker thread (`ai.worker`, `timeoutSeconds` 20) so a search never holds the table;
    `aiFallback` (the board's *Play now*) and a phone's turn running out (*Seconds per turn*) play the basic player's
    move, which is instant.
  - **Double-dummy solver** (`games/skat/ai/dds.ts`): a TypeScript port of **skatdds** by Henning Sperr
    (https://github.com/hsperr/skat-dds, MIT; its copyright and permission notice are in the file's header, and its
    reference positions in `tests/data/skat-dds-reference.json`). Its design is kept: 32-bit card masks renumbered per
    game, fail-soft alpha-beta with null-window (PVS) searches, threshold questions (≥ 61, ≥ 90, all tricks, Null's no
    trick) instead of exact values, equal cards searched once, a transposition table with a normalized key, sure-point
    and trump-run bounds, quasi-symmetry bounds, move ordering with a history heuristic, lean search of the last three
    tricks. Changed: two 32-bit lanes for the 64-bit keys, an optional node limit, no threads. It gives skatdds'
    answers on all 300 of its reference positions and matches plain minimax on random endgames.
  - **Card play** (`games/skat/ai/pimc.ts`): for each card it deals the unseen cards many times, consistent with the
    view — cards played, suits (or trumps) a player failed to follow, the skat when the seat put it away, an Ouvert
    hand — and weights the deals by the bidding (a declarer's announced game should reach the bid with the matadors of
    its twelve cards; a Suit declarer rarely has three trumps or fewer; a defender who bid had a hand worth about it),
    keeping 1 in 3 by weight. Each deal is solved for every legal card; the card with the best total wins: 1 for
    reaching the contract's target (61, 90 with Schneider announced, every trick with Schwarz or Ouvert, no trick in
    Null) plus 0.15 each for ≥ 90 and ≥ 31 (Schneider either way); defenders the opposite. Ties go to the basic
    player's card (it smears, ducks and cashes sensibly when every card scores the same).
  - **Bidding, Hand or skat, game and discard**: a hand is valued by playing its best two trump games (with the skat
    dealt, two cards put away by a quick rule), the best as Hand, and Null when its risk is low, double-dummy on 16
    deals of the 22 unseen cards; the player bids up to the highest value whose game's expected Seeger-Fabian score
    (won + value + 50, lost − 2 × value − 50, an overbid lost at the next multiple) is at least −70 (tuned with the
    benchmark: −45 to −110 tried, −60 to −80 best; double-dummy values the declarer's chances low).
    Hand when it is expected to score 8 more than taking the skat. After taking the skat: two discards for each of the
    three best games on 3 deals, the best two on 10; Null and Null Ouvert (open only at ≥ 90 %); Schneider counts when
    the deal reaches 90. Hand games: Schneider or Schwarz announced, or Ouvert, only when ≥ 90 % (Ouvert 97 %) of the
    deals reach it.
  - **Determinism and time**: no clock and no `Math.random`. Card play and announcing draw from the AI's
    `ctx.random()`; a hand's bidding value draws from a stream seeded by the hand and its position (so every bid of
    that hand sees the same value; it is cached), both functions of the view. Work is bounded by fixed counts, never
    by time: deals per card decision by cards in hand (12 with ten cards, 14, 16, 22, 28, 32, then 40), node limits
    per solve (250,000 in play, a deal over it left out; 60,000 when valuing, counting half), the table cleared at the
    start of each decision.
  - **Benchmark** (`scripts/skat-bench.ts`, now duplicate style: each list of 36 hands is played in all three rotations
    of the agents over the same deals; parallel jobs; on the development machine, 4 cores, Xeon 2.1 GHz, 4 jobs at
    once), seed 5, 2,160 hands each:

    | Seating | Agent | SF per hand | Declares | Won | Avg bid |
    |---|---|---:|---:|---:|---:|
    | 1 strong, 2 basic | strong | **26.8** | 34.5 % | 84.0 % | 21.9 |
    | | basic | 16.2 | 30.8 % | 74.0 % | 23.5 |
    | 2 strong, 1 basic | strong | **25.6** | 33.8 % | 83.3 % | 22.5 |
    | | basic | 10.7 | 30.4 % | 67.1 % | 24.0 |

    Passed in 3.8 % and 2.1 % (three basic players: 5.3 %, E-056). Strong as declarer (1 strong): Suit 553 games
    83.5 % won, Suit Hand 94 83.0 %, Grand 68 95.6 %, Null 25 64.0 %, a few Null Ouvert, Grand Hand, Null Hand all won;
    basic beside it: Suit 72.0 %, Suit Hand 85.3 %, Grand 64.2 %. Time per strong decision (ms, mean / p95 / max):
    bidding 82 / 433 / 1113, announcing 275 / 572 / 1056, card play 46 / 302 / 1727 (2 strong: 36 / 283 / 877,
    249 / 491 / 755, 41 / 272 / 1258). The table PC (Ryzen 5 3501U) should be in the same range; the worker keeps the
    board responsive either way.
  - **Not done**: no comparison with ISS logs or SkatZero (no time; ISS logs would be for local evaluation only, never
    committed). Known weaknesses: PIMC's strategy fusion (it assumes it will know the hidden cards later), the bidding
    value ignores the other players' bids, plain Null is valued as if open (double-dummy) and loses more than it
    should (64 % won), a Hand game's skat is not inferred from the defenders' bids.
  *Implementation (Claude):* `games/skat/ai/dds.ts`, `games/skat/ai/pimc.ts` (`TUNING` holds the knobs), `AGENTS`
  in `ai/agent.ts` (`basic`, `strong`), `ai`/`aiFallback` in `rules.ts`, the manifest's `ai` block,
  `scripts/skat-bench.ts` (`SKAT_TUNING='{…}'` tries other knobs). Checks: `tests/skat-dds.test.ts` (minimax on 180
  endgames of all six games, also mid-trick and the tricks objective; skatdds' reference answers; a hand-checked
  endgame), `tests/skat-ai.test.ts` (the strong player's moves always accepted, beside basic, at three and four;
  view-only and deterministic; drawing the last trump before cashing; smearing the ten on the partner's ace; playing
  under in Null; bidding; a smoke run of the benchmark), `scripts/e2e/skat.py` (with a strong AI player).
- **E-058 · 2026-11-29 · Klaus** — **Skat: an AI that thinks longer shows it.** Klaus, on the strong AI's thinking time:
  "I think 15 sec are ok, but we would need a progress indicator or other activity signal." When the platform reports
  an AI player thinking for more than a moment (`info.aiThinking`, after 0.8 s), its seat plate shows "Thinking" with
  moving dots and a thin bar that fills toward the time the table waits for it (the manifest's 20 s, so a 15 s
  decision ends before the pause). Both run in CSS from the start time, so redrawing the plate does not restart them.
  *Implementation (Claude):* `thinkingBar()` in `games/skat/board.js`, `.sk-think` in `board.css`.
- **E-059 · 2026-11-29 · Klaus** — **The soak leaves out the online chess engines, and every job has a timeout.** Skat's
  release (#128) waited on a `test` job whose soak (`npm run soak -- 200`) ran for an hour until it was cancelled;
  earlier soaks took 11, 26, 43 and 83 minutes. Not Skat: the soak plays every value of a game's first AI option, and
  for Chess that is the engine, including *Stockfish (stockfish.online)* and *Lichess cloud*. Each of their moves asks
  a free public service (and waits up to 10 s for it), so 200 games leaned on those services and took as long as
  they did. Cluster asked for a fast, named failure, and Klaus "for timeouts on the tests".
  - The soak plays only offline styles (`scripts/soak-styles.ts`); `SOAK_ONLINE=1` brings the online ones back for a
    deliberate run. Without them a whole `soak 200` takes about 13 minutes, nearly all of it Chess's own engine.
  - It says each configuration (game, player count, styles) as it starts, so a run cut off names where it was, and
    fails a configuration by name, with its seed, that takes longer than `SOAK_GAME_S` (10 s) per game.
  - `timeout-minutes` on every job and on the long steps of `checks.yml`: `test` 40 (soak step 25), `e2e` 40
    (run-all 30), `codeql-scan` 20, `codeql` 10, from their normal 11–16, 7–18, 1 and 0 minutes.
  Check: `tests/soak-styles.test.ts`.
  - **The soak and the strong AI (E-057, E-059):** two strong players take about 20 s a game, so 200 soak games each
    for 3 and 4 players would run for hours. The soak plays basic players in every game and the strong one in a few
    (`soakRuns()`: 1 in 50, at least one, as for Chess's club levels), with six times the time budget per game.
- **E-060 · 2026-11-29 · Klaus** — **Skat: a short game of 3 hands.** Klaus, through Cluster: Skat "should allow a short
  game of 3 hands", selectable when the game is chosen. *Hands to play* offers 3 beside 12, 18, 24 and 36; the
  default stays 12. Nothing else changes: the list, the scoring and the board's "Hand 1 of 3" follow the setting.
  With four players, three hands means one player doesn't deal. Check: `tests/skat.test.ts` (a 3-hand game with
  three and four players ends after three hands and replays).
- **E-061 · 2026-11-29 · Klaus** — **Skat: larger cards on the board, and the trick stacks in the same size.** "The cards
  on the board can be larger … and the stack of cards for the player should have the same size cards." The trick's
  cards grow from 120 × 180 to 160 × 240 and lie 125 from the middle (was 92); a player's won tricks are a stack of
  the same cards beside the plate (was 54 × 81), drawn into the board so they stay whole; the skat by the declarer
  moves to the other side of the plate so the two stacks don't meet. Check: `scripts/e2e/skat.py`.
- **E-062 · 2026-11-29 · Klaus** — **Skat: sound effects.** "We also need sound effects." Made with Web Audio when they
  play, like Last Card's (E-023): no files, no music, through the platform's sound setting and volume. The deal (a
  riffle and three slides), a bid or "yes" (a knock) and a pass (a lower one), the announced game (a rising chime,
  fuller for a Grand), a card thrown and landing in the trick, the trick swept to its winner, the hand won or lost
  (a rising or falling phrase), a hand passed in (two soft notes), and the end of the list (a short fanfare).
  *Implementation (Claude):* `games/skat/assets/sounds.js`, played from the board's events. Check:
  `scripts/e2e/skat.py` asserts the board played them.

## Skat: the phone's hand, the board from four sides, the pause after a hand (30 Nov 2026)

- **E-063 · 2026-11-30 · Klaus** — **Skat: larger cards on phone and board, the board played from all four edges, 1 to
  36 hands, and a pause after each hand that can be stopped.** Klaus's requests, through the coordinating session:
  1. *Phone:* "the cards on the deck (phone) are too small. Come up with another arrangement … on a comparatively small
     phone, an iPhone X. I think we can place at least three rows, perhaps even four, and make the cards larger. You can
     calculate the maximum number of cards that can be in someone's hand."
  2. *Board cards:* "I think the cards on the Board can be even larger than they are right now".
  3. *Corner panel:* "The announcer area on the board can also be larger, with larger font. It is OK to overlap with the
     Skat."
  4. *Facing:* "we should offer all four directions, similar to the traders game. We do not need to rotate or orient the
     cards that are on the board, they should be readable regardless. But all text should rotate. We can … keep the
     announcer/status area in one spot and just rotate the text orientation. The Lobby button can also stay where it is
     and just rotate. Make sure that there is no overlap with the direction buttons".
  5. *Hands to play:* 1 ("more for testing"), 3, 6, 12, 18, 24, 36; default 3.
  6. *Next hand:* a setting for the delay before the next hand, 0 = wait for Next hand, default as before (30 s), and on
     the board's result **Pause**, then **Resume**, with **Next hand** working right away.
  7. *The skat by the declarer:* "the Skat could be placed for East and West between the player card and the stack in
     the middle to avoid overlap with the announcer area. The Skat can be placed for South and North as it is."
  8. *Card back:* the option "Ornament with S" reads **Skylar Technology**.
  9. *Stacks:* "The number showing how many cards are in a stack should not be in the middle of the card's back, as the
     Skylar logo is not visible. Show it larger and between the middle and the top. You should also spread the cards
     like a fan or a random stack so that there is a visual clue about the number of cards — there is enough room. But
     make sure it is still a stack."
  10. *A back changed mid-game:* "when I am flinging a card, and the card back is partially visible, make sure to use
      the selected back. I changed the back in the middle of the game, the stacks are correct, but the partially visible
      card uses the previous back."
  11. *Continuity:* "When a card is played, it slides from the player to the middle. But then it snaps to a predefined
      position. … I suggest to have an area where the card can land, with variety and not always the same, and with
      overlap of the three cards once all are played. But the cards should not snap to a place. When the cards go to the
      stack we also want continuity."

  What changed:
  - **The phone's hand is a grid** of up to four rows under the buttons, in the hand's order (as sorted before), filling
    the space down to the bottom. *The arithmetic:* a hand holds at most **12** cards (the declarer with the skat, before
    putting two away), else 10, fewer as the tricks go; the dealer who sits out holds none. An iPhone X is 375 × 812 CSS
    pixels, about 375 × 635 with Safari's bars; the game gets that height less the platform's tab bar (100dvh − 96 px,
    about 540), and the status card, the release line and the buttons take 130 px (playing) to 290 px (announcing:
    six games, the options, Announce), leaving about 410 to 250 px for the hand, 359 px wide. A card is 2 : 3 (h =
    1.5 w); its index (rank over suit) sits in the top-left corner, about a fifth of the width and a quarter of the
    height. In a row of k cards each shows at least 74 % of its width beside the next (a slight overlap that never
    reaches the index): w ≤ W / (1 + 0.74 (k − 1)), so 4 in a row are 109 px wide at 375, 3 are 141, while 5 would be
    88 and today's single row of 10 is 64 × 96. Rows stand apart when they fit and overlap only when they must, each
    then showing at least 36 % of its height (the index and more): w ≤ H / (1.5 (1 + 0.36 (r − 1))) for r rows. The
    phone takes whichever of 1 to 4 rows gives the widest card (at most 132 px wide on large phones), the first rows
    taking the extra cards (10 → 4, 3, 3). Measured in the browser check: 375 × 635, ten cards in three rows 107 px
    wide while bidding (123 px without buttons), twelve while announcing 91 px; 375 × 812, 132 px (the cap); 320 × 568,
    ten 90–102 px, twelve while announcing 65 px (three rows of four under the game buttons). The sling and tapping two
    cards to put away work as before; a card that may be played lifts 10 px, a card marked to put away lifts and glows
    red.
  - **The board's cards are 232 × 348** (were 160 × 240): the largest at which a trick card from the north and one from
    the south lie between the north and south plates (with a badge on each), the stacks of tricks (the same size,
    E-061) beside the plates, and the skat by the declarer clear of the trick, the plates, the corner panel and the
    platform's corner arrows and buttons, in every facing.
  - **The corner panel** is a square, 360 × 360, in the board's top-left corner (108 px from the left, clear of the
    corner arrow; 14 px from the top), text 28 px (was 21), the hand's number 38 px. It stays in its place; its text
    turns about the square's centre to the board's facing.
  - **Facing any edge** (manifest `facing: "any"`, games-service D-227): the platform's corner arrows stay during the
    game and turn it; there is no turn button, and the Lobby button sits beside its corner (the platform's). Cards keep
    facing their players (E-056); the text turns to the board's facing (`info.frontEdge`): the corner panel, the result
    and the list in the middle (now at most 760 × 770, so turned sideways they still cover no plate), the bidding
    bubbles and the "Skat" and "Ouvert" labels. The seat plates are the platform's and face their players. The count on
    a stack faces its player like the stack (request 9 places it on the pile); Klaus, 30 Nov: "The stack size number
    can face the player regardless of orientation".
  - **The skat by the declarer:** beside a north or south plate as before (the other side from the tricks); by an east
    or west plate between the plate and the trick, clear of the corner panel.
  - **Stacks** hold one card per trick (up to ten), each a few pixels off and a few degrees askew, fixed by the seat and
    the trick's number, so the pile shows its size and looks the same on every redraw; the count, larger (40 px), sits
    between the middle and the top of the pile, clear of the back's medallion.
  - **Continuity:** a played card lands on a spot of its own: toward its player, up to 22 px to either side, 15 px nearer
    or farther and 9° askew, from a hash of the card and the hand's number (the same on every board and redraw), so a
    trick's three cards overlap like cards thrown on a table. The flight ends exactly there and the trick is drawn
    there. The snap Klaus saw came from the trick's turning point, still that of the 120 × 180 cards of E-056 after
    E-061 made them larger; it is now the card's centre, as in the flight. A finished trick's cards fly from where they
    lie to where the trick lies on the winner's pile, and the pile counts the trick once it has arrived. (The cards fly
    face up and the pile shows backs, as before.)
  - **The back mid-game:** the sling keeps what it drew while the card stays the same, so the board marks the cards it
    hands the sling and draws them again when the look changes: a card held at a player's edge, or in flight, takes the
    new back or design at once, without stopping its motion.
  - **Settings:** *Hands to play* 1, 3, 6, 12, 18, 24 or 36, default **3** (E-060's default was 12); *Seconds before the
    next hand* 0–120 in steps of 5, default 30 (today's), 0 = until Next hand (E-054's way: the timer `next` holds
    `HOLD_MS`).
  - **Pause and Resume** are board intents (`boardIntents: ["pause", "resume"]`), sent with `ctx.act` for a player at
    the table (`info.controlSeats`; any seat of the game, the dealer sitting out too). Pause keeps the time left in the
    state (from `ctx.now()`) and re-arms `next` with `HOLD_MS`, so the board's Next hand (`skipTimers`) still deals at
    once; **Resume continues from the time left** (at least 5 s, so it never deals the instant it is tapped). Everything
    goes through the rules and ctx timers, so replays are exact; refused (no countdown, paused already, running) they
    leave the state as it was. With 0 there is no countdown and no Pause. A board without a person at the table (only
    remote and AI players) has no seat to act for, so it shows no Pause; Next hand works as before (`boardControl`).
  *Implementation (Claude):* `games/skat/` (`rules.ts` the setting, `countdown()`, `HOLD_MS`; `board.js`, `board.css`,
  `deck.js`, `deck.css`, `manifest.json`, `how-to-play.md`, `assets/cards.js`). Checks: `tests/skat.test.ts` (the
  settings and defaults, a 1-hand game ends and replays, pause/resume/next with the time left and replay, 0 = until
  Next hand, refused pause and resume), `tests/host.test.ts` (the settings' ranges), `scripts/e2e/skat.py` (the hand
  at 375 × 812, 375 × 635, 320 × 568 and 430 × 932 with 10 and 12 cards: every card inside the screen with its index
  uncovered, no sideways scrolling; the board in all four facings with nothing over the platform's buttons, the plates
  or the panel; a made-up mid-hand board with an east, west, north and south declarer in every facing, a badge on every
  plate and piles of 1, 3 and 10 tricks on both backs; Pause, Resume and Next hand; the back changed while a card is
  held at the edge; every played card drawn within 2.5 px of where its flight ended).

## Skat: an expert AI player (30 Nov 2026)

- **E-064 · 2026-11-30 · Klaus** — **Skat: an expert play style, the strong player thinking longer.** Klaus, on the
  strong AI's thinking time: "15 sec are ok, but we would need a progress indicator" (done, E-058), and then: "yes,
  build the expert style." *Play style* (`ai.options` `style`) offers **Expert** beside Strong and Basic; the default
  stays **Strong** (see below).
  - **What it is**: E-057's player with other knobs (`EXPERT` beside `TUNING` in `games/skat/ai/pimc.ts`;
    `pimcAgent(id, tuning)` makes both). Deals per card decision 36 with ten cards in hand, then 42, 48, 66, 84, 96
    and 120 (strong: 12 … 40), 4 drawn per deal kept before weighting by the bidding (3); 600,000 nodes per solve in
    play (250,000); 40 deals to value a hand (16) with its best three trump games (two), 28 to announce (10), 120,000
    nodes per solve there (60,000); after taking the skat three discards for each of the four best games on 6 deals,
    the best three on all (strong: two for three on 3, the best two). Same bidding threshold (−70) and Hand margin.
  - **Time, bounded by counts**: a node budget per decision keeps the worst case in reach: no further deal past
    12 million nodes in a card decision, and past 15 million when valuing a hand or announcing a solve not yet started
    counts half (strong: no budget, unchanged). Deterministic as before: no clock, the same view and random numbers
    give the same move; it runs in the worker thread.
  - **Calibration**: the solver does about 3 million nodes a second on both machines. Strong's slowest decision here
    (Xeon 2.1 GHz, one job) was 994 ms for 2.9 million nodes, on the game PC (Ryzen 5 3501U) 974 ms: the two are about
    as fast. The expert's slowest decision searched 13.9 million nodes: 4.7–5.2 s here with four benchmark jobs at
    once, so about **5 s on the game PC** (the table waits 20 s, E-058; Klaus accepts 15 s). Expert, mean / p95 / max
    in ms (1 expert, 2 strong, 4 jobs): bidding 301 / 1719 / 3957, announcing 1423 / 3085 / 4418, card play
    153 / 919 / 4715 (strong in the same run: 37 / 288 / 1089, 261 / 535 / 856, 43 / 271 / 1594). About 3 s of
    thinking per hand for one expert, so some 35 s more for a 12-hand game.
  - **Benchmark** (`scripts/skat-bench.ts`, duplicate style, lists of 36 in all three rotations, 4 jobs; it now also
    reports search nodes per decision):

    | Seating | Seed, hands | Agent | SF per hand | Declares | Won | Avg bid |
    |---|---|---|---:|---:|---:|---:|
    | 1 expert, 2 strong | 7, 1,080 | expert | **25.7** | 33.2 % | 82.5 % | 23.2 |
    | | | strong | 20.1 | 32.6 % | 77.1 % | 23.3 |
    | 2 expert, 1 strong | 7, 1,080 | expert | **23.8** | 33.1 % | 79.6 % | 23.3 |
    | | | strong | 20.1 | 32.4 % | 76.9 % | 23.4 |
    | 1 expert, 2 strong | 5, 432 | expert | **29.6** | 33.1 % | 88.8 % | 22.6 |
    | | | strong | 19.0 | 33.1 % | 77.6 % | 23.1 |

    Passed in 1.6 %, 1.4 % and 0.7 %. As declarer (1 expert, seed 7): expert Suit 235 games 78.7 % won, Suit Hand 53
    83.0 %, Grand 63 95.2 %; strong beside it Suit 76.0 %, Suit Hand 70.2 %, Grand 95.6 %. The expert wins more of
    the same games (it bids the same: the threshold is unchanged), so the gain is in the play and the choice of game
    and discard.
  - **Tried and left out**: a second stage that plays the two best cards out on as many fresh deals again when they
    are within a quarter of the deals of each other, and weighting deals down where a defender who passed at once
    would have had a hand worth bidding. On seed 5's 432 hands, expert − strong was +10.6 SF per hand without them,
    +6.6 with the second stage, +6.2 with both: no gain for the time, so neither is in.
  - **The default**: the expert is ahead in every run (+3.7 to +10.6 SF per hand) and its worst case (about 5 s on the
    game PC) is within the 10 s aimed at; Klaus, 30 Nov: "Strong is ok for
    default." Strong stays the default.
  - **The soak** (E-059): the expert plays one game per player count, beside basic and strong, with 15 times the
    time budget per game (`SLOWEST` in `scripts/soak-styles.ts`, the run's `budget` in `scripts/soak.ts`).
  *Implementation (Claude):* `EXPERT`, `pimcAgent`, `playBudget`/`bidBudget` and the other knobs in
  `games/skat/ai/pimc.ts`, `expert` in `AGENTS` (`ai/agent.ts`), the manifest's `ai` block, how-to-play's AI
  players, `SKAT_EXPERT='{…}'` and search nodes in `scripts/skat-bench.ts`. Checks: `tests/skat-ai.test.ts` (the
  expert's knobs are the strong ones or more; its moves always accepted in every phase beside strong and basic, at
  three and four; the same move for the same view and numbers; drawing the last trump; a used-up node budget; a smoke
  run of the benchmark), `tests/soak-styles.test.ts`.

## Skat: the skat's label, the words without a countdown (30 Nov 2026)

- **E-065 · 2026-11-30 · Klaus** — **Skat: the "Skat" label on the declarer's skat sits between the middle and the top
  of the two cards and faces the declarer; with no countdown the result says "Tap Next hand to go on".** Klaus: "the
  SKAT banner on the board should move to between the top and the middle of the card stack. It does not need to
  orient, and can always be pointing to the players side", and "The text "The next hand waits for the next hand"
  should be "Tap Next Hand to advance" or similar". The label, like a stack's count (E-063), no longer turns to the
  board's facing and leaves the back's medallion clear; a refused Pause without a countdown reads "No countdown to
  pause: tap Next hand to go on". *Implementation (Claude):* `games/skat/board.js`, `games/skat/rules.ts`;
  `tests/skat.test.ts`.
## Skat: hands to play at a table of four (30 Nov 2026)

- **E-066 · 2026-11-30 · Klaus** — **Skat: with four players the hands to play are a multiple of 4.** Klaus: "when there
  are four players, the number of hands to play should adjust to 1, 4, 8, 12 and keep the larger numbers, so that there
  are multiples of 4." The setting stays one list (1, 3, 6, 12, 18, 24, 36: multiples of 3, so that at a table of three
  everyone deals equally often); a setting's values can't depend on the number of players, so the rules round the
  choice up to a multiple of 4 when four play (`handsFor`): 1, 4, 8, 12, 20, 24, 36. One hand stays one (for trying
  things out); 18 becomes 20, the next multiple of 4. The lobby's labels say so ("3 (4 with four players)", and for 6
  and 18), with a hint under each choice. *Implementation (Claude):* `games/skat/rules.ts` (`handsFor`),
  `manifest.json` (labels, hints), `how-to-play.md`; `tests/skat.test.ts`.

## A simplify pass over the whole repository (30 Nov 2026)

- **E-067 · 2026-11-30 · Claude** — **Reuse, simplification and speed without a change in the rules or their State
  (old logs replay), after a review; one fix to the soak and one change of wording.**
  - **The soak played Chess at one level only.** It read the first AI option as the one to vary, and since E-040
    that is the engine, not the Elo: all 200 games ran at the default Elo 1200 (about 3.4 s a game, 11.5 of the soak's
    13.5 minutes), and none at the weak levels its header names. It now reads the `elo` option by its key: 200 games
    between Elo 400 and 600, and four between 1200 and 1600, as intended. A whole `soak 200` here went from 809 s to
    166 s (Chess 688 s → 58 s).
  - **On a pull request into main, the soak and the browser checks cover the games whose folder it changes**, or
    every game when it changes anything else besides documentation (`docs/`, Markdown at the top):
    `.github/scripts/changed-games.sh`, `SOAK_GAMES` for `scripts/soak.ts`, `E2E_GAMES` for `scripts/e2e/run-all.sh`.
    Pull requests into production, pushes, the weekly run and manual runs check every game, so nothing reaches a
    table unchecked. The e2e job keeps Playwright's browser in the Actions cache.
  - **Chess:** the engine's evaluation allocates nothing per position and its move ordering sorts in place (a stable
    insertion sort, the order `Array.prototype.sort` gave): the same moves, scores and node counts on fixed positions
    at a fixed node budget, about 30 % more nodes a second. The AI's fallback reuses the stand-in's engine (reset, as a
    new one) instead of allocating its tables on every call. The awards use the SDK's `mostAward` and `count`:
    **values now read "two queen moves", "eight pawns left"** (numbers to ten in words, as in every other game here)
    instead of "2 queen moves". `clockText` stays in both `rules.ts` and `assets/pieces.js` (the rules can't import a
    browser module: no types, and no module type on a table's data folder); a test holds the two equal, as one does
    Liar's Dice's `bidText` in `rules.ts` and `assets/dice.js`.
  - **Backgammon:** `plays()` walks the single moves once instead of checking every step with `legalNow` (each a
    search of its own): the same plays in the same order (a new test against the old way, over 4 random games' positions
    × all 21 rolls, both orders of the dice), about 25 % quicker. The awards use the SDK's `mostAward`. The dice tumble
    is one `makeTumble` in `assets/bg-ui.js` for the board and the phone.
  - **Drags (E-035):** Chess and Backgammon take a drag's pointer into the board's 1920 × 1080 with the board kit's
    `localFrame` (measured once per drag) instead of their own copy of the turning and scaling. E-035 kept the copy
    because a new board-kit export would need a newer games-service on the tables; `localFrame` came with
    `touchScroll` (games-service D-306), which Skat already imports, so tables that run these games have it.
  - **Boards:** Skat writes each layer only when its markup changes (as Chess and Backgammon do), and its thinking bar
    runs to the platform's `aiThinking.deadline` (always given since games-service D-112) instead of an assumed 20 s.
    Last Card's round panel and Liar's Dice's turn clock (board and phone, one `clockBar` in `assets/dice.js`) are drawn
    once; each tick moves only the bar and the words (Liar's Dice drew its clock four times a second even with no
    countdown). Mexican Train drops its own cache of the seat plates: `seatPlates` writes them only when they change.
  - **Skat's AI:** the seeded streams use the SDK's `createRng` (the same mulberry32, the same numbers); the strong
    player's hand margins use the basic player's `strengthOf` and `thresholdOf` (exported from `ai/agent.ts`) instead
    of copies of 8.5 and 7. Unused `cardsOf`, `cardOf` (`ai/dds.ts`) and `maxValue` (`skat.ts`) are gone.
  - **Tests and scripts:** `tests/host-kit.ts` (`useHost`, `begin`, `expectLogReplays`) for the three host tests;
    `playOut` in `tests/harness.ts` takes when nobody is to move (`waiting`), which Skat's tests use;
    `scripts/skat-bench.ts` starts its games with the harness's `start`. The browser checks share `start_game`,
    `rules_sheet`, `tap`, `grab` and `sling` (`scripts/e2e/game_check.py`), and every check has a port of its own
    (Backgammon and Mexican Train both used 8097; Backgammon's seats check shared 8098 and 8099 with Last Card and
    Skat).
  *How it was checked:* seeded AI-only simulations of every game and player count (Chess 400/600, Backgammon
  beginner/strong, Skat basic/strong) give the same final state hashes before and after (this caught a margin the
  first draft of the Skat change had lost); the unit tests, the typecheck, `soak 200` and every browser check pass.
  Left as they were: anything that would change a State, Backgammon's plans kept over a turn, the stand-in code.


- **E-069 · 2026-11-30 · Claude** — **Last Card's browser check drags a card by its middle.** The check failed now and
  then at "the line does not light up with a card above it" (#144's e2e; Cluster asked for the cause, not a re-run). The
  phone lights the release line when the dragged card's middle is above it (the kit's sling); the check moved the point
  where it held the card to just above the line, and when a neighbour covered the card's middle it held the card higher
  up, so the middle stayed below the line. The drag now moves the card by the distance its middle needs and asserts the
  middle is above the line; the check holds the card in its upper part where it can, so this case runs every time.
  *Implementation (Claude):* `scripts/e2e/last_card.py` (`release_above_line`). No game change.
- **E-070 · 2026-11-30 · Klaus** — **Skat: the last hand's result shows like every other, then the final list.** Klaus
  (through Cluster): "after the last hand, we see 'The list after X hands', but we do not see the summary of the last
  hand. We should show the summary of the last hand just like at the end of the other hands, but the 'next hand' is
  then 'Final result after X hands' instead of 'last hand'." After the last hand the rules stay in the result (phase
  `result`, timer `next` as after any hand: the countdown of *Seconds before the next hand*, or with 0 until the button;
  Pause and Resume as before); when it fires, the game ends with the final list (`won`). On the board the panel's
  button reads **Final result after N hands** and the countdown "Final result in N s" (with 0: "Tap the button for the
  final result"); a move then is refused with "The final result is coming". *Implementation (Claude):*
  `games/skat/rules.ts` (`finish`, `onTimer`), `board.js`, `deck.js` (a passed-in last hand). Checks:
  `tests/skat.test.ts` (a 3-hand game: each result, the last one without the list, its button to the end, a refused
  move, replay; a 1-hand game with a countdown), `scripts/e2e/skat.py` (a 1-hand game to its end: the result, the
  button's words, no list before it, then the list).
## Skat: learning aids, the card points and a bid hint (30 Nov 2026)

- **E-068 · 2026-11-30 · Klaus** — **Skat: two learning aids, each behind a setting that is off by default: the card
  points on the board, and a bid hint on the phone with the strong AI's win chance.** Klaus, on the proposal (the card
  points in the board's panel; a Hint button on the phone with the basic reckoning and the strong AI's view): "yes, do
  both, with the strong AI's win chance, behind two separate settings, with default "off"." Then: "But I would like to
  see the explanation of the bid as well", "I am OK to have the bid help in the lower part of the deck on the phone,
  scrolling to see it is OK", and "Do not reduce the card size on the phone, this is quite good right now."
  - **Settings** (manifest, how-to-play's Settings table and *Learning aids*, the Rules sheet): *Show the card points*
    and *Bid hint on the phone*, both `bool`, default off, with hints. Off, nothing changes (ISkO: nobody looks into
    the tricks taken).
  - **The card points**: the rules' view carries `points` (`pointsOf()`: the declarer's and the defenders' card points
    from the tricks won), only with the setting on and once a Suit or Grand game is played; none in Null (points don't
    decide it) or before the game is announced. **While the hand is played the two cards put away are not counted**:
    the count is public, and counting them would tell the defenders what the declarer put away. Once the hand is over
    the declarer's include them, as the ISkO counts and the list shows (`skat`: their points), so the two add up to
    120. The board's corner panel shows *Declarer* and *Defenders* side by side under the bid and the trick (which
    share a line then), turning with the panel's text (E-063); at the end "The skat's 13 counted for the declarer".
  - **The bid hint** reads only the player's own view (cards, position, bidding) and runs on that phone: nothing is sent
    to the table, logged or shown to anyone else. A **Hint** button sits in the status's top corner while the player
    bids (until they pass) and when the declarer decides Hand or skat; it opens the hint **below the hand**: the page
    scrolls to it (and back up with *↑ Hand*, or when the turn comes), the hand keeps E-063's grid and sizes, and only
    the hint scrolls under a finger (the hand still slings).
    - **Basic** (instant), the basic player's reckoning (`plans()`, `bidLimit()`, `wantsHand()` in `ai/agent.ts`),
      step by step: the game, the trumps (jacks and trump suit), the matadors ("with 2 (♣J ♠J; ♥J missing)"), the
      value ("Hearts 10 × (1 + 2 matadors) = 10 × 3 = 30"), the strength against what the game needs in plain words
      (just enough, solid, strong enough for Hand) and how it adds up card by card (`strengthParts()`, held equal to
      the player's own count by a test), what to do now (bid, say yes, pass, play at 18, Hand or skat), and why the
      other games are out (too weak, or worth less; Null risky with the cards that could take a trick).
    - **Strong AI's view** (its own button): the strong player's valuation (`valueHand()` in `ai/pimc.ts`, 16 deals of
      the unseen cards seeded from the hand and position, so always the same numbers, and exactly the strong AI's own
      bidding limit), per candidate game in words: "Hearts, taking the skat: won on 15 of 16 sample deals (97 %); worth
      40–70; expected score at 18: +85; it would bid up to 40; at 44 the expected score (−133) falls below its safety
      margin of −70", Hand and Null when valued, Hand against the skat once the bidding is won, a small table (wins, the
      expected score at the bid in question, how far), and how the strong AI works. It runs in a Web Worker
      (`assets/hint-worker.js`) with a progress bar and *Stop*; it stops when the hand or the player's bidding is over;
      a result is re-explained at each new bid without running again.
    - **How the phone runs it**: `scripts/build-skat-hint.ts` bundles `ai/hint.ts` with `agent.ts`, `pimc.ts`,
      `dds.ts` and `skat.ts` (rolldown, now a pinned devDependency; the SDK's `createRng` from a copy a test holds
      equal) into one ES module, `games/skat/assets/hint.js` (87 KB), which the phone imports for the Basic hint and
      the worker for the strong view. `tests/skat-hint.test.ts` fails while the committed bundle is stale. The
      platform offers no way to run game TypeScript in a browser, so this stays inside the game.
    - **Time on a phone-class CPU** (Chromium, `Emulation.setCPUThrottlingRate` 4, measured by the browser check on the
      page's thread, as the throttling slows the page's thread; three runs): 36 valuations (12 deals, each position)
      mean 554–581 ms, median 480–532, p90 1.0–1.15 s, max 1.4–1.6 s; the five slowest of 1,200 valuations in Node
      (there mean 123 ms, p99 420, max 539) took 1.8–3.4 s. So the strong AI's own counts stay (16 deals, 60,000 nodes
      a solve, no node budget): under 5 s on such a phone, and the numbers are the strong AI's. The bound in theory
      (five games × 16 deals × 60,000 nodes) would be some 6 s there; no hand came near it.
  *Implementation (Claude):* `games/skat/` (`rules.ts` `pointsOf()` and the settings, `skat.ts` `CardPoints`,
  `board.js`/`board.css` the panel, `ai/hint.ts`, `ai/pimc.ts` `valueHand()`'s `progress`, `assets/hint.js`,
  `assets/hint-worker.js`, `deck.js`/`deck.css`, `manifest.json`, `how-to-play.md`), `scripts/build-skat-hint.ts`,
  `scripts/skat-hint-sdk.ts`. Checks: `tests/skat.test.ts` (the settings off by default; no points with it off; the
  running count from the tricks without the skat, at the end with it, 120 and the list's points; none in Null; the same
  list with and without the settings; replay), `tests/skat-hint.test.ts` (the basic hint's numbers and words for fixed
  hands; what to do now; the strength parts against the player's count over 400 hands; the strong view deterministic,
  the strong AI's limit, in words at any bid; the bundle current), `scripts/e2e/skat.py` (both settings on: the panel's
  points, 120 at the end; the Hint on both phones in the bidding, basic and strong, with the CPU slowed four times;
  the hand's cards in the same places and sizes with the hint off, on and open, at 375 × 812, 375 × 635, 320 × 568
  and 430 × 932, 10 and 12 cards; screenshots of the hint at 375 × 812 and 320 × 568).

## The log cut-over: no compatibility with old logs (30 Nov 2026)

- **E-071 · 2026-11-30 · Klaus** — **The games keep no code or state for logs and saves from before games-service
  D-355, and no state that can be derived; homogeneously in every game, released together with D-355.** Klaus: "I am
  OK to have breaking changes in the games logs, as long as these are homogeneous across all games", and "you can
  cut-over regarding the logs any time today". games-service D-355 records a log format number and refuses, the same
  way for every game, to replay or resume a log or save from before the cut-over; so a game no longer needs to replay
  them, and its State may change shape. This changes E-016 and E-019 (the stand-in and `onSeatLeft` kept for old
  logs), and the "options" kept for E-031's logs (E-032), the optional fields of E-043, E-048 and E-049, and E-067's
  "anything that would change a State … the stand-in code" left as they were. *Implementation (Claude):*
  - **Removed, kept only for old logs:** Chess's and Backgammon's stand-in (`standIn`, Chess's `standInElo` and its
    `standin` timer, the stand-in's moves and steps, the `standIn` flag in Chess's `moved` event) with `onSeatLeft` and
    `onSeatJoined`, their texts on the boards and phones ("stand-in", "The stand-in is playing…") and in the Game
    Viewer; Liar's Dice's `onSeatLeft` (the round restarted, `restarted`) and `Player.left`; optional fields read with
    `?.`/`??` for old logs or saves: Chess's `notes?`, `engines?`, `showEval?`, Backgammon's `options?` (stored only
    when not the defaults, to keep old replay hashes), `SideStats.takes?/danced?/boxcars?`, the undo records'
    `hits?/entered?`; Backgammon's `options` intent no longer takes a player's own Undo (only `autoRoll`; Undo is
    `undoMode`, so the view's `undoMode` is never "mixed"). `onSeatChanged` stays everywhere.
  - **Derived instead of kept** (small helpers; the views send the same fields, so boards and phones read what they
    read before): Mexican Train `Player.total`, `roundScores`, `out` (`totalOf`, `roundScoresOf`, `outsOf` from
    `results`) and `State.engine` (`engineOf(round)`); Last Card `Player.total`, `out` (`totalOf`, `outsOf` from
    `results`); Skat `Player.total` (`totalOf`: the sum of `list[].scores`), `Deal.tricks` (`tricksOf`: three cards
    a trick in `won`) and `Deal.bid` (`bidOf`: `bidding.bid` once there is a declarer, else 0); Liar's Dice
    `State.bid` (`bidOf`: the round's last of `bids`) and `Player.out` (`isOut`: `outInRound !== null`); Backgammon
    `played` (`playedOf`: `turnMoves.length`, also gone from the undo records) and per-colour options (stored as
    `undoMode` and `autoRoll: [white, black]`; the view's `options` is built from them); Chess's parallel `sans`,
    `ucis`, `times` and `engines` as one `moves: { san, uci, time, engine }[]` (the view still sends `sans`, `times`,
    `engines`). Only the stand-in's view fields (`standIn`, `standInElo`) are gone.
  - **Versions:** every game, Backgammon, Chess, Last Card, Liar's Dice and Mexican Train 2026.11.30.2, Skat
    2026.11.30.6. Skat's hint bundle does not change (its sources are not touched; rebuilt, identical).
  *How it was checked:* gameplay, scoring, the AI's decisions and the random numbers are the same. Seeded AI-only
  simulations through games-service's `runSimulation` of every game, player count and AI style mix (as the soak:
  Chess at Elo 400/600 and 800/1000, Backgammon all six levels, Skat basic and basic/strong, the others both styles),
  each with the default settings and with other settings (Chess 3+2 with the evaluation shown and a random White,
  Backgammon to 5 without cube or Undo, with Roll for me and a turn timer, Liar's Dice three dice without wild ones,
  Mexican Train four rounds without the opening run and with the double blank at 50, Last Card to 100 tapping, Skat 6
  hands with both learning aids and a seed): 52 configurations, 1,396 games, 430,956 log records, before (main) and
  after. Compared, identical: every intent in order (seat, name, payload, accepted or refused and why), every timer
  fired, the end summary (text, highlights, table, awards), the Game Viewer's lines (`buildMoves` with the game's
  `describe`), and a hash of the board's view and every seat's view after every input (the stand-in's two view fields
  left out on both sides). State hashes differ, as the shape changed. Tests were changed only where they read the
  old shape or tested the old-log paths (removed); `npm test`, the typecheck, `soak 200` and every browser check pass.

- **E-072 · 2026-12-01 · Claude** — **After the last hand, every word says "final result".** A code review found that
  E-070 left the old words in three places: a refused Pause with no countdown still said "tap Next hand to go on",
  the Game Viewer's line said "pauses the countdown to the next hand", and a played last hand's phone line didn't say
  what comes next (only a passed-in one did). They now read "tap the button for the final result", "… the countdown to
  the final result", and "… The final result comes next."; how-to-play's *Seconds before the next hand* row describes
  the last hand's result and its **Final result after N hands** button. *Implementation (Claude):*
  `games/skat/rules.ts`, `deck.js`, `how-to-play.md`; `tests/skat.test.ts`.

## Code-review fixes to the boards and phones (1 Dec 2026)

- **E-073 · 2026-12-01 · Claude** — **Fixes from a code review of the boards and phones: nothing a screen draws can
  swallow a tap, nothing a phone listens to outlives its game, and three of Skat's words.** No rule or State changes;
  one view field more for Skat's declarer, and two fixes from a review of the rules and the AI.
  - **Listeners off in `destroy()`** (as Skat's and Last Card's phones did): the phone page mounts the next game into
    the same root, so the click listeners Backgammon's, Chess's, Mexican Train's and Liar's Dice's phones put on the
    root stayed and ran again in a later game (Backgammon could move a checker twice). Each now carries an
    `AbortController`'s signal, as do Backgammon's and Chess's Escape key on the document, and `destroy()` aborts it.
    The other listeners and timers of every board and phone were checked: they sit on elements the game draws, or are
    cleared in `destroy()`, or check `gone`. `tests/screens.test.ts` holds every board and phone to it (a root,
    document or window listener without a signal, or an interval never cleared, fails).
  - **Drawn once, then only the numbers move** (as E-067 did for Last Card and Liar's Dice): Mexican Train's round
    result with its Next round button was drawn afresh every 500 ms; now once per state, and the tick changes only the
    seconds. Skat's strong bid hint redrew its whole block, Stop included, on every progress message; the running block
    is drawn once a run, and progress sets only the bar's width and the percentage.
  - **Skat's bid hint loads safely:** nothing is drawn after the phone's `destroy()`, and a failed load of
    `assets/hint.js` shows in the hint with **Retry** (which loads it afresh) instead of "Loading the hint…" for ever.
  - **Skat's declarer sees the skat they picked up after a reload:** the phone took the two cards from the `pickedUp`
    event, so after a reload while putting away the status read "skat:" with nothing. The rules' view now carries them
    (`skat`) for the declarer only, from taking the skat until the game is announced (then, as before, the two put
    away); the other players and the board still see nothing (`tests/skat.test.ts`).
  - **Skat's words:** with no countdown after a hand, a board that has no Next hand button (no board control) says
    "Waiting for the table" instead of "Tap …"; the final list says "The list after 1 hand" (not "1 hands").
  - **Skat's basic player never announces a Null below the bid.** After taking the skat it still weighed a Null (23,
    or Null Ouvert 46) when no Suit or Grand game reached the bid, and could choose it; the rules refuse a Null worth
    less than the bid, so the move for a player out of time (or the platform's fallback AI) was refused and the turn
    stalled (567 of 400,000 random hands at bids from 50). `declareWithSkat` now weighs a Null only when it is worth the
    bid, as the strong player does; a Suit or Grand game below the bid stays possible (it is lost as overbid). And if
    the move for a player out of time is ever refused, the rules declare Grand with two non-jacks put away (always
    accepted), or else start the clock again, so the turn never stalls. The hint bundle is rebuilt (`agent.ts` is in it).
    `tests/skat-ai.test.ts`: the review's hand (c7 dK h7 d7 h8 dJ sJ s9 c9 s8 sQ h9) at 50, other bids and 3,000
    random hands; the same hand at 50 when the clock runs out ends in a declared game.
  - **The soak's Backgammon check checks something:** "the score adds up from the games" compared two numbers that
    both came from the match score, so it could never fail. It now adds up each game's points (the log's `gameWon`
    events) for its winner, capped at the match length, and compares that with the final score, the number of games,
    and each game's points with 1–3 × the cube (a deliberately wrong sum fails it).
  - **Browser checks:** Skat's checks the status's skat after a reload, the Stop button staying the same element while
    the progress moves (and stopping the run), and the final list's heading word for word; Mexican Train's that the
    result's Next round button stays the same element while its seconds count down. The single-port checks take
    `PORT` (Backgammon's seats check `SEATS_PORT`), so they can run beside others.
  *Implementation (Claude):* `games/backgammon/deck.js`, `games/chess/deck.js`, `games/liars-dice/deck.js`,
  `games/mexican-train/deck.js`, `games/mexican-train/board.js`, `games/skat/deck.js`, `games/skat/board.js`,
  `games/skat/rules.ts`, `games/skat/ai/agent.ts`, `games/skat/skat.ts` (the view's comment),
  `games/skat/assets/hint.js` (rebuilt), `scripts/soak.ts`; `tests/screens.test.ts`, `tests/skat.test.ts`,
  `tests/skat-ai.test.ts`, `scripts/e2e/`. **Versions:** Backgammon, Chess, Liar's Dice and Mexican Train 2026.11.30.3, Skat
  2026.11.30.8 (Last Card unchanged).
- **E-074 · 2026-12-01 · Klaus** — **Skat: the Hint button sits evenly in the corner of the status box.** Klaus, with an
  iPhone screenshot of the bidding: "The "hint" button is not well aligned in the box. It should have the same top
  margin than right margin." The button stood 2 px from the top and 8 px from the right (4 px plus its 4 px padding);
  now 8 px from both, with no padding, so the pill keeps the same space above it as to its right. The button stays at
  least 40 × 64 px to tap. `scripts/e2e/skat.py` checks that the pill's top and right margins in the box differ by at
  most 1 px.
- **E-075 · 2026-12-01 · Klaus** — **Skat: the bid hint scrolls on the table's touchscreen, with a bar, when the deck
  is beside the board.** Klaus: "in Skat, when using the Dev option "play without phone", which shows the deck next to
  the board: There is no scrollbar when the "hint" is active. On the real phone, a one-finger swipe works. On the deck
  shown next to the board, the one-finger swipe does not work. Options: check if one or two finger swipe is working to
  scroll the Deck when it's shown on the board, and if that can't work, add a scrollbar when the hint is shown."
  - **Why it failed** (reproduced in Chromium at 1600 × 900 with touch, the deck beside the board, games-service
    D-175): the page with the hint scrolls by the browser's own touch panning, which E-068 limited to the hint
    (`touch-action: pan-y`; the hand above is `none`). The browser then refuses, for the whole gesture, two fingers
    (`pan-y` allows no pinch, and a two-finger gesture needs it), a swipe whose first movement is sideways (easy on a
    screen lying flat on a table, unlike a phone held upright), and any swipe that starts on the hand's status box or
    buttons. Only a straight one-finger swipe on the hint's text worked, and the platform's drag for a mouse
    (games-service D-306). Nothing in the platform stopped it.
  - **Beside the board only** (the deck page `/deck/?board=1`), the page takes the board kit's `touchScroll`, which
    the table's own windows use (games-service D-306): a wide bar at the right while the hint is open (gone when it
    closes; the hint keeps clear of it, the hand keeps its size, the bar lying over its right edge, where nothing is
    played while the hint is open), and one finger or two, in any direction, or a touchscreen that reaches the browser
    as a mouse, drag the page, also from the status box and the buttons. A press on a card stays the card's: the sling
    and the taps that put cards away work as before (the kit's "taken inside" flag on the press).
  - **Phones are unchanged:** no bar, and the browser scrolls the hint as E-068 has it.
  *Implementation (Claude):* `games/skat/deck.js` (`BESIDE_BOARD`, `touchScroll` on `.skd-page`, measured again
  when the hint opens or closes), `games/skat/deck.css` (the hint's room for the bar). Check: `scripts/e2e/skat.py`
  `board_deck_hint()` (a Table Host of its own; `SKAT_DECK_ONLY=1` runs only this): the bar while the hint is open, its
  width and place, clear of the hint, gone when it closes; the page follows one finger, one finger that starts
  sideways, two fingers and a mouse, both ways, a finger from the status box and from the line, and the bar's thumb;
  a card dragged in the bidding scrolls nothing; in the play a card slung with a finger is played. Without the change
  it fails on the bar, the sideways and two-finger swipes and the swipes from the hand. On the phones, `hint_check()`
  checks that there is no bar.
- **E-076 · 2026-12-01 · Klaus** — **Skat: the hint's scrollbar lies behind every card.** Klaus, with a photo of the deck
  beside the board: "the scrollbar has a odd stacking order related to the cards. see the screenshot. We can move the
  scrollbar behind all cards, so that the cards look best. The remaining scrollbar is good enough for the purpose." The
  board kit's rail (E-075) has z-index 5 and Skat stacks its hand row by row (z-index 1, 2, …), so the first cards lay
  under the bar and the later ones over it. Skat's page now puts the rail at z-index 1, as low as the cards, which
  come later in the page and so lie over it; the status box and the buttons (z-index auto) lie under it, so the bar
  takes a press wherever no card covers it (z-index 0, first tried, let them cover it too: found by the review that
  followed, E-077). Where a card covers the bar, the card takes the touch; the bar is dragged
  where it shows. `scripts/e2e/skat.py` checks that each card overlapping the bar is on top of it (it found a card under
  the bar before this change), that every other point of the bar takes the press and grabs the thumb where it shows, once an earlier swipe's fling has stopped (in CI
  the thumb still moved when it was measured, and the finger landed on the track).

## A code review and a simplify pass of today's Skat changes (1 Dec 2026)

- **E-077 · 2026-12-01 · Klaus** — **A code review and a simplify pass of today's changes (E-068's follow-ups to
  E-076): no bug found in what is on main; two small simplifications.** Klaus: "we still have a lot of tokens until the
  reset later today. Do you want to do a /code-review and a /simplify ?" Reviewed: `git diff 739b4ed..05635e3` (the bid
  hint and its explanation, the final result after N hands, E-072, E-073, E-074, E-075) and the open E-076, with the
  tests and browser checks that changed. *Checked and found right* (each by reading the code, and where it said
  something about the browser, in Chromium): the rules stay deterministic and a refused intent leaves the state
  unchanged (the out-of-time fallback only draws from `ctx`); the AI and the hint read only the seat's view (the
  declarer's `skat` in the declare phase reaches no AI code: the strong player's `knowledge()` needs a contract); the
  phone's listeners carry `off`'s signal or sit on elements it draws, and `destroy()` ends the worker; `touchScroll`
  called again only measures (the call when the hint closes is needed: at the top of the page nothing else re-measures);
  `BESIDE_BOARD` is the platform deck page's own test (`board=1`, not `remote=1`); the hint's failed load shows
  **Retry**, and Retry loads it (checked with the first request for `hint.js` aborted); `hint.js` is the current build
  (`tests/skat-hint.test.ts`); the bar exists only beside the board, so phones are unchanged.
  - **Left:** the press on a card sets the board kit's `e.gtScrolls`, a flag the kit reads but does not document (only
    `OWN_TOUCH` is). It works and `scripts/e2e/skat.py` fails if it stops working (a card dragged must scroll
    nothing); a documented way for a game to keep a press for itself belongs to games-service.
  - **E-076 (open when reviewed):** with the rail at z-index 0 it is not "still over the status box and buttons": the
    positioned status box, line, `.skd` and `.skd-hand` (z-index auto) come after the rail in the page and lie over
    it, so in Chromium at 1600 × 900 no point of the bar took a press at the top of the page (the status box, the line,
    the buttons, the hand's empty part). The cards start at z-index 1, so the rail at z-index 1 lies behind every card
    and over everything else (checked: every point of the bar not under a card is the bar's). E-076's pull request
    took z-index 1 before it merged, and its browser check now also checks that the bar takes a press wherever no
    card covers it.
  - **Simplified:** the hint's loader no longer clears the failure on success (it is always clear then: only Retry
    loads after a failure, and clears it first); `tests/skat-ai.test.ts` names the review's hand once.
  *Implementation (Claude):* `games/skat/deck.js`, `tests/skat-ai.test.ts`.

## The browser checks in parallel jobs (2 Dec 2026)

- **E-078 · 2026-12-02 · Klaus** — **The browser checks run as three parallel jobs on GitHub's machines, balanced by
  measured durations; `e2e` stays the one required context.** Klaus: "It is suggested that you would split and
  parallelize some workflow. Go ahead with that." The review he forwarded: releases take about 15 minutes of checks,
  44 at the slowest, with no waiting for a runner; mostly the end-to-end suite (about 13 minutes) and about 10 minutes
  of unit tests; log how long each test script takes, run the end-to-end suite as 3–4 parallel jobs, keep the required
  check names; 11 release check runs failed this week across repos, each a full re-run.
  - **Measured** (green runs of 2 Dec 2026 on `production` and `main`, from the jobs' timestamped logs): the `e2e` job
    took 18.7 and 11.9 min, of which the browser checks 14.2 and 11.4 (Skat 335 / 330 s, Last Card 189 / 48,
    Backgammon 163 / 171, Mexican Train 96 / 78, Liar's Dice 33 / 26, Backgammon's seats 22 / 18, Chess 14 / 13) and
    installing Chromium's system packages 3.8 min and 7 s. Over 37 recent runs `e2e` took 6–20 min (median 13). The
    `test` job took 3.4 and 4.5 min: `npm test` 40 s wall (wildbg 21 s, Skat's AI 18 s, the host 8.5 s; files run in
    parallel), the type check 1 s, the soak 2.3 min. Its 10–16 minutes were the soak before E-067; the test job is no
    longer on the critical path, so it stays one job.
  - **Shards** (`scripts/e2e/shards.txt`, the one list): 1 Skat (about 5.5 min, the floor: the longest check alone);
    2 Backgammon, Mexican Train, Chess (about 4.5); 3 Last Card, Liar's Dice, Backgammon's seats (1.5–4). A fourth
    shard would not shorten the slowest. `tests/e2e-shards.test.ts` fails when a check script is in no shard or in two,
    or the workflow's matrix and the list name different shards.
  - **Workflow:** the `e2e-shard` matrix (`fail-fast: false`, artifacts `e2e-screenshots-1` … `-3`) and an `e2e` job
    that needs all shards, runs always and fails unless every shard succeeded (as `codeql` does for its matrix). Branch
    protection (`production`: `test`, `codeql`, `e2e`; `main` has none) is unchanged.
  - **Timing:** `scripts/e2e/run-all.sh` logs each check's seconds and writes a table to the job's summary;
    `scripts/vitest-timing.ts` does the same for the test files (only when `GITHUB_STEP_SUMMARY` is set). Locally,
    `run-all.sh` without `E2E_SHARD` and `npm test` still run everything.
  *Implementation (Claude):* `.github/workflows/checks.yml`, `scripts/e2e/run-all.sh`, `scripts/e2e/shards.txt`,
  `scripts/vitest-timing.ts`, `vitest.config.ts`, `tests/e2e-shards.test.ts`.

- **E-079 · 2026-12-02 · Klaus** — **Release PRs don't test the same code twice.** Klaus approved the proposal ("Do all
  except 4"): "the release PR's checks confirm that the exact same code (compared by Git tree, so squash merges count)
  already passed on main, and report green within a minute. They run the full suite only when the code differs", with
  the required check names unchanged and a summary saying "already tested on <sha> (run <link>)" so Cluster, who merges
  releases, can verify it. Cluster's condition: "'Already tested' only when all required checks passed on exactly the
  same code and test setup, otherwise the full suite runs." *Implementation (Claude):*
  `.github/scripts/already-tested.sh` is the step after checkout (and after `Games to check`) in `test` and each
  `e2e-shard`. Every run records, as a notice annotation on its check run, the Git tree it tests and its setup: the
  games-service commit, resolved from `games-service.ref` at the start of the job and handed to
  `scripts/games-service.sh`, so the run uses exactly the commit it records, plus the workflow variables that change
  what a run tests (`GATE_SETUP_VARS`). On a release PR (a PR into `production`) the step looks at the PR head, main's
  commits with the release's tree and the heads of the PRs that produced them. When every gated check last passed there
  with the same tree and setup, each job writes "already tested on <sha> with games-service <sha> (run <link>)" to its
  summary and skips its remaining steps; it still reports under its own name. Anything else runs the full suite: another
  tree; another games-service commit (games-service `main` moves several times a day, so a release after it moved is
  tested again); a run that recorded no setup; a check that failed or was cancelled last on that code; a check that
  branch protection requires on `production` and that the gate neither covers nor always runs; any API error. On an
  already-tested release the game-version check still runs, since it compares with `production`, not `main`. `codeql`
  always runs. The same setup means the same tree (code, workflows, lockfiles, the pinned Playwright and Node) and the
  same recorded setup; the runner image, the browser's system packages (`playwright install --with-deps`) and
  Playwright's own Python dependencies count as the runner's. PRs into `main` and the weekly run only record. Tests:
  `.github/scripts/already-tested.test.sh`, run by `test`. Here the setup also holds which games the checks cover
  (`E2E_SCOPE`): a PR into `main` that changes only some games checks just those (E-067), which is not the release's
  setup (every game), so the gate applies when the last PR into `main` checked every game (it changed something outside
  the game folders and docs). `e2e` only collects the shards. `tests/e2e-shards.test.ts` checks that `GATE_CHECKS` names
  every shard job.

## Fewer failed runs: flaky checks fixed at their cause (2 Dec 2026)

- **E-080 · 2026-12-02 · Klaus** — **The flaky checks of the last two weeks fixed at their cause, not re-run.** Klaus:
  "fewer failed runs: list every failed check of the last two weeks, sorted into real bugs and flaky tests, and fix the
  flaky ones the way we did today, with a root cause and a test, not more retries." The list is in games-service's
  `docs/runbooks/ci-failures-2026-12.md`. Here:
  1. **Last Card: a card dragged while it is still coming in.** The check failed three times (29 Nov, 30 Nov, 1 Dec) at
     "the line does not light up with a card above it" and, after E-069, at "the dragged card's middle (340) is not
     above the line (184)": each time in the turn's *keep* branch, the play right after drawing. The drawn card comes in
     with a script animation (a delay, then its way in); while it runs, the animation sets the card's transform, so
     the drag did not move it. E-069's cause (where the card was held) was real but not this one. The check now waits
     until no card is coming in before it acts on a turn, and asserts a card it drags is not moving. No game change.
  2. **Last Card: a seed for the deals,** as Skat's (E-056): *Seed for the deals (the same seed deals the same cards)*,
     0–999999, `random: true` (a new seed for every game, typed in to play the same deals again). With a seed, each
     round's deal and each turn-over of the pile come from the seed's own stream (`createRng`), so the same seed gives
     the same cards whatever is played; the AI decides from its view only, so a seeded game of AI players is the same
     game. Without one (0, as in older saves and the simulations) the table's random numbers are used exactly as
     before and the state has no new field, so earlier logs replay unchanged. The seed is in the summary's highlights.
     The browser check deals from seed 1 (`LAST_CARD_SEED`): the same two rounds every run, with every case it covers
     (bounce, draw, line, tap, wild, the board's peek, Last card!, the scores between rounds), 64–65 s here in four runs
     in a row, where an unseeded game took one to four rounds, 48 to 442 s on CI (E-078's shard 3). The rules list the
     new setting (five rows). Last Card 2026.12.02.1. `scripts/e2e/shards.txt` lists it at 62 and 65 s (CI and here):
     shard 3 now takes about two minutes. The shards are not rebalanced: shard 1, Skat alone at about 335 s, sets the
     run's length whatever the other two hold.
  3. **Backgammon: a random game against a fixed deadline.** "An AI player answers from its worker thread" played a
     whole game of first legal moves against the beginner within 25 s; the dice and the beginner's noise made it 2 to
     13 s here, and on 30 Nov's release more than 25 s on CI. The test now fixes the seeds the table draws (its
     `randomInt(2 ** 31)`, mocked for this file) and plays the average AI (no noise; it doubles when far ahead and Ann
     passes): the same 87-record game every run, 1.1 to 1.6 s in eight runs; it asserts the fixed seed reached the
     table and that the game stays short, so a random game fails it at once instead of now and then.
  4. **Chromium's system packages from apt** (the production check of 1 Dec failed before any check ran, Ubuntu's
     mirrors timing out): the e2e jobs install the browser and its system packages in two steps, the second as
     games-service's (D-363, D-375): apt retries each file and waits for dpkg's lock (an earlier attempt's apt-get can still hold it), the install is tried
     up to three times. Only this setup is retried. `tests/e2e-shards.test.ts` checks it.
  *Implementation (Claude):* `scripts/e2e/last_card.py`, `games/last-card/` (`rules.ts`, `manifest.json`,
  `how-to-play.md`), `tests/last-card.test.ts`, `tests/backgammon-host.test.ts`, `.github/workflows/checks.yml`,
  `tests/e2e-shards.test.ts`.

## The browser checks' apt retry, hardened (3 Dec 2026)

- **E-081 · 2026-12-03 · Claude** — **The apt retry of the browser's system packages, hardened (E-080).** A review of
  E-080's step "Chromium's system dependencies" found: apt waited up to 300 s for dpkg's lock, longer than a try
  (`timeout 270`), so a try waiting for the lock of the try before it could never succeed; a try ended mid-install left
  dpkg interrupted, which apt refuses until `dpkg --configure -a`; the loop also waited after its last try; it always
  used `sudo`, though a job on a self-hosted runner can run as root; and the `e2e-shard` job's cap was below the step's
  worst case. Now apt waits at most 120 s for the lock (`DPkg::Lock::Timeout "120"`); each try is `timeout -k 10 270`
  (killed 10 s after its SIGTERM); before the second and third try the step waits 15, then 30 s and, as root, runs
  `dpkg --configure -a` and `apt-get -f install -y` (within `timeout -k 5 90`, failures ignored), so dpkg finishes what
  an ended try left, and the apt-get that try started as root, which `timeout` cannot end, is bounded by apt's own
  30-second time-outs while the next try waits for its lock; `sudo` is used only when not root
  (`SUDO=$([ "$(id -u)" = 0 ] || echo sudo)`). The worst case is 3 × 280 s + 45 s + 2 × 95 s, about 18 minutes: the
  step's cap goes from 15 to 20 minutes and the `e2e-shard` job's from 30 to 50, enough for the setup, the browser, this
  step and the browser checks with their own caps. Only this setup is retried, never a check. No game change, so no new
  version. *Implementation (Claude):* `.github/workflows/checks.yml`, `tests/e2e-shards.test.ts`.

## GitHub releases (5 Dec 2026)

- **E-082 · 2026-12-05 · Klaus** — **Every release to production gets a GitHub release, whose notes start with a
  summary of the commits.** Klaus: "yes, add GitHub releases to the game repos too", following the cluster's rule that
  games-service already follows (games-service D-386, after Tasker): the notes list the commits since the previous
  release, each subject in bold with its explanation (the commit message) below it, and a link comparing the two
  versions, at the top; then "Verified at release". Existing history stays as it is; there were no releases here
  before. *Implementation (Claude):* `.github/workflows/release.yml` runs on every push to `production` (a merged
  release PR; by hand too, for a production commit without a release), on GitHub's runner whatever `CI_RUNNER` says,
  since it needs only git, jq and gh. It checks out the whole history (`fetch-depth: 0`), tags production's commit
  `vYYYY.MM.DD.N` (UTC date; N one more than the highest of that day's releases and tags; a tag is never reused, and a
  commit that already has a release tag gets no second one) and titles the release with the tag and the versions of
  the games that changed since the previous release (or "no game changed") (`games/*/manifest.json`).
  `scripts/release-notes.sh` writes the notes with Tasker's `section`: "Changes to the games" (commits touching
  `games/`), then "Tests, documentation and development", oldest first; merge commits are left out, and so are the
  Co-Authored-By, Claude-Session and Signed-off-by lines, in any case (squash merges write "Co-authored-by"). Then the
  comparison with the previous release; the first release compares with production's commit before its push
  (`github.event.before`, else the merge's first parent), so it lists only its own commits. "Verified at release"
  holds what the workflow itself can see: whether production's files are exactly those of the merged release PR's
  head, and whether that head is still `main`; each game's version and whether it changed; the check runs of the
  release PR's head (name and conclusion, or "none found"); when, and by which run. The script runs locally with stub
  values (its header says how). Tested by rendering the notes of the last production merge (release PR #167) against
  the one before it. No release or tag is made by hand. No game change, so no new version.

## Skat: the corner panel shows the winner at the end (9 Dec 2026)

- **E-083 · 2026-12-09 · Klaus** — **Skat: once the whole game is over, the board's corner panel shows who won it, not
  the last hand.** Klaus: "in Skat, after the last hand, when we show the winner of the overall game and the list after
  all hands is in the middle of the board, the status box in the north-west corner still shows the result of the last
  hand. It should show the winner of the overall game instead. We have the winner badge, and the highlight of the
  winner in the list in the middle, but the status box should also show the winner of the overall game and not the
  details of the last hand." While the final list shows (phase `over`, E-070), the corner panel (E-063) keeps its look
  and reads "Final result", "after N hands", "*Name* wins" and "Total *n*", the total as the list's Total row has it.
  The winners are the view's `winners`, which the rules set when the game ends (everyone with the highest total) and
  which the plates' Winner badges and the list's highlighted totals show too; a tie names them all ("*A*, *B* and *C*
  win", a little smaller) with "Total *n* each". The text turns to the board's facing like everything in the panel; a
  long name (games-service allows 12 characters) breaks rather than leaving the square. The phones needed no change:
  their status line already says "You win!" or "*Name* wins" at the end (their result card, headed "Final list",
  still names the last hand above everyone's totals, as it did). Klaus then: "We should remove the final 'declarer'
  showing when the game ended - there is no need to report about the last hand": at the end each seat plate reads only
  "Total *n*" (with the Winner badge on the winners), no role from the last hand (Declarer, Deals, Forehand…). He keeps
  12-character names and accepts that twelve very wide letters on the west plate can reach the panel. View only; the
  rules are unchanged.
  *Implementation (Claude):* `games/skat/assets/cards.js` (`finalInfo`), `games/skat/board.js` (`renderInfo`),
  `games/skat/board.css`. Checks: `tests/skat.test.ts` (a whole game, a three-way tie); `scripts/e2e/skat.py` reads
  the panel against the list's highlighted totals and the Winner badges at the real game's end and on made-up final
  boards (one winner, a tie of three, 12-character names, every facing; screenshots at device scale 2;
  `SKAT_FINAL_ONLY=1` runs only those).

## A pinned games-service (9 Dec 2026)

- **E-084 · 2026-12-09 · Klaus** — **games-service is pinned to one of its production releases, and a daily workflow
  proposes the next one.** Klaus approved the CI proposal to cut release time ("do 2-4"). Release PRs reran the full
  suite partly because the gate's setup (E-079) holds the games-service commit, and `games-service.ref` named
  games-service's `main`, which moves several times a day: the commit a release PR resolved was rarely the one its
  feature PR had tested, and even two jobs of one run could resolve different commits. *Implementation (Claude):* the
  first line of `games-service.ref` is a full commit of a games-service production release, now v2026.12.08.1
  (`35179005e98380c3a0ac87e7b59238c787a1d82f`); from "#" on, a line is a comment (it names the tag).
  `scripts/games-service.sh` (local runs and CI) and `.github/scripts/already-tested.sh` read it the same way;
  `GAMES_SERVICE_REF=<ref>` still overrides it for one run, and the weekly run still tests against games-service `main`.
  Every run now records that commit as its setup, so a release PR whose tree and pin passed on its feature PR has the
  same setup. Cluster's condition is unchanged: "already tested" only when all required checks passed on exactly the
  same code and test setup; anything else runs the full suite. `.github/workflows/games-service-pin.yml` runs daily
  (04:37 UTC) and by hand: `.github/scripts/games-service-pin.sh` takes games-service's highest GitHub release
  `vYYYY.MM.DD.N` (games-service makes one for every push to its production branch; other releases, such as its
  local-table download, are passed over), checks that production contains it, and when it is ahead of the pin pushes the
  branch `ci/games-service-<tag>` and opens the pull request "ci: games-service <tag>" into `main` with the repository's
  `GITHUB_TOKEN` (contents, pull-requests and actions: write). It never merges, and does nothing when the pin is that
  commit already or newer, or when a pull request from that branch exists, open or closed. A pull request opened with
  that token starts no workflow, so the script starts `checks.yml` on the branch (workflow_dispatch); those checks
  report on the pull request's head under their usual names, and closing and reopening the pull request runs them as a
  pull request. Its setup is new, so it runs the full suite against the new games-service before a release carries it.
  Tests: `.github/scripts/games-service-pin.test.sh` (a stub API and a local origin: a newer release, pinned already, a
  pull request that exists, a newer pin, a release that is not on production, no versioned release, an API error, the
  old branch pin) and a case in `.github/scripts/already-tested.test.sh` for a pinned commit with a comment; `test` runs
  both. **Release PRs skip here once the pin is in (the gate enforces since E-079).** Evidence: the release PR of 8 Dec
  (run 47959761609) ran the full suite only because its feature PR (7 Dec, run 47817888003) had tested games-service
  `4b2871e` and the release resolved `e99a701`, on the same tree; the release of 9 Dec (run 48316773830) skipped because
  games-service's `main` had not moved in between. With one pinned commit that no longer depends on timing. A pin pull
  request changes `games-service.ref`, so `changed-games.sh` checks every game on it, which is the release's scope
  (`E2E_SCOPE=all`). No game change, so no new version.
- **E-085 · 2026-12-12 · Klaus** — **Copper Pipes, an original path-tile game.** Asked about porting a path-tile game
  from another project (an archived MIT repository), Klaus decided against porting or recreating it: no other game's
  name, rules text, tile set, board, art or look, and no code from it. Copper Pipes is a game of its own in the general
  path-tile genre: "Up to 8 players is good, and it seems to have "hidden" tiles per player. We can rename or retheme
  it. How about calling it "pipes" and go with a steampunk copper baroque style to place and construct a pipe
  network? The theme is not too important, if we can port the engine and do good AI agents." On the plan: "1: let's
  make it an option 2: Center is good 3: team mode is appreciated 4: copper pipes is ok. You can use Higgsfield for
  graphics. We could put some energy into the theme, including sound effects and the board itself. Go for it". So:
  the id `copper-pipes`; 1 to 8 players; a hex board of radius 4 (61 cells) with the **Boiler** in the centre, every
  front starting at an inlet on the rim; 60 fittings (all 15 ways of joining a hex's six sides in three pipes, four
  of each), three in each hand, seen only on that player's phone; on a turn a player places one on the cell their
  front faces, in any of six positions, and every front at that cell follows the pipes until it waits at an empty cell,
  vents at the rim, bursts against another front or is sealed in the Boiler; then they draw. **How to win** is a setting
  (1): *Longest pipe* (points, the default) or *Last front running*. Teams of two (3) are a setting. The AI players
  are the heart of it: characters Cautious, Long-pipe, Boiler-runner and Saboteur, levels Easy, Normal and Hard, tuned
  by simulation. Later, also binding: "Make sure you can run simulated games to test the automatic player" (a
  simulation tool, not a one-off: E-087), and "Don't forget the awards, at least 8, better more" (E-086). Higgsfield
  may be used for raster art and sounds, preapproved, spent sensibly (the board and phone come in a second pull
  request, with their own decision).
- **E-086 · 2026-12-12 · Claude** — **Copper Pipes: the rules in detail**, with the refinements simulations asked for.
  Klaus can overrule any of them.
  - *The board:* pointy-top hexes in axial coordinates; a cell's sides are numbered clockwise on the board's picture
    from the east (0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE). The board does not turn with the table's facing: the inlets sit by
    their players. Playing order is the repository's usual one (seats along the south edge, then east, north, west).
    The inlets are spread evenly over the rim's 54 ports, the first at the first player's edge, then around the board
    in playing order, so each player's inlet is near their seat; partners' inlets are opposite.
  - *A turn:* the player must place on the cell their front faces, in any position, even one that puts their own front
    out (the phone shows what each position would do before **Place**). All fronts at that cell move together, a pipe at
    a time: two fronts that enter the same pipe from both ends, or arrive at the same port in the same step, burst,
    and neither counts the pipe they met in. A placement moves only the fronts at its cell. A phone sends the move
    number it saw; a placement for an earlier board is refused.
  - *Drawing:* the player draws one; a front that goes out returns its player's fittings to the pile, at random
    places (the game's random numbers), and every running player with fewer than three then draws up, in playing order
    from the player who placed. When the pile is empty, hands shrink.
  - *No fitting:* a running player with none left is passed over (counted for the record). The game ends as soon as no
    running player holds a fitting (ending `noFittings`): the fronts still running keep their length, and in *Last
    front running* they share the win. No deadlock is possible: a running player who holds a fitting always has a cell
    to place it on, and every placement fills a cell.
  - *Scoring:* a front's score is the number of pipes its steam passed through; **the Boiler doubles it** (the bonus is
    the pipe's own length); a burst loses half, rounded down; a vent keeps it. Simulations (300 games each, Normal AI
    players of all four characters, 2, 4 and 8 players) chose doubling over a fixed bonus: with +8 the Boiler hardly
    mattered against pipes of 20 to 50, and the Boiler-runner won 0 % of 4-player games; with +15 an early seal at
    length 4 or 5 was worth as much as a long pipe, and the Saboteur won 1 %; 1.5 times plus 4 and doubling both
    balanced the characters, and doubling is the one to say in four words. A burst is rare (about 1 to 10 % of fronts)
    and the half Klaus suggested stays. The game ends when no front is running. The highest score wins; a tie goes to
    the side that stayed in play longer (a running front counts as last), then it is shared. With teams a side's score
    is both partners' together.
  - *Last front running:* the Boiler takes a front out of play like the rim and a burst (a sealed front is not "on the
    board"); the game ends when one front is left (with teams: when only one team's fronts run), which wins; if the
    last fronts go out in the same move, they share the win.
  - *Teams:* games-service has no team support, so teams are the rules' own: the setting *Teams of two, partners
    opposite (4, 6 or 8 players)* pairs each player with the one half the table away in playing order; with another
    number of players it is left out.
  - *One player:* the game is always for points (a solo *Last front running* would end at once): lay as long a pipe as
    possible before it vents, bursts or is sealed. A best score is not kept yet.
  - *Time:* *Seconds per turn (0 = no limit)*, off by default; when it runs out the table places for the player as a
    Normal, Cautious AI player would.
  - *Awards* (Klaus, "at least 8, better more"; games-service asks for 12): Master Plumber (longest pipe), Short Circuit
    (shortest), Boiler Hero (sealed first), Pressure Valve (sealed with the longest pipe), Steam Vent (vented first),
    Burst Pipe, Saboteur (opponents sent to the rim or into a burst by your fittings), Bridge Builder (fittings with
    crossing pipes), Long Haul (most pipes in one move), Survivor (in play longest), Lucky Escape (pushed along by others'
    fittings and stayed in play), Close Shave (turns with only one safe choice), Rivet Counter (fittings placed), Full
    Steam (pipes others were pushed along), Hitchhiker (pipes carried by others' fittings), Near Miss (ended next to the
    Boiler), and with teams Team Spirit (carried the partner along, who stayed in play) and Grand Network (the team with
    the most pipe): 18, none with the platform's `quick-draw` or `deep-thinker` ids; each backed by statistics in the
    state from the first move. The result table: player, team points (with teams), points, pipe, how the front ended.
- **E-087 · 2026-12-12 · Klaus** — **Copper Pipes' AI players, and a simulation tool to test them.** Klaus: the AI
  players are what matters most ("if we can port the engine and do good AI agents"), and "Make sure you can run
  simulated games to test the automatic player": a tool in the repository, not a one-off. *Implementation (Claude):*
  - *The agent* (`games/copper-pipes/ai/agent.ts`, behind the rules' `ai()`): it reads only its seat's view (the board,
    the fronts, its own three fittings and how many the others hold and the pile has), never the state; its random
    numbers come from the AI's own stream. Each turn it tries every fitting in its hand in all six positions (at most
    18, fewer when positions give the same pipes) and runs the rules' own path following (`pipes.ts`) for each. It
    values the result for its side less, by character, the other sides' (a mix of their average and the strongest
    one): a front that is out is worth its final score (in *Last front running* nothing); a running one its length,
    plus what it may still gain (its chance to keep moving times the pipes left per front), plus the chance it reaches
    the Boiler (by distance, from simulations) times what sealing adds, less a penalty on the rim and for sharing a
    cell with another front. "Chance to keep moving": the share of the unseen fittings (60 less the board and its own
    hand: the pile and the others' hands together) of which some position keeps that front in play where it waits;
    for an opponent, that none of the fittings it holds would (as many as it holds); for its own front, from the
    fittings it keeps and the one it draws.
  - *Levels:* **Easy** values only its own front now (in play, pipes gained) with noise, and a quarter of its moves are
    careless (any position that keeps its front in play). **Normal** adds every front's chances as above. **Hard** adds
    one round ahead for itself: for Longest pipe the best it can make of its next turn (the fittings it keeps, and on
    average the one it draws, each in its best position), for Last front running the chance it lives through its next
    turn and still has a way on after it; and when an opponent facing the same cell places before it, their likely move
    (on average over what they may hold, in a position that keeps them in play) instead.
  - *Characters* (weights in `CHARACTERS`): **Cautious** (mobility first, off the rim, away from other fronts),
    **Long-pipe** (every pipe now, the Boiler late), **Boiler-runner** (counts most on reaching the Boiler), **Saboteur**
    (the others' losses count most, the leader's above all). The manifest offers them as the AI option *Character*
    (`random: true`, so a table's AI players differ) and *Level* (Normal by default). The table's turn timer and
    `aiFallback` play Normal, Cautious.
  - *The simulation tool* (`scripts/pipes-sim.ts`, `npm run sim`; README, *Copper Pipes' simulations*): whole games of
    AI players on games-service's runtime (`GameRuntime`, the one a table runs), each move asked of the rules' `ai()`
    with the seat's view and the AI's own random stream, submitted as an intent and checked by the rules; every other
    seat must answer null. Options: players, games, mode, teams, the AI players around the table (`level:character`,
    turned one seat further each game), seed. It reports per AI player the win rate (shared wins as shares) with a 95 %
    Wilson interval against par, average score and pipe length and how fronts ended; game length; the awards given;
    and every problem (a refused move, a move out of turn, no move on its turn, no end within 200 moves, a crash, a
    log that does not replay to the same state), exiting 1 on any. `--replay SEED` plays one game again and prints its
    moves; `--json` writes every game's facts. Game seed S is the same game with the same options. Pattern: the
    tournament script of another games repository here, with the platform's runtime and `aiIntent`.
  - *Tests:* `tests/copper-pipes-ai.test.ts` runs a short version in `npm test` (200 games: 2 players Hard against
    Easy, 4 players Long-pipe, 8 players Saboteur, teams of Boiler-runners, survival; about 3 s), fails on any problem,
    and checks Hard's win rate is at least 0.6, 0.3, 0.15, 0.6 and 0.3 and more than Easy's by 10 points; also that AI
    players answer null off turn, never peek (the same move whatever the others hold), beat random placement (Easy
    above 70 %), and replay a game from its seed; and that every one of the 18 awards comes out.
  - *Results* (13 Dec 2026, `npm run sim`, 3000 games for 2 and 4 players and 1500 for 8, seeds from 1; no problem
    in any of the 85,500 games; ± is the 95 % interval, about ±2 points at 2 and 4 players, ±1 at 8):

    | Longest pipe, by level (Cautious) | 2 players | 4 players | 8 players |
    | --- | --- | --- | --- |
    | Hard | 66.2 % | 34.5 % | 21.8 % |
    | Normal | 51.3 % | 23.6 % | 9.0 % |
    | Easy | 32.5 % | 16.9 % | 6.7 % |

    | Characters at Hard, Longest pipe | 2 players (par 50) | 4 players (par 25) | 8 players (par 12.5) |
    | --- | --- | --- | --- |
    | Long-pipe | 61.5 % | 28.7 % | 14.4 % |
    | Saboteur | 52.2 % | 25.6 % | 12.8 % |
    | Cautious | 46.8 % | 24.8 % | 11.0 % |
    | Boiler-runner | 39.5 % | 20.9 % | 11.8 % |

    Teams (Hard team against Easy teams, Longest pipe): 4 players 78.7 % (par 50), 6 players 64.8 % (par 33), 8 players
    41.4 % (par 25). A Hard Saboteur team against a Hard Long-pipe team: 49.4 to 50.6 %. Twelve AI players mixed, four
    at a time: every Hard character above every Normal one (31.0 to 40.8 % against 18.5 to 27.3 %), every Normal one
    above or level with Easy (12.8 to 18.4 %). Alone, a front reaches the Boiler in 96 % (Easy) to 99 % (Hard) of
    games, for 54 to 71 points. Games last 31 fittings with 2 players, 42 with 4, 53 with 8; at 8 players about half the
    fronts vent, and 4 to 13 % burst. *Last front running* (Hard's lookahead for it was added after a first run
    showed Hard no better than Normal there): Hard 70.4 %, Normal 52.0 %, Easy 27.5 % at 2 players, 36.5/25.3/13.2 % at
    4, 18.6/13.0/5.9 % at 8; the characters at Hard are level there (49.4 to 50.7 % at 2 players, 24.3 to 26.0 % at 4,
    11.6 to 13.3 % at 8); a Hard team beats an Easy one in 75.0 %. No character is useless: every one wins at least 79 %
    of par (the Boiler-runner at 2 players); the Long-pipe character leads, as long pipes are what Longest pipe pays.
- **E-088 · 2026-12-12 · Claude** — **Copper Pipes' first board and phone**, plain but complete, so that the game is
  whole on `main` from its first pull request (the bundle test asks every game for `board.js`, `deck.js` and rules for
  players with a picture). The board draws the hex board in SVG with the Boiler, an inlet valve in each player's colour,
  the fittings (copper pipes; the later of two crossing pipes bridges the earlier one), each front's pipe in its colour
  and the fronts; the phone shows the board around the player's front and the three fittings, with turning, a preview
  from the view's `previews` (what each fitting in each position would do, computed by the rules from public facts and
  the player's own hand) and **Place**. Shared geometry in `assets/geometry.js`, kept equal to `pipes.ts` by a test.
  The themed board, art, animation and sounds follow in the next pull request (E-089).
- **E-089 · 2026-12-13 · Klaus** — **Copper Pipes: its look and its sounds**, with art and sound effects made with
  Higgsfield (Klaus: "You can use Higgsfield for graphics, I preapprove", spent sensibly; "put some energy into the
  theme, including sound effects and the board itself"). *Implementation (Claude):*
  - *Generated* (Higgsfield, 13 Dec 2026; no text or trademarks in any of them; 7 images and 7 sounds generated,
    13.25 credits): with **GPT Image 2.6** (Higgsfield's default image model, medium quality), two board plates
    (a dark riveted iron plate with a baroque brass frame; the hammered one is used, `assets/plate.webp`, 1920 × 1080,
    185 KB), two boilers seen from above (the brass one with a gauge is used, its printed needle painted out so the
    board draws its own, `assets/boiler.webp`, 320 px, 30 KB), two cover pictures (the hex board with coloured steam
    and the Boiler is used at the top of the rules, `assets/cover.webp`, 1280 × 720, 164 KB) and a brass texture for
    the fittings' plates (`assets/brass.webp`, 256 px). With **Mirelo text-to-audio** (through Higgsfield), seven
    sound effects of 1 to 3 s: a fitting set down (clank), a ratchet click, steam through a pipe, a whistle (vent), a
    pipe bursting, a pressure release with a bell (Boiler), and a factory whistle (the end); trimmed, loudness
    normalised and saved as mono MP3 of 8 to 25 KB (`assets/sounds/`, 107 KB in all). The rejected pictures are not in
    the repository. The game's folder is about 0.6 MB.
  - *The board* (`board.js`, `board.css`): the plate fills the board; the hex board sits in a brass rim; fittings are
    SVG (brass plates, copper pipes drawn as a dark under-stroke, copper and a highlight, so that the later of two
    crossing pipes bridges the earlier one; flanges at the ports); the Boiler picture with an SVG needle that rises with
    the share of the board laid and with every front sealed; inlet valve wheels in the players' colours, the one on turn
    turning. A placement turns the fitting into place (up to half a turn, a ratchet click per sixth), lands with the
    clank, then every front it moves travels at once, a pipe at a time as the rules move them, as a glowing puff in its
    player's colour with its trail growing behind it and the hiss of steam; a vent puffs and whistles, a burst flashes
    and bangs, a seal glows the Boiler and rings. `whenIdle()` waits for all of it, so AI players' moves play one
    after another. The status (whose turn, the pile, how to win) sits at the reader's top left on a brass plaque and
    turns with the board; the seat plates show points, fittings in hand and how a front ended, and the winners'
    plates the Winner badge (games-service D-235). Sounds go through the board kit's `playSound`, so the table's sound
    setting and volume apply; a cue whose file has not loaded plays a small synthesised stand-in. The browser's
    *reduced motion* setting shortens every animation to a moment (the platform has no setting of its own).
  - *The phone* (`deck.js`): the board around the player's front, turned so their own edge is at the bottom, or the
    whole board; the three fittings on a brass tray, each drawn as it would be placed. Tap a fitting to pick it, tap it
    again, swipe across it (a sixth for every 40 px) or use the arrow buttons to turn it; the map shows it on the cell
    the front faces with the route the steam would take, the routes of other fronts it would move, and a sentence on how
    each would end. **Place** sends it, with the move number seen (E-086).
  - *Checks:* `scripts/e2e/copper_pipes.py` (shard 3) plays a whole game with a board, two phones (one at 320 × 568)
    and two AI players: the board's parts, privacy of the hands, the phone layout rules, the rules sheet with both
    pictures, turning by tap and swipe, the preview, the sounds asked for, the Winner badge and the summary.
- **E-090 · 2026-12-13 · Klaus** — **Copper Pipes after Klaus played it.** His words: "The Yellow pipe is difficult to
  see vs. the unused pipes. Perhaps make the unused pipes darker? / when rotating a tile on the deck (phone), I would
  like this to be animated, so that it's better visible how it changes. / On the phone we see a enlarged version of
  the play area. Can we do a two-finger drag of the whole map in that resolution, i.e. with two fingers I could move
  the viewpoint? We do not need pinch or squeeze, i.e. it does not need to scale. If we can do that, we would need also
  a "refocus" to put the current tile back into the middle. / At the end of the game, the winning pipe should somehow
  be highlighted, e.g. with a pulsing line, or an animation of steam bubbles going through the willing pipe / When a
  player is vented or connected to the boiler and does not play anymore, the nameplate should show that. We can either
  do steam animation in all active nameplates and stop animating with the player cant move anymore, or use a different
  color when the animation is too complicated." *Implementation (Claude):*
  - *Unused pipes* are a dull, dark copper (`--cp-pipe` #3a2619, a dim highlight, darker flanges), on the board and on
    the phone's map; the fittings in your hand stay bright. Every platform player colour has at least 3:1 contrast
    (WCAG's for graphics) against the unused pipes and the empty cells: `tests/copper-pipes-board.test.ts` computes it
    from `board.css` for all eight colours (yellow over 8:1, red the lowest at about 3:1), and the browser check
    measures it as drawn (yellow 9.6, sky 6.4, red 3.6, green 7.7 against the pipes). Trails are a little wider.
  - *Turning on the phone* is animated: a fitting is drawn unturned and turned by a CSS transform about its centre,
    0.18 s, eased, counting on past a full turn so it always turns the short way; on the tray and on the map together.
    The preview (route and sentence) is redrawn once the turn has finished. Turning sends nothing to the table.
  - *Two fingers move the phone's map* at its scale, without zooming (pointer events; `touch-action: none` on the map,
    so the browser neither scrolls nor zooms it; one-finger taps still work); the middle stays within the board.
    **Refocus** glides back to your front's cell (and to the close-up). *When it re-centres by itself:* while you have
    not moved the map, it always shows your front (so also when your turn comes); once you have moved it, it stays
    where you put it, also across turns, until Refocus or the Whole board / Close up button.
  - *The end:* every winning pipe (all of them on a tie or with a team) glows and pulses in its player's colour, with
    five puffs of steam travelling along it (SVG `animateMotion`), drawn once the last move has played and kept while
    the board shows the final screen, until Awards and Results. Reduced motion: a steady glow without the puffs.
  - *Seat plates:* by games-service's badge convention (developer guide, *Badges on seat plates*; D-235), with the
    platform's `seatPlates(…, extra)`: every plate carries one badge on its top edge. A running front's badge is
    **Steam** in the player's colour, its little steam cloud puffing; a front that is out gets a quiet brass badge with
    an icon, **Vented**, **Burst** or **Boiler**, and its plate is dimmed and desaturated (the game's CSS, `:has`);
    **Winner** in gold replaces it at the end. No platform change was needed. To keep the inlet valves clear of the
    badges (at least 6 px, as the convention asks; checked for every layout and number of players in the test above,
    and as drawn in the browser check), the board's cells are a little smaller (circumradius 52 instead of 54) and the
    valves smaller and closer to the rim.
- **E-091 · 2026-12-13 · Klaus** — **Copper Pipes, second round, after an 8-player game on the table and an iPhone.**
  His words: "we should move the status box to the free space to avoid overlap in the 8 player game, see screenshot.
  The orange rect shows a possible place / I can see the badges that show steam/boiler/vent, but I can not see animated
  steam / on the phone the playing field display clips the border of the area where it should be inside. See
  screenshot 2 / The "Refocus" and "whole board" should get a semitransparent background so that the words are better
  to see, / The frame around the winners nameplate should the thicker and pulsing". *Implementation (Claude):*
  - *The status box* moved from the corner (where it covered the north-west plate with 8 players) to the free space
    left of the hex board, below the north plates (400 × at most 156 px, middle at 320, 250); with the board facing
    north it sits at the mirrored place, turned, and a remote board turned to an east or west seat gets its own place
    beside the board (`STATUS` in `assets/geometry.js`). `tests/copper-pipes-board.test.ts` keeps it at least 6 px from
    every plate, badge, inlet valve, the board's rim and the platform's Lobby and tool buttons, in every facing and
    every layout and player count; the browser check measures it as drawn.
  - *Steam on the badges:* the steam was an SVG cloud whose three circles moved by 1 to 3 px and changed size a little
    within a 15 px icon, too little to see at the table (the animation did run: the browser reports it running; the
    platform has no reduced-motion setting of its own, only the browser's). Now three small puffs (HTML elements, which
    every browser animates) rise one after another from the cloud and fade, 2.7 s each. Badges of fronts that are out
    have none; with the browser's reduced motion there are none either. The browser check asserts the puffs' animation
    runs on every running badge and is absent on Vented, Burst, Boiler and Winner badges.
  - *The phone's map in Safari:* the map was placed by a CSS transform on an SVG group, which Safari most likely
    turns and moves about another origin than Chromium (the board sat off centre and outside its rounded frame). The map is now placed by
    an SVG `transform` attribute (the glide to Refocus is animated in script); the map's box clips to its rounded
    inside (overflow hidden, with the mask Safari needs to clip a transformed SVG), and the brass frame is drawn on top
    of it. The browser check checks the clipping, the frame on top and that the front is in the middle of the map; it
    runs the phones in Chromium in CI, and in WebKit with `E2E_PHONE_BROWSER=webkit` where WebKit is installed (it
    passed here). CI does not install WebKit: that would change every shard's browser setup (E-080), so it is left out.
  - *Refocus and Whole board:* a translucent dark background (the plate at 72 %, a slight blur) and a light border,
    44 px high.
  - *The winners' plates:* a 5 px gold frame (#ffd23f, the guide's Winner gold) that pulses with a gold glow, 1.3 s;
    steady with reduced motion. Gold rather than the winner's colour, so the frame reads as "Winner" whatever the
    colour, matching the badge. Restyling a plate's frame from the game's stylesheet is how this repository's other
    games restyle the platform's plates (E-020); nothing of the platform changed.
- **E-092 · 2026-12-13 · Klaus** — **Copper Pipes: seeing your partner, and no uneven teams.** Klaus asked: "in the
  copper pipes game, when selecting "team", how do I see who is my team mate? And what happens when the number of
  players when starting the game is odd, e.g. 7". To four proposed changes he answered: "yes, add all four, no uneven
  teams". *Implementation (Claude):*
  - *The partner on the phone:* the status line reads "Team with Ann · 17 points · you 9" (the partner's name, the
    team's points, your own). The seat's view carries `partner` (public facts: who sits where and plays with whom).
  - *Team marks on the board:* the board view carries `teamMark` (A to D by team, the same for both partners); each
    plate's badge (games-service's badge convention, D-235, as for Steam, Vented, Burst, Boiler and Winner) begins with
    a small dark chip with the letter. The badge clearance test assumes the wider badge (130 px), and the inlet valves
    keep their 6 px. The result table's columns are Player, Team (the letter), Team points, Points, Pipe, End.
  - *The partner's pipe on the phone's map:* drawn under its trail with a wide dashed outline in the partner's colour,
    only with teams; nothing beyond the view (every pipe is public).
  - *No uneven teams:* with Teams ticked and 1, 2, 3, 5 or 7 players everyone plays alone (as since E-086), and now the
    game says so: the board's status box carries "Teams need 4, 6 or 8 players: everyone plays alone." for the whole
    game; each phone shows it once as a toast at the start and in its status until everyone has placed a fitting; the
    setting's label is now "Teams of two, partners opposite (4, 6 or 8 players; otherwise everyone plays alone)", and
    the rules for players say it too. The platform cannot grey out or explain a setting by the number of players (a
    setting's `when` depends only on other settings), so nothing of the platform changed. The views carry it as
    `notice`. Tests: the partner's name in every seat's view and equal marks for partners, different across teams, at
    4, 6 and 8 players; no partner and no marks without teams; the notice at 1, 2, 3, 5 and 7 players with Teams ticked
    and none without; the result table's team letters. The browser check now plays its game in teams (two marks, each
    twice; "Team with" on both phones; the partner's dashed pipe).
- **E-093 · 2026-12-13 · Klaus** — **Last Card: AI levels.** Klaus asked that every game with AI players offers a level
  or a character for the lobby's "New AI players" choice (games-service D-392); Last Card had one strategy. Asked
  "Should I add AI levels to Starforge and Last Card? … Both would be tuned with simulated games so the levels really
  differ", he answered "Yes". *Implementation (Claude):*
  - *The option:* `ai.options` has `level` (Easy, Normal, Hard; Normal by default, with a hint for each), so existing
    tables and the turn timer play as before. No *style* option: tuning showed that at four and more players the cards
    decide most games and no change of weights moved the win rate beyond about one point either way (a test player that
    saw the next player's hand won 27.7 % at four, par 25 %), so styles such as "aggressive" or "careful" would differ
    in looks rather than in play, and one of them would be the weaker for nothing.
  - *The agents* (`games/last-card/ai/agent.ts`, behind the game's `ai(view, seat, ctx, options)`; `aiFallback` and
    the turn timer play Normal) read only the seat's view; randomness only from the AI's own stream. **Easy** plays a
    card that fits at random, draws one time in ten although a card fits, plays wilds as freely as anything and calls a
    colour it holds at random. **Normal** is the former AI unchanged (moved from `rules.ts`, still exported from it):
    hit a nearly finished next player, keep wilds, play the colour it holds most of. **Hard** keeps Normal's rules of
    thumb and adds what it has seen: the cards it has not seen (the deck less its hand and the pile) and what each
    player was seen to lack give the chance the next player can follow each colour and card; it leaves one they likely
    can't (always with two players; at a larger table against a player about to go out), and a wild calls such a
    colour. With two players it values Skip, Reverse and Draw Two as an extra turn, most with a card to follow; at a
    larger table a Reverse turns play away from a player about to go out; of two cards with the same number or symbol
    it plays the other cards first (a way to change colour kept); a drawn wild is kept for later while nobody is close
    to going out.
  - *What the table has seen* (`seen` in every seat's view, public): the cards on the discard pile since it was last
    turned over (`pile`, by colour and kind), and per player what they were seen to lack (`lacks`): a player who drew
    instead of playing held no card of the colour to play and no wild then; per colour (and `w`) the cards they have
    taken since that could be one (a drawn card that doesn't fit is neither). Playing a colour, calling it with a wild,
    playing a wild, or keeping a drawn card forgets it; a new round clears it. The state carries it as `lacks`.
  - *Simulations* (`scripts/last-card-sim.ts`, `npm run sim:last-card`, following Copper Pipes' tool, E-087): whole
    games on games-service's runtime through each seat's view and options; the levels are seated in an order of each
    game's own, so no level always follows the same other one. Results (13 Dec 2026, 5000 games per line, to 200
    points, seeds from 1; no problem in any of the 60,000 games; win rates, par in brackets):

    | Table | 2 players (50 %) | 3 players (33 %) | 4 players (25 %) | 8 players (12.5 %) |
    | --- | --- | --- | --- | --- |
    | Hard against Normal | 54.8 / 45.2 | 33.7 / 33.0 | 25.4 / 24.6 | 12.5 / 12.5 |
    | Normal against Easy | 88.7 / 11.3 | 54.2 / 12.5 | 40.1 / 10.0 | 17.5 / 7.5 |
    | Hard, Normal, Easy | 73.7 / 67.5 / 8.8 | 47.4 / 45.1 / 7.5 | 34.1 / 32.7 / 8.2 | 15.2 / 15.7 / 6.5 |

    With two players Hard clearly beats Normal (95 % interval 53.4–56.1 %); at three and four it is a little ahead and
    at eight even: the target of Hard clearly ahead at every size is not met there, as the cards leave too little to
    play for (see above). Normal beats Easy clearly at every size.
  - *Tests* (`tests/last-card-ai.test.ts`): the option and its default; each seat's option reaches its agent; Normal
    plays exactly the moves and scores of the AI before levels for fixed seeds at 2, 4 and 8 players (recorded with
    version 2026.12.02.1); every level chooses the same when the others' hands and the draw pile are dealt anew (only
    the view counts) and the view holds no other hand; what the table has seen, step by step; and a short simulation
    in `npm test` (3,500 games at 2, 3, 4 and 8 players) failing on any refused move, missing move, stall, crash or
    replay mismatch, with Hard ahead of Normal by more than 6 points and Normal of Easy by more than 50 with two
    players, and Easy at least 5 points behind both at 3, 4 and 8. The rules for players say what each level does.
- **E-094 · 2026-12-13 · Klaus** — **Copper Pipes, third round, after an 8-player game (Klaus and seven AI players).**
  His points, each binding: the status box overlaps the frame's corner ornament; let one finger pan the phone's map;
  replace *Whole board* and *Refocus* by a tap on the map; a setting for two fittings in a hand; why he once held two
  fittings with fittings left in the pile; the time per move in the statistics; ties (all who share the top score win,
  "Bob and Alice win", "Bob, Alice and Mike win"); a ranking on the board at the end; the Boiler as a setting.
  *Implementation (Claude):*
  - *The status box* moves 54 px to the right (about three "M" of its 22 px Georgia title) and its mirrored place when
    the board faces north by as much the other way (`STATUS` in `assets/geometry.js`); turned east or west it stays.
    `tests/copper-pipes-board.test.ts` now also keeps it 6 px from the plate picture's ornaments, measured from
    `plate.webp` as boxes (the four corners' scrolls and gears, the fleurs in the middle of each edge); the old place
    overlapped the top left scroll. The browser check asserts it starts at least 170 px from the left.
  - *The phone's map:* one finger drags it, as two fingers did (E-090); a finger that moves less than 10 px between
    down and up is a tap and moves nothing; one that moves further pans from where it came down and is no tap; a
    second finger also makes it no tap. **A tap switches** between the close-up and the whole board; from the whole
    board it goes to the close-up centred on your front's cell again (the old Refocus). The two buttons are gone. *What
    a tap does when the map has other uses:* it has none: a fitting always goes on the cell your front faces, picked
    and turned on the tray, so a tap on the map only switches the view. With your front out of play the map shows the
    whole board, and a tap there only centres it again. Until the first tap a small label at the map's foot says what a
    tap does ("Tap for the whole board" / "Tap for the close-up"). Mouse and pen work the same way.
  - *Fittings in each hand* (the setting `hand`, 3 by default or 2): a table's choice before the start, so a manifest
    *setting*, not an *option* (games-service's glossary: options are an AI player's). The state keeps `handSize`; the
    rules refill to it; the views carry it; the AI players count the others' hands from the view as before and read
    nothing new (their look-ahead already works from the fittings they keep and the one they draw). A table updated
    mid-game finishes its game with three.
  - *Two fittings in Klaus's hand with fittings in the pile at the end:* **a rule, not a bug.** When the pile is empty,
    hands shrink (E-086); when a front goes out, its hand goes back to the pile and every running player draws up
    again at once. So a running player holds fewer than the hand size only while the pile is empty, and fittings in
    the pile at the end ("6 fittings in the pile") are the hands of the fronts that went out last, when nobody running
    was left to draw them. Checked over 900 simulated games at 2, 4 and 8 players (37,419 moves): never a short hand
    with fittings in the pile; a short hand with an empty pile 175 times. `tests/copper-pipes-settings.test.ts` keeps
    it so for hands of 3 and 2 and checks that everyone draws up when fittings come back. The phone now says it when
    it happens: "The pile is empty: you hold two fittings, not 3, until a front goes out and its fittings go back to
    the pile." The rules for players say it too.
  - *Time per move* (the statistics' *Moves and time*) is the platform's (games-service `apps/table-host/src/stats.ts`,
    D-140), the same for every game here: a move's time is the time since the game's previous step (any player's move,
    a timer, the start), less the time the game stood paused. Two things count that are not thinking: the board's
    showing of the moves before (phones follow the board, D-143, so the player sees their turn only once it has been
    shown; up to the 20 s pacing timeout), and **time the player's phone was away**: a locked phone disconnects, the
    game waits for that player without pausing (D-119), and all of it counts. Reproduced on a table here: the phone
    went away for 15 s during an AI player's move, came back, placed within half a second, and the statistics show a
    15 s move. A phone that locks between turns in an 8-player game (seven AI moves at the board's pace) makes a move
    of minutes that took the player seconds, which fits Klaus's 342 s. Copper Pipes keeps no time of its own, so nothing
    in it was wrong; the fix belongs to games-service and was not made here: count a move from when the mover's phone
    got the update that gave them the turn (after the board showed what came before), and leave out the time that
    seat's phone was away (its `disconnected`/`reconnected` log records) as paused time is left out. Every game here
    shows the same statistic and has the same problem; none overrides it.
  - *Ties:* with Longest pipe every side with the highest score wins (E-086's tie-break by who stayed in play longer is
    gone); with teams a tie of two teams makes all four partners winners; Last front running shared the win already.
    The board says "Bob (AI) wins", "Bob and Alice win", "Bob, Alice and Mike win" (`winnersText` in
    `assets/geometry.js`, the SDK's `list` wording, which the result text uses); the phone "You and Bob win". The
    platform handles several winners: `highlights.winners` is a list, the Winner badges and the gold frames are per
    seat, the awards are the game's own and are given to seats whatever the winners, and the statistics read no
    winner. Tests: two and three level at the top, two teams level, the old tie-break's case, survival, and 60 whole
    games.
  - *The ranking:* once the last move has played, a box below the status box, left of the hex board (`RANK` in
    `assets/geometry.js`, 340 × up to 300 px): a line per side (with teams both partners, "Ann & Cleo"), its place
    (shared places share a number), names with their colour dots and the points (with teams the team's; in Last front
    running how long the front lasted: "running" or "out at 23"); the winners in gold. Facing north it is at the
    mirrored place; turned east or west, beside the status box. The board test keeps it 6 px from the status box,
    every plate and badge, valve, the rim, the buttons and the ornaments; the browser check measures it at 2, 4 and
    8 players (no overlap with cells, plates, badges or the status box; every name fits).
  - *Boiler in the middle* (the setting `boiler`, on by default): off, **the middle is an ordinary cell**: fittings go
    there and fronts pass through it (`resolve(…, boiler)` in `pipes.ts`). 61 cells and 60 fittings, so one cell stays
    empty at most; the game still ends when nobody running holds a fitting. Considered and left: a sealed plate (a
    dead cell that would burst or stop fronts) changes the play more than taking the Boiler away asks. Without the
    Boiler nothing seals, the board draws a cell in the middle and no Boiler, gauge or lamps, the status says "longest
    pipe wins", the phone's map has no Boiler, and the awards Boiler Hero, Pressure Valve and Near Miss are not given.
    The AI players value a running front without the Boiler's chance; the Boiler-runner then plays its other weights
    (steady pipes off the rim; its hint says so). The rules for players carry the Boiler in one section of its own,
    named by the setting: the platform shows one `how-to-play.md` whatever the settings, so the Boiler cannot vanish
    from it entirely when it is off; a games-service feature (sections shown by setting) would allow that, and is
    worth asking for. The manifest's hints no longer name the Boiler (and no longer say "8 more", left from before
    E-086 chose doubling).
- **E-095 · 2026-12-13 · Klaus** — **Copper Pipes: players' chosen colours, and a pressure gauge for the time limit.**
  - *Colours:* Klaus chose green in the lobby; the phone drew his preview route yellow. The route was the old fixed
    route colour, and the phone looked colours up itself with a yellow fallback. Now the phone takes every colour from
    the platform's `playerColor(info, seat)` (the lobby's choice), and its own route is drawn in the player's colour,
    with a wide outline under it saying how it ends (red: out at the rim or in a burst, green: the Boiler). The board
    already used `playerColor` everywhere (steam, trails, valves, fronts, lamps, the winning pipe, badges, the
    ranking's dots); the board has no preview; the winners' frame stays gold (E-091); the seat plates are the
    platform's. A test keeps both modules on `playerColor` and off any seat default; the browser check gives Klaus
    green, as in his screenshot, and checks his route and front on the phone and his valve on the board.
  - *The pressure gauge:* only with *Seconds per turn* above 0. A brass gauge (SVG in the board's brass style: riveted
    bezel, cream dial with ticks and a red last quarter, a needle drawn apart so it turns; drawn rather than generated:
    it stays sharp at any size and the needle must move anyway) sits to the right of the plate of the player on turn,
    as that plate reads (so left of a plate at the top, above the one at the east edge), a little towards the board,
    turned with the plate (`GAUGE`, `gaugeXY` in `assets/geometry.js`, from the plate's drawn width). It fades in once
    that player has used 2 s of their time, and only while the board is not still showing earlier moves; the needle
    shows the time used; in the last second it shakes; at the limit it bursts (it swells and flies apart in brass
    shards) with the burst sound already in the set, and when the table places for the player (`placed` with `auto`)
    before the board's clock got there, it bursts then. People and AI players alike. *Timing:* from the platform's
    turn timer, `remainingMs(info, "turn")` (the rules' `ctx.setTimer`, deadline in host time); the browser's clock
    only interpolates between the table's messages, for drawing; views carry only `turnMs` (public, from the setting)
    and draw nothing random. Tests: the board test keeps the gauge 6 px from every plate and badge (its own and the
    next), the valves, the rim, the status box and the ornaments, for plates 240 to 300 px wide in every layout of 2,
    4, 6 and 8; the browser check plays 8 seats of people with 5 s per turn nobody uses: at every seat (the rotated
    ones at the top and sides too) the gauge shows only after 2 s (the needle at least 40 % round when it first shows),
    clear of plates, badges, cells and the status box, shakes in the last second and bursts with the sound; and never
    shows in the game without a time limit.
- **E-096 · 2026-12-13 · Klaus** — **Copper Pipes: which character wins most at the same level.** Klaus asked for
  enough simulated games over 2, 4 and 8 players, seat rotations, both ways to win and the Boiler on and off to see it,
  the results kept in the repository, and no retuning without asking. *Implementation (Claude):*
  `scripts/pipes-characters.ts` (`npm run sim:characters`) runs the simulation tool (E-087, now with `--no-boiler` and
  `--hand 2`) over that matrix in parallel jobs, the four characters at one level around the table, turned a seat every
  game (two alternating line-ups at 2 players so every pair meets). 108,000 games (3000 per line), no problem in any;
  the whole table with 95 % intervals is `docs/copper-pipes-characters.md`. In short: in the default game (Longest
  pipe, Boiler on) **Long-pipe is the strongest** at every level and size (Hard 64.2 % at 2 players, par 50; 29.1 % at
  4, par 25; 14.3 % at 8, par 12.5) and **the Boiler-runner the weakest** (Hard 38.8, 20.7 and 12.2 %; Normal 43.6,
  18.4 and 9.9 %, 79 % of par, the lowest anywhere); Cautious and Saboteur near par. Without the Boiler the order turns:
  Long-pipe a little under par (Hard 46.1 % at 2, 22.0 % at 4), Saboteur a little over (54.7 and 27.6 %). In Last front
  running they are level within about 3 points, except Normal's Long-pipe ahead at 4 and 8 players (28.9 and 16.7 %).
  Clearly weak or dominant? Not overwhelming either way (79 % to 128 % of par), but Long-pipe is clearly ahead and the
  Boiler-runner clearly behind in the default game. Nothing was retuned; the place to start, if Klaus wants it, is the
  Boiler-runner's `boiler` and `seal` weights (it seals early with a short pipe while doubling pays a long one).
- **E-097 · 2026-12-13 · Klaus** — **Copper Pipes: the board's Awards and Results button in brass.** Klaus: the plain
  yellow pill over the frame's ornament looks out of place on the steampunk board; a themed button, with Higgsfield
  art (pre-approved). Binding: only in Copper Pipes, otherwise drop it; no games-service change. *Implementation
  (Claude):* a riveted, hammered brass plate made with Higgsfield (GPT Image 2.6, one image, about one credit; no
  text in it), cut out and saved as `assets/button.webp` (480 × 142, 19 KB), drawn as the button's `border-image` so
  the rivets keep their shape at any width, with a light wash behind the dark text. **A platform override, touching no
  other game:** the platform's `#stats-button` and `#result-button` sit outside the game's board and a game's stylesheet
  stays in the page after the game (`useStyles`), so every rule is scoped `body:has(.cp-root[data-copper-pipes])`, the
  root of Copper Pipes' own board; the platform empties the game layer when another game or the lobby comes, and the
  Game Viewer mounts no board. The image's URL is set on `body` by the board's `mount` (through `assetUrl`, so remote
  boards get it too) and removed in `destroy`. Only looks change (border, background, font, colour, shadow); the place
  in the corner, the size, the label, the focus outline and the click are the platform's. A reload on the last screen
  shows the results, as before; a remote board shows the brass button as the table's does. Browser check: the button
  in brass on Copper Pipes' last screen with the text at 4.5:1 or more against the brass as drawn, then Done, Liar's
  Dice started from the lobby, and the button's computed border, background, colour, font and shadow equal to the
  platform's own as measured before Copper Pipes was chosen. extra-games has no `docs/platform-overrides.md`; this
  record is the override's note.
- **E-098 · 2026-12-13 · Klaus** — **Copper Pipes: choosing who starts.** Klaus has started every game so far, as the
  only person among AI players. His decisions, binding: a starter phase in which the board's status box says how the
  first player is chosen, **Random** by default, or **a tap on a seat plate** picks that player; **Start** on the board
  begins; with Random a light show on the plates (fast, slowing after about a second, stopping on the player drawn
  within another second, in the players' colours, a tick and a chime); the choice is the rules' (`ctx.random()` at
  Start) and every screen shows the same show; **the phones get no Start and no choice**: the board only; **AI players
  alone don't wait**: the draw starts at once with the same show; **with teams the choice is a player** (and so their
  team), and Random draws among all players. *Implementation (Claude):*
  - *How the board acts without a move:* the board can send intents for the people at the table (`boardIntents`,
    `ctx.act`), but an intent counts as that player's move in the platform's statistics (time per move, E-094), which
    must not see this phase. So the board **fires timers early** instead (`skipTimers`, `ctx.skipTimer`, allowed on a
    board with board control): the rules set a timer `start` and one `pick<seat>` per player in the starter phase; a
    tap on a plate fires that seat's pick timer (it picks the player, a second tap goes back to Random, and the timer is
    set again), Start fires `start`. Timer steps are no one's moves, and the first move's time runs from Start (a test
    reads it from the platform's statistics: 3.0 s after 4 minutes of choosing). The manifest lists the nine timers.
  - *The state:* `phase` "starter" before "playing"; `starter: { pick, draw }`, the draw `{ seat, seed, random }` set
    at Start: the first player (`ctx.randomInt` over the players in playing order, or the pick) and a seed, also from
    `ctx.randomInt`. The board's light show is a pure function of the seed and the table (a small seeded stream in
    `board.js`), about 20 lights over 2 s, its last one on the drawn player; views draw nothing random. Play goes on
    in playing order from the first player; the turn timer starts at Start. A placement in the starter phase is refused
    ("The game has not begun: choose who starts and press Start on the board") and changes nothing; AI players answer
    nothing then.
  - *Nobody presses Start:* the `start` timer runs out after **5 minutes** and the table draws (the pick, if one was
    tapped). *AI players alone:* the draw is made in `setup`, the game begins at once, and the board shows the same
    light show when it first sees the game (it holds AI moves until it has, through `whenIdle`). *The last person
    exchanged for an AI player during the starter phase:* the game begins at once, as with AI players alone, with the
    pick if one was tapped, else a random draw. A person exchanged for another person changes nothing.
  - *The board:* the status box (larger while choosing: up to 240 px, grown downwards; the board test keeps it clear
    like the usual box) reads "Who starts?", "Random draw · or tap a player's plate to choose" or "Ann starts · tap the
    plate again for Random, or another player's", with a brass **Start** button ("Start: draw who starts", "Start with
    Ann"); the picked plate's badge is **Starts**. Plates take taps only in this phase and only on a board with board
    control; elsewhere it says "chosen on the table's board". The phones say "Who starts?" and what the table has
    chosen so far. The Game Viewer describes the steps ("Ann picked to start", "Ann starts (drawn at random)").
  - *Tests:* `tests/copper-pipes-starter.test.ts`: waiting with people at the table (no move, no AI move, a refused
    placement leaves the state as it was), a pick and a second tap, Start with the pick, Random from the game's random
    numbers (the same seed the same player and show; every seat comes up), teams, AI players alone, nobody pressing
    Start, the last person exchanged for an AI player (with and without a pick), the statistics, replay. The browser
    check taps Jo's plate (Jo is not first in playing order), presses Start and sees Jo place first, and in the
    8-player game leaves Random, presses Start and checks the show lights at least 8 plates and ends on the plate of the
    player whose phone gets the first turn.
- **E-099 · 2026-12-13 · Klaus** — **Copper Pipes: the rules for players stay static and mark what a setting may
  leave out.** E-095 kept the Boiler in one section of `how-to-play.md` because the platform shows the same rules
  whatever the settings are, and asked whether games-service should show sections by setting. Klaus: no, static rules
  are better; the rules say when a part may not be in the game. `how-to-play.md` now says that some parts
  are game settings and that a part marked *if enabled in the game settings* may not be in the game being played; the
  Boiler, Teams and Time sections carry that mark in their headings, and *Last front running* names the Boiler the
  same way. No games-service change.
- **E-100 · 2026-12-13 · Klaus** — **Copper Pipes: Fittings in each hand is a choice, not a number to type.** Klaus:
  the setting is either 2 or 3, so a choice fits better than a number pad. The manifest's `hand` is now an `enum` with
  the values "3" and "2" (default "3"); the rules read it with `handSizeOf` as before, so a table that remembered the
  old whole number still starts with it (tested). No games-service change; the screenshots and the video are not
  retaken for it.
- **E-101 · 2026-12-13 · Klaus** — **Copper Pipes: the phones learn who starts only after the board's draw, and a
  front that is out gets one line, not an empty tray.** From a recording of a game: about 1 s after Start, while the
  board still said "Drawing who starts…" and the plates were lighting up, Klaus's phone already said "Paul (AI) is
  placing"; and after his front was sealed in the Boiler the phone showed a large empty gold box with "—" in it.
  *Implementation (Claude):*
  - *Why the phone knew:* Start is a timer step (E-098), and the platform holds back from the phones only what an AI
    player's move caused until the board has shown it (games-service D-143); so the phones had the drawn player at
    once, while the board played its 2 s show. games-service D-396 (on its `main`, not yet in the pinned release)
    holds a game's clock after an AI player's move, not after a timer step, so it does not cover this either.
  - *The rules hold the turn:* a Random draw started from the board goes to a new phase, `drawing`, for
    `DRAW_SHOW_MS` (2.6 s; the timer `go`), then to `playing`. Meanwhile nobody may place ("Wait: the board is drawing
    who starts"; the state unchanged), the seats' views name nobody (`turn` -1, no draw; the board's view keeps the
    draw for its show), so the phones say "Drawing who starts…" and AI players answer nothing; the turn timer, and so
    the pressure gauge, starts at `go`, and the first move is timed from it. Chosen over phones counting the show's
    length themselves: one place decides, it also keeps AI players and a person drawn from placing early, and a phone
    needs no clock. The show (`drawSteps`, moved to `assets/geometry.js`) ends by 2.3 s for every seed and table, as a
    test checks, so the 2.6 s cover it. A picked player needs no show and starts at once, as before; so do AI players
    alone and a table whose last person was exchanged for an AI player (no phone to keep it from; the AI players wait
    for the board's show through `whenIdle`, D-141).
  - *The tray of a front that is out:* one short brass line in place of the tray, in the phone's words: "Sealed in the
    Boiler: 38 points", "Vented at the rim: 19 points", "Burst: 12 points"; in Last front running "Vented at the rim:
    out after 23 moves" (the move it went out in); at the end a front still running "Still running at the end: 30
    points". The map may then grow to 55 % of the screen's height (40 % with a tray). A running player with an empty
    hand while the pile is empty keeps "No fittings left" in the tray, and the pile line under the map now says it for
    an empty hand too ("The pile is empty: you hold no fitting, not 3, until a front goes out and its fittings go back
    to the pile. Your turns pass meanwhile.").
  - *Checks:* `tests/copper-pipes-starter.test.ts`: during the draw no seat's view names the player, nobody may place,
    AI players answer nothing, the next timer is `go` and the turn time starts after it; a pick starts at once; the
    show ends on the player drawn inside 2.6 s for every seed at 2, 4 and 8 players; the first move is timed from the
    end of the show. The browser check: 0.8 s after Start every one of eight phones says "Drawing who starts" and names
    nobody, and none may place; the show (recorded light by light) ends on the player whose phone then gets the turn;
    a phone whose front went out during the game shows one line of at most 60 px matching those words.
- **E-102 · 2026-12-13 · Klaus** — **Copper Pipes after playing on the table: a larger, mounted gauge, at least 5 s a
  turn, a 2 s heat-up with a hiss, AI players that seem to think, quieter steam, a map that follows you, choosing
  before your turn, a shorter phone status.** Klaus's points, each binding. *Implementation (Claude):*
  - *The gauge* is 1.5 times as large (radius 36 px, 72 across) and mounted on the plate of the player on turn: a
    short brass pipe with a flange from the plate's right end (as the plate reads) into the gauge, on the board's rail
    where Klaus marked it. The dial and its riveted brass bezel are a picture made with Higgsfield (GPT Image 2.6, one
    image, about one credit; no needle, no text; cut round and saved as `assets/gauge.webp`, 200 px, 10 KB); the
    needle, a heat glow and the shards stay SVG layers so they move. Its place (`gaugeXY` in `assets/geometry.js`):
    14 px beyond the plate's end, moved towards the board by the least of 4 to 40 px that keeps 6 px from the board's
    rim and the status box (facing south and north) and, where it can, from the plate picture's ornaments. The board
    test keeps it 6 px from every plate and badge (its own and the next), the valves, the rim and the status box for
    plates 240 to 300 px wide at 2, 4, 6 and 8 players; by the side plates (east and west) and the 6-player south-west
    and north-east plates the corner scrolls reach the rail, and the gauge overlaps them by less than its radius (the
    middle plates keep 6 px from every ornament). The browser check measures it 68 to 76 px across at all 8 seats,
    its pipe touching the plate on turn.
  - *Seconds per turn:* 0 (no limit) or at least 5. The setting already steps by 5 from 0, but the platform does not
    enforce a step (a 3 could be typed, and a table remembers a game's settings, games-service D-325), so the rules
    play 1 to 4 as 5 s (`turnMsOf`); the label says it: "Seconds per turn (0 = no limit, else at least 5)".
  - *The last 2 s* (was 1): the gauge glows red, shakes, and a hiss rises to the burst: the steam sound looped, its
    pitch (0.8 to 1.7 times) and volume ramping up with Web Audio until the burst (`hiss` in `assets/sounds.js`; a
    filtered-noise stand-in while the file loads); a placement in time stops it. The browser check: at every seat the
    heat-up starts with the needle at 10 to 55° (2 s left of 5 is 27°; 1 s would be 81°), and the hiss is heard.
  - *AI players seem to think:* once the board has shown everything, it answers the platform's "may the AI move?"
    (`whenIdle`) one second later when the player on turn is an AI player. The rules and simulations (no board) are
    unchanged; people's move times don't include it (the platform measures a person's move, not an AI's wait).
  - *Volumes:* the steam (flow) and the placement's clank at 40 % of before; the burst as before; the light show's
    ticks 0.3 and chime 0.5, the end's jingle 0.6, a plate's tap 0.4, to sit with them.
  - *The phone's map after your placement* glides back to the close-up on your front's next cell (also when you had
    moved it or chosen the whole board); with your front out, as before.
  - *Choosing before your turn:* the views give every running player the preview of their own fittings on the board as
    it is (they used to only on turn), so a fitting is picked as soon as the hand shows; tap, swipe and the arrows turn
    it, the map shows it with its route ("Now: Your steam goes 2 pipes and waits.") and follows the board as others
    place. Only Place waits: disabled, reading "Wait for your turn". The pick and its turn are kept when the turn
    comes, unless that fitting left the hand. The rules refuse a placement out of turn, as before.
  - *The phone's status* is two lines shorter: what is happening and your points share a line, the preview's sentence
    keeps no empty line under it, less padding. On a 390 × 844 phone, Place ends at about 690 px without scrolling (the
    browser check asserts it is on screen).
  - *The Boiler at a fresh table is on* (the manifest's default; the browser check reads it on the rules sheet's
    settings). A table that last played without it begins the next game without it, because the platform keeps each
    game's last settings (D-325): if Klaus once turned it off on that table, that is why, and not a fault.
- **E-103 · 2026-12-13 · Klaus** — **Copper Pipes: the phone's map glides, and a double tap switches it.** Klaus
  mis-tapped several times when he meant to drag with one finger. *Implementation (Claude):* a **double tap** (two taps
  within 300 ms and 30 px) switches between the whole board and the close-up (centred on your front's cell again); a
  single tap does nothing; a drag never counts as a tap, nor does a tap after a drag; the map keeps `touch-action:
  none`, so the browser's own double-tap zoom stays off. Every change of view glides in 0.45 s, ease-out, middle and
  scale together, so the whole board and the close-up zoom into each other and a re-centre never jumps; with the
  browser's reduced motion it is at once. The hint reads "Double-tap for the whole board" / "Double-tap for the
  close-up" until the first switch; the rules for players say it. Browser check: a single tap changes nothing, a
  double tap shows the whole board with the scale passing through values in between, a drag followed by a tap is no
  double tap, a double tap brings the close-up back centred.
- **E-104 · 2026-12-13 · Klaus** — **Copper Pipes: an AI player's extra thinking time varies from 0.5 to 1.5 s.**
  Klaus: a fixed second (E-102) looks mechanical; a time between 0.5 and 1.5 s seems more like thinking. The board's
  `whenIdle` waits `aiThinkMs(moveNo, seat)` once everything has been shown: a hash of the move number and the seat, not
  a random draw, so every board waits the same and a replay or recording is repeatable. The rules, simulations and
  people's move times are untouched (as in E-102). Test: `tests/copper-pipes-think.test.ts` (range, spread, same
  result for the same move).
- **E-105 · 2026-12-13 · Klaus** — **Copper Pipes' sounds: the burst loudest, nothing loud; a hiss without a dip; a
  gauge that glows red.** Klaus: "Fix the sounds. It should not be too loud anyway. But the relative level is most
  important, burst should be highest." From his recording: the Boiler's seal played at full gain and peaked at about
  -8.5 dBFS, above the gauge's burst (-9.8); the turning clicks of AI players' fittings played at 70 %; the rising hiss
  dipped about 10 dB for some 0.4 s just before the burst; and the gauge's red heat lay under its opaque dial picture.
  *Implementation (Claude):*
  - *One table of gains* (`GAINS` in `board.js`), set from each file's own true peak and loudest moment (ffmpeg,
    `ebur128=peak=true`: burst -5.3 dBFS / -16.8 LUFS, seal -2.0 / -18.9, end -4.7 / -15.2, flow -6.4 / -16.1, vent
    -10.4 / -17.8, place -2.2 / -19.8, rotate -1.8 / -28.2). Before → after: pipe burst 1.0 → 0.9; gauge burst 0.8 →
    0.9; seal 1.0 → 0.35; end jingle 0.6 → 0.45; vent 1.0 → 0.4; steam 0.4 (at most) → 0.4; hiss 0.55 → 0.45;
    placement 0.4 → 0.3; turning clicks 0.7 → 0.2; light-show chime 0.5 → 0.25; light-show ticks 0.3 → 0.15; plate tap
    0.4 → 0.2. So the burst is the loudest by peak and by loudness and peaks at about -12 dBFS through the platform's
    own gain of 0.5; the seal and the jingle are about 5 dB below it (peak), everything else 4 dB or more below by both.
    The synthesised stand-ins (while a file loads) now play at the cue's gain too. `tests/copper-pipes-sounds.test.ts`
    checks the order from the table and the measured files (by hash, so a changed file asks to be measured again).
  - *The hiss* now loops only the steam recording's steady middle (0.72 to 1.68 s; `loopStart`/`loopEnd`) and starts
    there: the whole clip's own fade-out and fade-in made the dip each time the loop wrapped. Pitch and volume still
    ramp together. The browser check renders it offline as the board plays it (`buildHiss` in `assets/sounds.js`):
    its level every 100 ms never falls by more than 1 dB and rises by about 20 dB over 2 s.
  - *The gauge glows red:* the heat tint now lies over the dial picture (under the needle), strongest at the rim,
    blended so the dial shows through, and a red halo grows round the bezel; both rise over the last 2 s. The browser
    check reads the tint at about 0.5 s left (above 0.5 opacity) and takes close shots at 1.5 s and 0.5 s left.
- **E-106 · 2026-12-13 · Klaus** — **Copper Pipes: AI players think 30% shorter, 0.35 to 1.05 s.** Klaus, watching a
  recorded game: the game moves too slowly; where it is the AI players' own thinking time, make it 30% shorter.
  `aiThinkMs` (E-104) now waits 0.35 to 1.05 s (was 0.5 to 1.5 s), still from the move number and the seat. The board's
  animations are unchanged.
- **E-107 · 2026-12-13 · Klaus** — **Copper Pipes: instruments beside the hex, the player scales and the pile
  thermometer; nothing switches sides facing north.** Klaus approved the design (round 3, with the mockups and
  clearance checks) and added five points, each binding: the tubes don't reorder at the end; the scale's maximum
  from simulations; animated tubes, lamps, mercury and switch; wider margins above and below the tubes; a box that fits
  the number of tubes. Boards turned east or west (remote boards only) get no instrument, as recommended.
  *Implementation (Claude):*
  - *Place and pipe:* east of the hex, between it and the east seat plate (`assets/instruments.js`, in the board's
    pixels). One copper pipe joins the hex's south-east rim with a bolted flange midway between the rim ports at 33.7°
    and 40.9° (no table has an inlet at the first, only 7 players at the second); when an inlet valve is within 36 px
    of that join (7 players) it moves one port gap up, between 26.3° and 33.7° (`joinFor`, from the table's own
    valves). A stub runs out along the rim's normal to an elbow, then level at y 776 through a brass union to the
    instrument; the union and the pipe stay when the instrument switches.
  - *Player scales* (shown first): a glass tube per player, in table order, top to bottom, never reordered (also not at
    the end); a header pipe on the left feeds every tube; a colour valve wheel, then the tube, an amber pilot lamp and
    an enamel dial with the number; no names. They show the view's `scores` (`frontScore`) in *Longest pipe*, with
    teams `sideScores`; in *Last front running* the pipe length `fronts[seat].len` (with teams the partners' lengths
    added). PTS or PIPE on the band. A burst front's tube shows a crack. Liquid: the player's `playerColor` mixed 40 %
    towards dark brass #4a3820, no glow.
  - *Lamps:* lit while `phase !== "over" && fronts[seat].status === "running" && handCounts[seat] > 0`; a team's while
    either partner's is; all dark at the end. Everything comes from the public view; the rules and views are
    unchanged (hand counts, scores and team scores were already public).
  - *Teams:* one taller tube per team (34 px), two horizontal layers in the partners' muted colours (the first partner
    in table order above), filled to the team's points; the team's letter on a dark chip instead of the wheel; one lamp.
  - *The box fits the tubes:* 24 px tubes with 26 px between one tube's tick strip and the next tube (teams 34 and
    28), and 1.5 of those gaps (39 px; teams 42) between the top tube and the bottom tube's ticks and the panel's edge,
    more than a tube's height (the mockup had about 7). The frame is centred on the hex's middle line and grows with
    the tubes: 149 px high for one tube, 211, 273, 335, 397, 459, 521 and 583 px for 2 to 8; 239, 313 and 387 px for
    2, 3 and 4 teams. When the pipe's level run is below the frame (up to 6 tubes), it runs on under it and rises into
    the frame's foot, into the header.
  - *Pile thermometer:* a brass case with a mercury column for the view's `pile` (fittings in the pile; hands not
    counted), against the pile after the first deal, 60 − players × hand size; the number on a dial by the bulb, which
    sits on the pipe. On its crown the cast copper "PILE" sign: the Higgsfield cast-copper texture of round 3
    (`assets/copper.webp`, 384 × 256, 26 KB, made from the mockup's `copper.jpg`), our own SVG letters in relief with
    verdigris, bolted, on two copper straps.
  - *The tap:* anywhere on the instrument switches scales and thermometer, the board's own display state (no intent,
    nothing sent); the brass PILE · PLAYERS plate under the instrument slides with it and its lever flips. *One
    player:* the thermometer and the player's tube side by side (the tube box on the right, without the colour wheel),
    no lever, a tap does nothing.
  - *The scale's maximum* (Klaus's question): `scripts/pipes-scale.ts` (`npm run sim:scale`) plays 2000 games per line
    with a mix of levels and characters and reads the highest value the scales show, at the end and at its peak during
    play (a burst halves a score); the peaks were the end values in every percentile. 95th / 99th percentile / maximum:
    - *Longest pipe, Boiler on*, the highest score: 1 player 92 / 108 / 220; 2 players 96 / 124 / 174; 3: 92 / 112 /
      146; 4: 88 / 112 / 146; 5: 84 / 104 / 170; 6: 84 / 104 / 132; 7: 68 / 88 / 110; 8: 64 / 82 / 102 (means 64, 65,
      62, 58, 53, 51, 44, 41).
    - *Boiler off*: 1: 122 / 128 / 135; 2: 86 / 96 / 106; 3: 68 / 79 / 94; 4: 57 / 66 / 78; 5: 49 / 58 / 72; 6: 41 /
      48 / 72; 7: 38 / 45 / 55; 8: 35 / 41 / 50.
    - *Teams*, the highest team score, Boiler on: 4 players 122 / 146 / 184; 6: 112 / 132 / 158; 8: 83 / 95 / 128; off:
      84 / 92 / 111; 64 / 71 / 82; 54 / 60 / 69.
    - *Last front running*, the longest pipe: 2: 51 / 56 / 69; 3: 44 / 49 / 57; 4: 38 / 44 / 66; 5: 34 / 38 / 46;
      6: 31 / 35 / 48; 7: 29 / 33 / 39; 8: 28 / 32 / 41.
    **Chosen: a fixed scale per mode and number of sides**, the 99th percentile rounded up to 10 (`SCALE`): with the
    Boiler 110, 130, 120, 120, 110, 110, 90, 90 for 1 to 8 players; without 130, 100, 80, 70, 60, 50, 50, 50; teams 150,
    140, 100 (2, 3, 4 teams), without the Boiler 100, 80, 60; Last front running 60, 60, 50, 50, 40, 40, 40, 40 (teams
    twice that). A value beyond it steps the scale up by 20, animated, until it fits, and it never shrinks. So about
    one game in a hundred rescales, mostly once; a scale growing 20 → 40 → 60 … would rescale two to four times in
    nearly every game (the median top score is 40 to 65). Readable: at the end the leader's tube is about half full on
    average (41 of 90 at 8 players, 65 of 130 at 2). The numbers on the band are every 10, 20, 25 or 50, at least 34 px
    apart. Hands of 2 were not simulated; the step-up covers them.
  - *Animation:* once the board has shown a move (steam, vents, bursts), the levels glide to their new values in
    0.7 s with an ease-out (cubic), and each dial counts along with its level, up or down (a burst halves); a
    rescale glides with them (the band's numbers and the ticks move); the mercury glides the same way. The board counts
    the glide as a running animation, so `whenIdle` (and so the next AI move, and Awards and Results) waits for it.
    Lamps fade on and off in 0.5 s (CSS); the switch cross-fades the instruments in 0.4 s while the lever plate slides
    and the lever flips. The browser's reduced motion: levels, dials and the mercury jump, nothing fades. Sounds are
    untouched.
  - *Facing north: nothing switches sides* (replaces the mirroring of E-091 and E-094): `STATUS.at[180]`,
    `STATUS_STARTER.at[180]` and `RANK.at[180]` are their places facing south, still turned 180° in place, so they
    stay on the west side, and the instrument stays east. Only text turns, in place: the status box and ranking as
    wholes, the dials' numbers, the scale's numbers and PTS, the thermometer's numbers, the PILE letters and the lever
    plate. The tubes keep their order on the screen (for the north players they fill from their right). `gaugeXY`
    now avoids the one status place.
  - *Tests:* `tests/copper-pipes-board.test.ts` keeps every part of the instruments (frame or case, sign, lever plate
    in both places, the pipe's runs) 6 px from the hex's rim, every seat plate and badge in every layout, the turn
    gauges and their mounts for plates 240 to 300 px wide, the inlet valves, the Awards and Results button, the status
    box (also choosing who starts), the ranking and the frame's ornaments, for 1 to 8 players alone and in teams and
    every count of south players; the join 36 px from every valve and the stub clear of them; the box centred and
    growing with the tubes, with the margins; the rows (table order, values, lamps, teams' layers); the scale. The
    browser check `scripts/e2e/copper_pipes_instruments.py` (shard 2): a gallery of made-up views at 1 to 8 players
    and 2 to 4 teams facing south and north (one tube per side in order, clear of plates, badges, cells, valves and the
    status box; text turned facing north and nothing moved; layers and letters with teams; side by side with one
    player), a value gliding (the dial passing the values between, whenIdle waiting for it), a burst falling back,
    a lamp fading out, a rescale that does not shrink back, every lamp dark at the end, the tap's cross-fade to the
    thermometer and back, PIPE in Last front running, no instrument turned east; then games of AI players (8, 4, 8 in
    teams, 1): the tubes against the seat plates' points, lamps dark for fronts that are out and going dark when one
    goes out, north facing keeping the sides, the thermometer against the status box's pile, the order unchanged at
    the end.
  - *From the mockups:* the instrument is in the board's pixels (the mockups were drawn on a 2000 × 1117 screenshot),
    so about 4 % smaller; the lever plate sits under whichever instrument is on and slides between them; with one
    player the tube box has no colour wheel (one player, so its tube is long enough beside the thermometer), and the
    pipe goes on from the bulb behind the case to the tube box; the per-tube ticks are thinned to keep 3 px apart on
    long scales.
- **E-108 · 2026-12-13 · Klaus** — **Copper Pipes: the scales' lamps glow in the player's colour.** Klaus: lamps in
  the player colour instead of amber (E-107). Each tube's lamp is lit glass in the player's own colour (not muted like
  the liquid, so a lit lamp stands out), with a glow of that colour; a team's lamp is split in two halves, one per
  partner. When a lamp is lit is unchanged (E-107).
- **E-109 · 2026-12-14 · Klaus** — **Copper Pipes, fifth round: a leader's frame on the scales, a single tap back to
  the close-up, play clockwise, a ping before the gauge bursts; the timeout's placement left for games-service.**
  Klaus's points, each binding. *Implementation (Claude):*
  - *The leader's frame:* the dial (or dials) showing the highest number on the player scales (E-107) wears a gold
    ring (#ffd23f) that pulses gently (1.6 s, its opacity, a slight swell and a gold glow); all of them on a tie;
    with teams the highest team value, in Last front running the longest pipe (what the tubes show); none while every
    number is 0. It is decided from the numbers the dials show at that moment, so it follows the values as they glide
    (two tubes passing each other share the frame for the frames where they show the same number). Reduced motion:
    a steady ring. `leaders()` in `assets/instruments.js`.
  - *The phone's map:* on the whole board a **single tap** brings the close-up back, centred on the front's cell, with
    the usual 0.45 s glide; a double tap there does the same (its second tap is swallowed, so it does not switch back).
    From the close-up to the whole board stays a double tap; a drag never counts as a tap. The hint reads "Tap for
    the close-up" on the whole board. With the front out of play the map stays on the whole board as before.
  - *Clockwise:* the playing order (`s.order`, `tableOrder` in `rules.ts`) is clockwise round the table as the board
    shows it: south, west, north, east (4 players: south, west, north, east; 8: the south edge from right to left, the
    west, the north edge from left to right, the east). The platform numbers each edge's seats from left to right as
    that edge sees them (`seatPositions`), so along an edge the higher seat number comes first. The inlets follow
    clockwise too (`tableInlets` in `pipes.ts`: the first faces the south edge's right end, `inlets` now steps
    clockwise), so each front still starts beside its player. *Facing:* Copper Pipes draws the board as the table sees
    it in both facings and only turns it 180° for a board facing north, a rotation, not a mirror, so clockwise stays
    clockwise on screen and at the table; remote boards turned ±90° likewise. *Teams* stay partners opposite
    (`team = i % (n/2)` on the clockwise order: half the table apart). *Who starts* (E-098): play goes on clockwise from
    the starter; the light show keeps its random sequence (it is a draw, not the order). The AI players read only the
    view and do not depend on the order; the simulation tool (`scripts/pipes-sim.ts`) orders seats the same way.
    *Replays:* the order is computed once in `setup` and kept in the state, so a running game keeps its order. A
    finished game's log is replayed (the Game Viewer, the moves list) only with the game version it was written with
    (games-service compares the log's `gameVersion` with the installed one and otherwise shows the log without
    replaying it), so old logs are never replayed with the new order; the logs this version writes replay with it.
    Tests: the order at 4, 6 and 8 seats, every next player further round clockwise, each inlet within 60° of its
    player's plate, partners opposite, for 2 to 8 players.
  - *The ping:* when the pressure gauge's last 2 s begin (the heat-up and the hiss), a short, clear bell ping plays on
    the board, once per turn's countdown (`ping` in `GAINS`, 0.3). The sound is synthesised for this (a 0.7 s bell,
    1760 Hz with partials at 2.76, 5.4 and 8.93 times, decaying; `assets/sounds/ping.mp3`, 6 KB; a Web Audio stand-in
    while it loads). Measured with ffmpeg: true peak -3.2 dBFS, loudest moment -12.8 LUFS, so -13.7 dBFS and -23.3
    LUFS at its gain, more than 7 dB below the burst by both; `tests/copper-pipes-sounds.test.ts` checks it. The
    browser check hears it at every seat's countdown, never more often than the hiss.
  - *The timeout uses the phone's choice (not done, needs games-service):* when the time runs out the table places
    by `onTimer` (a careful AI choice, E-095), because the rules cannot know what the phone has picked and turned. The
    platform has no way for a phone to tell the rules something that is not a move: every accepted intent is a move in
    the statistics (`paceOf` in `apps/table-host/src/stats.ts` counts each accepted `intent` record for its seat and
    restarts the next move's time from it, D-140/D-395), and a refused intent may not change the state; `ctx.gesture`
    reaches only the boards, carries only the sling's fields (D-202), and is not logged; `ctx.store` is table data the
    rules never see. What is missing, for games-service: **intents that are logged and replayed like any other but are
    not moves**, e.g. a manifest list `"draftIntents": ["select"]` (or a flag on `ctx.send`): `stats.ts` skips them
    (neither a move nor the end of the time before a move), the table's pacing and AI scheduling ignore them, the Game
    Viewer shows them quietly or not at all, and the developer guide documents them (sections 5, 8 and 10). With it,
    Copper Pipes would send `select { id, rot }` on every pick or turn (also before the turn, E-102), keep the last one
    per seat in the state, and play it at the deadline (else the phone's default: its first fitting, unturned).
- **E-110 · 2026-12-14 · Klaus** — **Copper Pipes: Time per turn is a choice; the team ranking fits long names.**
  - *Time per turn:* the window that chooses the game showed a typed 2 while the rules played it as 5 (E-102). The
    setting (`turnSeconds`) is now a choice, as Fittings in each hand became one (E-100): **No limit** (the default),
    5, 10, 15, 20, 30, 45, 60, 90 or 120 seconds; the platform shows a choice as a drop-down, so nothing under 5 can
    be picked and the window shows what the table plays. The label is "Time per turn". *A remembered old number:*
    the platform keeps a game's last settings per table (D-325) and checks them when the game is chosen; a remembered
    number that is one of the choices (0, 5, 10, 15, 20, 30, 45, 60, 90, 120) stays as it was; any other (2, 7, 25)
    no longer passes that check, and the table then lets go of the game's remembered settings and opens the window
    with the defaults (No limit, the Boiler on, three fittings), which the people at the table see before they start.
    The game cannot map it itself (it sees the settings only once the game starts). The rules still play any other
    number as the nearest choice at or above it (1 to 4 as 5, 7 as 10, 25 as 30, above 120 as 120: `turnMsOf`), for
    a test or a table that passes one directly. The browser check reads the drop-down (ten choices, No limit first and
    chosen) and takes a picture of the window.
  - *The team ranking:* with long names ("Maximilian Bartholomew", AI players' "(AI)") a team line did not fit the
    ranking's 340 px. A team game's ranking (at most four lines) now sits lower on the west side, where it is wider
    (`RANK_TEAMS`, 464 × up to 168 px, middle at 408, 826: below the west plate, right of that player's turn gauge,
    left of the hex's rim, above the south-west plate; the same place facing north, turned in place; turned east or
    west it keeps the ranking's place). Each line is the place, the team's letter on its chip, both partners with
    their colour dots and "&" on one line in a 16 px sans-serif, and the team's points. A line that does not fit is set
    smaller, down to 13 px (fonts differ: CI's sans-serif is about 10 % wider than this machine's), and only then is a
    name cut with an ellipsis (each name on its own). `tests/copper-pipes-board.test.ts` keeps it 6 px
    from every plate and badge, every turn gauge (plates 240 to 300 px), the valves, the rim, the status box (both
    sizes), the tools buttons and the ornaments in both facings. The browser check draws 4 teams of 2 with
    "Maximilian Bartholomew", "Alexandra Montgomery", "Bartholomew (AI)", "Konstantin (AI)" and others, facing south
    and north: four lines, none wrapped, no name cut, clear of plates, badges, valves, cells and the status box; a
    name of 60 letters is cut with an ellipsis and still does not wrap.
- **E-111 · 2026-12-14 · Klaus** — **Copper Pipes: one player begins at once; utilization at the end.**
  - *One player:* no "Who starts?" phase and no light show (E-098, E-101): with a single seat, person or AI player,
    `setup` begins the game at once with that player (the draw recorded as a pick, `{ seat, seed: 0, random: false }`;
    no random number drawn), sets the turn timer, and sets no Start or pick timers; the board shows no draw for one
    player. Tests: `tests/copper-pipes-starter.test.ts` (a person and an AI player alone: playing at once, their turn,
    the turn's time running out into a placement). The browser check plays a person alone: their turn at once, no
    Start, no lit plate. games-service's `scripts/site-screenshots.py` presses Start for the solo game; it no longer
    needs to (noted for games-service).
  - *Utilization:* when the game is over the status box adds a line "Utilization 47.3%": of the pipes in the
    fittings laid (three each), the share steam has passed through, from every front of every player, each pipe
    counted once (`utilization` in `rules.ts`, from the fronts' trails, which record every pipe passed; rounded to one
    decimal with whole numbers, so it is deterministic). It is in the board view only once the game is over and has
    no effect on scores, winners or awards. Fittings at the rim can never carry steam through all their pipes, so
    100 % is out of reach. The rules for players say it. Tests: a hand-made board (four fittings, 4 and then 8 of 12
    pipes used, a pipe passed twice counted once, a segment without a fitting not counted, none laid gives none), a
    whole game's value between 0 and 100 and the same when the game is played again from its seed and replayed from
    its log, and 96 simulated games (1 to 8 players, both ways to win, the Boiler on and off) where it stays from 0 to
    100 with one decimal and equals used pipes ÷ (fittings placed × 3) × 100 (Klaus confirmed the formula). The browser
    check reads the line at the end of an 8-player game ("Utilization 68.4%") and that it fits the box.
- **E-112 · 2026-12-14 · Klaus** — **Copper Pipes: the fitting about to be placed stands apart on the phone's map.**
  Klaus: the preview on the target cell (picked and turned, not yet placed) needs a different background, one more cue
  besides the route in the player's colour. *Implementation (Claude):* its hex plate is a lighter, warmer brass mixed
  with the player's colour (`color-mix`, 34 % of the colour into #d9a94e), outlined in the player's colour (3.5 px),
  with a soft glow in that colour that pulses gently (1.4 s); with reduced motion the glow is steady. Chosen over a
  translucent "ghost": the plate keeps its pipes fully readable at phone size, and the colour ties it to the player's
  route and front; placed fittings keep the dull brass plate (#6e5330), so the two never look alike, in the close-up
  and on the whole board. The board has no preview of its own (E-088, E-095): nothing to match there. The browser
  check reads the preview's plate on Klaus's phone (his chosen green): a fill other than a placed plate's, an outline
  in his colour at least 3 px wide, the pulse running, on the target cell; and the same on the whole board.
- **E-113 · 2026-12-14 · Klaus** — **Copper Pipes: when the time runs out, the table places the player's own
  selection.** What E-109 asked games-service for now exists: quiet intents (games-service D-403, production
  v2026.12.14.1), intents that are logged and replayed but are no moves in the statistics, the board's pacing or the
  AI players' scheduling, and touch no timer. Klaus: the table places the fitting the player last picked, turned as they
  left it on the phone; with nothing done, what the phone shows by default. This changes E-095 and E-110 for timeouts,
  where a careful AI choice (a Normal, Cautious AI player's) was placed. *Implementation (Claude):*
  - *The manifest* lists `"quietIntents": ["select"]`; `games-service.ref` moves to v2026.12.14.1
    (`919879012e1aadc317c88daed8208618f129adaf`), the first production release with D-403.
  - *The rules:* `select { id, rot }` is accepted while the game is played, from any seat whose front runs, also before
    its turn (E-102), for a fitting in that player's hand and `rot` 0 to 5; anything else is refused and changes
    nothing. The state keeps the last one per seat (`selected[seat]`, only seats with a selection: it sets a value, so
    the table's log lets consecutive ones share a record). A placement drops the placer's selection and any whose
    fitting left the hand or whose front went out (their fittings go back to the pile). When a person's turn timer
    fires, `onTimer` places `selected[seat]` if it is still valid, else the phone's default; an AI player whose time
    runs out (a slow worker) still gets the quick AI choice. *The default* mirrors `deck.js`: the tray shows the hand in
    the state's order and picks `hand[0]` when nothing is picked; a fitting never turned is unturned. So the default is
    the first fitting in the hand, rotation 0.
  - *A burst of the player's own making is now possible:* a careful AI never chose to vent or burst when it could
    help it; the player's own selection, or the untouched default, may well vent at the rim or burst. That is what
    Klaus wants: the time limit plays what the player chose.
  - *Privacy:* the selection is in the player's own view only (`selected`, also so that a reloaded phone shows it
    again); no other phone's view and not the board view (`publicView`) carry it; the move list says "picks or turns a
    fitting on the phone", without the fitting or its turn.
  - *The phone* sends `select` with the whole selection on every pick and every turn (tap, swipe, ⟲/⟳), also before
    the turn; the platform sends the newest at most every 100 ms. On a new hand the phone picks the first fitting as
    before and sends it only if it differs from what the rules would place by default (it was turned earlier on this
    phone); a mere redraw sends nothing. Place is unchanged.
  - *Statistics and timing:* the platform keeps quiet intents out of the moves and their times; a test plays it through
    Copper Pipes (a move of 8 s with six selections in it counts once, at 8 s, timed from the previous move).
  - *Tests:* `tests/copper-pipes-select.test.ts` (accepted and refused, the state unchanged on refusal, last one wins,
    cleared on place, kept for others, private, used at timeout with the timer untouched, the default with none and
    with a stale one, dropped when a front goes out over simulated games, the AI player's timeout, statistics, and
    games with selections and timeouts that replay exactly). The browser check picks Jo's second fitting and turns it
    twice, lets 5 s run out and finds exactly that fitting with that turn on the board; the next turn without a touch
    places the first fitting unturned (if her own selection took her front out, as it may, in a new game's first turn);
    Awards and Results count only the real moves (her Place taps and the AI player's), equal to the move list's. To read
    what was placed, the board's fittings carry `data-cell`, `data-seat` and `data-fit` (`id.rot`), public as the
    fittings themselves. The check runs as the last part of `scripts/e2e/copper_pipes.py` (`--select` alone).
- **E-114 · 2026-12-14 · Claude** — **The apt retry ends the apt-get an ended try left running.** On this change's pull
  request (#208, run 49337113165, `e2e-shard (2)`) the step "Chromium's system dependencies" failed all three tries
  before any check ran: Azure's Ubuntu mirror served 36 MB at a few packages a minute, slow but never silent for 30 s,
  so apt's time-outs (E-081) did not end it; the first try's 270 s ran out, and the `apt-get` it had started as root
  (through `sudo`, which `timeout` cannot end) went on downloading and held dpkg's lock through the second and third
  tries ("dpkg frontend lock was locked by /usr/bin/apt-get process with pid 2784"). E-081 assumed apt's own
  time-outs bound that apt-get; on a slow mirror they don't. Now before each retry the step ends it: `pkill -TERM -x
  apt-get`, up to 10 s for it to go, then `pkill -KILL -x apt-get` (as root, failures ignored), then dpkg finishes its
  work as before. The packages it had downloaded stay in apt's cache, so a retry goes on from there. The worst case
  grows by 2 × 10 s, within the step's 20 minutes. `tests/e2e-shards.test.ts` keeps the order. games-service's step
  (D-363, D-375) is the same and has the same gap (noted for games-service). No game change, so no new version.
- **E-115 · 2026-12-14 · Claude** — **A code review and a simplify pass of Copper Pipes**, as Klaus asked, over the game
  (`games/copper-pipes/`), its tests, its scripts and its browser checks, after its many small pull requests (#177 to
  #208). Read clean: determinism (the rules draw only from `ctx`; the views and the board's light show draw nothing),
  refused intents (every refusal returns before anything is copied or changed), replays (also with selections and
  timeouts), clockwise order and teams, survival and scoring, the starter phase and its `drawing` hold, the timeout's
  placement of the player's own selection, utilization, hand sizes and the empty pile; privacy (a hand, the previews
  and the selection only in the player's own view; the board view has none); the AI players read only the view.
  *Found and fixed* (each with a check that fails without the fix):
  - *A pick before the game began was lost (important).* The phone's tray takes taps while the table still chooses
    who starts, but the rules accept `select` only once the game is played (E-113), so the pick and its turns were
    shown but never sent, and nothing sent them once the game began: when that player's time ran out the table placed
    the first fitting, unturned, not the one the phone showed. Now, when choosing becomes possible (the game begins,
    or the phone picks by itself on a new hand), the phone tells the rules its selection if it differs from what they
    would place (their selection, else the first fitting unturned). The browser check (`--select`) picks and turns a
    fitting before Start and finds it placed when the time runs out.
  - *A swipe that came back added a turn; a mouse kept turning after a swipe (minor).* A click after a swipe that
    ended where it began counted as a tap (one more sixth); and a swipe ended only on a click on the fitting, so when the
    tray was drawn again under the pointer (0.2 s after a turn) the click missed it and a mouse moving on afterwards
    went on turning it. The swipe now ends when the pointer goes up, and the click after any swipe that turned is no
    tap. The browser check swipes there and back, and swipes slowly and moves on.
  - *A fitting placed at position 4 or 5 dropped in turned the long way (minor).* It started from position 1 or 2
    instead of unturned (as the phone shows it at first) and played three clicks; now it turns the short way from
    unturned (`dropTurn` in `assets/geometry.js`, at most half a turn, a click per sixth; tested).
  - *The rising hiss outlived the board (minor):* `destroy` now stops it (it would play on for up to 2 s).
  - *The character comparison's 2-player pairs (E-096; minor, a script):* two alternating line-ups, each turned a seat
    every game, seated Long-pipe against Boiler-runner and Cautious against Saboteur twice as often as the other four
    pairs. Three line-ups (the three ways round four characters) seat every pair equally often; the 2-player rows of
    `docs/copper-pipes-characters.md` are from before and were not run again (noted there). A run with a problem in
    one simulation no longer throws away every other run's results: the problems are counted and reported as meant.
  - *Words:* the "How to win" hint says the game also ends when nobody running holds a fitting; the rules for players
    say a player alone begins at once (E-111) and that a solo pipe can also end in the Boiler; the rules' header said
    "a bonus" for the Boiler, which doubles a pipe.
  *Not changed:* when several moves wait to be shown, the board draws the earlier ones' fittings, trails and puffs
  from the newest view (a later fitting can show before its turn); the platform shows a player their turn only after
  the board has shown the move before (games-service D-143), so this can only follow a timeout placing while the board
  is still behind, and a fix would mean keeping a view per waiting move; the moving puff's trail now comes from the
  move itself. An AI player whose time runs out plays the quick AI choice with a stream seeded from the move number
  (deterministic and replayed exactly; drawing from `ctx` instead would change games, for nothing).
  *Simplified* (no change of behaviour; the same simulated games move for move): the AI players' two look-aheads share
  the "a rival on the same cell places first" logic (`rivalFirst`, `rivalAverage`) and an unused parameter is gone;
  Close Shave counts from the rules' own `previews`; `winnersOf` lost its unused `ending`; the board finds the seated
  players for its plates in one place and draws a travelling front from the move's own path; a doubled line in the
  light show's steps and a doubled comment on `phase` went. The game takes a new version.
- **E-116 · 2026-12-15 · Klaus** — **Copper Pipes: a lower bell, 3 s before the time runs out.** Klaus: the ping
  (E-109) should be a lower bell, warm and clear, around 500 to 700 Hz with a few inharmonic partials like a real small
  bell and a short decay, and it should ring 3 s before the timeout instead of 2 s. He asked only about the bell, so
  only the bell moves (option a); the gauge's red heat-up, its shaking and the rising hiss stay at the last 2 s (E-102,
  E-105). The bell is now an early warning a second before the heat-up. *Implementation (Claude):*
  - *The sound:* synthesised like E-109's with ffmpeg 6.1 (`aevalsrc`, 44.1 kHz mono, then `libmp3lame` at 64 kb/s;
    the same command gives the same file): a 620 Hz strike tone with inharmonic partials at 1.19 (a minor-third tierce,
    the warm beat of a bell), 2.01, 2.74 and 4.07 times, each decaying faster the higher it is (0.30, 0.24, 0.17, 0.09
    and 0.045 s), a 3 ms attack and a fade over its last 0.2 s; 1.0 s long, 8.6 KB (`assets/sounds/ping.mp3`). It sits
    between the placement clank (420 Hz) and the steam's hiss and rings longer than either. The Web Audio stand-in
    (while the file loads) plays the same partials. Measured with ffmpeg (`ebur128=peak=true`): true peak -3.1 dBFS,
    loudest moment -15.4 LUFS. A lower bell is less loud for its peak, so its gain rises from 0.3 to 0.4 to be as loud
    as the old ping: -23.4 LUFS at its gain (the old one -23.3), peak -11.1 dBFS (was -13.7). Below the burst (-6.2
    dBFS, -17.7 LUFS at its gain) by 4.9 dB in peak and 5.7 dB in loudness; `tests/copper-pipes-sounds.test.ts` asks
    4 dB of both and keeps the new file's hash and measurement.
  - *The timing* (`PING_MS` in `board.js`): the bell rings once per turn's countdown when 3 s are left, and only while
    the gauge shows. The gauge still appears only after 2 s of the turn, so with the shortest time per turn, 5 s, the
    bell rings in the frame the gauge fades in (2 s in, 3 s left); with longer turns the gauge is up earlier and the
    bell comes as the needle passes 3 s left. Should the gauge appear late (the board still showing the move before),
    the bell rings as it appears, still once, never after the burst. The hiss no longer starts the bell, so a hiss
    that stops and starts again never rings it twice.
  - *Checks:* the browser check (eight seats, 5 s turns) records every bell with the gauge's needle at that moment:
    at least six, each with the gauge shown and not yet hot, at -41° to -14° (3 s left is -27°, the moment the gauge
    shows; the range is about 0.25 s), more than 4 s apart (never twice in one countdown), and no more bells than
    hisses, but one (the countdown still running when the sounds are read has rung its bell and not yet hissed). The
    rules for players say the bell rings with 3 s left. The game takes a new version.
  - *A flaky check fixed at its cause:* the selection part (`--select`, E-113) looked up Jo's row in Awards and
    Results, which has none when her own selection took her front out on her first turn (the table's placement, no
    move of hers) and she made no move at all; it then failed with `StopIteration`. It now counts no row as no moves.
- **E-117 · 2026-12-15 · Klaus** — **Copper Pipes: at least 7 s a turn, so AI players rarely ring the bell; AI players
  are forced at the timeout as people are.** With 5 s turns the gauge appears after 2 s, which is exactly 3 s left, so
  the bell (E-116) rang on nearly every turn the gauge showed, the AI players' too: a recorded game with 5 s turns had
  12 bells. Klaus decided:
  - *AI players' turns keep the gauge and the bell*, the same as people's.
  - *AI players are forced at the timeout*, as people are. Checked (Claude): they already were, and nothing lets an AI
    player overrun its time. The rules arm the same turn timer for every player (`armTurn`), and when it fires for an AI
    player `onTimer` places the quick AI choice (E-113, E-115) at the deadline. On the table Copper Pipes' AI players
    answer at once (no worker), so they are never paused for being late (games-service D-112); any change, the timer's
    placement too, replaces an AI player's move in the making, so an answer for the old turn never comes. The clock
    only stands still while the board shows an AI player's move (games-service D-396): that is the board's time, not
    the next player's. No change; a new test, `tests/copper-pipes-timeout.test.ts`: in the rules an AI player is placed
    for at exactly 7000 ms with the quick AI choice and the next turn gets 7 s from then; on a real Table Host two AI
    players that would wait 60 s before answering are placed for by the table's `turn` timer at game time 7.0 to 7.5 s,
    with no AI move at all.
  - *The shortest time per turn is 7 s.* Measured first (Claude) on a local Table Host from games-service v2026.12.14.1
    with a real board in Chromium (1920 × 1080, board pacing on, the default 0.8 s AI delay), one game at a time: AI
    players alone, 4 seats (5 games) and 8 seats (3 games), and one person who places at once with AI players, 4 seats (5
    games) and 8 seats (3 games); 633 AI turns. A turn's duration is the game time (`gt`, which leaves out the board's
    showing of an AI player's move, D-396) from the input that gave the turn to the AI player's placement, as the turn
    timer counts it:

    | AI turns | n | median | 95th | 99th | max | over 2 s | over 3 s | over 4 s |
    | --- | --- | --- | --- | --- | --- | --- | --- | --- |
    | after an AI player's move | 591 | 3 ms | 8 ms | 11 ms | 15 ms | 0 | 0 | 0 |
    | after a person's move | 37 | 2.28 s | 3.04 s | 3.10 s | 3.10 s | 33 | 4 | 0 |
    | first turn after the draw | 5 | 0.94 s | | | 1.54 s | 0 | 0 | 0 |
    | all | 633 | 3 ms | 2.01 s | 2.94 s | 3.10 s | 33 | 4 | 0 |

    After an AI player's move its timer waits while the board shows that move, and the board's 0.35 to 1.05 s of
    "thinking" (E-104) is part of that showing, so the next AI player places at once. After a person's move nothing is
    held: the board shows the move (about 1 to 2 s) while the AI player's time runs, then it thinks. Those are the turns
    that showed the gauge (over 2 s) and, with 5 s, rang the bell. With 6 s the bell (3 s left, 3 s in) would still ring
    on 4 of 37 such turns (11 %); with 7 s (4 s in) on none, with 0.9 s to spare over the slowest. So 7, as Klaus
    leaned. The choices are now **No limit**, 7, 10, 15, 20, 30, 45, 60, 90 and 120 seconds (`TURN_SECONDS`,
    `MIN_TURN_SECONDS`); the label stays "Time per turn". `turnMsOf` plays 1 to 7 as 7 (also an old table's 5), other
    numbers as the nearest choice at or above as before. *A remembered 5:* the platform keeps a game's last settings per
    table (D-325) and refuses a remembered value that is no longer a choice; the table then opens the window with the
    defaults (No limit, the Boiler on, three fittings), as with E-110's old typed numbers. Accepted.
  - *The gauge and the bell are unchanged* (E-102, E-116): with 7 s the gauge shows at 2 s, the bell rings at 4 s (3 s
    left, now with the gauge already up) and the heat-up starts at 5 s. The rules for players say "from 7 seconds".
  - *Checks:* the settings test (the ten choices, "7 seconds", a "5" refused, `turnMsOf` from 1 to 7 and a "5" as 7);
    the browser check's gauge part plays 7 s turns: the gauge shows at about 2/7 of the sweep or later (-58°), the bell
    at 3 s left (19°, within about 0.25 s: 6° to 33°) once per countdown (more than 6 s apart), at least six bells, and
    the heat-up 2 s before the burst (58°, 40° to 85°); the selection part (`--select`) waits 7 s (6 to 10 s) for the
    table's placement; the instruments check reads "7 seconds" as the first time in the settings window. No script here
    passes 5 (`scripts/pipes-sim.ts` plays without a limit). *For games-service:* its published rules page for Copper
    Pipes (`apps/cloud/public/site-games/copper-pipes.json`, from `how-to-play.md`) still says "from 5 seconds"; it
    is renewed with `scripts/site-games.ts`. Its screenshots play 30 s or no limit, which stay choices. The game takes a
    new version.
- **E-118 · 2026-12-15 · Claude** — **Copper Pipes: the AI comparison run again, with balanced seating, and what a
  level is worth.** Klaus asked for E-096's comparison again on the current game (2026.12.15.1: clockwise play, E-109;
  E-110, E-111, E-113, E-117), at 4 and 8 players, Longest pipe with the Boiler on and off and Last front running,
  enough games for about ±1 point on each win rate, then the strongest character against itself at different levels,
  and an infographic; no retuning. *Implementation:*
  - *Seating:* `scripts/pipes-sim.ts --orders` takes the `--ai` list as a pool and gives the game with seed S the
    ((S − 1) mod P)-th of all P distinct orders of it around the table, so any P games in a row play every order once
    (4 players, one of each character: the 24 permutations; 8 players, two of each: 2,520). Every character sits in
    every seat, and every pair at every distance, equally often; the rules draw the first player (E-098). E-096's single
    line-up turned a seat every game kept each character's neighbours the same; E-115's three 2-player line-ups are now
    the 12 ordered pairs.
  - *The tool* (`scripts/pipes-characters.ts`): `--study characters|levels`, games per player count
    (`--games 4=24000,8=25200`, rounded up to a multiple of P), `--variants mode:boiler`, `--out DIR` (keeps every
    job's results and resumes), progress on stderr; per AI player the win rate (a shared win counted as 1/k to each of
    k winners) with its 95 % Wilson interval, % of par, mean score and mean finishing place (new in pipes-sim: tied
    seats share their places; Last front running places by how long a front lasted), and the share of tied games.
    Tested in `tests/copper-pipes-ai.test.ts` (the orders and their balance, places, the planned tables). Commands in
    `docs/copper-pipes-characters.md` and the README.
  - *Size:* 1,033,200 games, no problem in any (every move legal, every game ended and replayed): Study 1 442,800
    (24,000 per 4-player table, 25,200 per 8-player table; intervals about ±0.5 and ±0.3 points), Study 2 590,400.
  - *Study 1, the default game (Longest pipe, Boiler on), win rate (% of par):* **Long-pipe the strongest** at every
    level and size: 4 players Easy 29.2 (117), Normal 31.0 (124), Hard 30.7 (123); 8 players 13.7 (110), 16.0 (128),
    14.4 (115). **The Boiler-runner the weakest** at 4 players: 21.2 (85), 19.4 (78), 20.5 (82); at 8 players Normal
    10.0 (80), Easy and Hard near par (96, 97). Cautious and Saboteur 87 to 106 %. *Boiler off:* the order turns:
    Long-pipe 84 to 91 %, Saboteur 105 to 114 %. *Last front running:* even (Hard all within 2 %), except Normal's
    Long-pipe, 116 % at 4 players and 125 % at 8.
  - *Since E-096:* nothing beyond chance: the 72 comparable values differ by 0.5 points on average (at most 1.6), one
    lies outside E-096's interval, by 0.2 points.
  - *Study 2, Long-pipe against itself (default game):* a mixed table (4 players: Easy, Normal, Hard, Normal; 8: three
    Easy, three Normal, two Hard): Easy 58 % / 51 % of par, Normal 96 % / 83 %, Hard 149 % / 198 %. Half the table at
    each level, the higher level's share of the games won (4 / 8 players): Normal over Easy 63 / 62 %, Hard over Easy
    73 / 81 %, Hard over Normal 61 / 71 %. A level is worth far more than a character. In Last front running Hard is
    barely ahead of Normal (56 / 52 %).
  - *The infographic:* `docs/copper-pipes-ai-study.webp` (1600 px, 240 KB), linked from the results page; made from
    an HTML page with inline SVG, light and dark, outside the repository.
  - *Not retuned.* Suggested, for Klaus to decide: the Boiler-runner's `boiler` (1.3) and `seal` (1.1) towards 1.0 to
    1.1 and 0.9, or its `gain` (0.2) up, so it stops sealing short pipes in the default game; Long-pipe's lead is
    Normal's more than the character's (near par at Hard in Last front running), so a level-specific change if any;
    Hard's look ahead could weigh survival more in Last front running. No game folder changed; no new version.

- **E-119 · 2026-12-15 · Klaus** — **Copper Pipes: the AI players stay as they are; the rules for players say what
  the levels and characters do, and the study's infographic is on GitHub and on the website.** Klaus, on E-118's
  results: the level has a consistent meaning, each character favours certain games (the Boiler on or off turns the
  best and the worst), and none is a losing strategy (none below 70 % of par), so no retuning and no character chosen
  per game, which would add complexity for little.
  - *The rules for players* (`how-to-play.md`, AI players): the level is how well it plays, with the level-against-level
    shares in round numbers (Hard only a little ahead of Normal in *Last front running*); the character is a style, none
    far ahead and none always losing; a table of the strongest and weakest character per game (*Longest pipe* with the
    Boiler: Long-pipe and Boiler-runner; without: Saboteur and Long-pipe; *Last front running*: Cautious at Easy and
    Long-pipe at Normal, all even at Hard, Saboteur weakest at Easy and Normal). New version of Copper Pipes.
  - *GitHub:* the README's simulation section shows the infographic, which links to `docs/copper-pipes-characters.md`.
  - *The website:* games-service shows the infographic on Copper Pipes' page itself, not as a link to GitHub (its own
    decision there).

- **E-120 · 2026-12-15 · Klaus** — **Copper Pipes: the board's status line says the time per turn.** Klaus: the status
  box shows the way to play ("longest pipe wins"); it should also show whether there is a time limit. The second line
  of the status box, during the game and at its end, ends with "no time limit" or "N seconds timeout" (the game
  setting, from the board's view's `turnMs`), after the pile, the way to play and "teams". While the board asks who
  starts, that line keeps saying who starts.

## Nebula Express: a new original game, designed (17 Dec 2026)

- **E-121 · 2026-12-17 · Klaus** — **Nebula Express: a new original game, design.** After Copper Pipes, Klaus looked
  for more games for the table (up to 8 players, a board with things that move, a private hand on the phone) and
  chose a route-building game with secret goals, at first as a space retheme of a published one. He then decided on a
  game of its own: "Nebula Express is great. Go ahead and create a design doc that includes the board look and other
  graphic elements, such as cards and phone screens. We should take advantage of the option to have different boards,
  perhaps suitable for different number of players, or just for variation. That can be selected in the game settings.
  Make sure that we can use the orientation feature of the board, at least north/south, but possibly all four
  directions. The phone screen design should remain easily readable, and we can have sound effects fitting to the
  theme." Also binding from the discussion: public, in this repository; colourful comic visuals, "not dark or
  depressed"; "as much customization as for Copper Pipes, which has a great consistent theme"; graphics with
  Higgsfield (preapproved, also for concept art now); turn-based in the sense of rounds, not real time. So: the id
  `nebula-express`; 2 to 8 players run passenger-liner companies on a star map; aliens with secret trips are the cards
  on the phone; lanes are claimed and stay, others fly them for a toll; every round all players choose one order at
  the same time in secret (Build, Fly, Recruit, Refit; `turnModel: "simultaneous"`, an optional time per round), the
  board reveals them together and carries them out in a dispatch order that moves a seat each round, the earlier
  company winning a clash; ship modules as choices, not a ladder; space events announced a round ahead; the end after
  a set number of rounds or when the last lane is claimed, a tie shares the win; three maps chosen in the settings
  (Pocket Cluster, Donut Ring, Pinwheel Spiral, and *Suited to the players*); the board faces any of the four edges;
  AI players with characters and levels, tuned by simulation like Copper Pipes'. It must not be a
  retheme of any published game: genre mechanics only, no other game's names, rules text, art or structure (the
  design lists the differences). The design is `docs/nebula-express-design.md`, with wireframes, map schematics and
  draft map data in `docs/nebula-express/`; nothing in `games/` yet. *Implementation (Claude):* the concept art (14
  images, about 12 credits; the two aliens that came out as anime-style humans were made again and the first tries are
  not kept) is in `docs/nebula-express/concept/`. The numbers in the design (fares, costs, modules, events, map sizes)
  are starting values for the simulations to tune.
  - *Klaus's answers to the design's open questions* (binding): liners are shown during flights only, with no position
    between flights; the time per round has no limit by default, with Copper Pipes' choices (7 to 120 s); a Lock in
    can be changed until the last company locks in, when the reveal starts at once (a time limit ends the orders);
    credits are public on the seat plates; the points are called **Smiles**, with their own icon (a bubblegum bubble
    with a grin), never a star; −1 Smile for every undelivered passenger at the end stays; teams, a solo game and a
    fourth map are later variants; the Fredoka font is bundled (SIL Open Font License 1.1, checked: bundling and
    redistribution allowed with the licence and copyright notice, `assets/fonts/OFL.txt`); the final Higgsfield set
    for the look is approved.
  - *The AI players, expanded at Klaus's request* ("AI play styles (characters) and levels, tuned by simulation, as
    for Copper Pipes"): five characters (Tycoon: long fares; Tour guide: traits and festivals; Toll baron: hubs others
    must use; Explorer: clusters and events; Shuttle: many short trips) as weights on one shared evaluator; levels
    Easy (greedy, one round, noise), Normal (plans its passengers' trips, the forecast) and Hard (also predicts the
    others' orders and the clashes in dispatch order, looks two rounds ahead); all read only their seat's view. The
    simulation tool `scripts/nebula-sim.ts` and the study script `scripts/nebula-characters.ts` are written with the
    rules (phase 1, before the board and the art), with balanced seating (E-118), characters at one level, levels
    against each other, 2 to 8 players, every map and setting, and tuning targets before the release: Hard's half
    wins at least 60 % against Normal and Normal's at least 60 % against Easy at every player count and map; every
    character between 75 % and 130 % of par at one level in the default setup and best somewhere; no refused
    orders, deadlocks or replay mismatches; a small start player's edge. The game's own numbers (fares, tolls, module
    costs, events, round counts) are tuned with the same simulations, and the design lists which are expected to
    move.

- **E-122 · 2026-12-17 · Claude** — **Nebula Express, phase 1: the rules, the AI players, the simulations and a plain
  board and phone**, as the design (E-121) and Klaus's answers say, with the engine, the AI players and the simulations
  first so that the rules were tuned before the look. Klaus's input during the work, binding: finding stars (below).
  *Implementation:*
  - *Rules* (`games/nebula-express/`): `engine/core.ts` (the numbers, the 16 species and their traits, the 8 modules,
    the events, the map's graph, routes and trips), `engine/game.ts` (setup, orders and their checks, the round's
    resolution in dispatch order, clashes, tolls, events, the end and final scoring, the views), `rules.ts` (the SDK
    adapter, 18 awards counting phase 2's, `describe`). Pure functions on plain JSON; randomness only from
    `ctx.random()` (the deck, the trips dealt from the map, the event targets, the first beacon holder); a refused intent
    leaves the state as it was (tested). Intents: `lock` (a move), and the quiet intents (D-403) `select` (the whole
    selection, played when the time runs out), `unlock` (Change, until the last company locks in) and `point`.
  - *Continuity of play:* no phase waits for the board. When the last company locks in (or the time per round runs
    out) the rules carry out the round and open the next one in the same step; the board shows the round that was
    while the phones already choose; its `whenIdle` holds the AI players until it has shown everything.
  - *Finding stars* (Klaus: players don't know where fantasy stars are): real star names in their real colours mixed
    with fantasy ones, no two alike, clusters named after a real star in them (`scripts/nebula-maps.ts`, checked by a
    test); on the phone, private, a mini-map on every passenger and every star name a button that opens the phone's own
    map with the star pulsing; on the board every name shown and turned to the reader, the event's and the forecast's
    stars ringed; **Point at *star* on the board** (the quiet intent `point`: the star pulses on the board in the
    player's colour with their name for 4 s; refused within 3 s of the last; nothing else changes; browsing never
    points, as the browser check asserts; AI players never point).
  - *Maps* (`assets/maps.js`, written by `scripts/nebula-maps.ts`, with a picture of each for the setting): Pocket
    Cluster 22 stars, 3 clusters, 42 lanes; Donut Ring 32, 6, 53; Pinwheel Spiral 41, 9, 83. The draft's Pocket Cluster
    had 37 lanes: its middle star is now placed before the others, so none sits closer than 82 px.
  - *Who starts:* drawn by the rules; **the beacon stays with its holder for round 2** and moves one seat a round from
    round 3. Simulations showed the first holder, who was last in round 2 when claims start to clash, winning 85 % of
    par at 8 players (3,600 games, 77.5–93.6 %); round 1's place is worth little, as no networks touch yet.
  - *Hidden until Klaus approves:* the manifest's `test: true` keeps the game out of tables' lobbies (shown with
    `SHOW_TEST_GAMES=1`); `tests/bundle.test.ts` allows it for this game only (`UNRELEASED`).
  - *AI players* (`ai/agent.ts`, `ai/characters.ts`): only the seat's view; one evaluator valuing every legal order
    in Smiles; five characters as weights on it; three levels. Easy: this round only, its first route, ±25 % noise, a
    fifth of its orders one of its five best, its character half-way back to neutral and no favourite modules. Normal:
    plans its passengers' trips (what each still needs in lanes, credits and rounds), the lanes' tolls to come (their
    share of the map's shortest routes) and the clusters they reach. Hard: Normal, plus the risk of losing a lane or a
    Spaceport passenger to a company earlier in this round's dispatch order (from their networks next to it), the
    event forecast (a festival next round), tolls that would help the leader, and a look two rounds ahead: its six best
    orders, each followed by the best orders it allows in the next two rounds, imagined from its own view (median
    decision 6–41 ms at the table's sizes; Normal under 2 ms). AI players lock in once (no Change); `aiFallback` and
    the time-out play Normal Tycoon.
  - *Simulations from the start:* `scripts/nebula-sim.ts` (whole games on games-service's runtime through each seat's
    view, balanced seating with a stride so that any run of seeds covers all orders, time-outs and Change played,
    problems that fail the run) and `scripts/nebula-characters.ts` (the studies in parallel jobs, each job its own seeds:
    jobs that shared seeds let a deal's luck stick to a position in the pool and so to a character, which made an Easy
    Explorer look 36 % stronger than its identical neighbours). Results and command lines:
    `docs/nebula-express-ai.md`.
  - *What tuning moved* (the rules' numbers, fares, costs, tolls, income, modules and events, stayed at the design's
    starting values: the simulations put tolls at 12–28 % of all credits earned for Normal and Hard tables, inside the
    target, and the other measures gave no reason): the characters' weights (Tycoon fare 1.3 → 1.35, long 0.8 → 0,
    lane future 1.0 → 1.2, hubs 0.6 → 1.1, reach 0.6 → 1.0, Lounge only; Tour guide trait 1.7 → 1.2, lane future
    0.9 → 1.15, hubs 0.6 → 1.1, reach 0.8 → 1.0, Lounge only; Toll baron hubs 1.9 → 1.3, own lanes 1.2 → 1.1, credit
    1.3 → 1.2, tolls paid 1.5 → 1.4; Explorer reach 1.9 → 1.5, lane future 1.2 → 1.15, hubs 0.8 → 1.0; Shuttle short
    trips −0.5 → 0, per delivery 1.2 → 0.4, lane future 1.1 → 1.25, hubs 0.7 → 1.0); a favourite module's liking
    1.5 → 1.15; Hard's look ahead (one round → two); Easy's blend; the beacon for round 2.
  - *Tests:* `tests/nebula-express.test.ts` (maps and their files, names, setup by seat name, every refusal leaving the
    state as it was, Change, clashes, tolls, the time-out, pointing, privacy, seat changes, whole games on every map
    that replay exactly, the end by lanes), `tests/nebula-express-ai.test.ts` (options, never peeking, nothing once
    locked in, balanced seating, a short simulation with time-outs and Change, the levels' order), the soak
    (`npm run soak`), and the browser check `scripts/e2e/nebula_express.py` (shard 2).
  - *Results* (`docs/nebula-express-ai.md`; 7,920 games for the characters, 5,310 for the levels, 2,880 for the
    variants, no problem in any): every character 78–121 % of par at every level, map and player count (target
    75–130 %); best somewhere: Tycoon, Toll baron, Explorer and Tour guide in default cells, the Shuttle with modules
    off (129 % on the Pocket Cluster, 120 % on the Donut Ring); Normal's half beats Easy's 85–97 % of games and Hard's
    beats Easy's 90–98 %; Hard's half beats Normal's 60–64 % at 4 players and on the spiral at 8, but **only 55 % on
    the Pocket Cluster and 58 % on the Donut Ring at 8 players** (target 60 %, open: eight companies on a small map
    undo most of a plan that Hard imagines from its own view); the first beacon holder 102 % of par at 4 players and
    110 % at 8 (target 95–110 %); tolls 18–28 % of credits earned at Normal and Hard tables (target 10–30 %).
- **E-123 · 2026-12-17 · Claude** — **Nebula Express, phase 2: the look, the sounds, the board in four facings.** Klaus,
  through the coordinating session, asked for a Nebula Express he can play himself in the morning, as customised as
  Copper Pipes ("when in doubt, do it like Copper Pipes"), with sound effects, animations and continuity of play, a good
  number of awards, and Higgsfield art (preapproved, up to 150 credits overnight). The art and sounds were made by
  another session into a staging folder (74 images, 16 sounds; image and audio generation through Higgsfield, the
  design's style block in every prompt); this change takes what the game uses. *Implementation:*
  - *Assets* (`games/nebula-express/assets/`, 84 files, about 1.7 MB with the maps): the three map backgrounds
    (`bg-<map>.webp`, starfields with the map's centre feature), the black hole of the Donut Ring, six nebula sprites
    (drawn per cluster from the map data at 38 % opacity, so stars and lanes stay readable), the four star kinds, the
    five sights, the home station, the liner seen from above with its livery mask (the board fills the mask with the
    player's colour and multiplies it over the liner), the 16 alien portraits (resized to 256 px), the 12 event
    pictures, the 8 modules, the 4 orders, coin, Smile, beacon, the Awards and Results button and the cover picture;
    and 16 sounds. Pictures were resized for their use (aliens 256 px, events 384 px, modules and orders 160 px).
    `assets/art.js` (`npm run nebula:art`) lists them, so the board and phone ask only for files that exist; a
    missing one falls back to the drawn stand-in. Not taken: card frames and backs, the plate's nine-slice and the
    side view of the liner (the phone's cards and the plates read better as plain cream panels), the desktop picture
    (`docs/nebula-express/desktop-1920.webp`, a suggested desktop background, outside the game).
  - *The board:* the map drawn at 94 % of its data about the middle (`MAP_SCALE`), so every star and its name keeps
    6 px from every plate, badge, side panel and platform button in the 2-, 4-, 6- and 8-seat layouts
    (`tests/nebula-express-board.test.ts`; the panels' boxes and the map don't move with the facing, their content
    turns, so one check covers all four facings). Event pictures in the panel, alien portraits at the Spaceport and in
    each company's dock on its plate, the Smile and coin icons, the modules fitted as small pictures on the plate, the
    order tokens as pictures at the reveal (beside the plate, never over the map). The platform's Awards and Results
    button takes the game's mint button while the game is on the board (`body:has(.ne-root)`, as Copper Pipes, E-097).
  - *Sounds* (`assets/sounds.js`): the recordings through the board kit's `playSound` with a synthesised stand-in per
    cue; the gains as the design's table, set from ffmpeg's `ebur128` (all files about −18 LUFS, peaks −2 to −6 dBFS;
    reveal, recruit and nebula are quieter recordings and get 0.45, 0.38 and 0.32): the end (0.7) and the comet (0.6)
    loudest, everything in a round below. The flight's hum loops under a liner's flight; the aliens' voices stay
    synthesised (a pitch, pace and timbre per species, the syllables from the round, so every board says the same).
  - *The phone:* alien portraits on the passenger cards, event pictures in the event strip, order pictures on the four
    tiles, module pictures in Refit, the Smile icon for points. Type sizes, contrast and touch targets as phase 1.
  - *Awards:* 18 (Thrifty, most credits kept, and Most Aliens Delivered added to phase 1's 16).
  - *Rules for players:* the cover picture at the top, the drawn picture below it.
  - *Checks:* the browser check plays a 4-player game (two phones, one at 320 × 568, two AI players) with screenshots
    of the reveal and a flight, and an 8-player table (one phone, seven AI players) on the Pinwheel Spiral with the
    board in all four facings and a flight; both rules pictures load; no console error.
- **E-124 · 2026-12-17 · Claude** — **Nebula Express shows in the lobby.** Klaus wants to play the game himself on his
  table in the morning (E-123). `test: true` hides a game unless the table was started with `SHOW_TEST_GAMES=1`, so
  the manifest drops it and Nebula Express is listed with the other games. There is no News post until Klaus has
  played it; tables that update see it as a new game in the lobby.
- **E-125 · 2026-12-17 · Klaus** — **Nebula Express: the desktop background leaves room for icons.** Klaus: desktop
  icons sit along the left and the right edge, and the first picture had the liner at the far left. The picture was
  made again from the first one as a style reference (GPT Image 2.6 via Higgsfield, 4K), with the liner, the stars and
  the planets between about a quarter and three quarters of the width and calm starry sky on both sides.
  `docs/nebula-express/desktop-1920.webp` is replaced; a second version with pink clouds in the bottom corners was
  offered as an alternative, and Klaus chose the one with clear corners.
- **E-126 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's first game.** Klaus played a round on his table:
  "the "Grand Tour" award should have a galaxy as image, not a Earth map"; on the phone, "When showing the full galaxy
  map, I would like to use double tap to show a detail like we do in Copper Pipes, only from the full map to the
  detail. Single or double tap to come back."; "When having a selection of routes, and we tap on the small map to
  enlarge it, I would like to be able to swipe left/right or tap on the left or right side to see the next route
  without leaving the enlarged map view."; "When looking at the passengers, they have a starting and and ending point.
  I would like to be able to highlight both the start and end point on the map". *Implementation (Claude):*
  - *Grand Tour:* the award's picture is 🌌 (the Milky Way) instead of 🗺️.
  - *A closer look:* every big map on the phone (a star's or a trip's map, the Build screen's map) takes a double tap
    (two taps within 300 ms and 30 px, Copper Pipes' numbers, E-103) and glides in 450 ms (at once with reduced motion)
    to the detail around that spot, 2.5 times closer, with every star named (names and stars drawn smaller there, so
    they stay readable and apart); in the detail a tap, or a double tap, glides back to the whole map (as Copper Pipes'
    whole board, E-109). Only whole map → detail; no panning in the detail. A tap on a star does what it did before
    (in the Build map it picks the star, also in the detail), so a double tap there picks it and zooms.
  - *Routes one after another:* a tap on a passenger with several routes opens its trip's map with "Route *k* of *n*"
    and ‹ › strips on the map's left and right side; a tap on a strip or a swipe across the map (40 px) shows the next
    or previous route, wrapping round, without leaving the map; a swipe is no tap. A trip's route is drawn over the
    other lanes with a dark casing, so it stands out from every company's colour. The route shown is the one the
    passenger flies: **Fly this route** picks the passenger (and goes on to Fly from the home screen), and the Fly
    screen's *Other route (k/n)* and the card's mini-map follow it; a picked passenger's new route is told to the rules
    as before (`select`).
  - *A passenger's trip:* a tap anywhere on a passenger card (its mini-map or its body; its buttons keep their jobs)
    opens its trip on the phone's map, the start and the end told apart in colour and word (a mint ring and START, a
    pink ring and END, with a legend above the map). **Point at start and end on the board** sends the quiet intent
    `point` with `{ star, to }`: the board pulses both stars in the player's colour, the start with a solid ring and
    "*Name*: from *star*", the end with a dashed ring and "to *star*", a dotted line between them, for 4 s. The rules
    check `to` like `star` (a star of the map, not the start itself), keep the one point every 3 s, and change nothing
    else; a refused point leaves the state as it was (tested).
  - *Checks:* the browser check double taps the star's map and the Build map (a closer viewBox, more names, back on a
    tap, a star in the Build map still picked), opens a trip (START and END, nothing on the board until Point, then
    the trip on the board with both labels), and at eight players fits the Warp drive, builds and recruits until a
    passenger has several routes and steps through them (sides, a swipe, wrapping, Fly this route kept). Its play
    helper also goes back to the tiles after a lock the rules refused (a route's tolls above the credits), which could
    leave a phone on its order and the game waiting.
- **E-127 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's second game.** Klaus played again (on a test table)
  and asked, among others: the star map setting "shows an empty icon when not selecting one"; on the board "the outer
  galaxy swirl should be dimmed. It makes the names and stars less visible", it should "rotate, but 1/3 of the speed of
  the middle", "the middle should also rotate slower, like 1/2 speed", "the blue overall background more dark. Not
  fully black, but a dark blue", "the inner and outer galaxies should also be darker"; "when tapping 'Point at start
  and end on the board' we want a subtle sound effect, perhaps a low frequency hiss"; "just like in Copper Pipes, when
  there is an enlarged map, I would like to do a one finger drag on the map to change the view. Currently that drag
  scrolls the page underneath the window. That should not happen"; "just for fun, without game benefit, when clicking
  the traveler on the passenger list, a window should show that passenger … with picture and name, and character",
  also from the route detail, explaining the preferences ("what a 'sight' is", "how does an 'ice star' look"); the
  Build list's gaps "we want the thinner gap"; the lanes picked on the Build map "should pulse … in the player color,
  not yellow"; on Recruit "see where the prospective passengers come from and where they go, similar to the already
  recruited passengers", with the passenger card; more room between a Recruit card's portrait and its text; a tap on
  the board's Spaceport passenger highlights its start and end "for 2 seconds" with "a gong like an airport
  announcement sound. Not too loud"; pointing at a trip "should instead briefly highlight the route that is shown on the
  phone"; the plates nearer the edges ("reduce the gap by 50%") and the side panels with them, the map unchanged for now
  ("eventually, we want to maximize the size of the map on the board"); and two questions: why all his passengers said
  "no route yet" ("That route has none of my lanes, is that a hindrance?"), and "one of the passengers is 'in a hurry,
  at most 3 lanes', but there is no three-lane possibility … should we check that there is no impossible bonus
  condition?" *Implementation (Claude):*
  - *Star map picture:* *Suited to the players* has a picture too (`assets/maps/auto.svg`, the three maps as a fan of
    cards, written by `scripts/nebula-maps.ts` with the others), and its detail names which map goes with how many
    players. A test checks that every value of a picture choice has a picture.
  - *The sky:* the map's background is drawn in the board's SVG under a dark blue veil (#070c2e at 50 %); the Donut
    Ring's outer swirl (a disc of 262 px of the background picture) is drawn again on top, at half brightness, and turns
    once in 240 s; the black hole in the middle turns once in 80 s (was 40 s) at 72 % brightness; the clusters' nebulae
    at 26 % opacity and 70 % brightness (were 38 % and full). Reduced motion: nothing turns.
  - *Sounds:* a point from a phone plays a soft low hiss on the board (a synthesised filtered noise, 520 → 140 Hz,
    gain 0.3); a tap on a Spaceport passenger a two-tone airport chime (784 and 622 Hz bells, gain 0.22, below every
    cue of a round).
  - *Dragging the detail:* in the detail of every big map one finger drags the map about (kept inside the whole map),
    as Copper Pipes' (E-094): a finger that moves 10 px is a drag, never a tap, so the detail stays. While a window (a
    map, a passenger's card) is open, the page under it does not scroll: its scrolling ancestors are held, the window
    keeps its own scrolling (`overscroll-behavior: contain`) and its map takes the finger (`touch-action: none`). On
    the trip's whole map a sideways swipe still steps through the routes. A tap beside a window closes it.
  - *A passenger's card:* every passenger's face and name (on the passenger list, the Fly and Recruit screens, the trip
    window) is a button that opens its card: a large portrait, what it looks like and its manner (the design's cast,
    `SPECIES_ABOUT` in `assets/shared.js`), its wish in plain words (in a hurry: only routes of at most 3 lanes; loves
    a kind: +1 per star of that kind on the route, start and end included; avoids Ember: no Ember star between start
    and end; sightseer: what a sight is, the board's picture and the phone map's new pink flag, and the sights of this
    map by their stars; thrill-seeker: a hyperlane is a lane of length 3, marked 3 on the board; shy; penny-pincher:
    no other company's lane; big tipper; group; easygoing), and the four star kinds with their icons.
  - *Build:* the list's rows 4 px apart, and 4 px from the map's card and the sum (the map's card had none, the rows 8);
    the lanes picked pulse in the player's colour. The cost line was right: the two lanes in Klaus's picture were
    offered, not picked.
  - *Recruit:* the Spaceport's passengers are cards like your own: a mini-map, face, name, fare, trip, wish, and
    whether you could fly them now (the seat's view gives the Spaceport's passengers their routes for this company,
    `bestRoutes`, as for the hand; the board's view does not), with a Take button; a tap opens the trip window (start
    and end, routes, Take, Point). A passenger card puts face, name and fare across the top, the mini-map beside the
    trip, and the rest across, so nothing overlaps on a 320 px phone.
  - *The Spaceport on the board:* a tap on a passenger there rings its start and end (from/to labels, a dotted line) and
    marks its card for 2 s, with the chime. Only that board shows it; nothing is sent (no intent).
  - *Pointing at a trip with its route:* the phone sends the route it shows with `point` (`lanes`); the rules check it
    is a path of the map's lanes (or this round's wormhole) from the start to the end, no star twice, at most 60 lanes,
    else refuse it ("No such route", the state unchanged; tested). The board draws the route in the player's colour,
    glowing; the dotted straight line stays for a trip without a route.
  - *Plates and panels:* the board draws the plates 71 px from their edge (the platform's places are 92 px: half the gap
    between a plate and its edge), through `platePositions` in `assets/shared.js` given to the kit's `seatPlates`, and
    the side panels move out with them (left 205 → 158 px, right 1495 → 1542 px). The board's layout test checks every
    seat layout with these places (badges included, 6 px apart, plates on the surface). The order tokens at the reveal
    now sit on the plates' places and turn with the plate (they were drawn unturned, on the map's scaled places). The
    map is unchanged.
  - *"No route yet" (answer):* a route may use any company's lanes, paying their tolls; it is not a hindrance to have
    none of your own on it. But it must start or end at a star the company serves: its home or an end of one of its
    lanes (the design's rule, `judgeTrip`; a test now shows a route found over another company's lanes only). Early in a
    game only the home star is served, so most passengers have no route. The phone now says why: "neither end is a
    star you serve" (with the rule), "no claimed lanes join it", or for the shy and the hurried their limit.
  - *Impossible wishes (answer):* yes, there were. *In a hurry* is a condition (a route of more than 3 lanes is
    refused), and the deal drew trips by length only: on the Pinwheel Spiral 512 of the 532 longest trips (6–8) need
    more than 3 lanes, so such a passenger could only be flown through a wormhole. The deal now gives each species only
    trips where its wish can be met on the whole map (`wishPossible` in `engine/core.ts`): in a hurry at most 3 lanes
    apart; avoids Ember: a way round Ember stars; loves a kind: a simple route through a star of that kind (or an end of
    it); sightseer: through a sight; thrill-seeker: through a hyperlane. A length band without such a trip gives way to
    the nearest shorter one. Still from `ctx.random()` only. A test deals every map six times and checks every card.
    The characters study again (7,920 games, `docs/nebula-express-ai.md`): every cell 75–127 % of par (before 78–121 %),
    inside the 75–130 % target; no problem in any game.
  - *Game length:* the labels and the rules agree (Short 10, Standard 14, Long 18; a test checks both). The board's
    "Round 1 of 10" means that game was started as Short: the table starts a game with the settings the last one of
    that game used (games-service, "the next game begins with what the last one used"), so a game chosen after a Short
    one is Short unless changed; worth a look on the platform's side if the window showed Standard.
  - *Checks:* the browser check adds the drag (the detail moves and stays, the page under the window does not scroll),
    the passenger's card, the Recruit cards (a mini-map each, Take, their trip window), the picked lane's colour, even
    gaps in the Build list, the Spaceport tap on the board (rings, then gone after 2 s), and at eight players the route
    drawn on the board when a trip with a route is pointed at.
- **E-128 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's third game.** Klaus, through the coordinating session:
  a first-player choice "as in Copper Pipes", a marker on the first player's box that moves one seat clockwise every
  round (replacing the random first company and E-122's stay for round 2); the orders carried out by kind, "all Fly
  orders first, then all Recruit, then all Build, then all Refit" (new lanes and modules can't be used in the same round
  anyway), a clash within a kind still going to the company earlier from the first player; a round log on the board;
  "when taping the players banner on the phone, the players lanes and stars that are connected to the players lanes
  should light up for a second, and another subtle sound effect should be played. In the very beginning, before a lane
  is build, the starting star for that player should light up", and the same on the board for a tap on a player's box;
  "when looking at a passenger detail card, I would like to swipe left/right in the lower part of the card, underneath
  the map, to go to the next passenger … in a carussel"; "when I pick Recruit, but did not select a passenger, the
  'Lock' button should be disabled", the same carousel for the Spaceport's passengers; never "your phone is full" or
  "hand full" ("you are booked out"); the Recruit tile, useless when booked out, becomes **"Pass +1¢"** (his name);
  and the question "is there a situation where none of the four actions is possible?" *Implementation (Claude):*
  - *Who goes first* (Copper Pipes' mechanism, E-098): before round 1 the rules are in a phase `starter`; the board's
    left box asks "Who goes first?", a tap on a player's box picks that company (again: Random), **Start** begins; the
    board fires the table's timers early (`skipTimers`: `start`, `pick0`–`pick7`), so neither is anybody's move; nobody
    presses Start for 5 minutes, the table starts itself; AI players alone start at once (drawn), also when the last
    person becomes an AI player while the table chooses. The phones say the board chooses; orders, selections and
    Change are refused meanwhile ("Wait: the board chooses who goes first", the state unchanged). The first company's
    marker (the beacon picture) sits on its plate, and on the picked plate while the table chooses; it moves one seat
    clockwise every round from round 2. No light show for a random pick (Copper Pipes' E-101): a sparkle at the plate.
  - *Orders by kind:* every Fly, then Recruit and Pass, then Build, then Refit; within a kind from the first company
    clockwise, so a clash (a lane, a Spaceport passenger) goes to the earlier one, with the apology coin as before. Fly
    still uses the lanes as at the start of the round, and goes first, so tolls and tips are paid before anyone builds or
    refits; orders are checked against the ¢ at the round's start, and a company's ¢ only grow before its Build or Refit
    (tolls, tips, Recruit's coin), so no order fails for want of ¢. Events act on the whole round as before. The AI players' planning was
    already per kind (a clash only with companies earlier in the order); they gained Pass. The board shows the orders in
    this order, with a Pass at the plate.
  - *Round log:* the board's left box keeps the last two rounds, newest first, a line per company as carried out (who
    flew whom for how many Smiles, recruited how many, passed, built which lanes, lost which to whom, fitted what), the
    event and who ran out of time; it waits until the board has shown a round, and fades out at the bottom when the box
    is full; facing east or west it takes the box's third column. The dispatch list gives way to "*Name* goes first, then
    clockwise · Fly, Recruit, Build, Refit". The rules keep the round before the last (`prev`) for it.
  - *Banner and plates:* a tap on the phone's banner sends the quiet intent `point` with `{ network: true }` (checked:
    nothing else in it, at most every 3 s, nothing else changes; tested): the board lights the company's lanes and the
    stars on them (its home before a lane) in its colour for 1.2 s with a soft rising shimmer (its own cue, `glow`), and
    the phone its own on any map open there. A tap on a plate on the board does the same, on that board only (nothing
    sent). The platform gives seat plates no taps of their own (`.kit-plates` has `pointer-events: none`; the game opens
    its plates), so nothing clashes; while the table chooses who goes first, a plate's tap picks instead (as Copper
    Pipes), and only on a board that may act for the table.
  - *Passenger carousel:* below the map of a passenger's window, and on a passenger's card, "‹ Your passenger *k* of
    *n* ›" (or "Spaceport passenger"): a sideways swipe there (40 px, more across than down) or the arrows go to the next
    or previous passenger of the same list, wrapping round; the map keeps its own route carousel and drag.
  - *Recruit and Pass:* Recruit locks in only with a pick (the rules too: "Pick a passenger, or one from the deck"), and
    is refused when booked out ("Booked out (5 of 5 passengers): Pass instead"); **Pass** is a fifth order: +1¢, always
    legal, so a company is never stuck — the answer to Klaus's question: there is no round in which a company can do
    nothing; before, a Recruit with no room did the same. Booked out, the Recruit tile is "Pass: +1¢" ("booked out: just
    take 1¢"), and its screen says what it means. The time-out plays the selection, else Recruit from the deck, else
    Pass when booked out. "+1¢" is the coin a Recruit (or a Pass) brings, the same as before: on the Recruit screen
    "recruiting also brings 1¢".
  - *Last round's card on the phone:* a plain card ("Round *n*: what happened to you" and its lines), no longer a folded
    box, which looked empty when folded (an iPhone draws no marker on a `<details>`); there is always a line (the income).
  - *Simulations* (`docs/nebula-express-ai.md`; before: the released 2026.12.17.2, after: this change): characters
    74–125 % of par (before 75–127 %; the one cell under 75 %, re-run with 1,440 games, is 80 %), nothing retuned;
    levels: Normal beats Easy 83–100 %, Hard beats Easy 88–100 %, Hard's half beats Normal's 59–75 % by map (before
    57–72 %); the first company: 109 % of par at 4 players (before 110 %), 90 % at 8 (3,200 games; before 94 %), a
    little under the 95–110 % aimed at, as E-122 expected when the marker moves on after round 1.
  - *Checks:* new tests for the starter phase, the marker, orders by kind and clashes, Pass and Recruit, the network
    point; the browser check chooses who goes first on the board (picks, Random, Start, the marker), taps the banner
    (the home star lit on the board, the phone lit) and a plate, steps through passengers (a swipe, the arrows,
    wrapping, the Spaceport's), books Klaus out and finds Pass and no talk of a phone or a hand, and reads the round log
    in all four facings.
- **E-129 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's fourth game: passengers, perks and rules.** Klaus
  found the same passenger twice in play and chose "Never two at once", with more passengers if needed ("8 players,
  five passengers each, plus four in the spaceport, and one random: that's 45"): "We can generate 29 new. I am OK to
  reuse species, but need different individuals of the same species. We can come up with a few more different perks";
  then "Add all three perks". Also: "When I don't have enough credits to fly a passenger because of the tolls, it should
  not be possible to select that passenger … there are 'tollfree' events"; "should I be able to sell or give up a
  passenger, e.g. when I have no chance to actually fly them ever in the game?" (the coordinating session proposed
  sending passengers back as part of Recruit; Klaus didn't object); and later, for the first company going first in
  round 2 again: "ok … if that evens out the statistics". *Implementation (Claude):*
  - *45 passengers:* the 29 new ones (`/home/user/nebula-art/new-passengers.json`, made by another session: 16 of an
    existing passenger's family, 13 new; Higgsfield portraits, 256 px, `assets/alien-<id>.webp`) join `SPECIES`,
    `SPECIES_INFO` and `SPECIES_ABOUT` with their looks and manner, and show on the passenger card like the others. New
    traits among them: avoids Ice (Bosun Blip) and avoids Sun (Yorvi) beside avoids Ember. Each passenger has 2 trips in
    the deck (90 cards; was 16 × 4 = 64); at 8 players 28 are dealt, 62 left; the game's length is its rounds as before.
  - *Never two at once:* every draw (the deal, the Spaceport's refill, a blind Recruit) takes the first card of the deck
    whose passenger is not in a hand or at the Spaceport; the cards skipped keep their places; deterministic from the
    shuffle (`ctx.random()`). A delivered passenger, or one sent back, can come again with its other trip or the same
    one. 45 passengers cover 8 × 5 in hand, 4 at the Spaceport and 1 being drawn; only Ticket offices (7 in hand) could
    use them all up, and then a draw finds none and gives nothing. Tested at 8 players over 40 seeds, 6 of them whole
    games checked after every step.
  - *Three perks*, from the traits most represented (Group 6 → 4, Loves 10 → 9, Easygoing 3 → 2):
    **Homebody** (Snoozle, was Easygoing): +3 Smiles when the trip ends at a star of the company's network (its home or
    an end of one of its own lanes, as the round began); **Chatterbox** (the Honkadoodles and the Podlings, were Group):
    +1 Smile for each other passenger delivered in the same Fly; **Collector** (Frostine, "collects snowflakes", was
    Loves Ice): +3 Smiles when the route passes three kinds of star (the ends count). The deal checks them as the others
    (`wishPossible`: Collector needs a route through a third kind, or a lane of two more kinds; the others are always
    possible). The passenger card explains each with its icons (your home's ring, the four kinds). The AI players value
    them: the Chatterbox's Smiles for every Fly with others, the other two through the trip's judged Smiles.
  - *Tolls above your credits:* in Fly a passenger whose route (the one shown) costs more than the company's credits,
    with those already picked, can't be picked: its card and trip window say "Tolls 6¢, you have 4¢" (or with the
    others); a toll holiday makes the route's tolls 0, and it can be picked again; another of its routes may be cheaper;
    Lock in waits until the total fits. The rules' own refusal stays.
  - *Sending back:* a Recruit order may carry `back`: passengers of the company's hand, each once, that go to the bottom
    of the deck before it takes new ones; they make room (a booked-out company may send some back and recruit), and
    taking stays at most what fits. It costs the order and nothing else. On the phone, Recruit lists your passengers
    with a "Send back" toggle, and Pass offers "send some back and recruit". AI players send back, late in the game (4
    rounds or fewer left), the passengers they can't fly in time (no route now, and building and saving up for one
    would take longer than the rounds left), each worth a Smile not lost at the end.
  - *The first company twice:* E-122's rule is back: the first company goes first in round 1 and round 2, then the
    marker moves one seat clockwise every round; the board's box says "goes first again" in round 2. Measured with
    3,200 games each: without it the first company won 108 % of par at 4 players and 91 % at 8, with it 110 % and 101 %
    (target 95–110 %), so it stays.
  - *Studies* (`docs/nebula-express-ai.md`): characters 75–122 % of par (before 74–125 %); Normal beats Easy 88–97 % by
    map; **Hard's half beats Normal's 54 % on the 8-player Pocket Cluster and 56–59 % on the Donut Ring, under the
    60 % target** (before 62 %, 59–63 %); a run without sending back gave the same, so the cause is open and nothing
    was retuned.
  - *Checks:* tests for never two at once, the perks, sending back, the round-2 rule; the browser check sends a
    passenger back and undoes it, and sends one back to recruit when booked out.
- **E-130 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's fourth game: the phone.** Klaus: two stars named
  together broke over two lines ("Comet! Deneb / Rigel"); "remove the words 'just for fun: who travels with you'";
  "When I scroll down on the phone and tap a passenger, the passenger window shows up. When closing that window, the
  screen is scrolled up to the top. I would like to NOT scroll"; "the star 'moss' at the bottom is clipped"; and "the
  single tap is 'overbooked': it goes back to the full view, and selects the star to filter for lanes from that star …
  double-tap for change of scale of maps, either larger or smaller." On the phone's round lines, "claimed Bluebell and
  Dubhe": tapping either should highlight both. *Implementation (Claude):*
  - *Pair chips:* two stars named together are one chip that never breaks: "Deneb – Rigel" for an event's lane (the
    comet), "Sirius ↔ Vega" for the wormhole, "Mirfak → Regulus" for a passenger's trip, and every lane in the phone's
    round lines ("Claimed Bluebell – Dubhe"). A tap shows both stars on the phone's map (an event's lane drawn too); on
    a passenger card the trip chip opens the passenger's trip window.
  - *Passenger card:* "Just for fun: who travels with you" is gone.
  - *Closing a window* gives the page back where it was: the scroll position of every scrolling ancestor held while the
    window is open is put back when it closes (some browsers reset it when `overflow` changes).
  - *Margins:* the whole map's view on the phone has a margin round the stars (about 40 map units on every side), and
    the detail is kept inside it, so no star or name at the edge is cut off.
  - *Double tap for scale, both ways:* a double tap zooms a big map in, and a double tap zooms it back out; a single tap
    in the detail only selects (a star in the Build map filters its lanes) and keeps the detail. The hints say "Double
    tap to zoom in or out". Copper Pipes keeps its own single tap back (E-109).
  - *Checks:* the browser check finds a trip chip on one line, zooms out only with a double tap (a single tap keeps the
    detail), scrolls to the last passenger and finds the page there again after closing its window.
- **E-131 · 2026-12-17 · Klaus** — **Nebula Express after Klaus's fourth game: the board.** Klaus: the Spaceport's
  footer without "Deck", on two lines; a tap on the Wormhole card plays "a wormhole like sound (e.g. water going down a
  drain, 2 seconds)" and shows "a direct connection in a gentle arch between the two ends … slightly animated with a
  black and white effect for about 2 seconds"; a card with a star lights it for 2 s "with a sound suitable for that
  card", cards with more stars "some kind of related animation and sound"; a tap on a passenger lights its start and
  end, the Spaceport's "with a airline announcement type of jingle"; the yellow rings round some stars ("Why is
  that?"); the arrival sound "should be somehow cheerful, related to the 'smile'. Perhaps a 'ahhhhh' or 'Mmmm'"; and
  "I would like to fling that card to the board … glide over the board and stop in the middle, about 1/4 height …
  land in an angle that is determined by the angle it is flinged out … when the card is tapped, it fades quickly with
  a pop sound. if the card is dragged on the board, it orients itself so that it is readable for the direction of the
  drag." Later: "doubletap would show that players details on a square window in the middle of the board … the player
  box moves to the middle and enlarged, and shrinks back when closed … like one second, with a swish sound", and the
  event texts' line spacing "is too wide". *Implementation (Claude):*
  - *Spaceport footer:* "74 passengers" and "53 free lanes" on two lines.
  - *Event cards* (Now, Next) take taps, on that board only: the Wormhole draws a gentle arch between its two ends, a
    black line under a white dashed one running along it (a black-and-white shimmer), with water down a drain (a
    synthesised falling rush and gurgle, 2 s); a Festival rings its star with the festival's sound; a Comet lights its
    lane and both stars with the comet (quieter); a Nebula pulses its cluster's haze with the nebula's sound; 2 s each.
    Cards without stars do nothing.
  - *Passengers' faces* on the plates' docks and in the round log (a small face before each flight) light their trip's
    start and end for 2 s with the arrival sound; a Spaceport card does so with an airport jingle, now four soft bells
    up and down (C, E, G, E; gain 0.22) instead of two.
  - *The rings:* a one-line legend under the event cards: a solid ring is this round's event star, a dashed one next
    round's, a dashed ring in a player's colour that player's home.
  - *Arrival:* a passenger arriving plays a happy "aah" closing to an "mm": four voices on a major chord (G, B, D, G),
    sawtooth through the vowel's two formants (750 and 1,200 Hz, closing to 320 and 900), a little rise and vibrato,
    1.1 s, gain 0.34 (the recorded dock sound is no longer used for it).
  - *Fling (the platform's sling, games-service D-189):* games-service has the mechanism: `slingDeck` on the phone,
    `slingBoard` on the board, the live gestures through `gesture(seat, data)`. On a passenger's card (from your list
    or the Spaceport's) the portrait can be pushed up and off the top of the phone, without the line; the direction of
    the last 90 ms of the fling turns the card: straight up keeps it facing the flinger, sideways up to half a turn
    (±90° of fling → ±180° of turn). The move is a quiet intent `show { card, turn }` (your passenger or the Spaceport's,
    a turn of −180…180°, at most every 3 s with pointing; tested; it shows that passenger's trip to the table). The
    board flies the card from where the drag left it to the middle, 270 px from the flinger's edge (north, south; east
    and west 480 px, inside the side panels), turned by the plate's facing plus the turn. On the board a tap pops it
    (a quick fade and a pop); a drag moves it and turns it so its foot points along the drag, readable for whoever it
    is pushed to; one card per company.
  - *A company's details:* a double tap on a plate (300 ms, 30 px, Copper Pipes' numbers) opens a square window in the
    middle: name and colour, order status, whether it goes first, Smiles, credits, how many passengers (their trips are
    private), home star, lanes, stars served and clusters, modules with their pictures and names, the passengers it
    delivered (portraits), and its lines of the last round. The plate grows into the window in 0.9 s with a swish, and a
    tap anywhere shrinks it back into the plate with the swish reversed (reduced motion: a fade); the plate fades while
    it is open; one window at a time; it turns with the board's facing and is redrawn as the game goes on; this board
    only. The first tap of the double tap still lights the network at once.
  - *Line spacing:* the event texts at 1.22, the Spaceport cards and the log at 1.2, the "goes first" line at 1.22.
  - *Checks:* the browser check reads the footer and the legend, taps the event cards (and waits for their light when
    they name stars), opens and closes a company's details with a double tap, and flings a passenger from Klaus's phone,
    drags it (it moves and turns) and pops it.
- **E-132 · 2026-12-18 · Claude (tuning)** — **Nebula Express: Hard tuned for crowded maps.** After E-129, Hard's half
  beat Normal's less than the 60 % aimed at on the 8-player Pocket Cluster (54 %) and the Donut Ring (56–59 %).
  Klaus: "tune Hard now". Taking Hard apart (docs/nebula-express-ai.md) found two causes:
  - *The build clash risk* charged a lane an earlier company may claim with the cost of the whole set, though a lost
    lane is refunded with a 1¢ apology. It now charges only the lane's share of the set's value and counts the refund
    and the apology back in.
  - *The look ahead* trusted next round's plans as if their lanes stayed free. Next round now counts 0.6 instead of
    0.9, and less when fewer than 2 free lanes are left per company (a new level field, `crowd: 2`). It also follows
    5 replies instead of 3 (`wide`).

  Easy and Normal are unchanged: they have no clash model and no look ahead.

  Measured:
  - Levels study at the usual size (4,230 games): Hard v Normal is 68/58/60/59/66/67 % on Pocket 4/8, Ring 4/8 and
    Spiral 4/8, before 68/54/59/56/70/62 %.
  - A larger Normal–Hard run with the same seeds before and after (5,640 games each): Hard v Normal is
    63.7/58.1/58.8/62.2/68.6/65.0 %, before 59.6/51.8/58.3/56.0/67.5/61.0 %. Every cell gains.
  - Normal v Easy: 88–97 %.
  - Characters: Hard 80–120 % of par.

  **Shortfall:** the 8-player Pocket Cluster (58.1 %) and the 4-player Donut Ring (58.8 %) stay just under 60 %.
  - Shipped as the coordinator asked overnight (ship the best version if Ring 4 can't reach 60 %): it improves Hard in
    every cell of the same-seed comparison and makes nothing worse.
  - Tried and dropped: other discounts, a wider or deeper look ahead, more lane pairs, no rivals' tolls and no clash
    model.

  The study script gains `--pairs` (e.g. `--pairs normal-hard`) to run only some pairs of levels.
- **E-133 · 2026-12-17 · Klaus** — **Nebula Express: the first pick's light show, and the whole card flung.** Klaus:
  "when picking the first randomly, I would like to see the 'lightshow' just as Copper Pipes. It might be in this
  game, but it's very very fast without effects"; "When flinging a card from the phone, the whole card should be on the
  board, not only a small subset. The card on the board should be larger. When another card is pushed, the existing
  should puff away. The whole card can be grabbed on the phone, not only the icon"; and "When the card is on the
  board, and the player taps the icon, it should puff away on the board". *Implementation (Claude):*
  - *The light show (Copper Pipes' E-098, E-101):* the rules still draw who goes first with `ctx.random()` when Start is
    pressed on Random; they keep a seed for the show (from the same draw) and, with people at the table, hold the game
    in a new phase `drawing` for `DRAW_SHOW_MS` (2.6 s, a timer `go`): round 1 starts after the show, so nobody orders
    before it ends (orders and selections are refused meanwhile). The board plays `drawSteps` (shared.js, Copper Pipes'
    sequence: a jump every 70 ms, slowing by ×1.28 after the first second, stopping by 2.3 s on the company drawn), the
    same on every board from the seed: each plate lights in its player's colour with a soft tick (a 2.2 kHz ping, gain
    0.15), the last one gets a yellow border, a sparkle and a three-note chime (G, B, E; gain 0.3); then the marker
    lands on that plate. Reduced motion: only the plate drawn, fading in. AI players alone wait for the show through
    the board's `whenIdle`. The phones show "Drawing who goes first…" meanwhile, then the round. A first company chosen
    by a tap on its plate gets the sparkle, no show.
  - *The whole card on the board:* 320 × 460 board pixels (the side panels are 220 wide): the portrait in the
    passenger's colour, its name, the trip as one chip ("A → B"), the fare, its wish in full and the trip on a small map
    of all the stars (both ends ringed, a dotted line between them). Klaus later: it should "move closer to the center of the board. The angle of the card leaving the
    phone should determine the position of the card. It should not land on the same spot every time." So it lands near
    the middle, 70 px toward the flinger, moved sideways by the direction it left the phone (straight up: the middle;
    the most sideways fling: 320 px to that side, in the flinger's frame), turned by the plate and the fling as before,
    and kept wholly inside the open area between the side panels and the plates (x 400–1520, y 180–900, by its turned
    outline).
  - *One card at a time:* the rules keep the card on the board (`shown { seat, card }`, public; a new `show` replaces
    it). When anyone flings another, the one there goes up in a puff: nine soft smoke clouds and twelve yellow sparkles
    fly out over 0.9 s while the card swells and fades, with a soft pop (gain 0.21). A tap on the card on the board
    pops it the same way, on that board only.
  - *Grabbing the whole card:* the phone no longer uses the platform's `slingDeck` (it captures the finger on the
    element at once, so the buttons on the card would stop working and the card would not scroll). Our own gesture on
    the card sends the platform's live gestures the same way (`ctx.gesture`, D-189), so the board's `slingBoard` shows
    the card coming off the phone's top and flies it in from there. The push starts only with a clear move up (16 px,
    more up than sideways) once the card cannot scroll further down; the card's `touch-action` gives the browser every
    move while the card can still scroll, only the move back up at its end, and none when it all fits. Let go with 35 %
    out, pushed a quarter of the screen up (a tall card), or flicked up (0.8 px/ms), and it is shown; otherwise it settles back. Taps on the card's buttons, chips and
    faces work as before, and the click after a push does nothing.
  - *Taking it back:* while your card is on the board, its portrait on your card and its face in your list wear a
    yellow ring and a badge, "On the board · tap to take back" (on the small face "board"); a tap there sends the quiet
    intent `hide` and the card on the board puffs away; it opens nothing. Only the company that flung the card may take
    it back (others push their own over it), within the same 3 s limit as pointing and showing; tested. Without a card
    on the board the portrait and the face open the card as before. A Spaceport passenger flung by you shows the badge
    on its card's portrait too.
  - *Checks:* the browser check screenshots the light show mid-way and waits for it (the phone waits too), scrolls
    Jo's tall card with a finger (no fling), steps to the next passenger with the arrow, pushes the card from its text
    and checks the whole card on the board (portrait, trip, wish, map; at least 300 px; clear of the panels), pushes
    Klaus's over it (a puff, one card), takes it back from the badge, and pushes one from the picture, drags and pops
    it.
- **E-134 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's fifth game: the phone.** Klaus: "We should use the
  'double button' for the passengers Start and End on the trip card, and not show 'Start' and 'End' so that the travel
  fits in most cases in one line"; on the trip card "we can switch to the next card with the left/right buttons or when
  swiping on the 'Point at start and end on the board' button. The swipe should also work on the text 'Your passenger 1
  of N' between the buttons"; "When tapping on the 'What happend to you' box on the phone, the box should expand and show
  the whole list of things that happened in that round, in the same way as on the board. taping again collapses the
  list … we need to be able to scroll the whole page up and down with one finger"; and for the Solar flare "When
  tapped, either on the phone or the board, the Sun Stars should light up with a wood burning sound. 2 seconds."
  *Implementation (Claude):*
  - *The trip:* one button, the start's name on mint, an arrow, the end's name on pink (the colours of the map's start
    and end), no words; a tap shows both stars on the map as other pairs do.
  - *Swipes:* the window's lower part (the Point button, the arrows and "Your passenger k of n") is one swipe zone, as
    before; a sideways swipe there steps to the next or previous passenger and a swipe is no tap, so the Point button
    points only when tapped. The browser check swipes with a finger (Chrome's touch input) on the button and on the text.
  - *The last round's box:* a tap opens it to "what everyone did": the board's log entries for that round (shared code,
    `logEntries` in shared.js, so both say the same), each in the company's colour; a tap folds it back to your own
    lines. Open, it grows with its content; it scrolls with the page (`touch-action: pan-y`), as the browser check
    shows with a finger.
  - *Solar flare:* its event card on the phone (Now or Next) is a button: it opens the phone's map with every Sun star
    and sends the quiet intent `point { flare: true }` (only while a Solar flare is now or next round; the 3 s limit of
    pointing; tested); every board then lights the Sun stars as a tap on its card there does (E-135). The phone plays no
    sound (none of its taps do); the board does.
  - *Last round:* the phone's "Next" event becomes "Then: End of game" with what the end brings (E-136).
- **E-135 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's fifth game: the board.** Klaus: "The passenger card on
  the board should not have selectable text"; the status box's log "is clipped … We want to be able to scroll. perhaps
  without scrollbar, but with one-finger scroll. Also, prevent selecting text"; the Solar flare (E-134); "When we are in
  the Choosing phase … We also want to see an indicator on the player box. We can use a golden Badge 'First Mover'
  towards the left side of the player box"; and in the player information "doubletap on another player closes the
  currently shown player with animation and opens the new player with animation", "the player info in the middle
  should follow the orientation when a orientation button is pressed", "we should explain the modules when there are
  some". *Implementation (Claude):*
  - *No selecting:* the side panels, the flung card and the details window have `user-select: none` (and
    `-webkit-user-select`, `-webkit-touch-callout: none`).
  - *The round log* scrolls: wheel as usual, and a one-finger (or mouse) drag in the panel's own up-down direction,
    whichever way the board is turned (the drag is turned back by the facing), with no scrollbar; a fade at its foot
    shows only while there is more below; it keeps its place when the panel is redrawn; a drag is no tap on a face in
    it.
  - *Solar flare:* a tap on its card (or a phone's, E-134) rings every Sun star in flickering orange for 2 s with a
    crackling wood fire, synthesised (a low warm roar under twenty short bright crackles, fixed, louder in the middle;
    gain 0.35); reduced motion: no flicker.
  - *First Mover:* while the companies choose (phase orders), the plate of the company that goes first this round
    wears a golden "First Mover" tab on its left (the Ready/Choosing tab stays on the right).
  - *Details window:* a double tap on another plate while one is open shrinks the open one back into its plate (with
    its swish) and then grows the other's; a double tap on the same plate closes it. It turns at once (0.45 s) when the
    board's facing changes. Each module has its line from the module list under its name.
- **E-136 · 2026-12-18 · Klaus** — **Nebula Express: the end of the game.** Klaus: "When the game ends we want to see a
  winner announcement in the middle"; "When we have the last round, we should not see a 'next round event'. Instead,
  this becomes a 'end of game' card. When the winner announcement is shown, this becomes a button 'show again'".
  *Implementation (Claude),* after the pattern of another of Klaus's games (none of its names or text): when the board has
  shown the last round, a card in the middle, turned to the board's facing (and with it): why it ended, a cup and who
  won (or share the win), their Smiles and how the end added up (Smiles in flight, from ¢, for clusters, for passengers
  left), then everyone else by Smiles; it grows in with sparkles at the winner's plate, after the end fanfare; a tap
  closes it, and it fades after 15 s. A board opened after the end shows it once. In the last round the status box's
  second card is "End of game" (what the end brings) instead of the next event; once the announcement has been shown it
  is a "Show again" button that plays the fanfare and shows it again. The platform's results page with its awards is
  unchanged.
- **E-137 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's sixth game: ready to fly, no events, the end.** Klaus:
  "The FLY button … shows '1 of 3 ready' but … I can't afford to fly is due to lack of funds. It should not show as
  'ready'"; "when selecting 'no events', we should not show Events. But we should show the 'last round' card … On the
  phone we should see the 'last round' but don't need to have the ability to replay the winner animation"; and "When the
  last round starts, the phones show immediately the result table, even while the animations for the round are still
  going … The winner animation should also start only after the animations for the last round are done."
  *Implementation (Claude):*
  - *Ready:* the Fly tile counts a passenger as ready only when its chosen route's tolls are within your credits
    (`flyable` in shared.js, the test the Fly list uses; a toll holiday's routes cost nothing); none ready disables Fly
    as before. A passenger with a route it can't afford says "Tolls 3¢, you have 2¢" instead of "Route ready". Tested.
  - *No events:* the views carry `eventsOn`; without events the board's status box shows no Now and Next cards and no
    event rings in its legend, only the "End of game" card in the last round (and then "Show again"); the phone shows
    no event cards, and in the last round only "Then: End of game".
  - *The end waits for the board:* after the last round the game is in a new phase `ending`, with no final score and no
    winner yet in any view; the phones say "The last round…" and wait. The board shows the round, and when it is done
    (nothing left to show) a board that may act for the table fires the timer `over` early (skipTimers, as Start). The
    rules then score the end and the game is over: the phones' results and the board's fanfare and announcement come
    together. `ENDING_MS` (45 s) is only the longest wait, for a table whose board has gone. Tested (the phase, no
    winner, refused orders, the timer).
- **E-138 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's sixth game: the board.** Klaus: "Try another sound for
  lane building. A much lower frequency rumble"; "When we have a timer, we need to show the countdown on the board … on
  the spaceport side underneath the passenger/lanes display" (a picture of a glowing ring of segments), "When the timer
  has 20% left it should have a glowing frame. At 10% we have a bell"; "The largest map also has a galaxy in the
  background. it should also rotate slowly"; "reduce the gap between the player box and the edge of the screen even
  more, perhaps 40%, and move the spaceport and status box also more to the edge - use the same distance between the
  playerbox and the edge for the distance between the spaceport / status and the right/left playerbox WITH the badges";
  and "When showing the building of a lane, it should originate from the star that is owned by the player".
  *Implementation (Claude):*
  - *Building:* a low rumble, synthesised: a falling 70→42 Hz sawtooth and 55→38 Hz sine over low filtered noise,
    0.9 s (the recorded laser-like build.mp3 is gone). The beam starts at the end of the lane the company already serves
    (its home or an end of a lane it had before, lanes of the same order counted as they are drawn); when both or
    neither end are, as before.
  - *Timer:* while a round runs with a time limit, a round gauge (92 px) beside the Spaceport's numbers: 24 segments on
    300° that go out clockwise from the end as time runs out, a glowing cyan ring inside, the seconds in the middle; drawn
    in SVG and CSS (no picture copied). From 20 % left the segments turn amber and the gauge gets a glowing yellow frame
    that pulses (reduced motion: steady); at 10 % left the bell rings once per round.
  - *Galaxy:* the Pinwheel Spiral's galaxy turns slowly as the Donut Ring's swirl (240 s a turn): the sky within 450 px
    of the galaxy's centre, fading out at its edge; reduced motion: still.
  - *Layout:* the plates' gap to the edge from about 24 to 14 px (centres 61 px from the edge, was 71); the status box
    and the Spaceport 22 px further out (left 136, right 1564), so their gap to the side plates' tabs is that same
    14 px. The browser check measures both gaps.
- **E-139 · 2026-12-18 · Claude** — **A code review and a simplify pass of Nebula Express**, as Klaus asked, after his
  fifth and sixth games and the Hard tuning (#236 to #239). *Found and fixed:*
  - *A scroll of the round log swallowed the next tap (important).* A finger drag on the log set a one-time click
    blocker on the board; a drag that moves far makes no click, so the blocker stayed and ate the next real tap (a
    plate, an event card, Start, Show again). Now only a click within 350 ms of the drag's end is swallowed.
  - *"0 of N ready" with a flyable passenger (important).* The Fly tile counted only a passenger's first route, the
    best one, not the cheapest. It now counts a passenger as ready when any of its routes fits the credits, and the
    passenger's card says "A cheaper route is ready" (the trip view steps to it). `flyable(h, credits, null)`.
  - *The last round showed "Choosing…" (important).* During the `ending` phase (E-137) every plate said "Choosing…"
    and the first mover's marker and "goes first" line pointed at a round that never comes. `ending` now counts as
    over for those, and the caption reads "The last round: then the final score".
  - *An early end showed a next event (important).* When every lane is claimed or the passengers run out, the game
    reaches `ending` before its last planned round; the board and the phones now show the End of game card then too.
  - *The round timer was cut off facing east or west (important).* In the wide panel the gauge sat in its own row
    below the cards, out of the 220 px box. It now has its own 96 px column beside the cards (76 px gauge); the browser
    check measures that the gauge and the numbers lie inside the Spaceport panel and off its cards in all four facings.
  *Simplify pass* (no change players see, except where said):
  - *Rules:* pointing, showing and hiding share one `gesture()` (a company's seat, the 3 s pace, the copy and its
    stamp), each with its own refusal wording as before.
  - *Shared helpers* (`assets/shared.js`): `logEntries` takes the escaper and an optional `face(trip)` for the flown
    passenger's portrait (the board no longer patches "flew " afterwards); `logItemHTML` draws a log line on both the
    board and the phone; `sunStars`, `isLastRound`, `isFinished` and `endText` ("served" on the board, "you serve" on
    the phone) replace copies. Checks that mean only "over" (the winner badge, Show again, pointing on the phone) stay so.
  - *Board:* one `drawing()` and one `busy()`/`releaseIdle()`; `plateOf` for the plates; the light show only moves its
    classes (`light()`), with a full drawing at its start and end. The round log scrolls with board-kit's `touchScroll`
    (one finger in every facing, the panel's own direction, a drag is no tap, a fling runs on; the kit's bar hidden)
    instead of our own drag code. The timer's gauge is drawn once at load; the panel is written with the gauge as it
    stands, so a redraw while the timer runs keeps the panel, and the tick writes only when a segment or a second
    changes. A panel also stays when its HTML is the same as written last (the log's scrolling no longer counts as a
    change).
  - *Phone:* the push's "no tap" uses board-kit's `noTapAfterDrag` (forgotten with the next press, not after 400 ms);
    the card's touch-action is written only when it changes; the push measures the card and the info box once at its
    start.
  - *AI (same orders):* the network's reach and each passenger's gap are worked out once per ownership in a decision;
    the look-ahead copies only what an order changes; lane costs and clash risks once per Build; the leaf takes the
    best value without sorting. 600 games over six setups (2 to 8 players, every level, time-outs and changed orders,
    no events or modules) give the same logs and results, hash for hash; Hard 22.5 → 19.8 ms a decision.
  - *Tidied:* dead phone styles (`.ned-tagdot`, `.ned-last summary`), split CSS rules merged, the levels study's pairs
    in one constant. *Left as they are:* the `$` stand-in after the board is gone, the details' open and close timing,
    the browser check's retries.
- **E-140 · 2026-12-18 · Klaus** — **Nebula Express: wider side panels facing east or west.** Klaus: "If the space
  port or status box need more width when in east or west orientation, we can give a bit more room, so that the
  passenger boxes fit." Facing east or west the side panels lie across the board, only a panel's width (220 px) deep.
  They now grow 60 px toward the map (`WIDE_GROW` in board.js), so their gap to the side plates stays as it is; the
  Spaceport's passenger cards and the status box's event cards get 60 px more. Klaus: "We can also give more
  height. There is space." So they are also 120 px longer, 60 px at each end (`WIDE_LONG`, 790 px). With a timer, the numbers and the
  gauge now take a row of their own under the cards (as facing north or south), so the cards keep the panel's full
  length and their perk words stay whole (E-139 had squeezed the gauge into a column beside them). The board test checks that the grown
  panels keep 6 px from every star and name, plate and platform button in every seat layout (80 px deeper would still
  fit, 100 px not; 120 px longer fits, 160 px not), and a flung card's open area keeps clear of them (x 422–1498).
- **E-141 · 2026-12-18 · Klaus** — **Nebula Express: one panel box in every facing, the timer at the head of the
  Spaceport.** Replaces E-140's bigger panels facing east or west. Klaus: "I would like to keep the width independent
  of orientation, and like the south width better: We want to generate some space for bigger maps. Can we reduce the
  width to match the south width, make it even higher and have clock and numbers on top of each other, also the title
  on top?" and, after seeing 850 px, "I think we can reduce the height a bit … for aesthetic reasons". The side panels'
  box is now 220 × 800 px in every facing (was 220 × 670; 280 × 790 facing east or west in E-140); facing east or west
  the content turns and lies along it, so the board's open middle keeps its width for bigger maps. With a round timer,
  the Spaceport shows its title, then a timer tile with the clock above the numbers (passengers left, free lanes) at
  the head of the passengers: on top facing north or south, first in the row facing east or west. Without a timer the
  numbers stay under the cards. The board test checks the one box against the plates, the platform's buttons and every
  star in every seat layout (up to 850 px fits, 870 px not).
- **E-142 · 2026-12-18 · Klaus** — **Nebula Express: the phone offers chained lanes.** Klaus saw an AI company claim
  Wezen–Dubhe and Dubhe–Aldebaran in one Build, the second lane hanging on the first, and asked whether that is legal,
  since a phone could not do it. It is: the design (docs/nebula-express-design.md, clashes) has a second lane that
  "hung on the lost one", the rules check a Build's lanes in the order given with the earlier ones already counted as
  served, and the AI tries such chains. The phone only listed lanes touching the network as it was. Klaus: "Phone
  offers chains." The player's view now also carries `chainable`, the free lanes not touching the network yet (with
  their cost); once a lane is picked, the Build list and map also offer those at the stars it reaches, and unpicking a
  lane drops the lanes that hung on it. how-to-play says so. Checked by a rules test (in order accepted, the other way
  round refused, the view offering it) and the browser check (picking adds lanes, unpicking takes them away).
- **E-143 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's seventh game.** Klaus: the phone "should not show the
  Space Events before the game actually starts"; facing east or west "the passenger and lane numbers are clipped. show
  them in one line, not two, with a bit of space between the text elements"; the status box's "this round's event,
  next round's … a home": "Do we really need that text?"; the swirls: "remove the black lines to make it more subtle,
  and have the outer area more transparent … increase the transparency progressively in the outer 20% of the swirl";
  "When tapping on the event 'Nebula' on the board a map area is highlighted. Also do that when it is tapped on the
  phone. When tapped on the phone, the corresponding event in the status box should also highlight, e.g. with a thicker
  border"; "The type of action that is evaluated should be shown in the status box … a title, such as 'Building' and
  the actual builds underneath"; on the phone a lane reads from "the star that belongs to the player" ("Aldebaran -
  Gecko" and not "Gecko - Aldebaran"); a lane's map from "What happened to you" shows the names "black and not
  readable. I suggest we do not show the names - doubletap with enlargement shows it … Check also other places";
  "Prevent selecting text for the player boxes"; "Make the player detail a one column layout". *Implementation
  (Claude):*
  - *Before round 1:* the phones show no event cards while the table chooses who goes first and during the light show.
  - *Spaceport facing east or west, no timer:* the numbers go on the title's line, one line, 16 px apart; the browser
    check's facing loop checks they lie inside the panel and off its cards.
  - *The rings' legend* stays, "a home" included (Klaus, on second thought): the solid ring is this round's event
    star, the dashed one next round's, the dashed ring in a player's colour that company's home star, where its first
    lanes must start.
  - *Swirls:* the turning part is now a picture of its own, made once by `scripts/nebula-swirls.py` from the map's
    picture: its dark outlines painted over with the colours beside them (wide dark areas stay see-through), dimmed as
    the veil dims the sky, its outer 20 % fading to transparent (`swirl-ring.webp`, `swirl-spiral.webp`). Under it, a
    soft disc of the sky's own colour hides the still picture's swirl and outline. The Donut Ring's turning hole the
    same way (`blackhole-soft.webp`: its black outline and white border gone, its dark middle kept, its edge fading;
    `blackhole.webp` stays as the script's source). No filter runs while they turn; the board no longer dims the swirl
    with a CSS filter either. Reduced motion: still.
  - *Event cards on the phone:* every Now/Next card takes a tap: it shows its stars on the phone's map (a Comet its
    lane, a Nebula its whole cluster as a lilac haze, the Solar flare the Sun stars as before) and marks the same card
    in the board's status box for 2 s, a thicker border in the player's colour. The mark travels as a live gesture
    (`ctx.gesture`, D-189: no rules, not logged; at most every 1.5 s from a phone); the platform passes only a sling's
    fields, so it goes as the gesture's id (`ne-ev:now`, `ne-ev:next`). The Solar flare still sends `point { flare }`.
  - *The kind under way:* while the board carries out a round, its caption heads the current action with the kind:
    Flying, Recruiting (Pass too), Building, Refitting; when the round has been shown, the log shows it all as before.
  - *Lanes read from your star:* the Build list, the order summary when locked in, and the lanes claimed in "What
    happened to you" (and the map they open, by its title) name your end first: your home or an end of another of your
    lanes, or of a lane picked (or built) before it in the same order, so a chained lane starts where the one before it
    reached. A lane lost to another company stays as the map has it.
  - *Names on the phone's maps:* only in the detail (a double tap); the whole galaxy on a phone draws none (they were
    unreadable, black bars on iOS) in every sheet: trips (the rings tell start and end, the trip's button names them),
    stars and pairs, lanes, events, the Build map.
  - *No selecting* on the seat plates.
  - *Details window:* one column (network, modules, delivered, the round's lines under each other), as tall as its
    content (at most 1,000 px), growing from and shrinking into the plate by its real size.
- **E-144 · 2026-12-18 · Klaus** — **Nebula Express after Klaus's eighth game.** Klaus: "the card fling does not work
  anymore: I can move the card a bit up on the phone, and it shows a rather wide shape underneath the player box on the
  board, but it gets stuck … I am ok when we use only the passenger picture to 'fling out', as we had it before"; "when
  dragging it to change the orientation of the card, make the rotation smoother … take at least 0.5 sec"; "The card
  display should NOT be the desired trip, but the characteristics of the species or that character"; "when the card
  puffs, make a sound effect 'puff'"; the send-back list "should see a button for the trip … make this selection process
  the same as the new recruit"; "In the status box we show only how many passengers are recruited, but we should also
  show how many are removed"; the delivered row when "the icon-line of passengers is full … overlap the passenger
  icons"; the modules "fit in the box"; and with three modules "I can select a fourth and more modules, and the 'Lock in
  Retrofit' lights up". *Implementation (Claude):*
  - *The fling's cause:* the wide shape is the card's back at the player's edge, shown while a phone pushes it. Two
    things left it there. The whole card was the handle, and the phone let it go only when the card could not scroll
    further; iOS Safari does not know the directional `touch-action: pan-up`, so it scrolled the card instead and the
    push was cut off. And the platform drops a gesture that follows another within 8 ms, so the end of a push sent in
    the same frame as its last move was lost, and the board kept the card half out. Now the portrait is the handle again
    (`touch-action: none` on it; the rest of the card scrolls and taps as usual), the whole card still moves with it and
    still lands whole on the board; the end of a push is sent again 60 ms later; and the board puts a card back from a
    seat's edge when its phone has sent nothing for 2.5 s. The browser check flings from every list that opens a card
    (the hand, the Spaceport on Recruit, the send-back list, Fly when someone is ready) and checks that no card is left
    half out.
  - *Turning on the board:* while a finger drags the card, its place follows at once and its angle eases toward the
    drag's direction (a time constant of 0.17 s: 95 % of a turn in half a second); reduced motion: at once.
  - *What the card shows:* the passenger as on the phone: portrait, name, fare, the wish (its name and full text), who
    they are and their manner; no trip or map.
  - *Puff:* the card's puff (replaced, tapped, taken back) sounds a soft breath of air with a low short thump
    (synthesised, gain 0.3) instead of the pop.
  - *Send back:* the list is the Spaceport's cards: mini-map, the trip's double chip (it opens the trip), the wish, the
    route, and a "Send back" button ("✓ Sending back"); a tap on the card shows the trip.
  - *Sent back, counted:* the log says "recruited 2, sent back 1", the board's caption "recruits 2 passengers, sends
    back 1", and the phone's "What happened to you" too.
  - *Plates:* the delivered row shows the last 10 faces (more as "+n"), overlapping (later ones on top) when they would
    not fit in 170 px; the numbers and up to 3 module icons (20 px) stay on one line. The browser check, at 8 players
    late in the game, checks both lie inside every plate.
  - *Refit with 3 modules:* the tile is dimmed but opens (to look at the modules); no module can be picked, "Lock in"
    stays off, and the screen says "Your liner has 3 modules: no more room." The rules already refused a fourth (now
    with a test).
  - *Send back alone* (Klaus's answer: allowed, with Recruit's +1¢, like Pass): a Recruit order may take nobody if it
    sends at least one back; refused only when it does neither. The phone's Lock in ("Lock in: Send back" when nobody is
    taken) lights when something is taken or sent back; the log says "sent back 1" without "recruited 0". Tested.
  - *Delivered passengers travel again* (Klaus's answer): when a Spaceport place or a recruit's draw can't be filled
    because every card left is of a passenger in play (never two at once, E-129), the delivered passengers go back to
    the bottom of the deck: the oldest deliveries first (each company's first, then each one's second, …, companies in
    table order), each card once, none already in the deck, a hand or the Spaceport; then the draw is made again. They
    stay in their company's delivered row and stats (a passenger delivered twice shows twice). Deterministic. A place
    that still can't be filled shows nothing on the board (no "—"). Tested.
- **E-145 · 2026-12-18 · Claude** — **Nebula Express's browser check gets a CI shard of its own.** Round 8's run of
  shard 2 hit its step's 20-minute limit: Copper Pipes' instruments (5.5 min) and Nebula Express (about 10 min, up to
  20 when the 8-player route carousel needs several games, E-133) no longer fit together. `nebula_express` now runs
  in shard 4 alone (`scripts/e2e/shards.txt`, the `e2e-shard` matrix and `GATE_CHECKS` in checks.yml), and the check
  step's limit is 30 minutes. Branch protection still requires only `e2e`, which collects every shard.
- **E-146 · 2026-12-18 · Klaus** — **Nebula Express: no "Choosing…" beside last round's order.** Klaus saw plates
  with an order token ("Build", "Fly") and a "Choosing…" badge at once. The rules are already in the next round
  (everyone choosing) while the board still plays the last round's reveal and dispatch, whose tokens sit on the
  plates until the round's end. The plates' Ready and Choosing badges now wait until the board has shown the round
  (`busy()`), so a plate shows either last round's order or this round's choosing, never both. The browser check
  asserts it while the 8-player round animates.
- **E-147 · 2026-12-18 · Klaus** — **Nebula Express after release 2026.12.18.5.** Klaus: "the text 'this round event'
  etc is still visible on the status box. I think we wanted to remove it" (he confirmed: the line goes; keeping "a home"
  was about the ring on the map); "the 'Klaus' texts is hard to read. It is white text with the player color border.
  Perhaps better use the player color for the text and black as border?"; and "I would like to offer 'extra long' game
  … of 24 rounds, and a 'Eternity' of 32 rounds." *Implementation (Claude):*
  - *The legend line* ("this round's event / next round's / a home") is gone from the status box; the rings stay on
    the map, and how-to-play still explains them.
  - *Players' labels on the board* (a point's "Klaus: Mirfak", a trip's "from" and "to", the "Taken!" pop) are drawn in
    the player's colour with a dark outline (#1F1A3D, 7–8 px, round joins, the outline under the letters), a little
    bolder (900); lemon and the other light colours read on the dark sky and on the clouds alike.
  - *Game length* adds *Extra long (24 rounds)* and *Eternity (32 rounds)* beside 10, 14 and 18. Checked: the event
    bag fills to the number of rounds (an event for every round); passengers can't run out since delivered ones travel
    again (E-144); a game still ends when the last lane is claimed; the AI's horizons are the rounds left (the hub value
    caps at 10 rounds; module worth grows with the rounds left, so modules come earlier in a long game); the end waits
    for the board as before (E-137). A test plays Eternity with AI players at 2 (Pocket Cluster) and 8 players (Pinwheel
    Spiral) to the end (both ran all 32 rounds, the deck still holding passengers) and replays the logs exactly.
  - *AI players take 2 to 6 s to choose* (Klaus: "AI players should take between 2 and 6 seconds for 'choosing'").
    The platform has one pause for every AI move (`AI_DELAY_MS`, 0.8 s) and asks that games add no delay in `ai()`; it
    lets an AI player move only once the table's board has shown everything (whenIdle), and every order locked in is a
    message the board shows. So the board paces them, as Copper Pipes' thinking time does (E-104): once a round's orders
    are open and shown, it answers only when the next AI player's time has come. The times run from 2 to 6 s after
    the board opened the round, spread over the span (the k-th of n AI players somewhere in the k-th n-th, by a hash of
    the round and the seat: no randomness, the same on every board and in a replay); whoever moves first takes the
    earliest time still open. With a time per round they shrink to at most 40 % of it (from a third of that), so
    every AI player is in well before the time runs out. The rules and the agent are unchanged and deterministic;
    simulations and tests run without a board and don't wait. While the board waits after an AI player's order, the
    platform's clock waits too (D-396, as for any AI move the board still shows), so a timed round loses nothing. The
    browser check measures the two AI players of its first round (in after 2–6 s, one after the other), then speeds the
    board's waits up twenty-fold for the rest (a per-board setting in the browser's storage,
    `nebula-express.ai-think-scale`, only for checks).
- **E-148 · 2026-12-18 · Klaus** — **Nebula Express after release 2026.12.18.7.** Klaus: "When I select passengers to
  fly, and the route uses the 'Warp Drive', the Warp Drive icon should be visible in the 'Fly This one' button … without
  linebreak. If I select the passenger, the icon should show in the 'Flying' button as well. If I try to select the Warp
  Drive for a second passenger, it should not be accepted, and a warning shows 'Warp Drive in use' for a second or two.
  When there are multiple routes the warp drive should only show for the route that it is needed for"; "The list of
  lanes that can be build should be ordered by alphabet"; "The lines Home: Chili. and the stats lanes/stars/clusters
  should be in one line"; and "When I tap a star on the board, the cluster should briefly light up." *Implementation
  (Claude):*
  - *The Warp drive on the Fly list:* a passenger's "Fly this one" / "✓ Flying" button (and the trip sheet's "Fly this
    route") ends with the Warp drive's picture when the route shown uses the warp, on one line. It follows the route
    picked (the carousel and "Other route"): a route without a jump has no picture and doesn't hold the drive. Picking
    a second passenger whose route needs the warp is refused on the phone: the button reads "Warp drive in use" (and a
    toast says it) for 1.8 s. A picked passenger stepping through its routes passes over those that need the drive
    while another holds it (the toast says why); with no other route left, "Other route" shows the warning instead.
    The rules refuse two jumps as before ("The warp drive jumps one lane per flight"). The browser check gives a phone
    a made-up view for this (`scripts/e2e/nebula_warp_view.ts`: the drive and two passengers whose route jumps a lane
    from home), since a game reaches it only by chance.
  - *The Build list* is sorted by the lane's name as shown, from the player's own star (E-143), chained lanes sorted in
    among the others; picked lanes keep their numbers.
  - *The details window* reads "Home: Chili · 16 lanes · 16 stars · 3 clusters" on one line.
  - *A tap on a star (or its name) on the board* lights its cluster for 1.5 s, a soft glow under the lanes with the
    "glow" sound at half volume. Taps on faces, events and player boxes are unchanged.
- **E-149 · 2026-12-18 · Klaus** — **Nebula Express: no more lanes on offer once all are picked.** Klaus: with the
  second lane picked (or the third, with the Construction drone), the phone's Build map still showed the lanes he could
  no longer claim. Once a company has picked as many lanes as it may claim, the Build map shows no lane on offer and
  the list shows only the picked lanes, with "All 2 lanes are picked: tap one to free it."; freeing one brings the
  offer back. Also "1 lane" instead of "1 lanes" (and "1 star") on the phone's routes and the board's details. The
  browser check picks the last lane and checks the offer is gone, then frees it.
- **E-150 · 2026-12-18 · Klaus** — **Nebula Express: a lane is named from the star you already serve.** Klaus: on the
  Pocket Cluster he served Nugget and Arcturus, picked Nugget–Kochab, and the lane between Arcturus and Kochab, which
  touches both his old network and the star his pick reaches, was listed as "Kochab – Arcturus". It now reads
  "Arcturus – Kochab": when one end of a lane is a star the company already serves and the other only a star that a lane
  picked this round reaches, the served star comes first. This changes the names and the list's order only, not the
  game. (E-149 still applies: the list is sorted by these names.)
- **E-151 · 2026-12-18 · Klaus** — **Copper Pipes: a tap on the fitting on the phone's map turns it.** Klaus: the picked
  fitting turns with a tap on the tray below the map, and he wants the same tap on the fitting where the close-up map
  shows it (on the cell your front faces). Now a tap on the held fitting, or its cell, turns it a sixth at once, as the
  tray does. The close-up is centred on that cell, so a double tap there must still show the whole board (E-103): a
  quick second tap on it takes the first tap's turn back and switches the view. The route, trails and front marks drawn
  over the cell let a tap through to it. The browser check taps it twice, apart, and checks both turns; its double-tap
  check in the middle of the close-up still switches to the whole board.
- **E-152 · 2026-12-18 · Klaus** — **Nebula Express: a cheerful "whee-ding" when a passenger arrives.** Klaus heard the
  arrival chorus (E-129's "aah") as a "yeah" and asked for something more cheerful. He chose, from three synthesised
  candidates (a twinkle arpeggio, a ta-da, a whee-ding), the whee-ding: a short rising slide-whistle (C5 to G6 in 0.32 s)
  into a bright double ding (G6, then C7) with six soft sparkles, about a second, with no voices. It stays synthesised
  (`whee` in assets/sounds.js), at the same gain as before.
- **E-153 · 2026-12-18 · Klaus** — **Nebula Express: three new star maps, one per size.** Klaus: "I would like to
  create three new maps: one for each player size so that we have options … pick one randomly for the player size for
  the auto-option. The new maps should use the little extra space that we have on all four edges … subtle animation
  including the rotating galaxies … the transparency gradient is getting more transparent towards the edge … We should
  avoid 'single path' from one area to another … it must fit with the current engine." He chose the designs: **Twin
  Moons** (small: two centres joined by three bridges), **Nebula Heart** (mid: thin outside, dense inside), **Star
  Wheel** (large: eight spokes from a ring round a hub). *Implementation (Claude):*
  - *The maps* (`scripts/nebula-maps.ts`, placed by hand; maps.js stays generated, the first three unchanged): Twin
    Moons 26 stars, 4 clusters, 53 lanes, best for 2–3; Nebula Heart 32 stars, 6 clusters, 62 lanes, best for 4–6; Star
    Wheel 49 stars, 9 clusters, 92 lanes, best for 7–8. The same engine: the four kinds (dealt evenly), lengths 1–3 by
    distance, Gabriel-graph lanes (no crossings), sights, homes for all eight seat names near their seats. More star
    names for them (real stars in their colour, and fantasy ones), so the first three keep theirs.
  - *The room:* their stars reach to within 40 px of the room's edges on all four sides, which
    `scripts/nebula-room.ts` (now the board layout test's geometry too) works out: a star with its name keeps 6 px from
    every plate, panel and platform button in every seat layout. The phone's map grows to hold them (the first three
    keep their frame).
  - *No single way in* (tests): no lane is a bridge in the stars' graph or the clusters' graph; every cluster has two
    lanes out at least, every home two lanes.
  - *Suited to the players* draws one of the two maps for the player count with the game's randomness (replays play the
    same map): 2–3 Pocket Cluster or Twin Moons, 4–6 Donut Ring or Nebula Heart, 7–8 Pinwheel Spiral or Star Wheel. The
    Star map setting lists all six, with pictures and details; *Suited to the players*' picture shows the six cards.
  - *Art and animation* (Higgsfield, preapproved; 6 pictures, 10.5 credits; the existing Pinwheel Spiral background
    as the style reference): a plain sky with soft clouds at the edges, and five galaxies, cut by
    `scripts/nebula-swirls.py` into turning layers (the sky keyed out, dimmed as the veil, the outer 35 % fading smoothly
    to fully transparent). Twin Moons: two small galaxies turning opposite ways; Nebula Heart: a wide galaxy (300 s a
    turn) and a core over it (110 s); Star Wheel: a pinwheel over the hub (240 s). Reduced motion: still.
  - *Fairness* (`scripts/nebula-fair.ts`, Normal AI players, every character in every seat; docs/nebula-express-ai.md):
    seats' win rates against par, new map v the old one of its size: Twin Moons 97–103 % at 2 and 98–102 % at 3
    (Pocket 90–110, 84–122); Nebula Heart 92–112 % at 4 and 72–136 % at 6 (Ring 89–122, 62–152); Star Wheel 86–121 %
    at 7 and 83–115 % at 8 (Spiral 69–126, 50–149). The first company: 100–102 % on the Twin Moons, 97 % and 88 % on the
    Heart, 86 % and 74 % on the Wheel (Spiral 81 % and 90 %). Hard v Normal 63–71 % on the new maps (the first three
    58–69 %, E-132). Every game ran its 14 rounds; every wish is possible on every map.
  - *Ideas not used*, recorded in docs/nebula-express-design.md for later maps: Comet Trail, Star Necklace, Twin
    Galaxies, Archipelago, and Klaus's black hole map and permanent wormholes joining the map's edges (an engine change:
    a wormhole is not a straight lane; later).
- **E-154 · 2026-12-19 · Klaus** — **Nebula Express: Send back spans its card, and the trip window sends back too.**
  On Recruit, the Send back button of a passenger in the send-back list sat in the mini-map's column and its label
  ran out of it ("Send back", "✓ Sending back" clipped). It now spans the card like Take this one, and turns green
  when on. A passenger's trip window, opened from that list, has a "Send this back" button, as the Fly list's has
  "Fly this one"; it toggles the same choice.
- **E-155 · 2026-12-19 · Klaus** — **Nebula Express: the first three maps stretched into the room the plates freed.**
  Klaus: "review the 'old maps' and stretch them so that they use the available space due to the reduced margin of the
  player boxes. Do not change the map layout or connections, this is just for larger maps. Make sure it reflects on the
  phone maps as well." *Implementation (Claude):*
  - *Stretched, not rebuilt:* `scripts/nebula-maps.ts` builds Pocket Cluster, Donut Ring and Pinwheel Spiral as before
    (the same seeded stars, names, kinds, clusters, lanes with their lengths 1/2/3, homes and sights), then scales every
    coordinate and size about the board's middle (`stretch`): stars, clusters' centres and sizes, the Ring's Big Donut
    and the Spiral's core. A uniform scale keeps the picture's shape, keeps lanes from crossing, stars off lanes and
    lanes clear of the Donut. **Pocket Cluster × 1.37, moved 48 px up** (its stars sat low; centred, it gains 1.37
    against 1.23 about the middle), **Donut Ring × 1.19, Pinwheel Spiral × 1.18**: as large as the room allows, every
    star with its name keeping 6 px (and 2 px to spare) from every plate, panel and platform button in every seat layout
    (`scripts/nebula-room.ts`; a wider than high stretch gained the Ring and the Spiral nothing). They now reach x
    390–1541, y 160–919, like the second three (E-153).
  - *Only coordinates change:* maps.js differs from before in x, y, sizes and the Donut's and core's radii only, and a
    `sky` for the board (a check with the coordinates taken out finds the same maps; lanes still cross nowhere and pass
    no star); the rules and AI players never read coordinates, so games play exactly as before (the simulations give the
    same games).
  - *Pictures and phone:* the Star map's pictures of the first three show the same wider part of the board as the second
    three's. The phone's map already grew to hold every star (E-153); its box now also holds the names at the map's
    edges (`fullBox`, about 11 px a letter, upright in every turn), which the detail shows: stretched, a long name at
    the edge (Betelgeuse on the Spiral, turned) would have been cut off by an estimated 35 px (on the new maps by up to
    18). On the board, each map's sky picture (its clouds, the Ring's swirl round the Donut, the Spiral's galaxy, the
    Pocket's moon) is stretched and moved with it (maps.js `sky`), so the clouds stay under the clusters as before.
  - *Checks:* a board layout test that the three reach past their old area on every side; the maps' browser check now
    plays Pocket Cluster at 3, the Ring at 6 and the Spiral at 8 players (as the new maps), checks that the phone's
    Build map holds every star and zooms into its detail, with screenshots.
  - *On the way:* the Star map's details said 25 stars · 52 lanes for Twin Moons and 41 · 91 for Star Wheel; they now
    count what maps.js has (26 · 53, 49 · 92), and a test keeps every map's detail in step with its stars and lanes.
- **E-156 · 2026-12-19 · Klaus** — **Nebula Express: a flung card leaves the board with its passenger.** From the code
  review Klaus asked for: a passenger card flung to the board (E-129, E-133) stayed there after its passenger was
  delivered, sent back or recruited by another company, and the phone, no longer holding the card, could not take it
  back. At the end of a round the card now goes when its passenger is neither in the flinger's hand nor at the
  Spaceport; the board puffs it away as when it is taken back. The review also found the phone's map kept room for
  names at the whole map's size; names show only in the detail (E-143), so the room is now 8 px a letter each side
  (deck.js fullBox), and the maps come out larger.

- **E-157 · 2026-12-19 · Claude** — **Nebula Express: the AI study on the current game, as Copper Pipes' (E-118).**
  Klaus asked for "an analysis of the levels and strategies similar to the copper pipe game analysis". The results in
  `docs/nebula-express-ai.md` were from older versions (before E-129's passengers, E-132's Hard, E-153's maps); they are
  replaced, with the method kept and the tuning history (E-122 to E-153) in short. No retuning, no rule change.
  *Implementation:*
  - *The game:* 2026.12.18.15 (the AI's decisions as in production), default settings (14 rounds, events and modules
    on, toll 1¢); every map at the sizes it is offered for (Pocket Cluster and Twin Moons at 2 and 4 players, Donut
    Ring and Nebula Heart at 4 and 6, Pinwheel Spiral and Star Wheel at 6 and 8), each map on its own rather than
    *Suited to the players*' draw.
  - *Seating:* balanced (`--orders`, E-118), each job its own seeds. `scripts/nebula-characters.ts` now seats 6
    players as all five characters and each in turn twice; before, every four of the five with the first two doubled,
    which doubled two characters in three line-ups of five and two in none.
  - *Size:* 119,660 games in 3 h 25 min (three jobs on four cores), no problem in any (every order legal, every game
    ended and replayed exactly). Study 1, the five characters at one level: 77,060 games; Easy and Normal 6,000, 3,000,
    1,800 and 1,200 games per table at 2, 4, 6 and 8 players (±1.3–2 points of win rate), Hard 1,500, 1,080, 500 or 350,
    and 420 (±2.4–4 points; Hard is 10 to 20 times slower). Study 2, level against level, half the table each, one
    character at a time, at 2 players (Pocket Cluster, Twin Moons), 4 (Donut Ring, Nebula Heart) and 8 (Pinwheel
    Spiral, Star Wheel): 11,400 games (±1–4 points over the five characters). Seats: Study 1's games and
    `nebula-fair` (Normal, 1,200 games per table, 14,400). Events off and modules off at Normal: 16,800.
  - *Characters:* every one of the 180 values (5 characters × 12 tables × 3 levels) lies between 76 % and 129 % of
    par; none below 70 %. Easy and Hard are even (pooled over the maps 96–107 % and 95–104 %); Normal spreads most: the
    Explorer 111 % (104–127 % in every table) and the Toll baron 106 % lead, the Tour guide trails at 87 % (76–96 %,
    the weakest in 9 of 12 tables). Two players are the most even (88–110 %). Without events the Toll baron gains
    (107–119 %); without modules the Tour guide recovers (90–104 %) and the Toll baron drops (75–96 %).
  - *Levels:* Normal's half beats Easy's in 78–96 % of games, Hard's beats Easy's in 87–98 %, Hard's beats Normal's in
    59–68 %; under E-122's 60 % target only on the 4-player Donut Ring (58.6 % ±3.9, as in E-132). A level is worth far
    more than a character.
  - *Seats:* the second three maps are much more even than the first three (every home 70–124 % of par at Normal);
    the Pocket Cluster at 4 players (west 146 %, east 71 %), the Donut Ring at 6 (southwest 62 %, northeast 146 %) and
    the Pinwheel Spiral at 6 and 8 (west 59 % and 45 %, southeast 140 % and 155 %) are not. Going first: about par at
    2 and 4 players, 96 % at 6, 89 % at 8 (83–96); on the Star Wheel at 8 players 83 % (75–93, 2,820 games), against
    E-153's 74 % (62–88).
  - *The infographic:* `docs/nebula-express-ai-study.webp` (1600 px), in the style of Copper Pipes' (an HTML page
    with inline SVG, outside the repository), on the results page and in the README's simulation section; a 2400 px
    and a 720 px version for the website are with Klaus.
  - *For Klaus to decide (as E-119):* what the rules for players say about the levels and characters (a suggested
    text is with him), and whether the first three maps' uneven seats at the sizes *Suited to the players* does not
    draw (Pocket Cluster at 4, Pinwheel Spiral at 6) or does (Donut Ring at 6, Pinwheel Spiral at 8) call for a change.
    No game folder changed; no new version.
- **E-158 · 2026-12-19 · Klaus** — **Nebula Express: the game stays as it is; the rules for players say what the
  levels and characters do, and that not every home is as good.** Klaus, on E-157's results: "we don't change the game.
  It is what it is", and "let's be transparent". No retuning, no map change, *Suited to the players* unchanged.
  - *The rules for players* (`how-to-play.md`, AI players): the level is how well it plays, with the level-against-level
    shares in round numbers; the character is a style, with a table of the strongest and weakest character per level
    and what events and modules off do (as E-119 for Copper Pipes); and that on the three older maps some homes win
    clearly more often (Pocket Cluster at 4, Donut Ring at 6, Pinwheel Spiral at 6 and 8, the best two to three times
    as often as the weakest), while the three newer maps are even. New version of Nebula Express.
  - *The website:* games-service's news entry about the study says the same about the homes (Klaus: keep it).
- **E-159 · 2026-12-19 · Klaus** — **Nebula Express: the second three maps look irregular, and the launch sound ends
  before its "yeah".** Klaus: the new maps "have a symmetrical look"; they should look as if they were not symmetric,
  "without changing the connections, and still having the stars not too close to each other". He chose one of four
  versions per map (Twin Moons 7, Nebula Heart 19, Star Wheel 19, made by a search in a scratch script).
  - *The maps* (`scripts/nebula-maps.ts`, `moved()`): the same stars, names, kinds, clusters, lanes and their lengths,
    homes and sights; only the positions changed, each star by up to 80 px. The generator checks what the search kept:
    every lane drawn at a distance that fits its length (1: under 125 px, 2: 125 to 185, 3: longer), no lanes crossing,
    no star within 40 px of another star's lane, no two stars nearer than on the map before, every star fitting the
    board in every layout (nebula-room.ts). A cluster's cloud moves with its stars (their mean shift). The rules and
    the AI read only the lanes, so games play as before. The galaxies stay where they are: they are painted into the
    maps' sky pictures, and the stars moved at most about 55 px from their middles.
  - *The launch sound* (Klaus, from a recording on the table): `launch.mp3` ended in a rising, voice-like glide that
    on short flights sounded right after a passenger's "whee-ding", like a dark "yeah" or "arr". It keeps its hiss and
    fades out by 1.25 s, cut at 1.3 s (it was 2 s). New version of Nebula Express.
- **E-160 · 2026-12-19 · Klaus** — **Nebula Express: the Spaceport shows the map's coverage.** Klaus: beside the
  passengers and the free lanes, "coverage", the percentage of stars that are reachable, in whole per cent. Read as:
  the share of the map's stars that at least one claimed lane touches, whoever owns it (a third line in the
  Spaceport's numbers, "Coverage 42%"; 0% before the first lane). Drawn by the board from the view (`view.owner`), no
  rule change.
- **E-161 · 2026-12-19 · Klaus** — **Nebula Express: standings behind the Spaceport's title; no first company once
  the game is over.**
  - *Standings:* a tap on the word "Spaceport" on the board switches the box to the standings and back: the four
    leading companies (fewer at a smaller table) ranked by Smiles, each with its Smiles now and the Smiles it would
    have if the game ended now (the final score added: a Smile per 3 credits, minus one per passenger left in hand,
    plus one per cluster served; E-122's scoring). The title reads "Standings" while they show; the timer and the
    numbers stay. The rules give the number in the view (`outlook`, the same arithmetic as the final score, so the
    two can't differ); after the end it is the final Smiles and the list says "final". A board choice, kept on that
    board only; every board starts with the passengers.
  - *Status box:* once the winner is shown, the "… goes first, then clockwise" line is gone.
- **E-162 · 2026-12-19 · Klaus** — **Nebula Express: at the end the Spaceport shows the final standings.** Klaus:
  "when the game ends, we want to see the top four ranking in the spaceport". When the game is over the box turns to
  the standings (E-161) by itself, once, also on a board opened later; a tap on the title still switches to the
  passengers and back.
- **E-163 · 2026-12-19 · Klaus** — **Mahjong: a new game, planned.** Klaus wants Mahjong for the table and decided:
  one game, "Mahjong", in this repository, whose number of players picks the mode: one player plays the solo tile
  matching game (Mahjong solitaire) on the board, seat south; four play the classic game, with AI players allowed;
  two or three only if the game can really be played that way, else the lobby fills the seats. The rules chosen in the
  game settings, Hong Kong (simple scoring) the default, or the only one if more is not manageable. Game length a
  setting (one round of the winds by default). Flowers and seasons included. Claims are not first-come: a claim window
  after every discard, Mahjong before pung/kong before chow (chow only by the next player), a tie for a win to the
  player nearest after the discarder; AI players decide at once but count only when the window closes. The win is
  detected by the game. Solo: tiles tapped on the board; Hint, Undo and Reset on the phone, each confirmed; unlimited
  undo; several layouts; every deal solvable, proved by a test; a deal number in the settings and also at the start.
  The classic game: secret tiles on the phone, rearranged by drag and drop; a tile pulled on the board toward one's
  box is drawn or claimed; a tile pushed off the phone is discarded, as Nebula Express's cards. One tile set for both
  modes, existing sets researched first (with a licence fit for a public repository), else made with Higgsfield; an
  Asian theme with backgrounds to choose; sound effects for the tiles and the win.
  *The plan:* `docs/mahjong-plan.md` (no game folder yet, no version). E-164 records the proposals in it.
- **E-164 · 2026-12-19 · Claude** — **Mahjong: the plan's proposals** (`docs/mahjong-plan.md`), for Klaus to confirm
  or change; the questions are in its section 14.
  - *Players:* `players` 1, 3 and 4 (3 from phase 4), seat layouts 1 and 4, `facing: "any"`. Three players are a real,
    established variant (sanma); the plan applies its changes (characters 2–8 out, no chows, three seat winds) to the
    Hong Kong rules. Two players have no established form for these rules (only house suggestions and American mah
    jongg's own two-player game), so two seated players add AI players.
  - *Rule sets:* Hong Kong only until the game is approved (the `rules` setting exists from the start); Chinese
    Official next if wanted (shares the engine and the flowers); Riichi only on demand (new mechanics, no flowers);
    American rules are not possible (a yearly copyrighted card).
  - *Claim window:* 5 s by default (a setting, 3–20 s), closed early when every seat with a choice has answered, but
    never before about 1 s, so the board does not show whether anyone could claim.
  - *Solo deals* are built backwards (pairs placed so that both are free, no row stretch closed at both ends), so the
    reversed placement clears the board. A scratch proof over 10,000 deal numbers on three layouts replayed every
    solution; the turtle needs 6.5 tries on average, at most 57 of 200. Hint follows a known way through, repaired
    or searched again (bounded) after each move, and says how far to undo when none is known.
  - *Art:* no existing set has a rich look, flowers and seasons, and a licence without duties (FluffyStuff's is CC0
    but has no bonus tiles and is plain; KDE's are GPL; the Commons set CC BY-SA). Recommended: our own designs with
    Higgsfield after Klaus agrees (no text in generated images), with the characters drawn from Noto Serif CJK
    outlines (OFL) by a script, and a plain *Clear* design drawn by script for phase 1. Sounds with Higgsfield's
    text-to-audio as for Copper Pipes (E-089), chimes with Web Audio. Five backgrounds as a display choice.
  - *Phases:* 1 engines, AI, tests, plain UI (hidden, `test: true`); 2 the full UI; 3 art and sound; 4 Hard AI and
    three players; 5 Chinese Official if wanted.
- **E-165 · 2026-12-19 · Klaus** — **Mahjong: the plan's proposals confirmed** (E-164, `docs/mahjong-plan.md`
  section 14), with Higgsfield for the art and the sounds: "Ok to the recommendations and Higgsfield usage. Make them
  beautiful." Faan to win a setting with 1 as the default (3 the usual minimum); a 10-faan limit and *Shared* payment;
  a 5 s claim window, never under about 1 s; three players in phase 4; our own tile designs, the characters from Noto
  Serif CJK outlines (SIL OFL, third-party, confirmed); drawing by pulling or the phone's Draw button, an automatic
  draw an option off by default; Chinese Official as the second rule set once Hong Kong has been played.
- **E-166 · 2026-12-19 · Claude** — **Mahjong, phase 1** (`docs/mahjong-plan.md` section 13, E-163–E-165): the game
  `games/mahjong` with both engines, the rules adapter, Easy and Normal AI players, the simulation tool, the tests, a
  plain *Clear* board and phone that play both modes to the end, and the rules for players; hidden with `test: true`.
  Choices made on the way, for Klaus to confirm or change:
  - *Players:* `players` 1 and 4 (3 comes in phase 4). Turn order comes from the seats' edges (south, east, north,
    west), not from seat numbers.
  - *Deal number:* one setting for both modes (`seed`, 0 to 999,999, `random: true`). In the four-player game every
    hand's wall, and the first dealer's dice, come from a stream of the number and the hand, so the same number deals
    the same tiles (as Last Card's seed, E-080). 0 (a simulation, or an older table) draws a number from the game's own
    random numbers.
  - *Solo layouts in phase 1:* Turtle (144), Pyramid (138), Fortress (132, the scratch proof's long flat wall) and
    Little pagoda (72); Dragon and Bridges come with the layouts' pictures in phase 2. Every deal is built backwards
    from the deal number (the plan's proof, in `engine/solo.ts`); `tests/mahjong-solo.test.ts` replays 2,000 deal
    numbers a layout (`MAHJONG_SOLVE_SEEDS=20000` ran 20,000 a layout: all cleared, every deal in fewer than
    200 tries). Hint follows the deal's way through, re-paired after a move or searched again with
    a budget of 20,000 positions; when none is known it says how many pairs to undo (the move that lost the way keeps
    it, so Undo brings it back exactly). `deal {n, layout}` works at any time (the board asks first: the deal that is
    on ends without a result), Give up ends the game. Only for simulations, a solo AI follows the hints.
  - *The claim window:* every discard opens one; each seat with a choice answers (and may change its answer) until it
    closes, after the claim time or when all have answered, never before 1 s; a discard nobody can take waits the 1 s
    too, so the board shows nobody whether anyone could. AI answers are in the state only, and count at the close like
    anyone's. Answers don't move the step number `v`, so a person's answer is never refused as stale because an AI
    answered first. With the wall empty a discard can be claimed only for Mahjong; a kong needs a tile left for its
    replacement. An added kong opens a window for robbing it (Mahjong on that tile only), also at least 1 s.
  - *Flowers:* set aside at once, replaced from the dead end; whoever completes all eight wins at once at the limit
    (Hong Kong's usual rule), paid as self-drawn.
  - *The game's length:* the plan's four lengths; as a safety net a game ends after 16 hands per wind's round (a game of
    dealers winning or draws without end; the simulations never reached it).
  - *Faan table:* `engine/faan.ts`, one row each as in the plan's 3.6, each tested with a hand
    (`tests/mahjong-hands.test.ts`). The plan's sources (Wikipedia's *Hong Kong mahjong scoring rules*, Shirriff's
    rules) could not be reached from this session (its network allows neither host), so the rows were checked against
    the plan's table and the common Hong Kong practice as known, not re-read. Doubts, where tables differ: *Mixed
    terminals* is 1 here, some tables give 3 or 4; *Small three dragons* (5) and *Small four winds* (6) include their
    pungs' faan here (some add them, some make Small four winds a limit); *Big three dragons* is 8, some make it a limit;
    *Concealed hand* counts only on a discard (a concealed self-drawn hand scores Self-drawn only), some tables give
    both; *All chows* asks only for a pair that scores nothing (some also want no flowers and a two-sided wait); *All
    four flowers* replaces the own flower (2, not 3); *Last tile* is a self-drawn win only (not the last discard);
    *Earthly hand* is a win on the dealer's first discard, as the plan says (another common reading is a non-dealer's
    win on their first own draw). Each is one line to change.
  - *Phone in phase 1:* a tap picks a tile (the quiet `select`, discarded if the turn time runs out), a second tap or
    *Discard* discards it; *Sort* sends the hand's order (the quiet `arrange`). Dragging, pushing a tile off the phone
    and pulling on the board are phase 2, so the setting's label is *Tap a tile once to discard it* until then.
  - *The tiles:* the *Clear* design drawn by `assets/tiles.js` (dots and bamboo by script, an index on every face); the
    characters are outlines of Noto Serif TC Bold, the Google Fonts form of Noto Serif CJK TC (SIL OFL 1.1, the
    licence in `assets/OFL.txt`), made by `scripts/mahjong-glyphs.py` from a subset of the font (not in the
    repository). The rules' pictures are drawn from the same code (`scripts/mahjong-art.ts`, checked by a test).
  - *AI players:* Easy keeps the hand as close to ready as it can (shanten), claims what brings it closer and slips now
    and then; Normal also counts the useful tiles still unseen from its view, keeps valuable honours and a suit it
    collects, and claims a set only when it brings the hand closer and the hand can reach the faan needed.
  *Simulations* (`npm run sim:mahjong`, One round of the winds, faan to win 1): Normal against Easy in 400 games
  (every level in every seat) took 33.4 % of first places against 16.6 % (an even share 25 %) and won 30.3 % of
  hands against 18.9 %; 5.6 hands a game, 1.8 % draws, about 46 discards a hand, winning hands of 2.1 faan on
  average; all games ended and replayed exactly. With 3 faan to win the AI players seldom get there (82 % of hands
  are draws, so the dealer keeps the deal and games run into the 16-hand cap): aiming for value is phase 4's Hard
  level. 100 solitaire deals a layout were cleared by following the hints.
- **E-167 · 2026-12-19 · Claude** — **Mahjong: the faan table checked against Wikipedia's Hong Kong scoring rules.**
  Klaus made wikipedia.org reachable; E-166's doubts were checked against "Hong Kong mahjong scoring rules"
  (en.wikipedia.org) and the table follows it where they differed:
  - *Concealed hand* (Win from wall) scores also when self-drawn, not only on a discard.
  - *All chows* (Common hand) asks for no particular pair.
  - *Last tile*: the last tile of the wall or the last discard.
  - *Replacement tile*: after a kong or a flower, both count (1 faan; with Self-drawn 2, as the page's "Win by Kong").
  - *Small four winds* (6) already includes Mixed one suit's 3; it is no longer added.
  - *Limit hands* have their own values: All honours, All terminals, Four concealed pungs and Nine gates 10; Thirteen
    orphans, Four kongs, Big four winds, Heavenly and Earthly hands and all eight flowers and seasons 13. A limit hand
    adds the winning condition's faan (self-drawn, concealed unless the hand is concealed by its nature, robbing a
    kong, last tile, replacement tile) and no winds, dragons or flowers; the game's limit (10 by default) caps it.
  - Kept as they were: Mixed terminals 1, Small three dragons 5 and Big three dragons 8 (not limits), all four flowers
    2 replacing the own flower, the Earthly hand on the dealer's first discard. Not added: Win by double kong (8), Seven
    pairs (a variant), seven flowers' 3-faan win (a custom rule). Flowers still don't count toward the minimum (E-166).
- **E-168 · 2026-12-19 · Klaus** — **Nebula Express: equal Smiles share a rank in the standings.** Klaus: "when two
  or more have the same points, they should have the same ranking", e.g. two with 4 Smiles both 1st and the next with
  1 Smile 3rd. The standings (E-161) number each company 1 + the companies with more Smiles (1, 1, 3); the order of
  equal companies stays as before (the outlook, then playing order).
- **E-169 · 2026-12-20 · Klaus** — **Nebula Express: the standings stay at the end; the round log keeps five
  rounds.** Klaus: "once there is a winner we are switching from the Spaceport view to the Standing view. We also
  disable the spaceport view, as we don't need to look at the passengers again", and "make the available log longer?
  At least the last five rounds". When the game is over the Spaceport box shows the final standings (E-162) and its
  title no longer switches back to the passengers. The rules keep the three rounds before the last two (`older`, in
  the view); the board's round log shows the last five, and scrolls as before.
  Also Klaus, the same day: the standings list **every company** (not only four), scrolling with one finger in the
  panel's own direction (along its reading direction, also when the board faces east or west); each row shows **how
  its end figure is made** ("+3 from ¢, +2 clusters / −1 left = 16 at the end"; at the end "12 in flight, −1 left / +3 from ¢, +2 clusters"),
  from the view's `parts` (the final score's arithmetic, `outlookParts`); and facing north or south, while the
  standings show, the three numbers (passengers, free lanes, coverage) sit **under the title** instead of at the foot.
- **E-170 · 2026-12-19 · Claude** — **Mahjong, phase 2: the full table** (`docs/mahjong-plan.md` sections 6 and 13,
  E-163–E-167). Still hidden (`test: true`). Choices made on the way, for Klaus to confirm or change:
  - *The phone:* the hand in two rows of seven, the tile just drawn ringed and last. A tile dragged along the hand
    moves there (the tiles between make room) and the order goes to the table as the quiet `arrange`. Dragged up past
    a dashed line above the hand (shown only when a discard is legal), or flicked up, it leaves the phone: the board
    shows its back rising at the player's seat while it is pushed (the platform's sling, games-service D-189, the
    phone side our own gesture as in Nebula Express, since one drag both rearranges and discards) and flies it face up
    onto the discards once played. Pushed up when no discard is legal, it shows red and says why. A tap picks a tile
    (Discard then appears), a second tap discards it; one tap with *Tap a tile once to discard it (as well as pushing
    it off the phone)*. The claim panel: the tile, whose discard, a bar running down with the seconds, a button per
    claim with the set it makes drawn small (each chow run its own button), Pass, and the answer chosen.
  - *The board:* the wall as 72 stacks in a square, each side in front of a seat, broken where the dice say and drawn
    from clockwise; stacks shrink to one tile and vanish as tiles are drawn; the live end glows, the last seven stacks
    (where replacements come from) are tinted and marked with a red line. Discards in rows of six (eight past 18,
    ten past 24); sets laid down, flowers and the standing hidden tiles beside them; a lamp under the wall's side of
    whose turn it is; the compass with the prevailing wind, the hand, the tiles left, the dealer and the dice, and
    what the table waits for. After a hand: the winning hand laid out (the winning tile apart), the faan lines, the
    points and every seat's payment; at the end the final standings with medals and a *Winner* badge.
  - *Pulling on the board:* the live end (when a player at the table must draw) and the open discard (while it may
    be claimed) can be dragged; boxes light at the seats the board may act for, and letting go in one sends `draw` or
    `claim` for that seat. A claim pulled without a type is answered at once when the seat has one claim; with more
    than one the window marks the seat (`pulled`, in that seat's view only) and its phone asks which. Pulled again it
    is refused.
  - *Looks:* the tile design and the background are kept on the table like FreeCell's card designs (the game's data,
    `design` and `background`, `"storage": true`; the board's display choices on a table without it), chosen in the
    board's gear (and the design also on the phone) once there is more than one. Phase 2 has *Clear* and two plain
    backgrounds, *Plain jade* and *Plain night*; a design of pictures is `assets/tiles/<id>/<kind>.webp`, a background
    `assets/bg/<file>`, so phase 3 adds assets and list entries only. The gear also has the animation speed.
  - *Sounds:* `assets/sounds.js` plays every cue of the plan's section 10 through the board kit's `playSound`, with a
    gain each; a recording `assets/sounds/<cue>.mp3` once listed in `FILES`, until then a Web Audio stand-in (tile
    clicks and knocks from filtered noise, chimes, a gong). The claim window ticks softly each second.
  - *Solo:* two more layouts, *Dragon* (102 tiles, five layers) and *Bridges* (134 tiles, four layers), added at the
    end of the list so the deals of the others keep their numbers; 2,000 deal numbers each replay to an empty board
    in the tests (at most 66 tries for the Dragon). Every layout has a picture for the settings' picture choice
    (`assets/layouts/`, drawn by `scripts/mahjong-art.ts` from the layout data). A matched pair rises, meets and fades
    with a glint. The table keeps per layout the deals played and cleared and the best time (`solo-stats` in the
    game's data, counted once by the table's own board), shown when a deal ends.
- **E-171 · 2026-12-20 · Claude** — **Mahjong, phase 3: the approved art and sounds** (`docs/mahjong-plan.md`
  sections 9, 10 and 13; Klaus approved the generated art and sounds, E-165: "Ok to the recommendations and Higgsfield
  usage. Make them beautiful"; the generated set was approved: "Ok"). Choices made on the way, for Klaus to confirm
  or change:
  - *Tiles:* three designs from the generated bodies, *Ivory* (the new default), *Jade* and *Lacquer*, beside *Clear*.
    `scripts/mahjong-tiles.py build` draws on each body, as SVG rendered by Chromium: dots in the traditional
    arrangements (the 1 a large medallion; coloured concentric rings with a cream eye), bamboo sticks with three
    joints (2–9 in the usual patterns, the 8 as an M over a W, red sticks in the 5, 7 and 9), the bird painting for
    the 1 bamboo, characters as numeral (navy) over 萬 (red), winds black, 中 red, 發 green, the white dragon a blue
    double frame, flowers and seasons with their painting, their character in a corner and a red (flowers) or blue
    (seasons) number; every tile keeps Clear's small corner index. The characters are the Noto Serif CJK outlines of
    `assets/glyphs.js` (E-166).
  - *One sheet a design:* the platform takes at most 500 files from a repository (this one now has 383), so a
    design is one WebP of 11 × 4 tiles of 180 × 240 (the back last), shown with CSS background positions: 210–270 KB
    a design. The sources (`art/mahjong/`, 1.3 MB: bodies at 600 × 800, paintings at 640 px) are in the repository
    outside `games/`, so the tiles can be made again; `art/mahjong/stamp.json` and a test check that the sheets and the
    cover are what the script made from them. The originals stay outside.
  - *The chrysanthemum* (flower 3): the first painting came with a stock image site's watermark painted into it; it
    was generated again without one and checked on a dark background. The script can still draw a flower for a
    painting marked unusable.
  - *Backgrounds:* the five generated ones, 1920 × 1080 WebP at quality 82 (95–270 KB): *Jade felt* (the default),
    *Lantern night*, *Bamboo mat*, *Red lacquer* (its photo's grey margin cut off), *Ink mountains*; and *Plain* (a CSS
    gradient, lightest for a slow board). Phase 2's plain night goes. The solo status bar is darker, to read on the
    light backgrounds.
  - *Sounds:* the 14 clips, made ready by the same script (`prepare`): room noise taken down (ffmpeg's afftdn), cut to
    the sound (the loudest knock of a click-type clip, which came as several over a second of noise; the start of
    a running one), faded, brought to about −18 LUFS (measured where a clip is long enough; a short click by the RMS
    of its loud part) under a limiter at −1 dBFS, mono 64 kb/s MP3: 169 KB in all. The claim window's tick stays Web
    Audio.
  - *The cover* (`assets/cover.webp`, 1280 × 720, 95 KB, at the top of the rules for players): our own Ivory tiles on
    the jade felt, a fan of the flowers and seasons above a winning hand; no generated text.
  - *Weight in `games/`:* about 2.2 MB of pictures and sounds (tiles 700 KB, backgrounds 830 KB, sounds 169 KB,
    cover 95 KB); a test keeps it under 3 MB. The rules' pictures stay the crisp Clear drawings.
- **E-175 · 2026-12-20 · Klaus** — **Nebula Express: the AI characters choose differently (habits).** Klaus watched an
  8-player Eternity game of AI players with random characters: "quite synchronized", all eight building together and
  recruiting together, even late; asked whether they really had different characters (they had, but the characters
  share one evaluator and their weights moved the choice of order little), Klaus decided: "Make them differ".
  *Implementation (Claude):*
  - *Habits* (`ai/characters.ts`): in the opening (an eighth of the game, at least two rounds) a Build, Refit or Recruit
    order's worth is multiplied by the character's habit while it is worth something: Tycoon builds ×1.2; Tour guide
    builds ×1.8, recruits ×1.8, refits ×0.5; Toll baron refits ×1.1; Explorer refits ×1.15; Shuttle builds ×1.5, refits
    ×0.6. Each character starts sending back the passengers it can no longer fly (E-129) at its own time: 6 rounds
    before the end (Toll baron), 5 (Explorer), 4 (Tycoon, Tour guide, as before for all), 3 (Shuttle). Easy draws the
    multipliers half-way back to none (E-122). No rule change; the AI still reads only its seat's view; same seed, same
    game.
  - *Synchronization* (`scripts/nebula-sync.ts`, new: 8 players, Eternity, random characters, 30 games): rounds 1–8 in
    which all eight gave the same kind of order 44 % → 9 % at Normal (31 % → 1 % at Hard), all but one 62 % → 27 %,
    average largest group 6.8 → 5.5 of 8; rounds 25–32 23 % → 10 % (Hard 21 % → 10 %), mostly the last round, when
    everyone flies. Not done: a lasting bias per AI player (an AI player keeps nothing between decisions); eight AI
    players of the same character still choose alike.
  - *Balance* (E-157's Studies 1 and 2 again, same command lines and seeds, 88,460 games with no problem;
    `docs/nebula-express-ai.md`): every character at every level on every table between 83 % and 123 % of par (E-157:
    76–129 %), none below 70 %. At Normal the Tour guide is no longer the weakest (pooled 94–104 %, was 83–94 %), the
    Shuttle is now the strongest (pooled 106–115 %); at Easy 90–113 %; at Hard 83–120 % (E-157: 84–129 %), the Shuttle
    a little ahead, the Toll baron a little behind. Levels unchanged within the intervals: Normal beats Easy in 77–97 %
    of games, Hard beats Easy in 87–98 %, Hard beats Normal in 60–67 % (the 4-player Donut Ring 59.6 % ±3.9, E-157
    58.6 %).
  - *Tried first:* build-first for the Explorer and the Toll baron, already the strongest at Normal; it widened the
    spread (Tycoon and Shuttle 79–88 % of par on some tables), so the build-first habit went to the weaker characters.
  - The rules for players say what the habits are and that the Shuttle is now the strongest at Normal. The infographic
    (E-157) predates this; `docs/nebula-express-ai.md` says so. New version of Nebula Express.
- **E-176 · 2026-12-20 · Klaus** — **Mahjong solo: tiles stack in the right order, and their sides are solid.** Klaus
  found a tile whose side lay over its right-hand neighbour (Turtle's right wing, a tile half a row lower) and saw
  that the tiles' sides were a shifted copy of the face, open at the top-right and bottom-left corners.
  - *Order:* the board stacked a layer by rows, then columns, so a tile one column right and half a row higher went
    below its left neighbour's side (two pairs in the Turtle, one in the Dragon). A tile's side shows below and to the
    right of its face, so within a layer the board now orders by x + y (in half tiles), then x; higher layers stay
    above (`assets/stack.js`). A test checks every layout: each tile lies above every tile of its layer whose side
    it covers.
  - *Sides:* the thickness is drawn as one shadow per pixel (`sideShadows`), so the side walls run from the face's
    edge to the back with its rounded corners, in the design's side colour, with a faint darker rim. No 3D models:
    the tiles are flat pictures with a CSS side, which is all a top-down board needs.
- **E-177 · 2026-12-20 · Klaus** — **Mahjong for four: larger tiles on the board and the phone, the hand sortable at
  any time, the wall steady while a tile is pulled.** Klaus after a game: "the tiles on the phone should be larger. I
  think 4 in one row would work?", "sortable even when it's not the players turn", "The tiles on the board should be
  larger: move the row of white tiles that belong to a player to the right of the player box, providing more space in
  the middle; make the tiles in front of the player box larger, and closer to the player. What is the maximum number of
  tiles there? We need to make sure that it fits for all orientations", and "when I start dragging a tile from the
  wall, all wall tiles have a subtle change in the rendering. That should not be". *Implementation (Claude):*
  - *What lies in front of a plate:* the player's discards (sets laid down, flowers and the hidden tiles lay beside
    them). They now lie in rows from the plate toward the middle, the first row next to the plate, 46 × 61 px (were
    38 × 50, starting at the wall). The hidden tiles stand to the plate's right (from the player's side) with the
    flowers and seasons above them; the sets lie to the plate's left, two to a row. The north and south edges are long
    and shallow, the east and west ones short and deep, so each has its own rows: 15 discards a row in two rows, or 8
    a row in four rows; sets 36 × 48 or 32 × 43 px, flowers 34 × 45 or 30 × 40, hidden tiles 22 × 36 or 18 × 30. The
    wall's stacks are a little larger (22 × 29). The geometry is one module, `assets/layout-hk.js`.
  - *The most there can be:* discards are the most. A player discards once per turn; their turns come after a draw
    (83 tiles at most can be drawn after the deal, when every flower was dealt) or a claim; others' claims skip seats.
    The most a player can get: dealer's first discard, four pungs claimed from the next player's discards, four turns
    where the player before them punged that player's discard (skipping the one opposite), and every fourth draw of
    the rest: 1 + 4 + 4 + 17 = 26. 600 simulated hands had at most 24. Designed for **30 discards**, with four kongs
    (16 tiles), eight flowers and seasons and 14 hidden tiles at the same time, a *Winner* or *Dealer* badge on every
    plate. A test (`tests/mahjong-ui.test.ts`) checks that this worst case fits at every edge on the table, clear of the
    wall, every other seat's tiles, the badges, the corner arrows, the gear and tools and the Lobby (or Awards and
    Results) button; the browser check draws it on the real board in all four facings and finds no overlap there
    either. Past 30 a row grows wider (never in a real hand). Where a tile pulled on the board lands follows the
    board's diagonals, so no point is in two seats' boxes.
  - *The phone:* the hand's tiles are larger, one size for the whole game on a phone (E-178 below): 69 px wide on a
    390 × 844 phone (were 46), 56 px on a 360 × 640 one.
  - *Sorting while others play:* the rules always took `arrange` at any time; the phone lost the drag. Every update
    redrew the hand, and a finger that had touched a tile but not yet moved 8 px had its drag dropped: with AI players
    moving every second, a drag hardly ever started out of turn. The phone now leaves the hand as it is while a finger
    is on a tile, sends an order only for the hand it shows, and keeps the player's order until the table's view has
    it (no jump back).
  - *The wall:* the live end beckoned with an endless transform animation; Chrome lifts everything drawn after a
    running transform animation into layers of its own, and a pull stopped it, so the whole board was drawn into one
    layer again, a little differently (measured: hundreds of pixels across the wall, the compass and the discards).
    The live end now glows (a box-shadow animation, drawn in place), and the wall and the tiles in front of the seats
    have no transform or opacity transitions left. The browser check compares the board before and while a tile is
    held: nothing changes but the stack pulled, the tile in the hand and the boxes.
- **E-178 · 2026-12-20 · Klaus** — **Mahjong: the time to claim changes during the game; Decline on the phone.** Klaus:
  "The 'time to claim' should be editable during the game in the settings. The phone should have a 'decline' button
  to accelerate that - if all phone users decline, the claim is gone". *Implementation (Claude):*
  - *The time:* the board's gear has *Time to claim a discard* (3, 5, 8, 12, 20 seconds) while a game runs, as the
    developer guide has a rule that may change (FreeCell's house rule): the board sends the intent `rule`
    (`{ claimSeconds }`, a board intent) for a player at the table, and the table remembers it for the next game. It
    counts from the next discard; a window that is open keeps its time, and the step number stays, so an answer sent
    meanwhile still counts. Any other value is refused and changes nothing. The views carry `claimSeconds`, and the
    phone's countdown bar uses it. Without a player at the table (a board that may only watch) the row stays the
    locked setting.
  - *Decline:* the claim panel's *Pass* is now **Decline** (the intent stays `pass`). The window already closed as soon
    as every seat that may claim had answered: AI players answer on their own, through the platform, at once after
    its short pause, and their answers still count only when the window closes, so they are never faster than a
    person. When every person who may claim declines, the window closes then (once the AI players have answered). It
    keeps its least time (1 s), so an early close never shows whether anyone could claim (plan section 4). Tests: the
    window closes on the last decline; a claim among declines is carried out; the time changes from the next window.
  - *The hand on the phone, fixed (Klaus on the first version, which put four to a row and five while a claim panel
    showed): "we don't want dynamic jumps on the phone, so if five per row is needed, we should always use 5 instead
    of resorting", and "the slots should not dynamically fill up: when I drop the third tile, that slot should be
    empty, and the tile picked up goes there. The reason is that players might move tiles where it makes sense for
    them, and don't want to lose it".*
    - *One grid, one size:* the hand is **15 places, three rows of five**, always. A hand holds 14 tiles at most, so a
      place is free at the fullest, two between turns, three more for every set laid down; a fourth row would make
      every tile smaller on most phones (a larger tile was Klaus's first wish). The size comes from the phone's screen
      alone, once (again only when the phone turns): five places across, three rows below 40 % of the height kept for
      what is above. The hand, the line above it and the tools sit at the bottom; the status, a claim panel, the
      buttons and a hand's result share the space above it and scroll there when long, so nothing in the hand moves
      or changes size when they come or go (with a claim panel the status card steps aside, since the panel says the
      same).
    - *Places in the rules' state:* every player has `slots` (15, a tile or null), part of the state, so it survives
      a reload and the table keeps it; each seat's view has its own (`me.slots`), the board's none. After every step
      (`syncSlots`, called by the adapter for every intent and timer of the four-player game) a tile that left the hand
      (a discard, the tiles of a set, a kong) leaves its place empty, remembered as emptied; a tile that comes (a draw,
      a flower's or kong's replacement, the winning tile) takes the place emptied last that is still empty, else the
      first empty place. Nothing moves up to fill a gap. A new hand is laid out from the first place. `hand` (what the
      AI players read) stays the tiles in place order, so they are unaffected.
    - *Moving a tile:* dropped on an empty place it moves there; **dropped on another tile the two change places** (a
      swap: the tile there goes where the dragged one came from, so no tile the player placed is pushed elsewhere).
      The phone sends the quiet `arrange` with all 15 places (`{ slots }`; the older `{ order }` still works and lays
      the order out from the first place), at any time; anything but exactly the hand's tiles in 15 places is refused
      and changes nothing. **Sort** is the player's own choice: the tiles in order from the first place, the gaps after.
    - Tests: a discard leaves its place empty and the next tile takes it; the place emptied last is filled first; a
      set laid down leaves its places; a move to an empty place, a swap, Sort's order, out of turn; refusals leave the
      state as it was; each seat sees only its own places. The browser check: the hand's position and size the same
      all game (with and without the claim panel), a discard's place left empty and Jo's next draw landing in it,
      a drag that swaps two tiles while the others play.
- **E-179 · 2026-12-20 · Klaus** — **Mahjong: seat plates and the platform's buttons in the board's style.** Klaus:
  "style the player box more suitable for the chosen background of the board. Perhaps even integrate into the board
  background itself?" and "style the 'Lobby' button and later the 'awards and results' button more suitable for the
  theme of the board. OK to use Higgsfield for new designs". *Implementation (Claude):*
  - *The plaque:* a carved rosewood plaque with a gold inlay and cloud-scroll corners on a black-green lacquer panel,
    made with Higgsfield (GPT Image 2.6, two variants, one used; no text in it), its grey background cut away, checked
    on light and dark backgrounds (no watermark, no stray text): `assets/plaque.webp` (640 × 246, 13 KB), source
    `art/mahjong/board/plaque.webp`. It matches the jade felt's rosewood frame and the red and gold of the other
    backgrounds.
  - *Seat plates:* the platform's plates are drawn by `seatPlates()` in the game's own layer, so the game styles them
    in `board.css` under `.mj-root`, as other games do: the plaque as a border image, a serif name in cream, one size
    at every seat (280 × 84 px, a long name cut with an ellipsis) so the tiles beside it have their place. The player's
    colour stays (the dot, the glow on their turn). *Integrated:* each seat has a mat, a darker inlay with a thin gold
    line under its plate, hidden tiles, flowers and sets, so they read as one rack at the player's edge (lighter on the
    bamboo and ink backgrounds).
  - *Lobby, Show result, Awards and Results:* the developer guide offers no way for a game to style them, so this is a
    **platform override touching no other game**, done as Copper Pipes' E-097: every rule is scoped
    `body:has(.mj-root[data-mahjong])` (Mahjong's own board root; the platform empties the game layer when another game
    or the lobby comes), the picture's URL is set on `body` as `--mj-plaque` by the board's `mount` through `assetUrl`
    (so remote boards get it too) and removed in `destroy`. Only the looks change (border image, colour, font, height
    50 px); the place, label, focus outline and what a tap does stay the platform's. extra-games has no
    `docs/platform-overrides.md`; this record is the override's note. A generic way (a game's theme for the platform's
    buttons, say CSS variables the board reads) would belong to games-service.
- **E-180 · 2026-12-20 · Klaus** — **Nebula Express: the Trefoil Galaxy, a map made for three players.** Klaus: "design
  a map that is specifically working for three players. The current maps appear symmetrical and might do good for
  2,4,8 and possibly six players. Three may be a frequent usecase … Build it around a center with three extensions.
  Make it symmetric for the three players, but then distort so that it does not look symmetric. Run the usual fairness
  simulation to ensure that it works for the different levels." *Implementation (Claude):*
  - *The map* (`scripts/nebula-maps.ts`, `trefoil()`): **Trefoil Galaxy**, 24 stars, 7 clusters (the hub, three
    ladders, three rims), 45 lanes (15/6/24), the four kinds 6 each, 3 sights. One arm of eight stars (`TREFOIL_ARM`):
    a hub star (the hub is a triangle of three Sun stars round the galaxy), two pairs of ladder stars, the home at the
    tip, a star beside the tip and an outpost between this arm and the next; turned by 120° for the other two arms.
    Lanes from the Gabriel graph as on the other maps, less those from the ladders' first stars to the outposts (so
    the arms stand apart). Size: 24 stars, 8 an arm, between Pocket Cluster (22) and the Twin Moons (26), the maps
    that played 3 so far; 24 is the size at which three equal arms still deal the four kinds evenly (two of each per
    arm). The game is as long as the others' (every game ran its 14 rounds), with about 20 of the 45 lanes left at
    the end at Normal (Twin Moons 27 of 53).
  - *Symmetric:* every arm the same stars, kinds, lanes and lengths, cluster and sight; a test turns the map by one arm
    and finds every lane, length, kind, cluster, sight and the three homes again. *Homes:* the arms point west, north
    and south, the seats three players get in the four-seat layout (the platform's first three; the design's "3
    players sit in the 4-seat layout"): their homes are the arms' tips, the same star in each arm. The outposts are
    east, northwest and southwest; northeast is a ladder star of the north arm, southeast the star beside the south
    arm's tip. Of the assignments tried (east the north arm's side star; southeast a ladder star of the south arm;
    the template mirrored), this one keeps other seatings of three most even (below). No lane is a bridge, every
    cluster and home has three lanes or more.
  - *Then distorted* (E-159's `moved()`, `TREFOIL_AT`): the same stars, lanes, lengths, homes and sights, every star
    placed anew by a search in a scratch script (simulated annealing towards bent arm axes and random offsets, with
    E-159's checks as hard limits: lane lengths by distance, 1 under 125 px, 2 125–185, 3 longer; no lanes crossing; no
    star within 40 px of another star's lane; no two stars nearer than in the symmetric map; every star fitting the
    board in every layout); within 40 px of the room's edges on all four sides (the board layout test). Klaus can
    see the symmetric map and the variants considered in the contact sheet with the PR.
  - *Art and animation* (Higgsfield, preapproved; 6 pictures, the existing galaxies and plain sky as
    style references, each checked on light and dark and for text or watermarks): a three-armed galaxy with arms of
    unequal length over the hub (`swirl-trefoil`, 600 px, a turn in 260 s), a small three-armed one in the room east
    of it turning the other way (130 s), a sky of its own with its clouds at other places (`bg-trefoil.webp`), made by
    `scripts/nebula-swirls.py` as the others (keyed, dimmed, the outer 35 % fading out); still with reduced motion.
    Not used: a regular three-armed galaxy, a galaxy with a face, a lopsided one off centre. About 100 KB more in
    `games/`.
  - *Suited to the players* at 3 players plays the Trefoil Galaxy alone (`SUITED`), no longer Pocket Cluster or Twin
    Moons (2 players: one of those two, as before). The proposal was the Twin Moons or the Trefoil Galaxy; the numbers
    favour the Trefoil Galaxy alone: at the seats three players get its homes are even at every level, while the Twin
    Moons' west home wins only 67 % of par at Easy and 82 % at Hard, and Pocket Cluster's west 119–123 % at Normal and
    Hard.
    Klaus may want the pair back for variety: `SUITED`'s `[3, ["twin", "trefoil"]]`. The Star map setting lists it
    with its picture and "24 stars · 45 lanes · made for 3"; *Suited to the players*' picture shows seven cards.
  - *Fairness* (`nebula-fair`, the five characters at one level, every character in every seat by `--orders`, the
    same seeds for every map; the AI players of E-175, its pull request's AI over this map; 52,200 games, every one
    ran its 14 rounds and replayed exactly, every wish possible; the tables in `docs/nebula-express-ai.md`, *The
    Trefoil Galaxy at three players*). Seats' win rates as % of par at 3 players (south, west, north):

    | Level (games) | Trefoil Galaxy | Twin Moons | Pocket Cluster |
    | --- | --- | --- | --- |
    | Easy (3,000) | 100 · 103 · 97 | 116 · 67 · 117 | 98 · 104 · 98 |
    | Normal (3,000) | 97 · 101 · 102 | 99 · 99 · 102 | 95 · 123 · 82 |
    | Hard (1,800) | 98 · 100 · 103 | 107 · 82 · 111 | 96 · 119 · 84 |

    The first company 94–100 % of par on the Trefoil Galaxy (the Twin Moons 90–100 %). Three players at other seats
    (`nebula-fair --edges`, new): at Normal 86–115 % in the four- and six-seat layouts (Twin Moons 93–105 %), at Easy
    84–120 % (Twin Moons 72–143 %); in the eight-seat layout's first three seats the south home wins 70 % at Normal
    (its southeast neighbour shares the south arm), a seating three players seldom choose. At 2 players 99–101 %, at
    4 players 88–116 % (Twin Moons 96–108 %). About 20 of the 45 lanes are left at the end with three players at
    Normal (Twin Moons 27 of 53).
  - *Rules for players* (`how-to-play.md`): the Star map line, and that the three homes three players get on the
    Trefoil Galaxy win equally often. `docs/nebula-express-design.md` section 4 and `docs/nebula-express-ai.md`
    (Study 3) describe the map and the numbers. New version of Nebula Express.
- **E-181 · 2026-12-20 · Klaus** — **Mahjong: Hard AI.** Klaus: "Start Mahjong phase 4 with the Hard AI"
  (`docs/mahjong-plan.md` sections 8 and 13; three players are a later step of phase 4). *Implementation (Claude):*
  a third level, **Hard** (`ai/hard.ts`, the AI option `level` now Easy, Normal, Hard; Normal stays the default). It
  reads only its seat's view, draws no random numbers (the same view brings the same move) and every move it makes is
  one the view lists.
  - *How it decides:* every choice is the hand's chance to win times what a win brings. The chance comes from how many
    tiles the hand is from ready, the unseen tiles that bring it closer and the tiles left in the wall (logistic fits
    to every discard of 200 simulated games of Normal players). A ready hand is scored wait by wait with the faan table
    (a wait worth too little on a discard counts only as self-drawn); a hand further away by the plans it can still
    follow: any shape, one suit, all pungs, all chows (which gives an open hand its faan), with the pungs of dragons and
    of the own and prevailing wind, the concealed hand and flowers. A discard that takes the hand a step back from ready
    must be worth four times more. Claims compare the hand after the claim and its best discard with waiting; a win is
    always taken; a kong when the hand is worth as much after it.
  - *The stakes:* what a win brings is the rise in the chance of **finishing first**, from the scores and the hands
    still to come (each opponent's lead against a spread of 25 points per hand left; the hands left are estimated from
    the game's length and the hand's number, since the view doesn't say how often the deal has passed), plus a little
    for the points (0.3 for 100 points). Late in a game a small win that takes the lead counts more than a big one that
    doesn't; far behind, value counts. This was the step that made Hard clearly stronger: tile efficiency alone (a
    Monte Carlo of the own draws included) played even with Normal, and so did value without it.
  - *Defence:* an opponent's chance of being ready by its sets laid down and its discard row (measured in the same
    simulations: 0.23 with nothing laid down after nine discards, 0.89 with three sets), each tile's chance of being
    what it waits for from the unseen tiles that could make that wait, three times higher in a suit it collects, lower
    for tiles it discarded itself or let pass (checked against the true waits in 60 games: the predicted chances match
    the real ones, from about 1 % to 50 %). Dealing in costs what paying for that win adds to the win it would often
    make anyway (shared payment: only one more share); far from ready against a likely ready hand this folds by itself.
    With shared payment defence is worth little: a test-only Hard that saw every waiting tile, and never dealt in, took
    26.7 % of first places against Normal's 23.3 % (400 games).
  - *Simulations* (`npm run sim:mahjong`, now with parallel workers, 95 % intervals over games, first places per seat
    in turn order and `--rerun` to play games again; One round of the winds, faan to win 1, shared payment unless
    said; seeds other than the tuning's; an even share of first places is 25 %):

    | Line-up (games) | First places | Hands won | Dealt in | Points a game |
    | --- | --- | --- | --- | --- |
    | Hard, Normal, Hard, Normal (2,000) | Hard 27.1 % ±1.1 · Normal 22.9 % | 23.6 % · 26.1 % | 17.1 % · 18.4 % | +23.6 ±7.9 |
    | Hard and three Normal (2,000) | Hard 26.1 % ±1.9 · Normal 24.6 % | 22.9 % · 25.6 % | 17.0 % · 18.1 % | +8.8 ±12.6 |
    | Hard, Easy (1,000) | Hard 33.5 % ±1.4 · Easy 16.5 % | 29.1 % · 20.3 % | 13.7 % · 19.2 % | +39.5 ±10.7 |
    | Hard, Normal; the discarder pays all (800) | Hard 26.5 % ±1.7 · Normal 23.5 % | 23.7 % · 26.0 % | 16.1 % · 18.6 % | +20.1 ±14.8 |
    | Hard, Normal; two winds (400) | Hard 28.6 % ±2.4 · Normal 21.4 % | 22.8 % · 26.9 % | 16.7 % · 18.1 % | +53.5 ±29.0 |
    | Hard, Normal; one hand (2,000) | Hard 27.6 % ±1.1 · Normal 22.4 % | 27.5 % · 22.3 % | 16.2 % · 18.5 % | +0.7 ±3.8 |

    Hard wins fewer hands than Normal but finishes first more often, the more so the longer the game; in a one-hand
    game (any win is first) it plays for speed and wins more hands. Points are heavy-tailed (a limit hand is thousands
    of points); the median is about the same for both. *Seats:* four Hard players took 25.6 · 25.2 · 25.8 · 23.4 % of
    first places by seat in turn order (south, east, north, west; ±2.7, 1,000 games; four Normal players, same seeds:
    26.0 · 28.1 · 25.1 · 20.8 %), so Hard brings no seat bias. Every game ended and replayed exactly, and the games
    played again ended the same. A Hard decision takes about 0.5 ms (at most about 30 ms in 10,000).
  - *Shanten faster* (`engine/hand.ts`, same results): a hand of mostly one suit made the shanten count walk tens of
    thousands of equal splits and compare them all (80 ms for one new pattern, seconds for one Hard decision on a
    one-suit hand); the splits are now kept once each before the comparison. Normal and Easy use it too, unchanged.
  - *The margin is real but not large:* in these rules luck dominates (Normal against Easy is 33 % to 17 % only because
    Easy slips on purpose). For Klaus: the minimum of 3 faan (the usual Hong Kong one) would give value play more room;
    the view doesn't carry the payment setting, so Hard assumes the shared one; no characters (*Flush hunter*, *Quick
    winner*, *Cautious*): the value-seeking variants tried (chasing one suit harder, weighing points more) traded first
    places for points.
  - *Rules for players* (`how-to-play.md`): the three levels. New version of Mahjong.
- **E-182 · 2026-12-20 · Klaus** — **Mahjong: Hard by default, a Random background by default, the time to claim in
  order, and the settings Solo first.** Klaus: "Hard should be the default play style", "There should be a background
  setting 'random' which is the default", "The 'time to claim a discard' is 5 sec default. The pull down should still
  show 3 sec on top in the settings", and "On the settings, we should separate the Solo from the multip-player game. I
  think there is only one Solo setting, the layout? We can move that to the top, and have a line separating the solo,
  multiplayer, and genera?" *Implementation (Claude):*
  - *Hard:* the AI option `level` defaults to `hard`; an AI player without a level (or an unknown one) plays Hard too
    (`ai/agent.ts`), so a new AI player and the agent agree. The fallback (`aiFallback`) stays Easy.
  - *Random background:* the background is a display choice of the board's gear (E-170, E-171), kept in the game's
    data on the table, not a manifest setting. It gets a first choice, **Random**, now the default. A view must not draw
    random numbers, so the **rules draw** the background at `setup` with `ctx.randomInt`, after the first deal (so a
    deal number still deals the same tiles), from the five pictures made for Mahjong (Jade felt, Lantern night, Bamboo
    mat, Red lacquer, Ink mountains: `RANDOM_BACKGROUNDS` in `engine/tiles.ts`; Plain, the calm one for a slow board,
    only when chosen). The state keeps it (`background`; a new solo deal keeps it), the board view carries it, and the
    board shows it while the table's choice is Random; the gear's hint names this game's. A test keeps the rules' list
    and `assets/looks.js`' the same. Old states without one show Jade felt. One more random number at the start means a
    game's later random numbers (the AI players' and the next hands') differ from before for the same game seed.
  - *Time to claim:* the pulldown listed 5, 3, 8, 12, 20 because the manifest did: the platform lists an enum's
    `values` in the manifest's order and marks the default (`board.js`, the settings window and the dialog choosing a
    game); it doesn't move the default first. The manifest now lists 3, 5, 8, 12, 20 with 5 the default; the gear's
    item during a game already had that order.
  - *Settings order:* Solo's only setting is *Solo: layout*; *Deal number* applies to both; everything else to the
    four-player game. The manifest now lists the layout first, then the four-player game's settings, then the deal
    number. **A line between the groups needs the platform:** a setting has no group, heading or separator in the
    manifest (games-service's `settingSchema` has none, and the settings window draws the game's settings as one group;
    only the dialog choosing a game draws a `group` heading, for the platform's own *New AI players*). Proposed for
    games-service: an optional `group` on a setting (`{ id, title, note? }` on its first setting, as the dialog has),
    drawn as an eyebrow line in the settings window, the dialog and the phones' Rules sheet. Not done here: it would
    be a platform override touching every screen that lists settings.
  - *Rules for players:* the time to claim (5 seconds, or 3, 8, 12, 20), Random among the backgrounds, Hard as the
    default level. Tests: `tests/mahjong-defaults.test.ts`; the browser check reads the settings' order and the time
    to claim's options in the dialog and the gear, and checks Random's background. New version of Mahjong.
- **E-183 · 2026-12-20 · Klaus** — **Mahjong: Claim on the phone, with the tile.** Klaus: "Can we have a 'claim'
  button on the phone while the claim window is open? The claim button should show the tile that can be claimed on the
  phone as well." *Implementation (Claude):* before, the claim panel showed one button per claim (Mahjong!, Kong, Pung,
  each Chow) and Decline (E-178). Now it starts with two large buttons: **Claim**, with the discarded tile on it and
  what it would be underneath ("Pung", "Chow", "Mahjong · 3 faan", or "2 ways"), and **Decline**. *Several claims:*
  Claim opens them (the old buttons, with Decline), the same as pulling the tile on the board (E-170): which claim is
  the player's choice (a pung or a chow make different hands; Mahjong may be worth less than waiting), so the phone
  doesn't pick the "best" one. One claim: Claim makes it at once, and the panel shows it chosen, changeable until the
  time is up. Opening the choices is the phone's own (no intent: nobody else sees it), kept for that window only. The
  panel stays in the space above the hand, so the hand doesn't move (E-177, E-178); the browser check compares it. The
  rules' intents are unchanged (`claim` with a type, `pass`). Browser check: Claim pressed on a phone, the tile on it,
  and the claimed set shown on the phone and at the seat on the board.
- **E-184 · 2026-12-20 · Klaus** — **Mahjong: the rules say what lies at a seat.** Klaus: "In the rules, in
  multiplayer, there should be a short explanation what the placement of tiles next to the player box means: left,
  right and just above the box." *Implementation (Claude):* `how-to-play.md` has *At your seat on the board*, from
  `assets/layout-hk.js` (E-177): left of the plate the sets laid down, two to a row (a claimed tile with a gold rim, a
  concealed kong two tiles face down); right of it the hidden tiles standing, one per tile in the hand, with the flowers
  and seasons just above them; just above the plate, toward the middle, the discards in rows, the first nearest the
  plate, the newest ringed while it can be claimed.
- **E-185 · 2026-12-20 · Klaus** — **Mahjong solo: the status on the board only when asked.** Klaus: "in solo play, in
  order to keep the board distraction free, I would like to be able to toggle the status display on the north side
  on/off by tapping the status box on the phone. Default should be 'off'. We don't need a setting for that."
  *Implementation (Claude):* the solo state has `status` (absent: off); the intent `status` (`{ on }`, or none to turn
  it over) sets it, a quiet intent (not a move; the step number stays) that any payload but a boolean refuses unchanged;
  a new deal keeps it. The views carry `showStatus`; the board hides its status line (deal, tiles left, free pairs,
  time) unless it is on. On the phone the status box is the switch (a tap or Enter), with a line saying whether the
  board shows it. In the rules' state, so the board and the phone agree and a reload keeps it; no manifest setting, no
  browser storage. The rules for players say so. Tests: off at first, on and off, kept by a new deal, a wrong payload
  refused; the browser check: hidden at the start, shown after a tap, still shown after the board reloads, hidden after
  another tap.
- **E-186 · 2026-12-20 · Klaus** — **Mahjong solo: the phone says at once when the deal can no longer be cleared.**
  Klaus: "When the solo game becomes unsolvable, I would like to see a notice about that on the phone". After every
  pair the rules already look for a way through from there (E-166); the solo view now carries `offWay`, the number of
  pairs to undo to get back to the last position with a way, or `null` while one is known (the same count a hint gives).
  While it is set, the phone shows *No way through from here* under the status box, says whether no free pair is left
  or only that the tiles left can't all be cleared, and offers *Undo N pairs* (the `undo` intent with `steps`); the
  board is unchanged. The search has a budget (`SOLVER_BUDGET`), so "no way" means none found within it, as for the
  hint. The notice is not a hint and doesn't count as one. Changes: `engine/solo.ts` (`offWay`, `stepsBack`),
  `deck.js`, `deck.css`, `how-to-play.md`. Checks: `tests/mahjong-solo.test.ts` (`offWay` equals the hint's count on
  every lost way), `scripts/e2e/mahjong.py` (pairs taken off the way until the notice shows; its button goes back and
  a hint works again).
- **E-187 · 2026-12-20 · Klaus** — **Mahjong: the Lobby button in the style of the background.** Klaus: "can we make
  the Lobby button change design when the background changes? If so, I would like to change to look of the Lobby button
  to match the background, so that it fits to the theme in color and decoration style. You can use higgsfield for
  designs. The button should be noticable, but less prominent to keep the screen distraction free."
  *Implementation (Claude):* E-179 gave the platform's Lobby, Show result and Awards and Results buttons the rosewood
  plaque on every background. Now each background has its own style, quieter than the plaque (44 px high instead of
  50, a thinner edge, a softer shadow, no gold-on-wood picture) but in the background's colours, so it is still found:
  - *Jade felt:* a little rosewood frame with a thin gold inlay round dark green felt, cream letters (the defaults).
  - *Lantern night:* navy silk, a red lantern-silk edge with a faint red glow, a plum sprig in its corner.
  - *Bamboo mat:* a pale woven straw tag (a CSS weave), a thin cane edge, a bamboo leaf before the label, dark green
    letters.
  - *Red lacquer:* deep red lacquer in a thin double gold rule, a gold cloud scroll before the label, gold letters.
  - *Ink mountains:* no panel, a grey ink-wash brush stroke on the paper, black ink letters.
  - *Plain:* a quiet frosted-glass pill on the green, no ornament.

  *Ornaments:* four pictures made with Higgsfield (Nano Banana 3, one each: a plum sprig, a bamboo leaf sprig, a gold
  cloud scroll, an ink brush stroke, each on white; no text, seal or watermark), cut from the white into transparency
  and checked on light, navy and red grounds: `assets/lobby/` (plum 8 KB, bamboo 4 KB, cloud 6 KB, ink 11 KB), sources
  `art/mahjong/board/lobby-*.webp`. The weave, frames and rules are CSS.

  *Following the background:* the board's root already carries the background shown (`data-background`: the chosen
  one, or Random's drawn one), set by `watchLooks` at once when the gear, a phone or a new game changes it, solo and
  four players. The styles are `board.css` rules on it, so no script is needed; `--mj-plaque` is no longer set on
  `body` (the seat plates read it from the root). `assets/looks.js`' backgrounds name their button style (`button`).
  *Override:* still the platform override of E-179, touching no other game (every rule scoped
  `body:has(.mj-root[data-mahjong])`, only the looks; the place, label, focus outline and what a tap does stay the
  platform's), now recorded in the new `docs/platform-overrides.md`. A generic way (a game's theme for the platform's
  buttons) would belong to games-service. Tests: `tests/mahjong-lobby.test.ts` (every background a style of its own,
  ornaments present and small, the override scoped to Mahjong's board); the browser check reads the Lobby button's look
  on every background (each different, its ornament loaded, Random's the drawn one's) and shoots a close-up of each.
  New version of Mahjong.
- **E-188 · 2026-12-20 · Klaus** — **Mahjong solo: Peek, lifting a stack's top tile to see beneath, and Cheater.**
  Klaus: "Mahjong change: in solo game, on the phone, there is a 'peek' mode toggle, per default it is 'off'. When
  'on', people can cheat by dragging the topmost tile of a tile stack to the side and see what is underneath. that
  only works for one level, and there must be another tile underneath the tile that is dragged. When the dragged tile
  is released, it glides back to where it was. If the 'Peek' mode is active, we show the number of peeks in the status
  line on the phone and the board (if the board's status line is turned on). We play a subtile thunder sound when the
  drag begins, and another sound when the tile is falling back." And on the awards: "ok for excluding certain awards
  when 'peek' is used. We can award 'Cheater' when the peek mode was actually used."
  *Implementation (Claude):*
  - *The switch:* `peekMode` in the solo state (absent: off), set by the intent `peekMode` (`{ on }`, or none to turn it
    over), a quiet intent like the status (E-185): not a move, the step number stays, any payload but a boolean refused
    unchanged; a new deal keeps it. On the phone a switch under the solo buttons, *Peek on/off*, with a line on what it
    does. In the rules' state, so the board knows and a reload keeps it; no manifest setting.
  - *Which tile lifts:* one that is there, has nothing on it (`above`), and lies on at least one tile (`below`): the top
    of a stack, free or blocked at its sides. Only that one level; the views carry `peekable`, the tiles that can lift
    now (none while Peek is off or the deal is over).
  - *The drag on the board:* with Peek on, a press on such a tile that moves 8 px or more lifts it: it follows the
    finger (the movement turned and scaled into the board's own pixels, so every facing works) above every other tile,
    and the tile beneath, drawn all along, shows. On release it glides back in 340 ms, eased out. A peek never moves or
    takes a tile, and the click that follows it selects nothing; a tap without moving selects as before. Peek off: a
    drag does nothing, as before.
  - *The count:* the board sends the quiet intent `peek` (`{ i, v }`, in `boardIntents` and `quietIntents`) when the
    drag begins, so each lift counts once whatever happens on release. Refused unchanged when Peek is off, the deal is
    over, the step number is stale, or the tile has something on it or nothing beneath. `peeks` counts for the whole
    game, like hints (a new deal keeps it). While Peek is on, the phone's status line says "· N peeks" and the board's
    status (when shown, E-185) has "N peeks"; the phone's counts line has them once there are any.
  - *Awards:* a game with a peek earns no *No Second Thoughts* and no *Purist* (Klaus's "ok"; *On Your Own* stays about
    hints). **Cheater** 🙈 goes to a game with at least one peek, cleared or not ("Peeked under a tile N times. We saw
    nothing.", value *N peeks*); Peek on without a peek earns nothing. The summary says it: "… with 2 hints, 0 undos
    and three peeks", or "… left after three peeks"; the highlights carry `peeks`.
  - *Sounds:* `thunder`, a low, distant rumble (filtered noise from a fixed sequence, 1.6 s, gain 0.22) when the drag
    begins, and `settle`, a soft low wooden knock with a small second tap (gain 0.3) as the tile lands back; Web Audio
    stand-ins in `assets/sounds.js` like the others, through the board kit's `playSound`, so the table's sound setting
    applies.
  Changes: `engine/solo.ts` (`onPeekMode`, `onPeek`, `peekable`), `rules.ts`, `manifest.json`, `assets/board-solo.js`,
  `board.css`, `deck.js`, `deck.css`, `assets/sounds.js`, `how-to-play.md`. Tests: `tests/mahjong-peek.test.ts` (off at
  first, on and off, kept by a new deal, a wrong payload refused; a peek counted, refused when off, under a covered
  tile, with nothing beneath or a stale step, each leaving the state unchanged; the awards and the summary, Cheater
  also when given up); the browser check drags a top tile with Peek off (nothing moves) and on (it follows, the tile
  beneath shows, it glides back, counted on the phone and the board's status, nothing selected). New version of
  Mahjong.
- **E-189 · 2026-12-20 · Klaus** — **Mahjong solo: background music, made on the board.** Klaus: "we will need an extra
  volume selection for the music. 0 would mean 'no background sound'. The extra volume is on the phone screen. Default
  is '0'. We drop the 'blend'. We add a 'random' to the selection. The choice of the sound and the volume is saved for
  the board." From the sample study (generative styles forest, water, guzheng, bells and blend, and two from
  Higgsfield stems), the generative approach: no audio files, nothing to license, never a loop.
  *Implementation (Claude):* `assets/music-gen.js` ports the study's offline synthesizer (gen.py) to Web Audio, with
  the same seeded mulberry32 generator: **Forest** (pink-noise wind in four wandering bands, leaves in the gusts, three
  to five resident birds), **Water** (a rushing bed and about forty bubbles a second), **Zither** (Karplus–Strong guzheng
  phrases in a pentatonic mode with bends, glissandi, a low root and long rests; the key moves a fifth every 90–150 s)
  and **Bells** (pentatonic wind chimes in gusts, a singing bowl every 45–90 s). Blend is dropped. The beds are three
  looped noise buffers made once per page through native filters whose gains wander; each pluck, chime or bird call is
  rendered once in JS into a small stereo buffer and played by one buffer source; the bubbles of each scheduling step
  share one buffer; one convolver for the 3.8 s reverb, a slow compressor on the musical layer. The board schedules
  two seconds ahead every quarter second. Seeds: the style, the deal number and Random's period. **Random** picks one
  of the four from the deal number, and another every 8 minutes (never the same twice in a row).
  *The choice:* the solo state's `music` (`{ style, volume }`, volume 0–5, absent until set), set by the quiet intent
  `music` (not a move; any other payload is refused unchanged; refused in the four-player game); a new deal keeps it.
  The phone's solo panel has a *Music on the board* card: Forest, Water, Zither, Bells, Random, and the volume Off, 1–5.
  *Kept for the board:* the phone also writes the choice to the table's game data (`ctx.store`, key `music`, like the
  looks of E-170/E-182 and the solo statistics), and at the start of the next solo game the player's phone sends the
  kept choice as the game's first `music` intent (not the board: the manifest allows ten `boardIntents`, and Mahjong
  has them all); Random at 0 (the default) is not sent. The rules never read the store. *Playback* (`assets/music.js`, in the solo board only): the board kit's shared
  AudioContext, a bus of its own (volume steps −18, −13.5, −9, −4.5 and 0 dB; each style trimmed to about −31 LUFS at
  5, peaks around −19 to −11 dBFS, below the tile sounds' −19 to −13 dBFS peaks); silent when the table's sound is off,
  at 0, when the deal ends and when the solo board goes (a four-player game); 4 s fade-in, 2.5 s fade-out, 3 s
  cross-fade on a change of style. A board whose audio the browser keeps suspended shows a small *♪ Tap the board for
  music* at the bottom left and starts on the next touch. `window.__mjMusic` tells the browser check what plays.
  CPU: rendering 60 s offline in headless Chromium takes 2–6 % of one core per style (JS rendering of events
  included); 11–30 nodes per style. Tests: `tests/mahjong-music.test.ts` (the intent, the defaults, a new game on the
  same table starting with the kept choice, Random, the generator's seeds and instruments); the browser check sets the
  music on the phone, sees the board's graph play, 0 stop it and the next game keep it. New version of Mahjong.
- **E-190 · 2026-12-20 · Klaus** — **Mahjong is on every table.** Klaus: "make Mahjong visible on all tables". The
  manifest's `test: true` (E-163) is removed, so every lobby lists Mahjong by name among the standard games, and tables
  no longer need `SHOW_TEST_GAMES=1` for it. Changes: `games/mahjong/manifest.json`, `README.md`, `tests/bundle.test.ts` (no game unreleased).
- **E-191 · 2026-12-20 · Klaus** — **Mahjong solo: the looks and the music on the phone, Highlight free tiles, a peek
  counted once per tile, the status centred, a tap on the empty board.** Klaus: "the status bar in the single player
  should be centered on the screen", "When I peek twice the same tile, It counts as 1 and not as additional peek", "in
  the settings, instead of 'show free tiles' show 'Highlight free tiles'. This should be a phone setting as well",
  "Background music volume (including 0) should be a phone setting also", "Background music style should also be a
  phone setting, as a pulldown, in the same line as 'Tiles'. 'Random' should not be an option on the phone",
  "Background image should be a phone setting, also in the same line as Tiles", "if a single tile is selected and
  highlighted, tapping on the background where we do not have buttons or tiles should deselect that tile", and on
  Random: "when we see the setting for background or music on the phone, there is already a selection made when it was
  random in the setting, correct? If so, that there should be no random on the phone for either, but it should show the
  actually used setting." *Implementation (Claude):*
  - *Peeks:* the solo state keeps `peeked`, the tiles peeked at in this deal; a peek at one of them is accepted (the
    tile lifts as before) but not counted. `peeks` is now the sum over the deals of the different tiles peeked at.
    Undo and Reset keep the list (the same tile is the same place); a new deal starts without one. Cheater, the summary
    and the highlights read `peeks` as before.
  - *The phone's choices:* the solo panel's *Music on the board* card and the *Tiles* row become one block under the
    counts: **Tiles**, **Background**, **Music** (Forest, Water, Zither, Bells) and **Volume** (Off, 1–5) as pulldowns,
    four in a row where they fit and two to a row on a phone (360–430 px: Tiles and Background, then Music and Volume;
    checked at 360 px), then the switch **Highlight free tiles**. One line of four does not fit 360 px with readable
    names (*Ink mountains*, *Lantern night*). The four-player phone keeps its *Tiles* pulldown by Sort.
  - *No Random on the phone:* neither pulldown offers Random. While the table's choice is Random (from the board's
    gear), the phone shows what is in use: the background the rules drew for this game (the solo phone's view now
    carries `background`, as the board view does), or the style Random plays now. Picking one on the phone sets that
    one, as a fixed choice; changing only the volume keeps Random.
  - *Random's music, followed by the phone:* before, the board alone moved Random on every 8 minutes, by its own audio
    clock, so the phone could not know the style. Now the rules do: the music in the state has Random's `period`, a
    timer (`music`, every 8 minutes, set when Random becomes audible, cleared when it no longer is) moves it on, and
    the views carry the choice, the period and the style that plays (`playing`, from the same `pickStyle` as the board:
    a test keeps the rules' and the board's the same). Every board and the phone agree, and a replay too. The timer is
    set by a quiet intent; the developer guide asks to keep timers out of them for the sharing of records, which
    only means such a change gets a record of its own.
  - *Music in the gear:* the board's gear gets **Music style** (the four and Random) and **Music volume** while the
    player's seat can be played from the board, so Random stays possible. The manifest allows ten `boardIntents`
    (games-service's schema, `.max(10)`) and Mahjong has ten, so the gear sends the existing board intent **`rule`**
    with `{ music }` (the four-player game's *time to claim* is the other use of `rule`; a `rule` without either is
    refused unchanged). `rule` is now a quiet intent in both games: a table choice changed during a game is not a move
    (not counted or timed as one). The gear also keeps the choice on the table (`music` in the game's data, E-189), as
    the phone does.
  - *Highlight free tiles:* the gear's *Show free tiles* (a display choice of the board, `info.prefs.showFree`) is now
    **Highlight free tiles**, kept with the looks in the game's data (`highlightFree`, on unless turned off; an older
    table's `showFree` still counts), so the gear's toggle and the phone's switch are one choice and the next game
    keeps it. The board marks free tiles `free` always and lights them (`lit`) only with it on.
  - *The status:* centred: the middle of the board's top edge (also when the board faces north), or the middle of the
    far side edge when the board is turned to a side.
  - *A tap on the empty board:* with a tile picked, a click on the board that is not on a tile (a taken tile counts as
    empty), a button, a field or the music's note lets go of it.
  Changes: `engine/solo.ts`, `engine/music.ts`, `rules.ts`, `manifest.json` (`rule` quiet), `assets/looks.js`,
  `assets/music.js`, `assets/music-gen.js` (comments), `assets/board-solo.js`, `board.js`, `board.css`, `deck.js`,
  `deck.css`, `how-to-play.md`. Tests: `tests/mahjong-peek.test.ts` (a repeat peek not counted, kept by Undo and Reset,
  counted afresh in a new deal, a refused peek unchanged), `tests/mahjong-phone-settings.test.ts` (the gear's `rule`,
  quiet and refused unchanged when wrong or in the four-player game; Random moved on by the timer and named in the
  views; the rules' and the board's Random the same; the phone's view with the background; Highlight free tiles shared
  through the table's data); the browser check: the phone's pulldowns change the board's background and music and the
  gear agrees, no Random on the phone, Random from the gear shown on the phone as the style playing and the drawn
  background, two to a row at 360 px, Highlight free tiles from the phone and the gear, the status centred, a repeat
  peek not counted, a tap on the empty board deselecting. New version of Mahjong.
- **E-192 · 2026-12-20 · Klaus** — **Mahjong: no turn bar on the board.** Klaus: "in the Mahjong multiplayer, why do we
  see a yellow bar between the middle of the board and the player box? it represents the player who is active? We have
  already the player box highlighted." and "yes, remove the yellow turn bar". *Implementation (Claude):* the lamp under
  the wall in front of the seat whose turn it is (`mjb-lamp`, E-170) is gone from `assets/board-hk.js` and `board.css`;
  the seat plate's glow on the player's turn (the platform's) shows whose turn it is, and the compass still names the
  wind. Nothing else used it. The browser check finds no lamp on the four-player board. New version of Mahjong.
- **E-193 · 2026-12-20 · Klaus** — **Mahjong: a larger wall, the plates further out.** Klaus: "we can gain a little
  space in the center for these reasons: the yellow bar is gone; we can move the player boxes a bit more towards the
  outer edge, similar to Nebula, and gain a bit space between the area that the players need for the box and what is in
  front, and the center. So I think we should create that extra space and use it for a few percent larger green tiles,
  without changing usability and the game itself. We want to keep the aspect ratio and the classic layout." (Before:
  keep the classic square wall in the middle, with each player's discards between the wall and the player.)
  *Implementation (Claude):*
  - *Plates:* centred 61 px from their edge instead of the platform's 92, as Nebula Express' (E-127, E-138): the board
    hands the kit's `seatPlates` the seat positions moved out (`platePositions()` in `assets/layout-hk.js`, recorded in
    `docs/platform-overrides.md`). Everything of a seat is placed from its plate (`assets/layout-hk.js`, E-177), so the
    discards, the sets, the hidden tiles, the flowers and the mat move out 31 px with it. Two rows of sets now end level
    with the plate (2 px higher than before) and the mat ends 10 px below it, so nothing goes further out than the
    plates (19 px from the edge, on the backgrounds' frames like the plates).
  - *The wall:* the stacks scale with their place, aspect ratio kept: 25 × 33 px with a step of 26 (were 22 × 29, step
    23), the sides 240 px from the middle (were 212), still 18 stacks to a side in a square: about 13 % larger. The
    limit is the north and south discards, whose innermost row (30 discards in two rows, the worst case) now begins
    288 px from the middle (was 257): the live end's beckoning glow at its widest (a 3 px ring, 4 px spread and 20 px
    blur, `WALL_GLOW` 24 px) ends at 280.5 px, 7.5 px short of it; the wall with its shadow at 262.5 px. A step to
    26 × 34 at 249 px would put the faint edge of that glow on the discards. East and west have far more room (their
    discards begin 580 px from the middle); the corners stay a square's; the compass (270 px wide) has more room inside.
  - Nothing else changes: drawing and pulling from the wall, the dead end's marks, claims, the discards' size and rows.
  Tests: `tests/mahjong-ui.test.ts`'s worst case in every facing (the plates where `platePositions` puts them; nothing
  further out than the plates, on the wall, in the live stack's glow, under the platform's corner arrows, gear, tools
  or Lobby button, or on another seat's things); the browser check's facings and worst cases. New version of Mahjong.
- **E-194 · 2026-12-20 · Klaus** — **Mahjong: the deal, shown.** Klaus: "When the game starts, can we play the
  animation of distributing the tiles to the various players?" and "ok, go ahead with the deal animation".
  *Implementation (Claude):* at the start of every hand of the four-player game (not only the first) the board plays
  the classic Hong Kong deal, and the phones reveal their hands in step with it. Presentation only: the rules deal as
  before (`engine/hk.ts` `deal`), and one schedule, `assets/deal-hk.js`, says when each part is shown, on the board and
  the phones alike.
  - *Choreography* (about 6.5–7.5 s): the dice roll in the compass (0.8 s), the break they make lights up (0.6 s);
    from the break, the dealer first and then the others in turn order, each takes a block of four tiles (two stacks),
    three rounds, one block every 0.32 s; then one tile each, the dealer first, and the dealer's extra tile last (the
    engine's order); then, from the dealer round, each player's flowers and seasons fly face up to the bonus row, each
    replaced from the dead end at once (as the engine did, a replacement that is a flower again goes out before the
    next player's). The tiles fly as backs from their stacks, which leave the wall as they go, to the seat's hidden
    tiles beside the plate, whose count grows; the compass counts the wall down. A soft clack per block (a new cue,
    `deal`, a Web Audio stand-in, through `playSound`, so the table's sound setting applies).
  - *One clock:* every deal starts a rules timer, `deal`, of `DEAL_MS` (8 s); its deadline reaches the board and every
    phone in `info.timers` at the same time, and each plays the schedule from it, so they stay in step. A deal first
    seen more than 1.5 s after it began (a board or phone loaded mid-deal) is shown dealt at once, never replayed.
    Reduced motion: the same steps in about a second, nothing flying on the board and no arrival on the phone.
  - *The phones:* each phone's places (E-177) fill as its seat's blocks land on the board, four at a time with a light
    arrival; flowers show when they go out. A phone shows only tiles the rules have dealt: it only paces the reveal.
  - *Input during the deal:* the phones hold the hand and the buttons (no draw, discard, kong, Mahjong, sort or drag;
    the status says "Dealing…") until the deal is over, and the board offers no pull. So the dealer's turn time starts
    after the deal: a turn timer, when set, gets `DEAL_MS` on top for the dealer's first turn. The AI players wait for
    the deal too: the state keeps `dealing` from the deal until the timer, and the AI hook answers nothing meanwhile
    (the timer brings them back). The board's `whenIdle` also covers the deal, but at a game's start the platform
    reports the first message shown before the game's board has mounted, so an AI dealer would otherwise discard at
    once (a platform question for games-service). Should the game move on anyway (a remote board's or a reloaded phone's player),
    the board and the phones end the deal at once and show the state as it is; a discard clears `dealing`, so the AI
    players answer its claim window as always.
  Tests: `tests/mahjong-deal.test.ts` (the schedule follows the engine's deal over 300 deals: who takes how many tiles
  and in which order, the flowers in the engine's order with their replacements, the end matching the view; the wall
  only shrinking; the phone never ahead of the board; reduced motion; a deal seen late is not played; the deal timer,
  the dealer's turn time after it, the AI players waiting until it runs out, and a discard ending the wait). The
  browser check samples the board's deal (dice, break, flights, the wall shrinking, no discard meanwhile, 6–8 s, then
  13, 13, 13 and 14 hidden tiles) and the phones (four at a time to 13 or 14, no buttons meanwhile), and a reduced-motion
  board with three AI players (about a second, nothing flying, the AI players playing on). New version of Mahjong.
- **E-195 · 2026-12-20 · Klaus** — **Nebula Express: a star's cluster lit by its own outline, a star's card, home
  stars, and Spaceport cards that are joined.** Klaus: "in Nebula, when tapping a star on the board, a round area lights
  up. I think it is supposed to show the 'region'. But it is not very precise. Lets rethink what this is supposed to do
  and how we can show the cluster. Ideas: we light up the stars themselves. we prepare a shape that encompasses the
  region for the given star and show it similar to the shape that we show right now. Can this be calculated, or do we
  need to pre-compute the shape, with curved lines rather than straights? Ideally we do both the star highlight and the
  shape. The shape should have a fading transparency towards to outside in the last 20 to 10% of the area. The cluster
  have different colors already, we want to keep that. Doubletap on a star should show a panel oriented correctly with
  information about the star: type and cluster, at least cluster color. We can name the clusters. Sights (if any),
  connections (i.e. who connects lanes), Number of travels through that star including start and end of a travel,
  Number of passengers waiting there currently, left there, wanting to go there, have been delivered there. Home
  species (if we have that... we could invent something here for more lore). If we have that, we can show a species
  image."; then "Can't we reuse the passenger pics?"; "We can add the home star (or stars) to the passenger cards. we
  don't want more than one species per star, so sometimes there are stars without species and sometimes species
  without stars?"; "on the Spaceport, when we show the passengers: if their travel request is matched, i.e. both end
  and start are connected, and follows the 'wish' (like 'fast'), the card in the spaceport should have a light green
  background. We do not consider extra retrofits like warp drive or events like wormholes."; and "The green should
  indicate that the start and end point of a travel for an available passenger is actually built, i.e. it is
  connected. It does not mean that every player can fly these passengers. The green should be visible but subtle."; and
  "change in the 'Standings' display when the orientation is east or west… we want to see a few more player cards…
  The scrolling direction in up/down when seen from the south side. The north / south implementation is OK."
  *Implementation (Claude):*
  - *The cluster's outline is calculated, once per map, when the maps are generated* (`scripts/nebula-shapes.ts`, run
    by `scripts/nebula-maps.ts` into `maps.js`): a signed distance field on a 4 px grid, the union of a disc of 62 px
    round each of the cluster's stars and a ribbon of 30 px along its minimum spanning tree, melted together with a
    smooth minimum (metaballs); cut back where a point is not nearer, by 34 px, to the cluster's stars than to any other
    cluster's star (so two outlines never overlap), and 44 px round every other cluster's star; corners rounded with a
    smooth maximum. A ribbon is only drawn where that margin leaves room for its whole length. Marching squares give the
    outline and an inset (the soft edge's start, 25 % of the shape's depth, at least 12 px); both are simplified to a
    few dozen points and stored as point lists; the board draws them as Catmull-Rom curves (`smoothPath` in
    `shared.js`). Precomputed rather than at load: it is deterministic, costs the board nothing and is checked by
    tests; the points are 11 000 numbers for the seven maps. A cluster whose stars sit far apart among others' (the
    Trefoil Galaxy's hub and rims) becomes two or three blobs rather than bridging across another cluster.
  - *The light:* the old ellipse goes. A tap on a star draws its cluster's outline as a faint edge in the cluster's
    colour and a fill that fades to nothing over the outer band: the inset filled, blurred by half the band and clipped
    to the outline (`feGaussianBlur`); every star of the cluster gets a glowing ring in the colour, the tapped one
    stronger and cream. As before it fades in and out over 1.5 s, the next star tap replaces it; reduced motion shows it
    still. The map never turns, so the outline is right at every facing.
  - *A star's card:* a second tap on a star within 300 ms and 30 px (the plates' double tap, E-129) opens it and keeps
    the cluster lit; a tap anywhere closes it (and does nothing else), or 30 s. Taps on stars did nothing else on the
    board, so nothing conflicts. It faces the player sitting clearly nearest the tap (the nearest seated plate, when the
    next is a quarter further away), else the board's facing; a remote board faces its player. It sits in the open
    middle, on the side away from the star. It shows: the star's name, kind with its picture and cluster (swatch and
    name: the clusters were already named, "Antares Reach"); home of which companies; sights; its lanes in the order of
    their names, each with its length and owner (colour and name) or *open*, a comet's closure and this round's
    wormhole; **travels**: delivered trips that started, ended or passed through it; **passengers**: the Spaceport's
    waiting there and wanting to go there (faces), how many left from there and were delivered there; and its home
    species. *Left there* is the trips delivered that started there (a passenger in a hand is secret, so the card shows
    only what everyone sees: the Spaceport and the delivered rows).
  - *Counting:* the rules keep `through`, per star the delivered trips that passed through it (neither start nor end),
    counted in every Fly from the judged route; the public view has it. Starts and ends come from the delivered rows.
    A game begun before this version counts passes from its next Fly on.
  - *Home stars:* the 45 passengers' own portraits, no new art. Each map gives some stars a passenger kind, stored as
    the star's `h`: matched to the wish (Loves Ember on an Ember star, a Sightseer at a sight, a Thrill-seeker at a
    hyperlane's end, a Homebody at a home star, the Shy where few lanes meet, the hurried on crossroads of 5 lanes,
    groups and Chatterboxes in the biggest cluster, a Collector where four kinds meet, a Big tipper on a well-joined
    real star, the Easygoing in quiet gardens; Penny-pinchers never: they never pay rent), each passenger at most two
    stars, everyone's first before anyone's second, at most 60 % of a map's stars; ties broken by a hash of map, star
    and passenger. A star's card shows its passenger's portrait, name and a line of lore from the wish, and says when
    one of them waits at the Spaceport there or has been flown home there. A passenger's card names its home star or
    stars on this map ("Home: Pollux"), or "A wanderer", on the board's Spaceport, a flung card and the phone's cards.
  - *Spaceport cards that are joined:* the public view marks each Spaceport passenger `linked` when its start and end
    are joined by claimed lanes, anyone's, on a route that meets its wish (`linkedRoute`: at most 3 lanes in a hurry, a
    hyperlane, past a sight, no star of the kind avoided, three kinds of star); whose lanes, tolls and the wishes that
    depend on the flier (Shy, Penny-pincher, Homebody) are left out, as are modules and the round's event. Its card is
    tinted a light green (#EAF8EA on the board's white cards, #E6F5E3 on the phone's cream ones), no border.
  - *The Standings facing east or west:* the panel then lies along the screen's height (E-141), and the companies, each
    the panel's full width, stood under each other in its 220 px: two in view. Now they stand side by side along the
    panel's length, each a quarter of it (four in view), their lines wrapping, and the rest scroll along it: one finger
    drags them along the panel's own length however it is turned (up and down seen from the south), a wheel too; no
    scroll bar, as before. Facing north or south nothing changed.
  - Changes: `scripts/nebula-shapes.ts` (new), `scripts/nebula-maps.ts`, `games/nebula-express/assets/maps.js` and
    `maps.d.ts`, `assets/shared.js`, `engine/core.ts`, `engine/game.ts`, `board.js`, `board.css`, `deck.js`,
    `deck.css`, `how-to-play.md`; tests `tests/nebula-express-clusters.test.ts` (outlines hold their stars and no other
    cluster's, valid paths, no overlaps; home stars; the counts and the card's data; joined Spaceport passengers per
    wish) and the browser check `scripts/e2e/nebula_express_stars.py` (PORT 8320; with the Standings facing east at 7 players), in
    shard 3; `scripts/e2e/nebula_express.py` waits for the outline instead of the ellipse. New version of Nebula Express.
- **E-197 · 2026-12-20 · Klaus** — **Mahjong solo: No win possible in the status bar, undo played back pair by pair, a
  clearer free-tile highlight.** Klaus's feedback from his table (issue #317): "When no win is possible any more and the
  status bar is on the screen, the status bar should say so", "Undoing a sequence of moves should show each undo one at
  a time, with an animation and a sound effect, about 0.5 s per undo" and "With Highlight free tiles on, the highlight
  is too subtle. Make it more pronounced, but measured."
  *Implementation (Claude):*
  - *No win possible:* while the solo view's `offWay` (E-186) is set and the board's status bar is shown (E-185), the
    bar says "No win possible · undo N pairs" in amber in place of the free pairs, and the tiles-left count steps aside meanwhile; the phone's notice and the board's
    note stay as they were. The bar keeps to one line, under 1000 px, so it still fits a turned board's side (E-191).
  - *Undo played back:* the rules stay one `undo {steps}` intent; its event now also names the pairs put back, the
    last taken first (`pairs`). The board holds those tiles back and shows them one pair at a time, 0.5 s apart: both
    tiles glide down from where the pair flew off (the reverse of E-170's flight) into their places, each pair with the
    undo sound (`cue`, through `playSound`, so the table's sound setting applies). A single Undo gets the same. Reduced
    motion: all back at once with one sound. `whenIdle` waits for the playback; a pair taken, a reset or a new deal
    meanwhile shows the rest at once.
  - *Highlight free tiles:* a free tile is a little brighter in a thin warm rim with a dark hairline and a soft glow,
    which reads on the pale backgrounds (Bamboo mat, Ink mountains) and the dark ones alike; with the highlight on, the
    tiles that are not free step further back (brightness .7, was .86). E-191's dimming only reached the Clear design's
    drawn tiles, not the picture designs (Ivory, Jade, Lacquer), where the highlight was a 6 % brightening alone; it
    now covers all four. With the highlight off, the board looks as before.
  Tests: `tests/mahjong-solo.test.ts` (an undo's event names the pairs, the last first, and they are back). The browser
  check (`scripts/e2e/mahjong.py`) takes pairs off the way until three are to be undone and reads the bar's "No win
  possible · undo 3 pairs" (centred, under 1000 px), sees the phone's Undo of three pairs come back on the board as
  three pairs about 0.5 s apart, and checks the highlight's rim and the dimmed tiles, with close-ups before and after
  on four backgrounds, each with another tile design. New version of Mahjong.
- **E-196 · 2026-12-20 · Klaus** — **Mahjong is a featured game.** Klaus: "We are getting ready for Mahjong: It
  should become 'featured' games". The manifest says `"lobby": "featured"` (games-service D-425), so every lobby lists
  Mahjong first, in the brass frame with *Featured* above its name, beside Copper Pipes and Nebula Express, which the
  platform's own list features. *Why:* Mahjong launches on the website and in the news; people should find it first.
  Tables on a games-service release before D-425 ignore the field and list it among the standard games. Changes:
  `games/mahjong/manifest.json`. New version of Mahjong.
- **E-198 · 2026-12-20 · Klaus** — **Mahjong solo: the hint's halo goes after 10 s or at the next move; a stronger
  highlight of the free tiles; quick undos wait their turn.** Klaus: "small mahjong solo changes: when giving a hint,
  the halo should disappear after 10 seconds or when a move is made; when undoing multiple pairs, do them pair-by-pair,
  not all at once; the 'show free pairs' should be even more visible, it is still too thin".
  *Implementation (Claude):*
  - *Hint halo:* the rules end it, so the board and the phone agree and a reloaded board does not show it again: a
    hint that found a pair starts the rules' timer `hint` (10 s; a newer hint starts it again), which clears `hint`
    without a new step number (a pair being picked is not refused as stale). A pair taken, an undo, a reset and a new
    deal cleared it already; a peek now does too: lifting a tile is the player acting on the tiles, past the hint.
    Picking a single tile is not a move (it stays on the board alone). On the board the halo is drawn by the tile's
    `::after`, so it fades out over a second instead of snapping off; on a free tile it stands in place of the gold
    outline, which fades back in. A hint that found no way (only the pairs to undo) has no halo and its note stays.
  - *Undo pair by pair:* E-197 (2026.12.20.10) already plays back the phone's Undo N pairs (E-186) and a single Undo
    from the phone or the board's gear one pair at a time; there is no keyboard undo. One case was still too quick: a
    second undo arriving just after the first had started its last pair began at once, its pair rising while the one
    before was still landing. Now each pair comes back at least 0.5 s after the one before, whichever undo brought it.
    Reset stays instant (one sound): a whole deal at 0.5 s a pair would take up to half a minute.
  - *Highlight free tiles:* a free tile stands a little forward (1 px left, 3 px up, a deeper shadow) in a 4 px gold
    outline (`#ffc83d`) edged dark on both sides, with a soft gold glow; no pulsing. It reads on the pale backgrounds
    (Bamboo mat, Ink mountains) and the dark ones, with each tile design. The tiles that are not free step back as in
    E-197. The picked tile now has a white outline in a gold ring and stands higher, so it stays apart from the free
    tiles' gold.
  Tests: `tests/mahjong-hint.test.ts` (the halo goes after 10 s by the timer, keeping the step number; at once with a
  pair taken, an undo, a reset, a new deal or a peek; a newer hint restarts the 10 s; a late timer changes nothing). The
  browser check sees the halo go with an undo, fading, and by itself after about 10 s; two undos sent 150 ms apart come
  back as two pairs about 0.5 s apart; the free tiles' outline is at least 3 px and gold; close-ups before (E-197's rim)
  and after on four backgrounds. New version of Mahjong.
- **E-199 · 2026-12-20 · Klaus** — **Mahjong solo: a new deal starts its counts from 0.** Klaus: "In Mahjong, when
  select 'new deal', the stats like peeks and undos should reset."
  *Implementation (Claude):*
  - *What starts from 0:* a new deal (the phone's or the gear's *New deal…*) starts the deal's counts, pairs taken,
    hints, undos, resets and peeks (with the peeked tiles, E-191, as before), and its clock (it stands at 0:00 until
    the first pair is taken). Until now hints, undos, resets and peeks ran on for the whole game (E-188). The phone's
    counts line and the board's status (E-185) show the new deal's counts.
  - *A reset keeps them:* a reset plays the same deal again, so it stays the same deal's count: otherwise a reset would
    wipe a deal's hints and peeks and open *Purist* to anyone who reset after looking. The reset itself is counted.
  - *Awards and summary:* they describe the deal that ended, cleared or given up, so with the counts per deal they
    follow it: *Purist*, *On Your Own* and *No Second Thoughts* look only at that deal's hints, undos, resets and peeks;
    *Cheater* goes only to a game whose last deal had a peek; *Second Thoughts*, *Fresh Start* and *Good Advice* and the
    summary's "with N hints, N undos (and N peeks)" count that deal alone. A peek in an earlier deal that the player left
    for a new one no longer costs or earns anything.
  - *Kept for the game:* the deals played (`deals`, a new deal adds one) runs on; it is not shown as a deal's count.
    Peek on or off, the status, the background and the music stay as they were (switches, not counts).
  Tests: `tests/mahjong-deal-stats.test.ts` (a reset keeps the counts, a new deal starts them and the clock from 0 on
  the state and both views, the deals played run on; a deal cleared after a new deal earns *Purist* and no *Cheater*;
  a deal with a peek and a reset earns *Cheater* and *Fresh Start*, no *Purist*; a peek before a new deal given up
  earns no *Cheater*); `tests/mahjong-peek.test.ts` follows. The browser check (`scripts/e2e/mahjong.py`) uses a hint,
  an undo and peeks, starts a new deal, and reads 0 hints, 0 undos and 0:00 on the phone's counts line and 0 peeks
  and 0:00 on the board's status. The rules for players say so. New version of Mahjong.
- **E-200 · 2026-12-21 · Klaus** — **Nebula Express: a star's panel follows the board's facing while it is open.**
  Klaus: "the planet detail window should follow the orientation when it changes while it is displayed."
  *Implementation (Claude):*
  - The star panel (E-195) remembers whom it faces: the seated player clearly nearest the tap, or the board's facing.
    When the board turns (the orientation buttons, `info.rotation`/`frontEdge`) or the seats change while it is open,
    it is placed and turned again as it would open now: facing a player, it keeps facing that player (their plate's
    turn now); with that player gone it chooses again from the tap, as at the open; facing the board's way (or on a
    remote board), it follows the board, and moves to its place for that facing (in the open middle, away from the
    star).
  - It glides there over .45 s, the shorter way round, as the company window does when the board turns (E-135); with
    reduced motion it snaps.
  - Changes: `board.js`, `board.css`; the browser check `scripts/e2e/nebula_express_stars.py` opens a panel in the
    middle of the Trefoil Galaxy, turns the board east and back, and checks the panel's turn and place; a panel facing
    a player keeps facing them. New version of Nebula Express.
- **E-201 · 2026-12-21 · Klaus** — **Nebula Express: the Trefoil Galaxy's clusters as one area each, grown to fit (a
  trial).** Klaus: "The clusters are now shown when tapping a star. But in many cases the cluster markup is not
  connected. Can you come up with a plan to connect them, so that there are not multiple unconnected areas for one
  cluster? You can research this first on the latest three player map", then "OK to do the enlargement for the latest
  three player map to see how this is working. We don't want the cluster regions to overlap anywhere, but it should be
  also a shape the fits to the max".
  *Implementation (Claude):*
  - *Why they split (E-195):* a ribbon along the cluster's tree is drawn only where it keeps 94 px nearer its own
    stars than any other along its whole length, so it is dropped whole. On the Trefoil 6 of 7 clusters came out as 2
    or 3 areas: some cut that way (Capella Fringe, Pollux Isles), some with their stars on both sides of another
    cluster (the rims: Hamal Patch, Schedar Isles, Antares Fringe; Enif Fringe across Capella's). Twin Moons, the
    Nebula Heart, the Star Wheel and the Pocket Cluster have a few such clusters too (cut only).
  - *Only the Trefoil Galaxy* for now (`FITTED` in `scripts/nebula-maps.ts`); the other maps keep E-195's outlines
    exactly (a test compares them).
  - *Joined:* the parts today's outline leaves apart are joined along their spanning tree: a straight line where it
    keeps 60 px from every other star and out of the other clusters' outlines, else a path found round them on the
    grid (Dijkstra, at least 39 px from other stars, dearer through other clusters' ground). Only Schedar Isles' join
    to Schedar is routed (round the north-east, between the stars and the map's edge).
  - *Grown to fit:* each cluster's skeleton is its stars, the ribbons today's outline keeps, and its joins. A point
    belongs to a cluster within 120 px of its stars and ribbons (40 px of a join, so a join stays a band), when it is
    nearer to that skeleton by 14 px than to any other cluster's (a Voronoi-like share of the map: clusters never
    overlap and keep at least 7 px between them, 10.6 px measured on the curves as drawn), when other clusters' stars
    stay 44 px away, and when it lies on the map's picture (the part E-153's VIEW shows, 20 px more), so nothing
    reaches under the side panels or the plates. Corners are rounded with a smooth maximum; long straight runs get
    points every 40 px so the Catmull-Rom curve keeps them straight. The soft fade is as before (`fittedShapes` in
    `scripts/nebula-shapes.ts`).
  - *The reach:* 120 px. At 80–100 px the rims look thin; at 150–170 px the inner clusters do not change (their
    neighbours already limit them) and the rims fill the map's empty edges; at 170 px curves began to touch. The inner
    clusters (Capella Fringe, Mira Patch, Pollux Isles, Enif Fringe) now fill the space up to their neighbours.
  - Tests: `tests/nebula-express-clusters.test.ts`: on the Trefoil one area per cluster, its stars inside, every other
    cluster's star outside (30 px), no overlap and at least 6 px between clusters, measured on the drawn curves; the
    other maps' outlines equal E-195's `clusterShape`. New version of Nebula Express.
- **E-202 · 2026-12-21 · Klaus** — **Nebula Express: the Standings cards' lines use the space under the rank.** Klaus,
  on a screenshot of the Standings: "reduce the indentation where shown in green to have more margin on the right
  side."
  *Implementation (Claude):* the rank (20 px, was 22) stands beside the company's name only; the Smiles and the two
  small lines under the name start at the card's own padding (8 px from the colour bar, was 32 px), so they have 24 px
  more room. The same in both layouts: under each other facing north or south, side by side facing east or west
  (E-195). `board.css`.
- **E-203 · 2026-12-21 · Klaus** — **Nebula Express: a star's panel faces the board's way, as the Spaceport does.**
  Klaus: "it now seems that the text for the Star detail window is always oriented towards the owner, and not the
  orientation. … Use the current orientation when the window opens, i.e. the same as the spaceport; when the
  orientation changes during display of the window, change the orientation to follow the new orientation."
  *Implementation (Claude):* the panel no longer faces the seated player nearest the tap (E-195's `facingFor` is gone);
  it opens turned to the board's facing and, while open, turns and moves with it (E-200's glide, the shorter way
  round). Replaces E-195's and E-200's "faces whoever tapped / keeps facing that player". `board.js`;
  `scripts/e2e/nebula_express_stars.py` checks it opens facing the board both south and east and follows each turn.
- **E-204 · 2026-12-21 · Klaus** — **Nebula Express: joined, fitted cluster outlines on every map.** Klaus, after the
  Trefoil trial (E-201): "do the cluster maps for all boards."
  *Implementation (Claude):* every map's clusters use E-201's `fittedShapes` (one area each, grown to fit, 120 px
  reach); the `FITTED` list is gone. `tests/nebula-express-clusters.test.ts` now checks every map, on the curves as
  drawn: one area per cluster, its stars inside, every other cluster's star outside (30 px), no overlap and at least
  6 px between clusters. All seven maps pass as they are. New version of Nebula Express.
- **E-205 · 2026-12-21 · Klaus** — **Nebula Express: the AI study again, on the current AI and all seven maps.** Klaus:
  "ok, re-run the simulations, you can do that over night and we review by the morning. Adapt the article content to
  the findings and replace it." E-157's study was from before E-175's habits and E-180's Trefoil Galaxy; E-175 re-ran
  Studies 1 and 2 on six maps and E-180 measured the Trefoil Galaxy's seats. Nothing retuned, no rule change.
  *Implementation (Claude):*
  - *The game:* 2026.12.20.2 (rules and AI as in 2026.12.20.4), default settings; every map at the sizes it is offered
    for, three players included: Pocket Cluster and Twin Moons at 2, 3 and 4 players, the Trefoil Galaxy at 3, Donut
    Ring and Nebula Heart at 4 and 6, Pinwheel Spiral and Star Wheel at 6 and 8.
  - *Method:* E-157's (`scripts/nebula-characters.ts`, balanced seating with `--orders`, each job its own seeds), with a
    new `--seed S` for each command's first seed, so this is a fresh sample rather than a replay of E-157's or E-175's
    games. Hard twice E-157's games. At 3 players the levels study seats two players at the lower level and one at the
    higher (on the Trefoil Galaxy).
  - *Size:* 154,120 games in 5 h 7 min (four jobs on four cores), no problem in any (every order legal, every game ran
    its 14 rounds and replayed exactly): Study 1, 118,120; levels, 13,200; events off and modules off, 22,800. Seats
    and the first company from Study 1's games.
  - *Characters:* all 225 values (5 characters × 15 tables × 3 levels) lie between 84 % and 122 % of par (E-157:
    76–129 %). Easy is even (96–102 % over all maps). At Normal the Shuttle leads (112 % over all maps, the best in 14
    of 15 tables), the other four 96–98 %. At Hard the Shuttle (106 %; 107–110 % at 2 and 3 players) and the Tycoon
    (105 %; 107 % at 4 players, 114 % at 8) lead; the Tour guide trails a little (96 %). The same picture as E-175's
    re-run on other seeds.
  - *Levels:* Normal's half beats Easy's in 79–97 % of games, Hard's beats Easy's in 89–98 %, Hard's beats Normal's in
    60–68 %. On the Trefoil Galaxy one Normal player beats two Easy ones in 77 % of games, one Hard player two Easy in
    86 % and two Normal in 49 % (an even share 33 %).
  - *Seats:* the Trefoil Galaxy's three homes are even at every level (97–103 %); the Star Wheel at 6 players and the
    Twin Moons at Normal are even; the Pocket Cluster at 3 and 4, the Donut Ring at 4 and 6 and the Pinwheel Spiral at
    6 and 8 keep uneven homes (53–80 % and 125–147 % at Normal), and the Star Wheel at 8 is uneven over the levels
    (74–138 %). Going first: about par at 2 to 6 players, 92 % at 8 (86–99).
  - *Pictures:* `docs/nebula-express-ai-study.webp` is the new infographic (E-157's is kept as
    `nebula-express-ai-study-e157.webp`); games-service's Nebula Express page and news entry of 21 Dec 2026 use its
    2400 px and 720 px versions and the article is rewritten from these results.
  - *Rules for players:* `how-to-play.md` already says what this study shows (Easy even; the Shuttle leads at Normal
    and Hard; uneven homes on the three older maps; the Trefoil Galaxy even), so it is unchanged; the Tycoon's lead at
    Hard with 4 and 8 players is for Klaus to decide whether to mention. No game folder changed; no new version.
- **E-206 · 2026-12-21 · Klaus** — **Nebula Express: a Recruit says who was first to a passenger, and when none was
  left; the status box's title reads from the left.** Klaus: "when two player recruit the same passenger, only one gets
  the passenger. The status box However shows for both players "PLAYER recruited 1". We should identify that there was
  a conflict and who won in the status box. Make sure that also the "random pick" is not distributing the same twice.
  If there is only one passenger left, identify who lost and did not get a passenger. The title of the Status box
  "Round 7 of 14" should be left aligned."
  *Implementation (Claude):* the rules already gave a passenger taken first to the earlier company in the dispatch order
  and a blind draw to the later one (counted as `missed`, said nowhere). The Recruit's step now also keeps `lostTo`
  (each Spaceport passenger it chose that an earlier company took, with that company and the passenger's species) and
  `short` (passengers it had room for when the deck had none). The round log on the board and the phone shows them
  under the Recruit, as a lost lane is: "Bob recruited 1", then "Bob lost Zippa to Ann", or "Bob found no passenger
  left"; the phone's round summary says "Sorry: Zippa went to Ann first" or "Sorry: no passenger was left for you"; the
  company's details too. A blind draw takes its passenger out of the deck, which never holds one in a hand or at the
  Spaceport (E-129), so no passenger is given twice; a test checks it. The status box's title (*Round 7 of 14*, *Who
  goes first?*) is left aligned; the Spaceport's stays centred. `engine/game.ts`, `assets/shared.js` (`recruitLost`),
  `board.js`, `deck.js`, `board.css`; tests in `tests/nebula-express.test.ts`. New version of Nebula Express.
- **E-207 · 2026-12-21 · Klaus** — **Nebula Express: on the phone, a passenger that can never be flown is light red.**
  Klaus: "on the phone, when there is no way that a passenger can by flown, because it's not starting or ending on a
  star that belongs to other players already, the passenger should be shown with a slightly red background".
  *Implementation (Claude):* a trip needs one end to be a stop of the company's (its home, or a star one of its lanes
  touches; `judgeTrip`). When at both of a passenger's stars every lane already belongs to another company and neither
  is the home, neither can ever become a stop: the card (in the hand and at the Spaceport) gets a light red background
  (`#F8E2DF`, over the green of a linked Spaceport card). Lanes still free, or one of its own at an end, keep it as it
  is. `stranded` in `assets/shared.js`, `deck.js`, `deck.css`; tests in `tests/nebula-express.test.ts`. New version of
  Nebula Express.
- **E-208 · 2026-12-21 · Klaus** — **Nebula Express: a Wormhole's two ends, one button for the board.** Klaus: "when
  shoing the detail of a Wormhole event that happens Next, we have the two end points as separate buttons for
  highlight on the board map. I would like to see a single button that highlights both on the board map."
  *Implementation (Claude):* the phone's map of an event with two ends (a Wormhole, a Comet's lane) names both as one
  line (*A ↔ B*, *A – B* for the Comet), and under the map one button, *Point at A ↔ B on the board*, rings both on the
  board at once in the player's colour (the Comet with its lane), as a passenger's trip is pointed at (E-127). Before,
  each end was its own button, each opening its own map with its own button. The same for a lane named elsewhere
  (Klaus: "on the "What happened to you" … a new lane that was build … the two stars have separate buttons on the lane
  detail card. I would like to see a single button for the lane."): a lane's chip (claimed, lost, the Comet's) opens
  its map with *Point at A – B on the board*, the lane drawn too. `deck.js`. New version of Nebula Express.
- **E-209 · 2026-12-22 · Klaus** — **Concept for a power-line game with secret saboteurs, *Lights On*.**
  Klaus, on the next game: "It should have board interaction, e.g. moving figures or cards on the board. It should have
  secret elements on the phone. It must be at least a 2 to 4 player game, ideally up to 8", then: "I think we try to go with
  Saboteur" as the model, with square cards and another theme ("we can try power lines"), a fixed board that leaves room for
  the player boxes, cards flung from the phone and dragged into place, and "rich graphics and suitable sounds".
  *Concept (Claude):* `docs/lights-on-design.md`: rules of our own on one page, an 11 × 7 board with the power plant in the
  middle, three directions for the look, animations with a test film, first sounds.
  Klaus: "Let's go with A. Lights On is a good title, we keep it." No game folder yet. A rough simulation
  (`scripts/lights-on-sim.mjs`) set the lights needed for each number of players: the crew wins 51 to 75 % of the rounds.
- **E-210 · 2026-12-22 · Klaus, Claude** — **Lights On, the first playable version** (E-209).
  Klaus: go ahead ("Good to go"). It is a test game (`"test": true`), not featured, until he has played it.
  *Decided by Claude, where the concept left it open:*
  - **Balance** from simulations of the real game: two players need 5 lights instead of 4; eight players have 5 crew and
    4 stargazer cards and need 7 lights (6, 3 and 8 before). The crew wins 46 to 66 % (`docs/lights-on-design.md`).
  - **A favourite is never the faulty district,** so that every wish can come true; the rules for players say so.
  - **Nobody wins a dark city without a stargazer:** the round's 3 points are not given; favourites still count.
  - **A card flung onto the board is public** and stays in the hand until its player confirms; *Take back* returns it. It
    lies in the state as `held`, moved by quiet intents (`fling`, `aim`, `back`), so every board and the player's phone
    show it, and an exchange of the player puts it back.
  - **A fuse can't be blown on yourself or twice; the telescope looks only at corners that have not had light,** and not
    at all once the faulty district is known to all.
  - **The first player is drawn,** and moves on by one each round. Between rounds the result shows for 45 s or until *Next
    round* on the board.
  - **One setting,** Rounds (1 to 3). No time per turn yet. The hum is a display choice, off at first.
  - **The board faces all four edges** (`"facing": "any"`): the map stays, words, districts and strips turn.
  Art and sounds with Higgsfield; originals in `art/lights-on/`.
- **E-211 · 2026-12-22 · Klaus** — **Lights On, second round: terminals, the pile in the bin, and one card on two screens.**
  Klaus: "the power plant should have the four connectors visible"; "The places to connect to (e.g. Market) also need to show
  where to connect"; "Dragging a card back to the players box means 'take back', except when it is an action card on the
  player who's turn it is (such as replace fuse on yourself)"; a flung card that is not connected "should be shown in a
  slight angle"; "The 'Trash' should show the stack of cards that are discarded … not … more than 10"; highlights "less bright
  and more subtile"; an unconfirmed card in green; "on the phone, when I drag a card on the board, it should land where I
  dragged it to … the card position should be reflected on the phone when it's moving on the board"; an action card flies
  from box to box "in an arc". And the *Winner* badge no longer touches the map.
  *How (Claude):* the card on its way (`held`, E-210) now always has a place, a square or a player's box, and both screens may
  move it: `fling` takes a place, `aim` moves it, the board sends every square a dragged card passes (one message at a time)
  and the phone's map glides after it. A card is straight only where it may be played (the same test on both screens as in the
  rules). These quiet intents are no moves and share log records; the platform still logs them, at most about one a second.
  - The badge stands beside the plate instead of on its inner edge (the platform's convention, D-235), because the map begins
    there.
  - A player whose phone goes away with a card on the board is like any away player (Klaus: "We already deal with this
    situation in other games. Why do we do different here?"): the seat waits, the card stays, and the platform offers
    *Exchange …*. The card goes back to the hand when the player is exchanged (`onSeatChanged`).
  - The pile is face down and drawn from the number of cards thrown away alone, so it looks the same after a reload and shows
    no kinds. Used action cards and cut lines go there too.
- **E-212 · 2026-12-22 · Klaus** — **Lights On: the real night sky behind the dark city, and Skywatch.**
  Klaus: "Should we add a star overlay that is only visible on the not-connected tiles? … is there a public directory of
  actual stars that are visible at the time and place where the game PC is running? … We take the real positions even when it's
  daytime … a snapshot at the time of the game selection or game start is good enough. … We leave out the Sun itself. We want to
  look for the most bright stars … or those that belong to a constellations … but have all planets … we can draw lines to show
  the constellations - this may be another toggle … start with manual entry of the location … a toggle button on the East side
  underneath the Night/Dawn display that turns off the lights everywhere and the stars would show … tapping on a planet or star
  would show it's name and possibly some info … The game is paused during the skywatch time". On the chart's orientation he keeps
  "the recommendation and convention"; "we want to recognize the orientation buttons for the text orientation".
  *How (Claude):*
  - **No network.** Star positions and lines are baked in from d3-celestial's data files (BSD 3-Clause, notice in
    `docs/lights-on-sky-licence.md`), planets come from JPL's approximate elements, and **the Moon was added** (with its phase),
    from the short series of the Astronomical Almanac. Tests compare them with PyEphem's values: within half a degree. The HYG
    database, which has distances for every star, is share-alike and was not used; distances and facts are given only for some
    forty well-known stars, by hand.
  - **North up, east at the left,** not mirrored: one flag, `MIRROR`.
  - **The moment** can't come from the rules: their clock counts from the game's start. The board tells them once, with the
    place of its browser's time zone in whole degrees (quiet intent `night`), so that every board shows the same sky and a
    replay has it too. The place is therefore in the game's log on the table.
  - **The place** is a game setting, remembered by the table like the others: the time zone, 43 cities, or latitude and
    longitude. No geolocation and no address lookup.
  - **Skywatch** starts with a quiet intent (`watch`), which puts a card on its way back into the hand; every move is refused
    until it ends. It ends as a timer that the button fires early, because the platform wakes AI players after a timer but not
    after a quiet intent. Only the table's own board can start it, with somebody at the table; anybody may tap the stars.
- **E-213 · 2026-12-22 · Klaus** — **Lights On: sixteen portraits, matched to the players' names, and changeable.**
  Klaus: "when assigning player images to players, try to match male images to male player and vice versa. You can create
  additional player images in Higgsfield to have 8 of each gender." Eight women and eight men in `people.webp`.
  *How (Claude):* `engine/faces.ts` compares the first word of the name, without case and accents, with a list of common first
  names, and the platform's AI names with a list of their own. A name used for both, an unknown one or a nickname gets any
  free portrait. No lookup, and nothing about a guess is kept or shown. A guess can be wrong, so every player can take another
  portrait on the phone (a tap on their own), at any time during the game; the choice stays with the seat to the end. It is a
  quiet intent (`face`), no move; the platform still logs it. Before the start it can't be offered: a game has no page on the phone
  in the lobby. Nobody shares a portrait; a ninth name of one kind would take one of the other.
  Klaus, later the same day: "Portrait selection might have a M/F filter if that's easy to do. The game can remember
  associations of names to portraits, with a limit, like 100. It can still be edited by the player and remembered." The picker
  has *All*, *Women*, *Men*. The table's board keeps the portraits people chose by hand in the game's data on the table
  (`storage`, games-service D-302): name and portrait, at most 100, the one used longest ago dropped first, never AI players'.
  At the next game the player's phone reads its own and asks for it (`face` with `remembered`), so the rules stay
  deterministic and a replay has it. It takes the place of a portrait that was only matched, never of one somebody chose.
  *Forget portraits* in the board's settings, and the table's *Game data*, delete them; nothing is sent anywhere.
- **E-214 · 2026-12-22 · Klaus** — **Lights On, third round: Starview, who begins, up to seven rounds, countdown and winner.**
  From Klaus's play test. *Skywatch* (E-212) is now called **Starview**, and its button back **City view**. His other points: more
  about each star than "Star"; an open info card turns with the board instead of flipping; a picked star's name moves out of the
  circle; the change to the sky and back twice as slow, with a breath of wind; shooting stars everywhere on the map, in all
  directions, behind everything and never outside; every player's last move, scrolled with one finger; a lit city without
  repeating pictures or dark seams; the role behind each name in the results; Dawn at the top of the meter; Starview also after
  a round and after the game; "5 (long) and 7 (infinity)" rounds; "a timer for the automatic next round, and have a stop"; the
  last round's results and then "a Winner announcement that can be replayed"; how often each player had each role in the
  final table.
  *How (Claude):*
  - **Who begins** as in Copper Pipes (E-098, E-101): a tap on a player's box (quiet intent `pick`), or Start and a light whose
    steps follow from the rules' seed. The rules wait for it (`starter`, `drawing`). AI players alone don't wait.
  - **Countdown:** the rules' own timer. `stop` is a quiet intent and sets the timer to a day, so that the button can still
    fire it early. Starview keeps what was left and gives it back. After the last round the rules take nothing any more: the
    wait for the winner, the windows and Starview are then each board's own.
  - **Rounds** became a choice of 1, 2, 3, 5, 7. A saved number still loads. *7 (infinity)* is seven rounds; its hint says so.
  - **The city** is one painting under the whole map instead of ten tiles: nothing repeats, and there are no edges to match.
  - **Stars:** colour and kind from the Yale Bright Star Catalogue's spectral types; distances from Hipparcos and Gaia parallaxes,
    only up to 326 light years, where they are good to about 10 %; others have none, except a few written by hand
    (`docs/lights-on-sky-licence.md`). Everything is still baked in.
  - **Flying things** lie under the lit squares and over the dark ones, so they show where there is no light, like the stars.
    There is a small surprise among them, which the rules for players don't mention.
- **E-215 · 2026-12-22 · Klaus** — **Lights On: fair for stargazers.**
  Klaus: "I think that the stargazers are on a disadvantage. We can consider rule changes for more fairness. We could change the
  available tiles (e.g. more corners, less X or T pieces) … we can have also more stargazers to even it out." The earlier
  balance (E-210) had been measured with a stargazer AI that was too timid, which hid the problem. Adopted after measuring on the
  real rules:
  - **The number of stargazers is fixed and everybody knows it,** from 3 players on (1, 1, 2, 2, 3, 3). Only with two players does
    a role card stay unseen: there the doubt is the game.
  - **Lights needed** 3, 8, 8, 5, 8, 5, 6 for 2 to 8 players, and **cards in a round** 60, 58, 46, 57, 57, 60, 60: the rest is put aside
    unseen after shuffling. The dawn meter and the cards left count the round's cards.
  - **The deck:** 11 straights, 12 corners, 7 T-junctions, 4 crossings, 6 dead ends; the action cards as before.
  - **A stargazer's favourite is always a far corner,** since the districts near the plant hardly ever stay dark.
  - **AI players** (level Normal): a stargazer always makes its most harmful move, and the crew is quicker to blow a suspect's fuse.
    Easy stays gentler. Waiting and looking helpful first was tried and did not help the stargazers.
  - With 1,000 rounds a table the crew now wins 45 to 55 % at every table (`docs/lights-on-design.md`; measured with
    `npm run sim:lights-on`, which also prints points, favourites and first places by role).
- **E-216 · 2026-12-22 · Claude** — **Review of the whole repository: eight corrections.**
  - **Mahjong, a rule:** a *Heavenly hand* is the dealer's 14 tiles as dealt. A dealer who first declared a concealed kong and
    won on its replacement tile was paid the limit too; now that is an ordinary win on a kong's replacement tile.
  - **Mahjong, the board:** the ring round a discard keeps counting down after the tile has landed (it froze as a full circle, without
    ticks) and always measures the whole time to claim. The wall is no longer pale after a tile was pulled from it.
  - **Lights On:** a card flung to the board no longer leaves the square its player has meanwhile chosen on the phone. The city's hum
    can no longer start after it was switched off or the game was left. An Easy stargazer repairs its own fuse.
  - **Nebula Express:** a passenger taken back or replaced while still flying to the board does not stay there.
  - **Skat:** the steps above the lowest bid start afresh with every bid; they were carried over to the next one.
- **E-217 · 2026-12-22 · Claude** — **Simplify pass over Lights On, Mahjong and Nebula Express; nothing plays or looks different.**
  - *One place for what had two or more:* Mahjong's music choice (`assets/music-choice.js`, for the rules, the board and the
    phone), its deal's clock (`dealClock`) and its AI players' count of unseen tiles; Nebula Express's comet rule (`cometCloses`);
    Lights On's countdown lengths, now in `assets/grid.js`, and its points, which the screens take from the view.
  - *Less work:* Nebula Express's AI player keeps what an ownership of the lanes brings for its whole decision, and Mahjong
    solitaire's solver keeps its positions in a shorter form; both take about half the time. Nebula's map, Lights On's side strips
    and Mahjong's boxes while a tile is pulled are written again only when they change; a picture that arrives late no longer
    sends the turning galaxies back to their start.
  - *Checked:* whole games of AI players of the three games and 115 searches of the solver gave the same moves and states as before.
- **E-218 · 2026-12-22 · Claude** — **Lights On: the results name the faulty district again.** The simplify pass (E-217) had taken it
  out of the results' part of the view, which the board still read: the sentence ended without a name. The board now reads the
  view's own `faulty`, and the browser check looks for the name.
- **E-219 · 2026-12-22 · Klaus** — **Lights On: a comet, a string of satellites and Sputnik cross the sky.** Klaus asked for a comet
  (slower than a shooting star, a clear halo with a light colour, its own sound, a little more often than the saucer), for
  Sputnik with its slow beep as the rarest, and for a "string of pearls" of satellites, rarer than the saucer. All three pass
  through the whole sky, from edge to edge, at any angle. The drag that calls the saucer now calls the four in turn. Like the
  saucer they are a surprise: the rules for players, the tooltips and the website say nothing about them.
  *How (Claude):* `assets/flyers.js` has their numbers, ways and pictures (the comet drawn in two colourings, Sputnik an SVG); each
  takes a way that is mostly dark, one at a time. Of what crosses the sky a comet is 1 in 18, the saucer 1 in 25, the satellites
  1 in 45, Sputnik 1 in 70. The sounds are made on the board: a breath of air with sinking glassy notes, a small bell for each
  satellite, and beeps of 0.3 s with pauses as long, as Sputnik sent them.
  Also from Klaus: facing east or west, the last moves are one line each, one under the other for the reader, and scroll that way
  (they stood side by side in narrow columns). The rules now say why the hands run out at the
  end of a round (Klaus asked).
- **E-220 · 2026-12-22 · Klaus** — **Lights On: a fuse is broken or inserted and a line removed, not played.** The button says *Break
  it* for a Blown fuse, *Insert it* for a New fuse and *Remove it* for the Cable cutter on a line, on the board and on the phone,
  and the board asks the same ("New fuse for Emma: insert it?"). The telescope keeps *Play it*.
- **E-221 · 2026-12-22 · Klaus** — **Lights On: what crosses the sky, tuned.** After seeing E-219: the comet 1 in 15, dimmer, now and
  then in another colour (gold, violet, red besides green and rose, blue and white); the satellites 1 in 50, thirteen instead of
  eighteen, dimmer, twice as fast, with a soft low wind instead of the bells; Sputnik 1 in 70 at half its size; the saucer 1 in
  120, now the rarest. "We like smooth movement": each moves on a layer of its own, in fractions of a pixel, at an even pace.
- **E-222 · 2026-12-22 · Klaus** — **Lights On is for 3 to 8 players.** Klaus asked whether two players are worth it, then: "Let's go
  for 3 to 8 players only, and drop 2 players." With two there is nobody to suspect: each knows what the other did. The special
  rule for them (a third role card, unseen, so there might be no stargazer) goes too; it decided most rounds by the deal (2,000
  simulated rounds: without a stargazer the crew always won, with one 27 %). Two people play with one or more AI players. With
  three the crew wins 48 % of the rounds, and both roles score about the same.
  *Levels (Klaus: "make sure that Normal beats Easy"; there is no Hard):* with both at a table (1,500 rounds at each size) Normal scores
  2.7 to 3.1 points a round and Easy 1.9 to 2.3, and Normal does better at every size, as crew and as stargazer. The simulation
  now prints this when several levels are given (`--ai normal,easy`).
- **E-223 · 2026-12-22 · Klaus** — **Lights On is on every table.** Klaus: "Release Lights On", after playing it on his table and
  with its two videos ready. The manifest's `test: true` goes. It is not featured.
- **E-224 · 2026-12-22 · Klaus** — **Lights On: the AI levels compared at every number of players.** Klaus: "Friday the analysis of
  the player levels vs player number based on simulations for Lights on". 150,000 rounds (`npm run sim:lights-on-levels`,
  [`docs/lights-on-ai.md`](lights-on-ai.md)): Normal is fair at every table (the crew wins 45 to 52 %) and beats Easy at every
  size and in both roles; Easy among themselves is even only with five, seven and eight players. Nothing retuned; Easy's crews
  with three, four and six are the thing to improve.
- **E-225 · 2026-12-22 · Klaus** — **Lights On: with the telescope you look.** The button says *Look!* instead of *Play it*, on the board
  and on the phone, and the board asks "Telescope: look here?" (after E-220). Screenshots and videos stay as they are.
- **E-226 · 2026-12-23 · Klaus** — **Lights On: in December Santa Claus flies by.** Klaus, with a picture: "an additional Easteregg Flying:
  Santa Claus … It should only fly in the month of December rarely, 1:90, and frequently on December 24, about 1/3 of the meteorite
  frequency. Flight pattern is from the left edge to west right when considering the orientation, with a sound track like jingle
  bells. Also, make sure that the orientation is recognized when showing this or the UFO." He crosses from the reader's left to their right,
  upright, a little up and down. Like the others a surprise: no text for players or on the website names him.
  *How (Claude):* `santaChance` in `assets/flyers.js`, by the board's own date; on the 24th a quarter of what the others leave, so a third of
  the shooting stars' share. The drag calls him too, in December, after Sputnik. The picture is AI generated (Higgsfield), our own. The tune is the
  chorus of "Jingle Bells" (1857, public domain), made on the board with small bells and sleigh bells, as long as the flight. When the board turns while
  he or the saucer flies, the flight starts again the right way up.
  Then: "we can trigger the easter egg using left/right swipe from the status to the dawn indicator box. That should also work when the
  orientation is east, west or north. We do not show the effects at all when the city is fully lit". The swipe may now end anywhere on the box with
  the bin and the dawn (before: on the bin only, which lies at the box's end when the board faces east or west). Over the lit city after
  the crew has won nothing flies, called or not, and what was flying ends; Starview, which shows the night sky again, still has them.
  And: "reduce the Easter Egg sound effect for all except the meteor by 25%": the gains of the saucer, the comet, the satellites, Sputnik and
  Santa Claus are three quarters of what they were (`GAINS` in `assets/sounds.js`).
- **E-227 · 2026-12-23 · Klaus** — **Lights On: the tiles' corners and edges are transparent.** Klaus, with a photo of the lit city: the corners
  "are black. Can we make them transparent? There seems to be also a 1px wide black frame around each tile." A tile, a district and the plant
  now end at their frame (`clip-path` instead of a dark surround), so the painted city shows through the round corners and between two tiles.
- **E-228 · 2026-12-23 · Klaus** — **Lights On: a district's connectors light up only where power comes in.** Klaus: "When one is connected, all light up.
  But other than the plant in the middle, the unconnected don't carry power. Please confirm with the rules. If so, can we show that by not lighting up
  the unconnected connectors?" The rules say so (`power` in `assets/grid.js`: districts pass no power on; a line must connect to a line with power
  or to the plant). So on the board and on the phone's map only the connector where a live cable arrives glows; the plant's all do. The
  others stay as pale sockets, for they can still be connected (Klaus: "we can't take the others away"). The rules for
  players now say it too.
  Klaus also asked how to throw a New fuse away: tapping a card on the phone offers *Throw away*, for every card; the rules now say so, and both
  questions start the game's questions and answers on the website (games-service D-455).
- **E-229 · 2026-12-23 · Klaus** — **Lights On: AI players at a Hard level.** Klaus asked whether the AI considers cutting close to the power plant, where
  a line feeds several places. Normal's stargazers do (1.1 squares from the plant on average); the cuts near the ends are the crew's, clearing bad tiles,
  and Easy stargazers'. Then: "Make cuts smarter", and "You can investigate also other opportunities for smarter moves. You could invent a "hard"
  level for these improvements, if there is a significant change". (E-222 had left Hard out.) Easy and Normal play as before.
  *How (Claude), each tried by simulation first:*
  - **Stargazers** cut where the gap is hardest to mend (few line cards fit back) and save the cutter until a place goes dark or dawn is near; they blow the fuse of whoever
    helps the city most, preferably early. Klaus: "Blowing a fuse early is possibly good (but it gives the identity away). Doing cuts late is probably better."
    Early or late fuses came out the same.
  - **Disguise.** Klaus: "consider how stargazers could not give away their identity early". Against AI players a quiet start costs a lone stargazer more than it hides (the crew won
    7 points more often with 12 % of the night quiet, 14 with 25 %). With three stargazers it makes the round even, so there they begin by throwing the city's best cards away, face down.
  - **The crew** counts dead lines that one new line would wake, plans for the cheapest set of places that gives enough lights, looks for the faulty district sooner, mends the fuses
    only of those it trusts, and remembers who blew and who mended a fuse. Looking two of its own cards ahead did not help and was left out.
  *Result* ([`docs/lights-on-ai.md`](lights-on-ai.md), 240,000 rounds): Hard among themselves is even (45 to 55 %); a Hard crew wins 53 to 62 % against Normal
  stargazers, Hard stargazers let a Normal crew win 36 to 43 %. A Hard player among Normal ones makes hardly more points: it pays as a team.
- **E-230 · 2026-12-23 · Klaus** — **Orbit Burn, a new game, as a test game.** A space race for 2 to 8 players from Klaus's design document: everybody chooses a movement card in
  secret, then the ships move one after another, the leader first; one ship per space, one stop to refuel, a hand of three cards. "Orbit Burn" is a working title. Plain shapes
  for now; ships, cards, sounds and background come later. Hidden (`"test": true`) until then. Klaus: "you can put it into the repository".
  *Klaus along the way:*
  - **The middle of the track** holds the game's information instead of side strips, and turns to every side ("the racetrack is around it"); as "2 square boxes that are easier to
    rotate": round, lap and what happens in one, the last moves in the other. So no figure-eight tracks for now. The players' boxes follow Lights On's.
  - **Clockwise and counterclockwise** are a setting ("Not sure about the fuel place"). Rightly so: right behind the start the outside lanes can't reach the station in time, so
    the other direction has its own station on the other side. The finish line moves to the other end of the grid.
  - **Never more than three cards in the hand**, and rules and modifiers may change for balance ("not one card is like the winner card and the other one's always losing").
  *From simulations (Claude; `npm run sim:orbit-burn`, thousands of races between AI players):*
  - A ship may stop at the station even if its card says more, and can't fly past its last chance: with exact moves only, about one ship in ten missed it with 3 laps, one in three with 2.
  - The deck is the shortest way and 15 % more (Klaus: "more cards to make it easier"). With no spare cards nearly everybody ran out on two of three maps, with 5 % nobody.
  - The largest map opens with 4 and 3 lanes: its back row now wins about 42 % of the races (28 % before).
  - **Nine modifiers**, each winning 91 to 108 % of a fair share. Hyper Jump: the jumped space counts (else 1.7 to 2 times as many wins). Gravity Well: the space taken from the leader
    is yours. Sidestep: one space more, and like Emergency Brake decided on the ship's turn. Slipstream: two spaces, from one or two spaces behind. Deflector Shield: also pushes a blocked ship
    on. System Reboot: one card thrown away for a new one. **Reserve Cells** became nearly the same card and is left out (Klaus: "if one is really not solvable … let's drop it").
  - Everybody gets another modifier by chance; choosing one, ship designs and a grid by agreement are still to come, and Klaus's idea of other movement decks (higher values and fewer cards, or the other way round).
- **E-231 · 2026-12-23 · Klaus** — **Orbit Burn: ten ships.** Made with Higgsfield, twelve to choose from; Klaus: "Let's drop number 7 and 6. We keep the rest" (a flying wing and a thin dart,
  too small in a lane 44 px wide). Seen from above, worn gunmetal, with panels in the player's colour: painted magenta in the originals (`art/orbit-burn/`), coloured in the browser (`assets/ships.js`), so one
  picture of 172 KB serves every colour; on the track a ship has a thin rim of light. Everybody starts with another one and may change it on the phone at any time (a quiet intent; the same ship twice is fine); the phone remembers it.
  Klaus, after a first look at the game: "I would like to see pictures of the maps when we pick the maps": **Track** is a picture choice, drawn from the tracks themselves (`scripts/orbit-burn-maps.ts`; a test keeps them current).
  Klaus also thought of 5 and 6 laps ("long and extra long"), and postponed them: "so that we first get the 2, 3, and 4 right".
  Klaus: "I would like to be able to drag and drop the spaceship instead of picking A, B, C": the ship is dragged to a lit space, on the board and on the phone's map (which zooms out to show them all); a tap on the space does it too (`assets/drag.js`).
  Klaus: the last moves stand under a heading for each round, the newest first, and scroll with a finger ("I cannot easily see where the new round is"). He also asked for a random start: the grid is drawn by chance
  for every race (a test counts it); in the first round, as always, the inside lane of a row goes first.
- **E-232 · 2026-12-23 · Klaus** — **Orbit Burn: a blocked ship may swap a card**, a setting (*Blocked? Swap a card*, off by default). Klaus: "when you are blocked, then you can pick a card to drop and get exchanged. So that's
  maybe an optional rule … Doesn't need to be the card that is blocked". The swap comes before the next choice, so nobody waits in the middle of a round; the card thrown away is gone for the race. In simulations it does no harm
  (`node scripts/orbit-burn-sim.ts 500 swap`): races are about a round shorter, nobody runs out of cards, blocked moves go from 8–11 % to 8–12 %, and the starting places win as before.
- **E-233 · 2026-12-23 · Klaus** — **Orbit Burn: every turn shows its card.** Klaus: "when I pick my move card, I would like to see some kind of animation that it appears on the screen … after that, the options where I move will be shown", "for the AI
  players as well", and an AI player's options for "at least half a second". When a ship's turn comes, its card flies from the player's box to the middle and stays there, large; then its spaces light up, for an AI player 0.75 s (the board tells the
  table it is not idle until then), and for a ship with nothing to choose the one space for 0.4 s; then it flies.
- **E-234 · 2026-12-23 · Klaus** — **Orbit Burn: the phone's map is pushed with one finger.** Klaus: "We need to be able to do a one-finger scroll on the map on the phone … Sometimes it's too small, I can't see it". The map no longer zooms out until every space fits: it keeps a
  readable size (at most 1.3 times further away), opens where the lit spaces are, and a finger pushes it anywhere on the track, also while waiting; a button brings it back. A ship dragged to the edge takes the map along.
- **E-235 · 2026-12-23 · Klaus** — **Orbit Burn: the cards' design, and the phone's two tabs.** Klaus: "some better designs. If you can design the cards that we play". Made with Higgsfield (`art/orbit-burn/cards/`, `scripts/orbit-burn-cards.py`): an engine that burns harder
  from 1 to 6, one armoured back, and a turquoise picture for each modifier; numbers and names are written by the game, so they stay sharp. "In all other games, we have two tabs … We don't have that here": the game's page lay over the
  platform's tabs; it now leaves them their place, and the browser check looks for them.
  Klaus: "the highlight should be in the color of the player", on the board and the phone; on the phone the spaces a modifier opens have a dashed edge (they were blue).
- **E-236 · 2026-12-23 · Klaus** — **Orbit Burn: the swapped card goes back into the pile** (changes E-232). Klaus: "it goes back to the stack, and you get another one. Might be the same, might be a different one. And that is optional". So a blocked ship
  loses no card; the pile is shuffled before the draw. The setting stays, off by default. In simulations races stay as long as without it, nobody runs
  out of cards, and the starting places win as before.
  While a space is chosen, the phone hides the cards and gives their room to the map: on a small phone the own ship was out of the picture, with nothing to drag.
- **E-237 · 2026-12-23 · Klaus** — **Orbit Burn: modifiers dealt or picked.** Klaus: "can a player pick a card or not? … if yes, then you should show a selection of the cards and the player picks one. And if no … The player can return a card and gets another one
  back". *Modifier cards* is now None, *Dealt by chance* (default) or *Everybody picks one*. After the grid is drawn everybody settles their card on the phone: a dealt one may be given back once, for another that nobody has ("not an option", always possible); picked ones may be
  the same. The race begins when all are done. The thrusters' setting is called *Out of cards? Fly on, 1 space a round* (Klaus: "What does that actually mean?").
- **E-238 · 2026-12-23 · Klaus** — **Orbit Burn: a background for each track, and frames.** Klaus: "ask Higgsfield also to design, at least for one map, maybe the 4-player map, background", "customize the player boxes to fit the theme … also for the 2 square boxes in the middle, some frame". Broken Moon lies over a shattered moon, Iron Ring in an
  abandoned shipyard, Grave of Titans among dead hulks (the first picture's wedge-shaped cruisers looked like a well-known film's and were replaced). The boxes are metal plates in a bolted frame with a line of light in the player's colour and the ship behind a porthole, the squares screens in
  a console bezel. Originals in `art/orbit-burn/board/`, made ready by `scripts/orbit-burn-board.py`; the track is slightly transparent. The tracks are drawn from scratch; before a public release they are compared with those of older racing games.
- **E-239 · 2026-12-23 · Klaus** — **Orbit Burn: painted tracks.** Klaus: "I like the background, but I don't like the track itself … maybe a little bit irregular", "I'm actually okay to lock in the track design to the background image itself … for each field an extra image … to overlay and color it". Every space is a slab of its own: moon
  rock, deck plating or hull armour, with chipped edges, cracks, rubble and dark gaps instead of lines; worn hazard stripes mark the narrows, worn white paint the grid, turquoise the station, and a wall is a ridge of glowing wreckage. `scripts/orbit-burn-track.py` paints them from the shapes the rules' spaces have (a test compares a fingerprint) and writes
  each slab's outline, which lights up in the player's colour. The pictures for choosing a track are small versions of the same.
- **E-240 · 2026-12-23 · Klaus** — **Orbit Burn: sounds.** Klaus: "Can you do some sounds as well already?" Ten, on the board only and under the table's sound setting: engines that burn as long as the ship flies, each design at its own pitch; metal clacks for cards put
  down and turned over; a soft scanner tone when spaces light up; a surge for a modifier, a scrape when blocked, the station's hose, clamps on the grid, a fly-by over the line, a short fanfare, an engine that dies. Made with Higgsfield (`art/orbit-burn/sounds/`,
  `scripts/orbit-burn-sounds.sh`; packed into one file: one quick load, and tables from before D-448 take 500 files at most); lengths and gains are one table in `assets/sounds.js`. No music and no steady hum.
- **E-241 · 2026-12-23 · Klaus** — **Orbit Burn: no coloured line in the player boxes** (changes E-238). Klaus: "we have the number with the color and the picture of the rocket ship, so we don't need this frame". The box is plain metal; on a player's turn it still glows in
  their colour from outside.
- **E-242 · 2026-12-23 · Klaus** — **Orbit Burn: is it balanced for four with modifiers dealt?** Klaus: "an analysis for 4 players with assigned card options … the best strength we have … see if it's balanced". 180,000 races on Broken Moon, all ships the strongest AI player found
  (`STRONG` in `scripts/orbit-burn-sim.ts`, `npm run sim:orbit-burn -- 3000 dealt`), a fair share being 25 %. *Modifiers:* over three laps between 23 % (Emergency Brake) and 27.5 % (Hyper Jump), over four 23–27 %, over two 20–29 % (Extra Tank best, Emergency Brake and Shield weakest); the same
  clockwise and counterclockwise. *Giving a weak card back* gains less than one point: a choice, not a must. *Places on the grid* matter more: over three laps 27/29/24/20 %, over two 30/32/23/15 %; the grid is drawn by chance, so nobody is at a lasting disadvantage. `STRONG` wins 27.4 % against three
  of today's Normal: Normal is close to the best this way of thinking gives.
- **E-243 · 2026-12-23 · Klaus** — **Orbit Burn's phone: modifiers in a list, brighter ships, co-leaders.** Klaus: "a list of all modifiers with a little text behind it that you can scroll … you tap the card and then you confirm once"; its order is random on every phone and in every race. The ships to choose
  from stand on black and are brighter ("this is a little bit too little"). When several ships are level at the front, each phone says *You co-lead* instead of *You lead*.
  A swapped card shows on the phone as a card given and a card got, turning over, also when it is the same number again ("nothing happened apparently"); the board's last moves say that a card was swapped, not which: hands are secret.
  The *Fly* button on the map is half transparent and as wide as the map; it makes room only while the button that brings the map back is there.
  A card can also be dragged onto the strip with *Swap* ("I also would like to drag the card on the swap button").
- **E-244 · 2026-12-23 · Klaus** — **Orbit Burn: a played modifier is shown.** Klaus used Gravity Well and saw no effect: "we should have the card play and very clearly show … it should say to whom this card is applied". The board shows the card with its picture over the left square, who plays it, on whom, and what it does, for five
  seconds or until it is tapped; then the race goes on. Gravity Well is shown before anybody moves, with a beam between the two ships (and whether a shield holds), and the pulled player's phone says so; the others when their ship flies, the spare tank when it opens. The spaces to choose from are greyer and more see-through
  ("I would like to reduce the brightness and saturation"). How to play says who moves first: whoever is ahead, even by half a space; the inside lane only when level.
  In the last moves a modifier has a line of its own, with the ship it hit: "Gravity Well on Ida: −1 space", or "shield holds" (Klaus: "it doesn't say who was impacted").
  The phone keeps showing the card that was played, and how far it takes the ship, until the ship has flown ("I can't see anymore on the phone which move I made"); the map gives the room.
  At the end the board and the phone say when the race is over because only one ship was left on the track; Klaus took that end for a punishment for entering the station twice, which is allowed (a test holds it).
- **E-245 · 2026-12-23 · Klaus** — **Orbit Burn: questions and answers.** Klaus: "we can begin a FAQ for the game … for questions like this". It stands at the end of the rules, where the phones show it, until the game has a page on the website; questions from the test games go there.
- **E-246 · 2026-12-23 · Klaus** — **Orbit Burn: the start push.** Klaus: "Try helping the back", then "let's do it". On the grid the inside lane of the front row moves first and the last ship last, when the good spaces are taken. From four ships on the last ship of the grid flies two spaces further in the first round, the last but one a single
  space; with two or three ships the start is fair without it. It comes by itself; the phone says so before the card is chosen, the log with the move. Wins by place on the grid in simulated races over three laps, without and with it: 4 ships 29/28/24/19 → 25/26/25/25 %, 5 ships 21/25/25/16/13 → 20/25/20/18/17, 6 ships
  21/22/20/16/11/10 → 20/20/20/15/12/14, 7 and 8 ships a little fairer. Tried and dropped: the outside lane first in the first round or always (then the inside loses), lanes started one row back, a push for one ship only.
- **E-247 · 2026-12-23 · Klaus** — **Orbit Burn: lines between the spaces.** Klaus: "a special function … that would overlay with lines, maybe white lines, how the different tiles are connected", because a change of lane looks like two moves at times. *Lines between the spaces* in the developer settings (games-service D-459; behind the gear on tables without it; off by
  default, for the board and all phones; "more a debug thing", so the rules for players don't name it) draws every way from a space to the next, taken from the rules' tracks (`assets/tracks/links.js`, a test compares it): one line is one space.
- **E-248 · 2026-12-23 · Klaus** — **Orbit Burn: one step looks like one step.** With the lines on, Klaus found changes of lane that "look like two moves"; nearly a third of them did, because the outside lanes of a bend had more spaces and a change of lane went to whichever lay nearest the end of the own one. "The
  visual should be the determining factor." His rule: lanes side by side have the same number of spaces, unless a wall parts them; "if you have a wall, you can have the outside more than the inside". So all three tracks are drawn anew: a change of lane is always the space diagonally ahead, the walls run along a whole stretch
  with one space more outside (before, they had little use), and the laps stay 23, 28 and 34 spaces. A test looks at every connection on the painted picture: its angle, its length against the step straight on, other slabs and walls (`scripts/orbit-burn-links.ts`).
- **E-249 · 2026-12-23 · Klaus** — **Orbit Burn: the winners are those of a round.** Klaus: "the winner should be determined after all cards of the round are played … it might be multiple who are through the finish line in the same round. So then we have multiple winners." Whoever crosses the line in the same round shares the place, and each gets its
  full points (two first are followed by a third); over several races the points add up. Moving first in the last round no longer decides a race.
- **E-250 · 2026-12-23 · Klaus** — **Orbit Burn: a modifier can be taken back.** Klaus: "I would like to also have an unuse, so take it back". Until the card is flown the button reads *Don't use* and the strip is lit; before, it said *In use* and hid that a tap undid it. After flying, *Take the card back* returns both while others still choose.
- **E-251 · 2026-12-23 · Klaus** — **Orbit Burn: every modifier explained with a drawing.** Klaus: "we need to have in the rules good explanation about the cards with maybe a picture … what if there is none? What happens?" The rules say for each modifier when it is used, what it does and what happens when it finds nothing to work on (it is kept; "a good
  solution"), with small drawings made by `scripts/orbit-burn-help.ts`; one picture for each way to use them.
- **E-252 · 2026-12-23 · Klaus** — **Orbit Burn: Iron Ring stays wide after the start.** Klaus: "you begin immediately narrow from 4 lanes to 2, so there will be congestion … maybe we should change the maps to narrow later". It goes from four lanes to four, then three with a wall, then the narrows (it was 4, 2, 3 with a wall, 1). With six ships and the start push the places on the grid win 18/15/15/16/19/17 %
  of the races (a shared win counts as a share) instead of 26/21/18/13/11/11; with three lanes after the start it was 20/19/19/13/15/14.
- **E-253 · 2026-12-23 · Claude** — **Copper Pipes: when the board goes, everything it had pending is cancelled.** A game ended or
  closed while a tube of the instruments (E-107) glided to its new value raised "Cannot read properties of null (reading
  'querySelectorAll')" on the board, once in CI: `destroy()` stopped only the gauge's frame, and the glide's next frame jumped to
  its end and drew it in a root the platform had already emptied. The steps of a move, the steam, the light show and the puffs
  ran on as well, mostly unseen. All timers and frames of the board now go through two functions, and `destroy()` cancels
  what is pending and answers an open `whenIdle`; there are no guards against missing elements.
  *Checked:* `copper_pipes_instruments.py` takes the board away in the middle of each animation and lets nothing scheduled run
  after that, then ends three real games during a glide (`--teardown` runs only this); it fails on the board as it was.
- **E-254 · 2026-12-23 · Klaus** — **Orbit Burn: desktop pictures.** Klaus: "Create a few desktop images for the Orbit game … 3-dimensional pictures", then "we pick 1, 2, 4 as release. We can keep the other two in reserve in the Orbit folder". Three are among games-service's desktop images (its D-460);
  the others, Grave of Titans, the gas giant and the finish gate, wait in `art/orbit-burn/desktop/`. Made with Higgsfield from `art/orbit-burn/all-ships.webp`, all ships in players' colours on one sheet.
- **E-255 · 2026-12-23 · Klaus** — **Orbit Burn: a tenth modifier, Early Ignition.** Klaus: "if you play it, then next round you are moving first, regardless of your position", and with several "those who come first in the normal order would go first". It goes with a movement card and is spent when that ship flies; blocked, it is kept
  like the others. Only the order of moving changes: the leader stays the leader for the 6 and for Gravity Well. The board and the phone tell everybody before the next cards are chosen, as they can plan for it. With the strongest AI players it wins 23 % of the races with four ships (25 is fair),
  17 with six (17) and 13 with eight (13); it pays right after the start and in a crowd, and hardly anything once the ships are spread out, because those ahead stand in the way until they move. The AI players use it that way.
- **E-256 · 2026-12-23 · Klaus** — **Orbit Burn: an eleventh modifier, Computer Reset.** Klaus: "Computer reset that would exchange all three cards that you have". The hand goes back into the pile and as many others are drawn, so no card and no range is lost (System Reboot throws its one card away for good); the old cards come back
  at once only when the pile is too short. Before choosing, once a race; the phone shows what was given and got, the board only that all cards were swapped. Dealt among the strongest AI players it wins 21 % with four ships (25 is fair), 13 with six (17) and 13 with eight (13).
- **E-257 · 2026-12-24 · Klaus** — **Orbit Burn: the winner of several races is announced.** Klaus: "When we have multiple rounds, and so accumulation of points from the game, we want to have a winner announcement, similar to previous games … and we want to be able to replay it … a button next to the lap round". Four seconds after the last
  race's result the board announces in the middle who won, with the ship, and everybody's points race by race; it closes at a tap or after 25 seconds, and *Show the winner* beside round, lap and race shows it again. The phones say who won all the races together. With one race the squares say it as before.
- **E-258 · 2026-12-24 · Claude, at Klaus's request** — **Orbit Burn: nine modifiers instead of eleven, and evenly strong.** Klaus: "do a lot of simulations now to figure out the fairness and to see which cards are overpowered and underpowered. Maybe we can remove a few. We have maybe too many." More than 200,000 races with 3 to 8 ships, all tracks and directions, every ship the
  strongest AI player with another card; 100 is a fair share of the wins. Before: Deflector Shield 112 (135 with eight ships), Hyper Jump 107, Slipstream 104, Emergency Brake 102, Sidestep 101, Early Ignition 99, Gravity Well 98, System Reboot 98, Extra Tank 97, Afterburner 95, Computer Reset 86; and a player that tries every card by playing the
  race out many times won 32 % with Hyper Jump and 30 % with the shield (25 is fair).
  *Left out:* **Afterburner** (one space more: Slipstream and Sidestep do that and more) and **System Reboot** (Computer Reset is the same idea). Their pictures stay in `art/orbit-burn/cards/`. Nine is also the least: eight ships are dealt different ones, and one has to be left for giving a card back.
  *Changed:* a jump of **Hyper Jump** costs one space; the **Deflector Shield** pushes a blocked ship on by two spaces at most (it was as far as there was room; it still holds off Gravity Well all race); **Computer Reset** throws the lowest old card away for good instead of putting it back.
  *After:* 95 Gravity Well, 92 Hyper Jump, 101 Sidestep, 96 Extra Tank, 103 Shield, 102 Slipstream, 104 Emergency Brake, 103 Early Ignition, 105 Computer Reset (± 1.6). In the hands of the player that tries everything all nine win between 24 and 30 % with four ships, Hyper Jump and the shield still the best: they reward skill. Tried and dropped:
  a shield that does not hold off Gravity Well, and a reset that throws all three cards away (wins 128).
- **E-259 · 2026-12-24 · Claude, at Klaus's request** — **Orbit Burn: a fairer start with five ships and more** (changes E-246; the same request as E-258). The start push goes further forward the more ships there are: from the last on the grid, 2, 1 with four ships as before; 1, 1 with five; 2, 1, 1 with six; 2, 1, 1, 1 with seven; 2, 2, 1, 1, 1 with eight. With two or three there is none.
  Grave of Titans has four lanes beside the station instead of three: flown counterclockwise it began with a jam that gave the front row most of the wins. How far the places on the grid lie from a fair share (standard deviation, 100 = fair) with eight ships: clockwise 18 → 10, counterclockwise 36 → 10; seven ships 14 → 9.
- **E-260 · 2026-12-24 · Klaus** — **Orbit Burn: a smaller start push on a larger track, and the starting conditions on the board** (changes E-259). 264,000 races without modifiers on every track, in both directions, with every number of ships: fair, but with four ships on Iron Ring or Grave of Titans the last of the grid won 126–141 (100 = fair) because the
  push for the narrow start of Broken Moon is too much there. Four ships on a larger track: +1 for the last only (108–123); six on Grave of Titans: +1 for the last two (91–107, was 113–128). Klaus: "Yes, let's add that, but make sure that there is information about what's the starting conditions for each game": the right square lists track, direction,
  laps, cards, refueling, modifiers, house rules and who gets which push before the first move, and keeps the list below the last moves; the players' boxes show their push in the first round, and the phone says place and push while the modifier is chosen.
- **E-261 · 2026-12-24 · Klaus** — **Orbit Burn: comments from a game with four players.** After a blocked round the board only said "Klaus is choosing a card"; Klaus: "I would like to clarify Klaus is choosing a card because of blocking". It now says "Klaus was blocked and is choosing a card again", names the blocked ones while several still choose, and the phone says "You were
  blocked: choose again".
  "There should also be an option not to exchange a card when I was blocked": it was enough to fly a card, but nothing said so. The offer has *Keep* beside *Swap*, which puts it away.
  "I don't think you should be able to change your ship during the flight … when you tap your own ship on the phone, the ship position should highlight on the board": another ship can be taken until the first move of a race (this changes E-231); after that a tap on the ship, in the row at the top or on the phone's map, lets rings close in on it on the board for three seconds
  (a live gesture: no rules run, nothing is logged).
  "If there's a wall, can I jump the wall? I think yes" (Sidestep): it could not; now it is the only way over a red wall. In 13,500 simulated races its share of the wins goes from 101 to 105 (100 = fair), the other modifiers stay where they were.
  "I would like to be able to pre-select … when it's your turn, it always shows then fly": while the ships move, a tap chooses the card for the next round; it stays chosen when the own ship flies and a card is drawn, and *Fly* appears when the round begins. A 6 is let go when its player leads by then.
- **E-262 · 2026-12-24 · Klaus** — **Orbit Burn: modifiers may be replenished.** Klaus: "One more optional game feature. This should be per default off … when you use a card during the game and it goes away, you randomly get a new one. So it means you always have one card". The setting *Modifier used? Get a new one* (off) gives another one when the round is over, so that the board
  still shows the one that was played: by chance from all others, whoever else has it, but not the same again and no Extra Tank for a ship that has refueled. The starting conditions say *replenished* or *one use*.
  "There should be a kind of animation on the phone … that one card goes away and another card comes in": the used card flies off, the next one comes in face down, turns over and says what it does. No animation on the board ("we don't need to show it … because everyone has always a card"); the player's box shows the modifier used last instead of a card's back, or nothing before the first ("We always show the previously used card or no card at all").
- **E-263 · 2026-12-24 · Klaus** — **Orbit Burn: the next card is chosen by a push as well.** Klaus: "When pre-selecting the move card on the phone, I also want to use drag and drop, not only tap". While the ships move, a card pushed up slides back and stays chosen; *Fly* appears when the round begins. The result on the board
  ("… Only Ida was left on the track") is no longer cut off: at the end the square leaves out round and lap ("I don't think we need to show the round and the lap, but 3 of 3 can remain"), and *Show the winner* stays inside the frame.
  "On the icon itself only, I want to tap it and then a window comes up and explains what it actually does": a tap on the modifier's picture, in the strip or before the race, opens a window with a longer text, when it is used, and its drawing from the rules alone (`assets/about.js`, made by `scripts/orbit-burn-help.ts`).
  Sidestep is also offered with a 1 (it was held back like the Emergency Brake, by mistake).
- **E-264 · 2026-12-24 · Klaus** — **Orbit Burn: the winner and Awards & Results belong to the scene.** Klaus: "There are two panels, show the winner, and another one is awards and results … they should also fit into the scene, and you need to redesign those". The winner of several races stands at the finish gate, whose picture was made with Higgsfield from the desktop picture without
  ships: the winners' ships come through it, the points race by race are beside it. *Awards & Results* is the platform's window; while the game's last screen is on the board, `board.css` gives it the bezel, steel and amber of the board, portholes for the awards' icons, and turns its button into a bolted metal plate ("take care of the awards and results button itself"); *Show the winner* matches. That uses the platform's colour variables and class names and changes neither
  its layout nor any other game (`body:has(.ob-root)`).
- **E-265 · 2026-12-24 · Klaus** — **Last Card, Liar's Dice and Mexican Train leave this repository** for [minor-games](https://github.com/klaushofrichter/minor-games) (its M-001): "they are not that great and may not be played very often". They live on there unchanged, with their tests, browser
  checks and tools. The order was minor-games first: Klaus confirmed that every table has it ("Every table has it"), so no table is without the games. Decisions about them stay in this log. The tests that used Liar's Dice as their example use Chess, Backgammon or Skat now.
- **E-266 · 2026-12-24 · Klaus** — **Orbit Burn is on every table.** Klaus: "Make Orbit Burn public", after playing it on his table and with its two videos ready. The manifest's `test: true` goes, and the working title stays as the name. It is not featured.
- **E-267 · 2026-12-24 · Klaus** — **Lights On: a card is thrown away by dragging it below the hand.** Klaus: "when I want to throw something away, I want to drag it maybe underneath the list of the cards I have and then show directly the confirmation". While a card is dragged, the strip under the hand reads *Throw away* and lights up under the finger;
  a card dropped there goes back into the hand and the phone asks *Throw it away* or *Keep it* at once. It works for every card, also a line while the fuse is blown. Tapping the card and the board's bin stay.
- **E-268 · 2026-12-24 · Klaus** — **Lights On: the crew's AI players build a way round.** Klaus, after a game with six players: "suddenly everyone threw away cards … I just can't believe that there is no card left that would fit", then "Teach them detours". The table's log proved him right: at 7 of 8 lights the crew threw away six corners, exactly enough for a zigzag to the Station,
  because a corner brought no district nearer by the shortest way. Now, before a crew member at Hard throws a card away, it looks for the cheapest way with the bends counted, where kinds it doesn't hold cost double (`ways`, `detour`), and lays the line that shortens it. Once the deck is empty they cost four times as much, and the way round also comes before a line that shortens none. In that game the crew now wins.
  *Hard only (Claude):* 2,000 rounds at every number of players: with it a Hard crew wins 45 to 53 % against Hard stargazers, as fair as before (45 to 55 %). With Normal players it tipped the balance (5 and 6 players: 58 and 57 % instead of 52), so Normal plays as it did, and the study of E-229 stands for it.
  `node scripts/lights-on-log.ts <log>` lists what was thrown away in a table's game and what would have had a place.
- **E-269 · 2026-12-24 · Klaus** — **Orbit Burn: the ships differ only in their looks, and the questions and answers say so.** Klaus: "we should say in the FAQ that the ships have no different qualities, and it's just for optics".
- **E-270 · 2026-12-24 · Klaus** — **Lights On: a card that can't do anything says so.** Klaus, with a telescope after the faulty district was found: "the text then is kind of misleading … it doesn't tell me that I can't use it". An action card with nothing to do (a telescope once everybody knows the faulty district, a new fuse when none is blown, a blown fuse when all others are,
  a cable cutter before the first line) says why, on the board and on the phone, and its button throws it away. A telescope over a district that had light already says that this one works.
- **E-271 · 2026-12-24 · Klaus** — **Orbit Burn's rules show every card.** Klaus: "we should have pictures of all the cards that we play and explain them with the card picture … And also explain the options that you have for play without cards or with one card that is used or with replenish". The six movement cards in one picture, each of the nine modifiers beside its text, and a table with
  the three ways to play: without, one each, always one. The pictures are made from the game's own (`scripts/orbit-burn-cards.py`), so they look as in the game. They are in the rules on the phone and on the game's page on the website. The little drawings of how a ship moves stand in each card's row now, not above the table (Klaus: "this was useful … keep them displayed").
- **E-272 · 2026-12-24 · Klaus** — **Orbit Burn: with replenished modifiers the Extra Tank opens at the next pass of the station.** Klaus: "it only goes away … in the last round. So if you have a 5-round game, you need to stick with the card for 4 rounds … if there's a replenish on and you pass the refueling for the first time with that card, then it immediately activates and you get a new one".
  Without *Modifier used? Get a new one* it opens at the last chance, as before. The phone's texts say which applies. No simulation study of this mode: "too many variations and too fuzzy. But it's actually fun to play" (Klaus).
- **E-273 · 2026-12-24 · Klaus** — **A study of Orbit Burn's AI pilots and modifiers.** Klaus: "Let's prepare the statistics analysis for Orbit burn for Tuesday". `scripts/orbit-burn-study.ts`: 280,000 races, 20,000 for each number of ships and question, on the track the table takes for them, both directions, three laps, every ship dealt another modifier for one use (not replenished, as Klaus asked in E-272);
  its picture by `scripts/orbit-burn-study-picture.py`, the write-up in `docs/orbit-burn-ai.md`.
- **E-274 · 2026-12-24 · Klaus** — **Orbit Burn: another start push with seven and eight ships** (changes E-259). The study showed the fourth place on the grid winning too often (100 is an even share): 120 with seven ships and 130 with eight, where the last place had 73. From the last ship forward the push is now 2, 1, 1 with seven ships and 3, 2, 2, 1 with eight.
- **E-275 · 2026-12-24 · Klaus** — **Orbit Burn: an Emergency Brake with a 1 makes the ship stand still.** Klaus: "When I have a move one and I do emergency break, do I stand still? I think the answer is yes"; until now the brake was not offered with a 1. Card and brake are spent. On the phone it is a button of its own, *Stand still*, since a tap on one's own ship would do it by accident.
- **E-276 · 2026-12-25 · Klaus** — **Orbit Burn: the buttons under "Your modifier" stay where they are.** On a small phone Hyper Jump's three lines ran under *Keep it*. Klaus: "keep it and give it back … stay where it is … and make the
  section above scrollable. That would be better than changing the text." The card and its words scroll when they have no room; the two buttons stand at the bottom.
- **E-277 · 2026-12-25 · Klaus** — **Orbit Burn's texts say which kind of card.** Klaus: "choose a card" may mean the modifier, too; "it should say something, choose your move on your phone". The board and the phones say so. After being
  blocked it is "Swap a movement card?" ("so that people don't think they can swap the option card"), and the modifiers' texts name movement cards too. In the list of moves the scroll bar moved toward the frame and the numbers keep a distance from it ("there's not enough room, I think").
- **E-278 · 2026-12-25 · Klaus** — **Orbit Burn: a ship may be dragged on the board to a space only its modifier reaches.** Klaus: "the optional thing only because of the card should not be shown on the board, but if I drag it there, it should be available. Otherwise, I
  need to do it on the phone"; not only with the Emergency Brake. The board lights what the card alone reaches, as before; let go on another space, the rules try it with the modifier (brake, sidestep, a blocked ship's shield). If neither reaches it, the ship goes to the lit space beside it, or back.
- **E-279 · 2026-12-25 · Klaus** — **Orbit Burn: replenished modifiers are the default.** *Modifier used? Get a new one* is on in a new game: "I actually like this replenish the card right away … It's a fun game". A table that has played keeps its own choice.
- **E-280 · 2026-12-25 · Klaus** — **Lights On: Santa Claus comes on December 25 as often as on the 24th** (changes E-226): "two days with higher probability".
- **E-281 · 2026-12-26 · Klaus** — **Skat plays with the platform's card library** (games-service D-469, D-481). Klaus: "it should use the library now", with the same card faces as before, "just limited amount": the Berlin and the English pattern, both backs, and the suit colours classic or tournament. What a table has chosen stays.
  - The cards look a little different, as the library draws them: larger signs in the corners, a larger ace, round corners, the figures in a somewhat smaller frame.
  - Skat's own pictures (4.2 MB) and `scripts/skat-cards.py` are gone. The unmerged plan of a third design with 32 pictures of its own is superseded: Hold'em's Classic is in the library and would be one word here.
  - Skat needs a table with games-service 2026.12.25.1 or newer now, and 2026.12.26.1 for the tournament's colours.
- **E-282 · 2026-12-26 · Klaus** — **Mahjong's winning panel is in the style of the background.** Klaus: "when we show the 'winning panel', I would like to make that in the theme of the background that is used for the game at that time."
  - *Both games:* the four-player result (a win, a draw, the final standings) and the solo game's "Cleared!" note.
  - *Implementation (Claude):* each is made of the background's own picture, a shade darker or paler so the words read, with its frame: Jade felt in the carved rosewood, Lantern night with a glowing red edge and plum blossom, Bamboo mat bound in cane with a leaf, Red lacquer in the gold dragon border, Ink mountains as a sheet of the paper, Plain as frosted glass. The Next hand button and the colours of won and lost points fit each. No new pictures. It is style only (`board.css`, by the root's `data-background`, as E-187's Lobby button), so Random's picture and a change in the gear or on a phone count at once, on remote boards too.
- **E-283 · 2026-12-26 · Klaus** — **Mahjong solo: every note and the status bar are in the style of the background.** Klaus: "did we also customize the single player panels?", then "Style the solo panels". E-282 had styled only "Cleared!". The other notes (given up, no free pair, no way through), the status bar and the music's note are now of the same material, but plainer, without the frame, so "Cleared!" still stands out; "No win possible" has a warning colour that reads on each. Style only, as E-282.
- **E-284 · 2026-12-27 · Klaus** — **Leeward: chart a warm sea, tile by tile.** Klaus: "move it to public. It's okay." An original tile-laying game for 2 to 5 players, developed on its own since 26 December and tested by Klaus in whole games with two, four and five players. Its tiles, rules, names, texts, pictures and sounds are its own.
  - *The game.* Lay a tile so that its sides match, and perhaps plant a flag on it: islands and bridges pay when they are finished, lighthouses for the tiles they see, fishing grounds at the end for the lighthouses and shoals in them. In the code the parts keep their first names: town, road, tower, meadow, orchard, river.
  - *A map without a fixed size* (`assets/fit.js`, `mapview.js`): the tiles shrink in steps, then the map scrolls, seen by one camera. Players turn it with the round arrows, for the board and the phones; the corner arrows turn only the panels and the writing.
  - *One picture* (`paint.js`): each laid tile is painted from what lies on it and round it, in a worker. On the board the water, palms, fish, boats and rare visitors move (`life.js`, WebGL), and it does less by itself on a slow computer; phones show a still picture. Mist lies where nobody has been.
  - *The story* lists every flag and payment, and a tap shows the place with its flags again; a tap on a laid tile tells what it is; at the end a tap on a player shows where all of their points came from.
  - *The end:* the sea fills up round the land, open water goes on beyond, and the winner is shown.
  - *Measured* (AI players): islands 30 to 35% of the points, bridges 24 to 28%, lighthouses 17 to 25%, fishing grounds 18 to 21%; the turn order is fair within the error at 2, 3 and 5 players, with four the last one has perhaps two points more; three or four players is best, six would leave 13 tiles each (`docs/leeward-players.md`). Every player lays equally many tiles.
  - *AI players* at two strengths and in six styles that lean but don't win more. Fourteen awards.
  - *Pictures and sounds* were generated for this game with Higgsfield; the tiles' pictures are painted by the game itself (`scripts/leeward-tile-pictures.py`, `leeward-rules-pictures.py`).
- **E-285 · 2026-12-27 · Klaus** — **Leeward after the first game on the real table.** Klaus played with four AI players and asked for:
  - *Lighthouses:* "Take flag back" raised questions three times. It is **Cash in lighthouse** now, with the next letters after those for planting, on the buttons and at the lighthouses, in the player's colour. A held lighthouse wears a ring in that colour, as its flag looked as if it stood on the island beside it. With nothing to plant, the button says *Go on*.
  - *A long press* on such a button only shows the place, for a lighthouse with "+2" on each tile it sees; letting go does nothing.
  - *A tap on a name* in the points shows that player's flags and what each holds, on the phone only there, on a larger small map where a flag can be tapped. The phone ranks the players as the board does.
  - *Rounds:* the board and the phones count them, and the story has a line between them, a stronger one before the last count, and what everybody got there.
  - *The end:* the land that is added round the map ran out of the board ("it's now bigger than the screen"). It stays nearer now, and the picture is fitted with it. A tap on such a tile says that it is uncharted and counts for nobody.
  - *The sign* of a tapped tile keeps clear of the players' boxes and panels, and lies over them where it can't.
  - *More that lives:* nine kinds of birds, two of them in a V, nine kinds of fish in the shoals, jellyfish, an octopus and more, no more often than before; two very rare guests on charted water only, at the end anywhere. They are not mentioned in the rules or on the website.
- **E-286 · 2026-12-27 · Klaus** — **Leeward: where the two large guests come up, and one swipe for both** (changes E-285). After seeing them on the table Klaus asked for:
  - *Water only:* the submarine came up over a bridge, "which didn't look good". It now needs two tiles side by side that show nothing but water (the current is water, too), both on the screen, and goes straight from the middle of one to the middle of the other. The kraken stays in the middle of one such tile. Places without a flag, then those without fish, come first. Once the game is over the open sea round the land counts as water, too.
  - *One swipe:* only from the tile counter to the ranking, "and we cycle through", so that more can follow; the next one in turn, and who has no place at the moment is passed over (`SURPRISES` in `assets/guests.js`). A swipe while one is there calls the next as soon as it has gone, and it may end a little beside the ranking.
  - *Birds* come out of the mist shortly before the land and are gone soon after it, instead of flying on over the uncharted map; they always cross a tile that is on the screen.
- **E-287 · 2026-12-27 · Klaus** — **Leeward: a third large guest, the monster of Loch Ness.** Klaus: "I have another Easter egg". It is the third in turn of the swipe (E-286) and as rare by chance as the others: one hump, then three, then a long neck that looks round; it swims on over two tiles that are water only, and hump after hump goes under. The pictures are our own. Like the others it is not mentioned in the rules or on the website.
- **E-288 · 2026-12-27 · Klaus** — **Leeward: a pirate ship and a giant sea lizard**, the fourth and fifth in turn of the swipe (E-286), on two tiles that are water only like the others, and not mentioned in the rules or on the website.
  - *The pirate ship*, "obviously not underwater, so it must come out of the fog and disappear somehow again": a bank of fog rolls in, the ship sails out of it, fires a salute to both sides and is gone in the next bank. Its cannon is a sound made by calculation, not a recording.
  - *The sea lizard* (Claude): Klaus asked for "a Godzilla type of thing" that swims under water. Godzilla belongs to its studio, so this is a creature of our own, after the marine iguana: a dark shape, then all of it for one roar.
- **E-289 · 2026-12-27 · Klaus** — **Leeward: a flying saucer out of the whirlpool**, the sixth in turn of the swipe (E-286). Klaus thought of the German serial of 1966 whose ship starts from the bottom of the sea, and wanted "the theme music or similar" and the ship in silver. Ship and music are that studio's and that composer's, so both are our own here: another saucer (three fins, a teal ring with lamps, a glass dome) and a short swinging piece made for this, with a new melody.
  - The whirlpool opens for six seconds, the saucer rises as the band comes in, hangs in the air with its lamps running round, and is off into the mist on the last beat at 13 seconds. The sound therefore plays at its exact speed, unlike the others.
  - It uses the whirlpool of the current where that is laid and on the screen, else a tile that is water only.
- **E-290 · 2026-12-27 · Klaus** — **Leeward: a countdown before the saucer, and a launch** (changes E-289). Klaus wanted a countdown "while the water swirls", faded in, and a launch sound "when it appears and flies away", faded out. A voice counts down from five in German as through a ship's loudspeaker while the whirlpool opens (0 to 8 s), a robot on one pitch ("the voice needs to be robotic"), at first hardly to be heard and louder up to zero; then the engines come up with the band of the music as the saucer rises (8.4 s), and it leaps away at 15.4 s, the sound fading with it. The whole takes two seconds longer than before. The voice is a speech program's, the engines are calculated; nothing is taken from a film or serial.
- **E-291 · 2026-12-27 · Klaus** — **Leeward: the submarine's periscope has a light.** Klaus: "a light beam similar to the lighthouses that rotates a bit to say, okay, the periscope comes out and it looks left and right and then it moves on". A short beam goes where the periscope looks and is out before it dives. It looks round two seconds longer than before.
- **E-292 · 2026-12-27 · Klaus** — **Leeward: a tap on a large guest says who it is.** Klaus: "when someone is actually tapping on the tile where the Easter egg is, could be 2 tiles, there can be a little explanation". The sign of a tapped tile (E-285) then shows the guest's picture, its name and one or two sentences instead of the tile's places, for nine seconds or until a tap. The rules and the website still don't mention them.
- **E-293 · 2026-12-27 · Klaus** — **Leeward: a magnifier beside the arrows that turn the map.** Klaus: "when I tap it once, it changes to the maximum resolution on the board. And then I obviously have the minimap … when I tap it again, it goes to the optimum … When we are already on the maximum resolution, there should be no button for that." It looks at the tile being laid, or the last one, and stays so close while the game goes on until it is tapped again; at the end the whole land shows as always. It is each board's own: a remote board looks closer for itself.
- **E-294 · 2026-12-27 · Klaus** — **Leeward: a tap on a player's name box shows their flags, too**, as one in the list of points does (E-285): "I want to have the same when you tap on the name box for this player. I think after 10 seconds it could auto disable." During the game it goes out by itself after ten seconds, from the box and from the list; at the end it stays until a tap, since there is more to read. The phones stay as they are: there one goes on from the flags to the small map.
- **E-295 · 2026-12-27 · Klaus** — **Leeward: the signs of the large guests fade in and out**, a second each, with eight seconds between to read them (E-292): "not abruptly disappear". The signs of tiles stay quick: one taps them one after another.
- **E-296 · 2026-12-27 · Klaus** — **Leeward: a tap on the tile to be laid says what it is.** Klaus: "When I tap on the tile that I'm supposed to lay, when it's in the upper left corner, I would like to see a window for a few seconds that explains what this tile is." A sign beside it names each part with what it pays, and how many such tiles there are; it goes after eight seconds or at a tap. A finger that moves still takes the tile. On the phones the same, for the tile there.
- **E-297 · 2026-12-27 · Claude** — **Five corrections from a review of the whole repository**, each with a test.
  - *Leeward, signs and buttons on the players' boxes:* the board had two functions of one name, so the places to keep clear of (E-285) never reached the signs and the buttons, and opening a sign took away a tile lying beside the map. They have names of their own now.
  - *Leeward, a name after an exchange:* taking a laid tile up again brought back the name of the player who had sat there before.
  - *Leeward, flags and signs:* a sign opened while a player's flags were shown left that player marked, and the flags' ten seconds then put out the sign's light.
  - *Lights On, the phone at the end of a round* showed `${g.win}` instead of the points. A test now looks for such unfilled places in every game.
  - *Orbit Burn:* a race in which every ship dropped out with nothing named everybody as winner; now nobody wins.
  - *Left for Klaus:* Skat's and Mahjong's deals follow from the seed alone, and every phone knows the seed during the game (E-056: "the same seed deals the same cards"). Somebody who changes their phone's page could work out the other hands.
- **E-298 · 2026-12-27 · Claude** — **A tidying of the whole repository; nothing a player sees changes.**
  - *Leeward's large guests are one table* (`LARGE` in `assets/guests.js`): how long each stays, how it is drawn, its sounds and its sign. A further guest is one entry there and its drawing; the sea, the sounds and the signs read the table. The signs (tile, guest, tile in hand) are raised by one function.
  - *Leeward:* the pile is shuffled by the SDK's `shuffle` (the same order as before); the sea is drawn once a frame while the map moves, not twice; unused parts are gone (options and answers of the sea, two style rules, an export); the hand's short way round is one function for board and phone.
  - *Orbit Burn:* the phone's hand settles on one timer, which ends with the page; the arrowhead of the station's ways is defined once.
  - *Skat, Chess:* code nobody called is gone.
  - *Browser checks:* a check that changes a page's code fails when the code to change is no longer there (`patched` in `scripts/e2e/leeward.py`).
  - *Left as it is:* the studies' own random numbers (Orbit Burn), because their published figures would change; the AI players' outlook, because their choices must stay the same and nobody waits for them; splitting the long check of the living sea, and waits in place of fixed pauses in the checks, because both risk new failures for little gain.
- **E-299 · 2026-12-27 · Klaus** — **Skat and Mahjong: the seed stays in sight during the game** (the question left in E-297). Klaus: "No need to hide the seed". These are games among friends at one table; that a phone's changed page could work out the other hands from it is accepted.
- **E-300 · 2026-12-28 · Klaus** — **Leeward: the buttons on the board take two lines where one is too long, and always stay whole on the board.** Klaus, with pictures from the east and the west side, where seven places to choose from, "No flag" and "Move the tile" were cut off: "we need to make it a 2-line bar", and "make sure that the bar is completely visible inside of the playing field". Seen from east or west the board is 1080 px wide: a bar that is wider folds into as few lines as it needs, about equally long (`foldWidth`). It folds and finds its place again whenever its size changes, and wherever its tile goes it is held inside the board's edge.
- **E-301 · 2026-12-28 · Klaus** — **Leeward: five notes from the table.**
  - *Buttons moved aside* come back to their tile when the board or the map turns: turned back to the south they stood "awkwardly in the lower left corner". Klaus: "keep the position relative to the tile that this bar belongs to".
  - *The market* has a new picture: a sandy place with four coloured cloths, not round, since the ring of stalls "looks like a lighthouse". It is a little larger (`scripts/leeward-market.py` puts it into the atlas).
  - *The sign of the tile in hand* follows a swap, on the board and the phone: "update the text and reset the timer".
  - *The large guests* come more often, "2 to 3 per game" (changes E-285): they have a clock of their own (`largeClock`), the first 8 to 12 minutes into a game and then one every 12 to 16, in turn; before it was 2 of 100 visitors, one in about four games. Without water for them they wait. The swipe stays.
  - The fifth, the running game's name in the title of its settings, is the platform's (games-service D-504).
- **E-302 · 2026-12-28 · Klaus** — **Lights On: no Turn button on the phone while one's fuse is blown.** Klaus: "I still get the option to 'turn it', which should be disabled or not shown, because it is irrelevant." No line can be laid then, so with a line card chosen the phone shows only *Throw away* and the grey *Lay it*. After the repair *Turn* is there again.
- **E-303 · 2026-12-28 · Klaus** — **Leeward: after the game one sees where the real map ended.** Klaus tapped a lighthouse in the finished sea: "why is the shape like this? If it shows how many points we would have gotten, then it might be larger to the right as well". A lighthouse sees as far as tiles were laid, but at the end the sea closes round the map and the gap can't be seen any more. He chose both of two answers:
  - *The sign says it:* "It saw no further to the right: no tile was laid there", in the reader's directions, however the map is turned.
  - *What was never laid is paler* while a sign, a line of the story or a player's points are shown: the tiles that finish islands and bridges, and the open sea.
- **E-304 · 2026-12-28 · Klaus** — **Leeward: a swap of the tiles shows on the phone at once.** Klaus: "when I'm swapping the tiles, it's kind of slow … I think this can be a local thing." The phone knows both tiles and where each fits, so it shows the swap itself and tells the table meanwhile (`assets/ahead.js`). The table still decides: its view replaces what was shown, a refused swap goes back, quick taps are sent one after another, and the next move waits until the table has the tile in sight. With a connection of 400 ms the tile changed after 420 ms, now after 1.
- **E-305 · 2026-12-28 · Klaus** — **Leeward: what leaps out of the water does so over the open sea only.** Klaus saw the flying fish "jump into a bridge" and asked for "sea only". They were given a strip 0.7 tiles long, but leap over 1.1 by 0.6. Flying fish and dolphins now need two tiles side by side that are water only, like the large guests, and leap along their middle; without such a pair another guest comes.
- **E-306 · 2026-12-28 · Klaus** — **Leeward: dragging the map on an older phone is quicker.** Klaus, on an iPhone X: "it's kind of slow. Can we do caching or review why it's slow?" and "can reduce animation on the phone". Every tile and every soft cloud of the mist was a layer of its own, some hundred late in a game, drawn anew for every frame.
  - *Larger pictures:* what lies still is painted onto a few canvases of 6 by 6 tiles, and the mist onto one (`assets/flat.js`). Only the newest tile stays by itself, as it may still be moved. A board showing "A picture" uses them, too; the living sea doesn't.
  - *Less motion on phones:* pictures and mist change at once instead of fading, and the tile that waits for its player glows without pulsing.
  - *Measured* on a map of 60 tiles in Safari's engine, without a graphics chip: 39 ms for a frame before, 21 ms after; 16 ms with no land and no mist at all.
- **E-307 · 2026-12-28 · Klaus** — **Leeward: a bridge's letter stands on the bridge.** With three places or more on a tile the letters moved toward its rim to leave its picture free, and a bridge's letter landed in the water beside it: "Should that be in the middle of the tile instead of lower left?" The letter of a bridge that runs through the tile now stays in the bridge's middle, and the others make room.
- **E-308 · 2026-12-28 · Klaus** — **Every game here brings its own poster for the new lobby** (games-service D-509): a wide picture for the lobby facing north or south, a square one for east or west, a small one for its card, and a line. Klaus: "we want the games to provide their own artwork as part of the manifest". The wide ones are the pictures the games had (covers and desktop pictures; Mahjong's is new), the square ones were made from them with Higgsfield. In `assets/lobby/`; `node .games-service/scripts/check-posters.ts games` checks them.
- **E-309 · 2026-12-28 · Klaus** — **Leeward: the current parts nothing, and a fishing ground is offered once.** Klaus, about a tile with the current between two islands right after the spring, which offered four: "do we have really 4 different fishing spots here?", and about a bridge across the current: "there are actually two fishing spots, one above A and another one below A, but on the picture it's shown left and right of the stream … check out basically all tiles".
  - *The current is water:* only bridges and islands part the fishing grounds. Before, the current did, too. The bridge across it has two, every other tile of the current one.
  - *The same water twice:* where parts of a tile meet again beyond it, round a bridge's end or an island, each was offered with a letter of its own. Now a place has one letter, for bridges and islands as well.
  - *All 36 pictures compared with the rules:* where three bridges meet at an island, the landing lies on the beach, so the water beside it is two now, left and right; it was one. The others agreed.
  - *Not studied:* how the AI players and the chances of each seat do with it. It changes the games that begin with the current, and two tiles of the others.
  - The line on Leeward's poster is shorter, so that its last word doesn't stand alone in the lobby.
- **E-310 · 2026-12-28 · Klaus** — **Leeward says why a bend of the current can't be turned.** Klaus: "Shouldn't I be able to turn it like 90 degrees so that it goes to the right side with the island on the left?" The current never turns back beside itself, so that all its tiles have a place; he agreed ("that encourages long streams and not like spiral streams"), but nothing said so. Now the board says it above *Lay it here*, the phone under the tile, and the rules for players where the current is explained.
- **E-311 · 2026-12-28 · Klaus** — **Leeward: a tap turns the tile at once.** Klaus, on his phone: "When I use the turn button, it turns fast, and when I tap on the tile in the map, it turns slow." The tap waited 0.3 seconds for a second one, which lays the tile. Now it turns at once, on the phone and the board; a second tap within that time lays the tile as it lay before the first.
- **E-312 · 2026-12-28 · Klaus** — **Leeward: no flags beside the points once the game is over.** Klaus: "In the other guys, the losers, it says the name and then 69 points, for example, and then 6 flags. Why do we say 6 flags? I don't think that is needed." By then every flag has come home. The players' boxes, the list on the board and the one on the phones show the points only.
- **E-313 · 2026-12-28 · Klaus** — **Leeward: the finished sea keeps its colour while a place is shown.** Klaus: "When I tap on story to see Klaus's lighthouse, it gets an even lighter blue … I don't think that's needed." The tiles that were never laid no longer turn paler then (E-303): the glowing frame round the place says enough.
- **E-315 · 2026-12-28 · Klaus** — **Featured games: Mahjong, Leeward and Lights On.** Klaus: "I would like to change the featured games. It should be Mahjong and Leeward and Lights On." Copper Pipes and Nebula Express are standard now and say so in their manifests, because tables would otherwise go on featuring them by default (games-service D-425). The lobby lists the featured ones first, by name.
- **E-314 · 2026-12-28 · Klaus** — **Mahjong alone: *Show free tiles* is off at first, and a button on the phone.** Klaus: "I would like to do the default off, because it kind of defeats the purpose of the game if it's on", and "for one player Mahjong, add the show free tiles button as a toggle". It was *Highlight free tiles*, on at first (E-191), and on the phone the last thing under the pulldowns. Now it stands beside *Give up*, where a place was free, and has the same words in the board's gear. A table where somebody chose keeps its choice. That the gear's switch went off but not on again was the platform's (games-service D-517).
- **E-316 · 2026-12-28 · Klaus** — **Leeward: the current comes in two waves.** Since the current parts nothing (E-309), the first flag on the water held all of it until a bridge came. Klaus: "if we divide the stream into 2 or 3 sections, and inside of these sections we have fishing and a bridge and an island", and "let's do the two section approach. It's not really a rule change". The ten tiles between the spring and the whirlpool are five and five, each five with one of the two bridges and one or two of the three islands; the order within them stays chance's. The rules for players mention it in a sentence.
  - *Measured* (clever AI players, about 700 games each; branch `study/leeward-fishing`): whoever fishes first wins 49 % with two players (fair: 50), 34 % with three (33), 30 % with four (25 ± 1.6). Without waves it was 48, 35 and 29: a small advantage with four players either way, for whoever draws the right tile. By turn order the waves are the most even of four versions: 33, 32, 35 % and 26, 24, 25, 25 %. No fishing while the current is laid made the last player win more often (30 % of four), so that was not taken.
- **E-317 · 2026-12-29 · Klaus** — **Leeward: a third AI strength, Expert.** Klaus: "try to find out if there's a better strategy, and if so, we will need to redo the analysis about the strength", and "introduce even higher" than Clever.
  - *How it plays:* it counts the tiles that nobody has seen yet (every player may do that) to judge what a place can still become (`ai/count.ts`; its weights were tuned by games against clever players), and plays its five best moves on for a round, with several draws of those tiles (`ai/expert.ts`). It reads only the seat's view, and its draws come from the game's own chance.
  - *How strong:* one expert among clever players wins 87% of the games with two players, 66% with three, 54% with four and 49% with five (fair: 50, 33, 25, 20). A clever one among easy ones: 85, 72, 52 and 42%.
  - *How long:* at most 1.5 seconds for a move (then it takes the best so far), in a worker beside the table; with 0.3 seconds it won as often. The default stays Clever.
  - *The styles* were compared, too: bridge builder and islander win a little less often at the strength Clever, at Expert all are about even. Klaus, before the numbers were in: "I don't think we need to change the rules dramatically, even if it's the case". Nothing was changed.
  - *The study is new* with all of it, and with the rules as they are since E-309 and E-316 (`docs/leeward-players.md`). Three or four players remains best; with two players going second is an advantage (56%). Its picture has a recipe now (`scripts/leeward-players-picture.py`).
  - *The soak* plays the expert in one game per number of players, and may take 35 minutes in CI instead of 25: all games together had come close to that already.
- **E-318 · 2026-12-29 · Klaus** — **Leeward: with an Expert at the table, everybody can see which tiles are still to come.** Klaus: "I would like to level the field a little bit. So if there is at least one expert level …, I would like to show the picture that is attached in a window when the user taps on the number of tiles left in the upper left", with "the remaining tiles in the pile, and those that are gone should be grayed out".
  - The number of tiles left has a frame then and opens a sheet with every kind of tile and how many of it are still to come (nine a row, six when the board faces east or west). It keeps count while it is open; a tap anywhere puts it away. Without an Expert the number is only a number, as before; it follows when an AI player's strength is changed during the game.
  - It shows what nobody has seen yet, which is what the expert counts, too: the open tile is among them, the order stays secret. A few of them stay out of the game (up to four are kept back so that everybody lays as many, and the short sea takes half of all tiles); the sheet says how many. Tiles that fitted nowhere are remembered now, since everybody saw them.
  - On the board only for now, not on the phones.
- **E-319 · 2026-12-29 · Klaus** — **AI players have a Level and a Character, each with a sentence; Lights On and Orbit Burn get characters.** Klaus: "If there are levels, give an explanation", "I would like to add this for Lights On", "maybe some other places", and "character is better" than style (games-service D-524).
  - *Names:* `level` and `character` in every manifest. Leeward's *Style* is its character and its *Strength* its level; Skat's *Play style* was a level all along (Basic, Strong, Expert), Backgammon's *Strength* too. What a table had chosen as Leeward's or Skat's starting value is asked anew.
  - *Sentences* for Backgammon's six levels, Chess's three engines, and its Elo in five steps.
  - *Lights On:* All-rounder (as before), Detective (looks at districts, suspects early), Good neighbour (mends fuses, slow to accuse), Hothead (blows fuses), Homebody (its favourite district). The same for both roles, so that a character gives nobody away. Simulated, none is weak: within 8 % of the average points at each level (`docs/lights-on-ai.md`).
  - *Orbit Burn* had ways of flying for its simulations; five are characters now: Steady (as before), Bully, Saver, Early bird, Daredevil. At Normal, with five ships, they win 93 to 114 % of an even share, Saver most often (600 races; `scripts/orbit-burn-characters.ts`).
  - New AI players of both games get a character by chance, a different one each while there are any left; the box in the lobby shows it.
- **E-320 · 2026-12-29 · Klaus** — **Leeward: the rules say that a few tiles stay out of the game.** Klaus, about the window with the tiles still to come: "I wasn't aware of that. That's a good idea … I think it should be mentioned on the games page." The how-to-play, and with it the game's page, say how many, why (everybody lays as many tiles) and when one comes in after all.
- **E-321 · 2026-12-29 · Klaus** — **Leeward: a place lights up along its exact border.** Klaus, about a fishing ground framed by whole tiles: "can we show the exact fishing grounds on the map when we tap … so that recognizes the borders like bridges". A fishing ground now ends at the beaches and bridges that part it, an island at its beach, a bridge at its boards: after a tap, in the story, for a player's flags and for the place a button is about.
  - `assets/borders.js` takes the coasts from the painter itself, so the line lies where the picture has it, also where tiles run into each other. The borders round a new tile are worked out beforehand while nothing moves; a tap shows them at once.
  - What a lighthouse sees stays framed tile by tile: there whole tiles count. So does everything when the tiles are drawn as they were in the hand.
  - The points on *Cash in lighthouse* count the tile just laid, and that is what it pays; a test says so now.
- **E-322 · 2026-12-29 · Klaus** — **Leeward: where a place can still grow, its border is thick and pulses.** Klaus: "can we mark the open areas where a bridge can connect or a fishing area can expand or an island can be connected with a thicker pulsing line? Then people can see if something is closed or not." The stretches of the border (E-321) on the rim of the map, on the sides the place runs out of; a beach that merely touches the rim is not one. A finished place has none, and neither has anything once the last tile lies. With reduced motion it is thick and stands still.
- **E-323 · 2026-12-29 · Klaus** — **Leeward: the pulse goes from the player's colour to full white.** Klaus: "go to full white on the bright side of the color change. For the player with white it still works due to the thickness change."
- **E-324 · 2026-12-29 · Klaus** — **Leeward: three large guests in the air: a zeppelin, Concorde and a dragon.** Klaus: "They are flying, so they should behave the same as the birds … Zeppelin is slow, the Concorde should be rather zippy, and the flying dragon kind of in between", and not "during the current", but "when the game is in swing". They come out of the mist, fly over the map in any direction and go into the mist again, at 0.42, 3.4 and 1.05 tiles a second, each heard a moment before it is seen.
  - They are the seventh to ninth in turn of the swipe and of the clock (E-286, E-301), `air` in `LARGE`. They need the current laid to its end and six tiles of land; until then, and after the last tile, they are passed over. A tap near one says what it is (E-292).
  - The pictures and sounds are our own, made with Higgsfield, without anybody's lettering or livery. Like the other large guests they are not mentioned in the rules or on the website.
- **E-325 · 2026-12-30 · Klaus** — **Chess is also a built-in game of games-service, and stays here for now** (games-service D-532). Klaus: "Then we see that it deploys properly, and if that works, then we can remove it from extra games." Changes to Chess are made in games-service from now on; a table uses the newer of the two copies, the built-in one if they are the same (D-502). So don't give the copy here a newer version: tables would go back to it.
- **E-326 · 2026-12-30 · Klaus** — **Leeward: the zeppelin, Concorde and the dragon fly over the flags.** Klaus: "I would like, however, to have the flying Easter eggs … on top of the flags". Until now all that moves lay under them. The three have a layer between the flags and the points that are told, so a flyer never hides what a move earned. The birds stay under the flags.
- **E-327 · 2026-12-30 · Klaus** — **Leeward: nothing of the first turn shows before the light has stopped.** Klaus: "when I run the random who goes on first, it already places the tile before the randomizer is done. We should not do that." The rules draw who begins and the first tile at once, and a tile that fits in one way only is put there by itself, which the river's first one often does; the board showed that, with the house's name and tile, while its light still ran round the seats. The board now shows the table as it stood before (`before` in `assets/begin.js`) until the light has stopped and said who begins; then the first turn. The phones wait as long: the one that begins doesn't tell it early.
- **E-328 · 2026-12-30 · Klaus** — **Leeward: a large guest without a place waits for its turn instead of losing it.** Klaus saw "mostly … the Nautilus and the Kraken, sometimes the Spaceship". Each game began at a random one of the nine, but whoever had no place then was passed over until all the others had been: those in the air before the current is laid to its end, and those that need two places of water side by side. So a slow table saw the first two of the list, and the saucer, which needs only one place. In simulated short games with 40 seconds a tile the Nautilus and the kraken were half of all guests. Klaus: "When there is a block we should attempt the next on the list and the blocked one is next." Now the next one with a place comes first, and the blocked one stays at the head of the line; a swipe goes the same way. The order is drawn anew for every board, and the line goes on from one game to the next while the board is open, in place of a new random start each time. In the same simulation all nine now come about equally often.
- **E-329 · 2026-12-31 · Klaus** — **Leeward: a lighthouse that sees all its tiles says that it is cashed in automatically.** Klaus laid the last of the eight tiles and missed the lighthouse among the buttons: "We either should show it even if it's automatic, or better we should show a short notice". The rule stays: it pays by itself as the turn ends, and a flag can still be planted. Now a line before the buttons, on the board and on the phone, says *Lighthouse complete, +16 points, cashed in automatically*; it is nothing to press. As it pays, *Lighthouse complete* stands under the points for four seconds, also when the turn ends at once or somebody else laid the tile, and the story says it, too.
- **E-330 · 2026-12-31 · Klaus** — **Leeward: a study of where the points come from.** Klaus asked how many points come "from lighthouses and fishings in general", found the answer interesting and wanted it as an info chart like the one with the number of players, for an article (games-service D-561). 4,000 games: islands bring the most, but winners get twice as many points from lighthouses as the others and no more from bridges (`docs/leeward-points.md`, `npm run sim:leeward-points`). Nothing in the rules was changed.
- **E-331 · 2026-12-31 · Klaus** — **Leeward: a large guest never comes up where it is hidden.** Klaus: "When we are at the end of the game, make sure that the Easter eggs do not pop up under the name tags or the story or any other window that would hide them. So they should be kind of more in the middle". Once the open sea covers the board they come only where their whole tile, and the next one they go to, lies clear of the players' boxes, the panels, the buttons, an open window and the outer rim (130 px). While the game goes on such a place is the last choice, as water is scarce then. (E-330 is the study of the points.)
- **E-332 · 2026-12-31 · Klaus** — **Leeward: the zeppelin, Concorde and the dragon fly over the finished sea as well** (changes E-324, which passed them over after the last tile). Klaus: "specifically at the end of the game, so when the world is shown, I could not trigger the flyby". Now a swipe brings all nine in turn there. They fly right across the board, through a place in full view.
- **E-333 · 2027-01-01 · Claude** — **Corrections from a second review of the whole repository.**
  - Orbit Burn: when only a modifier used on the turn itself (a Sidestep) reached the finish, the phone had no way to take it, and could even say *Blocked*; the AI players took it. Now there is a button, *Over the line*.
  - Leeward: an easy or clever AI player with two tiles of the same kind laid the first good place it found instead of the best, as it took its own tile for the open one. The expert no longer counts on tiles that were put aside. What comes by prefers places without a flag again (E-286): the flags were looked up by the wrong key.
  - Mahjong: a tile pulled to a player on the board is not drawn a second time, and a win by robbing a kong names the kong, not a discard.
  - Nebula Express: the rules for players say that the log keeps five rounds (E-169), and the README that it has seven maps and is on every table (E-124).
  - Skat: a basic AI player defending against an open hand (Ouvert) no longer leads a card as a sure winner that one of the declarer's open cards beats.
  - `scripts/games-service.sh` installs games-service's dependencies again when the new ref has another lockfile.
- **E-334 · 2027-01-01 · Klaus** — **Simplified after the second review.** Klaus: "Do a full repository /code-review and /simplify on the games-service and all games repositories". Every game plays as before; seeded games gave the same moves and views. What was written twice lives once in an asset that the rules and the browser both read: Copper Pipes' board and fittings (`assets/hex.js`, in place of the test that kept two copies equal, E-088), Mahjong's tiles (`assets/kinds.js`), Skat's bids (`assets/bids.js`), Nebula Express' passengers and modules (`assets/cast.js`). Fields nobody read and stand-ins for games begun with older versions are gone. Backgammon's strongest AI players take about half the time for the same moves, Leeward's Expert a quarter less, and Copper Pipes' pressure gauge rests when there is nothing to show.
