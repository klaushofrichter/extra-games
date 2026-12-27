# Platform overrides

Places where a game in this repository changes something the platform (games-service) draws. Each touches no other
game: its rules are scoped to the game's own board root, which the platform removes when another game or the lobby
comes. A generic way for any game would belong to games-service.

| Game | What | How | Decisions |
| --- | --- | --- | --- |
| Copper Pipes | Show result and Awards and Results in brass | `board.css`, `body:has(.cp-root[data-copper-pipes])` | E-097 |
| Nebula Express | Show result and Awards and Results as the game's mint button | `board.css`, `body:has(.ne-root)` | E-123 |
| Mahjong | The Lobby, Show result and Awards and Results buttons in the style of the background shown: a style for each of the six backgrounds, with ornaments in `assets/lobby/`; only the looks (border, background, colours, font, height), never the place, label, focus outline or what a tap does | `board.css`, `body:has(.mj-root[data-mahjong][data-background="…"]) :is(#lobby-button, #result-button, #stats-button)`; the root's `data-background` is set by `assets/looks.js` | E-179, E-187 |
| Mahjong | The four seat plates 61 px from their edge, not the platform's 92, so the wall in the middle can be larger (as Nebula Express' plates, E-127, E-138); the plates themselves, their names, colours and turn glow stay the platform's | `assets/board-hk.js` passes `seatPlates` the seat positions moved by `platePositions()` (`assets/layout-hk.js`); the platform's own `info.seatPositions` are unchanged | E-193 |
| Leeward | The corner arrows as the game's wooden buttons, Show result and Awards and Results as its brass plate, and the Awards and Results window as a sea chart with the awards on dark wood; only the looks, never the place, label or what a tap does | `board.css`, `body:has(.cq-back)` | E-284 |
| Leeward | The seat plates 24 px nearer to their edge, in line with the panels | `board.js` passes `seatPlates` moved seat positions; the platform's own are unchanged | E-284 |
