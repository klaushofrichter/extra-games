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
    expect(DEFAULT_BACKGROUND).toBe("random");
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
    expect(cues.sort()).toEqual(["blocked", "deal", "draw", "drawgame", "flower", "hint", "kong", "match", "meld", "select", "setdown", "settle", "solved", "thunder", "tick", "undo", "wash", "win"]);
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

describe("the four-player board's layout (E-177)", () => {
  type Box = { x: number; y: number; w: number; h: number };
  const EDGES = ["south", "west", "north", "east"] as const;
  const ROT = { south: 0, west: 90, north: 180, east: -90 } as const;
  const meet = (a: Box, b: Box, keep = 0) => a.x < b.x + b.w + keep && b.x < a.x + a.w + keep && a.y < b.y + b.h + keep && b.y < a.y + a.h + keep;
  /** The platform's buttons on the table's board during a game (games-service's board.css; Mahjong's Lobby is top-right,
   *  beside its corner arrow; the gear stays at the bottom-left whichever way the game faces, D-127), with room for
   *  the tools, the watchers' eye and a wider "Awards and Results" button. */
  const PLATFORM: Record<string, Box> = {
    "corner arrow top-left": { x: 32, y: 32, w: 58, h: 58 },
    "corner arrow top-right": { x: 1830, y: 32, w: 58, h: 58 },
    "corner arrow bottom-left": { x: 32, y: 990, w: 58, h: 58 },
    "corner arrow bottom-right": { x: 1830, y: 990, w: 58, h: 58 },
    "gear, tools, watchers": { x: 102, y: 990, w: 290, h: 58 },
    "Lobby, Awards and Results": { x: 1560, y: 26, w: 258, h: 64 },
  };

  it("the worst case fits at every edge: 30 discards, four kongs, eight flowers, 14 hidden tiles, a badge on every plate", async () => {
    // @ts-ignore: a plain browser module of the game
    const L = await import("../games/mahjong/assets/layout-hk.js");
    const kongs = Array.from({ length: 4 }, () => ({ tiles: [0, 0, 0, 0] }));
    const all: { seat: string; what: string; b: Box }[] = [];
    for (const edge of EDGES) {
      const r = ROT[edge];
      const put = (what: string, b: Box) => all.push({ seat: edge, what, b: L.boxOnBoard(r, b) });
      for (let i = 0; i < L.MAX.discards; i++) put(`discard ${i}`, L.discardAt(edge, i, L.MAX.discards));
      L.meldsAt(edge, kongs).forEach((set: Box[], k: number) => set.forEach((b, i) => put(`set ${k} tile ${i}`, b)));
      for (let i = 0; i < L.MAX.bonus; i++) put(`flower ${i}`, L.bonusAt(edge, i));
      for (let i = 0; i < L.MAX.hidden; i++) put(`hidden ${i}`, L.hiddenAt(edge, i));
      put("plate", L.plateAt(edge));
      put("badge", L.badgeAt(edge));
    }
    // The plate's box is where the board puts it (E-193): centred 61 px in from its edge, as platePositions says.
    const pos = { south: [960, 1019], north: [960, 61], west: [61, 540], east: [1859, 540] };
    for (const edge of EDGES) {
      const [x, y] = pos[edge];
      const [q] = L.platePositions([{ edge, x: 960, y: 540, rot: 0 }]);
      expect(edge === "south" || edge === "north" ? q.y : q.x, edge).toBe(edge === "south" || edge === "north" ? y : x);
    }
    for (const t of all.filter((x) => x.what === "plate")) {
      const [x, y] = pos[t.seat as keyof typeof pos];
      expect(t.b.x + t.b.w / 2, t.seat).toBeCloseTo(x!, 5);
      expect(t.b.y + t.b.h / 2, t.seat).toBeCloseTo(y!, 5);
    }
    const wall = { x: 960 - L.WALL_OUT, y: 540 - L.WALL_OUT, w: 2 * L.WALL_OUT, h: 2 * L.WALL_OUT };
    // The live stack's glow at its widest, 6 px clear of everything (E-193).
    const glowR = L.WALL_Y + L.ST.h / 2 + L.WALL_GLOW;
    const glow = { x: 960 - glowR, y: 540 - glowR, w: 2 * glowR, h: 2 * glowR };
    const problems: string[] = [];
    for (const [i, a] of all.entries()) {
      // (no further out than the plates themselves, 50 px from the edges: the backgrounds' frames lie outside)
      // (no further out than the plates themselves: since E-193 19 px from the edge, as Nebula Express' plates)
      const m = L.PLATE.inset - L.PLATE.h / 2;
      if (a.b.x < m || a.b.y < m || a.b.x + a.b.w > 1920 - m || a.b.y + a.b.h > 1080 - m) problems.push(`${a.seat} ${a.what} leaves the table`);
      if (meet(a.b, wall, 6)) problems.push(`${a.seat} ${a.what} on the wall`);
      if (meet(a.b, glow, 6)) problems.push(`${a.seat} ${a.what} in the live stack's glow`);
      for (const [name, p] of Object.entries(PLATFORM)) if (meet(a.b, p, 4)) problems.push(`${a.seat} ${a.what} under the ${name}`);
      for (const b of all.slice(i + 1)) {
        // Within a seat, tiles of a kind sit side by side (a gap of 1 px or more); a badge may touch only its plate.
        if (a.seat === b.seat && a.what.split(" ")[0] === b.what.split(" ")[0] && a.what !== "plate") continue;
        if (a.seat === b.seat && [a.what, b.what].sort().join() === "badge,plate") continue;
        if (meet(a.b, b.b, a.what === "badge" || b.what === "badge" ? 6 : 0)) problems.push(`${a.seat} ${a.what} meets ${b.seat} ${b.what}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("a tile pulled anywhere into a seat's share goes to that seat only; the shares are those of the board's diagonals", async () => {
    // @ts-ignore
    const L = await import("../games/mahjong/assets/layout-hk.js");
    for (let x = 0; x <= 1920; x += 40)
      for (let y = 0; y <= 1080; y += 40) {
        const owners = EDGES.filter((e) => L.inShare(e, L.toLocal(ROT[e], x, y)));
        expect(owners.length, `${x},${y}`).toBeLessThanOrEqual(1);
      }
    for (const edge of EDGES) {
      const p = L.plateAt(edge), d = L.discardAt(edge, 0, 1);
      expect(L.inShare(edge, { x: p.x + p.w / 2, y: p.y + p.h / 2 })).toBe(true);
      expect(L.inShare(edge, { x: d.x + d.w / 2, y: d.y + d.h / 2 })).toBe(true);
    }
  });
});
