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
// @ts-ignore
import { BACKGROUNDS, backgroundCss, DEFAULT_BACKGROUND, DEFAULT_DESIGN, DESIGNS } from "../games/mahjong/assets/looks.js";
// @ts-ignore
import { setTileDesign, tileDesign } from "../games/mahjong/assets/tiles.js";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { LAYOUT_IDS, LAYOUTS } from "../games/mahjong/engine/solo.ts";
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
  it("every browser module parses", () => {
    for (const f of ["board.js", "deck.js", ...readdirSync(join(dir, "assets")).filter((x) => x.endsWith(".js")).map((x) => `assets/${x}`)])
      execFileSync("node", ["--check", join(dir, f)]);
  });


  it("load their modules from the game's own folder and the platform's shared kit only", () => {
    for (const f of ["board.js", "deck.js", "assets/board-solo.js", "assets/board-hk.js", "assets/tiles.js", "assets/looks.js", "assets/sounds.js"]) {
      const src = readFileSync(join(dir, f), "utf8");
      for (const m of src.matchAll(/from\s+"([^"]+)"/g)) expect(m[1], `${f}: ${m[1]}`).toMatch(/^(\/shared\/|\/games\/mahjong\/|\.\/)/);
    }
  });
});

describe("the looks: tile designs and backgrounds (E-170)", () => {
  it("every design and background has an id, a name and words; the defaults exist", () => {
    for (const list of [DESIGNS, BACKGROUNDS]) {
      expect(new Set(list.map((x: { id: string }) => x.id)).size).toBe(list.length);
      for (const x of list) expect(x.name && x.text, x.id).toBeTruthy();
    }
    expect(DESIGNS.some((d: { id: string }) => d.id === DEFAULT_DESIGN)).toBe(true);
    expect(BACKGROUNDS.some((b: { id: string }) => b.id === DEFAULT_BACKGROUND)).toBe(true);
  });

  it("a design made of pictures has one for every kind and a back; a background's picture exists", () => {
    for (const d of DESIGNS.filter((x: { images?: boolean }) => x.images)) expect(existsSync(join(dir, "assets", "tiles", `${d.id}.webp`)), d.id).toBe(true);
    for (const b of BACKGROUNDS) {
      if (b.image) expect(existsSync(join(dir, "assets", "bg", b.image)), b.image).toBe(true);
      expect(backgroundCss(b.id)).toContain(b.css);
    }
  });

  it("the tiles follow the design chosen; an unknown one shows Clear", () => {
    for (const d of DESIGNS) {
      setTileDesign(d.id);
      expect(tileDesign()).toBe(d.id);
      expect(tileSvg(5, 46, 61)).toMatch(d.images ? new RegExp(`tiles/${d.id}\\.webp\\) 10% 0%`) : /<svg/);
      if (d.images) expect(tileSvg(0, 46, 61, { back: true })).toMatch(/ 90% 100% /);
    }
    setTileDesign("nonsense");
    expect(tileDesign()).toBe("clear");
  });
});

describe("the sounds (E-170)", () => {
  const src = readFileSync(join(dir, "assets", "sounds.js"), "utf8");
  const cues = [...src.match(/export const GAINS = \{([\s\S]*?)\};/)![1]!.matchAll(/^\s+(\w+):/gm)].map((m) => m[1]!);
  const standIns = [...src.match(/const STAND_IN = \{([\s\S]*?)\n\};/)![1]!.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]!);
  const files = JSON.parse(src.match(/export const FILES = new Set\((\[[^\]]*\])\)/)![1]!.replace(/'/g, '"')) as string[];

  it("every cue of the plan has a stand-in made with Web Audio", () => {
    expect(cues.sort()).toEqual(["blocked", "draw", "drawgame", "flower", "hint", "kong", "match", "meld", "select", "setdown", "solved", "tick", "undo", "wash", "win"]);
    expect(standIns.sort()).toEqual(cues);
  });

  it("the recordings listed are there, and only those", () => {
    const there = existsSync(join(dir, "assets", "sounds")) ? readdirSync(join(dir, "assets", "sounds")).filter((f) => f.endsWith(".mp3")).map((f) => f.slice(0, -4)) : [];
    expect(there.sort()).toEqual([...files].sort());
    expect(files).not.toContain("tick");
  });
});

describe("the solo layouts' pictures (E-170)", () => {
  it("every layout is a setting's value with its picture, and the phone offers it", () => {
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    const layout = manifest.settings.find((x: { key: string }) => x.key === "layout");
    expect([...layout.values].sort()).toEqual([...LAYOUT_IDS].sort());
    for (const id of LAYOUT_IDS) {
      expect(layout.labels[id]).toBe(LAYOUTS[id]!.name);
      expect(existsSync(join(dir, layout.pictures[id].image)), id).toBe(true);
      expect(layout.pictures[id].detail).toContain(`${LAYOUTS[id]!.pos.length} tiles`);
    }
    const deck = readFileSync(join(dir, "deck.js"), "utf8");
    for (const id of LAYOUT_IDS) expect(deck).toContain(`${id}: "${LAYOUTS[id]!.name}"`);
  });
});

describe("the art (E-171)", () => {
  const stamp = JSON.parse(readFileSync(join(ROOT, "art", "mahjong", "stamp.json"), "utf8")) as { inputs: Record<string, string>; outputs: Record<string, string> };
  const sha = (f: string) => createHash("sha256").update(readFileSync(join(ROOT, f))).digest("hex");

  it("the tiles and the cover are what scripts/mahjong-tiles.py made from art/mahjong (run its build after a change)", () => {
    const sources = readdirSync(join(ROOT, "art", "mahjong")).filter((f) => f.endsWith(".webp")).map((f) => `art/mahjong/${f}`);
    expect(Object.keys(stamp.inputs).sort()).toEqual(["scripts/mahjong-tiles.py", "games/mahjong/assets/glyphs.js", "games/mahjong/assets/bg/jade.webp", ...sources].sort());
    for (const [f, h] of Object.entries(stamp.inputs)) expect(sha(f), f).toBe(h);
    const made = readdirSync(join(dir, "assets", "tiles")).map((f) => `games/mahjong/assets/tiles/${f}`);
    expect(made.sort()).toEqual(DESIGNS.filter((d: { images?: boolean }) => d.images).map((d: { id: string }) => `games/mahjong/assets/tiles/${d.id}.webp`).sort());
    expect(Object.keys(stamp.outputs).sort()).toEqual([...made, "games/mahjong/assets/cover.webp"].sort());
    for (const [f, h] of Object.entries(stamp.outputs)) expect(sha(f), f).toBe(h);
  });

  it("stays light: the game's pictures and sounds weigh under 3 MB, no tile sheet over 400 KB, no background over 300 KB", () => {
    let total = 0;
    const walk = (d: string): void => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(webp|mp3)$/.test(f)) {
          total += statSync(p).size;
          if (p.includes("/tiles/")) expect(statSync(p).size, p).toBeLessThan(400 * 1024);
          if (p.includes("/bg/")) expect(statSync(p).size, p).toBeLessThan(300 * 1024);
        }
      }
    };
    walk(join(dir, "assets"));
    expect(total).toBeLessThan(3 * 1024 * 1024);
  });
});

describe("the solo board's stacking (E-176)", () => {
  // @ts-ignore: a plain browser module of the game
  const load = () => import("../games/mahjong/assets/stack.js");
  it("in every layout, a tile lies above each tile of its layer whose side it covers, and above lower layers", async () => {
    const { stackIndex } = await load();
    const e = 0.1; // the side: a sliver below and to the right of a tile's face, in half tiles
    for (const id of LAYOUT_IDS) {
      const pos = LAYOUTS[id]!.pos;
      let checked = 0;
      for (const a of pos) for (const b of pos) {
        if (a === b) continue;
        const za = stackIndex(a[0], a[1], a[2]), zb = stackIndex(b[0], b[1], b[2]);
        if (b[2] > a[2]) { expect(zb, `${id}: layer ${b[2]} over ${a[2]}`).toBeGreaterThan(za); continue; }
        if (b[2] !== a[2]) continue;
        const coversSide = b[0] < a[0] + 2 + e && b[0] + 2 > a[0] + e && b[1] < a[1] + 2 + e && b[1] + 2 > a[1] + e;
        if (!coversSide) continue;
        checked++;
        expect(zb, `${id}: ${b} covers the side of ${a}`).toBeGreaterThan(za);
      }
      expect(checked, id).toBeGreaterThan(0);
    }
  });

  it("the side walls are one shadow per pixel of thickness, so they join the face at the corners", async () => {
    const { sideShadows } = await load();
    expect(sideShadows(3)).toBe("1px 1px 0 var(--mj-side, #b6a274), 2px 2px 0 var(--mj-side, #b6a274), 3px 3px 0 var(--mj-side, #b6a274), 3px 3px 0 1px rgba(0,0,0,.18)");
  });
});
