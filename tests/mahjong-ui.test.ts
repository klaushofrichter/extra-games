// Mahjong's screens (E-166): the tiles drawn by script (every kind has a face; the Chinese characters come from the
// Noto Serif CJK outlines in assets/glyphs.js, whose licence lies beside them), the rules' pictures are what
// scripts/mahjong-art.ts draws, and the phone and board load only what the host serves.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-ignore: plain browser modules of the game, with no types
import { faceBody, kindName, tileSvg } from "../games/mahjong/assets/tiles.js";
// @ts-ignore
import { GLYPHS } from "../games/mahjong/assets/glyphs.js";
import { kindName as engineKindName } from "../games/mahjong/engine/tiles.ts";
import { ROOT } from "./harness.ts";

const dir = join(ROOT, "games", "mahjong");

describe("the tiles (Clear design)", () => {
  it("every kind has a face with its index, and the backs differ from faces", () => {
    const faces = new Set<string>();
    for (let k = 0; k < 42; k++) {
      const body = faceBody(k);
      expect(body, `kind ${k}`).toMatch(/<text/);
      faces.add(body);
      expect(kindName(k)).toBe(engineKindName(k));
    }
    expect(faces.size).toBe(42);
    expect(tileSvg(0, 60, 80, { back: true })).not.toBe(tileSvg(0));
  });

  it("the characters are outlines of Noto Serif CJK, with the SIL Open Font License beside them", () => {
    for (const ch of "一二三四五六七八九萬東南西北中發梅蘭菊竹春夏秋冬") expect(GLYPHS[ch]?.d, ch).toMatch(/^M[-\d ]/);
    const js = readFileSync(join(dir, "assets", "glyphs.js"), "utf8");
    expect(js).toMatch(/Noto Serif TC/);
    expect(readFileSync(join(dir, "assets", "OFL.txt"), "utf8")).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/);
  });

  it("the rules' pictures are what scripts/mahjong-art.ts draws", () => {
    execFileSync("node", [join(ROOT, "scripts", "mahjong-art.ts"), "--check"]);
  });
});

describe("the screens", () => {
  it("load their modules from the game's own folder and the platform's shared kit only", () => {
    for (const f of ["board.js", "deck.js", "assets/board-solo.js", "assets/board-hk.js", "assets/tiles.js"]) {
      const src = readFileSync(join(dir, f), "utf8");
      for (const m of src.matchAll(/from\s+"([^"]+)"/g)) expect(m[1], `${f}: ${m[1]}`).toMatch(/^(\/shared\/|\/games\/mahjong\/|\.\/)/);
    }
  });
});
