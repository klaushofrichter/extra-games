# Mahjong's art sources (E-171)

The tile bodies (face and back of Ivory, Jade and Lacquer), the 1 of bamboo's bird and the flower and season
paintings, made with Higgsfield for this game and approved by Klaus (E-165: "Make them beautiful"), cropped to what is
drawn and made smaller by `python3 scripts/mahjong-tiles.py prepare <raw-art-dir>`. The full-size originals (about
7 MB each) stay outside the repository.

`python3 scripts/mahjong-tiles.py build` composes the tiles from these files (and the characters in
`games/mahjong/assets/glyphs.js`) into `games/mahjong/assets/tiles/<design>.webp` and the cover; `stamp.json` records
the hashes the test `tests/mahjong-ui.test.ts` checks. Nothing here reaches a table: only `games/` does.

The first chrysanthemum painting carried a stock site's watermark and was generated again; the script can still
draw a flower for a painting listed in its `UNUSABLE`.

`board/plaque.webp` (E-179): the seat plates' and the Lobby and Awards and Results buttons' frame, a carved rosewood plaque
with a gold inlay and cloud-scroll corners on a black-green lacquer panel, made with Higgsfield (GPT Image 2.6, no text
in it), its grey background cut away (made transparent from the corners). Checked on light and dark backgrounds: no
watermark, no stray text. `games/mahjong/assets/plaque.webp` is this file at 640 px wide (WebP, quality 84, 13 KB).
