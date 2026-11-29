# Skat's cards

## English pattern (`english/`)

- **Art:** "English pattern playing cards deck" by **Dmitry Fomin**, Wikimedia Commons,
  <https://commons.wikimedia.org/wiki/File:English_pattern_playing_cards_deck.svg>, released into the public domain
  (**CC0 1.0**).
- **Split into single cards:** the 32 Skat cards of [skaat-deck](https://github.com/nikku/skaat-deck)
  (`resources/cards/*.svg`, commit `72bda24`) by Nico Rehwaldt, published under the **MIT licence** (declared in its
  `package.json`; the repository has no licence file of its own). Its notice, kept here:

  > Copyright (c) 2021 Nico Rehwaldt
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
  > documentation files (the "Software"), to deal in the Software without restriction, including without limitation
  > the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
  > permit persons to whom the Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or substantial portions of
  > the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
  > WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
  > OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
  > OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

- **Changes here** (`scripts/skat-cards.py`): metadata and editor data removed, numbers rounded and paths shortened with
  svgo, and the suit marks (pips and indices; on the court cards the indices and the two large pips) given their own
  fill so that `english-tournament/` holds spades in green and diamonds in orange for the *Tournament* suit colours.
  The court figures keep their own colours.
- **The back** is not from either source: it is drawn by `assets/cards.js` (an original, simple design).

## Another design

A design is a folder beside `english/` with the same 32 file names (`club-7.svg` … `diamond-ace.svg`, and
`<design>-tournament/` for its four-colour spades and diamonds). Add it to `DESIGNS` in `assets/cards.js` with `ready: true`, and the board's
*Card design* setting offers it. The **Berlin pattern** is reserved there and waits for its art.

Never put cards here whose licence does not allow it (for example XSkat's or KDE's cards, GPL), nor images taken from
screenshots.
