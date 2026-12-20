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
